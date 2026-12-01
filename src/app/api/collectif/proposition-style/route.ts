import { NextResponse } from "next/server";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { creerPlafond } from "@/lib/compte/garde";
import { makeSupabase } from "@/lib/supabase";
import { accesPourEcrire, chargerAcces } from "@/lib/collectif/acces";
import { estUuid } from "@/lib/collectif/cles";
import { peut } from "@/lib/collectif/droits";
import { collectifOuvert } from "@/lib/collectif/interrupteur";
import { journaliser } from "@/lib/collectif/journal";
import { ecrireMessage } from "@/lib/collectif/messagerie";
import { ERREUR_PROPOSITION_STYLE_ABSENTE, MESSAGE_PROPOSITION_STYLE_ABSENTE, propositionStyleAbsente, TABLE_PROPOSITION_STYLE } from "@/lib/collectif/migration";
import {
  appliquerChoix,
  choixEffectif,
  choixVersBase,
  etatProposition,
  lireChoix,
  lireGesteClient,
  lireProposition,
  messageDeLaProposition,
  TEXTES_PROPOSITION,
  type ChoixClient,
  type ContenuProposition,
} from "@/lib/collectif/propositionStyle";
import { lirePhotosNommees, lirePropositionDuMagazine } from "@/lib/collectif/propositionStyleServeur";
import { lireCorps, refusAcces, refusDroit } from "@/lib/collectif/reponses";

/**
 * POST /api/collectif/proposition-style — le CLIENT et sa proposition de style
 * (lot 2, tranche 4, 01/12 ; règle dans `propositionStyle.ts`, `appliquerChoix`).
 * `{ token, magazine, version, geste }`, `geste` lu par `lireGesteClient` :
 * - `{ type: "ambiance_suivante" }` : « Autre style », tant que le tour n'est pas fini ;
 * - `{ type: "choisir_ambiance", cle }` : revenir à une ambiance (ne compte pas) ;
 * - `{ type: "couverture", photo }` : une des couvertures candidates, encore montrable ;
 * - `{ type: "titre", titre }` : son titre, 22 caractères ; vide = celui de l'atelier ;
 * - `{ type: "note", temps, texte }` : un MESSAGE dans « Parler à l'atelier » ;
 * - `{ type: "autre_style", texte }` : le tour fini, ce qui le gêne, en MESSAGE ;
 * - `{ type: "valider" }` : DÉFINITIF (aucun geste ne l'annule, l'atelier ne
 *   remet plus en brouillon), fige `choix`, pose `validee_le` / `validee_par`.
 *
 * Réponse 200 (201 quand un message part) : `{ ok: true, etat, version, choix,
 * effectif, journal, message?, inchange?, validee_le? }`.
 *
 * Gardes, dans l'ordre : interrupteur, frein, corps, porte (token), geste lu
 * AVANT la prise de place, l'ATELIER connecté refusé (403 `atelier_pas_client` :
 * il lit l'espace en aperçu, il ne choisit ni ne valide à la place du client),
 * `accesPourEcrire` puis `peut(valider_proposition_style)` (l'équipe et
 * l'appareil inconnu : 403 `lecture_seule`), le magazine de CETTE édition, la
 * ligne. 409 nommés : `non_publiee` (l'atelier l'a remise en brouillon : on
 * recharge), `deja_validee`, `conflit` (la version a bougé), `tour_complet`,
 * `tour_incomplet`, `incomplete`. Table absente : 503
 * `migration_proposition_style_absente`, jamais de repli.
 *
 * Toute écriture du choix est conditionnée par `version` ET « publiée, non
 * validée » dans le même UPDATE : une remise en brouillon pendant le geste fait
 * 0 ligne, donc 409. Une NOTE n'écrit pas la ligne (elle ne change pas le
 * choix) : la version est vérifiée à la lecture.
 *
 * Journal SOBRE : `proposition_style_validee`, et une ligne par message envoyé
 * (`proposition_style_note`, `proposition_style_autre_style`) ; jamais une par
 * clic d'ambiance, de couverture ou de titre (le dernier état est dans `choix`).
 * AUCUN MAIL : le message attend l'atelier dans sa messagerie.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Des clics (ambiance, couverture) et des frappes (titre) : un frein large ; les messages, un frein serré. */
const tropVite = creerPlafond(90);
const tropDeMessages = creerPlafond(20);

type MagazineLu = { id: string; rang: number; nom: string };

function non(statut: number, error: string, message?: string, extra: Record<string, unknown> = {}): NextResponse {
  return NextResponse.json({ error, ...(message ? { message } : {}), ...extra }, { status: statut });
}

function migrationAbsente(): NextResponse {
  return non(503, ERREUR_PROPOSITION_STYLE_ABSENTE, MESSAGE_PROPOSITION_STYLE_ABSENTE);
}

/** La version reçue : un entier positif ; `null` si elle est illisible. */
function lireVersion(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 ? v : null;
}

/** Les couvertures encore montrables au client : de l'édition, arrivées, hors corbeille, pas « à ne pas publier ». */
async function couverturesMontrables(supabase: ReturnType<typeof makeSupabase>, editionId: string, contenu: ContenuProposition): Promise<Set<string> | null> {
  const lues = await lirePhotosNommees(supabase, editionId, contenu.couvertures);
  if (lues.statut === "erreur") return null;
  return new Set(lues.valeur.filter((p) => !p.signalee).map((p) => p.id.toLowerCase()));
}

export async function POST(request: Request) {
  if (!collectifOuvert()) return new NextResponse(null, { status: 404 });
  if (tropVite(request)) return non(429, "trop_vite");
  const corps = await lireCorps(request);
  if (!corps) return non(400, "corps_illisible");

  const porte = await chargerAcces(String(corps.token ?? ""), "espace");
  const refus = refusAcces(porte);
  if (refus || porte.statut !== "ok") return refus ?? new NextResponse(null, { status: 404 });
  /* Un geste illisible ne prend pas la place du premier appareil. */
  const lu = lireGesteClient(corps.geste);
  if (!lu.ok) return non(422, "saisie", lu.erreur);
  const geste = lu.geste;
  if (!estUuid(corps.magazine)) return non(404, "magazine_introuvable");
  const magazineId = corps.magazine.toLowerCase();
  const version = lireVersion(corps.version);
  if (version === null) return non(422, "saisie", "Version illisible.");
  const avecMessage = geste.type === "note" || geste.type === "autre_style";
  if (avecMessage && tropDeMessages(request)) return non(429, "trop_vite");

  /* L'atelier connecté ouvre le lien du client en APERÇU (la porte le laisse passer en responsable) :
     il ne choisit, n'écrit ni ne valide à la place du client. */
  if (await quiEstConnecteRequete(request)) return non(403, "atelier_pas_client", TEXTES_PROPOSITION.refusAtelier);

  const acces = await accesPourEcrire(porte, "valider_proposition_style");
  if (!peut(acces.role, "valider_proposition_style")) return refusDroit();
  const { edition } = acces;
  const qui = edition.responsable_nom?.trim() || "Le responsable";

  const supabase = makeSupabase();
  const mags = await supabase.from("collectif_magazines").select("id, rang, nom").eq("edition_id", edition.id).order("rang", { ascending: true }).returns<MagazineLu[]>();
  if (mags.error) return non(500, "lecture_impossible");
  /* Le magazine doit être de CETTE édition (le filtre est dans la requête). */
  const mag = (mags.data ?? []).find((m) => m.id.toLowerCase() === magazineId);
  if (!mag) return non(404, "magazine_introuvable");

  const lue = await lirePropositionDuMagazine(supabase, edition.id, mag.id);
  if (lue.statut === "erreur") return non(500, "lecture_impossible");
  if (lue.absente) return migrationAbsente();
  const ligne = lue.valeur;
  const etat = etatProposition(ligne);
  if (!ligne || etat === "a_preparer" || etat === "brouillon") return non(409, "non_publiee", TEXTES_PROPOSITION.refusNonPubliee);
  if (etat === "validee") return non(409, "deja_validee", TEXTES_PROPOSITION.refusDejaValidee, { version: ligne.version });
  if (version !== ligne.version) return non(409, "conflit", TEXTES_PROPOSITION.refusConflit, { version: ligne.version });

  const contenu = lireProposition(ligne.contenu);
  const avant = lireChoix(ligne.choix, contenu);
  let montrables: Set<string> | undefined;
  if (geste.type === "couverture" || geste.type === "valider") {
    const m = await couverturesMontrables(supabase, edition.id, contenu);
    if (!m) return non(500, "lecture_impossible");
    montrables = m;
  }

  const r = appliquerChoix(contenu, avant, geste, montrables);
  if (!r.ok) return non(r.statut, r.code, r.message, { version: ligne.version });
  const nomMag = (mags.data ?? []).length > 1 ? mag.nom : null;
  const repondre = (statut: number, v: number, choix: ChoixClient, extra: Record<string, unknown>) =>
    NextResponse.json({ ok: true, etat: extra.validee_le ? "validee" : "publiee", version: v, choix, effectif: choixEffectif(contenu, choix, montrables), ...extra }, { status: statut });

  /* La note : un message, rien d'autre (le choix ne bouge pas, la ligne n'est pas réécrite). */
  if (geste.type === "note" && r.message) {
    const ecrit = await ecrireMessage(supabase, edition.id, "client", qui, messageDeLaProposition(r.message, nomMag));
    if (!ecrit.ok) return non(500, "ecriture_impossible");
    const journal = await journaliser(supabase, { editionId: edition.id }, "proposition_style_note", { par: qui, magazine: mag.rang, nom: mag.nom, temps: r.message.temps?.nom ?? "" }, null);
    return repondre(201, ligne.version, avant, { message: ecrit.message, journal });
  }

  if (!r.change) return repondre(200, ligne.version, avant, { inchange: true, journal: true });

  /* L'écriture : la version lue ET « publiée, non validée », dans le même UPDATE. */
  const maintenant = new Date().toISOString();
  const nouvelle = ligne.version + 1;
  const { data, error } = await supabase
    .from(TABLE_PROPOSITION_STYLE)
    .update({
      choix: choixVersBase(r.choix),
      version: nouvelle,
      maj_le: maintenant,
      maj_par: qui,
      ...(r.valide ? { validee_le: maintenant, validee_par: qui } : {}),
    })
    .eq("id", ligne.id)
    .eq("version", ligne.version)
    .not("publiee_le", "is", null)
    .is("validee_le", null)
    .select("id");
  if (error) {
    if (propositionStyleAbsente(error)) return migrationAbsente();
    console.error("[collectif] choix de la proposition non écrit", error.code, error.message);
    return non(500, "ecriture_impossible");
  }
  /* 0 ligne : remise en brouillon, validée ailleurs, ou un autre geste passé avant. L'écran relit. */
  if ((data ?? []).length !== 1) return non(409, "conflit", TEXTES_PROPOSITION.refusConflit, { version: null });

  if (r.valide) {
    const amb = contenu.ambiances.find((a) => a.cle === r.choix.ambiance)?.nom ?? "";
    const journal = await journaliser(
      supabase,
      { editionId: edition.id },
      "proposition_style_validee",
      { par: qui, magazine: mag.rang, nom: mag.nom, ambiance: amb, titre: r.choix.titre ?? "", version: nouvelle },
      null
    );
    return repondre(200, nouvelle, r.choix, { validee_le: maintenant, journal });
  }

  if (geste.type === "autre_style" && r.message) {
    const ecrit = await ecrireMessage(supabase, edition.id, "client", qui, messageDeLaProposition(r.message, nomMag));
    if (!ecrit.ok) {
      /* Le message n'est pas parti : le compteur revient où il était (sinon le tour suivant
         ferait tourner l'ambiance sans que l'atelier ait rien reçu). Conditionné par la version écrite. */
      const retour = await supabase
        .from(TABLE_PROPOSITION_STYLE)
        .update({ choix: choixVersBase(avant), version: nouvelle + 1, maj_le: new Date().toISOString(), maj_par: qui })
        .eq("id", ligne.id)
        .eq("version", nouvelle)
        .is("validee_le", null)
        .select("id");
      if (retour.error || (retour.data ?? []).length !== 1) console.error("[collectif] autre style : compteur non rétabli après un message raté", retour.error?.code ?? "0 ligne");
      return non(500, "ecriture_impossible", undefined, { version: retour.error || (retour.data ?? []).length !== 1 ? nouvelle : nouvelle + 1 });
    }
    const journal = await journaliser(supabase, { editionId: edition.id }, "proposition_style_autre_style", { par: qui, magazine: mag.rang, nom: mag.nom, n: r.choix.autres_styles }, null);
    return repondre(201, nouvelle, r.choix, { message: ecrit.message, journal });
  }

  return repondre(200, nouvelle, r.choix, { journal: true });
}
