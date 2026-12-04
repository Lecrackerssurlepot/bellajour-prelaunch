/**
 * LES ACCORDS PHOTOS ↔ GABARITS (03/12/2026, fiche C25, règles CG-22 à CG-27). Ce que les TAGS de la lecture veulent comme forme, comme
 * ton, comme niveau, et où chaque photo veut se poser dans la double. Une TABLE DE DONNÉES, lue par la pose (`pose.ts`, premier tour) :
 * aucun `if` épars, chaque ligne a sa raison en une phrase et sa source (une règle du DA, un constat du banc, un mot de Mathias, ou une
 * HYPOTHÈSE de l'atelier que le banc A/B doit trancher : `CHOIX-A-OU-B.pdf`).
 *
 * Tout est ÉTEINT par défaut : la table ne joue que sous `ReglagesV2.accords.table` (et `niveauGraphique`) ; sans elle, la pose est celle
 * d'avant à l'octet (harnais `scripts/verif-mep-accords.ts`). Les poids sont des RÉGLAGES DE DÉPART (`REGLAGES_ACCORDS`), de l'ordre des
 * pénalités de goût (CG-18 : 1) : une préférence DÉPARTAGE, elle n'impose rien (CG-03 reste le plafond, une faute dure reste une faute).
 * Module PUR : ni React, ni réseau, ni horloge.
 */

import { entreeBibliotheque } from "../bibliotheque";
import { etiquettesDe } from "../etiquettes";
import type { Template } from "../types";
import type { IAPhoto } from "./types";

/* ─────────────────────────── les réglages ─────────────────────────── */

export const REGLAGES_ACCORDS = Object.freeze({
  /** CG-22 : un cadre de moins de cette part de la surface du plus grand est un DÉTAIL ; le plus grand (≥ 0,95) est la PRINCIPALE. */
  AIRE_DETAIL: 0.45,
  AIRE_PRINCIPALE: 0.95,
  /** CG-22 : le poids d'une ligne de la table quand toutes les photos de la double la remplissent (proportionnel à la part qui la remplit). */
  POIDS_LIGNE: 0.6,
  /** CG-22 : le poids d'une ligne d'emplacement (une photo posée là où elle ne veut pas aller). */
  POIDS_EMPLACEMENT: 0.5,
  /** CG-24 : le plafond des pleines pages OBLIGATOIRES, en part des photos gardées (au moins une). Réglage de départ. */
  PLEIN_ECRAN_PART: 0.1,
  /** CG-24 : ce que coûte au découpage une recette qui ne donne pas la pleine page (ou la double) à une photo qui la doit. */
  PEN_PLEIN_ECRAN: 3,
  /** CG-24, cause « beau paysage » : force d'image ET intérêt lus au moins à ce seuil. */
  PAYSAGE_FORT: 0.7,
  /** CG-24, cause « moment important » : la meilleure du chapitre, seulement si sa note atteint ce seuil (sinon pas de moment, rien d'imposé). */
  MOMENT_NOTE_MIN: 0.75,
  /** CG-26 : une double au plus sur `FOND_RYTHME` reçoit un fond de l'accord ; jamais deux de suite. */
  FOND_RYTHME: 3,
  /** CG-26 : une double de plus de `FOND_DENSE_MAX` photos est dense : jamais de fond (méthode couleurs § 7). */
  FOND_DENSE_MAX: 3,
  /** CG-26 : la page qui reçoit le fond est imprimée à moins de cette part (il faut du blanc pour qu'un fond serve ; banc : le profond
   *  n'aide que là où il y a du blanc). */
  FOND_PART_MAX: 0.6,
  /** CG-27 : le nombre de poses complètes que le retour peut rejouer pour tout le magazine (borné : jamais une cascade). */
  RETOUR_ESSAIS_MAX: 6,
});
const R = REGLAGES_ACCORDS;

/* ─────────────────────────── les tags lus ─────────────────────────── */

/** Ce que la table lit d'une photo : les tags de la lecture IA, le nombre de personnes compté, la note. Absent = pas lu (jamais faux). */
export type TagsAccord = Partial<Pick<IAPhoto, "interet" | "role" | "sujet" | "plan" | "momentJournee" | "ambiance" | "couverture" | "personnesNombre"
  | "sujetSpecial" | "forceImage" | "pose" | "geste" | "insolite" | "expression" | "yeuxFermes" | "pointAccroche" | "regardVers" | "rangCouverture"
  | "motif" | "texteLisible" | "candidate" | "selfie">> & {
  /** `personnes` de la lecture, en nombre (0, 1, 2, 3 = groupe), ou le compte des visages. */
  personnes?: number;
  /** Un nom de lieu LU sur la photo (lieuLu) : vrai s'il existe. */
  lieuLu?: boolean;
};

/** Les tags d'une photo, depuis sa lecture IA (null : rien de lu). */
export function tagsDe(ia: IAPhoto | null | undefined, nbPers: number): TagsAccord {
  const t: TagsAccord = { personnes: nbPers };
  if (!ia) return t;
  const cles = ["interet", "role", "sujet", "plan", "momentJournee", "ambiance", "couverture", "personnesNombre", "sujetSpecial", "forceImage", "pose", "geste",
    "insolite", "expression", "yeuxFermes", "pointAccroche", "regardVers", "rangCouverture", "motif", "texteLisible", "candidate", "selfie"] as const;
  const out = t as Record<string, unknown>;
  for (const k of cles) { const v = ia[k]; if (v !== null && v !== undefined) out[k] = v; }
  if (ia.lieuLu) t.lieuLu = true;
  return t;
}

/* ─────────────────────────── les conditions (déclaratives) ─────────────────────────── */

type Valeur = string | number | boolean;
/** Une condition sur une photo : chaque clé doit tenir ; une liste = une des valeurs ; `{ min, max }` = un nombre dans l'intervalle. */
export type CondPhoto = { [K in keyof TagsAccord]?: readonly Valeur[] | { min?: number; max?: number } };

export function tient(t: TagsAccord, c: CondPhoto): boolean {
  for (const [k, v] of Object.entries(c)) {
    const x = (t as Record<string, unknown>)[k];
    if (x === undefined || x === null) return false;
    if (Array.isArray(v)) { if (!v.includes(x as Valeur)) return false; continue; }
    const b = v as { min?: number; max?: number };
    if (typeof x !== "number") return false;
    if (b.min !== undefined && x < b.min) return false;
    if (b.max !== undefined && x > b.max) return false;
  }
  return true;
}

/* ─────────────────────────── ce qu'on lit d'un gabarit ─────────────────────────── */

export const FORMES_ACCORD = ["grille", "heros-details", "panoramique", "pleine-page", "portrait", "scene-angles", "texte-fort"] as const;
export type FormeAccord = (typeof FORMES_ACCORD)[number];

/** Les FORMES d'un gabarit : celles de la bibliothèque relevée, sinon lues dans ses étiquettes (pli → panoramique, pleine → pleine-page,
 *  héros ou détails → héros-détails, égales → grille, texte → texte-fort). */
export function formesDe(t: Template): string[] {
  const e = entreeBibliotheque(t.id);
  if (e) return e.forme;
  const r = etiquettesDe(t).roles;
  const f = new Set<string>();
  if (r.includes("pli")) f.add("panoramique");
  if (r.includes("pleine")) f.add("pleine-page");
  if (r.includes("heros") || r.includes("details")) f.add("heros-details");
  if (r.includes("egales")) f.add("grille");
  if (r.includes("texte")) f.add("texte-fort");
  return [...f];
}

/** Le TON d'un gabarit : celui de la bibliothèque, sinon celui de son niveau (1 classique et sobre, 2 éditorial, 3 artistique). */
export function tonsDe(t: Template): string[] {
  const e = entreeBibliotheque(t.id);
  if (e) return e.ton;
  const n = etiquettesDe(t).niveau;
  return n === 1 ? ["classique", "sobre"] : n === 2 ? ["editorial"] : ["artistique"];
}

/* ─────────────────────────── A. la table (CG-22) ─────────────────────────── */

export type SourceAccord = { type: "DA" | "banc" | "Mathias" | "lecture" | "hypothese"; ref: string };
/** Une ligne de la table : quand `part` (au moins) des photos de la double tient `quand` (et la double a `photos` photos dans l'intervalle),
 *  le gabarit qui porte une des `formes`, un des `tons` ou un des `niveaux` est préféré : les autres coûtent `poids × part`. */
export type LigneAccord = {
  id: string; quand: CondPhoto; part: number; photos?: { min?: number; max?: number };
  prefere: { formes?: readonly FormeAccord[]; tons?: readonly string[]; niveaux?: readonly (1 | 2 | 3)[] };
  poids?: number; raison: string; source: SourceAccord;
};

export const TABLE_ACCORDS: readonly LigneAccord[] = [
  { id: "A-01", quand: { sujet: ["paysage", "lieu"], plan: ["large"] }, part: 0.5, prefere: { formes: ["panoramique", "pleine-page"] },
    raison: "Un paysage large se lit en grand, d'un seul tenant, pas en vignette dans une grille.", source: { type: "DA", ref: "R14" } },
  { id: "A-02", quand: { personnes: { min: 3 } }, part: 0.01, prefere: { formes: ["heros-details", "pleine-page"] },
    raison: "Un groupe est un jalon : une photo en grand, les autres autour, jamais deux groupes à égalité.", source: { type: "DA", ref: "R22" } },
  { id: "A-03", quand: { sujet: ["objet", "plat"] }, part: 0.6, photos: { min: 4 }, prefere: { formes: ["grille"] },
    raison: "Des objets et des plats se lisent en carnet de détails : petites images égales.", source: { type: "DA", ref: "R17" } },
  { id: "A-04", quand: { momentJournee: ["nuit"] }, part: 0.5, prefere: { tons: ["soiree"] },
    raison: "Une double de nuit veut un ton de soirée : sombre, texte clair.", source: { type: "DA", ref: "R20" } },
  { id: "A-05", quand: { ambiance: ["festif"] }, part: 0.5, prefere: { tons: ["soiree", "tres-crea"] },
    raison: "La fête se pose avec plus d'énergie qu'une promenade.", source: { type: "hypothese", ref: "banc A/B, paire « ton festif »" } },
  { id: "A-06", quand: { ambiance: ["calme"] }, part: 0.6, prefere: { tons: ["sobre", "classique"], niveaux: [1, 2] },
    raison: "Une double calme se gâche par un effet : marges, alignement, silence.", source: { type: "hypothese", ref: "banc A/B, paire « ton calme »" } },
  { id: "A-07", quand: { ambiance: ["grandiose"] }, part: 0.01, prefere: { formes: ["panoramique", "pleine-page"] },
    raison: "Le grandiose perd tout en petit : il prend la place.", source: { type: "DA", ref: "R14" } },
  { id: "A-08", quand: { ambiance: ["intime"] }, part: 0.5, prefere: { formes: ["portrait", "heros-details"] },
    raison: "L'intime se lit de près : un visage en grand, peu d'images.", source: { type: "hypothese", ref: "banc A/B, paire « intime »" } },
  { id: "A-09", quand: { geste: [true] }, part: 0.5, photos: { min: 3 }, prefere: { formes: ["scene-angles", "grille"] },
    raison: "Un geste qui se répète se lit en pellicule jointive, pas en cartes postales.", source: { type: "DA", ref: "R21" } },
  { id: "A-10", quand: { forceImage: { min: 0.6 } }, part: 1, photos: { min: 2, max: 2 }, prefere: { formes: ["pleine-page"] },
    raison: "Deux photos fortes qui riment battent une grille : chacune sa page.", source: { type: "DA", ref: "R04, R15" } },
  { id: "A-11", quand: { lieuLu: [true] }, part: 0.01, photos: { max: 4 }, prefere: { formes: ["texte-fort"] },
    raison: "Un nom de lieu lu sur la photo est un mot vrai : une forme qui le porte en texte.", source: { type: "DA", ref: "R16, R19" } },
  { id: "A-12", quand: { insolite: [true] }, part: 0.5, prefere: { tons: ["artistique", "tres-crea"] },
    raison: "L'insolite supporte un geste graphique que le banal ne supporte pas.", source: { type: "hypothese", ref: "banc A/B, paire « insolite »" } },
  { id: "A-13", quand: { sujetSpecial: ["animal"] }, part: 0.5, prefere: { formes: ["portrait", "heros-details"] },
    raison: "Un animal se lit comme un portrait : en grand, sa tête dans le cadre.", source: { type: "hypothese", ref: "banc A/B, paire « animal »" } },
  { id: "A-14", quand: { pointAccroche: [true], sujet: ["paysage", "lieu"] }, part: 0.5, prefere: { formes: ["pleine-page", "panoramique"] },
    raison: "Un paysage avec un point d'accroche tient seul une page.", source: { type: "DA", ref: "R14" } },
  { id: "A-15", quand: { pose: ["pose"], personnes: { min: 2 } }, part: 0.5, prefere: { formes: ["heros-details", "pleine-page"] },
    raison: "Une photo posée de plusieurs personnes est faite pour être regardée en grand.", source: { type: "DA", ref: "R22" } },
  { id: "A-16", quand: { forceImage: { max: 0.45 } }, part: 0.75, photos: { max: 2 }, prefere: { niveaux: [1, 2] },
    raison: "Un effet n'efface pas une photo faible : il la montre ; peu de photos faibles, peu d'effet.", source: { type: "banc", ref: "tour-1 : niveau 3 perd sur les doubles de 2 photos (écart −2,1)" } },
  { id: "A-17", quand: { motif: { min: -1 } }, part: 0, prefere: {}, poids: 0,
    raison: "Le motif sert à GROUPER (même motif, même jour, même double, DA-19, trame) ; il ne choisit pas de forme.", source: { type: "DA", ref: "R09" } },
];

/** CG-22 : une ligne de la table, ce qu'elle coûte à un gabarit pour cette double (0 si elle ne joue pas ou si le gabarit la remplit). */
export function coutLigne(l: LigneAccord, tags: readonly TagsAccord[], t: Template): number {
  if (!tags.length) return 0;
  const n = tags.length;
  if (l.photos?.min !== undefined && n < l.photos.min) return 0;
  if (l.photos?.max !== undefined && n > l.photos.max) return 0;
  const part = tags.filter((x) => tient(x, l.quand)).length / n;
  if (!part || part < l.part) return 0;
  const p = l.prefere;
  if (!p.formes && !p.tons && !p.niveaux) return 0;
  const ok = (p.formes?.some((f) => formesDe(t).includes(f)) ?? false)
    || (p.tons?.some((x) => tonsDe(t).includes(x)) ?? false)
    || (p.niveaux?.includes(etiquettesDe(t).niveau) ?? false);
  return ok ? 0 : (l.poids ?? R.POIDS_LIGNE) * part;
}

/** CG-22 : ce que la table coûte à un gabarit pour une double, et les lignes qui l'ont fait payer (pour le pourquoi). */
export function coutTable(tags: readonly TagsAccord[], t: Template): { cout: number; lignes: string[] } {
  let cout = 0;
  const lignes: string[] = [];
  for (const l of TABLE_ACCORDS) { const c = coutLigne(l, tags, t); if (c > 0) { cout += c; lignes.push(l.id); } }
  return { cout, lignes };
}

/* ─────────────────────────── A. les emplacements (CG-22) ─────────────────────────── */

export type Emplacement = "principale" | "accompagnement" | "detail";
export type VeutEmplacement = "principale" | "pas-principale" | "pas-detail" | "detail" | "gauche" | "droite";
export type LigneEmplacement = { id: string; quand: CondPhoto; veut: VeutEmplacement; poids?: number; raison: string; source: SourceAccord };

export const EMPLACEMENTS: readonly LigneEmplacement[] = [
  { id: "E-01", quand: { regardVers: ["droite"] }, veut: "gauche", raison: "Une photo qui regarde à droite va à gauche : elle regarde dans la double, pas dehors.", source: { type: "Mathias", ref: "consigne du 03/12" } },
  { id: "E-02", quand: { regardVers: ["gauche"] }, veut: "droite", raison: "Une photo qui regarde à gauche va à droite, pour la même raison.", source: { type: "Mathias", ref: "consigne du 03/12" } },
  { id: "E-03", quand: { forceImage: { min: 0.7 } }, veut: "principale", raison: "Une image forte commande la double.", source: { type: "DA", ref: "R01" } },
  { id: "E-04", quand: { interet: { min: 0.8 } }, veut: "principale", raison: "La photo la plus intéressante est la plus grande.", source: { type: "DA", ref: "R01" } },
  { id: "E-05", quand: { selfie: [true] }, veut: "pas-principale", raison: "Un selfie n'est jamais la principale d'une double qui a mieux.", source: { type: "DA", ref: "R13" } },
  { id: "E-06", quand: { yeuxFermes: ["oui"] }, veut: "pas-principale", raison: "Des yeux fermés se pardonnent en petit, pas en grand.", source: { type: "hypothese", ref: "banc A/B, paire « yeux fermés »" } },
  { id: "E-07", quand: { expression: ["grimace_subie"] }, veut: "pas-principale", raison: "Une grimace subie ne s'agrandit pas.", source: { type: "hypothese", ref: "banc A/B, paire « grimace »" } },
  { id: "E-08", quand: { expression: ["rire"] }, veut: "principale", raison: "Un rire est le moment de la double.", source: { type: "hypothese", ref: "banc A/B, paire « rire »" } },
  { id: "E-09", quand: { texteLisible: [true] }, veut: "pas-detail", raison: "Un texte lisible illisible en vignette n'a plus de sens.", source: { type: "lecture", ref: "définition du tag texteLisible (lecture v2)" } },
  { id: "E-10", quand: { sujetSpecial: ["document"] }, veut: "detail", raison: "Un billet, une carte, un document accompagnent : ils se posent en détail.", source: { type: "DA", ref: "R17" } },
  { id: "E-11", quand: { sujet: ["objet", "plat"], plan: ["serre"] }, veut: "detail", raison: "Un objet en gros plan est un détail du moment, pas son image.", source: { type: "DA", ref: "R17" } },
  { id: "E-12", quand: { sujet: ["paysage", "lieu"], plan: ["large"] }, veut: "principale", raison: "Un plan large perd tout en petit.", source: { type: "DA", ref: "R14" } },
  { id: "E-13", quand: { personnes: { min: 3 } }, veut: "pas-detail", raison: "Un groupe en vignette, ce sont des visages illisibles.", source: { type: "DA", ref: "R22, M-08" } },
  { id: "E-14", quand: { candidate: ["pleine", "double", "couverture"] }, veut: "principale", raison: "La lecture la voit en grand : elle commande la double.", source: { type: "lecture", ref: "définition du tag candidate (lecture v2)" } },
  { id: "E-15", quand: { couverture: [true] }, veut: "principale", raison: "Une photo vue en couverture tient le plus grand cadre.", source: { type: "lecture", ref: "regard fin, couverture" } },
  { id: "E-16", quand: { rangCouverture: { max: 3 } }, veut: "principale", raison: "Les trois premières candidates couverture commandent leur double.", source: { type: "lecture", ref: "classement des candidates couverture" } },
  { id: "E-17", quand: { role: ["detail"] }, veut: "detail", raison: "La lecture la dit détail : petite, elle accompagne.", source: { type: "lecture", ref: "rôle de la lecture IA" } },
  { id: "E-18", quand: { role: ["heros", "pleine", "double", "vue_ensemble"] }, veut: "principale", raison: "La lecture lui donne un grand rôle.", source: { type: "lecture", ref: "rôle de la lecture IA" } },
  { id: "E-19", quand: { geste: [true], personnes: { min: 1 } }, veut: "pas-detail", raison: "Un geste se voit à sa taille ou ne se voit pas.", source: { type: "DA", ref: "R21" } },
  { id: "E-20", quand: { insolite: [true] }, veut: "pas-detail", raison: "L'insolite qu'on ne voit pas n'est plus insolite.", source: { type: "hypothese", ref: "banc A/B, paire « insolite »" } },
];

/** L'emplacement d'un cadre : la principale (le plus grand), un détail (moins de `AIRE_DETAIL` du plus grand), sinon un accompagnement. */
export const emplacementDe = (aireRel: number): Emplacement => (aireRel >= R.AIRE_PRINCIPALE ? "principale" : aireRel < R.AIRE_DETAIL ? "detail" : "accompagnement");

/** CG-22 : ce que coûte de poser une photo (ses tags) dans un cadre (son emplacement, son côté). */
/** 04/12 (temps de l'éditeur) : les lignes d'`EMPLACEMENTS` qui tiennent pour ces tags, lues une fois par objet de tags (la pose redemande
 *  le même pour chaque cadre de chaque gabarit) ; dans l'ordre de la table : le même résultat, à l'octet. */
const lignesQuiTiennent = new WeakMap<TagsAccord, readonly LigneEmplacement[]>();
export function coutEmplacement(t: TagsAccord, aireRel: number, cote: "gauche" | "droite" | "pli"): { cout: number; lignes: string[] } {
  const e = emplacementDe(aireRel);
  let cout = 0;
  const lignes: string[] = [];
  let tiennent = lignesQuiTiennent.get(t);
  if (!tiennent) { tiennent = EMPLACEMENTS.filter((l) => tient(t, l.quand)); lignesQuiTiennent.set(t, tiennent); }
  for (const l of tiennent) {
    const contre = l.veut === "principale" ? e !== "principale" : l.veut === "pas-principale" ? e === "principale" : l.veut === "pas-detail" ? e === "detail"
      : l.veut === "detail" ? e === "principale" : cote !== "pli" && cote !== l.veut;
    if (contre) { cout += l.poids ?? R.POIDS_EMPLACEMENT; lignes.push(l.id); }
  }
  return { cout, lignes };
}

/* ─────────────────────────── A. le type de magazine (CG-23) ─────────────────────────── */

export type TypeMagazine = "simple" | "creatif" | "fou";
/** CG-23 : ce que coûte chaque niveau selon le type : il DÉPLACE le mélange des niveaux 2 et 3, il ne filtre rien (CG-03 reste le plafond). */
export const MELANGE_NIVEAUX: Readonly<Record<TypeMagazine, Readonly<Record<1 | 2 | 3, number>>>> = {
  simple: { 1: 0, 2: 0.3, 3: 0.8 },
  creatif: { 1: 0.3, 2: 0, 3: 0.3 },
  fou: { 1: 0.8, 2: 0.3, 3: 0 },
};
/** CG-23 : le type, choisi par l'atelier, sinon lu dans le curseur (1 simple, 2 créatif, 3 fou) ; un magazine sobre (M-06) est simple. */
export function typeDuMagazine(choisi: TypeMagazine | undefined, niveau: 1 | 2 | 3, sobre: boolean): TypeMagazine {
  if (choisi) return choisi;
  if (sobre) return "simple";
  return niveau === 1 ? "simple" : niveau === 2 ? "creatif" : "fou";
}

/* ─────────────────────────── B. la pleine page obligatoire (CG-24) ─────────────────────────── */

export type CausePleinEcran = "tout le monde" | "beau paysage" | "moment important";
export type CandidatPleinEcran = { id: string; tags: TagsAccord; note: number; coeur: boolean; chapitre: number | null; pleinDef: boolean };

/**
 * CG-24 : les photos qui DOIVENT aller en pleine page (ou en double), par ordre de cause : un coup de cœur, puis tout le monde visible
 * (au moins le groupe compté, 2 au moins), puis un beau paysage (paysage ou lieu, plan large, force et intérêt ≥ `PAYSAGE_FORT`), puis la
 * meilleure de chaque chapitre (note ≥ `MOMENT_NOTE_MIN`). Seulement une photo qui tient la pleine définition. Plafond : `PLEIN_ECRAN_PART`
 * des photos gardées (une au moins). Pur, déterministe.
 */
export function choisirPleinEcran(cand: readonly CandidatPleinEcran[], groupe: number, gardees: number): Map<string, CausePleinEcran> {
  const plafond = Math.max(1, Math.floor(gardees * R.PLEIN_ECRAN_PART));
  const ok = cand.filter((x) => x.pleinDef);
  const tous = (x: CandidatPleinEcran) => Math.max(2, groupe) <= (x.tags.personnesNombre ?? x.tags.personnes ?? 0);
  const paysage = (x: CandidatPleinEcran) => tient(x.tags, { sujet: ["paysage", "lieu"], plan: ["large"], forceImage: { min: R.PAYSAGE_FORT }, interet: { min: R.PAYSAGE_FORT } });
  const meilleures = new Set<string>();
  const parChap = new Map<number | null, CandidatPleinEcran>();
  for (const x of ok) { const b = parChap.get(x.chapitre); if (!b || x.note > b.note || (x.note === b.note && x.id < b.id)) parChap.set(x.chapitre, x); }
  for (const x of parChap.values()) if (x.note >= R.MOMENT_NOTE_MIN) meilleures.add(x.id);
  const rangs: [CandidatPleinEcran, CausePleinEcran, number][] = [];
  for (const x of ok) {
    if (x.coeur) rangs.push([x, "moment important", 0]);
    else if (tous(x)) rangs.push([x, "tout le monde", 1]);
    else if (paysage(x)) rangs.push([x, "beau paysage", 2]);
    else if (meilleures.has(x.id)) rangs.push([x, "moment important", 3]);
  }
  rangs.sort((a, b) => a[2] - b[2] || b[0].note - a[0].note || (a[0].id < b[0].id ? -1 : 1));
  return new Map(rangs.slice(0, plafond).map(([x, c]) => [x.id, c]));
}

export const PHRASE_PLEIN_ECRAN: Readonly<Record<CausePleinEcran, string>> = {
  "tout le monde": "tout le monde y est visible",
  "beau paysage": "un beau paysage, en grand",
  "moment important": "le moment important",
};

/* ─────────────────────────── l'emploi de chaque tag ─────────────────────────── */

/** Les tags de la lecture que le compositeur reçoit (`IAPhoto`) : chacun doit avoir un emploi, ou être dit sans emploi (harnais). */
export const TAGS_DE_LA_LECTURE = ["interet", "role", "sujet", "plan", "personnes", "momentJournee", "ambiance", "lieuLu", "couverture", "personnesNombre", "sujetSpecial",
  "forceImage", "pose", "geste", "insolite", "expression", "yeuxFermes", "pointAccroche", "regardVers", "rangCouverture", "motif", "texteLisible", "candidate", "selfie"] as const;

/** Les tags lus EN AMONT (tri, sélection, trame) : leur emploi est ailleurs que dans la table, dit ici. */
export const EMPLOIS_AILLEURS: Readonly<Record<string, string>> = {
  motif: "trame (DA-19 : même motif, même jour, même double) ; A-17 le dit, sans coût",
  personnesNombre: "CG-24 (tout le monde visible) et sélection (taille du groupe, DA-11)",
  momentJournee: "A-04 (nuit) ; les autres valeurs (matin, jour, doré, intérieur) ne choisissent pas de forme",
};

/** Les tags SANS EMPLOI, à retirer de la lecture, avec la raison (aucun du compositeur aujourd'hui ; ceux de la lecture qui n'y entrent pas). */
export const TAGS_SANS_EMPLOI: Readonly<Record<string, string>> = {
  accroche: "un MOT proposé par l'IA, pas un fait imprimable (D30) : jamais un texte du magazine ; à retirer de la lecture",
};
/** Les tags de la lecture qui ne vont pas au compositeur parce qu'ils servent AVANT lui. */
export const TAGS_EN_AMONT: Readonly<Record<string, string>> = {
  capture: "tri : une capture d'écran est écartée avant la composition (R141)",
};

/** Pour chaque tag de la lecture, les lignes qui l'emploient (table, emplacements, pleine page) ; vide = sans emploi dans les accords. */
export function emploisDesTags(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const k of TAGS_DE_LA_LECTURE) out[k] = [];
  const voir = (id: string, c: CondPhoto) => { for (const k of Object.keys(c)) (out[k] ??= []).push(id); };
  for (const l of TABLE_ACCORDS) if ((l.poids ?? 1) > 0) voir(l.id, l.quand);
  for (const l of EMPLACEMENTS) voir(l.id, l.quand);
  for (const k of ["personnes", "personnesNombre", "sujet", "plan", "forceImage", "interet"]) (out[k] ??= []).push("CG-24");
  for (const [k, v] of Object.entries(EMPLOIS_AILLEURS)) (out[k] ??= []).push(v);
  return out;
}

/* ─────────────────────────── le registre ─────────────────────────── */

export type RegleAccord = { id: string; quand: string; regle: string; raison: string; reprend: string[] };
/** LES RÈGLES DES ACCORDS (la source ; le registre les recopie, `regles/accords0312.ts`). Toutes ÉTEINTES par défaut. */
export const REGLES_ACCORDS: readonly RegleAccord[] = [
  { id: "CG-22", quand: "affectation", regle: "La TABLE d'accords (`TABLE_ACCORDS`, `EMPLACEMENTS`) : les tags de la double préfèrent une forme, un ton ou un niveau ; un gabarit qui ne les porte pas coûte `POIDS_LIGNE × part` au premier tour ; une photo posée contre son emplacement voulu (principale, accompagnement, détail, côté selon son regard) coûte `POIDS_EMPLACEMENT`.", raison: "Le gabarit se choisit pour les photos qu'il porte, pas seulement pour leur nombre et leur format.", reprend: ["CG-08", "R01", "R14", "R17", "R22"] },
  { id: "CG-23", quand: "note", regle: "Le TYPE de magazine (simple, créatif, fou ; choisi, sinon lu dans le curseur) déplace le mélange des niveaux par `MELANGE_NIVEAUX` ; il ne filtre rien, CG-03 reste le plafond.", raison: "Un même curseur ne veut pas dire la même chose pour une famille et pour une soirée.", reprend: ["CG-03"] },
  { id: "CG-24", quand: "trame", regle: "La PLEINE PAGE OBLIGATOIRE : tout le monde visible, un beau paysage, le moment important (coup de cœur, meilleure du chapitre) ; plafonnée à `PLEIN_ECRAN_PART` des photos gardées ; une recette qui ne la lui donne pas coûte `PEN_PLEIN_ECRAN` ; dite dans le pourquoi de la double.", raison: "Certaines photos ne se lisent qu'en grand : la règle le garantit au lieu de l'espérer.", reprend: ["N-49", "DA-1", "R14", "R22"] },
  { id: "CG-25", quand: "magazine", regle: "Les NUANCIERS candidats viennent du catalogue d'accords (`proposerAccords`, 3 à 5, chacun avec sa version inversée) ; le magazine en retient un (le premier, ou celui choisi).", raison: "On choisit des accords beaux par eux-mêmes, calés sur les photos, au lieu de fabriquer une palette.", reprend: ["R-C-01", "R06"] },
  { id: "CG-26", quand: "pose", regle: "Le FOND par double : jamais clair (sauf `fondClair`) ; profond (inversé si la page porte un texte : le texte passe au clair de l'accord) sur la page la moins imprimée, seulement si elle a du blanc (`FOND_PART_MAX`), jamais sur une double dense, une double sur `FOND_RYTHME` au plus, jamais deux de suite.", raison: "Au banc, le fond clair perd 10 fois sur 11 ; le profond n'aide que là où il y a du blanc.", reprend: ["CG-17", "CG-20", "R03", "R20", "R23"] },
  { id: "CG-27", quand: "retour", regle: "Le RETOUR sélection ← mise en page : une double qui garde une faute dure cède UNE photo (celle que la faute cite, sinon la moins bien notée) à sa voisine du même chapitre ou à la réserve « utilisable ailleurs » ; gardé seulement si les fautes du magazine baissent ; une receveuse ne cède jamais ; `RETOUR_ESSAIS_MAX` poses au plus.", raison: "Une double sans forme possible se répare en changeant ses photos, pas en forçant une forme fautive.", reprend: ["M-02", "M-09"] },
];
