/**
 * La couverture à plat (lot B, 12/11) : 4e · dos · 1re, en un seul morceau, à côté des planches.
 *
 * Elle n'est PAS une planche de `planches[]` (sinon `pagesDe`, le chemin de fer, les exports et les gardes « planche 0 »
 * la compteraient comme intérieur) : c'est le champ facultatif `Magazine.couverture`, écrit seulement quand on y a touché.
 * Ses gabarits (`CV-…`, ids STABLES : un magazine sauvegardé les référence) rangent chaque cadre dans le repère de SA
 * face (`face`) : changer de dos (pages, finition) translate la 1re sans jamais déformer un cadre. Le dos n'a que sa
 * couleur (2,25 à 4,51 mm : trop étroit pour un texte).
 *
 * Les règles posées ici (REGLES-TRI.md, « Couverture ») :
 * - la couverture est toujours une vraie photo (09/11) : chaque gabarit porte au moins une photo sur la 1re ;
 * - le MOT-TITRE de la 1re (le lieu, ou le mot fort du titre du client) occupe au moins 60 % de la largeur de la 1re
 *   (P3-11 du banc) : son cadre fait au moins 60 % de la face et son corps se calcule pour remplir ce cadre
 *   (`tailleMotTitre`, métrique Helvetica Bold = Arial Bold, la police de l'IDML) ; il se pose sur la zone calme
 *   (`titreSurLeSujet` le mesure, l'écran le dit) ;
 * - tout ce qu'un gabarit dessine est fidèle à l'export (D28) : photos, bord blanc, aplats, textes blancs ou noirs ;
 *   le texte répété du « titre en motif » passe par des sauts de ligne (interligne auto 120 %, relu fidèlement).
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { COLLAGE_DOS, MARGES, PAGE_H, PAGE_L, PT_PAR_MM, origineFace, rectDos, type FaceCouverture, type Rect } from "./geometrie";
import { cadrer, type Recadrage } from "./recadrage";
import type { Affectation, PhotoRef, TexteCadre } from "./magazine";
import type { Aplat, Cadre, RoleCadre, Teinte } from "./types";
import type { CouleurLibre } from "./couleursLibres";
import { largeurEmPolice, texteSousStyle, texteStyle, texteTypo, type StyleMagazine } from "./style";
import { contenuForme, texteStyleDuTexte } from "./formeTexte";

/* ─────────────────────────── Les données ─────────────────────────── */

/** Une face qui porte des cadres : le dos n'a que sa couleur. */
export type FacePosee = Exclude<FaceCouverture, "dos">;

/**
 * Un cadre de couverture, dans le repère de SA face (x de 0 à 210 à la coupe ; −3 = fond perdu gauche de la 4e,
 * 213 = fond perdu droit de la 1re). `motTitre` : son corps se calcule pour remplir le cadre. `repeter` : le texte est
 * écrit n fois, une ligne chacune (le titre en motif, C-01).
 */
export type CadreCouverture = Cadre & { face: FacePosee; motTitre?: true; repeter?: number };
export type AplatCouverture = Aplat & { face: FacePosee };

export type GabaritCouverture = {
  id: string;
  nom: string;
  /** Les idées du catalogue des artistes (cycle 1, C-01 à C-23) dont il est tiré. */
  idees: string[];
  /** Dans l'ordre des calques : le dernier passe devant. */
  cadres: CadreCouverture[];
  /** Les aplats des faces, sous les cadres. */
  decor: AplatCouverture[];
  /** La couleur du dos. */
  dos: Teinte;
};

/**
 * La couverture d'un magazine : son gabarit, une affectation par cadre photo et un texte par cadre texte (dans
 * l'ordre des cadres, comme une `Disposition`), et `pages` : le nombre de pages SAISI à la main quand le projet ne le
 * connaît pas (édition, création libre), écrit seulement s'il existe. Le dos s'en déduit à l'écran, jamais ici.
 * Lot E (13/11) : `dosMm` = la LARGEUR DU DOS saisie à la main (en mm, au centième, entre `DOS_SAISI_MIN_MM` et `DOS_SAISI_MAX_MM`) ;
 * quand elle existe, elle REMPLACE le calcul (pages et finition) jusqu'à ce qu'on l'efface ; écrite seulement s'il existe.
 */
export type Couverture = { templateId: string; photos: Affectation[]; textes: TexteCadre[]; pages?: number; dosMm?: number };

/** L'identifiant réservé par lequel l'éditeur vise la couverture (une planche s'appelle toujours « pl-N »). */
export const ID_COUVERTURE = "couverture";
/** Borne technique d'une saisie de pages (pas une règle : le dos, lui, n'existe que de 24 à 60 pages paires). */
export const PAGES_MAX_SAISIE = 400;
/**
 * Lot E : les BORNES d'un dos saisi à la main, en mm. Des gardes-fous techniques (une faute de frappe, un « 25 » pour « 2,5 »), pas des
 * règles de produit : le dos calculé va de 2,25 à 4,51 mm (24 à 60 pages), 1 mm est la plus fine tranche qu'on puisse plier et coller, 20 mm
 * plus de quatre fois le plus épais des dos calculés. La précision est le centième de mm, comme `dosMmPourPages`.
 */
export const DOS_SAISI_MIN_MM = 1;
export const DOS_SAISI_MAX_MM = 20;
/** Un dos saisi est-il recevable : un nombre fini, au centième de mm, dans les bornes ? */
export const dosSaisiValide = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= DOS_SAISI_MIN_MM && v <= DOS_SAISI_MAX_MM && Math.round(v * 100) / 100 === v;
/** P3-11 : le mot-titre couvre au moins 60 % de la largeur de la 1re. */
export const PART_MOT_TITRE_MIN = 0.6;
/** Au-delà de cette part du sujet recouverte, l'écran dit que le titre est posé sur le sujet (hors de la zone calme). */
export const PART_SUJET_SOUS_TITRE = 0.15;

/* ─────────────────────────── Les gabarits ─────────────────────────── */

const F = 3;
/** Une face pleine au fond perdu, dans son repère : la 4e déborde à gauche, la 1re à droite, jamais côté dos. */
const PLEINE_4E: Rect = { x: -F, y: -F, l: PAGE_L + F, h: PAGE_H + 2 * F };
const PLEINE_1RE: Rect = { x: 0, y: -F, l: PAGE_L + F, h: PAGE_H + 2 * F };

const photo = (face: FacePosee, r: Rect, bord?: number): CadreCouverture => ({ face, role: "photo", ...r, ...(bord ? { bord } : {}) });
const motTitre = (face: FacePosee, r: Rect, blanc: boolean, repeter?: number): CadreCouverture =>
  ({ face, role: "titre", ...r, taille: 48, gras: true, motTitre: true, ...(blanc ? { couleur: "blanc" as const } : {}), ...(repeter ? { repeter } : {}) });
const ligne = (face: FacePosee, r: Rect, taille: number, blanc: boolean, gras = false): CadreCouverture =>
  ({ face, role: "legende", ...r, taille, gras, ...(blanc ? { couleur: "blanc" as const } : {}) });
const fond = (face: FacePosee, teinte: Teinte, r?: Rect): AplatCouverture => ({ face, teinte, ...(r ?? (face === "quatrieme" ? PLEINE_4E : PLEINE_1RE)) });

/** La petite photo de la 4e, au centre, un quart de la largeur (C-09, le dernier jour). */
const PETITE_4E: Rect = { x: 79, y: 100, l: 52, h: 70 };
/** La ligne de pied (dates, lieu, prénoms), à la même place sur toutes les 4e. */
const PIED: Rect = { x: 15, y: 270, l: 180, h: 9 };

export const GABARITS_COUVERTURE: readonly GabaritCouverture[] = [
  {
    id: "CV-01", nom: "Le titre dans le ciel", idees: ["C-02", "C-10"],
    cadres: [
      photo("quatrieme", PLEINE_4E), photo("quatrieme", { x: 50, y: 40, l: 72, h: 96 }, 1.5),
      photo("premiere", PLEINE_1RE), motTitre("premiere", { x: 15, y: 18, l: 180, h: 46 }, true),
      ligne("premiere", { x: 15, y: 66, l: 180, h: 9 }, 11, true),
    ],
    decor: [], dos: "aplat",
  },
  {
    id: "CV-02", nom: "Le titre fixe", idees: ["C-13", "C-09"],
    cadres: [
      photo("quatrieme", PETITE_4E, 1.5), ligne("quatrieme", PIED, 9, true),
      photo("premiere", PLEINE_1RE), motTitre("premiere", { x: 15, y: 15, l: 180, h: 34 }, true),
      ligne("premiere", PIED, 9, true),
    ],
    decor: [fond("quatrieme", "aplat")], dos: "aplat",
  },
  {
    id: "CV-03", nom: "La tenaille", idees: ["C-19"],
    cadres: [
      photo("quatrieme", PLEINE_4E), photo("quatrieme", { x: 120, y: 150, l: 62, h: 82 }, 1.5),
      photo("premiere", PLEINE_1RE), motTitre("premiere", { x: 15, y: 18, l: 180, h: 46 }, true),
      ligne("premiere", { x: 15, y: 250, l: 180, h: 20 }, 26, true, true),
    ],
    decor: [], dos: "aplat",
  },
  {
    id: "CV-04", nom: "Le titre au pied", idees: ["C-02", "C-21"],
    cadres: [
      photo("quatrieme", PLEINE_4E), photo("quatrieme", { x: 50, y: 40, l: 72, h: 96 }, 1.5),
      photo("premiere", PLEINE_1RE), motTitre("premiere", { x: 15, y: 222, l: 180, h: 46 }, true),
      ligne("premiere", { x: 15, y: 270, l: 180, h: 9 }, 11, true),
    ],
    decor: [], dos: "aplat",
  },
  {
    id: "CV-05", nom: "Le tirage et sa bande", idees: ["C-17", "C-12"],
    cadres: [
      ligne("quatrieme", PIED, 9, false),
      photo("premiere", { x: 0, y: -F, l: PAGE_L + F, h: 243 }), motTitre("premiere", { x: 15, y: 243, l: 180, h: 28 }, false),
      ligne("premiere", { x: 15, y: 272, l: 180, h: 8 }, 9, false),
    ],
    decor: [fond("premiere", "blanc", { x: 0, y: 240, l: PAGE_L + F, h: PAGE_H + F - 240 })], dos: "blanc",
  },
  {
    id: "CV-06", nom: "Le passe-partout", idees: ["C-15", "C-09"],
    cadres: [
      photo("quatrieme", PETITE_4E), ligne("quatrieme", { x: 15, y: 176, l: 180, h: 8 }, 9, false),
      motTitre("premiere", { x: 20, y: 15, l: 170, h: 32 }, false), photo("premiere", { x: 20, y: 52, l: 170, h: 225 }),
    ],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-07", nom: "L'encadrée sur aplat", idees: ["C-03", "C-12"],
    cadres: [
      ligne("quatrieme", PIED, 9, true),
      photo("premiere", { x: 52.5, y: 28, l: 105, h: 140 }), motTitre("premiere", { x: 15, y: 182, l: 180, h: 44 }, true),
      ligne("premiere", { x: 15, y: 228, l: 180, h: 9 }, 11, true),
    ],
    decor: [fond("quatrieme", "aplat"), fond("premiere", "aplat")], dos: "aplat",
  },
  {
    id: "CV-08", nom: "Le titre derrière la photo", idees: ["C-05", "C-09"],
    cadres: [
      photo("quatrieme", PETITE_4E, 1.5),
      motTitre("premiere", { x: 15, y: 15, l: 180, h: 62 }, false), photo("premiere", { x: 25, y: 48, l: 160, h: 229 }),
    ],
    decor: [fond("quatrieme", "aplat")], dos: "aplat",
  },
  {
    id: "CV-09", nom: "Les photos entre les mots", idees: ["C-06", "C-10"],
    cadres: [
      photo("quatrieme", PLEINE_4E),
      motTitre("premiere", { x: 15, y: 18, l: 180, h: 44 }, false),
      photo("premiere", { x: 15, y: 68, l: 87.5, h: 62 }), photo("premiere", { x: 107.5, y: 68, l: 87.5, h: 62 }),
      motTitre("premiere", { x: 15, y: 136, l: 180, h: 44 }, false),
      photo("premiere", { x: 15, y: 186, l: 180, h: 96 }),
    ],
    decor: [], dos: "aplat",
  },
  {
    id: "CV-10", nom: "Nous tous", idees: ["C-23", "C-10"],
    cadres: [
      photo("quatrieme", PLEINE_4E),
      motTitre("premiere", { x: 15, y: 15, l: 180, h: 38 }, false),
      ...[0, 1, 2].flatMap((lig) => [0, 1, 2].map((col) => photo("premiere", { x: 15 + col * (172 / 3 + 4), y: 60 + lig * (214 / 3 + 4), l: 172 / 3, h: 214 / 3 }))),
    ],
    decor: [], dos: "aplat",
  },
  {
    id: "CV-11", nom: "Le titre en motif", idees: ["C-01", "C-09"],
    cadres: [
      photo("quatrieme", PETITE_4E, 1.5),
      motTitre("premiere", { x: 15, y: 20, l: 180, h: 257 }, true, 5), photo("premiere", { x: 45, y: 95, l: 120, h: 110 }, 2),
    ],
    decor: [fond("quatrieme", "aplat"), fond("premiere", "aplat")], dos: "aplat",
  },
];

/**
 * 03/12 (CG-44, lot 1 de « magazine de A à Z ») : les formes vues sur l'aperçu que Mathias a fait à la main : un côté à FOND PERDU (une photo
 * pleine), l'autre sur le PAPIER (crème : le papier de l'accord, jamais un aplat), avec soit un tirage encadré d'un filet épais, soit une
 * grille de quatre photos au filet fin ; le mot-titre en capitales et l'année dessous, sur une ligne à part (la légende : l'autre police).
 * Deux places du titre sur une photo pleine (dans le ciel, au pied), choisies par la zone calme (CG-45). Rangées HORS de
 * `GABARITS_COUVERTURE` : la liste d'avant (son ordre, ses essais de C22, l'écran) ne bouge pas ; elles se lisent par `gabaritCouverture`.
 * `filetTeinte` : le filet de leurs tirages encadrés peut prendre une couleur, portée par l'id (`CV-12~8a4b2f`, `gabaritCouverture`).
 * Les mesures sont relevées sur l'aperçu (proportions de ses trois couvertures), à faire valider par Mathias.
 */
const TIRAGE_4E: Rect = { x: 22, y: 38, l: 154, h: 216 };
const TITRE_HAUT: Rect = { x: 25, y: 34, l: 160, h: 28 };
const ANNEE_HAUT: Rect = { x: 25, y: 63, l: 160, h: 10 };
const TITRE_PIED: Rect = { x: 25, y: 238, l: 160, h: 28 };
const ANNEE_PIED: Rect = { x: 25, y: 267, l: 160, h: 10 };
/** La grille de quatre du dos : deux rangs, une verticale et une large, puis une large et une verticale (aperçu de Mathias). */
const GRILLE_4E: Rect[] = [{ x: 21, y: 61, l: 62, h: 84 }, { x: 90, y: 61, l: 99, h: 84 }, { x: 21, y: 152, l: 111, h: 83 }, { x: 138, y: 152, l: 51, h: 83 }];
const FILET_EPAIS = 2.2, FILET_FIN = 0.9;
export type GabaritCouvertureTeinte = GabaritCouverture & { filetTeinte?: true };
export const GABARITS_COUVERTURE_APERCU: readonly GabaritCouvertureTeinte[] = [
  {
    id: "CV-12", nom: "Pleine devant, tirage au dos (titre dans le ciel)", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [photo("quatrieme", TIRAGE_4E, FILET_EPAIS), photo("premiere", PLEINE_1RE), motTitre("premiere", TITRE_HAUT, true), ligne("premiere", ANNEE_HAUT, 14, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-13", nom: "Pleine devant, tirage au dos (titre au pied)", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [photo("quatrieme", TIRAGE_4E, FILET_EPAIS), photo("premiere", PLEINE_1RE), motTitre("premiere", TITRE_PIED, true), ligne("premiere", ANNEE_PIED, 14, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-14", nom: "Pleine au dos, tirage devant sous le titre", idees: ["COUV-N01", "COUV-N02"], filetTeinte: true,
    cadres: [photo("quatrieme", PLEINE_4E), motTitre("premiere", { x: 25, y: 16, l: 160, h: 26 }, false), ligne("premiere", { x: 25, y: 43, l: 160, h: 10 }, 14, false), photo("premiere", { x: 12, y: 59, l: 186, h: 226 }, FILET_EPAIS)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-15", nom: "Pleine devant, grille de quatre au dos (titre dans le ciel)", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [...GRILLE_4E.map((r) => photo("quatrieme", r, FILET_FIN)), photo("premiere", PLEINE_1RE), motTitre("premiere", TITRE_HAUT, true), ligne("premiere", ANNEE_HAUT, 14, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-16", nom: "Pleine devant, grille de quatre au dos (titre au pied)", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [...GRILLE_4E.map((r) => photo("quatrieme", r, FILET_FIN)), photo("premiere", PLEINE_1RE), motTitre("premiere", TITRE_PIED, true), ligne("premiere", ANNEE_PIED, 14, true)],
    decor: [], dos: "blanc",
  },
];

/**
 * 03/12 v3 (CG-60, CG-61, réglage `couverturesV3`) : les mêmes cinq formes, le titre MESURÉ sur les couvertures de Mathias (pipette sur
 * `plat-7c11c43a` et `plat-976e136d`, 1 px = 0,21 mm) : le mot-titre est centré sur la page de devant et fait 48 % de sa largeur (101 mm
 * d'encre : un cadre de 106 mm, 96 % rempli), hauteur de capitale 12,6 mm ; l'année dessous, centrée, 6,3 mm plus bas, au corps du titre
 * divisé par `COUV_RAPPORT_TITRE_ANNEE`. Le tirage sur crème du devant (CV-19) prend la place du sien (8 mm du bord, 44 mm du haut,
 * 194 × 247 mm ; ici 48 mm et 243 mm, voir CAP_PAPIER). Écart assumé avec `defautsGabarit` : le mot-titre fait 48 % de la page (mesuré)
 * et non 60 % ; c'est sa seule faute, le harnais la tient. Rangées hors du catalogue proposé comme CV-12 à CV-16, même ordre de cadres (une couverture passe de l'une à l'autre
 * sans toucher ses affectations). Réglages de départ, à faire valider par Mathias.
 */
const TITRE_V3_L = 106;
const titreV3 = (capHaut: number): Rect => ({ x: (PAGE_L - TITRE_V3_L) / 2, y: capHaut - 4, l: TITRE_V3_L, h: 24 });
const anneeV3 = (capHaut: number): Rect => ({ x: (PAGE_L - TITRE_V3_L) / 2, y: capHaut + 16.5, l: TITRE_V3_L, h: 10 });
/* CV-19 : chez Mathias la capitale est à 13,4 mm du haut, son cadre sortirait de la zone sûre (15 mm, le massicot) : descendue à 19 mm,
   le tirage suit de 4 mm (même bas) */
const CAP_CIEL = 32, CAP_PIED = 244, CAP_PAPIER = 19;
const TIRAGE_4E_V3: Rect = { x: 23, y: 37, l: 161, h: 223 };
export const GABARITS_COUVERTURE_V3: readonly GabaritCouvertureTeinte[] = [
  {
    id: "CV-17", nom: "Pleine devant, tirage au dos, titre centré dans le ciel (v3)", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [photo("quatrieme", TIRAGE_4E_V3, FILET_EPAIS), photo("premiere", PLEINE_1RE), motTitre("premiere", titreV3(CAP_CIEL), true), ligne("premiere", anneeV3(CAP_CIEL), 19, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-18", nom: "Pleine devant, tirage au dos, titre centré au pied (v3)", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [photo("quatrieme", TIRAGE_4E_V3, FILET_EPAIS), photo("premiere", PLEINE_1RE), motTitre("premiere", titreV3(CAP_PIED), true), ligne("premiere", anneeV3(CAP_PIED), 19, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-19", nom: "Pleine au dos, tirage devant sous le titre centré (v3)", idees: ["COUV-N01", "COUV-N02"], filetTeinte: true,
    cadres: [photo("quatrieme", PLEINE_4E), motTitre("premiere", titreV3(CAP_PAPIER), false), ligne("premiere", anneeV3(CAP_PAPIER), 19, false), photo("premiere", { x: 8, y: 48, l: 194, h: 243 }, FILET_EPAIS)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-20", nom: "Pleine devant, grille de quatre au dos, titre centré dans le ciel (v3)", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [...GRILLE_4E.map((r) => photo("quatrieme", r, FILET_FIN)), photo("premiere", PLEINE_1RE), motTitre("premiere", titreV3(CAP_CIEL), true), ligne("premiere", anneeV3(CAP_CIEL), 19, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-21", nom: "Pleine devant, grille de quatre au dos, titre centré au pied (v3)", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [...GRILLE_4E.map((r) => photo("quatrieme", r, FILET_FIN)), photo("premiere", PLEINE_1RE), motTitre("premiere", titreV3(CAP_PIED), true), ligne("premiere", anneeV3(CAP_PIED), 19, true)],
    decor: [], dos: "blanc",
  },
];
/**
 * 03/12 nuit (CG-112, réglage `couverturesLisibles`, refonte lot D) : les formes v3 quand le mot-titre ne se lit pas. Un mot-titre LONG
 * passe sur deux ou trois lignes dans un cadre LARGE (toute la zone sûre : 180 mm, 52 mm de haut) : CV-22 à CV-26 sont CV-17 à CV-21 avec ce
 * cadre ; un titre que la photo ne laisse pas lire va sur le PAPIER : CV-24 (le tirage devant, cadre large), CV-27 et CV-28 (la grille de
 * quatre au dos, le tirage devant sous le titre, cadre mesuré puis cadre large). Même ordre de cadres que la forme qu'elles remplacent : une
 * couverture passe de l'une à l'autre sans toucher ses affectations. Hors du catalogue proposé. Réglages de départ, à faire valider.
 */
const TITRE_LONG_L = 180, TITRE_LONG_H = 52;
const titreLong = (y: number): Rect => ({ x: (PAGE_L - TITRE_LONG_L) / 2, y, l: TITRE_LONG_L, h: TITRE_LONG_H });
const anneeLong = (y: number): Rect => ({ x: (PAGE_L - TITRE_LONG_L) / 2, y: y + TITRE_LONG_H + 1.5, l: TITRE_LONG_L, h: 10 });
const Y_LONG_CIEL = 24, Y_LONG_PIED = 214, Y_LONG_PAPIER = 17;
/** Le tirage du devant sous un titre de papier : sous le cadre mesuré (CV-19), sous le cadre large. */
const TIRAGE_1RE_PAPIER: Rect = { x: 8, y: 48, l: 194, h: 243 };
const TIRAGE_1RE_PAPIER_LONG: Rect = { x: 24, y: 85, l: 162, h: 201 };
export const GABARITS_COUVERTURE_LISIBLES: readonly GabaritCouvertureTeinte[] = [
  {
    id: "CV-22", nom: "Pleine devant, tirage au dos, titre long dans le ciel", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [photo("quatrieme", TIRAGE_4E_V3, FILET_EPAIS), photo("premiere", PLEINE_1RE), motTitre("premiere", titreLong(Y_LONG_CIEL), true), ligne("premiere", anneeLong(Y_LONG_CIEL), 19, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-23", nom: "Pleine devant, tirage au dos, titre long au pied", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [photo("quatrieme", TIRAGE_4E_V3, FILET_EPAIS), photo("premiere", PLEINE_1RE), motTitre("premiere", titreLong(Y_LONG_PIED), true), ligne("premiere", anneeLong(Y_LONG_PIED), 19, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-24", nom: "Pleine au dos, tirage devant sous un titre long", idees: ["COUV-N01", "COUV-N02"], filetTeinte: true,
    cadres: [photo("quatrieme", PLEINE_4E), motTitre("premiere", titreLong(Y_LONG_PAPIER), false), ligne("premiere", anneeLong(Y_LONG_PAPIER), 19, false), photo("premiere", TIRAGE_1RE_PAPIER_LONG, FILET_EPAIS)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-25", nom: "Pleine devant, grille de quatre au dos, titre long dans le ciel", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [...GRILLE_4E.map((r) => photo("quatrieme", r, FILET_FIN)), photo("premiere", PLEINE_1RE), motTitre("premiere", titreLong(Y_LONG_CIEL), true), ligne("premiere", anneeLong(Y_LONG_CIEL), 19, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-26", nom: "Pleine devant, grille de quatre au dos, titre long au pied", idees: ["COUV-N01", "COUV-N05"], filetTeinte: true,
    cadres: [...GRILLE_4E.map((r) => photo("quatrieme", r, FILET_FIN)), photo("premiere", PLEINE_1RE), motTitre("premiere", titreLong(Y_LONG_PIED), true), ligne("premiere", anneeLong(Y_LONG_PIED), 19, true)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-27", nom: "Grille de quatre au dos, tirage devant sous le titre centré", idees: ["COUV-N01", "COUV-N02"], filetTeinte: true,
    cadres: [...GRILLE_4E.map((r) => photo("quatrieme", r, FILET_FIN)), photo("premiere", TIRAGE_1RE_PAPIER, FILET_EPAIS), motTitre("premiere", titreV3(CAP_PAPIER), false), ligne("premiere", anneeV3(CAP_PAPIER), 19, false)],
    decor: [], dos: "blanc",
  },
  {
    id: "CV-28", nom: "Grille de quatre au dos, tirage devant sous un titre long", idees: ["COUV-N01", "COUV-N02"], filetTeinte: true,
    cadres: [...GRILLE_4E.map((r) => photo("quatrieme", r, FILET_FIN)), photo("premiere", TIRAGE_1RE_PAPIER_LONG, FILET_EPAIS), motTitre("premiere", titreLong(Y_LONG_PAPIER), false), ligne("premiere", anneeLong(Y_LONG_PAPIER), 19, false)],
    decor: [], dos: "blanc",
  },
];
/**
 * 04/12 (CG-130, réglage `couverturesVariees`) : les gabarits d'avant que CG-125 rouvre, avec un DOS PLEIN. Sur CV-05 à CV-08 le dos était
 * vide (un aplat, un pied de page) ou un timbre perdu au milieu (`PETITE_4E`, 52 × 70 mm) ; les couvertures de Mathias ont toutes un dos
 * plein : une photo pleine page à fond perdu, ou un grand tirage encadré (`TIRAGE_4E_V3`, celui des formes v3, centré). La 1re est celle du
 * gabarit d'avant, cadre pour cadre ; le pied de la 4e (une ligne jamais écrite par le compositeur) n'y est plus. CV-05 à CV-08 ne changent
 * pas (sortie sans la clé identique à l'octet). Hors du catalogue proposé, comme CV-12 à CV-28. Réglages de départ, à faire valider.
 */
const dosPlein = (base: string, n: number, nom: string, dos: "pleine" | "tirage"): GabaritCouvertureTeinte => {
  const g = GABARITS_COUVERTURE.find((x) => x.id === base)!;
  const premiere = g.cadres.filter((c) => c.face === "premiere");
  const photo4e = dos === "pleine" ? photo("quatrieme", PLEINE_4E) : photo("quatrieme", TIRAGE_4E_V3, FILET_EPAIS);
  /* l'aplat de la 4e reste sous un tirage (il l'encadre), disparaît sous une pleine page */
  const decor = g.decor.filter((a) => a.face === "premiere" || dos === "tirage");
  return { id: `CV-${n}`, nom, idees: [...g.idees, "COUV-N05"], cadres: [photo4e, ...premiere], decor, dos: g.dos, ...(dos === "tirage" ? { filetTeinte: true as const } : {}) };
};
export const GABARITS_COUVERTURE_DOS_PLEIN: readonly GabaritCouvertureTeinte[] = [
  dosPlein("CV-06", 29, "Le passe-partout, photo pleine au dos", "pleine"),
  dosPlein("CV-06", 30, "Le passe-partout, grand tirage au dos", "tirage"),
  dosPlein("CV-07", 31, "L'encadrée sur aplat, photo pleine au dos", "pleine"),
  dosPlein("CV-07", 32, "L'encadrée sur aplat, grand tirage au dos sur l'aplat", "tirage"),
  dosPlein("CV-05", 33, "Le tirage et sa bande, photo pleine au dos", "pleine"),
  dosPlein("CV-05", 34, "Le tirage et sa bande, grand tirage au dos", "tirage"),
  dosPlein("CV-08", 35, "Le titre derrière la photo, photo pleine au dos", "pleine"),
  dosPlein("CV-08", 36, "Le titre derrière la photo, grand tirage au dos sur l'aplat", "tirage"),
];
/** CG-112 : la forme au cadre de titre large d'une forme v3 (CV-17 → CV-22 … CV-21 → CV-26, CV-27 → CV-28), la teinte du filet gardée ;
 *  la même si elle l'est déjà ; null hors des formes v3. */
export function couvertureTitreLong(id: string): string | null {
  const m = /^CV-(\d+)(~[0-9a-f]{6})?$/.exec(id);
  if (!m) return null;
  const n = Number(m[1]);
  const v = n >= 17 && n <= 21 ? n + 5 : n === 27 ? 28 : n >= 22 && n <= 26 || n === 28 ? n : null;
  return v === null ? null : `CV-${v}${m[2] ?? ""}`;
}
/** CG-112 : la forme au titre dans l'AUTRE bande de la photo (ciel ↔ pied), ou null (titre sur le papier, hors v3). */
export function couvertureAutreBande(id: string): string | null {
  const m = /^CV-(\d+)(~[0-9a-f]{6})?$/.exec(id);
  if (!m) return null;
  const paires: Record<number, number> = { 17: 18, 18: 17, 20: 21, 21: 20, 22: 23, 23: 22, 25: 26, 26: 25 };
  const v = paires[Number(m[1])];
  return v ? `CV-${v}${m[2] ?? ""}` : null;
}
/** CG-112 : la forme au titre sur le PAPIER (le tirage devant sous le titre), ou null (déjà sur le papier, hors v3). */
export function couvertureTitrePapier(id: string): string | null {
  const m = /^CV-(\d+)(~[0-9a-f]{6})?$/.exec(id);
  if (!m) return null;
  const paires: Record<number, number> = { 17: 19, 18: 19, 20: 27, 21: 27, 22: 24, 23: 24, 25: 28, 26: 28 };
  const v = paires[Number(m[1])];
  return v ? `CV-${v}${m[2] ?? ""}` : null;
}

/** CG-61 : le gabarit v3 qui remplace un gabarit d'aperçu (CV-12 → CV-17 … CV-16 → CV-21), la teinte du filet gardée ; null sinon. */
export function gabaritCouvertureV3(id: string): string | null {
  const m = /^CV-1([2-6])(~[0-9a-f]{6})?$/.exec(id);
  return m ? `CV-${Number(m[1]) + 15}${m[2] ?? ""}` : null;
}

const PAR_ID = new Map<string, GabaritCouvertureTeinte>([...GABARITS_COUVERTURE, ...GABARITS_COUVERTURE_APERCU, ...GABARITS_COUVERTURE_V3, ...GABARITS_COUVERTURE_LISIBLES, ...GABARITS_COUVERTURE_DOS_PLEIN].map((g) => [g.id, g]));
/** CG-46 : l'id d'un gabarit à filet teinté porte la couleur du filet (`CV-12~8a4b2f`, six chiffres hexadécimaux minuscules). */
const ID_TEINTE = /^(CV-\d+)~([0-9a-f]{6})$/;
const TEINTES = new Map<string, GabaritCouverture>();
export const gabaritCouverture = (id: string): GabaritCouverture | null => {
  const g = PAR_ID.get(id);
  if (g) return g;
  if (id.includes("@")) return gabaritAvecPlace(id);
  const m = ID_TEINTE.exec(id);
  const base = m ? PAR_ID.get(m[1]) : undefined;
  if (!m || !base?.filetTeinte) return null;
  const deja = TEINTES.get(id);
  if (deja) return deja;
  const hex = `#${m[2]}` as CouleurLibre;
  const t: GabaritCouverture = { ...base, id, cadres: base.cadres.map((c): CadreCouverture => (c.role === "photo" && c.bord ? { ...c, couleurBord: hex } : c)) };
  TEINTES.set(id, t);
  return t;
};
/**
 * T-221 (CG-145, réglage `titreSeDeplace`) : la PLACE du mot-titre sur la photo pleine d'une forme v3 (CV-17, CV-18, CV-20, CV-21), portée
 * par l'id sans table, comme la teinte du filet : `<id>@<calage><capitale>[w<largeur>]`, calage `g` (à gauche), `c` (centré), `d` (à
 * droite), la capitale en mm depuis le haut de la page (la ligne de l'année suit, 16,5 mm dessous), la largeur du cadre en mm (106 par
 * défaut, celle de la v3). Le cadre reste dans la zone sûre (`ZONE_SURE_TITRE` du bord). Même ordre de cadres que la forme de base : une
 * couverture passe de l'une à l'autre sans toucher ses affectations. Hors du catalogue proposé.
 */
export const ZONE_SURE_TITRE = 15;
const ID_PLACE = /^(CV-(?:17|18|20|21)(?:~[0-9a-f]{6})?)@([gcd])(\d{2,3})(?:w(\d{2,3}))?$/;
export type PlaceTitre = { calage: "g" | "c" | "d"; cap: number; largeur: number };
const PLACES = new Map<string, GabaritCouverture | null>();
/** La place du titre portée par un id `…@…`, ou null (id sans place, ou place hors de la zone sûre). */
export function placeDuTitre(id: string): (PlaceTitre & { base: string }) | null {
  const m = ID_PLACE.exec(id);
  if (!m) return null;
  const cap = Number(m[3]), largeur = m[4] ? Number(m[4]) : TITRE_V3_L;
  if (largeur < 40 || largeur > PAGE_L - 2 * ZONE_SURE_TITRE || cap - 4 < ZONE_SURE_TITRE || cap + 16.5 + 10 > PAGE_H - ZONE_SURE_TITRE) return null;
  return { base: m[1], calage: m[2] as PlaceTitre["calage"], cap, largeur };
}
/** L'id de la forme `base` (CV-17, 18, 20, 21, teintée ou non) avec le titre à la place `p` ; null hors de ces formes ou de la zone sûre. */
export function couvertureAvecPlace(base: string, p: PlaceTitre): string | null {
  const id = `${base}@${p.calage}${Math.round(p.cap)}${p.largeur === TITRE_V3_L ? "" : `w${Math.round(p.largeur)}`}`;
  return placeDuTitre(id) ? id : null;
}
function gabaritAvecPlace(id: string): GabaritCouverture | null {
  if (PLACES.has(id)) return PLACES.get(id)!;
  const p = placeDuTitre(id), base = p ? gabaritCouverture(p.base) : null;
  let g: GabaritCouverture | null = null;
  if (p && base) {
    const x = p.calage === "g" ? ZONE_SURE_TITRE : p.calage === "d" ? PAGE_L - ZONE_SURE_TITRE - p.largeur : (PAGE_L - p.largeur) / 2;
    const iT = base.cadres.findIndex((c) => c.motTitre && c.face === "premiere");
    const iA = base.cadres.findIndex((c, k) => k > iT && c.face === "premiere" && c.role === "legende");
    if (iT >= 0 && iA >= 0) g = { ...base, id, cadres: base.cadres.map((c, k): CadreCouverture => (k === iT ? { ...c, x, y: p.cap - 4, l: p.largeur, h: 24 } : k === iA ? { ...c, x, y: p.cap + 16.5, l: p.largeur, h: 10 } : c)) };
  }
  PLACES.set(id, g);
  return g;
}
/** CG-46 : l'id du gabarit `id` dont les filets prennent la couleur `hex` (#rrggbb) ; le même id si le gabarit n'a pas de filet teinté. */
export function gabaritAvecFilet(id: string, hex: string): string {
  const base = PAR_ID.get(id.replace(/~[0-9a-f]{6}$/, ""));
  const h = hex.toLowerCase();
  return base?.filetTeinte && /^#[0-9a-f]{6}$/.test(h) ? `${base.id}~${h.slice(1)}` : id;
}
/** Le gabarit d'une couverture neuve : la plus sûre (C-02, une photo à sujet, un titre, une ligne). */
export const GABARIT_COUVERTURE_DEFAUT = "CV-01";

export const cadresPhotoCouverture = (g: GabaritCouverture): CadreCouverture[] => g.cadres.filter((c) => c.role === "photo");
export const cadresTexteCouverture = (g: GabaritCouverture): CadreCouverture[] => g.cadres.filter((c) => c.role !== "photo");

/* ─────────────────────────── Les textes ─────────────────────────── */

const LIBELLE: Record<Exclude<RoleCadre, "photo">, string> = { titre: "Titre", texte: "Texte", legende: "Légende" };
const TAILLE_DEFAUT: Record<Exclude<RoleCadre, "photo">, number> = { titre: 16, texte: 10, legende: 7 };
export const libelleCouverture = (role: RoleCadre): string => (role === "photo" ? "" : LIBELLE[role]);
/** Un texte a-t-il été écrit (autre chose que son libellé) ? */
export const texteSaisi = (t: TexteCadre): boolean => !Object.values(LIBELLE).includes(t.contenu);

export function textesInitiauxCouverture(g: GabaritCouverture): TexteCadre[] {
  return cadresTexteCouverture(g).map((c) => {
    const role = c.role as Exclude<RoleCadre, "photo">;
    return { contenu: LIBELLE[role], taille: c.taille ?? TAILLE_DEFAUT[role], gras: c.gras ?? role === "titre" };
  });
}

export function couvertureNeuve(templateId: string = GABARIT_COUVERTURE_DEFAUT): Couverture {
  const g = gabaritCouverture(templateId) ?? gabaritCouverture(GABARIT_COUVERTURE_DEFAUT)!;
  return { templateId: g.id, photos: cadresPhotoCouverture(g).map(() => ({ photoId: null, recadrage: { zoom: 1, dx: 0, dy: 0 } })), textes: textesInitiauxCouverture(g) };
}

/**
 * Les chasses d'Helvetica Bold (millièmes de corps, fichier AFM d'Adobe), qui sont celles d'Arial Bold, la police du
 * titre dans l'IDML : le harnais les compare à celles de pdf-lib. Une lettre accentuée prend la chasse de sa base ;
 * un signe inconnu compte large (le corps baisse : un mot ne déborde jamais de son cadre).
 */
const CHASSES: Readonly<Record<string, number>> = {
  " ": 278, "!": 333, "'": 238, "’": 278, "&": 722, ",": 278, "-": 333, ".": 278, ":": 333, ";": 333, "?": 611, "·": 278,
  "0": 556, "1": 556, "2": 556, "3": 556, "4": 556, "5": 556, "6": 556, "7": 556, "8": 556, "9": 556,
  A: 722, B: 722, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 556, K: 722, L: 611, M: 833, N: 722, O: 778, P: 667,
  Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
  a: 556, b: 611, c: 556, d: 611, e: 556, f: 333, g: 611, h: 611, i: 278, j: 278, k: 556, l: 278, m: 889, n: 611, o: 611, p: 611,
  q: 611, r: 389, s: 556, t: 333, u: 611, v: 556, w: 778, x: 556, y: 556, z: 500,
  "Œ": 1000, "œ": 944, "Æ": 1000, "æ": 889, "ß": 611,
};
const CHASSE_INCONNUE = 1000;
export const CHASSES_HELVETICA_GRAS = CHASSES;

/** La chasse d'une ligne en corps 1 (em) : Arial Bold sans style, la police de titre du style sinon (voir `mesureMotTitre`). */
export type MesureTitre = (ligne: string) => number;

/** La chasse d'une ligne en corps 1 (em). */
export function largeurEm(ligne: string): number {
  let n = 0;
  for (const ch of ligne.normalize("NFC")) {
    const k = CHASSES[ch] ?? CHASSES[ch.normalize("NFD").replace(/[̀-ͯ]/g, "")] ?? CHASSE_INCONNUE;
    n += k / 1000;
  }
  return n;
}

/**
 * Lot C : sous un style, le mot-titre s'écrit dans la police de TITRE de la paire, avec ses capitales, son approche et la typographie
 * française : sa chasse se mesure sur ce texte-là (`largeurEmPolice`, les fichiers de police), jamais sur Arial Bold. Sans style (ou paire
 * inconnue) : undefined, c'est Arial Bold, comme avant. Le crénage n'est pas mesuré : `REMPLISSAGE` (96 %) garde la marge.
 */
export function mesureMotTitre(style: StyleMagazine | null | undefined): MesureTitre | undefined {
  const ts = style ? texteStyle(style, "titre", 16) : null;
  if (!ts) return undefined;
  return (ligne) => {
    const vu = texteSousStyle(ligne, ts);
    const em = largeurEmPolice(ts.police.id, ts.graisse, vu);
    return (em ?? largeurEm(ligne)) + [...vu].length * ts.approche;
  };
}

/**
 * 03/12 v3 (CG-60) : la chasse d'un mot-titre qui porte SA police (une facette du catalogue, `TexteCadre.police`) : mesurée sur cette
 * police, avec l'approche et les capitales que le texte imprimera (`texteStyleDuTexte`, le chemin même du PDF). Sans police ni forme :
 * undefined, la mesure du style (ou d'Arial Bold) d'avant.
 */
export function mesureDuTexte(style: StyleMagazine | null | undefined, t: Pick<TexteCadre, "forme" | "police">): MesureTitre | undefined {
  if (!t.police && !t.forme) return undefined;
  const ts = texteStyleDuTexte(style ?? null, "titre", 16, undefined, t, { l: 1, h: 1 }, "", false);
  if (!ts) return undefined;
  return (ligne) => {
    const vu = contenuForme(style ? texteTypo(ligne) : ligne, t.forme ?? null, ts.capitales);
    const em = largeurEmPolice(ts.police.id, ts.graisse, vu);
    return (em ?? largeurEm(ligne)) + [...vu].length * ts.approche;
  };
}

/** L'interligne qu'Affinity relit (auto 120 %, D28) et la hauteur qu'une ligne occupe dans son cadre, en corps. */
export const INTERLIGNE_COUVERTURE = 1.2;
const HAUTEUR_LIGNE = 1.25;
/** Le mot remplit 96 % de son cadre : la marge garde le mot sur une ligne malgré l'arrondi d'Affinity. */
const REMPLISSAGE = 0.96;
const CORPS_MIN = 6, CORPS_MAX = 400;

/** Le texte tel qu'il s'imprime : écrit `repeter` fois, une ligne chacune. */
export const contenuImprime = (contenu: string, c: { repeter?: number }): string =>
  c.repeter && c.repeter > 1 && contenu ? Array.from({ length: c.repeter }, () => contenu).join("\n") : contenu;

/**
 * Le corps (pt) qui fait remplir au texte la largeur de son cadre, sans dépasser sa hauteur (ligne la plus longue,
 * toutes les lignes, interligne 120 %). Arrondi au demi-point inférieur.
 */
export function tailleMotTitre(texte: string, cadre: { l: number; h: number }, mesure: MesureTitre = largeurEm): number {
  const lignes = texte.split("\n");
  const em = Math.max(0, ...lignes.map(mesure));
  if (!(em > 0)) return CORPS_MIN;
  const parLargeur = (cadre.l * PT_PAR_MM * REMPLISSAGE) / em;
  const parHauteur = (cadre.h * PT_PAR_MM) / (INTERLIGNE_COUVERTURE * (lignes.length - 1) + HAUTEUR_LIGNE);
  return Math.max(CORPS_MIN, Math.floor(Math.min(parLargeur, parHauteur, CORPS_MAX) * 2) / 2);
}

/** La largeur imprimée (mm) d'un texte en Helvetica Bold à ce corps : sa ligne la plus longue. */
export const largeurImprimee = (texte: string, taille: number, mesure: MesureTitre = largeurEm): number =>
  (Math.max(0, ...texte.split("\n").map(mesure)) * taille) / PT_PAR_MM;

/**
 * Les textes tels qu'ils s'affichent et s'exportent. Un texte non écrit prend `parDefaut` pour le mot-titre (le lieu de
 * la 1re, en capitales) ; sinon il reste vide à l'export (jamais « Titre » imprimé sur une couverture) et l'écran montre
 * son libellé. Le corps d'un mot-titre se recalcule toujours sur ce qui s'affiche. Idempotent.
 */
export type TexteCouverture = TexteCadre & { saisi: boolean; parDefaut: string | null };
export function textesDeCouverture(c: Couverture, lieu: string | null, style?: StyleMagazine | null): TexteCouverture[] {
  const g = gabaritCouverture(c.templateId);
  if (!g) return [];
  const mesure = mesureMotTitre(style);
  const cadres = cadresTexteCouverture(g);
  /* lot R (D2) : le lieu n'est le texte par défaut que du PREMIER mot-titre (comme à l'intérieur : seul le premier titre) ; un second
     mot-titre non écrit (« Les photos entre les mots ») reste vide, donc n'est jamais exporté */
  const premierMotTitre = cadres.findIndex((x) => x.motTitre);
  return c.textes.map((t, i) => {
    const cadre = cadres[i];
    const saisi = texteSaisi(t);
    const parDefaut = cadre?.motTitre && i === premierMotTitre && lieu ? lieu.toLocaleUpperCase("fr-FR") : null;
    if (!cadre) return { ...t, saisi, parDefaut };
    const vu = saisi ? t.contenu : parDefaut ?? t.contenu;
    return { ...t, taille: cadre.motTitre ? tailleMotTitre(contenuImprime(vu, cadre), cadre, mesureDuTexte(style, t) ?? mesure) : t.taille, saisi, parDefaut };
  });
}

/** La couverture prête à exporter : textes non écrits remplis (lieu) ou vidés, corps des mots-titres calculés. Idempotent. */
export function couverturePourExport(c: Couverture, lieu: string | null, style?: StyleMagazine | null): Couverture {
  const textes = textesDeCouverture(c, lieu, style).map(({ saisi, parDefaut, ...t }) => ({ ...t, contenu: saisi ? t.contenu : parDefaut ?? "" }));
  return { ...c, textes };
}

/** La part de la largeur de la 1re couverte par le premier mot-titre de la 1re (P3-11), ou null sans mot-titre écrit. */
export function partDuMotTitre(c: Couverture, lieu: string | null, style?: StyleMagazine | null): number | null {
  const g = gabaritCouverture(c.templateId);
  if (!g) return null;
  const cadres = cadresTexteCouverture(g);
  const textes = textesDeCouverture(c, lieu, style);
  const i = cadres.findIndex((x) => x.motTitre && x.face === "premiere");
  if (i < 0) return null;
  const t = textes[i];
  const vu = t.saisi ? t.contenu : t.parDefaut;
  if (!vu) return null;
  return largeurImprimee(contenuImprime(vu, cadres[i]), t.taille, mesureDuTexte(style, t) ?? mesureMotTitre(style)) / PAGE_L;
}

/* ─────────────────────────── La géométrie résolue ─────────────────────────── */

/** Un cadre de face → repère couverture : seule la face de la 1re se décale, du dos. */
export function cadreEnCouverture<C extends Rect & { face: FacePosee }>(c: C, dosMm: number): C {
  return { ...c, x: c.x + origineFace(c.face, dosMm) };
}

/** Les cadres d'une couverture en repère couverture, dans l'ordre des calques. Gabarit inconnu : aucun. */
export function cadresCouverture(c: Pick<Couverture, "templateId">, dosMm: number): CadreCouverture[] {
  const g = gabaritCouverture(c.templateId);
  return g ? g.cadres.map((x) => cadreEnCouverture(x, dosMm)) : [];
}

/** Les aplats d'une couverture en repère couverture : le dos d'abord (sa couleur), puis ceux des faces. */
export function decorCouverture(c: Pick<Couverture, "templateId">, dosMm: number): Aplat[] {
  const g = gabaritCouverture(c.templateId);
  if (!g) return [];
  return [{ ...rectDos(dosMm), teinte: g.dos }, ...g.decor.map(({ face, ...a }) => ({ ...a, x: a.x + origineFace(face, dosMm) }))];
}

/** La face d'un point x du repère couverture. */
export function faceDe(x: number, dosMm: number): FaceCouverture {
  if (x < PAGE_L) return "quatrieme";
  return x < PAGE_L + dosMm ? "dos" : "premiere";
}

/** Les photos posées sur la couverture, dans l'ordre des cadres (avec répétitions). */
export const idsCouverture = (c: Couverture | undefined | null): string[] =>
  c ? c.photos.flatMap((a) => (a.photoId ? [a.photoId] : [])) : [];

/** Les photos posées sur la 1re. */
export function idsDeLaPremiere(c: Couverture | undefined | null): string[] {
  const g = c ? gabaritCouverture(c.templateId) : null;
  if (!c || !g) return [];
  return cadresPhotoCouverture(g).flatMap((x, i) => (x.face === "premiere" && c.photos[i]?.photoId ? [c.photos[i].photoId as string] : []));
}

/* ─────────────────────────── La zone calme ─────────────────────────── */

const intersection = (a: Rect, b: Rect): number => {
  const l = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return l > 0 && h > 0 ? l * h : 0;
};

/**
 * La part du SUJET (la zone importante lue sur la photo : visages et saillance) que recouvre un mot-titre de la 1re,
 * sur la plus touchée des photos qu'il chevauche. 0 = le titre est sur la zone calme. Sans zone lue : 0 (on ne sait pas).
 */
export function titreSurLeSujet(c: Couverture, photos: ReadonlyMap<string, PhotoRef>): number {
  const g = gabaritCouverture(c.templateId);
  if (!g) return 0;
  const cP = cadresPhotoCouverture(g), cT = cadresTexteCouverture(g);
  let pire = 0;
  cT.forEach((t) => {
    if (!t.motTitre || t.face !== "premiere") return;
    cP.forEach((p, i) => {
      const a = c.photos[i];
      const ph = a?.photoId ? photos.get(a.photoId) : undefined;
      if (p.face !== t.face || !ph?.zone || !intersection(p, t)) return;
      const cg = cadrer(ph, p, a.recadrage);
      const z: Rect = { x: p.x + cg.x + ph.zone.x * cg.l, y: p.y + cg.y + ph.zone.y * cg.h, l: ph.zone.l * cg.l, h: ph.zone.h * cg.h };
      const aire = z.l * z.h;
      if (aire > 0) pire = Math.max(pire, intersection(z, t) / aire);
    });
  });
  return pire;
}

/* ─────────────────────────── Les règles du catalogue, vérifiables ─────────────────────────── */

/** Ce qu'un gabarit de couverture doit tenir (le harnais le rejoue sur tous) : vide = tout tient. */
export function defautsGabarit(g: GabaritCouverture): string[] {
  const err: string[] = [];
  const dansFace = (r: Rect) => r.x >= -F - 1e-9 && r.x + r.l <= PAGE_L + F + 1e-9 && r.y >= -F - 1e-9 && r.y + r.h <= PAGE_H + F + 1e-9;
  if (!g.cadres.some((c) => c.role === "photo" && c.face === "premiere")) err.push("aucune photo sur la 1re");
  const mots = g.cadres.filter((c) => c.motTitre && c.face === "premiere");
  if (!mots.length) err.push("aucun mot-titre sur la 1re");
  if (mots.some((c) => c.l < PART_MOT_TITRE_MIN * PAGE_L)) err.push("mot-titre plus étroit que 60 % de la 1re");
  for (const c of g.cadres) {
    if (!dansFace(c)) err.push(`cadre hors de sa face (${c.face})`);
    /* un cadre qui touche le bord extérieur va jusqu'au fond perdu, jamais à moitié */
    if (c.face === "quatrieme" && c.x < 0 && Math.abs(c.x + F) > 1e-9) err.push("4e : fond perdu partiel");
    if (c.face === "premiere" && c.x + c.l > PAGE_L && Math.abs(c.x + c.l - PAGE_L - F) > 1e-9) err.push("1re : fond perdu partiel");
    if (c.face === "premiere" && c.x < 0) err.push("1re : un cadre passe sur le dos");
    if (c.face === "quatrieme" && c.x + c.l > PAGE_L + 1e-9) err.push("4e : un cadre passe sur le dos");
    if (c.role !== "photo") {
      const m = MARGES.exterieure;
      if (c.x < m - 1e-9 || c.x + c.l > PAGE_L - m + 1e-9 || c.y < m - 1e-9 || c.y + c.h > PAGE_H - m + 1e-9) err.push(`texte hors de la zone sûre (${c.face})`);
      const auDos = c.face === "premiere" ? c.x : PAGE_L - (c.x + c.l);
      if (auDos < COLLAGE_DOS) err.push("texte dans la zone de collage du dos");
    }
  }
  for (const a of g.decor) if (!dansFace(a)) err.push(`aplat hors de sa face (${a.face})`);
  return err;
}

/** Une couverture (forme déjà relue) est-elle COHÉRENTE avec son gabarit ? Le validateur de la sauvegarde s'appuie dessus. */
export function nombresDuGabarit(templateId: string): { photos: number; textes: number } | null {
  const g = gabaritCouverture(templateId);
  return g ? { photos: cadresPhotoCouverture(g).length, textes: cadresTexteCouverture(g).length } : null;
}

/** Le recadrage neutre (un cadre vide, une photo posée). */
export const RECADRAGE_COUVERTURE_NEUTRE: Recadrage = { zoom: 1, dx: 0, dy: 0 };

/* ─────────────────────────── C22 : les couvertures proposées et le modèle du client ─────────────────────────── */

/**
 * C22 (30/11) : combien de couvertures PROPOSÉES le magazine garde au plus, à côté de l'active (`Magazine.couverturesProposees`).
 * Le compositeur en prépare trois en tout (l'active et deux autres) ; la borne de lecture en admet trois.
 */
export const PROPOSITIONS_COUVERTURE_MAX = 3;

/** L'ordre du banc du tunnel (P-19) : les trois gabarits que le compositeur essaie, dans cet ordre, quand le client n'a pas de modèle. */
export const GABARITS_DU_BANC: readonly string[] = ["CV-01", "CV-03", "CV-04"];

/**
 * C22 : le MODÈLE que le client a préféré à la commande (`numeros.modele_couverture`, les ids de `composer/coverModels.ts`) → le gabarit
 * de couverture le plus proche. **LECTURE DE L'ATELIER, À CONFIRMER PAR MATHIAS** (30/11) : rien ici n'a été validé à l'œil. Un modèle
 * inconnu, « aucune » ou vide ne donne rien : la composition garde l'ordre du banc.
 */
export const GABARIT_DU_MODELE: Readonly<Record<string, string>> = {
  aussie: "CV-08",
  "mon-annee": "CV-07",
  sicile: "CV-11",
  "this-night": "CV-08",
  "the-boys": "CV-06",
  lisbonne: "CV-01",
  "cote-azur": "CV-06",
  "aussie-ville": "CV-01",
  "thats-life": "CV-07",
};

/** Le gabarit du modèle du client, ou null (inconnu, « aucune », vide, ou un gabarit qui n'existe pas). */
export function gabaritDuModele(modele: unknown): string | null {
  if (typeof modele !== "string") return null;
  const cle = modele.trim();
  if (!cle || !Object.prototype.hasOwnProperty.call(GABARIT_DU_MODELE, cle)) return null;
  const id = GABARIT_DU_MODELE[cle];
  return gabaritCouverture(id) ? id : null;
}

/** Combien de cadres PHOTO un gabarit porte sur une face. */
export const cadresPhotoSurFace = (g: GabaritCouverture, face: FacePosee): number => cadresPhotoCouverture(g).filter((c) => c.face === face).length;

/** L'ordre dans lequel essayer les gabarits : celui du modèle d'abord (s'il y en a un), puis le banc, sans doublon. */
export function ordreGabaritsProposes(gabaritModele: string | null): string[] {
  return [...new Set([...(gabaritModele && gabaritCouverture(gabaritModele) ? [gabaritModele] : []), ...GABARITS_DU_BANC])];
}

/** La liste n° k de gabarits préférés : l'ordre tourné de k crans, pour que chaque proposition ait une tête différente. */
export function gabaritsTournes(ordre: readonly string[], k: number): string[] {
  const n = ordre.length;
  if (!n) return [];
  const d = ((k % n) + n) % n;
  return [...ordre.slice(d), ...ordre.slice(0, d)];
}

/** Une couverture SANS ce qui appartient au magazine plutôt qu'à elle : les pages et le dos saisis restent sur l'active. */
export function sansReglagesDuMagazine(c: Couverture): Couverture {
  const { pages: _p, dosMm: _d, ...reste } = c;
  void _p; void _d;
  return reste;
}
