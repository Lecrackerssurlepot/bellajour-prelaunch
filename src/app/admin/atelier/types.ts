/**
 * Les formes que le serveur passe au navigateur.
 *
 * Tout est primitif et sérialisable : aucune Date, aucune instance. Le calcul
 * (urgence, prix, signatures R2) se fait côté serveur, le composant client ne
 * fait qu'afficher et saisir. C'est ce qui permet à /admin/atelier/demo de
 * rendre EXACTEMENT les mêmes écrans avec des données fabriquées.
 */

import type { Origine } from "@/lib/cockpit/agregat";
import type { Pile, EtapeDepot, Camp } from "@/lib/atelier/urgence";
import type { MotifArrivee } from "@/lib/atelier/arrivees";
import type { VerdictSuppression } from "@/lib/atelier/archive";
import type { Etat } from "@/lib/atelier/transitions";
import type { Finition } from "@/lib/atelier/impression";
import type { Recit } from "@/lib/atelier/recit";
import type { Parcours } from "@/lib/atelier/parcours";
import type { GenreNote } from "@/lib/atelier/carnet";

/**
 * La colonne « Prochaine étape » (11/09/2026) : QUI doit jouer, et QUEL geste.
 *
 * Mathias : « on ne sait pas quand c'est à nous de faire ». La colonne
 * « État » disait un nom (« Aperçu publié »), jamais un camp. Calculée côté
 * serveur par `prochaineEtape` avec LES MÊMES options qu'`urgencePour` : la
 * pastille et la pile ne peuvent pas se contredire.
 */
export type ProchaineVue = { camp: Camp; geste: string };

export type UrgenceVue = {
  pile: Pile;
  libelle: string;
  promesse: string | null;
  enRetard: boolean;
  /** Heures écoulées dans l'état courant. */
  age: number;
};

export type ActionVue = {
  cle: string;
  libelle: string;
  explication: string;
  vers: Etat;
  /**
   * Le mail qui partira VRAIMENT, dérivé de la règle d'envoi en projetant le
   * dossier dans son état d'arrivée. `null` = rien ne part maintenant.
   * `absent` = le template Brevo n'existe pas dans cet environnement.
   */
  mail: { code: string; absent: boolean } | null;
  /** Ce que la règle ne dit pas : pourquoi rien ne part, ou quand ça partira. */
  note?: string;
};

/** La relance manuelle, telle que la ligne la reçoit. */
export type RelanceVue =
  | {
      possible: true;
      /** « 2e relance sur son aperçu ». */
      libelle: string;
      /** Ce que le client va lire dans son objet de mail. */
      objet: string;
      rang: number;
    }
  | {
      possible: false;
      raison: string;
      /** Afficher le bouton éteint, ou ne rien afficher du tout. */
      pertinent: boolean;
    };

/** La colonne « Dernier mot ». */
export type DernierMotVue = {
  /** « il y a 6 j ». `null` : aucun mail n'est jamais parti. */
  depuis: string | null;
  /** Ce que disait ce mail, en clair — jamais son code interne. */
  quoi: string | null;
  /** L'adresse est morte : le délai ne veut plus rien dire. */
  rebond: boolean;
};

export type LigneDossier = {
  /** Identifiant interne — sert au marqueur de lecture, jamais affiché. */
  numeroId: string;
  token: string;
  titre: string | null;
  prenom: string | null;
  email: string | null;
  etat: Etat;
  etape: string;
  libelleEtat: string;
  nbPhotos: number;
  nbPages: number | null;
  euros: number | null;
  /**
   * Le pays de livraison DÉCLARÉ par le client à l'écran 4 (lot 3, 10/09).
   *
   * `null` n'est pas une anomalie : les dossiers ouverts avant le 10/09 n'ont
   * jamais eu la question, et la colonne reste vide tant que la migration
   * 20260910 n'est pas passée (`lireNumeros` retombe alors sans elle). Un
   * écran qui lit ce champ affiche donc l'absence, il ne la remplit pas.
   */
  pays: string | null;
  /**
   * Le PORT TTC gelé sur le dossier, en centimes (lot 6, 10/09).
   *
   * `null` = pas encore devisé (dossier antérieur, ou migration 20260910 pas
   * passée). Ce n'est PAS zéro : un port inconnu et un port offert ne se
   * disent pas de la même façon, et le checkout refuse le premier.
   */
  livraisonCentimes: number | null;
  createdAt: string | null;
  etatMajLe: string | null;
  urgence: UrgenceVue;
  prochaine: ProchaineVue;
  /**
   * T-113 : archivé (mis de côté, réversible) à cette date, ou null.
   * Un dossier archivé n'a ni action ni relance, ne compte nulle part, et ne
   * s'affiche que sous le filtre « Archivés ».
   */
  archiveLe: string | null;
  /**
   * Où en est le dépôt. Tant qu'il n'est pas « termine », le dossier est une
   * relance, pas du travail d'atelier — même s'il porte déjà 55 photos.
   */
  depot: EtapeDepot;
  /**
   * Clé du compte qui a ce dossier en main ('mathias', 'louis'), ou null.
   *
   * `null` n'est PAS un défaut : la plupart des dossiers n'ont besoin de
   * personne tant qu'on ne les ouvre pas. On ne prend un dossier que pour
   * dire à l'autre « celui-là, je m'en occupe ».
   */
  enCharge: string | null;
  paye: boolean;
  rembourse: boolean;
  /**
   * Un de nos mails a définitivement rebondi sur cette adresse.
   *
   * Vient du journal (`email_rebond`, posé par le webhook Brevo), comme
   * `rembourse` : aucune colonne, aucune migration. C'est le seul signal qui
   * dit qu'un dossier apparemment normal est en réalité INJOIGNABLE.
   */
  emailRebond: boolean;
  /**
   * Ce que le client a RÉPONDU sur sa couverture (T-093, 11/09/2026).
   *
   * Mathias, en découvrant l'écran de choix : « nous, on reçoit la demande
   * où ? » Nulle part : la réponse vivait dans le journal du dossier, donc
   * seulement pour qui l'ouvrait et descendait jusqu'en bas. Elle est ici
   * pour que la LIGNE la porte, en un tag.
   *
   * Vient du journal (`couverture_choisie`), comme `rembourse` et
   * `emailRebond` : aucune colonne, aucune migration, une seule requête pour
   * toute la liste. `null` = il n'a rien dit — ce qui n'est PAS « il n'a pas
   * d'avis », lequel s'écrit `{ indifferent: true }` et est une réponse.
   */
  couvertureChoisie: { rang: number } | { indifferent: true } | null;
  /** Jamais ouvert par la personne connectée (cf. table `dossiers_vus`). */
  nouveau: boolean;
  /**
   * Peut-on le relancer, et sur quoi (lib/atelier/relance.ts).
   *
   * Décidé côté SERVEUR, comme `actions` : la règle lit l'état, le dépôt, le
   * paiement, le rebond et les neuf codes déjà partis. Le navigateur ne
   * reçoit qu'un oui avec une phrase, ou un non avec sa raison — celle qui
   * s'affiche au survol du bouton éteint.
   */
  relance: RelanceVue;
  /**
   * Depuis quand ce client n'a plus rien reçu de nous, et quoi.
   *
   * « Ouvert le 2 sept. » ne décide de rien ; « il n'a rien reçu depuis six
   * jours » décide de la journée. Lu dans `mails_envoyes`, DÉJÀ chargé pour
   * la projection des actions : aucune requête de plus.
   */
  dernierMot: DernierMotVue;
  /**
   * Ce qu'on peut faire sur cette ligne, SANS l'ouvrir.
   *
   * Calculé côté serveur, pas dans le navigateur : `actionsDepuis` vient de
   * transitions.ts, qui importe la grille de prix. L'appeler depuis un
   * composant client embarquerait les trois montants dans le bundle et
   * casserait l'invariant nº2 pour afficher un libellé de bouton.
   */
  actions: ActionVue[];
};

export type PhotoVue = {
  id: string;
  nom: string | null;
  taille: number | null;
  /** T2-5 — la date d'arrivée : sépare le premier dépôt des ajouts. */
  ajouteLe: string | null;
  /** L'ORIGINAL. La loupe et le téléchargement du lot ne veulent que lui. */
  url: string | null;
  /**
   * D7 — la vignette de 320 px, quand elle existe.
   *
   * `null` sur tous les dossiers antérieurs au 30/08/2026, sur les photos que
   * le navigateur n'a pas su décoder (HEIC sous Chrome), et pendant la fenêtre
   * où la migration `vignette_key` n'est pas passée. La grille retombe alors
   * sur `url` — c'est ce qu'elle faisait pour toutes les photos jusqu'ici.
   */
  urlVignette: string | null;
  /**
   * T-123 — ce que la photo sait d'elle-même, lu dans son EXIF par le
   * serveur après la confirmation du lot (`@/lib/atelier/metadonnees`).
   * Tout `null` tant que la lecture n'a pas eu lieu (`metadonneesLe` null),
   * ou quand la photo ne le sait pas (capture d'écran, scan, export).
   */
  largeur: number | null;
  hauteur: number | null;
  /** Heure LOCALE de l'appareil, sans fuseau : « 2024-08-08T19:01:22 ». */
  priseLe: string | null;
  appareil: string | null;
  gpsLat: number | null;
  gpsLon: number | null;
  empreinte: string | null;
  luminance: number | null;
  lieuVille: string | null;
  lieuPays: string | null;
  metadonneesLe: string | null;
  /** L'id de l'ORIGINALE dont cette photo est une copie, calculé sur les
      empreintes du dossier (`groupesDeDoublons`). `null` : pas un doublon. */
  doublonDe: string | null;
};

export type EvenementVue = {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: string;
  /** La même chose, en français (cf. lib/atelier/recit.ts). */
  recit: Recit;
};

export type NoteVue = {
  id: string;
  /** Identifiant du compte — sert à savoir si on peut la supprimer. */
  qui: string;
  prenom: string;
  texte: string;
  createdAt: string;
  /**
   * Le genre de la note (T-096), ou `null` : parce qu'elle n'en porte pas, ou
   * parce que la migration `20260908_notes_genre.sql` n'est pas passée. Les
   * deux cas s'affichent pareil, sans étiquette.
   *
   * FACULTATIF dans le type : les fixtures de la démonstration écrivent des
   * notes sans genre, et le carnet doit continuer de s'y afficher tel quel.
   */
  genre?: GenreNote | null;
};

export type MailVue = {
  code: string;
  templateId: number | null;
  envoyeLe: string;
};

export type AdresseVue = {
  nom: string | null;
  ligne1: string | null;
  ligne2: string | null;
  codePostal: string | null;
  ville: string | null;
  pays: string | null;
  /** Département d'outre-mer détecté sur le code postal (cf. prix.ts). */
  dom: boolean;
  /**
   * Le territoire hors zone TVA de l'UE, NOMMÉ, quand l'adresse y tombe
   * (01/10/2026). `null` = adresse desservie. Dérivé à la lecture depuis
   * `adresse_livraison`, donc rétroactif sur tous les dossiers : aucune
   * colonne, aucune migration.
   */
  horsTvaUe: string | null;
};

export type ClientVue = {
  /** Les autres numéros de la même personne (email normalisé). */
  autres: Array<{
    token: string;
    titre: string | null;
    libelleEtat: string;
    createdAt: string | null;
    euros: number | null;
  }>;
  totalPaye: number;
  /**
   * Ce que la prévente sait d'elle. LECTURE SEULE, et une seule raison
   * d'exister : les CGV v3.0 (art. 5 bis) donnent 30 EUR de crédit aux
   * fondateurs, imputés « après vérification manuelle ». Sans cette ligne,
   * la vérification se fait en SQL à chaque commande, et un jour on l'oublie.
   */
  prevente: {
    offerType: string | null;
    numeroFondateur: number | null;
    status: string | null;
    estAmbassadeur: boolean;
    pagesCredits: number;
    /**
     * Le miroir 20260905 : quand et avec quel code le crédit a été dépensé.
     * Null = crédit encore dû (ou migration pas passée : le repli 42703
     * rend null aussi — la fiche dit alors « à imputer », comme avant).
     * `offerType` ne bouge jamais : consommé ou pas, un fondateur le reste.
     */
    creditConsommeLe: string | null;
    creditCode: string | null;
    /**
     * 10/09 — cette ligne de prévente n'a PAS été trouvée par l'email du
     * dossier : un admin l'a désignée à la main (`fondateur_rattache`), parce
     * que le fondateur compose sous une autre adresse. Absent = détection
     * normale par email, le cas de très loin le plus fréquent.
     *
     * L'écran doit le dire en toutes lettres : une remise de 30 € posée sur un
     * dossier dont l'email n'est pas celui de la prévente est inexplicable
     * sans cette phrase.
     */
    rattache?: boolean;
    rattacheLe?: string;
    rattachePar?: string;
  } | null;
};

export type Fiche = {
  ligne: LigneDossier;
  /** Les huit jalons : ce qui est fait, où on en est, ce qui vient. */
  parcours: Parcours;
  occasion: string | null;
  histoire: string | null;
  /** Les mots de couverture facultatifs de l'écran 3 (03/09). Null tant que
      la migration 20260903_composer_mots_couverture n'est pas passée, ou
      que le client n'a rien écrit — les deux se lisent pareil : rien. */
  sousTitre: string | null;
  motQuatrieme: string | null;
  /** Le style de couverture retenu à l'écran 3 (15/09, T-091). Null = pas
      répondu (ou migration 20260915 pas passée) ; 'aucune' = a répondu
      « aucune préférence » ; sinon l'id d'un modèle de coverModels.ts. */
  modeleCouverture: string | null;
  telephone: string | null;
  consentPhotos: boolean;
  consentCommunication: boolean;
  cgvOk: boolean;
  cgvOkAt: string | null;
  renonciation: boolean;
  renonciationAt: string | null;
  palier: string | null;
  /** Le pays de livraison déclaré à l'écran 4 (lot 3, 10/09). Arrive avec le
      `select("*")` de `lireFiche` ; null pour un dossier antérieur, ou tant
      que la migration 20260910 n'est pas passée. C'est lui qui préremplit le
      champ « Pays de livraison » de la publication. */
  paysLivraison: string | null;
  /** Le port TTC gelé, en centimes — il préremplit le champ de publication. */
  livraisonCentimes: number | null;
  /** Le niveau d'expédition chiffré au devis (`cp_ground`…), ou null. C'est
      lui que la commande d'impression reprendra. */
  livraisonNiveau: string | null;
  /** Le nombre d'exemplaires choisi par le client (migration 20260916). Un
      par défaut : c'est `count` chez Cloudprinter et le nombre de lignes chez
      Stripe, et l'atelier doit le voir AVANT de commander. */
  quantite: number;
  /** Le HT gelé, en centimes (migration 20260916), ou null pour un dossier
      d'avant : la fiche le montre à côté du TTC. */
  prixHtCentimes: number | null;
  /** La finition choisie par le client (migration 20260911), ou null s'il
      n'a rien choisi (= brillant partout où elle se lit). Depuis le 21/09
      elle choisit aussi le PAPIER intérieur, donc le dos : la recoupe de la
      couverture dans le navigateur (`preparerPdf.ts`) en a besoin. */
  finition: Finition | null;
  canvaUrl: string | null;
  /** Le lien d'ÉDITION, interne. Ne part jamais nulle part (PRD §11). */
  canvaTravail: string | null;
  maquettePdfUrl: string | null;
  /** Les clés de coffre des PDF print-ready, par type Cloudprinter. */
  impressionFichiers: { product: string | null; cover: string | null; book: string | null };
  /**
   * Les MÊMES PDF, en URL GET signées au rendu (1 h) : le bucket est privé,
   * et l'atelier doit pouvoir OUVRIR ce qui va partir chez l'imprimeur —
   * jusqu'ici les fichiers partaient sans avoir jamais été revus.
   */
  impressionUrls: { product: string | null; cover: string | null; book: string | null };
  /** Le PDF souvenir (03/09) : la clé du fichier fusionné offert au client
      à la livraison (mail M7b), et son poids. Null tant qu'il n'est pas
      généré — M7b attend, la carte Impression porte le bouton. */
  souvenir: { cle: string; octets: number | null } | null;
  /** T-122 : l'heure ISO du `souvenir_demarre` sans suite (fusion en cours,
      lue au journal), ou null. La carte éteint son bouton tant que c'est posé. */
  souvenirEnCours: string | null;
  /** Posé quand la commande est partie chez Cloudprinter — jamais deux fois. */
  cloudprinterOrderId: string | null;
  transporteur: string | null;
  trackingUrl: string | null;
  trackingCode: string | null;
  /** T2-13 — la date du clic « j'ai noté des retouches », ou null. */
  retouchesLe: string | null;
  /** T2-5 — la fin du PREMIER dépôt (événement consentements) : toute photo
      arrivée après est un AJOUT, séparé dans la grille. */
  depotInitialJusqua: string | null;
  /** 01/09 — combien de photos le navigateur comptait envoyer au moment du
      clic « Envoyer à l'atelier ». Le bouton s'ouvre désormais avant la fin
      des transferts : si l'onglet s'est fermé en route, l'écart avec
      `nbPhotos` est la SEULE trace du trou. `null` = le navigateur n'a rien
      annoncé (dossier antérieur au 01/09) : on ne conclut rien. */
  photosAttendues: number | null;
  /** T-156 — les autres dossiers qui portent déjà des photos de ce lot
      (même fichier au poids près, même empreinte), lus au journal
      `doublons_autre_dossier`. Une REMARQUE pour l'atelier, jamais un
      refus. `token` est null quand l'autre dossier a été supprimé depuis. */
  doublonsAilleurs: Array<{
    numeroId: string;
    token: string | null;
    titre: string | null;
    prenom: string | null;
    photos: number;
    le: string;
  }>;
  /** Signés pour l'affichage (URL courtes, régénérées à chaque rendu).
      `plat` (T2-2) : la couverture à plat — présent, il remplace c1/c4.
      `doubles` (T-090) : 0 à cinq doubles pages, dans l'ordre d'affichage ;
      `double` reste `doubles[0]` pour les écrans non encore migrés. */
  apercu: {
    plat: string | null;
    plats: string[];
    c1: string | null;
    c4: string | null;
    doubles: string[];
    double: string | null;
    doublesCadrage: string[];
    /** T-090 (rouvert 07/09) — le cadrage de chaque FACE de chaque planche,
        aligné sur `plats`, même patron que `doublesCadrage`. */
    platsCadrageDroite: string[];
    platsCadrageGauche: string[];
  };
  /**
   * T-093, élargi le 11/09/2026 — ce que le client a RÉPONDU sur sa
   * couverture, relu dans le journal (`couverture_choisie`, append-only,
   * aucune colonne). `null` : il n'a rien dit, ce qui n'est pas la même
   * chose que « il n'a pas d'avis » — d'où le mot « indifferent », qui est
   * une réponse et se lit comme telle.
   */
  choixCouverture: { rang: number } | { indifferent: true } | null;
  /** Quand il l'a dit. `null` : le journal n'a pas d'horodatage lisible pour
      cet événement — le choix reste valable, c'est la date qui manque. */
  choixCouvertureLe: string | null;
  /** Les valeurs brutes (clés de coffre), pour préremplir le formulaire. */
  apercuBrut: {
    plat: string | null;
    plats: string[];
    c1: string | null;
    c4: string | null;
    doubles: string[];
    double: string | null;
    /* Les cadrages TELS QU'EN BASE : indexés par clé de coffre, parce que
       l'admin manipule les clés (il réordonne, il remplace) là où la page
       cliente ne voit que des URL signées. */
    cadrages: Record<string, string>;
  };
  adresse: AdresseVue | null;
  stripePaymentIntent: string | null;
  photos: PhotoVue[];
  evenements: EvenementVue[];
  mails: MailVue[];
  notes: NoteVue[];
  /** La migration `notes` n'est pas passée : l'écran le dit au lieu de mentir. */
  notesIndisponibles: boolean;
  /**
   * T-021 — le code Stripe de 30 € des fondatrices, s'il a déjà été frappé.
   * Lu dans le journal (`code_fondatrice_cree`), AUCUNE colonne : le journal
   * est la persistance ET le verrou d'idempotence de la route.
   */
  codeFondatrice: { code: string; creeLe: string } | null;
  /** Idem pour la colonne `en_charge` (migration 20260826). */
  enChargeAbsent: boolean;
  /** D'où vient la commande (cockpit, migration 20260917) ; `absent` = colonne pas encore là. */
  origine: { valeur: Origine | null; absent: boolean };
  /**
   * T-113 : archiver, récupérer, supprimer. `absent` = la migration 20260914
   * n'est pas passée, les deux boutons le disent au lieu d'échouer.
   * `suppression` est le verdict calculé côté serveur (archive.ts).
   */
  archive: { le: string | null; absent: boolean; suppression: VerdictSuppression };
  /**
   * T-203 (01/12) : la date où les photos d'un dossier LIVRÉ ont été effacées
   * (90 jours après la livraison, `retentionLivres.ts`). Posée, la fiche
   * montre une ligne au lieu de vignettes cassées. `null` aussi tant que la
   * migration 20261024 n'est pas passée (lue par `select("*")`).
   */
  photosSupprimeesLe: string | null;
  client: ClientVue;
  actions: ActionVue[];
};

/**
 * Les colonnes de la vue tableau, et les groupes de la vue liste quand on
 * regroupe par étape.
 *
 * Calculées côté serveur pour la même raison que les actions : les libellés
 * vivent dans transitions.ts, qui importe la grille de prix. Recopier neuf
 * chaînes dans le composant client aurait été plus court et aurait créé une
 * seconde vérité à maintenir.
 */
export type ColonneVue = { etat: Etat; etape: string; titre: string };

/**
 * Une ligne du fil d'activité de l'atelier.
 *
 * Le journal d'un dossier répond à « qu'est-il arrivé à CELUI-LÀ ». Celui-ci
 * répond à l'autre question, celle qu'on se pose le soir : « qu'est-ce qu'on
 * a fait aujourd'hui, et qu'est-ce qui est parti ».
 */
export type ActiviteVue = {
  id: string;
  token: string;
  titre: string | null;
  createdAt: string;
  recit: Recit;
};

/**
 * Une ligne de la boîte du jour (« Depuis hier », 11/09/2026).
 *
 * Ce qui est ENTRÉ dans l'atelier depuis hier, une ligne par dossier, avec le
 * geste que ça nous demande. La règle est dans lib/atelier/arrivees.ts ; ici,
 * ce que l'écran affiche, prêt à lire. `camp` et `geste` sont ceux de la
 * ligne elle-même (même calcul), recopiés pour que la boîte n'ait pas à
 * retrouver sa ligne dans la liste.
 */
export type ArriveeVue = {
  token: string;
  titre: string | null;
  prenom: string | null;
  nbPhotos: number;
  motif: MotifArrivee;
  /** « a payé 47 € ». Se lit après le prénom. */
  quoi: string;
  /** ISO. */
  quand: string;
  camp: Camp;
  geste: string;
  /** La promesse qui court, s'il y en a une : « Couverture sous 48 h ». */
  promesse: string | null;
};

/**
 * Le marqueur de lecture, réduit à ce que la barre affiche.
 *
 * Les quatre compteurs du flux (arrivées du jour, de la semaine, dépôts non
 * terminés, frise de quatorze jours) ont cédé la place à la boîte du jour le
 * 11/09/2026 : trois définitions de « nouveau » côte à côte ne se lisaient
 * pas. Le calcul est en archive (archive/admin-flux-2026-09).
 */
export type FluxVue = {
  /** Jamais ouverts par la personne connectée. */
  nouveaux: number;
  /**
   * `true` quand la table `dossiers_vus` n'a pas encore été créée : la marque
   * « nouveau » retombe alors sur « arrivé depuis moins de 24 h ». Affiché,
   * jamais tu : une divergence silencieuse entre deux définitions de
   * « nouveau » est exactement ce qui se paie six mois plus tard.
   */
  marqueurAbsent: boolean;
};

export type VueListe = {
  lignes: LigneDossier[];
  compteurs: Record<Pile, number>;
  fetchedAt: string;
  /** Prénom de la personne connectée — affiché, et écrit dans le journal. */
  qui: string;
  /** Sa CLÉ de compte ('mathias'), pour comparer à `LigneDossier.enCharge`. */
  quiCle: string;
  colonnes: ColonneVue[];
  activite: ActiviteVue[];
  /** La boîte du jour, déjà dans l'ordre de lecture. */
  arrivees: ArriveeVue[];
  /** Le début de « depuis hier » (ISO), pour le dire à l'écran. */
  fenetre: { depuis: string };
  flux: FluxVue;
  /**
   * `true` quand la migration 20260826 n'est pas passée : le sélecteur de la
   * personne en charge disparaît au lieu de tomber en panne. Affiché, jamais
   * tu — cf. `notesIndisponibles`.
   */
  enChargeAbsent: boolean;
  /** Idem pour `archive_le` (migration 20260914) : le filtre « Archivés » disparaît. */
  archiveAbsent: boolean;
  /** Mode démonstration : les actions ne partent jamais en base. */
  demo?: boolean;
};
