/**
 * Les MOTIFS DE FOND (04/12) : un motif posé sur une page, comme un fond de couleur, quel que soit le gabarit. Mathias, 04/12 :
 * « les motifs, je voudrais pouvoir les ajouter sur le fond ». Ce sont les motifs des doubles style (styles.ts) et des épingles de
 * son tableau « Couleurs », étendus à TOUTE la page : pois, rayures, marinière, damier, quadrillage, carreaux, diagonales, losanges,
 * écailles, vagues, briques, carrés semés, croix.
 *
 * `Planche.motif` : `{ gauche?, droite? }`, un motif par côté (`{ id, couleur }`), clé écrite seulement quand elle existe, comme
 * `Planche.fond` (couleursLibres.ts). La couleur est un RÔLE du nuancier : le motif change de couleur avec l'accord choisi.
 * L'ordre de dessin : papier, fond de couleur, MOTIF, aplats du gabarit, photos, textes.
 *
 * Un motif n'est fait que de rectangles et de formes (`Aplat.chemin`, formes.ts) : ce que l'export relit déjà fidèlement
 * (D28 : aplats du 29/10, formes du 03/12). Il déborde de 3 mm sur les bords extérieurs, jamais au pli : une forme qui dépasserait
 * n'est pas posée, un rectangle et une bande en biais sont coupés.
 *
 * Les ids sont STABLES (`MF-` + deux chiffres) : un magazine sauvegardé les référence, ne jamais renuméroter. Module PUR.
 */

import { FOND_PERDU, PAGE_H, PAGE_L, type Rect } from "./geometrie";
import type { Aplat } from "./types";
import type { CoteSeul } from "./magazine";
import { bordsDeBande, hauteurDeBande, type BandeFond, type BandesPlanche, type CoteFond } from "./couleursLibres";
import { ROLES_COULEUR, contraste, estHex, type CouleursNuancier, type RoleCouleur } from "./nuancier";
import { KAPPA, couperParRect, demiDisque, losange, miroirChemin, ovale, polygone, vague, type Chemin, type PointForme } from "./formes";

/** Un motif posé sur un côté : son id et la couleur (un rôle) de ses formes. */
export type MotifPose = { id: string; couleur: RoleCouleur };
/** Les motifs d'une planche : un par côté, au moins un côté. */
export type MotifsPlanche = Partial<Record<CoteFond, MotifPose>>;

/** Une forme du motif en repère PAGE (0 à 210 × 0 à 297, le bord rogné), avant la coupe. */
type Piece = { r: Rect; chemin?: Chemin; poly?: PointForme[] };
export type MotifFond = { id: string; nom: string; pieces: () => Piece[] };

const FP = FOND_PERDU;
const suite = (n: number, debut = 0): number[] => Array.from({ length: n }, (_, i) => i + debut);
const R = (x: number, y: number, l: number, h: number): Rect => ({ x, y, l, h });
const QUART_DOME: Chemin = [{ a: [0, 0], d: [KAPPA, 0] }, { a: [1, 1], g: [1, 1 - KAPPA] }, { a: [0, 1] }];
const DEMI_LOSANGE: Chemin = polygone([[0, 0], [1, 0.5], [0, 1]]);

export const MOTIFS_FOND: readonly MotifFond[] = [
  /* pois de 10 mm tous les 30 mm, un rang sur deux décalé (pin 50) */
  { id: "MF-01", nom: "Pois", pieces: () => suite(11).flatMap((k) => (k % 2 === 0 ? suite(7) : suite(6)).map((c) => ({ r: R((k % 2 === 0 ? 10 : 25) + c * 30, 12 + k * 26, 10, 10), chemin: ovale() }))) },
  /* rayures verticales de 15 mm tous les 30 mm */
  { id: "MF-02", nom: "Rayures", pieces: () => suite(9, -1).map((c) => ({ r: R(c * 30, -FP, 15, PAGE_H + 2 * FP) })) },
  /* marinière : bandes de 9 mm tous les 22 mm */
  { id: "MF-03", nom: "Marinière", pieces: () => suite(14).map((k) => ({ r: R(-FP, 7 + k * 22, PAGE_L + 2 * FP, 9) })) },
  /* damier de cases de 35 mm */
  { id: "MF-04", nom: "Damier", pieces: () => suite(10, -1).flatMap((l) => suite(8, -1).filter((c) => (((c + l) % 2) + 2) % 2 === 0).map((c) => ({ r: R(c * 35, l * 35, 35, 35) }))) },
  /* quadrillage : filets de 1,2 mm tous les 30 mm */
  { id: "MF-05", nom: "Quadrillage", pieces: () => [...suite(7).map((c) => ({ r: R(15 + c * 30, -FP, 1.2, PAGE_H + 2 * FP) })), ...suite(10).map((k) => ({ r: R(-FP, 13.5 + k * 30, PAGE_L + 2 * FP, 1.2) }))] },
  /* carreaux : bandes de 10 mm tous les 42 mm dans les deux sens (l'écossais, pin 33, 34, 41) */
  { id: "MF-06", nom: "Carreaux", pieces: () => [...suite(5).map((c) => ({ r: R(16 + c * 42, -FP, 10, PAGE_H + 2 * FP) })), ...suite(7).map((k) => ({ r: R(-FP, 16 + k * 42, PAGE_L + 2 * FP, 10) }))] },
  /* diagonales : bandes de 12 mm tous les 30 mm à 45° (pin 49), coupées à la page */
  { id: "MF-07", nom: "Diagonales", pieces: () => suite(18).map((i) => { const x0 = -310 + i * 30, e = 12 * Math.SQRT2; return { r: R(0, 0, 0, 0), poly: [[x0, 310], [x0 + e, 310], [x0 + e + 320, -10], [x0 + 320, -10]] as PointForme[] }; }) },
  /* losanges de 30 × 42 mm en arlequin (pin 45), demi-losanges aux bords du rang décalé */
  { id: "MF-08", nom: "Losanges", pieces: () => suite(7).flatMap((k) => {
    const y = 1.5 + k * 42;
    if (k % 2 === 0) return suite(7).map((c) => ({ r: R(c * 30, y, 30, 42), chemin: losange() }));
    return [{ r: R(0, y, 15, 42), chemin: DEMI_LOSANGE }, ...suite(6).map((c) => ({ r: R(15 + c * 30, y, 30, 42), chemin: losange() })), { r: R(195, y, 15, 42), chemin: miroirChemin(DEMI_LOSANGE) }];
  }) },
  /* écailles : rangs de dômes de 42 × 27 mm depuis le pied de page (pin 37), quarts de dôme aux bords du rang décalé */
  { id: "MF-09", nom: "Écailles", pieces: () => suite(11).flatMap((k) => {
    const y = PAGE_H + FP - 27 * (k + 1);
    if (k % 2 === 0) return suite(5).map((c) => ({ r: R(c * 42, y, 42, 27), chemin: demiDisque("haut") }));
    return [{ r: R(0, y, 21, 27), chemin: QUART_DOME }, ...suite(4).map((c) => ({ r: R(21 + c * 42, y, 42, 27), chemin: demiDisque("haut") })), { r: R(189, y, 21, 27), chemin: miroirChemin(QUART_DOME) }];
  }) },
  /* vagues : six bandes de 8 mm qui ondulent de haut en bas (pin 43) */
  { id: "MF-10", nom: "Vagues", pieces: () => suite(6).map((i) => ({ r: R(4 + i * 35, -FP, 20, PAGE_H + 2 * FP), chemin: vague(4, 0.4) })) },
  /* briques de 28 × 26 mm tous les 42 mm, chaque rang décalé d'un tiers (pin 35, 36) */
  { id: "MF-11", nom: "Briques", pieces: () => suite(10).flatMap((l) => suite(7).map((c) => ({ r: R(c * 42 - 42 + ((l * 14) % 42) + 8, 2 + l * 30, 28, 26) }))) },
  /* carrés de 12 mm tous les 30 mm, un rang sur deux décalé */
  { id: "MF-12", nom: "Carrés semés", pieces: () => suite(10).flatMap((k) => (k % 2 === 0 ? suite(7) : suite(6)).map((c) => ({ r: R((k % 2 === 0 ? 9 : 24) + c * 30, 9 + k * 30, 12, 12) }))) },
  /* croix de 14 mm (bras de 3 mm) tous les 42 mm */
  { id: "MF-13", nom: "Croix", pieces: () => suite(7).flatMap((k) => suite(5).flatMap((c) => { const x = 21 + c * 42, y = 21 + k * 42; return [{ r: R(x - 7, y - 1.5, 14, 3) }, { r: R(x - 1.5, y - 7, 3, 14) }]; })) },
];

const PAR_ID: ReadonlyMap<string, MotifFond> = new Map(MOTIFS_FOND.map((m) => [m.id, m]));
export const motifParId = (id: string): MotifFond | null => PAR_ID.get(id) ?? null;

/** Le motif posé, relu EXACTEMENT : `{ id, couleur }`, un id du catalogue, un rôle du nuancier. */
export function motifPoseValide(v: unknown): v is MotifPose {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  return Object.keys(o).length === 2 && typeof o.id === "string" && !!motifParId(o.id) && (ROLES_COULEUR as readonly string[]).includes(o.couleur as string);
}

/** Les motifs d'une planche, relus EXACTEMENT ; `seul` : la page seule (la première n'a pas de côté gauche, la dernière pas de droit). */
export function motifsValides(v: unknown, seul: CoteSeul | null = null): v is MotifsPlanche {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const cles = Object.keys(v);
  if (!cles.length || !cles.every((k) => k === "gauche" || k === "droite")) return false;
  if (seul && cles.some((k) => k !== seul)) return false;
  return cles.every((k) => motifPoseValide((v as Record<string, unknown>)[k]));
}

const arrondi = (v: number): number => Math.round(v * 1000) / 1000;

/**
 * Les aplats d'un motif sur un côté, en mm REPÈRE PLANCHE. La zone : la page et son fond perdu sur les bords extérieurs, jamais
 * au-delà du pli (une page seule s'y arrête aussi, comme le papier teinté dans l'IDML).
 */
export function aplatsDuMotif(pose: MotifPose, cote: CoteFond, bande?: BandeFond): Aplat[] {
  const m = motifParId(pose.id);
  if (!m) return [];
  /* 07/12 : la hauteur réglée à la main (`Planche.bande`) borne le motif comme le fond ; fond perdu seulement au bord de la page */
  const { y: zy, h: zh } = hauteurDeBande(bande, FP);
  /* 08/12 : la largeur aussi (repère de la page) ; fond perdu au seul bord extérieur, jamais au pli */
  const bx = bordsDeBande(bande);
  const za = cote === "gauche" ? (bx.x0 <= 0 ? -FP : bx.x0) : bx.x0;
  const zb = cote === "gauche" ? bx.x1 : (bx.x1 >= PAGE_L ? PAGE_L + FP : bx.x1);
  const zone: Rect = R(za, zy, zb - za, zh);
  const dx = cote === "gauche" ? 0 : PAGE_L;
  const e = 1e-6;
  const out: Aplat[] = [];
  for (const p of m.pieces()) {
    if (p.poly) {
      const coupe = couperParRect(p.poly, zone)?.map(([x, y]): PointForme => [arrondi(x), arrondi(y)]);
      if (!coupe) continue;
      const xs = coupe.map((q) => q[0]), ys = coupe.map((q) => q[1]);
      const x = Math.min(...xs), y = Math.min(...ys), l = Math.max(...xs) - x, h = Math.max(...ys) - y;
      if (l < 1 || h < 1) continue;
      out.push({ x: x + dx, y, l, h, teinte: pose.couleur, chemin: polygone(coupe.map(([px, py]): PointForme => [(px - x) / l, (py - y) / h])) });
      continue;
    }
    const { r } = p;
    if (p.chemin) {
      /* une forme ne se coupe pas : posée entière dans la zone, ou pas du tout */
      if (r.x < zone.x - e || r.y < zone.y - e || r.x + r.l > zone.x + zone.l + e || r.y + r.h > zone.y + zone.h + e) continue;
      out.push({ ...r, x: r.x + dx, teinte: pose.couleur, chemin: p.chemin });
      continue;
    }
    const x0 = Math.max(r.x, zone.x), y0 = Math.max(r.y, zone.y), x1 = Math.min(r.x + r.l, zone.x + zone.l), y1 = Math.min(r.y + r.h, zone.y + zone.h);
    if (x1 - x0 < 0.1 || y1 - y0 < 0.1) continue;
    out.push({ x: arrondi(x0 + dx), y: arrondi(y0), l: arrondi(x1 - x0), h: arrondi(y1 - y0), teinte: pose.couleur });
  }
  return out;
}

/** Tous les aplats de motif d'une planche (repère planche), le côté gauche d'abord ; une page seule ne lit que son côté. */
export function aplatsMotifsPlanche(motif: MotifsPlanche | undefined, seul: CoteSeul | null, bande?: BandesPlanche): Aplat[] {
  if (!motif) return [];
  const cotes: CoteFond[] = seul ? [seul] : ["gauche", "droite"];
  return cotes.flatMap((c) => (motif[c] ? aplatsDuMotif(motif[c] as MotifPose, c, bande?.[c]) : []));
}

/**
 * La couleur d'un motif posé sur un fond : parmi l'aplat sourd, l'aplat clair et l'accent de l'accord, celle qui se lit le mieux
 * sur le fond de la page (le papier quand la page n'a pas de fond). Toujours un rôle : le motif suit l'accord.
 */
export function encreDuMotif(fondHex: string, couleurs: CouleursNuancier): RoleCouleur {
  const candidats: RoleCouleur[] = ["aplatSourd", "aplatClair", "accent"];
  const fond = estHex(fondHex) ? fondHex : couleurs.papier;
  let mieux: RoleCouleur = "aplatSourd", note = -1;
  for (const r of candidats) {
    const h = couleurs[r];
    if (!estHex(h)) continue;
    const c = contraste(h, fond);
    if (c > note + 1e-9) { mieux = r; note = c; }
  }
  return mieux;
}
