/**
 * LE CHOIX DU GABARIT (01/12, fiche C23) : la liste ordonnée CG-01 à CG-15 du compositeur (CG-14 et CG-15 le 01/12 après-midi, rangées à leur place d'application), au registre. La SOURCE est
 * `compositeur/choixGabarit.ts` (`REGLES_CHOIX`) : ce fichier la recopie en données de registre, il ne la réécrit pas (le harnais compare).
 * Tout joue derrière le réglage `niveauGraphique` (`ReglagesV2`), ABSENT par défaut : hypothèses tant que Mathias n'a pas dit oui, sauf
 * la faute « sujet caché » du contrôle (CG-07), toujours active. Plus DA-22, le lieu du voyage, actif par défaut.
 * Règles GÉNÉRALES (M-01) : aucune ne nomme un projet. Module pur.
 */

import type { Regle } from "./types";

const J = "2026-12-01";
const S = "choix du gabarit du 01/12 (C23)";

/** Où chaque règle se contrôle dans le code (`fichier sous src/lib/mise-en-page#mot`, relu par le harnais). */
const CONTROLES: Readonly<Record<string, string>> = {
  "CG-01": "compositeur/pose.ts#gabaritsClasses(p2.portee",
  "CG-02": "compositeur/choixGabarit.ts#aContreSens",
  "CG-03": "compositeur/pose.ts#CG-03 niveau",
  "CG-04": "compositeur/choixGabarit.ts#margesConstantes",
  "CG-05": "compositeur/pose.ts#visages_sous_photo",
  "CG-06": "compositeur/choixGabarit.ts#ZONE_ENTAMEE_MAX",
  "CG-07": "compositeur/choixGabarit.ts#sujetCache",
  "CG-08": "compositeur/pose.ts#CG-08 vignette",
  "CG-09": "compositeur/pose.ts#pas en pleine page",
  "CG-10": "compositeur/pose.ts#repetition(",
  "CG-11": "compositeur/pose.ts#usagesReconnaissables",
  "CG-12": "compositeur/pose.ts#premierTour(",
  "CG-13": "compositeur/pose.ts#violationsRelachables",
  "CG-14": "compositeur/choixGabarit.ts#texteSurZoneCalme",
  "CG-15": "compositeur/pose.ts#PEN_MIROIR",
};

type Ligne = Pick<Regle, "id" | "enonce" | "quand" | "alors" | "donnees"> & { force: "jamais" | "relachable" | "preference" };

/** Les quinze règles (CG-14 et CG-15 depuis le 01/12 après-midi), dans l'ordre où la pose les applique (le texte de `REGLES_CHOIX`, en données de registre). */
const LIGNES: readonly Ligne[] = [
  { id: "CG-01", force: "jamais", enonce: "Le gabarit a autant de cadres photo que la planche a de photos, et sa portée (page ou double).", quand: "toujours", alors: "un gabarit d'un autre nombre ou d'une autre portée n'est pas admissible", donnees: ["nombre de photos", "portée"] },
  { id: "CG-02", force: "relachable", enonce: "Aucune photo à contre-sens, et chaque photo dans la plage de proportions de son cadre quand le gabarit en porte une.", quand: "le réglage `niveauGraphique` est présent et une photo perdrait plus de `PERTE_CONTRE_SENS_MAX` de son rapport dans un cadre d'orientation contraire", alors: "le gabarit est écarté ; il ne revient qu'en dernier recours (CG-13)", donnees: ["format de la photo", "cadre"] },
  { id: "CG-03", force: "relachable", enonce: "Le niveau graphique du gabarit (1 sobre, 2 décalé, 3 très stylé) ne dépasse pas le réglage ; l'ouverture voulue par la trame passe toujours.", quand: "le réglage `niveauGraphique` est présent", alors: "un gabarit de niveau supérieur (étiquettes : chevauchement, rotation, texte sur photo, fond plein = 3 ; hors grille, blanc tournant, bandeau = 2) est écarté", donnees: ["étiquettes du gabarit"] },
  { id: "CG-04", force: "relachable", enonce: "Marges et gouttières constantes, et pas de trou blanc dans le bloc de photos d'une page.", quand: "le réglage `niveauGraphique` est présent, hors respiration voulue et page de titre", alors: "un gabarit dont une photo sort de la zone utile sans aller au fond perdu, dont deux photos voisines sont séparées de moins d'une gouttière, ou qui laisse un trou blanc (DA-5), est écarté", donnees: ["cadres", "marges", "gouttière"] },
  { id: "CG-05", force: "jamais", enonce: "Jamais un visage ni une personne coupés, au pli, sous un texte ou sous une autre photo.", quand: "le réglage `niveauGraphique` est présent", alors: "une forme qui le ferait est une forme fautive : la pose essaie les suivantes, et la moins fautive passe devant", donnees: ["VIS", "corps", "cadres"] },
  { id: "CG-06", force: "jamais", enonce: "Jamais la zone importante entamée au-delà de `ZONE_ENTAMEE_MAX` par le recadrage.", quand: "le réglage `niveauGraphique` est présent", alors: "une forme qui l'entame est une forme fautive", donnees: ["zone importante", "cadre"] },
  { id: "CG-07", force: "jamais", enonce: "Une photo posée sur une autre ne tombe que sur des cases froides de sa carte de chaleur, hors de sa zone importante et de ses visages ; sans carte de chaleur, aucune superposition.", quand: "un gabarit superpose deux photos", alors: "la forme qui cache un sujet est fautive ; le contrôle en fait une faute dure « sujet caché », toujours active", donnees: ["carte de chaleur", "zone importante", "VIS"] },
  { id: "CG-14", force: "jamais", enonce: "Un texte du gabarit posé sur une photo ne tombe que sur des cases froides de sa carte de chaleur, jamais sur un visage ni sur la zone importante ; sinon il glisse vers la place calme la plus proche dans la même photo, sinon il n'est pas posé là.", quand: "le réglage `niveauGraphique` est présent et un cadre de texte du gabarit tombe sur une photo", alors: "le texte reste, glisse d'au plus `GLISSEMENT_MAX_MM`, ou va ailleurs (la trace le dit) ; sans carte de chaleur, jamais sur la photo", donnees: ["carte de chaleur", "zone importante", "visages", "cadres de texte du gabarit"] },
  { id: "CG-08", force: "relachable", enonce: "La photo la mieux notée prend le plus grand cadre, et une photo forte n'est jamais en vignette.", quand: "le réglage `niveauGraphique` est présent ; forte = note S-001 au moins `NOTE_PHOTO_FORTE`", alors: "un gabarit où la mieux notée n'a pas le plus grand cadre, ou où une forte tient moins de `PART_PAGE_PHOTO_FORTE` d'une page, est écarté", donnees: ["note", "aire du cadre"] },
  { id: "CG-09", force: "preference", enonce: "Les rôles de la trame : la pleine en pleine page, la double à cheval sur le pli, le héros au plus grand cadre.", quand: "toujours", alors: "un rôle non tenu coûte, et la trace le dit", donnees: ["rôle de la trame"] },
  { id: "CG-10", force: "relachable", enonce: "Jamais le même gabarit sur deux planches voisines, pas deux fois en trois planches, quatre fois au plus par 48 pages ; sous le réglage, une pleine page compte aussi.", quand: "toujours (la pleine page : sous `niveauGraphique`)", alors: "le gabarit est écarté ; la règle des trois planches cède en dernier recours, jamais celle des voisines", donnees: ["gabarits déjà posés"] },
  { id: "CG-11", force: "relachable", enonce: "Un gabarit reconnaissable se pose une fois au plus, et les reconnaissables tiennent au plus le quart des planches.", quand: "le réglage `niveauGraphique` est présent", alors: "un reconnaissable déjà posé `EMPLOIS_MAX_RECONNAISSABLE` fois, ou au-delà de `PART_MAX_RECONNAISSABLES`, est écarté", donnees: ["étiquettes du gabarit", "gabarits déjà posés"] },
  { id: "CG-12", force: "preference", enonce: "Entre les gabarits admissibles, la meilleure note de la pose.", quand: "toujours", alors: "coupe des photos, poids et rôles, page vide, textes sans cadre et origine départagent ; les dessinés passent devant", donnees: ["note de la pose"] },
  { id: "CG-15", force: "preference", enonce: "Avant de changer de gabarit, son miroir est essayé (gauche et droite échangées, textes compris, lecture respectée) ; le fond n'est jamais décidé par la machine.", quand: "le réglage `niveauGraphique` est présent", alors: "le miroir concourt sur la même note au prix de `PEN_MIROIR`, et il est posé en entier juste après le gabarit quand celui-ci laisse une faute dure", donnees: ["gabarit", "réglages du gabarit", "note de la pose"] },
  { id: "CG-13", force: "preference", enonce: "En dernier recours, les règles relâchables cèdent, chacune au prix d'un point, et la forme qui laisse le moins de fautes dures gagne.", quand: "aucun gabarit n'est admissible, ou toutes les formes ouvertes laissent une faute dure du contrôle", alors: "la répétition cède d'abord, puis CG-08, CG-04, CG-03 et CG-02 ensemble ; CG-01, CG-05, CG-06 et CG-07 ne cèdent jamais ; la trace le dit", donnees: ["règles enfreintes", "fautes dures"] },
];

/** LES RÈGLES DE GOÛT (banc A/B du 03/12), recopiées de `REGLES_GOUT` : éteintes par défaut (réglage `gout`), donc « en ombre ». */
const GOUT: readonly (Ligne & { controle: string })[] = [
  { id: "CG-16", force: "jamais", enonce: "Pas de blanc mort : une page occupée à moins de la moitié, avec un vide d'un seul tenant de plus d'un tiers de sa zone utile (un quart sans texte), sans fond ni titre, est une faute dure de la pose.", quand: "le réglage `gout` porte CG-16, hors respiration voulue et page de titre", alors: "la forme suivante est essayée ; sous CG-17, la page est colorée au lieu d'être cherchée", donnees: ["cadres posés", "textes écrits", "fonds"], controle: "compositeur/choixGabarit.ts#blancMort" },
  { id: "CG-17", force: "preference", enonce: "Une page en blanc mort reçoit un fond : la teinte de sa photo, ou l'aplat clair du nuancier si elle porte un texte.", quand: "le réglage `gout` porte CG-17", alors: "la page morte prend un fond, le texte reste lisible", donnees: ["cadres posés", "textes écrits", "teinte des photos", "nuancier"], controle: "compositeur/pose.ts#mortCg17" },
  { id: "CG-18", force: "preference", enonce: "Une photo forte commande : une forme où elle n'a pas deux fois la surface de la suivante coûte au premier tour.", quand: "le réglage `gout` porte CG-18, deux photos ou plus, hors série et ouverture voulue", alors: "la forme coûte `PEN_HIERARCHIE`", donnees: ["notes des photos", "surfaces des cadres"], controle: "compositeur/pose.ts#RAPPORT_HIERARCHIE" },
  { id: "CG-19", force: "preference", enonce: "La forme d'ouverture voulue par la trame s'impose une ouverture sur deux ; l'autre concourt avec la bibliothèque.", quand: "le réglage `gout` porte CG-19 et la trame nomme une forme d'ouverture", alors: "une ouverture sur deux est posée comme une double ordinaire", donnees: ["trame", "ouvertures précédentes"], controle: "compositeur/pose.ts#ouvertureForcee" },
  { id: "CG-20", force: "preference", enonce: "Le fond posé sur une page peu imprimée est la teinte profonde de sa photo, jamais la teinte pâle.", quand: "le réglage `gout` porte CG-20 et M-07 colore une page", alors: "la page prend la couleur dominante de sa plus grande photo en profond", donnees: ["palette des photos", "part imprimée de la page"], controle: "compositeur/trame.ts#teinteProfondeDe" },
  { id: "CG-21", force: "preference", enonce: "Quand la double porte un texte, la page peu imprimée le porte.", quand: "le réglage `gout` porte CG-21 et une page est imprimée à moins de la moitié", alors: "une forme qui pose le texte sur l'autre page coûte `PEN_PAGE_VIDE_SANS_TEXTE`", donnees: ["cadres posés", "textes de la double", "part imprimée des pages"], controle: "compositeur/pose.ts#PEN_PAGE_VIDE_SANS_TEXTE" },
];

export const CHOIX_GABARIT_01_12: readonly Regle[] = [
  ...LIGNES.map((l): Regle => ({
    id: l.id, domaine: "pose", famille: l.force === "preference" ? "preference" : "interdit", ...(l.force === "preference" ? { poids: 1 } : {}),
    enonce: l.enonce, quand: l.quand, alors: l.alors, profils: "tous", donnees: l.donnees, statut: "hypothese",
    source: `${S}${l.force === "relachable" ? ", relâchable en dernier recours (CG-13)" : ""}`, depuis: J, controle: CONTROLES[l.id],
  })),
  ...GOUT.map((l): Regle => ({
    id: l.id, domaine: "pose", famille: l.force === "preference" ? "preference" : "interdit", ...(l.force === "preference" ? { poids: 1 } : {}),
    enonce: l.enonce, quand: l.quand, alors: l.alors, profils: "tous", donnees: l.donnees, statut: "en_ombre",
    source: "banc A/B du 03/12 (grille du DA, juge IA étalonné), éteinte par défaut", depuis: "2026-12-03", controle: l.controle,
  })),
  { id: "DA-22", domaine: "texte", famille: "preference", poids: 2, enonce: "Le voyage se nomme par le lieu le plus juste : une seule région lue nomme le voyage, sinon le pays ; un titre saisi gagne toujours, puis le lieu corrigé par l'atelier.", quand: "toujours (actif par défaut) : la lecture IA donne le pays et les régions du voyage", alors: "le mot-titre et le « Où » du projet prennent la région quand elle est unique, le pays sinon", profils: "tous", donnees: ["lieu IA", "titre saisi", "lieu corrigé"], statut: "hypothese", source: "retour de Mathias du 01/12 (le pays nommait un voyage tout entier dans une seule île)", depuis: J, controle: "compositeur/fiche.ts#lieuDuVoyage" },
];

/** L'ordre de la liste (les identifiants), pour que le harnais le compare à `REGLES_CHOIX`. */
export const ORDRE_CHOIX_GABARIT: readonly string[] = LIGNES.map((l) => l.id);
/** L'ordre des règles de goût, comparé à `REGLES_GOUT` par le harnais. */
export const ORDRE_GOUT: readonly string[] = GOUT.map((l) => l.id);
