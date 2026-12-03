/**
 * LA GÉOMÉTRIE DES CADRES (02/12 nuit, CG-33 à CG-36) : les règles du maquettiste du 02/12 (MQ-N01 à MQ-N06,
 * `design-explorations/regles-2026-12-02/maquettiste.md`), en géométrie pure, lues par la pose (`pose.ts`), la trame (`trame.ts`) et le
 * contrôle (`controle.ts`) seulement sous le réglage `ReglagesV2.geometrie` (avec `place` et le recadrage v2.1). Seuils dans
 * `reglagesCompositeur.ts` (`REGLES_GEOMETRIE`), tous réglages de départ à faire valider par Mathias. Règles GÉNÉRALES (M-01) : des
 * rectangles, un format de photo, des tags de lecture, jamais un projet. Module pur.
 *
 *  - CG-33 : la perte de rapport est plafonnée, le cadre du héros se cale sur sa photo (`perteRapport`, `deplacerGouttiere`, `perteVisee`).
 *  - CG-34 : un ajustement ne casse aucun alignement, « presque aligné » est une faute (`bordsPresqueAlignes`, `alignementsTenus`, `ancrer`).
 *  - CG-35 : le blanc du pied a un rôle (`bandePied`, `recentrer`).
 *  - CG-36 : une vue ouverte ne finit pas en bande résiduelle sous une grande verticale (`vueOuverte`, `bandeResiduelle`).
 */

import { MARGES, type Rect } from "../geometrie";
import { REGLAGES_GEOMETRIE } from "./reglagesCompositeur";
import { pageDuCadre } from "./place";

const G = REGLAGES_GEOMETRIE;
const PAGE_L = 210, PAGE_H = 297;
/** L'écart le plus grand entre deux cadres qui se font face de part et d'autre d'une gouttière (une gouttière de 5 mm et sa tolérance). */
const GOUTTIERE_MAX = 6;

/* ─────────────────────────── CG-33 : la perte de rapport, le cadre du héros ─────────────────────────── */

/** CG-33 (MQ-N01) : la part du rapport qu'une photo perd dans son cadre, 1 − petit rapport / grand rapport (0 : le cadre a son rapport).
 *  Un bandeau voulu (photo ET cadre de rapport `BANDEAU_RAPPORT` ou plus, couchés ou debout) ne perd rien. */
export function perteRapport(cadre: { l: number; h: number }, px: { l: number; h: number }): number {
  const rc = cadre.l / Math.max(1e-9, cadre.h), rp = px.l / Math.max(1e-9, px.h);
  const B = G.BANDEAU_RAPPORT;
  if ((rc >= B - 1e-9 && rp >= B - 1e-9) || (rc <= 1 / B + 1e-9 && rp <= 1 / B + 1e-9)) return 0;
  return 1 - Math.min(rc, rp) / Math.max(rc, rp);
}

/** CG-33 : le côté vers lequel le cadre doit grandir pour gagner du rapport : un cadre plus étroit que sa photo s'élargit (gauche,
 *  droite), un cadre plus couché qu'elle monte ou descend (haut, bas). */
export const cotesPourLaPhoto = (cadre: { l: number; h: number }, px: { l: number; h: number }): readonly Cote[] =>
  cadre.l / cadre.h < px.l / px.h ? ["droite", "gauche"] : ["bas", "haut"];

export type Cote = "gauche" | "droite" | "haut" | "bas";

/** CG-33 : de combien (mm) le cadre doit grandir de ce côté pour que la perte de sa photo tombe à `cible` (0 s'il y est déjà). */
export function croissanceVisee(cadre: { l: number; h: number }, px: { l: number; h: number }, cote: Cote, cible: number): number {
  const rp = px.l / px.h;
  if (cote === "gauche" || cote === "droite") return Math.max(0, cadre.h * rp * (1 - cible) - cadre.l);
  return Math.max(0, (cadre.l * (1 - cible)) / rp - cadre.h);
}

const surPage = (r: Rect, page: "gauche" | "droite"): boolean => pageDuCadre(r) === page;

/**
 * CG-33 (MQ-N02) : la GOUTTIÈRE du cadre `j` déplacée de `d` mm vers `cote` : tous les cadres de sa page dont le bord tombe sur la même
 * ligne (sa colonne, ou sa rangée) grandissent de `d`, tous ceux qui leur font face de l'autre côté de la gouttière rétrécissent de `d`
 * (leur autre bord gardé : les satellites restent égaux entre eux, la gouttière garde sa largeur). Null si rien ne fait face (ce n'est pas
 * une gouttière), si un cadre est à cheval sur le pli, ou si un autre cadre de la page en serait touché (chevauché ou collé). Pur.
 */
export function deplacerGouttiere(rects: readonly Rect[], j: number, cote: Cote, d: number): Rect[] | null {
  const F = rects[j];
  const page = pageDuCadre(F);
  if (!page || d <= 0) return null;
  const tol = G.ALIGNE_MM;
  const ici = rects.map((r, k) => ({ r, k })).filter(({ r }) => surPage(r, page));
  if (rects.some((r) => pageDuCadre(r) === null && r.x < (page === "gauche" ? PAGE_L : 2 * PAGE_L) && r.x + r.l > (page === "gauche" ? 0 : PAGE_L))) return null;
  const horiz = cote === "gauche" || cote === "droite";
  /* la ligne de la gouttière, et pour chaque cadre son bord de ce côté (A, qui grandit) ou d'en face (B, qui rétrécit) */
  const bordA = (r: Rect) => (cote === "droite" ? r.x + r.l : cote === "gauche" ? r.x : cote === "bas" ? r.y + r.h : r.y);
  const bordB = (r: Rect) => (cote === "droite" ? r.x : cote === "gauche" ? r.x + r.l : cote === "bas" ? r.y : r.y + r.h);
  const sens = cote === "droite" || cote === "bas" ? 1 : -1;
  const L = bordA(F);
  const A = ici.filter(({ r }) => Math.abs(bordA(r) - L) <= tol).map(({ k }) => k);
  const B = ici.filter(({ r, k }) => !A.includes(k) && sens * (bordB(r) - L) >= -tol && sens * (bordB(r) - L) <= GOUTTIERE_MAX).map(({ k }) => k);
  if (!B.length) return null;
  const out = rects.map((r) => ({ ...r }));
  for (const k of A) {
    const r = out[k];
    if (horiz) { if (cote === "droite") r.l += d; else { r.x -= d; r.l += d; } }
    else if (cote === "bas") r.h += d; else { r.y -= d; r.h += d; }
  }
  for (const k of B) {
    const r = out[k];
    if (horiz) { if (cote === "droite") { r.x += d; r.l -= d; } else r.l -= d; }
    else if (cote === "bas") { r.y += d; r.h -= d; } else r.h -= d;
    if (r.l <= 1 || r.h <= 1) return null;
  }
  /* aucun autre cadre de la page touché : deux cadres qui ne se chevauchaient pas restent à leur écart (ou à une gouttière au moins) */
  const ecart = (a: Rect, b: Rect) => Math.max(b.x - (a.x + a.l), a.x - (b.x + b.l), b.y - (a.y + a.h), a.y - (b.y + b.h));
  for (let p = 0; p < ici.length; p++) for (let q = p + 1; q < ici.length; q++) {
    const a = ici[p].k, b = ici[q].k;
    const e0 = ecart(rects[a], rects[b]);
    if (e0 <= 0) continue;
    if (ecart(out[a], out[b]) < Math.min(e0, 5) - 1e-6) return null;
  }
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return out.map((r) => ({ x: r2(r.x), y: r2(r.y), l: r2(r.l), h: r2(r.h) }));
}

/** CG-33 : les cadres que `deplacerGouttiere` a changés (index). */
export const cadresChanges = (avant: readonly Rect[], apres: readonly Rect[]): number[] =>
  avant.map((r, k) => (Math.abs(r.x - apres[k].x) + Math.abs(r.y - apres[k].y) + Math.abs(r.l - apres[k].l) + Math.abs(r.h - apres[k].h) > 1e-6 ? k : -1)).filter((k) => k >= 0);

/* ─────────────────────────── CG-34 : presque aligné, alignements tenus ─────────────────────────── */

type Bord = "gauche" | "droite" | "haut" | "bas";
const BORDS: readonly [Bord, (r: Rect) => number][] = [["gauche", (r) => r.x], ["droite", (r) => r.x + r.l], ["haut", (r) => r.y], ["bas", (r) => r.y + r.h]];

/** CG-34 (MQ-N04) : les couples de bords homologues (gauche/gauche, droite/droite, haut/haut, bas/bas) de deux cadres d'une même page qui
 *  sont « presque alignés » : ni alignés (`ALIGNE_MM`), ni franchement décalés (au-delà de `PRESQUE_MM`). Un cadre à cheval sur le pli ne
 *  compte pas. Chaque couple : `i-j:bord`. */
export function bordsPresqueAlignes(rects: readonly Rect[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const p = pageDuCadre(rects[i]);
    if (!p || p !== pageDuCadre(rects[j])) continue;
    for (const [nom, f] of BORDS) {
      const e = Math.abs(f(rects[i]) - f(rects[j]));
      if (e > G.ALIGNE_MM + 1e-9 && e <= G.PRESQUE_MM + 1e-9) out.push(`${i}-${j}:${nom}`);
    }
  }
  return out;
}

/** Les couples de bords homologues alignés (même page). */
function bordsAlignes(rects: readonly Rect[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const p = pageDuCadre(rects[i]);
    if (!p || p !== pageDuCadre(rects[j])) continue;
    for (const [nom, f] of BORDS) if (Math.abs(f(rects[i]) - f(rects[j])) <= G.ALIGNE_MM + 1e-9) out.push(`${i}-${j}:${nom}`);
  }
  return out;
}

/** CG-34 (MQ-N05) : un ajustement de cadres (`avant` → `apres`, mêmes index) garde-t-il la géométrie ? Chaque bord aligné le reste, et
 *  aucun « presque aligné » ne naît. */
export function alignementsTenus(avant: readonly Rect[], apres: readonly Rect[]): boolean {
  const a1 = new Set(bordsAlignes(apres));
  if (bordsAlignes(avant).some((x) => !a1.has(x))) return false;
  const p0 = new Set(bordsPresqueAlignes(avant));
  return bordsPresqueAlignes(apres).every((x) => p0.has(x));
}

/**
 * CG-34 (MQ-N04) : où poser un cadre RÉTRÉCI dans sa case (M-31 : le cadre se plie à la photo) : contre l'un de ses deux bords ou au
 * centre, la position qui crée le moins de « presque alignés » avec les autres cadres, puis qui garde le plus de bords alignés ; le centre
 * à égalité (le comportement d'avant). `n` : le cadre plié, centré dans la case ; `autres` : les autres cadres de la planche.
 */
export function ancrer(caseR: Rect, n: Rect, autres: readonly Rect[]): Rect {
  const essais: Rect[] = [n];
  if (n.l < caseR.l - 1e-6) essais.push({ ...n, x: caseR.x }, { ...n, x: caseR.x + caseR.l - n.l });
  if (n.h < caseR.h - 1e-6) essais.push({ ...n, y: caseR.y }, { ...n, y: caseR.y + caseR.h - n.h });
  /* à égalité, le bord qui garde sa gouttière avec un voisin (le cadre reste dans le bloc, le blanc part vers le bord de la page) */
  const ecart = (a: Rect, b: Rect) => Math.max(b.x - (a.x + a.l), a.x - (b.x + b.l), b.y - (a.y + a.h), a.y - (b.y + b.h));
  let best = n, bp = Infinity, ba = -1, bg = -1;
  for (const e of essais) {
    const tous = [e, ...autres];
    const p = bordsPresqueAlignes(tous).filter((x) => x.startsWith("0-")).length;
    const a = bordsAlignes(tous).filter((x) => x.startsWith("0-")).length;
    const g = autres.filter((o) => { const v = ecart(e, o); return v >= 0 && v <= GOUTTIERE_MAX; }).length;
    if (p < bp || (p === bp && (a > ba || (a === ba && g > bg)))) { best = e; bp = p; ba = a; bg = g; }
  }
  return best;
}

/* ─────────────────────────── CG-35 : le blanc du pied ─────────────────────────── */

/** La hauteur utile d'une page (entre les marges du haut et du bas). */
export const hauteurUtile = (): number => PAGE_H - MARGES.haut - MARGES.bas;

/**
 * CG-35 (MQ-N03) : la bande vide d'une page que CG-32 n'a pas fermée : en haut ou en bas du bloc de photos, entre la marge et le bloc, sur
 * toute la largeur, sans texte POSÉ (un cadre de texte du gabarit resté vide n'est pas exporté, D2 : il ne tient pas le blanc), d'au moins
 * `BANDE_PIED_MIN` de la hauteur utile. Null sans bande, ou si un cadre de la page va déjà au fond perdu de ce côté.
 */
export function bandePied(photos: readonly Rect[], textes: readonly Rect[], page: "gauche" | "droite"): { cote: "haut" | "bas"; h: number } | null {
  const x0 = page === "gauche" ? 0 : PAGE_L;
  const ici = photos.filter((r) => pageDuCadre(r) === page);
  if (!ici.length || photos.some((r) => pageDuCadre(r) === null && r.x < x0 + PAGE_L && r.x + r.l > x0)) return null;
  const haut = Math.min(...ici.map((r) => r.y)), bas = Math.max(...ici.map((r) => r.y + r.h));
  const texteDans = (y0: number, y1: number) => textes.some((t) => t.x < x0 + PAGE_L && t.x + t.l > x0 && t.y < y1 && t.y + t.h > y0);
  const min = G.BANDE_PIED_MIN * hauteurUtile();
  const bandes: { cote: "haut" | "bas"; h: number }[] = [];
  if (haut > 0.5 && haut - MARGES.haut >= min - 1e-6 && !texteDans(0, haut)) bandes.push({ cote: "haut", h: haut - MARGES.haut });
  if (bas < PAGE_H - 0.5 && PAGE_H - MARGES.bas - bas >= min - 1e-6 && !texteDans(bas, PAGE_H)) bandes.push({ cote: "bas", h: PAGE_H - MARGES.bas - bas });
  return bandes.sort((a, b) => b.h - a.h)[0] ?? null;
}

/**
 * CG-35 (MQ-N03, second levier) : le déplacement vertical (mm) qui RECENTRE le bloc de photos d'une page dans sa hauteur utile, la marge du
 * bas plus grande de `RECENTRE_BAS_MM` (MEP-016). 0 si le bloc touche le fond perdu en haut ou en bas, ou s'il est déjà centré à 1 mm.
 */
export function recentrer(photos: readonly Rect[], page: "gauche" | "droite"): number {
  const ici = photos.filter((r) => pageDuCadre(r) === page);
  if (!ici.length) return 0;
  const haut = Math.min(...ici.map((r) => r.y)), bas = Math.max(...ici.map((r) => r.y + r.h));
  if (haut < MARGES.haut - 0.5 || bas > PAGE_H - MARGES.bas + 0.5) return 0;
  const libre = hauteurUtile() - (bas - haut);
  const viseHaut = MARGES.haut + (libre - G.RECENTRE_BAS_MM) / 2;
  const dy = Math.round((viseHaut - haut) * 100) / 100;
  return Math.abs(dy) < 1 ? 0 : dy;
}

/** CG-35 (MQ-N03, premier levier) : une photo de la réserve peut-elle tenir une bande de pied ? Couchée, de rapport `REPRISE_RAPPORT_MIN`
 *  à `REPRISE_RAPPORT_MAX`. */
export const tientUneBande = (px: { l: number; h: number }): boolean => {
  const r = px.l / Math.max(1, px.h);
  return r >= G.REPRISE_RAPPORT_MIN - 1e-9 && r <= G.REPRISE_RAPPORT_MAX + 1e-9;
};

/* ─────────────────────────── CG-36 : la vue ouverte ─────────────────────────── */

/** CG-36 : une VUE OUVERTE (lecture) : un paysage, ou un lieu en plan large sans personne (la ville vue de loin : la lecture la dit
 *  « lieu », pas « paysage », et CG-28 la traitait comme un sujet à garder). */
export const vueOuverte = (sujet: string | null, plan: string | null, personnes: number): boolean =>
  plan === "large" && personnes === 0 && (sujet === "paysage" || sujet === "lieu");

/**
 * CG-36 (MQ-N06) : une page qui porte une grande verticale (h/l ≥ `VERTICALE_RAPPORT`) et, à côté, une BANDE RÉSIDUELLE (un cadre couché
 * de rapport `RESIDUELLE_RAPPORT` ou plus, sous `RESIDUELLE_PART` de la page) : les index des bandes résiduelles. Le trou laissé sous une
 * verticale n'est pas un cadre pour une vue.
 */
export function bandesResiduelles(rects: readonly Rect[]): number[] {
  const out: number[] = [];
  for (const page of ["gauche", "droite"] as const) {
    const ici = rects.map((r, k) => ({ r, k })).filter(({ r }) => pageDuCadre(r) === page);
    if (!ici.some(({ r }) => r.h / Math.max(1e-9, r.l) >= G.VERTICALE_RAPPORT - 1e-9)) continue;
    for (const { r, k } of ici) if (r.l / Math.max(1e-9, r.h) >= G.RESIDUELLE_RAPPORT - 1e-9 && (r.l * r.h) / (PAGE_L * PAGE_H) < G.RESIDUELLE_PART - 1e-9) out.push(k);
  }
  return out;
}
