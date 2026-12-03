/**
 * « MAGAZINE DE A À Z » (03/12, CG-42 à CG-59) au registre : les couvertures vues chez Mathias (CG-42 à CG-48, réglage `couvertures`), des
 * titres vrais (CG-49 à CG-52, `titresVrais`), le budget de couleur (CG-53 à CG-57, `budgetCouleur`), la typo selon le magazine (CG-58,
 * CG-59, `typoProfil`). Chaque réglage est ALLUMÉ NULLE PART (seul `scripts/magazine-a-z.ts` les joue). Seuils dans
 * `compositeur/reglagesCompositeur.ts` (`REGLAGES_MAGAZINE_AZ`), réglages de départ à faire valider par Mathias. Règles GÉNÉRALES (M-01).
 * Module pur.
 */

import type { Regle } from "./types";

const SOURCE_COUV = "couvertures faites à la main par Mathias le 02/12 (COUV-N01 à COUV-N07) ; constat du 03/12 sur le premier magazine composé seul";
const SOURCE_TITRES = "constat du 03/12 (noms bruts de points d'intérêt, panneau titré deux doubles avant sa photo, titres d'ambiance) ; M-39 ; OUV-N01 de la fiche du 02/12";
const SOURCE_COULEUR = "fiche du coloriste du 02/12 (CB-N01 à CB-N04, CB-N06, CB-N10) ; goût dit de Mathias : plein de blanc, le bleu avec le beige";
const SOURCE_TYPO = "fiche du typographe du 02/12 (TY-N01) ; constat du 03/12 : une seule paire pour tous les profils";
const J = "2026-12-03";

export const MAGAZINE_AZ_03_12: readonly Regle[] = [
  /* ───────── les couvertures (réglage `couvertures`) ───────── */
  {
    id: "CG-42", domaine: "couverture", famille: "preference", poids: 1,
    enonce: "Le mot-titre vient du titre du client ; l'année se pose à part, petite, dans la police du texte.",
    quand: "le réglage `couvertures` est présent",
    alors: "le titre du client, débarrassé de ses mots génériques (voyage, vacances, souvenirs…) et de son année, donne le mot-titre en capitales ; sans titre, le lieu le plus juste (une île ou une région connue avant le pays) ; l'année des photos ou du titre va dans le sous-titre",
    profils: "tous", donnees: ["titre", "lieux", "DATE"],
    statut: "codee", source: SOURCE_COUV, depuis: J,
    controle: "compositeur/couvertures.ts#motTitreDuClient",
  },
  {
    id: "CG-43", domaine: "couverture", famille: "preference", poids: 1,
    enonce: "Trois propositions, trois humeurs : les personnes du voyage, le plus beau paysage en lumière, une personne et un coucher.",
    quand: "le réglage `couvertures` est présent et l'atelier n'a pas choisi de couverture",
    alors: "(1) la photo la plus forte qui montre le groupe (un couple : les deux ensemble), pleine page, avec une grille de quatre photos sans personne de moments différents au dos ; (2) le paysage le plus fort à la lumière dorée ou au coucher ; (3) une personne devant, un coucher au dos ; une photo de personnes peut venir de la réserve (jamais écartée, floue ni capture) puisqu'elle n'entre pas dans le corps ; une humeur sans photo qui la porte est sautée et dite",
    profils: "tous", donnees: ["personnes lues", "VIS", "lumière", "motif", "force"],
    statut: "codee", source: SOURCE_COUV, depuis: J,
    controle: "compositeur/couvertures.ts#troisCouvertures",
  },
  {
    id: "CG-44", domaine: "couverture", famille: "preference", poids: 1,
    enonce: "Chaque couverture a un côté à fond perdu et un côté papier ; les trois alternent le côté de la photo pleine.",
    quand: "le réglage `couvertures` est présent",
    alors: "les gabarits d'aperçu (photo pleine d'un côté, tirage ou grille sur le papier de l'autre) sont choisis pour que la première et la quatrième de couverture ne portent pas la photo pleine du même côté d'une proposition à l'autre",
    profils: "tous", donnees: ["orientation"],
    statut: "codee", source: SOURCE_COUV, depuis: J,
    controle: "couverture.ts#GABARITS_COUVERTURE_APERCU",
  },
  {
    id: "CG-45", domaine: "couverture", famille: "interdit",
    enonce: "Le titre se pose dans la bande la plus calme de la photo, jamais sur une personne ; son contraste se mesure.",
    quand: "le réglage `couvertures` est présent et la photo pleine porte le titre",
    alors: "la bande du haut ou du pied est choisie sur la carte de chaleur (la plus calme, sous `COUV_CHALEUR_CALME_MAX` de préférence) et jamais là où une personne est vue ; le contraste du titre sur la clarté mesurée sous lui doit tenir `COUV_CONTRASTE_TITRE`, sinon il passe en blanc",
    profils: "tous", donnees: ["chaleur", "VIS", "clarté"],
    statut: "codee", source: SOURCE_COUV, depuis: J,
    controle: "compositeur/couvertures.ts#bandeDuTitre",
  },
  {
    id: "CG-46", domaine: "couverture", famille: "preference", poids: 1,
    enonce: "La couleur du titre est tirée de la photo ; la même teinte fait le filet du tirage posé sur le papier.",
    quand: "le réglage `couvertures` est présent",
    alors: "la teinte la plus saturée de la palette (au moins `COUV_TEINTE_C_MIN` de chroma), assombrie à `COUV_TITRE_L_SOMBRE`, colore le titre et l'année si elle tient le contraste, sinon blanc ; sur le papier, cette teinte foncée fait le filet épais du tirage ; une grille de quatre prend un filet fin et clair (`COUV_FILET_FIN_L`)",
    profils: "tous", donnees: ["palette", "clarté"],
    statut: "codee", source: SOURCE_COUV, depuis: J,
    controle: "compositeur/couvertures.ts#habillerCouverture",
  },
  {
    id: "CG-47", domaine: "couverture", famille: "interdit",
    enonce: "Aucune photo d'une couverture proposée ne revient dans le corps, ni une photo du même motif prise le même jour.",
    quand: "le réglage `couvertures` est présent",
    alors: "les photos des trois propositions et leurs sœurs (même motif, même jour) sortent du corps ; la grille du dos préfère les photos sans sœur (`COUV_GRILLE_SOEURS_POIDS`) pour ne pas vider un chapitre",
    profils: "tous", donnees: ["motif", "DATE"],
    statut: "codee", source: SOURCE_COUV, depuis: J,
    controle: "compositeur/couvertures.ts#horsDuCorps",
  },
  {
    id: "CG-48", domaine: "couverture", famille: "preference", poids: 0.5,
    enonce: "Chaque décision de couverture a sa phrase de « pourquoi ».",
    quand: "le réglage `couvertures` est présent",
    alors: "la photo, le gabarit, la place du titre, sa couleur et le filet sont dits chacun par une phrase qui cite sa règle, jointe à la raison de la proposition",
    profils: "tous", donnees: [],
    statut: "codee", source: SOURCE_COUV, depuis: J,
    controle: "compositeur/index.ts#phrasesCouverture",
  },
  /* ───────── des titres vrais (réglage `titresVrais`) ───────── */
  {
    id: "CG-49", domaine: "texte", famille: "interdit",
    enonce: "Un titre est un lieu nommé que la double montre ; il se pose sur la double qui porte sa photo.",
    quand: "le réglage `titresVrais` est présent",
    alors: "le nom lu sur une photo de la double (un panneau gagne) passe avant la ville du GPS ; un nom lu ailleurs dans le chapitre ne va jamais sur une autre double",
    profils: "tous", donnees: ["lieu lu", "GPS"],
    statut: "codee", source: SOURCE_TITRES, depuis: J,
    controle: "compositeur/trame.ts#titreDuChap",
  },
  {
    id: "CG-50", domaine: "texte", famille: "interdit",
    enonce: "Un nom de point d'intérêt se nettoie ; s'il annonce un élément que la photo ne montre pas, on garde la ville.",
    quand: "le réglage `titresVrais` est présent et un nom de lieu est lu",
    alors: "les particules passent en bas de casse ; un nom qui commence par un élément (cascade, église, plage, sommet…) ne passe que si le motif ou le sujet lu le montre, sinon il est refusé et la ville reste ; un nom de rue ou de chemin passe",
    profils: "tous", donnees: ["lieu lu", "motif", "sujet"],
    statut: "codee", source: SOURCE_TITRES, depuis: J,
    controle: "compositeur/titres.ts#nomDeLieuPropre",
  },
  {
    id: "CG-51", domaine: "texte", famille: "interdit",
    enonce: "Jamais un titre d'ambiance : un chapitre sans lieu sûr n'a pas de titre.",
    quand: "le réglage `titresVrais` est présent",
    alors: "le titre d'une ouverture est ce que l'atelier a saisi, sinon le nom lu sur la photo d'ouverture, sinon la ville du GPS de cette photo, sinon rien (ni date ni thème inventé)",
    profils: "tous", donnees: ["lieu lu", "GPS"],
    statut: "codee", source: SOURCE_TITRES, depuis: J,
    controle: "compositeur/titres.ts#titreDOuverture",
  },
  {
    id: "CG-52", domaine: "texte", famille: "preference", poids: 0.5,
    enonce: "Une double pleine dont le lieu a deux mots et dont le ciel est calme des deux côtés porte le nom coupé par le pli.",
    quand: "le réglage `titresVrais` est présent et une seule photo couvre les deux pages",
    alors: "le premier mot sur la page gauche, le second sur la droite, en très grand (gabarit hors proposition), un surtitre minuscule (la date) au-dessus ; le ciel doit rester sous `COUV_CHALEUR_CALME_MAX` sur chaque moitié, sinon rien n'est posé et c'est dit",
    profils: "tous", donnees: ["lieu lu", "GPS", "chaleur"],
    statut: "codee", source: SOURCE_TITRES, depuis: J,
    controle: "compositeur/titres.ts#nomsAuPli",
  },
  /* ───────── le budget de couleur (réglage `budgetCouleur`, avec `niveauGraphique`) ───────── */
  {
    id: "CG-53", domaine: "couleur", famille: "preference", poids: 1,
    enonce: "Le blanc est le défaut : une part de pages blanches est visée selon le niveau graphique.",
    quand: "les réglages `budgetCouleur` et `niveauGraphique` sont présents",
    alors: "au plus (1 − `BLANC_NIVEAU_n`) des pages intérieures prennent un fond ; une page refusée faute de budget est dite (B-BUDGET), une page blanche par défaut aussi (B-DEFAUT)",
    profils: "tous", donnees: ["niveau graphique"],
    statut: "codee", source: SOURCE_COULEUR, depuis: J,
    controle: "compositeur/budgetCouleur.ts#budgetDeCouleur",
  },
  {
    id: "CG-54", domaine: "couleur", famille: "preference", poids: 1,
    enonce: "La couleur ne va qu'à trois lieux : l'ouverture d'un chapitre, le sommet, une respiration ; jamais sous une photo pleine page.",
    quand: "les réglages `budgetCouleur` et `niveauGraphique` sont présents",
    alors: "les vœux se rangent : sommet (F-SOM), ouvertures (F-OUV), respiration de `RESPIRATION_PHOTOS_MAX` photos au plus après une double d'au moins `CHARGEE_PHOTOS_MIN` (F-RESP) ; une page couverte à 90 % reste blanche (B-PLEINE)",
    profils: "tous", donnees: ["structure", "nombre de photos"],
    statut: "codee", source: SOURCE_COULEUR, depuis: J,
    controle: "compositeur/budgetCouleur.ts#F-RESP",
  },
  {
    id: "CG-55", domaine: "couleur", famille: "interdit",
    enonce: "Après une double forte, des doubles simples et blanches ; jamais deux doubles à fond de suite.",
    quand: "les réglages `budgetCouleur` et `niveauGraphique` sont présents",
    alors: "`SIMPLES_APRES_FORTE` doubles sans fond après une ouverture, une pleine page ou un fond (une seule au niveau 3, le sommet passe toujours) (B-FORTE) ; une double voisine d'un fond reste blanche (B-VOISIN)",
    profils: "tous", donnees: ["structure"],
    statut: "codee", source: SOURCE_COULEUR, depuis: J,
    controle: "compositeur/budgetCouleur.ts#B-VOISIN",
  },
  {
    id: "CG-56", domaine: "couleur", famille: "preference", poids: 1,
    enonce: "Le fond vient des accords du catalogue, choisi d'après les couleurs des photos de la double ; le bleu avec le beige est préféré.",
    quand: "une page reçoit un fond (CG-54 ou CG-57)",
    alors: "le meilleur accord pour les palettes de la double donne son clair (un clair plus lumineux que `FOND_CLAIR_L_MAX` ne se voit pas sur le papier : écarté) ; un accord au clair beige et au profond bleu gagne `BONUS_BLEU_BEIGE` ; les doubles style et à motifs restent hors du compositeur",
    profils: "tous", donnees: ["palette"],
    statut: "codee", source: SOURCE_COULEUR, depuis: J,
    controle: "compositeur/budgetCouleur.ts#fondDeLaDouble",
  },
  {
    id: "CG-57", domaine: "couleur", famille: "preference", poids: 0.5,
    enonce: "Une page presque vide garde toujours un fond, hors rythme et hors budget : la faute dure de la page vide prime.",
    quand: "les réglages `budgetCouleur` et `niveauGraphique` sont présents et une page est occupée à moins de `PAGE_VIDE_OCCUPEE_MAX`",
    alors: "son vœu passe avant tous les autres (F-VIDE), sans contrainte de rythme ni de budget ; ses voisines restent blanches (B-VOISIN) ; la phrase dit que la pose n'a pas trouvé de gabarit qui la remplisse. Écart assumé avec la fiche du coloriste (« en dernier ») : M-07 est une faute dure",
    profils: "tous", donnees: ["occupation"],
    statut: "codee", source: SOURCE_COULEUR, depuis: J,
    controle: "compositeur/budgetCouleur.ts#F-VIDE",
  },
  /* ───────── la typo selon le magazine (réglage `typoProfil`) ───────── */
  {
    id: "CG-58", domaine: "typo", famille: "preference", poids: 1,
    enonce: "La paire de polices se choisit d'après le profil et le niveau graphique, parmi les paires fermées du catalogue.",
    quand: "le réglage `typoProfil` est présent",
    alors: "une table par profil et par niveau donne une paire du catalogue (aucune police hors du catalogue) ; un couple au niveau 2 prend des capitales larges et grasses pour les titres et un serif fin pour les dates et les surtitres ; la phrase dit la paire et son humeur",
    profils: "tous", donnees: ["profil", "niveau graphique"],
    statut: "codee", source: SOURCE_TYPO, depuis: J,
    controle: "compositeur/typo.ts#paireDuMagazine",
  },
  {
    id: "CG-59", domaine: "typo", famille: "interdit",
    enonce: "Aucun texte imprimé sous `CORPS_INFO_MIN` points.",
    quand: "le réglage `typoProfil` est présent et le magazine a un style",
    alors: "un texte écrit dont le corps réel est plus petit est relevé (sa taille, jamais son cadre), à l'intérieur comme sur les couvertures ; le mot-titre, au corps calculé, n'est pas touché",
    profils: "tous", donnees: ["style"],
    statut: "codee", source: SOURCE_TYPO, depuis: J,
    controle: "compositeur/typo.ts#releverPetitsTextes",
  },
];
