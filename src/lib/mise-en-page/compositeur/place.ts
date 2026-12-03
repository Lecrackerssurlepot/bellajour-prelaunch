/**
 * LA PLACE DES PHOTOS (02/12 soir, CG-29 à CG-32) : la géométrie pure des quatre règles, lue par la pose (`pose.ts`) et la trame
 * (`trame.ts`) seulement sous le réglage `ReglagesV2.place`. Les seuils sont dans `reglagesCompositeur.ts` (`REGLES_PLACE`), tous à
 * faire valider par Mathias. Règles GÉNÉRALES (M-01) : elles lisent un format, un nombre de personnes, des tags de lecture et des
 * rectangles, jamais un projet. Module pur.
 *
 *  - CG-29 : une personne en pied a son cadre vertical (`enPied`, `pageSansCadreVertical`).
 *  - CG-30 : un paysage ou un lieu en plan large ne va jamais dans le plus petit cadre (`paysageEnDetail`).
 *  - CG-31 : un détail a une taille minimale (`aireMinCadre`, `agrandirSansDeformer`).
 *  - CG-32 : les cadres prennent la place disponible (`bandesVides`, `cadreDansLaBande`).
 */

import { MARGES, type Rect } from "../geometrie";
import { REGLAGES_PLACE } from "./reglagesCompositeur";
import { FORMAT_TRES_LARGE } from "./recadrageV2";
import { REGLAGES_ACCORDS } from "./accords";

const P = REGLAGES_PLACE;
const PAGE_L = 210, PAGE_H = 297;
/** L'écart entre deux cadres voisins d'un même bord qui compte encore pour un bord tenu (une gouttière et sa tolérance, mm). */
const GOUTTIERE_TOLEREE = 6;

/* ─────────────────────────── CG-29 : une personne en pied a son cadre vertical ─────────────────────────── */

/** CG-29 : une photo VERTICALE (rapport ≤ `EN_PIED_RAPPORT_MAX`) qui porte au moins une personne lue ou un visage. */
export const enPied = (px: { l: number; h: number }, personnes: number, visages: number): boolean =>
  px.l / Math.max(1, px.h) <= P.EN_PIED_RAPPORT_MAX + 1e-9 && (personnes >= 1 || visages >= 1);

/** CG-29 : un cadre couché (plus large que haut) pour une photo en pied. */
export const cadreCouche = (c: { l: number; h: number }): boolean => c.l > c.h + 1e-6;

/** CG-29 : la photo en pied est-elle COUPÉE par son cadre couché ? La zone importante entamée au-delà de `zoneMax`, ou une personne, un
 *  visage coupés ou sortis. Un cadre vertical, ou une photo qui n'est pas en pied : non. */
export function enPiedCoupe(enPiedOui: boolean, cadre: { l: number; h: number }, b: { zone_perdue: number; personnes_coupees: number; visages_coupes: number; visages_hors: number }, zoneMax: number): boolean {
  if (!enPiedOui || !cadreCouche(cadre)) return false;
  return b.zone_perdue > zoneMax + 1e-9 || b.personnes_coupees + b.visages_coupes + b.visages_hors > 0;
}

/** CG-29 (trame) : une PAGE qui réunit une verticale en pied et au moins `TRES_LARGES_PAR_PAGE` photos très larges : aucune forme de page ne
 *  donne à la verticale un cadre vertical sans réduire les très larges en vignettes (au banc : 433 formes, aucune). */
export function pageSansCadreVertical(photos: readonly { l: number; h: number; personnes: number; visages: number; seule?: boolean }[]): boolean {
  if (photos.length < 2) return false;
  const larges = photos.filter((x) => x.l / Math.max(1, x.h) >= FORMAT_TRES_LARGE).length;
  return larges >= P.TRES_LARGES_PAR_PAGE && photos.some((x) => enPied(x, x.personnes, x.visages));
}

/* ─────────────────────────── CG-30 : un paysage ne va jamais dans le plus petit cadre ─────────────────────────── */

/** CG-30 : un cadre « détail » au sens des accords (`emplacementDe` : moins de `AIRE_DETAIL` de la surface du plus grand cadre). */
export const cadreDetail = (aireRel: number): boolean => aireRel < REGLAGES_ACCORDS.AIRE_DETAIL - 1e-9;

/** CG-30 : un paysage ou un lieu en plan large (tags de la lecture, ou `vueLarge`) posé dans un cadre détail, quand la partie a plusieurs
 *  cadres (seule, une photo n'a pas de plus petit cadre). */
export const paysageEnDetail = (large: boolean, aireRel: number, nCadres: number): boolean => large && nCadres > 1 && cadreDetail(aireRel);

/* ─────────────────────────── CG-31 : un détail a une taille minimale ─────────────────────────── */

/** CG-31 : la surface minimale d'un cadre photo (mm²), `PART_MIN_CADRE` de la page. */
export const aireMinCadre = (): number => P.PART_MIN_CADRE * PAGE_L * PAGE_H;
/** CG-31 : ce cadre est-il sous la surface minimale ? */
export const cadreTropPetit = (c: { l: number; h: number }): boolean => c.l * c.h < aireMinCadre() - 1e-6;

/** La page d'un cadre (« gauche », « droite ») ; null s'il est à cheval sur le pli. */
export function pageDuCadre(c: Rect): "gauche" | "droite" | null {
  if (c.x < PAGE_L - 1 && c.x + c.l > PAGE_L + 1) return null;
  return c.x + c.l / 2 < PAGE_L ? "gauche" : "droite";
}

/** La zone utile d'une page (marges de la géométrie), en repère planche. */
export function zoneUtile(page: "gauche" | "droite"): Rect {
  const x0 = page === "gauche" ? 0 : PAGE_L;
  const g = page === "gauche" ? MARGES.exterieure : MARGES.interieure, d = page === "gauche" ? MARGES.interieure : MARGES.exterieure;
  return { x: x0 + g, y: MARGES.haut, l: PAGE_L - g - d, h: PAGE_H - MARGES.haut - MARGES.bas };
}

const libreDe = (r: Rect, obstacles: readonly Rect[], limite: Rect, G: number): boolean =>
  r.x >= limite.x - 1e-6 && r.y >= limite.y - 1e-6 && r.x + r.l <= limite.x + limite.l + 1e-6 && r.y + r.h <= limite.y + limite.h + 1e-6
  && obstacles.every((o) => r.x + r.l <= o.x - G + 1e-6 || o.x + o.l <= r.x - G + 1e-6 || r.y + r.h <= o.y - G + 1e-6 || o.y + o.h <= r.y - G + 1e-6);

/** Les points fixes essayés quand un cadre grandit sans se déformer : un coin, puis le milieu d'un bord, puis le centre (un bord gardé reste
 *  aligné sur le bloc). */
const ANCRES: readonly [number, number][] = [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5], [0.5, 0.5]];

/**
 * CG-31 : le cadre AGRANDI SANS DÉFORMATION (même rapport, donc même recadrage relatif : la photo n'y perd rien de plus) jusqu'à `aireMin`,
 * dans `limite` (la page moins ses marges, ou le cadre lui-même s'il en déborde), à une gouttière `G` de chaque obstacle (autres cadres,
 * textes). Null si aucune ancre ne le permet. Un cadre déjà assez grand rend lui-même.
 */
export function agrandirSansDeformer(F: Rect, aireMin: number, obstacles: readonly Rect[], limite: Rect, G: number): Rect | null {
  if (F.l * F.h >= aireMin - 1e-6) return F;
  const s = Math.sqrt(aireMin / Math.max(1e-9, F.l * F.h));
  const l = Math.ceil(F.l * s * 2) / 2, h = l * (F.h / F.l);
  const x0 = Math.min(limite.x, F.x), y0 = Math.min(limite.y, F.y);
  const lim: Rect = { x: x0, y: y0, l: Math.max(limite.x + limite.l, F.x + F.l) - x0, h: Math.max(limite.y + limite.h, F.y + F.h) - y0 };
  const r2 = (v: number) => Math.round(v * 100) / 100;
  for (const [ax, ay] of ANCRES) {
    const r = { x: F.x - (l - F.l) * ax, y: F.y - (h - F.h) * ay, l, h };
    if (libreDe(r, obstacles, lim, G)) return { x: r2(r.x), y: r2(r.y), l: r2(r.l), h: r2(r.h) };
  }
  return null;
}

/* ─────────────────────────── CG-32 : les cadres prennent la place disponible ─────────────────────────── */

/** Une bande vide d'une page : en haut ou en bas du bloc de photos, de la marge au bord du bloc, sans photo ni texte. `bords` : les index
 *  des cadres dont le bord touche la bande (ceux qui grandiront, tous du même pas). */
export type BandeVide = { cote: "haut" | "bas"; y0: number; y1: number; bords: number[] };

/**
 * CG-32 : les bandes vides d'une page (haut, bas) : entre la marge de la page (`MARGES`) et le bloc des photos, au moins `BANDE_VIDE_MIN`
 * de la hauteur de page, sans aucun texte (posé ou prévu par le gabarit : un blanc voulu pour un texte n'est pas perdu) sur toute la
 * largeur de la page. Un bloc qui touche déjà le fond perdu de ce côté n'a pas de bande.
 */
export function bandesVides(photos: readonly Rect[], textes: readonly Rect[], page: "gauche" | "droite"): BandeVide[] {
  const x0 = page === "gauche" ? 0 : PAGE_L;
  const ici = photos.map((r, i) => ({ r, i })).filter(({ r }) => pageDuCadre(r) === page);
  if (!ici.length || photos.some((r) => pageDuCadre(r) === null && r.x < x0 + PAGE_L && r.x + r.l > x0)) return [];
  const haut = Math.min(...ici.map(({ r }) => r.y)), bas = Math.max(...ici.map(({ r }) => r.y + r.h));
  const min = P.BANDE_VIDE_MIN * PAGE_H;
  const texteDans = (y0: number, y1: number) => textes.some((t) => t.x < x0 + PAGE_L && t.x + t.l > x0 && t.y < y1 && t.y + t.h > y0);
  const out: BandeVide[] = [];
  const yh = MARGES.haut, yb = PAGE_H - MARGES.bas;
  /* le bord du bloc doit être TENU sur toute sa largeur par les cadres qui grandiront : un seul cadre qui monte à côté d'un autre plus bas
     ouvrirait un trou dans le bloc (au banc, un trou blanc de 51 × 13 %) */
  const xg = Math.min(...ici.map(({ r }) => r.x)), xd = Math.max(...ici.map(({ r }) => r.x + r.l));
  const tenu = (bords: number[]): boolean => {
    const iv = bords.map((i) => photos[i]).sort((a, b) => a.x - b.x);
    let x = xg;
    for (const r of iv) { if (r.x > x + GOUTTIERE_TOLEREE) return false; x = Math.max(x, r.x + r.l); }
    return x >= xd - 1;
  };
  const bordsHaut = ici.filter(({ r }) => Math.abs(r.y - haut) <= 1).map(({ i }) => i);
  const bordsBas = ici.filter(({ r }) => Math.abs(r.y + r.h - bas) <= 1).map(({ i }) => i);
  if (haut > 0.5 && haut - yh >= min - 1e-6 && !texteDans(0, haut) && tenu(bordsHaut)) out.push({ cote: "haut", y0: yh, y1: haut, bords: bordsHaut });
  if (bas < PAGE_H - 0.5 && yb - bas >= min - 1e-6 && !texteDans(bas, PAGE_H) && tenu(bordsBas)) out.push({ cote: "bas", y0: bas, y1: yb, bords: bordsBas });
  return out;
}


/** CG-32 : le cadre `F` grandi de `d` mm dans la bande (vers le haut ou vers le bas), sa largeur et son autre bord gardés. */
export const cadreDansLaBande = (F: Rect, cote: "haut" | "bas", d: number): Rect => (cote === "haut" ? { ...F, y: F.y - d, h: F.h + d } : { ...F, h: F.h + d });
