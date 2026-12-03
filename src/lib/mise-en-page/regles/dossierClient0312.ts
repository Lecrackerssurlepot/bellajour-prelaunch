/**
 * CE QUE LE CLIENT A DIT (03/12, CG-37 à CG-41) au registre. Le questionnaire de /composer (occasion, histoire, titre) arrivait jusqu'à
 * l'écran de l'éditeur sans jamais entrer dans la fiche du compositeur (N-54 lisait du vide). Sous le réglage `dossierClient` de
 * `ReglagesV2`, ALLUMÉ NULLE PART (seul `scripts/magazine-a-z.ts` le joue). Seuils dans `compositeur/reglagesCompositeur.ts`
 * (`COUPLE_PHOTOS_A_DEUX_MIN`), réglage de départ à faire valider par Mathias. Règles GÉNÉRALES (M-01). Module pur.
 */

import type { Regle } from "./types";

const SOURCE = "constat du 03/12 (le dossier du client n'entrait pas dans la fiche) ; demande de Mathias : le client a le dernier mot sur la machine";
const J = "2026-12-03";

export const DOSSIER_CLIENT_03_12: readonly Regle[] = [
  {
    id: "CG-37", domaine: "analyse", famille: "preference", poids: 1,
    enonce: "Le dossier du client remplit la fiche (occasion, titre, histoire) ; l'occasion se lit case par case.",
    quand: "le réglage `dossierClient` est présent et le dossier porte une occasion, un titre ou une histoire",
    alors: "chaque champ vide de la fiche reçoit celui du dossier (ce que l'atelier a saisi prime) ; l'occasion se coupe en cases aux « · » ; la première case qui dit un thème le donne (N-54), et la phrase cite la case",
    profils: "tous", donnees: ["occasion", "histoire", "titre"],
    statut: "codee", source: SOURCE, depuis: J,
    controle: "compositeur/dossierClient.ts#ficheAvecDossier",
  },
  {
    id: "CG-38", domaine: "analyse", famille: "preference", poids: 1,
    enonce: "Un couple écrit par le client fixe le profil « couple » ; sans ses mots, la machine peut encore le deviner.",
    quand: "le réglage `dossierClient` est présent et l'atelier n'a pas saisi de profil",
    alors: "si l'occasion ou l'histoire dit « en amoureux », « à deux », « en couple », « lune de miel », « voyage de noces », « romantique »…, le profil est « couple », même quand le thème donnerait un autre profil ; sinon, sans thème saisi, la machine le devine quand aucune photo ne montre plus de deux personnes (passants exclus) et qu'au moins `COUPLE_PHOTOS_A_DEUX_MIN` en montrent deux ; la phrase dit lequel des deux a décidé",
    profils: "tous", donnees: ["occasion", "histoire", "VIS", "personnes lues"],
    statut: "codee", source: SOURCE, depuis: J,
    controle: "compositeur/dossierClient.ts#coupleDevine",
  },
  {
    id: "CG-39", domaine: "selection", famille: "preference", poids: 1,
    enonce: "Un couple, c'est deux personnes attendues : les autres visages sont des passants.",
    quand: "le réglage `dossierClient` est présent et le profil est « couple »",
    alors: "le groupe vaut deux (sauf nombre saisi par l'atelier) et la règle des passants (DA-11) s'applique, même si son réglage est éteint",
    profils: ["couple"], donnees: ["personnes lues", "VIS", "plan"],
    statut: "codee", source: SOURCE, depuis: J,
    controle: "compositeur/index.ts#deux personnes attendues",
  },
  {
    id: "CG-40", domaine: "structure", famille: "preference", poids: 1,
    enonce: "La dernière page d'un couple les montre tous les deux ; un selfie à deux vaut une photo de personnes.",
    quand: "le réglage `dossierClient` est présent et le profil est « couple »",
    alors: "un selfie à deux (lecture « selfie », deux personnes) compte comme une photo de personnes ; la dernière page garde la photo du dernier moment (DA-17) si elle les montre à deux, sinon prend la plus forte du dernier tiers qui les montre à deux ; sans elle, la règle d'avant",
    profils: ["couple"], donnees: ["personnes lues", "VIS", "selfie", "DATE"],
    statut: "codee", source: SOURCE, depuis: J,
    controle: "compositeur/trame.ts#derniereCouple",
  },
  {
    id: "CG-41", domaine: "selection", famille: "preference", poids: 0.5,
    enonce: "Une activité écrite par le client (randonnée, baignade, balade) est un indice : les photos qui la montrent sortent en dernier quand la place manque.",
    quand: "le réglage `dossierClient` est présent et l'occasion ou l'histoire nomme une activité connue",
    alors: "une photo dont le motif, le sujet ou le lieu lu montre l'activité (un sentier ou une vallée pour la randonnée, une piscine naturelle ou une plage pour la baignade, un jardin ou un village pour la balade) est marquée ; quand la taille manque, elle sort après les autres photos sans gens ; rien n'est inventé (aucun lieu, aucun texte)",
    profils: "tous", donnees: ["occasion", "histoire", "motif", "sujet", "lieu lu"],
    statut: "codee", source: SOURCE, depuis: J,
    controle: "compositeur/dossierClient.ts#activiteMontree",
  },
];
