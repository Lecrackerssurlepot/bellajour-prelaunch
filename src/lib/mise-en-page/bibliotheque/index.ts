/**
 * LA BIBLIOTHÈQUE DE GABARITS (01/12/2026, fiche C23) : les entrées générées (`donnees.ts`) devenues des `Template` du moteur.
 *
 * - `gabaritBibliotheque(id)` : un gabarit par son id, SANS fond ; `id + SUFFIXE_FOND` le rend AVEC son fond (un rôle du nuancier par
 *   côté, et ses aplats partiels). Branché dans `templateParId` (magazine.ts) : un magazine qui en porte un se relit partout.
 * - `gabaritsBibliotheque()` / `bibliothequePour(portee, n)` : têtes et variantes, sans fond, dans l'ordre des données.
 * - `ficheBibliotheque(id)` : tout ce qu'un écran « Gabarits » montre (sources, besoins des photos, zones de texte et leurs bornes, fond
 *   relevé, étiquettes, niveau, variantes) ; `listerBibliotheque(filtres)` : les entrées filtrées (famille, portée, nombre de photos, niveau,
 *   ton, forme), têtes seules ou variantes comprises.
 * - `fondReleve(id)` : le fond relevé, en RÔLES par côté (le fond « couleur » des réglages, `reglagesGabarit.ts`).
 * - 01/12 après-midi : un texte relevé VERTICAL (`CadreBib.vertical`, son empreinte) devient un cadre tourné d'un quart de tour, dimensions échangées
 *   (`cadreDe`) ; un texte `sur: "photo"` reste un cadre de texte ordinaire (la pose lit la carte de chaleur, `texteSurZoneCalme`, `compositeur/choixGabarit.ts` (CG-14)).
 * - `photosVontAuGabarit(t, rapports)` : la règle de BESOIN (CG-02) : chaque photo, dans l'ordre des cadres, tient dans la plage de proportions
 *   de son cadre (à `TOLERANCE_RAPPORT_BIB` près). Un gabarit d'ailleurs (sans plage) accepte tout.
 *
 * Rien ici n'entre dans `candidats` (magazine.ts) : la bibliothèque n'est PROPOSÉE que par la pose, sous le réglage `niveauGraphique`
 * (compositeur/choixGabarit.ts). Sans lui, aucun magazine ne change. Module PUR.
 */

import type { Aplat, Cadre, Template } from "../types";
import { COLLAGE_DOS, PAGE_L } from "../geometrie";
import { orientationDe, signatureDe } from "../types";
import type { RoleCouleur } from "../nuancier";
import { baseDeId, zonesTexte, type ZoneTexte } from "../reglagesGabarit";
import { etiquettesDe, type Etiquettes, type NiveauGraphique } from "../etiquettes";
import { ENTREES_BIBLIOTHEQUE } from "./donnees";
import type { CadreBib, EntreeBib, FamilleBib, FondBib, FormeTexte, RolePhotoBib } from "./types";

export * from "./types";
export { ENTREES_BIBLIOTHEQUE };

/** Le suffixe d'id d'un gabarit AVEC son fond. */
export const SUFFIXE_FOND = "+f";
/** Une photo va à un cadre si son rapport est dans la plage du cadre, élargie de ce facteur (la plage est relevée à l'œil, ± 2 %). À CONFIRMER. */
export const TOLERANCE_RAPPORT_BIB = 1.1;

/** Une forme de texte → le cadre du moteur (rôle, corps, graisse ; le géant remplit son cadre). */
const TEXTE: Record<FormeTexte, Pick<Cadre, "role" | "taille" | "gras" | "geant">> = {
  "titre-geant": { role: "titre", taille: 60, gras: true, geant: true },
  titre: { role: "titre", taille: 28, gras: true },
  numero: { role: "titre", taille: 28, gras: true },
  chapeau: { role: "texte", taille: 12, gras: false },
  citation: { role: "texte", taille: 14, gras: false },
  colonne: { role: "texte", taille: 9, gras: false },
  legende: { role: "legende", taille: 7, gras: false },
};
/** Le fond relevé → un rôle du nuancier (jamais une teinte) : repris de la photo = l'aplat sourd ; contrasté = l'accent. Sans fond relevé,
 *  la version « avec fond » prend l'aplat repris de la photo. */
const ROLE_FOND: Record<Exclude<FondBib, "aucun">, RoleCouleur> = { "aplat-photo": "aplatSourd", "aplat-contraste": "accent" };

function cadreDe(c: CadreBib): Cadre {
  if (c.r === "photo") {
    const k: Cadre = { role: "photo", x: c.x, y: c.y, l: c.l, h: c.h };
    if (c.rotation) k.rotation = c.rotation;
    if (c.bord) k.bord = c.bord;
    if (c.rayon) k.rayon = c.rayon;
    if (c.ombre) k.ombre = true;
    return k;
  }
  const f = TEXTE[c.forme ?? (c.r === "titre" ? "titre" : c.r === "legende" ? "legende" : "colonne")];
  if (c.vertical) {
    /* l'empreinte (haute, étroite) → le cadre couché du texte, tourné autour du même centre (la convention de l'annexe DP-03) */
    const cx = c.x + c.l / 2, cy = c.y + c.h / 2;
    return { x: r2(cx - c.h / 2), y: r2(cy - c.l / 2), l: c.h, h: c.l, ...f, ...(f.geant ? { geant: true as const } : {}), rotation: c.vertical } as Cadre;
  }
  return { x: c.x, y: c.y, l: c.l, h: c.h, ...f, ...(f.geant ? { geant: true as const } : {}) } as Cadre;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function fondDe(e: EntreeBib): { fond: NonNullable<Template["fond"]>; decor: Aplat[] } {
  const fond: NonNullable<Template["fond"]> = {};
  const cotes: ("gauche" | "droite")[] = e.portee === "double" ? ["gauche", "droite"] : ["droite"];
  for (const c of cotes) {
    const f = e.fond[c] ?? "aucun";
    fond[c] = ROLE_FOND[f === "aucun" ? "aplat-photo" : f];
  }
  const decor: Aplat[] = (e.aplats ?? []).map((a) => ({ ...a, teinte: "aplatSourd" }));
  return { fond, decor };
}

/** 03/12 (audit des gabarits) : un TEXTE ne traverse jamais le pli d'une double. Cinq épingles relevées posaient un titre ou une légende
 *  à cheval (PB1-PL-718a22~V579.0, ~V595.2, PB1-PL-a5815c, PB1-PL-68f6c6, PB1-PL-ed970d~V645.0) : au dos collé, ces lettres partent
 *  dans la colle. Le cadre glisse, entier, du côté où il a le plus de surface, à `ECART_TEXTE_PLI` du pli (la colle `COLLAGE_DOS` et
 *  autant de sûreté). Les photos ne bougent pas (une photo à cheval est un geste, `X:` dans typesGabarits.ts). */
export const ECART_TEXTE_PLI = 2 * COLLAGE_DOS;
export function texteHorsDuPli(c: Cadre, portee: "page" | "double"): Cadre {
  if (portee !== "double" || c.role === "photo" || !(c.x < PAGE_L && c.x + c.l > PAGE_L)) return c;
  const aGauche = c.x + c.l / 2 < PAGE_L;
  return { ...c, x: aGauche ? PAGE_L - ECART_TEXTE_PLI - c.l : PAGE_L + ECART_TEXTE_PLI };
}

function templateDe(e: EntreeBib, avecFond: boolean): Template {
  const cadres = e.cadres.map(cadreDe).map((c) => texteHorsDuPli(c, e.portee));
  const t: Template = {
    id: avecFond ? e.id + SUFFIXE_FOND : e.id, nom: avecFond ? `${e.nom} (avec fond)` : e.nom, portee: e.portee,
    nbPhotos: cadres.filter((c) => c.role === "photo").length, signature: signatureDe(cadres), attribut: "original", origine: "epingle", cadres,
  };
  if (avecFond) {
    const f = fondDe(e);
    t.fond = f.fond;
    if (f.decor.length) t.decor = f.decor;
  }
  return t;
}

const parId = new Map<string, EntreeBib>(ENTREES_BIBLIOTHEQUE.map((e) => [e.id, e]));
const memo = new Map<string, Template>();

/** Un gabarit de la bibliothèque par son id (`…+f` : avec son fond), ou null. Le même objet à chaque appel (les étiquettes s'y mémoïsent). */
export function gabaritBibliotheque(id: string): Template | null {
  const deja = memo.get(id);
  if (deja) return deja;
  const avec = id.endsWith(SUFFIXE_FOND);
  const e = parId.get(avec ? id.slice(0, -SUFFIXE_FOND.length) : id);
  if (!e) return null;
  const t = templateDe(e, avec);
  memo.set(id, t);
  return t;
}
/** L'id de l'ENTRÉE (sans `+f` ni réglages `@R1.…`). */
const idEntree = (id: string): string => { const b = baseDeId(id); return b.endsWith(SUFFIXE_FOND) ? b.slice(0, -SUFFIXE_FOND.length) : b; };
export const estIdBibliotheque = (id: string): boolean => parId.has(idEntree(id));
export const entreeBibliotheque = (id: string): EntreeBib | null => parId.get(idEntree(id)) ?? null;

/** Le fond RELEVÉ d'une entrée, en rôles par côté (seuls les côtés où le relevé voit un fond) ; null hors bibliothèque. Sert au fond
 *  « couleur » des réglages (`reglagesGabarit.ts`), qui prend sinon l'aplat sourd. */
export function fondReleve(id: string): Partial<Record<"gauche" | "droite", RoleCouleur>> | null {
  const e = entreeBibliotheque(id);
  if (!e) return null;
  const out: Partial<Record<"gauche" | "droite", RoleCouleur>> = {};
  for (const c of ["gauche", "droite"] as const) { const f = e.fond[c]; if (f && f !== "aucun") out[c] = ROLE_FOND[f]; }
  return out;
}

let tous: Template[] | null = null;
/** Toutes les entrées (têtes et variantes), sans fond, dans l'ordre des données. */
export function gabaritsBibliotheque(): readonly Template[] {
  if (!tous) tous = ENTREES_BIBLIOTHEQUE.map((e) => gabaritBibliotheque(e.id)!);
  return tous;
}
const parNombre = new Map<string, Template[]>();
/** Les gabarits de la bibliothèque de cette portée et de ce nombre de photos, sans fond. */
export function bibliothequePour(portee: "page" | "double", n: number): readonly Template[] {
  const cle = `${portee}|${n}`;
  let l = parNombre.get(cle);
  if (!l) { l = gabaritsBibliotheque().filter((t) => t.portee === portee && t.nbPhotos === n); parNombre.set(cle, l); }
  return l;
}

/** CG-02 : les photos (leurs rapports largeur / hauteur, dans l'ordre des CADRES) vont-elles à ce gabarit ? Seuls les gabarits de la
 *  bibliothèque portent une plage ; tout autre gabarit accepte. Rend la raison du refus, ou null. */
export function photosVontAuGabarit(t: Template, rapports: readonly number[]): string | null {
  const e = entreeBibliotheque(t.id);
  if (!e) return null;
  const photos = e.cadres.filter((c) => c.r === "photo");
  for (let i = 0; i < photos.length && i < rapports.length; i++) {
    const p = photos[i].rapport;
    if (!p) continue;
    const r = rapports[i];
    if (r < p[0] / TOLERANCE_RAPPORT_BIB || r > p[1] * TOLERANCE_RAPPORT_BIB) return `photo ${i + 1} au rapport ${r.toFixed(2)} hors de la plage ${p[0]}–${p[1]} de son cadre`;
  }
  return null;
}

/* ─────────────────────────── ce que l'écran « Gabarits » lit (01/12 après-midi) ─────────────────────────── */

export type FiltresBibliotheque = {
  famille?: FamilleBib | readonly FamilleBib[];
  portee?: "page" | "double";
  /** Le nombre de photos (une valeur, ou une plage incluse). */
  nbPhotos?: number | { min?: number; max?: number };
  /** Le niveau graphique AU PLUS (1 sobre, 2, 3 très stylé) ; ou la liste exacte des niveaux voulus. */
  niveau?: NiveauGraphique | readonly NiveauGraphique[];
  /** Au moins un de ces tons (`classique`, `sobre`, `editorial`, `artistique`, `tres-crea`, `soiree`). */
  ton?: readonly string[];
  /** Au moins une de ces étiquettes de forme (celles du relevé, `FORMES_RELEVEES`). */
  forme?: readonly string[];
  /** Avec un texte posé sur une photo (true) ou sans (false). */
  texteSurPhoto?: boolean;
  /** Les variantes aussi (par défaut : les têtes de type seulement). */
  variantes?: boolean;
};
export type LigneBibliotheque = {
  id: string; type: string; nom: string; portee: "page" | "double"; famille: FamilleBib; nbPhotos: number; niveau: NiveauGraphique;
  reconnaissable: boolean; ton: string[]; forme: string[]; texteSurPhoto: boolean; vertical: boolean; reproductible: "oui" | "partiel"; nbVariantes: number;
};

const variantesParType = new Map<string, string[]>();
for (const e of ENTREES_BIBLIOTHEQUE) variantesParType.set(e.type, [...(variantesParType.get(e.type) ?? []), e.id]);
/** Les tons et étiquettes de forme présents dans la bibliothèque (pour les filtres de l'écran), triés. */
export const TONS_RELEVES: readonly string[] = [...new Set(ENTREES_BIBLIOTHEQUE.flatMap((e) => e.ton))].sort();
export const FORMES_RELEVEES: readonly string[] = [...new Set(ENTREES_BIBLIOTHEQUE.flatMap((e) => e.forme))].sort();

function ligneDe(e: EntreeBib): LigneBibliotheque {
  const t = gabaritBibliotheque(e.id)!;
  const et = etiquettesDe(t);
  return {
    id: e.id, type: e.type, nom: e.nom, portee: e.portee, famille: e.famille, nbPhotos: t.nbPhotos, niveau: et.niveau, reconnaissable: et.reconnaissable,
    ton: e.ton, forme: e.forme, texteSurPhoto: e.cadres.some((c) => c.sur === "photo"), vertical: e.cadres.some((c) => !!c.vertical),
    reproductible: e.reproductible, nbVariantes: (variantesParType.get(e.type)?.length ?? 1) - 1,
  };
}

/** Les entrées de la bibliothèque qui passent les filtres, dans l'ordre des données (têtes seules sauf `variantes`). Pur, déterministe. */
export function listerBibliotheque(f: FiltresBibliotheque = {}): LigneBibliotheque[] {
  const familles = f.famille === undefined ? null : new Set(typeof f.famille === "string" ? [f.famille] : f.famille);
  const n = f.nbPhotos;
  const niv = f.niveau;
  return ENTREES_BIBLIOTHEQUE.filter((e) => (f.variantes || e.id === e.type) && (!familles || familles.has(e.famille)) && (!f.portee || e.portee === f.portee))
    .map(ligneDe)
    .filter((l) => (n === undefined || (typeof n === "number" ? l.nbPhotos === n : l.nbPhotos >= (n.min ?? 0) && l.nbPhotos <= (n.max ?? Infinity)))
      && (niv === undefined || (typeof niv === "number" ? l.niveau <= niv : niv.includes(l.niveau)))
      && (!f.ton?.length || f.ton.some((x) => l.ton.includes(x)))
      && (!f.forme?.length || f.forme.some((x) => l.forme.includes(x)))
      && (f.texteSurPhoto === undefined || l.texteSurPhoto === f.texteSurPhoto));
}

export type FicheBibliotheque = LigneBibliotheque & {
  sources: string[];
  effetsRetires: string[];
  /** Les besoins des photos, dans l'ordre des cadres (la photo i va au cadre i). */
  photos: { orientation: "P" | "L" | "C"; rapport: [number, number] | null; role: RolePhotoBib | null }[];
  /** Les zones de texte et les bornes de leurs réglages (`zonesTexte`), avec la forme relevée. */
  textes: (ZoneTexte & { forme: FormeTexte | null })[];
  /** Le fond relevé (rôles par côté, vide = aucun). */
  fondReleve: Partial<Record<"gauche" | "droite", RoleCouleur>>;
  etiquettes: Etiquettes;
  /** Les ids du même type (la tête d'abord). */
  variantes: string[];
  /** Le gabarit, sans fond (à dessiner). */
  template: Template;
};

/** LA FICHE d'un gabarit de la bibliothèque (id d'entrée, `+f` ou réglé : la fiche est celle de l'entrée), ou null. */
export function ficheBibliotheque(id: string): FicheBibliotheque | null {
  const e = entreeBibliotheque(id);
  if (!e) return null;
  const t = gabaritBibliotheque(e.id)!;
  const textesBib = e.cadres.filter((c) => c.r !== "photo");
  return {
    ...ligneDe(e), sources: e.sources, effetsRetires: e.effetsRetires ?? [],
    photos: e.cadres.filter((c) => c.r === "photo").map((c) => ({ orientation: orientationDe(c.l, c.h), rapport: c.rapport ?? null, role: c.role ?? null })),
    textes: zonesTexte(t).map((z, k) => ({ ...z, forme: textesBib[k]?.forme ?? null })),
    fondReleve: fondReleve(e.id) ?? {}, etiquettes: etiquettesDe(t), variantes: variantesParType.get(e.type) ?? [e.id], template: t,
  };
}
