/**
 * LA BIBLIOTHÈQUE DE GABARITS (01/12/2026, fiche C23) : la forme des DONNÉES. Une entrée = un gabarit en mm (repère page droite pour une
 * page, repère planche pour une double), tiré de notre relevé des épingles Pinterest validées (`design-explorations/gabarits-pinterest-
 * 2026-11-23/`, jamais une image) ou des ossatures du maquettiste (`design-explorations/madere-2026-12-01/gabarits-manquants/`).
 * Le fichier `donnees.ts` est GÉNÉRÉ par `scripts/gabarits-pinterest-vers-moteur.ts` : jamais édité à la main.
 * Les ids sont stables : `PB1-<famille>-<empreinte de la clé de type>` (une tête de type), `…~<code>` (une variante du type) ;
 * `OS1-<ossature>[-<n photos>][.h]`. Changer l'encodage = `PB2` / `OS2`, jamais une retouche.
 */

/** La forme d'un texte (GRILLE-DE-LECTURE.md), devenue un rôle de cadre et un corps. Tout texte d'un gabarit est FACULTATIF (D2 : un cadre
 *  de texte vide n'est jamais exporté). */
export const FORMES_TEXTE = ["titre-geant", "titre", "chapeau", "legende", "citation", "colonne", "numero"] as const;
export type FormeTexte = (typeof FORMES_TEXTE)[number];
/** Le rôle d'une photo dans le gabarit : la principale (le plus grand cadre), un accompagnement, un détail (petit cadre). */
export type RolePhotoBib = "principale" | "accompagnement" | "detail";
/** Le fond d'une page : un RÔLE, jamais une teinte (STRATEGIE.md §2 d). Le gabarit fonctionne AVEC et SANS. */
export const FONDS_BIB = ["aucun", "aplat-photo", "aplat-contraste"] as const;
export type FondBib = (typeof FONDS_BIB)[number];
export type FamilleBib = "demi-page" | "pli" | "page" | "ossature";

export type CadreBib = {
  r: "photo" | "titre" | "texte" | "legende";
  x: number; y: number; l: number; h: number;
  /** Photo : la plage de proportions (largeur / hauteur) acceptée. */
  rapport?: [number, number];
  role?: RolePhotoBib;
  forme?: FormeTexte;
  rotation?: number; bord?: number; rayon?: number; ombre?: true;
  /** 01/12 après-midi : un texte posé SUR une photo (plus de 30 % de son aire). La pose ne l'y garde que sur des cases froides de la carte de chaleur,
   *  sinon il glisse vers la zone calme la plus proche, sinon il n'est pas posé (`texteSurZoneCalme`, `compositeur/choixGabarit.ts` (CG-14)). */
  sur?: "photo";
  /** 01/12 après-midi : un texte VERTICAL ; `x, y, l, h` sont son EMPREINTE (haute et étroite) ; le sens de lecture : −90 de bas en haut, 90 de haut
   *  en bas. Devenu un cadre tourné du moteur (`rotation`, dimensions échangées) par `cadreDe` (bibliotheque/index.ts). */
  vertical?: 90 | -90;
};
export type EntreeBib = {
  id: string;
  /** L'id de la TÊTE du type (lui-même pour une tête). */
  type: string;
  nom: string;
  portee: "page" | "double";
  famille: FamilleBib;
  /** La clé de `typeDeGabarit` de la géométrie entrée. */
  cle: string;
  cadres: CadreBib[];
  /** Aplats partiels relevés (posés seulement AVEC fond). */
  aplats?: { x: number; y: number; l: number; h: number }[];
  fond: { gauche?: FondBib; droite?: FondBib };
  ton: string[];
  forme: string[];
  /** Les codes relevés (V123#0, OS-P01) qui donnent cette géométrie. */
  sources: string[];
  reproductible: "oui" | "partiel";
  /** Ce qui n'est PAS repris (effet hors de portée de l'export fidèle, D28). */
  effetsRetires?: string[];
};
