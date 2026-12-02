/**
 * LA FORME D'UN TEXTE (02/12) : la déformation et la disposition d'un texte dans son cadre, et la police choisie pour CE texte.
 * Demande de Mathias : « pouvoir jouer sur la déformation », « le texte peut être à la verticale ou pas », des dispositions « comme
 * les gabarits ». Relevé dans ses références (`design-explorations/gabarits-pinterest-2026-11-23/`) : titres étirés en hauteur, serrés,
 * très espacés, en biais, couchés à la verticale, lettres empilées, capitales, mots qui passent derrière une photo.
 *
 * Deux clés FACULTATIVES de `TexteCadre`, écrites seulement quand elles existent (un magazine d'avant se relit et s'exporte à l'octet) :
 * - `forme` (`FormeDuTexte`) : échelle horizontale et verticale indépendantes (%), approche (millièmes d'em, AJOUTÉE à celle du style),
 *   interlignage (% du corps, REMPLACE celui du style), biais (degrés, AJOUTÉ à la rotation du cadre, le vertical du gabarit compris),
 *   casse (capitales, bas de casse), lettres empilées, alignement horizontal et calage vertical dans le cadre. Jamais une valeur neutre.
 * - `police` (`PoliceTexte`) : une famille ET une graisse DU CATALOGUE FERMÉ (`style.ts`, 30 familles libres, 34 fichiers embarqués) ;
 *   rien hors catalogue n'existe ici.
 *
 * LE MODÈLE, le même pour l'écran, le PDF et l'IDML (une seule vérité) : le texte se compose dans une boîte VIRTUELLE de
 * l / sx × h / sy (mm), aligné et calé dedans, puis la boîte est mise à l'échelle (sx, sy) depuis le coin haut gauche du cadre : elle
 * remplit exactement le cadre. Les lignes se coupent donc aux mêmes mots à l'écran et au PDF. Le cadre tourne de sa rotation + biais,
 * autour de son centre. Les lettres empilées et le bas de casse sont un TEXTE transformé (`contenuForme`) : ce qui s'écrit est ce qui se voit.
 *
 * D28 (ce qu'Affinity relit FIDÈLEMENT, catalogue des essais du 29/10 et du 12/11) : approche (`Tracking`), capitales (`Capitalization`),
 * alignements (`Justification`), alignement vertical du cadre (`VerticalJustification`), rotation, polices nommées et sauts de ligne :
 * ils partent. L'ÉCHELLE (`HorizontalScale` / `VerticalScale`) n'a jamais été essayée : elle ne part pas tant que `ECHELLE_TEXTE_IDML` est
 * faux. L'INTERLIGNAGE est EXCLU (Affinity relit toujours 120 %) : il ne part pas tant que `INTERLIGNE_TEXTE_IDML` est faux. L'export le
 * dit, texte par texte compté (`formesHorsIdml`), comme le contour.
 *
 * Module PUR : ni React, ni réseau, ni horloge.
 */

import { FOND_PERDU, PAGE_H, PLANCHE_L } from "./geometrie";
import {
  INTERLIGNE_STYLE, POLICES, ajusterTitre, enCapitales, policeParId, texteStyle,
  type CouleurTexte, type Facette, type Police, type StyleMagazine, type TexteStyle,
} from "./style";
import { hexDeCouleur, type CouleurLibre } from "./couleursLibres";
import type { RoleCadre } from "./types";

/* ─────────────────────────── les données ─────────────────────────── */

export type Casse = "capitales" | "minuscules";
export type Aligne = "gauche" | "centre" | "droite";
export type Calage = "haut" | "milieu" | "bas";

/** La forme d'un texte. Chaque clé est facultative, écrite seulement hors du neutre (gauche, haut, 100 %, 0). */
export type FormeDuTexte = {
  /** Échelle horizontale, en % (100 = neutre) : < 100 serre les lettres en largeur, > 100 les élargit. */
  echelleX?: number;
  /** Échelle verticale, en % : > 100 étire en hauteur (« lettres hautes »). */
  echelleY?: number;
  /** Approche en millièmes d'em, AJOUTÉE à celle du style : négative = serré, grande = très espacé. */
  approche?: number;
  /** Interlignage en % du corps, à la place de celui du style (120) ou de l'écran sans style (115). */
  interligne?: number;
  /** Biais en degrés (sens horaire de l'écran), AJOUTÉ à la rotation du cadre : −90 = vertical montant, 90 = descendant. */
  biais?: number;
  casse?: Casse;
  /** Lettres empilées : une lettre par ligne, une ligne vide entre deux mots. */
  empile?: true;
  aligne?: Exclude<Aligne, "gauche">;
  calage?: Exclude<Calage, "haut">;
};

/** La police d'UN texte : une famille du catalogue et l'une de ses graisses embarquées. */
export type PoliceTexte = { id: string; graisse: number };

/**
 * Les bornes et les pas de la forme, À CONFIRMER par Mathias (relevés à l'œil sur ses références, jamais sur un tirage) : une valeur de
 * départ nommée, pour qu'un retour se règle ici et nulle part ailleurs.
 */
export const BORNES_FORME = {
  echelleX: { min: 30, max: 300, pas: 5, neutre: 100 },
  echelleY: { min: 30, max: 400, pas: 5, neutre: 100 },
  approche: { min: -100, max: 800, pas: 10, neutre: 0 },
  interligne: { min: 60, max: 250, pas: 5 },
  biais: { min: -180, max: 180, pas: 1, neutre: 0 },
} as const;

/** Le pas d'un clic sur − ou + dans la barre (écran seulement, pas un réglage du rendu). À confirmer. */
export const PAS_BARRE = { echelle: 10, approche: 20, interligne: 10, biais: 3 } as const;

/**
 * La lisibilité, À CONFIRMER : sous `CORPS_MIN_PT` de corps APPARENT (le corps × la plus petite échelle), le texte porte la pastille
 * « Trop petit » ; un cadre (tourné compris) qui sort de la planche de plus que le fond perdu porte « Hors page ». Rien n'est bloqué.
 */
export const REGLAGES_LISIBILITE = { CORPS_MIN_PT: 6, MARGE_HORS_PAGE_MM: FOND_PERDU } as const;

/** L'interligne de l'écran et du PDF sans style (`.ed-txt`, line-height 1.15) : le neutre d'un texte sans style. */
const INTERLIGNE_SANS_STYLE = 1.15;

/* ─────────────────────────── normaliser, valider ─────────────────────────── */

const borner = (v: number, b: { min: number; max: number; pas: number }): number => {
  const r = Math.round(v / b.pas) * b.pas;
  return Math.min(b.max, Math.max(b.min, Math.round(r * 1000) / 1000));
};

/** Un biais ramené dans ]−180, 180]. */
const biaisNormal = (v: number): number => {
  let b = v % 360;
  if (b > 180) b -= 360;
  if (b <= -180) b += 360;
  return b;
};

/** La forme bornée, au pas, sans aucune valeur neutre ; null quand rien ne reste (le texte d'avant). */
export function normaliserForme(f: Partial<Record<keyof FormeDuTexte, unknown>> | null | undefined): FormeDuTexte | null {
  if (!f || typeof f !== "object") return null;
  const n: FormeDuTexte = {};
  const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const x = num(f.echelleX), y = num(f.echelleY), a = num(f.approche), il = num(f.interligne), b = num(f.biais);
  if (x !== null) { const v = borner(x, BORNES_FORME.echelleX); if (v !== BORNES_FORME.echelleX.neutre) n.echelleX = v; }
  if (y !== null) { const v = borner(y, BORNES_FORME.echelleY); if (v !== BORNES_FORME.echelleY.neutre) n.echelleY = v; }
  if (a !== null) { const v = borner(a, BORNES_FORME.approche); if (v !== BORNES_FORME.approche.neutre) n.approche = v; }
  if (il !== null) n.interligne = borner(il, BORNES_FORME.interligne);
  if (b !== null) { const v = borner(biaisNormal(b), BORNES_FORME.biais); if (v !== 0) n.biais = v === -180 ? 180 : v; }
  if (f.casse === "capitales" || f.casse === "minuscules") n.casse = f.casse;
  if (f.empile === true) n.empile = true;
  if (f.aligne === "centre" || f.aligne === "droite") n.aligne = f.aligne;
  if (f.calage === "milieu" || f.calage === "bas") n.calage = f.calage;
  return Object.keys(n).length ? n : null;
}

const CLES_FORME: readonly (keyof FormeDuTexte)[] = ["echelleX", "echelleY", "approche", "interligne", "biais", "casse", "empile", "aligne", "calage"];

/** La forme relue EXACTEMENT (sauvegarde) : des clés connues, des valeurs dans les bornes et au pas, jamais une valeur neutre, jamais vide. */
export function formeValide(v: unknown): v is FormeDuTexte {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  const cles = Object.keys(o);
  if (!cles.length || cles.some((k) => !(CLES_FORME as readonly string[]).includes(k) || o[k] === undefined)) return false;
  const n = normaliserForme(o);
  return !!n && Object.keys(n).length === cles.length && cles.every((k) => (n as Record<string, unknown>)[k] === o[k]);
}

/** La facette d'une police du catalogue, ou null (hors catalogue : elle n'existe pas). */
export function facetteDe(p: PoliceTexte | null | undefined): { police: Police; facette: Facette } | null {
  if (!p) return null;
  const police = policeParId(p.id);
  const facette = police?.graisses[p.graisse];
  return police && facette ? { police, facette } : null;
}

/** La police d'un texte relue EXACTEMENT : `{ id, graisse }`, une facette du catalogue. */
export function policeTexteValide(v: unknown): v is PoliceTexte {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  const k = Object.keys(o);
  return k.length === 2 && typeof o.id === "string" && typeof o.graisse === "number" && !!facetteDe({ id: o.id, graisse: o.graisse });
}

/** Toutes les facettes du catalogue (une par famille et graisse embarquée), dans l'ordre du catalogue : ce que la barre propose. */
export function facettesCatalogue(): { id: string; graisse: number; nom: string; variable: string }[] {
  return [...POLICES].sort((a, b) => a.famille.localeCompare(b.famille, "fr")).flatMap((p) => Object.keys(p.graisses).map(Number).sort((a, b) => a - b).map((graisse) => ({
    id: p.id, graisse, nom: Object.keys(p.graisses).length > 1 ? `${p.famille} ${p.graisses[graisse].style}` : p.famille, variable: p.variable,
  })));
}

/* ─────────────────────────── le rendu ─────────────────────────── */

/** Les deux échelles en multiples (1 = neutre). */
export const echellesDe = (f: FormeDuTexte | null | undefined): { sx: number; sy: number } => ({ sx: (f?.echelleX ?? 100) / 100, sy: (f?.echelleY ?? 100) / 100 });

/** La rotation d'un texte : celle de son cadre (le vertical du gabarit) plus son biais. */
export const rotationTexte = (rotationCadre: number | undefined, f: FormeDuTexte | null | undefined): number => (rotationCadre || 0) + (f?.biais ?? 0);

/** Lettres empilées : chaque lettre d'un mot sur sa ligne, une ligne vide entre deux mots (et entre deux lignes d'origine). */
export function empiler(texte: string): string {
  return texte.split(/\r\n|\r|\n/).map((l) => l.split(/\s+/).filter(Boolean).map((m) => [...m].join("\n")).join("\n\n")).filter(Boolean).join("\n\n");
}

/** Le texte du client en bas de casse (les accents restent). */
export const enMinuscules = (t: string): string => t.toLocaleLowerCase("fr");

/**
 * Le texte TEL QU'IL S'ÉCRIT sous une forme, depuis le texte déjà passé par la typographie (et par les capitales du style quand `capitales`
 * vaut vrai) : bas de casse, capitales, lettres empilées. L'écran affiche ce texte-là, le PDF l'écrit, l'IDML l'écrit (sauf les capitales,
 * portées par l'attribut `Capitalization` relu fidèlement : `contenuIdml`).
 */
export function contenuForme(texte: string, f: FormeDuTexte | null | undefined, capitales: boolean): string {
  let t = f?.casse === "minuscules" ? enMinuscules(texte) : capitales || f?.casse === "capitales" ? enCapitales(texte) : texte;
  if (f?.empile) t = empiler(t);
  return t;
}

/** Les capitales effectives : la casse de la forme d'abord, sinon celles du style. */
export const capitalesDe = (f: FormeDuTexte | null | undefined, style: boolean): boolean => (f?.casse ? f.casse === "capitales" : style);

/**
 * Ce que le style (ou, sans style, la police choisie) fait d'UN texte qui porte une forme ou une police : la police et la graisse du texte,
 * l'approche augmentée, l'interligne remplacé, les capitales de la casse, et, pour un titre sous style, le corps AJUSTÉ dans la boîte
 * virtuelle (`ajusterTitre`, la même règle : un titre ne se coupe jamais).
 * Sans forme ni police : EXACTEMENT `texteStyle` d'avant (même appel). Sans style ni police : null (le rendu sans style, que la forme
 * règle seule : `miseDuTexte`).
 * `couleurSansStyle` : la couleur hexa d'un texte sans style (le noir, le blanc du gabarit, ou la couleur choisie).
 */
export function texteStyleDuTexte(
  sty: StyleMagazine | null | undefined, role: Exclude<RoleCadre, "photo">, taille: number, couleur: CouleurTexte,
  t: { forme?: FormeDuTexte; police?: PoliceTexte } | undefined, cadre: { l: number; h: number }, contenu: string, ajuste: boolean,
): TexteStyle | null {
  const forme = t?.forme ?? null, pol = facetteDe(t?.police);
  if (!forme && !pol) return sty ? texteStyle(sty, role, taille, couleur, ajuste ? { contenu, l: cadre.l, h: cadre.h } : undefined) : null;
  let ts: TexteStyle | null = sty ? texteStyle(sty, role, taille, couleur) : null;
  if (!ts && !pol) return null;
  if (!ts) {
    const c = couleur === undefined ? "#000000" : couleur === "blanc" ? "#ffffff" : hexDeCouleur(couleur as CouleurLibre, null);
    ts = { niveau: role, police: pol!.police, graisse: t!.police!.graisse, facette: pol!.facette, corps: taille, interligne: INTERLIGNE_STYLE, capitales: false, approche: 0, role: null, couleur: c };
  } else if (pol) {
    ts = { ...ts, police: pol.police, graisse: t!.police!.graisse, facette: pol.facette };
  }
  ts = {
    ...ts,
    approche: Math.round((ts.approche + (forme?.approche ?? 0) / 1000) * 10000) / 10000,
    interligne: forme?.interligne ? forme.interligne / 100 : ts.interligne,
    capitales: capitalesDe(forme, ts.capitales),
  };
  if (sty && ajuste && role === "titre") {
    const { sx, sy } = echellesDe(forme);
    const mesure = forme?.empile ? empiler(forme.casse === "minuscules" ? enMinuscules(contenu) : contenu) : forme?.casse === "minuscules" ? enMinuscules(contenu) : contenu;
    const a = ajusterTitre(mesure, ts, { l: cadre.l / sx, h: cadre.h / sy });
    ts = a.trop ? { ...ts, corps: a.corps, trop: true } : { ...ts, corps: a.corps };
  }
  return ts;
}

/**
 * La MISE d'un texte qui porte une forme (l'écran et le PDF la lisent ; l'IDML en écrit ce qu'Affinity relit) : les échelles, l'alignement,
 * le calage, et, pour un texte SANS style ni police, l'approche (em) et l'interligne (multiple du corps) effectifs. Null sans forme.
 */
export type MiseDuTexte = { sx: number; sy: number; aligne: Aligne; calage: Calage; approche: number; interligne: number };
export function miseDuTexte(f: FormeDuTexte | null | undefined, ts: Pick<TexteStyle, "approche" | "interligne"> | null): MiseDuTexte | null {
  if (!f) return null;
  const { sx, sy } = echellesDe(f);
  return {
    sx, sy, aligne: f.aligne ?? "gauche", calage: f.calage ?? "haut",
    approche: ts ? ts.approche : (f.approche ?? 0) / 1000,
    interligne: ts ? ts.interligne : f.interligne ? f.interligne / 100 : INTERLIGNE_SANS_STYLE,
  };
}

/**
 * Où poser chaque ligne dans la boîte VIRTUELLE (unités au choix, celles de `l`, `h` et `largeur`) : x de la ligne (après le retrait), y de
 * sa ligne de base. Modèle CSS : chaque ligne occupe interligne × corps ; le bloc est calé en haut, au milieu ou en bas ; la première ligne
 * de base est à `base` × corps sous le haut du bloc. Utilisé par le PDF ; l'écran fait la même chose par flex et text-align.
 */
export function posesDesLignes(
  largeurs: readonly number[], boite: { l: number; h: number }, corps: number, interligne: number, base: number, retrait: number, aligne: Aligne, calage: Calage,
): { x: number; y: number }[] {
  const n = largeurs.length;
  const bloc = n * interligne * corps;
  const haut = calage === "milieu" ? (boite.h - bloc) / 2 : calage === "bas" ? boite.h - bloc : 0;
  const utile = boite.l - 2 * retrait;
  return largeurs.map((w, k) => ({
    x: retrait + (aligne === "centre" ? (utile - w) / 2 : aligne === "droite" ? utile - w : 0),
    y: haut + base * corps + k * interligne * corps,
  }));
}

/* ─────────────────────────── la lisibilité ─────────────────────────── */

export type AlerteForme = "trop-petit" | "hors-page";
export const MOT_ALERTE_FORME: Readonly<Record<AlerteForme, string>> = { "trop-petit": "Trop petit", "hors-page": "Hors page" };

/** Les coins d'un cadre tourné autour de son centre (repère planche, mm). */
export function coinsTournes(r: { x: number; y: number; l: number; h: number }, rotation: number): { x: number; y: number }[] {
  const a = (rotation * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const cx = r.x + r.l / 2, cy = r.y + r.h / 2;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
    const dx = (u * r.l) / 2, dy = (v * r.h) / 2;
    return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
  });
}

/**
 * Les pastilles d'un texte déformé : « Trop petit » (corps apparent sous `CORPS_MIN_PT`), « Hors page » (le cadre tourné sort de la planche
 * de plus que le fond perdu). `corps` : le corps réel (pt) ; `rect` en repère planche ; `largeurPlanche` : 420, ou celle de la page seule.
 */
export function alertesForme(f: FormeDuTexte | null | undefined, corps: number, rect: { x: number; y: number; l: number; h: number }, rotation: number,
  bornes: { x0: number; x1: number } = { x0: 0, x1: PLANCHE_L }): AlerteForme[] {
  const out: AlerteForme[] = [];
  const { sx, sy } = echellesDe(f);
  if (corps * Math.min(sx, sy) < REGLAGES_LISIBILITE.CORPS_MIN_PT - 1e-9) out.push("trop-petit");
  const m = REGLAGES_LISIBILITE.MARGE_HORS_PAGE_MM;
  if (coinsTournes(rect, rotation).some((p) => p.x < bornes.x0 - m - 1e-6 || p.x > bornes.x1 + m + 1e-6 || p.y < -m - 1e-6 || p.y > PAGE_H + m + 1e-6)) out.push("hors-page");
  return out;
}

/* ─────────────────────────── l'IDML (D28) ─────────────────────────── */

/** Pas d'essai Affinity de `HorizontalScale` / `VerticalScale` : l'échelle ne part pas tant que ce drapeau est faux (l'export le dit). */
export const ECHELLE_TEXTE_IDML = false;
/** D28 : l'interlignage est EXCLU (Affinity relit toujours 120 %) : il ne part pas tant que ce drapeau est faux (l'export le dit). */
export const INTERLIGNE_TEXTE_IDML = false;

/**
 * Ce qu'une forme écrit dans l'IDML : sur la plage de caractères (approche, capitales, et l'échelle et l'interligne derrière leurs
 * drapeaux), sur le paragraphe (l'alignement) et sur le cadre (le calage vertical). `approcheBase` : celle que le style de paragraphe
 * porte déjà (0 sans style) ; `capitalesBase` : idem pour les capitales. Le corps en pt sert à l'interligne absolu.
 */
export function attributsIdml(f: FormeDuTexte, approcheTotale: number, approcheBase: number, capitalesBase: boolean, corps: number): { caracteres: string; paragraphe: string; cadre: string } {
  let caracteres = "";
  if (Math.abs(approcheTotale - approcheBase) > 1e-9) caracteres += ` Tracking="${Math.round(approcheTotale * 1000)}"`;
  const cap = capitalesDe(f, capitalesBase);
  if (cap !== capitalesBase) caracteres += ` Capitalization="${cap ? "AllCaps" : "Normal"}"`;
  if (ECHELLE_TEXTE_IDML) {
    if (f.echelleX) caracteres += ` HorizontalScale="${f.echelleX}"`;
    if (f.echelleY) caracteres += ` VerticalScale="${f.echelleY}"`;
  }
  if (INTERLIGNE_TEXTE_IDML && f.interligne) caracteres += ` Leading="${Math.round(corps * (f.interligne / 100) * 100) / 100}"`;
  const paragraphe = f.aligne ? ` Justification="${f.aligne === "centre" ? "CenterAlign" : "RightAlign"}"` : "";
  const cadre = f.calage ? ` VerticalJustification="${f.calage === "milieu" ? "CenterAlign" : "BottomAlign"}"` : "";
  return { caracteres, paragraphe, cadre };
}

/** Le texte écrit dans l'IDML : celui de `contenuForme` SANS les capitales (l'attribut les porte, fidèle). */
export const contenuIdml = (texte: string, f: FormeDuTexte | null | undefined): string =>
  contenuForme(texte, f?.casse === "capitales" ? { ...f, casse: undefined } : f, false);
