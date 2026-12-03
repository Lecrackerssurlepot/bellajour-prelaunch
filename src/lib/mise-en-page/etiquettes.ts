/**
 * LES ÉTIQUETTES D'UN GABARIT (01/12/2026, fiche C23) : ce que le CHOIX lit d'un gabarit, calculé MÉCANIQUEMENT sur sa géométrie, jamais
 * tapé à la main. Le même barème vaut pour tous : annexe, épingles, signatures, générés, grilles, bibliothèque Pinterest, ossatures.
 *
 *   - nombre de photos et orientations (la signature « P,L,C » des cadres) ;
 *   - rôles : pleine (une photo couvre sa page), heros (une photo l'emporte de `REGLAGES_TYPES.heros` sur chacune des autres), egales,
 *     details (au moins trois photos dont une petite), texte (un cadre de texte), pli (une photo à cheval sur le pli) ;
 *   - NIVEAU GRAPHIQUE, 1 (sobre) à 3 (très stylé), règle écrite et ordonnée (la première qui joue décide) :
 *       3 : deux photos se chevauchent, une photo tournée, un texte posé sur une photo, ou un fond plein (aplat sur la moitié d'une page
 *           au moins, ou un fond proposé par le gabarit) ;
 *       2 : un cadre décalé hors de la grille 6 × 6 (ni sur une ligne de la grille, ni au fond perdu, ni au pli), un blanc tournant (la page
 *           porte des photos sur moins de `BLANC_TOURNANT` de sa zone utile), un bandeau (photo de rapport ≥ `BANDEAU_RAPPORT`), un aplat
 *           partiel, un bord blanc, une ombre, des coins arrondis, un titre géant ;
 *       1 : tout le reste : une grille alignée, sans chevauchement.
 *   - RECONNAISSABLE (l'indicateur « signature » demandé le 01/12 : un gabarit qu'on remarque s'il revient) : niveau 3, ou un titre géant,
 *     ou une seule photo qui tient moins de `PETITE_SEULE` de sa page, ou un bandeau très allongé (≥ `BANDEAU_RECONNAISSABLE`). Le choix
 *     plafonne leur emploi (CG-07, `compositeur/choixGabarit.ts`).
 *
 * Module PUR : ni React, ni réseau, ni horloge. Mémoïsé par l'objet.
 */

import { FOND_PERDU, GRILLE, MARGES, PAGE_H, PAGE_L } from "./geometrie";
import { REGLAGES_TYPES } from "./typesGabarits";
import type { Cadre, Template } from "./types";
import { orientationCadre } from "./types";
import { empreinteCadre } from "./reglagesGabarit";

/** Les seuils du barème, nommés. Tous À CONFIRMER PAR MATHIAS (01/12) : ce sont des réglages de départ, pris sur la grille du maquettiste. */
export const REGLAGES_ETIQUETTES = Object.freeze({
  /** mm : un bord à moins de cette distance d'une ligne de la grille, du fond perdu ou du pli est « aligné ». */
  toleranceMm: 0.75,
  /** mm² : deux photos qui se recouvrent de plus que cela se CHEVAUCHENT. */
  chevauchementMm2: 1,
  /** Part de l'aire d'un texte posée sur une photo au-delà de laquelle le texte est « sur la photo ». */
  texteSurPhoto: 0.3,
  /** Part d'une page couverte par un aplat au-delà de laquelle c'est un FOND PLEIN. */
  fondPlein: 0.5,
  /** Part de la zone utile d'une page sous laquelle ses photos laissent un BLANC TOURNANT (page d'air voulue). */
  blancTournant: 0.4,
  /** Rapport largeur / hauteur (ou l'inverse) d'une photo au-delà duquel elle est un BANDEAU. */
  bandeauRapport: 2.2,
  /** Bandeau très allongé : reconnaissable. */
  bandeauReconnaissable: 2.5,
  /** Une photo SEULE sur sa page qui tient moins que cette part de la page : la petite photo dans le blanc, reconnaissable. */
  petiteSeule: 0.25,
  /** Part de page sous laquelle une photo est un DÉTAIL (pour l'étiquette « details »). */
  detail: 0.125,
  /** Deux aires à moins de ce rapport sont ÉGALES. */
  egales: 1.15,
});

export type NiveauGraphique = 1 | 2 | 3;
export const NIVEAUX_GRAPHIQUES: readonly NiveauGraphique[] = [1, 2, 3];
export type RoleGabarit = "pleine" | "heros" | "egales" | "details" | "texte" | "pli";
export type Etiquettes = {
  nbPhotos: number;
  /** Les orientations des cadres photo, dans l'ordre des cadres : « P,L,C ». */
  orientations: string;
  roles: RoleGabarit[];
  niveau: NiveauGraphique;
  /** Ce qui a décidé le niveau, en mots simples (vide au niveau 1 : « grille alignée »). */
  raisonsNiveau: string[];
  reconnaissable: boolean;
  raisonReconnaissable: string | null;
};

type R = { x: number; y: number; l: number; h: number };
const aire = (r: R): number => Math.max(0, r.l) * Math.max(0, r.h);
const inter = (a: R, b: R): number => {
  const l = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return l > 0 && h > 0 ? l * h : 0;
};

/** Les lignes de la grille 6 × 6 dans le repère d'une page DROITE (x depuis le pli) : débuts et fins de modules, pli, fond perdu. */
const LIGNES_X: number[] = (() => {
  const xs = [0, PAGE_L, PAGE_L + FOND_PERDU];
  for (let k = 0; k < GRILLE.colonnes; k++) { const x0 = MARGES.interieure + k * (GRILLE.moduleL + GRILLE.gouttiere); xs.push(x0, x0 + GRILLE.moduleL); }
  return xs;
})();
const LIGNES_Y: number[] = (() => {
  const ys = [-FOND_PERDU, 0, PAGE_H, PAGE_H + FOND_PERDU];
  for (let k = 0; k < GRILLE.lignes; k++) { const y0 = MARGES.haut + k * (GRILLE.moduleH + GRILLE.gouttiere); ys.push(y0, y0 + GRILLE.moduleH); }
  return ys;
})();
const surLigne = (v: number, lignes: number[]): boolean => lignes.some((l) => Math.abs(l - v) <= REGLAGES_ETIQUETTES.toleranceMm);
/** Hors de la page (au-delà du fond perdu) : un bord qui sort compte comme le fond perdu. */
const bordAligneX = (v: number): boolean => v <= 0 || v >= PAGE_L || surLigne(v, LIGNES_X);
const bordAligneY = (v: number): boolean => v <= 0 || v >= PAGE_H || surLigne(v, LIGNES_Y);

/** Une page d'un gabarit, ramenée au repère d'une page DROITE (la gauche d'une double en miroir), photos et textes. */
type PageVue = { photos: Cadre[]; textes: Cadre[] };
function pagesDe(t: Template): { pages: PageVue[]; traversees: Cadre[] } {
  if (t.portee === "page") return { pages: [{ photos: t.cadres.filter((c) => c.role === "photo"), textes: t.cadres.filter((c) => c.role !== "photo") }], traversees: [] };
  const pli = REGLAGES_TYPES.pliMm;
  const traversees = t.cadres.filter((c) => c.role === "photo" && c.x < PAGE_L - pli && c.x + c.l > PAGE_L + pli);
  const g: PageVue = { photos: [], textes: [] }, d: PageVue = { photos: [], textes: [] };
  for (const c of t.cadres) {
    if (traversees.includes(c)) continue;
    const aGauche = c.x + c.l / 2 < PAGE_L;
    const m: Cadre = aGauche ? { ...c, x: PAGE_L - c.x - c.l } : { ...c, x: c.x - PAGE_L };
    (aGauche ? g : d)[c.role === "photo" ? "photos" : "textes"].push(m);
  }
  return { pages: [g, d], traversees };
}

const memo = new WeakMap<Template, Etiquettes>();

/** LES ÉTIQUETTES d'un gabarit (voir l'en-tête : la règle du niveau, celle du reconnaissable). */
export function etiquettesDe(t: Template): Etiquettes {
  const deja = memo.get(t);
  if (deja) return deja;
  const E = REGLAGES_ETIQUETTES;
  const photos = t.cadres.filter((c) => c.role === "photo");
  const textes = t.cadres.filter((c) => c.role !== "photo");
  const largeur = t.portee === "double" ? 2 * PAGE_L : PAGE_L;
  const aPage = PAGE_L * PAGE_H;
  const { pages, traversees } = pagesDe(t);

  /* ── niveau 3 ── */
  const r3: string[] = [];
  let chev = false;
  for (let i = 0; i < photos.length && !chev; i++) for (let j = i + 1; j < photos.length; j++) if (inter(photos[i], photos[j]) > E.chevauchementMm2) { chev = true; break; }
  if (chev) r3.push("deux photos se chevauchent");
  if (photos.some((c) => !!c.rotation)) r3.push("une photo tournée");
  /* un texte tourné (vertical) se lit sur son EMPREINTE (01/12 après-midi) */
  if (textes.map(empreinteCadre).some((x) => photos.some((p) => inter(x, p) > E.texteSurPhoto * aire(x)))) r3.push("un texte posé sur une photo");
  const decor = t.decor ?? [];
  const fondPlein = !!t.fond || decor.some((a) => {
    const g = inter(a, { x: 0, y: 0, l: PAGE_L, h: PAGE_H }), d = t.portee === "double" ? inter(a, { x: PAGE_L, y: 0, l: PAGE_L, h: PAGE_H }) : 0;
    return Math.max(g, d) >= E.fondPlein * aPage;
  });
  if (fondPlein) r3.push("un fond plein");

  /* ── niveau 2 ── */
  const r2: string[] = [];
  const decale = [...pages.flatMap((p) => p.photos), ...traversees].some((c) => {
    const tr = traversees.includes(c);
    const xs = tr ? [] : [c.x, c.x + c.l];
    return xs.some((v) => !bordAligneX(v)) || [c.y, c.y + c.h].some((v) => !bordAligneY(v));
  });
  if (decale) r2.push("un cadre décalé hors de la grille");
  const zu = (PAGE_L - MARGES.interieure - MARGES.exterieure) * (PAGE_H - MARGES.haut - MARGES.bas);
  const zoneUtile: R = { x: MARGES.interieure, y: MARGES.haut, l: PAGE_L - MARGES.interieure - MARGES.exterieure, h: PAGE_H - MARGES.haut - MARGES.bas };
  const blanc = pages.some((p) => p.photos.length > 0 && !traversees.length && p.photos.reduce((s, c) => s + Math.min(aire(c), inter(c, { x: 0, y: 0, l: PAGE_L, h: PAGE_H })), 0) < E.blancTournant * zu && p.photos.every((c) => inter(c, zoneUtile) > 0));
  if (blanc) r2.push("un blanc tournant");
  const rapport = (c: Cadre) => Math.max(c.l / c.h, c.h / c.l);
  const pleinePlanche = (c: Cadre) => c.l >= largeur - 1 && c.h >= PAGE_H - 1;
  const bandeau = photos.some((c) => !pleinePlanche(c) && rapport(c) >= E.bandeauRapport);
  if (bandeau) r2.push("un bandeau");
  if (!fondPlein && decor.length) r2.push("un aplat partiel");
  if (photos.some((c) => !!c.bord || !!c.ombre || !!c.rayon)) r2.push("un bord blanc, une ombre ou des coins arrondis");
  const geant = textes.some((c) => !!c.geant);
  if (geant) r2.push("un titre géant");

  const niveau: NiveauGraphique = r3.length ? 3 : r2.length ? 2 : 1;

  /* ── rôles ── */
  const roles: RoleGabarit[] = [];
  const aires = photos.map(aire);
  const pleine = pages.some((p) => p.photos.some((c) => inter(c, { x: 0, y: 0, l: PAGE_L, h: PAGE_H }) >= REGLAGES_TYPES.fond * aPage)) || traversees.some((c) => c.h >= PAGE_H * REGLAGES_TYPES.fond);
  if (pleine) roles.push("pleine");
  if (photos.length >= 2) {
    const tri = [...aires].sort((a, b) => b - a);
    if (tri[0] >= REGLAGES_TYPES.heros * tri[1]) roles.push("heros");
    else if (tri[0] <= E.egales * tri[tri.length - 1]) roles.push("egales");
  }
  if (photos.length >= 3 && Math.min(...aires) < E.detail * aPage) roles.push("details");
  if (textes.length) roles.push("texte");
  if (traversees.length) roles.push("pli");

  /* ── reconnaissable ── */
  let raisonR: string | null = null;
  if (niveau === 3) raisonR = `niveau 3 (${r3[0]})`;
  else if (geant) raisonR = "un titre géant";
  else if (pages.some((p) => p.photos.length === 1 && !traversees.length && aire(p.photos[0]) < E.petiteSeule * aPage)) raisonR = "une petite photo seule dans le blanc";
  else if (photos.some((c) => !pleinePlanche(c) && rapport(c) >= E.bandeauReconnaissable)) raisonR = "un bandeau très allongé";

  const e: Etiquettes = {
    nbPhotos: photos.length, orientations: photos.map(orientationCadre).join(","), roles, niveau,
    raisonsNiveau: niveau === 3 ? r3 : niveau === 2 ? r2 : [], reconnaissable: raisonR !== null, raisonReconnaissable: raisonR,
  };
  memo.set(t, e);
  return e;
}

/** Le niveau seul (raccourci du choix). */
export const niveauDe = (t: Template): NiveauGraphique => etiquettesDe(t).niveau;
