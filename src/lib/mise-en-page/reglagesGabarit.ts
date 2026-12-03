/**
 * LES RÉGLAGES D'UN GABARIT (01/12/2026, fiche C23, règle de Mathias : « un gabarit = une ossature + des réglages »).
 *
 * Un gabarit (dessiné, généré, grille, bibliothèque, enregistré) se RÈGLE sans devenir un autre gabarit :
 *   - `miroir` : gauche ↔ droite de la page ou de la double, textes compris, LECTURE RESPECTÉE (un texte vertical garde son sens de
 *     lecture, seuls les tirages tournés se retournent) ; sur une page, les marges intérieure et extérieure s'échangent (le pli reste au pli) ;
 *   - `fond` PAR CÔTÉ : `aucun` (pas de fond de ce côté, même si le gabarit en propose un), `couleur` (le rôle du gabarit, sinon celui du
 *     relevé, sinon l'aplat sourd), `inverse` (le rôle `nuit` et les textes de ce côté au `papier`) : toujours des RÔLES, jamais une teinte ;
 *   - `textes` par ZONE (le n-ième cadre de texte, dans l'ordre des cadres) : `present`, `taille` (en % du corps de la forme, bornée),
 *     `plan` (`devant` / `derriere` les photos qu'il recoupe : l'ordre des calques), `decalage` (mm, borné), `vertical`.
 *   - les MARGES ne sont pas un réglage (voir la fiche C23 : CG-04 exige des marges constantes sur tout le magazine ; elles sont en dur
 *     dans `geometrie.ts`, d'où dérivent la grille et tous les gabarits).
 *
 * L'ENCODAGE (stable, relu partout : écran, sauvegarde, PDF, IDML) : les réglages vivent DANS l'id du gabarit, comme la recette des
 * générés (`GG1-…`) : `<id du gabarit>@R1.<segments>`. `templateParId` (magazine.ts) relit le gabarit de base et lui applique
 * `reglerGabarit` ; aucune migration, aucune clé neuve dans la sauvegarde. Changer l'encodage = `@R2.`, jamais une retouche de `@R1.`.
 * Segments, dans cet ordre, séparés par « . » : `m` (miroir) ; `fg<a|c|i>`, `fd<a|c|i>` (fond gauche, droite : aucun, couleur,
 * inverse) ; `t<zone>[n][s<pourcent>][b|f][x<mm>][y<mm>][v|h]` (absent, taille, derrière ou devant, décalage, vertical ou horizontal).
 * Un code non CANONIQUE (ordre, zéros, valeur hors bornes) ne se relit pas : un id n'a qu'une écriture.
 *
 * Réglages absents (ou neutres) : `reglerGabarit` rend LE MÊME objet (gabarit identique à l'octet, harnais).
 * Module PUR : ni React, ni réseau, ni horloge.
 */

import { FOND_PERDU, MARGES, PAGE_H, PAGE_L, PLANCHE_L, type Rect } from "./geometrie";
import { COULEURS_ORIGINE, contraste, type RoleCouleur } from "./nuancier";
import { signatureDe, type Aplat, type Cadre, type Template } from "./types";

export type FondCote = "aucun" | "couleur" | "inverse";
export const FONDS_COTE: readonly FondCote[] = ["aucun", "couleur", "inverse"];
export type ReglageTexte = {
  /** false : la zone n'est pas posée (son cadre disparaît ; un texte écrit dedans est perdu ET compté par le geste). */
  present?: boolean;
  /** Le corps en POURCENT de celui de la forme (`REGLAGES_GABARIT.TAILLE_MIN` à `TAILLE_MAX`, pas `TAILLE_PAS`). Un titre géant : son
   *  cadre grandit ou rétrécit d'autant autour de son centre (son corps remplit toujours son cadre). */
  taille?: number;
  /** L'ordre des calques face aux photos qu'il recoupe. */
  plan?: "devant" | "derriere";
  /** Un petit déport, mm entiers, chacun dans ± `DECALAGE_MAX_MM`. */
  decalage?: { x: number; y: number };
  /** true : tourné à −90° (lu de bas en haut), autour de son centre ; false : remis droit. */
  vertical?: boolean;
};
export type ReglagesGabarit = {
  miroir?: true;
  /** Sur une page, le côté est `droite` (le repère d'un gabarit de page est la page droite ; posé à gauche, il vaut pour la page gauche). */
  fond?: { gauche?: FondCote; droite?: FondCote };
  /** Par zone de texte : la clé est le rang du cadre de texte (0, 1, …) dans l'ordre des cadres. */
  textes?: { [zone: number]: ReglageTexte };
};

/** Les bornes des réglages. Toutes À CONFIRMER PAR MATHIAS (01/12 après-midi) : réglages de départ. */
export const REGLAGES_GABARIT = Object.freeze({
  /** % du corps de la forme. */
  TAILLE_MIN: 70,
  TAILLE_MAX: 150,
  TAILLE_PAS: 5,
  /** pt : jamais un texte réglé sous ce corps (une légende de 7 pt ne descend pas à 4,9). */
  CORPS_MIN_PT: 6,
  /** mm : le déport d'un texte, chaque axe. */
  /* lot 1 UX (03/12) : 30 mm (10 avant) ; « le texte ne va pas plus loin » */
  DECALAGE_MAX_MM: 30,
  DECALAGE_PAS_MM: 1,
  /** Contraste minimal d'un texte sur le fond de son côté (WCAG AA, celui de la palette, `REGLAGES_PROPOSITIONS`). */
  CONTRASTE_MIN: 4.5,
  /** Rang de zone maximal relu dans un id (un gabarit n'a jamais plus de cadres de texte). */
  ZONES_MAX: 24,
  /** Le rôle du fond « inverse » et celui de ses textes. */
  ROLE_INVERSE: "nuit" as RoleCouleur,
  /** « blanc » = l'alias du papier que les DEUX exports savent sans style (PDF et IDML sans style ne connaissent que lui) ; sous un style, il
   *  se lit `papier` (`roleDeTeinte`). */
  ROLE_TEXTE_INVERSE: "blanc" as const,
  /** Le rôle du fond « couleur » quand ni le gabarit ni le relevé n'en proposent. */
  ROLE_COULEUR_DEFAUT: "aplatSourd" as RoleCouleur,
});

/** Le corps d'un texte sans `taille` dans son gabarit (celui de `TAILLE_DEFAUT` de l'éditeur, repris ici sans l'importer). */
const CORPS_DEFAUT: Record<"titre" | "texte" | "legende", number> = { titre: 16, texte: 10, legende: 8 };
/** Part de l'aire d'un texte posée sur une photo au-delà de laquelle il est « sur la photo » (= `REGLAGES_ETIQUETTES.texteSurPhoto`). */
const SUR_PHOTO = 0.3;

export const SEPARATEUR_REGLAGES = "@R1.";

/* ─────────────────────────── outils ─────────────────────────── */

const aire = (r: Rect) => Math.max(0, r.l) * Math.max(0, r.h);
const inter = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const r2 = (v: number) => Math.round(v * 100) / 100;
const estEntier = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

/** L'EMPREINTE d'un cadre sur la page : le rectangle qu'il couvre une fois tourné (son cadre lui-même s'il ne l'est pas). */
export function empreinteCadre(c: Rect & { rotation?: number }): Rect {
  const a = ((c.rotation ?? 0) * Math.PI) / 180;
  if (!a) return { x: c.x, y: c.y, l: c.l, h: c.h };
  const co = Math.abs(Math.cos(a)), si = Math.abs(Math.sin(a));
  const l = c.l * co + c.h * si, h = c.l * si + c.h * co;
  return { x: c.x + c.l / 2 - l / 2, y: c.y + c.h / 2 - h / 2, l, h };
}
/** Un texte VERTICAL : tourné d'un quart de tour (à 1° près). */
export const estVertical = (c: { rotation?: number }): boolean => c.rotation !== undefined && Math.abs(Math.abs(c.rotation) - 90) <= 1;

/** Les cadres de texte (les ZONES) d'un gabarit : leur index dans `cadres`, dans l'ordre. */
export const indexZones = (t: Template): number[] => t.cadres.flatMap((c, i) => (c.role === "photo" ? [] : [i]));

/** Le côté d'un cadre (par son centre) : une page n'a que `droite`. */
const coteDe = (t: Template, r: Rect): "gauche" | "droite" => (t.portee === "page" || r.x + r.l / 2 >= PAGE_L ? "droite" : "gauche");

/* ─────────────────────────── les réglages propres et leurs bornes ─────────────────────────── */

const borner = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const auPas = (v: number, pas: number) => Math.round(v / pas) * pas;

/** Les réglages ramenés dans leurs bornes, au pas, sans valeur neutre (présent, 100 %, déport nul) : la forme CANONIQUE. */
export function reglagesPropres(r: ReglagesGabarit | null | undefined): ReglagesGabarit {
  const G = REGLAGES_GABARIT;
  if (!r || typeof r !== "object") return {};
  const out: ReglagesGabarit = {};
  if (r.miroir === true) out.miroir = true;
  const f: NonNullable<ReglagesGabarit["fond"]> = {};
  for (const c of ["gauche", "droite"] as const) { const v = r.fond?.[c]; if (v && FONDS_COTE.includes(v)) f[c] = v; }
  if (f.gauche || f.droite) out.fond = f;
  const ts: NonNullable<ReglagesGabarit["textes"]> = {};
  for (const [k, v] of Object.entries(r.textes ?? {})) {
    const z = Number(k);
    if (!estEntier(z) || z < 0 || z > G.ZONES_MAX || !v || typeof v !== "object") continue;
    const p: ReglageTexte = {};
    if (v.present === false) p.present = false;
    if (typeof v.taille === "number" && Number.isFinite(v.taille)) { const s = borner(auPas(v.taille, G.TAILLE_PAS), G.TAILLE_MIN, G.TAILLE_MAX); if (s !== 100) p.taille = s; }
    if (v.plan === "devant" || v.plan === "derriere") p.plan = v.plan;
    if (v.decalage && typeof v.decalage === "object") {
      const d = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? borner(auPas(x, G.DECALAGE_PAS_MM), -G.DECALAGE_MAX_MM, G.DECALAGE_MAX_MM) : 0);
      const x = d(v.decalage.x) || 0, y = d(v.decalage.y) || 0;
      if (x || y) p.decalage = { x, y };
    }
    if (typeof v.vertical === "boolean") p.vertical = v.vertical;
    if (Object.keys(p).length) ts[z] = p;
  }
  if (Object.keys(ts).length) out.textes = ts;
  return out;
}
export const reglagesVides = (r: ReglagesGabarit | null | undefined): boolean => Object.keys(reglagesPropres(r)).length === 0;

/* ─────────────────────────── l'encodage dans l'id ─────────────────────────── */

const LETTRE_FOND: Record<FondCote, string> = { aucun: "a", couleur: "c", inverse: "i" };
const FOND_LETTRE: Record<string, FondCote> = { a: "aucun", c: "couleur", i: "inverse" };

/** Les réglages en segments d'id (« » s'ils sont neutres). */
export function encoderReglages(r: ReglagesGabarit | null | undefined): string {
  const p = reglagesPropres(r);
  const seg: string[] = [];
  if (p.miroir) seg.push("m");
  if (p.fond?.gauche) seg.push(`fg${LETTRE_FOND[p.fond.gauche]}`);
  if (p.fond?.droite) seg.push(`fd${LETTRE_FOND[p.fond.droite]}`);
  for (const z of Object.keys(p.textes ?? {}).map(Number).sort((a, b) => a - b)) {
    const v = p.textes![z];
    seg.push(`t${z}${v.present === false ? "n" : ""}${v.taille !== undefined ? `s${v.taille}` : ""}${v.plan ? (v.plan === "derriere" ? "b" : "f") : ""}`
      + `${v.decalage?.x ? `x${v.decalage.x}` : ""}${v.decalage?.y ? `y${v.decalage.y}` : ""}${v.vertical === undefined ? "" : v.vertical ? "v" : "h"}`);
  }
  return seg.join(".");
}

const SEG_TEXTE = /^t(\d{1,2})(n)?(?:s(\d{2,3}))?([bf])?(?:x(-?\d{1,2}))?(?:y(-?\d{1,2}))?([vh])?$/;
/** Les segments d'un id relus ; null si le code ne se relit pas ou n'est pas canonique (une seule écriture par réglage). */
export function decoderReglages(code: string): ReglagesGabarit | null {
  if (!code) return null;
  const r: ReglagesGabarit = {};
  for (const s of code.split(".")) {
    if (s === "m") { r.miroir = true; continue; }
    const f = /^f([gd])([aci])$/.exec(s);
    if (f) { r.fond = { ...(r.fond ?? {}), [f[1] === "g" ? "gauche" : "droite"]: FOND_LETTRE[f[2]] }; continue; }
    const t = SEG_TEXTE.exec(s);
    if (!t) return null;
    const v: ReglageTexte = {};
    if (t[2]) v.present = false;
    if (t[3]) v.taille = Number(t[3]);
    if (t[4]) v.plan = t[4] === "b" ? "derriere" : "devant";
    if (t[5] || t[6]) v.decalage = { x: Number(t[5] ?? 0), y: Number(t[6] ?? 0) };
    if (t[7]) v.vertical = t[7] === "v";
    r.textes = { ...(r.textes ?? {}), [Number(t[1])]: v };
  }
  return encoderReglages(r) === code ? reglagesPropres(r) : null;
}

/** L'id d'un gabarit réglé : l'id de base, et ses réglages s'il y en a. */
export function idRegle(base: string, r: ReglagesGabarit | null | undefined): string {
  const b = baseDeId(base);
  const code = encoderReglages(r);
  return code ? `${b}${SEPARATEUR_REGLAGES}${code}` : b;
}
/** L'id de base d'un gabarit (sans ses réglages). */
export const baseDeId = (id: string): string => { const k = id.indexOf(SEPARATEUR_REGLAGES); return k < 0 ? id : id.slice(0, k); };
/** Les réglages portés par un id ({} sans réglage), ou null si l'id porte un code illisible. */
export function reglagesDeId(id: string): ReglagesGabarit | null {
  const k = id.indexOf(SEPARATEUR_REGLAGES);
  return k < 0 ? {} : decoderReglages(id.slice(k + SEPARATEUR_REGLAGES.length));
}
export const estIdRegle = (id: string): boolean => id.includes(SEPARATEUR_REGLAGES);

/* ─────────────────────────── appliquer ─────────────────────────── */

export type OptionsReglage = {
  /** Le fond « couleur » quand le gabarit n'en propose pas (le relevé de la bibliothèque, `fondReleve`), par côté. */
  fondCouleur?: Partial<Record<"gauche" | "droite", RoleCouleur>> | null;
};

/** Le miroir d'une abscisse de PAGE (repère page droite) : le pli reste au pli, le fond perdu extérieur reste au fond perdu, la zone
 *  utile se retourne en échangeant ses marges (début de module ↔ fin de module). */
function miroirX(v: number): number {
  if (v <= 0.01) return PAGE_L + FOND_PERDU;
  if (v >= PAGE_L - 0.01) return 0;
  return MARGES.interieure + PAGE_L - MARGES.exterieure - v;
}
function miroirRect<R extends Rect & { rotation?: number }>(c: R, portee: "page" | "double", texte: boolean): R {
  const m: R = { ...c };
  /* une double : symétrique autour du pli ; une page : bord par bord (`miroirX`), sauf un texte tourné, retourné autour de son centre */
  if (portee === "double") m.x = r2(PLANCHE_L - c.x - c.l);
  else if (c.rotation && texte) m.x = r2(MARGES.interieure + PAGE_L - MARGES.exterieure - (c.x + c.l / 2) - c.l / 2);
  else { const x0 = miroirX(c.x + c.l), x1 = miroirX(c.x); m.x = r2(x0); m.l = r2(x1 - x0); }
  /* une photo tournée se retourne ; un texte garde son sens de lecture */
  if (!texte && c.rotation !== undefined) m.rotation = c.rotation === 0 ? 0 : -c.rotation;
  return m;
}

/** Les bornes de la page d'un texte (repère du gabarit) : la page de son centre, au bord de coupe. */
function pageDe(t: Template, r: Rect): { x0: number; x1: number } {
  if (t.portee === "page") return { x0: 0, x1: PAGE_L };
  return r.x + r.l / 2 < PAGE_L ? { x0: 0, x1: PAGE_L } : { x0: PAGE_L, x1: PLANCHE_L };
}

export type BilanReglage = { template: Template; nonTenus: string[] };

/**
 * LE GABARIT RÉGLÉ. `t` est un gabarit de BASE (son id ne porte pas de réglage) ; l'id du résultat porte les réglages (`idRegle`).
 * Réglages neutres : le même objet. Ce qui ne peut pas être tenu (un plan contraire à l'ordre des autres textes, un texte plus grand que
 * sa page) est dit dans `nonTenus`, jamais en silence, et le reste est appliqué.
 */
export function reglerGabaritAvecBilan(t: Template, reglages: ReglagesGabarit | null | undefined, opts: OptionsReglage = {}): BilanReglage {
  const r = reglagesPropres(reglages);
  const nonTenus: string[] = [];
  if (!Object.keys(r).length) return { template: t, nonTenus };
  if (estIdRegle(t.id)) return { template: t, nonTenus: ["un gabarit déjà réglé ne se règle pas deux fois : régler son gabarit de base"] };
  const G = REGLAGES_GABARIT;
  const zones = indexZones(t);
  let cadres: Cadre[] = t.cadres.map((c) => ({ ...c }));
  let decor: Aplat[] | undefined = t.decor?.map((a) => ({ ...a }));
  let fond: Template["fond"] = t.fond ? { ...t.fond } : undefined;

  /* 1. le miroir */
  if (r.miroir) {
    cadres = cadres.map((c) => miroirRect(c, t.portee, c.role !== "photo"));
    if (decor) decor = decor.map((a) => miroirRect(a, t.portee, false));
    if (fond && t.portee === "double") fond = { ...(fond.droite ? { gauche: fond.droite } : {}), ...(fond.gauche ? { droite: fond.gauche } : {}) };
  }

  /* 2. les textes, zone par zone */
  const absents = new Set<number>();
  const plans = new Map<number, "devant" | "derriere">();
  for (const [k, v] of Object.entries(r.textes ?? {})) {
    const z = Number(k), i = zones[z];
    if (i === undefined) { nonTenus.push(`zone de texte ${z + 1} : le gabarit n'en a que ${zones.length}`); continue; }
    if (v.present === false) { absents.add(i); continue; }
    let c = cadres[i];
    if (v.taille !== undefined) {
      const f = v.taille / 100;
      if (c.geant) {
        const l = c.l * f, h = c.h * f;
        c = { ...c, x: r2(c.x + c.l / 2 - l / 2), y: r2(c.y + c.h / 2 - h / 2), l: r2(l), h: r2(h) };
      } else {
        const base = c.taille ?? CORPS_DEFAUT[c.role as "titre" | "texte" | "legende"] ?? 10;
        c = { ...c, taille: Math.max(G.CORPS_MIN_PT, Math.round(base * f * 10) / 10) };
      }
    }
    if (v.vertical === true && !estVertical(c)) c = { ...c, rotation: -90 };
    else if (v.vertical === false && estVertical(c)) { const { rotation: _r, ...reste } = c; void _r; c = reste; }
    if (v.decalage) c = { ...c, x: r2(c.x + v.decalage.x), y: r2(c.y + v.decalage.y) };
    /* l'empreinte reste dans sa page, au bord de coupe */
    const e = empreinteCadre(c);
    const pg = pageDe(t, e);
    if (e.l > pg.x1 - pg.x0 + 0.01 || e.h > PAGE_H + 0.01) nonTenus.push(`zone de texte ${z + 1} : plus grande que sa page, laissée telle`);
    else {
      const dx = e.x < pg.x0 ? pg.x0 - e.x : e.x + e.l > pg.x1 ? pg.x1 - e.x - e.l : 0;
      const dy = e.y < 0 ? -e.y : e.y + e.h > PAGE_H ? PAGE_H - e.y - e.h : 0;
      if (dx || dy) c = { ...c, x: r2(c.x + dx), y: r2(c.y + dy) };
    }
    cadres[i] = c;
    if (v.plan) plans.set(i, v.plan);
  }

  /* 3. le fond, côté par côté (après le miroir : les côtés sont ceux de la planche posée) */
  const cotes: ("gauche" | "droite")[] = t.portee === "double" ? ["gauche", "droite"] : ["droite"];
  const voulu = (c: "gauche" | "droite"): FondCote | undefined => (t.portee === "page" ? r.fond?.droite ?? r.fond?.gauche : r.fond?.[c]);
  for (const c of cotes) {
    const v = voulu(c);
    if (!v) continue;
    if (v === "aucun") {
      if (fond) delete fond[c];
      if (decor) decor = decor.filter((a) => coteDe(t, a) !== c);
      continue;
    }
    fond = { ...(fond ?? {}), [c]: v === "inverse" ? G.ROLE_INVERSE : t.fond?.[r.miroir && t.portee === "double" ? (c === "gauche" ? "droite" : "gauche") : c] ?? opts.fondCouleur?.[c] ?? G.ROLE_COULEUR_DEFAUT };
  }
  if (fond && !fond.gauche && !fond.droite) fond = undefined;
  if (decor && !decor.length) decor = undefined;

  /* 4. la couleur des textes posés sur le fond réglé (pas sur une photo) : clairs sur l'inverse ; sur une couleur, le papier si l'encre ne
        s'y lit pas (au nuancier d'origine : sous un style, la palette propose encore) */
  const photos = cadres.filter((c) => c.role === "photo");
  for (const i of zones) {
    const c = cadres[i];
    const e = empreinteCadre(c);
    if (photos.some((p) => inter(empreinteCadre(p), e) > SUR_PHOTO * aire(e))) continue;
    const cote = coteDe(t, e), v = voulu(cote);
    if (!v || v === "aucun") continue;
    if (v === "inverse") { cadres[i] = { ...c, couleur: G.ROLE_TEXTE_INVERSE }; continue; }
    const role = fond?.[cote];
    if (!role) continue;
    const enc = contraste(COULEURS_ORIGINE.encre, COULEURS_ORIGINE[role]), pap = contraste(COULEURS_ORIGINE.papier, COULEURS_ORIGINE[role]);
    const actuelle = c.couleur === undefined ? "encre" : c.couleur === "blanc" ? "papier" : c.couleur;
    /* la couleur du gabarit si elle se lit sur ce fond ; sinon la meilleure de l'encre et du papier */
    if (contraste(COULEURS_ORIGINE[actuelle as RoleCouleur], COULEURS_ORIGINE[role]) < G.CONTRASTE_MIN) {
      if (pap > enc) cadres[i] = { ...c, couleur: G.ROLE_TEXTE_INVERSE };
      else { const { couleur: _c, ...reste } = c; void _c; cadres[i] = reste; }
    }
  }

  /* 5. le plan : l'ordre des calques. Les photos gardent leur ordre entre elles, les textes le leur (les textes de la disposition se lisent
        dans l'ordre des cadres) ; un texte « derrière » passe avant la première photo qu'il recoupe, « devant » après la dernière */
  if (plans.size) {
    const ordrePhotos = cadres.flatMap((c, i) => (c.role === "photo" ? [i] : []));
    const rangPhoto = new Map(ordrePhotos.map((i, k) => [i, k]));
    /* la place d'un texte = le nombre de photos AVANT lui */
    let avantLui = 0;
    const place = new Map<number, number>();
    cadres.forEach((c, i) => { if (c.role === "photo") avantLui++; else place.set(i, avantLui); });
    let mini = 0;
    for (const i of zones) {
      const e = empreinteCadre(cadres[i]);
      const recoupees = ordrePhotos.filter((j) => inter(empreinteCadre(cadres[j]), e) > 0).map((j) => rangPhoto.get(j)!);
      let p = place.get(i)!;
      const pl = plans.get(i);
      if (pl && recoupees.length) p = pl === "derriere" ? Math.min(...recoupees) : Math.max(...recoupees) + 1;
      if (pl && !recoupees.length) nonTenus.push(`zone de texte ${zones.indexOf(i) + 1} : « ${pl} » sans photo à recouper, rien ne change`);
      if (p < mini) { nonTenus.push(`zone de texte ${zones.indexOf(i) + 1} : « derrière » contredit l'ordre d'un texte précédent, laissée à sa place`); p = mini; }
      mini = p;
      place.set(i, p);
    }
    const out: Cadre[] = [];
    let k = 0;
    const textes = zones.slice();
    for (const j of ordrePhotos) {
      while (textes.length && place.get(textes[0])! <= k) out.push(cadres[textes.shift()!]);
      out.push(cadres[j]);
      k++;
    }
    for (const i of textes) out.push(cadres[i]);
    /* on garde la trace des absents par identité d'objet */
    const absentsObj = new Set([...absents].map((i) => cadres[i]));
    cadres = out.filter((c) => !absentsObj.has(c));
  } else cadres = cadres.filter((_, i) => !absents.has(i));

  const res: Template = {
    ...t, id: idRegle(t.id, r), nom: `${t.nom} · réglé`, cadres, signature: signatureDe(cadres),
  };
  if (fond) res.fond = fond; else delete res.fond;
  if (decor) res.decor = decor; else delete res.decor;
  return { template: res, nonTenus };
}

/** LE gabarit réglé (voir `reglerGabaritAvecBilan`). Réglages neutres : le même objet. */
export const reglerGabarit = (t: Template, reglages: ReglagesGabarit | null | undefined, opts: OptionsReglage = {}): Template =>
  reglerGabaritAvecBilan(t, reglages, opts).template;

/* ─────────────────────────── ce que l'écran lit ─────────────────────────── */

export type ZoneTexte = {
  /** Le rang de la zone (la clé de `ReglagesGabarit.textes`). */
  zone: number;
  role: "titre" | "texte" | "legende";
  /** Le corps du gabarit (pt) ; un géant remplit son cadre (corps calculé à la pose). */
  taille: number;
  geant: boolean;
  vertical: boolean;
  /** Posée sur une photo (plus de 30 % de son aire). */
  surPhoto: boolean;
  /** L'empreinte, repère du gabarit (mm). */
  empreinte: Rect;
  /** Bornes de `taille` (%) pour cette zone : le minimum tient compte du corps plancher `CORPS_MIN_PT`. */
  taillePct: { min: number; max: number; pas: number };
};

/** Les zones de texte d'un gabarit (de base ou réglé) et les bornes de leurs réglages. */
export function zonesTexte(t: Template): ZoneTexte[] {
  const G = REGLAGES_GABARIT;
  const photos = t.cadres.filter((c) => c.role === "photo").map(empreinteCadre);
  return indexZones(t).map((i, zone) => {
    const c = t.cadres[i];
    const role = c.role as ZoneTexte["role"];
    const taille = c.taille ?? CORPS_DEFAUT[role];
    const e = empreinteCadre(c);
    const plancher = c.geant ? G.TAILLE_MIN : Math.max(G.TAILLE_MIN, Math.ceil(((G.CORPS_MIN_PT / taille) * 100) / G.TAILLE_PAS) * G.TAILLE_PAS);
    return {
      zone, role, taille, geant: !!c.geant, vertical: estVertical(c), surPhoto: photos.some((p) => inter(p, e) > SUR_PHOTO * aire(e)), empreinte: e,
      taillePct: { min: Math.min(plancher, G.TAILLE_MAX), max: G.TAILLE_MAX, pas: G.TAILLE_PAS },
    };
  });
}

/** Les bornes de tous les réglages, pour l'écran. */
export const BORNES_REGLAGES = Object.freeze({
  fond: FONDS_COTE,
  taille: { min: REGLAGES_GABARIT.TAILLE_MIN, max: REGLAGES_GABARIT.TAILLE_MAX, pas: REGLAGES_GABARIT.TAILLE_PAS, neutre: 100 },
  decalage: { min: -REGLAGES_GABARIT.DECALAGE_MAX_MM, max: REGLAGES_GABARIT.DECALAGE_MAX_MM, pas: REGLAGES_GABARIT.DECALAGE_PAS_MM, neutre: 0 },
  plan: ["devant", "derriere"] as const,
});
