/**
 * LA BIBLIOTHÈQUE DE GABARITS (01/12/2026, fiche C23) : les entrées générées (`donnees.ts`) devenues des `Template` du moteur.
 *
 * - `gabaritBibliotheque(id)` : un gabarit par son id, SANS fond ; `id + SUFFIXE_FOND` le rend AVEC son fond (un rôle du nuancier par
 *   côté, et ses aplats partiels). Branché dans `templateParId` (magazine.ts) : un magazine qui en porte un se relit partout.
 * - `gabaritsBibliotheque()` / `bibliothequePour(portee, n)` : têtes et variantes, sans fond, dans l'ordre des données.
 * - `ficheBibliotheque(id)` : tout ce qu'un écran « Gabarits » montre (sources, besoins des photos, textes, fond, étiquettes, niveau).
 * - `photosVontAuGabarit(t, rapports)` : la règle de BESOIN (CG-02) : chaque photo, dans l'ordre des cadres, tient dans la plage de proportions
 *   de son cadre (à `TOLERANCE_RAPPORT_BIB` près). Un gabarit d'ailleurs (sans plage) accepte tout.
 *
 * Rien ici n'entre dans `candidats` (magazine.ts) : la bibliothèque n'est PROPOSÉE que par la pose, sous le réglage `niveauGraphique`
 * (compositeur/choixGabarit.ts). Sans lui, aucun magazine ne change. Module PUR.
 */

import type { Aplat, Cadre, Template } from "../types";
import { signatureDe } from "../types";
import type { RoleCouleur } from "../nuancier";
import { ENTREES_BIBLIOTHEQUE } from "./donnees";
import type { CadreBib, EntreeBib, FondBib, FormeTexte } from "./types";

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
  return { x: c.x, y: c.y, l: c.l, h: c.h, ...f, ...(f.geant ? { geant: true as const } : {}) } as Cadre;
}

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

function templateDe(e: EntreeBib, avecFond: boolean): Template {
  const cadres = e.cadres.map(cadreDe);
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
export const estIdBibliotheque = (id: string): boolean => parId.has(id.endsWith(SUFFIXE_FOND) ? id.slice(0, -SUFFIXE_FOND.length) : id);
export const entreeBibliotheque = (id: string): EntreeBib | null => parId.get(id.endsWith(SUFFIXE_FOND) ? id.slice(0, -SUFFIXE_FOND.length) : id) ?? null;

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
