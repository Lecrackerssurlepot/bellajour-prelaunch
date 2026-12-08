/**
 * La sauvegarde partagée d'un magazine (MISE-EN-PAGE.md §6, étape 1) : ce que
 * le serveur accepte d'écrire dans `mises_en_page.contenu`, et qui gagne quand
 * deux postes sauvegardent le même magazine.
 *
 * Module PUR : ni React, ni réseau, ni table, ni horloge. Les routes
 * `/api/admin/atelier/mise-en-page/magazines` le lisent ; le harnais aussi.
 *
 * Le contenu vient du NAVIGATEUR : rien n'en est cru. `contenuValide` relit la
 * forme exacte du type `Magazine` (magazine.ts), clé par clé, et refuse toute
 * clé en trop : la base ne garde que ce que l'éditeur sait relire. Un champ
 * ajouté au type `Magazine` doit donc s'ajouter ICI, sinon la sauvegarde le
 * refuse en 400 (c'est voulu : mieux vaut un refus franc qu'une donnée muette).
 */

import { VISEES_MAX, templateParId, type Affectation, type Disposition, type Magazine, type Planche, type TexteCadre } from "./magazine";
import { FLOU_MAX_MM, FLOU_MIN_MM, ZOOM_MAX, ZOOM_MIN } from "./recadrage";
import { controleDoublons } from "./doublons";
import { detourageValide } from "./detourage";
import type { Cadre } from "./types";
import { ROLES_COULEUR } from "./nuancier";
import { styleValide } from "./style";
import { PAGES_MAX_SAISIE, PROPOSITIONS_COUVERTURE_MAX, dosSaisiValide, nombresDuGabarit, type Couverture } from "./couverture";
import { bandesValides, couleurLibreValide, fondValide } from "./couleursLibres";
import { motifsValides } from "./motifsFond";
import { coupesValides } from "./fondsRegles";
import { formeValide, policeTexteValide } from "./formeTexte";
import { SORTES_FAIT } from "./types";

/* ─────────────────────────── la migration, vue du code ─────────────────────────── */

/** Le fichier que Mathias applique. Écrit ici pour que les routes et les écrans le nomment. */
export const MIGRATION_MISES_EN_PAGE = "supabase/migrations/20261027_mises_en_page.sql";
/** Le code d'erreur que rendent les routes quand la table manque (503). */
export const ERREUR_MISES_EN_PAGE_ABSENTE = "migration_mises_en_page_absente";
export const MESSAGE_MISES_EN_PAGE_ABSENTE =
  "La mise à jour de la base pour la sauvegarde partagée n'est pas encore appliquée (20261027_mises_en_page.sql) : rien n'a été enregistré.";

/* ─────────────────────────── les valeurs admises ─────────────────────────── */

export const SOURCES_MEP = ["particulier", "edition", "libre"] as const;
export type SourceMep = (typeof SOURCES_MEP)[number];
export const ETATS_MEP = ["en_cours", "archive"] as const;
export type EtatMep = (typeof ETATS_MEP)[number];

export const estSourceMep = (v: unknown): v is SourceMep => typeof v === "string" && (SOURCES_MEP as readonly string[]).includes(v);
export const estEtatMep = (v: unknown): v is EtatMep => typeof v === "string" && (ETATS_MEP as readonly string[]).includes(v);

/**
 * Borne TECHNIQUE du contenu sérialisé (octets UTF-8 du JSON), pas un chiffre
 * métier. Pourquoi 2 Mo :
 * — une affectation pèse environ 100 octets (un id de photo et trois nombres) ;
 *   un magazine de 100 planches à 12 photos, textes compris, reste sous
 *   200 Ko : la borne laisse un facteur 10 de marge ;
 * — Vercel refuse tout corps de requête au-delà de 4,5 Mo : la borne reste
 *   franchement dessous, titre et enveloppe compris (`TAILLE_MAX_CORPS`) ;
 * — un jsonb de cette taille se relit encore sans peser sur une sauvegarde
 *   automatique répétée toutes les quelques secondes.
 * Au-delà, c'est une donnée qui n'a rien à faire là (une image en base64
 * collée dans un texte, par exemple), et la route rend 413.
 */
export const TAILLE_MAX_CONTENU = 2 * 1024 * 1024;
/** Le corps entier d'une requête : le contenu, plus 64 Ko pour le titre, la version et l'enveloppe JSON. */
export const TAILLE_MAX_CORPS = TAILLE_MAX_CONTENU + 64 * 1024;
/** Un titre de magazine : borne technique (une ligne d'écran), pas une règle éditoriale. */
export const TITRE_MAX = 300;
/** Un identifiant (planche, photo, magazine) : un uuid fait 36 caractères ; 200 laisse les ids locaux d'une création libre. */
const ID_MAX = 200;

/** Le poids réel du contenu tel qu'il serait écrit : octets UTF-8 de son JSON. `Infinity` s'il ne se sérialise pas. */
export function tailleContenu(x: unknown): number {
  try {
    const s = JSON.stringify(x);
    return typeof s === "string" ? new TextEncoder().encode(s).length : Infinity;
  } catch {
    return Infinity;
  }
}

/** Un titre propre (rogné, non vide, borné), ou null. */
export function titreValide(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 && t.length <= TITRE_MAX ? t : null;
}

/* ─────────────────────────── la forme du magazine ─────────────────────────── */

type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
/** Exactement ces clés, ni plus ni moins. */
const clesExactes = (o: Objet, cles: readonly string[]): boolean => {
  const k = Object.keys(o);
  return k.length === cles.length && cles.every((c) => Object.prototype.hasOwnProperty.call(o, c));
};
const estId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= ID_MAX;
const estFini = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const estDate = (v: unknown): v is string => typeof v === "string" && v.length <= 64 && !Number.isNaN(Date.parse(v));

/* Les mêmes bornes que `recadrer` et `cadrer` : zoom dans [1, 8], décalages finis. Habillage (01/12 soir) : `quart` (1, 2 ou 3), `miroir`
   (seulement `true`) et `flou` (mm, de FLOU_MIN_MM à FLOU_MAX_MM), facultatifs, jamais `undefined` : un recadrage d'avant se relit tel quel. */
const CLES_FACULTATIVES_RECADRAGE: readonly CleFacultative[] = [
  { cle: "quart", valide: (v) => v === 1 || v === 2 || v === 3 },
  { cle: "miroir", valide: (v) => v === true },
  { cle: "flou", valide: (v) => estFini(v) && v >= FLOU_MIN_MM && v <= FLOU_MAX_MM },
];
const recadrageValide = (r: unknown): boolean =>
  estObjet(r) && clesAdmises(r, ["zoom", "dx", "dy"], CLES_FACULTATIVES_RECADRAGE) && estFini(r.zoom) && r.zoom >= ZOOM_MIN && r.zoom <= ZOOM_MAX && estFini(r.dx) && estFini(r.dy);

/** L'hésitation (lot 3) : facultative, jamais sur un cadre vide, jamais la photo de devant elle-même. */
function hesitationValide(h: unknown, devant: string): boolean {
  if (!estObjet(h)) return false;
  const tranchee = Object.prototype.hasOwnProperty.call(h, "tranchee");
  if (!clesExactes(h, tranchee ? ["photoId", "recadrage", "tranchee"] : ["photoId", "recadrage"])) return false;
  if (tranchee && h.tranchee !== true) return false;
  return estId(h.photoId) && h.photoId !== devant && recadrageValide(h.recadrage);
}

function affectationValide(v: unknown): v is Affectation {
  if (!estObjet(v)) return false;
  const hes = Object.prototype.hasOwnProperty.call(v, "hesitation");
  /* habillage (01/12 soir) : `doublon`, seulement `true`, jamais sur un cadre vide ni avec une hésitation (D2, doublons.ts) */
  const dbl = Object.prototype.hasOwnProperty.call(v, "doublon");
  /* détourage (01/12 nuit) : le masque d'une photo posée (detourage.ts), jamais sur un cadre vide ; il doit se relire (PNG gris dans les bornes) */
  const det = Object.prototype.hasOwnProperty.call(v, "detourage");
  if (!clesExactes(v, ["photoId", "recadrage", ...(hes ? ["hesitation"] : []), ...(dbl ? ["doublon"] : []), ...(det ? ["detourage"] : [])])) return false;
  if (v.photoId !== null && !estId(v.photoId)) return false;
  if (hes && (v.photoId === null || !hesitationValide(v.hesitation, v.photoId))) return false;
  if (dbl && (v.doublon !== true || v.photoId === null || hes)) return false;
  if (det && (v.photoId === null || !detourageValide(v.detourage))) return false;
  return recadrageValide(v.recadrage);
}

/** Habillage (01/12 soir) : le contour d'un texte, épaisseur bornée (`CONTOUR_TEXTE_MAX_MM`), une couleur libre, `reserve` seulement `true`. */
export const CONTOUR_TEXTE_MAX_MM = 3;
function contourValide(v: unknown): boolean {
  if (!estObjet(v) || !clesAdmises(v, ["mm", "couleur"], [{ cle: "reserve", valide: (x) => x === true }])) return false;
  return estFini(v.mm) && v.mm > 0 && v.mm <= CONTOUR_TEXTE_MAX_MM && couleurLibreValide(v.couleur);
}

/**
 * Lot G (14/11) : les clés FACULTATIVES d'un texte, sur le modèle de `CLES_FACULTATIVES` (même relecture : `clesAdmises`). `couleur`
 * = la couleur choisie pour ce texte, un rôle du nuancier ou `#rrggbb` minuscule (`couleurLibreValide`), rien d'autre ; elle vaut
 * pour les textes de l'intérieur ET de la couverture.
 */
/* 02/12 : la forme (formeTexte.ts, relue exactement : bornes, pas, jamais neutre) et la police d'un texte (une facette du catalogue fermé) */
const CLES_FACULTATIVES_TEXTE: readonly CleFacultative[] = [
  { cle: "couleur", valide: couleurLibreValide }, { cle: "contour", valide: contourValide }, { cle: "forme", valide: formeValide }, { cle: "police", valide: policeTexteValide },
];

function texteValide(v: unknown): v is TexteCadre {
  if (!estObjet(v) || !clesAdmises(v, ["contenu", "taille", "gras"], CLES_FACULTATIVES_TEXTE)) return false;
  return typeof v.contenu === "string" && estFini(v.taille) && v.taille > 0 && typeof v.gras === "boolean";
}

/** Lot 4 : le nombre de cadres retouchés d'une disposition, borne technique (bien au-delà des 12 photos et de leurs textes). */
const CADRES_MAX = 40;
const ROLES = ["photo", "titre", "texte", "legende"];
/* lot Signatures (16/11) : `geant`, `fait`, `ombre` suivent un cadre retouché ou enregistré (sinon la sauvegarde serait refusée, 400) */
/* habillage (01/12 soir) : `couleurBord`, la couleur du bord d'une photo (un rôle ou un hexa) */
const CLES_CADRE = ["x", "y", "l", "h", "role", "orientation", "taille", "gras", "rotation", "groupe", "bord", "rayon", "couleur", "geant", "fait", "ombre", "couleurBord"];

/** Un cadre retouché (lot 4) : la forme de `Cadre` (types.ts), mesures finies et positives, rien d'autre. */
export function cadreValide(v: unknown): boolean {
  if (!estObjet(v)) return false;
  if (!Object.keys(v).every((k) => CLES_CADRE.includes(k))) return false;
  if (!estFini(v.x) || !estFini(v.y) || !estFini(v.l) || !estFini(v.h) || v.l <= 0 || v.h <= 0) return false;
  if (Math.abs(v.x) > 2000 || Math.abs(v.y) > 2000 || v.l > 2000 || v.h > 2000) return false;
  if (typeof v.role !== "string" || !ROLES.includes(v.role)) return false;
  if (v.orientation !== undefined && !["P", "L", "C"].includes(v.orientation as string)) return false;
  for (const k of ["taille", "rotation", "bord", "rayon"]) if (v[k] !== undefined && !estFini(v[k])) return false;
  if (v.gras !== undefined && typeof v.gras !== "boolean") return false;
  if (v.groupe !== undefined && !estId(v.groupe)) return false;
  if (v.couleur !== undefined && v.couleur !== "blanc" && !(ROLES_COULEUR as readonly unknown[]).includes(v.couleur)) return false;
  if (v.geant !== undefined && (v.geant !== true || v.role === "photo")) return false;
  if (v.fait !== undefined && (v.role === "photo" || !(SORTES_FAIT as readonly unknown[]).includes(v.fait))) return false;
  if (v.ombre !== undefined && (v.ombre !== true || v.role !== "photo")) return false;
  if (v.couleurBord !== undefined && (v.role !== "photo" || !couleurLibreValide(v.couleurBord))) return false;
  return true;
}

/**
 * Une disposition : un template CONNU (les ids sont stables, CLAUDE.md), de la
 * portée attendue (double sur une planche double, page sur une page), une
 * affectation par cadre photo et un texte par cadre texte, dans l'ordre.
 * Lot 4 : avec des cadres RETOUCHÉS (`cadres`), ce sont eux qui comptent, et le
 * gabarit peut être inconnu du serveur (enregistré par l'atelier, ou `libre`).
 * `miroir` n'existe que sur une double, et seulement à `true`.
 */
function dispositionValide(v: unknown, portee: "page" | "double"): v is Disposition {
  if (!estObjet(v)) return false;
  const aCadres = Object.prototype.hasOwnProperty.call(v, "cadres");
  const aMiroir = Object.prototype.hasOwnProperty.call(v, "miroir");
  if (!clesExactes(v, ["templateId", "photos", "textes", ...(aCadres ? ["cadres"] : []), ...(aMiroir ? ["miroir"] : [])])) return false;
  if (!estId(v.templateId)) return false;
  if (aMiroir && (v.miroir !== true || portee !== "double")) return false;
  let cadres: { role: string }[];
  if (aCadres) {
    if (!Array.isArray(v.cadres) || v.cadres.length > CADRES_MAX || !v.cadres.every(cadreValide)) return false;
    cadres = v.cadres as { role: string }[];
  } else {
    const t = templateParId(v.templateId);
    if (!t || t.portee !== portee) return false;
    cadres = t.cadres;
  }
  if (!Array.isArray(v.photos) || !Array.isArray(v.textes)) return false;
  const nbPhotos = cadres.filter((c) => c.role === "photo").length;
  const nbTextes = cadres.length - nbPhotos;
  if (!(v.photos.length === nbPhotos && v.textes.length === nbTextes && v.photos.every(affectationValide) && v.textes.every(texteValide))) return false;
  /* habillage (01/12 soir) : les doublons voulus et les fenêtres tiennent D1 à D3 (doublons.ts) */
  return controleDoublons(v.photos as Affectation[], (cadres as Cadre[]).filter((c) => c.role === "photo"), aCadres) === null;
}

/**
 * La planche d'index 0 est une page droite seule : mode pages, jamais de page gauche (magazine.ts). Lot E : la DERNIÈRE planche
 * d'un magazine qui porte `derniere` est une page gauche seule : mode pages, jamais de page droite.
 */
function plancheValide(v: unknown, indexPlanche: number, derniere: boolean): v is Planche {
  /* lot G : le fond de la planche, facultatif ; la première page n'a pas de fond gauche, la dernière pas de fond droit */
  const seul = indexPlanche === 0 ? "droite" : derniere ? "gauche" : null;
  const facultatives: readonly CleFacultative[] = [{ cle: "fond", valide: (f) => fondValide(f, seul) }, { cle: "motif", valide: (f) => motifsValides(f, seul) }, { cle: "coupe", valide: (f) => coupesValides(f, seul) }, { cle: "bande", valide: (f) => bandesValides(f, seul) }];
  if (!estObjet(v) || !clesAdmises(v, ["id", "mode", "double", "gauche", "droite"], facultatives)) return false;
  if (!estId(v.id)) return false;
  const ouNul = (d: unknown, portee: "page" | "double") => d === null || dispositionValide(d, portee);
  if (v.mode === "double") {
    return indexPlanche !== 0 && !derniere && v.gauche === null && v.droite === null && ouNul(v.double, "double");
  }
  if (v.mode === "pages") {
    if (v.double !== null) return false;
    if (indexPlanche === 0 && v.gauche !== null) return false;
    if (derniere && v.droite !== null) return false;
    return ouNul(v.gauche, "page") && ouNul(v.droite, "page");
  }
  return false;
}

/**
 * Le contenu reçu a-t-il EXACTEMENT la forme d'un `Magazine` ? Planches non
 * vides aux ids uniques, dispositions conformes à leur template, recadrages
 * dans les bornes de `recadrer`, textes en chaînes. Ne borne PAS la taille :
 * `tailleContenu` le fait, avant (la route refuse en 413 sans relire la forme).
 */
/** Les étiquettes du tri (05/11) : `couverture`, `double` et `pleine`, facultatives, jamais vides, sans doublon, seulement sur des gardées ou des ✦. */
function etiquettesValides(v: unknown, gardees: ReadonlySet<string>): boolean {
  if (!estObjet(v)) return false;
  const cles = (["couverture", "double", "pleine"] as const).filter((k) => k in v);
  if (!cles.length || !clesExactes(v, cles)) return false;
  return cles.every((k) => {
    const l = v[k];
    return Array.isArray(l) && l.length > 0 && l.every((id) => estId(id) && gardees.has(id)) && new Set(l).size === l.length;
  });
}

/** Le tri : deux listes d'ids sans doublon ni recouvrement, et un objectif de photos (entier de 1 à `VISEES_MAX`) ou null. */
function triValide(v: unknown): boolean {
  if (!estObjet(v)) return false;
  /* coupsDeCoeur et reserve sont facultatifs, mais jamais vides quand ils sont écrits */
  const facultatives = (["coupsDeCoeur", "reserve"] as const).filter((k) => k in v);
  if (!clesExactes(v, ["choisies", "ecartees", "visees", ...facultatives, ...("etiquettes" in v ? ["etiquettes"] : [])])) return false;
  const listes = [v.choisies, v.ecartees, ...facultatives.map((k) => v[k])];
  if (!listes.every((l) => Array.isArray(l) && l.every(estId))) return false;
  if (facultatives.some((k) => (v[k] as unknown[]).length === 0)) return false;
  const n = listes.reduce((s: number, l) => s + (l as unknown[]).length, 0);
  if (new Set(listes.flat()).size !== n) return false;
  if ("etiquettes" in v && !etiquettesValides(v.etiquettes, new Set([...(v.choisies as string[]), ...((v.coupsDeCoeur as string[] | undefined) ?? [])]))) return false;
  const { visees } = v;
  return visees === null || (Number.isInteger(visees) && (visees as number) >= 1 && (visees as number) <= VISEES_MAX);
}

/**
 * La couverture (lot B, 12/11) : un gabarit de couverture CONNU (`CV-…`, ids stables), une affectation par cadre photo et
 * un texte par cadre texte de ce gabarit, dans l'ordre ; `pages` (saisie quand le projet ne connaît pas ses pages) est
 * facultatif, jamais `undefined`, un entier de 2 à `PAGES_MAX_SAISIE` (borne technique : le dos, lui, se refuse hors
 * de 24 à 60 pages paires, à l'écran). Lot E : `dosMm`, la largeur du dos saisie à la main, est facultatif aussi (jamais `undefined`) :
 * un nombre fini au centième de mm entre `DOS_SAISI_MIN_MM` et `DOS_SAISI_MAX_MM` (couverture.ts), rien d'autre.
 */
function couvertureValide(v: unknown): boolean {
  if (!estObjet(v)) return false;
  const aPages = Object.prototype.hasOwnProperty.call(v, "pages");
  const aDos = Object.prototype.hasOwnProperty.call(v, "dosMm");
  if (!clesExactes(v, ["templateId", "photos", "textes", ...(aPages ? ["pages"] : []), ...(aDos ? ["dosMm"] : [])])) return false;
  if (aDos && !dosSaisiValide(v.dosMm)) return false;
  if (!estId(v.templateId)) return false;
  const n = nombresDuGabarit(v.templateId);
  if (!n || !Array.isArray(v.photos) || !Array.isArray(v.textes)) return false;
  if (v.photos.length !== n.photos || v.textes.length !== n.textes) return false;
  if (aPages && !(Number.isInteger(v.pages) && (v.pages as number) >= 2 && (v.pages as number) <= PAGES_MAX_SAISIE)) return false;
  /* habillage (01/12 soir) : aucun doublon voulu sur la couverture (D1 : la règle « pas de photo de couverture répétée » ne bouge pas) */
  /* détourage (01/12 nuit) : pas encore sur la couverture (ni son écran ni ses exports ne le dessinent) : refusé plutôt que perdu */
  return v.photos.every((a) => affectationValide(a) && a.doublon === undefined && a.detourage === undefined) && v.textes.every(texteValide);
}

/* ─────────────────────────── C22 : les couvertures proposées ─────────────────────────── */

/** Égalité de valeur (clés dans n'importe quel ordre), pour reconnaître une proposition qui serait l'active ou une autre proposition. */
function memeValeur(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => memeValeur(x, b[i]));
  const oa = a as Record<string, unknown>, ob = b as Record<string, unknown>;
  const ka = Object.keys(oa), kb = Object.keys(ob);
  return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(ob, k) && memeValeur(oa[k], ob[k]));
}

/**
 * C22 : une couverture PROPOSÉE se relit comme l'active (`couvertureValide`), SANS pages ni dos saisis (ils appartiennent au magazine,
 * donc à l'active) et sans une photo posée deux fois.
 */
export function propositionCouvertureValide(v: unknown): v is Couverture {
  if (!couvertureValide(v) || !estObjet(v)) return false;
  if (Object.prototype.hasOwnProperty.call(v, "pages") || Object.prototype.hasOwnProperty.call(v, "dosMm")) return false;
  const ids = (v.photos as Affectation[]).flatMap((a) => (a.photoId ? [a.photoId] : []));
  return new Set(ids).size === ids.length;
}

/**
 * C22 : les couvertures proposées TELLES QU'ON LES LIT, la seule porte de lecture de `Magazine.couverturesProposees` : une proposition
 * qui ne se relit pas, qui est l'active, ou qui répète une proposition précédente est ÉCARTÉE (jamais le magazine refusé) ; au plus
 * `PROPOSITIONS_COUVERTURE_MAX`. Les gestes (gestesCouverture.ts) comptent leurs index dans CETTE liste, et l'écran la montre.
 */
export function couverturesProposeesDe(m: Pick<Magazine, "couverture" | "couverturesProposees">): Couverture[] {
  const brutes: unknown = m.couverturesProposees;
  if (!Array.isArray(brutes)) return [];
  const out: Couverture[] = [];
  for (const c of brutes) {
    if (out.length >= PROPOSITIONS_COUVERTURE_MAX) break;
    if (!propositionCouvertureValide(c)) continue;
    if (m.couverture && memeValeur(c, m.couverture)) continue;
    if (out.some((x) => memeValeur(x, c))) continue;
    out.push(c);
  }
  return out;
}

/** C22 : le magazine dont les propositions sont celles qu'on lit (`couverturesProposeesDe`) ; le MÊME objet quand rien n'est écarté. */
export function avecPropositionsLues(m: Magazine): Magazine {
  if (m.couverturesProposees === undefined) return m;
  const lues = couverturesProposeesDe(m);
  if (Array.isArray(m.couverturesProposees) && lues.length === m.couverturesProposees.length && lues.every((c, i) => c === m.couverturesProposees![i])) return m;
  const { couverturesProposees: _, ...reste } = m;
  void _;
  return lues.length ? { ...reste, couverturesProposees: lues } : reste;
}

/** Un validateur de clé facultative : relit la VALEUR de la clé (jamais son absence : une clé absente n'est pas relue). */
export type CleFacultative = { cle: string; valide: (v: unknown) => boolean };

/**
 * Les clés de `x` sont EXACTEMENT celles de `base`, plus celles des `facultatives` qui sont PRÉSENTES, et chaque
 * facultative présente porte une valeur que son validateur accepte. Une clé présente à `undefined` ou à `null` est
 * présente : son validateur la juge (et la refuse). Toute clé hors liste est refusée. Les facultatives se combinent
 * librement. Exportée pour le harnais, qui la rejoue sur une liste de son cru.
 */
export function clesAdmises(x: Record<string, unknown>, base: readonly string[], facultatives: readonly CleFacultative[]): boolean {
  const presentes = facultatives.filter((c) => Object.prototype.hasOwnProperty.call(x, c.cle));
  return clesExactes(x, [...base, ...presentes.map((c) => c.cle)]) && presentes.every((c) => c.valide(x[c.cle]));
}

/**
 * Les clés FACULTATIVES du `Magazine` (lot 0, 12/11) : la liste NOMMÉE de tout ce qu'un magazine peut porter en plus des
 * clés de base. Une clé n'est acceptée que si elle est PRÉSENTE avec une valeur que son validateur accepte : `{ ...m, tri:
 * undefined }` est refusé (la clé existe, sa valeur n'est rien), comme toute clé qui n'est pas dans cette liste. Les clés
 * se combinent librement (base, base + tri, base + style + couverture…) : plus de jeu de clés écrit en dur.
 *
 * ── Ajouter une clé facultative au Magazine (les lots « feuille de style » et « couverture ») ──
 *  1. le type : `style?: …` (lot C) et `couverture?: …` (lot B) sont faits ; une nouvelle clé s'ajoute sur `Magazine` (magazine.ts) ;
 *  2. son validateur, pur, écrit ici (modèle : `triValide`) : relire la forme EXACTE (`clesExactes`), les bornes, les ids ;
 *  3. l'ajouter à la liste ci-dessous avec ce validateur ;
 *  4. l'écrire seulement quand elle existe (modèle : `tri.ts`), jamais `style: undefined` ;
 *  5. le harnais : une sauvegarde sans la clé reste valide (celles d'aujourd'hui), la clé valide passe, la clé cassée est refusée ;
 *  6. sens unique : une sauvegarde au nouveau format relue par un déploiement ancien est refusée à l'ouverture
 *     (sauvegardeClient.ts) : déployer AVANT la première sauvegarde, pas de retour arrière.
 * Aucune migration SQL : `contenu` est du jsonb.
 *
 * Lot G (14/11) : le même mécanisme vaut DANS le magazine. Une planche admet la clé facultative `fond` (`fondValide`, couleursLibres.ts :
 * `{ gauche?, droite? }`, au moins un côté, jamais le côté absent d'une page seule) et un texte la clé `couleur`
 * (`CLES_FACULTATIVES_TEXTE`) : un rôle du nuancier ou `#rrggbb` minuscule. Absentes, la sauvegarde est celle d'avant, octet pour
 * octet. Même sens unique : un déploiement d'avant le lot G REFUSE un magazine qui porte un fond ou une couleur de texte.
 */
/** Lot 4 UX : une règle de bord, au moins une clé, chacune à sa forme (celle d'un cadre photo) ; `regles` n'admet que `superposees`. */
function regleBordValide(v: unknown): boolean {
  if (!estObjet(v) || Object.keys(v).length === 0) return false;
  if (!clesAdmises(v, [], [
    { cle: "bord", valide: (x) => estFini(x) && x > 0 }, { cle: "couleurBord", valide: couleurLibreValide },
    { cle: "rayon", valide: (x) => estFini(x) && x > 0 }, { cle: "ombre", valide: (x) => x === true },
  ])) return false;
  return v.couleurBord === undefined || v.bord !== undefined;
}
const reglesValides = (v: unknown): boolean => estObjet(v) && clesAdmises(v, [], [{ cle: "superposees", valide: regleBordValide }]) && Object.keys(v).length > 0;

const CLES_FACULTATIVES: readonly CleFacultative[] = [
  { cle: "tri", valide: triValide },
  /* Lot C (12/11) : la feuille de style, relue EXACTEMENT par `styleValide` (style.ts) : une paire du catalogue, six couleurs #rrggbb. */
  { cle: "style", valide: styleValide },
  /* Lot B (12/11) : la couverture à plat. */
  { cle: "couverture", valide: couvertureValide },
  /* C22 (30/11) : les couvertures PROPOSÉES. Seule la forme « une liste » est exigée ici : une proposition qui ne se relit pas est
     ÉCARTÉE à la lecture (`couverturesProposeesDe`), elle ne fait jamais refuser le magazine (ni la sauvegarde, ni l'ouverture).
     Sens unique : un déploiement d'avant C22 refuse un magazine qui porte cette clé. */
  { cle: "couverturesProposees", valide: (v) => Array.isArray(v) },
  /* Lot E (13/11) : la dernière page. Seule valeur admise : `true` (la dernière planche est une page gauche seule). Les planches ET
     cette clé se relisent ensemble dans `contenuValide` (au moins deux planches, la dernière en page gauche). Absente : l'ancien
     format, lu tel quel ; l'éditeur le complète à l'ouverture (`avecDerniere`, magazine.ts). */
  { cle: "derniere", valide: (v) => v === true },
  /* Lot 4 UX (03/12) : la règle des photos superposées (magazine.ts, `ReglesMagazine`). Sens unique, comme les autres. */
  { cle: "regles", valide: reglesValides },
];
/** Les noms des clés facultatives connues, pour le harnais. */
export const NOMS_CLES_FACULTATIVES: readonly string[] = CLES_FACULTATIVES.map((c) => c.cle);

export function contenuValide(x: unknown): x is Magazine {
  const base = ["version", "id", "titre", "planches", "creeLe", "modifieLe"];
  if (!estObjet(x) || !clesAdmises(x, base, CLES_FACULTATIVES)) return false;
  if (x.version !== 1 || !estId(x.id) || typeof x.titre !== "string") return false;
  if (!estDate(x.creeLe) || !estDate(x.modifieLe)) return false;
  if (!Array.isArray(x.planches) || x.planches.length === 0) return false;
  /* lot E : avec `derniere`, la première et la dernière planche sont deux planches distinctes (au moins deux) */
  const derniere = x.derniere === true;
  if (derniere && x.planches.length < 2) return false;
  const n = x.planches.length;
  if (!x.planches.every((p, i) => plancheValide(p, i, derniere && i === n - 1))) return false;
  const ids = new Set((x.planches as Planche[]).map((p) => p.id));
  return ids.size === x.planches.length;
}

/* ─────────────────────────── le verrou optimiste ─────────────────────────── */

/** Une version de ligne : entier ≥ 1 (la migration part de 1 et ajoute 1 par sauvegarde). */
export const estVersion = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1;

/**
 * Deux postes ont ouvert le même magazine. Une sauvegarde passe seulement si
 * elle part de la version que la base porte encore ; sinon l'autre poste a
 * sauvegardé entre-temps, et l'écran doit le dire au lieu d'écraser son
 * travail (MISE-EN-PAGE.md §6). Une version illisible est un conflit, jamais
 * un passe-droit.
 */
export function issueSauvegarde(versionEnvoyee: unknown, versionEnBase: unknown): "ok" | "conflit" {
  return estVersion(versionEnvoyee) && estVersion(versionEnBase) && versionEnvoyee === versionEnBase ? "ok" : "conflit";
}
