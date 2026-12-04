/**
 * LES RÈGLES DU FOND (04/12 soir, CG-125 à CG-132) au registre : quand un motif de fond se propose, la couleur coupée sur le bord
 * d'une photo, la réserve unie sous un texte posé sur un motif. La SOURCE est `fondsRegles.ts` ; les seuils sont `REGLAGES_FOND`
 * (réglages de départ, à faire valider par Mathias). Les avis PROPOSENT dans la palette de l'éditeur, ils n'imposent rien : un motif
 * ou une couleur glissés à la main se posent toujours. Règles GÉNÉRALES (M-01) : elles lisent la géométrie des cadres, jamais un projet.
 * Module pur.
 */

import type { Regle } from "./types";

const SOURCE = "demande de Mathias du 04/12 (« des règles qui font qu'on comprend quand le motif, on peut l'appliquer », « couper la couleur en 2 par rapport à une photo », « des règles algorithmiques qui s'adaptent aux différents gabarits ») ; CG-26 (jamais deux fonds de suite, une double sur trois au plus)";
const J = "2026-12-04";

type Ligne = Pick<Regle, "id" | "domaine" | "famille" | "enonce" | "quand" | "alors" | "donnees" | "controle">;

const LIGNES: readonly Ligne[] = [
  { id: "CG-125", domaine: "couleur", famille: "interdit", enonce: "Pas de motif sur une page couverte de photos : il ne se verrait que par éclats.", quand: "une photo couvre `PART_PLEINE_PAGE` de la page, ou les photos en couvrent plus de `PART_PHOTO_MAX_MOTIF`", alors: "aucun motif proposé sur cette page ; l'autre page de la double peut en recevoir un", donnees: ["surface des cadres photo", "surface de la page"], controle: "fondsRegles.ts#avisMotif" },
  { id: "CG-126", domaine: "couleur", famille: "interdit", enonce: "Jamais deux planches à motif de suite, jamais deux motifs différents côte à côte.", quand: "la planche d'avant ou d'après porte un motif, ou l'autre page de la double en porte un", alors: "refus sur une voisine ; sur l'autre page de la double, seulement le même motif (la double entière)", donnees: ["motifs posés des planches voisines"], controle: "fondsRegles.ts#avisMotif" },
  { id: "CG-127", domaine: "couleur", famille: "preference", enonce: "Une seule famille de motif par magazine.", quand: "un motif est déjà posé ailleurs dans le magazine", alors: "le motif conseillé est le plus posé du magazine", donnees: ["motifs posés du magazine"], controle: "fondsRegles.ts#motifDuMagazine" },
  { id: "CG-128", domaine: "couleur", famille: "preference", enonce: "Le motif reste rare : au plus une planche sur `MOTIF_UNE_PLANCHE_SUR`.", quand: "la planche n'a pas encore de motif et le plafond est atteint", alors: "aucun motif proposé (« assez de motifs ») ; un motif glissé à la main se pose quand même", donnees: ["nombre de planches", "planches à motif"], controle: "fondsRegles.ts#avisMotif" },
  { id: "CG-129", domaine: "couleur", famille: "preference", enonce: "Le motif va sur la page la plus libre ; il est FIN (lignes, croix) sous un texte ou dans un accord sobre, FRANC (pois, écailles, damier) sur une page aérée d'un accord vif.", quand: "aucun motif n'est encore posé dans le magazine", alors: "la page la moins couverte de photos ; un motif fin si elle porte un texte écrit ou si la chroma de l'accent est sous `CHROMA_SOBRE`, sinon franc", donnees: ["surface des cadres photo", "textes écrits", "chroma de l'accent"], controle: "fondsRegles.ts#MOTIFS_FINS" },
  { id: "CG-130", domaine: "couleur", famille: "interdit", enonce: "Une couleur coupée sur une photo ne coupe jamais un texte ni une autre photo, et ne fait jamais de lisière.", quand: "une coupe est posée ou proposée (ligne sur un bord ou le milieu d'une photo de la page)", alors: "la coupe n'existe que si la bande de couleur et le papier restant mesurent au moins `BANDE_MIN_MM`, si la ligne passe à `ECART_TEXTE_MM` de tout texte et ne traverse aucune autre photo (un bord aligné à `ALIGNE_MM` près est permis) ; jamais sur une pleine page. Elle se recalcule sur le gabarit du moment : un gabarit qui ne la permet plus ne la dessine pas", donnees: ["cadres photo", "cadres texte", "surface de la page"], controle: "fondsRegles.ts#rectCoupe" },
  { id: "CG-131", domaine: "couleur", famille: "preference", enonce: "Les coupes proposées vont de la plus « magazine » à la plus sage : la photo à cheval sur deux couleurs d'abord, puis la couleur arrêtée net au bord de la photo.", quand: "la planche a au moins une coupe permise (CG-130)", alors: "la ligne à mi-photo d'abord, puis un bord ; l'horizontale avant la verticale ; au plus `COUPES_PROPOSEES` ; la couleur est la dernière glissée, sinon le profond de l'accord (le clair sur un fond déjà profond)", donnees: ["cadres photo", "fond de la page", "accord"], controle: "fondsRegles.ts#coupesPossibles" },
  { id: "CG-132", domaine: "couleur", famille: "interdit", enonce: "Un texte ne se pose jamais à même un motif : une réserve unie, de la couleur de dessous, le détache.", quand: "une page porte un motif et un texte écrit", alors: "sous chaque texte écrit, un rectangle uni (le cadre agrandi de `RESERVE_MM`, gardé dans la page) de la couleur de la coupe si elle passe sous le texte, sinon du fond, sinon du papier ; un cadre vide n'en a pas", donnees: ["cadres texte", "textes écrits", "fond", "coupe"], controle: "fondsRegles.ts#reservesDuTexte" },
];

export const FONDS_04_12: readonly Regle[] = LIGNES.map((l): Regle => ({
  id: l.id, domaine: l.domaine, famille: l.famille, ...(l.famille === "preference" ? { poids: 1 } : {}), enonce: l.enonce, quand: l.quand, alors: l.alors,
  profils: "tous", donnees: l.donnees, statut: "codee", source: SOURCE, depuis: J, controle: l.controle,
}));
