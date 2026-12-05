/**
 * DES NOTES JUSTES (03/12 nuit, refonte du moteur lot C, CG-94 à CG-101 ; N1 à N8 de l'iconographe). Lu SEULEMENT sous le réglage
 * `ReglagesV2.notesJustes` (et `coupesSures` pour le plafond de taille, CG-105). Module pur : ni réseau, ni horloge.
 *
 *  - N1 (CG-94) : la netteté se mesure sur le SUJET (`netteteDuSujet` : les boîtes à garder, sinon le meilleur dixième des cases 8 × 8),
 *    rapportée à la médiane des sujets du lot (`appliquerNotesJustes`) ; « floue » seulement si le sujet l'est. Un ciel lisse n'est pas un flou.
 *  - N2 à N5 (CG-95 à CG-98) : les formules d'`histoire`, d'`image`, de `gens` (notes.ts, sous l'option `justes`).
 *  - N6, N7 (CG-99, CG-100) : `score` (selection.ts, sous l'option `justes`).
 *  - N8 (CG-101) : `ordreDeSortie` (selectionV2.ts).
 * Chaque point lit la lecture v7 quand elle est là, sinon un REPLI mesuré, et la phrase le dit. Règles GÉNÉRALES (M-01).
 */

import { varianceLaplacien } from "../editeur/mesures";
import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";
import type { Ph } from "./selection";
import type { Decision, IAPhoto } from "./types";

const R = REGLAGES_MAGAZINE_AZ;
type B4 = readonly [number, number, number, number];

/** CG-100 (repli sans le champ `flore` de la lecture v7) : les motifs de la lecture v6 qui disent une plante. Une liste FERMÉE de mots. */
export const MOTIFS_FLORE: readonly string[] = ["fleur", "fleurs", "plante", "plantes", "feuille", "feuilles", "feuillage", "cactus", "orchidée", "orchidees", "orchidées", "bouquet"];
/** CG-98 : les défauts lus qui disent un bras ou un doigt au premier plan. */
export const DEFAUTS_BRAS: readonly string[] = ["bras_premier_plan", "doigt"];
/** CG-95 : les rôles du récit qui ouvrent ou ferment le voyage, et ceux qui font un moment. */
export const ROLES_FORTS: readonly string[] = ["depart", "arrivee", "retour"];
export const ROLES_MOMENT: readonly string[] = ["repas", "hebergement", "activite", "visite", "trajet"];

/**
 * N1 (CG-94) : la netteté du SUJET d'une image en gris (`l` × `h`, 0 à 255) : la variance du laplacien dans l'union des boîtes « principal »
 * à garder (en fractions), sinon dans le meilleur dixième des cases `NOTES_DIXIEME_CASES` × `NOTES_DIXIEME_CASES` (la moyenne des cases les
 * plus nettes, un dixième des cases au moins). Jamais la moyenne de l'image : un ciel lisse ne fait pas un flou.
 */
export function netteteDuSujet(g: ArrayLike<number>, l: number, h: number, boites: readonly B4[] | null = null): { valeur: number; source: string } {
  const decoupe = (x0: number, y0: number, x1: number, y1: number): number => {
    const cl = Math.max(0, x1 - x0), ch = Math.max(0, y1 - y0);
    if (cl < 3 || ch < 3) return -1;
    const t = new Uint8Array(cl * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cl; x++) t[y * cl + x] = g[(y0 + y) * l + x0 + x];
    return varianceLaplacien(t, cl, ch);
  };
  if (boites?.length) {
    const x0 = Math.min(...boites.map((b) => b[0])), y0 = Math.min(...boites.map((b) => b[1]));
    const x1 = Math.max(...boites.map((b) => b[0] + b[2])), y1 = Math.max(...boites.map((b) => b[1] + b[3]));
    const v = decoupe(Math.floor(Math.max(0, x0) * l), Math.floor(Math.max(0, y0) * h), Math.ceil(Math.min(1, x1) * l), Math.ceil(Math.min(1, y1) * h));
    /* une boîte mesurable (3 px au moins) dit la netteté du sujet, même nulle : un sujet uniforme EST flou */
    if (v >= 0) return { valeur: v, source: "dans les boîtes à garder" };
  }
  const N = Math.max(2, Math.round(R.NOTES_DIXIEME_CASES));
  const v: number[] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) v.push(Math.max(0, decoupe(Math.floor((c * l) / N), Math.floor((r * h) / N), Math.floor(((c + 1) * l) / N), Math.floor(((r + 1) * h) / N))));
  v.sort((a, b) => b - a);
  const k = Math.max(1, Math.ceil(v.length / 10));
  return { valeur: Math.round((v.slice(0, k).reduce((s, x) => s + x, 0) / k) * 100) / 100, source: `dans le meilleur dixième des cases ${N} × ${N}` };
}

/** CG-96, CG-105 : les défauts que la lecture v7 dit NON enlevables par recadrage (vide sans lecture v7 : rien n'est inventé). */
export const defautsNonEnlevables = (ia: IAPhoto | null | undefined): string[] => (ia?.defauts ?? []).filter((d) => !d.enlevable).map((d) => d.type);
/** CG-98 : un bras ou un doigt au premier plan est lu. */
export const brasLu = (ia: IAPhoto | null | undefined): boolean => (ia?.defauts ?? []).some((d) => DEFAUTS_BRAS.includes(d.type));
/** CG-100 : la flore est le sujet : le champ `flore` de la lecture v7, sinon (repli) un motif de `MOTIFS_FLORE`. */
export function estFlore(ia: IAPhoto | null | undefined): { oui: boolean; source: string } {
  if (typeof ia?.flore === "boolean") return { oui: ia.flore, source: "lecture v7" };
  const m = (ia?.motif ?? "").trim().toLowerCase();
  return { oui: !!m && MOTIFS_FLORE.some((f) => m === f || m.split(/\s+/).includes(f)), source: "repli : le motif lu" };
}
/** CG-99 : les personnes DU VOYAGE vues (la lecture v7, sinon le compte de la photo, passants déjà retirés par DA-11 quand il joue). */
export const personnesDuVoyage = (x: Ph): { n: number; lu: boolean } =>
  typeof x.v2?.ia?.personnesVoyage === "number" ? { n: x.v2.ia.personnesVoyage, lu: true } : { n: x.nbPers, lu: false };

/**
 * N1 (CG-94), N3 et R-C4 (CG-96, CG-105) : avant les notes, sur toutes les photos vivantes : `x.net` devient la netteté du SUJET rapportée à
 * la médiane des sujets du lot (quand la mesure existe) ; une photo dite floue dont le sujet est net cesse de l'être (et l'inverse) ;
 * une photo à défaut NON enlevable est plafonnée (jamais en grand, jamais en couverture, jamais en ouverture). Écrit le journal.
 */
export function appliquerNotesJustes(P: Map<string, Ph>, mesures: ReadonlyMap<string, { valeur: number; source: string | null }>, journal: Decision[], o: { notes: boolean; coupes: boolean }): void {
  const vivants = [...P.values()].filter((x) => !(x.ecart && x.ecart[1] !== "S-023"));
  const flousConfirmes = new Set<string>();
  if (o.notes) {
    const vals = vivants.map((x) => mesures.get(x.id)?.valeur).filter((v): v is number => typeof v === "number" && v > 0).sort((a, b) => a - b);
    const med = vals.length ? vals[Math.floor(vals.length / 2)] : 0;
    const nettes: string[] = [], floues: string[] = [];
    if (med > 0) for (const x of vivants) {
      const m = mesures.get(x.id);
      if (!m || !(m.valeur > 0) || !x.v2) continue;
      /* le REPLI (le meilleur dixième des cases, sujet inconnu) prouve qu'une partie de l'image est nette, jamais que le sujet est flou :
         il peut relever la netteté, pas l'abaisser, ni rendre une photo floue */
      const repli = estRepliDeNettete(m.source);
      const rel = Math.round((m.valeur / med) * 1000) / 1000;
      x.net = repli ? Math.max(x.net, rel) : rel;
      x.v2.netSujet = m.source ?? "mesure du sujet";
      const floue = rel < R.NOTES_FLOU_SUJET_REL && !repli;
      if (x.v2.floue && rel >= R.NOTES_FLOU_SUJET_REL) { x.v2.floue = false; if (x.ecart?.[1] === "S-023") x.ecart = null; nettes.push(x.nom); }
      else if (!x.v2.floue && floue && !x.gardee) { x.v2.floue = true; floues.push(x.nom); }
      /* CG-96 : un sujet flou est le premier défaut qu'aucun recadrage n'enlève, quand la mesure du sujet CONFIRME le flou lu */
      if (x.v2.floue && rel < R.NOTES_FLOU_SUJET_REL) flousConfirmes.add(x.id);
    }
    journal.push({ quoi: "notes", ou: "netteté", detail: med > 0
      ? `CG-94 : la netteté se lit sur le sujet, rapportée à la médiane des sujets du lot (${Math.round(med)}) ; floue sous ${R.NOTES_FLOU_SUJET_REL} fois la médiane : ${nettes.length ? `${nettes.join(", ")} n'${nettes.length > 1 ? "étaient" : "était"} floue${nettes.length > 1 ? "s" : ""} que par le fond` : "aucune floue rendue nette"}${floues.length ? ` ; sujet flou : ${floues.join(", ")}` : ""}${vivants.some((x) => estRepliDeNettete(mesures.get(x.id)?.source)) ? " ; sans boîte à garder ni visage, la mesure du meilleur dixième des cases relève la netteté, sans jamais l'abaisser ni rendre une photo floue" : ""}`
      : "CG-94 : aucune netteté du sujet mesurée sur ce lot : la netteté de l'image reste (repli)", regles: ["CG-94", "N-40"] });
  }
  const plafonnees: string[] = [];
  for (const x of vivants) {
    const d = [...defautsNonEnlevables(x.v2?.ia), ...(o.notes && flousConfirmes.has(x.id) ? ["sujet flou"] : [])];
    if (!d.length || !x.v2) continue;
    x.v2.plafonne = `défaut non enlevable lu (${d.join(", ")})`;
    plafonnees.push(`${x.nom} (${d.join(", ")})`);
  }
  journal.push({ quoi: "notes", ou: "défauts", detail: plafonnees.length
    ? `${o.notes ? "CG-96" : "CG-105"} : ${plafonnees.length} photo(s) à défaut non enlevable, jamais en grand, en couverture ni en ouverture : ${plafonnees.join(", ")}`
    : `${o.notes ? "CG-96" : "CG-105"} : aucun défaut non enlevable lu${vivants.some((x) => x.v2?.ia?.defauts) ? "" : " (la lecture ne porte pas les défauts : rien n'est inventé)"}`, regles: [o.notes ? "CG-96" : "CG-105"] });
}

/** CG-94 : la mesure vient-elle du REPLI (le meilleur dixième des cases, sans sujet connu) ? */
export const estRepliDeNettete = (source: string | null | undefined): boolean => !!source && source.startsWith("dans le meilleur dixième");

/** N8 (CG-101) : la clé de l'ordre de sortie : un défaut non enlevable d'abord, puis le cran d'image (faible d'abord). */
export const RANG_CRAN: Readonly<Record<string, number>> = { faible: 0, correcte: 1, bonne: 2, forte: 3 };
