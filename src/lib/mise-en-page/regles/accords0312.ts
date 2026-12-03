/**
 * LES ACCORDS PHOTOS ↔ GABARITS (03/12, fiche C25) : CG-22 à CG-27 au registre. La SOURCE est `compositeur/accords.ts` (`REGLES_ACCORDS`) ;
 * ce fichier la recopie en données de registre, dans le même ordre (le harnais compare). Toutes ÉTEINTES par défaut (réglage
 * `ReglagesV2.accords`, sous `niveauGraphique`), donc « en ombre » tant que Mathias n'a pas tranché (`CHOIX-A-OU-B.pdf`).
 * Règles GÉNÉRALES (M-01) : aucune ne nomme un projet. Module pur.
 */

import type { Regle } from "./types";

type Ligne = Pick<Regle, "id" | "enonce" | "quand" | "alors" | "donnees" | "domaine"> & { controle: string };

const LIGNES: readonly Ligne[] = [
  { id: "CG-22", domaine: "pose", enonce: "Les tags de la double préfèrent une forme, un ton ou un niveau de gabarit, et chaque photo un emplacement (principale, accompagnement, détail, le côté où elle regarde dans la double) : la table d'accords, chaque ligne avec sa raison et sa source.", quand: "le réglage `accords.table` est présent (sous `niveauGraphique`)", alors: "un gabarit qui ne porte pas ce que la table préfère coûte `POIDS_LIGNE` × la part des photos concernées ; une photo posée contre son emplacement coûte `POIDS_EMPLACEMENT`", donnees: ["tags de la lecture IA", "formes et tons de la bibliothèque", "étiquettes du gabarit", "surface des cadres"], controle: "compositeur/accords.ts#TABLE_ACCORDS" },
  { id: "CG-23", domaine: "pose", enonce: "Le type du magazine (simple, créatif, fou) déplace le mélange des niveaux 2 et 3 ; il ne filtre rien.", quand: "le réglage `accords.table` est présent ; le type est choisi, sinon lu dans le curseur (un magazine sobre est simple)", alors: "chaque niveau coûte ce que `MELANGE_NIVEAUX` lui donne pour ce type ; CG-03 reste le plafond", donnees: ["curseur graphique", "sobriété", "étiquettes du gabarit"], controle: "compositeur/accords.ts#MELANGE_NIVEAUX" },
  { id: "CG-24", domaine: "structure", enonce: "Certaines photos vont en pleine page : tout le monde visible, un beau paysage, le moment important (coup de cœur, meilleure du chapitre). Plafonnées par magazine, dites dans le pourquoi de la double.", quand: "le réglage `accords.pleinEcran` est présent et la photo tient la pleine définition", alors: "une recette qui ne lui donne pas la pleine page ou la double coûte `PEN_PLEIN_ECRAN` ; au plus `PLEIN_ECRAN_PART` des photos gardées", donnees: ["nombre de personnes", "groupe compté", "sujet", "plan", "force d'image", "intérêt", "coup de cœur", "note"], controle: "compositeur/accords.ts#choisirPleinEcran" },
  { id: "CG-25", domaine: "couleur", enonce: "Le nuancier du magazine est un accord du catalogue choisi pour les photos (3 à 5 candidats, chacun avec sa version inversée).", quand: "le réglage `accords.nuancier` est présent (« auto » ou l'id d'un accord) et l'atelier n'impose pas de style", alors: "le style prend les rôles de l'accord retenu ; les candidats sont rendus avec le résultat", donnees: ["palettes des photos", "catalogue d'accords"], controle: "accordsCouleurs.ts#proposerAccords" },
  { id: "CG-26", domaine: "couleur", enonce: "Chaque double dit si elle a un fond, de quel côté, et lequel : jamais clair (sauf réglage), profond là où il y a du blanc, inversé quand la page porte un texte ; jamais sur une double dense, jamais deux de suite, une sur trois au plus.", quand: "le réglage `accords.nuancier` est présent", alors: "la page la moins imprimée reçoit le profond de l'accord, ou rien, et la trace dit pourquoi", donnees: ["part imprimée des pages", "nombre de photos", "textes écrits", "accord retenu"], controle: "compositeur/pose.ts#fondsDesAccords" },
  { id: "CG-27", domaine: "structure", enonce: "Une double qui garde une faute dure cède une photo à sa voisine du même chapitre ou à la réserve « utilisable ailleurs », si le magazine y gagne.", quand: "le réglage `accords.retour` est présent et une double garde une faute que ses photos causent (page presque vide, sujet coupé, personne coupée, trou blanc)", alors: "un seul déplacement par double, gardé seulement si les fautes baissent ; une receveuse ne cède jamais ; `RETOUR_ESSAIS_MAX` poses au plus", donnees: ["fautes du contrôle", "photos de la double", "chapitres"], controle: "compositeur/index.ts#retourSelection" },
];

export const ACCORDS_03_12: readonly Regle[] = LIGNES.map((l): Regle => ({
  id: l.id, domaine: l.domaine, famille: "preference", poids: 1, enonce: l.enonce, quand: l.quand, alors: l.alors, profils: "tous", donnees: l.donnees,
  statut: "en_ombre", source: "accords photos ↔ gabarits du 03/12 (C25), éteint par défaut, à trancher par Mathias (CHOIX-A-OU-B)", depuis: "2026-12-03", controle: l.controle,
}));

/** L'ordre des règles des accords, comparé à `REGLES_ACCORDS` par le harnais. */
export const ORDRE_ACCORDS: readonly string[] = LIGNES.map((l) => l.id);
