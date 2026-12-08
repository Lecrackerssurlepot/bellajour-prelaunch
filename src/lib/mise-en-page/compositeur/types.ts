/**
 * Le COMPOSITEUR (C20, 18/11/2026) : les types de ses entrées et de sa sortie. Module pur.
 *
 * Entrées : les photos (ce que l'éditeur sait de chacune : dimensions, date, mesures locales, lecture IA), le voyage (couche 7),
 * les lieux par chapitre (M-05), la FICHE (les réponses de l'atelier aux cinq questions, qui priment), le titre du projet.
 * Sortie : un premier jet valide (`lirePremierJet` l'accepte), les décisions (chacune cite sa règle), la sélection (posées, réserve,
 * écartées, avec la raison de chaque photo : M-02) et le contrôle (les fautes dures et les signaux).
 *
 * D29 : aucune identité. On compte les visages et les personnes, on ne les reconnaît jamais.
 */

import type { Boite } from "../editeur/saillance";
import type { StyleMagazine } from "../style";
import type { PremierJet } from "../editeur/premierJet";

/** Les formes d'une photo (decider.py) : U très large (≥ 1,9), H très haute (≤ 0,55), P portrait, C carrée, L paysage. */
export type Forme = "U" | "H" | "P" | "C" | "L";
export type Plan = "large" | "moyen" | "serre";
export type MomentJournee = "matin" | "jour" | "dore" | "nuit" | "interieur";
export type Ambiance = "calme" | "vivant" | "festif" | "intime" | "grandiose";
export type PersonnesVues = "0" | "1" | "2" | "groupe";

/** Ce que la lecture IA dit d'une photo (couches 5 et 6), tel que le compositeur le lit. */
export type IAPhoto = {
  interet: number;
  role: string | null;
  sujet: string | null;
  plan: Plan | null;
  /** Personnes vues nettement (couche 5) : 0, 1, 2 ou un groupe (3 et plus). */
  personnes: PersonnesVues | null;
  momentJournee: MomentJournee | null;
  ambiance: Ambiance | null;
  /** Le nom de lieu LU en entier sur la photo (regard fin), tel quel. */
  lieuLu: string | null;
  /** Le regard fin la voit en couverture. */
  couverture: boolean;
  /* ── v2 (18/11, définition v2, décision 11) : les tags du complément, tous FACULTATIFS (absent = inconnu, jamais zéro ni faux) ── */
  /** Le nombre EXACT de personnes vues (0 à 6, 7 = sept et plus) : remplace le « groupe = 3 » quand il est lu. */
  personnesNombre?: number | null;
  /** Un animal ou un document (billet, carte, capture, conversation, œuvre photographiée) est le sujet. */
  sujetSpecial?: "animal" | "document" | null;
  /** La force d'image (0 à 1) : la photo tient-elle seule, en grand ? La note « image » en part. */
  forceImage?: number | null;
  pose?: "pose" | "spontane" | null;
  geste?: boolean | null;
  insolite?: boolean | null;
  /** Regard fin : ce que dit le visage principal ; les yeux fermés ; un point d'accroche (paysage) ; la direction du regard. */
  expression?: "rire" | "sourire" | "tendre" | "neutre" | "grimace_subie" | null;
  yeuxFermes?: "oui" | "non" | "incertain" | null;
  pointAccroche?: boolean | null;
  regardVers?: "gauche" | "droite" | "face" | null;
  /** Le rang parmi les candidates couverture (1 = la meilleure), quand le classement a été lu. */
  rangCouverture?: number | null;
  /** 01/12 (DA-19, lecture v6) : le MOTIF (« jardin japonais »), normalisé ; absent = pas lu. Lu seulement avec le réglage `motifs`. */
  motif?: string | null;
  /* ── 03/12 (C25, la table d'accords) : trois tags de la lecture que le compositeur ne recevait pas ; lus SEULEMENT sous `accords`.
     Absent = pas lu (jamais faux). ── */
  /** v2 : la planche a vu un texte lisible en grand (panneau, enseigne) : il ne va jamais en détail. */
  texteLisible?: boolean | null;
  /** v2 : la planche la propose en « couverture », « pleine » ou « double » (« aucune » = null). */
  candidate?: "couverture" | "pleine" | "double" | null;
  /** v1 : le plus grand visage est un selfie (bras tendu) : jamais la principale d'une double qui a mieux. */
  selfie?: boolean | null;
  /** 03/12 nuit (lecture v7, lu seulement sous `recit` et `titresJustes`) : le type d'endroit (liste fermée de la lecture) ; absent = pas lu. */
  typeEndroit?: string | null;
  /** 03/12 nuit (lecture v7, GEO-06, lu seulement sous `recit`) : l'id d'une AUTRE photo qui montre la même vue depuis le même point. */
  memeEndroitQue?: string | null;
  /* ── 03/12 nuit, refonte lot C (lecture v7 « v3-garder », regard fin) : lus SEULEMENT sous `notesJustes` et `coupesSures`. Absent = pas lu
     (jamais faux ni zéro) ; le compositeur prend alors un repli mesuré, et le dit. ── */
  /** Les boîtes à ne pas couper (sujet principal, personne, animal, texte, monument, objet), en fractions [x, y, l, h]. */
  garder?: BoiteAGarder[] | null;
  /** Les défauts lus (bras au premier plan, passant, poteau, reflet de vitre…) et s'ils s'enlèvent par recadrage. */
  defauts?: DefautLu[] | null;
  /** Le recadrage proposé par le regard fin (une boîte en fractions) et le défaut qu'il enlève. */
  recadragePropose?: { boite: [number, number, number, number]; raison: string } | null;
  /** Le rôle dans le récit (depart, arrivee, trajet, hebergement, repas, activite, visite, retour, aucun). */
  roleNarratif?: string | null;
  /** Les personnes du voyage au premier plan, visages visibles ; `deDos` : celles vues de dos. */
  personnesVoyage?: number | null;
  deDos?: number | null;
  /** La hauteur du plus grand corps, en fraction de la photo (repli quand aucun visage n'est mesuré). */
  taillePersonne?: number | null;
  /** La lumière (douce, doree, dure, contre_jour, couvert, nuit, interieur). */
  lumiere?: string | null;
  /** La flore est le sujet (fleur, plante). */
  flore?: boolean | null;
  /** L'activité lue (baignade, repas, randonnée…). */
  activite?: string | null;
  /* ── 06/12 (CG-140 à CG-143, réglage `lieuGpsEtVue`) : lus SEULEMENT sous ce réglage. Absent = pas lu. ── */
  /** Les textes lisibles qui nomment un lieu et leur portée (lecture v7, `textes_lieu`) : CG-142, un texte « represente » ou « ailleurs »
   *  ne dit jamais où la photo est prise. */
  textesLieu?: TexteLieuCompo[] | null;
  /** Le lieu que l'IA VOIT, confronté aux lieux connus proches du GPS qu'on lui a donnés (`lieu_vu`) ; null = lu, aucun lieu vu. */
  lieuVu?: LieuVuCompo | null;
};

/** 06/12 (CG-142) : un texte lu qui nomme un lieu, et sa portée : ici (l'endroit où l'on est), represente (une image : azulejo, affiche,
 *  carte), ailleurs (un autre endroit). */
export type TexteLieuCompo = { texte: string; portee: "ici" | "represente" | "ailleurs" };
/** 06/12 (CG-140, CG-141) : ce que l'IA voit comme lieu. `parmiCandidats` : le nom est l'un des lieux connus proches du GPS donnés à la
 *  consigne (relu : vrai seulement si le nom y est vraiment) ; `preuve` : vue (l'endroit se reconnaît), panneau (seul un texte le nomme),
 *  les_deux ; `confiance` de 0 à 1. */
export type LieuVuCompo = { nom: string; parmiCandidats: boolean; preuve: "vue" | "panneau" | "les_deux"; confiance: number };

/** 03/12 nuit (lecture v7) : une boîte « à garder ». */
export type BoiteAGarder = { quoi: string; boite: [number, number, number, number]; rang: "principal" | "secondaire" };
/** 03/12 nuit (lecture v7) : un défaut lu, sa boîte, et s'il s'enlève par recadrage. */
export type DefautLu = { type: string; boite: [number, number, number, number] | null; enlevable: boolean };

/** Une photo, telle que le compositeur la lit. `id` est l'identifiant de l'éditeur ; `nom` le nom de fichier (le premier jet s'y relie). */
export type PhotoCompo = {
  id: string;
  nom: string;
  l: number;
  h: number;
  /** Date de prise locale ISO (« 2025-11-05T10:03:02 ») ; null sans date. */
  date: string | null;
  /** Une date estimée (numéro de galerie) ; jamais une date de prise. */
  dateEstimee?: string | null;
  /** Netteté du sujet rapportée à la médiane du lot (1 = la médiane) ; 1 si inconnue. */
  netteteRel: number;
  /** Visages détectés, boîtes en fractions de la photo (D29 : des boîtes, jamais des personnes). */
  visages: Boite[];
  zone: Boite | null;
  palette: string[];
  /** La bande la plus calme pour un titre (haut, bas, gauche, droite) ; null si rien n'est calme. */
  calme: "haut" | "bas" | "gauche" | "droite" | null;
  /** Le moment (une clé stable : les photos d'un même temps fort). */
  moment: string | null;
  /** Écartée par la lecture locale (doublon exact, floue) : jamais posée, toujours listée avec sa raison. */
  ecart: { raison: string; regle: string } | null;
  ia: IAPhoto | null;
  /** Le chapitre donné par le voyage (couche 7), 1 à n ; null sans voyage. */
  chapitre: number | null;
  /** M-13 (18/11) : gardée par l'atelier (coup de cœur ou gardée). Sa marque PRIME : la machine ne l'écarte jamais, ne la met jamais en
   *  réserve pour une note ou un « à écarter », et la pose avant les autres quand la place manque. Absente = sans marque. */
  gardee?: true;
  /** v2 : l'empreinte dHash 64 bits (16 hexas) : « presque identique » se juge sur les IMAGES (distance), jamais sur des étiquettes. */
  empreinte?: string | null;
  /** v2 (V2-CHR-04) : le numéro de galerie du fichier (ordre d'arrivée), un indice pour placer une photo sans date. */
  numeroGalerie?: number | null;
  /** v2.1 (M-29) : la carte de chaleur 16 × 16 (256 chiffres de 0 à 9, `Mesure.chaleur`) : ce qu'on peut enlever, ce qu'on met en avant. */
  chaleur?: string | null;
  /** v2.1 : ce que le regard fin propose d'enlever (« couper légèrement bas du trottoir »), en mots, pour la raison d'un rognage. */
  recadrageConseil?: string | null;
  /** 01/12 (H-05) : la ville du GPS de la photo (Geoapify, `PhotoMaq.ville`), un fait ; absente = inconnue. Lue seulement quand le
   *  réglage `lieuNouveau` est actif. */
  ville?: string | null;
  /** 03/12 nuit (GEO-01, GEO-02) : les coordonnées GPS de la photo ; absentes = inconnues. Lues seulement sous le réglage `recit`. */
  gps?: { lat: number; lon: number } | null;
  /** 06/12 (CG-140, réglage `lieuGpsEtVue`) : les lieux CONNUS à moins de `RAYON_PRECIS_M` du GPS de la photo (Geoapify, `lieux.ts`,
   *  `LIEUX_PROCHES_MAX` au plus, du plus proche au plus loin) ; [] = demandés, aucun ; absent = pas demandés (aucune seconde preuve). */
  lieuxProches?: string[] | null;
  /** 08/12 (CG-146, réglage `panneauEnTitre`) : les noms de RUE ou de chemin à moins de `RAYON_PRECIS_M` du GPS de la photo (Geoapify :
   *  géocodage inverse, `ruesDepuisInverse`, et recherche du nom lu près du GPS, `ruesDepuisRecherche`, dans `lieux.ts`) ; [] = demandés,
   *  aucun ; absent = pas demandés (un panneau de rue n'a alors aucune confirmation). */
  ruesProches?: string[] | null;
  /** 03/12 nuit (GEO-01) : le décalage horaire de l'appareil (« -04:00 ») ; absent = inconnu. Lu seulement sous `recit`. */
  decalage?: string | null;
  /** 03/12 nuit (N1, réglage `notesJustes`) : la netteté BRUTE du sujet (variance du laplacien dans le visage ou la zone de l'éditeur, sinon
   *  dans les boîtes « à garder », sinon dans le meilleur dixième des cases 8 × 8), et d'où elle vient. Absente = inconnue. */
  netteteSujetMesuree?: number | null;
  netteteSujetSource?: string | null;
};

export const THEMES = ["road_trip", "ville", "plage", "fete", "evenement", "annee", "autre"] as const;
export type Theme = (typeof THEMES)[number];
export const AMBIANCES_FICHE = ["sobre", "equilibre", "stylise"] as const;
export type AmbianceFiche = (typeof AMBIANCES_FICHE)[number];
export const PROFILS = ["long_voyage_famille", "vacances_festives_jeunes", "couple", "evenement_un_jour", "annee_de_vie", "sejour_court"] as const;
export type Profil = (typeof PROFILS)[number];

/** LA FICHE : les cinq questions, toutes facultatives. Ce que l'atelier y met PRIME sur ce que la machine devine. */
export type Fiche = {
  theme?: Theme;
  /** Combien de personnes dans le groupe (M-04 : une couverture montre tout le groupe, ou personne). */
  personnes?: number;
  ambiance?: AmbianceFiche;
  /** M-15 (18/11) : « machine » (absente = la même chose) : la machine propose la taille (le nombre de pages commandé s'il est connu,
   *  sinon M-09) ; « tout » (M-09 : on garde les bonnes, les pages s'adaptent) ; ou un nombre de pages (multiple de 4), choisi APRÈS
   *  la proposition dans le bandeau, jamais demandé avant. */
  taille?: "machine" | "tout" | number;
  /** Les lieux ou les mots à faire apparaître, dans l'ordre (les étapes d'un road trip). */
  lieux?: string[];
  /* ── v2 (18/11, décision 10 : « un peu comme notre processus d'avant ») : les trois questions facultatives au client, et ce que le
     dossier porte déjà (questionnaire de /composer : occasion, histoire, titre). Toutes peuvent rester vides. ── */
  /** Q3 « Vos photos préférées » : des identifiants de photos ; elles valent un coup de cœur (grand format si la définition suit). */
  preferees?: string[];
  /** Ce que c'était, dans les mots du client (écran 1 de /composer) : aide à deviner le thème, jamais imprimé. */
  occasion?: string;
  /** Le titre donné par le client (écran 3 de /composer) : le seul texte qu'on n'invente pas (couverture, page 1). */
  titreClient?: string;
  /** 03/12 (CG-37) : l'histoire écrite par le client (écran 2 de /composer), lue seulement sous le réglage `dossierClient` ; jamais imprimée. */
  histoire?: string;
  /* ── la page Analyse (18/11 soir, M-34) : chaque mot de la ligne du projet se corrige d'un clic ; la correction prime ── */
  /** « Où » corrigé (le pays ou la région) : il passe avant le pays lu par le voyage pour le mot-titre. */
  pays?: string;
  /** « Profil » corrigé : il passe avant le profil déduit du thème et de la durée. */
  profil?: Profil;
  /** Les chapitres RENOMMÉS par l'atelier (numéro → titre) : le nom saisi passe avant tout nom lu. */
  chapitres?: Record<string, string>;
};

/** Le voyage (couche 7, un appel texte) : chapitres en identifiants de l'éditeur. */
export type Voyage = {
  pays: string | null;
  type: string | null;
  qui: string | null;
  profil: Profil | null;
  chapitres: { numero: number; titre: string; photos: string[] }[];
};

/** Les lieux par chapitre (M-05) : la preuve de chaque lieu, la sorte de chaque nom lu, le chapitre des photos sans date. */
export type LieuxChapitres = {
  /** NOM LU EN CAPITALES → « lieu », « enseigne » ou « autre » (une enseigne n'est jamais un lieu). */
  sorte: Record<string, "lieu" | "enseigne" | "autre">;
  /** Photo sans date → son chapitre prouvé par l'image (absente = incertain). */
  sansDate: Record<string, number>;
  /** Photo sans date → la photo repère datée qu'elle rejoint (S-133). */
  ancre: Record<string, string>;
  chapitres: Record<number, { lieu: string; preuve: "panneau" | "reconnu" | "aucune"; detail: string }>;
};

/** La luminance d'une photo en images intégrales (P2-05) : moyenne et écart-type d'un rectangle en O(1). */
export type Luminance = { w: number; h: number; s: Float64Array; s2: Float64Array };

export type EntreeCompo = {
  photos: readonly PhotoCompo[];
  voyage: Voyage | null;
  lieux: LieuxChapitres | null;
  fiche: Fiche;
  /** Le titre du magazine (le nom du projet), un fait (D30). */
  titre: string;
  /** Le style imposé ; sinon le compositeur en propose un (paire du profil, nuancier tiré des photos). */
  style?: StyleMagazine | null;
  luminances?: ReadonlyMap<string, Luminance>;
  /** M-10 : les photos que l'atelier a mises en couverture (1re puis 4e) ; l'intérieur se recompose sans elles. */
  couverture?: { premiere: string[]; quatrieme: string[] } | null;
  /** C22 (30/11) : le modèle de couverture préféré à la commande (`numeros.modele_couverture`, tel quel) ; son gabarit passe en tête de la
   *  première proposition (`gabaritDuModele`, couverture.ts). Inconnu, « aucune » ou absent : l'ordre du banc. */
  modeleCouverture?: string | null;
  /** Combien de piles (rafales et doublons) la lecture locale a trouvées (indice « lot déjà trié », M-09). */
  piles: number;
  /** L'horodatage du magazine (le module ne lit pas l'horloge). */
  quand: string;
  /** M-15 : le nombre de pages COMMANDÉ (payé) du dossier, quand l'éditeur le connaît : la taille par défaut. */
  pagesCommandees?: number | null;
  /** M-13 : les marques de l'atelier, gardées telles quelles dans le tri du magazine proposé (elles priment). */
  marques?: { coeurs: readonly string[]; gardees: readonly string[] } | null;
  /** M-13 : une lecture IA jugée douteuse et donc NON utilisée (les photos concernées sont passées sans lecture IA), pour le dire. */
  lectureDouteuse?: { photos: number; raison: string } | null;
  /** v2 (18/11) : présent = le compositeur v2 (définition v2) ; absent = v1, à l'identique (le témoin). */
  v2?: ReglagesV2 | null;
  /** v2 (décision 12) : les corrections de l'atelier, gardées À PART, qui priment toujours sur la machine. */
  corrections?: CorrectionsAtelier | null;
};

/**
 * Les RÉGLAGES nommés de la v2 (patron de `editeur/reglages.ts` : chacun a sa raison dans `REGLES_V2`) : ce que Mathias tranche à l'œil.
 *  - `densite` (décision 1) : « serree » = la densité monte jusqu'au plafond du profil AVANT de mettre une bonne photo en réserve ;
 *    « avant » = la densité d'avant (2,9 photos par double), le reste en réserve « pas de place » ;
 *  - `lieux` (décision 9 et la question qu'elle ouvre, « Les lieux : aux chapitres seulement, ou partout ? ») :
 *    « nouveaux » (la décision 9 telle quelle) = titres d'ouverture, légende sûre, page trop vide, ET un titre pour une journée événement
 *    ou un lieu nouveau ; « chapitres » = les lieux ne nomment que les chapitres (une journée événement garde son titre daté) ;
 *    « partout » = en plus, la légende du lieu sûr sur chaque double qui en a un ;
 *  - `entorses` (décision 7) : le nombre de grandes entorses titrées permises ;
 *  - `dpiDouble150` (décision 6) : 150 ppp acceptés en double pour un paysage sans visage (provisoire).
 */
export type ReglagesV2 = {
  densite: "serree" | "avant"; lieux: "chapitres" | "nouveaux" | "partout"; entorses: "strict" | "normal" | "genereux"; dpiDouble150: boolean;
  /** v2.1 (M-29) : le recadrage par CE QU'ON COUPE. Absent ou « aucun » = la v2 d'avant (une 21:9 ne perd jamais plus de 45 %) ;
   *  « prudent » (beaucoup d'air, aucun resserrement : le réglage d'un profil sobre), « normal », « franc » (peu d'air, resserrement fort). */
  recadrage?: "aucun" | "prudent" | "normal" | "franc";
  /* ── 01/12 : les changements de la revue du directeur artistique (DA-11 à DA-18), chacun derrière son réglage. ABSENT = le comportement
     d'avant, à l'identique : allumés dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). ── */
  /** DA-11 (H-01) : les passants ne sont pas des personnes du voyage ; un profil « couple » vaut un groupe de deux. */
  passants?: boolean;
  /** DA-12 (H-02) : une photo sous le plancher de note (`PLANCHER_PAGE_SEULE`) ne prend jamais une page à elle : en réserve. */
  plancherNote?: boolean;
  /** DA-13 (H-17) : aucune photo imprimée en vignette (sous `AIRE_MIN_CM2`) : une forme qui le ferait est refusée comme une forme dure. */
  vignetteDure?: boolean;
  /** DA-14 (H-04) : jamais un gabarit dont un cadre de texte hors photo resterait vide (une bande de titre sans texte vrai). */
  bandesVraies?: boolean;
  /** DA-15 (H-05) : un lieu nouveau (la ville du GPS change d'une double à l'autre, hors villes de trajet) est le titre de la double. */
  lieuNouveau?: boolean;
  /** DA-16 (H-03) : « beaute » (absent) : la pleine page prend la gauche quand elle est dans la première moitié ; « temps » : la gauche
   *  revient à la photo la plus tôt. */
  ordre?: "beaute" | "temps";
  /** DA-17 (H-11) : « gens » (absent) : la dernière page montre les gens ensemble ; « dernier_moment » : la photo forte la plus tardive
   *  du dernier jour. */
  derniere?: "gens" | "dernier_moment";
  /** DA-18 (H-07, H-09) : deux photos prises à moins d'une minute, pas presque identiques, forment une PAIRE posée sur la même double. */
  paireMinute?: boolean;
  /* ── 01/12 au soir : les retours de Mathias sur le rejeu d'un vrai voyage (DA-19 à DA-21), même principe : ABSENT = rien ne change ── */
  /** DA-19 : deux photos du même MOTIF (lecture IA v6), le même jour, ne sont jamais sur deux doubles différentes. */
  motifs?: boolean;
  /** DA-20 : l'ouverture d'un chapitre se choisit parmi ses premiers moments (le premier jour, ou le premier tiers d'un chapitre d'un jour). */
  ouvertureDebut?: boolean;
  /** DA-21 : une horizontale en dernière page se pose en bandeau (`GABARIT_DERNIERE_BANDEAU`), jamais recadrée en pleine page verticale. */
  derniereBandeau?: boolean;
  /** 01/12 (C23) : LE CURSEUR de Mathias, « à quel point c'est graphique » : 1 sobre (grille alignée), 2 décalé (blanc tournant, bandeau),
   *  3 très stylé (chevauchement, fond plein, texte sur photo). Présent : le choix du gabarit suit la liste ordonnée CG-01 à CG-13
   *  (`choixGabarit.ts`) et la bibliothèque (`bibliotheque/`) est proposée. ABSENT = le comportement d'avant, à l'octet. */
  niveauGraphique?: 1 | 2 | 3;
  /** 03/12 (banc A/B, `REGLES_GOUT` de `choixGabarit.ts`) : les règles de GOÛT allumées, par leur id (CG-16…). Ne jouent que sous
   *  `niveauGraphique` (le choix en liste ordonnée). ABSENT ou vide = le comportement d'avant, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias. */
  gout?: readonly string[];
  /** 03/12 (fiche C25, règles CG-22 à CG-28) : les ACCORDS photos ↔ gabarits, chacun derrière sa clé. Ne jouent que sous
   *  `niveauGraphique`. ABSENT (ou chaque clé absente) = le comportement d'avant, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias. */
  accords?: ReglagesAccords;
  /** 02/12 soir (CG-29 à CG-32, `compositeur/place.ts`) : LA PLACE des photos : une personne en pied a son cadre vertical, un paysage ne va
   *  jamais dans le plus petit cadre, un cadre a une taille minimale, les cadres prennent la place disponible. Lu seulement avec le
   *  recadrage v2.1. ABSENT = la pose d'avant, à l'octet. Allumé dans `REGLAGES_EDITEUR`. */
  place?: boolean;
  /** 02/12 nuit (CG-33 à CG-36, `compositeur/geometrie.ts`) : LA GÉOMÉTRIE du maquettiste : le cadre du héros se cale sur sa photo (la
   *  gouttière se déplace), une croissance ne casse aucun alignement, la bande vide du pied a un rôle, une vue ouverte ne finit pas en bande
   *  résiduelle. Lu seulement avec `place` ET le recadrage v2.1. ABSENT = la pose d'avant, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  geometrie?: boolean;
  /** 03/12 (CG-37 à CG-41, `compositeur/dossierClient.ts`) : CE QUE LE CLIENT A DIT : le dossier de /composer remplit la fiche (occasion,
   *  titre, histoire ; `entreeDepuisEditeur`), l'occasion se lit case par case, le COUPLE écrit par le client (sinon deviné) fixe le profil,
   *  deux personnes attendues, la dernière page aux deux ensemble, un selfie à deux vaut une photo de personnes, et les activités écrites
   *  deviennent des indices. ABSENT = le comportement d'avant, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  dossierClient?: boolean;
  /** 03/12 (CG-42 à CG-48, lot 1 de « magazine de A à Z », `compositeur/couvertures.ts`) : LES COUVERTURES vues chez Mathias : le mot-titre
   *  tiré du titre du client (sinon le lieu le plus juste) et l'année à part, trois humeurs (les personnes, le paysage en lumière, une
   *  personne et un coucher), le côté à fond perdu qui alterne avec le côté crème, le titre dans la zone calme et à la couleur de la photo,
   *  le filet de la même teinte, aucune photo de couverture (ni de son motif du jour) dans le corps. ABSENT = le comportement d'avant, à
   *  l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  couvertures?: boolean;
  /** 03/12 (CG-49 à CG-52, lot 2) : DES TITRES VRAIS : un titre est un lieu nommé que la double MONTRE (panneau, lieu lu, ville du GPS),
   *  un nom brut de point d'intérêt se nettoie, jamais un titre d'ambiance (M-39) ; l'ouverture au nom coupé par le pli (OUV-N01).
   *  ABSENT = le comportement d'avant, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  titresVrais?: boolean;
  /** 03/12 (CG-53 à CG-57, lot 3) : LE BUDGET DE COULEUR du coloriste (CB-N01 à CB-N04, CB-N06) : le blanc par défaut, la couleur aux
   *  ouvertures, au sommet et aux respirations, tirée des 157 accords (`accords.ts`) d'après la double, chaque fond et chaque page blanche
   *  avec son code de raison. Ne joue que sous `niveauGraphique`. ABSENT = le comportement d'avant, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  budgetCouleur?: boolean;
  /** 03/12 (CG-58, CG-59, lot 4) : LA TYPO SELON LE MAGAZINE : la paire choisie d'après le profil et le niveau graphique (parmi les paires
   *  fermées de `style.ts`), et aucun texte sous 9 pt. ABSENT = la paire du profil (`PAIRE_DU_PROFIL`, T-13), à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  typoProfil?: boolean;
  /** 03/12 soir (CG-60 à CG-63, v3 lot A, `compositeur/couvertures.ts`) : LES COUVERTURES D'APRÈS LE JUGEMENT DE MATHIAS SUR LA V2 : le
   *  mot-titre dans une capitale display très large et très grasse (Gravitas One, la plus proche de la sienne), centré sur la page de
   *  devant, l'année centrée dessous au rapport mesuré, l'encre profonde tirée de la photo (assombrie et désaturée), le paysage ÉCLAIRÉ en
   *  pleine page et le contre-jour en tirage. Lu seulement avec `couvertures`. ABSENT = la v2, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  couverturesV3?: boolean;
  /** 03/12 soir (CG-64 à CG-66, v3 lot B, `compositeur/rythme.ts`) : DES DOUBLES VARIÉES ET RYTHMÉES : jamais la même famille de découpe
   *  deux fois en quatre doubles, moins de doubles à deux photos, le pic de chaque chapitre seul en grand et la double d'avant calme.
   *  ABSENT = la v2, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  rythme?: boolean;
  /** 03/12 soir (CG-67 à CG-70, v3 lot C) : LES GESTES FORTS aux temps forts seulement (un par chapitre au plus) : le nom coupé par le pli
   *  sur une ouverture couchée (OUV-N01), les deux pleines et l'incrustation (OUV-N02), le texte derrière le sujet (à détourer dans
   *  l'éditeur), un gabarit de niveau 3 de la bibliothèque au sommet. ABSENT = la v2, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  gestesForts?: boolean;
  /** 03/12 nuit (CG-71, refonte lot A, L1) : une planche « pages » (une photo seule et la page d'en face) est AUSSI posée en double entière,
   *  les mêmes photos réunies ; la meilleure reste : moins de fautes dures, puis moins de pages unies (M-07), puis la note. ABSENT = la
   *  pose d'avant, à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  doubleEntiere?: boolean;
  /** 03/12 nuit (CG-72, L3) : « dernier recours » n'est écrit que si la forme posée vient des formes rouvertes par CG-13 ; une forme qui
   *  tient les rôles de la trame (le héros dans le plus grand cadre) passe avant celles qui ne les tiennent pas. ABSENT = à l'octet. */
  heros?: boolean;
  /** 03/12 nuit (CG-73 à CG-77, L6 et L2, audit du coloriste) : UN SEUL PLAN DE COULEUR, l'accord retenu. Le goût de la fiche fixe les
   *  niveaux d'accord permis et la note choisit parmi eux ; les fonds de la trame, de M-07, de CG-26 et du budget sont des RÔLES de cet
   *  accord (jamais une teinte de photo ni un autre accord) ; jamais un fond clair contre un ciel ou une mer de même teinte ; chaque texte
   *  reprend une couleur lisible sur son fond définitif. Ne joue qu'avec un accord retenu (`accords.nuancier`). ABSENT = à l'octet. */
  couleurUnique?: boolean;
  /** 03/12 nuit (CG-78 à CG-80, refonte lot B, L4 et la règle c du coloriste) : une page sans photo n'existe que si elle porte un vrai
   *  texte (ouverture, itinéraire). Une photo seule face à une page vide traverse la double si elle la tient, sinon se réunit à une voisine
   *  du chapitre, sinon reçoit en face une photo de la réserve du même moment ; deux doubles d'une seule photo ne se suivent jamais (l'état
   *  passe d'un chapitre à l'autre). ABSENT = à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  pasDePageVide?: boolean;
  /** 03/12 nuit (CG-81, CG-82, L5) : les couvertures se choisissent AVANT la taille (la taille se calcule sur le corps restant), la dernière
   *  page APRÈS elles ; le dernier moment du voyage (DA-17) ne finit pas en réserve. ABSENT = à l'octet. */
  couverturesDabord?: boolean;
  /** 03/12 nuit (CG-83 à CG-87, L9, GEO-01 à GEO-06) : le RÉCIT du séjour (`recit.ts`) : trajets à part, nuits, base, classe des jours,
   *  forme du séjour ; chapitres au temps ET au lieu ; sans GPS, le repli par le temps. ABSENT = à l'octet. (`lieux` est déjà pris.) */
  recit?: boolean;
  /** 03/12 nuit (CG-88 à CG-93, TI-01 à TI-12, CH-01 à CH-05) : des titres justes : jamais une commune sur la nature, plusieurs lieux
   *  sur une double, jamais deux fois le même titre, le texte contrôlé sur la photo dessous, et les choix offerts à l'atelier. ABSENT = à l'octet. */
  titresJustes?: boolean;
  /** 03/12 nuit (CG-94 à CG-101, refonte lot C, N1 à N8 de l'iconographe) : des NOTES JUSTES : la netteté mesurée sur le sujet (le ciel lisse
   *  n'est pas du flou), l'histoire bâtie sur des faits (l'avis de l'IA y pèse `NOTES_INTERET_MAX` au plus), un défaut non enlevable qui
   *  plafonne l'image, l'image jamais à plus de `NOTES_IMAGE_SUR_TECHNIQUE` au-dessus de la technique, les gens qui tiennent compte de la
   *  taille, du dos et du bras, le bonus « personnes » pour les seuls gens du voyage, la flore et l'animal hors de S-010, l'ordre de sortie
   *  qui lit l'image d'abord. Chaque point lit la lecture v7 si elle est là, sinon un repli mesuré, dit. ABSENT = à l'octet. */
  notesJustes?: boolean;
  /** 03/12 nuit (CG-102 à CG-106, R-C1 à R-C5) : des COUPES SÛRES : la zone à ne pas couper = les boîtes « à garder » et les visages (jamais
   *  une saillance qui couvre toute la photo), pas de demi-objet au bord, un défaut enlevable s'enlève, un défaut non enlevable plafonne la
   *  taille, un texte posé se contrôle sur la photo VRAIMENT dessous (sinon il va sur le papier, sinon il est retiré). ABSENT = à l'octet. */
  coupesSures?: boolean;
  /** 03/12 nuit (CG-107) : seule la couverture RETENUE retire ses photos du corps ; les couvertures proposées en plus sont des variantes,
   *  leurs photos restent au corps. ABSENT = à l'octet. */
  couvertureRetenueSeule?: boolean;
  /** 03/12 nuit (CG-108, règle c du coloriste) : une page qui porte des photos et qui est peu remplie fait d'abord GRANDIR ses photos ; un
   *  fond n'y est posé que si l'on ne peut pas agrandir, et jamais sur les deux pages d'une double derrière de petites photos. ABSENT = à l'octet. */
  agrandirAvantFond?: boolean;
  /** 03/12 nuit (CG-109 à CG-111, refonte lot D) : DES TEXTES LISIBLES. Un texte posé sur une photo exige une zone calme (écart-type de la
   *  luminance sous lui) ET un contraste mesuré sur les pixels dessous (4,5:1, 3:1 pour un grand texte) : sinon une autre couleur, sinon une
   *  place calme d'une photo de la planche, sinon le papier. Un texte ne déborde jamais de son cadre (le cadre grandit, ou le texte part) et
   *  un titre de chapitre s'imprime au corps d'un titre. ABSENT = à l'octet. Allumé dans l'éditeur le 04/12/2026, oui de Mathias (`REGLAGES_EDITEUR`). */
  textesLisibles?: boolean;
  /** 03/12 nuit (CG-112) : DES COUVERTURES LISIBLES (lu seulement avec `couverturesV3`) : mot-titre au corps minimal (sur deux ou trois
   *  lignes dans un cadre large s'il est long), titre sur photo seulement en zone calme et contrastée, sinon l'autre bande, sinon le
   *  papier. ABSENT = à l'octet. */
  couverturesLisibles?: boolean;
  /** 03/12 nuit (CG-113, CG-114) : UNE INFORMATION UNE FOIS : jamais deux textes qui disent la même chose sur une double ; une page qui ne
   *  porte qu'une date n'est pas une page de texte (l'ouverture dont le titre est une date reçoit des photos en face). ABSENT = à l'octet. */
  uneInfoUneFois?: boolean;
  /** 03/12 nuit (CG-115) : UNE FORME AVANT UN FOND : une page qui recevrait un fond plein derrière une petite photo (agrandir n'a pas
   *  suffi) cherche d'abord une autre forme : une photo du même moment en plus, une autre photo du moment à la place, ou la planche en
   *  une double ; dernière page comprise. ABSENT = à l'octet. */
  formeAvantFond?: boolean;
  /* ── 04/12 (lot « couvertures », CG-125 à CG-129) : les défauts vus sur le banc Martinique. ALLUMÉS SEULEMENT AU BANC
     (`REGLAGES_COUVERTURES_VARIEES`, `scripts/magazine-a-z.ts --couvertures-variees`), PAS dans l'éditeur : Mathias regarde d'abord
     les planches. ABSENT = à l'octet. ── */
  /** CG-125 : les trois couvertures proposées ont trois DISPOSITIONS de texte différentes (titre sur la photo, sur le papier avec un
   *  tirage, sur une bande ou un aplat, passe-partout, derrière la photo, tenaille ou photos entre les mots, « Nous tous ») ; une
   *  disposition déjà prise fait essayer les libres qui se lisent (gabarits CV-03 à CV-10 compris). Lu avec `couverturesLisibles`. */
  couverturesVariees?: boolean;
  /** CG-126 : la police du mot-titre TIENT le titre : quand la capitale de la v3 (Gravitas One) ne l'imprime pas à
   *  `COUV_TITRE_CORPS_MIN` sur deux lignes, une capitale display plus étroite du catalogue (celle de la paire d'abord). Lu avec `couverturesV3`. */
  policeTitreTient?: boolean;
  /** CG-127, CG-128 : UNE FAMILLE ENSEMBLE : un groupe de plus de deux n'a jamais une personne seule en couverture, la proposition 3
   *  montre le plus de membres du groupe, et la dernière page montre les gens du voyage ensemble, des deux derniers jours. */
  uneFamilleEnsemble?: boolean;
  /** CG-129 : UNE POLICE DE CHAPITRE : tous les titres d'ouverture d'un magazine ont la même police et la même graisse. */
  unePoliceDeChapitre?: boolean;
  /* ── 06/12 (CG-140 à CG-143) : le lieu par le GPS ET la vue. ALLUMÉ SEULEMENT AU BANC (`REGLAGES_LIEU_GPS_VUE`,
     `scripts/magazine-a-z.ts --lieu-gps-vue`), PAS dans l'éditeur : Mathias voit d'abord l'exemple. ABSENT = à l'octet. ── */
  /** CG-140 à CG-142 : un nom de lieu (lu sur la photo ou vu par l'IA) ne sert de titre, de légende ou de nom au pli que si deux preuves
   *  s'accordent : avec GPS, un lieu connu proche ET la vue (lieu vu parmi les candidats, type d'endroit compatible, ou texte « ici » qui
   *  le nomme) ; sans GPS, une vue sans ambiguïté (confiance haute, vue ou panneau ET vue). Un mot lu seul ne suffit jamais. */
  lieuGpsEtVue?: boolean;
  /** 08/12 (CG-146, décision de Mathias du 08/12) : un nom de RUE ou de chemin lu sur un panneau, porté « ici », que le GPS confirme (la rue
   *  au point GPS porte ce nom, `PhotoCompo.ruesProches`), devient UN titre possible de la double qui porte sa photo : parmi les choix
   *  de l'atelier quand un autre titre est posé, posé seulement quand la double n'en a aucun ; jamais deux fois le même lieu (même nom,
   *  ou un nom déjà posé ailleurs). Lu seulement avec `lieuGpsEtVue`. ALLUMÉ SEULEMENT AU BANC avant le oui de Mathias. ABSENT = à l'octet. */
  panneauEnTitre?: boolean;
  /** 08/12 (CG-147 à CG-150, retour de Mathias du 08/12 : « soit le titre est complémentaire, soit il n'y en a pas ») : DES TITRES EN
   *  CONTEXTE. Un nom déjà écrit dans une photo de la double (panneau, enseigne : `lieuLu`, `textesLieu`) n'en devient jamais le titre ni
   *  la légende (CG-147) ; une double dont même la page la moins chargée porte plus de `TITRE_PHOTOS_MAX_CONTEXTE` photos n'a pas de titre (CG-148) ; le panneau de rue n'est
   *  jamais posé par défaut, seulement offert parmi les choix (CG-149) ; une légende ne répète pas le titre de sa double et tient en
   *  `LEGENDE_MOTS_MAX` mots (CG-150). ALLUMÉ SEULEMENT AU BANC avant le oui de Mathias. ABSENT = à l'octet. */
  titresEnContexte?: boolean;
  /* ── 06/12 (CG-144) : le mot-titre de couverture hors du détail qui se détache (la statue de Madère). ALLUMÉ SEULEMENT AU BANC
     (`REGLAGES_TITRE_HORS_DU_DETAIL`, `scripts/magazine-a-z.ts --titre-hors-du-detail`) avant le oui de Mathias. ABSENT = à l'octet. ── */
  /** CG-144 : posé sur une photo de couverture, le mot-titre ne couvre aucune case de la carte de chaleur qui se détache
   *  (`COUV_DETAIL_MIN` au moins, `COUV_DETAIL_ECART` au-dessus de la moyenne sous lui) : une statue, un monument, un objet net dans un
   *  ciel calme, que la lecture ne situe pas (sans boîte « à garder »). Lu avec `couverturesVariees`. */
  titreHorsDuDetail?: boolean;
  /** CG-145 (T-221, 07/12) : quand le mot-titre ne se lit pas où il est (visage, boîte « à garder », détail qui se détache, zone agitée,
   *  contraste), il cherche d'abord sa PLACE sur la même photo pleine (à gauche, centré ou à droite ; plus haut ou plus bas par pas de
   *  `COUV_PLACE_PAS` ; puis un cadre plus étroit, le corps jamais sous le minimum) ; l'autre bande et le papier ne viennent qu'ensuite.
   *  Lu avec `couverturesLisibles`. ALLUMÉ SEULEMENT AU BANC avant le oui de Mathias. ABSENT = à l'octet. */
  titreSeDeplace?: boolean;
};

/** Les accords photos ↔ gabarits (fiche C25). Chaque clé est un interrupteur ; absente = éteinte. */
export type ReglagesAccords = {
  /** A (CG-22) : la TABLE d'accords tags → gabarits (`TABLE_ACCORDS`) : une préférence chiffrée pour des étiquettes de gabarit et pour
   *  l'emplacement de chaque photo, au premier tour de la pose. */
  table?: boolean;
  /** A (CG-23) : le TYPE de magazine, qui déplace le mélange des niveaux 2 et 3 (il ne filtre pas : CG-03 reste le plafond). Absent :
   *  déduit du niveau graphique et du profil (`typeDuMagazine`). */
  type?: "simple" | "creatif" | "fou";
  /** B (CG-24) : la PLEINE PAGE obligatoire (tout le monde, beau paysage, moment important), plafonnée par magazine. */
  pleinEcran?: boolean;
  /** C (CG-25, CG-26) : les ACCORDS DE COULEUR du catalogue : le magazine retient un nuancier candidat (« auto » = le premier, ou l'id
   *  d'un accord du catalogue, `V001`…) et chaque double reçoit, ou non, un fond (côté, profond ou inversé). */
  nuancier?: "auto" | string;
  /** C, question de goût laissée par la conversation « couleurs » (DA contre A-03) : un fond CLAIR de l'accord est permis sur une page
   *  peu imprimée. Absent = jamais de fond clair (le banc : il perd 10 fois sur 11). */
  fondClair?: boolean;
  /** D (CG-27) : le RETOUR sélection ← mise en page : une double fautive cède UNE photo à sa voisine ou à la réserve. */
  retour?: boolean;
};
/** 01/12 : les huit changements de la revue du DA, tous activés (la variante C du rejeu). Allumé dans l'éditeur le 04/12/2026, oui de Mathias. */
export const REGLAGES_REVUE_DA: Required<Pick<ReglagesV2, "passants" | "plancherNote" | "vignetteDure" | "bandesVraies" | "lieuNouveau" | "ordre" | "derniere" | "paireMinute" | "motifs" | "ouvertureDebut" | "derniereBandeau">> = {
  passants: true, plancherNote: true, vignetteDure: true, bandesVraies: true, lieuNouveau: true, ordre: "temps", derniere: "dernier_moment", paireMinute: true,
  motifs: true, ouvertureDebut: true, derniereBandeau: true,
};
export const REGLAGES_V2_DEFAUT: ReglagesV2 = { densite: "serree", lieux: "nouveaux", entorses: "normal", dpiDouble150: true };
/** 18/11 (soir) au 03/12 : ce que l'éditeur composait AVANT le oui de Mathias du 04/12 : la v2.1 (densité par les règles, recadrage
 *  « normal ») et `place`, tout le reste éteint. Gardé pour le rejeu et pour les tests « réglage absent = la sortie d'avant, à l'octet ».
 *  La v1 reste rejouable (`DonneesEditeur.version: 1`, `scripts/compositeur-rejeu.ts --version 1`). */
export const REGLAGES_EDITEUR_AVANT: ReglagesV2 = { ...REGLAGES_V2_DEFAUT, recadrage: "normal", place: true };
/** 03/12 (banc A/B, `tour-2-final`) : le goût retenu : CG-16 (pas de blanc mort), CG-20 (fond profond), CG-21. */
export const GOUT_MOTEUR: readonly string[] = ["CG-16", "CG-20", "CG-21"];
/** 03/12 (fiche C25) : les quatre accords allumés ensemble (la variante « tous » du banc des accords) : table, pleine page, nuancier
 *  automatique, retour. */
export const ACCORDS_TOUS: ReglagesAccords = { table: true, pleinEcran: true, nuancier: "auto", retour: true };
/** Les réglages du banc des accords (`scripts/banc-accords-mesures.ts`, `REGLAGES_BANC`) : la revue du DA, la v2.1, le niveau 2. */
export const REGLAGES_BANC_MOTEUR: Partial<ReglagesV2> = { ...REGLAGES_REVUE_DA, densite: "serree", lieux: "nouveaux", entorses: "normal", dpiDouble150: true, recadrage: "normal", niveauGraphique: 2 };
/** 03/12 (« magazine de A à Z », `scripts/magazine-a-z.ts`, `REGLAGES_A_Z`) : toutes les clés de la v2, allumées. */
export const REGLAGES_MOTEUR_A_Z: ReglagesV2 = {
  ...REGLAGES_V2_DEFAUT, ...REGLAGES_BANC_MOTEUR,
  recadrage: "normal", place: true, geometrie: true, dossierClient: true, niveauGraphique: 2,
  couvertures: true, titresVrais: true, budgetCouleur: true, typoProfil: true,
  gout: [...GOUT_MOTEUR], accords: ACCORDS_TOUS,
};
/** LE MOTEUR REFAIT (03/12 soir et nuit, `REGLAGES_A_Z_V3` du banc) : `REGLAGES_MOTEUR_A_Z`, plus la v3 (CG-60 à CG-70) et la refonte,
 *  lots A à D (CG-71 à CG-115). La MÊME constante pour l'éditeur et pour le banc (`scripts/magazine-a-z.ts` l'importe). */
export const REGLAGES_MOTEUR_REFAIT: ReglagesV2 = { ...REGLAGES_MOTEUR_A_Z, couverturesV3: true, rythme: true, gestesForts: true, doubleEntiere: true, heros: true, couleurUnique: true, pasDePageVide: true, couverturesDabord: true, recit: true, titresJustes: true,
  /* refonte lot C : CG-94 à CG-108 */
  notesJustes: true, coupesSures: true, couvertureRetenueSeule: true, agrandirAvantFond: true,
  /* refonte lot D : CG-109 à CG-115 */
  textesLisibles: true, couverturesLisibles: true, uneInfoUneFois: true, formeAvantFond: true };
/** Ce que l'ÉDITEUR compose par défaut : depuis le 05/12/2026, LE MOTEUR REFAIT PLUS LE LOT COUVERTURES ; depuis le 04/12/2026, le moteur refait (allumé dans l'éditeur le 04/12/2026, oui de Mathias sur
 *  les planches `madere-lotD` et `martinique-lotD` : « Oui, allume-les »). Ce que l'éditeur n'a pas (la lecture v7, le décalage horaire,
 *  la netteté du sujet hors visage et zone) prend le repli de chaque clé, dit au journal. Avant : `REGLAGES_EDITEUR_AVANT`. */
/** 04/12 (lot « couvertures », CG-125 à CG-129) : LE BANC du lot, le moteur refait plus ses quatre clés. Joué par
 *  `scripts/magazine-a-z.ts --couvertures-variees`. Allumé dans l'éditeur le 05/12/2026, oui de Mathias sur la planche
 *  `couvertures-variees-2026-12-04/COUVERTURES-AVANT-APRES.pdf` (« Oui, allume-les »). */
export const REGLAGES_COUVERTURES_VARIEES: ReglagesV2 = { ...REGLAGES_MOTEUR_REFAIT, couverturesVariees: true, policeTitreTient: true, uneFamilleEnsemble: true, unePoliceDeChapitre: true };
/** 06/12 (CG-144) : LE BANC du titre hors du détail, l'éditeur plus `titreHorsDuDetail`. Joué par
 *  `scripts/magazine-a-z.ts --titre-hors-du-detail` ; allumé dans l'éditeur le 07/12/2026 avec CG-145. */
export const REGLAGES_TITRE_HORS_DU_DETAIL: ReglagesV2 = { ...REGLAGES_COUVERTURES_VARIEES, titreHorsDuDetail: true };
/** 07/12 (CG-145, T-221) : LE BANC du titre qui se déplace, le titre hors du détail plus `titreSeDeplace`. Joué par
 *  `scripts/magazine-a-z.ts --titre-se-deplace`. Allumé dans l'éditeur le 07/12/2026, oui de Mathias sur la planche
 *  `titre-se-deplace-2026-12-07/TITRE-SE-DEPLACE.pdf` (« Oui, allume-le »). L'éditeur d'avant = `REGLAGES_COUVERTURES_VARIEES`. */
export const REGLAGES_TITRE_SE_DEPLACE: ReglagesV2 = { ...REGLAGES_TITRE_HORS_DU_DETAIL, titreSeDeplace: true };
export const REGLAGES_EDITEUR: ReglagesV2 = REGLAGES_TITRE_SE_DEPLACE;
/** 06/12 (CG-140 à CG-143) : LE BANC du lieu par le GPS et la vue, l'éditeur plus `lieuGpsEtVue`. Joué par
 *  `scripts/magazine-a-z.ts --lieu-gps-vue` ; JAMAIS dans `REGLAGES_EDITEUR` avant le oui de Mathias sur l'exemple. */
export const REGLAGES_LIEU_GPS_VUE: ReglagesV2 = { ...REGLAGES_EDITEUR, lieuGpsEtVue: true };
/** 08/12 (CG-146) : LE BANC du panneau de rue en titre, le lieu par le GPS et la vue plus `panneauEnTitre`. Joué par
 *  `scripts/magazine-a-z.ts --lieu-gps-vue --panneau-en-titre` ; JAMAIS dans `REGLAGES_EDITEUR` avant le oui de Mathias sur un rendu. */
export const REGLAGES_PANNEAU_EN_TITRE: ReglagesV2 = { ...REGLAGES_LIEU_GPS_VUE, panneauEnTitre: true };
/** 08/12 (CG-147 à CG-150) : les titres en contexte, au banc seulement (`magazine-a-z.ts --lieu-gps-vue --titres-en-contexte`). */
export const REGLAGES_TITRES_EN_CONTEXTE: ReglagesV2 = { ...REGLAGES_PANNEAU_EN_TITRE, titresEnContexte: true };

/** Les corrections de l'atelier (décision 12, V2-ANA-01) : tags corrigés, marques, réponses. Elles priment TOUJOURS et survivent à une
 *  nouvelle analyse (elles ne sont jamais écrites dans la lecture). */
export type CorrectionsAtelier = {
  tags?: Readonly<Record<string, Partial<IAPhoto>>>;
  marques?: { coeurs?: readonly string[]; gardees?: readonly string[]; ecartees?: readonly string[]; sorties?: readonly string[] };
  reponses?: Fiche;
};

/** Une des cinq notes lisibles (définition v2, décision 5) : sa valeur (0 à 1), son cran PRIS DANS LE LOT, et la phrase qui l'explique. */
export type Cran = "faible" | "correcte" | "bonne" | "forte";
export type NoteLisible = { valeur: number; cran: Cran; phrase: string };
export type CinqNotes = { technique: NoteLisible; histoire: NoteLisible; image: NoteLisible; gens: NoteLisible; unicite: NoteLisible };
export const NOMS_NOTES = ["technique", "histoire", "image", "gens", "unicite"] as const;

/** Les CINQ causes fermées d'écarter (décision 2). Rien d'autre n'écarte. */
export const CAUSES_ECART = ["doublon_exact", "floue_sans_sujet", "inimprimable", "hors_sujet", "atelier"] as const;
export type CauseEcart = (typeof CAUSES_ECART)[number];

/** Pour chaque double : combien de photos, et pourquoi (ajout de Mathias du 18/11 : « les règles pour déterminer le nombre de photos »). */
export type PourquoiDouble = { planche: number; chapitre: number | null; photos: number; phrase: string; regles: string[]; couleur?: string; paires?: string[] };

/** Une décision, et la ou les règles qui l'ont prise (identifiants en chaînes : « M-07 », « S-098 », « N-13 », « P3-00 »…). */
export type Decision = { quoi: string; ou: string; detail: string; regles: string[] };

export type EtatPhoto = "posee" | "couverture" | "reserve" | "ecartee";
/** `raison` : en mots d'atelier (E, 18/11 : « Double 2, à côté d'une pleine page », « Note trop basse ») ; `detail` : la raison technique
 *  (identifiants, notes), pour la trace et le survol, jamais affichée comme raison. */
export type PhotoChoisie = {
  id: string; etat: EtatPhoto; chapitre: number | null; raison: string; detail?: string; regles: string[]; note: number; place?: string;
  /** v2 : les cinq notes en clair ; la cause fermée d'un écart ; « placée par ressemblance, à vérifier » ; la série. */
  notes?: CinqNotes; cause?: CauseEcart; placement?: string; serie?: string;
};
export type Selection = { photos: PhotoChoisie[]; compte: Record<EtatPhoto, number> };

export type Faute = { faute: string; ou: string; detail: string; regle: string };
export type Controle = { fautes: Faute[]; signaux: Faute[] };

export type ChapitreCompo = { numero: number; titre: string; statut: string; repli: string };

/**
 * C22 (30/11) : une couverture que la trame a proposée, et ce qu'elle est devenue. `place` : « active » (la couverture du magazine),
 * « proposee » (dans `couverturesProposees`, à l'index `index`), « retiree » (une règle dure l'a écartée : visage coupé, cadre vide).
 * `raison` : celle de la trame (M-03, M-04, M-10, C22) ; `gabarit` : celui que la pose a pris (null si aucun).
 */
export type PropositionCouvertureCompo = {
  type: string; gabarit: string | null; raison: string; place: "active" | "proposee" | "retiree"; index?: number;
  premiere: string[]; quatrieme: string[];
};

/** M-14 : la taille demandée était infaisable ; la plus proche faisable a été composée, et on le dit. */
export type Ajustement = { demandee: "tout" | number; obtenue: number; photos: number; phrase: string };

export type ResultatCompo = {
  jet: PremierJet;
  pages: number;
  /** La taille composée (M-15 : « machine » est résolue en « tout » ou en un nombre). */
  taille: "tout" | number;
  /** M-15 : d'où vient la taille (« commandée », « machine », « choisie »), pour le bandeau. */
  origineTaille: "commandee" | "machine" | "choisie";
  ajustement: Ajustement | null;
  profil: Profil;
  sobre: boolean;
  chapitres: ChapitreCompo[];
  decisions: Decision[];
  selection: Selection;
  controle: Controle;
  /** Les photos de la couverture proposée (1re, 4e) : M-10 les surveille. */
  couverture: { premiere: string[]; quatrieme: string[] } | null;
  /** C22 : chaque couverture proposée par la trame, dans son ordre, avec son type, son gabarit, sa raison et sa place. */
  propositionsCouverture?: PropositionCouvertureCompo[];
  /** v2 : la version du compositeur, et pour chaque double « N photos ici parce que… ». */
  version?: 1 | 2;
  doubles?: PourquoiDouble[];
  /** v2.1 : la zone importante lue de chaque photo (cœur sans air, avec l'air, « tout le cadre compte »), pour montrer ce qu'on a rogné. */
  zones?: Record<string, { coeur: [number, number, number, number]; air: [number, number, number, number]; toutLeCadre: boolean; recadrable: boolean; conseil: string | null; proteges?: string }>;
  /** v2 : les paires (N-50, « a|b ») que la trame garde ensemble, pour l'Analyse (les relations d'une photo). */
  paires?: string[];
  /** 01/12 (C23) : pour chaque partie posée (une double, ou chaque page d'une double en deux pages), le gabarit retenu, pourquoi, et les
   *  deux suivants avec la règle qui les a écartés, en mots simples. La trace les garde (`doubles`) ; le magazine n'en dépend pas. */
  gabarits?: GabaritRetenu[];
  /** 03/12 (C25) : ce que les accords ont fait, seulement sous `ReglagesV2.accords` : les nuanciers candidats et le retenu (CG-25), le fond
   *  de chaque double (CG-26), les retours de photos (CG-27). */
  accords?: ResultatAccords;
  /** 03/12 nuit (CG-83 à CG-87, réglage `recit`) : ce que le récit du séjour a lu : la forme, la base et sa preuve, chaque jour, les chapitres. */
  recit?: RecitCompo;
  /** 03/12 nuit (CG-92, réglage `titresJustes`) : pour chaque titre posé (chapitre ou double), 2 à 4 choix, la machine en premier, chacun
   *  avec sa raison ; Mathias choisit dans l'éditeur (plus tard). */
  titres?: ChoixDeTitreCompo[];
};

export type RecitCompo = {
  forme: "fixe" | "etoile" | "itinerance" | "mixte" | "inconnue";
  raisonForme: string;
  sansGps: boolean;
  base: { nom: string | null; preuve: "sure" | "probable"; raison: string } | null;
  trajets: string[];
  jours: { jour: string; rang: number; classe: string; nuit: string; raison: string; photos: number }[];
  chapitres: { numero: number; jours: string[]; sorte: string; titre: string; raison: string }[];
};
export type ChoixDeTitreCompo = { ou: string; planche: number | null; chapitre: number | null; titre: string; choix: { texte: string; sorte: string; raison: string }[] };

export type ResultatAccords = {
  candidats?: { id: string; nom: string; niveau: string; famille: string; note: number; raison: string; inversionTient: boolean; roles: Record<string, string> }[];
  retenu?: string | null;
  fonds?: { planche: number; cote: "gauche" | "droite" | null; sorte: "aucun" | "clair" | "profond" | "inversé" | "teinte de photo"; raison: string }[];
  retours?: { photo: string; de: number; vers: number | "réserve"; faute: string; fautesAvant: number; fautesApres: number }[];
};

/** Le gabarit retenu pour une partie de planche, et les deux suivants écartés (C23). `planche` = l'index dans le magazine proposé. */
export type GabaritRetenu = {
  planche: number;
  cote: "double" | "gauche" | "droite";
  retenu: string;
  raison: string;
  /** Le niveau graphique du retenu (1 à 3), seulement sous le réglage `niveauGraphique`. */
  niveau?: number;
  ecartes: { id: string; raison: string }[];
};

/** M-14 (18/11) : jamais d'impasse montrée telle quelle. Quand il n'y a vraiment pas de quoi composer, la phrase dit la cause et le
 *  geste, en mots d'atelier ; `technique` garde le détail pour la trace. */
export type ImpasseCompo = { ok: false; phrase: string; cause: string; geste: string; technique: string };
export type IssueCompo = { ok: true; r: ResultatCompo } | ImpasseCompo;

/** 04/12 (le gel de l'éditeur) : où en est une composition. `passe` compte les poses de la composition (la première, puis chaque
 *  essai d'une passe qui repose le magazine : retours, reprises, CG-120) ; `double` est la planche en cours de pose (1 à `doubles`). */
export type AvanceCompo = { passe: number; double: number; doubles: number };
/** Les options d'une composition qui ne sont PAS des entrées : elles n'entrent jamais dans le résultat (sortie identique à l'octet,
 *  avec ou sans elles). `surAvance` est appelée pendant la pose ; une exception de sa part est avalée. */
export type OptionsCompo = { surAvance?: (a: AvanceCompo) => void };
