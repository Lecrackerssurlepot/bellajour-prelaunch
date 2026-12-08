/**
 * LA TRAME (C20, 18/11/2026) : portage fidèle de `decider.py` du banc (passe 10), étapes 3 à 10 : page 1, dernière page, itinéraire,
 * titres des chapitres (M-05), taille (M-09 « tout garder » ou N pages), ouvertures (DA-1), sommet (S-053), découpage en doubles par
 * « recettes » (programmation dynamique, DA-2, DA-9), couvertures (M-03, M-04), M-10, planches. Mêmes règles, même ordre, mêmes coûts.
 *
 * Ce qui change pour le rendre GÉNÉRAL (M-01) : le titre, le pays et le style ne sont plus écrits pour un projet (ils viennent du titre du
 * projet, du voyage lu et de la fiche) ; les cas que le projet de test ne connaissait pas (aucune date, chapitre sans photo, page 1 sans
 * candidate) ont un repli nommé (N-32 à N-35). Module pur.
 */

import { POIDS_ROLE, REGLAGES_COMPO } from "./reglagesCompositeur";
import { T, casseTitre, dateFr, plageFr, rond, rondPy, type Boite4, type Ph } from "./selection";
import type { CouvertureTrame, PhotoPlanche, PlancheTrame, Trame } from "./pose";
import type { ChapitreCompo, ChoixDeTitreCompo, Decision, Fiche, PourquoiDouble, ReglagesV2 } from "./types";
import { estNature, jourFr, type ChoixTitre, type PhotoRecit } from "./recit";
import { GABARIT_DERNIERE_BANDEAU, REGLAGES_MAGAZINE_AZ, REGLAGES_PLACE, REGLAGES_V2, type ParametresProfil } from "./reglagesCompositeur";
import { pageSansCadreVertical } from "./place";
import { boitesQuiProtegent } from "./coupesSures";
import { estUneDate, memeInformation } from "./lisibilite";
import { nombreVoulu, phraseDouble, type CtxDensite } from "./densite";
import { PHRASE_PLEIN_ECRAN, REGLAGES_ACCORDS, choisirPleinEcran, tagsDe, typeDuMagazine, type CausePleinEcran, type TagsAccord } from "./accords";
import { belle, ecartPalettes } from "./selectionV2";
import { distanceEmpreinte } from "./notes";
import { cotesProteges, recadrable, zoneV2 } from "./recadrageV2";
import type { StyleMagazine } from "../style";
import { cadresPhotoSurFace, gabaritCouverture, gabaritsTournes, ordreGabaritsProposes } from "../couverture";
import { MOT_HUMEUR, groupeDuVoyage, horsDuCorps, troisCouvertures } from "./couvertures";
import { GABARIT_DEUX_PLEINES_TIRAGE, gesteDOuverture, gesteDansLeBudget, pliLibre, tientLaPleine, type GesteOuverture, type PhotoGeste } from "./gestes";
import { GABARIT_NOM_AU_PLI, cleDeTitre, memeLieu, nomDeLieuPropre, titreDeLieux, titreDOuverture } from "./titres";
import { coutDeRythme, picDuChapitre, varierLesDoubles, type DoubleAVarier } from "./rythme";

/** Le banc du tunnel donne deux photos à la 4e d'une couverture (CV-01, CV-03 et CV-04 en ont deux cadres). */
const QUATRIEME_DU_BANC = 2;

/** CG-83 à CG-91 : ce que le récit et les titres lisent d'une photo. */
export const versRecit = (x: Ph): PhotoRecit => ({
  id: x.id, nom: x.nom, date: x.date, gps: x.gps ?? null, decalage: x.decalage ?? null, ville: x.ville ?? null,
  typeEndroit: x.v2?.ia?.typeEndroit ?? null, motif: x.v2?.ia?.motif ?? null, memeEndroitQue: x.v2?.ia?.memeEndroitQue ?? null, activite: x.v2?.activite ?? null,
});

/* ─────────────────────────── les tests de forme ─────────────────────────── */

/** S-004 : la photo tient-elle une pleine page (≥ 200 dpi, verticale, pas une image de messagerie) ? */
/** CG-96, CG-105 : une photo plafonnée (défaut non enlevable lu, `x.v2.plafonne`, posé seulement sous `notesJustes` ou `coupesSures`) ne tient
 *  jamais une pleine page, une couverture ni une ouverture. */
/** CG-102 (réglage `coupesSures`) : les boîtes « à garder » lues d'une photo (toutes, ou d'un rang), valides et non vides. */
export const garderDe = (x: Ph, rang: "principal" | "secondaire" | null): Boite4[] =>
  boitesQuiProtegent(x.v2?.ia?.garder).filter((b) => (!rang || b.rang === rang) && Array.isArray(b.boite) && b.boite.length === 4 && b.boite.every(Number.isFinite) && b.boite[2] > 0 && b.boite[3] > 0)
    .map((b) => [Math.max(0, b.boite[0]), Math.max(0, b.boite[1]), Math.min(1 - Math.max(0, b.boite[0]), b.boite[2]), Math.min(1 - Math.max(0, b.boite[1]), b.boite[3])] as Boite4);
const unionB = (a: Boite4, b: Boite4): Boite4 => {
  const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), x1 = Math.max(a[0] + a[2], b[0] + b[2]), y1 = Math.max(a[1] + a[3], b[1] + b[3]);
  return [x0, y0, x1 - x0, y1 - y0];
};
export const pleinDef = (x: Ph): boolean => x.dpi.pleine >= REGLAGES_COMPO.PLEINE_MIN_DPI && (x.forme === "H" || x.forme === "P") && !x.msg && !x.v2?.plafonne;
/** S-105 : couchée très large, 150 dpi au moins en double, pas une image de messagerie. */
export const tientDouble = (x: Ph): boolean => x.forme === "U" && x.dpi.double >= REGLAGES_COMPO.DOUBLE_MIN_DPI && !x.msg && !x.v2?.plafonne;
/** Une 21:9 dans une bande de 390 × 173 mm : 150 dpi au moins sur 173 mm de haut. */
const tientBande = (x: Ph): boolean => x.forme === "U" && x.h / (173 / 25.4) >= REGLAGES_COMPO.BANDE_MIN_DPI;

function rolesSatellites(g: Ph[], heros: Ph | null): PhotoPlanche[] {
  return g.map((x) => {
    if (x === heros) return { id: x.id, role: "heros", poids: 1.0 };
    const r = x.plan === "serre" ? "detail" : x.roleIa === "vue_ensemble" ? "vue_ensemble" : "satellite";
    return { id: x.id, role: r, poids: POIDS_ROLE[r] };
  });
}
/** `max(c, key=s)` de Python : la première des meilleures. */
function meilleur(g: readonly Ph[], cond: (x: Ph) => boolean = () => true): Ph | null {
  let b: Ph | null = null;
  for (const x of g) if (cond(x) && (!b || x.s > b.s)) b = x;
  return b;
}
function maxPar<X>(l: readonly X[], cle: (x: X) => number): X | null {
  let b: X | null = null, v = -Infinity;
  for (const x of l) { const k = cle(x); if (b === null || k > v) { b = x; v = k; } }
  return b;
}

/* ─────────────────────────── la couleur prise dans la photo (DA-10, C-047) ─────────────────────────── */

const lin = (c: number): number => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const delin = (c: number): number => { const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; return Math.max(0, Math.min(255, rondPy(v * 255))); };
function hexLab(h: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16)));
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? t ** (1 / 3) : 7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
function labHex(L: number, a: number, b: number): string {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const g = (t: number) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const X = g(fx) * 0.95047, Y = g(fy), Z = g(fz) * 1.08883;
  const r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, gg = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, bb = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  return `#${[r, gg, bb].map((v) => delin(Math.max(0, v)).toString(16).padStart(2, "0")).join("")}`;
}
/** C-047, M-06 (sobre) : l'aplat clair qui PROLONGE une photo : sa couleur DOMINANTE qui a un peu de couleur, très pâle (L 92, chroma × 0,3). */
export function teinteDe(x: { palette: readonly string[] }): string | null {
  for (const h of x.palette) {
    if (!/^#[0-9a-fA-F]{6}$/.test(h)) continue;
    const [L, a, b] = hexLab(h);
    if (L >= 30 && L <= 85 && Math.hypot(a, b) >= 12) return labHex(92, a * 0.3, b * 0.3);
  }
  return null;
}

/** CG-20 (goût, banc du 03/12) : la même couleur dominante en PROFOND (L `L_PROFOND`, chroma × `CHROMA_PROFOND`), pour une page peu imprimée :
 *  au banc, le juge lit une teinte pâle (L 92) comme du blanc, une teinte profonde comme un fond voulu. Réglages de départ. */
export const REGLAGES_TEINTE_PROFONDE = Object.freeze({ L_PROFOND: 24, CHROMA_PROFOND: 0.5 });
export function teinteProfondeDe(x: { palette: readonly string[] }): string | null {
  for (const h of x.palette) {
    if (!/^#[0-9a-fA-F]{6}$/.test(h)) continue;
    const [L, a, b] = hexLab(h);
    if (L >= 30 && L <= 85 && Math.hypot(a, b) >= 12) return labHex(REGLAGES_TEINTE_PROFONDE.L_PROFOND, a * REGLAGES_TEINTE_PROFONDE.CHROMA_PROFOND, b * REGLAGES_TEINTE_PROFONDE.CHROMA_PROFOND);
  }
  return null;
}

/* ─────────────────────────── les recettes de double ─────────────────────────── */

type Cote = { photos: PhotoPlanche[] };
export type Spec = {
  idee: string; classe: "G" | "M" | "D"; perdu: boolean; type: "double" | "pages";
  photos?: PhotoPlanche[]; gauche?: Cote; droite?: Cote;
  regles: string[]; pourquoi: string; rupture?: { type: string; raison: string } | null; repetition_voulue?: boolean; serie?: boolean;
};
export type Recette = [number, Spec];

const COUT_U: Record<number, number> = { 1: 0.7, 2: 0.45, 3: 0.0 };
const COUT_V: Record<number, number> = { 1: 0.0, 2: 0.05, 3: 0.45, 4: 0.6 };

function pagesParForme(g: Ph[]): Recette | null {
  const U = g.filter((x) => x.r >= 1.6);
  const V = g.filter((x) => x.r <= 0.9);
  const n = g.length;
  if (U.length + V.length !== n) return null;
  const bonusDense = n >= 6 ? -1.0 : 0.0;   // DA-9 : 20 à 30 % de doubles denses
  if (V.length && U.length && U.length >= 1 && U.length <= 3 && V.length >= 1 && V.length <= 4) {
    if (V.length === 1 && !pleinDef(V[0])) return null;
    const coteV = g.indexOf(V[0]) < g.indexOf(U[0]) ? "gauche" : "droite";
    const autre = coteV === "gauche" ? "droite" : "gauche";
    const hv = meilleur(V);
    const pv: PhotoPlanche[] = V.map((x) => ({ id: x.id, role: V.length === 1 ? "pleine" : x === hv && V.length > 2 ? "heros" : "satellite", poids: V.length === 1 || x === hv ? 1.0 : 0.6 }));
    const pu: PhotoPlanche[] = U.map((x) => ({ id: x.id, role: "satellite", poids: 0.5 }));
    const m08 = V.length >= 3 && V.some((x) => x.nbPers) ? 1.5 : 0.0;   // M-08 : une page de 3 ou 4 verticales a des vignettes
    const spec: Spec = {
      idee: "hautes_et_bandes", classe: n >= 6 ? "D" : "M", perdu: V.length === 1, type: "pages",
      regles: ["S-098", "S-091", "S-094"], pourquoi: `${V.length} verticale(s) d'un côté, ${U.length} 21:9 en bandes de l'autre`,
    };
    spec[coteV] = { photos: pv };
    spec[autre] = { photos: pu };
    return [0.15 + COUT_U[U.length] + COUT_V[V.length] + bonusDense + m08, spec];
  }
  if (!V.length && U.length >= 4 && U.length <= 6) {
    const k = Math.floor((U.length + 1) / 2);
    const G = U.slice(0, k), D = U.slice(k);
    if (G.length > 3 || D.length > 3) return null;
    const serie = G.length === 3 && D.length === 3;
    return [0.1 + COUT_U[G.length] + COUT_U[D.length] + bonusDense, {
      idee: "bandes_et_bandes", classe: n >= 6 ? "D" : "M", perdu: false, type: "double",
      photos: U.map((x) => ({ id: x.id, role: "satellite", poids: 0.5 })),
      rupture: serie ? { type: "serie", raison: "bandes égales du même temps (S-094, N-17)" } : null,
      repetition_voulue: false, serie: true, regles: ["S-098", "S-094", "S-091", "N-17"], pourquoi: `${n} 21:9 en bandes, deux pages`,
    }];
  }
  if (!U.length && V.length >= 4 && V.length <= 8) {
    const k = Math.floor((V.length + 1) / 2);
    const G = V.slice(0, k), D = V.slice(k);
    if (G.length > 4 || D.length > 4) return null;
    return [0.3 + COUT_V[G.length] + COUT_V[D.length] + bonusDense, {
      idee: "hautes_et_hautes", classe: n >= 6 ? "D" : "M", perdu: false, type: "pages",
      gauche: { photos: G.map((x) => ({ id: x.id, role: "satellite", poids: 0.6 })) },
      droite: { photos: D.map((x) => ({ id: x.id, role: "satellite", poids: 0.6 })) },
      regles: ["S-094", "S-091"], pourquoi: `${n} verticales, deux pages`,
    }];
  }
  return null;
}

/**
 * Le REPLI (N-36, 18/11, M-01) : les recettes du banc connaissent les formats du projet de test (21:9 et verticales). Un chapitre qui ne
 * se découpe pas avec elles (photos 4:3, une seule photo, aucune verticale en pleine définition) reçoit, et SEULEMENT lui, trois recettes
 * générales : la photo paysage seule sur la double (sans personne au pli, DA-3), la verticale pleine face aux autres photos, la photo
 * seule sur sa page. En dernier recours, la règle des trois doubles sans fond perdu (DA-2) est relâchée pour ce chapitre, et c'est écrit.
 * Le projet de test n'en a jamais besoin : ses découpages restent ceux du banc.
 */
export type Mode = "banc" | "repli" | "repli-sans-DA2";

function recettesRepli(g: Ph[]): Recette[] {
  const out: Recette[] = [];
  const n = g.length;
  if (n === 1) {
    const x = g[0];
    if ((x.forme === "L" || x.forme === "C") && x.dpi.double >= REGLAGES_COMPO.DOUBLE_MIN_DPI && !x.msg && x.nbPers === 0 && !x.corps.length && !x.v2?.plafonne) {
      out.push([0.9, { idee: "double_paysage", classe: "G", perdu: true, type: "double", photos: [{ id: x.id, role: "double", poids: 1.0, fond_perdu: true }], regles: ["N-36", "S-109", "DA-3"], pourquoi: "une photo paysage seule, à fond perdu sur la double" }]);
    }
    const cote: Spec = { idee: "seule", classe: "G", perdu: pleinDef(x), type: "pages", regles: ["N-36", "M-07"], pourquoi: "une photo seule sur sa page, la page d'en face habillée (M-07)" };
    cote.droite = { photos: [{ id: x.id, role: pleinDef(x) ? "pleine" : "heros", poids: 1.0 }] };
    cote.gauche = { photos: [] };
    out.push([2.5, cote]);
  }
  if (n >= 2 && n <= 7) {
    const v = meilleur(g, pleinDef);
    /* M-08 : en face de la pleine, trois photos au plus quand il y a des personnes (jamais en vignette), quatre sinon */
    if (v && n - 1 <= (g.some((x) => x !== v && x.nbPers) ? 3 : 4)) {
      const reste = g.filter((x) => x !== v);
      const coteV = g.indexOf(v) <= Math.floor(n / 2) ? "gauche" : "droite";
      const autre = coteV === "gauche" ? "droite" : "gauche";
      const spec: Spec = { idee: "pleine_et_libre", classe: n >= 6 ? "D" : "M", perdu: true, type: "pages", regles: ["N-36", "S-107", "S-097"], pourquoi: `une verticale pleine face à ${reste.length} photo(s)` };
      spec[coteV] = { photos: [{ id: v.id, role: "pleine", poids: 1.0 }] };
      spec[autre] = { photos: reste.map((x) => ({ id: x.id, role: "satellite", poids: 0.5 })) };
      out.push([0.8 + 0.1 * reste.length, spec]);
    }
  }
  if (n >= 7 && n <= 8 && !g.some((x) => x.nbPers)) {
    const h = meilleur(g, (x) => !x.msg) ?? meilleur(g);
    out.push([2.4 + 0.12 * n, { idee: "libre", classe: "D", perdu: false, type: "double", photos: rolesSatellites(g, h), regles: ["N-36", "S-088"], pourquoi: "le moment tel quel, dense" }]);
  }
  return out;
}

/** Chaque recette dit si la double porte un FOND PERDU (DA-2, S-097). */
function recettes(g: Ph[], sommetId: string | null, mode: Mode = "banc"): Recette[] {
  const R = REGLAGES_COMPO;
  const n = g.length;
  const U = g.filter((x) => x.forme === "U");
  const V = g.filter((x) => x.forme === "H" || x.forme === "P");
  const out: Recette[] = [];
  /* S-013 : une œuvre ou un document n'est jamais seul ni en grand ; v2 : il peut aller à deux (sinon il bloque un chapitre entier) */
  if (g.some((x) => x.oeuvre) && n < (g[0].v2 ? 2 : 3)) return out;
  /* pano : une 21:9 seule à fond perdu (S-109) ; chère sauf pour le SOMMET (DA-9) */
  if (n === 1 && U.length && tientDouble(g[0]) && g[0].s >= R.PANO_MIN && !g[0].corps.length && g[0].nbPers === 0) {
    const c = g[0].id === sommetId ? -6.0 : 0.6 - (g[0].s - R.PANO_MIN);
    out.push([c, {
      idee: "pano", classe: "G", perdu: true, type: "double", photos: [{ id: g[0].id, role: "double", poids: 1.0, fond_perdu: true }],
      regles: ["S-109", "S-105", "S-098", "N-13", ...(g[0].id === sommetId ? ["S-053"] : [])],
      pourquoi: `${g[0].id === sommetId ? "le SOMMET du livre : " : ""}une 21:9 forte et en pleine définition à fond perdu`,
    }]);
  }
  /* deux pleines (S-112) */
  if (n === 2 && V.length === 2 && g.every(pleinDef) && Math.min(...g.map((x) => x.s)) >= 0.62) {
    out.push([0.35 - 0.5 * (Math.min(...g.map((x) => x.s)) - 0.62), {
      idee: "deux_pleines", classe: "G", perdu: true, type: "double", photos: g.map((x) => ({ id: x.id, role: "pleine", poids: 1.0 })),
      regles: ["S-112", "S-107"], pourquoi: "deux verticales fortes, une par page, à fond perdu",
    }]);
  }
  /* trois bandes */
  if (n === 3 && U.length === 3) {
    const h = meilleur(g, tientBande);
    if (h) out.push([0.25, { idee: "trois_bandes", classe: "M", perdu: false, type: "double", photos: rolesSatellites(g, h), regles: ["S-098", "S-046"], pourquoi: "trois 21:9 du même moment : une grande bande et deux bandes" }]);
  }
  /* la pleine et les autres (deux pages) */
  if (n >= 2 && n <= 4 && V.length) {
    const forts = V.filter(pleinDef).sort((a, b) => b.s - a.s).slice(0, 1);
    for (const v of forts) {
      const reste = g.filter((x) => x !== v);
      const RU = reste.filter((x) => x.forme === "U");
      const RV = reste.filter((x) => x.forme === "H" || x.forme === "P");
      if ((RU.length === reste.length && (RU.length === 2 || RU.length === 3)) || (RV.length === reste.length && RV.length === 2)) {
        const coteV = g.indexOf(v) <= Math.floor(g.length / 2) ? "gauche" : "droite";
        const autre = coteV === "gauche" ? "droite" : "gauche";
        const c = 0.05 + (RU.length === 2 ? 0.35 : 0);
        const spec: Spec = {
          idee: RU.length ? "pleine_et_bandes" : "pleine_et_hautes", classe: "M", perdu: true, type: "pages",
          regles: ["S-107", "S-098", "S-091", "S-097"], pourquoi: `une verticale à fond perdu face à ${reste.length} photo(s) de même format`,
        };
        spec[coteV] = { photos: [{ id: v.id, role: "pleine", poids: 1.0 }] };
        spec[autre] = { photos: reste.map((x) => ({ id: x.id, role: "satellite", poids: 0.5 })) };
        out.push([c, spec]);
      }
    }
  }
  /* denses : deux pages par format */
  if (n >= 4 && n <= 8) {
    const sp = pagesParForme(g);
    if (sp) out.push(sp);
  }
  /* le cas général, cher (N-14) */
  if (n >= 2 && n <= 6) {
    const h = meilleur(g, (x) => !x.msg) ?? meilleur(g);
    let c = 1.2 + 0.12 * n + 0.4 * g.filter((x) => x.msg).length + (n >= 5 && g.some((x) => x.nbPers) ? 1.0 : 0);   // M-08
    if (n === 2 && U.length === 2) c += 0.6;
    if (U.length && V.length && n <= 3) c += 1.2;
    out.push([c, { idee: "libre", classe: n >= 6 ? "D" : "M", perdu: false, type: "double", photos: rolesSatellites(g, h), regles: ["S-088", "S-046"], pourquoi: "le moment tel quel, gabarit choisi par l'éditeur" }]);
  }
  if (mode !== "banc") out.push(...recettesRepli(g));
  return out;
}

/* ─────────────────────────── le découpage d'un chapitre ─────────────────────────── */

type Cle = [number, string, number];
const cleTexte = (k: Cle): string => `${k[0]}|${k[1]}|${k[2]}`;
/** L'ordre des tuples de Python : (position, classe, suite). */
const comparerCle = (a: Cle, b: Cle): number => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) || a[2] - b[2];

/** Coupe la suite en `nd` doubles. État : (position, classe de la dernière, doubles de suite sans fond perdu). DA-2 (S-097) : jamais
 *  trois doubles de suite sans fond perdu. */
export function decouper(seq: Ph[], nd: number, sommetId: string | null, mode: Mode = "banc"): [number, [Ph[], Spec][]] | null {
  const R = REGLAGES_COMPO;
  const n = seq.length;
  const trans: Record<string, number> = { "G|G": R.C_GG, "D|D": R.C_DD, "M|M": R.C_MM };
  const memo = new Map<string, [number, Spec] | null>();
  const cg = (i: number, j: number): [number, Spec] | null => {
    const k = `${i}|${j}`;
    if (!memo.has(k)) {
      const g = seq.slice(i, j);
      const rs = !(sommetId && g.length > 1 && g.some((x) => x.id === sommetId)) ? recettes(g, sommetId, mode) : [];
      if (!rs.length) memo.set(k, null);
      else {
        let best = rs[0];
        for (const x of rs) if (x[0] < best[0]) best = x;
        let c = best[0];
        if (j < n && seq[j - 1].moment && seq[j - 1].moment === seq[j].moment) c += R.C_COUPE_MOMENT;
        memo.set(k, [c, best[1]]);
      }
    }
    return memo.get(k) ?? null;
  };
  type Val = [number, [number, string, number, number, Spec] | null];
  const couches: Map<string, { cle: Cle; v: Val }>[] = [new Map([[cleTexte([0, "G", 0]), { cle: [0, "G", 0] as Cle, v: [0.0, null] as Val }]])];
  for (let k = 0; k < nd; k++) {
    const nouv = new Map<string, { cle: Cle; v: Val }>();
    for (const { cle: [i, cl, run], v: [c0] } of couches[couches.length - 1].values()) {
      for (let j = i + 1; j <= Math.min(n, i + 8); j++) {
        if (n - j < nd - k - 1) break;
        if (k === nd - 1 && j !== n) continue;
        const r = cg(i, j);
        if (r === null) continue;
        const spec = r[1];
        let c = r[0];
        const run2 = spec.perdu ? 0 : run + 1;
        if (run2 > 2 && mode !== "repli-sans-DA2") continue;
        c += trans[`${cl}|${spec.classe}`] ?? 0.0;
        const cle: Cle = [j, spec.classe, run2];
        const t = cleTexte(cle);
        const deja = nouv.get(t);
        if (!deja || c0 + c < deja.v[0]) nouv.set(t, { cle, v: [c0 + c, [i, cl, run, j, spec]] });
      }
    }
    couches.push(nouv);
  }
  const fin = [...couches[couches.length - 1].values()].filter((x) => x.cle[0] === n);
  if (!fin.length) return null;
  fin.sort((a, b) => a.v[0] - b.v[0] || comparerCle(a.cle, b.cle));
  const total = fin[0].v[0];
  let cle = fin[0].cle;
  const out: [Ph[], Spec][] = [];
  for (let k = nd; k > 0; k--) {
    const [i, cl, run, j, spec] = couches[k].get(cleTexte(cle))!.v[1]!;
    out.push([seq.slice(i, j), spec]);
    cle = [i, cl, run];
  }
  return [total, out.reverse()];
}

/* ─────────────────────────── v2 : les recettes de plus et le découpage par la table de densité ─────────────────────────── */

/** Un DÉTAIL (Notion Av #08) : un plan serré d'objet, de plat ou d'autre chose qu'une personne ou un paysage. */
const estDetail = (x: Ph): boolean => x.plan === "serre" && x.nbPers === 0 && (x.sujet === "objet" || x.sujet === "plat" || x.sujet === "autre");

/** N-51 (Notion R-55) : les deux moitiés d'une double se répondent par un ÉCHO de couleur ou par un CONTRASTE, jamais « ni l'un ni l'autre ». */
export function echoOuContraste(a: readonly Ph[], b: readonly Ph[]): "écho" | "contraste" | null {
  if (!a.length || !b.length) return null;
  const R2 = REGLAGES_V2;
  const d = ecartPalettes(a[0].palette, b[0].palette);
  const plans = new Set([...a, ...b].map((x) => x.plan));
  if (d <= R2.ECHO_DELTA_E) return "écho";
  if (d >= R2.CONTRASTE_DELTA_E || (plans.has("large") && plans.has("serre"))) return "contraste";
  return null;
}

/**
 * M-32 (18/11, Mathias : « Oui, tout dépend de la chronologie, du fait d'avoir du sens dans la double page ») : une BELLE photo entre
 * dans une double dense quand la double a du SENS pour elle (N-49b) : elle appartient à une paire ou à une série de la double, ou la
 * plupart des autres photos sont du même moment qu'elle, ou de la même scène (prises à `SENS_SCENE_MINUTES` d'elle au plus). Rend la
 * raison en mots, ou null (alors la règle d'avant tient : jamais noyée).
 */
export function sensPourBelle(b: Ph, g: readonly Ph[], paires: ReadonlySet<string>): string | null {
  const autres = g.filter((x) => x !== b);
  if (!autres.length) return null;
  if (autres.some((x) => paires.has(`${b.id}|${x.id}`) || paires.has(`${x.id}|${b.id}`))) return "une paire de la double";
  if (b.v2?.serie && b.v2.serie.type !== "quasi_identiques" && autres.some((x) => x.v2?.serie?.id === b.v2!.serie!.id)) return "une série de la double";
  const moitie = Math.ceil(autres.length / 2);
  if (b.moment && autres.filter((x) => x.moment === b.moment).length >= moitie) return "le même moment";
  if (b.date) {
    const t0 = T(b.date).getTime(), M = REGLAGES_V2.SENS_SCENE_MINUTES * 60000;
    if (autres.filter((x) => x.date && Math.abs(T(x.date).getTime() - t0) <= M).length >= moitie) return "la même scène";
  }
  return null;
}

/** Les recettes de la v2 : celles du banc et du repli (N-36), plus la belle photo seule (N-49), la double dense (N-44 à N-46) et la série.
 *  `heros` (M-32) : la belle photo admise dans la double dense, qui y est alors la plus grande. */
function recettesV2(g: Ph[], sommetId: string | null, dpiDouble150: boolean, mode: Mode, recadrage = false, heros: Ph | null = null): Recette[] {
  const out = recettes(g, sommetId, mode);
  /* v2.1 : la pleine et l'encadrée (une verticale pleine page face aux autres) est toujours proposée, jamais seulement en repli */
  if (recadrage && mode === "banc") out.push(...recettesRepli(g).filter(([, sp]) => sp.idee !== "seule"));
  const n = g.length;
  if (n === 1) {
    const b = belle(g[0], dpiDouble150);
    if (b === "pleine" && !g[0].v2?.zone21) {
      const sp: Spec = { idee: "seule", classe: "G", perdu: true, type: "pages", regles: ["N-49", "M-07"], pourquoi: "la belle photo seule, la page d'en face habillée de sa couleur" };
      sp.droite = { photos: [{ id: g[0].id, role: "pleine", poids: 1.0 }] };
      sp.gauche = { photos: [] };
      out.push([0.2, sp]);
    } else if (b === "double") {
      out.push([0.1, { idee: "pano", classe: "G", perdu: true, type: "double", photos: [{ id: g[0].id, role: "double", poids: 1.0, fond_perdu: true }], regles: ["N-49", "S-109"], pourquoi: "la belle photo très large traverse la double" }]);
    }
  }
  const serie = g.length >= 3 && !!g[0].v2?.serie && g[0].v2.serie.type !== "quasi_identiques" && g.every((x) => x.v2?.serie?.id === g[0].v2!.serie!.id);
  if (serie && n <= 12) out.push([0.2, { idee: "serie", classe: n >= 6 ? "D" : "M", perdu: false, type: "double", photos: g.map((x) => ({ id: x.id, role: "satellite", poids: 0.5 })), serie: true, rupture: { type: "serie", raison: "une série, cadres égaux (S-094)" }, regles: ["N-50", "N-44", "S-094"], pourquoi: `une série de ${n}` }]);
  if (n >= 5 && n <= 12) {
    /* N-46 : la capacité d'une PAGE : trois très larges au plus, en bandes (N-12 : jamais quatre), seules ou avec une autre photo ;
       sans très large, six photos au plus, quatre quand il y a des personnes (M-08 : 70 mm et 100 cm² chacune) */
    const pageOk = (p: Ph[]): boolean => {
      const U = p.filter((x) => x.r >= 1.6 && !x.v2?.recadrable).length;
      /* une très large non recadrable ne va qu'en bandes : deux ou trois sur la page, seules (une seule laisserait du blanc ou serait rognée) */
      if (U > 3 || (U >= 1 && p.length > U) || (U === 1 && p.length === 1)) return false;
      return p.length <= (p.some((x) => x.nbPers > 0) ? 4 : 6);
    };
    const essais: [Ph[], Ph[]][] = [];
    for (let k = 1; k < n; k++) essais.push([g.slice(0, k), g.slice(k)]);
    const Ug = g.filter((x) => x.r >= 1.6 && !x.v2?.recadrable), Vg = g.filter((x) => !(x.r >= 1.6 && !x.v2?.recadrable));
    if (Ug.length && Vg.length) essais.push(g.indexOf(Ug[0]) < g.indexOf(Vg[0]) ? [Ug, Vg] : [Vg, Ug]);
    const bons = essais.filter(([a, b]) => pageOk(a) && pageOk(b)).sort((x, y) => Math.abs(x[0].length - x[1].length) - Math.abs(y[0].length - y[1].length));
    if (bons.length) {
      const [G, D] = bons[0];
      const h = heros ?? meilleur(g, (x) => !x.msg) ?? meilleur(g);
      const sp: Spec = { idee: "dense", classe: n >= 6 ? "D" : "M", perdu: false, type: "pages", regles: heros ? ["N-48", "N-44", "N-46", "S-088", "M-32", "N-49b"] : ["N-48", "N-44", "N-46", "S-088"], pourquoi: heros ? `le moment dense : ${G.length} et ${D.length} photos, la belle photo en héros` : `le moment dense : ${G.length} et ${D.length} photos` };
      sp.gauche = { photos: rolesSatellites(G, h && G.includes(h) ? h : null) };
      sp.droite = { photos: rolesSatellites(D, h && D.includes(h) ? h : null) };
      out.push([0.5 + 0.03 * n, sp]);
    }
  }
  return out;
}

/* ─────────────────────────── CG-78 (03/12 nuit, réglage `pasDePageVide`) : aucune page vide en face d'une photo ─────────────────────────── */

/** CG-78 : la photo tient-elle la double ENTIÈRE ? null = oui ; sinon la raison du refus, en mots (les contrôles qui refusent la double
 *  entière à la pose : l'orientation, la définition, une personne au pli, une image de messagerie). */
export function refusDoubleEntiere(x: Ph): string | null {
  if (x.msg) return "une image de messagerie";
  /* CG-96, CG-105 (sous `notesJustes` ou `coupesSures` seulement : `plafonne` n'est posé que là) : jamais en grand */
  if (x.v2?.plafonne) return `${x.v2.plafonne} : jamais en grand (CG-96)`;
  if (!x.couchee) return `${x.forme === "C" ? "carrée" : "verticale"} : elle ne traverse pas la double sans perdre la moitié de l'image`;
  if (x.dpi.double < REGLAGES_COMPO.DOUBLE_MIN_DPI) return `${Math.round(x.dpi.double)} dpi en double, moins de ${REGLAGES_COMPO.DOUBLE_MIN_DPI}`;
  if (!pliLibre([...x.visages, ...x.corps], x.nbPers)) return "une personne serait coupée par le pli";
  return null;
}
/** Une recette qui laisse une page sans photo (et le découpage ne pose aucun texte dans le corps). */
export const pageSansPhoto = (sp: Spec): boolean => sp.type === "pages" && (!(sp.gauche?.photos?.length) || !(sp.droite?.photos?.length));
/**
 * CG-78 : les recettes SANS PAGE VIDE. Une photo seule face à une page vide traverse la double quand elle la tient (« double entière ») ;
 * sinon la recette coûte `PEN_SEULE_SANS_REMEDE` et ne reste qu'en dernier recours (le découpage la réunit d'abord à une voisine ; puis
 * CG-80 lui donne une photo de la réserve en face). La raison du refus est écrite dans `pourquoi`.
 */
export function sansPageVide(rs: readonly Recette[], g: readonly Ph[]): Recette[] {
  const out: Recette[] = [];
  for (const [c, sp] of rs) {
    if (!pageSansPhoto(sp)) { out.push([c, sp]); continue; }
    const x = g.length === 1 ? g[0] : null;
    const refus = x ? refusDoubleEntiere(x) : "plusieurs photos sur une seule page";
    if (x && !refus) out.push([c, { idee: "double_entiere", classe: "G", perdu: true, type: "double", photos: [{ id: x.id, role: "double", poids: 1.0, fond_perdu: true }], regles: [...sp.regles.filter((r) => r !== "M-07"), "CG-78"], pourquoi: "la photo traverse la double : pas de page vide en face (CG-78)" }]);
    else out.push([c + REGLAGES_MAGAZINE_AZ.PEN_SEULE_SANS_REMEDE, { ...sp, regles: [...sp.regles, "CG-78"], pourquoi: `${sp.pourquoi} ; la double entière est refusée : ${refus} (CG-78)` }]);
  }
  return out;
}

/** Les moitiés d'une spec (pages : gauche et droite ; double : la première moitié et le reste). */
function moities(g: Ph[], spec: Spec): [Ph[], Ph[]] {
  if (spec.type === "pages") {
    const ids = (c?: Cote) => new Set((c?.photos ?? []).map((p) => p.id));
    const a = ids(spec.gauche), b = ids(spec.droite);
    return [g.filter((x) => a.has(x.id)), g.filter((x) => b.has(x.id))];
  }
  const k = Math.ceil(g.length / 2);
  return [g.slice(0, k), g.slice(k)];
}

type CleV2 = [number, string, number, number, number, number, number?];

/** DA-19 : le motif lu (lecture v6) et le jour d'une photo ; null sans l'un des deux. */
const motifJour = (x: Ph): string | null => (x.v2?.ia?.motif && x.date ? `${x.v2.ia.motif}|${x.date.slice(0, 10)}` : null);
export type GroupeMotif = { cle: string; a: number; b: number };
/**
 * DA-19 : les groupes d'un même motif le même jour, de la première à la dernière photo dans la suite (au moins deux photos). Un groupe
 * qui couvre plus de `PHOTOS_MAX_DOUBLE` photos ne tient sur aucune double (« vallée » toute une journée) : il n'est pas imposé. Les plus
 * serrés d'abord.
 */
export function groupesMotif(seq: readonly Ph[]): GroupeMotif[] {
  const premier = new Map<string, number>(), dernier = new Map<string, number>();
  seq.forEach((x, i) => { const k = motifJour(x); if (k) { if (!premier.has(k)) premier.set(k, i); dernier.set(k, i); } });
  return [...premier].map(([cle, a]) => ({ cle, a, b: dernier.get(cle)! }))
    .filter((g) => g.b > g.a && g.b - g.a + 1 <= REGLAGES_V2.PHOTOS_MAX_DOUBLE)
    .sort((x, y) => (x.b - x.a) - (y.b - y.a) || x.a - y.a);
}
/** DA-19 : pour chaque coupure j (entre seq[j − 1] et seq[j]), vrai si elle sépare deux photos d'un groupe imposé. La fin (j = n) jamais. */
export function coupuresMotif(n: number, groupes: readonly GroupeMotif[]): boolean[] {
  const interdite: boolean[] = new Array<boolean>(n + 1).fill(false);
  for (const g of groupes) for (let j = g.a + 1; j <= g.b; j++) interdite[j] = true;
  return interdite;
}
const cleV2 = (k: CleV2): string => k.join("|");

/**
 * Le DÉCOUPAGE v2 d'un chapitre en `nd` doubles : chaque groupe est jugé par la TABLE DE DENSITÉ (`nombreVoulu` : le nombre voulu, ses
 * bornes dures), les recettes de forme, les paires (N-50), l'écho ou le contraste (N-51), et l'ÉTAT DU RYTHME (N-47) : doubles denses de
 * suite, doubles chargées de suite, page récit vue. État : (position, classe, doubles sans fond perdu, denses de suite, chargées de suite, récit).
 */
export function decouperV2(seq: Ph[], nd: number, sommetId: string | null, mode: Mode, cd: CtxDensite, paires: ReadonlySet<string>, imposes?: readonly GroupeMotif[], relache = false, sansRelache = false): [number, [Ph[], Spec][], number?, boolean?] | null {
  const R = REGLAGES_COMPO, R2 = REGLAGES_V2;
  const n = seq.length;
  const trans: Record<string, number> = { "G|G": R.C_GG, "D|D": R.C_DD, "M|M": R.C_MM };
  /* DA-19 (réglage `motifs`) : les coupures INTERDITES : entre deux photos du même motif prises le même jour, aucune double ne se ferme
     (les photos d'entre elles restent avec elles ; le découpage se réajuste autour). Sans découpage possible, le groupe le plus large est
     lâché, puis le suivant : le sujet le plus serré tient le plus longtemps ; sans aucun, le découpage d'avant. */
  const groupes = imposes ?? (cd.motifs ? groupesMotif(seq) : []);
  const coupeInterdite = groupes.length ? coupuresMotif(n, groupes) : null;
  const memo = new Map<string, [number, Spec] | null>();
  /* CG-66 (réglage `rythme`) : le pic de CE chapitre (sa suite telle qu'elle est découpée : sans les photos parties en couverture) */
  const picR = cd.rythme ? picDuChapitre(seq, (x) => pleinDef(x) || tientDouble(x)) : null;
  const pics: ReadonlySet<string> = new Set(picR ? [picR.id] : []);
  const coupe = (j: number): number => {
    if (j <= 0 || j >= n) return 0;
    const a = seq[j - 1], b = seq[j];
    let c = 0;
    if (a.moment && a.moment === b.moment) c += R.C_COUPE_MOMENT;
    if (paires.has(`${a.id}|${b.id}`)) c += R2.PEN_COUPE_PAIRE;
    if (a.v2?.serie && a.v2.serie.type !== "quasi_identiques" && a.v2.serie.id === b.v2?.serie?.id) c += 2 * R2.PEN_COUPE_PAIRE;
    return c;
  };
  const cg = (i: number, j: number): [number, Spec] | null => {
    const k = `${i}|${j}`;
    if (!memo.has(k)) {
      const g = seq.slice(i, j);
      const v = nombreVoulu(g, cd);
      /* N-49 : une belle photo du dixième le plus fort n'est jamais noyée dans une double dense (6 photos et plus, hors série) ; les autres coûtent.
         M-32 (N-49b) : sauf quand la double a du SENS pour elle (paire, série, même moment, même scène) : elle y entre, et y est la plus grande */
      const belles = g.length >= REGLAGES_V2.DENSE_MIN && !v.serie ? g.filter((x) => !!belle(x, cd.dpiDouble150) && (x.v2?.notes?.image.valeur ?? 0) >= (cd.seuilTopImage ?? 0)) : [];
      const admise = belles.length === 1 && sensPourBelle(belles[0], g, paires) ? belles[0] : null;
      const noyee = belles.length > 0 && !admise;
      /* v2.1 (M-07 dure) : une ou deux photos dont aucune ne tient une page laissent la double presque vide : refusé */
      /* CG-78 (réglage `pasDePageVide`) : une photo seule qui tient la double entière ne laisse pas la double presque vide */
      const entiere = (x: Ph): boolean => !!cd.pasDePageVide && g.length === 1 && !refusDoubleEntiere(x);
      const maigre = !!cd.recadrage && g.length <= 2 && !g.some((x) => pleinDef(x) || (g.length === 1 && tientDouble(x)) || (!!x.v2?.recadrable && x.dpi.demi >= 200) || x.id === sommetId || entiere(x));
      const rs0 = noyee || g.length > v.max || (sommetId && g.length > 1 && g.some((x) => x.id === sommetId)) ? [] : recettesV2(g, sommetId, cd.dpiDouble150, mode, !!cd.recadrage, admise);
      /* CG-78 : aucune recette ne laisse une page sans photo (la double entière, sinon le dernier recours qui coûte) */
      const rs = cd.pasDePageVide ? sansPageVide(rs0, g) : rs0;
      /* M-32 : admise, la belle photo est le HÉROS de la double : seules les recettes qui la posent en héros (la plus grande) restent */
      const rsH = admise ? rs.filter(([, sp]) => [...(sp.photos ?? []), ...(sp.gauche?.photos ?? []), ...(sp.droite?.photos ?? [])].some((p) => p.id === admise.id && (p.role === "heros" || p.role === "pleine" || p.role === "double"))) : rs;
      if (!rsH.length) memo.set(k, null);
      else {
        /* N-46 : le gabarit LIBRE (la pose choisit) coupe les très larges quand elles se mêlent aux verticales : il coûte plus ; M-08 : une
           très large où l'on voit des gens ne devient pas une bande fine dans une double chargée */
        const U = g.filter((x) => x.r >= 1.6 && !x.v2?.recadrable), V = g.filter((x) => x.r <= 0.9 || !!x.v2?.recadrable);
        /* N-49 : une photo seule sur sa page qui ne tient PAS la pleine page laisse une page presque vide : elle coûte */
        /* N-49 : une double à une ou deux photos dont aucune ne tient une page (ni pleine page, ni très large en double) reste presque vide */
        const petiteRespiration = g.length <= 2 && !g.some((x) => pleinDef(x) || tientDouble(x) || (!!x.v2?.recadrable && x.dpi.demi >= 200) || entiere(x)) ? R2.PEN_SEULE_PETITE * (cd.recadrage ? 3 : 1) : 0;
        /* v2.1 (M-07 dure) : une photo seule sur sa page, la page d'en face vide : jamais */
        /* CG-66 (réglage `rythme`) : le pic du chapitre seul sur sa page, la page d'en face habillée de sa couleur, est la respiration voulue */
        const picSeul = (x: Recette) => !!cd.rythme && x[1].idee === "seule" && g.length === 1 && pics.has(g[0].id);
        const pageVide = (x: Recette) => (cd.recadrage && x[1].type === "pages" && (!(x[1].gauche?.photos?.length) || !(x[1].droite?.photos?.length)) && !picSeul(x) ? 6 : 0);
        const toutCadre = (x: Recette) => (cd.recadrage && (x[1].idee === "libre" || x[1].idee === "dense") && g.some((y) => y.v2?.zone21?.toutLeCadre) ? 3 : 0);   // N-57 : une photo dont tout le cadre compte va en bande ou en grand, pas dans un gabarit libre
        /* N-46, N-57 : une très large qui ne se recadre pas ne tient une page qu'en BANDES (deux ou trois, seules) : seule sur sa page, ou mêlée à
           d'autres formats, elle serait rognée en largeur ou laisserait la page à moitié vide */
        const rigide = (y: Ph) => y.r >= 1.6 && !y.v2?.recadrable;
        const pageRigide = (x: Recette) => {
          if (!cd.recadrage || x[1].type !== "pages") return 0;
          let c = 0;
          for (const cote of [x[1].gauche, x[1].droite]) {
            const ps = (cote?.photos ?? []).map((p) => g.find((y) => y.id === p.id)).filter((y): y is Ph => !!y);
            const n = ps.filter(rigide).length;
            if (n && (n !== ps.length || n === 1)) c += 4;
          }
          return c;
        };
        /* DA-18 (H-09) : une paire à la minute posée de part et d'autre du pli (une page chacune) coûte : la vue et son selfie se lisent ensemble */
        const pairePli = (x: Recette) => {
          if (!cd.paireMinute || x[1].type !== "pages") return 0;
          const gauche = new Set((x[1].gauche?.photos ?? []).map((p) => p.id)), droite = new Set((x[1].droite?.photos ?? []).map((p) => p.id));
          let c = 0;
          for (let q = 0; q + 1 < g.length; q++) if (paires.has(`${g[q].id}|${g[q + 1].id}`) && ((gauche.has(g[q].id) && droite.has(g[q + 1].id)) || (droite.has(g[q].id) && gauche.has(g[q + 1].id)))) c += R2.PEN_PAIRE_PLI;
          return c;
        };
        /* CG-24 : une photo qui doit la pleine page et que la recette ne pose ni en pleine page ni en double */
        const pleinEcranCout = (x: Recette) => {
          if (!cd.pleinEcran) return 0;
          const roles = new Map([...(x[1].photos ?? []), ...(x[1].gauche?.photos ?? []), ...(x[1].droite?.photos ?? [])].map((p) => [p.id, String(p.role)]));
          return g.filter((y) => cd.pleinEcran!.has(y.id) && !["pleine", "double"].includes(roles.get(y.id) ?? "")).length * REGLAGES_ACCORDS.PEN_PLEIN_ECRAN;
        };
        /* CG-29 (02/12 soir, réglage `place`) : une page qui réunit une verticale en pied et deux très larges n'a aucune forme qui donne à la
           personne un cadre vertical (elle y serait coupée) : la recette coûte, le découpage cherche ailleurs. Seulement quand c'est la PLEINE
           d'en face qui entasse le reste sur une page : sans pleine, les photos se répartissent déjà sur deux pages et toute autre recette
           (au banc, le moment libre) pose les très larges en vignettes, pire que le mal */
        const pageEnPied = (x: Recette) => {
          if (!cd.place || x[1].type !== "pages") return 0;
          let c = 0;
          for (const [cote, face] of [[x[1].gauche, x[1].droite], [x[1].droite, x[1].gauche]] as const) {
            if (!(face?.photos ?? []).some((p) => p.role === "pleine")) continue;
            const ps = (cote?.photos ?? []).map((p) => g.find((y) => y.id === p.id)).filter((y): y is Ph => !!y);
            if (pageSansCadreVertical(ps.map((y) => ({ l: y.l, h: y.h, personnes: y.nbPers, visages: y.visages.length })))) c += REGLAGES_PLACE.PEN_PAGE_EN_PIED;
          }
          return c;
        };
        const ajuste = (x: Recette): Recette => [x[0] + pageEnPied(x) + pleinEcranCout(x) + pairePli(x) + petiteRespiration + pageVide(x) + toutCadre(x) + pageRigide(x) + (x[1].idee === "seule" && !pleinDef(g[0]) ? R2.PEN_SEULE_PETITE : 0) + (x[1].idee === "libre" ? (U.length && V.length ? 1.0 : 0) + (U.length >= 2 ? 0.8 : 0) + (cd.recadrage && g.length <= 3 && U.length && V.length ? R2.PEN_LIBRE_LARGE_MELEE : 0) : 0) + (g.length >= 4 && U.some((y) => y.nbPers > 0) ? 0.6 : 0), x[1]];
        let best = ajuste(rsH[0]);
        for (const x0 of rsH) { const x = ajuste(x0); if (x[0] < best[0]) best = x; }
        let c = best[0] + (R2.W_CIBLE * (g.length - v.cible) ** 2) / v.cible + (g.length < v.min ? 2 : 0) + (maigre ? R2.PEN_PAGE_MAIGRE_V21 : 0);
        if (v.belle && g.length >= 3 && v.belle !== admise) c += R2.PEN_BELLE_NOYEE;   // M-32 : admise avec du sens, elle n'est pas noyée
        if (g.every(estDetail) && g.length < 4) c += R2.PEN_DETAIL_SEUL;
        if (g.length >= 2) { const [a, b] = moities(g, best[1]); if (!echoOuContraste(a, b)) c += R2.PEN_NI_ECHO_NI_CONTRASTE; }
        c += coupe(j);
        /* CG-65, CG-66 (réglage `rythme`) : moins de doubles à deux photos, le pic seul en grand, la double d'avant le pic calme */
        if (cd.rythme) { let paire = false; for (let q = 0; q + 1 < g.length; q++) if (paires.has(`${g[q].id}|${g[q + 1].id}`)) paire = true; c += coutDeRythme(g, j < n ? seq[j] : null, pics, paire); }
        memo.set(k, [c, best[1]]);
      }
    }
    return memo.get(k) ?? null;
  };
  type Val = [number, [CleV2, number, Spec] | null];
  /* CG-79 (réglage `pasDePageVide`) : l'état porte aussi « la double d'avant n'avait qu'une photo » (7e place, seulement sous le réglage),
     transmis d'un chapitre à l'autre par `seuleAvant` : deux doubles d'une seule photo ne se suivent jamais */
  const ppv = cd.pasDePageVide;
  const depart: CleV2 = ppv ? [0, "G", 0, 0, 0, 0, ppv.seuleAvant ? 1 : 0] : [0, "G", 0, 0, 0, 0];
  const couches: Map<string, { cle: CleV2; v: Val }>[] = [new Map([[cleV2(depart), { cle: depart, v: [0.0, null] as Val }]])];
  for (let k = 0; k < nd; k++) {
    const nouv = new Map<string, { cle: CleV2; v: Val }>();
    for (const { cle, v: [c0] } of couches[couches.length - 1].values()) {
      const [i, cl, run, denses, chargees, recit, seule] = cle;
      for (let j = i + 1; j <= Math.min(n, i + R2.PHOTOS_MAX_SERIE); j++) {
        if (n - j < nd - k - 1) break;
        if (k === nd - 1 && j !== n) continue;
        if (coupeInterdite?.[j]) continue;
        const r = cg(i, j);
        if (r === null) continue;
        const spec = r[1], m = j - i;
        if (ppv && !relache && seule === 1 && m === 1) continue;
        /* CG-78 : une photo seule qui laisserait une page vide (la double entière refusée) n'entre qu'au dernier recours (le découpage relâché) :
           d'abord une autre coupe la réunit à une voisine du même chapitre */
        if (ppv && !relache && m === 1 && pageSansPhoto(spec)) continue;
        const run2 = spec.perdu ? 0 : run + 1;
        if (run2 > 2 && mode !== "repli-sans-DA2") continue;
        const denses2 = m >= R2.DENSE_MIN ? denses + 1 : 0;
        if (denses2 > R2.DENSES_DE_SUITE) continue;
        const chargees2 = Math.min(R2.CHARGEES_DE_SUITE + 1, m >= R2.CHARGEE_MIN ? chargees + 1 : 0);
        const recit2 = recit || m >= R2.CHARGEE_MIN ? 1 : 0;
        const classe = m <= 2 ? "G" : m >= R2.DENSE_MIN ? "D" : "M";
        let c = r[0] + (trans[`${cl}|${classe}`] ?? 0.0) + (chargees2 > R2.CHARGEES_DE_SUITE ? R2.PEN_SANS_RESPIRATION : 0);
        if (k === nd - 1 && !recit2 && n >= R2.CHARGEE_MIN) c += R2.PEN_SANS_RECIT;
        const cle2: CleV2 = ppv ? [j, classe, run2, denses2, chargees2, recit2, m === 1 ? 1 : 0] : [j, classe, run2, denses2, chargees2, recit2];
        const t = cleV2(cle2);
        const deja = nouv.get(t);
        if (!deja || c0 + c < deja.v[0]) nouv.set(t, { cle: cle2, v: [c0 + c, [cle, i, spec]] });
      }
    }
    couches.push(nouv);
  }
  const fin = [...couches[couches.length - 1].values()].filter((x) => x.cle[0] === n);
  if (!fin.length) {
    /* CG-79 : sans découpage qui évite deux doubles d'une photo de suite, la règle se relâche (le dernier recours), dit par le 4e terme
       (CG-78 : une page vide passe après un groupe de motif lâché : la règle stricte se cherche d'abord à tous les niveaux de groupes) */
    if (groupes.length) {
      const r = decouperV2(seq, nd, sommetId, mode, cd, paires, groupes.slice(0, -1), relache, ppv ? true : sansRelache);
      if (r) return r[3] ? [r[0], r[1], (r[2] ?? 0) + 1, true] : [r[0], r[1], (r[2] ?? 0) + 1];
    }
    if (ppv && !relache && !sansRelache) { const r = decouperV2(seq, nd, sommetId, mode, cd, paires, imposes, true); if (r) return [r[0], r[1], r[2], true]; }
    return null;
  }
  fin.sort((a, b) => a.v[0] - b.v[0] || (cleV2(a.cle) < cleV2(b.cle) ? -1 : 1));
  let cur = fin[0];
  const out: [Ph[], Spec][] = [];
  for (let k = nd; k > 0; k--) {
    const [prec, i, spec] = cur.v[1]!;
    out.push([seq.slice(i, cur.cle[0]), spec]);
    cur = couches[k - 1].get(cleV2(prec))!;
  }
  return [fin[0].v[0], out.reverse()];
}

/**
 * Les PAIRES (N-50) et la PETITE ENTORSE (N-52, D7) : une pancarte ou un détail rejoint son sujet (même journée, une heure au plus),
 * en bougeant de `ENTORSE_PLACES` places au plus (une double) ; un portrait et l'ambiance voisine du même moment forment une paire.
 * Le chapitre ne change jamais. Rend la suite réordonnée et les paires (« a|b », voisines dans la suite).
 */
export function pairesEtEntorses(seq: readonly Ph[], journal: Decision[], ou: string, paireMinute = false): { seq: Ph[]; paires: Set<string> } {
  const R2 = REGLAGES_V2;
  const l = [...seq];
  const paires = new Set<string>();
  const jour = (x: Ph) => (x.date ?? x.ancre ?? "").slice(0, 10);
  const minutes = (a: Ph, b: Ph) => (a.date && b.date ? Math.abs(T(a.date).getTime() - T(b.date).getTime()) / 60000 : Infinity);
  const pancarte = (x: Ph) => !!x.lieuLu && x.nbPers === 0 && x.plan !== "large";
  for (const x of [...l]) {
    const detail = estDetail(x), panneau = pancarte(x);
    if (!detail && !panneau) continue;
    const ok = (y: Ph) => y !== x && jour(y) === jour(x) && minutes(x, y) <= R2.PAIRE_MINUTES && !estDetail(y) && !pancarte(y)
      && (detail ? y.plan === "large" || y.plan === "moyen" : y.sujet === "paysage" || y.sujet === "lieu" || y.nbPers > 0);
    const cands = l.filter(ok).sort((a, b) => minutes(x, a) - minutes(x, b) || a.ordre - b.ordre);
    const y = cands[0];
    if (!y) continue;
    const ix = l.indexOf(x), iy = l.indexOf(y);
    if (Math.abs(ix - iy) > 1 && Math.abs(ix - iy) <= R2.ENTORSE_PLACES) {
      l.splice(ix, 1);
      l.splice(l.indexOf(y) + 1, 0, x);
      journal.push({ quoi: "petite entorse", ou, detail: `${x.nom} rejoint ${y.nom} (${panneau ? "pancarte + sujet" : "large + détail"}, ${Math.round(minutes(x, y))} min, même journée)`, regles: ["N-52", "N-50", "D7"] });
    }
    const a = l.indexOf(y), b = l.indexOf(x);
    if (Math.abs(a - b) === 1) paires.add(a < b ? `${y.id}|${x.id}` : `${x.id}|${y.id}`);
  }
  for (let i = 0; i + 1 < l.length; i++) {
    const a = l[i], b = l[i + 1];
    const portrait = (x: Ph) => x.nbPers > 0 && x.sujet === "personnes";
    const ambiance = (x: Ph) => x.nbPers === 0 && (x.sujet === "paysage" || x.sujet === "lieu");
    if (a.moment && a.moment === b.moment && ((portrait(a) && ambiance(b)) || (portrait(b) && ambiance(a)))) paires.add(`${a.id}|${b.id}`);
    /* DA-18 (H-07, H-09, réglage `paireMinute`) : deux photos prises à `PAIRE_SECONDES` au plus, au même lieu (ville du GPS) et pas presque
       identiques (la sélection a déjà gardé l'élue d'un presque-identique) forment une PAIRE : une vue et son selfie, un panneau et sa fleur */
    else if (paireMinute && a.date && b.date && Math.abs(T(b.date).getTime() - T(a.date).getTime()) / 1000 <= R2.PAIRE_SECONDES
      && (!a.ville || !b.ville || a.ville === b.ville) && distanceEmpreinte(a.v2?.empreinte ?? null, b.v2?.empreinte ?? null) > R2.QUASI_IDENTIQUE_BITS) {
      paires.add(`${a.id}|${b.id}`);
      journal.push({ quoi: "paire", ou, detail: `${a.nom} et ${b.nom} : prises à ${Math.round(Math.abs(T(b.date).getTime() - T(a.date).getTime()) / 1000)} s, au même lieu, pas presque identiques : posées ensemble`, regles: ["DA-18"] });
    }
  }
  return { seq: l, paires };
}

/* ─────────────────────────── la répartition des doubles par chapitre ─────────────────────────── */

type Repartition = Map<number, [number, [Ph[], Spec][]]>;

/** Le coût, les doubles, et (DA-19) le nombre de groupes de motif lâchés pour que le découpage tienne (absent = aucun). */
type Decoupe = [number, [Ph[], Spec][], number?, boolean?] | null;
/** Les découpages déjà calculés (ils ne dépendent pas du nombre de pages) et le mode retenu par chapitre (N-36), pour la trace. */
type Memoire = { decoupes: Map<string, Decoupe>; modes: Map<number, Mode>; minK?: Map<number, number> };

/** D-TRA-04 + DA-2 + DA-9 : la répartition des doubles par chapitre et le découpage. `etendu` (N-36) : un nombre de doubles que les
 *  recettes du banc ne savent pas faire est tenté avec le repli ; jamais quand les recettes du banc suffisent (fidélité au banc). */
/** `seuleAvant` (CG-79, réglage `pasDePageVide`) : la double qui précède le chapitre n'a qu'une photo (son ouverture). */
type Decoupeur = (seq: Ph[], nd: number, sommetId: string | null, mode: Mode, seuleAvant?: boolean) => Decoupe;

function composerChapitres(chaps: number[], seqs: Map<number, Ph[]>, ouvertures: Map<number, Ph | null>, ndDispo: number, sommet: Ph | null, avant: number, etendu: boolean, mem: Memoire, dec: Decoupeur = decouper): Repartition | null {
  const R = REGLAGES_COMPO;
  const brutTot = chaps.reduce((s, c) => s + seqs.get(c)!.length + 1, 0);
  const brut = new Map(chaps.map((c) => [c, (ndDispo * (seqs.get(c)!.length + 1)) / brutTot]));
  const options = new Map<number, Map<number, [number, [Ph[], Spec][], number | null]>>();
  for (const c of chaps) {
    const o = new Map<number, [number, [Ph[], Spec][], number | null]>();
    options.set(c, o);
    const seq = seqs.get(c)!;
    const ouv = !!ouvertures.get(c);
    /* N-34 (18/11) : un chapitre sans autre photo que son ouverture prend UNE double (decider.py lui en comptait deux, une vide) */
    if (!seq.length) { o.set(ouv ? 1 : 0, [R.ECART_REPARTITION * Math.abs((ouv ? 1 : 0) - brut.get(c)!), [], null]); continue; }
    /* M-14 : en repli seulement, un grand chapitre peut prendre plus de doubles que le banc (12) : sinon un gros lot n'a aucune taille */
    const kMax = etendu ? R.DOUBLES_CHAPITRE_MAX_REPLI : R.DOUBLES_CHAPITRE_MAX;
    const lache = new Map<number, number>();
    for (let k = ouv ? 2 : 1; k <= Math.min(kMax, seq.length + 1); k++) {
      const nD = k - (ouv ? 1 : 0);
      if (nD < 1) continue;
      let r: Decoupe = null;
      for (const mode of etendu ? (["banc", "repli", "repli-sans-DA2"] as const) : (["banc"] as const)) {
        const cle = `${nD}|${mode}|${sommet?.id ?? ""}|${seq.map((x) => x.id).join(",")}${ouv ? "|o" : ""}`;
        if (!mem.decoupes.has(cle)) mem.decoupes.set(cle, dec(seq, nD, sommet ? sommet.id : null, mode, ouv));
        r = mem.decoupes.get(cle) ?? null;
        if (r) { if (mode !== "banc") mem.modes.set(c, mode); break; }
      }
      if (r === null) continue;
      /* DA-19 : un nombre de doubles qui lâche un groupe de motif ne passe qu'après ceux qui les tiennent tous (voir plus bas) */
      lache.set(k, r[2] ?? 0);
      let idx: number | null = null;
      r[1].forEach(([g], i) => { if (sommet && g.includes(sommet)) idx = i + 1; });
      o.set(k, [r[0] + R.ECART_REPARTITION * Math.abs(k - brut.get(c)!), r[1], idx]);
    }
    /* DA-19 : seuls restent les nombres de doubles qui lâchent le moins de groupes de motif (aucun quand c'est possible) */
    const moinsLache = Math.min(Infinity, ...lache.values());
    for (const [k, l] of lache) if (l > moinsLache) o.delete(k);
  }
  /* v2 : le plus petit nombre de doubles qui tient chaque chapitre (la table de densité et le rythme le bornent) */
  mem.minK = new Map(chaps.map((c) => [c, Math.min(Infinity, ...options.get(c)!.keys())]));
  const nPl = ndDispo + avant + 1;
  let acc = new Map<number, [number, Repartition]>([[0, [0.0, new Map()]]]);
  for (const c of chaps) {
    const nv = new Map<number, [number, Repartition]>();
    for (const [t, [c0, choix]] of acc) {
      for (const [k, [ck, res, idx]] of options.get(c)!) {
        if (t + k > ndDispo) continue;
        let cs = ck;
        if (idx !== null) cs += 30 * Math.max(0.0, Math.abs((avant + t + idx) / (nPl - 1) - R.SOMMET_VISE) - 0.05);
        const deja = nv.get(t + k);
        if (!deja || c0 + cs < deja[0]) nv.set(t + k, [c0 + cs, new Map([...choix, [c, [k, res]]])]);
      }
    }
    acc = nv;
  }
  return acc.get(ndDispo)?.[1] ?? null;
}

/* ─────────────────────────── le magazine ─────────────────────────── */

const MOTS_GENERIQUES = new Set(["park", "parc", "national", "marine", "garden", "gardens", "botanic", "royal", "building", "service", "municipal", "lifeguard",
  "forest", "the", "of", "de", "du", "la", "le", "des", "beach", "plage", "centre", "center", "museum", "musée"]);
/* E (recette du 18/11) : les mots de PANNEAU qui ne nomment aucun lieu à eux seuls (« View » n'est pas un chapitre) : ni porteurs, ni titres */
const MOTS_DE_PANNEAU = new Set(["view", "views", "point", "lookout", "vista", "viewpoint", "exit", "entrance", "entry", "welcome", "parking", "car",
  "road", "street", "way", "walk", "trail", "track", "drive", "north", "south", "east", "west", "info", "information", "visitor", "visitors", "toilets",
  "open", "closed", "sortie", "entrée", "accueil", "bienvenue", "belvédère", "vue", "nord", "sud", "est", "ouest", "rue", "route", "chemin",
  "and", "et", "les", "aux", "une"]);
/** Les mots PORTEURS d'un nom de lieu : trois lettres au moins, ni générique, ni mot de panneau. */
export const motsPorteurs = (nom: string): string[] =>
  (nom.match(/[A-Za-zÀ-ÿ']{3,}/g) ?? []).filter((m) => !MOTS_GENERIQUES.has(m.toLowerCase()) && !MOTS_DE_PANNEAU.has(m.toLowerCase()));

/** M-14 : une composition vraiment impossible, dite en mots d'atelier (jamais un message technique à l'écran). */
export class ImpasseComposition extends Error {
  constructor(readonly phrase: string, readonly cause: string, readonly geste: string, readonly technique: string) { super(technique); }
}

/** M-14 : « 60 pages impossible avec 85 photos : 48 pages proposées ». */
export function phraseAjustement(demandee: "tout" | number, obtenue: number, photos: number): string {
  const avec = `${photos} photo${photos > 1 ? "s" : ""}`;
  return demandee === "tout"
    ? `Tout garder impossible avec ${avec} : ${obtenue} pages proposées`
    : `${demandee} pages impossible avec ${avec} : ${obtenue} pages proposées`;
}

export type Contexte = {
  P: Map<string, Ph>;
  cand: Ph[];
  /** Le nom thématique de chaque chapitre (voyage lu, fiche, ou le temps) : le repli de M-05. */
  chapNom: Map<number, string>;
  /** Le titre de chapitre imposé par la fiche (les étapes saisies : elles priment, M-05). */
  chapFiche: Map<number, string>;
  /** Faut-il nommer les chapitres par leurs lieux (thème road trip, M-05) ? */
  parLieux: boolean;
  lieux: { chapitres: Record<number, { lieu: string; preuve: string; detail: string }>; ancre: Record<string, string> } | null;
  fiche: Fiche;
  titre: string;
  /** Le mot de la page 1 et de la 1re de couverture : le pays lu, sinon le titre (D30 : un fait). */
  motTitre: string;
  profil: string;
  sobre: boolean;
  style: StyleMagazine | null;
  couverture: { premiere: string[]; quatrieme: string[] } | null;
  /** C22 (30/11) : le gabarit du MODÈLE de couverture préféré par le client (`gabaritDuModele`), ou absent : l'ordre du banc. */
  gabaritModele?: string | null;
  /** 03/12 (CG-40, réglage `dossierClient`) : un couple : la dernière page montre les deux ensemble. Absent = la règle d'avant. */
  couple?: boolean;
  /** 03/12 (CG-42 à CG-48, réglage `couvertures`) : le mot-titre et l'année des couvertures vues chez Mathias ; présent = les trois humeurs
   *  (`couvertures.ts`) remplacent les couvertures du banc, et aucune photo de couverture ne revient dans le corps. Absent = la règle d'avant. */
  couvertures?: { mot: string; annee: string | null; /** v3 (CG-63) : la lumière des photos, sous `couverturesV3` seulement */ lumiere?: { eclairees: ReadonlySet<string>; contreJour: ReadonlySet<string> } } | null;
  /** CG-120 (04/12, réglage `couvertureRetenueSeule`) : les photos qu'une première pose a refusées en 1re de la couverture retenue (proposition
   *  retirée : visage coupé, titre illisible) ; elles ne sont plus proposées en 1re de couverture. Absent = aucune. */
  horsCouverture?: ReadonlySet<string> | null;
  /** CG-81 (réglage `couverturesDabord`, taille proposée par la machine) : la taille pour N photos du corps (N-62). Absent = la taille de la fiche. */
  tailleMachine?: ((n: number) => number) | null;
  /** CG-86, CG-87 (réglage `recit`) : le titre de chaque chapitre lu par le récit, ses choix et sa raison ; les trajets. Absent = la règle d'avant. */
  recit?: { titres: ReadonlyMap<number, { titre: string; choix: ChoixTitre[]; raison: string }>; trajets: ReadonlySet<string> } | null;
  /** v2 (absent = v1) : les réglages, les paramètres du profil, l'ordre de sortie et la taille du groupe comptée. */
  v2?: { reglages: ReglagesV2; profil: ParametresProfil; groupe: number; ordreDeSortie: (l: readonly Ph[]) => Ph[]; stylise: boolean } | null;
};

export type LieuPhoto = { n: number; type: string; idee: string; role: string };

export type ResultatTrame = {
  trame: Trame & { faits: string[]; sommet: string | null; chapitres: Record<string, { titre: string; statut: string; repli: string }>; m10: unknown[] };
  pages: number;
  /** v2 : les paires (N-50) gardées ensemble. */
  paires?: string[];
  chapitres: ChapitreCompo[];
  journal: Decision[];
  /** La place et la raison de chaque photo (M-02). */
  place: Map<string, string>;
  /** E (18/11) : la même place, en données (pour la dire en mots d'atelier). */
  lieu: Map<string, LieuPhoto>;
  /** M-14 : la taille demandée était infaisable : la plus proche a été prise. */
  ajustement: { demandee: "tout" | number; obtenue: number; photos: number } | null;
  nommees: Set<string>;
  propositions: CouvertureTrame[];
  /** v2 : pour chaque double, « N photos ici parce que… ». */
  doubles: PourquoiDouble[];
  /** CG-81 : la taille recomptée sur le corps (absente = celle de la fiche). */
  tailleCorps?: number;
  /** CG-92 (réglage `titresJustes`) : les choix offerts pour chaque titre. */
  titres?: ChoixDeTitreCompo[];
};

export function construireTrame(ctx: Contexte, journal: Decision[]): ResultatTrame {
  const R = REGLAGES_COMPO;
  const { P, cand } = ctx;
  const tous_ = [...P.values()];
  const datees = tous_.filter((x) => x.date).map((x) => T(x.date!));
  datees.sort((a, b) => a.getTime() - b.getTime());
  const periode = datees.length ? plageFr(datees[0], datees[datees.length - 1]) : "";
  const nbJours = datees.length ? Math.round((Date.parse(datees[datees.length - 1].toISOString().slice(0, 10)) - Date.parse(datees[0].toISOString().slice(0, 10))) / 86400000) + 1 : 0;

  /* 1. les ancres des photos sans date (la vignette repère qu'elles rejoignent, S-133) */
  if (ctx.lieux) for (const [f, rep] of Object.entries(ctx.lieux.ancre)) {
    const x = P.get(f), r = P.get(rep);
    if (x && r && r.date) x.ancre = `${r.date}~`;
  }

  /* 3. page 1, dernière page, photo de l'itinéraire */
  const chrono = (a: Ph, b: Ph) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : 0);
  const premierChap = Math.min(...cand.filter((x) => x.chap).map((x) => x.chap!), Infinity);
  const ch1 = cand.filter((x) => x.chap === (Number.isFinite(premierChap) ? premierChap : 1) && x.date).sort(chrono);
  const mom: (string | null)[] = [];
  for (const x of ch1) if (!mom.includes(x.moment)) mom.push(x.moment);
  const trois = new Set(mom.slice(0, 3));
  let debut = ch1.filter((x) => trois.has(x.moment) && pleinDef(x));
  if (!debut.length) debut = ch1.filter((x) => trois.has(x.moment) && !x.msg);
  /* N-35 (18/11) : sans photo datée au premier chapitre (lot sans date), la page 1 se prend parmi les premières candidates */
  if (!debut.length) debut = [...cand].sort((a, b) => a.ordre - b.ordre).slice(0, 12).filter((x) => !x.msg);
  if (!debut.length) debut = cand.slice(0, 1);
  const page1 = maxPar(debut, (x) => x.s + (x.calme === "haut" ? 0.12 : 0));
  /* CG-81 (réglage `couverturesDabord`) : les couvertures se choisissent ici, AVANT la dernière page et la taille ; sans le réglage, à leur
     place d'avant (après le découpage), à l'identique */
  /** M-04 : la taille du groupe : la fiche, sinon le groupe lu (v2), sinon le plus grand nombre de visages compté au moins trois fois. */
  const groupeDuLot = (): number => {
    const V2 = ctx.v2 ?? null;
    const visN = new Map<number, number>();
    for (const x of P.values()) visN.set(x.visages.length, (visN.get(x.visages.length) ?? 0) + 1);
    let G = 0;
    for (let k = 2; k <= 8; k++) { let n = 0; for (const [kk, v] of visN) if (kk >= k) n += v; if (n >= 3) G = k; }
    if (ctx.fiche.personnes && ctx.fiche.personnes >= 1) G = ctx.fiche.personnes;
    else if (V2 && V2.groupe) G = V2.groupe;
    return G;
  };
  const choisirCouvertures = (derniere: Ph | null): { props: CouvertureTrame[] } => {
    const V2 = ctx.v2 ?? null;
    /* 7. M-03 / M-04 : trois couvertures simples (l'atelier les reprendra) ; la fiche dit la taille du groupe, sinon on la compte */
    const G = groupeDuLot();
    const notesC = cand.map((x) => x.s).sort((a, b) => b - a);
    const seuilFort = notesC.length ? notesC[Math.max(0, Math.trunc(0.25 * cand.length) - 1)] : 0;
    const couvOk = (x: Ph): boolean => {
      /* v2 (comptage exact, fin du « groupe = 3 ») : tout le groupe = le nombre de personnes LU, sinon les visages */
      const toutLeGroupe = G ? (V2 ? x.nbPers >= G : x.visages.length >= G) : false;
      return pleinDef(x) && x.s >= seuilFort && ((x.nbPers === 0 && !x.visages.length) || toutLeGroupe) && x !== derniere && x !== page1;
    };
    let candidates = cand.filter(couvOk).sort((a, b) => (b.s + (b.calme === "haut" ? 0.1 : 0)) - (a.s + (a.calme === "haut" ? 0.1 : 0)));
    /* v2 : le CLASSEMENT des candidates couverture lu par l'IA passe devant la note (M-03), quand il existe */
    if (V2) candidates = [...candidates].sort((a, b) => (a.v2?.ia?.rangCouverture ?? 99) - (b.v2?.ia?.rangCouverture ?? 99));
    const sansGens = cand.filter((x) => pleinDef(x) && x.nbPers === 0 && !x.visages.length && x !== page1 && x !== derniere).sort((a, b) => b.s - a.s);
    const props: CouvertureTrame[] = [];
    const pris = new Set<string>();
    /* C22 (30/11) : chaque proposition reçoit SA liste de gabarits préférés, la même tournée d'un cran (têtes différentes) ; le modèle du
       client, s'il y en a un, est la tête de la PREMIÈRE. Sans modèle, la première garde l'ordre du banc (CV-01, CV-03, CV-04) */
    const ordreCouv = ordreGabaritsProposes(ctx.gabaritModele ?? null);
    const gabaritsDe = (k: number): string[] => gabaritsTournes(ordreCouv, k);
    /* la première proposition au gabarit du modèle reçoit autant de photos de 4e que ce gabarit a de cadres en 4e (sinon un cadre vide la
       ferait retirer) ; les autres en gardent deux, comme le banc */
    const gModele = ctx.gabaritModele ? gabaritCouverture(ctx.gabaritModele) : null;
    const quatriemesPour = (k: number): number => (k === 0 && gModele ? cadresPhotoSurFace(gModele, "quatrieme") : QUATRIEME_DU_BANC);
    /* M-10 : la couverture choisie par l'atelier est la première proposition, telle quelle */
    if (ctx.couverture && ctx.couverture.premiere.some((id) => P.has(id))) {
      const pr = ctx.couverture.premiere.filter((id) => P.has(id)), q = ctx.couverture.quatrieme.filter((id) => P.has(id));
      props.push({ type: "atelier", premiere: pr, quatrieme: q, gabarits: gabaritsDe(0), titre: ctx.motTitre, sous_titre: periode || null, raison: "M-10 : la couverture choisie par l'atelier" });
      for (const id of [...pr, ...q]) pris.add(id);
      candidates = candidates.filter((x) => !pris.has(x.id));
    }
    /* CG-43, CG-44 (réglage `couvertures`) : trois humeurs, le côté à fond perdu qui alterne ; la couverture choisie par l'atelier (M-10) prime */
    if (ctx.couvertures && !props.length) {
      const r = troisCouvertures({ cand, tous: tous_, pleinDef, exclues: new Set([page1?.id, derniere?.id, ...(ctx.horsCouverture ?? [])].filter((x): x is string => !!x)), groupe: G, titre: ctx.couvertures.mot, annee: ctx.couvertures.annee, ...(ctx.couvertures.lumiere ? { lumiere: ctx.couvertures.lumiere } : {}), ...(ctx.v2?.reglages.notesJustes ? { sansBras: true } : {}), ...(ctx.v2?.reglages.uneFamilleEnsemble ? { familleEnsemble: true } : {}) });
      for (const p of r.props) { props.push(p); for (const id of [...p.premiere, ...(p.quatrieme ?? [])]) pris.add(id); journal.push({ quoi: "couverture", ou: MOT_HUMEUR[p.humeur], detail: p.raison ?? "", regles: ["CG-43", "CG-44", "CG-45", "CG-48"] }); }
      for (const ph of r.phrases) journal.push({ quoi: "couverture", ou: "humeurs", detail: ph, regles: ["CG-43", "CG-48"] });
      candidates = [];
    }
    for (const x of candidates) {
      if (props.length === 3) break;
      if (pris.has(x.id) || props.some((p) => P.get(p.premiere[0])?.chap === x.chap)) continue;
      const k = props.length;
      const q = sansGens.filter((y) => !pris.has(y.id) && y !== x).slice(0, quatriemesPour(k));
      pris.add(x.id); for (const y of q) pris.add(y.id);
      props.push({
        /* DA-11 : avec le réglage `passants`, le type dit ce que la lecture compte (un duo, des personnes), pas seulement les visages mesurés */
        type: V2?.reglages.passants ? (x.nbPers === 2 ? "duo" : x.nbPers > 0 ? "personnes" : "lieu") : x.visages.length ? "personnes" : "lieu", premiere: [x.id], quatrieme: q.map((y) => y.id), gabarits: gabaritsDe(k),
        titre: ctx.motTitre, sous_titre: periode || null,
        raison: `M-03 : un temps fort (note dans le quart le meilleur) ; M-04 : ${x.visages.length ? `tout le groupe (${x.visages.length} visages)` : "aucune personne"} ; 4e sans personne${k === 0 && gModele ? ` ; C22 : le modèle du client (${gModele.id})` : ""}`,
      });
    }
    journal.push({ quoi: "couverture", ou: "groupe du projet", detail: ctx.fiche.personnes ? `${G} personnes (saisi dans la fiche)` : `${G} personnes (le plus grand groupe compté au moins 3 fois)`, regles: ["M-04"] });
    return { props };
  };
  const couverturesDabord = !!ctx.v2?.reglages.couverturesDabord;
  const couvAvant = couverturesDabord ? choisirCouvertures(null) : null;
  /* CG-107 (réglage `couvertureRetenueSeule`) : seule la couverture RETENUE (la première proposition) garde ses photos hors du corps ; les
     autres sont des variantes, leurs photos restent disponibles */
  const retenueSeule = !!ctx.v2?.reglages.couvertureRetenueSeule;
  const horsDesCouvertures = (props: readonly CouvertureTrame[]): Set<string> => (ctx.couvertures ? horsDuCorps(retenueSeule ? props.slice(0, 1) : props, tous_) : new Set([...props[0].premiere, ...(props[0].quatrieme ?? [])]));
  const horsAvant: ReadonlySet<string> = couvAvant?.props.length ? horsDesCouvertures(couvAvant.props) : new Set<string>();
  if (couvAvant) journal.push({ quoi: "couverture", ou: "ordre", detail: `CG-81 : les ${couvAvant.props.length} couvertures choisies avant la dernière page et la taille ; ${horsAvant.size} photo(s) gardées hors du corps avant de compter les pages`, regles: ["CG-81"] });
  const tous = cand.filter((x) => x.date).sort(chrono);
  const seuil = tous.length ? tous[Math.trunc(tous.length * R.DERNIER_TIERS)].date! : null;
  /* CG-82 (réglage `couverturesDabord`) : la dernière page se choisit APRÈS les couvertures, hors de leurs photos */
  let finC = cand.filter((x) => x.nbPers >= 2 && x.sujet === "personnes" && x.date && seuil && x.date >= seuil && x !== page1 && !x.msg && !horsAvant.has(x.id));
  /* N-35 : sans gens dans le dernier tiers (ou sans lecture IA), la plus forte du dernier tiers ; sans date, la plus forte des dernières */
  if (!finC.length) finC = seuil ? cand.filter((x) => x.date && x.date >= seuil && x !== page1 && !x.msg && !horsAvant.has(x.id)) : [...cand].sort((a, b) => a.ordre - b.ordre).slice(-12).filter((x) => x !== page1 && !horsAvant.has(x.id));
  let derniere = maxPar(finC, (x) => x.s + (pleinDef(x) ? 0.3 : 0) + (x.nbPers >= 3 ? 0.05 : 0));
  /* DA-17 (H-11, réglage `derniere` = « dernier_moment ») : la dernière page ferme sur le dernier moment fort : la photo la plus tardive
     du dernier jour photographié dont la note atteint `DERNIERE_FORTE` ; sans elle, les gens ensemble (S-055) */
  let derniereRegle = "les gens ensemble, du dernier tiers";
  /** DA-17 : la photo du dernier moment fort (avant que CG-40 ne lui préfère le couple) ; CG-82 la garde dans le corps */
  let finDuVoyage: Ph | null = null;
  if (ctx.v2?.reglages.derniere === "dernier_moment") {
    /* 01/12 au soir (retour de Mathias : « la fin boucle le voyage ») : la dernière photo du voyage est souvent prise à contre-jour ou à
       travers un hublot ; la mesure locale la dit FLOUE (réserve « à ton œil », N-41) alors que la lecture IA la juge forte. Elle compte
       ici quand son intérêt ET sa force d'image lus atteignent `DERNIERE_FORTE` ; pour une photo nette, la note du lot (x.s) suffit.
       Le dernier jour est celui du voyage, réserve « à ton œil » comprise. */
    const F = REGLAGES_V2.DERNIERE_FORTE;
    const iaForte = (x: Ph) => (x.v2?.ia?.interet ?? 0) >= F && (x.v2?.ia?.forceImage ?? 0) >= F;
    const repechable = (x: Ph) => !!x.v2?.floue && x.reserve?.[1] === "N-41, S-003" && !x.ecart && !x.msg && iaForte(x);
    const pool = [...tous, ...tous_.filter((x) => x.date && repechable(x))].filter((x) => !horsAvant.has(x.id)).sort(chrono);
    if (pool.length) {
      const jour = pool[pool.length - 1].date!.slice(0, 10);
      const fortes = pool.filter((x) => x.date!.slice(0, 10) === jour && (x.s >= F || repechable(x)) && x !== page1 && !x.msg);
      if (fortes.length) {
        derniere = fortes[fortes.length - 1];
        finDuVoyage = derniere;
        derniereRegle = "le dernier moment fort du dernier jour";
        if (derniere.reserve) { derniereRegle += ` (mesurée floue, lue forte par l'IA : intérêt ${(derniere.v2?.ia?.interet ?? 0).toFixed(2)}, force ${(derniere.v2?.ia?.forceImage ?? 0).toFixed(2)})`; derniere.reserve = null; }
        /* CG-116 (réglage `formeAvantFond`, avec DA-21) : la dernière photo forte est HORIZONTALE : en bandeau, elle laisserait deux grandes
           bandes vides sur la dernière page. Une VERTICALE forte du même dernier jour, qui tient la pleine page, ferme alors le magazine ;
           l'horizontale reste au corps (CG-82). Sans verticale, le bandeau de DA-21, comme avant. */
        const alt = ctx.v2.reglages.formeAvantFond && ctx.v2.reglages.derniereBandeau && derniere.couchee
          ? fortes.filter((x) => !x.couchee && pleinDef(x) && !x.reserve && !x.ecart
            /* « qui tient la pleine page » : sa zone et, sous `coupesSures`, ses boîtes « principal » y restent (sinon une faute CG-102 sur la dernière page) */
            && tientLaPleine({ l: x.l, h: x.h, zone: x.zone }, ctx.v2?.reglages.coupesSures ? garderDe(x, "principal") : [])).at(-1) : undefined;
        if (alt) {
          derniereRegle = `le dernier moment fort du dernier jour qui tient la page : ${derniere.nom} est horizontale (en bandeau, deux bandes vides) et reste au corps ; ${alt.nom}, verticale du même jour, ferme le magazine (CG-116)`;
          derniere = alt;
        }
      }
    }
  }
  /* CG-128 (réglage `uneFamilleEnsemble`) : un groupe de plus de deux ferme sur les gens du voyage ENSEMBLE (deux au moins, au mieux tout
     le groupe), du dernier jour ou de l'avant-dernier ; la photo du dernier moment (DA-17, CG-116) reste au corps (CG-82). Sans une telle
     photo, la règle du dernier moment garde la page, et le journal le dit */
  if (ctx.v2?.reglages.uneFamilleEnsemble) {
    const Gf = groupeDuVoyage(groupeDuLot(), tous_);
    if (Gf > 2) {
      const jours = [...new Set(tous.map((x) => x.date!.slice(0, 10)))].sort();
      const deux = new Set(jours.slice(-2)), dernierJour = jours[jours.length - 1];
      /* sous `formeAvantFond` (CG-116), la photo des gens ensemble doit TENIR la pleine page : une horizontale y retomberait en bandeau
         avec deux bandes vides, le défaut que Mathias a refusé le 04/12 ; elle reste alors au corps (05/12) */
      const tientPage = (x: Ph) => !ctx.v2!.reglages.formeAvantFond || (!x.couchee && pleinDef(x) && tientLaPleine({ l: x.l, h: x.h, zone: x.zone }, ctx.v2!.reglages.coupesSures ? garderDe(x, "principal") : []));
      const ensemble = tous.filter((x) => x.nbPers >= 2 && deux.has(x.date!.slice(0, 10)) && x !== page1 && !x.msg && !x.ecart && !horsAvant.has(x.id) && tientPage(x));
      const membres = (x: Ph) => Math.min(x.nbPers, Gf);
      const tient = (x: Ph) => Number(!x.couchee && pleinDef(x));
      const duDernier = (x: Ph) => Number(x.date!.slice(0, 10) === dernierJour);
      const best = [...ensemble].sort((a, b) => membres(b) - membres(a) || tient(b) - tient(a) || duDernier(b) - duDernier(a) || b.s - a.s || (a.id < b.id ? -1 : 1))[0];
      if (best) {
        const avant = derniere;
        if (best.reserve) best.reserve = null;
        derniere = best;
        derniereRegle = `les gens du voyage ensemble (${best.nbPers} personne(s), le groupe en compte ${Gf}${best.nbPers >= Gf ? " : tout le groupe" : ""}), ${duDernier(best) ? "du dernier jour" : "de l'avant-dernier jour"}${avant && avant !== best ? ` ; ${avant.nom}, que la règle du dernier moment aurait pris, n'y est pas` : ""} (CG-128)`;
      } else derniereRegle += ` ; aucune photo des deux derniers jours ne montre les gens du voyage ensemble (deux au moins, groupe de ${Gf}) en tenant la pleine page (CG-116) : la règle du dernier moment garde la page (CG-128)`;
    }
  }
  /* CG-40 (réglage `dossierClient`) : un couple ferme sur les deux ensemble (un selfie à deux compte), la plus forte du dernier tiers ;
     la photo du dernier moment (DA-17) reste si elle les montre déjà */
  let derniereCouple = false;
  if (ctx.couple) {
    const aDeux = (x: Ph): boolean => (x.nbPers === 2 || x.visages.length === 2) && !!x.date && !!seuil && x.date >= seuil && x !== page1 && !x.msg && !x.ecart && !horsAvant.has(x.id);
    if (derniere && aDeux(derniere)) { derniereRegle += " ; elle vous montre tous les deux"; derniereCouple = true; }
    else {
      const ensemble = maxPar(cand.filter(aDeux), (x) => x.s + (pleinDef(x) ? 0.3 : 0));
      if (ensemble) { derniere = ensemble; derniereRegle = "vous deux ensemble, la plus forte du dernier tiers (couple)"; derniereCouple = true; }
    }
  }
  const cartes = tous_.filter((x) => x.sujet === "objet" && x.lieuSur && !x.ecart && x.forme === "U")
    .sort((a, b) => (Number(a.date !== null) - Number(b.date !== null)) || ((a.date ?? "") < (b.date ?? "") ? -1 : (a.date ?? "") > (b.date ?? "") ? 1 : 0));
  const carte = cartes[0] ?? null;
  if (carte) carte.reserve = null;
  const exclus = new Set<string>([page1?.id, derniere?.id, carte?.id, ...horsAvant].filter((x): x is string => !!x));
  /* CG-82 (réglage `couverturesDabord`) : le dernier moment du voyage (DA-17) que le couple (CG-40) a remplacé en dernière page ne finit
     pas en réserve : il ferme le corps du magazine (jamais sorti pour la taille) */
  const finAuCorps = couverturesDabord && finDuVoyage && finDuVoyage !== derniere && !horsAvant.has(finDuVoyage.id) && !finDuVoyage.ecart ? finDuVoyage : null;
  if (finAuCorps) {
    if (finAuCorps.chap === null) finAuCorps.chap = Math.max(0, ...cand.filter((x) => x.chap !== null).map((x) => x.chap!)) || 1;
    finAuCorps.reserve = null;
    journal.push({ quoi: "dernière page", ou: "corps", detail: `${finAuCorps.nom}, le dernier moment du voyage, cède la dernière page à ${derniere?.nom ?? "une autre"} : elle ferme le dernier chapitre au lieu de finir en réserve (CG-82)`, regles: ["CG-82", "DA-17"] });
  }
  const candC = finAuCorps && !cand.includes(finAuCorps) ? [...cand, finAuCorps] : cand;

  /* 4. les titres de chapitre (M-05) : les étapes de la fiche d'abord ; puis, pour un road trip, un nom de lieu lu deux fois dans le
        chapitre (mot non générique) ; sinon le lieu de l'IA prouvé par un panneau (sûr) ou reconnu (à vérifier) ; sinon le nom thématique */
  const chaps = [...new Set(candC.filter((x) => !exclus.has(x.id) && x.chap).map((x) => x.chap!))].sort((a, b) => a - b);
  const titreDe = new Map<number, string>(), statutDe = new Map<number, string>();
  for (const c of chaps) {
    const repli = ctx.chapNom.get(c) ?? `Chapitre ${c}`;
    const fiche = ctx.chapFiche.get(c);
    /* M-34 : un chapitre renommé dans l'Analyse garde le nom de l'atelier */
    const renomme = ctx.fiche.chapitres?.[String(c)]?.trim();
    if (renomme) { titreDe.set(c, renomme); statutDe.set(c, "sûr : renommé par l'atelier"); }
    else if (fiche) { titreDe.set(c, fiche); statutDe.set(c, "sûr : saisi dans la fiche"); }
    /* CG-87 (réglage `recit`) : le titre lu par le récit du séjour (la base, un lieu sûr, l'activité, la date) */
    else if (ctx.recit?.titres.has(c)) { const rt = ctx.recit.titres.get(c)!; titreDe.set(c, rt.titre); statutDe.set(c, `récit du séjour : ${rt.raison}`); }
    else if (!ctx.parLieux) { titreDe.set(c, repli); statutDe.set(c, "thème de l'album : nom du chapitre"); }
    else {
      /* E (18/11) : un bout de panneau (« View ») ne devient jamais un nom de chapitre. Un nom de lieu vaut un titre s'il est CONFIRMÉ
         par deux lectures (un mot porteur lu sur au moins `LIEU_LECTURES_MIN` photos du chapitre : la règle du banc, sans les mots de
         panneau), ou par le lieu de l'IA des lieux, ou s'il porte au moins `LIEU_MOTS_PORTEURS` mots porteurs (le nom entier lu) */
      const mots = new Map<string, number>();
      const noms = new Map<string, number>();
      for (const x of P.values()) {
        if (x.chap !== c || !x.lieuSur) continue;
        noms.set(x.lieuSur, (noms.get(x.lieuSur) ?? 0) + 1);
        for (const m of new Set(x.lieuSur.match(/[A-Za-zÀ-ÿ']{4,}/g) ?? [])) if (motsPorteurs(m).length) mots.set(m, (mots.get(m) ?? 0) + 1);
      }
      let best: [string, number] | null = null;
      for (const e of mots) if (!best || e[1] > best[1]) best = e;
      let entier: [string, number] | null = null;
      for (const [nom, n] of [...noms].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
        if (motsPorteurs(nom).length >= R.LIEU_MOTS_PORTEURS && (!entier || n > entier[1])) entier = [nom, n];
      }
      const iaC = ctx.lieux?.chapitres[c];
      const iaSur = (l: string) => motsPorteurs(l).length >= 1;
      if (best && best[1] >= R.LIEU_LECTURES_MIN) { titreDe.set(c, best[0]); statutDe.set(c, `sûr : lu ${best[1]} fois dans les photos du chapitre`); }
      else if (iaC?.lieu && iaC.preuve === "panneau" && iaSur(iaC.lieu)) { titreDe.set(c, casseTitre(iaC.lieu)); statutDe.set(c, `sûr : ${iaC.detail}`); }
      else if (iaC?.lieu && iaC.preuve === "reconnu" && iaSur(iaC.lieu)) { titreDe.set(c, casseTitre(iaC.lieu)); statutDe.set(c, `à vérifier : reconnu, ${iaC.detail}`); }
      else if (entier) { titreDe.set(c, entier[0]); statutDe.set(c, `sûr : nom entier lu (${motsPorteurs(entier[0]).length} mots porteurs)`); }
      else { titreDe.set(c, repli); statutDe.set(c, "repli : aucun lieu prouvé, nom thématique"); }
    }
    journal.push({ quoi: `chapitre ${c}`, ou: "titre", detail: `« ${titreDe.get(c)} » (${statutDe.get(c)}) ; repli « ${repli} »`, regles: ["M-05"] });
  }

  /* 5. la sélection : « tout garder » (M-09) ou N pages */
  const milieu = candC.filter((x) => !exclus.has(x.id) && x.chap !== null && chaps.includes(x.chap));
  const parChap = new Map(chaps.map((c) => [c, milieu.filter((x) => x.chap === c)]));
  let taille = ctx.fiche.taille ?? "tout";
  /* CG-81 (réglage `couverturesDabord`) : la taille proposée par la machine se compte sur le CORPS restant (sans les photos des couvertures) */
  let tailleCorps: number | null = null;
  if (couverturesDabord && ctx.tailleMachine && typeof taille === "number") {
    const n = candC.filter((x) => !horsAvant.has(x.id)).length;
    const t = ctx.tailleMachine(n);
    journal.push({ quoi: "taille", ou: "magazine", detail: `la taille se compte sur le corps : ${n} photos hors des couvertures (${horsAvant.size} gardées pour elles) : ${t} pages${t !== taille ? ` au lieu de ${taille}` : ""} (CG-81)`, regles: ["CG-81", "N-62"] });
    taille = t; tailleCorps = t;
  }
  let garde: Set<string>;
  let pagesVoulues: number | null;
  const V2 = ctx.v2 ?? null;
  let choisirV2: ((moy: number) => void) | null = null;
  /* v2 (DA-1, N-49) : l'ouverture de chaque chapitre (sa plus forte verticale en pleine définition) ne sort jamais pour la taille :
     sans elle, le chapitre perd son titre */
  /* DA-20 (réglage `ouvertureDebut`) : l'ouverture se choisit parmi les PREMIERS MOMENTS du chapitre : son premier jour ; un chapitre d'un
     seul jour, son premier tiers (`OUVERTURE_DEBUT_PART`). Sans photo assez forte (DA-1) au début : la meilleure pleine page du début,
     jamais une photo d'après (pas de rupture du temps). Sans aucune pleine page au début : le choix d'avant, dit au journal. */
  const ouvertureDebut = !!V2?.reglages.ouvertureDebut;
  const debutDuChapitre = (l: readonly Ph[]): Set<string> => {
    const d = l.filter((x) => x.date).sort(chrono);
    if (!d.length) return new Set(l.map((x) => x.id));
    const j0 = d[0].date!.slice(0, 10);
    const unJour = d.every((x) => x.date!.slice(0, 10) === j0);
    return new Set((unJour ? d.slice(0, Math.max(1, Math.ceil(d.length * REGLAGES_V2.OUVERTURE_DEBUT_PART))) : d.filter((x) => x.date!.slice(0, 10) === j0)).map((x) => x.id));
  };
  const choisirOuverture = (l: readonly Ph[]): { o: Ph | null; regle: "DA-1" | "DA-20" | "DA-20 repli" | "DA-20 rupture" } => {
    const fortes = l.filter((x) => pleinDef(x) && x.s >= R.OUVERTURE_MIN);
    if (!ouvertureDebut) return { o: meilleur(fortes), regle: "DA-1" };
    const debut = debutDuChapitre(l);
    const o = meilleur(fortes.filter((x) => debut.has(x.id)));
    if (o) return { o, regle: "DA-20" };
    const repli = meilleur(l.filter((x) => debut.has(x.id) && pleinDef(x)));
    if (repli) return { o: repli, regle: "DA-20 repli" };
    return { o: meilleur(fortes), regle: "DA-20 rupture" };
  };
  const ouverturesProtegees = new Set<string>();
  if (V2) for (const c of chaps) { const o = choisirOuverture(parChap.get(c)!).o; if (o) ouverturesProtegees.add(o.id); }
  /* CG-82 : le dernier moment du voyage, gardé au corps, ne sort jamais pour la taille */
  if (V2 && finAuCorps) ouverturesProtegees.add(finAuCorps.id);
  /* CG-24 (03/12, réglage `accords.pleinEcran`, sous `niveauGraphique`) : les photos qui DOIVENT aller en pleine page (tout le monde, beau
     paysage, moment important), plafonnées. Elles ne sont PAS protégées de la taille (au banc du voyage en famille, les protéger
     déplaçait les doubles voisines : 10 → 15 fautes) : une photo sortie pour la place ne force rien */
  const accordsR = V2?.reglages.niveauGraphique ? V2.reglages.accords : undefined;
  /* CG-74 (réglage `couleurUnique`) : un seul plan de couleur, seulement quand le magazine retient un accord (`accords.nuancier`) */
  const couleurUniqueV2 = !!V2?.reglages.couleurUnique && !!accordsR?.nuancier;
  const pleinEcran = new Map<string, CausePleinEcran>();
  if (V2 && accordsR?.pleinEcran) {
    const pe = choisirPleinEcran(milieu.filter((x) => !ouverturesProtegees.has(x.id)).map((x) => ({ id: x.id, tags: tagsDe(x.v2?.ia, x.nbPers), note: x.s, coeur: !!x.v2?.coeur, chapitre: x.chap, pleinDef: pleinDef(x) })), V2.groupe, milieu.length);
    for (const [k, v] of pe) pleinEcran.set(k, v);
    journal.push({ quoi: "pleine page", ou: "lot", detail: pe.size ? `${pe.size} photo${pe.size > 1 ? "s" : ""} en pleine page obligatoire (plafond ${Math.max(1, Math.floor(milieu.length * REGLAGES_ACCORDS.PLEIN_ECRAN_PART))}) : ${[...pe].map(([id, c]) => `${P.get(id)?.nom ?? id} (${c})`).join(", ")}` : "aucune photo ne doit la pleine page", regles: ["CG-24"] });
  }
  const sortie = (l: readonly Ph[]): Ph[] => (V2 ? V2.ordreDeSortie(l).filter((x) => !ouverturesProtegees.has(x.id)) : []);
  /* v2.1 (M-29, N-55, N-57) : la zone importante lue dans la carte de chaleur, et ce qui est « recadrable » */
  const modeRec = V2?.reglages.recadrage ?? "aucun";
  if (V2 && modeRec !== "aucun") for (const x of tous_) {
    if (!x.v2) continue;
    /* CG-102 (réglage `coupesSures`) : les boîtes « principal » de la lecture v7 font la zone ; sans elles, la chaleur comme avant */
    x.v2.zone21 = V2.reglages.coupesSures ? zoneV2(x, x.v2.chaleur, modeRec, garderDe(x, "principal")) : zoneV2(x, x.v2.chaleur, modeRec);
    x.v2.recadrable = recadrable(x, x.v2.zone21);
    /* M-31 (N-60) : dans le doute, on ne coupe pas une personne */
    const p = cotesProteges(x, x.v2.zone21);
    if (p) x.v2.proteges = p;
  }
  if (V2 && modeRec !== "aucun") {
    const larges = tous_.filter((x) => x.r >= 1.6 && !x.ecart);
    journal.push({ quoi: "recadrage", ou: "lot", detail: `mode ${modeRec} : ${larges.filter((x) => x.v2?.recadrable).length} très larges recadrables sur ${larges.length} ; tout le cadre compte pour ${tous_.filter((x) => x.v2?.zone21?.toutLeCadre).length} photos`, regles: ["M-29", "N-55", "N-57"] });
    const prot = tous_.filter((x) => x.v2?.proteges && !x.ecart);
    if (prot.length) journal.push({ quoi: "recadrage", ou: "lot", detail: `${prot.length} photos protégées : des personnes peut-être au bord (${prot.filter((x) => x.v2!.proteges!.gauche && x.v2!.proteges!.droite).length} jamais rognées en largeur)`, regles: ["M-31", "N-60"] });
  }
  /* N-48b : la densité visée = le milieu de la fourchette du profil, un demi-cran plus bas en sobre, plus haut en stylisé (M-06) */
  let moyenneV2 = V2 ? (V2.profil.moyenne[0] + V2.profil.moyenne[1]) / 2 + (ctx.sobre ? -0.25 : V2.stylise ? 0.25 : 0) : 0;
  if (V2) {
    garde = new Set(milieu.map((x) => x.id));
    pagesVoulues = typeof taille === "number" ? taille : null;
    if (typeof taille === "number") {
      const ndTotal = Math.floor(taille / 2) - 1 - (carte ? 1 : 0);
      const nOuv = chaps.filter((c) => parChap.get(c)!.some((x) => pleinDef(x) && x.s >= R.OUVERTURE_MIN)).length;
      const corps = Math.max(1, ndTotal - nOuv);
      let vise = 0;
      if (V2.reglages.densite === "avant") {
        /* réglage « avant » (décision 1, la densité témoin) : 2,9 photos par double, le reste en réserve « pas de place » */
        moyenneV2 = R.DENSITE_TAILLE;
        vise = rondPy(R.DENSITE_TAILLE * (ndTotal + 2)) - 3;
      } else {
        /* N-47b (décision 1, « serrée ») : la densité monte jusqu'au plafond du profil AVANT toute réserve « pas de place ». Le plafond est
           une moyenne sur TOUTES les doubles (ouvertures comprises, comme le chiffrage de la décision 1) : les doubles du corps portent le reste */
        moyenneV2 = Math.min((V2.profil.plafond * ndTotal - nOuv) / corps, Math.max(moyenneV2, (milieu.length - nOuv) / corps));
      }
      /* la sélection pour une densité donnée ; rappelée plus bas quand le découpage ne tient pas (la densité redescend d'un quart de photo) */
      choisirV2 = (moy: number) => {
        vise = V2.reglages.densite === "avant" ? rondPy(R.DENSITE_TAILLE * (ndTotal + 2)) - 3 : Math.floor(moy * corps) + nOuv;
        garde = new Set(milieu.map((x) => x.id));
        for (const x of milieu) if (x.reserve?.[1].startsWith(`taille ${taille} pages`)) x.reserve = null;
        if (milieu.length > vise) {
          const sortent = sortie(milieu).slice(0, milieu.length - vise);
          for (const x of sortent) { garde.delete(x.id); x.reserve = [`bonne photo, mais pas de place dans ${taille} pages (densité ${moy.toFixed(1)} par double)`, `taille ${taille} pages, N-47b`]; }
        }
      };
      choisirV2(moyenneV2);
      journal.push({ quoi: "taille", ou: "densité", detail: `${V2.reglages.densite === "avant" ? "densité d'avant" : "densité serrée"} : ${moyenneV2.toFixed(2)} photos par double visées, ${garde.size} gardées sur ${milieu.length}`, regles: V2.reglages.densite === "avant" ? ["D-TAI-01", "D1"] : ["N-47b", "D1", "M-09"] });
    }
  } else if (typeof taille === "number") {
    pagesVoulues = taille;
    const ndTotal = Math.floor(taille / 2) - 1;
    const vise = rondPy(R.DENSITE_TAILLE * (ndTotal + 2)) - 3;
    const taux = vise / Math.max(1, milieu.length);
    garde = new Set();
    for (const xs of parChap.values()) {
      const k = Math.max(3, rondPy(taux * xs.length));
      /* M-13 : les photos gardées par l'atelier passent avant toutes les autres ; puis la note */
      const k2 = Math.max(k, xs.filter((x) => x.gardee).length);
      for (const x of [...xs].sort((a, b) => Number(b.gardee) - Number(a.gardee) || b.s - a.s).slice(0, k2)) garde.add(x.id);
      for (const x of xs) if (!garde.has(x.id)) x.reserve = [`bonne photo, mais pas de place dans ${taille} pages (taux ${Math.round(100 * taux)} % par chapitre)`, `taille ${taille} pages, S-066`];
    }
  } else {
    garde = new Set(milieu.map((x) => x.id));
    pagesVoulues = null;
  }

  /* 6. les ouvertures (DA-1), le sommet (S-053) */
  const reglesOuverture = new Map<number, string>();
  const ouvertureDe = (c: number, interdites: ReadonlySet<string> = new Set()): Ph | null => {
    if (ouvertureDebut) {
      const ch = choisirOuverture(parChap.get(c)!.filter((x) => garde.has(x.id) && !interdites.has(x.id)));
      reglesOuverture.set(c, ch.regle);
      return ch.o;
    }
    const vs = parChap.get(c)!.filter((x) => garde.has(x.id) && pleinDef(x) && x.s >= R.OUVERTURE_MIN && !interdites.has(x.id));
    return meilleur(vs);
  };
  /* S-073 : l'ordre = la date de prise ; sinon la date estimée ; sinon l'ancre (la photo repère qu'elle rejoint) ; sinon le rang de dépôt */
  const cleTri = (x: Ph): [number, string, number] => {
    if (x.date) return [x.chap ?? 9, x.date, x.ordre];
    if (x.estimee && !x.douteuse && !x.msg) return [x.chap ?? 9, x.estimee, x.ordre];
    return [x.chap ?? 9, x.ancre ?? "0000", x.ordre];
  };
  const triOrdre = [...P.values()].sort((a, b) => {
    const A = cleTri(a), B = cleTri(b);
    return A[0] - B[0] || (A[1] < B[1] ? -1 : A[1] > B[1] ? 1 : 0) || A[2] - B[2];
  });
  const rang = new Map(triOrdre.map((x, i) => [x.id, i]));
  const enOrdre = (l: readonly string[]) => tous_.filter((x) => l.includes(x.id));

  const avant = 1 + (carte ? 1 : 0);
  const memoire: Memoire = { decoupes: new Map(), modes: new Map() };
  let cdV2: CtxDensite | null = null;
  let retraitsV2 = 0;
  const pairesV2 = new Set<string>();
  const decV2: Decoupeur = (seq, nd, sId, mode, seuleAvant) => decouperV2(seq, nd, sId, mode, { ...cdV2!, sommetId: sId, ...(cdV2!.pasDePageVide ? { pasDePageVide: { seuleAvant: !!seuleAvant } } : {}) }, pairesV2);
  const dec: Decoupeur = V2 ? decV2 : decouper;
  const composer = (interdites: ReadonlySet<string> = new Set()): { pages: number; rep: Repartition; ouvertures: Map<number, Ph | null>; sommet: Ph | null; ajustee: boolean } => {
    const ouvertures = new Map(chaps.map((c) => [c, ouvertureDe(c, interdites)]));
    const pan = enOrdre([...garde]).filter((x) => tientDouble(x) && x.nbPers === 0 && !x.corps.length && !interdites.has(x.id));
    const ordreG = enOrdre([...garde]).sort((a, b) => (a.chap! - b.chap!) || rang.get(a.id)! - rang.get(b.id)!);
    const frac = new Map(ordreG.map((x, i) => [x.id, i / Math.max(1, ordreG.length - 1)]));
    const dans = pan.filter((x) => frac.get(x.id)! >= R.SOMMET_DEBUT && frac.get(x.id)! <= R.SOMMET_FIN);
    /* v2 (N-23, N-49) : le sommet est une BELLE photo très large (note image forte) ; la plus forte de la fenêtre, sinon aucun sommet */
    const sommet = V2
      ? maxPar((dans.length ? dans : pan).filter((x) => belle(x, V2.reglages.dpiDouble150) === "double"), (x) => x.v2?.notes?.image.valeur ?? 0)
      : pan.length ? meilleur(dans.length ? dans : pan) : null;
    const seqs = new Map(chaps.map((c) => [c, parChap.get(c)!.filter((x) => garde.has(x.id) && x !== ouvertures.get(c) && !interdites.has(x.id)).sort((a, b) => rang.get(a.id)! - rang.get(b.id)!)]));
    if (V2) {
      /* N-50, N-52 : les paires, et la petite entorse qui les rapproche (même journée, une double au plus) */
      pairesV2.clear();
      for (const c of chaps) { const pe = pairesEtEntorses(seqs.get(c)!, journal, `chapitre ${c}`, !!V2.reglages.paireMinute); seqs.set(c, pe.seq); for (const k of pe.paires) pairesV2.add(k); }
      const parMoment = new Map<string, number>();
      for (const c of chaps) for (const x of seqs.get(c)!) { const k = x.moment ?? `seule:${x.id}`; parMoment.set(k, (parMoment.get(k) ?? 0) + 1); }
      const tailles = [...parMoment.values()].sort((a, b) => a - b);
      cdV2 = {
        ...(pleinEcran.size ? { pleinEcran: new Set(pleinEcran.keys()) } : {}),
        moyenne: moyenneV2, plafond: V2.profil.plafond, maxDouble: Math.min(V2.profil.maxDouble, REGLAGES_V2.PHOTOS_MAX_DOUBLE), maxSerie: Math.min(V2.profil.maxSerie, REGLAGES_V2.PHOTOS_MAX_SERIE),
        serree: V2.reglages.densite === "serree", momentTaille: parMoment, medianeMoment: tailles.length ? tailles[Math.floor(tailles.length / 2)] : 1,
        sommetId: sommet?.id ?? null, dpiDouble150: V2.reglages.dpiDouble150, recadrage: modeRec !== "aucun", ...(V2.reglages.place && modeRec !== "aucun" ? { place: true } : {}), ...(V2.reglages.paireMinute ? { paireMinute: true } : {}), ...(V2.reglages.motifs ? { motifs: true } : {}),
        ...(V2.reglages.rythme ? { rythme: { actif: true as const } } : {}),
        ...(V2.reglages.pasDePageVide ? { pasDePageVide: { seuleAvant: false } } : {}),
        seuilTopImage: (() => { const v = cand.map((x) => x.v2?.notes?.image.valeur ?? 0).sort((a, b) => b - a); return v.length ? v[Math.max(0, Math.ceil(v.length * REGLAGES_V2.PART_TOP_IMAGE) - 1)] : 0; })(),
      };
    }
    const nPh = chaps.reduce((s, c) => s + seqs.get(c)!.length, 0) + [...ouvertures.values()].filter(Boolean).length;
    const depart = pagesVoulues ?? Math.max(R.PAGES_MIN, Math.ceil((2 * (Math.ceil(nPh / (V2 ? moyenneV2 : R.DENSITE_TOUT)) + avant)) / 4.0) * 4);
    const essai = (p: number, etendu: boolean): Repartition | null => {
      const ndDispo = Math.floor(p / 2) - 1 - (carte ? 1 : 0);
      return ndDispo >= 0 ? composerChapitres(chaps, seqs, ouvertures, ndDispo, sommet, avant, V2 ? true : etendu, memoire, dec) : null;
    };
    /* d'abord les recettes du banc (comme decider.py) ; puis, si aucune taille ne se compose, le repli (N-36) depuis la même taille */
    for (const etendu of [false, true]) {
      for (let p = depart; ; p += 4) {
        const rep = essai(p, etendu);
        if (rep !== null) return { pages: p, rep, ouvertures, sommet, ajustee: false };
        if (pagesVoulues !== null || p >= R.PAGES_MAX) break;
      }
    }
    /* v2 (N-47b) : à la taille COMMANDÉE, si le découpage ne tient pas (plafonds de la table), quelques photos sortent par l'ordre de sortie,
       quatre par quatre, avant de proposer une autre taille (M-14) */
    /* N-47b : la densité serrée qui ne se découpe pas redescend d'un quart de photo par double, jusqu'à celle d'avant, AVANT tout retrait */
    const choisir = choisirV2 as ((moy: number) => void) | null;
    if (V2 && choisir && pagesVoulues !== null && V2.reglages.densite === "serree" && moyenneV2 - 0.25 >= R.DENSITE_TAILLE) {
      moyenneV2 -= 0.25;
      choisir(moyenneV2);
      journal.push({ quoi: "taille", ou: "densité", detail: `le découpage ne tient pas : densité redescendue à ${moyenneV2.toFixed(2)} photos par double`, regles: ["N-47b", "N-47", "N-44"] });
      return composer(interdites);
    }
    if (V2 && pagesVoulues !== null && retraitsV2 < 60) {
      /* le chapitre le plus à l'étroit (le plus de doubles minimales pour sa part de photos) cède deux photos, par l'ordre de sortie */
      const ndDispo = Math.floor(pagesVoulues / 2) - 1 - (carte ? 1 : 0);
      const minK = memoire.minK ?? new Map<number, number>();
      const tot = chaps.reduce((a, c) => a + seqs.get(c)!.length + 1, 0);
      const serre = [...chaps].filter((c) => seqs.get(c)!.length > 0)
        .sort((a, b) => ((minK.get(b) ?? 0) / ((ndDispo * (seqs.get(b)!.length + 1)) / tot)) - ((minK.get(a) ?? 0) / ((ndDispo * (seqs.get(a)!.length + 1)) / tot)) || a - b)[0];
      const pool = milieu.filter((x) => garde.has(x.id) && !interdites.has(x.id) && (serre === undefined || x.chap === serre));
      const sortent = (sortie(pool).length ? sortie(pool) : sortie(milieu.filter((x) => garde.has(x.id) && !interdites.has(x.id)))).slice(0, 2);
      if (sortent.length) {
        retraitsV2++;
        for (const x of sortent) { garde.delete(x.id); x.reserve = [`bonne photo, mais pas de place dans ${pagesVoulues} pages (la table de densité ne la tient pas)`, `taille ${pagesVoulues} pages, N-47b, N-44`]; }
        return composer(interdites);
      }
    }
    /* M-14 (18/11) : jamais d'impasse. La taille faisable la PLUS PROCHE de celle demandée (multiple de 4, la plus petite à distance
       égale), recettes du banc puis repli ; elle est dite (« 60 pages impossible avec 85 photos : 48 pages proposées »). */
    const haut = Math.max(R.PAGES_MAX, depart);
    for (let d = 4; depart - d >= R.PAGES_MIN || depart + d <= haut; d += 4) {
      for (const p of [depart - d, depart + d]) {
        if (p < R.PAGES_MIN || p > haut) continue;
        for (const etendu of [false, true]) {
          const rep = essai(p, etendu);
          if (rep !== null) return { pages: p, rep, ouvertures, sommet, ajustee: true };
        }
      }
    }
    throw new ImpasseComposition(
      "Aucune mise en page ne tient ces photos.",
      `${nPh} photo${nPh > 1 ? "s" : ""} à poser en ${chaps.length} chapitre${chaps.length > 1 ? "s" : ""} : aucune taille de ${R.PAGES_MIN} à ${haut} pages ne les découpe.`,
      "Garde ou écarte quelques photos à la main, puis relance.",
      `aucune répartition des doubles (${pagesVoulues ?? "tout garder"}), ${nPh} photos, ${chaps.length} chapitres`,
    );
  };
  const premier = composer();
  let { pages, rep: repartition, ouvertures, sommet } = premier;
  let ajustee = premier.ajustee;
  for (const [c, m] of [...memoire.modes].filter(([c]) => repartition.has(c))) journal.push({ quoi: `chapitre ${c}`, ou: "découpage", detail: m === "repli" ? "recettes du banc insuffisantes : recettes générales" : "recettes générales, et trois doubles sans fond perdu permises (aucune photo ne tient un fond perdu)", regles: ["N-36", ...(m === "repli-sans-DA2" ? ["DA-2"] : [])] });

  const { props } = couvAvant ?? choisirCouvertures(derniere);

  /* 8. M-10 : la photo prise en couverture ne revient pas à l'intérieur : les chapitres touchés sont RECOMPOSÉS */
  const traceM10: { chapitre: number; retirees: string[]; ouverture: string | null }[] = [];
  if (props.length) {
    /* CG-47 (réglage `couvertures`) : aucune photo d'AUCUNE couverture proposée ne revient dans le corps, ni une photo du même motif le même jour */
    const ids = horsDesCouvertures(props);
    if (ctx.couvertures) journal.push({ quoi: "couverture", ou: "corps", detail: retenueSeule
      ? `${ids.size} photo(s) gardées hors du corps : celles de la couverture retenue et leurs sœurs du même motif le même jour ; les ${props.length - 1} autre(s) proposition(s) sont des variantes, leurs photos restent au corps (CG-107)`
      : `${ids.size} photo(s) gardées hors du corps : celles des ${props.length} couvertures et leurs sœurs du même motif le même jour`, regles: retenueSeule ? ["CG-47", "M-10", "CG-107"] : ["CG-47", "M-10"] });
    const poses = new Map<string, number>();
    for (const [c, [, res]] of repartition) {
      for (const [g] of res) for (const x of g) poses.set(x.id, c);
      const o = ouvertures.get(c);
      if (o) poses.set(o.id, c);
    }
    const touches = new Set([...ids].filter((i) => poses.has(i)).map((i) => poses.get(i)!));
    for (const c of [...touches].sort((a, b) => a - b)) {
      const o = ouvertureDe(c, ids);
      const seq = parChap.get(c)!.filter((x) => garde.has(x.id) && x !== o && !ids.has(x.id)).sort((a, b) => rang.get(a.id)! - rang.get(b.id)!);
      const k = repartition.get(c)![0];
      const nD = k - (o ? 1 : 0);
      const mode = memoire.modes.get(c) ?? "banc";
      let r = nD >= 1 && seq.length ? dec(seq, nD, sommet && !ids.has(sommet.id) ? sommet.id : null, mode, !!o) : null;
      if (r === null && nD >= 1 && seq.length) r = dec(seq, nD, null, mode, !!o);
      /* N-34 : si le chapitre ne se redécoupe pas dans le même nombre de doubles, on refait toute la répartition sans ces photos */
      if (r === null && !(nD === 0 && !seq.length)) {
        const tout = composer(ids);
        pages = tout.pages; repartition = tout.rep; ouvertures = tout.ouvertures; sommet = tout.sommet; ajustee = ajustee || tout.ajustee;
        traceM10.push({ chapitre: c, retirees: [...ids].filter((i) => poses.get(i) === c), ouverture: ouvertures.get(c)?.id ?? null });
        journal.push({ quoi: `chapitre ${c}`, ou: "M-10", detail: "couverture choisie : tout l'intérieur recomposé sans elle", regles: ["M-10", "N-34"] });
        break;
      }
      ouvertures.set(c, o);
      repartition.set(c, [k, r ? r[1] : []]);
      const retirees = [...ids].filter((i) => poses.get(i) === c);
      traceM10.push({ chapitre: c, retirees, ouverture: o?.id ?? null });
      journal.push({ quoi: `chapitre ${c}`, ou: "M-10", detail: `${retirees.map((i) => P.get(i)?.nom ?? i).join(", ")} en couverture : chapitre recomposé`, regles: ["M-10"] });
    }
  }

  /* M-14 : la taille obtenue (après M-10) quand la demandée était infaisable, dite */
  const ajustement = (pagesVoulues !== null ? pages !== pagesVoulues : ajustee) ? { demandee: (pagesVoulues ?? "tout") as "tout" | number, obtenue: pages, photos: garde.size } : null;
  if (ajustement) journal.push({ quoi: "taille", ou: "magazine", detail: phraseAjustement(ajustement.demandee, ajustement.obtenue, ajustement.photos), regles: ["M-14"] });

  /* CG-64 (réglage `rythme`) : la passe de variété, dans l'ordre du magazine : une famille de découpe ne revient pas dans une fenêtre de
     quatre doubles ; les mêmes photos changent de recette (jamais de place) quand une autre ne coûte pas trop de plus */
  if (V2?.reglages.rythme && cdV2) {
    const cd = cdV2 as CtxDensite;
    const liste: (DoubleAVarier<Spec> & { c: number; k: number; g: Ph[] })[] = [];
    const picsDuMag = new Set(chaps.map((c) => picDuChapitre(repartition.get(c)![1].flatMap(([g]) => g), (x) => pleinDef(x) || tientDouble(x))?.id).filter((x): x is string => !!x));
    /* CG-78 (réglage `pasDePageVide`) : la variété ne rouvre jamais une page vide */
    const R3 = (g: Ph[], c: number): Recette[] => ((rs: Recette[]) => (cd.pasDePageVide ? sansPageVide(rs, g) : rs))(recettesV2(g, sommet?.id ?? null, cd.dpiDouble150, memoire.modes.get(c) ?? "banc", !!cd.recadrage))
      .map(([v, sp]): Recette => [v + (cd.recadrage && sp.type === "pages" && (!(sp.gauche?.photos?.length) || !(sp.droite?.photos?.length)) && !(sp.idee === "seule" && picsDuMag.has(g[0].id)) ? 6 : 0), sp]);
    for (const c of chaps) {
      const o = ouvertures.get(c);
      if (o) liste.push({ planche: `l'ouverture du chapitre ${c}`, n: 1, spec: { idee: "ouverture", classe: "G", perdu: true, type: "double", regles: [], pourquoi: "" }, cout: 0, fixe: true, c, k: -1, g: [o] });
      repartition.get(c)![1].forEach(([g, spec], k) => {
        const rs = R3(g, c);
        const meme = rs.filter(([, sp]) => sp.idee === spec.idee).map(([v]) => v);
        liste.push({ planche: `la double ${k + 1} du chapitre ${c}`, n: g.length, spec, cout: meme.length ? Math.min(...meme) : Math.min(0, ...rs.map(([v]) => v)), fixe: !!sommet && g.includes(sommet), c, k, g });
      });
    }
    const v = varierLesDoubles(liste, (i) => R3(liste[i].g, liste[i].c));
    v.specs.forEach((sp, i) => { const d = liste[i]; if (d.k >= 0 && sp !== d.spec) repartition.get(d.c)![1][d.k] = [d.g, { ...sp, regles: [...new Set([...sp.regles, "CG-64"])] }]; });
    for (const ph of v.phrases) journal.push({ quoi: "rythme", ou: "variété", detail: ph, regles: ["CG-64"] });
    journal.push({ quoi: "rythme", ou: "magazine", detail: `CG-64 : ${v.phrases.filter((x) => !/répétition reste/.test(x)).length} double(s) changée(s) de forme pour la variété ; ${v.repetitions} répétition(s) restée(s) dans une fenêtre de quatre`, regles: ["CG-64"] });
    const picsDits = [...picsDuMag].map((id) => P.get(id)?.nom ?? id);
    journal.push({ quoi: "rythme", ou: "pics", detail: `CG-66 : le pic de chaque chapitre (sa photo la mieux notée qui tient une pleine page ou la double) : ${picsDits.join(", ") || "aucun"}`, regles: ["CG-66"] });
  }

  /* 9. les planches */
  const planches: PlancheTrame[] = [];
  let numero = 0;
  const faits = new Set<string>([ctx.titre, ctx.motTitre, periode, ...(nbJours ? [`${nbJours} jours`] : []), ...(ctx.fiche.lieux ?? [])].filter(Boolean));
  const datesDuChap = (c: number) => tous_.filter((x) => x.chap === c && x.date).map((x) => T(x.date!)).sort((a, b) => a.getTime() - b.getTime());
  /* CG-49, CG-51 (réglage `titresVrais`) : le titre d'une ouverture est un lieu que SA photo montre (nom lu, sinon ville du GPS hors trajet),
     ou ce que l'atelier a saisi, sinon rien (M-39) ; jamais le nom thématique du voyage */
  const titresVrais = !!V2?.reglages.titresVrais;
  const titreOuv = new Map<number, string>();
  /* CG-88 à CG-93 (réglage `titresJustes`) : les titres justes, et les choix offerts à l'atelier pour chaque titre */
  const titresJustes = !!V2?.reglages.titresJustes;
  const choixDuChap = new Map<number, ChoixTitre[]>();
  const trajetsRecit = ctx.recit?.trajets ?? new Set<string>();
  /* CG-91 (TI-01) : le premier choix qui tient sur les photos (un lieu doit être celui de chaque photo qui a un lieu ; jamais une commune sur la nature) */
  const premierChoixQuiTient = (choix: readonly ChoixTitre[], ps: readonly Ph[]): ChoixTitre => {
    const avecLieu = ps.filter((x) => x.ville && !trajetsRecit.has(x.id));
    const tient = (ch: ChoixTitre): boolean => {
      if (ch.sorte !== "lieu" && ch.sorte !== "melange") return true;
      const nom = cleDeTitre(ch.texte.split(" · ")[0]);
      return avecLieu.every((x) => cleDeTitre(x.ville!) === nom || (!!x.lieuSur && cleDeTitre(x.lieuSur).includes(nom)));
    };
    return choix.find(tient) ?? choix.find((ch) => ch.sorte === "date") ?? choix[0];
  };
  if (titresVrais) {
    const jv = new Map<string, Set<string>>();
    for (const x of tous_) if (x.ville && x.date) jv.set(x.ville, (jv.get(x.ville) ?? new Set()).add(x.date.slice(0, 10)));
    const js = [...new Set(tous_.filter((x) => x.date).map((x) => x.date!.slice(0, 10)))].sort();
    const deTrajet = (v: string): boolean => { const j = jv.get(v); return !!j && j.size === 1 && (j.has(js[0]) || j.has(js[js.length - 1])); };
    for (const c of chaps) {
      const o = ouvertures.get(c);
      const saisi = ctx.fiche.chapitres?.[String(c)]?.trim() || ctx.chapFiche.get(c) || null;
      if (!o) { titreOuv.set(c, saisi ?? ctx.recit?.titres.get(c)?.titre ?? ""); continue; }
      /* CG-87, CG-91 (réglages `recit`, `titresJustes`) : le titre du récit, s'il tient sur la photo d'ouverture (TI-01) ; sinon le choix suivant */
      const rt = !saisi ? ctx.recit?.titres.get(c) : undefined;
      if (rt) {
        const ch = titresJustes ? premierChoixQuiTient(rt.choix, [o]) : rt.choix[0];
        titreOuv.set(c, ch.texte);
        choixDuChap.set(c, rt.choix);
        journal.push({ quoi: `chapitre ${c}`, ou: "titre vrai", detail: `« ${ch.texte} » : ${ch === rt.choix[0] ? rt.raison : `${ch.raison} ; « ${rt.titre} » ne se lit pas sur la photo d'ouverture (${o.nom}, ${o.ville ?? "sans lieu"}) (TI-01)`}`, regles: ch === rt.choix[0] ? ["CG-87"] : ["CG-87", "CG-91"] });
        continue;
      }
      /* deux chapitres dans la même ville gardent chacun leur titre vrai : le retirer laissait une page d'ouverture vide (essai du 03/12) */
      const r0 = titreDOuverture(o, saisi, o.ville && !deTrajet(o.ville) ? o.ville : null);
      /* CG-88 (réglage `titresJustes`, TI-03) : jamais la commune sur la nature : la date de la photo à la place (TI-07) */
      const r = titresJustes && !saisi && r0.titre && r0.titre === o.ville && estNature(versRecit(o)) === true && o.date
        ? { titre: jourFr(o.date.slice(0, 10)), raison: `« ${r0.titre} » est la commune et la photo d'ouverture montre la nature (${o.v2?.ia?.typeEndroit ?? o.v2?.ia?.motif}) : la date (TI-03, TI-07)` } : r0;
      if (titresJustes && r !== r0) choixDuChap.set(c, [{ texte: r.titre, sorte: "date", raison: "le jour de la photo d'ouverture" }, { texte: r0.titre, sorte: "lieu", raison: "commune : la photo n'est pas la ville (TI-03)" }]);
      else if (titresJustes && r.titre) choixDuChap.set(c, [{ texte: r.titre, sorte: "lieu", raison: r.raison.split(" : ")[1] ?? "lieu de la photo" }, ...(o.date ? [{ texte: jourFr(o.date.slice(0, 10)), sorte: "date" as const, raison: "le jour de la photo d'ouverture" }] : [])]);
      titreOuv.set(c, r.titre);
      journal.push({ quoi: `chapitre ${c}`, ou: "titre vrai", detail: `${r.raison} (au lieu de « ${titreDe.get(c)} », ${statutDe.get(c)})`, regles: ["CG-49", "CG-51", "M-39"] });
    }
  }
  const titreDuChap = (c: number): string => (titresVrais ? titreOuv.get(c) ?? "" : titreDe.get(c)!);

  /* CG-67 à CG-70 (réglage `gestesForts`) : le GESTE FORT de chaque ouverture (le temps fort du chapitre) : la photo qui traverse la double
     avec le nom coupé par le pli (SG-12), sinon deux pleines et un tirage (SG-13, deux photos de plus prises au chapitre, recomposé sans
     elles dans le même nombre de doubles) ; au plus un par chapitre */
  const gestesOuv = new Map<number, GesteOuverture>();
  if (V2?.reglages.gestesForts) {
    const versGeste = (x: Ph): PhotoGeste => ({ id: x.id, nom: x.nom, l: x.l, h: x.h, s: x.s, nbPers: x.nbPers, chaleur: x.v2?.chaleur ?? null, dpiDouble: x.dpi.double, dpiPleine: x.dpi.pleine, pliLibre: pliLibre([...x.visages, ...x.corps], x.nbPers), zone: x.zone });
    let precedent: "pli" | "incrustation" | null = null;
    const redecouper = (c: number, k: number, seq: Ph[]): [number, [Ph[], Spec][]] | null => {
      const nD = k - 1;
      const mode = memoire.modes.get(c) ?? "banc";
      let r = nD >= 1 && seq.length ? dec(seq, nD, sommet && seq.includes(sommet) ? sommet.id : null, mode, true) : null;
      if (r === null && nD >= 1 && seq.length) r = dec(seq, nD, null, mode, true);
      return r === null ? null : [k, r[1]];
    };
    for (const c of chaps) {
      const o = ouvertures.get(c);
      if (!o || !gesteDansLeBudget(0)) continue;
      const [k, res] = repartition.get(c)!;
      const suite = res.flatMap(([g]) => g);
      let geste = gesteDOuverture(versGeste(o), titreDuChap(c), suite.filter((x) => !sommet || x.id !== sommet.id).map(versGeste), precedent, !!ctx.v2?.reglages.formeAvantFond);
      if (geste.sorte === "incrustation" || (geste.sorte === "pli" && geste.photo !== o.id)) {
        const pris = new Set(geste.sorte === "incrustation" ? [geste.droite, geste.tirage] : [geste.photo]);
        const seq = [...suite.filter((x) => !pris.has(x.id)), ...(geste.sorte === "pli" ? [o] : [])].sort((a, b) => rang.get(a.id)! - rang.get(b.id)!);
        const r = redecouper(c, k, seq);
        if (r === null) geste = { sorte: null, phrase: `CG-67 : ${o.nom} : le chapitre ne se redécoupe pas en ${k - 1} double(s) avec ce geste (${[...pris].map((i) => P.get(i)?.nom ?? i).join(", ")}) : ouverture classique` };
        else {
          repartition.set(c, r);
          if (geste.sorte === "pli") ouvertures.set(c, P.get(geste.photo)!);
        }
      }
      precedent = geste.sorte;
      gestesOuv.set(c, geste);
      journal.push({ quoi: `chapitre ${c}`, ou: "geste fort", detail: geste.phrase, regles: geste.sorte === "pli" ? ["CG-67", "CG-68", "CG-52"] : geste.sorte === "incrustation" ? ["CG-67", "CG-69", ...(o.nbPers > 0 ? ["CG-70"] : [])] : ["CG-67", ...(/\(CG-122\)/.test(geste.phrase) ? ["CG-122"] : [])] });
    }
  }
  /* CG-91 (réglage `titresJustes`, TI-01, TI-06, TI-09) : le titre d'une ouverture se relit sur les photos que le geste fort y a VRAIMENT
     posées (deux pleines et un tirage peuvent venir de deux lieux) : un lieu qui n'est pas celui de chacune cède au chemin « De A à B »
     dans l'ordre du temps, sinon à la date */
  if (titresJustes && titresVrais) for (const c of chaps) {
    const o = ouvertures.get(c), ge = gestesOuv.get(c), t = titreOuv.get(c);
    if (!o || !t) continue;
    const ps = [o, ...(ge?.sorte === "incrustation" ? [P.get(ge.droite), P.get(ge.tirage)] : [])].filter((x): x is Ph => !!x);
    const choix = choixDuChap.get(c) ?? [];
    const actuel = choix.find((x) => x.texte === t) ?? { texte: t, sorte: "lieu" as const, raison: "le lieu de la photo d'ouverture" };
    if (premierChoixQuiTient([actuel], ps) === actuel) continue;
    const tl = titreDeLieux(ps.filter((x) => !trajetsRecit.has(x.id)).map(versRecit));
    const nouveau: ChoixTitre = tl.texte && cleDeTitre(tl.texte) !== cleDeTitre(t) && premierChoixQuiTient([{ texte: tl.texte, sorte: tl.texte.startsWith("De ") ? "date" : "lieu", raison: "" }], ps).texte === tl.texte
      ? { texte: tl.texte, sorte: "lieu", raison: tl.raison }
      : { texte: o.date ? jourFr(o.date.slice(0, 10)) : "", sorte: "date", raison: "le jour de l'ouverture : ses photos ne sont pas toutes prises au même lieu (TI-01)" };
    titreOuv.set(c, nouveau.texte);
    choixDuChap.set(c, [nouveau, ...choix.filter((x) => x.texte !== nouveau.texte)].slice(0, REGLAGES_MAGAZINE_AZ.TITRE_CHOIX_MAX));
    journal.push({ quoi: `chapitre ${c}`, ou: "titre vrai", detail: `« ${t} » ne se lit pas sur toutes les photos de l'ouverture (${ps.map((x) => `${x.nom} ${x.ville ?? "sans lieu"}`).join(", ")}) : « ${nouveau.texte} » (${nouveau.raison}) (CG-91)`, regles: ["CG-91"] });
  }
  /* CG-79, CG-80 (réglage `pasDePageVide`) : l'état passe d'un chapitre à l'autre ; une page vide restée en dernier recours se comble */
  if (V2?.reglages.pasDePageVide && cdV2) {
    let uneAvant = false;
    for (const c of chaps) {
      const [k, res] = repartition.get(c)!;
      if (ouvertures.get(c)) uneAvant = gestesOuv.get(c)?.sorte !== "incrustation";
      else if (uneAvant && res.length && res[0][0].length === 1) {
        /* CG-79 : la dernière double du chapitre d'avant n'avait qu'une photo, la première de celui-ci aussi : il se redécoupe, état transmis */
        const seq = res.flatMap(([g]) => g);
        const r = dec(seq, res.length, sommet && seq.includes(sommet) ? sommet.id : null, memoire.modes.get(c) ?? "banc", true);
        if (r && !r[3]) { repartition.set(c, [k, r[1]]); journal.push({ quoi: `chapitre ${c}`, ou: "découpage", detail: "la double d'avant n'avait qu'une photo : le chapitre se redécoupe pour ne pas en mettre deux de suite (CG-79)", regles: ["CG-79"] }); }
        else journal.push({ quoi: `chapitre ${c}`, ou: "découpage", detail: "deux doubles d'une seule photo se suivent : aucune autre coupe du chapitre ne l'évite (CG-79, dernier recours)", regles: ["CG-79"] });
      }
      const fin = repartition.get(c)![1];
      if (fin.length) uneAvant = fin[fin.length - 1][0].length === 1;
    }
    /* CG-80 : une photo seule restée face à une page vide reçoit en face une photo de la RÉSERVE du même jour (le même moment d'abord, puis
       la plus proche dans le temps) : ni écartée, ni floue, ni presque identique, ni sous un plancher de note, ni gardée pour une couverture */
    const comblerParLaReserve = (): void => {
      const poses = new Set<string>([page1?.id, derniere?.id, carte?.id].filter((x): x is string => !!x));
      for (const c of chaps) {
        const o = ouvertures.get(c);
        if (o) poses.add(o.id);
        const ge = gestesOuv.get(c);
        if (ge?.sorte === "incrustation") { poses.add(ge.droite); poses.add(ge.tirage); }
        for (const [g] of repartition.get(c)![1]) for (const x of g) poses.add(x.id);
      }
      const horsCorps = props.length ? horsDesCouvertures(props) : new Set<string>();
      const reserveOk = (y: Ph): boolean => !y.reserve || y.reserve[1].startsWith("taille") || y.reserve[1] === "M-10";
      for (const c of chaps) {
        const res = repartition.get(c)![1];
        res.forEach(([g, spec], k) => {
          if (!pageSansPhoto(spec)) return;
          const x = g[0];
          const jx = x.date?.slice(0, 10) ?? null;
          const tx = x.date ? T(x.date).getTime() : 0;
          const cands = tous_.filter((y) => !poses.has(y.id) && !horsCorps.has(y.id) && !y.ecart && !y.msg && !y.v2?.floue && y.chap === c && !!y.date && y.date.slice(0, 10) === jx && reserveOk(y)
            && !(y.v2?.serie?.type === "quasi_identiques" && !y.v2.serie.elue))
            .sort((a, b) => Number(!!x.moment && b.moment === x.moment) - Number(!!x.moment && a.moment === x.moment) || Math.abs(T(a.date!).getTime() - tx) - Math.abs(T(b.date!).getTime() - tx) || a.ordre - b.ordre);
          const r = cands[0];
          if (!r) { journal.push({ quoi: `chapitre ${c}`, ou: "page vide", detail: `${x.nom} reste seule face à une page vide : aucune photo de la réserve du même jour (CG-80, dernier recours)`, regles: ["CG-80"] }); return; }
          poses.add(r.id); garde.add(r.id); r.reserve = null;
          const vide = spec.gauche?.photos?.length ? "droite" : "gauche", plein = vide === "gauche" ? "droite" : "gauche";
          const sp: Spec = { ...spec, idee: "seule_et_reserve", classe: "G", type: "pages", regles: [...spec.regles.filter((q) => q !== "M-07"), "CG-80"], pourquoi: `${x.nom} et, en face, ${r.nom} de la réserve (${r.moment && r.moment === x.moment ? "le même moment" : "le même jour"}) : pas de page vide (CG-80)` };
          sp[vide] = { photos: [{ id: r.id, role: pleinDef(r) ? "pleine" : "heros", poids: 1.0 }] };
          sp[plein] = spec[plein];
          res[k] = [[...g, r].sort((a, b) => rang.get(a.id)! - rang.get(b.id)!), sp];
          journal.push({ quoi: `chapitre ${c}`, ou: "page vide", detail: `${r.nom} reprise de la réserve, en face de ${x.nom} (${r.moment && r.moment === x.moment ? "le même moment" : "le même jour"}) : une page sans photo n'existe pas (CG-80)`, regles: ["CG-80"] });
        });
      }
    };
    comblerParLaReserve();
  }
  if (carte) {
    numero++;
    const lignes = chaps.map((c) => { const dc = datesDuChap(c); return `${c} · ${titreDuChap(c) || (dc.length ? "" : `chapitre ${c}`)}${dc.length ? `${titreDuChap(c) ? " · " : ""}${plageFr(dc[0], dc[dc.length - 1])}` : ""}`; });
    for (const l of lignes) faits.add(l);
    const teinte = teinteDe(carte);
    planches.push({
      n: numero, type: "pages", idee: "itineraire", respiration: true, raison: "l'itinéraire : les étapes et leurs dates",
      ...(teinte ? { fond: { gauche: teinte } } : {}),
      gauche: { photos: [], textes: [{ role: "titre", contenu: `${nbJours} jours`, lie_a: null, source: "dates", couleur: "accent" }, ...lignes.map((l) => ({ role: "texte", contenu: l, lie_a: null, source: "dates" }))] },
      droite: { photos: [{ id: carte.id, role: "heros", poids: 1.0 }], textes: [] },
      chapitre: chaps[0] ?? 1, classe: "G", regles: ["S-061", "S-128", "M-05", "C-047"],
    });
    journal.push({ quoi: `planche ${numero}`, ou: "itinéraire", detail: `${carte.nom} : les étapes et leurs dates`, regles: ["S-061", "S-128", "C-047"] });
  }
  const place = new Map<string, string>();
  const doubles: PourquoiDouble[] = [];
  /* v2, décision 9 : le réglage « lieux » ; les lieux déjà titrés, les jours forts (S-068, N-53) */
  const lieuxVus = new Set<string>(chaps.map((c) => titreDuChap(c)).filter(Boolean));
  const parJour = new Map<string, number>();
  for (const x of tous_) if (x.date) parJour.set(x.date.slice(0, 10), (parJour.get(x.date.slice(0, 10)) ?? 0) + 1);
  const joursTries = [...parJour.values()].sort((a, b) => b - a);
  const seuilJourFort = joursTries.length ? joursTries[Math.max(0, Math.ceil(joursTries.length * REGLAGES_V2.JOUR_FORT_PART) - 1)] : Infinity;
  const joursTitres = new Set<string>();
  let chargeesDeSuite = 0;
  /* DA-15 (H-05, réglage `lieuNouveau`) : les villes de TRAJET (vues le premier jour seulement ou le dernier jour seulement : le départ,
     l'aéroport, le vol) ne sont jamais un lieu du voyage ; la ville de la double d'avant dit si celle-ci montre un lieu nouveau */
  const lieuNouveau = !!V2?.reglages.lieuNouveau;
  const joursVille = new Map<string, Set<string>>();
  for (const x of tous_) if (x.ville && x.date) joursVille.set(x.ville, (joursVille.get(x.ville) ?? new Set()).add(x.date.slice(0, 10)));
  const jours = [...parJour.keys()].sort();
  const trajet = (v: string): boolean => { const j = joursVille.get(v); return !!j && j.size === 1 && (j.has(jours[0]) || j.has(jours[jours.length - 1])); };
  const villeDe = (l: readonly Ph[]): string | null => l.find((x) => x.ville && !trajet(x.ville))?.ville ?? null;
  let villeAvant: string | null = null;
  /* CG-90 (TI-05) : les titres déjà posés (chapitres compris, et les deux lieux d'un « De A à B ») ; CG-93 (TI-10) : la double d'avant titrée */
  const titresPoses = new Set<string>();
  const poserTitre = (t: string): void => { titresPoses.add(cleDeTitre(t)); if (t.startsWith("De ") && t.includes(" à ")) for (const m of t.slice(3).split(" à ")) titresPoses.add(cleDeTitre(m)); };
  if (titresJustes) for (const c of chaps) if (titreDuChap(c)) poserTitre(titreDuChap(c));
  let titreAvant = false;
  const titresChoix: ChoixDeTitreCompo[] | null = titresJustes ? [] : null;
  const jour1 = tous_.filter((x) => x.date && !trajetsRecit.has(x.id) && !(x.ville && trajet(x.ville))).map((x) => x.date!.slice(0, 10)).sort()[0] ?? jours[0];
  const jourN = (j: string): number => Math.round((Date.parse(`${j}T12:00:00Z`) - Date.parse(`${jour1}T12:00:00Z`)) / 86400000) + 1;
  /* CG-88 à CG-93 : le titre d'une double du corps : le nom LU (TI-02, CG-49) ; sinon le lieu qui porte les deux tiers des photos, jamais
     une commune sur la nature, « De A à B » pour deux lieux du même jour (TI-03, TI-06) ; sinon la date d'un jour fort (N-53) ; jamais
     deux fois le même titre (TI-05), jamais sur une photo seule ni sur deux doubles de suite (TI-10). Chaque titre posé a ses choix (CG-92). */
  const titrerLaDouble = (g: Ph[], c: number, n: number, textes: { role: string; contenu: string; lie_a: string | null; source: string; facultatif: boolean }[], regles: string[], pageLaMoinsChargee: number = g.length): void => {
    const V2r = V2!.reglages;
    const j = g[0].date?.slice(0, 10) ?? null;
    let pose: (ChoixTitre & { source: string }) | null = null;
    /* CG-147 et CG-148 (réglage `titresEnContexte`) : un nom déjà écrit dans une photo de la double ne la titre pas (la photo le dit),
       et une double dont même la page la moins chargée porte plus de `TITRE_PHOTOS_MAX_CONTEXTE` photos reste sans titre (une page pleine
       à côté d'une photo seule garde son titre, sur la photo seule). Sans le réglage : cinq photos, comme avant. */
    const ctx = !!V2r.titresEnContexte;
    const pleine = ctx && pageLaMoinsChargee > REGLAGES_MAGAZINE_AZ.TITRE_PHOTOS_MAX_CONTEXTE;
    const maxPh = pleine ? 0 : 5;
    const ecritSur = (t: string): Ph | undefined => ctx ? g.find((x) => (x.textesVus ?? []).some((v) => memeLieu(v, t) || (t.startsWith("De ") && t.slice(3).split(" à ").some((m) => memeLieu(v, m))))) : undefined;
    if (pleine && g.length <= 5) journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `${pageLaMoinsChargee} photos sur la page la moins chargée : la double est déjà pleine, pas de titre (CG-148)`, regles: ["CG-148"] });
    if (titresVrais && g.length <= maxPh && V2r.lieux !== "chapitres" && titreAvant && g.some((x) => x.lieuSur)) journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `le nom lu sur ${g.find((x) => x.lieuSur)!.nom} n'est pas posé : la double d'avant porte déjà un titre, une respiration entre deux (CG-93, TI-10)`, regles: ["CG-93"] });
    else if (titresVrais && g.length <= maxPh && V2r.lieux !== "chapitres") {
      for (const x of g) {
        if (!x.lieuSur) continue;
        const r = nomDeLieuPropre(x.lieuSur, x.v2?.ia);
        const dit = r.nom ? ecritSur(r.nom) : undefined;
        if (dit) { journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `« ${r.nom} » non posé : ${dit.nom} l'écrit déjà, la photo se suffit (CG-147)`, regles: ["CG-147"] }); continue; }
        if (r.nom && !lieuxVus.has(r.nom) && !titresPoses.has(cleDeTitre(r.nom))) { lieuxVus.add(r.nom); pose = { texte: r.nom, sorte: "lieu", raison: "lu sur place", source: "lieu-lu" }; regles.push("CG-49", "CG-50"); journal.push({ quoi: `planche ${n}`, ou: "titre vrai", detail: `${r.raison} ; posé sur la double de ${x.nom} (CG-49, TI-02)`, regles: ["CG-49", "CG-50"] }); break; }
        if (!r.nom) journal.push({ quoi: `planche ${n}`, ou: "titre vrai", detail: `${r.raison} : pas de titre lu (CG-50)`, regles: ["CG-50"] });
      }
    }
    const ps = g.filter((x) => !trajetsRecit.has(x.id) && !(x.ville && trajet(x.ville)));
    const tl = titreDeLieux(ps.map(versRecit));
    const tlDit = tl.texte ? ecritSur(tl.texte) : undefined;
    if (!pose && lieuNouveau && g.length <= maxPh && tl.texte && tl.ville !== villeAvant) {
      if (tlDit) journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `« ${tl.texte} » non posé : ${tlDit.nom} l'écrit déjà, la photo se suffit (CG-147)`, regles: ["CG-147"] });
      else if (titreAvant) journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `« ${tl.texte} » non posé : la double d'avant porte déjà un titre, une respiration entre deux (CG-93, TI-10)`, regles: ["CG-93"] });
      else if (titresPoses.has(cleDeTitre(tl.texte))) journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `« ${tl.texte} » est déjà posé ailleurs : jamais deux fois le même titre (CG-90, TI-05)`, regles: ["CG-90"] });
      else { pose = { texte: tl.texte, sorte: "lieu", raison: tl.raison, source: "gps" }; regles.push("DA-15", "CG-89"); }
    } else if (!pose && lieuNouveau && tl.refuse && tl.ville !== villeAvant) journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `${tl.raison} (CG-88)`, regles: ["CG-88"] });
    if (tl.ville) villeAvant = tl.ville;
    if (!pose && g.length <= maxPh && j && (parJour.get(j) ?? 0) >= seuilJourFort && !joursTitres.has(j)) {
      const t = dateFr(T(`${j}T12:00:00`));
      const dc = datesDuChap(c);
      const chapDitLeJour = (dc.length > 0 && dc.every((d) => d.toISOString().slice(0, 10) === j)) || cleDeTitre(titreDuChap(c)).includes(cleDeTitre(jourFr(j)));
      if (g.length === 1) journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `« ${t} » non posé : une photo seule, une respiration, ne réclame pas sa date (CG-93, TI-10)`, regles: ["CG-93"] });
      else if (titreAvant) journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `« ${t} » non posé : la double d'avant porte déjà un titre (CG-93, TI-10)`, regles: ["CG-93"] });
      else if (chapDitLeJour || titresPoses.has(cleDeTitre(t))) journal.push({ quoi: `planche ${n}`, ou: "titre", detail: `« ${t} » non posé : le chapitre dit déjà ce jour (CG-90, TI-05)`, regles: ["CG-90"] });
      else { joursTitres.add(j); pose = { texte: t, sorte: "date", raison: "un jour fort du voyage (N-53)", source: "dates" }; regles.push("N-53", "D9"); }
    }
    /* CG-146 (réglage `panneauEnTitre`) : le nom de rue d'un panneau que le GPS confirme est UN titre possible : posé seulement quand la
       double n'a aucun autre titre (et pas juste après un titre, TI-10), sinon offert parmi les choix ; jamais un lieu déjà posé */
    const panX = V2r.panneauEnTitre ? g.find((x) => x.panneau) : undefined;
    const panNom = panX?.panneau ?? null;
    const panDejaPose = !!panNom && (lieuxVus.has(panNom) || [...titresPoses].some((t) => t === cleDeTitre(panNom) || memeLieu(t, panNom)));
    let panChoix = false;
    if (panNom && panDejaPose) journal.push({ quoi: `planche ${n}`, ou: "titre de panneau", detail: `« ${panNom} » (panneau de ${panX!.nom}) n'est pas proposé : ce lieu est déjà un titre ailleurs, jamais deux fois (CG-146, CG-90)`, regles: ["CG-146", "CG-90"] });
    else if (panNom && pose && memeLieu(pose.texte, panNom)) journal.push({ quoi: `planche ${n}`, ou: "titre de panneau", detail: `« ${panNom} » : le titre posé dit déjà ce lieu (CG-146)`, regles: ["CG-146"] });
    else if (panNom && pose) { panChoix = true; journal.push({ quoi: `planche ${n}`, ou: "titre de panneau", detail: `« ${panNom} » (panneau de ${panX!.nom}, GPS confirmé) : offert parmi les choix, « ${pose.texte} » reste posé (CG-146)`, regles: ["CG-146"] }); }
    else if (panNom && (titreAvant || g.length > 5)) journal.push({ quoi: `planche ${n}`, ou: "titre de panneau", detail: `« ${panNom} » (panneau de ${panX!.nom}) non posé : ${titreAvant ? "la double d'avant porte déjà un titre, une respiration entre deux (CG-93, TI-10)" : "trop de photos sur la double pour un titre"} (CG-146)`, regles: ["CG-146", "CG-93"] });
    else if (panNom && ctx) journal.push({ quoi: `planche ${n}`, ou: "titre de panneau", detail: `« ${panNom} » (panneau de ${panX!.nom}) non posé : jamais par défaut, la photo le dit déjà (CG-149)`, regles: ["CG-149"] });
    else if (panNom) { lieuxVus.add(panNom); pose = { texte: panNom, sorte: "lieu", raison: "un panneau de rue, le GPS confirme qu'on y était (CG-146)", source: "panneau" }; regles.push("CG-146"); journal.push({ quoi: `planche ${n}`, ou: "titre de panneau", detail: `« ${panNom} » (panneau de ${panX!.nom}, GPS confirmé) posé : la double n'avait aucun autre titre (CG-146)`, regles: ["CG-146"] }); }
    titreAvant = !!pose;
    if (!pose) return;
    textes.push({ role: "titre", contenu: pose.texte, lie_a: null, source: pose.source, facultatif: true });
    faits.add(pose.texte);
    poserTitre(pose.texte);
    regles.push("CG-92");
    /* CG-92 (CH-01, CH-02) : les choix de l'atelier, la machine en premier ; un interdit seulement en dernier, avec sa raison */
    const choix: ChoixTitre[] = [{ texte: pose.texte, sorte: pose.sorte, raison: pose.raison }];
    if (panChoix && panNom) choix.push({ texte: panNom, sorte: "lieu", raison: "un panneau de rue, le GPS confirme qu'on y était (CG-146)" });
    if (j && pose.sorte !== "date") choix.push({ texte: jourFr(j), sorte: "date", raison: "le jour des photos" });
    if (j && pose.sorte === "lieu" && !pose.texte.startsWith("De ")) choix.push({ texte: `${pose.texte} · ${jourFr(j)}`, sorte: "melange", raison: "le lieu en grand, la date en surtitre (TI-11)" });
    if (j) choix.push({ texte: `Jour ${jourN(j)}`, sorte: "jour", raison: "le rang du jour depuis l'arrivée" });
    if (tl.refuse) choix.push({ texte: tl.refuse.texte, sorte: "lieu", raison: tl.refuse.raison });
    titresChoix!.push({ ou: `planche ${n}`, planche: n, chapitre: c, titre: pose.texte, choix: choix.slice(0, REGLAGES_MAGAZINE_AZ.TITRE_CHOIX_MAX) });
  };
  /* CG-114 (réglage `uneInfoUneFois`) : la meilleure photo de la RÉSERVE du même jour et du même chapitre qu'une photo (le même moment
     d'abord, puis la plus proche dans le temps) : ni posée, ni gardée pour une couverture, ni écartée, floue, image de messagerie ou
     presque identique non élue. Prise : elle quitte la réserve. */
  const reserveDuJour = (x: Ph, c: number): Ph | null => {
    const poses = new Set<string>([page1?.id, derniere?.id, carte?.id].filter((y): y is string => !!y));
    for (const cc of chaps) {
      const oo = ouvertures.get(cc);
      if (oo) poses.add(oo.id);
      const ge = gestesOuv.get(cc);
      if (ge?.sorte === "incrustation") { poses.add(ge.droite); poses.add(ge.tirage); }
      for (const [g] of repartition.get(cc)![1]) for (const y of g) poses.add(y.id);
    }
    for (const pl of planches) for (const p of [...(pl.photos ?? []), ...(pl.gauche?.photos ?? []), ...(pl.droite?.photos ?? [])]) poses.add(p.id);
    const horsCorps = props.length ? horsDesCouvertures(props) : new Set<string>();
    const jx = x.date?.slice(0, 10) ?? null;
    const tx = x.date ? T(x.date).getTime() : 0;
    const r = tous_.filter((y) => y.id !== x.id && !poses.has(y.id) && !horsCorps.has(y.id) && !y.ecart && !y.msg && !y.v2?.floue && y.chap === c && !!y.date && y.date.slice(0, 10) === jx
      && (!y.reserve || y.reserve[1].startsWith("taille") || y.reserve[1] === "M-10") && !(y.v2?.serie?.type === "quasi_identiques" && !y.v2.serie.elue))
      .sort((a, b) => Number(!!x.moment && b.moment === x.moment) - Number(!!x.moment && a.moment === x.moment) || Math.abs(T(a.date!).getTime() - tx) - Math.abs(T(b.date!).getTime() - tx) || a.ordre - b.ordre)[0] ?? null;
    /* CG-124 (04/12, avec `uneInfoUneFois`) : dans l'éditeur, le PROFIL PRIME : une photo de la réserve n'entre que si le magazine reste sous
       le plafond de densité du profil (N-47b, une moyenne sur toutes les doubles intérieures) ; sinon la page de titre reste en dernier recours */
    if (r && V2) {
      const interieures = [...poses].filter((id) => id !== page1?.id && id !== derniere?.id && id !== carte?.id).length;
      const nD = Math.max(1, Math.floor(pages / 2) - 1);
      if (interieures + 1 > V2.profil.plafond * nD + 1e-9) { refusPlafond = `${interieures + 1} photos pour ${nD} doubles dépasseraient le plafond du profil (${String(V2.profil.plafond).replace(".", ",")} par double)`; return null; }
    }
    if (r) { garde.add(r.id); r.reserve = null; }
    return r;
  };
  let refusPlafond: string | null = null;
  for (const c of chaps) {
    const [, res] = repartition.get(c)!;
    const dc = datesDuChap(c);
    const datesTxt = dc.length ? plageFr(dc[0], dc[dc.length - 1]) : "";
    if (titreDuChap(c)) faits.add(titreDuChap(c));
    /* CG-68 : le nom coupé par le pli écrit ses deux mots chacun dans sa page : chacun est le fait (le lieu) coupé en deux */
    if (gestesOuv.get(c)?.sorte === "pli") {
      for (const m of titreDuChap(c).split(/\s+/).filter(Boolean)) faits.add(m);
      /* et son surtitre, le jour de la photo (CG-52) */
      const d = ouvertures.get(c)?.date;
      if (d) faits.add(dateFr(T(d)));
    }
    if (datesTxt) faits.add(datesTxt);
    const o = ouvertures.get(c);
    if (o) {
      numero++;
      const geste = gestesOuv.get(c);
      if (V2) { doubles.push({ planche: numero, chapitre: c, photos: geste?.sorte === "incrustation" ? 3 : 1, phrase: geste?.sorte ? geste.phrase : "1 photo : l'ouverture du chapitre, le titre en grand", regles: ["DA-1", "S-059", "N-44", ...(geste?.sorte === "pli" ? ["CG-68"] : geste?.sorte === "incrustation" ? ["CG-69"] : [])] }); chargeesDeSuite = 0; }
      const gestePose = geste?.sorte === "pli"
        ? { gabarit: GABARIT_NOM_AU_PLI, raison: "ouverture en geste fort : la photo traverse la double, le nom coupé par le pli (CG-68, OUV-N01)", photos: [{ id: o.id, role: "double", poids: 1.0 }] }
        : geste?.sorte === "incrustation"
          ? { gabarit: GABARIT_DEUX_PLEINES_TIRAGE, raison: "ouverture en geste fort : deux pleines pages et un tirage (CG-69, OUV-N02)", photos: [{ id: o.id, role: "pleine", poids: 1.0 }, { id: geste.droite, role: "pleine", poids: 0.9 }, { id: geste.tirage, role: "detail", poids: 0.5 }] }
          : null;
      /* CG-113 (réglage `uneInfoUneFois`) : un titre qui EST la date ne se double pas de la ligne des dates */
      const uneInfo = !!V2?.reglages.uneInfoUneFois;
      const titreC = titreDuChap(c);
      const datesDites = uneInfo && !!titreC && !!datesTxt && memeInformation(titreC, datesTxt);
      if (datesDites) journal.push({ quoi: `planche ${numero}`, ou: `chapitre ${c}`, detail: `« ${datesTxt} » non posé : le titre « ${titreC} » dit déjà les dates (CG-113)`, regles: ["CG-113"] });
      const textesOuv: PlancheTrame["textes"] = [...(titreC ? [{ role: "titre", contenu: titreC, lie_a: null, source: titresVrais ? "lieu-vrai" : "ia-lieux", couleur: "accent" }] : []), ...(datesTxt && !datesDites ? [{ role: "texte", contenu: datesTxt, lie_a: null, source: "dates", couleur: "accent" }] : [])];
      /* CG-114 (réglage `uneInfoUneFois`) : la page de titre de l'ouverture unique (SG-06) ne porterait qu'une date : ce n'est pas une page
         de texte ; la photo traverse la double si elle la tient, sinon une photo de la réserve du même jour vient en face */
      let ouvD: Partial<PlancheTrame> | null = null;
      if (uneInfo && !gestePose && textesOuv.every((x) => estUneDate(x.contenu))) {
        const refus = refusDoubleEntiere(o);
        refusPlafond = null;
        const r = refus ? reserveDuJour(o, c) : null;
        if (!refus) ouvD = { gabarit: null, raison: `ouverture : la photo traverse la double, le titre « ${titreC || datesTxt} » posé sur elle : une page qui ne porte qu'une date n'est pas une page de texte (CG-114)`, photos: [{ id: o.id, role: "double", poids: 1.0, fond_perdu: true }] };
        else if (r) {
          const texteAvecR = !pleinDef(r);
          ouvD = { type: "pages", gabarit: null, raison: `ouverture : ${o.nom} en pleine page et, en face, ${r.nom} de la réserve (${r.moment && r.moment === o.moment ? "le même moment" : "le même jour"}) : une page qui ne porte qu'une date n'est pas une page de texte (CG-114)`,
            photos: undefined, textes: undefined,
            gauche: { photos: [{ id: o.id, role: "pleine", poids: 1.0 }], textes: texteAvecR ? [] : textesOuv },
            droite: { photos: [{ id: r.id, role: pleinDef(r) ? "pleine" : "heros", poids: 1.0 }], textes: texteAvecR ? textesOuv : [] } };
        }
        journal.push({ quoi: `planche ${numero}`, ou: `chapitre ${c}`, detail: ouvD ? String(ouvD.raison) : `ouverture : la page de titre ne porterait qu'une date, mais ${o.nom} ne traverse pas la double (${refus}) et ${refusPlafond ? `aucune photo de la réserve n'entre : ${refusPlafond} (CG-124)` : "la réserve du même jour est vide"} : SG-06 en dernier recours (CG-114)`, regles: ["CG-114", ...(refusPlafond ? ["CG-124"] : [])] });
      }
      planches.push({
        n: numero, type: "double", idee: "ouverture", gabarit: gestePose?.gabarit ?? "SG-06", repetition_voulue: true,
        raison: gestePose?.raison ?? "ouverture unique : pleine page, le lieu en grand, les dates (DA-1, M-05)",
        photos: gestePose?.photos ?? [{ id: o.id, role: "pleine", poids: 1.0 }],
        textes: textesOuv,
        chapitre: c, classe: "G", perdu: true, regles: ["DA-1", "M-05", "S-059", "DA-10", ...(geste?.sorte === "pli" ? ["CG-68"] : geste?.sorte === "incrustation" ? ["CG-69"] : []), ...(datesDites ? ["CG-113"] : []), ...(ouvD ? ["CG-114"] : [])],
        ...(ouvD ?? {}),
      });
      const rOuv = reglesOuverture.get(c);
      journal.push({ quoi: `planche ${numero}`, ou: `chapitre ${c}`, detail: `ouverture : ${o.nom} en pleine page, « ${titreDuChap(c)} »${rOuv === "DA-20" ? " ; prise dans les premiers moments du chapitre" : rOuv === "DA-20 repli" ? " ; aucune photo forte au début : la meilleure pleine page du début" : rOuv === "DA-20 rupture" ? " ; aucune pleine page au début du chapitre : le choix d'avant, le temps est rompu" : ""}`, regles: ["DA-1", "M-05", "S-059", "DA-10", ...(rOuv ? ["DA-20"] : [])] });
      villeAvant = villeDe([o]) ?? villeAvant;
      if (titresChoix) {
        const t = titreDuChap(c);
        titreAvant = !!t;
        if (t) titresChoix.push({ ou: `chapitre ${c}`, planche: numero, chapitre: c, titre: t, choix: choixDuChap.get(c) ?? [{ texte: t, sorte: "lieu", raison: "le lieu de la photo d'ouverture" }, ...(o.date ? [{ texte: jourFr(o.date.slice(0, 10)), sorte: "date" as const, raison: "le jour de l'ouverture" }] : [])] });
      }
    }
    for (const [g, spec] of res) {
      numero++;
      const pl: PlancheTrame = {
        n: numero, type: spec.type, moment: g[0].moment ?? g[0].id, idee: spec.idee, raison: spec.pourquoi.slice(0, 120), densite: g.length,
        rupture: spec.rupture ?? null, repetition_voulue: false, couleur: null, chapitre: c, classe: spec.classe, perdu: spec.perdu, regles: [...spec.regles],
      };
      const textes: { role: string; contenu: string; lie_a: string | null; source: string; facultatif: boolean }[] = [];
      /* v2, décision 9 : « chapitres » retire les légendes de lieu ; « partout » les permet sur toute double de moins de 6 photos (N-07) */
      const legendeOk = V2 ? V2.reglages.lieux !== "chapitres" && (V2.reglages.lieux === "partout" || ["hautes_et_bandes", "pleine_et_bandes", "pleine_et_hautes", "trois_bandes"].includes(spec.idee))
        : ["hautes_et_bandes", "pleine_et_bandes", "pleine_et_hautes", "trois_bandes"].includes(spec.idee);
      if (legendeOk && g.length < 6) {
        for (const x of g) {
          const hit = tous_.find((y) => y.lieuSur && y.date && x.date && Math.abs(T(x.date).getTime() - T(y.date).getTime()) / 1000 <= R.LEGENDE_MINUTES * 60
            && y.chap === c && y !== x && y.lieuSur !== titreDe.get(c));
          /* CG-50 (réglage `titresVrais`) : un nom de lieu brut se nettoie, ou ne passe pas */
          const nomHit = hit ? (titresVrais ? nomDeLieuPropre(hit.lieuSur, hit.v2?.ia).nom : hit.lieuSur) : null;
          /* CG-147, CG-150 (réglage `titresEnContexte`) : une légende n'écrit pas ce qu'une photo de la double écrit déjà, et tient en
             `LEGENDE_MOTS_MAX` mots */
          if (hit && nomHit && V2?.reglages.titresEnContexte) {
            const dit = g.find((y) => (y.textesVus ?? []).some((v) => memeLieu(v, nomHit)));
            const mots = nomHit.split(/\s+/).filter(Boolean).length;
            if (dit || mots > REGLAGES_MAGAZINE_AZ.LEGENDE_MOTS_MAX) { journal.push({ quoi: `planche ${numero}`, ou: "légende", detail: dit ? `« ${nomHit} » non posé : ${dit.nom} l'écrit déjà (CG-147)` : `« ${nomHit} » non posé : ${mots} mots, une légende en tient ${REGLAGES_MAGAZINE_AZ.LEGENDE_MOTS_MAX} (CG-150)`, regles: [dit ? "CG-147" : "CG-150"] }); continue; }
          }
          if (hit && nomHit) { textes.push({ role: "legende", contenu: nomHit, lie_a: x.id, source: "ia-lieux", facultatif: true }); faits.add(nomHit); break; }
        }
      }
      const cdPose = cdV2 as CtxDensite | null;
      if (V2 && cdPose) {
        /* décision 9 : un titre pour un LIEU NOUVEAU (lu sûr) ou une JOURNÉE ÉVÉNEMENT (jour fort), avec « lieux partout » ; jamais sur une
           double dense (V2-TXT-02 : pas de titre dans une grille), jamais deux titres sur une double */
        /* CG-88 à CG-93 (réglage `titresJustes`) : les titres justes de la double ; sans le réglage, la règle d'avant, à l'identique */
        if (titresJustes) {
          titrerLaDouble(g, c, numero, textes, pl.regles!, spec.type === "pages" ? Math.min(spec.gauche?.photos?.length ?? 0, spec.droite?.photos?.length ?? 0) : Math.ceil(g.length / 2));
          /* CG-148 : une double d'un seul gabarit ne dit pas sa répartition par page avant la pose : la moitié de ses photos, arrondie au-dessus */
          /* CG-150 (réglage `titresEnContexte`) : une légende ne répète pas le titre de sa double */
          if (titresJustes && V2.reglages.titresEnContexte) {
            const titre = textes.find((t) => t.role === "titre")?.contenu;
            const k = titre ? textes.findIndex((t) => t.role === "legende" && memeLieu(t.contenu, titre)) : -1;
            if (k >= 0) { journal.push({ quoi: `planche ${numero}`, ou: "légende", detail: `« ${textes[k].contenu} » retirée : le titre de la double le dit déjà (CG-150)`, regles: ["CG-150"] }); textes.splice(k, 1); }
          }
        }
        else {
          /* DA-15 : la ville du GPS qui change est le titre de la double (un fait, D30), avant le lieu lu et le jour fort */
          const ville = lieuNouveau ? villeDe(g) : null;
          /* CG-49 (réglage `titresVrais`) : le nom LU sur une photo de la double (panneau, nettoyé par CG-50) passe avant la ville du GPS */
          if (titresVrais && g.length <= 5 && V2.reglages.lieux !== "chapitres") {
            for (const x of g) {
              if (!x.lieuSur) continue;
              const r = nomDeLieuPropre(x.lieuSur, x.v2?.ia);
              if (r.nom && !lieuxVus.has(r.nom)) { lieuxVus.add(r.nom); textes.push({ role: "titre", contenu: r.nom, lie_a: null, source: "lieu-lu", facultatif: true }); faits.add(r.nom); pl.regles!.push("CG-49", "CG-50"); journal.push({ quoi: `planche ${numero}`, ou: "titre vrai", detail: `${r.raison} ; posé sur la double de ${x.nom} (CG-49)`, regles: ["CG-49", "CG-50"] }); break; }
              if (!r.nom) journal.push({ quoi: `planche ${numero}`, ou: "titre vrai", detail: `${r.raison} : la ville garde le titre (CG-50)`, regles: ["CG-50"] });
            }
          }
          if (ville && ville !== villeAvant && g.length <= 5 && !textes.some((t) => t.role === "titre")) {
            textes.push({ role: "titre", contenu: ville, lie_a: null, source: "gps", facultatif: true }); faits.add(ville); pl.regles!.push("DA-15");
          }
          if (ville) villeAvant = ville;
          if (g.length <= 5 && !textes.some((t) => t.role === "titre")) {
            const nouveau = V2.reglages.lieux === "chapitres" || titresVrais ? undefined : g.find((x) => x.lieuSur && !lieuxVus.has(x.lieuSur) && !textes.some((t) => t.contenu === x.lieuSur) && motsPorteurs(x.lieuSur).length >= 1);
            const j = g[0].date?.slice(0, 10);
            if (nouveau) { lieuxVus.add(nouveau.lieuSur!); textes.push({ role: "titre", contenu: nouveau.lieuSur!, lie_a: null, source: "ia-lieux", facultatif: true }); faits.add(nouveau.lieuSur!); pl.regles!.push("N-53", "D9"); }
            else if (j && (parJour.get(j) ?? 0) >= seuilJourFort && !joursTitres.has(j)) { joursTitres.add(j); const t = dateFr(T(`${j}T12:00:00`)); textes.push({ role: "titre", contenu: t, lie_a: null, source: "dates", facultatif: true }); faits.add(t); pl.regles!.push("N-53", "D9"); }
          }
        }
        const v = nombreVoulu(g, { ...cdPose, sommetId: sommet?.id ?? null });
        const respiration = chargeesDeSuite >= REGLAGES_V2.CHARGEES_DE_SUITE - 1 && g.length <= 2;
        const ph = phraseDouble(g, v, { respiration }, { ...cdPose, sommetId: sommet?.id ?? null });
        const [a, b] = moities(g, spec);
        const eoc = g.length >= 2 ? echoOuContraste(a, b) : null;
        const ids = new Set(g.map((x) => x.id));
        const paires = [...pairesV2].filter((k) => k.split("|").every((id) => ids.has(id)));
        /* CG-24 : la pleine page obligatoire, dite dans le pourquoi de la double (tenue, ou pas : le découpage n'a rien trouvé de mieux) */
        const roleDe = new Map([...(spec.photos ?? []), ...(spec.gauche?.photos ?? []), ...(spec.droite?.photos ?? [])].map((p) => [p.id, String(p.role)]));
        const pe = g.filter((x) => pleinEcran.has(x.id)).map((x) => ["pleine", "double"].includes(roleDe.get(x.id) ?? "") ? `${x.nom} en pleine page : ${PHRASE_PLEIN_ECRAN[pleinEcran.get(x.id)!]}` : `${x.nom} devait aller en pleine page (${PHRASE_PLEIN_ECRAN[pleinEcran.get(x.id)!]}) : aucun découpage ne le permettait`);
        doubles.push({ planche: numero, chapitre: c, photos: g.length, phrase: pe.length ? `${ph.phrase} ; ${pe.join(" ; ")}` : ph.phrase, regles: [...new Set([...ph.regles, ...spec.regles, ...(pe.length ? ["CG-24"] : [])])], ...(eoc ? { couleur: eoc } : {}), ...(paires.length ? { paires } : {}) });
        chargeesDeSuite = g.length >= REGLAGES_V2.CHARGEE_MIN ? chargeesDeSuite + 1 : 0;
      }
      if (spec.type === "double") { pl.photos = spec.photos; pl.textes = textes; }
      else {
        pl.gauche = { ...(spec.gauche ?? { photos: [] }) };
        pl.droite = { ...(spec.droite ?? { photos: [] }) };
        /* DA-16 (H-03, réglage `ordre` = « temps ») : le temps d'abord : la photo la plus tôt de la double est sur la page de gauche (une photo
           seule et l'ouverture gardent leur place) ; sinon les deux pages s'échangent */
        if (V2?.reglages.ordre === "temps" && g.length > 1 && spec.idee !== "seule") {
          const tot = [...g].filter((x) => x.date).sort((a, b) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : 0))[0];
          if (tot && pl.droite.photos?.some((p) => p.id === tot.id) && !pl.gauche.photos?.some((p) => p.id === tot.id)) {
            [pl.gauche, pl.droite] = [pl.droite, pl.gauche];
            pl.regles!.push("DA-16");
          }
        }
        if (spec.serie) pl.serie = true;
        /* N-36, M-07 : la page d'en face d'une photo seule n'est jamais un vide complet : elle prend la couleur de la photo */
        /* CG-74 (réglage `couleurUnique`) : plus de teinte tirée de la photo : la page d'en face reste au papier ici, M-07 (pose) et le budget
           lui donnent, s'il le faut, un RÔLE de l'accord retenu */
        if (spec.idee === "seule" && !couleurUniqueV2) pl.fond = { gauche: teinteDe(g[0]) ?? "aplatClair" };
        const cote = (pl.gauche.photos?.length ?? 0) >= (pl.droite.photos?.length ?? 0) ? "gauche" : "droite";
        pl[cote] = { ...pl[cote], textes };
      }
      planches.push(pl);
      journal.push({ quoi: `planche ${numero}`, ou: `chapitre ${c}`, detail: `${spec.idee} (${spec.classe}${spec.perdu ? ", fond perdu" : ""}) : ${g.map((x) => `${x.nom} ${x.forme} ${x.s.toFixed(2)}`).join(", ")}`, regles: spec.regles });
    }
  }
  const p1: PlancheTrame = {
    n: 0, type: "page1", idee: "page1", raison: "la plus forte des premiers moments (S-049)",
    /* E (18/11) : jamais un repère (« Titre », « Légende ») montré comme un contenu : sans mot-titre, pas de cadre de titre */
    droite: { photos: page1 ? [{ id: page1.id, role: "pleine", poids: 1.0 }] : [], textes: [...(ctx.motTitre ? [{ role: "titre", contenu: ctx.motTitre, lie_a: null, source: "brief" }] : []), ...(periode ? [{ role: "texte", contenu: periode, lie_a: null, source: "dates" }] : [])] },
  };
  /* CG-128 (réglage `uneFamilleEnsemble`) : la raison dit la règle qui a VRAIMENT pris la photo */
  const raisonFin = !V2?.reglages.uneFamilleEnsemble ? "les gens ensemble (S-055)"
    : derniereRegle.startsWith("les gens du voyage ensemble") ? "les gens du voyage ensemble (S-055, CG-128)"
      : derniereRegle.startsWith("le dernier") ? `le dernier moment fort du dernier jour (DA-17${derniereRegle.includes("(CG-116)") ? ", CG-116" : ""})` : derniereCouple ? "vous deux ensemble (CG-40)" : "les gens ensemble (S-055)";
  const pf: PlancheTrame = { n: numero + 1, type: "derniere", idee: "derniere", raison: raisonFin, gauche: { photos: derniere ? [{ id: derniere.id, role: "pleine", poids: 1.0 }] : [], textes: [] } };
  /* DA-21 (réglage `derniereBandeau`) : une horizontale en dernière page n'est jamais recadrée en pleine page verticale : elle se pose en
     bandeau (`GABARIT_DERNIERE_BANDEAU`), en héros, du blanc autour (M-07 habille la page si elle reste trop vide) */
  if (V2?.reglages.derniereBandeau && derniere?.couchee) {
    pf.gauche = { photos: [{ id: derniere.id, role: "heros", poids: 1.0 }], textes: [] };
    pf.gabarit = GABARIT_DERNIERE_BANDEAU;
    pf.raison = `${derniereRegle} ; horizontale : en bandeau, jamais coupée en pleine page (DA-21)`;
    journal.push({ quoi: "dernière page", ou: "dernière page", detail: `${derniere.nom} est horizontale : posée en bandeau (${GABARIT_DERNIERE_BANDEAU}), jamais recadrée en pleine page`, regles: ["DA-21"] });
  }
  if (page1) journal.push({ quoi: "page 1", ou: "page 1", detail: `${page1.nom} : la plus forte des premiers moments`, regles: ["S-049", "S-050"] });
  if (derniere) journal.push({ quoi: "dernière page", ou: "dernière page", detail: `${derniere.nom} : ${derniereRegle}`, regles: [...(derniereRegle.startsWith("le dernier") ? ["DA-17"] : ["S-055", "N-09"]), ...(derniereRegle.includes("(CG-116)") ? ["CG-116"] : []), ...(derniereRegle.includes("(CG-128)") ? ["CG-128"] : []), ...(derniereCouple ? ["CG-40"] : [])] });
  /* DA-19 : ce que le réglage `motifs` a tenu, ou pas (un chapitre trop étroit garde le découpage d'avant), dit au journal */
  if (V2?.reglages.motifs) {
    const ou = new Map<string, { noms: string[]; planches: Set<number> }>();
    for (const pl of planches) for (const p of [...(pl.photos ?? []), ...(pl.gauche?.photos ?? []), ...(pl.droite?.photos ?? [])]) {
      const x = P.get(p.id), k = x ? motifJour(x) : null;
      if (!x || !k) continue;
      const e = ou.get(k) ?? { noms: [], planches: new Set<number>() };
      e.noms.push(x.nom); e.planches.add(pl.n); ou.set(k, e);
    }
    const ouvertureN = new Set(planches.filter((pl) => pl.idee === "ouverture").map((pl) => pl.n));
    for (const [k, e] of ou) {
      if (e.noms.length < 2) continue;
      const sansOuv = [...e.planches].filter((n) => !ouvertureN.has(n));
      const pourquoi = e.noms.length > REGLAGES_V2.PHOTOS_MAX_DOUBLE ? `trop de photos pour une double (${e.noms.length})` : sansOuv.length <= 1 ? "l'une ouvre le chapitre, les autres suivent" : "aucun découpage ne les tenait ensemble";
      journal.push({ quoi: "motif", ou: k.split("|")[0], detail: e.planches.size === 1 ? `${e.noms.join(", ")} : même motif, même jour, sur la même double` : `${e.noms.join(", ")} : même motif, même jour, sur ${e.planches.size} doubles (${pourquoi})`, regles: ["DA-19"] });
    }
  }
  const toutes = [p1, ...planches, pf];

  /* 10. la trame et la sélection */
  const posees = new Set<string>();
  const lieu = new Map<string, LieuPhoto>();
  for (const pl of toutes) for (const p of [...(pl.photos ?? []), ...(pl.gauche?.photos ?? []), ...(pl.droite?.photos ?? [])]) {
    posees.add(p.id);
    place.set(p.id, pl.n === 0 ? "page 1" : pl.type === "derniere" ? "dernière page" : `double ${pl.n} (${pl.idee})`);
    lieu.set(p.id, { n: pl.n, type: pl.type, idee: pl.idee ?? "", role: p.role });
  }
  const nommees = new Set(posees);
  for (const p of props) for (const id of [...p.premiere, ...(p.quatrieme ?? [])]) nommees.add(id);
  const placeV2 = !!V2?.reglages.place && modeRec !== "aucun";
  /* 02/12 nuit (CG-33 à CG-36) : la géométrie ne joue qu'avec la place */
  const geometrieV2 = placeV2 && !!V2?.reglages.geometrie;
  const photosT: Trame["photos"] = {};
  const coupes = !!V2?.reglages.coupesSures;
  for (const x of tous_) {
    photosT[x.id] = {
      fichier: x.nom, l: x.l, h: x.h, visages: x.visages.length ? x.visages : null, zone: (x.v2?.zone21?.coeur ?? x.zone) as Boite4 | null, corps: x.corps.length ? x.corps : null,
      personnes: x.nbPers, teinte: teinteDe(x), ...(couleurUniqueV2 ? { palette: [...x.palette] } : {}), ...(V2?.reglages.niveauGraphique && V2.reglages.gout?.includes("CG-20") ? { teinteProfonde: teinteProfondeDe(x) } : {}), ...(x.date ? { date: x.date } : {}),
      ...(x.v2?.proteges ? { proteges: { gauche: x.v2.proteges.gauche, droite: x.v2.proteges.droite, haut: x.v2.proteges.haut, bas: x.v2.proteges.bas } } : {}),
      /* 01/12 (CG-07) : la carte de chaleur, pour qu'une photo posée par-dessus ne cache jamais un sujet */
      ...(x.v2?.chaleur ? { chaleur: x.v2.chaleur } : {}),
      /* 02/12 (CG-28 a) : la zone lue par l'éditeur, quand la zone de la pose est celle de la chaleur (v2.1) : le haut du sujet qu'elle garde */
      ...(V2 && modeRec !== "aucun" && !coupes && x.zone && x.v2?.zone21?.coeur ? { zoneLue: [...x.zone] as Boite4 } : {}),
      /* seconde passe : sans zone lue, la zone de la pose vient de la seule chaleur ; elle ne dit pas où est le sujet */
      ...(V2 && modeRec !== "aucun" && !coupes && !x.zone && x.v2?.zone21?.coeur ? { zoneDeChaleur: true as const } : {}),
      /* CG-102 (réglage `coupesSures`, R-C1) : la zone LUE = l'union des boîtes à garder ; sans elles, la saillance de l'éditeur seulement si
         elle ne couvre pas presque toute la photo (une zone qui couvre tout ne protège rien) */
      ...(coupes && modeRec !== "aucun" && x.v2?.zone21?.coeur ? (() => {
        const g = garderDe(x, null);
        const lue = g.length ? g.slice(1).reduce((a, b) => unionB(a, b), [...g[0]] as Boite4) : x.zone && x.zone[2] * x.zone[3] < REGLAGES_MAGAZINE_AZ.COUPE_SAILLANCE_TOUT ? ([...x.zone] as Boite4) : null;
        return lue ? { zoneLue: lue } : { zoneDeChaleur: true as const };
      })() : {}),
      /* CG-102 à CG-104 (réglage `coupesSures`) : les boîtes à garder, les défauts enlevables et le recadrage proposé, pour la pose */
      ...(coupes && boitesQuiProtegent(x.v2?.ia?.garder).length ? { garder: boitesQuiProtegent(x.v2?.ia?.garder).map((b) => ({ boite: [...b.boite] as Boite4, rang: b.rang })) } : {}),
      ...(coupes && x.v2?.ia?.defauts?.some((d) => d.enlevable && d.boite) ? { defautsEnlevables: x.v2.ia.defauts.filter((d) => d.enlevable && d.boite).map((d) => ({ type: d.type, boite: [...d.boite!] as Boite4 })) } : {}),
      ...(coupes && x.v2?.ia?.recadragePropose?.boite ? { recadragePropose: [...x.v2.ia.recadragePropose.boite] as Boite4 } : {}),
      /* 02/12 (CG-28, seconde passe) : un paysage en plan large, sans personne, n'a pas de sujet qu'un recadrage couperait (lecture IA) */
      ...(V2 && modeRec !== "aucun" && x.sujet === "paysage" && x.plan === "large" && x.nbPers === 0 ? { vueLarge: true as const } : {}),
      /* 02/12 soir (CG-30, réglage `place`) : un paysage ou un lieu en plan large ne va pas dans le plus petit cadre ; une photo que la lecture
         dit détail (objet ou plat serré, rôle détail, document) l'y remplace */
      ...(placeV2 && (x.sujet === "paysage" || x.sujet === "lieu") && x.plan === "large" ? { large: true as const } : {}),
      ...(placeV2 && (estDetail(x) || x.roleIa === "detail" || x.v2?.ia?.sujetSpecial === "document") ? { detailOk: true as const } : {}),
    };
  }
  const chapitresT: Record<string, { titre: string; statut: string; repli: string }> = {};
  for (const c of chaps) chapitresT[String(c)] = { titre: titreDe.get(c)!, statut: statutDe.get(c)!, repli: ctx.chapNom.get(c) ?? `Chapitre ${c}` };
  const trame = {
    lot: "compo", taille: typeof taille === "number" ? `${taille} pages` : "tout garder", titre: ctx.titre, profil: ctx.profil, sobre: ctx.sobre, pages,
    photos: photosT, planches: toutes, couvertures: props,
    style: ctx.style ? { paire: ctx.style.paire, couleurs: { ...ctx.style.couleurs } } : null,
    tri: {
      choisies: [...nommees].sort(),
      ecartees: tous_.filter((x) => x.ecart).map((x) => ({ id: x.id, raison: x.ecart![0].slice(0, 120) })),
      reserve: tous_.filter((x) => !x.ecart && !nommees.has(x.id)).map((x) => x.id).sort(),
      visees: posees.size || null,
    },
    faits: [...faits].sort(), sommet: sommet?.id ?? null, chapitres: chapitresT, m10: traceM10,
    ...(V2 && (V2.reglages.vignetteDure || V2.reglages.bandesVraies) ? { revue: { ...(V2.reglages.vignetteDure ? { vignetteDure: true } : {}), ...(V2.reglages.bandesVraies ? { bandesVraies: true } : {}) } } : {}),
    /* C25 (03/12) : les accords (CG-22, CG-23), seulement sous leur réglage ; la couleur (CG-25, CG-26) est posée par `composerAvecTrame` */
    ...(accordsR?.table ? { accords: { table: { type: typeDuMagazine(accordsR.type, V2!.reglages.niveauGraphique!, ctx.sobre), tags: Object.fromEntries(tous_.map((x): [string, TagsAccord] => [x.id, tagsDe(x.v2?.ia, x.nbPers)])) } } } : {}),
    ...(V2?.reglages.niveauGraphique ? { choix: { niveau: V2.reglages.niveauGraphique, notes: Object.fromEntries(tous_.map((x) => [x.id, x.s])), ...(V2.reglages.gout?.length ? { gout: [...V2.reglages.gout] } : {}) } } : {}),
    ...(placeV2 ? { place: true as const } : {}),
    ...(geometrieV2 ? { geometrie: true as const } : {}),
    /* CG-64 (03/12 soir, v3) : la variété des découpes se tient aussi à la POSE (famille de types de pages dans une fenêtre) */
    ...(V2?.reglages.rythme ? { rythme: true as const } : {}),
    /* refonte lot A (03/12 nuit) : CG-71, CG-72, CG-74, chacun sous son réglage */
    ...(V2?.reglages.doubleEntiere ? { doubleEntiere: true as const } : {}),
    ...(V2?.reglages.coupesSures ? { coupesSures: true as const } : {}),
    ...(V2?.reglages.agrandirAvantFond ? { agrandirAvantFond: true as const } : {}),
    ...(V2?.reglages.formeAvantFond ? { formeAvantFond: true as const } : {}),
    ...(V2?.reglages.heros ? { heros: true as const } : {}),
    ...(couleurUniqueV2 ? { couleurUnique: { budget: !!V2!.reglages.budgetCouleur } } : {}),
    ...(V2 && modeRec !== "aucun" ? { recadrage: { mode: modeRec, toutLeCadre: tous_.filter((x) => x.v2?.zone21?.toutLeCadre).map((x) => x.id).sort(), air: Object.fromEntries(tous_.filter((x) => x.v2?.zone21).map((x) => [x.id, x.v2!.zone21!.zone])) } } : {}),
  };
  const chapitres: ChapitreCompo[] = chaps.map((c) => ({ numero: c, titre: titreDe.get(c)!, statut: statutDe.get(c)!, repli: ctx.chapNom.get(c) ?? `Chapitre ${c}` }));
  void rond;
  return { trame, pages, chapitres, journal, place, lieu, nommees, propositions: props, ajustement, doubles, paires: [...pairesV2].sort(), ...(tailleCorps !== null ? { tailleCorps } : {}), ...(titresChoix ? { titres: titresChoix } : {}) };
}
