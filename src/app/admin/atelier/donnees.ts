/**
 * Tout ce que le back-office de l'atelier LIT.
 *
 * Service key, donc strictement serveur : ce fichier n'est importé QUE par des
 * composants serveur (aucun "use client" dans la chaîne d'import), et il tire
 * @/lib/supabase, qui lit SUPABASE_SERVICE_KEY. Une seule règle qui ne bouge pas :
 * ce fichier ne fait AUCUNE écriture. Les écritures vivent dans
 * /api/admin/atelier/*, et nulle part ailleurs.
 *
 * Le volume est faible (quelques dizaines de dossiers) : on lit large et on
 * agrège en mémoire plutôt que d'empiler des vues SQL qu'il faudrait
 * maintenir. Le jour où ça pique, ce sera une bonne nouvelle.
 */

import { origineValide } from "@/lib/cockpit/agregat";
import type { SupabaseClient } from "@supabase/supabase-js";
import { makeSupabase } from "@/lib/supabase";
import { canonicalizeEmail } from "@/lib/email";
import { signerGet } from "@/lib/atelier/r2";
import { etatGenerationSouvenir } from "@/lib/atelier/souvenir";
import { doublonsParPhoto, groupesDeDoublons } from "@/lib/atelier/empreinte";
import { EVT_DOUBLONS_AILLEURS, cumulerDoublonsAilleurs } from "@/lib/atelier/doublonsAilleurs";
import {
  resoudreApercu,
  lireDoublesBrutes,
  lirePlanchesBrutes,
  lireCadrages,
  dernierChoixCouverture,
  dernierChoixCouvertureDate,
  type ChoixCouverture,
} from "@/lib/atelier/apercu";
import { eurosDuDossier, type PalierCle } from "@/lib/atelier/prix";
import { quantiteDuDossier } from "@/lib/atelier/exemplaires";
import { territoireHorsTvaUE } from "@/lib/atelier/pays";
import { normaliserFinition } from "@/lib/atelier/impression";
import {
  ETAPE_ETAT,
  ETATS,
  LIBELLE_ETAT,
  actionsDepuis,
  type Etat,
} from "@/lib/atelier/transitions";
import { compter, comparerUrgence, urgencePour, etapeDepot, type EtapeDepot } from "@/lib/atelier/urgence";
import { raconter } from "@/lib/atelier/recit";
import { dernierMailParti, depuisEnMots, evaluerRelance } from "@/lib/atelier/relance";
import {
  codesPour,
  templateExiste,
  OBJET_MAIL,
  type Envoyes,
  type NumeroPourReleve,
} from "@/lib/atelier/mails";
import { construireParcours } from "@/lib/atelier/parcours";
import { prochaineEtape } from "@/lib/atelier/prochaineEtape";
import { debutFenetre, releverArrivees, type EvenementArrivee } from "@/lib/atelier/arrivees";
import { verdictSuppression } from "@/lib/atelier/archive";
import { genreNote } from "@/lib/atelier/carnet";
import {
  EVT_CODE_CREE,
  EVT_FONDATEUR_RATTACHE,
  numeroRattache,
  EVT_CODE_INVALIDE,
  codeDansLeJournal,
  codesInvalides,
} from "@/lib/atelier/fondatrice";
import { prenomDe } from "@/lib/admin-auth";
import type {
  ActiviteVue,
  AdresseVue,
  ArriveeVue,
  FluxVue,
  ColonneVue,
  ClientVue,
  EvenementVue,
  Fiche,
  LigneDossier,
  MailVue,
  NoteVue,
  PhotoVue,
  VueListe,
} from "./types";

const CHAMPS_LIGNE =
  "token, titre, prenom, email, email_canonical, etat, nb_photos, nb_pages, palier, consent_photos, created_at, etat_maj_le, stripe_payment_intent, retouches_demandees_le";

type RangeeNumero = {
  id?: string;
  token: string;
  titre: string | null;
  prenom: string | null;
  email: string | null;
  email_canonical: string | null;
  etat: Etat;
  nb_photos: number | null;
  nb_pages: number | null;
  palier: PalierCle | null;
  /* Le SEUL signal serveur du dépôt terminé (cf. urgence.ts, etapeDepot). */
  consent_photos: boolean | null;
  created_at: string | null;
  etat_maj_le: string | null;
  stripe_payment_intent: string | null;
  /* T2-13 — la date du clic « j'ai noté des retouches », ou null. */
  retouches_demandees_le?: string | null;
  /* Clé du compte qui a le dossier en main, ou null. Absente tant que la
     migration 20260826 n'est pas passée (cf. lireNumeros). */
  en_charge?: string | null;
  /* Le prix GELÉ à la publication de l'aperçu, et la livraison à venir
     (migration 20260910). Absentes tant qu'elle n'est pas passée : la liste
     retombe alors sur la grille, comme avant le gel. */
  prix_centimes?: number | null;
  livraison_centimes?: number | null;
  pays_livraison?: string | null;
  livraison_niveau?: string | null;
  /* T-113 — archivé à cette date (migration 20260914). Absente tant qu'elle
     n'est pas passée : premier niveau de repli de `lireNumeros`. */
  archive_le?: string | null;
};

/* Les trois colonnes du 10/09, isolées : elles se retirent d'un bloc au
   premier niveau de repli de `lireNumeros`. */
const CHAMPS_PRIX = "prix_centimes, livraison_centimes, pays_livraison, livraison_niveau";

/**
 * Ce qui partira si on déclenche cette action, MAINTENANT, sur CE dossier.
 *
 * On ne le déclare pas : on le demande à la règle d'envoi, en projetant le
 * dossier dans son état d'arrivée. C'est la seule façon d'être d'accord avec
 * ce qui se passera réellement une seconde plus tard — une liste écrite à la
 * main mentait déjà sur trois actions sur sept.
 *
 * `etat_maj_le` est projeté à maintenant, sinon un mail conditionné à l'âge
 * de l'état (M8, trois jours après la livraison) serait annoncé comme
 * immédiat.
 */
function mailDeLAction(
  vers: Etat,
  r: RangeeNumero,
  envoyes: Envoyes,
  maintenant: Date,
): { code: string; absent: boolean } | null {
  const projete = {
    ...(r as unknown as NumeroPourReleve),
    etat: vers,
    etat_maj_le: maintenant.toISOString(),
  };
  const code = codesPour(projete, envoyes, maintenant)[0];
  return code ? { code, absent: !templateExiste(code) } : null;
}

/* Une copie de la carte des envois, sans un code — pour projeter la levée
   d'un verrou (republication après retouches) sans toucher l'original. */
function sans(envoyes: Envoyes, code: string): Envoyes {
  const copie = new Map(envoyes);
  copie.delete(code);
  return copie;
}

function versLigne(
  r: RangeeNumero,
  maintenant: Date,
  rembourse: boolean,
  nouveau = false,
  envoyes: Envoyes = new Map(),
  emailRebond = false,
  /* T-091 — la cliente a envoyé la feuille d'ajustement à l'état 2. Non porté
     par une colonne : lu dans le journal (evenements), comme le remboursement
     et le rebond. `ajustementLe` date le libellé depuis la demande. */
  aAjustement = false,
  ajustementLe: string | null = null,
  /* T-093 — ce que le client a répondu sur sa couverture. Lu dans le journal
     (evenements), comme le remboursement, le rebond et l'ajustement : aucune
     colonne, aucune migration. `null` = il n'a rien dit, ce qui n'est PAS la
     même chose que « il n'a pas d'avis ». */
  choixCouverture: ChoixCouverture | null = null,
): LigneDossier {
  /* T-113 — archivé : la ligne existe (filtre « Archivés »), mais elle n'a
     ni action ni relance, et n'est jamais « nouvelle ». */
  const archiveLe = r.archive_le ?? null;
  const nbPhotos = r.nb_photos ?? 0;
  /* La question ne se pose QU'À L'ÉTAT 1 : une fois l'aperçu publié, ni le
     compteur de photos ni le consentement ne disent plus rien de l'avancement.
     Ailleurs, le dépôt est terminé par construction. */
  const depot: EtapeDepot =
    r.etat === "photos_recues" ? etapeDepot(r.consent_photos ?? null, nbPhotos) : "termine";
  /* T2-13 — la question ne se pose qu'à l'état 4 : ailleurs la colonne est
     un reliquat (elle est remise à null à la republication). */
  const retouches = r.etat === "maquette_prete" && Boolean(r.retouches_demandees_le);
  const ajustement = r.etat === "apercu_pret" && aAjustement;
  const u = urgencePour(r.etat, r.etat_maj_le, maintenant, {
    depot,
    retouches,
    ajustement,
    ajustementLe,
  });
  /* MÊMES options que l'urgence : la colonne « Prochaine étape » et la pile
     lisent le même dossier, elles ne peuvent pas se contredire. */
  const prochaine = prochaineEtape(r.etat, { depot, retouches, ajustement });

  /* La relance manuelle et le « dernier mot » viennent de la MÊME lecture de
     `mails_envoyes` que la projection des actions : `envoyes` est déjà là, et
     ces deux colonnes ne coûtent donc pas un aller-retour de plus. */
  const relanceCalc = evaluerRelance({
    etat: r.etat,
    depot,
    paye: Boolean(r.stripe_payment_intent),
    emailRebond,
    email: r.email,
    envoyes,
    maintenant,
  });
  const dernier = dernierMailParti(envoyes);

  return {
    numeroId: r.id ?? "",
    token: r.token,
    titre: r.titre,
    prenom: r.prenom,
    email: r.email,
    etat: r.etat,
    etape: ETAPE_ETAT[r.etat] ?? "?",
    libelleEtat: LIBELLE_ETAT[r.etat] ?? r.etat,
    nbPhotos,
    nbPages: r.nb_pages,
    /* Le prix gelé du dossier d'abord : la liste doit montrer ce que la
       cliente a vu, pas ce que la grille dirait aujourd'hui. */
    euros: eurosDuDossier(r),
    /* Vient de CHAMPS_PRIX, déjà lu par `lireNumeros` (avec son repli 42703
       si la migration 20260910 n'est pas passée). */
    pays: r.pays_livraison ?? null,
    /* Même origine que le pays (CHAMPS_PRIX, repli 42703 compris) : la liste
       et la fiche lisent le port gelé, elles ne le recalculent jamais. */
    livraisonCentimes: r.livraison_centimes ?? null,
    createdAt: r.created_at,
    etatMajLe: r.etat_maj_le,
    urgence: {
      pile: u.pile,
      libelle: u.libelle,
      promesse: u.promesse,
      enRetard: u.pile === "retard",
      age: u.age,
    },
    prochaine,
    archiveLe,
    depot,
    enCharge: r.en_charge ?? null,
    paye: Boolean(r.stripe_payment_intent),
    rembourse,
    emailRebond,
    couvertureChoisie: choixCouverture,
    nouveau: archiveLe ? false : nouveau,
    relance: archiveLe
      ? { possible: false, raison: "Ce dossier est archivé.", pertinent: false }
      : relanceCalc.possible
      ? {
          possible: true,
          libelle: relanceCalc.libelle,
          /* Ce que le client va LIRE, pas le code du mail : « M3b » n'apprend
             rien à qui n'a pas le PRD sous les yeux. */
          objet: OBJET_MAIL[relanceCalc.code],
          rang: relanceCalc.rang,
        }
      : { possible: false, raison: relanceCalc.raison, pertinent: relanceCalc.pertinent },
    dernierMot: {
      depuis: dernier ? depuisEnMots(dernier.iso, maintenant) : null,
      quoi: dernier ? (OBJET_MAIL[dernier.code as keyof typeof OBJET_MAIL] ?? null) : null,
      rebond: emailRebond,
    },
    actions: (archiveLe ? [] : actionsDepuis(r.etat)).map((a) => ({
      cle: a.cle,
      /* ── T-134 — PUBLIER ET REPUBLIER NE SONT PAS LE MÊME GESTE ──────
         La table des transitions porte UN libellé par action, et c'est
         volontaire : elle décrit des gestes, pas des situations. Mais
         `publier_maquette` part de deux états, et depuis `maquette_prete`
         elle REpublie. L'écrire ici, là où l'état est connu, évite deux
         entrées dans la table pour une seule règle.
         Les mots sont ceux de la colonne « Prochaine étape »
         (`prochaineEtape.ts`) : les deux écrans ne peuvent pas diverger. */
      libelle:
        a.cle === "publier_maquette" && r.etat === "maquette_prete"
          ? retouches
            ? "Republier la maquette corrigée"
            : "Republier la maquette"
          : a.libelle,
      explication:
        a.cle === "publier_maquette" && r.etat === "maquette_prete"
          ? retouches
            ? "Le client a demandé des corrections. Coche « j'ai corrigé » pour lui annoncer qu'elles sont faites : son délai de 7 jours repart de zéro."
            : "Remplace ce que le client voit. Sans cocher « j'ai corrigé », aucun mail ne part : c'est une mise à jour silencieuse."
          : a.explication,
      vers: a.vers,
      /* T2-13 — republier après retouches lèvera le verrou M5 (la route le
         supprime avant la relève) : la projection doit le savoir, sinon
         l'écran annoncerait « aucun mail » alors que M5 repart. */
      mail: mailDeLAction(
        a.vers,
        r,
        a.cle === "publier_maquette" && retouches ? sans(envoyes, "M5") : envoyes,
        maintenant,
      ),
      note: a.note,
    })),
  };
}

/* Les neuf colonnes, dans l'ordre du parcours. Constante : elles ne
   dépendent d'aucune donnée. */
export const COLONNES: ColonneVue[] = ETATS.map((etat) => ({
  etat,
  etape: ETAPE_ETAT[etat],
  titre: LIBELLE_ETAT[etat],
}));

/**
 * Les dossiers, avec `en_charge` si la colonne existe.
 *
 * ══════════════════════════════════════════════════════════════════════════
 * POURQUOI CE REPLI PLUTÔT QU'UN SIMPLE SELECT
 *
 * `en_charge` arrive par la migration 20260826. Entre le déploiement du code
 * et le passage de la migration, il y a une fenêtre — quelques minutes, ou
 * quelques heures si personne n'est devant sa machine. Un `select` qui nomme
 * une colonne absente ne dégrade pas : PostgREST répond 42703 et la requête
 * ENTIÈRE échoue. Toute la table de travail tomberait, pas seulement le
 * sélecteur de la personne en charge.
 *
 * On tente donc avec, et on retombe sans. Une requête dans le cas normal,
 * deux seulement pendant la fenêtre. C'est le même principe que
 * `notesIndisponibles` : l'écran dit ce qui manque au lieu de mentir ou de
 * s'effondrer.
 * ══════════════════════════════════════════════════════════════════════════
 */
export type RangeePhoto = {
  id: string;
  r2_key: string;
  nom_origine: string | null;
  taille: number | null;
  created_at: string | null;
  /* D7 — absente tant que la migration 20260830 n'est pas passée. */
  vignette_key?: string | null;
  /* T-123 — absentes tant que la migration 20260921 n'est pas passée. */
  ordre?: number;
  largeur?: number | null;
  hauteur?: number | null;
  prise_le?: string | null;
  appareil?: string | null;
  gps_lat?: number | null;
  gps_lon?: number | null;
  empreinte?: string | null;
  luminance?: number | null;
  lieu_ville?: string | null;
  lieu_pays?: string | null;
  metadonnees_le?: string | null;
};

/* T-123 — les colonnes de la migration 20260921, tentées en premier. */
const COLONNES_METADONNEES =
  "largeur, hauteur, prise_le, appareil, gps_lat, gps_lon, empreinte, luminance, lieu_ville, lieu_pays, metadonnees_le";

/**
 * Les photos d'un dossier, avec `vignette_key` si la colonne existe.
 *
 * Même repli que `lireNumeros()`, pour la même raison et avec un enjeu plus
 * direct : un `select` qui nomme une colonne absente échoue ENTIÈREMENT
 * (PostgREST, 42703). Sans ce repli, la fiche d'un dossier n'afficherait
 * AUCUNE photo entre le déploiement du code et le passage de la migration —
 * pas « des photos sans vignettes », zéro photo.
 *
 * Une requête dans le cas normal, deux pendant la fenêtre. Le jour où la
 * migration est acquise partout, ce repli peut disparaître ; il ne coûte
 * rien en attendant.
 */
export async function lirePhotos(
  supabase: SupabaseClient,
  numeroId: string,
): Promise<{ data: RangeePhoto[] | null }> {
  /* T-123 — trois paliers, du plus complet au plus ancien : avec les
     métadonnées (migration 20260921), avec la seule vignette (20260830),
     sans rien. Chaque palier ne tombe que sur 42703 : une autre erreur est
     une vraie panne, on ne la masque pas derrière un repli. */
  const complet = await supabase
    .from("photos")
    .select(`id, r2_key, nom_origine, taille, ordre, created_at, vignette_key, ${COLONNES_METADONNEES}`)
    .eq("numero_id", numeroId)
    /* Une ligne déclarée sans confirmation (`taille` NULL) n'est pas une photo reçue : la fiche
       comptait les envois interrompus (77 pour 47), avec des vignettes en 404. */
    .not("taille", "is", null)
    .order("ordre", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .returns<RangeePhoto[]>();

  if (!complet.error) return { data: complet.data };
  if (complet.error.code !== "42703") {
    console.error("[admin/atelier] lecture photos échouée", complet.error.code, complet.error.message);
    return { data: [] };
  }

  const avec = await supabase
    .from("photos")
    .select("id, r2_key, nom_origine, taille, ordre, created_at, vignette_key")
    .eq("numero_id", numeroId)
    .not("taille", "is", null)
    /* T-114 : le rang d'abord, puis l'arrivée, puis l'id — deux rangs égaux
       (deux appareils en même temps) se rangent toujours pareil. */
    .order("ordre", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .returns<RangeePhoto[]>();

  if (!avec.error) return { data: avec.data };

  if (avec.error.code !== "42703") {
    console.error("[admin/atelier] lecture photos échouée", avec.error.code, avec.error.message);
    return { data: [] };
  }

  const sans = await supabase
    .from("photos")
    .select("id, r2_key, nom_origine, taille, ordre, created_at")
    .eq("numero_id", numeroId)
    .not("taille", "is", null)
    /* T-114 : le rang d'abord, puis l'arrivée, puis l'id — deux rangs égaux
       (deux appareils en même temps) se rangent toujours pareil. */
    .order("ordre", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .returns<RangeePhoto[]>();

  if (sans.error) {
    console.error("[admin/atelier] lecture photos échouée", sans.error.code, sans.error.message);
    return { data: [] };
  }
  return { data: sans.data };
}

async function lireNumeros(
  supabase: SupabaseClient,
): Promise<{ rangees: RangeeNumero[]; enChargeAbsent: boolean; archiveAbsent: boolean }> {
  const lire = (champs: string) =>
    supabase
      .from("numeros")
      .select(champs)
      .order("etat_maj_le", { ascending: true })
      .returns<RangeeNumero[]>();

  /* Quatre niveaux, du plus complet au plus ancien : `archive_le` (20260914),
     puis le prix gelé (20260910), puis `en_charge` (20260826), puis le socle.
     Chaque niveau ne coûte un aller-retour de plus que dans la fenêtre où sa
     migration manque. */
  const tout = await lire(`id, ${CHAMPS_LIGNE}, ${CHAMPS_PRIX}, en_charge, archive_le`);
  if (!tout.error) return { rangees: tout.data ?? [], enChargeAbsent: false, archiveAbsent: false };

  /* 42703 = undefined_column. Toute autre erreur est une vraie panne : on la
     journalise et on rend une liste vide, comme avant. */
  if (tout.error.code !== "42703") {
    console.error("[admin/atelier] lecture liste échouée", tout.error.code, tout.error.message);
    return { rangees: [], enChargeAbsent: false, archiveAbsent: false };
  }

  const complet = await lire(`id, ${CHAMPS_LIGNE}, ${CHAMPS_PRIX}, en_charge`);
  if (!complet.error) return { rangees: complet.data ?? [], enChargeAbsent: false, archiveAbsent: true };

  if (complet.error.code !== "42703") {
    console.error("[admin/atelier] lecture liste échouée", complet.error.code, complet.error.message);
    return { rangees: [], enChargeAbsent: false, archiveAbsent: true };
  }

  const avec = await lire(`id, ${CHAMPS_LIGNE}, en_charge`);
  if (!avec.error) return { rangees: avec.data ?? [], enChargeAbsent: false, archiveAbsent: true };

  if (avec.error.code !== "42703") {
    console.error("[admin/atelier] lecture liste échouée", avec.error.code, avec.error.message);
    return { rangees: [], enChargeAbsent: false, archiveAbsent: true };
  }

  const sans = await lire(`id, ${CHAMPS_LIGNE}`);

  if (sans.error) {
    console.error("[admin/atelier] lecture liste échouée", sans.error.code, sans.error.message);
    return { rangees: [], enChargeAbsent: true, archiveAbsent: true };
  }
  return { rangees: sans.data ?? [], enChargeAbsent: true, archiveAbsent: true };
}

/* ─────────────────────────────── la liste ─────────────────────────────── */

export async function chargerListe(identite: { cle: string; prenom: string }): Promise<VueListe> {
  const supabase = makeSupabase();
  const maintenant = new Date();

  const { rangees, enChargeAbsent, archiveAbsent } = await lireNumeros(supabase);

  /* Un remboursement ne change AUCUN état, volontairement : rembourser avant
     impression et après livraison ne veulent pas dire la même chose (cf.
     paiement.ts). Conséquence : rien ne le montre nulle part. On va donc le
     chercher dans le journal, en une requête, pour l'afficher. */
  const rembourses = new Set<string>();
  /* Même raison, même forme : un rebond ne change aucun état non plus. Sans
     cette lecture, un dossier dont l'adresse est morte se présente comme
     n'importe quel autre — c'est exactement ce qui le rend coûteux. Les deux
     types partent dans LA MÊME requête : ils se lisent au même endroit, et
     doubler l'aller-retour pour une poignée de lignes serait payer deux fois
     la même latence à chaque ouverture de la table de travail. */
  const rebonds = new Set<string>();
  /* T-091 — la feuille d'ajustement de l'état 2 ne pose AUCUNE colonne : elle
     vit dans le journal, comme le remboursement et le rebond. On garde, par
     dossier, la date de la DERNIÈRE demande, pour dater le libellé de la pile.
     Lue dans la MÊME requête : un aller-retour de plus par ouverture de la
     table de travail se paie à chaque fois. */
  const ajustements = new Map<string, string>();
  /* T-093 (11/09/2026) — le choix de couverture du client. Mathias : « nous,
     on reçoit la demande où ? » Nulle part : elle vivait dans le journal du
     dossier, donc seulement pour qui l'ouvrait ET descendait jusqu'en bas.
     Elle se lit maintenant sur la LIGNE, en un tag.
     MÊME PATRON, MÊME REQUÊTE que le rebond et l'ajustement : un type de plus
     dans le `.in`, pas un aller-retour de plus. Une requête par ligne aurait
     coûté une latence par dossier à chaque ouverture de la table de travail.
     ⚠️ `payload` rejoint le select POUR ÇA : le rang (ou « indifferent ») y
     vit, aucune colonne ne le porte. Les trois autres types n'en font rien. */
  const choixCouvertures = new Map<string, ChoixCouverture>();
  const ids = rangees.map((r) => r.id).filter(Boolean) as string[];

  /* ── LES QUATRE LECTURES PARTENT ENSEMBLE ──────────────────────────────
     Elles ne dépendent que de `rangees` (déjà là) et les unes des autres :
     pas du tout. Enchaînées, la table de travail payait quatre latences
     l'une après l'autre à chaque ouverture ET à chaque rafraîchissement
     automatique, c'est-à-dire toutes les minutes.
     ⚠️ Le patron n'est pas neuf : `chargerFiche`, trois cents lignes plus
     bas, fait déjà exactement ça pour les photos, le journal, les mails et
     les notes d'un dossier. C'est la liste qui était en retard.
     `lireNumeros` reste SEULE et AVANT : tout le reste a besoin de ses ids. */
  const [marques, journal, lecture, envoyesPar] = await Promise.all([
    ids.length
      ? supabase
          .from("evenements")
          .select("numero_id, type, payload, created_at")
          .in("type", ["remboursement", "email_rebond", "ajustement_demande", "couverture_choisie"])
          .in("numero_id", ids)
          .returns<
            Array<{
              numero_id: string;
              type: string;
              payload: Record<string, unknown> | null;
              created_at: string;
            }>
          >()
      : Promise.resolve({ data: [] as Array<{ numero_id: string; type: string; payload: Record<string, unknown> | null; created_at: string }> }),
    chargerJournalRecent(supabase, rangees, maintenant),
    chargerVus(supabase, identite.cle),
    /* Ce qui est déjà parti, pour TOUS les dossiers en une requête : la règle
       d'envoi en a besoin pour dire, ligne par ligne, quel mail partirait, et
       la relance manuelle pour savoir combien sont déjà parties. */
    chargerEnvoyes(supabase, ids),
  ]);
  const { vus, marqueurAbsent } = lecture;

  {
    const remb = marques.data;
    /* Le dernier mot par dossier : on regroupe d'abord, et c'est la MÊME
       fonction pure que la fiche qui tranche (`dernierChoixCouverture`), pas
       une seconde règle écrite ici. Deux règles auraient fini par se
       contredire entre la liste et la fiche du même dossier. */
    const choixParDossier = new Map<string, Array<{ type: string; payload: Record<string, unknown> | null; created_at: string }>>();
    for (const e of remb ?? []) {
      if (e.type === "remboursement") rembourses.add(e.numero_id);
      else if (e.type === "email_rebond") rebonds.add(e.numero_id);
      else if (e.type === "couverture_choisie") {
        const lignes = choixParDossier.get(e.numero_id) ?? [];
        lignes.push(e);
        choixParDossier.set(e.numero_id, lignes);
      } else {
        /* Plusieurs demandes possibles : on garde la plus récente. */
        const vu = ajustements.get(e.numero_id);
        if (!vu || e.created_at > vu) ajustements.set(e.numero_id, e.created_at);
      }
    }
    for (const [numeroId, choisis] of choixParDossier) {
      const choix = dernierChoixCouverture(choisis);
      if (choix) choixCouvertures.set(numeroId, choix);
    }
  }

  /* Une seule évaluation d'urgence par dossier : elle sert au tri, aux
     compteurs du bandeau et à l'affichage. La recalculer trois fois serait
     trois occasions de diverger. */
  const evaluees = rangees.map((r) => {
    const ajustementLe = r.id ? ajustements.get(r.id) ?? null : null;
    return {
      ligne: versLigne(
        r,
        maintenant,
        r.id ? rembourses.has(r.id) : false,
        estNouveau(r, vus, marqueurAbsent, maintenant),
        envoyesPar.get(r.id ?? "") ?? new Map(),
        r.id ? rebonds.has(r.id) : false,
        ajustementLe !== null,
        ajustementLe,
        (r.id ? choixCouvertures.get(r.id) : undefined) ?? null,
      ),
      /* Le tri et les compteurs lisent la MÊME urgence que l'affichage : la
         balle qui change de camp (retouches à l'état 4, ajustement à l'état 2)
         doit faire remonter le dossier, pas seulement changer son libellé. */
      urgence: urgencePour(r.etat, r.etat_maj_le, maintenant, {
        depot:
          r.etat === "photos_recues"
            ? etapeDepot(r.consent_photos ?? null, r.nb_photos ?? 0)
            : "termine",
        retouches: r.etat === "maquette_prete" && Boolean(r.retouches_demandees_le),
        ajustement: r.etat === "apercu_pret" && ajustementLe !== null,
        ajustementLe,
      }),
    };
  });

  evaluees.sort((a, b) => comparerUrgence(a.urgence, b.urgence));

  /* T-113 — un dossier archivé reste dans `lignes` (le filtre « Archivés »
     l'affiche), mais il ne compte NULLE PART : ni le bandeau du matin, ni la
     boîte du jour, ni les jamais-ouverts. */
  const vivants = evaluees.filter((e) => !e.ligne.archiveLe);

  return {
    lignes: evaluees.map((e) => e.ligne),
    compteurs: compter(vivants.map((e) => e.urgence)),
    colonnes: COLONNES,
    enChargeAbsent,
    archiveAbsent,
    activite: journal.activite,
    arrivees: versArrivees(journal.brut, vivants.map((e) => e.ligne), maintenant),
    fenetre: { depuis: debutFenetre(maintenant).toISOString() },
    flux: mesurerFlux(vivants.map((e) => e.ligne), marqueurAbsent),
    fetchedAt: maintenant.toISOString(),
    qui: identite.prenom,
    quiCle: identite.cle,
  };
}

/** Les mails déjà partis, par dossier, avec leurs dates (M3b en dépend). */
async function chargerEnvoyes(
  supabase: ReturnType<typeof makeSupabase>,
  ids: string[],
): Promise<Map<string, Envoyes>> {
  const par = new Map<string, Envoyes>();
  if (!ids.length) return par;
  try {
    const { data } = await supabase
      .from("mails_envoyes")
      .select("numero_id, code, envoye_le")
      .in("numero_id", ids)
      .returns<Array<{ numero_id: string; code: string; envoye_le: string }>>();
    for (const e of data ?? []) {
      const m = par.get(e.numero_id) ?? new Map<string, string>();
      m.set(e.code, e.envoye_le);
      par.set(e.numero_id, m);
    }
  } catch (err) {
    console.error("[admin/atelier] envois illisibles", (err as Error)?.message);
  }
  return par;
}

/* ─────────────────────── le marqueur de lecture ─────────────────────── */

/** Repli quand la table n'existe pas encore : « arrivé depuis moins de 24 h ». */
const REPLI_NOUVEAU_H = 24;

/**
 * Ce que CETTE personne a déjà ouvert.
 *
 * Best-effort assumé : si la migration `dossiers_vus` n'a pas encore été
 * appliquée, la requête échoue et on le DIT (`marqueurAbsent`), au lieu de
 * rendre un ensemble vide qui ferait passer tous les dossiers pour neufs sans
 * que personne ne comprenne pourquoi.
 */
async function chargerVus(
  supabase: ReturnType<typeof makeSupabase>,
  qui: string,
): Promise<{ vus: Set<string>; marqueurAbsent: boolean }> {
  try {
    const { data, error } = await supabase
      .from("dossiers_vus")
      .select("numero_id")
      .eq("qui", qui)
      .returns<Array<{ numero_id: string }>>();

    if (error) {
      console.error("[admin/atelier] dossiers_vus indisponible", error.code, error.message);
      return { vus: new Set(), marqueurAbsent: true };
    }
    return { vus: new Set((data ?? []).map((v) => v.numero_id)), marqueurAbsent: false };
  } catch (err) {
    console.error("[admin/atelier] dossiers_vus exception", (err as Error)?.message);
    return { vus: new Set(), marqueurAbsent: true };
  }
}

/**
 * Un dossier est « nouveau » tant que la personne connectée n'a pas ouvert sa
 * fiche.
 *
 * ⚠️ Un dossier dont le dépôt n'est pas terminé n'est JAMAIS marqué nouveau :
 * il n'y a rien à y voir tant qu'elle n'a pas envoyé ses photos. Le compter
 * remplirait le badge du matin de dossiers sur lesquels il n'y a rien à faire,
 * et un compteur qu'on ne croit plus ne sert à rien.
 */
function estNouveau(
  r: RangeeNumero,
  vus: Set<string>,
  marqueurAbsent: boolean,
  maintenant: Date,
): boolean {
  if ((r.nb_photos ?? 0) === 0) return false;

  if (marqueurAbsent) {
    if (!r.created_at) return false;
    const age = (maintenant.getTime() - new Date(r.created_at).getTime()) / 3_600_000;
    return age >= 0 && age < REPLI_NOUVEAU_H;
  }

  return r.id ? !vus.has(r.id) : false;
}

/* ─────────────────────────────── le flux ─────────────────────────────── */

/* Réduit au marqueur de lecture depuis le 11/09/2026 : les compteurs du jour,
   de la semaine, des dépôts non terminés et la frise sont en archive
   (archive/admin-flux-2026-09), remplacés par la boîte du jour. */
function mesurerFlux(lignes: LigneDossier[], marqueurAbsent: boolean): FluxVue {
  return {
    nouveaux: lignes.filter((l) => l.nouveau).length,
    marqueurAbsent,
  };
}

/* ─────────────────────────── la boîte du jour ─────────────────────────── */

/**
 * Les arrivées, prêtes à afficher : la règle pure (`releverArrivees`) décide
 * QUOI montrer, et on habille chaque ligne avec ce que sa ligne de liste sait
 * déjà (camp, geste, promesse), sans rien recalculer.
 */
function versArrivees(brut: EvenementArrivee[], lignes: LigneDossier[], maintenant: Date): ArriveeVue[] {
  const parId = new Map(lignes.map((l) => [l.numeroId, l]));
  const dossiers = lignes.map((l) => ({
    numeroId: l.numeroId,
    etat: l.etat,
    pile: l.urgence.pile,
    depot: l.depot,
  }));
  return releverArrivees(brut, dossiers, maintenant).flatMap((a) => {
    const l = parId.get(a.numeroId);
    if (!l) return [];
    return [
      {
        token: l.token,
        titre: l.titre,
        prenom: l.prenom,
        nbPhotos: l.nbPhotos,
        motif: a.motif,
        quoi: a.quoi,
        quand: a.quand,
        camp: l.prochaine.camp,
        geste: l.prochaine.geste,
        promesse: l.urgence.promesse,
      },
    ];
  });
}

/**
 * Le journal récent, en UNE requête pour deux lecteurs : le fil d'activité
 * (les deux derniers jours, 60 lignes) et la boîte du jour (depuis hier,
 * toutes les entrées). Les deux fenêtres se recouvrent presque toujours ;
 * une seule lecture, bornée par la plus large, et chacun prend ce qu'il lui
 * faut. Une seconde requête aurait coûté une latence de plus à chaque
 * ouverture ET à chaque rafraîchissement, donc toutes les minutes.
 *
 * ⚠️ Plafond à 200 lignes. Le journal grossit sans fin : sans borne, cette
 * requête deviendrait la plus lourde de la page. Le fil n'en garde que 60 ;
 * la boîte a besoin de tout ce qui est entré depuis hier, ce que 200 couvre
 * largement au volume actuel (une poignée d'événements par dossier et par
 * jour). Le jour où ça déborde, on le verra : la boîte perdra les plus
 * anciens, jamais les plus récents.
 *
 * Best-effort : un fil vide ne doit jamais empêcher la table de travail de
 * s'afficher.
 */
const FENETRE_ACTIVITE_H = 48;
const MAX_ACTIVITE = 60;
const MAX_JOURNAL = 200;

async function chargerJournalRecent(
  supabase: ReturnType<typeof makeSupabase>,
  rangees: RangeeNumero[],
  maintenant: Date,
): Promise<{ activite: ActiviteVue[]; brut: EvenementArrivee[] }> {
  try {
    const depuisActivite = new Date(maintenant.getTime() - FENETRE_ACTIVITE_H * 3_600_000);
    const depuisBoite = debutFenetre(maintenant);
    const depuis = new Date(Math.min(depuisActivite.getTime(), depuisBoite.getTime())).toISOString();
    const { data } = await supabase
      .from("evenements")
      .select("id, numero_id, type, payload, created_at")
      /* Même raison que sur la fiche : onze lignes d'upload noieraient la
         journée de l'atelier. */
      .neq("type", "photos_confirmees")
      .gte("created_at", depuis)
      .order("created_at", { ascending: false })
      .limit(MAX_JOURNAL)
      .returns<
        Array<{
          id: string;
          numero_id: string;
          type: string;
          payload: Record<string, unknown>;
          created_at: string;
        }>
      >();

    const parId = new Map(rangees.filter((r) => r.id).map((r) => [r.id as string, r]));

    /* Un événement dont le dossier a disparu (suppression en cascade) n'a
       plus de titre ni de lien : il ne raconte plus rien. */
    const vivants = (data ?? []).filter((e) => parId.has(e.numero_id));
    const seuilActivite = depuisActivite.toISOString();

    return {
      activite: vivants
        .filter((e) => e.created_at >= seuilActivite)
        .slice(0, MAX_ACTIVITE)
        .map((e) => {
          const n = parId.get(e.numero_id)!;
          return {
            id: e.id,
            token: n.token,
            titre: n.titre,
            createdAt: e.created_at,
            recit: raconter(e.type, e.payload ?? {}),
          };
        }),
      brut: vivants.map((e) => ({
        numeroId: e.numero_id,
        type: e.type,
        payload: e.payload ?? null,
        createdAt: e.created_at,
      })),
    };
  } catch (err) {
    console.error("[admin/atelier] journal récent indisponible", (err as Error)?.message);
    return { activite: [], brut: [] };
  }
}

/* ─────────────────────────────── la fiche ─────────────────────────────── */

/** Les DOM passent chez Stripe pour de la France (cf. prix.ts). Ici, on le voit. */
function estDom(codePostal: string | null): boolean {
  return Boolean(codePostal && /^9[78]/.test(codePostal.trim()));
}

/* ⚠️ `estDom` et `horsTvaUe` se recouvrent, et ce n'est pas un doublon à
   « nettoyer ». Les DOM sont un SOUS-ENSEMBLE des territoires hors zone TVA
   de l'UE : depuis le 01/10/2026 ils ne sont plus desservis du tout, et c'est
   le bandeau `horsTvaUe` qui le dit. `estDom` reste parce qu'il est plus
   précis dans son libellé (« département d'outre-mer ») et qu'un futur
   changement de politique pourrait rouvrir les DOM sans rouvrir les Canaries.
   La FICHE n'affiche qu'un seul des deux bandeaux : voir Fiche.tsx. */

function versAdresse(brut: unknown): AdresseVue | null {
  if (!brut || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  /* Stripe renvoie soit { name, address: {...} }, soit l'adresse à plat selon
     l'endroit d'où on la recopie. On accepte les deux plutôt que d'imposer
     une forme à un objet qu'on ne fabrique pas. */
  const a = (o.address && typeof o.address === "object" ? o.address : o) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const codePostal = s(a.postal_code) ?? s(a.code_postal);
  return {
    nom: s(o.name) ?? s(o.nom),
    ligne1: s(a.line1) ?? s(a.ligne1),
    ligne2: s(a.line2) ?? s(a.ligne2),
    codePostal,
    ville: s(a.city) ?? s(a.ville),
    pays: s(a.country) ?? s(a.pays),
    dom: estDom(codePostal),
    horsTvaUe: territoireHorsTvaUE(s(a.country) ?? s(a.pays), codePostal),
  };
}

/**
 * « Cette personne a ouvert ce dossier. »
 *
 * SEULE ÉCRITURE de tout ce fichier, et elle ne touche à aucune donnée
 * métier : c'est une marque de lecture, pas un état. Best-effort strict — un
 * marqueur perdu fait réapparaître un badge, jamais plus.
 *
 * `upsert` plutôt qu'`insert` : rouvrir un dossier rafraîchit la date au lieu
 * de renvoyer un doublon (23505) qu'il faudrait rattraper.
 */
export async function marquerVu(qui: string, numeroId: string): Promise<void> {
  try {
    const supabase = makeSupabase();
    const { error } = await supabase
      .from("dossiers_vus")
      .upsert({ qui, numero_id: numeroId, vu_le: new Date().toISOString() }, { onConflict: "qui,numero_id" });
    if (error) console.error("[admin/atelier] marquage vu échoué", error.code, error.message);
  } catch (err) {
    console.error("[admin/atelier] marquage vu exception", (err as Error)?.message);
  }
}

export async function chargerFiche(token: string): Promise<Fiche | null> {
  const supabase = makeSupabase();
  const maintenant = new Date();

  const { data: n } = await supabase
    .from("numeros")
    .select("*")
    .eq("token", token)
    .maybeSingle<Record<string, unknown>>();

  if (!n) return null;

  const id = String(n.id);
  const rangee = n as unknown as RangeeNumero;

  const [{ data: photos }, { data: evenements }, { data: mails }, notesLues] = await Promise.all([
    lirePhotos(supabase, id),
    supabase
      .from("evenements")
      .select("id, type, payload, created_at")
      .eq("numero_id", id)
      .order("created_at", { ascending: false })
      .limit(200)
      .returns<Array<{ id: string; type: string; payload: Record<string, unknown>; created_at: string }>>(),
    supabase
      .from("mails_envoyes")
      .select("code, template_id, envoye_le")
      .eq("numero_id", id)
      .order("envoye_le", { ascending: false })
      .returns<Array<{ code: string; template_id: number | null; envoye_le: string }>>(),
    chargerNotes(supabase, id),
  ]);

  const rembourse = (evenements ?? []).some((e) => e.type === "remboursement");
  const emailRebond = (evenements ?? []).some((e) => e.type === "email_rebond");
  /* T-122 : une fusion du souvenir en cours se lit au journal (un
     `souvenir_demarre` sans suite depuis moins de 5 min), dans les lignes
     déjà chargées pour le récit — aucune requête de plus. */
  const generationSouvenir = etatGenerationSouvenir(evenements ?? [], Date.now());
  /* T-093 (11/09/2026) — la réponse du client sur sa couverture, ET sa date,
     relues dans le journal DÉJÀ chargé : aucune requête de plus, aucune
     colonne.
     ⚠️ La liste est plafonnée à 200 lignes (tri décroissant) : sur un dossier
     extraordinairement bavard, un choix très ancien pourrait en sortir. Il
     sortirait aussi du journal affiché juste à côté — la fiche ne peut pas
     montrer un choix qu'elle ne montre plus dans le récit. */
  const choixCouvertureFiche = dernierChoixCouvertureDate(evenements ?? []);
  /* T-091 — la dernière feuille d'ajustement envoyée à l'état 2, pour que le
     bandeau de la fiche dise la même chose que la pile (« à faire »). */
  const ajustementLe =
    (evenements ?? [])
      .filter((e) => e.type === "ajustement_demande")
      .map((e) => e.created_at as string)
      .sort()
      .at(-1) ?? null;

  /* Les vignettes. Une URL signée par photo, en parallèle : sur 80 photos,
     en série, l'ouverture de la fiche prendrait plusieurs secondes. Une
     signature qui échoue rend `null` et laisse un cadre vide — jamais une
     fiche en erreur.

     D7 — DEUX signatures par photo quand la vignette existe : l'original pour
     la loupe et le téléchargement, la vignette de 320 px pour la grille. Le
     coût est une signature de plus, calculée en local, sans appel réseau. Le
     gain est de servir ~20 Ko au lieu de plusieurs Mo dans une case de 84 px,
     sur l'écran que l'atelier laisse ouvert toute la journée. */
  /* T-123 — les doublons se calculent sur le dossier entier, une fois : la
     photo la plus ancienne du groupe reste propre, ses copies sont marquées.
     Module pur, aucune requête de plus. */
  const doublons = doublonsParPhoto(
    groupesDeDoublons(
      (photos ?? []).map((p, i) => ({
        id: p.id,
        empreinte: p.empreinte ?? null,
        priseLe: p.prise_le ?? null,
        ordre: p.ordre ?? i,
      })),
    ),
  );

  const photosVues: PhotoVue[] = await Promise.all(
    (photos ?? []).map(async (p) => ({
      id: p.id,
      nom: p.nom_origine,
      taille: p.taille,
      ajouteLe: p.created_at,
      url: await signerGet(p.r2_key).catch(() => null),
      urlVignette: p.vignette_key
        ? await signerGet(p.vignette_key).catch(() => null)
        : null,
      largeur: p.largeur ?? null,
      hauteur: p.hauteur ?? null,
      priseLe: p.prise_le ?? null,
      appareil: p.appareil ?? null,
      gpsLat: p.gps_lat ?? null,
      gpsLon: p.gps_lon ?? null,
      empreinte: p.empreinte ?? null,
      luminance: p.luminance ?? null,
      lieuVille: p.lieu_ville ?? null,
      lieuPays: p.lieu_pays ?? null,
      metadonneesLe: p.metadonnees_le ?? null,
      doublonDe: doublons.get(p.id) ?? null,
    })),
  );

  /* ── T2-5 : où finit le PREMIER dépôt ─────────────────────────────
     L'événement `consentements` avec consent_photos=true est LE moment où
     elle a cliqué « Envoyer à l'atelier » : toute photo arrivée APRÈS est
     un ajout (reprise 1b, complément). Requête dédiée plutôt que la liste
     d'affichage — celle-ci est triée desc et plafonnée à 200, un vieux
     dossier bavard aurait pu faire sortir l'événement de la fenêtre. */
  const { data: finsDepot } = await supabase
    .from("evenements")
    .select("payload, created_at")
    .eq("numero_id", id)
    .eq("type", "consentements")
    .order("created_at", { ascending: true })
    .limit(20)
    .returns<Array<{ payload: Record<string, unknown>; created_at: string }>>();
  const finDepot = (finsDepot ?? []).find((e) => e.payload?.consent_photos === true);
  const depotInitialJusqua = finDepot?.created_at ?? null;

  /* ── 01/09 : COMBIEN ELLE COMPTAIT EN ENVOYER ─────────────────────
     Le bouton « Envoyer à l'atelier » ne demande plus la fin des transferts.
     Le navigateur annonce donc, dans CE MÊME événement, le nombre de photos
     que sa file portait au clic. Si l'onglet s'est fermé avant la fin, la
     différence avec `nb_photos` est tout ce qui reste du trou : la fiche
     l'affiche, sinon un dépôt amputé est rigoureusement indiscernable d'un
     dépôt voulu tel quel.
     ⚠️ Absent = on ne conclut RIEN (dossier antérieur, ou navigateur qui n'a
     pas envoyé la clé). Jamais d'alerte fabriquée à partir d'un `null`. */
  const photosAttendues =
    typeof finDepot?.payload?.photos_attendues === "number"
      ? (finDepot.payload.photos_attendues as number)
      : null;

  /* ── T-021 : le code fondatrice, s'il a déjà été frappé ───────────
     Même raison que `finsDepot` pour la requête dédiée : la liste
     d'affichage est triée desc et plafonnée à 200, un vieux dossier
     bavard pourrait faire sortir l'événement de la fenêtre — et un code
     « oublié » ferait recréer un second crédit de 30 €.

     10/09 : la MÊME requête ramène les rattachements à la main
     (`fondateur_rattache`). Une seconde requête aurait coûté un aller-retour
     de plus sur une fiche qui en fait déjà beaucoup, pour deux types
     d'événements aussi rares l'un que l'autre. */
  const { data: lignesFondateur } = await supabase
    .from("evenements")
    .select("type, payload, created_at")
    .eq("numero_id", id)
    .in("type", [EVT_CODE_CREE, EVT_FONDATEUR_RATTACHE, EVT_CODE_INVALIDE])
    .order("created_at", { ascending: true })
    .limit(20)
    .returns<Array<{ type: string; payload: Record<string, unknown>; created_at: string }>>();

  /* La MÊME lecture que le checkout (`codeDansLeJournal`) : un code déclaré
     invalide (frappé dans l'autre mode Stripe, 19/09) est sauté, et la fiche
     montre le remplaçant — pas le code que Stripe refuserait. Deux lecteurs
     du journal qui ne sauteraient pas les mêmes lignes finiraient par
     afficher un code et en appliquer un autre. */
  const codeAuJournal = codeDansLeJournal(
    (lignesFondateur ?? []).filter((e) => e.type === EVT_CODE_CREE),
    codesInvalides((lignesFondateur ?? []).filter((e) => e.type === EVT_CODE_INVALIDE)),
  );
  const codeFondatrice = codeAuJournal ? { code: codeAuJournal.code, creeLe: codeAuJournal.creeLe } : null;

  /* Le rattachement : le DERNIER fait foi (c'est une correction, cf.
     `numeroRattache`). On relit la ligne correspondante pour la date et
     l'auteur — l'écran doit pouvoir dire « rattaché par Mathias le 10/09 »,
     sinon personne ne saura d'où sort la remise dans six mois. */
  const lignesRattachement = (lignesFondateur ?? []).filter(
    (e) => e.type === EVT_FONDATEUR_RATTACHE,
  );
  const numeroRattachement = numeroRattache(lignesRattachement);
  const ligneRattachement =
    numeroRattachement === null
      ? null
      : (lignesRattachement
          .filter((e) => e.payload?.numero_fondateur === numeroRattachement)
          .at(-1) ?? null);
  const rattachement =
    numeroRattachement !== null && ligneRattachement
      ? {
          numeroFondateur: numeroRattachement,
          le: ligneRattachement.created_at,
          par:
            typeof ligneRattachement.payload?.par === "string"
              ? ligneRattachement.payload.par
              : null,
        }
      : null;

  /* ── T-156 : CE LOT EXISTE-T-IL DANS UN AUTRE DOSSIER ? ──────────
     Le journal `doublons_autre_dossier` est posé par l'enrichissement de
     chaque lot. Requête dédiée, pour la même raison que `finsDepot` : la
     liste d'affichage est plafonnée à 200 lignes. Puis l'autre dossier est
     NOMMÉ (titre, prénom, lien) : le journal ne porte que son identifiant.
     Un dossier supprimé depuis reste dit, sans lien. Tout échec rend une
     liste vide : une remarque ne fait jamais tomber une fiche. */
  const doublonsAilleurs = await (async (): Promise<Fiche["doublonsAilleurs"]> => {
    try {
      const { data: lignes } = await supabase
        .from("evenements")
        .select("payload, created_at")
        .eq("numero_id", id)
        .eq("type", EVT_DOUBLONS_AILLEURS)
        .order("created_at", { ascending: true })
        .limit(100)
        .returns<Array<{ payload: Record<string, unknown> | null; created_at: string }>>();
      const cumul = cumulerDoublonsAilleurs(lignes ?? []);
      if (!cumul.length) return [];
      const { data: autres } = await supabase
        .from("numeros")
        .select("id, token, titre, prenom")
        .in("id", cumul.map((c) => c.numeroId))
        .returns<Array<{ id: string; token: string; titre: string | null; prenom: string | null }>>();
      const parId = new Map((autres ?? []).map((a) => [a.id, a]));
      return cumul.map((c) => {
        const a = parId.get(c.numeroId);
        return {
          numeroId: c.numeroId,
          token: a?.token ?? null,
          titre: a?.titre?.trim() || null,
          prenom: a?.prenom?.trim() || null,
          photos: c.photos,
          le: c.le,
        };
      });
    } catch (err) {
      console.error("[admin/atelier] doublons ailleurs", (err as Error)?.message);
      return [];
    }
  })();

  const apercu = await resoudreApercu(n.apercu_urls);
  const brut = (n.apercu_urls && typeof n.apercu_urls === "object" ? n.apercu_urls : {}) as Record<string, string>;

  /* ── ce qui n'est PAS du récit ────────────────────────────────────
     `photos_confirmees` est écrit à chaque lot d'envoi : 41 photos en
     produisent onze lignes identiques, qui noient les quatre événements qui
     racontent vraiment le dossier. C'est une trace d'upload, précieuse pour
     déboguer une photo manquante, illisible dans une histoire.

     On la RETIRE de l'affichage, on ne la supprime pas de la table : le jour
     où une photo manque, c'est elle qu'on ira lire. Le nombre de photos, lui,
     est déjà écrit en toutes lettres au-dessus. */
  const HORS_RECIT = new Set(["photos_confirmees"]);

  const evenementsVus: EvenementVue[] = (evenements ?? []).filter((e) => !HORS_RECIT.has(e.type)).map((e) => ({
    id: e.id,
    type: e.type,
    payload: e.payload ?? {},
    createdAt: e.created_at,
    recit: raconter(e.type, e.payload ?? {}),
  }));

  return {
    ligne: versLigne(
      rangee,
      maintenant,
      rembourse,
      false,
      new Map(),
      emailRebond,
      ajustementLe !== null,
      ajustementLe,
    ),
    parcours: construireParcours(rangee.etat, evenementsVus),
    occasion: (n.occasion as string) ?? null,
    histoire: (n.histoire as string) ?? null,
    /* Les mots de couverture (migration 20260903) : ils arrivent avec le
       select("*") et valent null tant qu'elle n'est pas passée. */
    sousTitre: (n.sous_titre as string) ?? null,
    motQuatrieme: (n.mot_quatrieme as string) ?? null,
    /* Le style de couverture (migration 20260915), même règle. */
    modeleCouverture: (n.modele_couverture as string) ?? null,
    telephone: (n.telephone as string) ?? null,
    consentPhotos: n.consent_photos === true,
    consentCommunication: n.consent_communication === true,
    cgvOk: n.cgv_ok === true,
    cgvOkAt: (n.cgv_ok_at as string) ?? null,
    renonciation: n.renonciation_retractation === true,
    renonciationAt: (n.renonciation_at as string) ?? null,
    palier: (n.palier as string) ?? null,
    /* Le pays déclaré à l'écran 4 (migration 20260910) : il arrive avec le
       select("*") et vaut null tant qu'elle n'est pas passée. */
    paysLivraison: (n.pays_livraison as string) ?? null,
    /* Le port et son service, gelés au devis (migration 20260910) : ils
       arrivent avec le select("*") et valent null tant qu'elle n'est pas
       passée. Le champ de publication se préremplit avec le premier. */
    livraisonCentimes: typeof n.livraison_centimes === "number" ? n.livraison_centimes : null,
    livraisonNiveau: (n.livraison_niveau as string) ?? null,
    /* Les exemplaires et le HT gelé (migration 20260916) : avec le
       select("*"), null ou absents tant qu'elle n'est pas passée, donc un
       exemplaire et pas de HT. */
    quantite: quantiteDuDossier(n.quantite),
    prixHtCentimes: typeof n.prix_ht_centimes === "number" ? n.prix_ht_centimes : null,
    /* La finition (migration 20260911) : `normaliserFinition`, pas le repli,
       parce que la fiche montre ce que le client a CHOISI — l'absence se lit
       comme une absence, et c'est la commande qui replie sur le brillant. */
    finition: normaliserFinition(n.finition),
    canvaUrl: (n.canva_url as string) ?? null,
    canvaTravail: (n.canva_travail as string) ?? null,
    maquettePdfUrl: (n.maquette_pdf_url as string) ?? null,
    /* La colonne `impression_fichiers` (migration 20260827) arrive d'elle-même
       avec le select("*") ; avant la migration, les trois champs sont null. */
    impressionFichiers: (() => {
      const brut = (n.impression_fichiers && typeof n.impression_fichiers === "object"
        ? n.impression_fichiers
        : {}) as Record<string, unknown>;
      const cle = (k: string) => (typeof brut[k] === "string" ? (brut[k] as string) : null);
      return { product: cle("product"), cover: cle("cover"), book: cle("book") };
    })(),
    /* Les mêmes PDF, signés pour l'écran (1 h, comme les photos) : une
       signature qui échoue rend null et laisse le lien absent — jamais une
       fiche en erreur. */
    impressionUrls: await (async () => {
      const brut = (n.impression_fichiers && typeof n.impression_fichiers === "object"
        ? n.impression_fichiers
        : {}) as Record<string, unknown>;
      const url = async (k: string) =>
        typeof brut[k] === "string" ? await signerGet(brut[k] as string).catch(() => null) : null;
      return { product: await url("product"), cover: await url("cover"), book: await url("book") };
    })(),
    /* Le PDF souvenir (migration 20260903) : il arrive avec le select("*")
       et vaut null tant que la migration n'est pas passée ou que la fusion
       n'a pas tourné. */
    souvenir:
      typeof n.souvenir_pdf_key === "string" && n.souvenir_pdf_key
        ? {
            cle: n.souvenir_pdf_key,
            octets: typeof n.souvenir_pdf_octets === "number" ? n.souvenir_pdf_octets : null,
          }
        : null,
    souvenirEnCours: generationSouvenir.enCours ? generationSouvenir.depuis : null,
    cloudprinterOrderId: (n.cloudprinter_order_id as string) ?? null,
    transporteur: (n.transporteur as string) ?? null,
    trackingUrl: (n.tracking_url as string) ?? null,
    /* Le NUMÉRO de suivi (migration 20260829) : il arrive avec le select("*")
       et vaut null tant que la migration n'est pas passée. */
    trackingCode: (n.tracking_code as string) ?? null,
    retouchesLe: (n.retouches_demandees_le as string) ?? null,
    depotInitialJusqua,
    photosAttendues,
    doublonsAilleurs,
    apercu,
    choixCouverture: choixCouvertureFiche?.choix ?? null,
    /* La DATE du choix (11/09/2026) : sans elle, « Couverture 2 » lu trois
       semaines plus tard, sur un dossier republié entre-temps, ne dit pas de
       quelle maquette il parle. */
    choixCouvertureLe: choixCouvertureFiche?.quand ?? null,
    apercuBrut: {
      plat: brut.plat ?? null,
      c1: brut.c1 ?? null,
      c4: brut.c4 ?? null,
      /* T-090 — les clés brutes des doubles pages, dans l'ordre, pour
         préremplir le formulaire de correction (le même lecteur que la page
         cliente : tableau `doubles` neuf ou `double` unique historique). */
      doubles: lireDoublesBrutes(brut),
      double: brut.double ?? null,
      /* T-093 — les clés brutes des couvertures proposées, dans l'ordre.
         Même lecteur que la page cliente : tableau `plats` neuf, ou `plat`
         unique historique traité comme une liste d'un élément. */
      plats: lirePlanchesBrutes(brut),
      cadrages: lireCadrages(brut),
    },
    adresse: versAdresse(n.adresse_livraison),
    stripePaymentIntent: (n.stripe_payment_intent as string) ?? null,
    photos: photosVues,
    evenements: evenementsVus,
    mails: (mails ?? []).map(
      (m): MailVue => ({ code: m.code, templateId: m.template_id, envoyeLe: m.envoye_le }),
    ),
    notes: notesLues.notes,
    notesIndisponibles: notesLues.indisponible,
    codeFondatrice,
    /* `select("*")` : la colonne arrive d'elle-même quand elle existe. */
    enChargeAbsent: !("en_charge" in n),
    origine: { valeur: origineValide(n.origine) ? n.origine : null, absent: !("origine" in n) },
    /* T-113 — `select("*")` : la colonne est là ou elle n'y est pas, et
       l'écran le dit au lieu d'échouer au clic. */
    archive: {
      le: typeof n.archive_le === "string" ? n.archive_le : null,
      absent: !("archive_le" in n),
      suppression: verdictSuppression({
        etat: rangee.etat,
        archiveLe: typeof n.archive_le === "string" ? n.archive_le : null,
        paye: Boolean(rangee.stripe_payment_intent),
        commandeImpression: Boolean(n.cloudprinter_order_id),
      }),
    },
    /* T-203 — `select("*")` : sans la migration 20261024 la clé n'existe pas
       (aucune 42703 possible), et la fiche montre les vignettes comme avant.
       ⚠️ Une fois la migration passée, vérifier sur un dossier effacé que la
       ligne s'affiche : le repli, ici, est le silence. */
    photosSupprimeesLe: typeof n.photos_supprimees_le === "string" ? n.photos_supprimees_le : null,
    client: await chargerClient(rangee, rattachement),
    /* Les mêmes que sur la ligne : une seule source, pas deux listes à
       garder d'accord. */
    actions: versLigne(
      rangee,
      maintenant,
      rembourse,
      false,
      new Map((mails ?? []).map((m) => [m.code, m.envoye_le])),
    ).actions,
  };
}

type RangeeNoteFiche = {
  id: string;
  qui: string;
  texte: string;
  created_at: string;
  /* Absente tant que `20260908_notes_genre.sql` n'est pas passée : la lecture
     de repli ne la demande pas du tout. */
  genre?: string | null;
};

/**
 * Le carnet de l'éditeur pour ce dossier.
 *
 * Dégrade au lieu de tomber : tant que la migration `notes` n'est pas passée,
 * la requête échoue, la fiche s'affiche quand même et le bloc DIT pourquoi il
 * est vide. Une carte silencieusement vide ferait croire qu'on n'a rien écrit.
 *
 * ⚠️ Deux migrations, deux dégradations DIFFÉRENTES : la table absente rend
 * `indisponible` (l'écran le dit), la colonne `genre` absente rend 42703 et
 * se replie en silence sur une lecture sans elle — les notes s'affichent,
 * sans étiquette. Confondre les deux ferait disparaître tout le carnet d'un
 * dossier pour une colonne manquante.
 */
async function chargerNotes(
  supabase: ReturnType<typeof makeSupabase>,
  numeroId: string,
): Promise<{ notes: NoteVue[]; indisponible: boolean }> {
  try {
    const avec = await supabase
      .from("notes")
      .select("id, qui, texte, created_at, genre")
      .eq("numero_id", numeroId)
      .order("created_at", { ascending: false })
      .returns<RangeeNoteFiche[]>();

    let rangees = avec.data;
    if (avec.error) {
      if (avec.error.code !== "42703") {
        console.error("[admin/atelier] notes indisponibles", avec.error.code, avec.error.message);
        return { notes: [], indisponible: true };
      }
      const sans = await supabase
        .from("notes")
        .select("id, qui, texte, created_at")
        .eq("numero_id", numeroId)
        .order("created_at", { ascending: false })
        .returns<RangeeNoteFiche[]>();
      if (sans.error) {
        console.error("[admin/atelier] notes indisponibles", sans.error.code, sans.error.message);
        return { notes: [], indisponible: true };
      }
      rangees = sans.data;
    }

    return {
      notes: (rangees ?? []).map((n) => ({
        id: n.id,
        qui: n.qui,
        prenom: prenomDe(n.qui),
        texte: n.texte,
        createdAt: n.created_at,
        /* Validé, jamais cru : la colonne n'a ni `check` ni enum. */
        genre: genreNote(n.genre),
      })),
      indisponible: false,
    };
  } catch (err) {
    console.error("[admin/atelier] notes exception", (err as Error)?.message);
    return { notes: [], indisponible: true };
  }
}

/* ────────────────────────────── la cliente ────────────────────────────── */

/**
 * « Ce dossier est celui du fondateur nº N », dit à la main par un admin.
 *
 * Vit dans `evenements` (type `fondateur_rattache`), jamais dans une colonne :
 * aucune migration, et le geste garde son auteur et sa date, que l'écran
 * affiche en toutes lettres.
 */
export type Rattachement = {
  numeroFondateur: number;
  le: string;
  par: string | null;
};

/**
 * Qui est-elle, au-delà de ce dossier.
 *
 * ⚠️ SEUL ENDROIT DU BACK-OFFICE DE L'ATELIER QUI LIT LA PRÉVENTE, et
 * uniquement en lecture. La raison est contractuelle : les CGV v3.0 art. 5
 * bis accordent 30 EUR de crédit aux fondateurs, « après vérification
 * manuelle » de `waitlist`. Sans cette ligne à l'écran, la vérification se
 * fait en SQL à chaque commande, et un jour on l'oublie.
 *
 * Aucune écriture, jamais. Un échec de lecture rend `null` : la fiche
 * s'affiche sans le bloc, elle ne tombe pas.
 */
async function chargerClient(
  r: RangeeNumero,
  /* Le rattachement posé à la main (10/09), lu par `chargerFiche` dans la
     même requête que le code fondateur. Il ne remplace pas l'email : il ne
     sert que si l'email ne trouve personne. */
  rattachement: Rattachement | null = null,
): Promise<ClientVue> {
  const supabase = makeSupabase();
  const canonique = r.email_canonical ?? (r.email ? canonicalizeEmail(r.email) : null);
  const vide: ClientVue = { autres: [], totalPaye: 0, prevente: null };
  /* Sans email ET sans rattachement, il n'y a rien à chercher. Avec l'un des
     deux, on continue : un dossier rattaché doit afficher sa prévente même si
     son adresse ne dit rien à personne. */
  if (!canonique && !rattachement) return vide;

  /* `credit_consomme_le` + `credit_code` (20260905) : repli 42703 tant que
     la migration n'est pas passée — la fiche vit alors sur ses colonnes
     d'avant, et le crédit s'affiche « à imputer » comme toujours. */
  type LigneWaitlist = {
    email: string;
    offer_type: string | null;
    numero_fondateur: number | null;
    status: string | null;
    is_ambassadeur: boolean | null;
    credit_consomme_le?: string | null;
    credit_code?: string | null;
  };
  const CHAMPS_WL = "email, offer_type, numero_fondateur, status, is_ambassadeur";
  const CHAMPS_WL_CREDIT = `${CHAMPS_WL}, credit_consomme_le, credit_code`;

  const lireWaitlist = async (): Promise<LigneWaitlist | null> => {
    if (!canonique) return null;
    const lire = (champs: string) =>
      supabase
        .from("waitlist")
        .select(champs)
        .eq("email_canonical", canonique)
        .maybeSingle<LigneWaitlist>();
    let { data, error } = await lire(CHAMPS_WL_CREDIT);
    if (error?.code === "42703") {
      ({ data, error } = await lire(CHAMPS_WL));
    }
    if (error) throw new Error(error.message);
    return data ?? null;
  };

  /**
   * La ligne DÉSIGNÉE par un rattachement. Lue seulement si l'email n'a rien
   * donné : un email qui reconnaît déjà la personne n'a pas besoin d'être
   * corrigé.
   *
   * ⚠️ Elle DÉSIGNE un droit, elle n'en crée pas (borne nº6 de
   * `fondatrice.ts`) : les filtres `founder` + `confirmed` sont les mêmes que
   * ceux de la détection automatique. Une ligne qui ne les passe pas rend
   * null, et la fiche affiche alors le formulaire de rattachement comme si
   * rien n'avait été fait — ce qui est la vérité : le numéro frappé ne donne
   * aucun crédit.
   *
   * `limit(1)` et non `maybeSingle` : deux lignes portant le même numéro
   * feraient tomber la fiche entière, pour une anomalie de la prévente qui
   * n'a rien à voir avec ce dossier.
   */
  const lireWaitlistParNumero = async (n: number): Promise<LigneWaitlist | null> => {
    const lire = (champs: string) =>
      supabase
        .from("waitlist")
        .select(champs)
        .eq("numero_fondateur", n)
        .eq("offer_type", "founder")
        .eq("status", "confirmed")
        .limit(1)
        .returns<LigneWaitlist[]>();
    let { data, error } = await lire(CHAMPS_WL_CREDIT);
    if (error?.code === "42703") {
      ({ data, error } = await lire(CHAMPS_WL));
    }
    if (error) throw new Error(error.message);
    return (data ?? [])[0] ?? null;
  };

  /* Les autres numéros de la même cliente. `prix_centimes` (20260910) est
     fraîche : repli 42703 sur les colonnes d'avant, où le total se recalcule
     depuis la grille comme la veille.
     ⚠️ `nb_pages` est OBLIGATOIRE dans ce select depuis le 10/09/2026 : le
     repli de `eurosDuDossier` passe désormais par la pagination et non par le
     palier. Sans elle, un dossier d'avant le gel compterait pour 0 € dans le
     total encaissé, en silence. */
  type AutreNumero = {
    token: string;
    titre: string | null;
    etat: Etat;
    created_at: string | null;
    nb_pages: number | null;
    palier: PalierCle | null;
    stripe_payment_intent: string | null;
    prix_centimes?: number | null;
  };
  const lireAutres = async () => {
    /* Sans email, « ses autres numéros » n'a pas de sens : on ne rapproche
       jamais deux dossiers par un rattachement, seulement par l'adresse. */
    if (!canonique) return { data: [] as AutreNumero[], error: null };
    const lire = (champs: string) =>
      supabase
        .from("numeros")
        .select(champs)
        .eq("email_canonical", canonique)
        .neq("token", r.token)
        .order("created_at", { ascending: false })
        .returns<AutreNumero[]>();
    const avec = await lire(
      "token, titre, etat, created_at, nb_pages, palier, stripe_payment_intent, prix_centimes",
    );
    if (avec.error?.code !== "42703") return avec;
    return lire("token, titre, etat, created_at, nb_pages, palier, stripe_payment_intent");
  };

  try {
    const [{ data: autres }, parEmail] = await Promise.all([lireAutres(), lireWaitlist()]);

    /* L'email d'abord, le rattachement en second recours. Un fondateur qui a
       composé sous une autre adresse n'a AUCUNE ligne par email : sans ce
       repli, la fiche jurerait qu'il n'est pas fondateur alors que le
       checkout, lui, lui accorde la remise. */
    const rattache = parEmail === null && rattachement !== null;
    const wl = rattache
      ? await lireWaitlistParNumero(rattachement.numeroFondateur)
      : parEmail;

    let pagesCredits = 0;
    if (wl?.email) {
      const { data: credits } = await supabase
        .from("pages_credits")
        .select("montant, status")
        .eq("email", wl.email)
        .returns<Array<{ montant: number | null; status: string | null }>>();
      pagesCredits = (credits ?? [])
        .filter((c) => c.status === "confirmed")
        .reduce((s, c) => s + (c.montant ?? 0), 0);
    }

    const lignesAutres = (autres ?? []).map((a) => ({
      token: a.token,
      titre: a.titre,
      libelleEtat: LIBELLE_ETAT[a.etat] ?? a.etat,
      createdAt: a.created_at,
      euros: eurosDuDossier(a),
    }));

    /* Le total déjà encaissé : uniquement les numéros réellement payés. Un
       aperçu publié n'est pas un chiffre d'affaires. */
    const totalPaye = (autres ?? [])
      .filter((a) => a.stripe_payment_intent)
      .reduce((s, a) => s + (eurosDuDossier(a) ?? 0), 0)
      + (r.stripe_payment_intent ? (eurosDuDossier(r) ?? 0) : 0);

    return {
      autres: lignesAutres,
      totalPaye,
      prevente: wl
        ? {
            offerType: wl.offer_type,
            numeroFondateur: wl.numero_fondateur,
            status: wl.status,
            estAmbassadeur: wl.is_ambassadeur === true,
            pagesCredits,
            creditConsommeLe: wl.credit_consomme_le ?? null,
            creditCode: wl.credit_code ?? null,
            /* Dit à la main, et par qui : la fiche doit pouvoir répondre à
               « pourquoi ce dossier porte-t-il une remise que son email
               n'explique pas ». */
            ...(rattache && rattachement
              ? {
                  rattache: true,
                  rattacheLe: rattachement.le,
                  ...(rattachement.par ? { rattachePar: rattachement.par } : {}),
                }
              : {}),
          }
        : null,
    };
  } catch (err) {
    console.error("[admin/atelier] fiche cliente incomplète", (err as Error)?.message);
    return vide;
  }
}
