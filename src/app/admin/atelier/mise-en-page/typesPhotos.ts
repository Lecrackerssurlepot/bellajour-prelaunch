/**
 * Forme de la réponse de GET /api/admin/atelier/mise-en-page/photos.
 *
 * Partagé client/serveur : AUCUN import ici, ni serveur ni navigateur.
 *
 * `l` et `h` sont les dimensions DROITES, orientation EXIF appliquée
 * (src/lib/atelier/metadonnees.ts, `dimensionsDroites`). Le fichier servi par
 * `url`, lui, peut encore porter un tag Orientation : un original envoyé tel
 * quel (HEIC, décodage impossible, réduction inutile) garde son EXIF intact.
 */
export type PhotoDossierMep = {
  id: string;
  /** `nom_origine`, null après la rétention d'un dossier livré. */
  nom: string | null;
  taille: number | null;
  l: number | null;
  h: number | null;
  priseLe: string | null;
  appareil: string | null;
  lieuVille: string | null;
  lieuPays: string | null;
  /** GPS de la prise de vue (09/11 : le lieu détaillé des textes) ; null sans GPS. */
  gpsLat: number | null;
  gpsLon: number | null;
  empreinte: string | null;
  /** URL signée de l'original, `ttl` secondes ; null si la signature a échoué. */
  url: string | null;
  /** URL signée de la vignette 320 px ; null si elle n'existe pas. */
  urlVignette: string | null;
};

export type ReponsePhotosMep = {
  ok: true;
  token: string;
  titre: string | null;
  prenom: string | null;
  etat: string;
  /** Le nombre de pages payé (gelé, D20) ; null s'il n'est pas connu. */
  nbPages: number | null;
  /** 18/11 (page Analyse) : l'occasion et l'histoire du questionnaire (écrans 1 et 2), lues seulement ; absentes d'une ancienne route. */
  occasion?: string | null;
  histoire?: string | null;
  /** C22 : le modèle de couverture choisi à la commande (`numeros.modele_couverture`), tel que la route le rend ; null sans choix ; absent d'une ancienne route. */
  modeleCouverture?: string | null;
  /**
   * Le pelliculage choisi par le client (`numeros.finition`, migration 20260911) : il fixe le papier intérieur, donc le dos
   * de la couverture. `null` = jamais choisi, ou colonne absente (repli 42703) : on ne devine rien ici, le défaut brillant
   * est l'affaire de la commande, pas de cette lecture.
   */
  finition: "gloss" | "matte" | null;
  ttl: number;
  photos: PhotoDossierMep[];
};

/* ─────────────── les photos d'une ÉDITION collective (étape 0 bis) ─────────────── */

/**
 * Forme de la réponse de GET /api/admin/collectif/editions/[id]/mise-en-page/photos.
 * Les photos appartiennent à l'ÉDITION, pas à un magazine (aucune colonne
 * `magazine_id`) : la liste des magazines vient à côté, pour choisir lequel
 * composer. Seules les photos arrivées et hors corbeille y sont.
 */
export type DepotMep = "lien" | "responsable" | "atelier";

export type PhotoEditionMep = {
  id: string;
  /** `nom_origine`, null après la rétention. */
  nom: string | null;
  /** Dimensions DROITES (orientation EXIF appliquée), comme côté particuliers. */
  largeur: number | null;
  hauteur: number | null;
  /** Heure LOCALE de l'appareil, sans fuseau : ne pas convertir. */
  priseLe: string | null;
  /** « Lisbonne, Portugal », « Portugal » sans la ville, null sans lieu. */
  lieu: string | null;
  /** 09/11 : la ville et le pays séparés (les séjours), le GPS (le lieu détaillé des textes). */
  lieuVille: string | null;
  lieuPays: string | null;
  gpsLat: number | null;
  gpsLon: number | null;
  /** Le nom de la personne, écrit comme l'espace Photos l'écrit (même graphie). */
  personne: string;
  /** Le NOM du lien de groupe par lequel la photo est arrivée (« Bateau 3 », « Lien général ») ; null pour le responsable et l'atelier. */
  lien: string | null;
  /** Par où elle est arrivée : un lien (général compris), le responsable, l'atelier. */
  depot: DepotMep;
  /** Le cœur du responsable (« Ma sélection »). */
  preselection: boolean;
  /** « À ne pas publier » : l'éditeur la masque par défaut. */
  signalee: boolean;
  /** URL signée de la vignette 320 px (adresse stable à l'heure) ; null sans vignette ou si la signature échoue. */
  vignette: string | null;
  /** URL signée de la version moyenne ; null pour une photo d'avant, sans la migration, ou si la signature échoue. */
  moyenne: string | null;
  /** URL signée de l'original ; null si la signature échoue. */
  original: string | null;
};

export type EditionMep = {
  id: string;
  organisation: string;
  evenement: string;
  /** L'état EFFECTIF (clôture passée = composition), jamais l'état stocké. */
  etat: string;
  /** Vrai tant que l'état effectif est `preparation` : l'éditeur avertit, sans bloquer. */
  collecteOuverte: boolean;
  archive: boolean;
  /** 08/12 (réglages du projet, lot 1) : la pagination prévue au devis ; null sans saisie ; absente d'une ancienne route. */
  pagesPrevues?: number | null;
};

export type MagazineEditionMep = { id: string; rang: number; nom: string };

export type ReponsePhotosEditionMep = {
  edition: EditionMep;
  magazines: MagazineEditionMep[];
  photos: PhotoEditionMep[];
  /** 04/12 (D36) : les goûts du client, normalisés par la route (`lireGouts`) ; à relire côté écran (jamais crus) ; null si illisibles ou
   *  colonne absente ; absent d'une ancienne route. */
  gouts?: unknown;
  /** 04/12 : vrai quand la colonne `gouts` manque (migration 20261201 non appliquée). */
  goutsAbsents?: boolean;
};
