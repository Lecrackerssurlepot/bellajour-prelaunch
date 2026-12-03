/**
 * Les réglages d'écran et les petits outils partagés par tout l'éditeur.
 * Pas des données métier : des seuils de confort (tolérance, dpi, taille de l'historique).
 */

import { MAX_PHOTOS_DOUBLE, MAX_PHOTOS_PAGE } from "../grilles";
import type { Cadre, Portee, RoleCadre, Template } from "../types";
import type { Cible, Disposition, Magazine, Planche, RefCadre, TexteCadre } from "../magazine";
import { cadresPropres, dispositionDe } from "../magazine";
import type { Recadrage } from "../recadrage";
import { dimsDeRecadrage } from "../doublons";
import { ID_COUVERTURE, cadresPhotoCouverture, couvertureNeuve, gabaritCouverture, idsCouverture, type Couverture } from "../couverture";
import type { Filtres } from "./types";

export const PENALITE_REPETITION = 0.25;
export const BONUS_ANNEXE = 0.05;
/**
 * Lot D (12/11) : ce que chaque ORIGINE retranche à la note d'un gabarit, par portée. Les DESSINÉS (enregistrés, annexe,
 * épingles : ce que Mathias a validé) passent devant les GÉNÉRÉS (la grammaire : des centaines par nombre de photos), qui
 * passent devant les grilles de secours. Depuis le lot R (D1) la double a ses générés (deux pages de la grammaire) : même ordre,
 * mêmes écarts que la page (`BONUS_ANNEXE`, l'écart d'avant sur les grilles, reste exporté). Sur une page, un dessiné reste devant tant qu'il perd au plus `AVANCE_DESSINES` de note sur un généré (de l'ordre
 * d'un cadre dont le rapport s'éloigne de 10 % : à fit égal, un dessiné ne se laisse pas noyer par des centaines de
 * découpes) ; un généré reste devant une grille qui va aussi bien (`AVANCE_GENERES`). Un seul endroit pour régler l'ordre.
 */
export const AVANCE_DESSINES = 0.15;
export const AVANCE_GENERES = 0.05;
/**
 * Lot Signatures (16/11, R183) : une SIGNATURE (signatures.ts) passe devant les autres dessinés quand elle convient aux photos
 * (`convientSignature` : ses faits ont une date, sa journée est une seule journée, son miroir deux jours) ; sinon `MALUS_SIGNATURE_HORS`
 * l'envoie derrière : deux points de note, bien plus que toute son avance d'origine et que les coupes d'une planche de neuf vignettes mal
 * proportionnées (≈ 1,6 : une « planche du jour » faite de deux journées ne passe pas devant « Pleine + planche 3 × 3 » parce que ses cases
 * vont mieux aux photos). Elle reste au tiroir et sous R : jamais tuée.
 */
export const AVANCE_SIGNATURES = 0.1;
export const MALUS_SIGNATURE_HORS = 2;
/**
 * 02/12 : une double STYLE (styles.ts : demi-page, bandeau, damier…) ne se propose JAMAIS d'office (Mathias : « des fois, dans des trucs
 * un peu stratégiques »). Elle a l'avance des dessinés, puis `MALUS_STYLE` l'envoie derrière eux : au tiroir et sous R, jamais en tête.
 */
export const MALUS_STYLE = 2;
export const BONUS_ORIGINE: Readonly<Record<Portee, Readonly<Record<Template["origine"], number>>>> = {
  /* lot R (D1) : la double a ses générées (deux pages de la grammaire) : même ordre que la page, mêmes écarts ; `BONUS_ANNEXE` reste l'écart d'avant sur les grilles */
  double: {
    signature: AVANCE_SIGNATURES + AVANCE_DESSINES + AVANCE_GENERES,
    annexe: AVANCE_DESSINES + AVANCE_GENERES, epingle: AVANCE_DESSINES + AVANCE_GENERES, atelier: AVANCE_DESSINES + AVANCE_GENERES,
    style: AVANCE_DESSINES + AVANCE_GENERES, genere: AVANCE_GENERES, grille: 0,
  },
  page: {
    signature: AVANCE_SIGNATURES + AVANCE_DESSINES + AVANCE_GENERES,
    annexe: AVANCE_DESSINES + AVANCE_GENERES, epingle: AVANCE_DESSINES + AVANCE_GENERES, atelier: AVANCE_DESSINES + AVANCE_GENERES,
    style: AVANCE_DESSINES + AVANCE_GENERES, genere: AVANCE_GENERES, grille: 0,
  },
};
/**
 * Lot D : la note d'un GÉNÉRÉ monte de `MALUS_VIDE` × la part de la zone utile qu'il laisse nue (0 à 1). La note ne lit que
 * le rapport photo / cadre : sans cela, trois petites flottantes (une colonne de large) rangent devant une page pleine dès que
 * leurs cases ont le bon rapport, et la première chose qu'on voit en posant des photos est un confetti. Les flottantes, la petite
 * encadrée et les rangées maigres restent au tiroir et sous R, plus loin ; les dessinés (choisis par Mathias) et les grilles
 * (pleines par construction) n'ont pas ce malus.
 */
export const MALUS_VIDE = 0.6;
/**
 * Lot D : un chevauchement (CH) ou une incrustation (IN) est une RUPTURE de la grammaire (R-G-07, R-101) : bonne quand les photos s'y prêtent
 * (un fond calme, un coin sans sujet), ce que la note ne voit pas. Elle ne se propose donc pas d'office : `MALUS_RUPTURE` l'éloigne de la tête
 * du classement, elle reste au tiroir et sous R.
 */
export const MALUS_RUPTURE = 0.25;
/** Lot D : le tiroir des gabarits montre d'abord ce nombre de vignettes ; « Plus » en ajoute `PAS_TIROIR`. Les générés se comptent par centaines. */
export const PLAFOND_TIROIR = 40;
export const PAS_TIROIR = 80;
/** 09/11 : une grande coupe pèse plus que plusieurs petites (perte + POIDS × perte²) : un visage coupé se voit, 5 % de ciel non. */
export const POIDS_GRANDE_COUPE = 3;
/** Lot 2 (B3) : toute la zone importante dans le pli coûte autant qu'une perte totale pesée (1 + 3). */
export const PENALITE_PLI = 4;
export const TOLERANCE_RAPPORT = 1.15;
export const SEUIL_DPI = 200;
/** 09/11 : au-dessus, la photo est imprimée à pleine finesse ; entre les deux, elle est « juste ». */
export const SEUIL_DPI_CONFORT = 300;
export const HISTORIQUE_MAX = 200;

export type RoleTexte = Exclude<RoleCadre, "photo">;
export const LIBELLE: Readonly<Record<RoleTexte, string>> = { titre: "Titre", texte: "Texte", legende: "Légende" };
/** Finitions du 16/11 : le repère d'un cadre GÉANT vide, à l'écran seulement (petit, sur une pastille lisible sur toute photo ; jamais exporté, D2). */
export const REPERE_GEANT = "Mot géant";
export const TAILLE_DEFAUT: Readonly<Record<RoleTexte, number>> = { titre: 16, texte: 10, legende: 7 };
const LIBELLES = new Set<string>(Object.values(LIBELLE));
export const CIBLES: readonly Cible[] = ["gauche", "droite", "double"];

export const FILTRES_DEFAUT: Readonly<Filtres> = Object.freeze({
  recherche: "", statut: "toutes", personnes: [], types: [], coeur: false, orientations: [],
  montrerSignalees: false, masquerUtilisees: false, marque: "toutes", etiquette: "", lecture: "", tri: "date", groupe: "jour", taille: "M",
} satisfies Filtres);

/* ─────────────────────────── Petits outils ─────────────────────────── */

export const neutre = (): Recadrage => ({ zoom: 1, dx: 0, dy: 0 });
/** Neutre : remplissage centré, sans habillage (ni quart de tour, ni miroir, ni flou). */
export const estNeutre = (r: Recadrage): boolean => r.zoom === 1 && r.dx === 0 && r.dy === 0 && r.quart === undefined && r.miroir === undefined && r.flou === undefined;
/** Un texte est « saisi » dès qu'il n'est plus le libellé d'origine. */
export const saisi = (t: TexteCadre): boolean => !LIBELLES.has(t.contenu);
export const porteeDe = (cible: Cible): Portee => (cible === "double" ? "double" : "page");
export const maxDe = (portee: Portee): number => (portee === "page" ? MAX_PHOTOS_PAGE : MAX_PHOTOS_DOUBLE);
export const cadresPhoto = (t: Template): Cadre[] => t.cadres.filter((c) => c.role === "photo");
export const cadresTexte = (t: Template): (Cadre & { role: RoleTexte })[] =>
  t.cadres.filter((c): c is Cadre & { role: RoleTexte } => c.role !== "photo");
export const textesInitiaux = (t: Template): TexteCadre[] => cadresTexte(t).map((c) => ({
  contenu: LIBELLE[c.role], taille: c.taille ?? TAILLE_DEFAUT[c.role], gras: c.gras ?? c.role === "titre",
}));
export const estEntier = (v: unknown): v is number => Number.isInteger(v);
export const borner = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const pluriel = (n: number, s: string, p: string): string => `${n} ${n > 1 ? p : s}`;

/** Égalité profonde (objets, tableaux, Map, NaN) : sert aux « sans effet » et aux invariants. */
export function egal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object" || typeof b !== "object") {
    return typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b);
  }
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map && b instanceof Map) || a.size !== b.size) return false;
    for (const [k, v] of a) if (!b.has(k) || !egal(v, b.get(k))) return false;
    return true;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => egal(x, b[i]));
  const oa = a as Record<string, unknown>, ob = b as Record<string, unknown>;
  const ka = Object.keys(oa), kb = Object.keys(ob);
  return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(ob, k) && egal(oa[k], ob[k]));
}

/* ─────────────────────────── Lecture d'une planche ─────────────────────────── */

export type PhotoLue = { ref: RefCadre; photoId: string | null };

/** L'ordre de lecture : la double, ou gauche puis droite ; un élément par cadre photo. */
export function photosDe(p: Planche): PhotoLue[] {
  const out: PhotoLue[] = [];
  const pousser = (d: Disposition | null, cible: Cible) => {
    if (d) d.photos.forEach((a, index) => out.push({ ref: { plancheId: p.id, cible, index }, photoId: a.photoId }));
  };
  if (p.mode === "double") pousser(p.double, "double");
  else { pousser(p.gauche, "gauche"); pousser(p.droite, "droite"); }
  return out;
}
/** Les photos posées d'une disposition, une fois chacune : un doublon voulu (doublons.ts) n'est pas un usage de plus. */
export const idsDispo = (d: Disposition | null): string[] => (d ? d.photos.flatMap((a) => (a.photoId && a.doublon !== true ? [a.photoId] : [])) : []);
export const idsPlanche = (p: Planche): string[] => (p.mode === "double" ? idsDispo(p.double) : [...idsDispo(p.gauche), ...idsDispo(p.droite)]);
export const indexPlanche = (m: Magazine, id: string): number => m.planches.findIndex((p) => p.id === id);
export const plancheDe = (m: Magazine, id: string): Planche | null => m.planches.find((p) => p.id === id) ?? null;

/** Tous les ids posés du magazine, en multiset (avec répétitions). La couverture compte (lot B), après les planches. */
export function idsMagazine(m: Magazine): string[] {
  const out: string[] = [];
  for (const p of m.planches) for (const d of [p.double, p.gauche, p.droite]) out.push(...idsDispo(d));
  out.push(...idsCouverture(m.couverture));
  return out;
}

/* ─────────────────────────── La couverture (lot B) ─────────────────────────── */

/** Une référence vise-t-elle la couverture (`plancheId` réservé, jamais celui d'une planche) ? */
export const estCouverture = (ref: { plancheId: string } | null | undefined): boolean => !!ref && ref.plancheId === ID_COUVERTURE;
/** La couverture du magazine, sinon une neuve au gabarit par défaut : on la voit et on y écrit avant qu'elle existe, rien
 *  n'est sauvegardé tant qu'aucun geste ne l'a touchée. */
export const couvertureDe = (m: Magazine): Couverture => m.couverture ?? couvertureNeuve();

/** La disposition d'une planche, ou null : jamais d'exception sur un id périmé. */
export const dispositionOuNull = (m: Magazine, ref: RefCadre): Disposition | null => {
  if (!ref || !CIBLES.includes(ref.cible)) return null;
  const p = plancheDe(m, ref.plancheId);
  return p ? dispositionDe(p, ref.cible) : null;
};

/** L'affectation visée par une référence, ou null. */
export function affectation(m: Magazine, ref: RefCadre | null | undefined): Disposition["photos"][number] | null {
  if (!ref || !estEntier(ref.index)) return null;
  if (estCouverture(ref)) return couvertureDe(m).photos[ref.index] ?? null;
  const d = dispositionOuNull(m, ref);
  return d?.photos[ref.index] ?? null;
}
export const aPhoto = (m: Magazine, ref: RefCadre | null | undefined): boolean => !!affectation(m, ref)?.photoId;

export function texteDe(m: Magazine, ref: RefCadre | null | undefined): TexteCadre | null {
  if (!ref || !estEntier(ref.index)) return null;
  if (estCouverture(ref)) return couvertureDe(m).textes[ref.index] ?? null;
  const d = dispositionOuNull(m, ref);
  return d?.textes[ref.index] ?? null;
}

/** Les cadres photo d'une disposition, retouchés s'il y en a (lot 4), repère du gabarit. */
export const cadresPhotoDe = (d: Disposition | null): Cadre[] => (d ? (cadresPropres(d) ?? []).filter((c) => c.role === "photo") : []);
export const cadresTexteDe = (d: Disposition | null): (Cadre & { role: RoleTexte })[] =>
  d ? (cadresPropres(d) ?? []).filter((c): c is Cadre & { role: RoleTexte } => c.role !== "photo") : [];
/** La disposition a-t-elle été retouchée à la main (lot 4) ? */
export const retouchee = (d: Disposition | null): boolean => !!d?.cadres;

/** Mesures {l, h} du cadre photo n° index d'une disposition. */
/** Mesures {l, h} du cadre photo n° index d'une disposition ; dans un groupe de fenêtres (doublons.ts), celles du groupe : c'est sur elles que
 *  le recadrage se borne. */
export function dimsCadre(d: Disposition | null, index: number): { l: number; h: number } | null {
  return dimsDeRecadrage(cadresPhotoDe(d), index);
}

/** Mesures {l, h} du cadre photo visé, planche ou couverture (un cadre de couverture ne dépend pas du dos). */
export function dimsDeRef(m: Magazine, ref: RefCadre): { l: number; h: number } | null {
  if (estCouverture(ref)) {
    const g = gabaritCouverture(couvertureDe(m).templateId);
    const c = g ? cadresPhotoCouverture(g)[ref.index] : undefined;
    return c ? { l: c.l, h: c.h } : null;
  }
  return dimsCadre(dispositionOuNull(m, ref), ref.index);
}
