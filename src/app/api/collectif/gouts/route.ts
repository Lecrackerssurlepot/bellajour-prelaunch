import { NextResponse } from "next/server";
import { creerPlafond } from "@/lib/compte/garde";
import { makeSupabase } from "@/lib/supabase";
import { accesPourEcrire, chargerAcces } from "@/lib/collectif/acces";
import { peut } from "@/lib/collectif/droits";
import {
  appliquerGout,
  avancementGouts,
  evenementGouts,
  goutsModifiables,
  lireGeste,
  lireGouts,
  memesGouts,
  questionEnCours,
  styleOuvertPour,
  versBase,
  type Gouts,
} from "@/lib/collectif/gouts";
import { collectifOuvert } from "@/lib/collectif/interrupteur";
import { journaliser } from "@/lib/collectif/journal";
import { ERREUR_STYLE_ABSENTE, MESSAGE_STYLE_ABSENTE, styleGoutsAbsent } from "@/lib/collectif/migration";
import { propositionPublieeDansEdition } from "@/lib/collectif/propositionStyleServeur";
import { lireCorps, refusAcces, refusDroit } from "@/lib/collectif/reponses";

/**
 * POST /api/collectif/gouts — « Vos goûts », un geste à la fois (lot 2, 01/12 ;
 * les huit questions du 04/12, D36). `{ token, geste }`, `geste` lu par `lireGeste` (gouts.ts) :
 * - `{ type: "duel", cle, valeur: 0 | 1 | 2 }` (borné par les réponses de la question) ;
 * - `{ type: "passer", cle }` ; `{ type: "recommencer" }`.
 * Les gestes du mur et de l'ancienne place du texte n'existent plus (422 `saisie`).
 * Une ligne d'avant le 04/12 est relue par `lireGouts` et réécrite dans la nouvelle forme au premier geste.
 *
 * Réponse 200 : `{ ok: true, gouts, avancement, question, journal, inchange? }`
 * (les goûts NORMALISÉS, jamais `null` ; `question` = `questionEnCours`).
 *
 * Le responsable SEUL (`dire_gouts`) : l'équipe et l'appareil inconnu reçoivent
 * 403 `lecture_seule`. 409 `style_ferme` tant que l'atelier n'a pas ouvert le
 * Style de CETTE édition (`style_ouvert_le`). 409 `gouts_figes` dès qu'une
 * proposition de style de l'édition est PUBLIÉE (tranche 3, `propositionPubliee`
 * de `goutsModifiables` ; table absente = rien de publié). Ni l'état de l'édition ni
 * `COLLECTIF_STYLES` n'entrent ici.
 *
 * Sans la migration 20261201 : 503 `migration_style_absente` qui nomme le
 * fichier, JAMAIS de repli (il effacerait les goûts en silence).
 *
 * Deux gestes rapides (trois cœurs touchés d'affilée) ne s'écrasent pas :
 * l'écriture est conditionnée par `gouts_maj_le` lu avant, et un conflit relit
 * puis rejoue le geste (trois essais).
 *
 * Journal SOBRE (`evenementGouts`) : commencés, donnés, recommencés, et une
 * ligne de modification par session une fois complets ; pas une ligne par toucher.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tropVite = creerPlafond(120);
const ESSAIS = 3;

type LigneGouts = { style_ouvert_le?: string | null; gouts?: unknown; gouts_maj_le?: string | null };

function migrationAbsente(): NextResponse {
  return NextResponse.json({ error: ERREUR_STYLE_ABSENTE, message: MESSAGE_STYLE_ABSENTE }, { status: 503 });
}

function styleFerme(): NextResponse {
  return NextResponse.json({ error: "style_ferme", message: "Le Style n'est pas ouvert." }, { status: 409 });
}

/** Une proposition de style est publiée : les goûts sont figés (la phrase de la maquette). */
function goutsFiges(): NextResponse {
  return NextResponse.json({ error: "gouts_figes", message: "L'atelier s'en est servi." }, { status: 409 });
}

export async function POST(request: Request) {
  if (!collectifOuvert()) return new NextResponse(null, { status: 404 });
  if (tropVite(request)) return NextResponse.json({ error: "trop_vite" }, { status: 429 });
  const corps = await lireCorps(request);
  if (!corps) return NextResponse.json({ error: "corps_illisible" }, { status: 400 });

  const porte = await chargerAcces(String(corps.token ?? ""), "espace");
  const refus = refusAcces(porte);
  if (refus || porte.statut !== "ok") return refus ?? new NextResponse(null, { status: 404 });
  /* Un geste illisible ne prend pas la place du premier appareil. */
  const geste = lireGeste(corps.geste);
  if (!geste) return NextResponse.json({ error: "saisie" }, { status: 422 });

  const acces = await accesPourEcrire(porte, "dire_gouts");
  if (!peut(acces.role, "dire_gouts")) return refusDroit();
  const { edition } = acces;

  /* `chargerAcces` lit `select("*")` : sans la migration, la clé manque. */
  if (!("style_ouvert_le" in edition)) return migrationAbsente();
  if (!goutsModifiables({ role: acces.role, styleOuvert: styleOuvertPour(edition) })) return styleFerme();

  const supabase = makeSupabase();
  let ligne: LigneGouts = edition;
  for (let essai = 0; essai < ESSAIS; essai++) {
    /* Lot 2, tranche 3 : une proposition de style PUBLIÉE dans l'édition fige les goûts
       (« L'atelier s'en est servi. »). Relu à CHAQUE essai, juste avant l'écriture : une
       publication arrivée pendant un conflit est vue. Table absente (migration 20261202) :
       rien n'est publié. Une lecture ratée : 500, jamais « modifiable » par défaut. */
    const publiee = await propositionPublieeDansEdition(supabase, edition.id);
    if (publiee.statut === "erreur") return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
    if (!goutsModifiables({ role: acces.role, styleOuvert: styleOuvertPour(ligne), propositionPubliee: publiee.valeur })) return goutsFiges();

    const avant: Gouts = lireGouts(ligne.gouts);
    const apres = appliquerGout(avant, geste);
    if (memesGouts(avant, apres)) return repondre(apres, true, true);

    const maintenant = new Date();
    const majAvant = ligne.gouts_maj_le ?? null;
    let ecriture = supabase
      .from("collectif_editions")
      .update({ gouts: versBase(apres), gouts_maj_le: maintenant.toISOString() })
      .eq("id", edition.id);
    ecriture = majAvant === null ? ecriture.is("gouts_maj_le", null) : ecriture.eq("gouts_maj_le", majAvant);
    const { data, error } = await ecriture.select("id");
    if (error) {
      if (styleGoutsAbsent(error)) return migrationAbsente();
      console.error("[collectif] goûts non écrits", error.code, error.message);
      return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
    }

    if ((data ?? []).length === 1) {
      const type = evenementGouts(avant, apres, geste, majAvant, maintenant);
      const a = avancementGouts(apres);
      const journal = type ? await journaliser(supabase, { editionId: edition.id }, type, { faits: a.faits, total: a.total }, null) : true;
      return repondre(apres, journal, false);
    }

    /* Un autre geste est passé entre la lecture et l'écriture : on relit, puis on rejoue. */
    const relu = await supabase
      .from("collectif_editions")
      .select("style_ouvert_le, gouts, gouts_maj_le")
      .eq("id", edition.id)
      .maybeSingle<LigneGouts>();
    if (relu.error) {
      if (styleGoutsAbsent(relu.error)) return migrationAbsente();
      return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
    }
    if (!relu.data) return NextResponse.json({ error: "introuvable" }, { status: 404 });
    if (!styleOuvertPour(relu.data)) return styleFerme();
    ligne = relu.data;
  }
  return NextResponse.json({ error: "conflit", message: "Réessayez dans un instant." }, { status: 409 });
}

function repondre(gouts: Gouts, journal: boolean, inchange: boolean): NextResponse {
  const normalises = lireGouts(gouts);
  return NextResponse.json({
    ok: true,
    gouts: normalises,
    avancement: avancementGouts(normalises),
    question: questionEnCours(normalises),
    journal,
    ...(inchange ? { inchange: true } : {}),
  });
}
