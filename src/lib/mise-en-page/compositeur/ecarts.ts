/**
 * LE PREMIER GESTE DU TRI (16/12/2026, D2) : des SIGNAUX de la Lecture aux écarts. La Lecture dit « floue », « doublon », « reprise » ; elle
 * n'écarte rien. C'est ici, et seulement ici, qu'un signal devient un écart. Module PUR.
 */

export type SignauxLecture = { ecarteeParAtelier: boolean; floue: boolean; /** Elle est sous une autre photo de sa pile : pourquoi. */ sousPile: string | null };
export type Ecart = { raison: string; regle: string };

/** L'atelier d'abord, puis la copie, puis la ratée, puis la reprise dont une autre est meilleure. */
export function ecartDuTri(s: SignauxLecture): Ecart | null {
  if (s.ecarteeParAtelier) return { raison: "écartée par l'atelier", regle: "atelier" };
  if (s.sousPile === "doublon") return { raison: "doublon d'une autre photo du dépôt", regle: "S-020" };
  if (s.floue) return { raison: "floue", regle: "S-023" };
  if (s.sousPile === "rafale") return { raison: "une autre de la rafale est gardée", regle: "S-027" };
  return null;
}
