/**
 * LE SUJET RESTE ENTIER (02/12, CG-28) au registre. Retour de Mathias sur le banc A/B du 02/12 : un sujet coupé (tête, animal, sommet d'un
 * bâtiment) est éliminatoire. Actif par défaut en v2.1 (réglage `recadrage`, ce que compose l'éditeur) : c'est la correction d'un défaut,
 * pas un goût. Les seuils sont des CHOIX à faire valider (`compositeur/recadrageV2.ts`). Règle GÉNÉRALE (M-01). Module pur.
 */

import type { Regle } from "./types";

export const RECADRAGE_02_12: readonly Regle[] = [
  {
    id: "CG-28", domaine: "pose", famille: "interdit",
    enonce: "Le sujet reste entier sans que la page perde de la place : le cadre grandit ou prend sur son voisin, s'échange, ou la forme change, jamais un cadre rétréci ; un sujet coupé sans donnée est une faute comptée.",
    quand: "le réglage `recadrage` (v2.1) est présent et un cadre ne peut pas montrer toute la photo",
    alors: "le sujet est touché quand la zone lue par l'éditeur est entamée par le haut, la gauche ou la droite (`LUE_ENTAMEE_TOLERANCE`), ou quand tout le cadre compte ; sinon rien ne bouge. Touché et sans visage : (a) la coupe verticale se prend surtout en bas (`PART_DU_HAUT`) et la fenêtre garde le plus de la zone lue ; au-delà de `retraitMaxSansSujet`, (b) le cadre grandit dans le blanc (`CADRE_CROISSANCE_MAX`) ou sur la place du voisin de sa rangée (`VOISIN_CEDE_MAX`, bloc aux mêmes bords, gouttière gardée), jamais rétréci, (c) la photo s'échange avec un autre cadre qui ne l'abîme pas, (d) la pose prend une autre forme si elle n'imprime aucune page moins (`COUVERTURE_CEDEE_MAX`), la forme jugée après l'ajustement M-31 ; au-delà de `seuilFauteSansSujet` (34 %, 25 % quand tout le cadre compte) et hors paysage large, la faute dure « recadrage sans sujet connu » (une seule par photo). La boîte d'un visage monte de `VISAGE_CRANE` (le crâne)",
    profils: "tous", donnees: ["format de la photo", "cadre", "VIS", "zone importante", "zone lue par l'éditeur", "personnes lues", "sujet et plan lus"],
    statut: "codee", source: "retour de Mathias sur le banc A/B du 02/12 (paires 2, 3, 11, 12, 24), seconde passe du 02/12 (pas de bloc rétréci) ; seuils à faire valider", depuis: "2026-12-02",
    controle: "compositeur/recadrageV2.ts#retraitMaxSansSujet",
  },
];
