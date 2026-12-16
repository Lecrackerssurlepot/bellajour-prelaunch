/** ÉTAPE 1, LA LECTURE : ce que l'écran a le droit de demander à la route (16/12/2026, D40). Module PUR, relu avant tout appel payant. */

import type { Relu } from "../editeur/lireLesPhotos";

const PREFIXE = "data:image/jpeg;base64,";
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const image = (v: unknown): v is string => typeof v === "string" && v.startsWith(PREFIXE) && B64.test(v.slice(PREFIXE.length));
/** Le relevé d'un album de 500 photos tient dans 120 000 signes. */
export const RELEVE_MAX = 120_000;

export type DemandeLecture = { etape: "fiche"; image: string | null; photo: string | null } | { etape: "paire"; images: [string, string] } | { etape: "projet"; releve: string };
const CLES: Readonly<Record<DemandeLecture["etape"], readonly string[]>> = { fiche: ["cle", "etape", "image", "photo"], paire: ["cle", "etape", "images"], projet: ["cle", "etape", "releve"] };
export const estEtapeLecture = (c: Record<string, unknown>): boolean => typeof c.etape === "string" && Object.hasOwn(CLES, c.etape);

export function lireDemandeLecture(c: Record<string, unknown>): Relu<DemandeLecture> {
  const e = c.etape as DemandeLecture["etape"];
  const inconnue = Object.keys(c).find((k) => !CLES[e].includes(k));
  if (inconnue) return { ok: false, phrase: `clé inconnue : ${inconnue}` };
  /* l'une OU l'autre : l'identifiant d'une photo du dossier (le serveur la lit), ou l'image elle-même (création libre, HEIC) */
  if (e === "fiche") return image(c.image) && c.photo === undefined ? { ok: true, valeur: { etape: e, image: c.image, photo: null } }
    : typeof c.photo === "string" && c.photo.length <= 60 && c.image === undefined ? { ok: true, valeur: { etape: e, image: null, photo: c.photo } } : { ok: false, phrase: "une photo du dossier, ou une image JPEG" };
  if (e === "paire") return Array.isArray(c.images) && c.images.length === 2 && c.images.every(image) ? { ok: true, valeur: { etape: e, images: [c.images[0] as string, c.images[1] as string] } } : { ok: false, phrase: "deux images JPEG attendues" };
  return typeof c.releve === "string" && c.releve.trim().length > 0 && c.releve.length <= RELEVE_MAX ? { ok: true, valeur: { etape: e, releve: c.releve } } : { ok: false, phrase: "relevé attendu" };
}
