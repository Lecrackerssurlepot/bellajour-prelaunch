import { NextResponse } from "next/server";
import { prenomDe } from "@/lib/admin-auth";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { signerGet } from "@/lib/atelier/r2";
import { makeSupabase } from "@/lib/supabase";
import { estUuid } from "@/lib/collectif/cles";
import { etatEffectif, type EtatEdition } from "@/lib/collectif/etats";
import { collectifOuvert } from "@/lib/collectif/interrupteur";
import { journaliser } from "@/lib/collectif/journal";
import {
  ERREUR_MIGRATION_ABSENTE,
  ERREUR_PROPOSITION_STYLE_ABSENTE,
  MESSAGE_PROPOSITION_STYLE_ABSENTE,
  MIGRATION_PROPOSITION_STYLE,
  propositionStyleAbsente,
  tableAbsente,
} from "@/lib/collectif/migration";
import {
  depubliable,
  etatProposition,
  lireChoix,
  lireProposition,
  lireSaisieProposition,
  manquesPourPublier,
  modifiable,
  momentDePublier,
  peutPublier,
  photosDeLaProposition,
  referencesInvalides,
  remarquesProposition,
  retenuPourAtelier,
  stylesDeLaProposition,
  type ContenuProposition,
  type LigneProposition,
} from "@/lib/collectif/propositionStyle";
import {
  catalogueDe,
  lirePhotosNommees,
  lirePropositionDuMagazine,
  lirePropositions,
  lireStyles,
  photosConnuesDe,
} from "@/lib/collectif/propositionStyleServeur";
import { lireCorps } from "@/lib/collectif/reponses";

/**
 * La PROPOSITION DE STYLE d'un magazine, côté ATELIER (lot 2, tranche 3, 01/12 ;
 * migration 20261202, règle dans `propositionStyle.ts`). Le cookie de l'atelier,
 * REVÉRIFIÉ ici ; le droit `publier_proposition_style` (l'atelier) ; le journal
 * dit QUI (`prenomDe`). AUCUN MAIL : rien ne part seul, publier est un geste.
 *
 * - `GET` : chaque magazine de l'édition avec sa proposition (ou `null`), son
 *   état DÉRIVÉ, ce qui manque pour publier, les remarques, les références qui
 *   ne tiennent plus, et ce que le client a retenu (`retenu`, tranche 4) ; `?catalogue=1` y ajoute les styles (palettes, typos) pour
 *   les sélecteurs. Table absente : `absente: true`, aucune proposition.
 * - `POST { action: "enregistrer", magazine, contenu, version }` : le BROUILLON
 *   (créé si `version` est `null`, sinon remplacé si `version` est celle de la
 *   base). Refusé une fois publiée (409 `proposition_publiee`).
 * - `POST { action: "publier", magazine, version, verifier? }` : collecte close
 *   (état EFFECTIF `composition`), rien ne manque, toutes les références
 *   tiennent. `verifier: true` dit ce qui manque, sans rien écrire (le premier
 *   temps de l'écran). Journal `proposition_style_publiee`.
 * - `POST { action: "depublier", magazine, version }` : remet en brouillon,
 *   TANT QUE le client n'a pas validé. Journal `proposition_style_depubliee`.
 *
 * Chaque écriture est conditionnée par `version` (verrou optimiste) ; un
 * conflit répond 409 `conflit` avec la version de la base.
 * Sans la migration : 503 `migration_proposition_style_absente` qui nomme le fichier.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SANS_CACHE = { "Cache-Control": "private, no-store" };

type EditionLue = { id: string; etat: EtatEdition; cloture_le: string | null; archive_le: string | null; pagination_prevue: number | null };
type MagazineLu = { id: string; rang: number; nom: string };

function migrationAbsente(): NextResponse {
  return NextResponse.json({ error: ERREUR_PROPOSITION_STYLE_ABSENTE, message: MESSAGE_PROPOSITION_STYLE_ABSENTE }, { status: 503 });
}

function conflit(version: number | null): NextResponse {
  return NextResponse.json({ error: "conflit", message: "La proposition a changé entre-temps. Recharger.", version }, { status: 409 });
}

async function lireEdition(supabase: ReturnType<typeof makeSupabase>, id: string) {
  return supabase.from("collectif_editions").select("id, etat, cloture_le, archive_le, pagination_prevue").eq("id", id).maybeSingle<EditionLue>();
}

/** La version reçue : `null` (création) ou un entier positif ; `undefined` si elle est illisible. */
function lireVersion(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return null;
  return typeof v === "number" && Number.isInteger(v) && v >= 1 ? v : undefined;
}

/** Les références de plusieurs contenus, en UNE lecture des styles et UNE des photos. */
async function verifierReferences(supabase: ReturnType<typeof makeSupabase>, editionId: string, contenus: readonly ContenuProposition[]) {
  const styles = await lireStyles(supabase, [...new Set(contenus.flatMap(stylesDeLaProposition))]);
  const photos = await lirePhotosNommees(supabase, editionId, [...new Set(contenus.flatMap(photosDeLaProposition))]);
  if (styles.statut === "erreur" || photos.statut === "erreur") return null;
  const cat = catalogueDe(styles.valeur);
  const connues = photosConnuesDe(photos.valeur);
  return (c: ContenuProposition) => referencesInvalides(c, cat, connues);
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!collectifOuvert()) return new NextResponse(null, { status: 404 });
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return NextResponse.json({ error: "non_authentifie" }, { status: 401 });
  const { id } = await params;
  if (!estUuid(id)) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  const supabase = makeSupabase();

  const [ed, mags, props] = await Promise.all([
    lireEdition(supabase, id),
    supabase.from("collectif_magazines").select("id, rang, nom").eq("edition_id", id).order("rang", { ascending: true }).returns<MagazineLu[]>(),
    lirePropositions(supabase, id),
  ]);
  if (ed.error) {
    if (tableAbsente(ed.error.code)) return NextResponse.json({ error: ERREUR_MIGRATION_ABSENTE }, { status: 503 });
    return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
  }
  if (!ed.data) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  if (mags.error || props.statut === "erreur") return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });

  const etatEdition = etatEffectif(ed.data.etat, ed.data.cloture_le, new Date());
  const parMagazine = new Map(props.valeur.map((l) => [l.magazine_id, l]));
  const contenus = props.valeur.map((l) => lireProposition(l.contenu));
  const refs = await verifierReferences(supabase, id, contenus);
  if (!refs) return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });

  const magazines = (mags.data ?? []).map((m) => {
    const l = parMagazine.get(m.id) ?? null;
    const etat = etatProposition(l);
    if (!l) return { magazine_id: m.id, rang: m.rang, nom: m.nom, etat, proposition: null, manques: manquesPourPublier(lireProposition(null)), remarques: [], references: [] };
    const contenu = lireProposition(l.contenu);
    return {
      magazine_id: m.id,
      rang: m.rang,
      nom: m.nom,
      etat,
      proposition: {
        version: l.version,
        contenu,
        choix: lireChoix(l.choix, contenu),
        /* Tranche 4 : ce que le client a retenu (ambiance nommée, couverture, titre effectifs), le
           compteur « autre style », et « validée par … le … ». */
        retenu: retenuPourAtelier(l),
        publiee_le: l.publiee_le,
        publiee_par: l.publiee_par ?? null,
        validee_le: l.validee_le,
        validee_par: l.validee_par ?? null,
        maj_le: l.maj_le,
        maj_par: l.maj_par ?? null,
      },
      manques: manquesPourPublier(contenu),
      remarques: remarquesProposition(contenu, ed.data?.pagination_prevue ?? null),
      references: refs(contenu),
    };
  });

  let catalogue: unknown = undefined;
  if (new URL(request.url).searchParams.get("catalogue") === "1") {
    const st = await lireStyles(supabase);
    if (st.statut === "erreur") return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
    catalogue = await Promise.all(
      st.valeur.map(async (s) => ({
        id: s.id,
        nom: s.nom,
        publie: s.publie,
        palettes: s.palettes,
        typos: { titres: s.typos.titres, texte: s.typos.texte, echantillon: await signerOuRien(s.typos.echantillon_key) },
      }))
    );
  }

  return NextResponse.json(
    {
      ok: true,
      absente: props.absente,
      ...(props.absente ? { migration: MIGRATION_PROPOSITION_STYLE } : {}),
      etatEdition,
      momentDePublier: momentDePublier(etatEdition) && !ed.data.archive_le,
      magazines,
      ...(catalogue !== undefined ? { catalogue } : {}),
    },
    { headers: SANS_CACHE }
  );
}

async function signerOuRien(key: string | null): Promise<string | null> {
  if (!key) return null;
  try {
    return await signerGet(key);
  } catch {
    return null;
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!collectifOuvert()) return new NextResponse(null, { status: 404 });
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return NextResponse.json({ error: "non_authentifie" }, { status: 401 });
  /* L'atelier, et lui seul (droits.ts) : le cookie admin EST le rôle atelier. */
  if (!peutPublier("atelier")) return NextResponse.json({ error: "interdit" }, { status: 403 });
  const { id } = await params;
  if (!estUuid(id)) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  const corps = await lireCorps(request);
  if (!corps) return NextResponse.json({ error: "corps_illisible" }, { status: 400 });
  const action = corps.action;
  if (action !== "enregistrer" && action !== "publier" && action !== "depublier") return NextResponse.json({ error: "action_inconnue" }, { status: 400 });
  if (!estUuid(corps.magazine)) return NextResponse.json({ error: "magazine_introuvable" }, { status: 404 });
  const magazineId = corps.magazine.toLowerCase();
  const version = lireVersion(corps.version);
  if (version === undefined) return NextResponse.json({ error: "saisie", erreurs: ["La version est illisible."] }, { status: 422 });

  /* La saisie d'abord : un contenu refusé ne coûte aucune lecture. */
  let saisi: ContenuProposition | null = null;
  if (action === "enregistrer") {
    const s = lireSaisieProposition(corps.contenu);
    if (!s.ok) return NextResponse.json({ error: "saisie", erreurs: s.erreurs }, { status: 422 });
    saisi = s.contenu;
  }

  const supabase = makeSupabase();
  const [ed, mag] = await Promise.all([
    lireEdition(supabase, id),
    supabase.from("collectif_magazines").select("id, rang, nom").eq("id", magazineId).eq("edition_id", id).maybeSingle<MagazineLu>(),
  ]);
  if (ed.error) {
    if (tableAbsente(ed.error.code)) return NextResponse.json({ error: ERREUR_MIGRATION_ABSENTE }, { status: 503 });
    return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
  }
  if (!ed.data) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  if (mag.error) return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
  /* Le magazine doit être de CETTE édition (la ligne porte les deux ids). */
  if (!mag.data) return NextResponse.json({ error: "magazine_introuvable" }, { status: 404 });

  const lue = await lirePropositionDuMagazine(supabase, id, magazineId);
  if (lue.statut === "erreur") return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
  if (lue.absente) return migrationAbsente();
  const ligne = lue.valeur;
  const etat = etatProposition(ligne);
  const par = prenomDe(qui);
  const maintenant = new Date().toISOString();

  if (action === "enregistrer" && saisi) return enregistrer(supabase, { id, mag: mag.data, ligne, etat, version, contenu: saisi, par, qui, maintenant, pagination: ed.data.pagination_prevue });

  if (action === "publier") {
    if (etat === "publiee" || etat === "validee") return NextResponse.json({ ok: true, deja: true, etat, version: ligne?.version ?? null, journal: true });
    if (!ligne) return NextResponse.json({ error: "rien_a_publier", message: "Aucun brouillon à publier." }, { status: 409 });
    if (ed.data.archive_le) return NextResponse.json({ error: "edition_archivee", message: "Édition archivée." }, { status: 409 });
    const etatEdition = etatEffectif(ed.data.etat, ed.data.cloture_le, new Date());
    if (!momentDePublier(etatEdition)) {
      return NextResponse.json(
        { error: etatEdition === "preparation" ? "collecte_ouverte" : "trop_tard", message: etatEdition === "preparation" ? "À publier après la collecte." : "L'édition est passée." },
        { status: 409 }
      );
    }
    if (version !== ligne.version) return conflit(ligne.version);
    const contenu = lireProposition(ligne.contenu);
    const manques = manquesPourPublier(contenu);
    const refs = await verifierReferences(supabase, id, [contenu]);
    if (!refs) return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
    const references = refs(contenu);
    const remarques = remarquesProposition(contenu, ed.data.pagination_prevue);
    if (manques.length || references.length) return NextResponse.json({ error: "incomplete", manques, references, remarques }, { status: 422 });
    if (corps.verifier === true) return NextResponse.json({ ok: true, verifier: true, manques, references, remarques, version: ligne.version });

    const { data, error } = await supabase
      .from("collectif_propositions_style")
      .update({ publiee_le: maintenant, publiee_par: par, version: ligne.version + 1, maj_le: maintenant, maj_par: par })
      .eq("id", ligne.id)
      .eq("version", ligne.version)
      .is("publiee_le", null)
      .is("validee_le", null)
      .select("id");
    if (error) {
      if (propositionStyleAbsente(error)) return migrationAbsente();
      console.error("[collectif] proposition de style non publiée", error.code, error.message);
      return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
    }
    if ((data ?? []).length !== 1) return conflit(null);
    const journal = await journaliser(supabase, { editionId: id }, "proposition_style_publiee", { par, magazine: mag.data.rang, nom: mag.data.nom, version: ligne.version + 1 }, qui);
    return NextResponse.json({ ok: true, etat: "publiee", publiee_le: maintenant, version: ligne.version + 1, remarques, journal });
  }

  /* depublier */
  if (!ligne || etat === "brouillon" || etat === "a_preparer") return NextResponse.json({ ok: true, deja: true, etat, version: ligne?.version ?? null, journal: true });
  if (!depubliable(etat)) return NextResponse.json({ error: "deja_validee", message: "Validée par le client." }, { status: 409 });
  if (version !== ligne.version) return conflit(ligne.version);
  const { data, error } = await supabase
    .from("collectif_propositions_style")
    .update({ publiee_le: null, publiee_par: null, version: ligne.version + 1, maj_le: maintenant, maj_par: par })
    .eq("id", ligne.id)
    .eq("version", ligne.version)
    .is("validee_le", null)
    .select("id");
  if (error) {
    if (propositionStyleAbsente(error)) return migrationAbsente();
    console.error("[collectif] proposition de style non remise en brouillon", error.code, error.message);
    return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
  }
  if ((data ?? []).length !== 1) return conflit(null);
  const journal = await journaliser(supabase, { editionId: id }, "proposition_style_depubliee", { par, magazine: mag.data.rang, nom: mag.data.nom, version: ligne.version + 1 }, qui);
  return NextResponse.json({ ok: true, etat: "brouillon", version: ligne.version + 1, journal });
}

type Enregistrement = {
  id: string;
  mag: MagazineLu;
  ligne: LigneProposition | null;
  etat: ReturnType<typeof etatProposition>;
  version: number | null;
  contenu: ContenuProposition;
  par: string;
  qui: string;
  maintenant: string;
  pagination: number | null;
};

/**
 * Le brouillon : créé (`version: null`) ou remplacé (la version de la base).
 * Les références doivent tenir dès le brouillon (une photo d'une autre
 * édition, une palette inconnue : 422) ; ce qui MANQUE pour publier, non.
 * Journal : une ligne à la CRÉATION seulement (`proposition_style_commencee`),
 * pas une par enregistrement.
 */
async function enregistrer(supabase: ReturnType<typeof makeSupabase>, e: Enregistrement): Promise<NextResponse> {
  if (!modifiable(e.etat)) return NextResponse.json({ error: "proposition_publiee", message: "Remettre en brouillon d'abord." }, { status: 409 });
  const refs = await verifierReferences(supabase, e.id, [e.contenu]);
  if (!refs) return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
  const references = refs(e.contenu);
  if (references.length) return NextResponse.json({ error: "references", erreurs: references }, { status: 422 });
  const manques = manquesPourPublier(e.contenu);
  const remarques = remarquesProposition(e.contenu, e.pagination);

  if (!e.ligne) {
    if (e.version !== null) return conflit(null);
    const { data, error } = await supabase
      .from("collectif_propositions_style")
      .insert({ edition_id: e.id, magazine_id: e.mag.id, contenu: e.contenu, version: 1, cree_par: e.par, maj_le: e.maintenant, maj_par: e.par })
      .select("version, maj_le")
      .maybeSingle<{ version: number; maj_le: string }>();
    if (error) {
      if (propositionStyleAbsente(error)) return migrationAbsente();
      /* Deux enregistrements simultanés du premier brouillon : `unique (magazine_id)`. */
      if (error.code === "23505") return conflit(null);
      console.error("[collectif] proposition de style non créée", error.code, error.message);
      return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
    }
    const journal = await journaliser(supabase, { editionId: e.id }, "proposition_style_commencee", { par: e.par, magazine: e.mag.rang, nom: e.mag.nom }, e.qui);
    return NextResponse.json({ ok: true, etat: "brouillon", version: data?.version ?? 1, maj_le: data?.maj_le ?? e.maintenant, manques, remarques, journal });
  }

  if (e.version !== e.ligne.version) return conflit(e.ligne.version);
  const { data, error } = await supabase
    .from("collectif_propositions_style")
    .update({ contenu: e.contenu, version: e.ligne.version + 1, maj_le: e.maintenant, maj_par: e.par })
    .eq("id", e.ligne.id)
    .eq("version", e.ligne.version)
    .is("publiee_le", null)
    .select("version");
  if (error) {
    if (propositionStyleAbsente(error)) return migrationAbsente();
    console.error("[collectif] proposition de style non enregistrée", error.code, error.message);
    return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
  }
  if ((data ?? []).length !== 1) return conflit(null);
  return NextResponse.json({ ok: true, etat: "brouillon", version: e.ligne.version + 1, maj_le: e.maintenant, manques, remarques, journal: true });
}
