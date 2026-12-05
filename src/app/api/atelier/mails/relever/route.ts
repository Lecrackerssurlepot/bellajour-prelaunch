/**
 * POST|GET /api/atelier/mails/relever — la relève des mails de l'atelier.
 *
 * ══════════════════════════════════════════════════════════════════════════
 * POURQUOI UNE RELÈVE ET PAS UN DÉCLENCHEUR
 *
 * M3 part « à l'état 2 » (PRD §10). Or le passage en état 2 se fait À LA MAIN
 * EN SQL tant que /admin n'existe pas (lot 7). Un envoi posé dans une route
 * ne se déclencherait donc jamais : il n'y a aucune route à traverser.
 *
 * Cette route balaie la base et envoie ce qui doit partir. Elle ne dépend
 * d'aucun chemin de code, donc elle marche quelle que soit la façon dont
 * l'état a changé : un UPDATE à la main aujourd'hui, le bouton « Publier
 * l'aperçu » de /admin demain, un correctif en base après-demain.
 *
 * TROIS FAÇONS DE LA DÉCLENCHER, sans rien changer ici :
 *   — un curl collé juste après ton UPDATE (le mode nominal aujourd'hui) ;
 *   — l'appel de /admin en fin de transition (lot 7) ;
 *   — un cron Vercel (⚠️ quotidien seulement sur le plan Hobby : à garder
 *     comme filet de sécurité, pas comme mode principal).
 *
 * Elle est IDEMPOTENTE et sans effet de bord si rien n'a bougé : la relancer
 * dix fois de suite ne renvoie rien. Le verrou vit dans `mails_envoyes`.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * ══════════════════════════════════════════════════════════════════════════
 * ELLE FAIT TROIS CHOSES, ET RIEN D'AUTRE
 *
 * 1. ENVOYER CE QUI EST DÛ. La règle vit dans `codesPour` (mails.ts), pas
 *    ici : /admin l'utilise aussi après une transition, et deux copies de la
 *    règle finiraient par diverger. Ce fichier ne fait que balayer.
 *
 *    Les mails immédiats (M1, M3, M5, M6, M7, M9) partent déjà au moment du
 *    geste ; la relève est leur FILET, pour le jour où Brevo tousse. Les
 *    mails à retardement (M2 et M2b passé 12 h — DELAI_RELANCE_DEPOT dans
 *    mails.ts, pas ici —, M3b à J+3, M8 à J+3 après livraison)
 *    n'ont AUCUN déclencheur possible : ils n'existent que par ce balayage.
 *
 * 2. RÉPARER M4, ET LUI SEUL. Le mail du paiement part au webhook Stripe.
 *    S'il échoue, plus rien ne repasse derrière — et M5 l'exige, donc le
 *    dossier PAYÉ se fige pour toujours. Le balayage le renvoie quand le
 *    journal porte la preuve de l'échec (`mail_echec`), jamais autrement :
 *    un état forcé à la main ne déclenche rien. Voir `doitRattraperM4`.
 *
 * 3. FERMER LA PRODUCTION. L'auto-validation à J+7 (PRD §11) : sans elle,
 *    « une part des dossiers payés dort indéfiniment et la production ne se
 *    ferme jamais ». C'est la seule ÉCRITURE d'état de cette route.
 *
 * (Après sa réponse, en `after()`, passent aussi des tâches quotidiennes qui
 * ne sont pas des mails : rattrapages et fins de conservation des éditions,
 * et depuis le 01/12 la rétention des particuliers, coupée sans
 * ATELIER_RETENTION_AUTO. Voir les commentaires plus bas.)
 *
 * ⚠️ ELLE DOIT DONC TOURNER TOUS LES JOURS. Sans cron, M2, M2b, M3b, M8 et
 * l'auto-validation ne partent jamais — et M3b est le mail qui rapporte le
 * plus de tout le système. Un cron Vercel quotidien suffit (plan Hobby).
 * ══════════════════════════════════════════════════════════════════════════
 */

import { after, NextResponse } from "next/server";
import { makeSupabase } from "@/lib/supabase";
import { ECHEANCE_RELEVE_MS } from "@/lib/collectif/rattrapage";
import {
  lireNumerosMail,
  codesPour,
  doitAutoValider,
  doitRattraperM4,
  ETATS_REPARABLES_M4,
  envoyerMailAtelier,
  lireJalons,
  manquePour,
  type CodeMail,
  type Envoyes,
  type NumeroPourReleve,
} from "@/lib/atelier/mails";
import { meriteUnRegardDeRetention, type Jalons } from "@/lib/atelier/retention";
import { logEvenement } from "@/lib/atelier/evenements";
import { lireIdsArchives } from "@/lib/atelier/archivage";
import { lireIdsEssai } from "@/lib/atelier/essai";
import { memeSecret } from "@/lib/atelier/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Le balayage envoie EN SÉRIE : un aller-retour Brevo par mail, plus une à
 * trois requêtes Supabase par dossier. Sans cette ligne, Vercel coupe la
 * fonction à 10 s (défaut du plan) — au milieu de la boucle, sans erreur
 * visible : les dossiers déjà traités ont leur mail, les suivants attendent
 * le lendemain, et le résumé qui l'aurait dit n'est jamais journalisé
 * puisqu'il est écrit APRÈS la boucle. Le silence exact qu'on cherche à
 * éviter partout ailleurs dans ce fichier.
 * 60 s est le plafond du plan Hobby ; à 200 dossiers c'est large.
 */
export const maxDuration = 60;

/* Un balayage borné : au-delà, c'est qu'il s'est passé quelque chose
   d'anormal, et envoyer mille mails d'un coup serait le pire des remèdes.
   Le reste part à la relève suivante. */
const MAX_DOSSIERS = 200;

/* Le secret passe par un EN-TÊTE, jamais par l'URL : une URL se retrouve
   dans les logs Vercel, dans l'historique du shell et dans le referer.
   Deux formes acceptées — `Authorization: Bearer …` (ce qu'envoie le cron
   Vercel) et `x-atelier-secret` (plus court à taper dans un curl). */
function autorise(request: Request): boolean {
  /* DEUX secrets acceptés, et c'est délibéré :
       ATELIER_MAILS_SECRET — le nôtre, pour un curl à la main ;
       CRON_SECRET          — celui que Vercel envoie AUTOMATIQUEMENT en
                              `Authorization: Bearer` sur ses tâches planifiées.
     Sans le second, il faudrait donner à CRON_SECRET la même valeur que la
     nôtre pour que le cron passe : une duplication de secret que personne ne
     penserait à refaire le jour d'une rotation. Ici, chacun garde le sien.

     ⚠️ Si AUCUN des deux n'est posé, la route est fermée. Jamais d'ouverture
     par défaut sur un chemin qui envoie des mails à des clientes. */
  const attendus = [process.env.ATELIER_MAILS_SECRET, process.env.CRON_SECRET].filter(
    (v): v is string => Boolean(v),
  );
  if (!attendus.length) {
    console.error("[atelier/relever] ni ATELIER_MAILS_SECRET ni CRON_SECRET — accès refusé");
    return false;
  }
  const entete = request.headers.get("authorization") ?? "";
  const bearer = entete.toLowerCase().startsWith("bearer ") ? entete.slice(7) : "";
  const direct = request.headers.get("x-atelier-secret") ?? "";
  return attendus.some((a) => memeSecret(bearer, a) || memeSecret(direct, a));
}

/* Tous les états où un mail peut être dû.

   ⚠️ `payee` y est depuis le 05/09, et il n'y était pas avant. `codesPour`
   n'y rend TOUJOURS aucun code — « paiement reçu » ne se rattrape pas des
   jours plus tard sur un dossier passé à la main. Ce que le balayage vient
   y chercher est autre chose : le M4 dont le journal PROUVE qu'il a échoué
   (voir `doitRattraperM4`). Sans cette entrée, un dossier payé dont le mail
   de Brevo a été refusé restait bloqué pour toujours — M5 exige M4. */
const ETATS_BALAYES = [
  "payee",
  "photos_recues",
  "photos_insuffisantes",
  "apercu_pret",
  "maquette_prete",
  "validee",
  "expediee",
  "livree",
];

async function relever(request: Request) {
  const debut = Date.now();
  if (!autorise(request)) {
    /* 404 et pas 403 : une route d'administration n'a pas à confirmer son
       existence à qui ne connaît pas le secret. */
    return NextResponse.json({ error: "introuvable" }, { status: 404 });
  }

  /* T-194 — HORS DES TROIS CHOSES CI-DESSUS, et après la réponse : le seul cron
     quotidien du plan Hobby passe aussi sur les éditions collectives en collecte
     pour retrouver les photos arrivées au coffre sans confirmation. `after()` :
     la relève des particuliers répond d'abord, telle quelle ; le passage des
     éditions ne lève jamais, ne touche à aucune table des particuliers, et se
     coupe seul sans COLLECTIF_OUVERT. Son module ne se charge qu'à ce moment-là. */
  after(() => import("@/lib/collectif/rattrapageServeur").then((m) => m.rattrapageQuotidien(makeSupabase(), debut + ECHEANCE_RELEVE_MS)));
  /* Planches du 20/10 (T-199) — même passage, même échéance, aucun cron de plus : la CORBEILLE
     des éditions, purgée de ce qui y dort depuis 30 jours (le coffre, puis la ligne). Ne lève
     jamais, silencieuse sans la migration 20261023 ou sans rien à purger, coupée sans
     COLLECTIF_OUVERT, ne touche à aucune table des particuliers. */
  after(() => import("@/lib/collectif/corbeilleServeur").then((m) => m.purgeQuotidienne(makeSupabase(), debut + ECHEANCE_RELEVE_MS)));
  /* T-159 (décision de Mathias du 20/10, question 4) — même passage, même échéance, aucun cron de
     plus : la FIN DE CONSERVATION des éditions livrées depuis 30 jours (l'intention au journal, la
     base, puis le coffre ; ce qui résiste se retente). ⚠️ COUPÉE PAR DÉFAUT : sans
     COLLECTIF_RETENTION_AUTO ouvert (et COLLECTIF_OUVERT), elle rend sans même lire la base. Ne
     lève jamais, au plus deux éditions par passage, ne touche à aucune table des particuliers. */
  after(() => import("@/lib/collectif/retentionServeur").then((m) => m.retentionQuotidienne(makeSupabase(), debut + ECHEANCE_RELEVE_MS)));
  /* 01/12 — la même chose pour les PARTICULIERS, même passage, même échéance, aucun cron de plus :
     les photos des dossiers livrés depuis 90 jours (politique §7), puis les dossiers jamais payés
     refermés à 90 jours, préavis M10 parti depuis 7 jours (CGV 4bis.2). ⚠️ COUPÉE PAR DÉFAUT : sans
     ATELIER_RETENTION_AUTO ouvert, elle rend sans lire la base. Sans la colonne d'une moitié, cette
     moitié refuse et le dit dans le journal. Ne lève jamais. */
  after(() => import("@/lib/atelier/retentionServeur").then((m) => m.retentionQuotidienneAtelier(makeSupabase(), debut + ECHEANCE_RELEVE_MS)));
  /* Noël 2026 (lot 3) — les cartes cadeau PROGRAMMÉES dont le jour est venu : GC2 à la personne
     qui la reçoit, GC2b à l'acheteur. La relève passe à 7 h UTC (8 h à Paris) : « le matin du jour
     choisi ». Sans gabarit GC2, rien ne part ni n'est marqué (réessayé le lendemain). Ne lève jamais. */
  /* Puis les rappels (16/11) : GC4 carte jamais utilisée à J−30, GC6 mi-janvier, GC4b reste au
     compte à J−30. APRÈS les envois du jour, dans le même `after` : une carte remise ce matin
     n'est jamais rappelée le même jour. Même garde de mode, même verrou, ne lève jamais. */
  after(() =>
    import("@/lib/atelier/carteServeur").then(async (m) => {
      await m.envoyerCartesProgrammees(makeSupabase());
      await m.envoyerRappelsCartes(makeSupabase());
    }),
  );

  try {
    const supabase = makeSupabase();

    /* `etat_maj_le` croissant : le dossier qui attend depuis le plus
       longtemps passe en premier — c'est aussi l'ordre d'urgence de /admin. */
    const { data: dossiers, error: errSel } = await lireNumerosMail<NumeroPourReleve[] | null>((champs) =>
      supabase
        .from("numeros")
        .select(champs)
        .in("etat", ETATS_BALAYES)
        /* T-113 : un dossier archivé n'a plus de page. Lui écrire, c'est
           envoyer un lien mort (et réveiller un dossier de test : relevé par
           la recette du 16/11, des dossiers archivés restaient balayés). */
        .is("archive_le", null)
        .order("etat_maj_le", { ascending: true })
        .limit(MAX_DOSSIERS)
        .returns<NumeroPourReleve[]>(),
    );

    if (errSel) {
      console.error("[atelier/relever] lecture échouée", errSel.code, errSel.message);
      return NextResponse.json({ error: "internal" }, { status: 500 });
    }

    /* T-113 — un dossier archivé ne reçoit plus rien : ni relance, ni
       auto-validation. Filtré en mémoire, pour ne pas toucher au select et à
       son repli. */
    const archives = await lireIdsArchives(supabase);
    /* 02/12 — un dossier d'essai (un envoi coupé en local) ne reçoit plus
       rien de la production : sans ce filtre, un test local faisait partir
       un vrai mail le lendemain matin (lib/atelier/essai.ts). */
    const essais = await lireIdsEssai(supabase);
    const lignes = (dossiers ?? []).filter((d) => !archives.has(d.id) && !essais.has(d.id));

    /* Un seul aller-retour pour TOUT ce qui est déjà parti, avec les dates :
       M3b se décide sur l'âge de M3, et le garde-fou de chaîne sur la simple
       présence du prédécesseur. Sans ce pré-chargement, il faudrait une
       requête par dossier. */
    const envoyesParDossier = new Map<string, Envoyes>();
    if (lignes.length) {
      const { data: envois } = await supabase
        .from("mails_envoyes")
        .select("numero_id, code, envoye_le")
        .in("numero_id", lignes.map((d) => d.id))
        .returns<Array<{ numero_id: string; code: string; envoye_le: string }>>();
      for (const e of envois ?? []) {
        const m = envoyesParDossier.get(e.numero_id) ?? new Map<string, string>();
        m.set(e.code, e.envoye_le);
        envoyesParDossier.set(e.numero_id, m);
      }
    }

    const maintenant = new Date();

    /* ── la preuve d'un M4 tombé (05/09) ───────────────────────────────
       Une seule requête, et seulement s'il existe un dossier payé sans M4.
       Sur une base normale la liste est vide et rien ne part : un dossier
       payé a reçu son mail dans la seconde, au webhook.
       On lit le JOURNAL, pas l'absence : c'est `mail_echec` qui distingue
       « Brevo a refusé » de « état forcé à la main pendant un test », et
       cette distinction est toute la sécurité de la réparation. */
    const candidatsM4 = lignes.filter(
      (d) => ETATS_REPARABLES_M4.includes(d.etat) && !envoyesParDossier.get(d.id)?.has("M4"),
    );
    const m4EnEchec = new Set<string>();
    if (candidatsM4.length) {
      const { data: evts, error: errM4 } = await supabase
        .from("evenements")
        .select("numero_id")
        .eq("type", "mail_echec")
        .contains("payload", { code: "M4" })
        .in("numero_id", candidatsM4.map((d) => d.id))
        .returns<Array<{ numero_id: string }>>();
      /* Une lecture ratée ne répare rien — jamais l'inverse : sans la
         preuve de l'échec, on n'envoie pas « paiement reçu ». */
      if (errM4) console.error("[atelier/relever] lecture mail_echec M4", errM4.code, errM4.message);
      for (const e of evts ?? []) m4EnEchec.add(e.numero_id);
    }

    /* ── T-076 : les jalons de rétention, pour les seuls dossiers concernés ──
       La date du dépôt vit dans `evenements` et celle de la dernière photo
       dans `photos` : deux requêtes de plus. Le pré-tri les évite pour la
       quasi-totalité du balayage — il calcule l'âge sans elles, ce qui est un
       MAJORANT (un jalon ne peut que rajeunir un dossier), donc rien ne peut
       passer au travers. Sur une base de dossiers récents, la liste est vide
       et aucune des deux requêtes ne part. */
    const candidats = lignes.filter((d) => meriteUnRegardDeRetention(d, maintenant));
    const jalonsPar: Map<string, Jalons> = candidats.length
      ? await lireJalons(supabase, candidats.map((d) => d.id))
      : new Map();

    const envoyes: Array<{ code: string; token: string; titre: string | null }> = [];
    const incomplets: Array<{ code: string; token: string; manque: string[] }> = [];
    const echecs: Array<{ code: string; token: string }> = [];
    /* T-007 — le mail dont la variable BREVO_TEMPLATE_<CODE>_ID manque. Rangé
       À PART des échecs : un échec Brevo se réessaie tout seul, un template
       absent ne guérira JAMAIS sans un geste sur Vercel. Les confondre, c'est
       attendre une guérison qui ne viendra pas. */
    const sansTemplate: Array<{ code: string; token: string }> = [];
    const autoValides: Array<{ token: string; titre: string | null }> = [];

    for (const d of lignes) {
      const dejaPartis = envoyesParDossier.get(d.id) ?? new Map<string, string>();

      /* ── l'auto-validation, AVANT les mails ───────────────────────────
         Le dossier change d'état : lui envoyer M5 dans la même passe serait
         annoncer une maquette qu'on vient de valider d'office. Rien ne part
         en `validee` (T-120) : M6 partira quand l'atelier passera la commande
         d'impression, comme pour une validation cliquée. */
      if (doitAutoValider(d, dejaPartis, maintenant)) {
        const quand = maintenant.toISOString();
        const { data: maj } = await supabase
          .from("numeros")
          .update({ etat: "validee", valide_le: quand, valide_par: "auto", etat_maj_le: quand })
          .eq("id", d.id)
          .eq("etat", "maquette_prete")
          .select("id");

        if (maj?.length) {
          /* Invariant nº6 — et ici, c'est la seule trace qu'une impression a
             été lancée sans réponse de la cliente. */
          await logEvenement(supabase, d.id, "etat_change", {
            de: "maquette_prete",
            vers: "validee",
            par: "auto",
            source: "releve_j7",
          });
          autoValides.push({ token: d.token, titre: d.titre });
        }
        continue;
      }

      /* ── la réparation de M4, avant tout le reste ──────────────────
         Elle ne passe que sur un dossier payé dont le journal porte
         `mail_echec` pour M4. `codesPour` n'en sait rien et n'a pas à en
         savoir : « paiement reçu » n'est pas un mail qu'on décide sur un
         état, c'est un mail qu'on répare sur une preuve. */
      if (doitRattraperM4(d, dejaPartis, m4EnEchec.has(d.id))) {
        const manque = manquePour("M4", d);
        if (manque.length) {
          incomplets.push({ code: "M4", token: d.token, manque });
        } else {
          /* Le récapitulatif carte et crédit suit le M4 réparé (vide sans carte). */
          const recapCarte = await import("@/lib/atelier/carteServeur").then((m) => m.parametresM4Carte(supabase, d.id));
          const r = await envoyerMailAtelier(supabase, "M4", d, recapCarte);
          if (r.statut === "envoye") envoyes.push({ code: "M4", token: d.token, titre: d.titre });
          else if (r.statut === "sans_template") sansTemplate.push({ code: "M4", token: d.token });
          else if (r.statut !== "deja_envoye") echecs.push({ code: "M4", token: d.token });
        }
      }

      /* Vide pour l'immense majorité des dossiers : seuls ceux qui approchent
         des 90 jours ont vu leurs jalons chargés. */
      const jalons = jalonsPar.get(d.id);

      for (const code of codesPour(d, dejaPartis, maintenant, jalons)) {
        /* Signalé plutôt qu'envoyé. C'est le cas le plus utile de toute la
           route : un dossier passé en état 2 sans son aperçu ou sans son
           palier ressort ici, et l'atelier voit tout de suite ce qui manque
           au lieu d'attendre un mail qui ne partira jamais. */
        const manque = manquePour(code as CodeMail, d);
        if (manque.length) {
          incomplets.push({ code, token: d.token, manque });
          continue;
        }

        const r = await envoyerMailAtelier(supabase, code as CodeMail, d, undefined, jalons);
        if (r.statut === "envoye") envoyes.push({ code, token: d.token, titre: d.titre });
        else if (r.statut === "sans_template") sansTemplate.push({ code, token: d.token });
        else if (r.statut !== "deja_envoye") echecs.push({ code, token: d.token });
      }
    }

    const resume = {
      examines: lignes.length,
      envoyes,
      autoValides,
      incomplets,
      echecs,
      sansTemplate,
      /* Le balayage a-t-il été tronqué ? Un plafond silencieux se lirait
         comme « tout est traité ». */
      tronque: lignes.length >= MAX_DOSSIERS,
    };
    /* ⚠️ Le journal ne porte JAMAIS un token entier (T-041). `src/app/api/CLAUDE.md` :
       « le token de 32 caracteres EST l'identite. Ne jamais l'exposer dans une URL
       partageable, UN LOG ou un mail autre que celui de sa cliente. » La releve
       balaie jusqu'a 200 dossiers chaque matin : les journaux Vercel accumulaient
       le mot de passe permanent de chaque cliente, et qui les lit ouvre son dossier,
       ses photos et son adresse.
       Six caracteres suffisent a rapprocher une ligne de journal d'un dossier dans
       l'atelier, et ne permettent pas d'y entrer.
       La REPONSE, elle, garde les tokens entiers : elle n'est lisible qu'avec le
       secret, et changer sa forme casserait ce qui la consomme. */
    const abrege = (s: string) => `${s.slice(0, 6)}…`;
    console.log(
      "[atelier/relever]",
      JSON.stringify({
        ...resume,
        envoyes: resume.envoyes.map((e) => ({ ...e, token: abrege(e.token) })),
        incomplets: resume.incomplets.map((e) => ({ ...e, token: abrege(e.token) })),
        echecs: resume.echecs.map((e) => ({ ...e, token: abrege(e.token) })),
        sansTemplate: resume.sansTemplate.map((e) => ({ ...e, token: abrege(e.token) })),
        autoValides: resume.autoValides.map((e) => ({ ...e, token: abrege(e.token) })),
      }),
    );

    return NextResponse.json(resume, { status: 200 });
  } catch (err) {
    console.error("[atelier/relever] exception", (err as Error)?.message);
    return NextResponse.json({ error: "internal" }, { status: 500 });
  }
}

export const POST = relever;
/* Le cron Vercel n'émet que des GET. Même traitement, même verrou. */
export const GET = relever;
