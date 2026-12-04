/**
 * L'HABILLAGE (01/12 soir) : ce qu'on faisait dans Canva pour les pages qui font vendre, fait ici, dans la même vérité que l'export (D28).
 * - le BORD d'une photo : épaisseur, couleur (un rôle du nuancier ou un hexa), coins arrondis, ombre ; sur un cadre, sur toute la planche
 *   ou sur tout le magazine, en un geste (`habillerPhotos`) ;
 * - l'IMAGE dans son cadre : un quart de tour, le miroir, le flou (`reglerImage`, le recadrage les porte : recadrage.ts) ;
 * - la MÊME photo deux fois, voulue (`doublerPhoto`, doublons.ts) : en grand flouté derrière (« fond »), ou découpée en fenêtres sur une
 *   seule image (« fenetres ») ;
 * - le CONTOUR d'un texte, et le texte en réserve (`contourTexte`).
 * Fonctions PURES, une entrée d'historique chacune (plans.ts), tenues par les invariants (invariants.ts : H1, H2, D1 à D3) et le harnais
 * (scripts/verif-mep-habillage.ts). Aucune interface, aucune horloge.
 */

import { FOND_PERDU, PAGE_H, PAGE_L, PLANCHE_L } from "../geometrie";
import { cadresPropres, coteSeul, dispositionDe, type ContourTexte, type Disposition, type Magazine, type Planche, type RefCadre, type RegleBord, type TexteCadre } from "../magazine";
import { CONTOUR_TEXTE_MAX_MM } from "../sauvegarde";
import { FLOU_MAX_MM, FLOU_MIN_MM, cadrer, flouDe, quartDe, type Recadrage } from "../recadrage";
import { couleurLibreValide, type CouleurLibre } from "../couleursLibres";
import { estDoublon, unionsDesGroupes } from "../doublons";
import type { Cadre } from "../types";
import { avecDispo, issue, recadrerCadre, refPour, remplacerPlanche, retirer, type CatalogueRef } from "./operations";
import { bordDe, detourage as detourageDe, detourageValide, lireMasque, masqueAccorde, type BordDetourage, type Detourage } from "../detourage";
import { CIBLES, affectation, borner, cadresPhotoDe, dispositionOuNull, egal, estCouverture, indexPlanche, plancheDe } from "./outils";
import type { Issue } from "./types";
import { COTE_MIN } from "./libre";
import { facetteDe, normaliserForme, type FormeDuTexte, type PoliceTexte } from "../formeTexte";

/**
 * Les pas et les bornes de l'habillage, À CONFIRMER par Mathias (aucun n'a été mesuré sur un tirage) : ce sont des valeurs de départ, nommées
 * pour qu'un retour se règle ici et nulle part ailleurs.
 */
export const REGLAGES_HABILLAGE = {
  /** Le bord d'une photo, en mm : plafond, et les crans de la barre (0 = sans bord). */
  BORD_MAX_MM: 10,
  CRANS_BORD_MM: [0, 1, 2.5, 5] as readonly number[],
  /** Les coins arrondis, en mm. */
  RAYON_MAX_MM: 20,
  CRANS_RAYON_MM: [0, 3, 8] as readonly number[],
  /** Le flou d'une image, en mm d'écart type sur la page (bornes : FLOU_MIN_MM et FLOU_MAX_MM, recadrage.ts). */
  CRANS_FLOU_MM: [0, 1.5, 4, 8] as readonly number[],
  /** Le flou posé d'office sur une photo doublée en fond. */
  FLOU_FOND_MM: 4,
  /** Les fenêtres : combien au plus, et l'espace entre elles (mm). */
  FENETRES_MAX: 4,
  GOUTTIERE_FENETRES_MM: 4,
  /** Le contour d'un texte, en mm (le plafond est `CONTOUR_TEXTE_MAX_MM`, sauvegarde.ts). */
  CRANS_CONTOUR_MM: [0, 0.3, 0.6, 1.2] as readonly number[],
} as const;

/** La couleur du bord proposée d'abord : le papier (le bord blanc d'avant). */
export const COULEUR_BORD_DEFAUT: CouleurLibre = "papier";

/**
 * Où va un réglage de bord (lot 3 UX, 03/12, « Appliquer à ») : la photo (`cadre`), sa PAGE (`page` : le côté du cadre ; sur une double,
 * toute la double), sa planche (`planche`), tout le magazine (`magazine`), ou les photos SUPERPOSÉES de tout le magazine (`superposees` :
 * celles qui chevauchent une autre photo de leur disposition, hors fenêtres d'un même groupe et hors doublon voulu, `photosSuperposees`).
 */
export type PorteeHabillage = "cadre" | "page" | "planche" | "magazine" | "superposees";
export const PORTEES_HABILLAGE: readonly PorteeHabillage[] = ["cadre", "page", "planche", "magazine", "superposees"];
/** Deux cadres se chevauchent quand leur intersection dépasse ce côté, en mm (un filet de contact n'est pas une superposition). */
export const CHEVAUCHEMENT_MIN_MM = 0.5;
/** Ce qu'un geste change au bord : une clé absente ne change pas ; `null` (ou 0, ou `false`) la retire. */
export type ReglageBord = { bord?: number | null; couleurBord?: CouleurLibre | null; rayon?: number | null; ombre?: boolean };
export type ActionImage = "pivoter" | "retourner" | "flou";
export type ModeDoublon = "fond" | "fenetres";

/* ─────────────────────────── outils ─────────────────────────── */

const reposer = (m: Magazine, plancheId: string, cible: RefCadre["cible"], d: Disposition): Magazine => {
  const i = indexPlanche(m, plancheId);
  return i < 0 ? m : remplacerPlanche(m, i, avecDispo(m.planches[i], cible, d));
};

/** L'index, dans TOUS les cadres, du cadre photo n° k. */
function indexComplet(cadres: readonly Cadre[], k: number): number {
  let n = -1;
  for (let i = 0; i < cadres.length; i++) if (cadres[i].role === "photo" && ++n === k) return i;
  return -1;
}

/**
 * Le cadre visé est-il LIÉ à un autre placement de la même photo (doublon, fenêtre, ou photo d'origine d'un doublon) ? Alors les gestes
 * qui changent SA photo (remplacer, échanger, déplacer ailleurs, hésiter, ajuster au format) ne s'y appliquent pas : on retire le doublon,
 * ou on change la photo d'origine après l'avoir retiré. Le recadrage, le cadre, le calque et l'habillage restent libres.
 */
export function cadreLie(m: Magazine, ref: RefCadre | null | undefined): boolean {
  if (!ref || estCouverture(ref)) return false;
  const d = dispositionOuNull(m, ref);
  const a = d?.photos[ref.index];
  if (!d || !a || !a.photoId) return false;
  if (estDoublon(a) || cadresPhotoDe(d)[ref.index]?.groupe) return true;
  return d.photos.some((x, k) => k !== ref.index && x.photoId === a.photoId && estDoublon(x));
}

/** Le cadre visé est-il une FENÊTRE d'un groupe (doublons.ts) ? Son format vient du groupe : « Ajuster au format » ne s'y applique pas. */
export function estFenetre(m: Magazine, ref: RefCadre | null | undefined): boolean {
  if (!ref || estCouverture(ref)) return false;
  const d = dispositionOuNull(m, ref);
  const g = cadresPhotoDe(d)[ref.index]?.groupe;
  return !!g && unionsDesGroupes(cadresPhotoDe(d)).has(g);
}

/* ─────────────────────────── le bord ─────────────────────────── */

/** Un cadre photo avec ce réglage de bord appliqué (bornes tenues) ; les clés sans valeur sont RETIRÉES, jamais écrites à `undefined`. */
export function bordApplique(c: Cadre, r: ReglageBord): Cadre {
  const H = REGLAGES_HABILLAGE;
  const n: Cadre = { ...c };
  if (r.bord !== undefined) {
    const v = r.bord === null || !Number.isFinite(r.bord) ? 0 : borner(r.bord, 0, H.BORD_MAX_MM);
    if (v > 0) n.bord = v; else delete n.bord;
  }
  if (r.couleurBord !== undefined) {
    if (r.couleurBord !== null && couleurLibreValide(r.couleurBord)) n.couleurBord = r.couleurBord; else delete n.couleurBord;
  }
  if (r.rayon !== undefined) {
    const v = r.rayon === null || !Number.isFinite(r.rayon) ? 0 : borner(r.rayon, 0, H.RAYON_MAX_MM);
    if (v > 0) n.rayon = v; else delete n.rayon;
  }
  if (r.ombre !== undefined) { if (r.ombre) n.ombre = true; else delete n.ombre; }
  /* une couleur de bord sans bord ne sert à rien : elle part avec lui */
  if (!n.bord) delete n.couleurBord;
  return n;
}

/**
 * Les numéros de photo d'une disposition qui en chevauchent une autre (rectangles, repère du gabarit), hors fenêtres d'un même groupe et hors
 * doublon voulu (le fond flouté couvre tout par construction : il n'est pas « superposé »).
 */
export function photosSuperposees(d: Disposition, cible: RefCadre["cible"]): number[] {
  const propres = cadresPropres(d, cible);
  if (!propres) return [];
  const photos = propres.filter((c) => c.role === "photo").map((c, k) => ({ c, k })).filter(({ k }) => d.photos[k]?.doublon !== true);
  const sur = (a: Cadre, b: Cadre) => {
    if (a.groupe && a.groupe === b.groupe) return false;
    const l = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return l > CHEVAUCHEMENT_MIN_MM && h > CHEVAUCHEMENT_MIN_MM;
  };
  return photos.filter(({ c, k }) => photos.some((o) => o.k !== k && sur(c, o.c))).map(({ k }) => k);
}

/** Une disposition dont les cadres photo visés (`ks` : leurs numéros de photo, null = tous) prennent ce bord ; la même si rien ne change. */
function habillerDisposition(d: Disposition, cible: RefCadre["cible"], ks: readonly number[] | null, r: ReglageBord): Disposition {
  const propres = cadresPropres(d, cible);
  if (!propres) return d;
  let k = -1;
  const cadres = propres.map((c) => {
    if (c.role !== "photo") return c;
    k += 1;
    return ks === null || ks.includes(k) ? bordApplique(c, r) : c;
  });
  if (egal(cadres, propres)) return d;
  return { ...d, cadres };
}

/**
 * Le bord d'une photo : celle du cadre visé (`cadre`), toutes celles de sa page (`page`), de sa planche (`planche`), de tout le magazine
 * (`magazine`), ou les photos superposées de tout le magazine (`superposees`). La
 * couverture n'est pas concernée (ses gabarits ont leurs bords). Une disposition qui change devient retouchée (ses cadres sont à elle,
 * comme après « Retoucher le cadre ») : un changement de gabarit lui rend ceux du gabarit.
 */
export function habillerPhotos(m: Magazine, ref: RefCadre, portee: PorteeHabillage, r: ReglageBord): Issue {
  if (!ref || estCouverture(ref) || !CIBLES.includes(ref.cible)) return issue(m, "rien");
  if (!PORTEES_HABILLAGE.includes(portee)) return issue(m, "rien");
  const i0 = indexPlanche(m, ref.plancheId);
  if (i0 < 0) return issue(m, "rien");
  const toutes = portee === "magazine" || portee === "superposees";
  const planches: Planche[] = m.planches.map((p, i) => {
    if (!toutes && i !== i0) return p;
    let q = p;
    for (const cible of CIBLES) {
      const d = dispositionDe(q, cible);
      if (!d || (p.mode === "double") !== (cible === "double")) continue;
      if ((portee === "cadre" || portee === "page") && cible !== ref.cible) continue;
      const ks = portee === "cadre" ? [ref.index] : portee === "superposees" ? photosSuperposees(d, cible) : null;
      if (ks && !ks.length) continue;
      const n = habillerDisposition(d, cible, ks, r);
      if (n !== d) q = avecDispo(q, cible, n);
    }
    return q;
  });
  if (planches.every((p, i) => p === m.planches[i])) return issue(m, "rien");
  return issue({ ...m, planches }, null);
}

/* ─────────────────────────── la règle qui reste (lot 4 UX, 03/12) ─────────────────────────── */

/** Le réglage qu'une règle pose : ses seules clés présentes (une règle « ombre » ne retire pas le bord d'une photo). */
const reglageDeRegle = (r: RegleBord): ReglageBord => ({
  ...(r.bord !== undefined ? { bord: r.bord } : {}), ...(r.couleurBord !== undefined ? { couleurBord: r.couleurBord } : {}),
  ...(r.rayon !== undefined ? { rayon: r.rayon } : {}), ...(r.ombre ? { ombre: true } : {}),
});

/** Une règle tirée d'un réglage de bord (bornes tenues par `bordApplique`) ; null quand il ne reste rien à poser. */
export function regleDuReglage(r: ReglageBord): RegleBord | null {
  const c = bordApplique({ role: "photo", x: 0, y: 0, l: 10, h: 10 } as Cadre, r);
  const regle: RegleBord = {
    ...(c.bord ? { bord: c.bord } : {}), ...(c.bord && c.couleurBord ? { couleurBord: c.couleurBord } : {}),
    ...(c.rayon ? { rayon: c.rayon } : {}), ...(c.ombre ? { ombre: true as const } : {}),
  };
  return Object.keys(regle).length ? regle : null;
}

/**
 * La règle des photos superposées posée sur les planches `seules` (toutes sans liste) : chaque photo qui en chevauche une autre prend la
 * règle (`photosSuperposees`). Sans règle, le magazine même (rien ne change, à l'octet).
 */
export function avecRegles(m: Magazine, seules?: ReadonlySet<string>): Magazine {
  const r = m.regles?.superposees;
  if (!r) return m;
  const reglage = reglageDeRegle(r);
  let change = false;
  const planches = m.planches.map((p) => {
    if (seules && !seules.has(p.id)) return p;
    let q = p;
    for (const cible of CIBLES) {
      const d = dispositionDe(q, cible);
      if (!d || (p.mode === "double") !== (cible === "double")) continue;
      const ks = photosSuperposees(d, cible);
      if (!ks.length) continue;
      const n = habillerDisposition(d, cible, ks, reglage);
      if (n !== d) q = avecDispo(q, cible, n);
    }
    if (q !== p) change = true;
    return q;
  });
  return change ? { ...m, planches } : m;
}

/** Après un geste : la règle sur les seules planches que ce geste a changées (ce qui était déjà réglé ne bouge pas). */
export function avecReglesApres(avant: Magazine, apres: Magazine): Magazine {
  if (!apres.regles?.superposees || apres === avant) return apres;
  const changees = new Set(apres.planches.filter((p) => plancheDe(avant, p.id) !== p).map((p) => p.id));
  return changees.size ? avecRegles(apres, changees) : apres;
}

/** Poser (ou retirer, `null`) la règle des photos superposées : elle est écrite dans le magazine et posée tout de suite partout. */
export function reglerRegle(m: Magazine, regle: RegleBord | null): Issue {
  const { regles, ...reste } = m;
  const autres = { ...(regles ?? {}) };
  delete autres.superposees;
  const suite: Magazine = regle ? { ...reste, regles: { ...autres, superposees: regle } } : Object.keys(autres).length ? { ...reste, regles: autres } : reste;
  if (egal(suite.regles ?? null, m.regles ?? null)) return issue(m, "rien");
  return issue(avecRegles(suite), null);
}

/* ─────────────────────────── l'image dans son cadre ─────────────────────────── */

/** Le cran de flou le plus proche dans les bornes (0 = sans flou). */
export const flouBorne = (mm: number | null | undefined): number =>
  typeof mm !== "number" || !Number.isFinite(mm) || mm < FLOU_MIN_MM ? 0 : Math.min(FLOU_MAX_MM, Math.round(mm * 10) / 10);

/**
 * Tourner l'image d'un quart (horaire), la retourner (miroir), ou la flouter (`flou` en mm, 0 la rend nette). Le recadrage est reborné
 * (`recadrerCadre` : jamais de blanc, la marge du flou tenue) et, pour une fenêtre, posé sur tout le groupe. Tourner recentre l'image.
 */
export function reglerImage(m: Magazine, ref: RefCadre, action: ActionImage, cat: CatalogueRef, flou?: number | null): Issue {
  const a = affectation(m, ref);
  if (!a || !a.photoId || estCouverture(ref)) return issue(m, "rien");
  const r = a.recadrage;
  const base = { zoom: r.zoom, dx: r.dx, dy: r.dy };
  const q = quartDe(r), f = flouDe(r);
  let n: Recadrage;
  if (action === "pivoter") {
    const q2 = (q + 1) % 4;
    n = { zoom: r.zoom, dx: 0, dy: 0, ...(q2 ? { quart: q2 as 1 | 2 | 3 } : {}), ...(r.miroir ? { miroir: true as const } : {}), ...(f ? { flou: f } : {}) };
  } else if (action === "retourner") {
    /* le miroir se lit À L'ÉCRAN (gauche ↔ droite de l'image vue) : sous un quart de tour, F·R^q = R^(−q)·F, donc le quart s'inverse aussi */
    const q2 = (4 - q) % 4;
    n = { ...base, dx: -r.dx, ...(q2 ? { quart: q2 as 1 | 2 | 3 } : {}), ...(r.miroir ? {} : { miroir: true as const }), ...(f ? { flou: f } : {}) };
  } else if (action === "flou") {
    const v = flouBorne(flou);
    n = { ...base, ...(q ? { quart: q } : {}), ...(r.miroir ? { miroir: true as const } : {}), ...(v ? { flou: v } : {}) };
  } else return issue(m, "rien");
  const m2 = recadrerCadre(m, ref, n, cat);
  return issue(m2, m2 === m ? "rien" : null);
}

/* ─────────────────────────── la même photo deux fois ─────────────────────────── */

/** Un nom de groupe neuf dans la disposition (« f1 », « f2 »…). */
function groupeNeuf(cadres: readonly Cadre[]): string {
  const pris = new Set(cadres.map((c) => c.groupe).filter(Boolean));
  let k = 1;
  while (pris.has(`f${k}`)) k++;
  return `f${k}`;
}

/** Le nombre de cadres d'une disposition retouchée, borne technique de la sauvegarde (`CADRES_MAX`). */
const CADRES_MAX = 40;

/**
 * Doubler la photo du cadre visé.
 * - `fond` : un cadre neuf DERRIÈRE tous les autres, qui couvre la page (ou la double) fond perdu compris, la même photo, floutée de
 *   `FLOU_FOND_MM` ; le cadre visé reste devant, net. Le nouveau placement porte `doublon`.
 * - `fenetres` : le cadre visé devient `n` fenêtres (2 à `FENETRES_MAX`) côte à côte le long de son grand côté, séparées de
 *   `GOUTTIERE_FENETRES_MM`, d'un même `groupe` : l'image reste UNE, continue (doublons.ts). La première garde le placement d'origine,
 *   les autres sont des doublons.
 * Refus : cadre vide ou déjà lié, couverture, cadre tourné (fenêtres), fenêtres trop petites (< `COTE_MIN`), trop de cadres.
 */
export function doublerPhoto(m: Magazine, ref: RefCadre, mode: ModeDoublon, cat: CatalogueRef, n = 3): Issue {
  if (!ref || estCouverture(ref) || !CIBLES.includes(ref.cible)) return issue(m, "rien");
  const p = plancheDe(m, ref.plancheId);
  const d = p ? dispositionDe(p, ref.cible) : null;
  const a = d?.photos[ref.index];
  if (!p || !d || !a || !a.photoId || estDoublon(a)) return issue(m, "rien");
  const propres = cadresPropres(d, ref.cible);
  if (!propres) return issue(m, "rien");
  const cadres = propres.map((c) => ({ ...c }));
  const k = indexComplet(cadres, ref.index);
  if (k < 0) return issue(m, "rien");
  const H = REGLAGES_HABILLAGE;
  const ph = refPour(cat, a.photoId);

  if (mode === "fond") {
    if (cadres.length + 1 > CADRES_MAX) return issue(m, "pleine");
    /* la place : la double entière, ou la page (repère du gabarit : page droite, pli exclu), fond perdu compris */
    const rect = ref.cible === "double"
      ? { x: -FOND_PERDU, y: -FOND_PERDU, l: PLANCHE_L + 2 * FOND_PERDU, h: PAGE_H + 2 * FOND_PERDU }
      : { x: 0, y: -FOND_PERDU, l: PAGE_L + FOND_PERDU, h: PAGE_H + 2 * FOND_PERDU };
    const fond: Cadre = { role: "photo", ...rect };
    /* le fond garde l'orientation de la photo de devant (tournée, retournée), floutée */
    const q = quartDe(a.recadrage);
    const rFond: Recadrage = { zoom: 1, dx: 0, dy: 0, ...(q ? { quart: q } : {}), ...(a.recadrage.miroir ? { miroir: true as const } : {}), flou: H.FLOU_FOND_MM };
    const c = cadrer(ph, rect, rFond);
    const photos = [{ photoId: a.photoId, recadrage: { ...rFond, zoom: c.zoom, dx: c.dx, dy: c.dy }, doublon: true as const }, ...d.photos];
    return issue(reposer(m, ref.plancheId, ref.cible, { ...d, photos, cadres: [fond, ...cadres] }), null, {
      actif: { plancheId: ref.plancheId, cible: ref.cible, index: ref.index + 1 },
    });
  }

  if (mode !== "fenetres") return issue(m, "rien");
  const nb = Number.isInteger(n) ? n : 3;
  if (nb < 2 || nb > H.FENETRES_MAX || cadres.length + nb - 1 > CADRES_MAX) return issue(m, "rien");
  const c0 = cadres[k];
  if (c0.groupe || (c0.rotation && c0.rotation % 360 !== 0) || cadreLie(m, ref)) return issue(m, "rien");
  const G = H.GOUTTIERE_FENETRES_MM;
  const enLargeur = c0.l >= c0.h;
  const long = enLargeur ? c0.l : c0.h;
  const pas = (long - (nb - 1) * G) / nb;
  if (pas < COTE_MIN) return issue(m, "rien");
  const groupe = groupeNeuf(cadres);
  const { orientation: _o, ...sans } = c0;
  void _o;
  const fenetres: Cadre[] = Array.from({ length: nb }, (_, j) => (enLargeur
    ? { ...sans, x: c0.x + j * (pas + G), l: pas, groupe }
    : { ...sans, y: c0.y + j * (pas + G), h: pas, groupe }));
  /* le rectangle du groupe est celui du cadre d'origine : le même recadrage montre la même image, coupée par les gouttières */
  const union = unionsDesGroupes(fenetres).get(groupe)!;
  const cg = cadrer(ph, union, a.recadrage);
  const rec: Recadrage = { ...a.recadrage, dx: cg.dx, dy: cg.dy, zoom: cg.zoom };
  const nouvellesCadres = [...cadres.slice(0, k), ...fenetres, ...cadres.slice(k + 1)];
  const photos = [
    ...d.photos.slice(0, ref.index),
    { ...a, recadrage: rec },
    ...Array.from({ length: nb - 1 }, () => ({ photoId: a.photoId, recadrage: rec, doublon: true as const })),
    ...d.photos.slice(ref.index + 1),
  ];
  return issue(reposer(m, ref.plancheId, ref.cible, { ...d, photos, cadres: nouvellesCadres }), null);
}

/* ─────────────────────────── le contour d'un texte ─────────────────────────── */

/** Le contour d'un texte (`ref.index` compte les cadres TEXTE) ; `null` le retire. Il suit le texte d'un gabarit à l'autre, comme sa couleur. */
export function contourTexte(m: Magazine, ref: RefCadre, contour: ContourTexte | null): Issue {
  if (!ref || estCouverture(ref)) return issue(m, "rien");
  const d = dispositionOuNull(m, ref);
  const t = d?.textes[ref.index];
  if (!d || !t) return issue(m, "rien");
  const { contour: avant, ...sans } = t;
  let n: TexteCadre = sans;
  if (contour) {
    const mm = Number.isFinite(contour.mm) ? Math.round(contour.mm * 100) / 100 : 0;
    if (!(mm > 0) || !couleurLibreValide(contour.couleur)) return issue(m, "rien");
    n = { ...sans, contour: { mm: Math.min(mm, CONTOUR_TEXTE_MAX_MM), couleur: contour.couleur, ...(contour.reserve ? { reserve: true as const } : {}) } };
  }
  if (egal(n, t) || (!contour && !avant)) return issue(m, "rien");
  const textes = d.textes.slice();
  textes[ref.index] = n;
  return issue(reposer(m, ref.plancheId, ref.cible, { ...d, textes }), null);
}

/* ─────────────────────────── la forme d'un texte (02/12) ─────────────────────────── */

/** Le plan d'un texte par rapport aux photos qu'il recoupe : derrière (au moins une photo le couvre), devant, ou null (il n'en recoupe aucune). */
export type PlanTexte = "devant" | "derriere";

/**
 * Ce qu'un geste change à un texte (formeTexte.ts) : une clé ABSENTE ne change pas ; `null` retire. `plan` passe le texte sous la plus basse
 * des photos qu'il recoupe (`derriere`) ou au-dessus de la plus haute (`devant`), par l'ordre des calques, sans changer l'ordre des textes.
 */
export type ReglageFormeTexte = { forme?: FormeDuTexte | null; police?: PoliceTexte | null; contour?: ContourTexte | null; plan?: PlanTexte };

/** L'index, dans TOUS les cadres, du cadre texte n° k. */
function indexTexteComplet(cadres: readonly Cadre[], k: number): number {
  let n = -1;
  for (let i = 0; i < cadres.length; i++) if (cadres[i].role !== "photo" && ++n === k) return i;
  return -1;
}

/** Le plan d'un texte (`ref.index` compte les textes) : derrière si une photo qu'il recoupe est au-dessus de lui, devant sinon, null s'il n'en recoupe aucune. */
export function planDuTexte(m: Magazine, ref: RefCadre): PlanTexte | null {
  if (!ref || estCouverture(ref)) return null;
  const d = dispositionOuNull(m, ref);
  const cadres = d ? cadresPropres(d, ref.cible) : null;
  if (!cadres) return null;
  const t = indexTexteComplet(cadres, ref.index);
  if (t < 0) return null;
  const sur = cadres.map((c, i) => (c.role === "photo" && recouvrement(c, cadres[t]) > 0 ? i : -1)).filter((i) => i >= 0);
  if (!sur.length) return null;
  return sur.some((i) => i > t) ? "derriere" : "devant";
}

/** La nouvelle place (dans tous les cadres) du texte n° `t` pour ce plan, ou -1 (rien à faire, ou l'ordre des textes changerait). */
function placePourPlan(cadres: readonly Cadre[], t: number, plan: PlanTexte): number {
  const sur = cadres.map((c, i) => (c.role === "photo" && recouvrement(c, cadres[t]) > 0 ? i : -1)).filter((i) => i >= 0);
  if (!sur.length) return -1;
  /* « derrière » : juste sous la plus basse des photos recoupées ; « devant » : juste sur la plus haute. Déjà à sa place : rien. */
  const v = plan === "derriere" ? Math.min(...sur) : Math.max(...sur);
  if (plan === "derriere" ? v > t : v < t) return -1;
  /* les cadres traversés doivent tous être des photos : l'ordre des textes (donc leurs numéros) ne change jamais */
  const [a, b] = plan === "derriere" ? [v, t - 1] : [t + 1, v];
  for (let i = a; i <= b; i++) if (cadres[i].role !== "photo") return -1;
  return v;
}

/**
 * LA FORME D'UN TEXTE en un geste (une entrée d'historique) : forme, police, contour et plan, ensemble (une DISPOSITION les pose d'un coup,
 * « revenir » les remet d'un coup). Tout est borné et normalisé par formeTexte.ts ; une police hors catalogue, une forme ou un contour
 * illisible : rien. Refus : couverture, texte introuvable, rien ne change. Le contenu du texte n'est jamais touché.
 */
export function formerTexte(m: Magazine, ref: RefCadre, r: ReglageFormeTexte): Issue {
  if (!ref || estCouverture(ref) || !r || typeof r !== "object") return issue(m, "rien");
  const d = dispositionOuNull(m, ref);
  const t = d?.textes[ref.index];
  if (!d || !t) return issue(m, "rien");
  let n: TexteCadre = t;
  if ("forme" in r) {
    const f = r.forme ? normaliserForme(r.forme) : null;
    const { forme: _f, ...sans } = n;
    void _f;
    n = f ? { ...sans, forme: f } : sans;
  }
  if ("police" in r) {
    const { police: _p, ...sans } = n;
    void _p;
    if (r.police && !facetteDe(r.police)) return issue(m, "rien");
    n = r.police ? { ...sans, police: { id: r.police.id, graisse: r.police.graisse } } : sans;
  }
  if ("contour" in r) {
    const { contour: _c, ...sans } = n;
    void _c;
    if (r.contour) {
      const mm = Number.isFinite(r.contour.mm) ? Math.round(r.contour.mm * 100) / 100 : 0;
      if (!(mm > 0) || !couleurLibreValide(r.contour.couleur)) return issue(m, "rien");
      n = { ...sans, contour: { mm: Math.min(mm, CONTOUR_TEXTE_MAX_MM), couleur: r.contour.couleur, ...(r.contour.reserve ? { reserve: true as const } : {}) } };
    } else n = sans;
  }
  let d2: Disposition = d;
  if (!egal(n, t)) {
    const textes = d.textes.slice();
    textes[ref.index] = n;
    d2 = { ...d, textes };
  }
  if (r.plan === "devant" || r.plan === "derriere") {
    const cadres = cadresPropres(d2, ref.cible);
    const k = cadres ? indexTexteComplet(cadres, ref.index) : -1;
    const v = cadres && k >= 0 ? placePourPlan(cadres, k, r.plan) : -1;
    if (cadres && v >= 0) {
      let iP = 0, iT = 0;
      const lignes = cadres.map((c) => (c.role === "photo" ? { c: { ...c }, p: d2.photos[iP++] } : { c: { ...c }, t: d2.textes[iT++] }));
      const [x] = lignes.splice(k, 1);
      lignes.splice(v, 0, x);
      d2 = {
        ...d2, cadres: lignes.map((l) => l.c),
        photos: lignes.flatMap((l) => ("p" in l && l.p ? [l.p] : [])), textes: lignes.flatMap((l) => ("t" in l && l.t ? [l.t] : [])),
      };
    }
  }
  if (d2 === d) return issue(m, "rien");
  return issue(reposer(m, ref.plancheId, ref.cible, d2), null);
}

/** La page ou la double du cadre est-elle une page seule (première, dernière) ? (l'écran règle alors « fond » sur la page) */
export const estPageSeule = (m: Magazine, plancheId: string): boolean => coteSeul(m, indexPlanche(m, plancheId)) !== null;

/* ─────────────────────────── le détourage (01/12 nuit) ─────────────────────────── */

const memeRectangle = (a: Cadre, b: Cadre): boolean =>
  Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.l - b.l) < 1e-6 && Math.abs(a.h - b.h) < 1e-6;

/**
 * Le COUPLE « texte derrière le sujet » d'une disposition, vu depuis le cadre photo n° `k` : deux cadres d'un même groupe, au même
 * rectangle, la même photo ; le FOND (le placement d'origine, la photo entière) et le SUJET (un doublon voulu qui porte le détourage,
 * posé plus haut dans les calques). Les numéros sont ceux des photos (`photos[...]`). null hors d'un couple.
 */
export function coupleDe(d: Disposition | null | undefined, k: number, cible?: RefCadre["cible"]): { fond: number; sujet: number } | null {
  if (!d) return null;
  const cP = (cadresPropres(d, cible) ?? []).filter((c) => c.role === "photo");
  const g = cP[k]?.groupe;
  if (!g) return null;
  const membres = cP.map((c, j) => (c.groupe === g ? j : -1)).filter((j) => j >= 0);
  if (membres.length !== 2) return null;
  const [i, j] = membres;
  if (!memeRectangle(cP[i], cP[j])) return null;
  const a = d.photos[i], b = d.photos[j];
  if (!a?.photoId || a.photoId !== b?.photoId) return null;
  if (!estDoublon(a) && estDoublon(b) && b.detourage) return { fond: i, sujet: j };
  if (!estDoublon(b) && estDoublon(a) && a.detourage) return { fond: j, sujet: i };
  return null;
}

/** Le cadre que vise un geste de détourage depuis `ref` : le sujet d'un couple quand on vise son fond, sinon `ref` lui-même. */
export function cibleDetourage(m: Magazine, ref: RefCadre): RefCadre {
  const c = coupleDe(dispositionOuNull(m, ref), ref.index, ref.cible);
  return c ? { ...ref, index: c.sujet } : ref;
}

/** Une disposition dont le placement n° `k` porte ce détourage (`null` le retire) ; la même si rien ne change. */
function avecDetourageEn(d: Disposition, k: number, det: Detourage | null): Disposition {
  const a = d.photos[k];
  if (!a) return d;
  const { detourage: avant, ...sans } = a;
  if (!det && !avant) return d;
  if (det && avant && det.masque === avant.masque && det.bord === avant.bord) return d;
  const photos = d.photos.slice();
  photos[k] = det ? { ...sans, detourage: det } : sans;
  return { ...d, photos };
}

/**
 * DÉTOURER la photo du cadre visé : poser son masque (`det`, calculé dans le navigateur : `[id]/detourageClient.ts`), changer son bord
 * (le même masque, un autre `bord`), ou RESTAURER la photo entière (`det = null`). Visé depuis le fond d'un couple, le geste s'applique au
 * sujet ; restaurer le sujet d'un couple retire ce sujet (la photo redevient une, entière, le texte reste devant).
 * Refus : couverture, cadre vide, masque illisible ou d'un autre format que la photo (`masqueAccorde`).
 */
export function detourer(m: Magazine, ref: RefCadre, det: Detourage | null, cat: CatalogueRef): Issue {
  if (!ref || estCouverture(ref) || !CIBLES.includes(ref.cible)) return issue(m, "rien");
  const cible = cibleDetourage(m, ref);
  const d = dispositionOuNull(m, cible);
  const a = d?.photos[cible.index];
  if (!d || !a || !a.photoId) return issue(m, "rien");
  if (!det) {
    const cp = coupleDe(d, cible.index, cible.cible);
    if (cp && a.detourage) {
      const r = retirer(m, cible, cat);
      return r.refus ? issue(m, "rien") : issue(r.magazine, null, { actif: { ...cible, index: cp.fond < cp.sujet ? cp.fond : cp.fond - 1 } });
    }
  } else {
    if (!detourageValide(det)) return issue(m, "rien");
    const mq = lireMasque(det.masque);
    if (!mq || !masqueAccorde(mq, refPour(cat, a.photoId))) return issue(m, "rien");
  }
  const n = avecDetourageEn(d, cible.index, det ? detourageDe(det.masque, bordDe(det)) : null);
  return n === d ? issue(m, "rien") : issue(reposer(m, cible.plancheId, cible.cible, n), null);
}

/** Le bord seul d'un détourage déjà posé (net, doux) : le même masque. */
export function bordDuDetourage(m: Magazine, ref: RefCadre, bord: BordDetourage, cat: CatalogueRef): Issue {
  const cible = cibleDetourage(m, ref);
  const a = affectation(m, cible);
  if (!a?.detourage) return issue(m, "rien");
  return detourer(m, cible, detourageDe(a.detourage.masque, bord), cat);
}

/** Le rectangle commun de deux cadres (repère du gabarit), ou null. */
function recouvrement(a: Cadre, b: Cadre): number {
  const l = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return l > 0 && h > 0 ? l * h : 0;
}

/** Ce que le geste « texte derrière le sujet » ferait du texte visé : le poser derrière (`derriere`), le remettre devant (`devant`), ou rien. */
export function texteEtSujet(m: Magazine, ref: RefCadre): "derriere" | "devant" | null {
  if (!ref || estCouverture(ref) || !CIBLES.includes(ref.cible)) return null;
  const d = dispositionOuNull(m, ref);
  const propres = d ? cadresPropres(d, ref.cible) : null;
  if (!d || !propres || !d.textes[ref.index]) return null;
  return planTexteSujet(d, propres, ref.index)?.sens ?? null;
}

type PlanTexteSujet =
  | { sens: "devant"; texte: number; sujet: number; fond: number }
  | { sens: "derriere"; texte: number; photo: number; k: number };

/** `texte` : le n° du cadre texte ; les autres numéros comptent TOUS les cadres (sauf `k`, celui de la photo). */
function planTexteSujet(d: Disposition, cadres: readonly Cadre[], iTexte: number): PlanTexteSujet | null {
  let n = -1, t = -1;
  for (let i = 0; i < cadres.length; i++) if (cadres[i].role !== "photo" && ++n === iTexte) { t = i; break; }
  if (t < 0) return null;
  const ct = cadres[t];
  /* les numéros de photo de chaque cadre */
  const kDe: number[] = [];
  let k = -1;
  for (const c of cadres) kDe.push(c.role === "photo" ? ++k : -1);
  /* déjà derrière : un couple dont le fond est sous le texte et le sujet au-dessus, qui le recouvre */
  for (let s = cadres.length - 1; s > t; s--) {
    if (cadres[s].role !== "photo" || !recouvrement(cadres[s], ct)) continue;
    const cp = coupleDe(d, kDe[s]);
    if (!cp || cp.sujet !== kDe[s]) continue;
    const f = kDe.indexOf(cp.fond);
    if (f >= 0 && f < t) return { sens: "devant", texte: t, sujet: s, fond: f };
  }
  /* le plus haut cadre photo détouré (hors couple, hors fenêtres, non tourné) que le texte recouvre */
  for (let i = cadres.length - 1; i >= 0; i--) {
    const c = cadres[i];
    if (c.role !== "photo" || !recouvrement(c, ct)) continue;
    const a = d.photos[kDe[i]];
    if (!a?.photoId || !a.detourage || estDoublon(a) || c.groupe || (c.rotation && c.rotation % 360 !== 0)) continue;
    return { sens: "derriere", texte: t, photo: i, k: kDe[i] };
  }
  return null;
}

/**
 * « TEXTE DERRIÈRE LE SUJET », en un geste, sur un texte qui recoupe une photo détourée : la photo ENTIÈRE au fond, le texte par-dessus,
 * le SUJET détouré par-dessus le texte. Rien de neuf : un doublon voulu (doublons.ts, D1 à D3) et les calques. La photo détourée devient
 * le fond (elle rend son masque), un doublon au même rectangle, du même groupe (une seule image : recadrer l'un recadre l'autre, les
 * déplacer les déplace ensemble) porte le masque, posé juste au-dessus du texte ; le texte monte juste au-dessus du fond s'il était dessous.
 * Le sujet ne porte ni bord ni ombre (ils restent au fond). Le même geste sur un texte déjà derrière le remet DEVANT (le sujet retiré, son
 * masque rendu au fond) : on revient exactement à la photo détourée.
 * Refus : couverture, aucun cadre détouré sous le texte, trop de cadres.
 */
export function texteDerriereSujet(m: Magazine, ref: RefCadre, cat: CatalogueRef): Issue {
  if (!ref || estCouverture(ref) || !CIBLES.includes(ref.cible)) return issue(m, "rien");
  const d = dispositionOuNull(m, ref);
  const propres = d ? cadresPropres(d, ref.cible) : null;
  if (!d || !propres || !d.textes[ref.index]) return issue(m, "rien");
  const plan = planTexteSujet(d, propres, ref.index);
  if (!plan) return issue(m, "rien");

  /* chaque cadre avec ce qu'il porte : l'ordre des cadres EST l'ordre des calques, et celui des photos et des textes en découle */
  type Entree = { c: Cadre } & ({ photo: Disposition["photos"][number] } | { texte: TexteCadre });
  let iP = 0, iT = 0;
  const entrees: Entree[] = propres.map((c) => (c.role === "photo" ? { c, photo: d.photos[iP++] } : { c, texte: d.textes[iT++] }));
  const estPhoto = (e: Entree): e is { c: Cadre; photo: Disposition["photos"][number] } => "photo" in e;

  if (plan.sens === "devant") {
    const sujet = entrees[plan.sujet], fond = entrees[plan.fond];
    if (!estPhoto(sujet) || !estPhoto(fond) || !sujet.photo.detourage) return issue(m, "rien");
    const { groupe: _g, ...cadreFond } = fond.c;
    void _g;
    entrees[plan.fond] = { c: cadreFond, photo: { ...fond.photo, detourage: sujet.photo.detourage } };
    entrees.splice(plan.sujet, 1);
  } else {
    if (propres.length + 1 > CADRES_MAX) return issue(m, "pleine");
    const e = entrees[plan.photo];
    if (!estPhoto(e) || !e.photo.photoId || !e.photo.detourage) return issue(m, "rien");
    const groupe = groupeNeuf(propres);
    const { orientation: _o, ...cadre } = e.c;
    void _o;
    const { detourage: det, ...fondPhoto } = e.photo;
    const { bord: _b, couleurBord: _cb, ombre: _om, ...cadreSujet } = cadre;
    void _b; void _cb; void _om;
    entrees[plan.photo] = { c: { ...cadre, groupe }, photo: fondPhoto };
    const sujet: Entree = { c: { ...cadreSujet, groupe }, photo: { photoId: e.photo.photoId, recadrage: e.photo.recadrage, doublon: true, detourage: det! } };
    const texte = entrees[plan.texte];
    if (plan.texte > plan.photo) entrees.splice(plan.texte + 1, 0, sujet);
    else {
      /* le texte était sous la photo : il monte juste au-dessus du fond, le sujet juste au-dessus de lui */
      entrees.splice(plan.texte, 1);
      const f = plan.photo - 1;
      entrees.splice(f + 1, 0, texte, sujet);
    }
  }
  const cadres = entrees.map((x) => x.c);
  const photos = entrees.filter(estPhoto).map((x) => x.photo);
  const textes = entrees.flatMap((x) => ("texte" in x ? [x.texte] : []));
  const n: Disposition = { ...d, photos, textes, cadres };
  const m2 = reposer(m, ref.plancheId, ref.cible, n);
  void cat;
  return issue(m2, null);
}
