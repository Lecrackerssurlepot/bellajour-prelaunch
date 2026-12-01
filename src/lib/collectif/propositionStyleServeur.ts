/**
 * La proposition de style, côté SERVEUR (lot 2, tranche 3, 01/12) : les
 * lectures de `collectif_propositions_style`, des styles et des photos qu'elle
 * nomme. Module À EFFETS (Supabase, service key) : serveur uniquement. La règle
 * vit dans `propositionStyle.ts` (pur) ; ici, seulement aller chercher.
 *
 * ⚠️ TABLE ABSENTE = « PAS DE PROPOSITION », JAMAIS UNE ERREUR (migration
 * 20261202 écrite, non appliquée) : chaque lecture rend `absente: true` et des
 * lignes vides. C'est l'écriture (la route admin) qui répond 503 et nomme le
 * fichier. Une autre erreur se rend comme telle (`statut: "erreur"`) : on ne
 * dit pas « rien de publié » sur une lecture ratée.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { colonnesAvecMoyenne, lireAvecMoyenne } from "./grillePhotos";
import { lireHorsCorbeille } from "./horsCorbeille";
import { propositionStyleAbsente, TABLE_PROPOSITION_STYLE } from "./migration";
import type { CatalogueStyles, LigneProposition, PhotosConnues } from "./propositionStyle";

export const COLONNES_PROPOSITION =
  "id, edition_id, magazine_id, contenu, choix, version, publiee_le, publiee_par, validee_le, validee_par, created_at, maj_le, cree_par, maj_par";

export type Lu<T> = { statut: "ok"; valeur: T; absente: boolean } | { statut: "erreur"; message: string };

/** Les propositions d'une édition (une par magazine au plus). Table absente : aucune, `absente: true`. */
export async function lirePropositions(supabase: SupabaseClient, editionId: string): Promise<Lu<LigneProposition[]>> {
  const { data, error } = await supabase.from(TABLE_PROPOSITION_STYLE).select(COLONNES_PROPOSITION).eq("edition_id", editionId).returns<LigneProposition[]>();
  if (error) {
    if (propositionStyleAbsente(error)) return { statut: "ok", valeur: [], absente: true };
    return { statut: "erreur", message: `${error.code ?? "?"} ${error.message}` };
  }
  return { statut: "ok", valeur: data ?? [], absente: false };
}

/** La proposition d'UN magazine de l'édition, ou `null`. */
export async function lirePropositionDuMagazine(supabase: SupabaseClient, editionId: string, magazineId: string): Promise<Lu<LigneProposition | null>> {
  const { data, error } = await supabase
    .from(TABLE_PROPOSITION_STYLE)
    .select(COLONNES_PROPOSITION)
    .eq("edition_id", editionId)
    .eq("magazine_id", magazineId)
    .maybeSingle<LigneProposition>();
  if (error) {
    if (propositionStyleAbsente(error)) return { statut: "ok", valeur: null, absente: true };
    return { statut: "erreur", message: `${error.code ?? "?"} ${error.message}` };
  }
  return { statut: "ok", valeur: data ?? null, absente: false };
}

/**
 * Une proposition de l'édition est-elle PUBLIÉE (validée comprise) ? C'est ce
 * qui FIGE les goûts du client (`goutsModifiables`, `propositionPubliee`).
 * Table absente : non.
 */
export async function propositionPublieeDansEdition(supabase: SupabaseClient, editionId: string): Promise<Lu<boolean>> {
  const { data, error } = await supabase
    .from(TABLE_PROPOSITION_STYLE)
    .select("id")
    .eq("edition_id", editionId)
    .not("publiee_le", "is", null)
    .limit(1)
    .returns<{ id: string }[]>();
  if (error) {
    if (propositionStyleAbsente(error)) return { statut: "ok", valeur: false, absente: true };
    return { statut: "erreur", message: `${error.code ?? "?"} ${error.message}` };
  }
  return { statut: "ok", valeur: (data ?? []).length > 0, absente: false };
}

/**
 * Les magazines de l'édition qui PORTENT une proposition (brouillon, publiée ou validée) :
 * ils ne sont pas « vides » (`magazineVide`), sinon les retirer en réglages la supprimerait
 * en cascade. Table absente : aucun (la règle d'avant).
 */
export async function magazinesAvecProposition(supabase: SupabaseClient, editionId: string): Promise<Lu<Set<string>>> {
  const { data, error } = await supabase.from(TABLE_PROPOSITION_STYLE).select("magazine_id").eq("edition_id", editionId).returns<{ magazine_id: string }[]>();
  if (error) {
    if (propositionStyleAbsente(error)) return { statut: "ok", valeur: new Set(), absente: true };
    return { statut: "erreur", message: `${error.code ?? "?"} ${error.message}` };
  }
  return { statut: "ok", valeur: new Set((data ?? []).map((l) => l.magazine_id)), absente: false };
}

/* ─────────────────────────── les styles ─────────────────────────── */

export type PaletteLue = { cle: string; nom: string; couleurs: string[] };
export type StyleLu = {
  id: string;
  slug: string;
  nom: string;
  publie: boolean;
  palettes: PaletteLue[];
  typos: { titres: string; texte: string; echantillon_key: string | null; echantillon_tailles?: unknown };
};

type StyleBrut = {
  id: string;
  slug: string;
  nom: string;
  publie: boolean;
  palettes: unknown;
  typos: unknown;
};

function versStyleLu(s: StyleBrut): StyleLu {
  const palettes = Array.isArray(s.palettes)
    ? (s.palettes as unknown[]).flatMap((p) => {
        const x = (p ?? {}) as Record<string, unknown>;
        return typeof x.cle === "string" && typeof x.nom === "string" && Array.isArray(x.couleurs)
          ? [{ cle: x.cle, nom: x.nom, couleurs: (x.couleurs as unknown[]).filter((c): c is string => typeof c === "string") }]
          : [];
      })
    : [];
  const t = (s.typos && typeof s.typos === "object" ? s.typos : {}) as Record<string, unknown>;
  return {
    id: s.id,
    slug: s.slug,
    nom: s.nom,
    publie: s.publie,
    palettes,
    typos: {
      titres: typeof t.titres === "string" ? t.titres : "",
      texte: typeof t.texte === "string" ? t.texte : "",
      echantillon_key: typeof t.echantillon_key === "string" ? t.echantillon_key : null,
      echantillon_tailles: t.echantillon_tailles,
    },
  };
}

/**
 * Les styles, publiés ou non (l'atelier compose avec tout ce qu'il a créé ;
 * un style dépublié reste lisible par la proposition qui le nomme, comme un
 * brief). `ids` absent : tous, dans l'ordre du mur (le sélecteur de la fiche).
 */
export async function lireStyles(supabase: SupabaseClient, ids?: readonly string[]): Promise<Lu<StyleLu[]>> {
  if (ids && !ids.length) return { statut: "ok", valeur: [], absente: false };
  let q = supabase.from("collectif_styles").select("id, slug, nom, publie, palettes, typos");
  if (ids) q = q.in("id", [...ids]);
  const { data, error } = await q.order("ordre", { ascending: true }).order("created_at", { ascending: true }).returns<StyleBrut[]>();
  if (error) return { statut: "erreur", message: `${error.code ?? "?"} ${error.message}` };
  return { statut: "ok", valeur: (data ?? []).map(versStyleLu), absente: false };
}

/** Ce que la règle pure demande des styles : les clés de palette, et des typographies nommées. */
export function catalogueDe(styles: readonly StyleLu[]): CatalogueStyles {
  return new Map(styles.map((s) => [s.id.toLowerCase(), { palettes: s.palettes.map((p) => p.cle), typos: Boolean(s.typos.titres.trim() && s.typos.texte.trim()) }]));
}

/* ─────────────────────────── les photos ─────────────────────────── */

export type PhotoLue = { id: string; signalee: boolean; vignette_key: string | null; moyenne_key?: string | null };

/**
 * Les photos nommées qui sont VRAIMENT de cette édition : arrivées
 * (`confirmee_le`), hors corbeille (`lireHorsCorbeille`, repli sans la migration
 * 20261023), avec la clé de leur version moyenne si la colonne existe
 * (`lireAvecMoyenne`). Une photo d'une autre édition n'est jamais rendue :
 * le filtre `edition_id` est dans la requête.
 */
export async function lirePhotosNommees(supabase: SupabaseClient, editionId: string, ids: readonly string[]): Promise<Lu<PhotoLue[]>> {
  if (!ids.length) return { statut: "ok", valeur: [], absente: false };
  const liste = [...new Set(ids.map((i) => i.toLowerCase()))];
  const lue = await lireHorsCorbeille((avec) =>
    lireAvecMoyenne((avecMoyenne) => {
      const q = supabase
        .from("collectif_photos")
        .select(colonnesAvecMoyenne("id, signalee, vignette_key", avecMoyenne))
        .eq("edition_id", editionId)
        .in("id", liste)
        .not("confirmee_le", "is", null);
      return (avec ? q.is("supprimee_le", null) : q).returns<PhotoLue[]>();
    })
  );
  if (lue.error) return { statut: "erreur", message: `${lue.error.code ?? "?"} ${lue.error.message}` };
  return { statut: "ok", valeur: (lue.data ?? []) as PhotoLue[], absente: false };
}

/** Ce que la règle pure demande des photos : lesquelles sont connues, lesquelles sont « à ne pas publier ». */
export function photosConnuesDe(photos: readonly PhotoLue[]): PhotosConnues {
  return new Map(photos.map((p) => [p.id.toLowerCase(), { signalee: Boolean(p.signalee) }]));
}
