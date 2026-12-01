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
import { cadresPropres, coteSeul, dispositionDe, type ContourTexte, type Disposition, type Magazine, type Planche, type RefCadre, type TexteCadre } from "../magazine";
import { CONTOUR_TEXTE_MAX_MM } from "../sauvegarde";
import { FLOU_MAX_MM, FLOU_MIN_MM, cadrer, flouDe, quartDe, type Recadrage } from "../recadrage";
import { couleurLibreValide, type CouleurLibre } from "../couleursLibres";
import { estDoublon, unionsDesGroupes } from "../doublons";
import type { Cadre } from "../types";
import { avecDispo, issue, recadrerCadre, refPour, remplacerPlanche, type CatalogueRef } from "./operations";
import { CIBLES, affectation, borner, cadresPhotoDe, dispositionOuNull, egal, estCouverture, indexPlanche, plancheDe } from "./outils";
import type { Issue } from "./types";
import { COTE_MIN } from "./libre";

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

export type PorteeHabillage = "cadre" | "planche" | "magazine";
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
 * Le bord d'une photo : celle du cadre visé (`cadre`), toutes celles de sa planche (`planche`) ou de tout le magazine (`magazine`). La
 * couverture n'est pas concernée (ses gabarits ont leurs bords). Une disposition qui change devient retouchée (ses cadres sont à elle,
 * comme après « Retoucher le cadre ») : un changement de gabarit lui rend ceux du gabarit.
 */
export function habillerPhotos(m: Magazine, ref: RefCadre, portee: PorteeHabillage, r: ReglageBord): Issue {
  if (!ref || estCouverture(ref) || !CIBLES.includes(ref.cible)) return issue(m, "rien");
  if (!["cadre", "planche", "magazine"].includes(portee)) return issue(m, "rien");
  const i0 = indexPlanche(m, ref.plancheId);
  if (i0 < 0) return issue(m, "rien");
  const planches: Planche[] = m.planches.map((p, i) => {
    if (portee !== "magazine" && i !== i0) return p;
    let q = p;
    for (const cible of CIBLES) {
      const d = dispositionDe(q, cible);
      if (!d || (p.mode === "double") !== (cible === "double")) continue;
      if (portee === "cadre" && cible !== ref.cible) continue;
      const n = habillerDisposition(d, cible, portee === "cadre" ? [ref.index] : null, r);
      if (n !== d) q = avecDispo(q, cible, n);
    }
    return q;
  });
  if (planches.every((p, i) => p === m.planches[i])) return issue(m, "rien");
  return issue({ ...m, planches }, null);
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

/** La page ou la double du cadre est-elle une page seule (première, dernière) ? (l'écran règle alors « fond » sur la page) */
export const estPageSeule = (m: Magazine, plancheId: string): boolean => coteSeul(m, indexPlanche(m, plancheId)) !== null;
