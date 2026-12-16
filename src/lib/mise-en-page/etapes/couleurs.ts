/**
 * ÉTAPE 1, LA LECTURE : LES COULEURS D'UNE PHOTO, ET LA GAMME DU PROJET (16/12/2026, T-237). Module PUR, le même au serveur et au navigateur.
 *
 * Ce que la Lecture dit : quelles couleurs SONT dans la photo, et dans quelle proportion. Elle ne choisit aucun fond, aucun titre, aucun motif :
 * une couleur lue est un point de départ, pas une couleur à poser (Mathias, 16/12). L'Habillage choisira.
 *
 * Pourquoi pas les moyennes d'avant (`paletteDePixels`) : elles mélangeaient en RVB, et la palette du magazine moyennait ces moyennes. Un ciel et
 * une façade donnaient un gris que personne ne voit. Ici : les teintes sont groupées comme l'œil les sépare (Lab), chaque couleur rendue est celle
 * d'un VRAI pixel, sa part est gardée, et une petite couleur vive (une voiture rouge, un coucher de soleil) n'est pas noyée : c'est l'accent.
 */

import { deltaE00Lab, hexVersLab, lchDeHex, rgbVersHex } from "../nuancier";

export const FAMILLES_COULEUR = ["rouge", "orange", "jaune", "vert", "turquoise", "bleu", "violet", "rose", "brun", "beige", "clair", "gris", "sombre"] as const;
export type FamilleCouleur = (typeof FAMILLES_COULEUR)[number];
/** Une couleur lue : `part` de la photo, de 0 à 1 ; `accent` : peu présente, mais c'est elle qu'on remarque. */
export type CouleurLue = { hex: string; part: number; famille: FamilleCouleur; accent?: true };

/** Le côté de l'image lue : au-delà, les proportions ne changent plus. */
export const COULEURS_PX = 96;
export const COULEURS_MAX = 5;
/** Sous cette part, une couleur n'est pas une dominante ; elle peut encore être l'accent. */
export const PART_MIN = 0.04;
/** Deux couleurs plus proches que cela n'en font qu'une pour l'œil. */
export const ECART_FUSION = 11;
export const ACCENT = { part: 0.003, chroma: 30, ecart: 18, tache: 20, max: 2 } as const;

type Lab = [number, number, number];
const d2 = (a: Lab, b: Lab): number => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** Le nom de la famille, pour lire et compter : neutres d'abord, puis la teinte ; un orange ou un jaune sombre est un brun. */
export function familleDe(hex: string): FamilleCouleur {
  const { L, C, h } = lchDeHex(hex);
  if (L < 16 || (L < 26 && C < 14)) return "sombre";
  if (C < 10) return L > 78 ? "clair" : "gris";
  if (C < 16 && L > 82) return "clair";
  if (h >= 30 && h < 100 && (C < 34 ? L < 72 : L < 42 && h >= 48)) return "brun";
  if (h >= 30 && h < 108 && C < 34) return "beige";
  if (h < 42 || h >= 350) return L > 65 && (h >= 350 || h < 25) ? "rose" : "rouge";
  if (h < 74) return "orange";
  if (h < 103) return "jaune";
  if (h < 168) return "vert";
  if (h < 228) return "turquoise";
  if (h < 300) return "bleu";
  return h < 330 ? "violet" : "rose";
}

/** Les couleurs d'une image (pixels à plat, `canaux` octets par pixel, 96 px de côté environ) : cinq dominantes au plus, puis deux accents au plus. */
export function couleursDePixels(px: ArrayLike<number>, canaux: 3 | 4): CouleurLue[] {
  /* les pixels, regroupés en petites cases : 9 000 points deviennent quelques centaines, pesés */
  const cases = new Map<number, { n: number; hex: string; lab: Lab }>();
  let total = 0;
  for (let i = 0; i + canaux - 1 < px.length; i += canaux) {
    const k = ((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3);
    const c = cases.get(k);
    if (c) c.n += 1; else { const hex = rgbVersHex(px[i], px[i + 1], px[i + 2]); cases.set(k, { n: 1, hex, lab: hexVersLab(hex) }); }
    total += 1;
  }
  if (!total) return [];
  const pts = [...cases.values()].sort((a, b) => b.n - a.n || (a.hex < b.hex ? -1 : 1));
  /* départs : la case la plus peuplée, puis chaque fois celle qui est à la fois loin et peuplée (sans hasard : même photo, même réponse) */
  const centres: Lab[] = [pts[0].lab];
  const loin = pts.map((p) => d2(p.lab, pts[0].lab));
  while (centres.length < Math.min(10, pts.length)) {
    let m = 0, best = -1;
    pts.forEach((p, i) => { const s = loin[i] * Math.sqrt(p.n); if (s > best) { best = s; m = i; } });
    centres.push(pts[m].lab);
    pts.forEach((p, i) => { loin[i] = Math.min(loin[i], d2(p.lab, pts[m].lab)); });
  }
  const de = new Array<number>(pts.length).fill(0);
  for (let t = 0; t < 10; t++) {
    pts.forEach((p, i) => { let b = 0; for (let j = 1; j < centres.length; j++) if (d2(p.lab, centres[j]) < d2(p.lab, centres[b])) b = j; de[i] = b; });
    centres.forEach((_, j) => { let n = 0; const s: Lab = [0, 0, 0]; pts.forEach((p, i) => { if (de[i] === j) { n += p.n; for (let k = 0; k < 3; k++) s[k] += p.lab[k] * p.n; } }); if (n) centres[j] = [s[0] / n, s[1] / n, s[2] / n]; });
  }
  let g = centres.map((c, j) => ({ c, ids: pts.map((_, i) => i).filter((i) => de[i] === j) })).map((x) => ({ ...x, n: x.ids.reduce((s, i) => s + pts[i].n, 0) })).filter((x) => x.n);
  /* les groupes que l'œil ne sépare pas n'en font qu'un */
  for (;;) {
    let a = -1, b = -1, m = ECART_FUSION;
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const e = deltaE00Lab(g[i].c, g[j].c); if (e < m) { m = e; a = i; b = j; } }
    if (a < 0) break;
    const n = g[a].n + g[b].n, c = g[a].c.map((v, k) => (v * g[a].n + g[b].c[k] * g[b].n) / n) as Lab, ids = [...g[a].ids, ...g[b].ids];
    g = [...g.filter((_, i) => i !== a && i !== b), { c, n, ids }];
  }
  /* la couleur rendue est celle d'un vrai pixel : près du cœur du groupe, et plutôt franche que terne (une voiture rouge est rouge, pas l'ombre de sa portière) */
  const tient = (k: number, c: Lab) => Math.sqrt(pts[k].n) * (12 + Math.hypot(pts[k].lab[1], pts[k].lab[2])) * Math.exp(-Math.sqrt(d2(pts[k].lab, c)) / 12);
  const l = g.sort((x, y) => y.n - x.n).map((x) => { const i = x.ids.reduce((m, k) => (tient(k, x.c) > tient(m, x.c) ? k : m)); return { hex: pts[i].hex, lab: pts[i].lab, part: x.n / total }; });
  const dire = (x: { hex: string; part: number }): CouleurLue => ({ hex: x.hex, part: Math.round(x.part * 1000) / 1000, famille: familleDe(x.hex) });
  const dominantes = l.filter((x, i) => i === 0 || x.part >= PART_MIN).slice(0, COULEURS_MAX);
  /* l'accent se cherche dans les cases, pas dans les groupes : une petite tache vive est noyée dans un groupe */
  const vives = pts.filter((p) => Math.hypot(p.lab[1], p.lab[2]) >= ACCENT.chroma && dominantes.every((x) => deltaE00Lab(x.lab, p.lab) >= ACCENT.ecart));
  const taches: { p: (typeof pts)[number]; n: number }[] = [];
  for (const p of vives) { const t = taches.find((x) => deltaE00Lab(x.p.lab, p.lab) < ACCENT.tache); if (t) t.n += p.n; else taches.push({ p, n: p.n }); }
  const force = (t: { p: (typeof pts)[number]; n: number }) => Math.hypot(t.p.lab[1], t.p.lab[2]) * Math.sqrt(t.n);
  const accents = taches.filter((t) => t.n / total >= ACCENT.part).sort((a, b) => force(b) - force(a)).slice(0, ACCENT.max);
  return [...dominantes.map(dire), ...accents.map((a) => ({ ...dire({ hex: a.p.hex, part: a.n / total }), accent: true as const }))];
}

/** Une couleur du projet : la photo où elle est la plus franche la représente ; jamais une moyenne entre photos. */
export type CouleurProjet = { hex: string; famille: FamilleCouleur; photos: number; part: number };
export type GammeProjet = { couleurs: CouleurProjet[]; neutres: number };
const NEUTRES: readonly FamilleCouleur[] = ["clair", "gris", "sombre"];

/** La gamme du projet : les familles de couleur, de la plus à la moins présente dans l'album, et la part des neutres. */
export function gammeDuProjet(photos: readonly (readonly CouleurLue[])[], max = 8): GammeProjet {
  const lues = photos.filter((p) => p.length);
  if (!lues.length) return { couleurs: [], neutres: 0 };
  const f = new Map<FamilleCouleur, { part: number; photos: Set<number>; l: CouleurLue[] }>();
  let neutres = 0;
  lues.forEach((p, i) => { for (const c of p) {
    if (NEUTRES.includes(c.famille)) { neutres += c.part; continue; }
    const x = f.get(c.famille) ?? { part: 0, photos: new Set<number>(), l: [] };
    x.part += c.part; x.photos.add(i); x.l.push(c); f.set(c.famille, x);
  } });
  /* le représentant : la couleur RÉELLE la plus proche des autres de sa famille, pesées par leur part et leur franchise */
  const rep = (l: CouleurLue[]): string => {
    const m = l.map((c) => ({ c, lab: hexVersLab(c.hex), w: c.part * lchDeHex(c.hex).C })).sort((a, b) => b.w - a.w).slice(0, 60);
    return m.map((a) => ({ a, s: m.reduce((s, b) => s + b.w * deltaE00Lab(a.lab, b.lab), 0) })).sort((x, y) => x.s - y.s || (x.a.c.hex < y.a.c.hex ? -1 : 1))[0].a.c.hex;
  };
  const tri = (x: { part: number; photos: Set<number> }) => x.part / lues.length + x.photos.size / lues.length / 4;
  return {
    couleurs: [...f].filter(([, x]) => x.photos.size >= 2 || lues.length < 8).sort((a, b) => tri(b[1]) - tri(a[1])).slice(0, max)
      .map(([famille, x]) => ({ hex: rep(x.l), famille, photos: x.photos.size, part: Math.round((x.part / lues.length) * 1000) / 1000 })),
    neutres: Math.round((neutres / lues.length) * 1000) / 1000,
  };
}
