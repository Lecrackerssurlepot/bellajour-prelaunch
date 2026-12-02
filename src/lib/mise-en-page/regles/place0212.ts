/**
 * LA PLACE DES PHOTOS (02/12 soir, CG-29 à CG-32) au registre. Retours de Mathias sur le banc A/B du 02/12 (`REPONSES-MATHIAS-02-12.md`) :
 * une personne en pied coupée aux cuisses, une ligne de ville dans la plus petite vignette, un détail trop petit, des bandes vides au-dessus
 * des photos. Sous le réglage `place` de `ReglagesV2` (allumé dans l'éditeur, `REGLAGES_EDITEUR`, éteint ailleurs : le magazine d'avant à
 * l'octet). Seuils dans `compositeur/reglagesCompositeur.ts` (`REGLES_PLACE`), tous à faire valider par Mathias. Règles GÉNÉRALES (M-01).
 * Module pur.
 */

import type { Regle } from "./types";

const SOURCE = "retour de Mathias sur le banc A/B du 02/12 (REPONSES-MATHIAS-02-12) ; seuils à faire valider";

export const PLACE_02_12: readonly Regle[] = [
  {
    id: "CG-29", domaine: "pose", famille: "interdit",
    enonce: "Une personne en pied a son cadre vertical : jamais coupée par un cadre couché.",
    quand: "le réglage `place` et le recadrage v2.1 sont présents, et une photo verticale (`EN_PIED_RAPPORT_MAX`) porte une personne ou un visage",
    alors: "dans l'ordre : (1) le découpage évite la recette qui met, en face d'une pleine page, cette verticale sur une page avec `TRES_LARGES_PAR_PAGE` très larges (`PEN_PAGE_EN_PIED`) ; (2) la photo s'échange avec le cadre vertical d'une autre photo si les deux restent saines ; (3) la pose cherche parmi tous les gabarits candidats un cadre vertical, s'il a moins de fautes dures et n'imprime aucune page moins ; sinon la faute dure « personne en pied coupée » (elle remplace P-14 / M-29 pour cette photo)",
    profils: "tous", donnees: ["format de la photo", "personnes lues", "VIS", "cadre", "zone importante"],
    statut: "codee", source: SOURCE + " (planche 10 du banc, variante plein écran)", depuis: "2026-12-02",
    controle: "compositeur/place.ts#enPiedCoupe",
  },
  {
    id: "CG-30", domaine: "pose", famille: "preference", poids: 0.5,
    enonce: "Un paysage ou un lieu en plan large ne va jamais dans le plus petit cadre.",
    quand: "le réglage `place` et le recadrage v2.1 sont présents, et la lecture dit un paysage ou un lieu en plan large",
    alors: "un cadre « détail » (sous `AIRE_DETAIL` du plus grand) n'est pas pour lui : (1) il s'échange avec une photo que la lecture dit détail, si les deux restent saines ; (2) la pose essaie les formes où il n'est pas un détail (dont des formes « deux pages » où il partage sa page avec une photo au plus), prises si elles n'ont pas plus de fautes dures et n'impriment aucune page moins ; ce qui reste est un signal « paysage en vignette » (`POIDS_PLACE` au choix)",
    profils: "tous", donnees: ["sujet et plan lus", "cadre", "surface relative du cadre"],
    statut: "codee", source: SOURCE + " (paire 13)", depuis: "2026-12-02",
    controle: "compositeur/place.ts#paysageEnDetail",
  },
  {
    id: "CG-31", domaine: "pose", famille: "preference", poids: 0.5,
    enonce: "Un cadre photo n'est jamais plus petit que `PART_MIN_CADRE` de la page : il grandit, ou la pose prend un autre gabarit.",
    quand: "le réglage `place` et le recadrage v2.1 sont présents, hors page de titre, respiration, page 1 et dernière page",
    alors: "le cadre grandit sans se déformer (même rapport) dans la place libre de sa page, à une gouttière des autres cadres et des textes, jamais posé sur une autre photo ; s'il ne le peut pas, il pèse `POIDS_PLACE` au choix de la forme (sans plus de fautes dures ni page moins imprimée) ; ce qui reste est un signal « cadre sous la taille minimale »",
    profils: "tous", donnees: ["cadre", "marges de la page"],
    statut: "codee", source: SOURCE + " (paire 4)", depuis: "2026-12-02",
    controle: "compositeur/place.ts#agrandirSansDeformer",
  },
  {
    id: "CG-32", domaine: "pose", famille: "preference", poids: 1,
    enonce: "Les cadres prennent la place disponible : une bande vide en haut ou en bas d'une page est prise par les cadres qui la bordent.",
    quand: "le réglage `place` et le recadrage v2.1 sont présents, une bande sans photo ni texte (posé ou prévu par le gabarit) d'au moins `BANDE_VIDE_MIN` de la hauteur, hors page de titre, respiration, page 1 et dernière page",
    alors: "les cadres qui tiennent tout le bord du bloc grandissent du même pas (`PAS_CROISSANCE_MM`) vers la marge : marges et gouttières gardées, bords alignés, chaque cadre garde son sens (couché ou vertical), et deux pages d'une même forme dont les blocs s'alignaient grandissent du même pas ; seulement tant que chaque photo garde ses visages, ses personnes, son sujet, sa définition et sa borne de recadrage. Un bord tenu par un seul de deux cadres ne bouge pas (il ouvrirait un trou blanc)",
    profils: "tous", donnees: ["cadre", "textes", "marges de la page", "VIS", "zone importante"],
    statut: "codee", source: SOURCE + " (paires 14, 23, 24, 29, 30)", depuis: "2026-12-02",
    controle: "compositeur/place.ts#bandesVides",
  },
];
