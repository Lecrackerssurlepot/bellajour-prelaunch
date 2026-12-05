/**
 * Ce que l'éditeur et le worker du compositeur se disent (04/12/2026, le gel de l'éditeur). Pur : ni React, ni réseau, ni horloge.
 *
 * Le transport est le CLONAGE STRUCTURÉ de `postMessage` : il porte les `Map` (les luminances), les `Set` et les `Float64Array` tels
 * quels, et refuse une fonction (une `DataCloneError`, rattrapée des deux côtés : la page retombe alors sur le fil principal). Aucune
 * fonction ne voyage : le rappel de progression reste dans le worker et n'envoie que des nombres (`AvanceCompo`).
 */

import type { AvanceCompo, EntreeCompo, IssueCompo } from "./types";

/** La version du protocole : la page et le worker la comparent à la poignée de main (un vieux fichier en cache ne compose jamais). */
export const VERSION_PROTOCOLE_WORKER = 1;

export type VersWorker = { type: "composer"; id: number; entree: EntreeCompo };
export type DepuisWorker =
  | { type: "pret"; version: number }
  | { type: "avance"; id: number; avance: AvanceCompo }
  | { type: "issue"; id: number; issue: IssueCompo }
  | { type: "erreur"; id: number; message: string };

/** La sortie SÉRIALISÉE, à l'octet : `Map` en paires, `Set` en liste, tableaux typés en liste, `undefined` gardé par un repère (le
 *  clonage le garde, JSON l'efface). Sert à comparer le chemin du worker et le chemin direct. */
export function serialiserCompo(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) => {
    if (x instanceof Map) return { "§map": [...x.entries()] };
    if (x instanceof Set) return { "§set": [...x.values()] };
    if (ArrayBuffer.isView(x) && !(x instanceof DataView)) return { "§typed": Array.from(x as unknown as ArrayLike<number>) };
    if (x === undefined) return "§undefined";
    return x;
  });
}
