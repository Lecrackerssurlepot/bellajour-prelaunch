/**
 * Les types de l'éditeur de mise en page : l'état d'écran, les gestes, les issues.
 *
 * L'état est SÉRIALISABLE (aucune fonction) : une confirmation garde le geste à rejouer, pas une action.
 * Tout ce qui change le magazine passe par `Magazine` (magazine.ts) ; ici, ce qui est propre à l'écran.
 */

import type { Cible, ContourTexte, Disposition, Magazine, PhotoRef, RefCadre, RegleBord } from "../magazine";
import type { ActionImage, ModeDoublon, PorteeHabillage, ReglageBord, ReglageFormeTexte } from "./habillage";
import type { BordDetourage, Detourage } from "../detourage";
import type { Recadrage } from "../recadrage";
import type { Cote } from "../geometrie";
import type { Orientation, Template } from "../types";
import type { StyleMagazine } from "../style";
import type { BandeFond, CouleurLibre } from "../couleursLibres";
import type { CoupeFond } from "../fondsRegles";
import type { ReglagesGabarit } from "../reglagesGabarit";
import type { SourceMep } from "../sauvegarde";
import type { Etiquette, Marque } from "./tri";
import type { ActionHesitation } from "./hesitation";
import type { SensCalque } from "./libre";
import type { Lecture } from "./mesures";
import type { Lecon } from "./lecons";
import type { PremierJet } from "./premierJet";
import type { Tag } from "./tags";
import type { LectureIA, LectureIAReliee, TagIA } from "./lectureIA";
import type { Trame } from "./grilleMiseEnPage";

export type { Cible, Magazine, PhotoRef, RefCadre, Recadrage, Cote, Orientation, Template, Disposition, SourceMep };

/** Une marque PROPOSÉE par la machine, avec sa raison en quelques mots et la règle qui la porte : `PJ` (premier jet, lot E),
 *  `IA` (une rafale acceptée, lot F). Avant le 16/11, le pré-tri en posait aussi (règles R74, R75, R73, A3, A4, A7, A10, A11 ;
 *  archivé dans `archive/pretri-2026-11/`). Renverser une proposition est une leçon `pretri_renverse` (lecons.ts). */
export type Proposition = { marque: Exclude<Marque, "coupDeCoeur">; raison: string; regle: string };

/* ─────────────────────────── La bibliothèque ─────────────────────────── */

export type TypeDossier = "lien" | "responsable" | "atelier";

/** Une photo du catalogue : les mesures du vrai module, plus ce que la bibliothèque affiche. */
export type PhotoMaq = PhotoRef & {
  personne: string;
  lien: string | null;
  type: TypeDossier;
  coeur: boolean;
  signalee: boolean;
  /** Numéros des autres magazines de l'édition où la photo est déjà posée. */
  autresMagazines: number[];
  nouvelle: boolean;
  vignette: string | null;
  /** 09/11 : la ville et le pays connus en base (Geoapify), le GPS de la photo ; absents = inconnus. */
  ville?: string | null;
  pays?: string | null;
  gps?: { lat: number; lon: number } | null;
  /** 10/11 (capture d'écran) : l'appareil photo lu dans l'EXIF ; null = aucun appareil (indice d'une capture ou d'une image
   *  envoyée par messagerie) ; absent = on ne sait pas (édition collective : la route ne le dit pas). */
  appareil?: string | null;
  /** Lot F (14/11, R147) : le lieu NOMMÉ de la lecture IA quand il est SÛR (preuve, confiance ≥ 0,7). Posé par la lecture IA,
   *  jamais sauvegardé ; les titres et légendes non écrits le prennent avant la ville (`lieuxTextes.ts`). */
  lieuIA?: string | null;
};

export type Catalogue = ReadonlyMap<string, PhotoMaq>;

/** 06/11 : « Tous · Avec texte · Sans texte », déduit des gabarits eux-mêmes (un cadre de texte ou non). */
export type FamilleGabarits = "tous" | "avec" | "sans";

export type Filtres = {
  recherche: string;
  statut: "toutes" | "libres" | "utilisees" | "planche";
  personnes: string[];
  types: TypeDossier[];
  coeur: boolean;
  orientations: Orientation[];
  montrerSignalees: boolean;
  masquerUtilisees: boolean;
  /** Le tri de l'atelier : par défaut les écartées sont cachées. */
  marque: "toutes" | "ecarter" | "retenues" | "choisies" | "a_trier" | "reserve" | "ecartees";
  /** Au tour ③ (05/11) : seulement les photos de cette étiquette ; "" = toutes. */
  etiquette: "" | Etiquette;
  /** 10/11 : seulement les photos qui portent ce tag de la lecture ("" = toutes). Rien n'est caché sous une pile pendant ce filtre. */
  lecture: "" | Tag | TagIA;
  tri: "date" | "nom" | "personne";
  /** Lot F (R144) : « ia » range la barre par GROUPES de la lecture IA (duo, trio, combo), le reste à la fin. */
  groupe: "jour" | "moment" | "lieu" | "personne" | "type" | "ia" | "aucun";
  taille: "S" | "M" | "L";
};

/** `tete` (T-211, 16/11) : le groupe posé EN TÊTE de la barre (les candidates de la couverture ouverte) ; il a toujours son titre. */
export type GroupeBibliotheque = { cle: string; libelle: string; ids: string[]; tete?: true };

/* ─────────────────────────── Les dépôts ─────────────────────────── */

export type SourceGlisser =
  | { type: "bibliotheque"; ids: string[] }
  | { type: "cadre"; ref: RefCadre; photoId?: string | null }
  /** Lot 4 : plusieurs cadres de la double, sélectionnés au ⇧-clic, glissés ensemble. */
  | { type: "cadres"; refs: RefCadre[] }
  | { type: "planche"; plancheId: string };

export type CibleDepot =
  | { type: "page"; plancheId: string; cote: Cote }
  | { type: "double"; plancheId: string }
  | { type: "cadre"; ref: RefCadre }
  /** L'encart « Hésiter » d'un cadre (lot 3) : la photo glissée passe DERRIÈRE au lieu de remplacer. */
  | { type: "hesiter"; ref: RefCadre }
  /** `cote` précise le segment (gauche/droite) : à la frontière des deux pages, la position seule est ambiguë. */
  | { type: "bande"; plancheId: string; position: number; cote?: Cote }
  | { type: "bibliotheque" }
  /** Tri (05/11) : la grille du tour (« jeu ») ou sa colonne « à côté » ; y lâcher des photos change leur marque. */
  | { type: "tri"; zone: "jeu" | "cote" }
  /** Lot 4 : la bande « Inverser » au bord extérieur de l'autre page, quand on glisse TOUTE une page. */
  | { type: "miroir"; plancheId: string }
  /** Lot 4 : ⌥ au lâcher, la photo se pose en libre, centrée en (x, y), repère planche (mm). */
  | { type: "libre"; plancheId: string; cible: Cible; x: number; y: number }
  | { type: "vignette"; plancheId: string }
  | { type: "entre"; index: number };

export type Refus = "pleine" | "deja_la" | "rien";

/** Le résultat d'une opération pure : le magazine (le même objet s'il est refusé) et le bilan. */
export type Issue = {
  magazine: Magazine;
  /** Photos qui n'ont pas trouvé de place : elles restent « à côté », sélectionnées. */
  restees: string[];
  textesPerdus: number;
  refus: Refus | null;
  dejaLa: number;
  posees: string[];
  /** Ids inconnus du catalogue. */
  ignorees: number;
  retiree?: string;
  echange?: boolean;
  nouvellePlanche?: string | null;
  /** Lot 4 : la nouvelle place du cadre actif quand l'opération l'a déplacé (ordre des calques). */
  actif?: RefCadre;
};

export type Dims = { l: number; h: number };

/* ─────────────────────────── La sauvegarde ─────────────────────────── */

/** Ce que le serveur rend au 409 : la version en base et qui l'a écrite. */
export type EnBase = { version: number; modifie_par?: string; modifie_le?: string };

export type RaisonLectureSeule = "conflit" | "photos_supprimees" | "archive";

export type EtatSauvegarde =
  | { etat: "enregistre"; version: number; le: string }
  | { etat: "en_attente" | "envoi" | "hors_ligne" | "erreur" | "migration_absente"; version: number }
  | { etat: "conflit"; version: number; enBase: EnBase }
  | { etat: "lecture_seule"; version: number; raison: RaisonLectureSeule };

/* ─────────────────────────── L'état d'écran ─────────────────────────── */

/**
 * Le pelliculage choisi par le client : le mot de `numeros.finition` (`Finition`, src/lib/atelier/impression.ts). Redit ici
 * parce que ce module n'importe pas `src/lib/atelier` ; l'écran passe `projet.finition` à `dosMmPourPages`, et le
 * compilateur refuse la moindre divergence entre les deux listes de mots.
 */
export type FinitionMep = "gloss" | "matte";

/**
 * LE projet ouvert dans l'éditeur (un seul type : il existait en double, côté écran et ici, et l'écran le reconstruisait
 * champ par champ, si bien qu'un champ ajouté se perdait en silence). L'écran passe l'objet ENTIER à `creerEtat`.
 * `nbPagesCible` : le nombre de pages PAYÉ (gelé, D20) ; `finition` : le pelliculage du dossier, qui fixe le papier
 * intérieur donc le dos. L'un et l'autre valent `null` pour une édition, une création libre, ou quand on ne sait pas
 * (colonne absente, jamais choisi) : l'inconnu n'est jamais deviné.
 */
export type Projet = {
  nom: string; source: SourceMep; nbPagesCible: number | null; finition: FinitionMep | null;
  /** 18/11 (page Analyse, M-25) : ce que le questionnaire de /composer a déjà dit (dossier seulement) : jamais redemandé. */
  dossier?: {
    occasion: string | null; histoire: string | null; titre: string | null;
    /** C22 (30/11) : le modèle de couverture préféré à la commande (`numeros.modele_couverture`), lu tel quel ; absent d'un écran d'avant. */
    modeleCouverture?: string | null;
  };
  /** 04/12 (D36), ÉDITION seulement : les goûts du client tels que la route les rend (jsonb, relu par l'écran avec `lireGouts` de
   *  l'Édition collective, jamais cru ici), et la colonne absente. Absent pour un dossier, une création libre ou une ancienne route. */
  goutsClient?: { valeur: unknown; colonneAbsente: boolean };
  /** 08/12 (réglages du projet, lot 1), ÉDITION seulement : la pagination prévue au devis (`collectif_editions.pagination_prevue`).
   *  Lue par la fiche du projet de l'Analyse, jamais par la taille composée (`nbPagesCible` reste null : le lot 2 tranchera). */
  pagesPrevues?: number | null;
};

export type EntreeHistorique = { libelle: string; avant: Magazine; apres: Magazine; plancheId: string };

export type Confirmation = { type: "signalee"; nb: number; total: number; geste: GesteModifiant };

export type Message = { texte: string; action?: { libelle: string; id?: string } };

export type Glisse = { source: SourceGlisser; survol: CibleDepot | null; depuis: number | null; apercu: Issue | null };

export type Derniere = { refus: Refus | null; restees: string[]; dejaLa: number; textesPerdus: number; libelle: string };

export type EtatEditeur = {
  magazine: Magazine;
  catalogue: Catalogue;
  plancheCourante: string;
  selection: { ids: string[]; ancre: string | null };
  cadreActif: RefCadre | null;
  /** Lot 4 : les cadres ajoutés au ⇧-clic, en plus du cadre actif (qui en fait toujours partie s'il y en a). */
  cadresSel: RefCadre[];
  echangeArme: RefCadre | null;
  /** Séance de recadrage ouverte : `avant` = le magazine à l'ouverture (une entrée d'historique à la fermeture). */
  recadrage: { ref: RefCadre; avant: Magazine } | null;
  texte: { ref: RefCadre; avant: Magazine } | null;
  filtres: Filtres;
  panneau: { ouvert: boolean; largeur: number };
  glisser: Glisse | null;
  confirmation: Confirmation | null;
  message: Message | null;
  historique: { passe: EntreeHistorique[]; futur: EntreeHistorique[] };
  sauvegarde: EtatSauvegarde;
  projet: Projet | null;
  /** Id de la planche 1 à l'ouverture (I5 : elle ne change jamais). */
  premiereId: string;
  /** Ids de planche jamais réutilisés : pl-<prochainNumero>. */
  prochainNumero: number;
  /** Photo à mettre en lumière un instant (id) ; `eclair` : planche à faire clignoter. */
  halo: string | null;
  eclair: string | null;
  derniere: Derniere | null;
  /** « Ma version » gardée une fois, après « Prendre sa version ». */
  copieLocale: Magazine | null;
  /** 06/11 : la famille que parcourt R et que montre le tiroir (avec ou sans cadre de texte). Écran seulement. */
  familleGabarits: FamilleGabarits;
  /** 09/11, couche 1 : floues et piles lues sur les vignettes (`mesures.ts`). Écran seulement, jamais sauvegardé. */
  lecture: Lecture;
  /** Les piles ouvertes (id de leur tête) : leurs photos rangées dessous réapparaissent. Écran seulement. */
  pilesOuvertes: string[];
  /** Lot 2 (G1) : les leçons pas encore envoyées au serveur (un geste contraire à une proposition). L'écran les vide après envoi. */
  lecons: Lecon[];
  /** Les marques PROPOSÉES par la machine et posées d'un geste (raison par photo) : premier jet (lot E), rafale acceptée (lot F).
   *  Un geste contraire devient une leçon. Écran seulement. Le nom vient du pré-tri (lot 3), archivé le 16/11 (T-210). */
  pretri: Record<string, Proposition>;
  /** Lot F (14/11) : la lecture IA reliée aux photos (rôles, groupes, rafales, captures, lieux). Écran seulement : jamais dans le
   *  magazine ni dans sa sauvegarde ; le navigateur la garde avec le projet (`lectureIAClient.ts`). */
  lectureIA: LectureIAReliee | null;
  /** La lecture mesurée dans le navigateur, AVANT que les rafales de la lecture IA y entrent (`lecture` = les deux réunies, R145). */
  lectureMesuree: Lecture;
};

export type OptionsEtat = {
  magazine: Magazine;
  catalogue: readonly PhotoMaq[] | ReadonlyMap<string, PhotoMaq>;
  projet?: Projet | null;
  plancheCourante?: string;
  filtres?: Partial<Filtres>;
  version?: number;
};

/* ─────────────────────────── Les gestes ─────────────────────────── */

/** Les gestes qui changent le magazine : annulables, une entrée d'historique chacun. */
export type GesteModifiant =
  | { type: "deposer"; source: SourceGlisser; cible: CibleDepot; confirme?: boolean; depuisGlisser?: boolean }
  | { type: "retirer"; ref: RefCadre; confirme?: boolean }
  | { type: "remplacer"; ref: RefCadre; photoId: string; confirme?: boolean }
  | { type: "echanger"; a: RefCadre; b: RefCadre; desarmer?: boolean; confirme?: boolean }
  | { type: "deplacerPhoto"; de: RefCadre; vers: { plancheId: string; cible: Cible; position?: number }; confirme?: boolean }
  | { type: "reordonner"; plancheId: string; cible: Cible; de: number; vers: number; confirme?: boolean }
  | { type: "choisirGabarit"; plancheId: string; cible: Cible; templateId: string; confirme?: boolean }
  /* T-208 (16/11) : R passe au TYPE suivant ; `variante` (touche V) à la variante suivante du type posé */
  | { type: "autreGabarit"; plancheId: string; cible: Cible; sens: 1 | -1; confirme?: boolean; variante?: boolean }
  /** 01/12 après-midi (C23) : RÉGLER le gabarit posé (miroir, fond par côté, textes par zone, `reglagesGabarit.ts`) ; `null` rend le gabarit de base.
   *  Les réglages REMPLACENT ceux d'avant (l'écran envoie l'ensemble voulu). Une entrée d'historique. */
  | { type: "reglerGabarit"; plancheId: string; cible: Cible; reglages: ReglagesGabarit | null; confirme?: boolean }
  | { type: "fusionner"; plancheId?: string; confirme?: boolean }
  | { type: "separer"; plancheId?: string; confirme?: boolean }
  | { type: "insererDouble"; apres?: string; confirme?: boolean }
  | { type: "deplacerPlanche"; plancheId: string; versIndex: number; confirme?: boolean }
  | { type: "supprimerPlanche"; plancheId: string; confirme?: boolean }
  | { type: "vider"; plancheId: string; confirme?: boolean }
  | { type: "ajouterSurPlanche"; plancheId: string; ids?: string[]; confirme?: boolean }
  /** Des doubles pages neuves pour ces photos, à la place `index` (par défaut juste après la planche courante). */
  | { type: "creerDoubles"; ids: string[]; index?: number; confirme?: boolean }
  /** Le tri : pré-choisir, écarter (ou rendre « à trier » avec `null`) ; fixer les photos par page. Le geste « preTrier » (lot 3) est
   *  archivé depuis le 16/11 (T-210, `archive/pretri-2026-11/`). */
  | { type: "marquer"; ids: string[]; marque: Marque | null; /** Comparaison (⇧P) : garder `ids`, écarter celles-ci, en un seul geste. */ autres?: string[]; /** Vue une photo : poser la marque sans bascule (jamais retirer). */ poser?: boolean; confirme?: boolean }
  | { type: "reglerTri"; visees: number | null; confirme?: boolean }
  /** 1 / 2 (05/11) : poser ou retirer une étiquette d'usage (bascule sur toutes) ; la poser garde la photo. */
  | { type: "etiqueter"; ids: string[]; etiquette: Etiquette; confirme?: boolean }
  /** L'hésitation d'un cadre (lot 3) : ajouter une photo derrière, intervertir (T), trancher, rouvrir, oublier. */
  | { type: "hesiter"; ref: RefCadre; action: ActionHesitation; photoId?: string; confirme?: boolean }
  /** Lot 4 : le miroir d'une planche (M) ; les cadres retouchés ; plusieurs cadres d'un coup. */
  | { type: "miroir"; plancheId?: string; confirme?: boolean }
  | { type: "placerCadre"; ref: RefCadre; x: number; y: number; l: number; h: number; confirme?: boolean }
  | { type: "ajusterCadre"; ref: RefCadre; confirme?: boolean }
  | { type: "calque"; ref: RefCadre; sens: SensCalque; confirme?: boolean }
  | { type: "retirerCadres"; refs: RefCadre[]; confirme?: boolean }
  /** Lot C : la feuille de style du magazine (paire de polices, nuancier) : la poser, la changer, ou la retirer avec `null`. */
  | { type: "styler"; style: StyleMagazine | null; confirme?: boolean }
  /** Lot B : le nombre de pages saisi sur la couverture quand le projet ne le connaît pas (null l'efface). */
  | { type: "pagesCouverture"; pages: number | null; confirme?: boolean }
  /** Lot E : la largeur du dos saisie à la main (mm) ; `null` l'efface, le calcul reprend. */
  | { type: "dosCouverture"; dosMm: number | null; confirme?: boolean }
  /** C22 : CHOISIR la couverture proposée n° `index` (dans `couverturesProposeesDe`) : elle échange sa place avec l'active. */
  | { type: "choisirCouvertureProposee"; index: number; confirme?: boolean }
  /** C22 : RETIRER la couverture proposée n° `index`. */
  | { type: "retirerCouvertureProposee"; index: number; confirme?: boolean }
  /** C22 : FABRIQUER les propositions (photos de la couverture active, sinon les étiquetées « couverture » ; le modèle du client en tête). */
  | { type: "proposerCouvertures"; confirme?: boolean }
  /** Lot E : le PREMIER JET (un magazine composé hors de l'éditeur, premierJet.ts) chargé sur les photos importées, reliées par leur nom de fichier. Une seule entrée d'historique : Annuler le défait. */
  | { type: "chargerPremierJet"; jet: PremierJet; confirme?: boolean }
  /** Lot G : le fond de couleur d'une page (`gauche`, `droite`) ou de la double entière (`double`) ; `null` le retire. */
  | { type: "colorerFond"; plancheId: string; cible: Cible; couleur: CouleurLibre | null; confirme?: boolean }
  /* 04/12 : le motif de fond d'une page ou d'une double (motifsFond.ts), `null` le retire */
  | { type: "motifFond"; plancheId: string; cible: Cible; motif: string | null; confirme?: boolean }
  | { type: "couperFond"; plancheId: string; cible: "gauche" | "droite"; coupe: CoupeFond | null; confirme?: boolean }
  /** 07/12 : la HAUTEUR du fond et du motif d'une page ou de la double, tirée par ses bords ; `null` rend la page entière. */
  | { type: "borderFond"; plancheId: string; cible: Cible; bande: BandeFond | null; confirme?: boolean }
  /** 07/12 : retirer d'un geste la couleur, le motif et la hauteur du fond d'une page ou de la double. */
  | { type: "retirerFond"; plancheId: string; cible: Cible; confirme?: boolean }
  /** Lot G : la couleur d'un texte (intérieur ou couverture) ; `null` rend celle du gabarit. Pendant la séance de ce texte, elle s'y fond (une entrée). */
  | { type: "colorerTexte"; ref: RefCadre; couleur: CouleurLibre | null; confirme?: boolean }
  /** Lot Palette (T-209, second temps) : la couleur de PLUSIEURS textes d'une même planche en un geste (la proposition « Texte » d'un fond posé). Une entrée d'historique. */
  | { type: "colorerTextes"; refs: RefCadre[]; couleur: CouleurLibre; confirme?: boolean }
  /** T-212 (16/11) : poser un titre à sa place sur la page (ou la double) : la plus grande zone libre alignée sur la grille `trame`
   *  (celle que l'écran montre, 6 par défaut), sinon l'endroit le plus calme d'une photo lue. Une entrée d'historique. */
  | { type: "ajouterTexte"; plancheId: string; cible: Cible; trame?: Trame; confirme?: boolean }
  /** Lot F (R145) : accepter ce que la lecture IA propose sur une rafale (sa tête) : les photos qu'elle garde, gardées ; les autres,
   *  écartées ; seulement celles encore sans marque. Une entrée d'historique, des propositions « IA » (un geste contraire = une leçon). */
  | { type: "accepterRafale"; tete: string; confirme?: boolean }
  /** Habillage (01/12 soir) : le BORD des photos (épaisseur, couleur, coins, ombre), sur un cadre, sa planche ou tout le magazine (habillage.ts). */
  | { type: "habillerPhotos"; ref: RefCadre; portee: PorteeHabillage; reglage: ReglageBord; confirme?: boolean }
  /** Lot 4 UX (03/12) : la RÈGLE des photos superposées (habillage.ts, `reglerRegle`) : écrite dans le magazine, posée partout, et sur les
   *  photos qui le deviendront ; `null` la retire (les bords déjà posés restent). Une entrée d'historique. */
  | { type: "reglerRegle"; regle: RegleBord | null; confirme?: boolean }
  /** Habillage : l'image dans son cadre, un quart de tour, le miroir, ou le flou (`flou` en mm, 0 = nette). */
  | { type: "reglerImage"; ref: RefCadre; action: ActionImage; flou?: number; confirme?: boolean }
  /** Habillage : la même photo deux fois, voulue : en fond flouté derrière, ou en `n` fenêtres sur une seule image (doublons.ts). */
  | { type: "doublerPhoto"; ref: RefCadre; mode: ModeDoublon; n?: number; confirme?: boolean }
  /** Habillage : le contour d'un texte (`ref.index` compte les textes), `null` le retire. */
  | { type: "contourTexte"; ref: RefCadre; contour: ContourTexte | null; confirme?: boolean }
  /** 02/12 : la FORME d'un texte (déformation, disposition, police, contour, plan), en un geste ; `libelle` nomme l'entrée d'historique
   *  (le nom de la disposition appliquée). formeTexte.ts, habillage.ts. */
  | { type: "formerTexte"; ref: RefCadre; reglage: ReglageFormeTexte; libelle?: string; confirme?: boolean }
  /** Détourage (01/12 nuit) : poser le masque de la photo du cadre (calculé dans le navigateur), ou la RESTAURER entière (`null`). */
  | { type: "detourer"; ref: RefCadre; detourage: Detourage | null; confirme?: boolean }
  /** Détourage : le bord du masque déjà posé, net ou doux. */
  | { type: "bordDetourage"; ref: RefCadre; bord: BordDetourage; confirme?: boolean }
  /** Détourage : le texte (`ref.index` compte les textes) passe DERRIÈRE le sujet détouré qu'il recoupe, ou revient devant. */
  | { type: "texteDerriere"; ref: RefCadre; confirme?: boolean };

/** Les gestes composés : le réducteur les traduit en gestes primitifs (`primitif`). */
export type GesteCompose =
  | { type: "poser" | "ajouter"; cible: CibleDepot; ids?: string[]; confirme?: boolean }
  | { type: "cliquerCible"; cible: CibleDepot | null }
  | { type: "lacher" }
  | {
      type: "touche";
      cle: string;
      shift?: boolean;
      meta?: boolean;
      ctrl?: boolean;
      alt?: boolean;
      /** La page survolée au moment de la touche (R vise d'abord elle). */
      survol?: { plancheId: string; cible: Cible } | null;
    };

/** Les gestes d'écran et de séance : jamais une entrée d'historique par eux-mêmes. */
export type GesteEcran =
  | { type: "rien" }
  | { type: "annuler" }
  | { type: "retablir" }
  | { type: "naviguer"; plancheId?: string; sens?: 1 | -1 }
  | { type: "filtrer"; filtres: Partial<Filtres> }
  | { type: "retirerFiltre"; cle: keyof Filtres }
  | { type: "effacerFiltres" }
  | { type: "familleGabarits"; famille: FamilleGabarits }
  /** Couche 1 : la lecture des vignettes arrive (ou se met à jour). */
  | { type: "poserLecture"; lecture: Lecture }
  /** Lot F : la lecture IA arrive (fichier chargé, ou relue dans ce navigateur) ; `null` la retire. Jamais une entrée d'historique. */
  | { type: "poserLectureIA"; lecture: LectureIA | null }
  /** Ouvre ou referme la pile portée par cette photo. */
  | { type: "basculerPile"; tete: string }
  /** Lot 2 : l'écran a envoyé les `n` premières leçons (ou en ajoute un jalon). */
  | { type: "leconsEnvoyees"; n: number }
  | { type: "ajouterLecon"; lecon: Lecon }
  | { type: "cliquerPhoto"; id: string; mode: "simple" | "plage" | "ajout" }
  | { type: "selectionner"; ids: string[] }
  | { type: "viderSelection" }
  | { type: "activerCadre"; ref: RefCadre | null }
  /** Lot 4 : ⇧-clic sur un cadre, il entre dans la sélection de cadres ou en sort. */
  | { type: "basculerCadre"; ref: RefCadre }
  | { type: "armerEchange"; ref?: RefCadre }
  | { type: "desarmerEchange" }
  | { type: "panneau"; ouvert?: boolean; largeur?: number; basculer?: boolean }
  | { type: "commencerGlisser"; source: SourceGlisser }
  | { type: "survoler"; cible: CibleDepot | null; depuis?: number }
  | { type: "abandonnerGlisser" }
  | { type: "ouvrirRecadrage"; ref: RefCadre }
  | { type: "deplacerImage"; ddx: number; ddy: number }
  | { type: "zoomerImage"; zoom: number }
  | { type: "recadrer"; recadrage: Recadrage }
  | { type: "recentrer" }
  | { type: "fermerRecadrage" }
  | { type: "ouvrirTexte"; ref: RefCadre }
  | { type: "taper"; contenu: string }
  /** Lot G : la couleur du texte EN COURS d'écriture (la séance de texte), sans entrée d'historique à part. */
  | { type: "teinterTexte"; couleur: CouleurLibre | null }
  | { type: "fermerTexte" }
  | { type: "confirmer" }
  | { type: "annulerConfirmation" }
  | { type: "fermerMessage" }
  /** Un mot de l'écran dans le bandeau (« Comparer : 2 à 4 photos ») : rien d'autre ne change. */
  | { type: "annoncer"; texte: string }
  | { type: "voirRetiree"; id: string }
  | { type: "sauvegardeEnvoi" }
  | { type: "sauvegardeOk"; le?: string; magazine?: Magazine }
  | { type: "sauvegardeHorsLigne" }
  | { type: "sauvegardeErreur" }
  | { type: "sauvegardeMigrationAbsente" }
  | { type: "sauvegardeConflit"; enBase: EnBase }
  | { type: "prendreSaVersion"; magazine: Magazine; version?: number; le?: string }
  | { type: "garderLaMienne" }
  | { type: "recupererCopieLocale" }
  | { type: "ouvrirLectureSeule"; raison: RaisonLectureSeule }
  /** Création libre : des photos importées de l'ordinateur rejoignent le catalogue (ajout seul, ids déjà connus ignorés). */
  | { type: "ajouterAuCatalogue"; photos: PhotoMaq[] };

export type Geste = GesteModifiant | GesteCompose | GesteEcran;

/** Un geste qui ne peut plus se simplifier : ce que le réducteur exécute vraiment. */
export type GestePrimitif = GesteModifiant | GesteEcran;

/* ─────────────────────────── Le plan d'un geste ─────────────────────────── */

export type OpPlan =
  | "rien" | "ajouter" | "ajouterSurPlanche" | "remplacer" | "deplacerPhoto" | "echanger" | "retirer" | "reordonner"
  | "choisirGabarit" | "autreGabarit" | "reglerGabarit" | "fusionner" | "separer" | "insererDouble" | "deplacerPlanche"
  | "supprimerPlanche" | "vider" | "creerDoubles" | "marquer" | "reglerTri" | "etiqueter" | "hesiter"
  | "miroir" | "placerCadre" | "ajusterCadre" | "calque" | "poserLibre" | "retirerCadres" | "deplacerCadres" | "styler"
  /* lot B : la couverture */
  | "couvPoser" | "couvRetirer" | "couvEchanger" | "couvGabarit" | "couvPages" | "couvDos"
  /* C22 : les couvertures proposées */
  | "couvChoisirProposee" | "couvRetirerProposee" | "couvProposer"
  /* lot E : le premier jet */
  | "chargerPremierJet"
  /* lot G : les couleurs libres */
  | "colorerFond" | "colorerTexte" | "colorerTextes" | "motifFond" | "couperFond" | "borderFond" | "retirerFond"
  /* T-212 : un texte ajouté proprement */
  | "ajouterTexte"
  /* habillage (01/12 soir) */
  | "habillerPhotos" | "reglerImage" | "doublerPhoto" | "contourTexte" | "formerTexte" | "reglerRegle"
  /* détourage (01/12 nuit) */
  | "detourer" | "bordDetourage" | "texteDerriere";

/** Les arguments d'un plan, juste ce que les invariants relisent. */
export type ArgsPlan = { ids?: readonly string[]; plancheId?: string; cible?: Cible; ref?: RefCadre; refs?: readonly RefCadre[]; photoId?: string; position?: number };

export type Plan = { op: OpPlan; libelle: string; plancheId: string; issue: Issue; args: ArgsPlan };

/* ─────────────────────────── Les projets (liste, porte d'une édition) ─────────────────────────── */

export type SourceProjet = { type: SourceMep; ref: string; magazine?: number | null; libelle?: string };

export type ProjetListe = {
  id: string;
  nom: string;
  etat: "en_cours" | "archive";
  source: SourceProjet;
  pages: number;
  pagesCible: number | null;
  photosPosees?: number;
  photosTotal?: number;
  modifieLe?: string;
  modifiePar?: string;
  dernierExport?: string | null;
  sourceEtat?: string;
  magazineId?: string;
};

export type SourceADemarrer = { id: string; nom: string; source: SourceProjet; photosTotal?: number; sourceEtat?: string; pretLe?: string | null };

export type EditionMep = {
  id: string;
  nom: string;
  collecte: "ouverte" | "close";
  closeLe?: string | null;
  archivee: boolean;
  photosSupprimeesLe: string | null;
  nbPhotos: number;
  magazines: number[];
};

export type BoutonSource =
  | { action: "reprendre"; libelle: string; projetId: string; avancement: string }
  | { action: "composer"; libelle: string; projetId: null };

export type BoutonEdition = BoutonSource & { rang: number };

export type PorteEdition =
  | { mode: "archivee"; mention: string; boutons: [] }
  | { mode: "photos_supprimees"; mention: string; boutons: [] }
  | { mode: "collecte_ouverte"; lienDiscret: string; avertissement: string; boutons: BoutonEdition[] }
  | { mode: "pret"; carte: string; boutons: BoutonEdition[] };
