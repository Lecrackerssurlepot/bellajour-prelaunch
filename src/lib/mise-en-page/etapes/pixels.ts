/**
 * ÉTAPE 1, LA LECTURE : ce qui se mesure sur les pixels, sans IA (16/12/2026, D40). Module PUR, le même au serveur et au navigateur.
 */

import { GRIS_COTE } from "./reprises";
import type { FichePhoto } from "./fichePhoto";

/** L'image grise 64 × 64, adoucie (moyenne 3 × 3) : le grain et la compression ne comptent pas dans la ressemblance. */
export function adoucir64(g: ArrayLike<number>): Uint8Array {
  const N = GRIS_COTE, out = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, n = 0;
    for (let j = Math.max(0, y - 1); j <= Math.min(N - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(N - 1, x + 1); i++) { s += g[j * N + i]; n += 1; }
    out[y * N + x] = Math.round(s / n);
  }
  return out;
}

const TUILE = 64;
/**
 * La netteté d'une image grise (≤ 1 024 px) : la variance du Laplacien par tuile de 64 px, au 90e centile. Banc du 16/12 : les vraies photos
 * vont de 80 à 18 963, les mises au point ratées fabriquées restent sous 24. Elle ne voit pas un bougé : elle ne juge donc jamais seule.
 */
export function netteteImage(g: ArrayLike<number>, l: number, h: number): number {
  const v: number[] = [];
  for (let ty = 0; ty + TUILE <= h; ty += TUILE) for (let tx = 0; tx + TUILE <= l; tx += TUILE) {
    let s = 0, s2 = 0, n = 0;
    for (let y = ty + 1; y < ty + TUILE - 1; y++) for (let x = tx + 1; x < tx + TUILE - 1; x++) {
      const i = y * l + x, d = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - l] - g[i + l];
      s += d; s2 += d * d; n += 1;
    }
    v.push(s2 / n - (s / n) ** 2);
  }
  v.sort((a, b) => a - b);
  return v.length ? Math.round(v[Math.floor(v.length * 0.9)]) : 0;
}
/** Sous cette netteté, une photo que l'IA trouve un peu douce est ratée. 25 et non 50 : une raie dans un aquarium (29) est douce, pas ratée. */
export const NETTETE_RATEE = 25;

/** Deux avis valent mieux qu'un : l'IA voit un flou ET la mesure le confirme = « fort ». La mesure seule ne condamne jamais (ciel, brume, neige). */
export function confirmerFlou(f: FichePhoto, nettete: number | null): FichePhoto {
  return f.flou === "leger" && nettete !== null && nettete < NETTETE_RATEE ? { ...f, flou: "fort", flou_cause: f.flou_cause === "aucune" ? "mise_au_point" : f.flou_cause } : f;
}

/** La fiche d'une capture d'écran : reconnue sur le poste, elle ne part JAMAIS à l'IA (elle porte souvent des données personnelles). */
export const ficheDeCapture = (): FichePhoto => ({
  description: "Capture d'écran", motif: "", sujet: "document", type_endroit: "ecran", cadre: "interieur", lumiere: "interieur", plan: "serre", humains_visibles: false, personnes_sujet: "0",
  corps_partiel: false, de_dos: false, foule: "aucune", pose: "sans_personne", geste: false, insolite: false, expression: "sans_visage", yeux_fermes: "sans_visage", regard_vers: "sans_visage",
  sujet_boite: [0, 0, 1, 1], a_ne_pas_couper: [], texte_lisible: true, lieu_lu: "", flou: "net", flou_cause: "aucune", defauts: [], document: true, sensible: true, ambiance: "calme", role_narratif: "aucun",
  interet: 0, pleine_page: false, couverture: false, zone_titre: "aucune",
});
