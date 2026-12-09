/**
 * Les couleurs LIBRES (lot G, 14/11) : un fond de couleur sur n'importe quelle page ou double, et la couleur de chaque texte.
 *
 * Une couleur libre est un RÔLE du nuancier (papier, encre, aplatClair, aplatSourd, accent, nuit) ou un hexa `#rrggbb` en
 * minuscules, rien d'autre. Un rôle suit le nuancier : appliquer un combo, ou changer une pastille du panneau Style, change
 * aussi tous les fonds et tous les textes posés sous ce rôle. Un hexa reste ce qu'il est (la pipette, le choix libre).
 *
 * Où elles vivent dans le magazine (clés FACULTATIVES, écrites seulement quand elles existent, jamais `undefined`) :
 * - `Planche.fond` : `{ gauche?, droite? }`, une couleur par côté. Une double se colore en entier en posant les deux côtés ;
 *   le fond ne dépend ni du gabarit ni du mode de la planche (il survit à un changement de gabarit, à « Séparer », au
 *   déplacement de la planche) ; la première page n'a pas de côté gauche, la dernière pas de côté droit ;
 * - `TexteCadre.couleur` : la couleur choisie pour ce texte ; absente, c'est celle du gabarit (l'encre, ou « blanc »).
 *   Elle vaut pour les textes de la couverture aussi (le mot-titre et la ligne).
 *
 * Sans style, un rôle se lit dans le nuancier d'origine (`COULEURS_ORIGINE`) : le fond et le texte ont donc toujours une
 * couleur. Un magazine sans aucune couleur libre garde son rendu d'avant, au bit près (écran, IDML, PDF).
 *
 * Module PUR : ni React, ni réseau, ni horloge.
 */

import { FOND_PERDU, PAGE_H, PAGE_L, PLANCHE_L, type Rect } from "./geometrie";
import { COULEURS_ORIGINE, ROLES_COULEUR, estHex, hexVersRgb, lchDeHex, type RoleCouleur } from "./nuancier";
import { NUANCE_ROLE, classeRole, type StyleMagazine } from "./style";
import type { CoteSeul } from "./magazine";

/* ─────────────────────────── la couleur ─────────────────────────── */

/** Un rôle du nuancier, ou un hexa `#rrggbb` en minuscules. */
export type CouleurLibre = RoleCouleur | `#${string}`;

export const estRole = (v: unknown): v is RoleCouleur => typeof v === "string" && (ROLES_COULEUR as readonly string[]).includes(v);

/** La couleur, relue EXACTEMENT : un rôle connu ou `#rrggbb` minuscule. Ni « blanc », ni « #FFF », ni un nom. */
export const couleurLibreValide = (v: unknown): v is CouleurLibre => estRole(v) || estHex(v);

/** L'hexa d'une couleur libre : un rôle se lit dans le nuancier du style (sans style : le nuancier d'origine). */
export function hexDeCouleur(c: CouleurLibre, style: StyleMagazine | null | undefined): string {
  return estRole(c) ? (style?.couleurs ?? COULEURS_ORIGINE)[c] : c;
}

/** La couleur CSS de l'écran : un rôle lit sa variable (posée sur la racine par le style, ou celle d'origine), un hexa est tel quel. */
export const cssDeCouleur = (c: CouleurLibre): string => (estRole(c) ? `var(--mep-r-${classeRole(c)})` : c);

/* ─────────────────────────── le nom d'une teinte ─────────────────────────── */

/** Les noms de teinte du décideur (`demo-2026-11-13/composition/decider/couleurs.py`, `NOMS_TEINTES`), bornes en degrés de h (LCh). */
const NOMS_TEINTES: readonly (readonly [number, string])[] = [
  [15, "rouge"], [45, "terre cuite"], [70, "ocre"], [100, "sable doré"], [150, "vert"], [200, "vert d'eau"], [255, "bleu"], [290, "bleu nuit"], [330, "violet"], [360, "rose"],
];

/** Le nom de base d'une teinte (h en degrés) : « ocre », « bleu »… */
export function nomDeTeinte(h: number): string {
  const t = ((h % 360) + 360) % 360;
  return NOMS_TEINTES.find(([borne]) => t < borne)?.[1] ?? "rouge";
}

/** Le nom d'une couleur, comme le décideur le dit : un gris, ou la teinte, « pâle » au-dessus de L 80, « profond » sous L 35. */
export function nomDeCouleur(hex: string): string {
  if (!estHex(hex)) return "couleur";
  const { L, C, h } = lchDeHex(hex);
  if (C < 8) return L > 70 ? "gris clair" : L > 35 ? "gris" : "noir";
  const base = nomDeTeinte(h);
  return L >= 80 ? `${base} pâle` : L <= 35 ? `${base} profond` : base;
}

export const majuscule = (s: string): string => (s ? s[0].toLocaleUpperCase("fr") + s.slice(1) : s);

/* ─────────────────────────── le fond d'une planche ─────────────────────────── */

export type CoteFond = "gauche" | "droite";
/** Le fond d'une planche : une couleur par côté, au moins un côté. */
export type FondPlanche = Partial<Record<CoteFond, CouleurLibre>>;

/**
 * Le fond, relu EXACTEMENT : un objet de clés `gauche` et/ou `droite` (au moins une), chacune une couleur libre. `seul` : la
 * page seule de la planche (la première est une page droite, elle n'a pas de fond gauche ; la dernière, l'inverse).
 */
export function fondValide(v: unknown, seul: CoteSeul | null = null): v is FondPlanche {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const cles = Object.keys(v);
  if (!cles.length || !cles.every((k) => k === "gauche" || k === "droite")) return false;
  if (seul && cles.some((k) => k !== seul)) return false;
  return cles.every((k) => couleurLibreValide((v as Record<string, unknown>)[k]));
}

/**
 * 07/12 : la TAILLE du fond (et du motif) d'une page, réglée à la main en tirant ses bords : de `y0` à `y1` en hauteur (mm, depuis le
 * haut de la page) et, 08/12, de `x0` à `x1` en largeur (mm, depuis le bord GAUCHE de cette page). Absente : la page entière. `x0`
 * ne s'écrit que s'il quitte le bord gauche, `x1` que s'il quitte le bord droit : une bande d'avant (hauteur seule) reste lisible.
 */
export type BandeFond = { y0: number; y1: number; x0?: number; x1?: number };
export type BandesPlanche = Partial<Record<CoteFond, BandeFond>>;
/** La bande la plus mince qu'on puisse tirer (mm), en hauteur comme en largeur : en dessous, ce n'est plus un fond, c'est un filet. */
export const BANDE_FOND_MIN = 10;

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Les bords d'une bande, page entière par défaut. */
export const bordsDeBande = (b: BandeFond | undefined): { x0: number; x1: number; y0: number; y1: number } =>
  ({ x0: b?.x0 ?? 0, x1: b?.x1 ?? PAGE_L, y0: b?.y0 ?? 0, y1: b?.y1 ?? PAGE_H });

export function bandeValide(v: unknown): v is BandeFond {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  const k = Object.keys(o);
  if (!k.includes("y0") || !k.includes("y1") || k.some((c) => c !== "y0" && c !== "y1" && c !== "x0" && c !== "x1")) return false;
  if (!num(o.y0) || !num(o.y1) || ("x0" in o && !num(o.x0)) || ("x1" in o && !num(o.x1))) return false;
  if ("x0" in o && !((o.x0 as number) > 0)) return false;
  if ("x1" in o && !((o.x1 as number) < PAGE_L)) return false;
  const b = bordsDeBande(o as BandeFond);
  if (b.y0 < 0 || b.y1 > PAGE_H || b.y1 - b.y0 < BANDE_FOND_MIN - 1e-9 || b.x1 - b.x0 < BANDE_FOND_MIN - 1e-9) return false;
  return !(b.y0 === 0 && b.y1 === PAGE_H && b.x0 === 0 && b.x1 === PAGE_L);
}

/** Les bandes d'une planche, relues EXACTEMENT (clés `gauche` et/ou `droite`, au moins une ; une page seule n'a que la sienne). */
export function bandesValides(v: unknown, seul: CoteSeul | null = null): v is BandesPlanche {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const k = Object.keys(v);
  if (!k.length || k.some((c) => c !== "gauche" && c !== "droite") || (seul && k.some((c) => c !== seul))) return false;
  return k.every((c) => bandeValide((v as Record<string, unknown>)[c]));
}

export const memeBande = (a?: BandeFond, b?: BandeFond): boolean => {
  const p = bordsDeBande(a), q = bordsDeBande(b);
  return p.x0 === q.x0 && p.x1 === q.x1 && p.y0 === q.y0 && p.y1 === q.y1;
};

/**
 * Deux côtés d'une double qui ne font qu'UN fond : même hauteur, et ils se touchent au pli (la page gauche va jusqu'au pli, la droite
 * en part). Leurs bords extérieurs peuvent être rentrés.
 */
export const bandesJointes = (g?: BandeFond, d?: BandeFond): boolean => {
  const p = bordsDeBande(g), q = bordsDeBande(d);
  return p.y0 === q.y0 && p.y1 === q.y1 && p.x1 >= PAGE_L && q.x0 <= 0;
};

/** La hauteur d'une pièce selon sa bande : le fond perdu `F` seulement là où la bande touche le bord de la page. */
export function hauteurDeBande(b: BandeFond | undefined, F: number): { y: number; h: number } {
  if (!b) return { y: -F, h: PAGE_H + 2 * F };
  const y0 = b.y0 <= 0 ? -F : b.y0, y1 = b.y1 >= PAGE_H ? PAGE_H + F : b.y1;
  return { y: y0, h: y1 - y0 };
}

/**
 * 08/12 : l'étendue en largeur d'une pièce (mm, REPÈRE PLANCHE) selon sa bande : le fond perdu `F` au bord extérieur, `P` au pli
 * (la page seule du PDF) ; un bord rentré s'arrête où on l'a tiré.
 */
export function largeurDeBande(b: BandeFond | undefined, cote: CoteFond, F: number, P: number): { x0: number; x1: number } {
  const { x0, x1 } = bordsDeBande(b);
  return cote === "gauche"
    ? { x0: x0 <= 0 ? -F : x0, x1: x1 >= PAGE_L ? PAGE_L + P : x1 }
    : { x0: x0 <= 0 ? PAGE_L - P : PAGE_L + x0, x1: x1 >= PAGE_L ? PLANCHE_L + F : PAGE_L + x1 };
}

const dixieme = (v: number, max: number): number => Math.round(Math.min(max, Math.max(0, v)) * 10) / 10;

/** Une bande ramenée à sa forme écrite : arrondie au dixième, bords collés au bord de la page effacés ; `null` = la page entière. */
function bandeEcrite(y0: number, y1: number, x0: number, x1: number): BandeFond | null | false {
  const b: BandeFond = { y0: dixieme(y0, PAGE_H), y1: dixieme(y1, PAGE_H) };
  const a = dixieme(x0, PAGE_L), z = dixieme(x1, PAGE_L);
  if (a > 0) b.x0 = a;
  if (z < PAGE_L) b.x1 = z;
  if (b.y0 === 0 && b.y1 === PAGE_H && b.x0 === undefined && b.x1 === undefined) return null;
  return bandeValide(b) ? b : false;
}

/**
 * 08/12 : le cadre tiré à la main, rendu en bandes par côté. `cadre` est en mm dans le repère de la CIBLE : la page pour un côté, la
 * planche entière pour la double (son bord gauche borne la page gauche, son bord droit la page droite, et il passe toujours le pli).
 * Chaque côté reçoit sa bande, ou `null` (toute la page). `false` : un cadre impossible (trop mince, à l'envers, qui ne passe pas le pli).
 */
export function decouperBande(cible: CoteFond | "double", cadre: BandeFond): Partial<Record<CoteFond, BandeFond | null>> | false {
  if (typeof cadre !== "object" || cadre === null || !num(cadre.y0) || !num(cadre.y1)) return false;
  if ((cadre.x0 !== undefined && !num(cadre.x0)) || (cadre.x1 !== undefined && !num(cadre.x1))) return false;
  if (cible !== "double") {
    const b = bandeEcrite(cadre.y0, cadre.y1, cadre.x0 ?? 0, cadre.x1 ?? PAGE_L);
    return b === false ? false : { [cible]: b };
  }
  const x0 = cadre.x0 ?? 0, x1 = cadre.x1 ?? PLANCHE_L;
  if (x0 > PAGE_L - BANDE_FOND_MIN + 1e-9 || x1 < PAGE_L + BANDE_FOND_MIN - 1e-9) return false;
  const g = bandeEcrite(cadre.y0, cadre.y1, x0, PAGE_L), d = bandeEcrite(cadre.y0, cadre.y1, 0, x1 - PAGE_L);
  return g === false || d === false ? false : { gauche: g, droite: d };
}

/** Une pièce de fond, prête à dessiner : son côté (« double » quand les deux côtés ont la même couleur), son rectangle (mm, repère planche), sa couleur. */
export type PieceFond = { cote: CoteFond | "double"; rect: Rect; couleur: CouleurLibre; nature?: "coupe" | "reserve" };

/**
 * Les pièces du fond d'une planche, en mm repère planche, sous les aplats du gabarit.
 * - `perdu` : le fond déborde de 3 mm sur les bords EXTÉRIEURS (export) ; jamais au pli d'une double.
 * - `pliPerdu` : une page SEULE déborde aussi côté pli (le PDF, dont la page seule a ses quatre fonds perdus) ; l'IDML, comme
 *   le papier teinté du style, s'arrête au pli.
 * Une double aux deux côtés de la même couleur donne UNE pièce (un seul objet à recolorer dans Affinity). La page seule ne lit
 * que son côté.
 */
export function piecesDuFond(fond: FondPlanche | undefined, seul: CoteSeul | null, o: { perdu: boolean; pliPerdu?: boolean }, bande?: BandesPlanche): PieceFond[] {
  if (!fond) return [];
  const F = o.perdu ? FOND_PERDU : 0;
  const P = o.perdu && o.pliPerdu ? FOND_PERDU : 0;
  /* l'ordre des clés (x, y, l, h) est celui d'avant : l'empreinte d'un magazine sans bande ne bouge pas d'un octet */
  const rect = (x0: number, x1: number, b?: BandeFond): Rect => { const v = hauteurDeBande(b, F); return { x: x0, y: v.y, l: x1 - x0, h: v.h }; };
  const piece = (c: CoteFond, seule: boolean): Rect => { const w = largeurDeBande(bande?.[c], c, F, seule ? P : 0); return rect(w.x0, w.x1, bande?.[c]); };
  const gauche = (seule: boolean): Rect => piece("gauche", seule);
  const droite = (seule: boolean): Rect => piece("droite", seule);
  if (seul === "droite") return fond.droite ? [{ cote: "droite", rect: droite(true), couleur: fond.droite }] : [];
  if (seul === "gauche") return fond.gauche ? [{ cote: "gauche", rect: gauche(true), couleur: fond.gauche }] : [];
  if (fond.gauche && fond.droite && fond.gauche === fond.droite && bandesJointes(bande?.gauche, bande?.droite)) {
    const g = largeurDeBande(bande?.gauche, "gauche", F, 0), d = largeurDeBande(bande?.droite, "droite", F, 0);
    return [{ cote: "double", rect: rect(g.x0, d.x1, bande?.gauche), couleur: fond.gauche }];
  }
  return [
    ...(fond.gauche ? [{ cote: "gauche" as const, rect: gauche(false), couleur: fond.gauche }] : []),
    ...(fond.droite ? [{ cote: "droite" as const, rect: droite(false), couleur: fond.droite }] : []),
  ];
}

/* ─────────────────────────── les nuances de l'IDML ─────────────────────────── */

/**
 * La nuance NOMMÉE d'une couleur libre dans l'IDML. `declarer` : la balise `<Color>` à ajouter à Graphic.xml (null : la nuance
 * existe déjà dans le paquet).
 * - un rôle sous un style : la nuance du rôle (`Color/Accent`…), déjà déclarée avec les six du nuancier ;
 * - un rôle sans style : la même nuance, déclarée avec la valeur d'origine ; le papier reste `Color/Paper` (comme le texte « blanc ») ;
 * - un hexa : `Color/Libre-rrggbb`, nommée « Ocre #ca7749 » (le nom de la teinte et sa valeur).
 */
export function nuanceIdml(c: CouleurLibre, sousStyle: boolean): { self: string; declarer: string | null } {
  if (estRole(c)) {
    if (sousStyle) return { self: NUANCE_ROLE[c].self, declarer: null };
    if (c === "papier") return { self: "Color/Paper", declarer: null };
    return { self: NUANCE_ROLE[c].self, declarer: couleurXml(NUANCE_ROLE[c].self, NUANCE_ROLE[c].nom, COULEURS_ORIGINE[c]) };
  }
  const self = `Color/Libre-${c.slice(1)}`;
  return { self, declarer: couleurXml(self, `${majuscule(nomDeCouleur(c))} ${c}`, c) };
}

/** Une nuance RVB, écrite comme celles du nuancier (`nuancesDuStyle`). */
const couleurXml = (self: string, nom: string, hex: string): string =>
  `<Color Self="${self}" Model="Process" Space="RGB" ColorValue="${hexVersRgb(hex).join(" ")}" Name="${nom.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}"/>`;
