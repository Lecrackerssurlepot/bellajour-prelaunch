/**
 * LA GÉOMÉTRIE DES CADRES (02/12 nuit, CG-33 à CG-36) au registre. Règles du maquettiste du 02/12 (MQ-N01 à MQ-N06,
 * `design-explorations/regles-2026-12-02/maquettiste.md`), lues sur les paires du banc de la place : le perroquet relégué en vignette
 * parce que le grand cadre est un couloir, une page gauche en désordre (gouttières de 15 et 5 mm), des bandes vides au pied que CG-32 ne
 * ferme pas, une ville en vignette sous une verticale. Sous le réglage `geometrie` de `ReglagesV2` (avec `place` et le recadrage v2.1),
 * ALLUMÉ NULLE PART : seul le banc le joue (`scripts/banc-geometrie.ts`). Seuils dans `compositeur/reglagesCompositeur.ts`
 * (`REGLES_GEOMETRIE`), tous des réglages de départ, à faire valider par Mathias. Règles GÉNÉRALES (M-01). Module pur.
 */

import type { Regle } from "./types";

const SOURCE = "règles du maquettiste du 02/12 (regles-2026-12-02) sur le banc de la place ; seuils de départ à faire valider par Mathias";

export const GEOMETRIE_02_12: readonly Regle[] = [
  {
    id: "CG-33", domaine: "pose", famille: "preference", poids: 1,
    enonce: "Un cadre ne fait pas perdre à sa photo plus que `PERTE_SOUPLE` de son rapport : le cadre du héros se cale sur sa photo, la gouttière se déplace.",
    quand: "le réglage `geometrie` (avec `place` et le recadrage v2.1) est présent ; la perte de rapport (1 − petit rapport / grand rapport) se mesure pour toutes les photos, hors bandeau voulu (`BANDEAU_RAPPORT`)",
    alors: "(1) le plus grand cadre, quand sa photo y perd plus que `PERTE_SOUPLE`, s'élargit (ou s'allonge) en déplaçant la gouttière qui le sépare de ses voisins : toute sa colonne (ou sa rangée) grandit, celle d'en face rétrécit du même pas, avant tout échange de cadres (CG-28 c, CG-30), jusqu'au plafond souple ou aussi loin que les voisins le permettent (un module `MODULE_MIN_MM`, la taille M-08 d'une photo de personnes, `PART_MIN_CADRE`, `PERTE_DURE`, sujet, visages, définition, textes du gabarit) ; (2) un héros qui tient son cadre ne le cède plus à un paysage (CG-30) ; (3) au score, chaque point perdu au-delà du plafond souple coûte `POIDS_PERTE` ; au-delà de `PERTE_DURE`, `POIDS_PLACE` au choix de la forme et le signal « cadre trop étroit pour sa photo »",
    profils: "tous", donnees: ["format de la photo", "cadre", "VIS", "zone importante", "textes du gabarit"],
    statut: "codee", source: SOURCE + " (MQ-N01, MQ-N02)", depuis: "2026-12-02",
    controle: "compositeur/geometrie.ts#deplacerGouttiere",
  },
  {
    id: "CG-34", domaine: "pose", famille: "interdit",
    enonce: "Un ajustement de cadre ne casse aucun alignement et ne laisse aucun bord « presque aligné » : égal à son voisin, ou franchement ailleurs.",
    quand: "le réglage `geometrie` est présent, et un cadre est ajusté après le choix de la forme (CG-31 agrandi, CG-32 grandi dans une bande, M-31 plié à sa photo)",
    alors: "deux bords homologues de la même page à moins de `ALIGNE_MM` sont alignés ; de `ALIGNE_MM` à `PRESQUE_MM` ils sont « presque alignés ». Une croissance (CG-31, CG-32) qui casse un alignement ou crée un presque-aligné n'a pas lieu ; un cadre plié (M-31) se pose contre un bord de sa case plutôt qu'au centre quand le centre le laisse presque aligné. Les presque-alignés qui restent (ceux des gabarits eux-mêmes) sont un signal, jamais une faute dure",
    profils: "tous", donnees: ["cadre"],
    statut: "codee", source: SOURCE + " (MQ-N04, MQ-N05)", depuis: "2026-12-02",
    controle: "compositeur/geometrie.ts#alignementsTenus",
  },
  {
    id: "CG-35", domaine: "pose", famille: "preference", poids: 1,
    enonce: "Le blanc du pied a un rôle : une bande vide que les cadres n'ont pas prise reçoit une photo de la réserve, sinon le bloc se recentre.",
    quand: "le réglage `geometrie` est présent, et une page (hors page de titre, respiration, page 1, dernière) garde, après CG-32, une bande sans photo ni texte posé d'au moins `BANDE_PIED_MIN` de sa hauteur utile (un cadre de texte du gabarit resté vide ne tient pas le blanc : CG-32 le prend aussi)",
    alors: "(1) une photo de la réserve du même chapitre et du même moment, couchée (`REPRISE_RAPPORT_MIN` à `REPRISE_RAPPORT_MAX`), jamais faible (`PLANCHER`) ni trop petite, rejoint la page, gardée seulement si le magazine n'a pas plus de fautes dures, que la bande disparaît et que la photo du plus grand cadre de la double y reste la plus grande (`REPRISE_ESSAIS_MAX` au plus) ; (2) sinon le bloc de photos de la page se recentre, la marge du bas plus grande de `RECENTRE_BAS_MM` (MEP-016), sans texte posé sur la page, les deux pages d'une double alignées bougeant du même pas ; ce qui reste est un signal « bande vide du pied »",
    profils: "tous", donnees: ["cadre", "textes posés", "réserve", "moment", "chapitre", "format de la photo"],
    statut: "codee", source: SOURCE + " (MQ-N03)", depuis: "2026-12-02",
    controle: "compositeur/geometrie.ts#bandePied",
  },
  {
    id: "CG-36", domaine: "pose", famille: "preference", poids: 0.5,
    enonce: "Une vue ouverte (paysage ou lieu en plan large) ne finit pas dans la bande résiduelle d'une grande verticale.",
    quand: "le réglage `geometrie` est présent ; la lecture dit un paysage ou un lieu en plan large, et une page porte un cadre de rapport `VERTICALE_RAPPORT` ou plus en hauteur",
    alors: "la vue (celle que CG-30 dit large, sans rien lui ôter de la garde du sujet de CG-28 : l'élargir au recadrage ajoutait des sujets entamés au banc) ; un cadre couché de rapport `RESIDUELLE_RAPPORT` ou plus, sous `RESIDUELLE_PART` de la page, à côté d'une grande verticale, pèse `POIDS_PLACE` au choix de la forme quand une vue y est posée (la pose cherche une forme où elle n'y est pas, sans faute dure de plus) ; si aucune forme de sa double ne la sort de là, la vue passe sur la double VOISINE du même chapitre (avant, puis après ; magazine reposé, gardé seulement sans faute dure de plus, si elle n'y est ni en bande résiduelle ni en détail et si la photo du plus grand cadre de la double qui la reçoit y reste la plus grande, `REPRISE_ESSAIS_MAX` essais au plus) ; ce qui reste est un signal « vue en bande résiduelle »",
    profils: "tous", donnees: ["sujet et plan lus", "personnes lues", "cadre"],
    statut: "codee", source: SOURCE + " (MQ-N06, paire 13)", depuis: "2026-12-02",
    controle: "compositeur/geometrie.ts#bandesResiduelles",
  },
];
