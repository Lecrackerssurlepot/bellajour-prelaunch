/**
 * Le déroulé d'une proposition de style DESSINÉ en doubles pages (09/12/2026).
 * Module PUR, importable navigateur.
 *
 * Source : la trame de la maquette d'idées Agicap (design-explorations/
 * agicap-noel-2026-12-08, « Votre magazine, page à page ») : chaque temps est
 * un moment numéroté, ses doubles pages dessinées côte à côte, les blocs sont
 * les photos. Ici rien n'est inventé : tout vient du déroulé que l'atelier a
 * saisi (`pages`, `densite`, `photos` de chaque temps).
 *
 * - Un temps de `p` pages fait `ceil(p / 2)` doubles ; une page restante (p
 *   impair) est une double à UNE page. Sans pages connues : une double, sans
 *   numéro de page (on ne devine pas).
 * - Les pages se numérotent à la suite, temps après temps, en partant de 1
 *   (la couverture ne compte pas). Dès qu'un temps n'a pas ses pages, la suite
 *   ne se numérote plus : un numéro faux serait pire que pas de numéro.
 * - Le nombre de blocs d'une double suit la densité du temps (aérée : 1 puis
 *   2 ; équilibrée : 2 puis 3 ; dense : 4 puis 6), en alternance pour que deux
 *   doubles voisines ne se ressemblent pas.
 * - Les photos du temps (six au plus) remplissent les blocs DANS L'ORDRE, sans
 *   jamais se répéter ; les blocs restants sont vides (« vos photos ici »).
 */

import type { Densite } from "./propositionStyle";

/** Les blocs par double, selon la densité ; la double `i` prend `MOTIFS[densite][i % 2]`. */
export const BLOCS_PAR_DENSITE: Readonly<Record<Densite, readonly [number, number]>> = {
  aeree: [1, 2],
  equilibree: [2, 3],
  dense: [4, 6],
};

/** Au-delà, un temps montre ses premières doubles et « + N » (un temps de 40 pages ne fait pas 20 dessins). */
export const DOUBLES_MONTREES_MAX = 6;

export type TempsPourDoubles<P> = { cle: string; pages: number | null; densite: Densite; photos: readonly P[] };

export type DoubleDessinee<P> = {
  /** Le numéro de la double dans tout le magazine (1, 2, 3…). */
  numero: number;
  /** Le rang du temps (0, 1…) et sa clé. */
  temps: number;
  cle: string;
  /** Le rang de la double DANS son temps (0, 1…). */
  rang: number;
  /** « p. 3-4 », « p. 9 » ; `null` quand les pages ne se numérotent pas. */
  pages: string | null;
  /** Une seule page (la dernière d'un temps aux pages impaires). */
  seule: boolean;
  /** Les blocs, dans l'ordre : une photo, ou `null` (un bloc vide). */
  blocs: (P | null)[];
};

export type TempsDessine<P> = {
  cle: string;
  /** Toutes les doubles du temps (pour la feuille agrandie, qui les parcourt toutes). */
  doubles: DoubleDessinee<P>[];
  /** Combien ne sont pas dessinées dans la liste (au-delà de `DOUBLES_MONTREES_MAX`). */
  enPlus: number;
};

export type DerouleDessine<P> = {
  temps: TempsDessine<P>[];
  /** Toutes les doubles du magazine, à la suite. */
  doubles: DoubleDessinee<P>[];
  /** Les pages du déroulé, `null` si un temps n'a pas les siennes. */
  pages: number | null;
};

function pagesValides(p: number | null): number | null {
  return typeof p === "number" && Number.isInteger(p) && p > 0 ? p : null;
}

export function dessinerDeroule<P>(deroule: readonly TempsPourDoubles<P>[]): DerouleDessine<P> {
  let page = 0;
  let numerote = true;
  let numero = 0;
  let total: number | null = 0;
  const temps = deroule.map((t, it): TempsDessine<P> => {
    const p = pagesValides(t.pages);
    if (p === null) {
      numerote = false;
      total = null;
    } else if (total !== null) total += p;
    const nb = p === null ? 1 : Math.ceil(p / 2);
    const motif = BLOCS_PAR_DENSITE[t.densite] ?? BLOCS_PAR_DENSITE.equilibree;
    let photo = 0;
    const doubles: DoubleDessinee<P>[] = [];
    for (let r = 0; r < nb; r++) {
      const seule = p !== null && r === nb - 1 && p % 2 === 1;
      /* Une page seule porte au plus la moitié des blocs (au moins un). */
      const n = seule ? Math.max(1, Math.floor(motif[r % 2] / 2)) : motif[r % 2];
      const blocs: (P | null)[] = [];
      for (let b = 0; b < n; b++) blocs.push(photo < t.photos.length ? t.photos[photo++] : null);
      let etiquette: string | null = null;
      if (numerote && p !== null) {
        etiquette = seule ? `p. ${page + 1}` : `p. ${page + 1}-${page + 2}`;
        page += seule ? 1 : 2;
      }
      numero += 1;
      doubles.push({ numero, temps: it, cle: t.cle, rang: r, pages: etiquette, seule, blocs });
    }
    return { cle: t.cle, doubles, enPlus: Math.max(0, doubles.length - DOUBLES_MONTREES_MAX) };
  });
  return { temps, doubles: temps.flatMap((t) => t.doubles), pages: total };
}

/**
 * Où poser les blocs d'une double : des rectangles en POURCENTAGE de la double
 * (gauche, haut, largeur, hauteur), la pliure au milieu. Un dessin, pas une
 * mise en page : il dit « beaucoup de photos » ou « une grande », rien de plus.
 */
export type Rect = readonly [number, number, number, number];

const GABARITS: Readonly<Record<number, readonly Rect[]>> = {
  1: [[6, 10, 38, 80]],
  2: [
    [6, 12, 38, 76],
    [56, 12, 38, 76],
  ],
  3: [
    [0, 0, 50, 100],
    [56, 10, 38, 37],
    [56, 53, 38, 37],
  ],
  4: [
    [5, 8, 40, 40],
    [5, 52, 40, 40],
    [55, 8, 40, 40],
    [55, 52, 40, 40],
  ],
  6: [
    [5, 8, 19, 40],
    [26, 8, 19, 40],
    [5, 52, 40, 40],
    [55, 8, 40, 40],
    [55, 52, 19, 40],
    [76, 52, 19, 40],
  ],
};

/** Une page seule (à gauche) : les blocs sur la moitié gauche. */
const GABARITS_SEULE: Readonly<Record<number, readonly Rect[]>> = {
  1: [[8, 10, 34, 80]],
  2: [
    [8, 8, 34, 40],
    [8, 52, 34, 40],
  ],
  3: [
    [6, 8, 38, 40],
    [6, 52, 18, 40],
    [26, 52, 18, 40],
  ],
};

export function gabaritDouble(n: number, seule: boolean): readonly Rect[] {
  const table = seule ? GABARITS_SEULE : GABARITS;
  if (table[n]) return table[n];
  /* Un nombre sans gabarit : le plus proche en dessous (jamais plus de blocs que demandé). */
  const cles = Object.keys(table)
    .map(Number)
    .filter((k) => k <= n)
    .sort((a, b) => b - a);
  return table[cles[0] ?? 1];
}
