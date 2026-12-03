/**
 * Les ACCORDS du catalogue (02/12) : on ne fabrique plus une palette à partir des photos, on tient un catalogue FERMÉ d'accords beaux par
 * eux-mêmes (157 variantes : un clair, un profond, un accent) et les photos servent à CHOISIR ceux qui vont avec elles, puis à les caler
 * de quelques degrés. Une couleur de l'accord rappelle les photos, les autres les accompagnent sans y être (demande de Mathias du 02/12 :
 * « des couleurs qui iraient bien AVEC, pas forcément prendre des couleurs du magazine »).
 *
 * Sources : les 21 épingles « Couleurs » de Mathias (« pin n »), ses mots (« beige et marron », « bleu foncé et marron »), les accords
 * A-xx de `design-explorations/cycle-0-2026-11-10/regles/couleur.md`, sinon « construit ». Règles E-01 à E-10 et méthode :
 * `docs/moteur/couches/C23-accords-du-catalogue.md`. Portage fidèle du banc Python (`design-explorations/couleurs-2026-12-02/outils/derive.py`),
 * tenu au harnais par un rejeu sur trois lots réels (`scripts/verif-mep-accords.ts`).
 *
 * Ids STABLES (`V001`…) : un magazine ne les garde pas (il garde ses six couleurs), mais l'écran et les leçons les citent. Ne jamais
 * renuméroter ; une variante retirée laisse un trou.
 *
 * Tout hex est du sRGB d'ÉCRAN : rien n'est validé à l'impression sans épreuve (le profil n'est pas lu ici, comme dans nuancier.ts).
 * Module PUR et DÉTERMINISTE : ni React, ni réseau, ni horloge, ni hasard.
 */

import {
  REGLAGES_NUANCIER, contraste, deltaE00, ecartTeinte, estHex, famillesDesPalettes, hexDeLch, lchDeHex,
  type CouleursNuancier, type FamilleTeinte,
} from "./nuancier";

/* ─────────────────────────── le catalogue (données) ─────────────────────────── */

export const CLAIRS = { "blanc": "#ffffff", "ivoire": "#f7f3e6", "lin": "#f0ecdd", "crème": "#f3e9d2", "sable": "#e6d5bb", "grège": "#d8c8b9", "vanille": "#f7e6a9", "beurre": "#ffedad", "pêche": "#f6d8c2", "rose poudré": "#f1d6d3", "bleu poudre": "#bdd7de", "bleu glacé": "#cee7f3", "ciel pâle": "#c6d8ea", "matcha": "#c2d8c4", "écume": "#aad5bf", "sauge pâle": "#d6dcc6", "vert d'eau": "#c1cebd", "lilas pâle": "#ddd4ea", "pervenche": "#b9c7f8", "gris perle": "#e4e3df", "blanc cassé": "#fffef2",
  "rose dragée": "#f6e6e9", "pierre de lune": "#d4cbc4", "lait rosé": "#f5edeb", "platine": "#e5dce1", "lait": "#fff3e6", "avoine": "#ebe1d8",
  "ciel d'été": "#b6e0f8", "matcha vif": "#bad797" } as const;
export const PROFONDS = { "cacao": "#583722", "chocolat": "#3d2722", "raisin": "#441910", "lie-de-vin": "#642226", "betterave": "#67002c", "cerise noire": "#8e1825", "bordeaux": "#571926", "bleu nuit": "#263651", "orage": "#23354d", "oxford": "#12213f", "bleu classique": "#0f2a52", "minuit": "#2a4177", "zaffre": "#0d21a5", "ardoise": "#344b65", "bouteille": "#20392d", "forêt": "#2f4132", "olive noire": "#3c3b2a", "lichen": "#575939", "aubergine": "#3e2439", "charbon": "#222222", "noir": "#181717", "encre": "#2a2623", "rouge profond": "#980418", "bleu marine": "#041861",
  "obsidienne": "#1a090f", "mûre": "#48182e", "nuit violette": "#1c1e4e", "prune sombre": "#470b24", "prune": "#381932", "cacao gris": "#514549", "brun cacao": "#5e443b", "chocolat noir": "#231515", "catawba": "#763b41", "olive brune": "#463c1f",
  "griotte": "#4b0b0c", "sang de bœuf": "#5a0404" } as const;
export const ACCENTS = { "terracotta": "#b5573a", "adobe": "#c75824", "ambre": "#c8842c", "ocre": "#c39b56", "citron": "#d1d067", "olive dorée": "#9c9431", "laiton": "#b39a5c", "camel": "#b98b5e", "tan": "#d6b896", "cuir": "#9a5b34", "rouge cerise": "#b70014", "rouge toscan": "#a91b18", "vermillon": "#d64842", "magenta": "#d93b73", "saumon": "#f77985", "rose ancien": "#e198ac", "rose taupe": "#8a6674", "lavande": "#967bb0", "bleu franc": "#5591d1", "bleu givre": "#8ba3c5", "gris ardoise": "#637992", "sauge": "#879878", "or pâle": "#d8bf7a", "pierre": "#9c9389", "brique": "#882706",
  "rouge vif": "#bb211f", "rose baiser": "#b76e79", "lilas bleu": "#adbae4", "lilas fumé": "#b89da6",
  "vieux rose": "#c68e8d", "kaki": "#9a9474", "bleu-gris": "#95abb8", "rose vif": "#fea8c3" } as const;

export type NomClair = keyof typeof CLAIRS;
export type NomProfond = keyof typeof PROFONDS;
export type NomAccent = keyof typeof ACCENTS;

export const FAMILLES_ACCORDS = { "F01": "Profond chaud et bleu pâle", "F02": "Beige et marron (ton sur ton chaud)", "F03": "Bleu foncé et marron", "F04": "Bleus ton sur ton", "F05": "Vert pâle et sombre", "F06": "Vert et rose ou terre", "F07": "Jaune beurre et sombre", "F08": "Rouges et roses", "F09": "Noir et un accent", "F10": "Neutres (sobre)", "F11": "Lilas et pervenche", "F12": "Soirée (nuit et métal)", "F13": "Prunes et roses pâles" } as const;

export type CodeFamille = keyof typeof FAMILLES_ACCORDS;
export type NiveauAccord = "sobre" | "éditorial" | "affirmé";
export const NIVEAUX_ACCORD: readonly NiveauAccord[] = ["sobre", "éditorial", "affirmé"];

/** [id, famille, clair, profond, accent, source]. L'accent est un nom d'ACCENTS, parfois un clair (ivoire, beurre) ou un profond (cacao). */
const LIGNES: readonly (readonly [string, CodeFamille, NomClair, NomProfond, NomAccent | NomClair | NomProfond, string])[] = [
  ["V001", "F01", "bleu poudre", "cacao", "beurre", "pin 5"],
  ["V002", "F01", "ciel pâle", "chocolat", "rouge cerise", "pin 12"],
  ["V003", "F01", "bleu glacé", "betterave", "rose ancien", "pin 4"],
  ["V004", "F01", "bleu glacé", "noir", "rouge toscan", "pin 16"],
  ["V005", "F01", "ciel pâle", "cerise noire", "beurre", "pin 12"],
  ["V006", "F01", "bleu poudre", "lie-de-vin", "tan", "pin 2, pin 5"],
  ["V007", "F01", "bleu poudre", "raisin", "vanille", "pin 4"],
  ["V008", "F01", "ciel pâle", "cacao", "terracotta", "pin 9"],
  ["V009", "F01", "bleu glacé", "chocolat", "camel", "pin 5, pin 9"],
  ["V010", "F01", "bleu poudre", "bordeaux", "or pâle", "pin 17"],
  ["V011", "F01", "ciel pâle", "rouge profond", "ivoire", "pin 17"],
  ["V012", "F02", "crème", "cacao", "terracotta", "mot de Mathias, A-04"],
  ["V013", "F02", "sable", "chocolat", "camel", "mot de Mathias"],
  ["V014", "F02", "ivoire", "cacao", "cuir", "mot de Mathias"],
  ["V015", "F02", "lin", "chocolat", "laiton", "mot de Mathias"],
  ["V016", "F02", "grège", "raisin", "tan", "pin 9"],
  ["V017", "F02", "pêche", "cacao", "adobe", "pin 14"],
  ["V018", "F02", "crème", "encre", "camel", "A-04"],
  ["V019", "F02", "sable", "cacao", "ocre", "A-06"],
  ["V020", "F02", "ivoire", "lie-de-vin", "tan", "pin 2"],
  ["V021", "F02", "sable", "raisin", "brique", "pin 14"],
  ["V022", "F03", "lin", "bleu nuit", "cuir", "mot de Mathias, pin 2"],
  ["V023", "F03", "crème", "orage", "camel", "mot de Mathias, pin 7"],
  ["V024", "F03", "sable", "bleu nuit", "cacao", "pin 2"],
  ["V025", "F03", "ivoire", "oxford", "adobe", "pin 15"],
  ["V026", "F03", "sable", "bleu classique", "terracotta", "pin 15"],
  ["V027", "F03", "grège", "ardoise", "cacao", "pin 9"],
  ["V028", "F03", "vanille", "minuit", "cuir", "pin 8"],
  ["V029", "F03", "crème", "bleu nuit", "ocre", "A-17"],
  ["V030", "F03", "lin", "oxford", "laiton", "A-18"],
  ["V031", "F03", "ivoire", "ardoise", "tan", "pin 9"],
  ["V032", "F03", "pêche", "bleu nuit", "terracotta", "A-05"],
  ["V033", "F04", "lin", "orage", "bleu givre", "pin 7"],
  ["V034", "F04", "ivoire", "oxford", "gris ardoise", "pin 7"],
  ["V035", "F04", "ciel pâle", "bleu nuit", "bleu franc", "pin 7, pin 8"],
  ["V036", "F04", "bleu glacé", "minuit", "bleu franc", "pin 8"],
  ["V037", "F04", "pervenche", "zaffre", "citron", "pin 10"],
  ["V038", "F04", "gris perle", "ardoise", "bleu givre", "pin 9"],
  ["V039", "F04", "blanc", "bleu classique", "bleu givre", "A-07"],
  ["V040", "F04", "bleu poudre", "orage", "ivoire", "A-03"],
  ["V041", "F05", "matcha", "charbon", "sauge", "pin 3"],
  ["V042", "F05", "vert d'eau", "olive noire", "ocre", "pin 18"],
  ["V043", "F05", "sauge pâle", "forêt", "laiton", "construit"],
  ["V044", "F05", "ivoire", "bouteille", "sauge", "construit"],
  ["V045", "F05", "crème", "forêt", "ocre", "A-16"],
  ["V046", "F05", "écume", "bouteille", "ivoire", "pin 1"],
  ["V047", "F05", "lin", "lichen", "camel", "pin 13"],
  ["V048", "F05", "sauge pâle", "olive noire", "terracotta", "pin 18, pin 19"],
  ["V049", "F05", "matcha", "bouteille", "or pâle", "construit"],
  ["V050", "F06", "écume", "betterave", "magenta", "pin 1"],
  ["V051", "F06", "sauge pâle", "bordeaux", "rose ancien", "pin 19"],
  ["V052", "F06", "rose poudré", "forêt", "sauge", "pin 19"],
  ["V053", "F06", "lilas pâle", "lichen", "lavande", "pin 13"],
  ["V054", "F06", "crème", "lichen", "terracotta", "pin 19"],
  ["V055", "F06", "pêche", "bouteille", "adobe", "construit"],
  ["V056", "F06", "vanille", "forêt", "terracotta", "construit"],
  ["V057", "F06", "rose poudré", "olive noire", "olive dorée", "pin 11"],
  ["V058", "F06", "ivoire", "bouteille", "adobe", "A-16"],
  ["V059", "F06", "sable", "forêt", "brique", "construit"],
  ["V060", "F06", "matcha", "lie-de-vin", "rose ancien", "pin 1, pin 19"],
  ["V061", "F07", "vanille", "aubergine", "rose taupe", "pin 6"],
  ["V062", "F07", "beurre", "chocolat", "rouge cerise", "pin 12"],
  ["V063", "F07", "beurre", "noir", "vermillon", "pin 20"],
  ["V064", "F07", "vanille", "cacao", "terracotta", "pin 6, pin 12"],
  ["V065", "F07", "beurre", "minuit", "rouge toscan", "pin 8"],
  ["V066", "F07", "vanille", "bleu nuit", "bleu givre", "pin 8"],
  ["V067", "F07", "beurre", "cerise noire", "ciel pâle", "pin 12"],
  ["V068", "F07", "vanille", "lie-de-vin", "camel", "pin 4"],
  ["V069", "F07", "vanille", "charbon", "adobe", "construit"],
  ["V070", "F08", "rose poudré", "bordeaux", "vermillon", "pin 21"],
  ["V071", "F08", "pêche", "rouge profond", "saumon", "pin 21"],
  ["V072", "F08", "ivoire", "cerise noire", "rouge cerise", "pin 17"],
  ["V073", "F08", "sable", "bordeaux", "brique", "pin 14"],
  ["V074", "F08", "rose poudré", "betterave", "rose ancien", "pin 4"],
  ["V075", "F08", "crème", "lie-de-vin", "terracotta", "pin 14"],
  ["V076", "F08", "rose poudré", "aubergine", "rose taupe", "pin 6"],
  ["V077", "F08", "lin", "rouge profond", "tan", "pin 16"],
  ["V078", "F08", "pêche", "raisin", "adobe", "pin 14"],
  ["V079", "F09", "blanc", "noir", "rouge toscan", "pin 16, A-10"],
  ["V080", "F09", "ivoire", "charbon", "vermillon", "pin 20, A-10"],
  ["V081", "F09", "blanc", "charbon", "adobe", "A-12"],
  ["V082", "F09", "blanc", "noir", "bleu franc", "A-02"],
  ["V083", "F09", "ivoire", "noir", "citron", "pin 10"],
  ["V084", "F09", "blanc", "charbon", "magenta", "pin 1"],
  ["V085", "F09", "lin", "noir", "laiton", "A-18"],
  ["V086", "F09", "blanc", "noir", "sauge", "A-02"],
  ["V087", "F09", "ivoire", "charbon", "ambre", "A-08"],
  ["V088", "F10", "blanc", "encre", "pierre", "A-01"],
  ["V089", "F10", "ivoire", "encre", "camel", "A-01"],
  ["V090", "F10", "lin", "charbon", "pierre", "A-11"],
  ["V091", "F10", "gris perle", "charbon", "gris ardoise", "A-11"],
  ["V092", "F10", "grège", "encre", "cuir", "pin 9"],
  ["V093", "F10", "ivoire", "charbon", "tan", "A-11"],
  ["V094", "F10", "blanc", "encre", "sauge", "A-01"],
  ["V095", "F10", "gris perle", "ardoise", "pierre", "A-11"],
  ["V096", "F10", "crème", "encre", "laiton", "A-01"],
  ["V097", "F11", "lilas pâle", "aubergine", "lavande", "pin 13"],
  ["V098", "F11", "pervenche", "bleu nuit", "citron", "pin 10"],
  ["V099", "F11", "lilas pâle", "minuit", "or pâle", "construit"],
  ["V100", "F11", "ivoire", "aubergine", "rose taupe", "pin 6"],
  ["V101", "F11", "lilas pâle", "charbon", "lavande", "construit"],
  ["V102", "F11", "pervenche", "oxford", "ivoire", "pin 10"],
  ["V103", "F11", "vanille", "aubergine", "lavande", "pin 6"],
  ["V104", "F12", "ivoire", "oxford", "or pâle", "A-08"],
  ["V105", "F12", "lin", "noir", "or pâle", "A-18"],
  ["V106", "F12", "crème", "bordeaux", "laiton", "A-08"],
  ["V107", "F12", "rose poudré", "noir", "saumon", "pin 21"],
  ["V108", "F12", "ivoire", "aubergine", "or pâle", "A-08"],
  ["V109", "F12", "vert d'eau", "noir", "citron", "pin 18"],
  ["V110", "F12", "beurre", "oxford", "vermillon", "pin 8, pin 20"],
  ["V111", "F12", "ciel pâle", "noir", "bleu franc", "A-02"],
  /* ajouts APRÈS coup : toujours en fin de liste, les ids ne bougent jamais */
  ["V112", "F04", "blanc cassé", "bleu marine", "bleu franc", "couverture de Mathias « Côte d'Azur » (BJ-A09), 02/12"],
  /* 02/12 (soir) : les onze épingles ajoutées par Mathias au tableau « Couleurs » (pin 22 à 32). Toujours en fin de liste. */
  ["V113", "F13", "rose dragée", "obsidienne", "rose baiser", "pin 23"],
  ["V114", "F13", "pierre de lune", "mûre", "lilas fumé", "pin 25"],
  ["V115", "F13", "lait rosé", "mûre", "rose baiser", "pin 26"],
  ["V116", "F13", "lait", "prune", "rose taupe", "pin 30"],
  ["V117", "F13", "lait", "prune", "or pâle", "pin 30"],
  ["V118", "F13", "platine", "chocolat noir", "lilas fumé", "pin 28"],
  ["V119", "F13", "platine", "catawba", "lilas fumé", "pin 28"],
  ["V120", "F13", "pervenche", "prune sombre", "lilas bleu", "pin 29"],
  ["V121", "F13", "ciel pâle", "prune sombre", "rose ancien", "pin 29"],
  ["V122", "F13", "pierre de lune", "obsidienne", "rose baiser", "pin 23, pin 25"],
  ["V123", "F13", "rose dragée", "mûre", "lavande", "pin 23, pin 25"],
  ["V124", "F13", "lilas pâle", "prune", "lilas fumé", "pin 30, pin 28"],
  ["V125", "F11", "pervenche", "nuit violette", "lilas bleu", "pin 27"],
  ["V126", "F11", "lilas pâle", "nuit violette", "or pâle", "pin 27"],
  ["V127", "F11", "ivoire", "nuit violette", "lilas bleu", "pin 27"],
  ["V128", "F08", "crème", "cerise noire", "rouge vif", "pin 24"],
  ["V129", "F08", "ivoire", "chocolat noir", "rouge vif", "pin 24, pin 28"],
  ["V130", "F09", "crème", "noir", "rouge vif", "pin 24"],
  ["V131", "F02", "avoine", "cacao gris", "pierre", "pin 31"],
  ["V132", "F02", "avoine", "cacao gris", "rose taupe", "pin 31"],
  ["V133", "F02", "vanille", "brun cacao", "camel", "pin 32"],
  ["V134", "F02", "avoine", "brun cacao", "tan", "pin 31, pin 32"],
  ["V135", "F02", "lait", "brun cacao", "terracotta", "pin 32"],
  ["V136", "F06", "rose poudré", "olive brune", "rose ancien", "pin 22"],
  ["V137", "F06", "rose dragée", "olive brune", "olive dorée", "pin 22"],
  /* 03/12 : les dix-huit épingles de MOTIFS ajoutées au tableau « Couleurs » (pin 33 à 50). */
  ["V138", "F08", "crème", "lie-de-vin", "adobe", "pin 33"],
  ["V139", "F08", "rose poudré", "lie-de-vin", "adobe", "pin 33"],
  ["V140", "F08", "crème", "sang de bœuf", "rouge toscan", "pin 35"],
  ["V141", "F08", "rose dragée", "betterave", "rose vif", "pin 36"],
  ["V142", "F08", "rose poudré", "bordeaux", "citron", "pin 39"],
  ["V143", "F06", "rose poudré", "olive noire", "kaki", "pin 34"],
  ["V144", "F06", "crème", "sang de bœuf", "kaki", "pin 42"],
  ["V145", "F06", "rose poudré", "sang de bœuf", "olive dorée", "pin 44"],
  ["V146", "F06", "matcha vif", "betterave", "vieux rose", "pin 50"],
  ["V147", "F07", "vanille", "lie-de-vin", "vieux rose", "pin 37"],
  ["V148", "F02", "lait", "raisin", "camel", "pin 38"],
  ["V149", "F02", "sable", "raisin", "pierre", "pin 47"],
  ["V150", "F01", "bleu poudre", "bordeaux", "bleu-gris", "pin 40"],
  ["V151", "F01", "rose poudré", "griotte", "gris ardoise", "pin 41"],
  ["V152", "F01", "ciel pâle", "chocolat", "bleu-gris", "pin 43"],
  ["V153", "F01", "ciel pâle", "sang de bœuf", "rose vif", "pin 44"],
  ["V154", "F01", "bleu glacé", "cacao", "camel", "pin 45"],
  ["V155", "F01", "ciel d'été", "cerise noire", "beurre", "pin 46"],
  ["V156", "F01", "ciel pâle", "griotte", "avoine", "pin 48"],
  ["V157", "F01", "ciel pâle", "bordeaux", "bleu givre", "pin 49"],
];

export type Variante = {
  id: string; famille: CodeFamille; nom: string;
  clair: { nom: string; hex: string }; profond: { nom: string; hex: string }; accent: { nom: string; hex: string };
  /** CALCULÉ sur la saturation (`niveauDe`), jamais déclaré. */
  niveau: NiveauAccord;
  source: string;
  /** Vient d'une épingle ou d'un mot de Mathias. */
  deMathias: boolean;
};

const TOUT: Readonly<Record<string, string>> = { ...CLAIRS, ...PROFONDS, ...ACCENTS };
const majuscule = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Le niveau d'un accord, calculé (E-02, § 5 de la fiche) : SOBRE = un clair neutre ou chaud (C ≤ 13, h 60 à 110), un profond tenu
 * (C ≤ 23), un accent sourd (C ≤ 45) ; AFFIRMÉ = un clair C > 30, ou un profond C > 48, ou un accent C > 62, ou deux surfaces colorées
 * de teintes éloignées ; ÉDITORIAL = le reste. Réglages de départ, à confirmer.
 */
export function niveauDe(clair: string, profond: string, accent: string): NiveauAccord {
  const c = lchDeHex(clair), p = lchDeHex(profond), a = lchDeHex(accent);
  if (c.C > 30 || p.C > 48 || a.C > 62 || (c.C > 20 && p.C > 30 && ecartTeinte(c.h, p.h) > 60)) return "affirmé";
  if ((c.C < 5 || (c.C <= 13 && c.h >= 60 && c.h <= 110)) && p.C <= 23 && a.C <= 45) return "sobre";
  return "éditorial";
}

/** Les 157 variantes du catalogue, dans l'ordre des ids (c'est aussi l'ordre qui départage deux notes égales). */
export const VARIANTES: readonly Variante[] = LIGNES.map(([id, famille, c, p, a, source]): Variante => {
  const clair = CLAIRS[c], profond = PROFONDS[p], accent = TOUT[a];
  return {
    id, famille, nom: `${majuscule(c)}, ${p} et ${a}`,
    clair: { nom: c, hex: clair }, profond: { nom: p, hex: profond }, accent: { nom: a, hex: accent },
    niveau: niveauDe(clair, profond, accent), source, deMathias: source.includes("pin") || source.includes("Mathias"),
  };
});

/* ─────────────────────────── les réglages de départ (tous À CONFIRMER, nommés ici et nulle part ailleurs) ─────────────────────────── */

export const REGLAGES_ACCORDS = {
  /** Une famille des photos compte à partir de 4 % du poids des teintes et de deux photos. */
  FAMILLE_PART_MIN: 0.04, FAMILLE_PHOTOS_MIN: 2,
  /** E-03 : une couleur de l'accord « rappelle » une famille des photos à 15° au plus… */
  RAPPEL_DH: 15,
  /** … après un calage (rotation de teinte) de 12° au plus : clarté et saturation ne bougent pas. */
  CALAGE_MAX: 12,
  /** On ne tourne que la couleur qui rappelle et ses sœurs de teinte (à 30°) : un crème tourné vers un ciel verdit. */
  CALAGE_SOEURS_DH: 30,
  /** C-04 gardé, adouci : le ciel et la mer présumés (h 185 à 295, 15 % des photos) comptent MOITIÉ comme rappel. */
  CIEL_H_MIN: 185, CIEL_H_MAX: 295, CIEL_PART_PHOTOS: 0.15, CIEL_RAPPEL: 0.5,
  /** E-06 : « presque la couleur des photos ». Une SURFACE à 45° au plus d'une famille lourde (18 %), à clarté proche (< 25) ; à moins
   *  de 15°, seulement si la saturation est proche aussi (< 20) : un bleu nuit sourd sous une mer vive tient, un bleu minuit vif non. */
  FAUX_AMI_DH_PRES: 15, FAUX_AMI_DH: 45, FAUX_AMI_PART: 0.18, FAUX_AMI_DL: 25, FAUX_AMI_DC: 20, FAUX_AMI_C_MIN: 12,
  /** E-07 : deux saturées ni voisines ni opposées (entre 35° et 110°), sauf si la couleur de l'accord EST une couleur des photos. */
  HEURT_DH_MIN: 35, HEURT_DH_MAX: 110, HEURT_C_ACCORD: 30, HEURT_C_PHOTO: 35, HEURT_PART: 0.12,
  /** E-04 : à 140° et plus d'une famille qui pèse 15 %, une surface fait ressortir les photos. */
  OPPOSEE_DH: 140, OPPOSEE_PART: 0.15,
  /** E-10 : un lot est « de nuit » quand 40 % de ses photos ont une clarté sous 35 ; son profond est alors à L ≤ 22. */
  SOMBRE_L: 35, SOMBRE_PART: 0.4, SOMBRE_PROFOND_L: 22, CLAIRE_L: 58,
  /** La peau présumée (teinte seule, aucun visage reconnu) pèse à partir de 25 % des couleurs. */
  PEAU_PART: 0.25,
  /** Contrastes : 4,5:1 un texte, 3:1 un titre (nuancier.ts) ; 7:1 un petit texte clair sur fond sombre (PROPOSÉ, à confirmer sur épreuve). */
  TEXTE_INVERSE: 7, ENCRE_PAPIER: 9, PROFOND_L_MAX: 34,
  /** L'ivoire des pages de photos quand l'accord est chaud. */
  PAPIER_IVOIRE: "#fbf8f0",
  /** Deux propositions ont des profonds vraiment différents (critique du DA du 01/12). */
  PROFONDS_DISTINCTS_DE: 10,
  /** Les poids de la note (50 + somme). */
  POIDS: { rappel: 40, opposee: 22, fauxAmi: 35, heurt: 30, mathias: 6, lumiere: 10, peau: 14 },
} as const;
const R = REGLAGES_ACCORDS;

/* ─────────────────────────── la signature du lot ─────────────────────────── */

type FamilleLot = FamilleTeinte & { part: number };
export type SignatureLot = {
  familles: FamilleLot[]; photos: number;
  chaud: number; froid: number; vert: number; peau: number; sombre: number;
  lumiere: "sombre" | "moyenne" | "claire";
  dominante: "chaude" | "froide" | "verte" | "mêlée";
};

const estPeau = (L: number, C: number, h: number): boolean => h >= 35 && h <= 70 && C >= 12 && C <= 38 && L >= 40 && L <= 80;
const mediane = (v: readonly number[]): number => {
  if (!v.length) return 50;
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** La clarté L (0 à 100) d'un gris moyen 0 à 255 (`Mesure.lumi.moyenne`) : approximation dite (une moyenne, pas une médiane). */
export const clarteDeGris = (gris: number): number => lchDeHex(`#${Math.max(0, Math.min(255, Math.round(gris))).toString(16).padStart(2, "0").repeat(3)}`).L;

/**
 * Ce que le lot est (§ 2 de la fiche). `clartes` = la clarté L de chaque photo, dans l'ordre des palettes (facultative : sans elle, la
 * clarté de la couleur la plus présente de la palette). Aucun visage n'est reconnu : la « peau » est une présomption sur la teinte.
 */
export function signatureDuLot(palettes: readonly (readonly string[])[], clartes?: readonly (number | null | undefined)[]): SignatureLot {
  const idx = palettes.map((p, i) => (p.some(estHex) ? i : -1)).filter((i) => i >= 0);
  const valides = idx.map((i) => palettes[i]);
  const brutes = famillesDesPalettes(valides);
  const total = brutes.reduce((s, f) => s + f.score, 0) || 1;
  const familles = brutes.map((f): FamilleLot => ({ ...f, part: f.score / total }));
  let peau = 0, tot = 0;
  for (const p of valides) p.slice(0, 5).forEach((hex, rang) => {
    if (!estHex(hex)) return;
    const w = REGLAGES_NUANCIER.POIDS_RANG[Math.min(rang, REGLAGES_NUANCIER.POIDS_RANG.length - 1)], c = lchDeHex(hex);
    tot += w; if (estPeau(c.L, c.C, c.h)) peau += w;
  });
  const Ls = idx.map((i) => { const v = clartes?.[i]; return typeof v === "number" && Number.isFinite(v) ? v : lchDeHex(palettes[i].find(estHex)!).L; });
  const part = (ok: (h: number) => boolean): number => familles.filter((f) => ok(f.h)).reduce((s, f) => s + f.part, 0);
  const chaud = part((h) => h < 110 || h >= 330), froid = part((h) => h >= 185 && h <= 300), vert = part((h) => h >= 110 && h < 185);
  const sombre = Ls.length ? Ls.filter((L) => L < R.SOMBRE_L).length / Ls.length : 0;
  return {
    familles, photos: valides.length, chaud, froid, vert, peau: tot ? peau / tot : 0, sombre,
    lumiere: sombre >= R.SOMBRE_PART ? "sombre" : mediane(Ls) >= R.CLAIRE_L ? "claire" : "moyenne",
    dominante: chaud >= 0.55 ? "chaude" : froid >= 0.5 ? "froide" : vert >= 0.4 ? "verte" : "mêlée",
  };
}

/* ─────────────────────────── la note d'une variante, et son calage ─────────────────────────── */

const ecartSigne = (de: number, vers: number): number => ((((vers - de + 180) % 360) + 360) % 360) - 180;

/** Tourne la teinte sans changer la clarté ni la saturation. Un neutre ne tourne pas ; un jaune clair ne passe jamais 100° (il verdit). */
function tourner(hex: string, d: number): string {
  const c = lchDeHex(hex);
  if (c.C < 6) return hex;
  let n = (((c.h + d) % 360) + 360) % 360;
  if (c.h >= 80 && c.h <= 100 && c.L > 70) n = Math.min(n, 100);
  return hexDeLch(c.L, c.C, n);
}

type Trois = { clair: string; profond: string; accent: string };
const CLES = ["clair", "profond", "accent"] as const;

export type NoteAccord = {
  note: number;
  /** La rotation de teinte appliquée (degrés, −12 à +12). */
  rotation: number;
  /** Les trois couleurs une fois calées sur les photos. */
  calees: Trois;
  /** La couleur de l'accord qui rappelle les photos, et la famille rappelée. */
  rappel: { cle: (typeof CLES)[number]; photos: number; hex: string } | null;
  /** L'accent reprend un détail franc (un objet). */
  detail: { photos: number } | null;
  opposee: number;
  /** E-06 et E-07 : une variante qui a l'un des deux n'est jamais proposée. */
  fauxAmi: boolean; heurt: boolean;
};

export function noterVariante(v: Variante, sig: SignatureLot): NoteAccord {
  const P = R.POIDS;
  const fams = sig.familles.filter((f) => f.part >= R.FAMILLE_PART_MIN && f.photos >= R.FAMILLE_PHOTOS_MIN)
    .map((f) => ({ ...f, rappel: f.part * (f.h >= R.CIEL_H_MIN && f.h <= R.CIEL_H_MAX && f.photos >= R.CIEL_PART_PHOTOS * sig.photos ? R.CIEL_RAPPEL : 1) }));
  const cols: Trois = { clair: v.clair.hex, profond: v.profond.hex, accent: v.accent.hex };

  /* 1. le rappel : la couleur de l'accord la plus proche d'une famille des photos, et la rotation qui la fait tomber juste */
  let meilleur: { val: number; cle: (typeof CLES)[number]; d: number } | null = null;
  for (const cle of CLES) {
    const c = lchDeHex(cols[cle]);
    if (c.C < 10) continue;
    for (const f of fams) {
      const d = ecartSigne(c.h, f.h);
      if (Math.abs(d) > R.RAPPEL_DH + R.CALAGE_MAX) continue;
      const val = f.rappel * (cle === "accent" ? 0.8 : 1) * Math.exp(-((d / 25) ** 2));
      if (!meilleur || val > meilleur.val) meilleur = { val, cle, d };
    }
  }
  const rotation = meilleur ? Math.max(-R.CALAGE_MAX, Math.min(R.CALAGE_MAX, meilleur.d)) : 0;
  const href = meilleur ? lchDeHex(cols[meilleur.cle]).h : 0;
  const cale = (hex: string): string => (meilleur && ecartTeinte(lchDeHex(hex).h, href) <= R.CALAGE_SOEURS_DH ? tourner(hex, rotation) : hex);
  const calees: Trois = { clair: cale(cols.clair), profond: cale(cols.profond), accent: cale(cols.accent) };

  /* après calage : chaque couleur de l'accord qui retombe sur une famille des photos compte ; l'accent peut reprendre un DÉTAIL franc, même rare */
  let rappelNote = 0;
  let rappel: (NoteAccord["rappel"] & { part: number }) | null = null;
  let detail: NoteAccord["detail"] = null;
  for (const cle of CLES) {
    const c = lchDeHex(calees[cle]);
    if (c.C < 10) continue;
    let best: (typeof fams)[number] | null = null, bestVal = -1;
    for (const f of fams) { const val = f.rappel * Math.exp(-((ecartTeinte(c.h, f.h) / 10) ** 2)); if (val > bestVal) { bestVal = val; best = f; } }
    if (best && ecartTeinte(c.h, best.h) <= R.RAPPEL_DH) {
      rappelNote += (cle === "accent" ? 0.7 : 1) * Math.min(1, best.rappel / 0.25) * Math.exp(-((ecartTeinte(c.h, best.h) / 14) ** 2));
      if (!rappel || best.part > rappel.part) rappel = { cle, photos: best.photos, hex: best.rep.hex, part: best.part };
    }
    if (cle === "accent") {
      let det: FamilleLot | null = null;
      for (const f of sig.familles) if (f.photos >= 2 && f.rep.lch.C >= 40 && ecartTeinte(c.h, f.h) <= R.RAPPEL_DH && (!det || f.rep.lch.C > det.rep.lch.C)) det = f;
      if (det) { detail = { photos: det.photos }; rappelNote += 0.5; }
    }
  }
  rappelNote = Math.min(1.6, rappelNote);

  /* 2. l'opposée (E-04), le faux ami (E-06), le heurt (E-07) */
  let opposee = 0, faux = 0, heurt = 0;
  for (const cle of CLES) {
    const c = lchDeHex(calees[cle]);
    if (c.C < 10) continue;
    const chezElle = sig.familles.some((f) => ecartTeinte(c.h, f.h) <= R.RAPPEL_DH && f.rep.lch.C >= 35 && f.photos >= 2);
    for (const f of fams) {
      const d = ecartTeinte(c.h, f.h), fl = f.rep.lch;
      if (d >= R.OPPOSEE_DH && f.part >= R.OPPOSEE_PART && cle !== "accent") opposee = Math.max(opposee, Math.min(1, f.part / 0.35));
      if (d <= R.FAUX_AMI_DH && f.part >= R.FAUX_AMI_PART && cle !== "accent" && Math.abs(c.L - fl.L) < R.FAUX_AMI_DL && c.C >= R.FAUX_AMI_C_MIN
        && (d > R.FAUX_AMI_DH_PRES || Math.abs(c.C - fl.C) < R.FAUX_AMI_DC)) faux = Math.max(faux, Math.min(1, f.part / 0.35));
      if (d > R.HEURT_DH_MIN && d < R.HEURT_DH_MAX && !chezElle && c.C >= R.HEURT_C_ACCORD && fl.C >= R.HEURT_C_PHOTO && f.part >= R.HEURT_PART) heurt = Math.max(heurt, Math.min(1, f.part / 0.3));
    }
  }

  /* 3. la lumière du lot et la peau présumée */
  const c = lchDeHex(calees.clair), p = lchDeHex(calees.profond), a = lchDeHex(calees.accent);
  const lumiere = sig.lumiere === "sombre" ? (p.L <= 20 ? 1 : 0.3) + (v.famille === "F12" || v.famille === "F09" ? 1.5 : 0) : sig.lumiere === "claire" ? (c.L >= 88 ? 1 : 0.4) : 0.6;
  let peau = 0;
  if (sig.peau >= R.PEAU_PART) {
    if (c.h >= 95 && c.h <= 135 && c.C > 12) peau -= 1;
    if (a.h >= 15 && a.h <= 55 && a.L >= 55 && a.L <= 80 && a.C >= 25) peau -= 0.6;
    if (c.C <= 12 && (c.h < 110 || c.h > 330)) peau += 0.5;
  }
  const note = 50 + P.rappel * rappelNote + P.opposee * opposee - P.fauxAmi * faux - P.heurt * heurt + P.mathias * (v.deMathias ? 1 : 0) + P.lumiere * lumiere + P.peau * peau;
  return {
    note: Math.round(note * 10) / 10, rotation, calees,
    rappel: rappel ? { cle: rappel.cle, photos: rappel.photos, hex: rappel.hex } : null, detail, opposee, fauxAmi: faux > 0, heurt: heurt > 0,
  };
}

/* ─────────────────────────── des trois couleurs aux rôles ─────────────────────────── */

/** Change SEULEMENT la clarté (pas de 2) jusqu'au contraste demandé sur `fond`. sens −1 assombrit, +1 éclaircit. */
function reglerClarte(hex: string, fond: string, seuil: number, sens: 1 | -1): string {
  const { C, h } = lchDeHex(hex);
  let L = lchDeHex(hex).L, c = hex, n = 0;
  while (contraste(c, fond) < seuil && L > 2 && L < 98 && n < 60) { L += 2 * sens; c = hexDeLch(L, C, h); n++; }
  return c;
}

/** Les rôles d'un accord (§ 5 de la fiche) : le clair et le profond, le papier et l'encre des pages de photos, et l'accent réglé pour chaque fond. */
export type RolesAccord = {
  papier: string; encre: string; clair: string; profond: string; accent: string;
  accentSurClair: string; accentSurProfond: string; accentSurPapier: string;
};
export type ContrastesAccord = { texteNormal: number; texteInverse: number; titreNormal: number; titreInverse: number; encrePapier: number };

export function rolesDeLAccord(calees: Trois): { roles: RolesAccord; contrastes: ContrastesAccord; inversionTient: boolean } {
  const { clair, accent } = calees;
  const c = lchDeHex(clair);
  const profond = reglerClarte(calees.profond, clair, R.TEXTE_INVERSE, -1);
  const papier = c.C < 4 || (c.h > 150 && c.h < 330) ? "#ffffff" : R.PAPIER_IVOIRE;
  const p = lchDeHex(profond);
  const encre = p.C <= 30 ? reglerClarte(profond, papier, R.ENCRE_PAPIER, -1) : hexDeLch(16, 6, p.h);
  const T = REGLAGES_NUANCIER.CONTRASTE_TITRE;
  const roles: RolesAccord = {
    papier, encre, clair, profond, accent,
    accentSurClair: reglerClarte(accent, clair, T, -1), accentSurProfond: reglerClarte(accent, profond, T, 1), accentSurPapier: reglerClarte(accent, papier, T, -1),
  };
  const k = (x: string, y: string): number => Math.round(contraste(x, y) * 10) / 10;
  const contrastes: ContrastesAccord = {
    texteNormal: k(profond, clair), texteInverse: k(clair, profond), titreNormal: k(roles.accentSurClair, clair), titreInverse: k(roles.accentSurProfond, profond), encrePapier: k(encre, papier),
  };
  return { roles, contrastes, inversionTient: contrastes.texteInverse >= R.TEXTE_INVERSE && contrastes.titreInverse >= T && lchDeHex(profond).L <= R.PROFOND_L_MAX };
}

/**
 * Les rôles de l'accord posés sur les SIX rôles du nuancier (les gabarits ne connaissent qu'eux) :
 * - `papier`, `encre` : ceux de l'accord ;
 * - `aplatClair` = le clair (le fond de la pose normale) ;
 * - `aplatSourd` = le PROFOND (le fond de la pose inversée : un texte papier s'y lit à 7:1 ; un ton moyen n'est jamais un fond de texte, E-09) ;
 * - `accent` = l'accent réglé sur le clair (il se lit donc aussi sur le papier, plus clair) ;
 * - `nuit` = le noir teinté du profond (L 11), pour les fonds de soirée.
 * L'accent ÉCLAIRCI pour le fond sombre n'est pas un rôle : il est dans `roles.accentSurProfond`, à poser en couleur libre.
 */
export function nuancierDeLAccord(roles: RolesAccord): CouleursNuancier {
  const p = lchDeHex(roles.profond);
  return { papier: roles.papier, encre: roles.encre, aplatClair: roles.clair, aplatSourd: roles.profond, accent: roles.accentSurClair, nuit: hexDeLch(REGLAGES_NUANCIER.NUIT_L, Math.min(p.C, 8), p.h) };
}

/* ─────────────────────────── la proposition ─────────────────────────── */

export type AccordPropose = Variante & NoteAccord & {
  roles: RolesAccord; contrastes: ContrastesAccord; inversionTient: boolean;
  /** Le nuancier entier (six rôles) une fois l'accord appliqué. */
  couleurs: CouleursNuancier;
  /** Pourquoi, en quelques mots (l'écran l'affiche tel quel). */
  raison: string;
};

function raisonDe(n: NoteAccord): string {
  if (n.rappel) return `Rappelle ${n.rappel.photos} photo${n.rappel.photos > 1 ? "s" : ""}`;
  if (n.detail) return "Reprend un détail";
  if (n.opposee > 0.3) return "Fait ressortir les photos";
  return "Va avec tout";
}

/** Toutes les variantes notées pour ce lot, la mieux notée d'abord (à note égale : l'ordre du catalogue). */
export function accordsNotes(palettes: readonly (readonly string[])[], clartes?: readonly (number | null | undefined)[]): { signature: SignatureLot; accords: AccordPropose[] } {
  const signature = signatureDuLot(palettes, clartes);
  const accords = VARIANTES.map((v, rang) => {
    const n = noterVariante(v, signature), r = rolesDeLAccord(n.calees);
    return { rang, a: { ...v, ...n, ...r, couleurs: nuancierDeLAccord(r.roles), raison: raisonDe(n) } satisfies AccordPropose };
  }).sort((x, y) => y.a.note - x.a.note || x.rang - y.rang).map((x) => x.a);
  return { signature, accords };
}

/**
 * LES TROIS PROPOSITIONS (§ 6 de la fiche). Sans goût connu : une sobre, une éditoriale, une affirmée, chacune la mieux notée de son
 * niveau. Avec le goût du client (questionnaire, plus tard) : trois du même niveau. Jamais deux de la même famille, trois profonds
 * vraiment différents, jamais un faux ami ni un heurt ; un lot de nuit ne reçoit que des profonds vraiment sombres (E-10).
 * Vide quand aucune palette n'est lisible.
 */
export function proposerAccords(palettes: readonly (readonly string[])[], clartes?: readonly (number | null | undefined)[], gout?: NiveauAccord | null): AccordPropose[] {
  if (!palettes.some((p) => p.some(estHex))) return [];
  const { signature, accords } = accordsNotes(palettes, clartes);
  const choix: AccordPropose[] = [];
  for (const niveau of gout ? [gout, gout, gout] : NIVEAUX_ACCORD) {
    const x = accords.find((a) =>
      a.niveau === niveau && !a.fauxAmi && !a.heurt && !choix.includes(a)
      && !(signature.lumiere === "sombre" && lchDeHex(a.roles.profond).L > R.SOMBRE_PROFOND_L)
      && choix.every((y) => y.famille !== a.famille && deltaE00(a.roles.profond, y.roles.profond) > R.PROFONDS_DISTINCTS_DE));
    if (x) choix.push(x);
  }
  return choix;
}

/* ─────────────────────────── la pose sur une page (§ 7 de la fiche) ─────────────────────────── */

export type PoseAccord = "normale" | "inversee" | "papier";
/** Le fond, le texte et la couleur des titres et filets d'une pose. Les mêmes rôles, lus dans l'autre sens : c'est l'inversion (E-08). */
export function poseDeLAccord(roles: RolesAccord, pose: PoseAccord): { fond: string; texte: string; titre: string } {
  if (pose === "inversee") return { fond: roles.profond, texte: roles.clair, titre: roles.accentSurProfond };
  if (pose === "papier") return { fond: roles.papier, texte: roles.encre, titre: roles.accentSurPapier };
  return { fond: roles.clair, texte: roles.profond, titre: roles.accentSurClair };
}

/**
 * La BORDURE d'une photo posée sur un fond de l'accord : la couleur de l'accord (l'accent de cette pose, ou l'autre surface) dont la teinte
 * est à 25° au plus d'une des couleurs de CETTE photo (même la cinquième : un détail) et qui se détache du fond (≥ 1,6:1). Aucune :
 * le papier sur un fond sombre, `null` (pas de bordure) sur un fond clair.
 */
export function bordurePourPhoto(palette: readonly string[], roles: RolesAccord, pose: Exclude<PoseAccord, "papier">): string | null {
  const { fond, texte, titre } = poseDeLAccord(roles, pose);
  let best: { d: number; hex: string } | null = null;
  for (const hex of [titre, texte]) {
    const c = lchDeHex(hex);
    if (c.C < 10 || contraste(hex, fond) < 1.6) continue;
    for (const ph of palette) {
      if (!estHex(ph)) continue;
      const q = lchDeHex(ph), d = ecartTeinte(c.h, q.h);
      if (q.C >= 12 && d <= 25 && (!best || d < best.d)) best = { d, hex };
    }
  }
  return best ? best.hex : pose === "inversee" ? roles.papier : null;
}
