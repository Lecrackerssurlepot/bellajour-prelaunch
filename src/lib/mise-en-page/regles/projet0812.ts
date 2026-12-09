/**
 * LE PROJET PILOTE LE MOTEUR (08/12, lot 2 des réglages du projet, CG-170 à CG-173) au registre. La SOURCE est `compositeur/projet.ts`
 * (appliqué sous le réglage `projet`) et `projet/reglagesProjet.ts` (`projetMoteur` : ce qui est dit). Règles GÉNÉRALES (M-01) : elles
 * lisent les valeurs dites d'un projet, jamais un projet nommé. Sans valeur dite, aucune ne joue : la machine décide comme avant.
 * Module pur.
 */

import type { Regle } from "./types";

const SOURCE = "Mathias, 08/12 (« le projet pilote le moteur », « qu'il soit capable de faire une mise en page par lui-même, avec les informations qu'il a en cas de non-critère, comme pour le B2C ») ; réglages de départ du projet validés le 08/12 (riche jusqu'à 6 photos, aérée à 2, 20 % d'aérées)";
const J = "2026-12-08";

type Ligne = Pick<Regle, "id" | "domaine" | "famille" | "enonce" | "quand" | "alors" | "donnees" | "controle">;

const LIGNES: readonly Ligne[] = [
  { id: "CG-170", domaine: "structure", famille: "preference", enonce: "La densité dite du projet passe avant celle du profil.", quand: "le client a répondu « Photos ? » (aérée ou dense) ou l'atelier a choisi une pastille, et le réglage `projet` est allumé", alors: "photos par double visées = la moyenne du mélange (riches et aérées à leur part), plafond = une double riche ; le reste du profil (pleines, séries) ne change pas ; sans réponse, la fourchette du profil", donnees: ["pastille du projet", "profil"], controle: "compositeur/projet.ts#parametresDuProjet" },
  { id: "CG-171", domaine: "structure", famille: "preference", enonce: "Le rythme dit du projet décide des pages fortes.", quand: "le client a répondu « Rythme ? » ou l'atelier l'a choisi, et le réglage `projet` est allumé", alors: "contrasté : les gestes forts aux temps forts (CG-67) ; régulier : aucun geste fort ; sans réponse, les réglages de l'éditeur", donnees: ["rythme du projet"], controle: "compositeur/projet.ts#reglagesDuProjet" },
  { id: "CG-172", domaine: "structure", famille: "preference", enonce: "La dernière page dite du projet passe avant celle de la machine.", quand: "le client a répondu « Les gens ? : fin du livre » ou l'atelier a choisi la dernière page, et le réglage `projet` est allumé", alors: "les gens ensemble, ou le dernier moment fort (DA-17) ; sans réponse, la machine", donnees: ["dernière page du projet"], controle: "compositeur/projet.ts#reglagesDuProjet" },
  { id: "CG-173", domaine: "pose", famille: "preference", enonce: "Le niveau graphique choisi par l'atelier pour le projet passe avant le niveau par défaut.", quand: "l'atelier a choisi un niveau (sobre, décalé, très stylé), et le réglage `projet` est allumé", alors: "le choix des gabarits, la typographie et les gestes suivent ce niveau ; sans choix, le niveau des réglages de l'éditeur (2)", donnees: ["niveau du projet"], controle: "compositeur/projet.ts#reglagesDuProjet" },
];

export const PROJET_08_12: readonly Regle[] = LIGNES.map((l): Regle => ({
  id: l.id, domaine: l.domaine, famille: l.famille, ...(l.famille === "preference" ? { poids: 1 } : {}), enonce: l.enonce, quand: l.quand, alors: l.alors,
  profils: "tous", donnees: l.donnees, statut: "codee", source: SOURCE, depuis: J, controle: l.controle,
}));
