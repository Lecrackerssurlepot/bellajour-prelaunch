/**
 * LA POSE (C20, 18/11/2026) : portage FIDÈLE du poseur du banc (`design-explorations/tunnel-2026-11-17/compositeur/poser/pose.ts`,
 * passe 10), règle pour règle et dans le même ordre ; seuls changent l'accès au moteur (import au lieu d'un chargement par chemin),
 * l'horloge (passée par l'appelant) et la trace de débogage (retirée). Les règles sont dans `REGLES-POSE.md` du banc et rangées dans
 * `docs/moteur/couches/C20-compositeur.md`.
 *
 * LA POSE : une trame (toutes les décisions d'un magazine) devient un premier jet que l'éditeur ouvre tel quel.
 *
 * Le poseur ne décide RIEN de ce que la trame a décidé (photos, rôles, textes, couleurs, ordre) : il choisit le GABARIT et le
 * RECADRAGE avec le moteur de l'éditeur (`gabaritsClasses`, `noterGabarit`, `recadrageParContenu`, `partDansLePli`, `cadrer`),
 * corrigé par la trame (héros au plus grand cadre, poids, rôles `pleine` et `double`, textes, aplats, répétition).
 * Chaque règle porte son identifiant P-xx (REGLES-POSE.md) ; chaque écart à la trame est écrit dans pose.json.
 */

import { TEMPLATES_DESSINES, TEMPLATE_LIBRE, cadresDe as cadresDeDisposition, decorDe, templateParId, versGabarit, versPlanche } from "../magazine";
import { orientationDe } from "../types";
import type { Disposition, Magazine, Planche, PhotoRef, TexteCadre, Affectation } from "../magazine";
import type { Template, Cadre, RoleCadre } from "../types";
import { cadrer, recadrageParContenu, type Recadrage } from "../recadrage";
import { CADRE_GOUTTIERE_MM, COUVERTURE_CEDEE_MAX, LUE_ENTAMEE_TOLERANCE, POIDS_AVEUGLE_REPARABLE, POIDS_SERRE, PROTEGE_TOLERANCE, cadreSouple, estAveugle, estSerre, partRetiree, recadrageSujetLu, retraitMaxSansSujet, sujetConnu, visageAvecCrane, zoneLueEntamee, zoneTient, zoomMiseEnAvant, type VoisinCadre } from "./recadrageV2";
/** CG-30 (réglage `place`) : les meilleures pages de l'éditeur prises de chaque côté quand un paysage large cherche une page à deux photos. */
const PAGES_PAR_COTE_PLACE = 4;
/** v2.1 : le coût du zoom (P-14) n'empêche pas à lui seul un resserrement proposé (N-58). */
const R2_ZOOM = 0.8;
/** v2.1 (M-07 dure) : la part imprimée sous laquelle une page sans texte écrit est presque vide (`PAGE_PRESQUE_VIDE` du contrôle). */
const PAGE_PRESQUE_VIDE_POSE = 0.3;
import {
  GABARITS_COUVERTURE, GABARIT_COUVERTURE_DEFAUT, PROPOSITIONS_COUVERTURE_MAX, cadresPhotoCouverture, cadresTexteCouverture, gabaritCouverture, titreSurLeSujet,
  type Couverture, type CadreCouverture, type GabaritCouverture,
} from "../couverture";
import { MARGES as MARGES_PAGE, PAGE_L, type Rect } from "../geometrie";
import { largeurEmPolice, roleDeTeinte, styleValide, texteSousStyle, texteStyle, type StyleMagazine } from "../style";
import { ROLES_COULEUR, contraste } from "../nuancier";
import { gabaritsClasses, noterGabarit, partDansLePli, perteCadre } from "../editeur/operations";
import { PENALITE_PLI, POIDS_GRANDE_COUPE, SEUIL_DPI, TAILLE_DEFAUT } from "../editeur/outils";
import { REGLAGES_MAGAZINE_AZ, REGLAGES_PLACE, REGLAGES_POSE, REGLAGES_V2 } from "./reglagesCompositeur";
import { typeDeGabarit } from "../typesGabarits";
import { REGLAGES_GEOMETRIE } from "./reglagesCompositeur";
import { alignementsTenus, ancrer, bandePied, bandesResiduelles, cadresChanges, cotesPourLaPhoto, croissanceVisee, deplacerGouttiere, perteRapport, recentrer, type Cote } from "./geometrie";
import { agrandirSansDeformer, aireMinCadre, bandesVides, type BandeVide, cadreCouche, cadreDansLaBande, cadreDetail, cadreTropPetit, enPied, enPiedCoupe, pageDuCadre, paysageEnDetail, zoneUtile } from "./place";
import { ImpasseComposition } from "./trame";
import { MELANGE_NIVEAUX, REGLAGES_ACCORDS, coutEmplacement, coutTable, type TagsAccord, type TypeMagazine } from "./accords";
import { REGLAGES_BLANC, REGLAGES_CHOIX, REGLAGES_GOUT, aContreSens, blancMort, goutAllume, enMotsSimples, etatVisage, margesConstantes, sujetCache, texteSurZoneCalme, zonePerdueDe } from "./choixGabarit";
import { empreinteCadre, idRegle } from "../reglagesGabarit";
import { etiquettesDe } from "../etiquettes";
import { signatureHorsProposition } from "../signatures";
import { bibliothequePour, entreeBibliotheque, estIdBibliotheque, photosVontAuGabarit } from "../bibliotheque";
import type { Luminance } from "./types";
import { MOT_ROLE_FOND, roleDeFond, type AccordDuMagazine } from "./budgetCouleur";
import { ECHELLE_COUT, coutDePassage, coutLocal, couleurApres, type EtatCouleur, type InfoPassage } from "./faisceau";
import { REGLAGES_FAISCEAU_POSE } from "./reglagesCompositeur";

/** Le moteur de l'éditeur, par ses modules purs (le poseur du banc les recevait par chemin ; ici par import, rien n'est copié). */
const MOTEUR = {
  mag: { TEMPLATES_DESSINES, TEMPLATE_LIBRE, decorDe, versGabarit, versPlanche },
  ops: { gabaritsClasses, noterGabarit, partDansLePli, perteCadre },
  rec: { cadrer, recadrageParContenu },
  couv: { GABARITS_COUVERTURE, GABARIT_COUVERTURE_DEFAUT, cadresPhotoCouverture, cadresTexteCouverture, gabaritCouverture, titreSurLeSujet },
  style: { largeurEmPolice, roleDeTeinte, styleValide, texteSousStyle, texteStyle },
  nuancier: { ROLES_COULEUR, contraste },
  outils: { PENALITE_PLI, POIDS_GRANDE_COUPE, SEUIL_DPI, TAILLE_DEFAUT },
};
type Moteur = typeof MOTEUR;

/* ─────────────────────────── La trame (CONTRAT-TRAME.md) ─────────────────────────── */

/** Fusion du 03/12 (C27) : un gabarit que le compositeur ne pose JAMAIS de lui-même (les doubles style, « jamais proposées d'office ») :
 *  ni candidat d'une double, ni base d'un aplat (P-17). L'atelier les pose à la main. */
export const horsCompositeur = (t: Template): boolean => t.origine === "style";

export type Boite = [number, number, number, number];
export type PhotoTrame = {
  fichier: string; l: number; h: number; visages?: Boite[] | null; zone?: Boite | null; date?: string | null; corps?: Boite[] | null; personnes?: number; teinte?: string | null; teinteProfonde?: string | null;
  /** 03/12 nuit (CG-75, réglage `couleurUnique` seulement) : la palette de la photo, pour qu'un fond ne touche pas un ciel de même teinte. */
  palette?: readonly string[];
  /** M-31 (v2.1) : les côtés qu'aucun recadrage n'entame (des personnes peut-être au bord, non détectées). Absent = rien de plus que les visages. */
  proteges?: { gauche: boolean; droite: boolean; haut: boolean; bas: boolean };
  /** 01/12 (CG-07) : la carte de chaleur 16 × 16 (256 chiffres de 0 à 9) : une photo posée dessus ne tombe que sur ses cases froides. */
  chaleur?: string | null;
  /** 02/12 (CG-28 a, v2.1) : la zone importante LUE par l'éditeur (visages + saillance), quand `zone` est celle de la chaleur : le haut du
   *  sujet qu'elle garde (une tête, un sommet) ne se coupe pas au placement du recadrage. Absent = rien de plus. */
  zoneLue?: Boite;
  /** 02/12 (CG-28, seconde passe) : la lecture dit un paysage en plan large, sans personne : aucun sujet qu'un recadrage couperait (le
   *  cadre grandit encore s'il le peut, mais la coupe n'est pas une faute). Absent = non. */
  vueLarge?: true;
  /** 02/12 (CG-28, seconde passe) : `zone` vient de la seule carte de chaleur (aucune zone lue) : elle ne dit pas où est le sujet. */
  zoneDeChaleur?: true;
  /** 02/12 soir (CG-30, réglage `place`) : un paysage ou un lieu en plan large (lecture) : jamais dans le plus petit cadre. Absent = non. */
  large?: true;
  /** 02/12 soir (CG-30, réglage `place`) : la lecture dit cette photo DÉTAIL (objet ou plat serré, rôle détail, document) : elle accepte le
   *  plus petit cadre. Absent = non. */
  detailOk?: true;
  /** 03/12 nuit (CG-102, CG-103, réglage `coupesSures`) : les boîtes « à garder » lues (fractions) et leur rang. Absent = pas lues. */
  garder?: { boite: Boite; rang: "principal" | "secondaire" }[];
  /** 03/12 nuit (CG-104) : les défauts que la lecture dit enlevables par recadrage, et leur boîte. Absent = aucun. */
  defautsEnlevables?: { type: string; boite: Boite }[];
  /** 03/12 nuit (CG-104) : le recadrage proposé par le regard fin (une boîte en fractions). Absent = aucun. */
  recadragePropose?: Boite;
};
export type RolePhoto = "pleine" | "double" | "heros" | "satellite" | "detail" | "vue_ensemble";
export type PhotoPlanche = { id: string; role: RolePhoto | string; poids?: number | null; fond_perdu?: boolean };
export type RoleTexte = "titre" | "texte" | "legende";
export type TexteTrame = { role: RoleTexte | string; contenu: string; lie_a?: string | null; source?: string; raison?: string; couleur?: string; facultatif?: boolean };
export type CoteTrame = { photos?: PhotoPlanche[]; textes?: TexteTrame[] };
export type CouleurTrame = { role: string; raison?: string } | string | null;
export type PlancheTrame = {
  n: number; type: "page1" | "double" | "pages" | "derniere" | string; moment?: string; idee?: string; raison?: string; densite?: number;
  rupture?: unknown; repetition_voulue?: boolean; couleur?: CouleurTrame; photos?: PhotoPlanche[]; textes?: TexteTrame[];
  gauche?: CoteTrame | null; droite?: CoteTrame | null;
  /** compositeur du 17/11 : le fond de couleur de la planche (lot G), un rôle du nuancier par côté. */
  fond?: { gauche?: string; droite?: string } | null;
  gabarit?: string | null; respiration?: boolean; serie?: boolean;
  /** compositeur (18/11) : ce que la trame sait de la planche, pour le contrôle et l'écran. */
  chapitre?: number; classe?: string; perdu?: boolean; regles?: string[];
};
export type CouvertureTrame = { type: string; premiere: string[]; quatrieme?: string[]; gabarits?: string[]; titre?: string | null; sous_titre?: string | null; raison?: string;
  /** 03/12 (CG-44, réglage `couvertures`) : une grille de quatre VOULUE au dos : ses petites photos sans personne ne sont pas des timbres
   *  (P2-07 vise une photo seule réduite). Absent = P2-07 comme avant. */
  grilleVoulue?: true };
export type Trame = {
  lot: string; taille: string; titre: string; profil?: string; pages?: number; sobre?: boolean;
  photos: Record<string, PhotoTrame>;
  planches: PlancheTrame[];
  couvertures?: CouvertureTrame[];
  style?: { paire: string; couleurs: Record<string, string>; raison?: string } | null;
  tri?: { choisies?: string[]; ecartees?: ({ id: string; raison?: string } | string)[]; reserve?: string[]; visees?: number | null } | null;
  /** v2.1 (M-29) : le recadrage par CE QU'ON COUPE. Présent = la règle « plus de 45 % » d'une 21:9 est remplacée par « la zone importante
   *  (avec son air) tient dans le cadre » ; `toutLeCadre` : les photos dont tout le cadre compte (15 % au plus retirés) ; `mode` : prudent,
   *  normal ou franc (le resserrement qui met en avant). Absent = la pose d'avant, à l'identique. */
  recadrage?: { mode: "prudent" | "normal" | "franc"; toutLeCadre: string[]; air?: Record<string, Boite> } | null;
  /** 01/12 : la revue du DA, chacun derrière son réglage ; absent = la pose d'avant, à l'identique. `vignetteDure` (DA-13) : aucune photo
   *  sous 35 cm² ; `bandesVraies` (DA-14) : aucun cadre de texte hors photo laissé vide. */
  revue?: { vignetteDure?: boolean; bandesVraies?: boolean };
  /** 01/12 (C23) : LE CHOIX DU GABARIT en liste ordonnée (`choixGabarit.ts`, CG-01 à CG-13), la bibliothèque proposée, le niveau graphique
   *  au plus ; `notes` : la note S-001 de chaque photo (CG-08). Absent = la pose d'avant, à l'identique. */
  choix?: { niveau: 1 | 2 | 3; notes: Record<string, number>; /** 03/12 : les règles de goût allumées (`REGLES_GOUT`) */ gout?: string[] };
  /** 02/12 soir (CG-29 à CG-32, `place.ts`) : LA PLACE des photos, avec le recadrage v2.1 seulement. Absent = la pose d'avant, à l'identique. */
  place?: boolean;
  /** 03/12 soir (CG-64, v3 du magazine de A à Z) : jamais la même FAMILLE DE TYPES de pages (`typeDeGabarit` de chaque page, une pleine
   *  page comprise) deux fois dans une fenêtre de `FENETRE_VARIETE` planches ; relâchable comme la répétition. Absent = la pose d'avant. */
  rythme?: boolean;
  /** 03/12 nuit (CG-71, réglage `doubleEntiere`) : une planche « pages » est aussi posée en double entière, la meilleure reste. */
  doubleEntiere?: boolean;
  /** 03/12 nuit (CG-102 à CG-104, réglage `coupesSures`) : la pose lit les boîtes à garder, les défauts enlevables et le recadrage proposé. */
  coupesSures?: boolean;
  /** 03/12 nuit (CG-108, réglage `agrandirAvantFond`) : une page peu remplie fait grandir ses photos avant de recevoir un fond. */
  agrandirAvantFond?: boolean;
  /** 03/12 nuit (CG-115, réglage `formeAvantFond`) : une photo seule et couchée d'une page peu remplie, qu'agrandir dans les marges n'a pas
   *  sauvée, passe en bandeau à fond perdu (toute la largeur de sa page) avant tout fond. */
  formeAvantFond?: boolean;
  /** 03/12 nuit (CG-72, réglage `heros`) : les formes qui tiennent les rôles passent devant ; « dernier recours » dit seulement s'il a joué. */
  heros?: boolean;
  /** 06/12 (CG-132 à CG-136, réglage `faisceau`) : la pose garde B suites et essaie K formes par planche (`poserEnFaisceau`). Absent = le glouton. */
  faisceau?: { K: number; B: number };
  /** 06/12 (CG-137 à CG-139, réglage `reparationLocale`, avec `faisceau`) : la réparation locale remplace CG-27, CG-36, CG-35 et CG-115. */
  reparationLocale?: true;
  /** 03/12 nuit (CG-73 à CG-77, réglage `couleurUnique`) : les fonds de la pose sont des RÔLES de l'accord retenu ; `budget` : le budget
   *  de couleur tranche ensuite (CG-26 décrit sans poser). */
  couleurUnique?: { budget: boolean };
  /** 02/12 nuit (CG-33 à CG-36, `geometrie.ts`) : LA GÉOMÉTRIE du maquettiste, avec la place seulement. Absent = la pose d'avant, à l'identique. */
  geometrie?: boolean;
  /** 03/12 (C25) : les ACCORDS photos ↔ gabarits, chacun présent seulement sous son réglage (`ReglagesV2.accords`). `table` (CG-22, CG-23) :
   *  le type du magazine et les tags de chaque photo ; `couleur` (CG-25, CG-26) : l'accord retenu, ses hexas, le fond clair permis ou non.
   *  Absent = la pose d'avant, à l'identique. */
  accords?: {
    table?: { type: TypeMagazine; tags: Record<string, TagsAccord> };
    couleur?: { id: string; nom: string; clair: string; profond: string; fondClair: boolean };
  };
};

/* Les réglages du poseur (REGLES-POSE.md) vivent dans `reglagesCompositeur.ts` (`REGLAGES_POSE`), mêmes noms, mêmes valeurs. */

const POIDS_DEFAUT: Record<string, number> = { pleine: 1, double: 1, heros: 1, vue_ensemble: 0.7, satellite: 0.35, detail: 0.2 };
const TAILLES: Record<RoleTexte, { taille: number; gras: boolean }> = { titre: { taille: 30, gras: true }, texte: { taille: 9, gras: false }, legende: { taille: 8, gras: false } };

/* ─────────────────────────── Ce que la pose rend ─────────────────────────── */

export type Cible = "double" | "gauche" | "droite";
export type BilanPhoto = {
  id: string; role: string; poids: number; cadre: { x: number; y: number; l: number; h: number; aire_rel: number };
  recadrage: Recadrage; recadrage_editeur: Recadrage; coupe: { haut: number; bas: number; gauche: number; droite: number; part: number };
  zone_perdue: number; zone_cachee: number; visages: number; visages_coupes: number; visages_au_bord: number; visages_hors_secondaires: number; visages_hors: number; visages_pli: number; visages_sous_texte: number; visages_sous_photo: number; corps_pli: number; dpi: number;
  /** M-31 (v2.1) : personnes coupées par ce recadrage (un corps détecté coupé en largeur, ou un côté protégé entamé). */
  personnes_coupees: number;
  /** 03/12 nuit (CG-102 à CG-104, réglage `coupesSures` seulement) : boîtes « principal » coupées, demi-objets au bord, défauts enlevables
   *  restés visibles. Absents sans le réglage. */
  garder_coupes?: number; demi_objets?: number; defauts_visibles?: number;
  /** 01/12 (CG-07) : une photo posée par-dessus cache son sujet (case chaude, zone, visage, ou carte absente) : la raison. Absent = rien de caché. */
  sujet_cache?: string;
  /** 02/12 (CG-28) : ce recadrage retire plus que `retraitMaxSansSujet` d'une photo dont aucun visage ne dit où est le sujet. Absent = non. */
  recadrage_aveugle?: 1;
  /** 02/12 (CG-28 b, seconde passe) : recadrage serré sans faute (plus que `retraitMaxSansSujet`, sujet touché) : le cadre grandit s'il le peut. */
  recadrage_serre?: 1;
  /** 02/12 (CG-28 b, c) : le cadre a été déformé (grandi, rétréci) ou échangé pour garder le sujet : ce qui a été fait. */
  cadre_souple?: string;
  /** 02/12 soir (CG-29) : une photo en pied posée dans un cadre couché qui la coupe (aucune forme, aucun échange ne l'a sauvée). Absent = non. */
  en_pied_coupe?: 1;
  /** 02/12 soir (CG-30) : un paysage en plan large resté dans un cadre détail. Absent = non. */
  paysage_en_detail?: 1;
  /** 02/12 soir (CG-31) : un cadre resté sous la surface minimale. Absent = non. */
  cadre_petit?: 1;
  /** 02/12 soir (CG-29 à CG-32) : ce que la place a fait du cadre (échangé, agrandi, grandi dans la bande vide). Absent = rien. */
  place?: string;
};
export type BilanTexte = { role: string; contenu: string; lie_a: string | null; place: "gabarit" | "ajoute-vide" | "ajoute-sur-photo" | "sans-cadre"; cadre?: Rect; couleur?: string; sur_photo?: string; zone_sous_texte?: number };
export type Ecarte = { id: string; rang: number; raison: string };
export type PosePartie = {
  cible: Cible; gabarit: string; nom: string; origine: string; mode: "gabarit" | "retouche" | "sur-aplat"; aplat_de?: string; forme?: "deux pages";
  pages_imprimees?: { page: string; part: number }[];
  rang_editeur: number; note_editeur: number; score: number; candidats: number;
  photos: BilanPhoto[]; textes: BilanTexte[]; couleur: { demandee: string | null; posee: string | null; comment: string };
  ecartes: Ecarte[]; ecarts: string[];
  /** 01/12 (C23, sous `niveauGraphique`) : le gabarit retenu, son niveau, et les deux suivants avec la règle qui les a écartés, en mots simples. */
  choix?: { niveau: number; raison: string; suivants: { id: string; raison: string }[] };
  /** 02/12 nuit (CG-35, réglage `geometrie`) : la bande vide qu'aucun cadre n'a prise (avant le recentrage du bloc), par page : le compositeur
   *  y reprend une photo de la réserve. Absent = aucune. */
  bande_pied?: { page: "gauche" | "droite"; cote: "haut" | "bas"; h: number }[];
};
export type PosePlanche = { n: number; id: string; type: string; idee?: string; parties: PosePartie[]; ecarts: string[] };
export type PoseCouverture = {
  type: string; gabarit: string | null; proposes: string[]; refuses: { id: string; raison: string }[];
  photos: BilanPhoto[]; textes: { role: string; contenu: string }[]; titre_sur_le_sujet: number | null; ecarts: string[]; couverture: Couverture | null;
  /** C22 : la phrase qui dit pourquoi cette proposition a été reposée autrement (moins de photos en 4e, pour un gabarit neuf). */
  ajustee?: string;
};
/** BANC A/B (03/12) : une variante d'une double (mêmes photos, autre forme), avec ses étiquettes et ses fautes dures. */
export type VarianteDePlanche = {
  gabarit: string; nom: string; origine: string; forme: "gabarit" | "deux pages"; pages?: [string, string];
  niveau: 1 | 2 | 3; raisonsNiveau: string[]; reconnaissable: boolean; miroir: boolean;
  /** rang au classement de l'éditeur (0 = bibliothèque ou forme deux pages) */
  rangEditeur: number;
  /** la règle du choix qui l'écarterait dans la pose (CG-02, CG-03, CG-04, CG-08), ou null : admise */
  exclu: string | null;
  s1: number; score: number; fautesDures: string[]; raisons: string[];
  photos: BilanPhoto[]; textes: BilanTexte[]; disposition: Disposition | null; pagesPosees?: { gauche: Disposition; droite: Disposition };
  pagesImprimees: { page: string; part: number }[];
};
/** CG-26 : le fond de chaque double sous les accords de couleur (présent seulement sous ce réglage). */
export type FondAccord = { planche: number; cote: "gauche" | "droite" | null; sorte: "aucun" | "clair" | "profond" | "inversé" | "teinte de photo"; raison: string };
export type Resultat = { magazine: Magazine; photosTable: Record<string, string>; raisons: Record<string, string>; planches: PosePlanche[]; couvertures: PoseCouverture[]; ecarts: string[]; fondsAccord?: FondAccord[] };

/* ─────────────────────────── Outils ─────────────────────────── */

const aire = (r: Rect): number => Math.max(0, r.l) * Math.max(0, r.h);
const inter = (a: Rect, b: Rect): number => {
  const l = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return l > 0 && h > 0 ? l * h : 0;
};
const interRect = (a: Rect, b: Rect): Rect | null => {
  const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.l, b.x + b.l), y1 = Math.min(a.y + a.h, b.y + b.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, l: x1 - x0, h: y1 - y0 } : null;
};
const ecartRect = (a: Rect, b: Rect): number => {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.l, b.x + b.l));
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
  return Math.hypot(dx, dy);
};
const grossir = (r: Rect, m: number): Rect => ({ x: r.x - m, y: r.y - m, l: r.l + 2 * m, h: r.h + 2 * m });
const r2 = (v: number): number => Math.round(v * 100) / 100;
const r3 = (v: number): number => Math.round(v * 1000) / 1000;
const rect = (c: Rect): Rect => ({ x: r2(c.x), y: r2(c.y), l: r2(c.l), h: r2(c.h) });
const boiteEnRect = (b: Boite | null | undefined): Rect | null =>
  Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[2] > 0 && b[3] > 0 ? { x: b[0], y: b[1], l: b[2], h: b[3] } : null;

/** L'algorithme hongrois (affectation de coût minimal), matrice carrée n × n : rend pour chaque ligne sa colonne. */
export function hongrois(c: number[][]): number[] {
  const n = c.length;
  const INF = 1e18;
  const u = new Array(n + 1).fill(0), v = new Array(n + 1).fill(0), p = new Array(n + 1).fill(0), way = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(n + 1).fill(INF);
    const used = new Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = INF, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = c[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const res = new Array(n).fill(-1);
  for (let j = 1; j <= n; j++) if (p[j] > 0) res[p[j] - 1] = j;
  return res.map((j) => j - 1);
}

/** Règle DA 5 : le plus grand rectangle VIDE dans l'enveloppe des cadres photo d'une page (parts de la largeur et de la hauteur de page),
 *  sur une grille de 3 mm. Null si la page porte moins de deux cadres (une photo seule n'a pas de trou dans son enveloppe). */
/** 04/12 (temps de l'éditeur) : `trouEnveloppe` est pur et redemandé à l'identique à chaque essai de la retouche : sa réponse se garde
 *  (bornée, vidée pleine). Sortie identique à l'octet. */
const MEMO_TROU_MAX = 100000;
const memoTrou = new Map<string, { l: number; h: number } | null>();
export function trouEnveloppe(cadres: Rect[], page: Rect): { l: number; h: number } | null {
  const cle = `${cadres.map(cleRect).join(";")}|${cleRect(page)}`;
  if (memoTrou.has(cle)) { const d = memoTrou.get(cle)!; return d ? { ...d } : null; }
  const r = trouEnveloppeCalcule(cadres, page);
  if (memoTrou.size >= MEMO_TROU_MAX) memoTrou.clear();
  memoTrou.set(cle, r);
  return r ? { ...r } : null;
}
function trouEnveloppeCalcule(cadres: Rect[], page: Rect): { l: number; h: number } | null {
  const rs = cadres.map((c) => interRect(c, page)).filter((r): r is Rect => !!r && r.l > 1 && r.h > 1);
  if (rs.length < 2) return null;
  const x0 = Math.min(...rs.map((r) => r.x)), y0 = Math.min(...rs.map((r) => r.y));
  const x1 = Math.max(...rs.map((r) => r.x + r.l)), y1 = Math.max(...rs.map((r) => r.y + r.h));
  const P = 3, W = Math.max(1, Math.round((x1 - x0) / P)), H = Math.max(1, Math.round((y1 - y0) / P));
  const haut = new Array(W).fill(0);
  let best = { l: 0, h: 0, a: 0 };
  /* 04/12 (temps de l'éditeur) : les colonnes et les lignes que chaque cadre couvre, lues une fois (mêmes centres, mêmes comparaisons qu'avant :
     le résultat est le même, à l'octet) ; la grille ne refait plus le tour de tous les cadres pour chaque case */
  const plage = (n: number, c0: number, lo: number, hi: number): [number, number] => {
    let a = 0; while (a < n && !(c0 + (a + 0.5) * P >= lo)) a++;
    let b = n - 1; while (b >= a && !(c0 + (b + 0.5) * P <= hi)) b--;
    return [a, b];
  };
  const cols = rs.map((r) => plage(W, x0, r.x - 2, r.x + r.l + 2)), rows = rs.map((r) => plage(H, y0, r.y - 2, r.y + r.h + 2));
  const couvre = new Uint8Array(W);
  for (let j = 0; j < H; j++) {
    couvre.fill(0);
    for (let k = 0; k < rs.length; k++) if (j >= rows[k][0] && j <= rows[k][1]) for (let i = cols[k][0]; i <= cols[k][1]; i++) couvre[i] = 1;
    for (let i = 0; i < W; i++) haut[i] = couvre[i] ? 0 : haut[i] + 1;
    /* le plus grand rectangle sous l'histogramme */
    const pile: number[] = [];
    for (let i = 0; i <= W; i++) {
      const hgt = i === W ? 0 : haut[i];
      while (pile.length && haut[pile[pile.length - 1]] >= hgt) {
        const hh = haut[pile.pop()!];
        const ll = pile.length ? i - pile[pile.length - 1] - 1 : i;
        if (hh * ll > best.a) best = { l: ll, h: hh, a: hh * ll };
      }
      pile.push(i);
    }
  }
  return { l: (best.l * P) / page.l, h: (best.h * P) / page.h };
}

/* ─────────────────────────── Le poseur ─────────────────────────── */

type InfoPhoto = { id: string; ref: PhotoRef; visages: Rect[]; zone: Rect | null; px: { l: number; h: number }; corps: Rect[]; personnes: number; proteges: PhotoTrame["proteges"] | null; chaleur: string | null; zoneLue?: Rect | null; vueLarge?: boolean; lue: Rect | null;
  /** CG-29, CG-30 (réglage `place`) : en pied (verticale à personnes), paysage large, détail accepté. */
  enPied?: boolean; large?: boolean; detailOk?: boolean;
  /** CG-102 à CG-104 (réglage `coupesSures`) : les boîtes à garder, les défauts enlevables, le recadrage proposé (fractions). */
  garder?: { boite: Rect; rang: "principal" | "secondaire" }[]; defauts?: { type: string; boite: Rect }[]; propose?: Rect | null };
/** Ce qui entoure un cadre au recadrage : le pli, les textes posés, les photos posées PAR-DESSUS (calques suivants). */
type Ctx = { pli: boolean; textes: Rect[]; dessus?: Rect[] };
type TexteGabarit = { role: RoleTexte; rect: Rect; cadre: Cadre; index: number; surPhoto: boolean };
/** P2-01 : une forme « deux pages » : la page gauche et la page droite, deux gabarits de PAGE de l'éditeur. */
type DeuxPages = { gauche: Template; droite: Template; nPhotosG: number; nTextesG: number };
type InfoGabarit = {
  t: Template; cible: Cible; photos: Rect[]; aireRel: number[]; ordre: number[]; croisePli: boolean[]; seulSurPage: boolean[]; partPage: number[];
  textes: TexteGabarit[]; decorRoles: string[]; pages?: DeuxPages; rotation: boolean;
  /** 02/12 nuit (CG-33, réglage `geometrie`) : les cadres du gabarit d'origine quand la gouttière du héros s'est déplacée (les cadres de
   *  `photos` sont alors calés), et ce qui a été fait. Absent = le gabarit tel quel. */
  cale?: { de: Rect[]; dit: string };
};
type Partie = { n: number; index: number; cible: Cible; portee: "page" | "double"; photos: PhotoPlanche[]; textes: TexteTrame[]; couleur: string | null; repetitionVoulue: boolean; serie: boolean; force?: string | null; respiration?: boolean };
type Candidat = { g: InfoGabarit; rang: number; perm: number[]; note: number; s1: number; raisons: string[]; exclu: string | null; aplat: { role: string; base: Template } | null; pagesS1?: number };
/** Un cadre de texte ajouté par le poseur : `cadreG` est l'objet même de `disposition.cadres` (repère du gabarit) ; `cote` : la page qui le
 *  porte quand la planche est posée en deux pages. */
export type Ajoute = { rect: Rect; cadreG: Cadre; contenu: string; surPhoto: string | null; frame: Rect | null; bilan: BilanTexte; alternatives: { rect: Rect; photoId: string; frame: Rect; zoneSous: number }[]; cote?: "gauche" | "droite" };
type Alternative = { rect: Rect; surPhoto: number; zoneSous: number };
type Construit = {
  disposition: Disposition | null; pages?: { gauche: Disposition; droite: Disposition }; score: number; photos: BilanPhoto[]; textes: BilanTexte[];
  mode: PosePartie["mode"]; aplatDe?: string; ajoutes: Ajoute[]; ecarts: string[]; couverturePages: { page: string; part: number }[];
  /** 02/12 (CG-28 b) : pour chaque photo au recadrage aveugle, le cadre déformé qui la garde (repère planche), ou null s'il n'y en a pas. */
  souples?: Map<string, { rect: Rect; grandi: number; voisins: { id: string; rect: Rect }[] } | null>;
};

const PAGES: Record<"gauche" | "droite", Rect> = { gauche: { x: -3, y: -3, l: 213, h: 303 }, droite: { x: 210, y: -3, l: 213, h: 303 } };
const COUPES: Record<"gauche" | "droite", Rect> = { gauche: { x: 0, y: 0, l: 210, h: 297 }, droite: { x: 210, y: 0, l: 210, h: 297 } };
/** P-09 : la zone sûre d'un texte : 20 mm du pli, 15 mm des trois bords extérieurs (la règle des textes de couverture, `defautsGabarit`). */
const ZONES_UTILES: Record<"gauche" | "droite", Rect> = { gauche: { x: 15, y: 15, l: 175, h: 267 }, droite: { x: 230, y: 15, l: 175, h: 267 } };
const MM_PAR_PT = 25.4 / 72;
const pagesDe = (cible: Cible): ("gauche" | "droite")[] => (cible === "double" ? ["gauche", "droite"] : [cible]);
const roleTexte = (r: string): RoleTexte => (["titre", "texte", "legende"].includes(r) ? r : "texte") as RoleTexte;
const mots = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length;
/** P4-03 : une DATE (un jour de la semaine, un quantième et un mois, une heure, 12/05) ; un mois seul ou une année seule n'en est pas une. */
export const estDate = (s: string): boolean =>
  /\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/i.test(s)
  || /\b\d{1,2}(er)?\s+(janv|févr|fevr|mars|avr|mai|juin|juil|août|aout|sept|oct|nov|déc|dec)/i.test(s)
  || /\b\d{1,2}\s*h\s*\d{0,2}\b/i.test(s) || /\b\d{1,2}\/\d{1,2}\b/.test(s);
/** P4-03 : peut-il devenir un mot géant ? Seul un TITRE de la trame qui n'est pas une date (un lieu, les mots du client, un mois, une année). */
const geantPermis = (t: { role: string; contenu: string }): boolean => t.role === "titre" && !estDate(t.contenu);

/** 04/12 (temps de l'éditeur) : la mémoire des recadrages PARTAGÉE entre les poses d'une même composition. Chaque essai de la retouche
 *  (retour de sélection, reprise, forme avant fond, CG-120) repose le magazine entier ; le recadrage d'une photo dans un cadre ne dépend que
 *  de la photo telle que la pose la lit (sa signature), du cadre et de ce qui l'entoure (pli, textes, photos dessus) : il se lit ici au
 *  lieu de se recalculer. Sortie identique à l'octet (harnais). */
export type MemoPose = { signatures: Map<string, number>; recadrages: Map<string, { cout: number; bilan: ReturnType<Poseur["evaluer"]>["bilan"]; editeur: Recadrage }>;
  /** 06/12 (CG-132, CG-138) : les appels à `construire` de toutes les poses de la composition (le budget de calcul du faisceau et de la
   *  réparation se compte ici, jamais en millisecondes). N'entre jamais dans la sortie. */
  evaluations?: number };
export const memoPose = (): MemoPose => ({ signatures: new Map(), recadrages: new Map(), evaluations: 0 });
const cleRect = (r: Rect): string => `${r.x},${r.y},${r.l},${r.h}`;

/* CG-132 à CG-137 (06/12) : les formes de la pose en faisceau */
type Compteurs = { usages: Map<string, number[]>; usagesTypes: Map<string, number[]>; gaucheIci: { index: number; type: string } | null; reconnaissables: Map<string, number>; total: number };
/** ce qu'une planche posée a ajouté aux compteurs (rejoué sur un autre Poseur par la fenêtre réparée, CG-137) */
type DeltaCompteurs = { usages: [string, number[]][]; usagesTypes: [string, number[]][]; reconnaissables: [string, number][]; total: number; gaucheIci: { index: number; type: string } | null };
/** l'état d'une suite : ce que la planche suivante lit (compteurs, gabarits précédents, CG-19, couleur, la planche d'avant) */
type EtatPose = { compteurs: Compteurs; prec: { double: string | null; gauche: string | null; droite: string | null }; ouvertureForcee: boolean; couleur: EtatCouleur; derniere: InfoPassage | null };
/** une planche posée par une suite, avec ses coûts */
type PlancheFaite = { planche: Planche; pose: PosePlanche; eclairer: { planche: string; cible: Cible; a: Ajoute }[]; globaux: string[]; local: number; passage: number; fautes: number; delta: DeltaCompteurs; ouvertureForcee: boolean; info: InfoPassage };
type Noeud = { parent: Noeud | null; faite: PlancheFaite };
type Suite = { etat: EtatPose; cout: number; glouton: boolean; noeud: Noeud | null };
/** CG-137 : l'enregistrement brut d'une pose en faisceau (avant `finirLaPose`), à part de la sortie : la fenêtre réparée en reprend les
 *  planches hors fenêtre à l'octet. Gardé seulement sous `reparationLocale`. */
const ENREGISTREMENTS = new WeakMap<Resultat, { faites: PlancheFaite[]; cout: number }>();
/** CG-138 : le coût total d'une pose en faisceau (somme des coûts locaux et de passage), ou null sans enregistrement. */
export const coutDeLaPose = (r: Resultat): number | null => ENREGISTREMENTS.get(r)?.cout ?? null;

export class Poseur {
  private readonly M: Moteur;
  private readonly trame: Trame;
  private readonly infos = new Map<string, InfoPhoto>();
  private readonly usages = new Map<string, number[]>();
  /** CG-64 : où chaque famille de types de pages a été posée (sous `trame.rythme` seulement) */
  private readonly usagesTypes = new Map<string, number[]>();
  /** CG-64 : le type de la page gauche posée sur la planche en cours (une forme « pages » de la trame se pose en deux parties) */
  private gaucheIci: { index: number; type: string } | null = null;
  private readonly ecartsGlobaux: string[] = [];
  private readonly cacheGabarits = new Map<string, InfoGabarit>();
  private readonly style: StyleMagazine | null;
  private readonly aplatsParRole = new Map<string, Template>();
  private readonly lum: ReadonlyMap<string, Luminance>;
  private nbPlanches = 0;
  /** CG-11 (sous `niveauGraphique`) : les emplois des gabarits RECONNAISSABLES, par famille, et leur total. */
  private readonly usagesReconnaissables = new Map<string, number>();
  private totalReconnaissables = 0;
  /** L'horodatage du magazine (un module pur ne lit pas l'horloge). */
  private readonly quand: string;

  private readonly memo: MemoPose | null;
  /** la signature (numéro) de chaque photo dans `memo` : ce qui compte pour son recadrage */
  private readonly sigs = new Map<string, number>();

  /** 04/12 : la progression de la pose (planche en cours, nombre de planches) ; observe seulement, ne change rien au résultat. */
  private readonly surPlanche: ((double: number, doubles: number) => void) | null;

  constructor(trame: Trame, lum?: ReadonlyMap<string, Luminance>, quand = "2026-11-18T00:00:00.000Z", memo: MemoPose | null = null, surPlanche: ((double: number, doubles: number) => void) | null = null) {
    this.M = MOTEUR;
    this.surPlanche = surPlanche;
    this.memo = memo;
    this.quand = quand;
    this.trame = trame;
    this.lum = lum ?? new Map();
    for (const [id, p] of Object.entries(trame.photos ?? {})) {
      const visages = (p.visages ?? []).map(boiteEnRect).filter((r): r is Rect => !!r);
      let zone = boiteEnRect(p.zone ?? null);
      if (!zone && visages.length) {
        const x0 = Math.min(...visages.map((v) => v.x)), y0 = Math.min(...visages.map((v) => v.y));
        const x1 = Math.max(...visages.map((v) => v.x + v.l)), y1 = Math.max(...visages.map((v) => v.y + v.h));
        zone = { x: x0, y: y0, l: x1 - x0, h: y1 - y0 };
      }
      const ref: PhotoRef = { id, nom: p.fichier, l: p.l, h: p.h, date: p.date ?? null, ...(zone ? { zone } : {}) };
      const corps = (p.corps ?? []).map(boiteEnRect).filter((r): r is Rect => !!r);
      /* CG-28 (24-A, v2.1) : la boîte protégée d'un visage monte jusqu'au crâne (la zone et la référence gardent la boîte lue) */
      const protegees = trame.recadrage ? visages.map(visageAvecCrane) : visages;
      this.infos.set(id, { id, ref, visages: protegees, zone, px: { l: p.l, h: p.h }, corps, personnes: p.personnes ?? 0, proteges: p.proteges ?? null, chaleur: p.chaleur ?? null, zoneLue: boiteEnRect(p.zoneLue), vueLarge: !!p.vueLarge, lue: boiteEnRect(p.zoneLue) ?? (p.zoneDeChaleur ? null : zone),
        ...(trame.place && trame.recadrage ? { enPied: enPied({ l: p.l, h: p.h }, p.personnes ?? 0, visages.length), large: !!p.large || !!p.vueLarge, detailOk: !!p.detailOk } : {}),
        ...(trame.coupesSures ? {
          garder: (p.garder ?? []).map((g) => ({ boite: boiteEnRect(g.boite), rang: g.rang })).filter((g): g is { boite: Rect; rang: "principal" | "secondaire" } => !!g.boite),
          defauts: (p.defautsEnlevables ?? []).map((d) => ({ type: d.type, boite: boiteEnRect(d.boite) })).filter((d): d is { type: string; boite: Rect } => !!d.boite),
          propose: boiteEnRect(p.recadragePropose ?? null),
        } : {}) });
    }
    if (memo) {
      const rc = trame.recadrage;
      const glob = JSON.stringify([!!rc, rc?.mode ?? null, !!trame.coupesSures]);
      for (const [id, info] of this.infos) {
        const sig = `${glob}|${JSON.stringify(info)}|${rc ? `${rc.toutLeCadre.includes(id)}|${JSON.stringify(rc.air?.[id] ?? null)}` : ""}`;
        let n = memo.signatures.get(sig);
        if (n === undefined) { n = memo.signatures.size; memo.signatures.set(sig, n); }
        this.sigs.set(id, n);
      }
    }
    const st = trame.style ? { paire: trame.style.paire, couleurs: { ...trame.style.couleurs } } : null;
    this.style = st && this.M.style.styleValide(st) ? (st as StyleMagazine) : null;
    if (trame.style && !this.style) this.ecartsGlobaux.push(`style refusé par l'éditeur (paire ${trame.style.paire} ou couleurs hors format) : le magazine part sans style`);
    /* les gabarits DESSINÉS qui portent un aplat, par rôle de teinte : la base d'une double « sur aplat » (P-17) */
    for (const t of this.M.mag.TEMPLATES_DESSINES) {
      /* fusion du 03/12 : les doubles STYLE (C27, `ST-…`) ne sont « jamais proposées d'office » : ni base d'aplat ici, ni candidates plus bas */
      if (t.portee !== "double" || !t.decor?.length || horsCompositeur(t)) continue;
      for (const a of t.decor) {
        const role = this.M.style.roleDeTeinte(a.teinte);
        const deja = this.aplatsParRole.get(role);
        const surface = t.decor.filter((x) => this.M.style.roleDeTeinte(x.teinte) === role).reduce((s, x) => s + aire(x), 0);
        const surfaceDeja = deja ? deja.decor!.filter((x) => this.M.style.roleDeTeinte(x.teinte) === role).reduce((s, x) => s + aire(x), 0) : -1;
        if (surface > surfaceDeja) this.aplatsParRole.set(role, t);
      }
    }
  }

  /* ───── les gabarits vus par la pose ───── */

  private infoGabarit(t: Template, cible: Cible, pages?: DeuxPages): InfoGabarit {
    const cle = `${t.id}|${cible}`;
    const deja = this.cacheGabarits.get(cle);
    if (deja) return deja;
    const enPlanche = (c: Cadre): Rect => this.M.mag.versPlanche(c, cible, false);
    const cadresP = t.cadres.filter((c) => c.role === "photo");
    const photos = cadresP.map(enPlanche);
    const aires = photos.map(aire);
    const max = Math.max(...aires, 1e-9);
    const pageDe = (r: Rect): "gauche" | "droite" => (r.x + r.l / 2 < 210 ? "gauche" : "droite");
    const croisePli = photos.map((r) => cible === "double" && r.x < 205 && r.x + r.l > 215);
    const seulSurPage = photos.map((r, j) => {
      if (croisePli[j]) return photos.length === 1;
      const pg = PAGES[pageDe(r)];
      return photos.every((s, k) => k === j || inter(s, pg) < 1);
    });
    const partPage = photos.map((r, j) => {
      if (croisePli[j]) return Math.min(1, aire(r) / (2 * aire(PAGES.gauche)));
      const pg = PAGES[pageDe(r)];
      return aire(interRect(r, pg) ?? { x: 0, y: 0, l: 0, h: 0 }) / aire(pg);
    });
    const cles = photos.map((r, j) => ({ j, page: pageDe(r) === "gauche" ? 0 : 1, ligne: Math.round(r.y / 30), x: r.x }));
    cles.sort((a, b) => a.page - b.page || a.ligne - b.ligne || a.x - b.x);
    const ordre = new Array(photos.length).fill(0);
    cles.forEach((c, k) => { ordre[c.j] = k; });
    let index = 0;
    const textes: TexteGabarit[] = [];
    for (const c of t.cadres) {
      if (c.role === "photo") continue;
      const r = enPlanche(c);
      /* C23 (sous `niveauGraphique`) : un texte tourné (vertical) se lit sur son EMPREINTE */
      const e = this.trame.choix && c.rotation ? empreinteCadre({ ...r, rotation: c.rotation }) : r;
      textes.push({ role: c.role as RoleTexte, rect: r, cadre: c, index: index++, surPhoto: photos.some((p) => inter(p, e) > 0.3 * aire(e)) });
    }
    const decorRoles = [...new Set((t.decor ?? []).map((a) => this.M.style.roleDeTeinte(a.teinte)))];
    const rotation = cadresP.some((c) => !!c.rotation);
    const info: InfoGabarit = { t, cible, photos, aireRel: aires.map((a) => a / max), ordre, croisePli, seulSurPage, partPage, textes, decorRoles, rotation, ...(pages ? { pages } : {}) };
    this.cacheGabarits.set(cle, info);
    return info;
  }

  /** CG-33 (réglage `geometrie`) : le même gabarit, ses cadres photo CALÉS (`photos`, même ordre) : surfaces relatives, pli, page seule,
   *  part de page et textes sur photo relus sur les nouveaux cadres ; l'ordre de lecture et le reste gardés. Jamais mis en cache. */
  private avecCadres(g: InfoGabarit, photos: Rect[], dit: string): InfoGabarit {
    const aires = photos.map(aire);
    const max = Math.max(...aires, 1e-9);
    const pageDe = (r: Rect): "gauche" | "droite" => (r.x + r.l / 2 < 210 ? "gauche" : "droite");
    const croisePli = photos.map((r) => g.cible === "double" && r.x < 205 && r.x + r.l > 215);
    const seulSurPage = photos.map((r, j) => (croisePli[j] ? photos.length === 1 : photos.every((s2, k) => k === j || inter(s2, PAGES[pageDe(r)]) < 1)));
    const partPage = photos.map((r, j) => (croisePli[j] ? Math.min(1, aire(r) / (2 * aire(PAGES.gauche))) : aire(interRect(r, PAGES[pageDe(r)]) ?? { x: 0, y: 0, l: 0, h: 0 }) / aire(PAGES[pageDe(r)])));
    const textes = g.textes.map((t) => {
      const e = this.trame.choix && t.cadre.rotation ? empreinteCadre({ ...t.rect, rotation: t.cadre.rotation }) : t.rect;
      return { ...t, surPhoto: photos.some((p) => inter(p, e) > 0.3 * aire(e)) };
    });
    return { ...g, photos, aireRel: aires.map((a) => a / max), croisePli, seulSurPage, partPage, textes, cale: { de: g.cale?.de ?? g.photos, dit } };
  }

  /** P2-01 : une page « neutre » = une seule photo qui couvre sa page (pleine page) : ce n'est pas un moule, elle ne compte pas dans la
   *  répétition ; ce qui compte, c'est la page d'en face. Une double l'est si chacune de ses pages l'est. */
  private neutre(t: Template): boolean {
    const g = this.infoGabarit(t, t.portee === "double" ? "double" : "droite");
    if (g.photos.length === 0 || g.croisePli.some(Boolean)) return false;
    const parPage = new Map<string, number[]>();
    g.photos.forEach((r, j) => { const p = r.x + r.l / 2 < 210 ? "g" : "d"; parPage.set(p, [...(parPage.get(p) ?? []), j]); });
    const attendues = t.portee === "double" ? 2 : 1;
    return parPage.size === attendues && [...parPage.values()].every((js) => js.length === 1 && g.partPage[js[0]] >= 0.9);
  }

  /** P2-01 : la clé de répétition d'un gabarit : son id pour un dessiné ; pour un GÉNÉRÉ, sa FAMILLE (le schéma de la grammaire et le nombre
   *  de photos : IN-0022 et IN-0222 ne diffèrent que par la place de la vignette, c'est le même moule à l'œil). */
  private famille(t: Template): string {
    /* CG-10 : une variante de la bibliothèque est le même moule que la tête de son type */
    const eb = this.trame.choix ? entreeBibliotheque(t.id) : null;
    if (eb) return eb.type;
    const m = /^GG1-([A-Z]{2})/.exec(t.id);
    if (m) return `GG1-${m[1]}/${t.nbPhotos}`;
    const d = /^GD1-([A-Z]{2})[^_]*_([A-Z]{2})/.exec(t.id);
    if (d) return `GD1-${d[1]}-${d[2]}/${t.nbPhotos}`;
    return t.id;
  }

  /** Les clés de répétition d'une forme : la famille du gabarit, ou celles des pages non neutres d'une forme « deux pages ». */
  private clesForme(g: InfoGabarit): string[] {
    /* CG-10 (sous `niveauGraphique`) : une pleine page compte aussi (E-S1 servait 14 pages sur 32 sans jamais compter) */
    const compte = (t: Template) => !!this.trame.choix || !this.neutre(t);
    if (g.pages) return [g.pages.gauche, g.pages.droite].filter(compte).map((t) => this.famille(t));
    return compte(g.t) ? [this.famille(g.t)] : [];
  }

  /** CG-64 : la famille de types d'une forme : le type de chaque page (`typeDeGabarit`), triés, joints ; une double : son type. */
  private familleTypes(g: InfoGabarit): string {
    return Poseur.templatesDe(g).map((t) => typeDeGabarit(t)).sort().join("+");
  }
  /** CG-64 : la famille de la DOUBLE que cette forme achève : une double, la sienne ; une page droite, avec la gauche déjà posée sur la même
   *  planche ; sinon aucune (une page gauche attend sa droite, une page seule n'est pas une découpe de double). */
  private familleIci(g: InfoGabarit, partie: Partie): string | null {
    if (partie.cible === "double") return this.familleTypes(g);
    if (partie.cible === "droite" && this.gaucheIci?.index === partie.index) return [this.gaucheIci.type, ...Poseur.templatesDe(g).map((t) => typeDeGabarit(t))].sort().join("+");
    return null;
  }

  /** La forme « deux pages » de ces deux gabarits de page : cadres en repère planche (gauche en miroir, droite décalée). */
  private deuxPages(tG: Template, tD: Template): InfoGabarit {
    const id = `PAGES[${tG.id}|${tD.id}]`;
    const deja = this.cacheGabarits.get(`${id}|double`);
    if (deja) return deja;
    const cadres: Cadre[] = [...tG.cadres.map((c) => this.M.mag.versPlanche(c, "gauche", false)), ...tD.cadres.map((c) => this.M.mag.versPlanche(c, "droite", false))];
    const t: Template = {
      id, nom: `deux pages : ${tG.nom} | ${tD.nom}`, portee: "double", nbPhotos: tG.nbPhotos + tD.nbPhotos, signature: "",
      attribut: tG.attribut === "original" || tD.attribut === "original" ? "original" : "classique", origine: tD.origine === "grille" ? tG.origine : tD.origine, cadres,
    };
    const nTextesG = tG.cadres.filter((c) => c.role !== "photo").length;
    return this.infoGabarit(t, "double", { gauche: tG, droite: tD, nPhotosG: tG.cadres.filter((c) => c.role === "photo").length, nTextesG });
  }

  /* ───── ce qu'on lit d'une photo et d'un texte (P2-05) ───── */

  /** La luminance (moyenne, écart-type, 0 à 1) d'un rectangle de la planche posé sur une photo, au recadrage donné ; null sans mesure. */
  private lisibilite(id: string, F: Rect, r: Recadrage, R: Rect): { luma: number; ecart: number } | null {
    const L = this.lum.get(id);
    const info = this.infos.get(id);
    if (!L || !info) return null;
    const c = this.M.rec.cadrer(info.px, F, r);
    const u0 = (R.x - F.x - c.x) / c.l, v0 = (R.y - F.y - c.y) / c.h, u1 = u0 + R.l / c.l, v1 = v0 + R.h / c.h;
    const x0 = Math.max(0, Math.min(L.w - 1, Math.floor(u0 * L.w))), y0 = Math.max(0, Math.min(L.h - 1, Math.floor(v0 * L.h)));
    const x1 = Math.max(x0 + 1, Math.min(L.w, Math.ceil(u1 * L.w))), y1 = Math.max(y0 + 1, Math.min(L.h, Math.ceil(v1 * L.h)));
    const W = L.w + 1;
    const somme = (a: Float64Array) => a[y1 * W + x1] - a[y0 * W + x1] - a[y1 * W + x0] + a[y0 * W + x0];
    const n = (x1 - x0) * (y1 - y0);
    const m = somme(L.s) / n;
    return { luma: m, ecart: Math.sqrt(Math.max(0, somme(L.s2) / n - m * m)) };
  }

  /** P2-05 : un texte se lit sur cette mesure : un fond uni (écart-type sous 0,2 pour un titre, 0,14 pour un texte ou une légende) qui
   *  n'est pas un gris moyen. La couleur suit : papier sur un fond sombre, encre sur un fond clair. */
  /** P3-02 : un TITRE (grand, gras) se lit sur tout fond uni, ciel compris : à l'encre dès 0,45 de luminance, en papier jusqu'à 0,6 ;
   *  un texte ou une légende (petit) veut plus de contraste : l'encre dès 0,5, le papier jusqu'à 0,38. `impose` : la couleur que le
   *  gabarit dessine (blanc). */
  private lisible(m: { luma: number; ecart: number } | null, role: RoleTexte, impose?: "clair" | "sombre"): { ok: boolean; couleur: "blanc" | null } {
    const R = REGLAGES_POSE;
    if (!m) return { ok: true, couleur: null };
    const titre = role === "titre";
    if (m.ecart >= (titre ? R.LISIBLE_ECART_TITRE : R.LISIBLE_ECART_TEXTE)) return { ok: false, couleur: null };
    const encreOk = m.luma >= (titre ? 0.45 : 0.5), papierOk = m.luma <= (titre ? 0.6 : 0.38);
    if (impose === "clair") return { ok: m.luma <= (titre ? 0.65 : 0.45), couleur: "blanc" };
    if (impose === "sombre") return { ok: encreOk, couleur: null };
    if (encreOk && papierOk) return { ok: true, couleur: m.luma < R.LISIBLE_MILIEU ? "blanc" : null };
    return { ok: encreOk || papierOk, couleur: papierOk ? "blanc" : null };
  }

  /** P3-02 : un texte posé sur une photo ne touche aucune silhouette ; un titre ne couvre au plus que 10 % de la zone importante. */
  private titreLibre(R: Rect, silhouettes: Rect[], zone: Rect | null, role: RoleTexte = "titre"): boolean {
    if (silhouettes.some((sv) => inter(R, sv) > 0)) return false;
    const max = role === "titre" ? REGLAGES_POSE.ZONE_SOUS_TITRE_MAX : REGLAGES_POSE.ZONE_SOUS_TEXTE_MAX;
    return !zone || inter(R, zone) / Math.max(1e-9, aire(R)) <= max;
  }
  /** CG-14 : la place d'un texte posé sur cette photo (au recadrage donné) : là, glissé, ou null (`texteSurZoneCalme`). `glisser: false` :
   *  seulement la place donnée. */
  private zoneCalme(info: InfoPhoto, F: Rect, r: Recadrage, encre: Rect, occupes: Rect[], glisser = true): ReturnType<typeof texteSurZoneCalme> {
    const c = this.M.rec.cadrer(info.px, F, r);
    const image = { x: F.x + c.x, y: F.y + c.y, l: c.l, h: c.h };
    if (!glisser) {
      const raison = sujetCache(info.chaleur, info.zone, info.visages, [{ x: (encre.x - image.x) / image.l, y: (encre.y - image.y) / image.h, l: encre.l / image.l, h: encre.h / image.h }]);
      return raison ? { rect: null, glisse: 0, raison } : { rect: encre, glisse: 0, raison: null };
    }
    return texteSurZoneCalme(encre, F, image, info.chaleur, info.zone, info.visages, occupes);
  }
  private static tonDe(c: Cadre["couleur"]): "clair" | "sombre" | undefined {
    return c === undefined ? undefined : c === "blanc" || c === "papier" || c === "aplatClair" ? "clair" : "sombre";
  }

  /** P2-05 : la boîte d'ENCRE d'un texte dans son cadre (mm, depuis le coin haut gauche du cadre), avec le corps réel : sous un style, la
   *  police de la paire, ses chasses et, pour un titre, l'ajustement de l'éditeur (`texteStyle`, `ajusterTitre`) ; `trop` = il déborde. */
  private encre(role: RoleTexte, contenu: string, cadre: { l: number; h: number }, taille: number, couleur?: Cadre["couleur"]): { l: number; h: number; trop: boolean } {
    let corps = taille, interligne = 1.15, trop = false;
    let mesure = (s: string): number => [...s].length * 0.55;
    let vu = contenu;
    if (this.style) {
      const ts = this.M.style.texteStyle(this.style, role, taille, couleur, role === "titre" ? { contenu, l: cadre.l, h: cadre.h } : undefined);
      if (ts) {
        vu = this.M.style.texteSousStyle(contenu, ts);
        corps = ts.corps; interligne = ts.interligne; trop = !!ts.trop;
        mesure = (s) => (this.M.style.largeurEmPolice(ts.police.id, ts.graisse, s) ?? [...s].length * 0.55) + [...s].length * ts.approche;
      }
    }
    const limite = (cadre.l / MM_PAR_PT) / corps;
    let lignes = 0, large = 0;
    for (const para of vu.split(/\n/)) {
      const ms = para.split(/ +/).filter(Boolean);
      if (!ms.length) { lignes++; continue; }
      let cour = ms[0];
      for (const m of ms.slice(1)) {
        if (mesure(`${cour} ${m}`) <= limite) cour = `${cour} ${m}`;
        else { large = Math.max(large, mesure(cour)); lignes++; cour = m; }
      }
      large = Math.max(large, mesure(cour)); lignes++;
    }
    const l = Math.min(cadre.l, large * corps * MM_PAR_PT);
    const h = lignes * corps * interligne * MM_PAR_PT;
    if (role !== "titre" && h > cadre.h + 1) trop = true;
    return { l, h: Math.min(h, Math.max(cadre.h, h)), trop };
  }

  /** P2-03 : la part imprimée de chaque page de la partie (photos et encre des textes ; un aplat ne compte pas) et son coût. */
  private pagesImprimees(cible: Cible, photos: Rect[], encres: Rect[], serie = false): { cout: number; pages: { page: string; part: number }[]; raisons: string[] } {
    const R = REGLAGES_POSE;
    let cout = 0;
    const out: { page: string; part: number }[] = [];
    const raisons: string[] = [];
    for (const pg of pagesDe(cible)) {
      const coupe = COUPES[pg];
      const ph = photos.reduce((s, f) => s + inter(f, coupe), 0);
      const tx = encres.filter((e) => inter(e, coupe) > 0);
      const part = Math.min(1, (ph + tx.reduce((s, e) => s + inter(e, coupe), 0)) / aire(coupe));
      /* une page de MOT GÉANT (aucune photo, un texte d'au moins 40 % de la largeur) tient sa page : elle n'est ni vide ni maigre */
      const motGeant = ph < 1 && tx.length > 0 && Math.max(...tx.map((e) => e.l)) / 210 >= R.MOT_LARGEUR_MIN
        && tx.reduce((s, e) => s + aire(e), 0) >= R.MOT_GEANT_ENCRE_MIN * aire(coupe);
      out.push({ page: pg, part: motGeant ? 1 : r3(part) });
      if (motGeant) continue;
      /* le trou : la plus grande bande horizontale de la hauteur utile que ni photo ni texte ne touche */
      const zu = ZONES_UTILES[pg];
      const bandes = [...photos.filter((f) => inter(f, coupe) > 1), ...tx].map((r) => [Math.max(zu.y, r.y), Math.min(zu.y + zu.h, r.y + r.h)]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
      let trou = 0, bas = zu.y;
      for (const [a, b] of bandes) { trou = Math.max(trou, a - bas); bas = Math.max(bas, b); }
      trou = Math.max(trou, zu.y + zu.h - bas);
      if (bandes.length && trou > R.TROU_PART * zu.h) { cout += R.PEN_TROU; raisons.push(`page ${pg} : un trou blanc de ${Math.round(trou)} mm`); }
      /* P4-02 : une seule photo, centrée sur sa page, sans texte : le passe-partout voulu, pas du blanc perdu */
      const ici = photos.filter((f) => inter(f, coupe) > 1);
      const centree = ici.length === 1 && Math.abs(ici[0].x + ici[0].l / 2 - (coupe.x + coupe.l / 2)) < 12 && !tx.length;
      /* v2.1 (M-07 dure) : sous 30 % sans texte, la page est presque vide, centrée ou non, colorée ou non */
      if (this.trame.recadrage && part < 0.3 && !tx.length && part >= R.PAGE_VIDE_PART) { cout += R.PEN_PAGE_VIDE; raisons.push(`page ${pg} imprimée à ${Math.round(part * 100)} % (presque vide, M-07)`); }
      if (part < R.PAGE_VIDE_PART) { cout += R.PEN_PAGE_VIDE; raisons.push(`page ${pg} imprimée sur ${Math.round(part * 100)} % (presque vide)`); }
      else if (part < R.PAGE_MAIGRE_PART && !centree) {
        cout += (R.PEN_PAGE_MAIGRE * (R.PAGE_MAIGRE_PART - part)) / (R.PAGE_MAIGRE_PART - R.PAGE_VIDE_PART);
        raisons.push(`page ${pg} imprimée à ${Math.round(part * 100)} % (40 % au moins)`);
      }
      /* P4-02 : une grille de série couvre 60 % de sa page et y est centrée en hauteur */
      if (serie && ici.length >= 2) {
        const y0 = Math.min(...ici.map((f) => f.y)), y1 = Math.max(...ici.map((f) => f.y + f.h));
        const decentre = Math.abs((y0 + y1) / 2 - (coupe.y + coupe.h / 2)) / coupe.h;
        if (ph / aire(coupe) < R.SERIE_PART_MIN) { cout += R.PEN_SERIE_PAGE; raisons.push(`série : page ${pg} couverte à ${Math.round((ph / aire(coupe)) * 100)} % (60 % au moins)`); }
        if (decentre > R.SERIE_CENTRE_TOL) { cout += R.PEN_SERIE_PAGE; raisons.push(`série : grille de la page ${pg} décentrée en hauteur`); }
      }
      if (ph < 1 && tx.length) {
        const large = Math.max(...tx.map((e) => e.l)) / 210;
        if (large < R.MOT_LARGEUR_MIN) { cout += R.PEN_MOT_PETIT; raisons.push(`page ${pg} : un texte seul de ${Math.round(large * 100)} % de la largeur`); }
      }
    }
    if (out.length === 2) {
      const [a, b] = out;
      for (const [x, y] of [[a, b], [b, a]] as const) {
        if (y.part < 0.9 || x.part >= R.FACE_PLEINE_MIN) continue;
        /* P3-01 : en face d'une pleine, 45 % au moins, ou une seule photo centrée sur sa page */
        const coupe = COUPES[x.page as "gauche" | "droite"];
        const ici = photos.filter((f) => inter(f, coupe) > 1);
        const centree = ici.length === 1 && Math.abs(ici[0].x + ici[0].l / 2 - (coupe.x + coupe.l / 2)) < 12 && !encres.some((e) => inter(e, coupe) > 0);
        if (centree) continue;
        cout += R.PEN_FACE_PLEINE + (x.part < R.FACE_MAIGRE_PART ? R.PEN_MAIGRE_FACE_PLEINE : 0);
        raisons.push(`page ${x.page} imprimée à ${Math.round(x.part * 100)} % en face d'une pleine (45 % au moins)`);
      }
    }
    return { cout, pages: out, raisons };
  }

  /** P2-06 : l'irrégularité d'un gabarit pour une série (cadres inégaux, mal alignés, penchés), et ses « escaliers ». */
  private irregularite(g: InfoGabarit): { serie: number; escaliers: number } {
    const fs = g.photos;
    const n = fs.length;
    if (n < 2) return { serie: 0, escaliers: 0 };
    const aires = fs.map(aire);
    const moy = aires.reduce((s, a) => s + a, 0) / n;
    const cv = Math.sqrt(aires.reduce((s, a) => s + (a - moy) ** 2, 0) / n) / Math.max(1e-9, moy);
    const distincts = (vs: number[]) => new Set(vs.map((v) => Math.round(v / 2))).size;
    const T = distincts(fs.map((f) => f.y)), L = distincts(fs.map((f) => f.x));
    const desaligne = n > 1 ? Math.max(0, (T * L) / n - 1) / (n - 1) : 0;
    let escaliers = 0;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const A = fs[a], B = fs[b];
      if ((A.x + A.l / 2 < 210) !== (B.x + B.l / 2 < 210) || inter(A, B) > 0) continue;
      if (Math.abs(A.l - B.l) > 2 || Math.abs(A.h - B.h) > 2) continue;
      const bord = Math.abs(A.x - B.x) <= 2 || Math.abs(A.y - B.y) <= 2 || Math.abs(A.x + A.l - B.x - B.l) <= 2 || Math.abs(A.y + A.h - B.y - B.h) <= 2;
      if (!bord) escaliers++;
    }
    return { serie: cv + desaligne + (g.rotation ? 1 : 0), escaliers };
  }

  /* ───── le recadrage (P-14 à P-16) ───── */

  /** Une photo dans un cadre (repère planche ou face) : ce que coupe ce recadrage, et son coût. */
  private evaluer(info: InfoPhoto, F: Rect, r: Recadrage, ctx: Ctx): { cout: number; bilan: Omit<BilanPhoto, "id" | "role" | "poids" | "cadre" | "recadrage_editeur"> } {
    const R = REGLAGES_POSE;
    const c = this.M.rec.cadrer(info.px, F, r);
    const win: Rect = { x: -c.x / c.l, y: -c.y / c.h, l: F.l / c.l, h: F.h / c.h };
    const coupe = { haut: r3(win.y), bas: r3(1 - win.y - win.h), gauche: r3(win.x), droite: r3(1 - win.x - win.l), part: r3(1 - win.l * win.h) };
    let cout = 0, coupes = 0, hors = 0, pli = 0, sousTexte = 0, sousPhoto = 0, bord = 0, horsSec = 0;
    const plusGrand = Math.max(0, ...info.visages.map((v) => v.h));
    const versPlanche = (v: Rect): Rect => ({ x: F.x + c.x + v.x * c.l, y: F.y + c.y + v.y * c.h, l: v.l * c.l, h: v.h * c.h });
    const bande: Rect = { x: 210 - R.MARGE_PLI_VISAGE, y: -50, l: 2 * R.MARGE_PLI_VISAGE, h: 400 };
    for (const v of info.visages) {
      const poids = Math.min(1, Math.max(0.3, v.h / 0.05));
      const e = etatVisage(v, win, plusGrand);
      const vu = e.vu;
      /* P-14 ter : un visage que la PHOTO coupe déjà (il touche le bord de l'image) pèse peu et se compte à part */
      if (e.nature === "bord") { bord++; cout += R.W_VISAGE_COUPE * 0.1 * (1 - vu); if (e.continuer) continue; }
      else if (e.nature === "secondaire" || e.nature === "hors") {
        /* P3-00 : hors cadre, admis seulement pour une personne secondaire au bord de l'image */
        if (e.nature === "secondaire") { horsSec++; cout += R.W_VISAGE_HORS * 0.3 * poids; }
        else { hors++; cout += R.PEN_VISAGE_DUR; }
        continue;
      }
      else if (e.nature === "coupe") { coupes++; cout += R.PEN_VISAGE_DUR * (1 - vu + 0.3); }
      const vp = interRect(versPlanche(v), F);
      if (!vp) continue;
      if (ctx.pli && inter(vp, bande) > 0) { pli++; cout += R.W_VISAGE_PLI * poids; }
      if (ctx.textes.some((t) => inter(grossir(vp, 2), t) > 0)) { sousTexte++; cout += R.W_VISAGE_TEXTE * poids; }
      if ((ctx.dessus ?? []).some((t) => inter(grossir(vp, 2), t) > 0)) { sousPhoto++; cout += R.W_VISAGE_TEXTE * poids; }
    }
    /* compositeur, règle DA 3 : aucun CORPS (silhouette, ou zone importante quand l'IA voit des gens sans visage) à 15 mm du pli */
    let corpsPli = 0;
    if (ctx.pli) {
      const bandeC: Rect = { x: 210 - R.MARGE_PLI_CORPS, y: -50, l: 2 * R.MARGE_PLI_CORPS, h: 400 };
      for (const b of info.corps) {
        const bp = interRect(versPlanche(b), F);
        if (bp && inter(bp, bandeC) > 1) { corpsPli++; cout += R.PEN_VISAGE_DUR; }
      }
    }
    let zonePerdue = 0, zoneCachee = 0;
    if (info.zone) {
      zonePerdue = zonePerdueDe(info.zone, win);
      const zp = interRect(versPlanche(info.zone), F);
      if (zp && ctx.dessus?.length) zoneCachee = Math.min(1, ctx.dessus.reduce((t, d) => t + inter(zp, d), 0) / Math.max(1e-9, aire(zp)));
    }
    cout += R.W_ZONE * (zonePerdue + zoneCachee) + R.W_ZOOM * (c.zoom - 1) + (zonePerdue > 0.5 ? 10 : 0);   // la moitié du sujet perdue : presque interdit
    /* v2.1 (M-29, N-55) : la zone importante porte son air ; en entamer plus de 10 % coupe le sujet : interdit */
    if (this.trame.recadrage && zonePerdue > 0.1) cout += R.PEN_VISAGE_DUR * zonePerdue;   // dès 10 % : la faute dure du contrôle est à 20 %
    /* v2.1 (M-31, N-60) : JAMAIS une personne coupée. Un corps détecté (sous un visage qui ne touche pas le bord de l'image) reste entier en
       largeur ; un côté protégé (des personnes peut-être au bord, non détectées) n'est pas entamé */
    let personnesCoupees = 0;
    if (this.trame.recadrage) {
      const T = PROTEGE_TOLERANCE;
      info.corps.forEach((b, k) => {
        const v = info.visages[k];
        if (!v || v.x <= 0.01 || v.x + v.l >= 0.99) return;
        const vu = (Math.min(b.x + b.l, win.x + win.l) - Math.max(b.x, win.x)) / Math.max(1e-9, b.l);
        if (vu < 1 - T) personnesCoupees++;
      });
      const p = info.proteges;
      if (p) for (const k of ["gauche", "droite", "haut", "bas"] as const) if (p[k] && coupe[k] > T) personnesCoupees++;
      cout += R.PEN_VISAGE_DUR * personnesCoupees;
    }
    /* CG-102 à CG-104 (réglage `coupesSures`, R-C1 à R-C3) : une boîte « principal » reste visible à `COUPE_GARDER_PRINCIPAL` (sinon une
       faute) ; une autre boîte au bord est dedans ou dehors à `COUPE_DEMI_OBJET` (pas de demi-objet) ; un défaut enlevable reste visible à
       `COUPE_DEFAUT_VISIBLE` au plus */
    let coupesS: { garder_coupes: number; demi_objets: number; defauts_visibles: number } | null = null;
    if (this.trame.coupesSures) {
      const A = REGLAGES_MAGAZINE_AZ;
      const vu = (b: Rect) => { const i = interRect(b, win); return i ? aire(i) / Math.max(1e-9, aire(b)) : 0; };
      coupesS = { garder_coupes: 0, demi_objets: 0, defauts_visibles: 0 };
      for (const g of info.garder ?? []) {
        const f = vu(g.boite);
        if (g.rang === "principal" && f < A.COUPE_GARDER_PRINCIPAL - 1e-9) { coupesS.garder_coupes++; cout += R.PEN_VISAGE_DUR * (1 - f) * 4 + 1; }
        else if (f > 1 - A.COUPE_DEMI_OBJET + 1e-9 && f < A.COUPE_DEMI_OBJET - 1e-9) { coupesS.demi_objets++; cout += 2 * R.W_ZONE * Math.min(f, 1 - f); }
      }
      for (const d of info.defauts ?? []) {
        const f = vu(d.boite);
        if (f > A.COUPE_DEFAUT_VISIBLE + 1e-9) { coupesS.defauts_visibles++; cout += R.W_ZONE * f; }
      }
    }
    const dpi = Math.round(info.px.l / (c.l / 25.4));
    /* CG-28 (02/12) : sans visage qui dise où est le sujet, retirer plus que `retraitMaxSansSujet` de la photo est une faute (v2.1 seulement) */
    const juge = this.trame.recadrage ? { px: info.px, part: coupe.part, win, lue: info.lue, toutLeCadre: this.trame.recadrage.toutLeCadre.includes(info.id), connu: sujetConnu(info.visages.length, info.proteges) } : null;
    const aveugle = !!juge && !info.vueLarge && estAveugle(juge), serre = !aveugle && !!juge && estSerre(juge);
    return {
      cout,
      bilan: { recadrage: { zoom: r2(c.zoom), dx: r2(c.dx), dy: r2(c.dy) }, coupe, zone_perdue: r3(zonePerdue), zone_cachee: r3(zoneCachee), visages: info.visages.length, visages_coupes: coupes, visages_au_bord: bord, visages_hors_secondaires: horsSec, visages_hors: hors, visages_pli: pli, visages_sous_texte: sousTexte, visages_sous_photo: sousPhoto, corps_pli: corpsPli, dpi, personnes_coupees: personnesCoupees, ...(coupesS ?? {}), ...(aveugle ? { recadrage_aveugle: 1 as const } : {}), ...(serre ? { recadrage_serre: 1 as const } : {}) },
    };
  }

  /** La fenêtre (fractions de la photo) que montre le recadrage `r` dans le cadre `F`. */
  private fenetre(info: InfoPhoto, F: Rect, r: Recadrage): Rect {
    const c = this.M.rec.cadrer(info.px, F, r);
    return { x: -c.x / c.l, y: -c.y / c.h, l: F.l / c.l, h: F.h / c.h };
  }

  /** P-14 : le recadrage de l'éditeur (`recadrageParContenu`, zone au centre) d'abord ; s'il coupe un visage, en met un dans le pli ou
   *  sous un texte, on cherche le glissement (puis le zoom, jusqu'à 1,5) qui l'évite en perdant le moins de la zone. */
  meilleurRecadrage(info: InfoPhoto, F: Rect, ctx: Ctx): { cout: number; bilan: ReturnType<Poseur["evaluer"]>["bilan"]; editeur: Recadrage } {
    const sig = this.memo && this.infos.get(info.id) === info ? this.sigs.get(info.id) : undefined;
    if (sig === undefined) return this.recadrerSansMemo(info, F, ctx);
    const cle = `${sig}|${cleRect(F)}|${ctx.pli ? 1 : 0}|${ctx.textes.map(cleRect).join(";")}|${(ctx.dessus ?? []).map(cleRect).join(";")}`;
    let r = this.memo!.recadrages.get(cle);
    if (!r) { r = this.recadrerSansMemo(info, F, ctx); this.memo!.recadrages.set(cle, r); }
    return { cout: r.cout, bilan: { ...r.bilan, recadrage: { ...r.bilan.recadrage }, coupe: { ...r.bilan.coupe } }, editeur: { ...r.editeur } };
  }
  private recadrerSansMemo(info: InfoPhoto, F: Rect, ctx: Ctx): { cout: number; bilan: ReturnType<Poseur["evaluer"]>["bilan"]; editeur: Recadrage } {
    const rc0 = this.trame.recadrage;
    /* CG-28 (a, 02/12) : en v2.1, la coupe verticale se prend surtout en bas, la zone (avec son air) toujours entière ; avant, la zone au
       centre retirait le haut (têtes, sommets, horizon) parce que la chaleur, qui ignore le ciel, la mettait bas */
    let r0: Recadrage = this.M.rec.recadrageParContenu(info.px, F, info.zone);
    const lue = info.lue;
    /* seconde passe : seulement quand le recadrage centré ENTAME la zone lue (hors du bas) d'une photo au sujet inconnu ; un cadrage qui
       la tenait déjà entière ne bouge pas (le phare à fond perdu) */
    if (rc0 && lue && !sujetConnu(info.visages.length, info.proteges) && zoneLueEntamee(this.fenetre(info, F, r0), lue) > LUE_ENTAMEE_TOLERANCE + 1e-9) {
      const air = boiteEnRect(rc0.air?.[info.id]) ?? info.zone;
      r0 = recadrageSujetLu(info.px, F, air, lue);
    }
    /* v2.1 (N-58) : quand le sujet tient peu de place, le resserrement qui le met en avant est PROPOSÉ (mode normal ou franc), centré sur
       la zone ; gardé seulement s'il ne coûte pas plus (aucun visage, aucune zone, aucune définition perdus) */
    const rc = this.trame.recadrage;
    if (rc && rc.mode !== "prudent" && info.zone && !rc.toutLeCadre.includes(info.id) && !info.proteges) {
      const z = zoomMiseEnAvant({ zone: rc.air?.[info.id] ?? [info.zone.x, info.zone.y, info.zone.l, info.zone.h], toutLeCadre: false, regard: null, source: "" }, info.px, F, rc.mode);
      if (z > 1) {
        const c = this.M.rec.cadrer(info.px, F, { zoom: z, dx: 0, dy: 0 });
        const zx = (info.zone.x + info.zone.l / 2) * c.l, zy = (info.zone.y + info.zone.h / 2) * c.h;
        const rz = this.M.rec.cadrer(info.px, F, { zoom: z, dx: c.l / 2 - zx, dy: c.h / 2 - zy });
        const essai: Recadrage = { zoom: z, dx: Math.round(rz.dx * 100) / 100, dy: Math.round(rz.dy * 100) / 100 };
        const e0 = this.evaluer(info, F, r0, ctx), e1 = this.evaluer(info, F, essai, ctx);
        if (e1.cout - R2_ZOOM * (z - 1) <= e0.cout + 1e-9 && e1.bilan.dpi >= 200) r0 = essai;
      }
    }
    /* CG-104 (réglage `coupesSures`, R-C3) : le recadrage proposé par le regard fin est essayé d'abord : la fenêtre au rapport du cadre,
       centrée sur sa boîte, au plus serré qui la tient ; gardé s'il ne coûte pas plus et tient 200 dpi */
    if (this.trame.coupesSures && info.propose) {
      const b = info.propose;
      const c1 = this.M.rec.cadrer(info.px, F, { zoom: 1, dx: 0, dy: 0 });
      const wf = F.l / c1.l, hf = F.h / c1.h;
      const z = Math.min(REGLAGES_POSE.ZOOMS[REGLAGES_POSE.ZOOMS.length - 1], Math.max(1, wf / Math.max(1e-6, b.l), hf / Math.max(1e-6, b.h)));
      const cz = this.M.rec.cadrer(info.px, F, { zoom: z, dx: 0, dy: 0 });
      const essai: Recadrage = { zoom: r2(z), dx: r2((0.5 - (b.x + b.l / 2)) * cz.l), dy: r2((0.5 - (b.y + b.h / 2)) * cz.h) };
      const e0 = this.evaluer(info, F, r0, ctx), e1 = this.evaluer(info, F, essai, ctx);
      if (e1.cout - REGLAGES_POSE.W_ZOOM * (z - 1) <= e0.cout + 1e-9 && e1.bilan.dpi >= REGLAGES_MAGAZINE_AZ.AGRANDIR_DPI_MIN) r0 = { ...essai, ...e1.bilan.recadrage };
    }
    let best = this.evaluer(info, F, r0, ctx);
    const probleme = (b: typeof best) => b.bilan.personnes_coupees + b.bilan.corps_pli + b.bilan.visages_coupes + b.bilan.visages_pli + b.bilan.visages_sous_texte + b.bilan.visages_sous_photo + b.bilan.visages_hors > 0 || b.bilan.zone_cachee > 0.05
      || (b.bilan.garder_coupes ?? 0) + (b.bilan.demi_objets ?? 0) + (b.bilan.defauts_visibles ?? 0) > 0;
    if (!probleme(best)) return { ...best, editeur: r0 };
    for (const zoom of REGLAGES_POSE.ZOOMS) {
      const c0 = this.M.rec.cadrer(info.px, F, { zoom, dx: 0, dy: 0 });
      const mx = (c0.l - F.l) / 2, my = (c0.h - F.h) / 2;
      const k = mx > 0.5 && my > 0.5 ? 21 : 41;
      const pas = (m: number) => (m > 0.5 ? Array.from({ length: k }, (_, i) => -m + (2 * m * i) / (k - 1)) : [0]);
      for (const dx of pas(mx)) for (const dy of pas(my)) {
        const e = this.evaluer(info, F, { zoom, dx, dy }, ctx);
        const d = Math.hypot(dx - r0.dx, dy - r0.dy) * 0.002;
        if (e.cout + d < best.cout - 1e-9) best = { cout: e.cout + d, bilan: e.bilan };
      }
      if (!probleme(best)) break;
    }
    return { ...best, editeur: r0 };
  }

  /* ───── le premier tour : tous les gabarits de l'éditeur, notés et corrigés par la trame ───── */

  private poidsDe(p: PhotoPlanche): number {
    return typeof p.poids === "number" && Number.isFinite(p.poids) ? Math.max(0.05, Math.min(1, p.poids)) : POIDS_DEFAUT[p.role] ?? 0.35;
  }

  /** La définition d'une photo dans un cadre, au remplissage (zoom 1) : pixels d'origine sur la taille imprimée. */
  private dpiDans(info: InfoPhoto, F: Rect): number {
    return 25.4 / Math.max(F.l / Math.max(1, info.px.l), F.h / Math.max(1, info.px.h));
  }

  private coutPaire(info: InfoPhoto, pp: PhotoPlanche, rang: number, n: number, g: InfoGabarit, j: number, poidsMax: number): { editeur: number; extra: number } {
    const O = this.M.outils, R = REGLAGES_POSE;
    const F = g.photos[j];
    const perte = this.M.ops.perteCadre(info.ref, F);
    let editeur = perte + O.POIDS_GRANDE_COUPE * perte * perte;
    if (g.t.portee === "double" && info.ref.zone) editeur += O.PENALITE_PLI * this.M.ops.partDansLePli(info.ref, F, info.ref.zone);
    let extra = R.W_POIDS * (g.aireRel[j] - this.poidsDe(pp) / poidsMax) ** 2;
    if (pp.role === "heros" && g.aireRel[j] < 0.95) extra += R.PEN_HEROS;
    if (pp.role === "pleine") {
      if (!g.seulSurPage[j]) extra += R.PEN_PLEINE;
      if (g.partPage[j] < 0.9) extra += R.PEN_PLEINE * (1 + (0.9 - g.partPage[j]) * 2);
    }
    if (pp.role === "double") { if (!g.croisePli[j]) extra += R.PEN_DOUBLE; } else if (g.croisePli[j]) extra += R.PEN_PLI_NON_DEMANDE;
    /* compositeur du 17/11, N-13 : « de grandes photos à mettre en valeur » : une double hors ouverture va à fond perdu sur les deux pages */
    if (pp.fond_perdu && !(F.l >= 400 && F.h >= 290)) extra += R.PEN_PAS_FOND_PERDU;
    extra += R.W_ORDRE * Math.abs(rang - g.ordre[j]) / Math.max(1, n - 1);
    const cm2 = aire(F) / 100;
    if (cm2 < R.AIRE_MIN_CM2) extra += R.W_PETITE * (1 - cm2 / R.AIRE_MIN_CM2);
    /* DA-13 (H-17) : une vignette ne se pose plus du tout : la forme coûte comme une forme dure (une autre forme, ou la photo sort) */
    if (cm2 < R.AIRE_MIN_CM2 && this.trame.revue?.vignetteDure) extra += REGLAGES_V2.PEN_VIGNETTE_DURE;
    /* M-06 (sobre) : pas de timbre (moins de 50 cm²) dans un magazine de famille : des compositions nettes */
    if (this.trame.sobre && cm2 < 50) extra += 6;
    /* M-08 (Mathias, 17/11) : une photo où l'on voit des personnes ne se pose jamais en petite vignette (profil P1 : 70 mm au plus petit côté
       et 120 cm² au moins, réglage de départ) */
    if (info.personnes >= 1 && (Math.min(F.l, F.h) < R.PERSONNES_COTE_MIN || F.l * F.h < R.PERSONNES_AIRE_MIN)) extra += R.PEN_VISAGE_DUR;
    /* compositeur du 17/11, S-098 : une 21:9 (rapport ≥ 1,9) ne perd jamais plus de 45 % de sa surface (jamais seule en portrait).
       v2.1 (M-29, N-55, N-57) : ce qui compte est CE QU'ON COUPE : la zone importante (avec son air) doit tenir dans le cadre ; une photo dont
       tout le cadre compte ne perd jamais plus de 15 %. La surface retirée seule ne refuse plus rien. */
    const rc = this.trame.recadrage;
    if (rc) {
      /* « tout le cadre compte » : sa zone fait toute la LARGEUR ; elle se rogne en hauteur seulement (le ciel, le premier plan) */
      if (info.zone && !zoneTient(rc.air?.[info.id] ?? [info.zone.x, info.zone.y, info.zone.l, info.zone.h], info.px, F.l / F.h)) extra += R.PEN_LARGE_COUPEE;
      /* M-31 (N-60) : un cadre qui obligerait à rogner les DEUX côtés protégés d'une photo (largeur ou hauteur) coupe peut-être une personne */
      const p = info.proteges;
      if (p) {
        const rp = info.px.l / info.px.h, rf = F.l / F.h, T = PROTEGE_TOLERANCE;
        if (p.gauche && p.droite && rf < rp * (1 - 2 * T)) extra += R.PEN_VISAGE_DUR;
        if (p.haut && p.bas && rf > rp * (1 + 2 * T)) extra += R.PEN_VISAGE_DUR;
      }
    } else if (info.px.l / info.px.h >= 1.9 && perte > R.PERTE_MAX_LARGE) extra += R.PEN_LARGE_COUPEE;
    /* P2-04 : la définition */
    const dpi = this.dpiDans(info, F);
    if (dpi < 150) extra += R.PEN_DPI_150;
    else if (dpi < 200) extra += (R.PEN_DPI_200 * (200 - dpi)) / 50;
    return { editeur, extra };
  }

  /** Les textes de la trame rangés pour la pose : les légendes liées d'abord ; une planche à une seule photo n'a pas de « lien ». */
  private textesRanges(partie: Partie): { t: TexteTrame; lie: number }[] {
    return [...partie.textes]
      .map((t) => ({ t, lie: partie.photos.length > 1 && t.lie_a ? partie.photos.findIndex((p) => p.id === t.lie_a) : -1 }))
      .sort((a, b) => (b.lie >= 0 ? 1 : 0) - (a.lie >= 0 ? 1 : 0));
  }

  /** P2-05 : une légende est COLLÉE à sa photo : 12 mm au plus, alignée sur elle (dessous, dessus ou dedans). */
  private collee(R: Rect, F: Rect): boolean {
    if (inter(R, F) > 0.95 * aire(R)) return true;
    if (ecartRect(R, F) > REGLAGES_POSE.LEGENDE_COLLEE_MM) return false;
    const recouvreX = Math.min(R.x + R.l, F.x + F.l) - Math.max(R.x, F.x);
    const recouvreY = Math.min(R.y + R.h, F.y + F.h) - Math.max(R.y, F.y);
    return recouvreX >= 0.5 * Math.min(R.l, F.l) || recouvreY >= 0.5 * Math.min(R.h, F.h);
  }

  /** Un cadre de texte du gabarit peut-il porter ce texte ? Jamais à cheval sur le bord d'une photo, jamais débordant. */
  private cadreTexteAccepte(tg: TexteGabarit, contenu: string, cadresPhoto: Rect[], roleTrame?: string): { ok: boolean; encre: Rect; raison?: string } {
    /* C23 (sous `niveauGraphique`) : un cadre de texte TOURNÉ (le titre vertical d'un gabarit) n'est pas rempli par la machine : son encre
       ne se mesure pas couchée ; l'atelier l'écrit (vide, il n'est pas exporté, D2) */
    if (this.trame.choix && tg.cadre.rotation) return { ok: false, encre: { ...tg.rect, l: 0, h: 0 }, raison: "cadre de texte tourné : écrit par l'atelier" };
    if ((tg.cadre.taille ?? 0) >= REGLAGES_POSE.CORPS_MOT_GEANT && !geantPermis({ role: roleTrame ?? tg.role, contenu })) {
      return { ok: false, encre: { ...tg.rect, l: 0, h: 0 }, raison: "un cadre de mot géant n'accueille ni une date ni un petit texte" };
    }
    const e = this.encre(tg.role, contenu, tg.rect, tg.cadre.taille ?? this.M.outils.TAILLE_DEFAUT[tg.role], tg.cadre.couleur);
    const encre: Rect = { x: tg.rect.x, y: tg.rect.y, l: e.l, h: e.h };
    if (e.trop) return { ok: false, encre, raison: "déborde de son cadre" };
    for (const F of cadresPhoto) {
      const o = inter(encre, F);
      if (o > 0 && o < 0.95 * aire(encre)) return { ok: false, encre, raison: "chevauche le bord d'une photo" };
    }
    return { ok: true, encre };
  }

  /* ───── le choix en liste ordonnée (C23, `choixGabarit.ts`), sous `niveauGraphique` ───── */

  /** CG-15 : le MIROIR d'un gabarit de la bibliothèque (`reglagesGabarit.ts`), ou null (hors bibliothèque, déjà réglé, ou symétrique :
   *  le miroir ne changerait rien). Mémoïsé. */
  private readonly miroirs = new Map<string, Template | null>();
  private miroirDe(t: Template): Template | null {
    if (this.miroirs.has(t.id)) return this.miroirs.get(t.id)!;
    let m: Template | null = null;
    if (estIdBibliotheque(t.id) && !t.id.includes("@")) {
      const x = templateParId(idRegle(t.id, { miroir: true }));
      if (x && JSON.stringify(x.cadres) !== JSON.stringify(t.cadres)) m = x;
    }
    this.miroirs.set(t.id, m);
    return m;
  }

  /** Les templates qui composent une forme (les deux pages d'une forme « deux pages »). */
  private static templatesDe(g: InfoGabarit): Template[] { return g.pages ? [g.pages.gauche, g.pages.droite] : [g.t]; }

  /** CG-03, CG-04, CG-11 : ce qui se lit sur le gabarit seul. Rend la raison d'écart, ou null. L'ouverture voulue (`force`) passe. */
  private choixSurGabarit(g: InfoGabarit, partie: Partie): string | null {
    const ch = this.trame.choix;
    if (!ch || partie.force) return null;
    const niv = etiquettesDe(g.t).niveau;
    if (niv > ch.niveau) return `CG-03 niveau : niveau graphique ${niv} (${etiquettesDe(g.t).raisonsNiveau.join(", ")}) au-dessus du réglage ${ch.niveau}`;
    const m = margesConstantes(g.t);
    if (m) return `CG-04 marges : ${m}`;
    if (partie.repetitionVoulue) return null;
    for (const t of Poseur.templatesDe(g)) {
      const e = etiquettesDe(t);
      if (!e.reconnaissable) continue;
      const cle = this.famille(t);
      const u = this.usagesReconnaissables.get(cle) ?? 0;
      if (u >= REGLAGES_CHOIX.EMPLOIS_MAX_RECONNAISSABLE) return `répétition : ${cle} reconnaissable (${e.raisonReconnaissable}) déjà posé ${u} fois (CG-11)`;
      const max = Math.max(1, Math.floor(REGLAGES_CHOIX.PART_MAX_RECONNAISSABLES * Math.max(1, this.nbPlanches - 1)));
      if (this.totalReconnaissables >= max) return `répétition : déjà ${this.totalReconnaissables} gabarits reconnaissables (au plus ${max}, CG-11)`;
    }
    return null;
  }

  /** La photo de la partie la mieux notée (S-001), et sa note. */
  private mieuxNotee(partie: Partie): { i: number; note: number } | null {
    const notes = this.trame.choix?.notes;
    if (!notes) return null;
    let b: { i: number; note: number } | null = null;
    partie.photos.forEach((p, i) => { const s = notes[p.id]; if (typeof s === "number" && (!b || s > b.note)) b = { i, note: s }; });
    return b;
  }

  /** CG-02 et CG-08 : ce qui se lit sur l'affectation des photos aux cadres. Rend la raison d'écart, ou null. */
  private choixSurAffectation(partie: Partie, g: InfoGabarit, perm: number[]): string | null {
    const ch = this.trame.choix;
    if (!ch || partie.force) return null;
    const infos = partie.photos.map((p) => this.infos.get(p.id)!);
    for (let i = 0; i < infos.length; i++) if (aContreSens(infos[i].px, g.photos[perm[i]])) return `CG-02 contre-sens : ${partie.photos[i].id} irait à contre-sens dans son cadre`;
    if (!g.pages) {
      const rapports = new Array<number>(perm.length);
      perm.forEach((j, i) => { rapports[j] = infos[i].px.l / infos[i].px.h; });
      const r = photosVontAuGabarit(g.t, rapports);
      if (r) return `CG-02 proportions : ${r}`;
    }
    const b = this.mieuxNotee(partie);
    if (b && partie.photos.length > 1 && g.aireRel[perm[b.i]] < REGLAGES_CHOIX.AIRE_PLUS_GRAND) return `CG-08 la mieux notée : ${partie.photos[b.i].id} (${b.note.toFixed(2)}) n'aurait pas le plus grand cadre`;
    const page = 210 * 297;
    for (let i = 0; i < partie.photos.length; i++) {
      const s = ch.notes[partie.photos[i].id];
      const F = g.photos[perm[i]];
      if (typeof s === "number" && s >= REGLAGES_CHOIX.NOTE_PHOTO_FORTE && F.l * F.h < REGLAGES_CHOIX.PART_PAGE_PHOTO_FORTE * page) return `CG-08 vignette : ${partie.photos[i].id} (${s.toFixed(2)}) serait en vignette (${Math.round((F.l * F.h) / 100)} cm²)`;
    }
    return null;
  }

  /** CG-04 (suite) : un trou blanc dans le bloc de photos d'une page (DA-5, faute dure du contrôle) écarte la forme dès le premier tour,
   *  hors respiration voulue et page de titre (ouverture, itinéraire), comme le contrôle. Relâchable (CG-13), jamais compté en silence. */
  private choixSurTrou(partie: Partie, raisons: string[]): string | null {
    if (!this.trame.choix || partie.force || partie.respiration) return null;
    const idee = String(this.trame.planches.find((x) => x.n === partie.n)?.idee ?? "");
    if (idee === "ouverture" || idee === "itineraire") return null;
    const t = raisons.find((r) => r.startsWith("trou blanc de "));
    return t ? `CG-04 trou blanc : ${t}` : null;
  }

  /** CG-13 : TOUTES les règles relâchables qu'une forme enfreint (CG-03, CG-04, CG-02, CG-08), pour le prix du dernier recours. */
  private violationsRelachables(partie: Partie, g: InfoGabarit, perm: number[], raisons: string[]): string[] {
    const ch = this.trame.choix;
    if (!ch) return [];
    const v: string[] = [];
    const niv = etiquettesDe(g.t).niveau;
    if (niv > ch.niveau) v.push(`CG-03 niveau ${niv}`);
    const m = margesConstantes(g.t);
    if (m) v.push(`CG-04 marges : ${m}`);
    const t = this.choixSurTrou(partie, raisons);
    if (t) v.push(t);
    const infos = partie.photos.map((p) => this.infos.get(p.id)!);
    if (infos.some((x, i) => aContreSens(x.px, g.photos[perm[i]]))) v.push("CG-02 contre-sens");
    const b = this.mieuxNotee(partie);
    if (b && partie.photos.length > 1 && g.aireRel[perm[b.i]] < REGLAGES_CHOIX.AIRE_PLUS_GRAND) v.push("CG-08 la mieux notée hors du plus grand cadre");
    const page = 210 * 297;
    for (let i = 0; i < partie.photos.length; i++) {
      const s = ch.notes[partie.photos[i].id], F = g.photos[perm[i]];
      if (typeof s === "number" && s >= REGLAGES_CHOIX.NOTE_PHOTO_FORTE && F.l * F.h < REGLAGES_CHOIX.PART_PAGE_PHOTO_FORTE * page) v.push(`CG-08 vignette : ${partie.photos[i].id}`);
    }
    return v;
  }

  /** CG-02, CG-08 : au premier tour, ce que coûterait une affectation interdite, pour que la méthode hongroise la fuie avant le refus. */
  private orienter(partie: Partie, g: InfoGabarit, C: number[][]): void {
    const ch = this.trame.choix;
    if (!ch || partie.force) return;
    const P = REGLAGES_CHOIX.PEN_ORIENTE, page = 210 * 297;
    const b = this.mieuxNotee(partie);
    partie.photos.forEach((p, i) => {
      const info = this.infos.get(p.id)!;
      const s = ch.notes[p.id];
      for (let j = 0; j < C[i].length; j++) {
        const F = g.photos[j];
        if (aContreSens(info.px, F)) C[i][j] += P;
        if (b && b.i === i && partie.photos.length > 1 && g.aireRel[j] < REGLAGES_CHOIX.AIRE_PLUS_GRAND) C[i][j] += P;
        if (typeof s === "number" && s >= REGLAGES_CHOIX.NOTE_PHOTO_FORTE && F.l * F.h < REGLAGES_CHOIX.PART_PAGE_PHOTO_FORTE * page) C[i][j] += P;
      }
    });
  }

  /** 06/12 (CG-132, réglage `faisceau` seulement) : le premier tour est pur (partie, gabarit, précédent) : les suites du faisceau se le
   *  partagent. Copie rendue (les appelants allongent `raisons`). Sans le réglage, le calcul d'avant tel quel. */
  private readonly memoTour = new Map<string, ReturnType<Poseur["premierTourCalcule"]>>();
  private readonly clesParties = new WeakMap<Partie, string>();
  private clePartie(p: Partie): string {
    let k = this.clesParties.get(p);
    if (k === undefined) { k = JSON.stringify(p); this.clesParties.set(p, k); }
    return k;
  }
  private premierTour(partie: Partie, g: InfoGabarit, precedent: string | null): ReturnType<Poseur["premierTourCalcule"]> {
    if (!this.trame.faisceau) return this.premierTourCalcule(partie, g, precedent);
    const cle = `${this.clePartie(partie)}|${g.t.id}|${g.cible}|${precedent ?? ""}|${g.cale ? JSON.stringify(g.photos) : ""}`;
    let r = this.memoTour.get(cle);
    if (!r) { r = this.premierTourCalcule(partie, g, precedent); this.memoTour.set(cle, r); }
    return { ...r, perm: [...r.perm], raisons: [...r.raisons] };
  }
  private premierTourCalcule(partie: Partie, g: InfoGabarit, precedent: string | null): { perm: number[]; note: number; s1: number; raisons: string[]; pagesS1: number } {
    const n = partie.photos.length;
    const infos = partie.photos.map((p) => this.infos.get(p.id)!);
    const C: number[][] = [], E: number[][] = [];
    const poidsMax = Math.max(...partie.photos.map((p) => this.poidsDe(p)));
    for (let i = 0; i < n; i++) {
      C.push([]); E.push([]);
      for (let j = 0; j < n; j++) {
        const { editeur, extra } = this.coutPaire(infos[i], partie.photos[i], i, n, g, j, poidsMax);
        C[i].push(editeur + extra); E[i].push(extra);
      }
    }
    if (this.trame.choix) this.orienter(partie, g, C);
    /* CG-22 (C25, réglage `accords.table`) : chaque photo veut un emplacement (principale, accompagnement, détail, côté de son regard) */
    const tb = this.trame.accords?.table;
    const tagsIci = tb && !partie.force ? partie.photos.map((p) => tb.tags[p.id] ?? {}) : null;
    const coteDe = (j: number): "gauche" | "droite" | "pli" => (g.croisePli[j] ? "pli" : g.photos[j].x + g.photos[j].l / 2 < 210 ? "gauche" : "droite");
    if (tagsIci && n > 1) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = coutEmplacement(tagsIci[i], g.aireRel[j], coteDe(j)).cout; C[i][j] += c; E[i][j] += c; }
    /* CG-69 : une signature hors proposition voulue par la trame reçoit ses photos DANS L'ORDRE (l'ouverture, la page d'en face, le tirage) */
    const dansLOrdre = !!partie.force && g.t.id === partie.force && !!signatureHorsProposition(partie.force) && g.photos.length === n;
    const perm = n === 1 ? [0] : dansLOrdre ? partie.photos.map((_, i) => i) : hongrois(C);
    const parCadre: PhotoRef[] = new Array(n);
    perm.forEach((j, i) => { parCadre[j] = infos[i].ref; });
    const note = g.pages
      ? this.M.ops.noterGabarit(g.pages.gauche, parCadre.slice(0, g.pages.nPhotosG), null) + this.M.ops.noterGabarit(g.pages.droite, parCadre.slice(g.pages.nPhotosG), null)
      : this.M.ops.noterGabarit(g.t, parCadre, precedent);
    let extra = perm.reduce((s, j, i) => s + E[i][j], 0);
    const raisons: string[] = [];
    partie.photos.forEach((p, i) => {
      const j = perm[i];
      if (p.role === "heros" && g.aireRel[j] < 0.95) raisons.push(`héros ${p.id} pas dans le plus grand cadre`);
      if (p.role === "pleine" && (!g.seulSurPage[j] || g.partPage[j] < 0.9)) raisons.push(`${p.id} pas en pleine page`);
      if (p.role === "double" && !g.croisePli[j]) raisons.push(`${p.id} ne traverse pas le pli`);
      if (p.role !== "double" && g.croisePli[j]) raisons.push(`${p.id} traverse le pli sans que la trame le demande`);
      const dpi = this.dpiDans(infos[i], g.photos[j]);
      if (dpi < 150) raisons.push(`${p.id} à ${Math.round(dpi)} dpi`);
    });
    /* les textes : estimation de leur place et de leur encre (le second tour place vraiment) */
    const utilises = new Set<number>();
    const encres: Rect[] = [];
    let manquants = 0;
    const cadresIci = partie.photos.map((_, i) => g.photos[perm[i]]);
    const pagesVides = pagesDe(partie.cible).filter((pg) => !g.photos.some((f) => inter(f, COUPES[pg]) > 1));
    for (const { t, lie } of this.textesRanges(partie)) {
      const role = roleTexte(t.role);
      let pris = false;
      /* compositeur, règle DA 1 : à l'ouverture, le titre prend le PLUS GRAND cadre (le géant), jamais le petit titre de 9 mm */
      for (const tg of partie.force ? [...g.textes].sort((a, b) => (b.cadre.taille ?? 0) - (a.cadre.taille ?? 0)) : g.textes) {
        if (utilises.has(tg.index) || tg.role !== role) continue;
        if (lie >= 0 && !this.collee(tg.rect, cadresIci[lie])) continue;
        const a = this.cadreTexteAccepte(tg, t.contenu, g.photos, t.role);
        if (!a.ok) continue;
        utilises.add(tg.index); encres.push(a.encre); pris = true; break;
      }
      if (pris) continue;
      manquants++;
      if (lie < 0 && pagesVides.length && mots(t.contenu) <= REGLAGES_POSE.MOT_GEANT_MOTS_MAX && geantPermis(t)) {
        const zu = ZONES_UTILES[pagesVides[0]];
        const e = this.encre("titre", t.contenu, { l: zu.l, h: 130 }, 200);
        encres.push({ x: zu.x, y: zu.y + zu.h - e.h, l: e.l, h: e.h });
      }
    }
    extra += REGLAGES_POSE.PEN_TEXTE_AJOUTE_VIDE * manquants;
    if (manquants) raisons.push(`${manquants} texte(s) sans cadre dans le gabarit`);
    const pi = this.pagesImprimees(partie.cible, g.photos, encres, partie.serie);
    /* CG-21 (goût, 03/12) : quand la double porte un texte, la page peu imprimée le porte (au banc, un aplat sans texte se lit comme un oubli,
       le même aplat qui porte la date se lit comme voulu) */
    if (goutAllume(this.trame, "CG-21") && !partie.respiration && encres.length) for (const x of pi.pages) {
      if (x.part >= REGLAGES_BLANC.OCCUPATION_MAX || encres.some((e) => inter(e, COUPES[x.page as "gauche" | "droite"]) > 1)) continue;
      extra += REGLAGES_GOUT.PEN_PAGE_VIDE_SANS_TEXTE;
      raisons.push(`CG-21 : la page ${x.page}, imprimée à ${Math.round(x.part * 100)} %, ne porte pas le texte de la double`);
    }
    /* P3-01 : un cadre de texte du gabarit resté vide sur le papier est du blanc qui coûte */
    const blanc = g.textes.filter((tg) => !utilises.has(tg.index) && !tg.surPhoto).reduce((s2, tg) => s2 + aire(tg.rect), 0) / (210 * 297);
    /* DA-14 (H-04) : une bande de titre sans texte vrai : chaque cadre de texte hors photo resté vide coûte comme une forme dure (estimé ici,
       recompté au second tour sur les textes vraiment posés : il vit donc dans la part « pages » que le second tour remplace) */
    const bandesVides = this.trame.revue?.bandesVraies ? g.textes.filter((tg) => !utilises.has(tg.index) && !tg.surPhoto).length : 0;
    const pagesS1 = pi.cout + REGLAGES_POSE.W_CADRE_VIDE * blanc + REGLAGES_V2.PEN_BANDE_VIDE * bandesVides;
    extra += pagesS1;
    raisons.push(...pi.raisons);
    if (blanc > 0.03) raisons.push(`cadres de texte du gabarit laissés vides (${Math.round(blanc * 100)} % de page)`);
    /* compositeur, règle DA 5 : pas de trou blanc dans l'enveloppe des photos d'une page (hors respiration voulue) */
    if (!partie.respiration) for (const pg of pagesDe(partie.cible)) {
      const t = trouEnveloppe(g.photos, COUPES[pg]);
      if (t && t.h >= REGLAGES_POSE.TROU_H && t.l >= REGLAGES_POSE.TROU_L) { extra += REGLAGES_POSE.PEN_TROU_ENV; raisons.push(`trou blanc de ${Math.round(t.l * 100)} × ${Math.round(t.h * 100)} % sur la page ${pg}`); }
    }
    /* P2-06 : la série veut des cadres égaux et alignés ; un escalier coûte partout */
    const irr = this.irregularite(g);
    if (partie.serie) { extra += REGLAGES_POSE.W_SERIE * irr.serie; if (irr.serie > 0.15) raisons.push(`série posée sur des cadres inégaux ou désalignés (${irr.serie.toFixed(2)})`); }
    if (irr.escaliers) { extra += REGLAGES_POSE.PEN_ESCALIER * Math.min(2, irr.escaliers); raisons.push(`cadres en escalier (${irr.escaliers})`); }
    /* CG-18 (goût, 03/12, R01 du DA) : une photo FORTE commande ; posée à égalité avec une autre, la double coûte */
    if (goutAllume(this.trame, "CG-18") && n >= 2 && !partie.force && !partie.serie) {
      const b = this.mieuxNotee(partie);
      if (b && b.note >= REGLAGES_CHOIX.NOTE_PHOTO_FORTE) {
        const autre = Math.max(...perm.filter((_, i) => i !== b.i).map((j) => g.aireRel[j]));
        const rapport = g.aireRel[perm[b.i]] / Math.max(1e-6, autre);
        if (rapport < REGLAGES_GOUT.RAPPORT_HIERARCHIE) { extra += REGLAGES_GOUT.PEN_HIERARCHIE; raisons.push(`CG-18 : la photo forte ${partie.photos[b.i].id} n'a que ${rapport.toFixed(1)} fois la surface de la suivante`); }
      }
    }
    /* CG-22 : la table (les tags de la double préfèrent une forme, un ton, un niveau) ; CG-23 : le type du magazine déplace le mélange */
    if (tb && tagsIci) {
      const ct = coutTable(tagsIci, g.t);
      extra += ct.cout + MELANGE_NIVEAUX[tb.type][etiquettesDe(g.t).niveau];
      if (ct.lignes.length) raisons.push(`CG-22 : la double préfère une autre forme (${ct.lignes.join(", ")})`);
      if (n > 1) perm.forEach((j, i) => { const e = coutEmplacement(tagsIci[i], g.aireRel[j], coteDe(j)); if (e.lignes.length) raisons.push(`CG-22 : ${partie.photos[i].id} hors de sa place (${e.lignes.join(", ")})`); });
    }
    return { perm, note, s1: note + extra, raisons, pagesS1 };
  }

  /**
   * CG-26 (C25, réglage `accords.nuancier`) : le FOND de chaque double, dit (posé ou non, et pourquoi). Jamais clair sauf `fondClair` (banc :
   * le clair perd 10 fois sur 11) ; le profond de l'accord sur la page la MOINS imprimée, seulement si elle a du blanc (`FOND_PART_MAX`) ;
   * inversé quand cette page porte un texte (le texte passe au clair de l'accord) ; jamais sur une double dense (`FOND_DENSE_MAX`), une
   * double sur `FOND_RYTHME` au plus, jamais deux de suite (un fond déjà posé par M-07 compte). Ni la page 1, ni la dernière, ni une ouverture.
   */
  private fondsDesAccords(planches: Planche[], poses: PosePlanche[]): FondAccord[] {
    const coul = this.trame.accords!.couleur!;
    const A = REGLAGES_ACCORDS;
    const out: FondAccord[] = [];
    let dernier = -Infinity;
    const ecrit = (t: { contenu: string }) => !!t.contenu && !!t.contenu.trim() && !/^(Titre|Texte|Légende)$/.test(t.contenu);
    planches.forEach((pl, i) => {
      const n = poses[i]?.n ?? i;
      const dire = (cote: FondAccord["cote"], sorte: FondAccord["sorte"], raison: string) => {
        out.push({ planche: n, cote, sorte, raison });
        poses[i]?.ecarts.push(`CG-26 : ${sorte === "aucun" ? "pas de fond" : `fond ${sorte} page ${cote}`} : ${raison}`);
      };
      if (i === 0 || i === planches.length - 1) return;
      const idee = String(poses[i]?.idee ?? "");
      if (pl.fond?.gauche || pl.fond?.droite) {
        dernier = i;
        const cote = pl.fond.gauche ? "gauche" : "droite", v = pl.fond[cote];
        /* CG-76 (réglage `couleurUnique`) : la trace dit vrai : « profond » seulement pour le profond de l'accord, sinon une teinte de photo */
        const sorteM07: FondAccord["sorte"] = v === "aplatClair" || v === coul.clair ? "clair" : !this.trame.couleurUnique || v === "aplatSourd" || v === coul.profond ? "profond" : "teinte de photo";
        return dire(cote, sorteM07, this.trame.couleurUnique ? `posé par M-07 (page presque vide : obligatoire, hors rythme), ${sorteM07 === "teinte de photo" ? `${v}, pas une couleur de l'accord ${coul.id}` : `${sorteM07} de l'accord ${coul.id} « ${coul.nom} »`}` : "posé par M-07 (page presque vide : obligatoire, hors rythme)");
      }
      if (idee === "ouverture" || idee === "itineraire") return dire(null, "aucun", "page de titre");
      const nPh = poses[i].parties.flatMap((x) => x.photos).length;
      if (nPh > A.FOND_DENSE_MAX) return dire(null, "aucun", `double dense (${nPh} photos)`);
      if (i - dernier < A.FOND_RYTHME) return dire(null, "aucun", i - dernier === 1 ? "la double d'avant a déjà un fond" : `une double sur ${A.FOND_RYTHME} au plus`);
      const apres = planches[i + 1];
      if (i + 1 < planches.length - 1 && (apres?.fond?.gauche || apres?.fond?.droite)) return dire(null, "aucun", "la double d'après a déjà un fond");
      const parts = poses[i].parties.flatMap((x) => x.pages_imprimees ?? []).filter((x) => x.page === "gauche" || x.page === "droite").sort((a, b) => a.part - b.part || (a.page < b.page ? -1 : 1));
      const c = parts[0];
      if (!c || c.part >= A.FOND_PART_MAX) return dire(null, "aucun", `pas de blanc (page la moins imprimée à ${c ? Math.round(c.part * 100) : 100} %)`);
      const cote = c.page as "gauche" | "droite";
      if (pl.mode === "double" && (pl.double?.textes ?? []).some(ecrit)) return dire(null, "aucun", "le texte de la double est à cheval sur le fond");
      const d = pl.mode === "pages" ? pl[cote] : null;
      const textes = (d?.textes ?? []).filter(ecrit);
      const sorte: FondAccord["sorte"] = coul.fondClair ? "clair" : textes.length ? "inversé" : "profond";
      /* CG-74 (réglage `couleurUnique`) : sous le budget de couleur, CG-26 DÉCRIT sans poser (le budget est le seul juge) ; sans lui, il pose
         des RÔLES de l'accord (un fond suit le nuancier), et le texte passe au rôle clair */
      const uc = this.trame.couleurUnique;
      if (uc?.budget) { dernier = i; return dire(cote, sorte, `${coul.nom} (${coul.id}), page imprimée à ${Math.round(c.part * 100)} % : proposé, le budget de couleur tranche (CG-74)`); }
      pl.fond = { ...(pl.fond ?? {}), [cote]: uc ? (sorte === "clair" ? "aplatClair" : "aplatSourd") : sorte === "clair" ? coul.clair : coul.profond } as NonNullable<Planche["fond"]>;
      if (sorte === "inversé") for (const t of textes) t.couleur = (uc ? "aplatClair" : coul.clair) as typeof t.couleur;
      dernier = i;
      dire(cote, sorte, `${coul.nom} (${coul.id}), page imprimée à ${Math.round(c.part * 100)} %`);
    });
    return out;
  }

  /* ───── la répétition (P-13, P2-01) ───── */

  /** Les règles de répétition pour ces clés : jamais sur la planche voisine (dure) ; pas deux fois en trois planches ; 15 % au plus. */
  private repetition(cles: string[], partie: Partie, g?: InfoGabarit): string | null {
    if (partie.repetitionVoulue) return null;
    /* CG-64 (sous `rythme`) : une DOUBLE (gabarit de double, forme « deux pages », ou page droite qui achève sa gauche) dont la famille de
       types de pages revient dans la fenêtre de variété : relâchable (« répétition ») */
    const ft = this.trame.rythme && g ? this.familleIci(g, partie) : null;
    if (ft) {
      const proche = (this.usagesTypes.get(ft) ?? []).find((k) => k !== partie.index && Math.abs(k - partie.index) < REGLAGES_MAGAZINE_AZ.FENETRE_VARIETE);
      if (proche !== undefined) return `répétition : la découpe « ${ft} » déjà posée en planche ${proche} (CG-64, fenêtre de ${REGLAGES_MAGAZINE_AZ.FENETRE_VARIETE})`;
    }
    /* DA-7, rendu général (M-01) : 4 emplois par 48 pages, au prorata des pages */
    const max = Math.ceil((REGLAGES_POSE.MAX_FOIS * 2 * (this.nbPlanches - 1)) / 48);
    for (const id of cles) {
      const u = this.usages.get(id) ?? [];
      /* N-17 : une série (3 + 3 bandes) reprend son gabarit sur ses deux pages ; jamais sur la planche voisine */
      const voisine = u.find((k) => Math.abs(k - partie.index) === 1 || (k === partie.index && !partie.serie));
      if (voisine !== undefined) return `voisine : ${id} déjà posé en planche ${voisine}, jamais deux planches de suite`;
      const proche = u.find((k) => Math.abs(k - partie.index) < REGLAGES_POSE.FENETRE);
      if (proche !== undefined) return `répétition : ${id} déjà posé en planche ${proche}`;
      if (u.length >= max) return `répétition : ${id} déjà ${u.length} fois (au plus ${max}, 15 % des planches)`;
    }
    return null;
  }

  /* ───── les textes posés hors gabarit (P-09, P-10, P-12, P2-03, P2-05) ───── */

  private dimsTexte(role: RoleTexte, contenu: string, largeur: number): { h: number; taille: number; gras: boolean } {
    const n = [...contenu].length;
    if (role === "titre") {
      const lignes = Math.min(3, Math.max(1, Math.ceil((n * 5.8) / largeur)));
      return { h: lignes * 12.7 + 4, ...TAILLES.titre };
    }
    if (role === "texte") {
      const lignes = Math.max(1, Math.ceil((n * 1.65) / largeur));
      return { h: Math.max(8, lignes * 3.81 + 2), ...TAILLES.texte };
    }
    const lignes = Math.max(1, Math.ceil((n * 1.3) / largeur));
    return { h: Math.max(6, lignes * 3 + 2.5), ...TAILLES.legende };
  }

  /**
   * La place d'un texte que le gabarit n'a pas :
   *  0. une page sans photo : un texte de 6 mots au plus devient un MOT GÉANT (toute la largeur de la zone sûre, en bas comme le
   *     gabarit E-D4a), un texte plus long un bloc lisible de 130 mm (P2-03) ;
   *  1. une zone VIDE de la page ; une légende liée y est collée à sa photo (P2-05) ;
   *  2. sur une photo, jamais sur un visage, au plus 35 % de zone importante dessous, là où la photo laisse LIRE le texte (P2-05).
   */
  private placerTexte(
    t: TexteTrame, cible: Cible, cadres: Rect[], ids: string[], recs: Recadrage[], visages: Rect[], zones: (Rect | null)[], occupes: Rect[], lie: number, silhouettes: Rect[] = [],
  ): { rect: Rect; dims: { taille: number; gras: boolean }; role: RoleTexte; surPhoto: number; zoneSous: number; couleur: "blanc" | null; geant: boolean; alternatives: Alternative[] } | null {
    let role = roleTexte(t.role);
    const pages = pagesDe(cible);
    const F = lie >= 0 ? cadres[lie] : null;
    const PAS = 2.5;
    /* 0. le mot géant sur une page sans photo */
    const vides = pages.filter((pg) => !cadres.some((c) => inter(c, COUPES[pg]) > 1) && !occupes.some((o) => inter(o, COUPES[pg]) > 1));
    if (lie < 0 && vides.length) {
      const zu = ZONES_UTILES[vides[0]];
      if (mots(t.contenu) <= REGLAGES_POSE.MOT_GEANT_MOTS_MAX && geantPermis(t)) {
        const e = this.encre("titre", t.contenu, { l: zu.l, h: 130 }, 200);
        const h = Math.min(130, e.h + 4);
        return { rect: { x: zu.x, y: zu.y + zu.h - h, l: zu.l, h }, dims: { taille: 200, gras: true }, role: "titre", surPhoto: -1, zoneSous: 0, couleur: null, geant: true, alternatives: [] };
      }
      const e = this.encre("texte", t.contenu, { l: 130, h: 200 }, 16);
      const h = Math.min(zu.h, e.h + 4);
      return { rect: { x: zu.x, y: zu.y + (zu.h - h) / 2, l: 130, h }, dims: { taille: 16, gras: false }, role: "texte", surPhoto: -1, zoneSous: 0, couleur: null, geant: true, alternatives: [] };
    }
    if (role === "legende" && lie < 0 && mots(t.contenu) > 12) role = "texte";
    const largeurs = role === "legende" ? [F ? Math.min(120, Math.max(40, F.l)) : 85, 85, 60] : [175, 130, 85];
    let best: { rect: Rect; dims: { taille: number; gras: boolean }; s: number } | null = null;
    /* 1. une zone VIDE de la page (aucune photo à 4 mm, aucun autre texte à 3 mm) */
    for (const pg of pages) {
      const zu = ZONES_UTILES[pg];
      for (const w0 of largeurs) {
        const w = Math.min(w0, zu.l);
        const d = this.dimsTexte(role, t.contenu, w);
        for (let y = zu.y; y + d.h <= zu.y + zu.h + 1e-9; y += PAS) {
          for (let x = zu.x; x + w <= zu.x + zu.l + 1e-9; x += PAS) {
            const R: Rect = { x, y, l: w, h: d.h };
            if (cadres.some((c) => inter(R, grossir(c, 4)) > 0) || occupes.some((o) => inter(R, grossir(o, 3)) > 0)) continue;
            let s: number;
            if (F) {
              if (!this.collee(R, F)) continue;
              s = ecartRect(R, F) / REGLAGES_POSE.LEGENDE_COLLEE_MM + (R.y >= F.y + F.h - 1 ? 0 : 0.25) + Math.abs(R.x - F.x) / 200;
            } else {
              s = ((y - zu.y) / zu.h) * (role === "titre" ? 1 : 0.5) + (1 - w / 175) * 0.4 + (pg === "droite" ? 0.05 : 0);
            }
            if (!best || s < best.s) best = { rect: R, dims: d, s };
          }
        }
      }
    }
    if (best) return { rect: best.rect, dims: best.dims, role, surPhoto: -1, zoneSous: 0, couleur: null, geant: false, alternatives: [] };
    const surPhotos: (Alternative & { s: number; dims: { taille: number; gras: boolean }; couleur: "blanc" | null })[] = [];
    /* 2. sur une photo : un titre ou un texte de page sur une GRANDE photo, une légende liée sur la sienne */
    const plusGrande = Math.max(...cadres.map(aire));
    const ordre = cadres.map((c, k) => k)
      .filter((k) => k === lie || (lie < 0 && aire(cadres[k]) >= 0.5 * plusGrande))
      .sort((a, b) => (a === lie ? -1 : b === lie ? 1 : aire(cadres[b]) - aire(cadres[a])));
    for (const k of ordre) {
      const c = cadres[k];
      for (const pg of pages) {
        const zone = interRect(grossir(c, -4), ZONES_UTILES[pg]);
        if (!zone) continue;
        for (const w0 of largeurs) {
          const w = Math.min(w0, zone.l);
          if (w < 30) continue;
          const d = this.dimsTexte(role, t.contenu, w);
          for (let y = zone.y; y + d.h <= zone.y + zone.h + 1e-9; y += PAS) {
            for (let x = zone.x; x + w <= zone.x + zone.l + 1e-9; x += PAS) {
              const R: Rect = { x, y, l: w, h: d.h };
              if (visages.some((v) => inter(R, grossir(v, 3)) > 0)) continue;
              if (cadres.some((o, m) => m !== k && inter(R, grossir(o, 2)) > 0)) continue;
              if (occupes.some((o) => inter(R, grossir(o, 3)) > 0)) continue;
              const z = zones[k];
              const sous = z ? inter(R, z) / aire(R) : 0;
              if (sous > REGLAGES_POSE.ZONE_SOUS_TEXTE_MAX) continue;
              if (!this.titreLibre(R, silhouettes, z, role)) continue;
              const li = this.lisible(this.lisibilite(ids[k], c, recs[k], R), role);
              if (!li.ok) continue;
              let s = sous * 2;
              if (role === "legende" && k === lie) s += Math.abs(c.y + c.h - 4 - (R.y + R.h)) / 100;
              /* P3-02 : un titre cherche d'abord la zone calme du HAUT (le ciel) */
              else s += ((y - zone.y) / Math.max(1, zone.h)) * (role === "titre" ? 1.5 : 0.3) + (role === "titre" ? (1 - w / 175) * 0.8 : 0);
              surPhotos.push({ rect: R, dims: d, surPhoto: k, zoneSous: sous, s, couleur: li.couleur });
            }
          }
        }
      }
      if (lie >= 0 && surPhotos.some((x) => x.surPhoto === lie)) break;
    }
    if (!surPhotos.length) return null;
    surPhotos.sort((a, b) => a.s - b.s);
    const vues = new Set<string>();
    const alternatives: Alternative[] = [];
    for (const x of surPhotos) {
      const cle = `${x.surPhoto}|${Math.round(x.rect.x / 25)}|${Math.round(x.rect.y / 20)}|${Math.round(x.rect.l / 40)}`;
      if (vues.has(cle)) continue;
      vues.add(cle);
      alternatives.push({ rect: x.rect, surPhoto: x.surPhoto, zoneSous: x.zoneSous });
      if (alternatives.length >= 80) break;
    }
    const b0 = surPhotos[0];
    return { rect: b0.rect, dims: b0.dims, role, surPhoto: b0.surPhoto, zoneSous: b0.zoneSous, couleur: b0.couleur, geant: false, alternatives };
  }

  /* ───── le second tour : la disposition entière ───── */

  /** 06/12 (CG-132) : les formes construites, comptées (le budget du faisceau et de la réparation). Sous `faisceau`, une forme déjà
   *  construite pour la même partie, le même gabarit, la même affectation et le même premier tour se relit (copie profonde : la fin de
   *  `poserPartie` retouche la forme retenue). Sans le réglage, le calcul d'avant tel quel. */
  private evaluations = 0;
  private readonly memoConstruit = new Map<string, Construit>();
  private construire(partie: Partie, cand: Candidat): Construit {
    if (!this.trame.faisceau) { this.compterEvaluation(); return this.construireCalcule(partie, cand); }
    const cle = `${this.clePartie(partie)}|${cand.g.t.id}|${cand.g.cible}|${cand.perm.join(",")}|${cand.aplat ? `${cand.aplat.role}:${cand.aplat.base.id}` : ""}|${cand.s1}|${cand.pagesS1 ?? ""}`;
    const deja = this.memoConstruit.get(cle);
    if (deja) return structuredClone(deja);
    this.compterEvaluation();
    const k = this.construireCalcule(partie, cand);
    this.memoConstruit.set(cle, structuredClone(k));
    return k;
  }
  private compterEvaluation(): void { this.evaluations++; if (this.memo) this.memo.evaluations = (this.memo.evaluations ?? 0) + 1; }
  private construireCalcule(partie: Partie, cand: Candidat): Construit {
    const { aplat } = cand;
    const n = partie.photos.length;
    const infos = partie.photos.map((p) => this.infos.get(p.id)!);
    const ids = partie.photos.map((p) => p.id);
    const ecarts: string[] = [];
    /* CG-33 (réglage `geometrie`) : le cadre du héros se cale sur sa photo (la gouttière se déplace) AVANT les échanges (CG-28 c, CG-30) :
       un héros qui tient son cadre n'a plus à le céder à la photo qui y perd le moins */
    const cale = this.geometrieActif && !aplat && !partie.force ? this.calerLeHeros(cand.g, cand.perm, infos, ids) : null;
    const g = cale ?? cand.g;
    if (cale) ecarts.push(cale.cale!.dit);
    /* CG-28 (c) : une photo que son cadre recadre à l'aveugle, sans déformation possible, prend un autre cadre de la double qui lui va */
    const perm0 = this.trame.recadrage ? this.echangerPourLeSujet(g, cand.perm, infos, ids, ecarts) : cand.perm;
    /* CG-29, CG-30 (réglage `place`) : une personne en pied prend le cadre vertical d'une autre photo ; un paysage large quitte le plus
       petit cadre pour celui d'une photo qui accepte le détail ; seulement si l'échange n'abîme ni l'une ni l'autre */
    const perm = this.placeActif ? this.echangerPourLaPlace(g, perm0, infos, ids, ecarts) : perm0;
    const inv = new Array(n).fill(0);
    perm.forEach((j, i) => { inv[j] = i; });
    const pli = partie.cible === "double";
    const cadresIci = partie.photos.map((_, i) => g.photos[perm[i]]);

    /* 1. recadrages sans texte */
    const dessus = (j: number): Rect[] => g.photos.filter((f, k) => k > j && inter(f, g.photos[j]) > 0);
    let rec = infos.map((info, i) => this.meilleurRecadrage(info, g.photos[perm[i]], { pli: pli && g.croisePli[perm[i]], textes: [], dessus: dessus(perm[i]) }));
    const recs = () => rec.map((r) => r.bilan.recadrage);
    const visagesPlanche = (): Rect[] => infos.flatMap((info, i) => {
      const F = g.photos[perm[i]];
      const c = this.M.rec.cadrer(info.px, F, rec[i].bilan.recadrage);
      return info.visages.map((v) => interRect({ x: F.x + c.x + v.x * c.l, y: F.y + c.y + v.y * c.h, l: v.l * c.l, h: v.h * c.h }, F)).filter((r): r is Rect => !!r);
    });
    const zonesPlanche = (): (Rect | null)[] => infos.map((info, i) => {
      if (!info.zone) return null;
      const F = g.photos[perm[i]];
      const c = this.M.rec.cadrer(info.px, F, rec[i].bilan.recadrage);
      return interRect({ x: F.x + c.x + info.zone.x * c.l, y: F.y + c.y + info.zone.y * c.h, l: info.zone.l * c.l, h: info.zone.h * c.h }, F);
    });
    /* P3-02 : les silhouettes des personnes (visage 3 fois plus large, 7 fois plus haut vers le bas), repère planche, au recadrage courant */
    const silhouettesPlanche = (): Rect[] => infos.flatMap((info, i) => {
      const F = g.photos[perm[i]];
      const c = this.M.rec.cadrer(info.px, F, rec[i].bilan.recadrage);
      return info.visages.map((v) => {
        const l = v.l * REGLAGES_POSE.SILHOUETTE_LARGEUR, h = v.h * REGLAGES_POSE.SILHOUETTE_HAUTEUR;
        const n: Rect = { x: v.x + v.l / 2 - l / 2, y: v.y - v.h * 0.25, l, h };
        return interRect({ x: F.x + c.x + n.x * c.l, y: F.y + c.y + n.y * c.h, l: n.l * c.l, h: n.h * c.h }, F);
      }).filter((r): r is Rect => !!r);
    });
    /** la photo (index trame) sous un rectangle, s'il est posé dessus */
    const photoSous = (R: Rect): number => cadresIci.findIndex((F) => inter(F, R) > 0.95 * aire(R));

    /* 2. les textes de la trame dans les cadres du gabarit : même rôle, encre ni débordante ni à cheval sur une photo, jamais sur un
          visage ; sur une photo, seulement s'il s'y lit ; une légende liée, collée à sa photo */
    let vis = visagesPlanche();
    const utilises = new Set<number>();
    const bilansT: BilanTexte[] = [];
    const contenus = new Map<number, string>();
    const encresG = new Map<number, Rect>();
    const recolores = new Map<number, string>();
    /** CG-14 : les textes du gabarit GLISSÉS vers une zone calme (index du texte → déport, mm, repère planche). */
    const deplaces = new Map<number, { dx: number; dy: number }>();
    const aPlacer: { t: TexteTrame; lie: number }[] = [];
    for (const { t, lie } of this.textesRanges(partie)) {
      if (t.lie_a && n > 1 && lie < 0) ecarts.push(`texte « ${t.contenu} » lié à ${t.lie_a}, photo absente de la planche : traité comme un texte de page`);
      const role = roleTexte(t.role);
      let choix: { tg: TexteGabarit; encre: Rect } | null = null;
      /* compositeur, règle DA 1 : à l'ouverture, le titre prend le PLUS GRAND cadre (le géant), jamais le petit titre de 9 mm */
      for (const tg of partie.force ? [...g.textes].sort((a, b) => (b.cadre.taille ?? 0) - (a.cadre.taille ?? 0)) : g.textes) {
        if (utilises.has(tg.index) || tg.role !== role) continue;
        if (lie >= 0 && !this.collee(tg.rect, cadresIci[lie])) continue;
        const a = this.cadreTexteAccepte(tg, t.contenu, g.photos, t.role);
        if (!a.ok) continue;
        /* CG-14 (sous `niveauGraphique`) : sur une photo, seulement sur des cases froides ; sinon il glisse vers la place calme la plus
           proche de la même photo, sinon ce cadre n'est pas pris (la trace le dit) */
        let encre = a.encre, glisse = 0;
        if (this.trame.choix) {
          const k0 = photoSous(encre);
          if (k0 >= 0) {
            const pl = this.zoneCalme(infos[k0], cadresIci[k0], rec[k0].bilan.recadrage, encre, [...encresG.values()]);
            if (!pl.rect) { ecarts.push(`texte « ${t.contenu} » pas posé sur la photo ${ids[k0]} à la place du gabarit : ${pl.raison} (CG-14)`); continue; }
            if (pl.glisse) { encre = pl.rect; glisse = pl.glisse; }
          }
        }
        if (vis.some((v) => inter(grossir(v, 2), encre) > 0)) continue;
        const k = photoSous(encre);
        if (k >= 0 && !this.titreLibre(encre, silhouettesPlanche(), zonesPlanche()[k], role)) continue;
        if (k >= 0) {
          const li = this.lisible(this.lisibilite(ids[k], cadresIci[k], rec[k].bilan.recadrage, encre), role, Poseur.tonDe(tg.cadre.couleur));
          if (!li.ok) continue;
          if (!tg.cadre.couleur && li.couleur) recolores.set(tg.index, li.couleur);
        }
        if (glisse) {
          deplaces.set(tg.index, { dx: encre.x - a.encre.x, dy: encre.y - a.encre.y });
          ecarts.push(`texte « ${t.contenu} » glissé de ${glisse} mm vers une zone calme de la photo ${ids[k]} (CG-14)`);
        }
        choix = { tg, encre };
        break;
      }
      if (choix) {
        utilises.add(choix.tg.index);
        contenus.set(choix.tg.index, t.contenu);
        encresG.set(choix.tg.index, choix.encre);
        bilansT.push({ role: t.role, contenu: t.contenu, lie_a: t.lie_a ?? null, place: "gabarit", cadre: rect(choix.tg.rect) });
      } else aPlacer.push({ t, lie });
    }

    /* 3. les textes sans cadre : le mot géant d'une page sans photo, une zone vide, sinon une place lisible d'une photo */
    const ajoutes: Ajoute[] = [];
    const occupes = [...encresG.values()];
    for (const { t, lie } of aPlacer) {
      let pl = this.placerTexte(t, partie.cible, cadresIci, ids, recs(), vis, zonesPlanche(), occupes, lie, silhouettesPlanche());
      /* règle DA 8 : une légende ne se pose jamais DANS une photo */
      if (pl && pl.surPhoto >= 0 && roleTexte(t.role) === "legende") pl = null;
      if (!pl) {
        bilansT.push({ role: t.role, contenu: t.contenu, lie_a: t.lie_a ?? null, place: "sans-cadre" });
        ecarts.push(`texte « ${t.contenu} » (${t.role}) retiré : aucune place lisible, sans visage ni zone importante`);
        continue;
      }
      const cadreP: Cadre = { ...pl.rect, role: pl.role as RoleCadre, taille: pl.dims.taille, gras: pl.dims.gras, ...(pl.couleur ? { couleur: pl.couleur } : {}) };
      const e = this.encre(pl.role, t.contenu, pl.rect, pl.dims.taille);
      occupes.push(pl.geant ? { x: pl.rect.x, y: pl.rect.y + pl.rect.h - e.h - 2, l: e.l, h: e.h } : pl.rect);
      const bilan: BilanTexte = {
        role: pl.role !== t.role ? `${t.role} → ${pl.role}` : t.role, contenu: t.contenu, lie_a: t.lie_a ?? null,
        place: pl.surPhoto >= 0 ? "ajoute-sur-photo" : "ajoute-vide", cadre: rect(pl.rect),
        ...(pl.surPhoto >= 0 ? { sur_photo: ids[pl.surPhoto], zone_sous_texte: r3(pl.zoneSous) } : {}),
        ...(pl.couleur ? { couleur: "blanc (papier)" } : {}),
      };
      bilansT.push(bilan);
      const cote: "gauche" | "droite" = pl.rect.x + pl.rect.l / 2 < 210 ? "gauche" : "droite";
      ajoutes.push({
        rect: pl.rect, cadreG: this.M.mag.versGabarit(cadreP, g.pages ? cote : partie.cible, false), contenu: t.contenu, bilan,
        surPhoto: pl.surPhoto >= 0 ? ids[pl.surPhoto] : null, frame: pl.surPhoto >= 0 ? cadresIci[pl.surPhoto] : null,
        alternatives: pl.alternatives.map((x) => ({ rect: x.rect, photoId: ids[x.surPhoto], frame: cadresIci[x.surPhoto], zoneSous: x.zoneSous })),
        ...(g.pages ? { cote } : {}),
      });
    }

    /* 4. recadrages refaits sous les textes posés (un visage ne passe jamais sous un texte), puis la lisibilité VÉRIFIÉE au recadrage
          final : un texte qui ne se lit plus prend une autre place lisible, sinon il est retiré (écart) */
    if (occupes.length) {
      rec = infos.map((info, i) => this.meilleurRecadrage(info, g.photos[perm[i]], { pli: pli && g.croisePli[perm[i]], textes: occupes, dessus: dessus(perm[i]) }));
      vis = visagesPlanche();
    }
    const retires: string[] = [];
    for (const [index, e] of encresG) {
      const k = photoSous(e);
      if (k < 0) continue;
      const tg = g.textes.find((x) => x.index === index)!;
      const li = this.lisible(this.lisibilite(ids[k], cadresIci[k], rec[k].bilan.recadrage, e), tg.role, Poseur.tonDe(tg.cadre.couleur));
      const libre = this.titreLibre(e, silhouettesPlanche(), zonesPlanche()[k], tg.role)
        && (!this.trame.choix || this.zoneCalme(infos[k], cadresIci[k], rec[k].bilan.recadrage, e, [], false).rect !== null);
      if (li.ok && libre && !vis.some((v) => inter(grossir(v, 2), e) > 0)) { if (!tg.cadre.couleur) { if (li.couleur) recolores.set(index, li.couleur); else recolores.delete(index); } continue; }
      retires.push(contenus.get(index) ?? "");
      const b = bilansT.find((x) => x.place === "gabarit" && x.contenu === contenus.get(index));
      if (b) b.place = "sans-cadre";
      contenus.delete(index);
      recolores.delete(index);
    }
    for (const a of ajoutes) {
      if (!a.surPhoto || !a.frame) continue;
      const role = roleTexte(a.cadreG.role);
      const essais = [{ rect: a.rect, photoId: a.surPhoto, frame: a.frame }, ...a.alternatives];
      let pris: { rect: Rect; photoId: string; frame: Rect; couleur: "blanc" | null } | null = null;
      for (const x of essais) {
        const k = ids.indexOf(x.photoId);
        if (k < 0 || vis.some((v) => inter(grossir(v, 2), x.rect) > 0)) continue;
        if (occupes.some((o) => o !== a.rect && inter(o, x.rect) > 0)) continue;
        if (!this.titreLibre(x.rect, silhouettesPlanche(), zonesPlanche()[k], role)) continue;
        if (this.trame.choix && this.zoneCalme(infos[k], cadresIci[k], rec[k].bilan.recadrage, x.rect, [], false).rect === null) continue;   // CG-14
        const li = this.lisible(this.lisibilite(x.photoId, x.frame, rec[k].bilan.recadrage, x.rect), role);
        if (li.ok) { pris = { ...x, couleur: li.couleur }; break; }
      }
      if (!pris) {
        retires.push(a.contenu);
        a.contenu = "";
        a.bilan.place = "sans-cadre";
        continue;
      }
      if (pris.rect !== a.rect) {
        const cible: Cible = a.cote ?? partie.cible;
        const gg = this.M.mag.versGabarit({ ...a.cadreG, ...pris.rect }, cible, false);
        Object.assign(a.cadreG, { x: gg.x, y: gg.y, l: gg.l, h: gg.h });
        a.rect = pris.rect; a.frame = pris.frame; a.surPhoto = pris.photoId;
        a.bilan.cadre = rect(pris.rect); a.bilan.sur_photo = pris.photoId;
      }
      if (pris.couleur) { a.cadreG.couleur = pris.couleur; a.bilan.couleur = "blanc (papier)"; } else { delete a.cadreG.couleur; a.bilan.couleur = "encre"; }
    }
    for (const r of retires) ecarts.push(`texte « ${r} » retiré : au recadrage final, il ne se lit pas sur la photo ou tombe sur une silhouette (DA1-06, DA2 3.2)`);

    /* 5. la couleur d'un texte posé sur un APLAT (P-18) : l'encre si elle s'y lit, sinon le papier */
    const surAplat = !!(aplat && aplat.base && !g.decorRoles.includes(aplat.role));
    const decor = g.pages ? [] : surAplat
      ? this.M.mag.decorDe({ templateId: aplat!.base.id, photos: [], textes: [] }, partie.cible)
      : this.M.mag.decorDe({ templateId: g.t.id, photos: [], textes: [] }, partie.cible);
    const couleurSurAplat = (r: Rect): string | null => {
      if (!this.style || !decor.length) return null;
      const a = decor.find((x) => inter(x, r) > 0.5 * aire(r));
      if (!a) return null;
      const fond = this.style.couleurs[this.M.style.roleDeTeinte(a.teinte)];
      const enc = this.M.nuancier.contraste(this.style.couleurs.encre, fond), pap = this.M.nuancier.contraste(this.style.couleurs.papier, fond);
      return enc < 4.5 && pap > enc ? "blanc" : null;
    };
    for (const tg of g.textes) {
      if (!contenus.has(tg.index) || tg.cadre.couleur || photoSous(encresG.get(tg.index)!) >= 0) continue;
      const c = couleurSurAplat(tg.rect);
      if (c) recolores.set(tg.index, c);
    }
    for (const a of ajoutes) {
      if (a.surPhoto || !a.contenu) continue;
      const c = couleurSurAplat(a.rect);
      if (c) { a.cadreG.couleur = c as Cadre["couleur"]; a.bilan.couleur = c; }
    }
    for (const b of bilansT) if (b.place === "gabarit") {
      const tg = g.textes.find((x) => rect(x.rect).x === b.cadre?.x && rect(x.rect).y === b.cadre?.y);
      if (tg && recolores.has(tg.index)) b.couleur = recolores.get(tg.index);
    }
    const vivants = ajoutes.filter((a) => a.contenu);

    /* 6. les dispositions, au format exact de l'éditeur : un gabarit tel quel, ou RETOUCHÉ (cadres copiés dans `cadres`, l'id reste,
          le décor suit l'id) ; une forme « deux pages » donne deux dispositions de page (P2-01) */
    const mode: Construit["mode"] = surAplat ? "sur-aplat" : vivants.length || recolores.size || deplaces.size || g.cale ? "retouche" : "gabarit";
    const texteDe = (tg: TexteGabarit): TexteCadre => ({ contenu: contenus.get(tg.index) ?? "", taille: tg.role === "legende" ? Math.max(8, tg.cadre.taille ?? 8) : tg.cadre.taille ?? this.M.outils.TAILLE_DEFAUT[tg.role], gras: tg.cadre.gras ?? tg.role === "titre" });
    const aff = (j: number): Affectation => ({ photoId: ids[inv[j]], recadrage: rec[inv[j]].bilan.recadrage });
    /* CG-33 : un cadre calé (sa gouttière déplacée) est écrit dans la disposition, repère du gabarit */
    const calee = (j: number): boolean => !!g.cale && cadresChanges([g.cale.de[j]], [g.photos[j]]).length > 0;
    const retouche = (t: Template, premierTexte: number, ajouts: Ajoute[], j0 = 0, cibleT: Cible = partie.cible): Cadre[] | null => {
      let it = premierTexte, ip = j0, calees = false;
      const copies = t.cadres.map((c) => {
        if (c.role === "photo") {
          const j = ip++;
          if (!calee(j)) return { ...c };
          calees = true;
          const nc = this.M.mag.versGabarit({ ...c, ...g.photos[j] }, cibleT, false);
          return { ...c, x: nc.x, y: nc.y, l: nc.l, h: nc.h, ...(c.orientation ? { orientation: orientationDe(nc.l, nc.h) } : {}) };
        }
        const k = it++;
        const d = deplaces.get(k);
        /* CG-14 : le déport se lit en repère planche ; une page gauche (ou la gauche d'une forme « deux pages ») est en miroir */
        const miroirX = partie.cible === "gauche" || (!!g.pages && t === g.pages.gauche) ? -1 : 1;
        const bouge = d ? { x: Math.round((c.x + miroirX * d.dx) * 100) / 100, y: Math.round((c.y + d.dy) * 100) / 100 } : {};
        return recolores.has(k) ? { ...c, ...bouge, couleur: recolores.get(k) as Cadre["couleur"] } : { ...c, ...bouge };
      });
      const touche = calees || ajouts.length > 0 || [...recolores.keys(), ...deplaces.keys()].some((k) => k >= premierTexte && k < it);
      return touche ? [...copies, ...ajouts.map((a) => a.cadreG)] : null;
    };
    let disposition: Disposition | null = null;
    let pagesD: { gauche: Disposition; droite: Disposition } | undefined;
    if (g.pages) {
      const P = g.pages;
      const faire = (t: Template, j0: number, j1: number, t0: number, cote: "gauche" | "droite"): Disposition => {
        const ajouts = vivants.filter((a) => a.cote === cote);
        const photos: Affectation[] = [];
        for (let j = j0; j < j1; j++) photos.push(aff(j));
        const textes = [...g.textes.filter((tg) => tg.index >= t0 && tg.index < t0 + t.cadres.filter((c) => c.role !== "photo").length).map(texteDe), ...ajouts.map((a) => ({ contenu: a.contenu, taille: a.cadreG.taille ?? 10, gras: !!a.cadreG.gras }))];
        const cadres = retouche(t, t0, ajouts, j0, cote);
        /* M-58 (21/11) : un gabarit ENREGISTRÉ par l'atelier (« M-… », inconnu du serveur) garde la copie de ses cadres, comme
           `composerDisposition` (operations.ts) : sans elle, `contenuValide` refuse le magazine ENTIER et rien n'est sauvegardé */
        const propres = cadres ?? (t.origine === "atelier" ? t.cadres.map((c) => ({ ...c })) : null);
        return propres ? { templateId: t.id, photos, textes, cadres: propres } : { templateId: t.id, photos, textes };
      };
      pagesD = { gauche: faire(P.gauche, 0, P.nPhotosG, 0, "gauche"), droite: faire(P.droite, P.nPhotosG, n, P.nTextesG, "droite") };
    } else {
      const photos: Affectation[] = [];
      for (let j = 0; j < n; j++) photos.push(aff(j));
      const textesG = g.textes.map(texteDe);
      if (mode === "gabarit") disposition = g.t.origine === "atelier"
        ? { templateId: g.t.id, photos, textes: textesG, cadres: g.t.cadres.map((c) => ({ ...c })) }   // M-58
        : { templateId: g.t.id, photos, textes: textesG };
      else {
        const cadres = retouche(g.t, 0, vivants) ?? g.t.cadres.map((c) => ({ ...c }));
        const textes = [...textesG, ...vivants.map((a) => ({ contenu: a.contenu, taille: a.cadreG.taille ?? 10, gras: !!a.cadreG.gras }))];
        disposition = { templateId: surAplat ? aplat!.base.id : g.t.id, photos, textes, cadres };
      }
    }

    /* 7. le score final : premier tour (sans son estimation des pages), recadrages, textes, et la page imprimée RÉELLE */
    const encresFinales: Rect[] = [...[...encresG.entries()].filter(([i]) => contenus.has(i)).map(([, e]) => e), ...vivants.map((a) => {
      const e = this.encre(roleTexte(a.cadreG.role), a.contenu, a.rect, a.cadreG.taille ?? 10);
      return a.bilan.cadre && a.cadreG.taille === 200 ? { x: a.rect.x, y: a.rect.y + a.rect.h - e.h - 2, l: e.l, h: e.h } : { x: a.rect.x, y: a.rect.y, l: e.l, h: e.h };
    })];
    const pi = this.pagesImprimees(partie.cible, g.photos, encresFinales, partie.serie);
    const blancFinal = g.textes.filter((tg) => !contenus.has(tg.index) && !tg.surPhoto).reduce((s2, tg) => s2 + aire(tg.rect), 0) / (210 * 297);
    let score = cand.s1 - (cand.pagesS1 ?? 0) + rec.reduce((s, r) => s + r.cout, 0) + pi.cout + REGLAGES_POSE.W_CADRE_VIDE * blancFinal;
    /* CG-33 (réglage `geometrie`) : chaque point de rapport perdu au-delà du plafond souple coûte (`POIDS_PERTE`) */
    if (this.geometrieActif) score += REGLAGES_GEOMETRIE.POIDS_PERTE * infos.reduce((s2, info, i) => s2 + Math.max(0, perteRapport(g.photos[perm[i]], info.px) - REGLAGES_GEOMETRIE.PERTE_SOUPLE), 0);
    if (this.trame.revue?.bandesVraies) {
      const vides = g.textes.filter((tg) => !contenus.has(tg.index) && !tg.surPhoto).length;
      score += REGLAGES_V2.PEN_BANDE_VIDE * vides;
      if (vides) ecarts.push(`${vides} cadre(s) de texte hors photo laissé(s) vide(s) : aucune forme sans bande ne tenait (DA-14)`);
    }
    for (const b of bilansT) {
      if (b.place === "ajoute-vide") score += REGLAGES_POSE.PEN_TEXTE_AJOUTE_VIDE;
      else if (b.place === "ajoute-sur-photo") score += b.role === "legende" && b.lie_a && b.sur_photo === b.lie_a ? REGLAGES_POSE.PEN_LEGENDE_SUR_SA_PHOTO : REGLAGES_POSE.PEN_TEXTE_SUR_PHOTO;
      else if (b.place === "sans-cadre") score += REGLAGES_POSE.PEN_TEXTE_SANS_CADRE;
    }
    ecarts.push(...pi.raisons);
    const bilansP: BilanPhoto[] = partie.photos.map((p, i) => {
      const F = g.photos[perm[i]];
      return {
        id: p.id, role: p.role, poids: this.poidsDe(p), cadre: { ...rect(F), aire_rel: r2(g.aireRel[perm[i]]) },
        recadrage_editeur: { zoom: 1, dx: r2(rec[i].editeur.dx), dy: r2(rec[i].editeur.dy) }, ...rec[i].bilan,
      };
    });
    /* CG-07 : une photo posée par-dessus ne cache jamais un sujet (cases chaudes de la carte de chaleur, zone, visages ; sans carte : refusé) */
    partie.photos.forEach((_, i) => {
      const j = perm[i], F = g.photos[j];
      const dessusR = g.photos.filter((f, q) => q > j && inter(f, F) > 1).map((f) => interRect(f, F)).filter((r): r is Rect => !!r);
      if (!dessusR.length) return;
      const info = infos[i];
      const c = this.M.rec.cadrer(info.px, F, rec[i].bilan.recadrage);
      const enFraction = (r: Rect): Rect => ({ x: (r.x - F.x - c.x) / c.l, y: (r.y - F.y - c.y) / c.h, l: r.l / c.l, h: r.h / c.h });
      const raison = sujetCache(info.chaleur, info.zone, info.visages, dessusR.map(enFraction));
      if (raison) { bilansP[i].sujet_cache = raison; ecarts.push(`${bilansP[i].id} : ${raison} (CG-07)`); }
    });
    for (const b of bilansP) {
      if (b.visages_coupes) ecarts.push(`${b.id} : ${b.visages_coupes} visage(s) coupé(s) : AUCUNE forme du classement ne le garde entier (règle dure P3-00)`);
      if (b.visages_hors_secondaires) ecarts.push(`${b.id} : ${b.visages_hors_secondaires} visage(s) d'une personne secondaire au bord laissé(s) hors du cadre`);
      if (b.visages_pli) ecarts.push(`${b.id} : un visage reste dans le pli`);
      if (b.visages_sous_texte) ecarts.push(`${b.id} : un visage reste sous un texte`);
      if (b.visages_sous_photo) ecarts.push(`${b.id} : un visage reste sous une photo posée par-dessus`);
      if (b.zone_cachee > 0.25) ecarts.push(`${b.id} : ${Math.round(b.zone_cachee * 100)} % de sa zone importante sous une photo posée par-dessus`);
      if (b.visages_hors) ecarts.push(`${b.id} : ${b.visages_hors} visage(s) principal(aux) hors du cadre : aucune forme ne le garde (règle dure P3-00)`);
      if (b.dpi < 150) ecarts.push(`${b.id} : ${b.dpi} dpi (sous 150) : aucune forme du classement ne la tient au-dessus sans perdre davantage (rôle, visage, page vide)`);
      else if (b.role === "pleine" && b.dpi < this.M.outils.SEUIL_DPI) ecarts.push(`${b.id} : pleine page à ${b.dpi} dpi (sous ${this.M.outils.SEUIL_DPI})`);
      else if (b.dpi < this.M.outils.SEUIL_DPI) ecarts.push(`${b.id} : ${b.dpi} dpi à cette taille, sous le seuil de l'éditeur (${this.M.outils.SEUIL_DPI})`);
      if ((b.cadre.l * b.cadre.h) / 100 < REGLAGES_POSE.AIRE_MIN_CM2) ecarts.push(`${b.id} : imprimée en vignette (${Math.round((b.cadre.l * b.cadre.h) / 100)} cm², moins de ${REGLAGES_POSE.AIRE_MIN_CM2})`);
    }
    /* CG-28 (b) : pour chaque photo au recadrage aveugle, le cadre déformé qui la garderait (posé après le choix de la forme, `poserPartie`) :
       grandi dans le blanc, ou sur la place que le voisin de sa rangée lui cède ; jamais rétréci */
    let souples: Construit["souples"];
    if (this.trame.recadrage && bilansP.some((b) => b.recadrage_aveugle || b.recadrage_serre)) {
      souples = new Map();
      const textesPosees: Rect[] = [...g.textes.filter((tg) => contenus.has(tg.index)).map((tg) => tg.rect), ...vivants.map((a) => a.rect)];
      partie.photos.forEach((p, i) => {
        if (!bilansP[i].recadrage_aveugle && !bilansP[i].recadrage_serre) return;
        const F = g.photos[perm[i]];
        const autres = [...g.photos.filter((_, j) => j !== perm[i]), ...textesPosees].filter((o) => inter(o, F) <= 0);
        /* les voisins qui peuvent céder : chacun garde sa borne (un sujet inconnu) ou ce qu'il perd déjà (des visages) */
        const ids2: string[] = [];
        const voisins: VoisinCadre[] = [];
        partie.photos.forEach((q, k) => {
          if (k === i) return;
          const bq = bilansP[k], iq = infos[k];
          const connu = sujetConnu(iq.visages.length, iq.proteges);
          ids2.push(q.id);
          voisins.push({ rect: g.photos[perm[k]], px: iq.px, retraitMax: connu || bq.recadrage_aveugle ? bq.coupe.part : Math.max(bq.coupe.part, retraitMaxSansSujet(iq.px)) });
        });
        const sp = cadreSouple(F, infos[i].px, autres, this.limiteDe(g, F), voisins);
        if (!sp) { souples!.set(p.id, null); return; }
        const cedes = sp.voisins.map((v) => ({ id: ids2[v.index], rect: v.rect }));
        /* un voisin qui cède ne doit pas laisser de trou blanc (DA-5) ni couper un visage : sinon, pas de réparation ici */
        if (cedes.length) {
          const parCadre = new Map(cedes.map((c) => [perm[ids.indexOf(c.id)], c.rect]));
          const rects = g.photos.map((r, j) => (j === perm[i] ? sp.rect : parCadre.get(j) ?? r));
          const trou = !partie.respiration && pagesDe(partie.cible).some((pg) => { const t = trouEnveloppe(rects, COUPES[pg]); return !!t && t.h >= REGLAGES_POSE.TROU_H && t.l >= REGLAGES_POSE.TROU_L; });
          const blesse = cedes.some((c) => {
            const e = this.meilleurRecadrage(this.infos.get(c.id)!, c.rect, { pli: partie.cible === "double" && c.rect.x < 205 && c.rect.x + c.rect.l > 215, textes: textesPosees, dessus: [] }).bilan;
            return e.visages_coupes + e.visages_hors + e.personnes_coupees > 0 || !!e.recadrage_aveugle;
          });
          if (trou || blesse) { souples!.set(p.id, null); return; }
        }
        souples!.set(p.id, { rect: sp.rect, grandi: sp.grandi, voisins: cedes });
      });
    }
    return {
      disposition, ...(pagesD ? { pages: pagesD } : {}), score, photos: bilansP, textes: bilansT, mode, aplatDe: surAplat ? aplat!.base.id : undefined,
      ajoutes: vivants, ecarts, couverturePages: pi.pages, ...(souples ? { souples } : {}),
    };
  }

  /** CG-28 (c) : l'échange de cadres, avant tout le reste de la pose. Seulement pour une photo au recadrage aveugle que (b) ne répare pas ;
   *  l'échange est gardé s'il ne rend aucune des deux photos aveugle et ne coupe pas davantage une photo à visages ; le moins coûteux gagne. */
  private echangerPourLeSujet(g: InfoGabarit, perm0: readonly number[], infos: readonly InfoPhoto[], ids: readonly string[], ecarts: string[]): number[] {
    const perm = [...perm0];
    const connu = (i: number) => sujetConnu(infos[i].visages.length, infos[i].proteges);
    const retrait = (i: number, j: number) => partRetiree(infos[i].px, g.photos[j].l / g.photos[j].h);
    /* le recadrage que (a) poserait dans ce cadre, jugé comme au bilan : zone lue entamée hors du bas, ou tout le cadre compte */
    const rc = this.trame.recadrage!;
    const aveugle = (i: number, j: number) => {
      const info = infos[i], F = g.photos[j], lue = info.lue;
      if (connu(i) || retrait(i, j) <= retraitMaxSansSujet(info.px) + 1e-9) return false;
      const air = boiteEnRect(rc.air?.[info.id]) ?? info.zone;
      const win = this.fenetre(info, F, recadrageSujetLu(info.px, F, air, lue));
      return !info.vueLarge && estAveugle({ px: info.px, part: retrait(i, j), win, lue, toutLeCadre: rc.toutLeCadre.includes(info.id), connu: false });
    };
    const textes = g.textes.map((t) => t.rect);
    const reparable = (i: number, j: number) => {
      const F = g.photos[j];
      return !!cadreSouple(F, infos[i].px, [...g.photos.filter((_, q) => q !== j), ...textes].filter((o) => inter(o, F) <= 0), this.limiteDe(g, F));
    };
    const sain = (i: number, j: number) => {
      const F = g.photos[j], avant = this.dpiDans(infos[i], g.photos[perm0[i]]);
      const b = this.meilleurRecadrage(infos[i], F, { pli: F.x < 205 && F.x + F.l > 215, textes, dessus: [] }).bilan;
      return b.visages_coupes + b.visages_hors + b.personnes_coupees === 0 && b.zone_perdue <= REGLAGES_CHOIX.ZONE_ENTAMEE_MAX + 1e-9
        && (b.dpi >= 150 || b.dpi >= avant - 1);
    };
    for (let i = 0; i < perm.length; i++) {
      if (!aveugle(i, perm[i]) || reparable(i, perm[i])) continue;
      let best = -1, cout = Infinity;
      for (let k = 0; k < perm.length; k++) {
        if (k === i || aveugle(i, perm[k]) || aveugle(k, perm[i])) continue;
        if (connu(k) && retrait(k, perm[i]) > Math.max(retrait(k, perm[k]), retraitMaxSansSujet(infos[k].px)) + 1e-9) continue;
        /* seconde passe : l'échange ne doit rien abîmer d'autre (visage, personne, cœur de la zone, définition), pour l'une ni l'autre */
        if (!sain(i, perm[k]) || !sain(k, perm[i])) continue;
        const c = retrait(i, perm[k]) + retrait(k, perm[i]);
        if (c < cout - 1e-9) { cout = c; best = k; }
      }
      if (best < 0) continue;
      const avant = retrait(i, perm[i]);
      [perm[i], perm[best]] = [perm[best], perm[i]];
      ecarts.push(`${ids[i]} : son cadre la recadrait de ${Math.round(avant * 100)} % sans sujet connu ; échangée avec ${ids[best]} (CG-28)`);
    }
    return perm;
  }

  /** CG-29 à CG-32 : la place n'est lue qu'avec son réglage ET le recadrage v2.1. */
  /** CG-74 (réglage `couleurUnique`) : l'accord retenu, seul plan de couleur ; null hors réglage ou sans accord. */
  private get accordUnique(): AccordDuMagazine | null {
    const c = this.trame.accords?.couleur;
    return this.trame.couleurUnique && c ? { id: c.id, nom: c.nom, clair: c.clair, profond: c.profond } : null;
  }
  private get placeActif(): boolean { return !!this.trame.place && !!this.trame.recadrage; }

  /** CG-33 à CG-36 : la géométrie n'est lue qu'avec son réglage, la place ET le recadrage v2.1. */
  private get geometrieActif(): boolean { return this.placeActif && !!this.trame.geometrie; }

  /** CG-33, CG-34 : la photo `info` accepte-t-elle de passer du cadre `a` au cadre `b` ? Ni visage, ni personne coupés de plus, la zone pas
   *  plus entamée (ou sous `ZONE_ENTAMEE_MAX`), pas de recadrage aveugle de plus, pas plus retirée que sa borne (ou qu'avant), aucun côté
   *  protégé rogné davantage, la définition tenue. */
  private readonly bilansMemo = new Map<string, ReturnType<Poseur["evaluer"]>["bilan"]>();
  private bilanMemo(info: InfoPhoto, F: Rect): ReturnType<Poseur["evaluer"]>["bilan"] {
    const cle = `${info.id}|${F.x}|${F.y}|${F.l}|${F.h}`;
    let b = this.bilansMemo.get(cle);
    if (!b) { b = this.bilanDans(info, F); this.bilansMemo.set(cle, b); }
    return b;
  }
  private accepteCadre(info: InfoPhoto, a: Rect, b: Rect): boolean {
    const o = this.bilanMemo(info, a), e = this.bilanMemo(info, b);
    if (e.visages_coupes + e.visages_hors + e.personnes_coupees > o.visages_coupes + o.visages_hors + o.personnes_coupees) return false;
    if (e.zone_perdue > Math.max(o.zone_perdue, REGLAGES_CHOIX.ZONE_ENTAMEE_MAX) + 1e-9) return false;
    if (e.recadrage_aveugle && !o.recadrage_aveugle) return false;
    if (e.coupe.part > Math.max(o.coupe.part, retraitMaxSansSujet(info.px)) + 1e-9) return false;
    const pr = info.proteges;
    if (pr && (["gauche", "droite", "haut", "bas"] as const).some((c) => pr[c] && e.coupe[c] > o.coupe[c] + 1e-3)) return false;
    return e.dpi >= 150 || e.dpi >= o.dpi - 1;
  }

  /**
   * CG-33 (MQ-N01, MQ-N02) : le cadre du HÉROS (le plus grand du gabarit, avec la photo que le premier tour y met) perd plus que
   * `PERTE_SOUPLE` de son rapport : sa gouttière se déplace (`deplacerGouttiere`), toute sa colonne (ou sa rangée) grandit, celle d'en face
   * rétrécit du même pas, jusqu'à ce que la perte passe sous le plafond souple, sinon aussi loin que les voisins le permettent. Un voisin
   * garde un module de côté (`MODULE_MIN_MM`), une photo de personnes sa taille M-08, aucun cadre ne passe sous `PART_MIN_CADRE` (CG-31) ni
   * au-delà de `PERTE_DURE` (ou de ce qu'il perdait), aucune photo n'y perd son sujet (`accepteCadre`), aucun cadre ne mord un texte du
   * gabarit. Le héros ne rétrécit jamais. Null si rien ne bouge (ou si le gain est sous `GAIN_MIN`).
   */
  private calerLeHeros(g: InfoGabarit, perm: readonly number[], infos: readonly InfoPhoto[], ids: readonly string[]): InfoGabarit | null {
    const GE = REGLAGES_GEOMETRIE;
    if (g.rotation || g.photos.length < 2 || perm.length !== g.photos.length) return null;
    let jH = 0;
    g.aireRel.forEach((a, j) => { if (a > g.aireRel[jH] + 1e-9) jH = j; });
    const iH = perm.indexOf(jH);
    if (iH < 0) return null;
    const info = infos[iH], F = g.photos[jH];
    const p0 = perteRapport(F, info.px);
    if (p0 <= GE.PERTE_SOUPLE + 1e-9) return null;
    const inv: number[] = new Array(g.photos.length).fill(-1);
    perm.forEach((j, i) => { inv[j] = i; });
    const textes = g.textes.map((t) => t.rect);
    const valide = (rects: Rect[]): boolean => {
      for (const k of cadresChanges(g.photos, rects)) {
        const i = inv[k];
        if (i < 0) return false;
        const a = g.photos[k], b = rects[k], ph = infos[i];
        const cote = (r: Rect) => Math.min(r.l, r.h);
        if (k !== jH) {
          if (cote(b) < GE.MODULE_MIN_MM - 1e-6 && cote(b) < cote(a)) return false;
          if ((ph.personnes >= 1 || ph.visages.length) && ((cote(b) < REGLAGES_POSE.PERSONNES_COTE_MIN && cote(b) < cote(a)) || (aire(b) < REGLAGES_POSE.PERSONNES_AIRE_MIN && aire(b) < aire(a)))) return false;
          if (aire(b) < aire(a) && cadreTropPetit(b)) return false;
          if (perteRapport(b, ph.px) > Math.max(perteRapport(a, ph.px), GE.PERTE_DURE) + 1e-9) return false;
        }
        if (textes.some((t) => inter(b, t) > inter(a, t) + 1e-6)) return false;
        if (!this.accepteCadre(ph, a, b)) return false;
      }
      return true;
    };
    let best: { rects: Rect[]; perte: number; cote: Cote; d: number } | null = null;
    for (const cote of cotesPourLaPhoto(F, info.px)) {
      const vise = Math.ceil(croissanceVisee(F, info.px, cote, GE.PERTE_SOUPLE));
      if (vise < 1) continue;
      const essai = (d: number): Rect[] | null => { const r = deplacerGouttiere(g.photos, jH, cote, d); return r && valide(r) ? r : null; };
      let d = vise, r = essai(d);
      /* le plus grand pas que les voisins acceptent (dichotomie : un pas refusé l'est aussi au-delà) */
      if (!r) {
        let lo = 0, hi = vise;
        while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (essai(m)) lo = m; else hi = m; }
        d = lo; r = d > 0 ? essai(d) : null;
      }
      if (!r) continue;
      const p = perteRapport(r[jH], info.px);
      if (p > p0 - GE.GAIN_MIN + 1e-9) continue;
      if (!best || p < best.perte - 1e-9) best = { rects: r, perte: p, cote, d };
    }
    if (!best) return null;
    /* le héros calé doit y être SAIN (ni visage, ni personne coupés, ni zone entamée au-delà de `ZONE_ENTAMEE_MAX`, ni recadrage aveugle) :
       sinon le gabarit reste tel quel, sa faute aussi (au banc : un calage à moitié rendait une forme fautive meilleure qu'une autre) */
    const bh = this.bilanMemo(info, best.rects[jH]);
    if (bh.visages_coupes + bh.visages_hors + bh.personnes_coupees > 0 || bh.zone_perdue > REGLAGES_CHOIX.ZONE_ENTAMEE_MAX + 1e-9 || bh.recadrage_aveugle) return null;
    const mots: Record<Cote, string> = { gauche: "vers la gauche", droite: "vers la droite", haut: "vers le haut", bas: "vers le bas" };
    const voisins = cadresChanges(g.photos, best.rects).filter((k) => k !== jH && inv[k] >= 0).map((k) => ids[inv[k]]);
    return this.avecCadres(g, best.rects, `${ids[iH]} : la gouttière de son cadre se déplace de ${best.d} mm ${mots[best.cote]}${voisins.length ? ` (${voisins.join(", ")} ${voisins.length > 1 ? "cèdent" : "cède"} la place)` : ""} : elle perd ${Math.round(best.perte * 100)} % de son rapport au lieu de ${Math.round(p0 * 100)} % (CG-33)`);
  }

  /** Le bilan qu'aurait la photo `info` dans le cadre `F` (sans texte, sans photo par-dessus). */
  private bilanDans(info: InfoPhoto, F: Rect): ReturnType<Poseur["evaluer"]>["bilan"] {
    return this.meilleurRecadrage(info, F, { pli: F.x < 205 && F.x + F.l > 215, textes: [], dessus: [] }).bilan;
  }

  /** La photo reste-t-elle saine dans ce cadre ? Aucun visage ni personne coupés, la zone pas plus entamée que `ZONE_ENTAMEE_MAX`, pas de
   *  recadrage aveugle (CG-28), pas plus retirée que sa borne de recadrage (ou que dans son cadre d'avant), et la définition tenue (150 dpi,
   *  ou ce qu'elle avait déjà). */
  private saineDans(info: InfoPhoto, F: Rect, dpiAvant: number, partAvant: number): boolean {
    const b = this.bilanDans(info, F);
    return b.visages_coupes + b.visages_hors + b.personnes_coupees === 0 && b.zone_perdue <= REGLAGES_CHOIX.ZONE_ENTAMEE_MAX + 1e-9 && !b.recadrage_aveugle
      && b.coupe.part <= Math.max(partAvant, retraitMaxSansSujet(info.px)) + 1e-9 && (b.dpi >= 150 || b.dpi >= dpiAvant - 1);
  }

  /**
   * CG-29, CG-30 : l'ÉCHANGE de cadres, avant le reste de la pose (comme CG-28 c). (CG-29) Une photo en pied dans un cadre couché qui la
   * coupe prend le cadre vertical d'une autre photo. (CG-30) Un paysage large dans un cadre détail prend le cadre plus grand d'une photo que la
   * lecture dit détail. L'échange n'est gardé que si chacune des deux photos reste saine dans son nouveau cadre ; le plus grand cadre gagne.
   */
  private echangerPourLaPlace(g: InfoGabarit, perm0: readonly number[], infos: readonly InfoPhoto[], ids: readonly string[], ecarts: string[]): number[] {
    const perm = [...perm0];
    const n = perm.length;
    const dpi = (i: number, j: number) => this.dpiDans(infos[i], g.photos[j]);
    const part = (i: number, j: number) => this.bilanDans(infos[i], g.photos[j]).coupe.part;
    const echangeSain = (i: number, k: number) => this.saineDans(infos[i], g.photos[perm[k]], dpi(i, perm[i]), part(i, perm[i])) && this.saineDans(infos[k], g.photos[perm[i]], dpi(k, perm[k]), part(k, perm[k]));
    for (let i = 0; i < n; i++) {
      const info = infos[i], F = g.photos[perm[i]];
      if (!info.enPied || !cadreCouche(F)) continue;
      const b = this.bilanDans(info, F);
      if (!enPiedCoupe(true, F, b, REGLAGES_CHOIX.ZONE_ENTAMEE_MAX)) continue;
      let best = -1, aire0 = -1;
      for (let k = 0; k < n; k++) {
        const Fk = g.photos[perm[k]];
        if (k === i || cadreCouche(Fk) || !echangeSain(i, k)) continue;
        if (Fk.l * Fk.h > aire0) { aire0 = Fk.l * Fk.h; best = k; }
      }
      if (best < 0) continue;
      [perm[i], perm[best]] = [perm[best], perm[i]];
      ecarts.push(`${ids[i]} : une personne en pied coupée par un cadre couché ; échangée avec ${ids[best]}, dont le cadre est vertical (CG-29)`);
    }
    /* CG-33 (réglage `geometrie`) : le héros qui tient son cadre (le plus grand, sous `PERTE_DURE`) ne le cède jamais à un paysage : son cadre
       s'est calé sur lui ; c'est le paysage qui reste dans le sien (au banc : le perroquet relégué en vignette, la jetée au grand cadre) */
    const jH = g.aireRel.reduce((m, a, j) => (a > g.aireRel[m] + 1e-9 ? j : m), 0);
    const heros = (k: number) => this.geometrieActif && perm[k] === jH && perteRapport(g.photos[jH], infos[k].px) <= REGLAGES_GEOMETRIE.PERTE_DURE + 1e-9;
    if (n > 1) for (let i = 0; i < n; i++) {
      if (!infos[i].large || !cadreDetail(g.aireRel[perm[i]])) continue;
      let best = -1, aire0 = g.aireRel[perm[i]];
      for (let k = 0; k < n; k++) {
        if (k === i || heros(k) || !infos[k].detailOk || g.aireRel[perm[k]] <= aire0 + 1e-9 || !echangeSain(i, k)) continue;
        aire0 = g.aireRel[perm[k]]; best = k;
      }
      if (best < 0) continue;
      [perm[i], perm[best]] = [perm[best], perm[i]];
      ecarts.push(`${ids[i]} : un paysage en plan large dans le plus petit cadre ; échangé avec ${ids[best]}, une photo de détail (CG-30)`);
    }
    return perm;
  }

  /** CG-30, CG-31 : ce qui reste mal placé dans une forme construite (un demi-point chacun au choix, `POIDS_PLACE`) : un paysage large en
   *  cadre détail, un cadre sous la surface minimale qui ne peut pas grandir sans se déformer (`agrandirSansDeformer`). */
  private malPlaces(k: Construit, g: InfoGabarit): { paysages: string[]; petits: string[]; etroits: string[]; residuelles: string[] } {
    const paysages: string[] = [], petits: string[] = [], etroits: string[] = [], residuelles: string[] = [];
    /* CG-33, CG-36 (réglage `geometrie`) : un cadre trop étroit pour sa photo (au-delà de `PERTE_DURE`), une vue en bande résiduelle */
    if (this.geometrieActif) {
      for (const b of k.photos) { const info = this.infos.get(b.id); if (info && perteRapport(b.cadre, info.px) > REGLAGES_GEOMETRIE.PERTE_DURE + 1e-9) etroits.push(b.id); }
      for (const j of bandesResiduelles(k.photos.map((b) => b.cadre))) if (this.infos.get(k.photos[j].id)?.large) residuelles.push(k.photos[j].id);
    }
    const rects = k.photos.map((b) => b.cadre as Rect);
    const textes = [...k.textes.filter((t) => t.place !== "sans-cadre" && t.cadre).map((t) => t.cadre as Rect), ...g.textes.map((t) => t.rect)];
    k.photos.forEach((b, i) => {
      const info = this.infos.get(b.id);
      if (info && paysageEnDetail(!!info.large, b.cadre.aire_rel, k.photos.length)) paysages.push(b.id);
      if (!cadreTropPetit(b.cadre)) return;
      const pg = pageDuCadre(b.cadre);
      /* un cadre posé sur une autre photo (forme chevauchée) ne grandit pas : il en couvrirait davantage */
      const surUneAutre = rects.some((o, j) => j !== i && inter(o, b.cadre) > 0);
      const autres = [...rects.filter((_, j) => j !== i), ...textes].filter((o) => inter(o, b.cadre) <= 0);
      if (!pg || surUneAutre || !agrandirSansDeformer(b.cadre, aireMinCadre(), autres, zoneUtile(pg), CADRE_GOUTTIERE_MM)) petits.push(b.id);
    });
    return { paysages, petits, etroits, residuelles };
  }

  /** CG-31 (après le choix de la forme) : chaque cadre sous la surface minimale GRANDIT sans se déformer (même rapport : la photo n'y perd
   *  rien de plus) dans la place libre de sa page, à une gouttière des autres cadres et des textes. */
  private agrandirLesPetits(k: Construit, g: InfoGabarit, cible: Cible, ecarts: string[]): boolean {
    let change = false;
    const textes = [...k.textes.filter((t) => t.place !== "sans-cadre" && t.cadre).map((t) => t.cadre as Rect), ...g.textes.map((t) => t.rect)];
    for (const b of k.photos) {
      if (!cadreTropPetit(b.cadre)) continue;
      const pg = pageDuCadre(b.cadre);
      if (!pg || k.photos.some((x) => x !== b && inter(x.cadre, b.cadre) > 0)) continue;
      const autres = [...k.photos.filter((x) => x !== b).map((x) => x.cadre as Rect), ...textes];
      const R = agrandirSansDeformer(b.cadre, aireMinCadre(), autres, zoneUtile(pg), CADRE_GOUTTIERE_MM);
      if (!R || (R.l === b.cadre.l && R.h === b.cadre.h)) continue;
      /* CG-34 (réglage `geometrie`) : une croissance qui casse un alignement ou laisse un bord « presque aligné » n'a pas lieu (MQ-N05) */
      if (this.geometrieActif) {
        const avantR = k.photos.map((x) => x.cadre as Rect);
        if (!alignementsTenus(avantR, avantR.map((r, i) => (k.photos[i] === b ? R : r)))) { ecarts.push(`${b.id} : cadre non agrandi, il casserait l'alignement de sa colonne ou de sa rangée (CG-34)`); continue; }
      }
      const avant = Math.round((b.cadre.l * b.cadre.h) / 100);
      if (!this.deformerCadre(k, b, R, cible)) continue;
      b.place = `cadre agrandi de ${avant} à ${Math.round((R.l * R.h) / 100)} cm² (CG-31)`;
      ecarts.push(`${b.id} : ${b.place}, sous ${Math.round(REGLAGES_PLACE.PART_MIN_CADRE * 100)} % de la page il était trop petit`);
      change = true;
    }
    return change;
  }

  /**
   * CG-32 (après le choix de la forme) : une bande VIDE en haut ou en bas d'une page (`bandesVides` : sans photo ni texte, ni posé ni prévu
   * par le gabarit) est prise par les cadres qui la bordent : tous grandissent du MÊME pas (le bord du bloc reste aligné), vers la marge de
   * la page, tant que chacune de leurs photos reste saine (visages, personnes, zone, recadrage aveugle, définition) et ne perd pas plus que
   * sa borne de recadrage (ou ce qu'elle perdait déjà). Jamais sur une page de titre, une respiration, la page 1 ni la dernière.
   */
  private remplirLesBandes(k: Construit, g: InfoGabarit, partie: Partie, ecarts: string[]): boolean {
    let change = false;
    const textes = [...k.textes.filter((t) => t.place !== "sans-cadre" && t.cadre).map((t) => t.cadre as Rect), ...g.textes.map((t) => t.rect)];
    const accepte = (b: BilanPhoto, info: InfoPhoto, R: Rect): boolean => {
      /* un cadre couché reste couché, un vertical reste vertical : une horizontale ne devient jamais une verticale recadrée (DA-21) */
      if (cadreCouche(R) !== cadreCouche(b.cadre)) return false;
      const e = this.bilanDans(info, R);
      if (e.visages_coupes + e.visages_hors + e.personnes_coupees > b.visages_coupes + b.visages_hors + b.personnes_coupees) return false;
      if (e.zone_perdue > Math.max(b.zone_perdue, REGLAGES_CHOIX.ZONE_ENTAMEE_MAX) + 1e-9) return false;
      if (e.recadrage_aveugle && !b.recadrage_aveugle) return false;
      if (e.coupe.part > Math.max(b.coupe.part, retraitMaxSansSujet(info.px)) + 1e-9) return false;
      /* M-31 : un côté protégé (une personne lue que le détecteur n'a pas trouvée) ne se rogne pas davantage */
      const pr = info.proteges;
      if (pr && ((["gauche", "droite", "haut", "bas"] as const).some((c) => pr[c] && e.coupe[c] > b.coupe[c] + 1e-3))) return false;
      return e.dpi >= 150 || e.dpi >= b.dpi - 1;
    };
    /* le haut, puis le bas : la seconde bande se juge sur les cadres déjà grandis par la première */
    /* CG-35 (réglage `geometrie`) : un cadre de texte du gabarit resté VIDE ne tient pas le blanc (il n'est pas exporté, D2) */
    const textesBande = this.geometrieActif ? k.textes.filter((t) => t.place !== "sans-cadre" && t.cadre).map((t) => t.cadre as Rect) : textes;
    for (const cote of ["haut", "bas"] as const) {
      /* (1) pour chaque page : le plus grand pas que toutes les photos du bord acceptent */
      const rects = k.photos.map((b) => b.cadre as Rect);
      type Plan = { pg: "gauche" | "droite"; bande: BandeVide; bords: BilanPhoto[]; infos: InfoPhoto[]; d: number; bord: number };
      const plans: Plan[] = [];
      const bordDuBloc = (pg: "gauche" | "droite"): number | null => {
        const ici = rects.filter((r) => pageDuCadre(r) === pg);
        if (!ici.length) return null;
        return cote === "haut" ? Math.min(...ici.map((r) => r.y)) : Math.max(...ici.map((r) => r.y + r.h));
      };
      for (const pg of pagesDe(partie.cible)) {
        for (const bande of bandesVides(rects, textesBande, pg).filter((x) => x.cote === cote)) {
          const bords = bande.bords.map((i) => k.photos[i]);
          const infos = bords.map((b) => this.infos.get(b.id));
          if (infos.some((x) => !x)) continue;
          const pas = REGLAGES_PLACE.PAS_CROISSANCE_MM;
          let d = Math.floor((bande.y1 - bande.y0) / pas) * pas;
          for (; d >= pas; d -= pas) if (bords.every((b, j) => accepte(b, infos[j]!, cadreDansLaBande(b.cadre, bande.cote, d)))) break;
          plans.push({ pg, bande, bords, infos: infos as InfoPhoto[], d: d >= pas ? d : 0, bord: bande.cote === "haut" ? bande.y1 : bande.y0 });
        }
      }
      /* (2) deux pages dont les blocs s'alignaient de ce côté grandissent du même pas (le plus petit) : un bord aligné sur la double le reste */
      for (const p of plans) {
        const autre: "gauche" | "droite" = p.pg === "gauche" ? "droite" : "gauche";
        if (!pagesDe(partie.cible).includes(autre)) continue;
        const b2 = bordDuBloc(autre);
        if (b2 === null || Math.abs(b2 - p.bord) > 1) continue;
        const q = plans.find((x) => x.pg === autre && x.bande.cote === p.bande.cote);
        p.d = q ? Math.min(p.d, q.d) : 0;
      }
      /* CG-34 (réglage `geometrie`) : la croissance d'une bande ne casse aucun alignement ni ne crée de « presque aligné » (MQ-N05) */
      if (this.geometrieActif) for (const p of plans) {
        if (p.d <= 0) continue;
        const apres = rects.map((r, i) => (p.bords.includes(k.photos[i]) ? cadreDansLaBande(r, p.bande.cote, p.d) : r));
        if (!alignementsTenus(rects, apres)) { ecarts.push(`page ${p.pg} : ${p.bords.map((b) => b.id).join(", ")} ne ${p.bords.length > 1 ? "grandissent" : "grandit"} pas dans la bande vide, l'alignement de la page serait cassé (CG-34)`); p.d = 0; }
      }
      /* (3) la croissance */
      for (const p of plans) {
        if (p.d <= 0) continue;
        let tous = true;
        for (const b of p.bords) {
          if (!this.deformerCadre(k, b, cadreDansLaBande(b.cadre, p.bande.cote, p.d), partie.cible)) { tous = false; continue; }
          b.place = `cadre grandi de ${p.d} mm dans la bande vide ${p.bande.cote === "haut" ? "du haut" : "du bas"} (CG-32)`;
        }
        if (!tous) continue;
        ecarts.push(`page ${p.pg} : ${p.bords.map((b) => b.id).join(", ")} ${p.bords.length > 1 ? "grandissent" : "grandit"} de ${p.d} mm sur ${Math.round(p.bande.y1 - p.bande.y0)} mm de bande vide ${p.bande.cote === "haut" ? "en haut" : "en bas"} (CG-32)`);
        change = true;
      }
    }
    return change;
  }

  /**
   * CG-35 (MQ-N03, second levier) : chaque page qui garde une bande vide d'au moins `BANDE_PIED_MIN` de sa hauteur utile (`bandePied`, après
   * CG-32) : la bande est rendue au compositeur (`bande_pied`, premier levier : une photo de la réserve), et le bloc de photos de la page se
   * RECENTRE (`recentrer`, la marge du bas plus grande), seulement sans texte posé sur la page, sans photo à cheval sur le pli, et, sur une
   * double, en gardant l'alignement des deux blocs (les deux pages bougent du même pas ou aucune).
   */
  private blancDuPied(k: Construit, partie: Partie, ecarts: string[]): { bandes: NonNullable<PosePartie["bande_pied"]>; change: boolean } {
    const textes = k.textes.filter((t) => t.place !== "sans-cadre" && t.cadre && t.contenu.trim()).map((t) => t.cadre as Rect);
    const rects = k.photos.map((b) => b.cadre as Rect);
    const bandes: NonNullable<PosePartie["bande_pied"]> = [];
    const dys = new Map<"gauche" | "droite", number>();
    for (const pg of pagesDe(partie.cible)) {
      const bp = bandePied(rects, textes, pg);
      if (!bp) continue;
      bandes.push({ page: pg, cote: bp.cote, h: Math.round(bp.h) });
      const x0 = pg === "gauche" ? 0 : 210;
      if (textes.some((t) => t.x < x0 + 210 && t.x + t.l > x0)) continue;
      const dy = recentrer(rects, pg);
      if (dy) dys.set(pg, dy);
    }
    if (!dys.size) return { bandes, change: false };
    /* une double dont les deux blocs s'alignaient : les deux pages bougent du même pas, sinon aucune */
    if (partie.cible === "double") {
      const bloc = (pg: "gauche" | "droite") => { const r = rects.filter((x) => pageDuCadre(x) === pg); return r.length ? [Math.min(...r.map((x) => x.y)), Math.max(...r.map((x) => x.y + x.h))] : null; };
      const bg = bloc("gauche"), bd = bloc("droite");
      if (bg && bd && Math.abs(bg[0] - bd[0]) <= 1 && Math.abs(bg[1] - bd[1]) <= 1 && Math.abs((dys.get("gauche") ?? 0) - (dys.get("droite") ?? 0)) > 1) return { bandes, change: false };
    }
    let change = false;
    for (const [pg, dy] of dys) {
      const ici = k.photos.filter((b) => pageDuCadre(b.cadre) === pg);
      if (!ici.every((b) => { const info = this.infos.get(b.id); return !!info && this.accepteCadre(info, b.cadre, { ...b.cadre, y: b.cadre.y + dy }); })) continue;
      let tous = true;
      /* une translation ne refait pas le recadrage : un cadre plié par M-31 garde sa photo entière (au banc, refaire le recadrage
         d'un cadre plié coupait la personne qu'il gardait) */
      for (const b of ici) if (!this.translaterCadre(k, b, dy, partie.cible)) tous = false;
      if (!tous) continue;
      const bd = bandes.find((x) => x.page === pg)!;
      ecarts.push(`page ${pg} : ${bd.h} mm de blanc ${bd.cote === "haut" ? "en haut" : "en bas"} qu'aucun cadre ne prend ; le bloc se recentre de ${Math.abs(dy)} mm vers ${dy < 0 ? "le haut" : "le bas"} (CG-35)`);
      change = true;
    }
    return { bandes, change };
  }

  /** CG-28 (b) : la place où un cadre peut grandir : sa page (la double s'il est à cheval sur le pli), moins les marges que le gabarit
   *  tient déjà de ce côté (la plus petite distance au bord d'un cadre qui ne va pas au fond perdu ; à défaut, `MARGES` de la géométrie). */
  private limiteDe(g: InfoGabarit, F: Rect): Rect {
    const aCheval = F.x < 209 && F.x + F.l > 211;
    const page: "gauche" | "droite" | null = aCheval ? null : F.x + F.l / 2 < 210 ? "gauche" : "droite";
    const x0 = page === "droite" ? 210 : 0, x1 = page === "gauche" ? 210 : 420;
    const ici = [...g.photos, ...g.textes.map((t) => t.rect)].filter((r) => r.x < x1 && r.x + r.l > x0);
    const marge = (d: number[], defaut: number) => { const v = d.filter((x) => x > 0.5); return v.length ? Math.min(...v) : defaut; };
    const haut = marge(ici.map((r) => r.y), MARGES_PAGE.haut), bas = marge(ici.map((r) => 297 - r.y - r.h), MARGES_PAGE.bas);
    const gauche = marge(ici.map((r) => r.x - x0), page === "droite" ? MARGES_PAGE.interieure : MARGES_PAGE.exterieure);
    const droite = marge(ici.map((r) => x1 - r.x - r.l), page === "gauche" ? MARGES_PAGE.interieure : MARGES_PAGE.exterieure);
    return { x: x0 + gauche, y: haut, l: x1 - x0 - gauche - droite, h: 297 - haut - bas };
  }

  /** CG-28 (b) : pose le cadre déformé de la photo `b` dans la disposition (cadres copiés, repère du gabarit), et son recadrage refait. */
  private deformerCadre(k: Construit, b: BilanPhoto, R: Rect, cible: Cible): boolean {
    const info = this.infos.get(b.id);
    if (!info) return false;
    const disps: [Disposition, Cible][] = k.pages ? [[k.pages.gauche, "gauche"], [k.pages.droite, "droite"]] : k.disposition ? [[k.disposition, cible]] : [];
    for (const [d, c] of disps) {
      const j = d.photos.findIndex((a) => a.photoId === b.id);
      if (j < 0) continue;
      const base = d.cadres ?? templateParId(d.templateId)?.cadres;
      if (!base) return false;
      const textes = k.textes.filter((t) => t.place !== "sans-cadre" && t.cadre).map((t) => t.cadre as Rect);
      const r = this.meilleurRecadrage(info, R, { pli: c === "double" && R.x < 205 && R.x + R.l > 215, textes, dessus: [] });
      let vu = -1;
      d.cadres = base.map((x) => {
        if (x.role !== "photo") return { ...x };
        vu++;
        if (vu !== j) return { ...x };
        const n = this.M.mag.versGabarit({ ...x, ...R }, c, false);
        return { ...x, x: n.x, y: n.y, l: n.l, h: n.h, ...(x.orientation ? { orientation: orientationDe(n.l, n.h) } : {}) };
      });
      d.photos[j] = { ...d.photos[j], recadrage: r.bilan.recadrage };
      const aireRel = b.cadre.aire_rel * (R.l * R.h) / Math.max(1e-9, b.cadre.l * b.cadre.h);
      const { recadrage_aveugle: _a, recadrage_serre: _s, ...reste } = b;
      void _a; void _s;
      Object.keys(b).forEach((cle) => { delete (b as Record<string, unknown>)[cle]; });
      Object.assign(b, reste, r.bilan, { cadre: { ...rect(R), aire_rel: r2(aireRel) } });
      return true;
    }
    return false;
  }

  /** CG-35 : le cadre de la photo `b` glisse de `dy` mm (vertical), son recadrage et son bilan inchangés. Rend faux s'il n'a pas été trouvé. */
  private translaterCadre(k: Construit, b: BilanPhoto, dy: number, cible: Cible): boolean {
    const disps: [Disposition, Cible][] = k.pages ? [[k.pages.gauche, "gauche"], [k.pages.droite, "droite"]] : k.disposition ? [[k.disposition, cible]] : [];
    const R = { ...rect(b.cadre), y: r2(b.cadre.y + dy) };
    for (const [d, c] of disps) {
      const j = d.photos.findIndex((a) => a.photoId === b.id);
      if (j < 0) continue;
      const base = d.cadres ?? templateParId(d.templateId)?.cadres;
      if (!base) return false;
      let vu = -1;
      d.cadres = base.map((x) => {
        if (x.role !== "photo") return { ...x };
        vu++;
        if (vu !== j) return { ...x };
        const n = this.M.mag.versGabarit({ ...x, ...R }, c, false);
        return { ...x, x: n.x, y: n.y, l: n.l, h: n.h };
      });
      b.cadre = { ...b.cadre, y: R.y };
      return true;
    }
    return false;
  }

  /**
   * CG-108 (réglage `agrandirAvantFond`, règle c du coloriste) : une page qui porte des photos et qui s'imprime sous `OCCUPATION_MIN` fait
   * d'abord GRANDIR son bloc de photos : la même forme à une échelle plus grande (chaque cadre garde son rapport, donc son recadrage relatif),
   * dans la page moins ses marges, tant que chaque photo tient `AGRANDIR_DPI_MIN` ; un gain sous `AGRANDIR_GAIN_MIN` ne vaut pas la retouche.
   * Aucune photo à cheval sur le pli, aucun texte écrit sur la page. Les cadres de texte vides suivent le bloc. Les bilans et la part imprimée
   * suivent. Rend la phrase, ou null si la page ne peut pas grandir (elle garde alors son fond, M-07).
   */
  private agrandirPage(pl: Planche, pose: PosePlanche, cote: "gauche" | "droite", perdu = false): string | null {
    const x0 = cote === "gauche" ? 0 : 210;
    const tous = pose.parties.flatMap((x) => x.photos);
    if (tous.some((b) => pageDuCadre(b.cadre) === null && b.cadre.x < x0 + 210 && b.cadre.x + b.cadre.l > x0)) return null;
    const ici = tous.filter((b) => pageDuCadre(b.cadre) === cote);
    if (!ici.length) return null;
    const cible: Cible = pl.mode === "double" ? "double" : cote;
    const d = pl.mode === "double" ? pl.double : pl[cote];
    if (!d) return null;
    const miroir = cible === "double" && !!d.miroir;
    const base = d.cadres ?? templateParId(d.templateId)?.cadres;
    if (!base) return null;
    const B = { x: Math.min(...ici.map((b) => b.cadre.x)), y: Math.min(...ici.map((b) => b.cadre.y)) } as Rect;
    B.l = Math.max(...ici.map((b) => b.cadre.x + b.cadre.l)) - B.x;
    B.h = Math.max(...ici.map((b) => b.cadre.y + b.cadre.h)) - B.y;
    const Z = zoneUtile(cote);
    /* CG-115 (`perdu`) : une photo seule et couchée prend toute la largeur de sa page, fond perdu au bord extérieur, jamais au pli */
    if (perdu && (ici.length !== 1 || B.l <= B.h)) return null;
    const L: Rect = perdu ? { x: cote === "gauche" ? -3 : PAGE_L, y: Z.y, l: PAGE_L + 3, h: Z.h } : Z;
    if (B.x < Z.x - 0.5 || B.y < Z.y - 0.5 || B.x + B.l > Z.x + Z.l + 0.5 || B.y + B.h > Z.y + Z.h + 0.5) return null;
    const A = REGLAGES_MAGAZINE_AZ;
    const sDpi = Math.min(...ici.map((b) => b.dpi / A.AGRANDIR_DPI_MIN));
    const s = Math.floor(Math.min(L.l / B.l, L.h / B.h, sDpi) * 100) / 100;
    if (s < A.AGRANDIR_GAIN_MIN) return null;
    const l = B.l * s, h = B.h * s;
    const nx = Math.min(Math.max(B.x + B.l / 2 - l / 2, L.x), L.x + L.l - l), ny = Math.min(Math.max(B.y + B.h / 2 - h / 2, L.y), L.y + L.h - h);
    const tr = (r: Rect): Rect => ({ x: r2(nx + (r.x - B.x) * s), y: r2(ny + (r.y - B.y) * s), l: r2(r.l * s), h: r2(r.h * s) });
    /* les cadres de la disposition (repère du gabarit) : les photos de la page grandissent, les textes vides de la page suivent le bloc */
    let jp = -1, jt = -1;
    const cadres = base.map((c) => {
      const P0 = versPlanche(c, cible, miroir);
      if (c.role === "photo") jp++; else jt++;
      if (pageDuCadre(P0) !== cote) return { ...c };
      if (c.role !== "photo") {
        const t = d.textes[jt];
        if (t?.contenu?.trim()) return { ...c };
        const n = tr(P0);
        const q = { ...P0, x: Math.min(Math.max(n.x, L.x), L.x + L.l - P0.l), y: Math.min(Math.max(n.y, L.y), L.y + L.h - P0.h) };
        const g = versGabarit(q, cible, miroir);
        return { ...c, x: g.x, y: g.y };
      }
      const g = versGabarit({ ...P0, ...tr(P0) }, cible, miroir);
      return { ...c, x: g.x, y: g.y, l: g.l, h: g.h };
    });
    void jp;
    const ancienne = ici.reduce((t, b) => t + inter(b.cadre, COUPES[cote]), 0);
    d.cadres = cadres;
    d.photos = d.photos.map((a) => {
      if (!a.photoId || !ici.some((b) => b.id === a.photoId) || !a.recadrage) return a;
      return { ...a, recadrage: { ...a.recadrage, dx: r2(a.recadrage.dx * s), dy: r2(a.recadrage.dy * s) } };
    });
    for (const b of ici) {
      const n = tr(b.cadre);
      b.cadre = { ...n, aire_rel: r2(b.cadre.aire_rel * s * s) };
      b.recadrage = { ...b.recadrage, dx: r2(b.recadrage.dx * s), dy: r2(b.recadrage.dy * s) };
      b.dpi = Math.round(b.dpi / s);
    }
    const nouvelle = ici.reduce((t, b) => t + inter(b.cadre, COUPES[cote]), 0);
    let part = 0;
    for (const x of pose.parties) for (const pi of x.pages_imprimees ?? []) if (pi.page === cote) { pi.part = r3(Math.min(1, pi.part + (nouvelle - ancienne) / aire(COUPES[cote]))); part = pi.part; }
    if (perdu) return `page ${cote} : sa photo couchée passe en bandeau à fond perdu, toute la largeur de la page, plutôt qu'un fond derrière elle (imprimée à ${Math.round(part * 100)} %, ${Math.min(...ici.map((b) => b.dpi))} dpi) (CG-115)`;
    return `page ${cote} : ses ${ici.length} photo(s) grandissent de ${Math.round((s - 1) * 100)} % avant tout fond (imprimée à ${Math.round(part * 100)} %, ${Math.min(...ici.map((b) => b.dpi))} dpi au plus petit) (CG-108)`;
  }

  /** M-31 : le cadre de la photo `b` devient celui de la photo (son rapport, centré dans la case), recadrage neutre ; la disposition est
   *  retouchée (`Disposition.cadres`), le bilan suit. Rend faux si le cadre n'a pas été trouvé. */
  private ajusterAuxPersonnes(k: Construit, b: BilanPhoto, cible: Cible = "double"): boolean {
    const info = this.infos.get(b.id);
    if (!info) return false;
    const rp = info.px.l / info.px.h;
    const plier = <T extends { x: number; y: number; l: number; h: number }>(c: T): T => {
      if (c.l / c.h > rp) { const l = c.h * rp; return { ...c, x: c.x + (c.l - l) / 2, l }; }
      const h = c.l / rp; return { ...c, y: c.y + (c.h - h) / 2, h };
    };
    /* une double : le cadre plié ne reste jamais à cheval sur le pli (une personne y serait) ; il glisse, dans sa case, vers la page
       qui en portait le plus */
    const plierDouble = <T extends { x: number; y: number; l: number; h: number }>(c: T): T => {
      const n = plier(c), M = REGLAGES_POSE.MARGE_PLI_CORPS;
      if (!(n.x < 210 && n.x + n.l > 210)) return n;
      if (c.x + c.l / 2 <= 210 && 210 - M - n.l >= c.x) return { ...n, x: 210 - M - n.l };
      if (c.x + c.l / 2 > 210 && 210 + M + n.l <= c.x + c.l) return { ...n, x: 210 + M };
      return n;
    };
    const disps = [k.disposition, k.pages?.gauche, k.pages?.droite].filter((d): d is Disposition => !!d);
    for (const d of disps) {
      const j = d.photos.findIndex((a) => a.photoId === b.id);
      if (j < 0) continue;
      const base = d.cadres ?? templateParId(d.templateId)?.cadres;
      if (!base) return false;
      const seul = d === k.disposition && !k.pages;
      let nc = seul ? plierDouble(b.cadre) : plier(b.cadre);
      /* CG-34 (réglage `geometrie`) : le cadre plié se pose contre un bord de sa case plutôt qu'au centre quand le centre le laisse « presque
         aligné » sur un voisin (au banc : gouttières de 15 et 5 mm, bords à 11 mm l'un de l'autre) ; jamais à cheval sur le pli */
      let ancre: Rect | null = null;
      if (this.geometrieActif && !(nc.x < 210 && nc.x + nc.l > 210)) {
        const autres = k.photos.filter((x) => x !== b).map((x) => x.cadre as Rect);
        const a = ancrer(b.cadre, nc, autres);
        /* jamais au prix d'un trou blanc dans le bloc (DA-5) que le centre n'ouvrait pas */
        const trou = (r: Rect) => pagesDe(cible).some((pg) => { const t = trouEnveloppe([r, ...autres], COUPES[pg]); return !!t && t.h >= REGLAGES_POSE.TROU_H && t.l >= REGLAGES_POSE.TROU_L; });
        if (!(a.x < 210 && a.x + a.l > 210) && (a.x !== nc.x || a.y !== nc.y) && (!trou(a) || trou(nc))) ancre = a;
      }
      const cibleD: Cible = k.pages ? (d === k.pages.gauche ? "gauche" : "droite") : cible;
      let vu = -1;
      const cadres = base.map((c) => {
        if (c.role !== "photo") return { ...c };
        vu++;
        if (vu !== j) return { ...c };
        const n = ancre ? (() => { const g2 = this.M.mag.versGabarit({ ...c, ...ancre! }, cibleD, false); return { ...c, x: g2.x, y: g2.y, l: g2.l, h: g2.h }; })() : seul ? plierDouble(c) : plier(c);
        return { ...n, ...(c.orientation ? { orientation: orientationDe(n.l, n.h) } : {}) };
      });
      d.cadres = cadres;
      d.photos[j] = { ...d.photos[j], recadrage: { zoom: 1, dx: 0, dy: 0 } };
      if (ancre) nc = { ...nc, x: ancre.x, y: ancre.y };
      b.cadre = { ...nc, aire_rel: r2(b.cadre.aire_rel * (nc.l * nc.h) / Math.max(1e-9, b.cadre.l * b.cadre.h)) };
      b.recadrage = { zoom: 1, dx: 0, dy: 0 };
      b.coupe = { haut: 0, bas: 0, gauche: 0, droite: 0, part: 0 };
      b.zone_perdue = 0; b.visages_coupes = 0; b.visages_hors = 0; b.visages_hors_secondaires = 0; b.personnes_coupees = 0;
      delete b.recadrage_aveugle; delete b.recadrage_serre;
      b.dpi = Math.round(info.px.l / (nc.l / 25.4));
      return true;
    }
    return false;
  }

  /* ───── une partie (une double, une page) ───── */

  /** P2-03 : une page qui ne porte QUE des textes : posés en mot géant (ou bloc lisible) sur une disposition libre, sans photo. */
  private pageDeTexte(partie: Partie): { disposition: Disposition; pose: PosePartie } | null {
    if (partie.portee !== "page" || !partie.textes.length) return null;
    const occupes: Rect[] = [];
    const cadres: Cadre[] = [];
    const textes: TexteCadre[] = [];
    const bilans: BilanTexte[] = [];
    for (const t of partie.textes) {
      const pl = this.placerTexte({ ...t, lie_a: null }, partie.cible, [], [], [], [], [], occupes, -1);
      if (!pl) { bilans.push({ role: t.role, contenu: t.contenu, lie_a: null, place: "sans-cadre" }); continue; }
      occupes.push(pl.rect);
      cadres.push(this.M.mag.versGabarit({ ...pl.rect, role: pl.role as RoleCadre, taille: pl.dims.taille, gras: pl.dims.gras }, partie.cible, false));
      textes.push({ contenu: t.contenu, taille: pl.dims.taille, gras: pl.dims.gras });
      bilans.push({ role: pl.role !== t.role ? `${t.role} → ${pl.role}` : t.role, contenu: t.contenu, lie_a: null, place: "ajoute-vide", cadre: rect(pl.rect) });
    }
    if (!cadres.length) return null;
    return {
      disposition: { templateId: this.M.mag.TEMPLATE_LIBRE, photos: [], textes, cadres },
      pose: {
        cible: partie.cible, gabarit: this.M.mag.TEMPLATE_LIBRE, nom: "page de texte", origine: "atelier", mode: "retouche", rang_editeur: 0, note_editeur: 0, score: 0, candidats: 0,
        photos: [], textes: bilans, couleur: { demandee: partie.couleur, posee: null, comment: "page de texte" }, ecartes: [], ecarts: [],
      },
    };
  }

  /** Les FORMES candidates d'une partie et leur premier tour (03/12 : sorti de `poserPartie` tel quel, pour que le banc A/B
   *  `variantesDePlanche` lise exactement les mêmes candidats que la pose). Pousse ses écarts dans `ecarts`. */
  private candidatsDe(partie: Partie, p2: Partie, photos: PhotoPlanche[], refs: PhotoRef[], precedent: string | null, ecarts: string[]): { cands: Candidat[]; infosG: InfoGabarit[]; nEditeur: number; R: string | null; avecDecor: (t: Template) => boolean; extrasPlace: ReadonlySet<InfoGabarit> } {
    let classes = this.M.ops.gabaritsClasses(p2.portee, refs, precedent).filter((c) => !horsCompositeur(c.template));
    /* M-06 (Mathias, 17/11) : un profil sobre (voyage en famille) ne pose jamais de cadre tourné (tirages jetés, photomaton) */
    if (this.trame.sobre) classes = classes.filter((c) => !c.template.cadres.some((k) => !!k.rotation));
    /* compositeur, règle DA 1 : la forme d'ouverture unique (la trame nomme le gabarit) */
    if (partie.force) {
      const f = classes.filter((c) => c.template.id === partie.force);
      /* CG-68, CG-69 (03/12 soir, réglage `gestesForts`) : une signature HORS PROPOSITION (SG-12, SG-13) ne se pose que voulue par la trame */
      const hors = f.length ? null : signatureHorsProposition(partie.force);
      if (f.length) classes = f;
      else if (hors) classes = [{ template: hors, note: this.M.ops.noterGabarit(hors, refs, precedent) }];
      else ecarts.push(`gabarit voulu ${partie.force} hors du classement de l'éditeur : forme libre`);
    }
    /* C23 (sous `niveauGraphique`) : la BIBLIOTHÈQUE (relevé Pinterest, ossatures) concourt avec les gabarits de l'éditeur, sur la même note */
    if (this.trame.choix && !partie.force) {
      const deja = new Set(classes.map((c) => c.template.id));
      const bib = bibliothequePour(p2.portee, photos.length).filter((t) => !deja.has(t.id) && (!this.trame.sobre || !t.cadres.some((k) => !!k.rotation)));
      if (bib.length) classes = [...classes, ...bib.map((template) => ({ template, note: this.M.ops.noterGabarit(template, refs, precedent) }))].sort((a, b) => a.note - b.note);
      /* CG-15 : le MIROIR de chaque gabarit de la bibliothèque concourt aussi, juste derrière lui (`PEN_MIROIR`) */
      const miroirs = classes.flatMap((c) => { const m = this.miroirDe(c.template); return m ? [{ template: m, note: c.note + REGLAGES_CHOIX.PEN_MIROIR }] : []; });
      if (miroirs.length) classes = [...classes, ...miroirs].sort((a, b) => a.note - b.note);
    }

    /* la couleur (P-17) : l'aplat vient du DÉCOR d'un gabarit dessiné (E-D14a/b, E-D8c), ou des cadres d'un autre gabarit posés sur
       l'aplat d'un de ceux-là (P-17 bis) ; les deux concourent sur la même note. */
    const avecDecor = (t: Template) => (t.decor?.length ?? 0) > 0;
    const roles = (t: Template) => this.infoGabarit(t, p2.cible).decorRoles;
    const R = p2.couleur;
    const base = R && p2.portee === "double" ? this.aplatsParRole.get(R) ?? null : null;
    const decorBase = base ? this.M.mag.decorDe({ templateId: base.id, photos: [], textes: [] }, "double") : [];
    const visible = (g: InfoGabarit): number => {
      const D = decorBase.reduce((x, a) => x + aire(a), 0);
      if (!D) return 0;
      return 1 - Math.min(1, decorBase.reduce((x, a) => x + g.photos.reduce((y, f) => y + inter(a, f), 0), 0) / D);
    };
    let filtre: (g: InfoGabarit) => { exclu: string | null; aplat: Candidat["aplat"] };
    if (!R) {
      filtre = (g) => ({ exclu: avecDecor(g.t) ? "porte un aplat, la trame n'en veut pas" : null, aplat: null });
    } else if (p2.portee === "page") {
      filtre = (g) => ({ exclu: avecDecor(g.t) ? "porte un aplat" : null, aplat: null });
      ecarts.push(`couleur ${R} demandée sur une page : aucun gabarit de page de l'éditeur ne porte d'aplat, non posée`);
    } else if (!base && !classes.some(({ template: t }) => roles(t).includes(R))) {
      filtre = (g) => ({ exclu: avecDecor(g.t) ? "porte un aplat d'une autre teinte" : null, aplat: null });
      ecarts.push(`couleur ${R} non posée : aucun gabarit de l'éditeur ne porte un aplat ${R} (seulement : ${[...this.aplatsParRole.keys()].join(", ")})`);
    } else {
      filtre = (g) => {
        if (g.decorRoles.includes(R)) return { exclu: null, aplat: null };
        if (avecDecor(g.t)) return { exclu: `porte un aplat d'une autre teinte que ${R}`, aplat: null };
        if (!base) return { exclu: `n'a pas d'aplat ${R}`, aplat: null };
        if (g.pages) return { exclu: `deux pages : l'aplat ${R} ne se pose que sur une double`, aplat: null };
        const v = visible(g);
        return v < REGLAGES_POSE.APLAT_VISIBLE_MIN ? { exclu: `ses photos cacheraient l'aplat ${R} (${Math.round(v * 100)} % visible)`, aplat: null } : { exclu: null, aplat: { role: R, base } };
      };
    }

    /* P2-01 : les formes « deux pages » d'une double qui porte une pleine : la pleine sur sa page (gauche ou droite), l'autre page composée
       par le moteur de page de l'éditeur (`gabaritsClasses("page", …)`, ses dix premiers) */
    const infosG: InfoGabarit[] = classes.map(({ template }) => this.infoGabarit(template, p2.cible));
    const nEditeur = infosG.length;
    /* CG-69 : une signature hors proposition voulue par la trame (SG-13 porte deux pleines) n'a pas de forme « deux pages » à côté d'elle */
    if (p2.cible === "double" && !R && photos.length >= 2 && !(partie.force && signatureHorsProposition(partie.force))) {
      const iP = photos.findIndex((p) => p.role === "pleine");
      const reste = photos.filter((_, i) => i !== iP);
      if (iP >= 0 && reste.length <= 6) {
        const pleines = this.M.ops.gabaritsClasses("page", [refs[iP]], null).map((x) => x.template).filter((t) => this.neutre(t));
        const autres = this.M.ops.gabaritsClasses("page", reste.map((p) => this.infos.get(p.id)!.ref), null).map((x) => x.template)
          .filter((t) => !this.trame.sobre || !t.cadres.some((k) => !!k.rotation)).slice(0, REGLAGES_POSE.FORMES_PAGE);
        for (const tp of pleines) for (const to of autres) {
          infosG.push(this.deuxPages(tp, to));
          infosG.push(this.deuxPages(to, tp));
        }
      }
    }

    /* C23 (sous `niveauGraphique`) : une double est aussi DEUX DEMI-PAGES (le vocabulaire relevé : 190 demi-pages), les photos coupées dans
       l'ordre de la trame près du milieu, chaque page prise parmi les meilleures de l'éditeur et de la bibliothèque */
    if (this.trame.choix && p2.cible === "double" && !R && !partie.force && photos.length >= 2) {
      const n = photos.length;
      const meilleures = (ps: PhotoPlanche[]): Template[] => {
        const rs = ps.map((p) => this.infos.get(p.id)!.ref);
        const l = [...this.M.ops.gabaritsClasses("page", rs, null), ...bibliothequePour("page", ps.length).flatMap((template) => {
          const note = this.M.ops.noterGabarit(template, rs, null), m = this.miroirDe(template);
          return [{ template, note }, ...(m ? [{ template: m, note: note + REGLAGES_CHOIX.PEN_MIROIR }] : [])];
        })]
          .filter((x) => !this.trame.sobre || !x.template.cadres.some((k) => !!k.rotation)).sort((a, b) => a.note - b.note);
        return l.slice(0, REGLAGES_POSE.FORMES_PAGE).map((x) => x.template);
      };
      for (let k = Math.max(1, n - 6); k <= Math.min(6, n - 1); k++) {
        if (Math.abs(k - n / 2) > 1) continue;
        const gs = meilleures(photos.slice(0, k)), ds = meilleures(photos.slice(k));
        for (const tg of gs) for (const td of ds) infosG.push(this.deuxPages(tg, td));
      }
    }

    /* CG-30 (réglage `place`) : un paysage en plan large partage sa page avec UNE autre photo au plus, l'autre page prend le reste : ces
       formes « deux pages » concourent aussi (les quatre meilleures pages de l'éditeur de chaque côté), pour qu'il ait une forme où il n'est
       pas le plus petit cadre */
    const extrasPlace = new Set<InfoGabarit>();
    if (this.placeActif && p2.cible === "double" && !R && !partie.force && photos.length >= 3 && photos.length <= 7) {
      const vus = new Set(infosG.map((g) => g.t.id));
      const pages = (ps: PhotoPlanche[]): Template[] => this.M.ops.gabaritsClasses("page", ps.map((p) => this.infos.get(p.id)!.ref), null).map((x) => x.template)
        .filter((t) => !this.trame.sobre || !t.cadres.some((k) => !!k.rotation)).slice(0, PAGES_PAR_COTE_PLACE);
      photos.forEach((L, iL) => {
        if (!this.infos.get(L.id)?.large) return;
        photos.forEach((O, iO) => {
          if (iO === iL) return;
          const avec = photos.filter((_, i) => i === iL || i === iO), reste = photos.filter((_, i) => i !== iL && i !== iO);
          if (reste.length > 6) return;
          const pa = pages(avec), pr = pages(reste);
          for (const ta of pa) for (const tr of pr) for (const [tg, td] of [[ta, tr], [tr, ta]] as const) {
            const ig = this.deuxPages(tg, td);
            if (vus.has(ig.t.id)) continue;
            vus.add(ig.t.id);
            infosG.push(ig);
            extrasPlace.add(ig);
          }
        });
      });
    }

    /* premier tour */
    const cands: Candidat[] = infosG.map((g, rang) => {
      const f = filtre(g);
      const exclu = f.exclu ?? this.choixSurGabarit(g, p2) ?? this.repetition(this.clesForme(g), p2, g);
      if (exclu) return { g, rang, perm: [], note: 0, s1: Infinity, raisons: [], exclu, aplat: f.aplat };
      const r = this.premierTour(p2, g, precedent);
      /* CG-02, CG-08 : l'affectation des photos aux cadres */
      const ex2 = this.choixSurAffectation(p2, g, r.perm) ?? this.choixSurTrou(p2, r.raisons);
      return { g, rang, perm: r.perm, note: r.note, s1: r.s1 + (f.aplat ? REGLAGES_POSE.PEN_SUR_APLAT : 0), raisons: r.raisons, exclu: ex2, aplat: f.aplat, pagesS1: r.pagesS1 };
    });
    return { cands, infosG, nEditeur, R, avecDecor, extrasPlace };
  }

  /**
   * BANC A/B (03/12/2026) : les VARIANTES d'une double de la trame, les MÊMES photos posées sur d'autres formes. Lit les candidats de la
   * pose (`candidatsDe`, le code même de `poserPartie`), construit les `max` premiers au premier tour (deux par famille au plus, le miroir
   * compté à part) avec `construire`, et compte leurs fautes dures comme la pose (`fautesDuresDe`). Rien n'est retenu ni compté : ni les
   * usages (CG-10), ni les reconnaissables (CG-11). À appeler sur un Poseur NEUF, après la pose ou sans elle. `textes` remplace les textes
   * de la trame (un texte vrai, D30). Null si la planche n'est pas une double de photos.
   */
  variantesDePlanche(n: number, opts: { max?: number; parFamille?: number; textes?: TexteTrame[] } = {}): VarianteDePlanche[] | null {
    const pt0 = this.trame.planches.find((x) => x.n === n);
    if (!pt0 || (pt0.type !== "double" && pt0.type !== "pages")) return null;
    /* une planche posée en deux pages par la trame : ses photos (gauche puis droite) et ses textes, rejoués comme UNE double */
    const pt = pt0.type === "double" ? pt0 : { ...pt0, photos: [...(pt0.gauche?.photos ?? []), ...(pt0.droite?.photos ?? [])], textes: [...(pt0.gauche?.textes ?? []), ...(pt0.droite?.textes ?? [])] };
    if (!(pt.photos ?? []).length) return null;
    const index = [...this.trame.planches].sort((a, b) => a.n - b.n).findIndex((x) => x.n === n);
    const photos = (pt.photos ?? []).filter((p) => this.infos.has(p.id));
    const rupture = pt.rupture as { type?: string } | null | undefined;
    const serie = rupture?.type === "serie" || !!pt.serie
      || (photos.length >= 4 && photos.every((p) => !["heros", "pleine", "double"].includes(p.role)) && Math.max(...photos.map((p) => this.poidsDe(p))) - Math.min(...photos.map((p) => this.poidsDe(p))) < 0.01);
    const textes = (opts.textes ?? (pt.textes ?? [])).filter((t) => t && t.contenu?.trim());
    const p2: Partie = { n: pt.n, index, cible: "double", portee: "double", photos, textes, couleur: null, repetitionVoulue: true, serie, force: null, respiration: !!pt.respiration };
    const refs = photos.map((p) => this.infos.get(p.id)!.ref);
    const { cands, nEditeur } = this.candidatsDe(p2, p2, photos, refs, null, []);
    /* une forme écartée sur le gabarit seul (CG-03, CG-04) n'a pas eu son premier tour : on le lui donne, l'écart reste son étiquette */
    for (const c of cands) if (c.exclu && !c.perm.length && !/aplat/.test(c.exclu)) {
      const r = this.premierTour(p2, c.g, null);
      Object.assign(c, { perm: r.perm, note: r.note, s1: r.s1, raisons: r.raisons, pagesS1: r.pagesS1, exclu: c.exclu ?? this.choixSurAffectation(p2, c.g, r.perm) });
    }
    const ordre = cands.filter((c) => c.perm.length).sort((a, b) => a.s1 - b.s1 || a.rang - b.rang);
    const vus = new Map<string, number>();
    const out: VarianteDePlanche[] = [];
    for (const c of ordre) {
      if (out.length >= (opts.max ?? 40)) break;
      const fam = `${this.clesForme(c.g).join("+") || c.g.t.id}${c.g.t.id.includes("@R1.m") ? "|m" : ""}`;
      if ((vus.get(fam) ?? 0) >= (opts.parFamille ?? 1)) continue;
      vus.set(fam, (vus.get(fam) ?? 0) + 1);
      const k = this.construire(p2, c);
      const e = etiquettesDe(c.g.t);
      const tpl = Poseur.templatesDe(c.g);
      out.push({
        gabarit: c.g.t.id, nom: c.g.t.nom, origine: c.g.t.origine ?? "", forme: c.g.pages ? "deux pages" : "gabarit",
        ...(c.g.pages ? { pages: [c.g.pages.gauche.id, c.g.pages.droite.id] as [string, string] } : {}),
        niveau: Math.max(e.niveau, ...tpl.map((t) => etiquettesDe(t).niveau)) as 1 | 2 | 3,
        raisonsNiveau: [...new Set([e, ...tpl.map((t) => etiquettesDe(t))].flatMap((x) => x.raisonsNiveau))],
        reconnaissable: tpl.some((t) => etiquettesDe(t).reconnaissable) || e.reconnaissable,
        miroir: c.g.t.id.includes("@R1.m") || tpl.some((t) => t.id.includes("@R1.m")),
        rangEditeur: c.rang < nEditeur ? c.rang + 1 : 0, exclu: c.exclu, s1: r3(c.s1), score: r3(k.score),
        fautesDures: this.fautesDuresDe(p2, k), raisons: c.raisons, photos: k.photos, textes: k.textes,
        disposition: k.disposition, ...(k.pages ? { pagesPosees: k.pages } : {}), pagesImprimees: k.couverturePages,
      });
    }
    return out;
  }

  /** CG-16 (03/12) : les pages en BLANC MORT (`blancMort`, choixGabarit.ts) de ces dispositions : photos posées, encre estimée des textes
   *  écrits, corps du plus grand titre. Une page qui partira COLORÉE par M-07 (imprimée sous `OCCUPATION_MIN`, sans texte) n'est pas un blanc. */
  private pagesMortes(disp: [Cible, Disposition][], parts: readonly { page: string; part: number }[], pages: readonly ("gauche" | "droite")[]): ("gauche" | "droite")[] {
    const photos: Rect[] = [], textes: (Rect & { corps: number })[] = [];
    for (const [c, d] of disp) {
      let ip = 0, it = 0;
      for (const cad of cadresDeDisposition(d, c)) {
        if (cad.role === "photo") { if (d.photos[ip++]?.photoId) photos.push(cad); continue; }
        const t = d.textes[it++];
        if (!t?.contenu?.trim()) continue;
        const mm = (t.taille || cad.taille || 10) * MM_PAR_PT;
        const parLigne = Math.max(1, Math.floor(cad.l / (0.5 * mm)));
        textes.push({ x: cad.x, y: cad.y, l: Math.min(cad.l, t.contenu.length * 0.5 * mm), h: Math.min(cad.h, Math.ceil(t.contenu.length / parLigne) * mm * 1.2), corps: mm });
      }
    }
    return pages.filter((pg) => {
      const part = parts.find((x) => x.page === pg)?.part ?? 1;
      const tx = textes.filter((t) => t.x < COUPES[pg].x + 210 && t.x + t.l > COUPES[pg].x);
      if (part < REGLAGES_POSE.OCCUPATION_MIN && !tx.length) return false;
      return blancMort(photos, tx, COUPES[pg].x, false, Math.max(0, ...tx.map((t) => t.corps))).mort;
    });
  }
  /** CG-16 : les pages mortes d'une forme construite ; sous CG-17 aucune (elles reçoivent leur fond après la pose). */
  private blancsMorts(cible: Cible, k: Construit): ("gauche" | "droite")[] {
    if (goutAllume(this.trame, "CG-17")) return [];
    const disp: [Cible, Disposition][] = k.pages ? [["gauche", k.pages.gauche], ["droite", k.pages.droite]] : k.disposition ? [[cible, k.disposition]] : [];
    return this.pagesMortes(disp, k.couverturePages, pagesDe(cible));
  }
  /** CG-17 : cette page d'une planche posée est-elle en blanc mort ? */
  private pageMorte(pl: Planche, cote: "gauche" | "droite", pose: PosePlanche): boolean {
    const disp: [Cible, Disposition][] = pl.mode === "double" ? (pl.double ? [["double", pl.double]] : []) : ([["gauche", pl.gauche], ["droite", pl.droite]] as [Cible, Disposition | null][]).filter((x): x is [Cible, Disposition] => !!x[1]);
    return this.pagesMortes(disp, pose.parties.flatMap((x) => x.pages_imprimees ?? []), [cote]).length > 0;
  }

  /** BANC A/B : les fautes dures d'une forme construite, comptées comme `nDur` de `poserPartie` sous le réglage (le même barème, nommé). */
  private fautesDuresDe(partie: Partie, k: Construit): string[] {
    const f: string[] = [];
    const idee = String(this.trame.planches.find((x) => x.n === partie.n)?.idee ?? "");
    const pageDeTitre = idee === "ouverture" || idee === "itineraire";
    for (const b of k.photos) {
      if (b.visages_coupes > 0) f.push(`${b.id} : visage coupé`);
      if (b.visages_hors > 0) f.push(`${b.id} : visage hors cadre`);
      if (b.personnes_coupees > 0) f.push(`${b.id} : personne coupée`);
      if (b.sujet_cache !== undefined) f.push(`${b.id} : ${b.sujet_cache}`);
      if (b.visages_sous_photo > 0) f.push(`${b.id} : visage sous une photo`);
      /* CG-121 (04/12) : la boîte « principal » coupée (CG-102, réglage `coupesSures`) est une faute dure du contrôle : la pose la compte aussi */
      if ((b.garder_coupes ?? 0) > 0) f.push(`${b.id} : sujet à garder coupé (CG-102)`);
      if (b.zone_perdue > REGLAGES_CHOIX.ZONE_ENTAMEE_MAX) f.push(`${b.id} : zone importante entamée de ${Math.round(b.zone_perdue * 100)} %`);
      if (b.recadrage_aveugle && !k.souples?.get(b.id)) f.push(`${b.id} : recadrage de ${Math.round(b.coupe.part * 100)} % sans sujet connu (CG-28)`);
      if ((this.infos.get(b.id)?.personnes ?? 0) >= 1 && (Math.min(b.cadre.l, b.cadre.h) < REGLAGES_POSE.PERSONNES_COTE_MIN || b.cadre.l * b.cadre.h < REGLAGES_POSE.PERSONNES_AIRE_MIN)) f.push(`${b.id} : personnes en vignette`);
    }
    if (this.trame.recadrage && !pageDeTitre) for (const pg of k.couverturePages) {
      if (pg.part >= PAGE_PRESQUE_VIDE_POSE) continue;
      const coupe = COUPES[pg.page as "gauche" | "droite"];
      if (!k.textes.some((t) => !!t.contenu && t.contenu.trim() !== "" && !!t.cadre && inter(t.cadre, coupe) > 0)) f.push(`page ${pg.page} presque vide`);
    }
    if (!partie.respiration && !pageDeTitre) for (const pg of pagesDe(partie.cible)) {
      const t = trouEnveloppe(k.photos.map((b) => b.cadre), COUPES[pg]);
      if (t && t.h >= REGLAGES_POSE.TROU_H && t.l >= REGLAGES_POSE.TROU_L) f.push(`trou blanc page ${pg}`);
    }
    if (goutAllume(this.trame, "CG-16") && !partie.respiration && !pageDeTitre) for (const pg of this.blancsMorts(partie.cible, k)) f.push(`blanc mort page ${pg} (CG-16)`);
    return f;
  }

  /** `opts.essai` (CG-71) : la partie est posée sans rien écrire dans les compteurs (usages, familles, reconnaissables) ; ils s'écrivent par
   *  `compter()` si elle est retenue. `opts.mesurer` : les fautes dures de la forme posée (`fautes`), comptées comme le banc A/B. Sans
   *  `opts`, la pose d'avant, à l'octet. */
  /** `opts.classement` (CG-132, réglage `faisceau`) : en plus de la forme retenue (la même qu'avant), les `classement − 1` meilleures autres
   *  formes DÉJÀ construites (rangées par la même comparaison `mieux`, un gabarit une fois), chacune finie comme la retenue, dans `options`
   *  (la retenue en tête). Toujours avec `essai` : rien n'est compté avant `compter()`. */
  poserPartie(partie: Partie, precedent: string | null, opts?: { essai?: boolean; mesurer?: boolean; classement?: number }): PartiePosee {
    const vides = { disposition: null, pose: null, ajoutes: [] };
    const ecarts: string[] = [];
    const max = partie.portee === "page" ? 6 : 12;
    let photos = partie.photos.filter((p) => {
      if (this.infos.has(p.id)) return true;
      ecarts.push(`photo ${p.id} absente de la table « photos » de la trame : non posée`);
      return false;
    });
    const vus = new Set<string>();
    photos = photos.filter((p) => (vus.has(p.id) ? (ecarts.push(`photo ${p.id} deux fois sur la même ${partie.portee} : une seule posée`), false) : (vus.add(p.id), true)));
    if (photos.length > max) {
      ecarts.push(`${photos.length} photos pour une ${partie.portee} (au plus ${max}) : les ${photos.length - max} dernières ne sont pas posées (${photos.slice(max).map((p) => p.id).join(", ")})`);
      photos = photos.slice(0, max);
    }
    if (!photos.length) {
      const pt = this.pageDeTexte(partie);
      if (pt) return { disposition: pt.disposition, pose: pt.pose, ajoutes: [] };
      return { ...vides, pose: null };
    }
    const p2: Partie = { ...partie, photos };
    const refs = photos.map((p) => this.infos.get(p.id)!.ref);
    const { cands, infosG, nEditeur, R, avecDecor, extrasPlace } = this.candidatsDe(partie, p2, photos, refs, precedent, ecarts);
    /* CG-30 : les formes ajoutées par la place ne comptent pas pour dire qu'il reste une forme ouverte (sinon elles empêcheraient la
       règle de répétition de céder comme avant, et la double perdrait la forme qu'elle avait sans le réglage) */
    const ouvertesHorsPlace = (l: readonly Candidat[]) => l.some((c) => !extrasPlace.has(c.g));
    if (R && p2.portee === "double" && !cands.some((c) => !c.exclu || c.exclu.startsWith("répétition") || c.exclu.startsWith("voisine"))) {
      ecarts.push(`couleur ${R} non posée : aucun gabarit ne la laisse voir avec ces ${photos.length} photo(s)`);
      for (const c of cands) {
        if (avecDecor(c.g.t)) continue;
        const r = this.premierTour(p2, c.g, precedent);
        Object.assign(c, { perm: r.perm, note: r.note, s1: r.s1, raisons: r.raisons, exclu: this.repetition(this.clesForme(c.g), p2, c.g), aplat: null, pagesS1: r.pagesS1 });
      }
    }
    let ouverts = cands.filter((c) => !c.exclu);
    const relachables = (c: Candidat) => !!c.exclu && c.exclu.startsWith("répétition");
    if (!ouvertesHorsPlace(ouverts)) {
      ecarts.push("toutes les formes possibles sont déjà trop employées : la règle des trois planches et des 15 % est relâchée ici (jamais celle des planches voisines)");
      for (const c of cands) if (relachables(c)) {
        const r = this.premierTour(p2, c.g, precedent);
        Object.assign(c, { perm: r.perm, note: r.note, s1: r.s1 + REGLAGES_POSE.PEN_REPETITION_FORCEE + (c.aplat ? REGLAGES_POSE.PEN_SUR_APLAT : 0), raisons: [...r.raisons, c.exclu!], exclu: null, pagesS1: r.pagesS1 });
      }
      ouverts = cands.filter((c) => !c.exclu);
    }
    /* CG-13 : en dernier recours, les règles relâchables du choix (CG-08, CG-04, CG-03, CG-02) cèdent ENSEMBLE : chaque forme qu'elles écartaient
       revient, au prix d'un point par règle qu'elle enfreint encore (toutes comptées, pas seulement la première) ; la moins fautive gagne.
       Les règles dures (CG-01, CG-05, CG-06, CG-07) ne cèdent jamais. */
    /* CG-72 (réglage `heros`) : les formes rouvertes ici, pour ne dire « dernier recours » que si l'une d'elles est posée */
    const rouvertes13 = new Set<Candidat>();
    if (this.trame.choix && !ouvertesHorsPlace(ouverts)) {
      for (const c of cands) if (c.exclu && /^CG-0[2348]/.test(c.exclu)) {
        const r = this.premierTour(p2, c.g, precedent);
        const v = this.violationsRelachables(p2, c.g, r.perm, r.raisons);
        Object.assign(c, { perm: r.perm, note: r.note, s1: r.s1 + REGLAGES_POSE.PEN_REPETITION_FORCEE * Math.max(1, v.length), raisons: [...r.raisons, ...v.map((x) => `relâchée (CG-13) : ${x}`)], exclu: null, pagesS1: r.pagesS1 });
        rouvertes13.add(c);
      }
      ouverts = cands.filter((c) => !c.exclu);
      if (ouverts.length && !this.trame.heros) ecarts.push("dernier recours (CG-13) : aucune forme ne tenait toutes les règles du choix, la moins fautive est posée");
    }
    if (!ouverts.length) { ecarts.push("aucun gabarit de l'éditeur ne convient"); return vides; }
    ouverts.sort((a, b) => a.s1 - b.s1 || a.rang - b.rang);
    /* P-13 bis : un rôle de la trame passe avant la répétition, mais seulement quand AUCUNE forme non répétée ne le tient ; la forme reprise
       paie un point (elle ne gagne que si elle vaut plus d'un point de mieux) */
    const tientLesRoles = (c: Candidat) => !c.raisons.some((r) => /pas en pleine page|ne traverse pas le pli|pas dans le plus grand cadre|traverse le pli sans/.test(r));
    /* CG-72 (réglage `heros`) : quand au moins une forme ouverte tient les rôles de la trame (le héros dans le plus grand cadre, la pleine en
       pleine page, la double au pli), les autres attendent : elles ne reviennent que si toutes les tenantes laissent une faute dure */
    let horsRoles: Candidat[] = [];
    if (this.trame.heros) {
      const tenantes = ouverts.filter(tientLesRoles);
      if (tenantes.length && tenantes.length < ouverts.length) {
        horsRoles = ouverts.filter((c) => !tientLesRoles(c));
        ouverts = tenantes;
        ecarts.push(`CG-72 : ${tenantes.length} forme(s) tiennent les rôles de la trame ; les ${horsRoles.length} autres (héros hors du plus grand cadre, pleine ou pli non tenus) ne passent qu'en dernier`);
      }
    }
    if (!ouverts.slice(0, REGLAGES_POSE.TOP_K).some(tientLesRoles)) {
      const repris: Candidat[] = [];
      for (const c of cands) {
        if (!relachables(c)) continue;
        const r = this.premierTour(p2, c.g, precedent);
        const essai: Candidat = { ...c, perm: r.perm, note: r.note, s1: r.s1 + REGLAGES_POSE.PEN_REPETITION_FORCEE + (c.aplat ? REGLAGES_POSE.PEN_SUR_APLAT : 0), raisons: [...r.raisons, c.exclu!], exclu: null, pagesS1: r.pagesS1 };
        if (tientLesRoles(essai)) repris.push(essai);
      }
      if (repris.length) {
        repris.sort((a, b) => a.s1 - b.s1);
        ouverts = [...repris.slice(0, 3), ...ouverts];
        ouverts.sort((a, b) => a.s1 - b.s1 || a.rang - b.rang);
      }
    }

    /* second tour */
    /* CG-132 : les écarts dits avant le second tour (ceux d'après nomment la forme retenue) : la base des écarts d'une autre option */
    const ecartsAvantTour = ecarts.length;
    let meilleur: { c: Candidat; k: Construit } | null = null;
    const construits = new Map<Candidat, Construit>();
    /* v2.1 (M-07 dure, N-59) : une page imprimée sous 30 % sans texte écrit est une faute DURE au contrôle : la pose la traite comme un
       visage coupé (on pose les formes suivantes tant qu'elle reste), sauf sur une page de titre (ouverture, itinéraire) */
    const idee = String(this.trame.planches.find((x) => x.n === partie.n)?.idee ?? "");
    const pageDeTitre = idee === "ouverture" || idee === "itineraire";
    const pageVide = (k: Construit) => !!this.trame.recadrage && !pageDeTitre && k.couverturePages.some((pg) => {
      if (pg.part >= PAGE_PRESQUE_VIDE_POSE) return false;
      const coupe = COUPES[pg.page as "gauche" | "droite"];
      return !k.textes.some((t) => !!t.contenu && t.contenu.trim() !== "" && !!t.cadre && inter(t.cadre, coupe) > 0);
    });
    const ch = this.trame.choix;
    /* CG-04 (sous `niveauGraphique`) : un trou blanc dans le bloc de photos d'une page (DA-5, faute dure du contrôle, hors respiration et
       page de titre) est aussi dur qu'un visage coupé : la pose essaie les formes suivantes au lieu de le laisser au contrôle */
    /* CG-28 (seconde passe) : la forme se juge APRÈS l'ajustement M-31 qu'elle subira (cadre plié à la photo quand une personne y serait
       coupée) : le trou blanc qu'il ouvre compte au choix, pas seulement au contrôle */
    const apresM31 = (k: Construit): Rect[] => k.photos.map((b) => {
      const info = this.infos.get(b.id);
      if (!this.trame.recadrage || !info || b.personnes_coupees + b.visages_coupes + b.visages_hors === 0) return b.cadre;
      const rp = info.px.l / info.px.h, c = b.cadre;
      if (c.l / c.h > rp) { const l = c.h * rp; return { ...c, x: c.x + (c.l - l) / 2, l }; }
      const h = c.l / rp; return { ...c, y: c.y + (c.h - h) / 2, h };
    });
    const trouBlanc = (k: Construit) => !partie.respiration && !pageDeTitre && pagesDe(p2.cible).some((pg) => {
      const t = trouEnveloppe(apresM31(k), COUPES[pg]);
      return !!t && t.h >= REGLAGES_POSE.TROU_H && t.l >= REGLAGES_POSE.TROU_L;
    });
    /* CG-05, CG-06, CG-07 (sous `niveauGraphique`) : un sujet caché ou entamé est aussi dur qu'un visage coupé */
    /* CG-28 (v2.1) : un recadrage aveugle que le cadre déformé ne répare pas est une faute dure ; réparable, il compte un quart (départage) */
    const aveugles = (k: Construit) => k.photos.reduce((s2, b) => s2 + (b.recadrage_aveugle ? (k.souples?.get(b.id) ? POIDS_AVEUGLE_REPARABLE : 1) : 0), 0);
    /* CG-29 (réglage `place`) : une personne en pied coupée par un cadre couché est une faute dure (sous le choix en liste, P-14 la compte
       déjà : la même photo ne compte qu'une fois) */
    const pied = (b: BilanPhoto) => this.placeActif && enPiedCoupe(!!this.infos.get(b.id)?.enPied, b.cadre, b, REGLAGES_CHOIX.ZONE_ENTAMEE_MAX);
    const dur = (k: Construit) => k.photos.some((b) => b.visages_coupes > 0 || b.visages_hors > 0 || b.personnes_coupees > 0 || pied(b)
      || (!!b.recadrage_aveugle && !k.souples?.get(b.id))
      || (!!ch && (b.sujet_cache !== undefined || b.visages_sous_photo > 0 || b.zone_perdue > REGLAGES_CHOIX.ZONE_ENTAMEE_MAX))) || pageVide(k)
      || (!!ch && trouBlanc(k));
    /* sous le réglage, une forme sans faute dure passe toujours devant une forme fautive, quelle que soit la note */
    /* sous le réglage, on compte les fautes dures : moins de fautes passe devant, puis la note */
    const nDur = (k: Construit) => k.photos.filter((b) => b.visages_coupes > 0 || b.visages_hors > 0 || b.personnes_coupees > 0 || pied(b)
      || b.sujet_cache !== undefined || b.visages_sous_photo > 0 || b.zone_perdue > REGLAGES_CHOIX.ZONE_ENTAMEE_MAX).length
      + (pageVide(k) ? 1 : 0) + (trouBlanc(k) ? 1 : 0) + aveugles(k)
      /* CG-16 (03/12, sous le réglage `gout`) : une page en blanc mort compte comme un QUART de faute dure : elle départage deux formes
         également fautives, elle ne fait jamais choisir une forme qui coupe davantage (au banc, compter un point entier ajoutait trois fautes
         du contrôle sur un voyage) */
      + (goutAllume(this.trame, "CG-16") && !partie.respiration && !pageDeTitre ? REGLAGES_GOUT.POIDS_BLANC_MORT * this.blancsMorts(p2.cible, k).length : 0)
      /* M-08 : une photo de personnes trop petite est une faute dure du contrôle */
      + k.photos.filter((b) => (this.infos.get(b.id)?.personnes ?? 0) >= 1
        && (Math.min(b.cadre.l, b.cadre.h) < REGLAGES_POSE.PERSONNES_COTE_MIN || b.cadre.l * b.cadre.h < REGLAGES_POSE.PERSONNES_AIRE_MIN)).length;
    /* CG-28 (d, seconde passe) : un recadrage aveugle de moins ne fait passer une forme devant que si elle n'imprime aucune page moins que
       l'autre (`COUVERTURE_CEDEE_MAX`) : jamais un sujet gardé au prix d'un bloc rétréci et de blanc */
    const nDurSans = (k: Construit) => nDur(k) - aveugles(k);
    const couvreAutant = (k: Construit, m: Construit) => k.couverturePages.every((pg) => pg.part >= (m.couverturePages.find((x) => x.page === pg.page)?.part ?? 0) - COUVERTURE_CEDEE_MAX);
    /* CG-30, CG-31 (réglage `place`) : un paysage en vignette, un cadre trop petit qui ne peut pas grandir pèsent `POIDS_PLACE` ; ils ne font
       passer une forme devant que si elle n'a pas plus de fautes dures et qu'AUCUNE de ses pages ne s'imprime moins (pas un blanc de plus) */
    const placeMemo = new Map<Construit, number>();
    const typePlace = String(this.trame.planches.find((x) => x.n === partie.n)?.type ?? "");
    const placePermise = !pageDeTitre && !partie.respiration && typePlace !== "page1" && typePlace !== "derniere";
    const malPlace = (x: Construit, g: InfoGabarit): number => {
      if (!this.placeActif) return 0;
      let v = placeMemo.get(x);
      /* CG-31 ne joue pas là où le blanc est voulu (page de titre, respiration, page 1, dernière) : un petit cadre n'y pèse rien */
      if (v === undefined) { const mp = this.malPlaces(x, g); v = REGLAGES_PLACE.POIDS_PLACE * (mp.paysages.length + (placePermise ? mp.petits.length : 0) + mp.etroits.length + mp.residuelles.length); placeMemo.set(x, v); }
      return v;
    };
    const gDe = new Map<Construit, InfoGabarit>();
    const couvrePlace = (k: Construit, m: Construit) => k.couverturePages.every((pg) => pg.part >= (m.couverturePages.find((x) => x.page === pg.page)?.part ?? 0) - 1e-9);
    const departagePlace = (k: Construit, m: Construit): boolean | null => {
      if (!this.placeActif) return null;
      const pk = malPlace(k, gDe.get(k)!), pm = malPlace(m, gDe.get(m)!);
      /* jamais au profit d'une forme qui porte plus de fautes du contrôle (sujet caché, zone entamée, vignette de personnes…), même là où
         le choix sans liste ne les compte pas comme dures */
      if (pk < pm - 1e-9 && couvrePlace(k, m) && nDur(k) <= nDur(m) + 1e-9) return true;
      if (pm < pk - 1e-9 && couvrePlace(m, k) && nDur(m) <= nDur(k) + 1e-9) return false;
      return null;
    };
    const mieux = (k: Construit, m: Construit) => {
      if (!ch) {
        /* sans le choix en liste : la place ne départage que deux formes également dures (jamais une forme qui coupe contre une qui ne coupe pas) */
        if (this.placeActif && dur(k) === dur(m)) { const d = departagePlace(k, m); if (d !== null) return d; }
        return k.score < m.score - 1e-9;
      }
      if (Math.abs(nDurSans(k) - nDurSans(m)) > 1e-9) return nDurSans(k) < nDurSans(m);
      /* un recadrage serré (sans faute) que rien ne répare pèse moins qu'un aveugle, mais départage aussi, au même prix de place */
      const souci = (x: Construit) => aveugles(x) + POIDS_SERRE * x.photos.filter((b) => b.recadrage_serre && !x.souples?.get(b.id)).length;
      const ak = souci(k), am = souci(m);
      if (ak < am - 1e-9 && couvreAutant(k, m)) return true;
      if (am < ak - 1e-9 && couvreAutant(m, k)) return false;
      /* la place départage ensuite, jamais au profit d'une forme qui a plus de souci (au banc : un recadrage aveugle de plus gagnait par la
         place, puis des formes à vignettes gagnaient sur elle) */
      const d = departagePlace(k, m);
      if (d === true && ak <= am + 1e-9) return true;
      if (d === false && am <= ak + 1e-9) return false;
      return k.score < m.score - 1e-9;
    };
    /* P3-00 : tant que la meilleure forme coupe un visage (ou sort un visage principal), on pose les suivantes, par paquets, jusqu'à 96 */
    /* CG-15 : un gabarit qui laisse une faute dure fait poser son MIROIR tout de suite, avant un autre gabarit (l'autre coin pour CG-07) */
    const construire = (c: Candidat): Construit => { const k = this.construire(p2, c); gDe.set(k, c.g); return k; };
    const ouvertParId = new Map(ouverts.map((c) => [c.g.t.id, c]));
    let miroirGagnant: { de: string; vers: string } | null = null;
    const essayerMiroir = (c: Candidat, k: Construit) => {
      if (!ch || nDur(k) === 0) return;
      const m = this.miroirDe(c.g.t);
      const cm = m ? ouvertParId.get(m.id) : undefined;
      if (!cm || construits.has(cm)) return;
      const km = construire(cm);
      construits.set(cm, km);
      if (!meilleur || mieux(km, meilleur.k)) { meilleur = { c: cm, k: km }; if (nDur(km) < nDur(k)) miroirGagnant = { de: c.g.t.id, vers: cm.g.t.id }; }
    };
    for (let debut = 0; debut < Math.min(ouverts.length, 96); debut += REGLAGES_POSE.TOP_K) {
      /* CG-30, CG-31 (réglage `place`) : une forme sans faute dure mais mal placée fait poser les suivantes aussi (jusqu'à 96) */
      if (meilleur && !(ch ? nDur(meilleur.k) > 0 : dur(meilleur.k)) && !(this.placeActif && malPlace(meilleur.k, meilleur.c.g) > 0)) break;
      for (const c of ouverts.slice(debut, debut + REGLAGES_POSE.TOP_K)) {
        if (construits.has(c)) continue;
        const k = construire(c);
        construits.set(c, k);
        if (!meilleur || mieux(k, meilleur.k)) meilleur = { c, k };
        essayerMiroir(c, k);
      }
    }
    const mg = miroirGagnant as { de: string; vers: string } | null;
    if (mg && meilleur && meilleur.c.g.t.id === mg.vers) ecarts.push(`${mg.de} laissait une faute dure : son miroir est posé avant un autre gabarit (CG-15)`);
    /* CG-72 : une faute dure pèse plus qu'un rôle : si toutes les tenantes en laissent une, les formes hors rôles concourent */
    if (horsRoles.length && meilleur && (ch ? nDur(meilleur.k) > 0 : dur(meilleur.k))) {
      const avant = meilleur.c;
      for (const c of horsRoles.slice(0, REGLAGES_POSE.TOP_K * 2)) {
        if (construits.has(c)) continue;
        const k = construire(c);
        construits.set(c, k);
        if (ch ? mieux(k, meilleur.k) : !dur(k) && dur(meilleur.k)) meilleur = { c, k };
      }
      if (meilleur.c !== avant) ecarts.push(`CG-72 : toutes les formes qui tiennent les rôles laissaient une faute dure ; ${meilleur.c.g.t.id} en laisse moins, sans tenir le rôle`);
    }
    /* P3-00 : la règle des visages passe AVANT la répétition : si toutes les formes ouvertes coupent un visage, les formes écartées pour
       répétition (planche voisine comprise) reviennent, avec le point de répétition forcée */
    if (meilleur && dur(meilleur.k)) {
      const repris = cands.filter((x) => x.exclu && (x.exclu.startsWith("répétition") || x.exclu.startsWith("voisine"))).flatMap((x) => {
        const r = this.premierTour(p2, x.g, precedent);
        /* CG-08 et CG-02 tiennent aussi pour une forme reprise malgré la répétition (CG-13 : la répétition cède avant elles) */
        if (this.choixSurAffectation(p2, x.g, r.perm)) return [];
        return [{ ...x, perm: r.perm, note: r.note, s1: r.s1 + REGLAGES_POSE.PEN_REPETITION_FORCEE + (x.aplat ? REGLAGES_POSE.PEN_SUR_APLAT : 0), raisons: [...r.raisons, `répétition : ${x.exclu!.replace(/^(répétition|voisine) : /, "")}`], exclu: null, pagesS1: r.pagesS1 } as Candidat];
      }).sort((a, b) => a.s1 - b.s1).slice(0, 32);
      for (const x of repris) {
        const k = construire(x);
        construits.set(x, k);
        if (ch ? mieux(k, meilleur.k) : (dur(meilleur.k) ? (!dur(k) || k.score < meilleur.k.score) : (!dur(k) && k.score < meilleur.k.score))) meilleur = { c: x, k };
      }
      if (!dur(meilleur.k)) ecarts.push(`un visage aurait été coupé par toutes les formes non répétées : ${meilleur.c.g.t.id} repris malgré la répétition (P3-00 passe avant P2-01)`);
    }
    /* CG-13 (suite) : si toutes les formes ouvertes laissent une faute dure du contrôle, les formes écartées par une règle relâchable du
       choix (CG-08, CG-04, CG-03, CG-02) reviennent, au prix d'un point par règle enfreinte : une faute dure pèse plus qu'une règle du choix */
    if (ch && meilleur && nDur(meilleur.k) > 0) {
      const avant = meilleur.c;
      const relaches = cands.filter((x) => x.exclu && /^CG-0[2348]/.test(x.exclu)).map((x) => {
        const r = this.premierTour(p2, x.g, precedent);
        const v = this.violationsRelachables(p2, x.g, r.perm, r.raisons);
        return { ...x, perm: r.perm, note: r.note, s1: r.s1 + REGLAGES_POSE.PEN_REPETITION_FORCEE * Math.max(1, v.length), raisons: [...r.raisons, ...v.map((y) => `relâchée (CG-13) : ${y}`)], exclu: null, pagesS1: r.pagesS1 } as Candidat;
      }).sort((a, b) => a.s1 - b.s1).slice(0, 32);
      for (const x of relaches) {
        const k = construire(x);
        construits.set(x, k);
        if (mieux(k, meilleur.k)) meilleur = { c: x, k };
      }
      if (meilleur.c !== avant) ecarts.push(`dernier recours (CG-13) : toutes les formes ouvertes laissaient une faute dure ; ${meilleur.c.g.t.id} en laisse moins`);
    }
    /* CG-29 (réglage `place`) : une personne en pied reste coupée par un cadre couché : la pose cherche parmi TOUS les gabarits candidats
       (écartés compris, hors aplat) ceux qui lui donnent un cadre vertical au premier tour ; elle prend le meilleur s'il a moins de fautes
       dures et qu'aucune de ses pages ne s'imprime moins (pas de personne gardée au prix d'une page vidée : la trame a déjà évité la page qui ne peut pas la tenir) */
    if (this.placeActif && meilleur && meilleur.k.photos.some(pied)) {
      const mk = meilleur.k, avant = meilleur.c;
      const iPied = p2.photos.map((p, i) => (mk.photos.find((b) => b.id === p.id && pied(b)) ? i : -1)).filter((i) => i >= 0);
      const essais: Candidat[] = [];
      for (const x of cands) {
        if (x === meilleur.c || construits.has(x) || (x.exclu && /aplat/.test(x.exclu))) continue;
        const r = x.perm.length ? { perm: x.perm, note: x.note, s1: x.s1, raisons: x.raisons, pagesS1: x.pagesS1 } : this.premierTour(p2, x.g, precedent);
        if (!iPied.every((i) => !cadreCouche(x.g.photos[r.perm[i]]))) continue;
        essais.push({ ...x, perm: r.perm, note: r.note, s1: r.s1 + (x.exclu ? REGLAGES_POSE.PEN_REPETITION_FORCEE : 0), raisons: x.exclu ? [...r.raisons, `relâchée (CG-29) : ${x.exclu}`] : r.raisons, exclu: null, pagesS1: r.pagesS1 });
      }
      essais.sort((a2, b2) => a2.s1 - b2.s1);
      for (const x of essais.slice(0, REGLAGES_POSE.TOP_K * 3)) {
        const kx = construire(x);
        construits.set(x, kx);
        const moins = ch ? nDur(kx) < nDur(meilleur.k) - 1e-9 : dur(meilleur.k) && !dur(kx);
        if (moins && couvrePlace(kx, mk)) meilleur = { c: x, k: kx };
      }
      if (meilleur.c !== avant) ecarts.push(`une personne en pied était coupée par un cadre couché : ${meilleur.c.g.t.id} lui donne un cadre vertical (CG-29)`);
    }
    /* CG-30 (réglage `place`) : un paysage large reste dans le plus petit cadre (aucun échange possible) : la pose cherche parmi tous les
       candidats (écartés compris, hors aplat) ceux qui lui donnent un cadre qui n'est pas un détail ; elle prend le meilleur s'il n'a pas
       plus de fautes dures, est moins mal placé, et n'imprime aucune page moins */
    if (this.placeActif && meilleur && this.malPlaces(meilleur.k, meilleur.c.g).paysages.length) {
      const mk = meilleur.k, avant = meilleur.c;
      const ids0 = this.malPlaces(mk, avant.g).paysages;
      const iL = p2.photos.map((p, i) => (ids0.includes(p.id) ? i : -1)).filter((i) => i >= 0);
      const essais: Candidat[] = [];
      for (const x of cands) {
        if (x === meilleur.c || construits.has(x) || (x.exclu && /aplat/.test(x.exclu))) continue;
        const r = x.perm.length ? { perm: x.perm, note: x.note, s1: x.s1, raisons: x.raisons, pagesS1: x.pagesS1 } : this.premierTour(p2, x.g, precedent);
        if (!iL.every((i) => !cadreDetail(x.g.aireRel[r.perm[i]]))) continue;
        essais.push({ ...x, perm: r.perm, note: r.note, s1: r.s1 + (x.exclu ? REGLAGES_POSE.PEN_REPETITION_FORCEE : 0), raisons: x.exclu ? [...r.raisons, `relâchée (CG-30) : ${x.exclu}`] : r.raisons, exclu: null, pagesS1: r.pagesS1 });
      }
      essais.sort((a2, b2) => a2.s1 - b2.s1);
      for (const x of essais.slice(0, REGLAGES_POSE.TOP_K * 3)) {
        const kx = construire(x);
        construits.set(x, kx);
        const pasPlusDur = ch ? nDur(kx) <= nDur(meilleur.k) + 1e-9 : !dur(kx) || dur(meilleur.k);
        if (pasPlusDur && couvrePlace(kx, mk) && malPlace(kx, x.g) < malPlace(meilleur.k, meilleur.c.g) - 1e-9) meilleur = { c: x, k: kx };
      }
      if (meilleur.c !== avant) ecarts.push(`un paysage en plan large était dans le plus petit cadre : ${meilleur.c.g.t.id} lui donne un cadre plus grand (CG-30)`);
    }
    /* CG-132 (06/12) : la fin de la pose d'une forme, déplacée telle quelle dans `finir` pour servir aussi aux autres options du faisceau */
    const finir = (c: Candidat, k: Construit, ecarts: string[]): PartiePosee => {
    if (this.trame.heros && rouvertes13.has(c)) ecarts.push("dernier recours (CG-13) : aucune forme ne tenait toutes les règles du choix, la moins fautive est posée (CG-72 : elle vient des formes rouvertes)");
    /* M-31 (N-60) : si AUCUNE forme ne garde une personne entière, le cadre se plie à la photo (dans sa case, centré) : un peu de blanc,
       jamais une personne coupée (« dans le doute, on ne coupe pas ») */
    if (this.trame.recadrage) for (const b of k.photos) if (b.personnes_coupees + b.visages_coupes + b.visages_hors > 0 && this.ajusterAuxPersonnes(k, b, p2.cible)) ecarts.push(`${b.id} : aucune forme ne la gardait entière : cadre ajusté à la photo, personne n'est coupé (M-31)`);
    /* CG-28 (b) : le gabarit est gardé, le cadre se déforme pour garder le sujet (grandi dans le blanc, ou sur la place que son voisin cède ;
       jamais rétréci) */
    if (this.trame.recadrage) for (const b of k.photos) {
      /* une photo que M-31 a déjà rendue entière (cadre plié à la photo) n'a plus de recadrage aveugle */
      const sp = b.recadrage_aveugle || b.recadrage_serre ? k.souples?.get(b.id) : null;
      if (!sp) continue;
      const avant = b.coupe.part;
      if (this.deformerCadre(k, b, sp.rect, p2.cible)) {
        for (const v of sp.voisins) {
          const bv = k.photos.find((x) => x.id === v.id);
          if (bv) this.deformerCadre(k, bv, v.rect, p2.cible);
        }
        const cede = sp.voisins.length ? `, ${sp.voisins.map((v) => v.id).join(", ")} lui cède sa place` : "";
        b.cadre_souple = `cadre ${sp.grandi ? `agrandi de ${Math.round(sp.grandi * 100)} %` : "déformé"}${cede}`;
        ecarts.push(`${b.id} : ${b.cadre_souple} pour garder le sujet : la photo perd ${Math.round(b.coupe.part * 100)} % au lieu de ${Math.round(avant * 100)} % (CG-28)`);
        /* la page imprimée suit le cadre déformé (le contrôle lit cette part) */
        const encres = k.textes.filter((t) => t.place !== "sans-cadre" && t.cadre).map((t) => t.cadre as Rect);
        k.couverturePages = this.pagesImprimees(p2.cible, k.photos.map((x) => x.cadre), encres, p2.serie).pages;
      }
    }
    /* CG-31, CG-32 (réglage `place`) : un cadre trop petit grandit sans se déformer ; une bande vide en haut ou en bas d'une page est prise par
       les cadres qui la bordent. Jamais sur une page de titre, une respiration, la page 1 ni la dernière (leur blanc est voulu) */
    let bandesPied: PosePartie["bande_pied"];
    if (this.placeActif) {
      const permis = placePermise;
      let change = false;
      if (permis && this.agrandirLesPetits(k, c.g, p2.cible, ecarts)) change = true;
      if (permis && this.remplirLesBandes(k, c.g, p2, ecarts)) change = true;
      /* CG-35 (réglage `geometrie`) : la bande vide que CG-32 n'a pas prise est notée (le compositeur y reprend une photo de la réserve),
         et en attendant le bloc se recentre */
      if (permis && this.geometrieActif) {
        const bp = this.blancDuPied(k, p2, ecarts);
        if (bp.bandes.length) bandesPied = bp.bandes;
        if (bp.change) change = true;
      }
      if (change) {
        const encres = k.textes.filter((t) => t.place !== "sans-cadre" && t.cadre).map((t) => t.cadre as Rect);
        k.couverturePages = this.pagesImprimees(p2.cible, k.photos.map((x) => x.cadre), encres, p2.serie).pages;
      }
      /* ce qui reste mal placé est dit (contrôle : CG-29 faute dure, CG-30 et CG-31 signaux) */
      const mp = this.malPlaces(k, c.g);
      for (const b of k.photos) {
        if (pied(b)) b.en_pied_coupe = 1;
        if (mp.paysages.includes(b.id)) b.paysage_en_detail = 1;
        if (permis && cadreTropPetit(b.cadre)) b.cadre_petit = 1;
      }
    }
    let couleurPosee: string | null = null, comment = R ? `couleur ${R} non posée` : "pas d'aplat demandé";
    if (R && c.aplat) {
      couleurPosee = R;
      comment = `cadres de ${c.g.t.id} posés sur l'aplat de ${c.aplat.base.id} (disposition retouchée)`;
      const dessine = cands.find((x) => x.g.decorRoles.includes(R));
      ecarts.push(`couleur ${R} : ${comment} ; ${dessine ? `le gabarit dessiné à aplat ${dessine.g.t.id} tenait moins bien la trame` : `aucun gabarit dessiné ne porte d'aplat ${R} pour ${photos.length} photo(s)`}`);
    } else if (R && c.g.decorRoles.includes(R)) { couleurPosee = R; comment = "gabarit dessiné à aplat"; }
    for (const r of c.raisons.filter((x) => /pas en pleine page|ne traverse pas le pli|pas dans le plus grand cadre|traverse le pli sans/.test(x))) {
      const pli = /ne traverse pas le pli/.test(r) && cands.some((x) => x !== c && !x.exclu && x.g.croisePli.some(Boolean))
        ? " : toute pose qui traverse le pli y met un visage (ou coûte plus)" : "";
      const aplatImpose = R && couleurPosee && /pleine page/.test(r) && cands.some((x) => x.exclu?.startsWith("ses photos cacheraient l'aplat"))
        ? ` : une photo pleine page cacherait l'aplat ${R} demandé ; pleine page et aplat se contredisent, l'aplat est gardé` : "";
      ecarts.push(`rôle non tenu : ${r}${pli}${aplatImpose}`);
    }
    const rep = c.raisons.find((r) => r.startsWith("répétition"));
    if (rep) ecarts.push(`répétition forcée : ${rep.replace(/^répétition : /, "")} ; aucune autre forme ne tient le rôle voulu par la trame à moins d'un point`);

    /* les gabarits écartés en tête du classement de l'éditeur, et pourquoi */
    const ecartes: Ecarte[] = [];
    for (const x of cands) {
      if (x === c) continue;
      if (ecartes.length >= 5) break;
      let raison: string;
      if (x.exclu) raison = x.exclu;
      else {
        const kx = construits.get(x);
        const pourquoi = [...x.raisons, ...(kx ? kx.ecarts : [])];
        raison = `${pourquoi.length ? pourquoi.join(" ; ") + " ; " : ""}${kx ? `score ${kx.score.toFixed(2)} contre ${k.score.toFixed(2)}` : `premier tour ${x.s1.toFixed(2)} (contre ${c.s1.toFixed(2)} pour le retenu), hors des ${REGLAGES_POSE.TOP_K} posés en entier`}`;
      }
      ecartes.push({ id: x.g.t.id, rang: x.rang + 1, raison });
    }
    const pose: PosePartie = {
      cible: p2.cible, gabarit: c.g.t.id, nom: c.g.t.nom, origine: c.g.t.origine, mode: k.mode, ...(k.aplatDe ? { aplat_de: k.aplatDe } : {}),
      ...(c.g.pages ? { forme: "deux pages" as const } : {}),
      rang_editeur: c.rang < nEditeur ? c.rang + 1 : 0, note_editeur: r3(c.note), score: r3(k.score), candidats: infosG.length,
      photos: k.photos, textes: k.textes, couleur: { demandee: p2.couleur, posee: couleurPosee, comment },
      pages_imprimees: k.couverturePages, ecartes, ecarts: [...ecarts, ...k.ecarts],
      ...(bandesPied ? { bande_pied: bandesPied } : {}),
    };
    if (ch) {
      const e = etiquettesDe(c.g.t);
      const b = this.mieuxNotee(p2);
      const admissibles = cands.filter((x) => !x.exclu).length;
      const relache = c.raisons.find((r) => r.startsWith("relâchée (CG-13)"));
      pose.choix = {
        niveau: e.niveau,
        raison: [
          partie.force ? `la forme d'ouverture voulue par la trame` : `le mieux noté des ${admissibles} gabarits admissibles (CG-12)`,
          `niveau ${e.niveau}${e.raisonsNiveau.length ? ` : ${e.raisonsNiveau.join(", ")}` : " : grille alignée"} (réglage ${ch.niveau})`,
          ...(b && p2.photos.length > 1 ? [`la photo la mieux notée (${p2.photos[b.i].id}, ${b.note.toFixed(2)}) dans le plus grand cadre`] : []),
          ...(nDur(k) > 0 ? ["aucune forme sans faute dure : la moins fautive"] : []),
          ...(c.g.t.id.includes("@R1.m") ? ["le gabarit en miroir (CG-15)"] : []),
          ...(relache ? [relache] : []),
        ].join(" ; "),
        suivants: ecartes.slice(0, 2).map((x) => ({ id: x.id, raison: enMotsSimples(x.raison) })),
      };
    }
    if (!opts?.essai) this.compterPartie(c, p2, partie);
    return {
      disposition: k.disposition, ...(k.pages ? { pages: k.pages } : {}), pose, ajoutes: k.ajoutes,
      ...(opts?.essai ? { compter: () => this.compterPartie(c, p2, partie) } : {}),
      /* 04/12 (CG-121) : la mesure de CG-71 compte aussi le pli, comme le contrôle (P-15, DA-3) : sans lui, une double entière qui pose un
         visage ou un corps dans le pli passait pour « 0 faute » contre deux pages saines (révélé par `texteHorsDuPli`, fusion de main) */
      ...(opts?.mesurer ? { fautes: [...this.fautesDuresDe(p2, k), ...fautesDuPli(k.photos)] } : {}),
    };
    };
    const retenue = meilleur!;
    const ecartsBase = ecarts.slice(0, ecartsAvantTour);
    const principal = finir(retenue.c, retenue.k, ecarts);
    const kMax = opts?.classement ?? 1;
    if (kMax <= 1) return principal;
    /* CG-132 : les autres options, rangées par la comparaison même de la pose ; à égalité, l'ordre où elles ont été construites */
    const ordre = [...construits.entries()].map(([c2, k2], rang) => ({ c2, k2, rang })).filter((x) => x.c2 !== retenue.c && x.c2.g.t.id !== retenue.c.g.t.id);
    ordre.sort((a, b) => (mieux(a.k2, b.k2) ? -1 : mieux(b.k2, a.k2) ? 1 : a.rang - b.rang));
    const prisIds = new Set<string>([retenue.c.g.t.id]);
    const options: PartiePosee[] = [principal];
    for (const x of ordre) {
      if (options.length >= kMax) break;
      if (prisIds.has(x.c2.g.t.id)) continue;
      prisIds.add(x.c2.g.t.id);
      options.push(finir(x.c2, x.k2, [...ecartsBase]));
    }
    return { ...principal, options };
  }

  /** CG-71 : les pages de cette pose que M-07 habillerait d'un fond : imprimées sous `OCCUPATION_MIN` sans texte écrit (une page sans
   *  pose est vide, donc unie). */
  private pagesUnies(pose: PosePartie | null, cotes: readonly ("gauche" | "droite")[]): number {
    if (!pose) return cotes.length;
    return cotes.filter((pg) => {
      const part = pose.pages_imprimees?.find((x) => x.page === pg)?.part ?? 0;
      if (part >= REGLAGES_POSE.OCCUPATION_MIN) return false;
      return !pose.textes.some((t) => !!t.contenu?.trim() && !/^(Titre|Texte|Légende)$/.test(t.contenu) && !!t.cadre && inter(t.cadre, COUPES[pg]) > 0);
    }).length;
  }

  /** Les COMPTEURS d'une partie posée (CG-11 reconnaissables, P-13 usages, CG-64 familles), sortis de `poserPartie` tels quels (03/12 nuit,
   *  CG-71) : appelés pour la forme retenue seulement, jamais pour un essai. */
  private compterPartie(c: Candidat, p2: Partie, partie: Partie): void {
    if (this.trame.choix && !partie.force && !partie.repetitionVoulue) for (const t of Poseur.templatesDe(c.g)) {
      if (!etiquettesDe(t).reconnaissable) continue;
      const cle = this.famille(t);
      this.usagesReconnaissables.set(cle, (this.usagesReconnaissables.get(cle) ?? 0) + 1);
      this.totalReconnaissables++;
    }
    for (const cle of this.clesForme(c.g)) {
      const u = this.usages.get(cle) ?? [];
      u.push(p2.index);
      this.usages.set(cle, u);
    }
    if (this.trame.rythme && !partie.repetitionVoulue) {
      if (p2.cible === "gauche") this.gaucheIci = { index: p2.index, type: this.familleTypes(c.g) };
      const ft = this.familleIci(c.g, p2);
      if (ft) this.usagesTypes.set(ft, [...(this.usagesTypes.get(ft) ?? []), p2.index]);
    }
  }

  /** CG-71 : l'état des compteurs, pour revenir en arrière après un essai (les tableaux sont copiés : `usages` les allonge sur place). */
  private instantaneCompteurs() {
    return {
      usages: new Map([...this.usages].map(([k, v]) => [k, [...v]])), usagesTypes: new Map([...this.usagesTypes].map(([k, v]) => [k, [...v]])),
      gaucheIci: this.gaucheIci, reconnaissables: new Map(this.usagesReconnaissables), total: this.totalReconnaissables,
    };
  }
  private restaurerCompteurs(x: ReturnType<Poseur["instantaneCompteurs"]>): void {
    this.usages.clear(); for (const [k, v] of x.usages) this.usages.set(k, [...v]);
    this.usagesTypes.clear(); for (const [k, v] of x.usagesTypes) this.usagesTypes.set(k, [...v]);
    this.gaucheIci = x.gaucheIci;
    this.usagesReconnaissables.clear(); for (const [k, v] of x.reconnaissables) this.usagesReconnaissables.set(k, v);
    this.totalReconnaissables = x.total;
  }

  /* ───── la pose en faisceau (06/12, CG-132 à CG-139) ───── */

  /** CG-132 : ce que les compteurs ont gagné entre deux instantanés (une planche posée), pour les rejouer sur un autre Poseur (CG-137). */
  private static deltaCompteurs(avant: Compteurs, apres: Compteurs): DeltaCompteurs {
    const suffixes = (a: Map<string, number[]>, b: Map<string, number[]>): [string, number[]][] =>
      [...b].map(([k, v]): [string, number[]] => [k, v.slice(a.get(k)?.length ?? 0)]).filter(([, v]) => v.length > 0);
    return {
      usages: suffixes(avant.usages, apres.usages), usagesTypes: suffixes(avant.usagesTypes, apres.usagesTypes),
      reconnaissables: [...apres.reconnaissables].map(([k, v]): [string, number] => [k, v - (avant.reconnaissables.get(k) ?? 0)]).filter(([, v]) => v !== 0),
      total: apres.total - avant.total, gaucheIci: apres.gaucheIci,
    };
  }
  private appliquerDelta(d: DeltaCompteurs, gaucheIci = true): void {
    for (const [k, v] of d.usages) this.usages.set(k, [...(this.usages.get(k) ?? []), ...v]);
    for (const [k, v] of d.usagesTypes) this.usagesTypes.set(k, [...(this.usagesTypes.get(k) ?? []), ...v]);
    for (const [k, v] of d.reconnaissables) this.usagesReconnaissables.set(k, (this.usagesReconnaissables.get(k) ?? 0) + v);
    this.totalReconnaissables += d.total;
    if (gaucheIci) this.gaucheIci = d.gaucheIci;
  }

  /** CG-135 : le quota de profonds de M-07 (le `profondsM07Max` de `finirLaPose`). */
  private get profondsMax(): number { return Math.max(1, Math.floor(Math.max(0, this.nbPlanches - 2) / REGLAGES_MAGAZINE_AZ.PROFOND_UNE_SUR)); }

  /**
   * CG-132 : les formes d'UNE planche depuis l'état d'une suite : la première est celle du glouton depuis cet état (le corps de la boucle de
   * `poser`, recopié règle pour règle) ; les suivantes sont les autres options (`classement`), au plus `k`. Une planche « pages » : jusqu'à
   * trois doubles entières (CG-71) et des paires gauche × droite. Chaque option est copiée en entier (rien n'est partagé entre deux suites).
   */
  private optionsDePlanche(pt: PlancheTrame, i: number, planchesT: readonly PlancheTrame[], aDerniere: boolean, etat: EtatPose, k: number): { faite: PlancheFaite; etat: EtatPose; passage: number }[] {
    this.restaurerCompteurs(etat.compteurs);
    const globaux: string[] = [];
    const premiere = i === 0, derniere = aDerniere && i === planchesT.length - 1;
    let force = pt.gabarit ?? null;
    let ouvertureForcee = etat.ouvertureForcee;
    if (force && !signatureHorsProposition(force) && goutAllume(this.trame, "CG-19")) {
      if (ouvertureForcee) { globaux.push(`CG-19 : planche ${i + 1}, la forme d'ouverture ${force} ne s'impose pas deux ouvertures de suite`); force = null; ouvertureForcee = false; }
      else ouvertureForcee = true;
    }
    const id = premiere ? "pl-1" : derniere ? "pl-fin" : `pl-${i + 1}`;
    const ecarts0: string[] = [];
    const couleur = typeof pt.couleur === "string" ? pt.couleur : pt.couleur?.role ?? null;
    if (couleur && !(this.M.nuancier.ROLES_COULEUR as readonly string[]).includes(couleur)) ecarts0.push(`couleur « ${couleur} » : pas un rôle du nuancier`);
    const couleurOk = couleur && (this.M.nuancier.ROLES_COULEUR as readonly string[]).includes(couleur) ? couleur : null;
    const textesDe = (c?: CoteTrame | null): TexteTrame[] => (c?.textes ?? []).filter((t) => t && typeof t.contenu === "string" && t.contenu.trim());
    const rupture = pt.rupture as { type?: string } | null | undefined;
    const estSerie = (ps: PhotoPlanche[]) => rupture?.type === "serie"
      || (ps.length >= 4 && ps.every((p) => !["heros", "pleine", "double"].includes(p.role)) && Math.max(...ps.map((p) => this.poidsDe(p))) - Math.min(...ps.map((p) => this.poidsDe(p))) < 0.01);
    const partie = (cible: Cible, photos: PhotoPlanche[], textes: TexteTrame[]): Partie => ({
      n: pt.n, index: i, cible, portee: cible === "double" ? "double" : "page", photos, textes, couleur: couleurOk, repetitionVoulue: !!pt.repetition_voulue, serie: estSerie(photos) || !!pt.serie, force, respiration: !!pt.respiration,
    });
    const ex = (c: CoteTrame | null | undefined) => c ?? { photos: [], textes: [] };
    const poser = (p: Partie, kk: number): PartiePosee[] => {
      const r = this.poserPartie(p, etat.prec[p.cible], { essai: true, mesurer: true, classement: kk });
      return r.options ?? [r];
    };
    type Variante = { parts: [Cible | "auto", PartiePosee][]; ecarts: string[]; dit: { texte: string; sur: number } | null; doubleGagnee: boolean };
    const variantes: Variante[] = [];
    /* les paires gauche × droite : la droite se pose après la gauche comptée (CG-64 lit la gauche déjà posée) */
    const paires = (gauche: () => PartiePosee[], droite: () => PartiePosee[], max: number): [PartiePosee, PartiePosee][] => {
      const out: [PartiePosee, PartiePosee][] = [];
      for (const g of gauche()) {
        this.restaurerCompteurs(etat.compteurs);
        g.compter?.();
        for (const d of droite()) out.push([g, d]);
      }
      return out.slice(0, max);
    };
    const kG = k > 1 ? 2 : 1, kD = k > 1 ? 2 : 1;
    if (premiere) {
      const cote = pt.droite ?? { photos: pt.photos, textes: pt.textes };
      if (pt.type === "page1" && pt.gauche) ecarts0.push("page 1 : une page gauche est donnée, ignorée (la page 1 est une page droite seule)");
      for (const r of poser(partie("droite", ex(cote).photos ?? [], textesDe(cote)), k)) variantes.push({ parts: [["droite", r]], ecarts: [], dit: null, doubleGagnee: false });
    } else if (derniere) {
      if (pt.droite) ecarts0.push("dernière page : une page droite est donnée, ignorée (la dernière est une page gauche seule)");
      const cote = pt.gauche ?? { photos: pt.photos, textes: pt.textes };
      for (const r of poser(partie("gauche", ex(cote).photos ?? [], textesDe(cote)), k)) variantes.push({ parts: [["gauche", r]], ecarts: [], dit: null, doubleGagnee: false });
    } else if (pt.type === "double") {
      const densite = typeof pt.densite === "number" && pt.densite !== (pt.photos ?? []).length ? [`densité ${pt.densite} annoncée, ${(pt.photos ?? []).length} photo(s) données : posées telles quelles`] : [];
      for (const r of poser(partie("double", pt.photos ?? [], (pt.textes ?? []).filter((t) => t && t.contenu?.trim())), k)) variantes.push({ parts: [["auto", r]], ecarts: densite, dit: null, doubleGagnee: false });
    } else if (this.trame.doubleEntiere && pt.type === "pages" && (ex(pt.gauche).photos ?? []).length + (ex(pt.droite).photos ?? []).length > 0) {
      if (couleurOk) ecarts0.push(`couleur ${couleurOk} sur deux pages : aucun gabarit de page n'a d'aplat, non posée`);
      const photosD = [...(ex(pt.gauche).photos ?? []), ...(ex(pt.droite).photos ?? [])];
      const textesD = [...textesDe(pt.gauche), ...textesDe(pt.droite)];
      const xs = poser({ ...partie("double", photosD, textesD), couleur: null }, k > 1 ? Math.ceil(k / 2) : 1);
      const ps = paires(() => poser(partie("gauche", ex(pt.gauche).photos ?? [], textesDe(pt.gauche)), kG), () => poser(partie("droite", ex(pt.droite).photos ?? [], textesDe(pt.droite)), kD), k);
      /* CG-71 : la comparaison même du glouton (fautes dures, puis pages unies, puis note) */
      const mesure = (rX: PartiePosee, rG: PartiePosee, rD: PartiePosee) => {
        const uP = this.pagesUnies(rG.pose, ["gauche"]) + this.pagesUnies(rD.pose, ["droite"]);
        const uX = rX.pose ? this.pagesUnies(rX.pose, ["gauche", "droite"]) : 2;
        const fP = (rG.fautes?.length ?? 0) + (rD.fautes?.length ?? 0), fX = rX.fautes?.length ?? Infinity;
        const sP = (rG.pose?.score ?? 0) + (rD.pose?.score ?? 0), sX = rX.pose?.score ?? Infinity;
        const double = !!rX.pose && !!(rX.disposition || rX.pages) && (fX < fP || (fX === fP && (uX < uP || (uX === uP && sX < sP - 1e-9))));
        return { double, uP, bilan: `fautes dures ${fX} contre ${fP}, pages unies ${uX} contre ${uP}, note ${Number.isFinite(sX) ? sX.toFixed(2) : "—"} contre ${sP.toFixed(2)}` };
      };
      const [g0, d0] = ps[0];
      const m0 = mesure(xs[0], g0, d0);
      const varX = (x: PartiePosee, glouton: boolean): Variante => {
        const m = mesure(x, g0, d0);
        const texte = glouton ? `double entière préférée à « ${m.uP ? "photo + page unie" : "deux pages"} » : ${m.bilan} (CG-71)` : `double entière retenue par le faisceau (CG-132) : ${m.bilan}`;
        return { parts: [["auto", x]], ecarts: [texte], dit: { texte, sur: 0 }, doubleGagnee: true };
      };
      const varP = ([g, d]: [PartiePosee, PartiePosee], glouton: boolean): Variante => {
        const m = mesure(xs[0], g, d);
        const texte = glouton ? `CG-71 : deux pages gardées, la double entière ne fait pas mieux (${m.bilan})` : `CG-132 : deux pages retenues par le faisceau (${m.bilan})`;
        return { parts: [["gauche", g], ["droite", d]], ecarts: [texte], dit: { texte, sur: g.pose ? 0 : 1 }, doubleGagnee: false };
      };
      if (m0.double) { variantes.push(varX(xs[0], true)); ps.forEach((p) => variantes.push(varP(p, false))); xs.slice(1).forEach((x) => variantes.push(varX(x, false))); }
      else { variantes.push(varP(ps[0], true)); xs.forEach((x) => variantes.push(varX(x, false))); ps.slice(1).forEach((p) => variantes.push(varP(p, false))); }
    } else {
      if (pt.type !== "pages") ecarts0.push(`type « ${pt.type} » inconnu au milieu du magazine : posé en deux pages`);
      if (couleurOk) ecarts0.push(`couleur ${couleurOk} sur deux pages : aucun gabarit de page n'a d'aplat, non posée`);
      for (const [g, d] of paires(() => poser(partie("gauche", ex(pt.gauche).photos ?? [], textesDe(pt.gauche)), kG), () => poser(partie("droite", ex(pt.droite).photos ?? [], textesDe(pt.droite)), kD), k)) variantes.push({ parts: [["gauche", g], ["droite", d]], ecarts: [], dit: null, doubleGagnee: false });
    }

    const ouvertureApres = String(planchesT[i + 1]?.idee ?? "") === "ouverture";
    return variantes.slice(0, Math.max(1, k)).map((v) => {
      /* les compteurs de cette option : ceux de la suite, puis ceux de ses parties, dans l'ordre */
      this.restaurerCompteurs(etat.compteurs);
      for (const [, r] of v.parts) r.compter?.();
      const compteurs = this.instantaneCompteurs();
      const fautes = v.parts.flatMap(([, r]) => r.fautes ?? []);
      /* une copie profonde de l'option : rien n'est partagé avec une autre suite (les ajoutés gardent leur lien à leur disposition) */
      const parts = structuredClone(v.parts.map(([cible, r]) => ({ cible, disposition: r.disposition, pages: r.pages ?? null, pose: r.pose, ajoutes: r.ajoutes })));
      const nouvelle: Planche = { id, mode: "pages", double: null, gauche: null, droite: null };
      const parties: PosePartie[] = [];
      const eclairer: { planche: string; cible: Cible; a: Ajoute }[] = [];
      const ecartsP = [...ecarts0];
      if (v.dit) { const p = parts[v.dit.sur]?.pose; if (p) p.ecarts.push(v.dit.texte); }
      for (const x of parts) {
        if (x.cible === "auto") {
          if (x.pages) { nouvelle.mode = "pages"; nouvelle.gauche = x.pages.gauche; nouvelle.droite = x.pages.droite; }
          else { nouvelle.mode = "double"; nouvelle.double = x.disposition; }
          eclairer.push(...x.ajoutes.filter((a) => a.surPhoto).map((a) => ({ planche: id, cible: (a.cote ?? "double") as Cible, a })));
        } else {
          nouvelle[x.cible as "gauche" | "droite"] = x.disposition;
          eclairer.push(...x.ajoutes.filter((a) => a.surPhoto).map((a) => ({ planche: id, cible: x.cible as Cible, a })));
        }
        if (x.pose) parties.push(x.pose);
      }
      ecartsP.push(...v.ecarts);
      const prec = {
        double: nouvelle.mode === "double" ? nouvelle.double?.templateId ?? null : null,
        gauche: nouvelle.mode === "pages" ? nouvelle.gauche?.templateId ?? null : null,
        droite: nouvelle.mode === "pages" ? nouvelle.droite?.templateId ?? null : null,
      };
      if (pt.fond && v.doubleGagnee) ecartsP.push("fond de la trame non posé : la double entière n'a plus de page vide (CG-71)");
      if (pt.fond && !v.doubleGagnee) {
        const roles = this.M.nuancier.ROLES_COULEUR as readonly string[];
        const f: { gauche?: string; droite?: string } = {};
        for (const c of ["gauche", "droite"] as const) {
          const val = pt.fond[c];
          if (!val) continue;
          if ((premiere && c === "gauche") || (derniere && c === "droite")) continue;
          if (roles.includes(val) || /^#[0-9a-f]{6}$/.test(val)) f[c] = val; else ecartsP.push(`fond « ${val} » : pas un rôle du nuancier`);
        }
        if (Object.keys(f).length) nouvelle.fond = f as NonNullable<Planche["fond"]>;
      }
      /* CG-133 : le coût local ; les pages unies se lisent sur les côtés que la planche porte */
      const cotes = (x: { cible: string; pages: unknown }): ("gauche" | "droite")[] => (x.cible === "auto" ? ["gauche", "droite"] : [x.cible as "gauche" | "droite"]);
      const unies = parts.reduce((s, x) => s + this.pagesUnies(x.pose, cotes(x)), 0);
      const photosP = parties.flatMap((x) => x.photos);
      const local = coutLocal({
        fautes, score: parties.reduce((s, x) => s + x.score, 0), unies,
        malPlacees: photosP.filter((b) => b.en_pied_coupe || b.paysage_en_detail || b.cadre_petit).length,
        rolesNonTenus: parties.reduce((s, x) => s + x.ecarts.filter((e) => e.startsWith("rôle non tenu")).length, 0),
      });
      const info: InfoPassage = {
        gabarits: [nouvelle.double, nouvelle.gauche, nouvelle.droite].map((d) => d?.templateId).filter((t): t is string => !!t && t !== TEMPLATE_LIBRE),
        repetitionVoulue: !!pt.repetition_voulue || !!pt.serie || rupture?.type === "serie", unies,
        forte: String(pt.idee ?? "") === "ouverture" || parties.some((x) => (x.pages_imprimees ?? []).some((p) => p.part >= 0.9)),
        ouverture: String(pt.idee ?? "") === "ouverture", interieure: !premiere && !derniere, photos: photosP.length,
      };
      const passage = coutDePassage(etat.derniere, info, etat.couleur, ouvertureApres, this.profondsMax);
      const faite: PlancheFaite = { planche: nouvelle, pose: { n: pt.n, id, type: pt.type, idee: pt.idee, parties, ecarts: ecartsP }, eclairer, globaux, local, passage, fautes: fautes.length,
        delta: Poseur.deltaCompteurs(etat.compteurs, compteurs), ouvertureForcee, info };
      return { faite, passage, etat: { compteurs, prec, ouvertureForcee, couleur: couleurApres(etat.couleur, info), derniere: info } };
    });
  }

  /** CG-132 : la clé d'un état de suite : deux suites au même état ont le même avenir, la moins chère reste. */
  private static cleEtat(e: EtatPose): string {
    const c = e.compteurs;
    return JSON.stringify([[...c.usages], [...c.usagesTypes], c.gaucheIci, [...c.reconnaissables], c.total, e.prec, e.ouvertureForcee, e.couleur, e.derniere]);
  }

  /**
   * CG-132 : le faisceau sur les planches `debut` à `fin` (incluses), depuis `depart` : à chaque planche, chaque suite essaie `K` formes
   * (`optionsDePlanche`), les suites au même état fusionnent (la moins chère reste, elle hérite du rôle de suite gloutonne), les `B`
   * moins chères restent (à coût égal, la clé), et la suite GLOUTONNE est toujours gardée : le coût retenu n'est jamais plus haut que le
   * sien. Au-delà de `EVALUATIONS_MAX_POSE` appels à `construire`, seule la suite gloutonne avance. `apres` : la planche qui suit la fin
   * (fenêtre réparée, CG-137), dont le coût de passage entre dans le total. Rend la suite retenue et la suite gloutonne.
   */
  private faisceau(planchesT: readonly PlancheTrame[], aDerniere: boolean, debut: number, fin: number, depart: EtatPose, K: number, B: number, apres: InfoPassage | null = null): { retenue: Suite; gloutonne: Suite } {
    let suites: Suite[] = [{ etat: depart, cout: 0, glouton: true, noeud: null }];
    const ev0 = this.evaluations;
    for (let i = debut; i <= fin; i++) {
      if (this.surPlanche) { try { this.surPlanche(i + 1, planchesT.length); } catch { /* la progression n'arrête jamais la pose */ } }
      const borne = this.evaluations - ev0 >= REGLAGES_FAISCEAU_POSE.EVALUATIONS_MAX_POSE;
      const filles: (Suite & { cle: string })[] = [];
      for (const s of suites) {
        if (borne && !s.glouton) continue;
        this.optionsDePlanche(planchesT[i], i, planchesT, aDerniere, s.etat, borne ? 1 : K).forEach((o, rang) => {
          filles.push({ etat: o.etat, cout: s.cout + o.faite.local + o.passage, glouton: s.glouton && rang === 0, noeud: { parent: s.noeud, faite: o.faite }, cle: Poseur.cleEtat(o.etat) });
        });
      }
      const parCle = new Map<string, Suite & { cle: string }>();
      for (const f of filles) {
        const d = parCle.get(f.cle);
        if (!d) { parCle.set(f.cle, f); continue; }
        const garde = f.cout < d.cout ? f : d;
        garde.glouton = d.glouton || f.glouton;
        parCle.set(f.cle, garde);
      }
      const rangees = [...parCle.values()].sort((a, b) => a.cout - b.cout || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
      const gardees = rangees.slice(0, B);
      if (!gardees.some((s) => s.glouton)) { const g = rangees.find((s) => s.glouton); if (g) gardees[gardees.length - 1] = g; }
      suites = gardees;
    }
    if (apres) for (const s of suites) s.cout += coutDePassage(s.etat.derniere, apres, s.etat.couleur, false, this.profondsMax);
    const retenue = [...suites].sort((a, b) => a.cout - b.cout || Number(b.glouton) - Number(a.glouton))[0];
    const gloutonne = suites.find((s) => s.glouton) ?? retenue;
    return { retenue, gloutonne };
  }

  /** CG-132 : les planches d'une suite, dans l'ordre. */
  private static faitesDe(s: Suite): PlancheFaite[] {
    const out: PlancheFaite[] = [];
    for (let n = s.noeud; n; n = n.parent) out.push(n.faite);
    return out.reverse();
  }

  /** Le début commun à `poser` et au faisceau : la trame triée, la dernière page, le nombre de planches. */
  private ouvrirLaPose(): { planchesT: PlancheTrame[]; aDerniere: boolean } {
    const T = this.trame;
    const planchesT = [...(T.planches ?? [])].sort((a, b) => a.n - b.n);
    if (!planchesT.length) throw new ImpasseComposition("Aucune page à poser.", "La trame ne contient aucune planche : une erreur de l'outil, rien n'a été changé.", "Relance ; si ça recommence, dis-le.", "trame sans planche");
    if (planchesT[0].type !== "page1") this.ecartsGlobaux.push(`la planche 0 est « ${planchesT[0].type} », pas « page1 » : posée en page 1 (page droite seule)`);
    const derniereT = planchesT[planchesT.length - 1];
    const aDerniere = derniereT.type === "derniere" && planchesT.length >= 2;
    if (!aDerniere) this.ecartsGlobaux.push("la trame n'a pas de dernière page : une dernière page VIDE est ajoutée (l'éditeur l'exige)");
    this.nbPlanches = planchesT.length + (aDerniere ? 0 : 1);
    return { planchesT, aDerniere };
  }

  /** CG-132 : les planches faites deviennent la pose (écarts globaux, textes à éclairer), puis `finirLaPose` ; l'enregistrement brut est
   *  gardé à part (CG-137) quand la réparation locale est demandée. */
  private assembler(planchesT: PlancheTrame[], aDerniere: boolean, faites0: PlancheFaite[], dit: string | null): Resultat {
    const brut = this.trame.reparationLocale ? structuredClone(faites0) : null;
    const faites = faites0;
    for (const f of faites) { this.ecartsGlobaux.push(...f.globaux); this.aEclairer.push(...f.eclairer); }
    if (dit) this.ecartsGlobaux.push(dit);
    const r = this.finirLaPose(planchesT, aDerniere, faites.map((f) => f.planche), faites.map((f) => f.pose));
    if (brut) ENREGISTREMENTS.set(r, { faites: brut, cout: faites0.reduce((s, f) => s + f.local + f.passage, 0) });
    return r;
  }

  /** CG-132 à CG-136 : LA POSE EN FAISCEAU (`trame.faisceau`). `{ K: 1, B: 1 }` rend le glouton à l'octet (harnais). */
  private poserEnFaisceau(): Resultat {
    const { planchesT, aDerniere } = this.ouvrirLaPose();
    const { K, B } = this.trame.faisceau!;
    const depart: EtatPose = { compteurs: this.instantaneCompteurs(), prec: { double: null, gauche: null, droite: null }, ouvertureForcee: false, couleur: { unies: 0 }, derniere: null };
    const { retenue, gloutonne } = this.faisceau(planchesT, aDerniere, 0, planchesT.length - 1, depart, K, B);
    this.restaurerCompteurs(retenue.etat.compteurs);
    const faites = Poseur.faitesDe(retenue);
    let dit: string | null = null;
    if (K * B > 1) {
      const g = Poseur.faitesDe(gloutonne);
      const changees = faites.filter((f, j) => JSON.stringify([f.planche.double?.templateId, f.planche.gauche?.templateId, f.planche.droite?.templateId]) !== JSON.stringify([g[j]?.planche.double?.templateId, g[j]?.planche.gauche?.templateId, g[j]?.planche.droite?.templateId])).length;
      dit = `CG-132 : pose en faisceau (K ${K}, B ${B}) : coût ${(retenue.cout / ECHELLE_COUT).toFixed(2)} contre ${(gloutonne.cout / ECHELLE_COUT).toFixed(2)} pour la suite gloutonne, ${changees} planche(s) posée(s) autrement`;
    }
    return this.assembler(planchesT, aDerniere, faites, dit);
  }

  /**
   * CG-137 : LA FENÊTRE RÉPARÉE. Les planches `debut` à `fin` de cette trame (photos changées par la réparation locale) sont reposées en
   * faisceau, `K_FENETRE` formes par planche ; toutes les autres sont reprises À L'OCTET de la pose `ancienne` (son enregistrement brut),
   * leurs compteurs posés AVANT la fenêtre, avant comme après elle (la répétition est symétrique : la fenêtre respecte ses deux bords).
   * Null si la pose ancienne n'a pas d'enregistrement (sans `reparationLocale`) ou si le nombre de planches a changé.
   */
  poserFenetre(ancienne: Resultat, debut: number, fin: number): Resultat | null {
    const enr = ENREGISTREMENTS.get(ancienne);
    if (!enr || !this.trame.faisceau) return null;
    const { planchesT, aDerniere } = this.ouvrirLaPose();
    if (planchesT.length !== enr.faites.length || debut < 1 || fin >= planchesT.length || debut > fin) return null;
    const vieilles = structuredClone(enr.faites);
    for (let j = 0; j < vieilles.length; j++) if (j < debut || j > fin) this.appliquerDelta(vieilles[j].delta, false);
    const av = vieilles[debut - 1];
    this.gaucheIci = av.delta.gaucheIci;
    const prec = {
      double: av.planche.mode === "double" ? av.planche.double?.templateId ?? null : null,
      gauche: av.planche.mode === "pages" ? av.planche.gauche?.templateId ?? null : null,
      droite: av.planche.mode === "pages" ? av.planche.droite?.templateId ?? null : null,
    };
    const unies = vieilles.slice(0, debut).reduce((s, f) => s + (f.info.interieure ? f.info.unies : 0), 0);
    const depart: EtatPose = { compteurs: this.instantaneCompteurs(), prec, ouvertureForcee: av.ouvertureForcee, couleur: { unies }, derniere: av.info };
    const { retenue } = this.faisceau(planchesT, aDerniere, debut, fin, depart, REGLAGES_FAISCEAU_POSE.K_FENETRE, this.trame.faisceau.B, vieilles[fin + 1]?.info ?? null);
    const neuves = Poseur.faitesDe(retenue);
    /* la planche qui suit la fenêtre garde sa forme ; son coût de passage est recompté depuis la fenêtre */
    const suivante = vieilles[fin + 1];
    if (suivante) suivante.passage = coutDePassage(retenue.etat.derniere, suivante.info, retenue.etat.couleur, String(planchesT[fin + 2]?.idee ?? "") === "ouverture", this.profondsMax);
    const faites = [...vieilles.slice(0, debut), ...neuves, ...vieilles.slice(fin + 1)];
    return this.assembler(planchesT, aDerniere, faites, null);
  }

  /* ───── la couverture (P-18) ───── */

  /** Une couverture posée sur CE gabarit : affectation par face (la première photo au plus grand cadre), recadrage P-14 sous ses textes
   *  et ses photos par-dessus, titre au premier mot-titre, sous-titre à la première ligne de la 1re. */
  private construireCouverture(g: GabaritCouverture, premiere: string[], quatrieme: string[], cv: CouvertureTrame): { couverture: Couverture; bilans: BilanPhoto[]; textes: { role: string; contenu: string }[]; ecarts: string[]; coupes: number; vides: number } {
    const C = this.M.couv;
    const ecarts: string[] = [];
    const cadresP = C.cadresPhotoCouverture(g);
    const cadresT = C.cadresTexteCouverture(g);
    /* P4-01 : un texte ne gêne une photo que s'il est AU-DESSUS d'elle dans l'ordre des calques (CV-11 : la photo est posée sur le titre en motif) */
    const ordreCalque = (c: CadreCouverture): number => g.cadres.indexOf(c);
    const textesAuDessus = (face: string, k: number): Rect[] => cadresT.filter((t) => t.face === face && ordreCalque(t) > ordreCalque(cadresP[k])).map((t) => ({ x: t.x, y: t.y, l: t.l, h: t.h }));
    const photos: Affectation[] = cadresP.map(() => ({ photoId: null, recadrage: { zoom: 1, dx: 0, dy: 0 } }));
    const bilans: BilanPhoto[] = [];
    let coupes = 0;
    for (const face of ["premiere", "quatrieme"] as const) {
      const ids = face === "premiere" ? premiere : quatrieme;
      const idx = cadresP.map((c, k) => ({ c, k })).filter((x) => x.c.face === face);
      const n = Math.min(ids.length, idx.length);
      if (ids.length > idx.length) ecarts.push(`${face} : ${ids.length - idx.length} photo(s) sans cadre (${ids.slice(idx.length).join(", ")})`);
      if (!n) continue;
      const aires = idx.map((x) => aire(x.c));
      const amax = Math.max(...aires);
      const m = Math.max(n, idx.length);
      const Cm: number[][] = [];
      for (let i = 0; i < m; i++) {
        Cm.push([]);
        for (let j = 0; j < m; j++) {
          if (i >= n) { Cm[i].push(0); continue; }
          const info = this.infos.get(ids[i])!;
          const perte = this.M.ops.perteCadre(info.ref, idx[j].c);
          Cm[i].push(perte + 3 * perte * perte + REGLAGES_POSE.W_POIDS * (aires[j] / amax - (i === 0 ? 1 : 0.5)) ** 2);
        }
      }
      const perm = m === 1 ? [0] : hongrois(Cm);
      for (let i = 0; i < n; i++) {
        const { c, k } = idx[perm[i]];
        const info = this.infos.get(ids[i])!;
        const F: Rect = { x: c.x, y: c.y, l: c.l, h: c.h };
        const dessusC = cadresP.filter((x, kk) => kk > k && x.face === face && inter(x, F) > 0).map((x) => ({ x: x.x, y: x.y, l: x.l, h: x.h }));
        const r = this.meilleurRecadrage(info, F, { pli: false, textes: textesAuDessus(face, k), dessus: dessusC });
        photos[k] = { photoId: ids[i], recadrage: r.bilan.recadrage };
        bilans.push({ id: ids[i], role: face, poids: i === 0 ? 1 : 0.5, cadre: { ...rect(F), aire_rel: r2(aires[perm[i]] / amax) }, recadrage_editeur: r.editeur, ...r.bilan });
        coupes += r.bilan.visages_coupes + r.bilan.visages_sous_texte + r.bilan.visages_sous_photo + r.bilan.visages_hors;
        if (r.bilan.visages_coupes) ecarts.push(`${ids[i]} : visage coupé`);
        if (r.bilan.visages_hors) ecarts.push(`${ids[i]} : visage hors du cadre`);
        if (r.bilan.visages_sous_texte) ecarts.push(`${ids[i]} : un visage reste sous le titre`);
        if (r.bilan.visages_sous_photo) ecarts.push(`${ids[i]} : un visage reste sous une photo posée par-dessus`);
      }
    }
    const vides = photos.filter((a) => !a.photoId).length;
    if (vides) ecarts.push(`${vides} cadre(s) photo vide(s)`);
    const recadrees = new Map<number, number>();
    cadresP.forEach((_, k) => { if (photos[k].photoId) recadrees.set(k, bilans.findIndex((b) => b.id === photos[k].photoId)); });
    /* P2-07 (DA1-05) : le titre au premier mot-titre ; les DATES (sous-titre) à la première ligne de la 1re, sinon au second mot-titre
       (CV-09 : « les photos entre les mots », plus de trou au milieu), sinon à la ligne de la 4e ; un second mot-titre resté vide reçoit
       la fin d'un titre de deux mots et plus. L'éditeur ne permet pas d'ajouter une ligne à une couverture. */
    const contenus: string[] = cadresT.map(() => "");
    const roles: string[] = cadresT.map(() => "");
    const motsT = cadresT.map((t, i) => (t.motTitre ? i : -1)).filter((i) => i >= 0);
    const lignes1 = cadresT.map((t, i) => (!t.motTitre && t.face === "premiere" ? i : -1)).filter((i) => i >= 0);
    const lignes4 = cadresT.map((t, i) => (!t.motTitre && t.face === "quatrieme" ? i : -1)).filter((i) => i >= 0);
    if (cv.titre && motsT.length) { contenus[motsT[0]] = cv.titre; roles[motsT[0]] = "titre"; }
    else if (cv.titre) ecarts.push(`titre « ${cv.titre} » : pas de mot-titre sur ${g.id}`);
    if (cv.sous_titre) {
      const ou = lignes1[0] ?? motsT[1] ?? lignes4[0];
      if (ou !== undefined) {
        contenus[ou] = cv.sous_titre; roles[ou] = "sous_titre";
        if (ou === motsT[1]) ecarts.push(`dates « ${cv.sous_titre} » posées dans le second mot-titre de ${g.id} (pas de ligne sur la 1re)`);
        else if (lignes1[0] === undefined) ecarts.push(`dates « ${cv.sous_titre} » posées en 4e : ${g.id} n'a pas de ligne sur la 1re`);
      } else ecarts.push(`dates « ${cv.sous_titre} » non posées : ${g.id} n'a aucune ligne libre, et l'éditeur ne permet pas d'en ajouter`);
    }
    if (motsT.length > 1 && !contenus[motsT[1]] && cv.titre) {
      const ms = cv.titre.trim().split(/\s+/);
      if (ms.length >= 2) {
        const k = Math.ceil(ms.length / 2);
        contenus[motsT[0]] = ms.slice(0, k).join(" "); contenus[motsT[1]] = ms.slice(k).join(" "); roles[motsT[1]] = "titre (suite)";
      } else ecarts.push(`${g.id} : second mot-titre vide (titre d'un seul mot, pas de dates) : un trou reste au milieu de la 1re`);
    }
    const textes: TexteCadre[] = cadresT.map((t, i) => ({ contenu: contenus[i], taille: t.taille ?? (t.role === "titre" ? 16 : 7), gras: t.gras ?? t.role === "titre" }));
    const bilansT = cadresT.map((_, i) => ({ role: roles[i], contenu: contenus[i] })).filter((x) => x.contenu);
    /* P4-01 (DA3 4.1) : un texte de couverture posé sur une photo (au-dessus d'elle) ne touche JAMAIS une silhouette : sinon le gabarit est
       refusé (comme un visage coupé). Sa LISIBILITÉ ne refuse plus rien : le recadrage glisse (ou zoome jusqu'à 1,2) pour lui donner un fond
       calme ; s'il n'y en a pas, la ligne de dates passe en 4e, et un titre reste posé, avec l'écart (l'éditeur ne permet pas de passer un
       mot-titre de couverture à l'encre : CV-01 à CV-04 le dessinent en blanc). */
    const R = REGLAGES_POSE;
    const ordreTextes = cadresT.map((t, i) => i).sort((a, b) => (cadresT[b].motTitre ? 1 : 0) - (cadresT[a].motTitre ? 1 : 0));
    for (const i of ordreTextes) {
      const t = cadresT[i];
      if (!contenus[i]) continue;
      const T: Rect = { x: t.x, y: t.y, l: t.l, h: t.h };
      const k = [...cadresP.keys()].reverse().find((kk) => cadresP[kk].face === t.face && photos[kk].photoId && inter(cadresP[kk], T) > 0.5 * aire(T) && ordreCalque(t) > ordreCalque(cadresP[kk]));
      if (k === undefined) continue;
      const id = photos[k].photoId!;
      const info = this.infos.get(id)!;
      const F: Rect = { x: cadresP[k].x, y: cadresP[k].y, l: cadresP[k].l, h: cadresP[k].h };
      const blanc = t.couleur === "blanc";
      const ctx: Ctx = { pli: false, textes: textesAuDessus(t.face, k), dessus: cadresP.filter((x, kk) => kk > k && x.face === t.face && inter(x, F) > 0).map((x) => ({ x: x.x, y: x.y, l: x.l, h: x.h })) };
      const silh = (r: Recadrage): Rect[] => {
        const c = this.M.rec.cadrer(info.px, F, r);
        return info.visages.map((v) => {
          const l = v.l * R.SILHOUETTE_LARGEUR, h = v.h * R.SILHOUETTE_HAUTEUR;
          return { x: F.x + c.x + (v.x + v.l / 2 - l / 2) * c.l, y: F.y + c.y + (v.y - v.h * 0.25) * c.h, l: l * c.l, h: h * c.h };
        });
      };
      const libre = (r: Recadrage) => !silh(r).some((sv) => inter(sv, T) > 0);
      const lisible = (r: Recadrage) => {
        const m = this.lisibilite(id, F, r, T);
        return !m || (m.ecart < R.COUV_ECART_MAX && (blanc ? m.luma <= R.COUV_BLANC_MAX : m.luma >= R.COUV_ENCRE_MIN));
      };
      const actuel = photos[k].recadrage;
      if (libre(actuel) && lisible(actuel)) continue;
      /* les recadrages sans faute de visage : d'abord libre ET lisible, sinon libre seulement */
      let bon: { r: Recadrage; cout: number; bilan: ReturnType<Poseur["evaluer"]>["bilan"]; lisible: boolean } | null = null;
      for (const zoom of [1, 1.1, 1.2]) {
        const c0 = this.M.rec.cadrer(info.px, F, { zoom, dx: 0, dy: 0 });
        const mx = (c0.l - F.l) / 2, my = (c0.h - F.h) / 2;
        const pas = (m: number) => (m > 0.5 ? Array.from({ length: 21 }, (_, j) => -m + (2 * m * j) / 20) : [0]);
        for (const dx of pas(mx)) for (const dy of pas(my)) {
          const r = { zoom, dx, dy };
          const e = this.evaluer(info, F, r, ctx);
          if (e.bilan.visages_coupes || e.bilan.visages_hors || e.bilan.visages_sous_texte || e.bilan.visages_sous_photo || !libre(r)) continue;
          const li = lisible(r);
          const cout = e.cout + (li ? 0 : 50);
          if (!bon || cout < (bon.cout + (bon.lisible ? 0 : 50))) bon = { r: e.bilan.recadrage, cout: e.cout, bilan: e.bilan, lisible: li };
        }
      }
      const trouve = bon as { r: Recadrage; cout: number; bilan: ReturnType<Poseur["evaluer"]>["bilan"]; lisible: boolean } | null;
      const ib = bilans.findIndex((b) => b.id === id);
      if (trouve && (trouve.lisible || libre(actuel) === false)) {
        photos[k] = { photoId: id, recadrage: trouve.r };
        if (ib >= 0) Object.assign(bilans[ib], trouve.bilan);
        ecarts.push(`${id} : recadrée pour que « ${contenus[i]} » ${trouve.lisible ? "se lise sur un fond calme" : "quitte les silhouettes"}`);
      }
      const final = photos[k].recadrage;
      if (!libre(final)) {
        if (!t.motTitre && lignes4[0] !== undefined && lignes4[0] !== i && !contenus[lignes4[0]]) {
          contenus[lignes4[0]] = contenus[i]; roles[lignes4[0]] = roles[i]; ecarts.push(`dates « ${contenus[i]} » passées en 4e : sur la 1re, elles tomberaient sur une silhouette`); contenus[i] = ""; roles[i] = "";
        } else { coupes++; ecarts.push(`« ${contenus[i]} » tomberait sur une silhouette de ${id}, à tout recadrage : gabarit refusé`); }
      } else if (!lisible(final)) {
        if (!t.motTitre && lignes4[0] !== undefined && lignes4[0] !== i && !contenus[lignes4[0]]) {
          contenus[lignes4[0]] = contenus[i]; roles[lignes4[0]] = roles[i]; ecarts.push(`dates « ${contenus[i]} » passées en 4e : sur la 1re, elles ne se liraient pas`); contenus[i] = ""; roles[i] = "";
        } else ecarts.push(`« ${contenus[i]} » posé en ${blanc ? "blanc" : "encre"} sur un fond peu calme de ${id} : l'éditeur ne permet pas de changer la couleur d'un mot-titre de couverture`);
      }
    }
    for (const [i, t] of cadresT.entries()) textes[i] = { contenu: contenus[i], taille: t.taille ?? (t.role === "titre" ? 16 : 7), gras: t.gras ?? t.role === "titre" };
    bilansT.splice(0, bilansT.length, ...cadresT.map((_, i) => ({ role: roles[i], contenu: contenus[i] })).filter((x) => x.contenu));
    return { couverture: { templateId: g.id, photos, textes }, bilans, textes: bilansT, ecarts, coupes, vides };
  }

  /**
   * C22 (30/11) : la même proposition sur un gabarit NEUF (hors de `pris`), en retirant des photos de 4e une à une (de la dernière à la
   * première) jusqu'à trouver un gabarit du catalogue qui a exactement ces nombres de cadres, posé par `poserCouverture` avec toutes ses
   * règles dures. Une pose sans « 4e en timbre » passe devant une pose qui en a un (P2-07). Null si aucune ne passe.
   */
  private couvertureDifferente(cv: CouvertureTrame, pris: ReadonlySet<string>): PoseCouverture | null {
    const C = this.M.couv;
    const q = cv.quatrieme ?? [];
    const n1 = (cv.premiere ?? []).length;
    const surFace = (g: GabaritCouverture, face: "premiere" | "quatrieme") => C.cadresPhotoCouverture(g).filter((c) => c.face === face).length;
    const passees: PoseCouverture[] = [];
    for (let n4 = q.length - 1; n4 >= 0; n4--) {
      const ids = C.GABARITS_COUVERTURE.filter((g) => !pris.has(g.id) && surFace(g, "premiere") === n1 && surFace(g, "quatrieme") === n4).map((g) => g.id);
      if (!ids.length) continue;
      const pc = this.poserCouverture({ ...cv, quatrieme: q.slice(0, n4), gabarits: ids });
      if (!pc.couverture || pc.gabarit === null || pris.has(pc.gabarit)) continue;
      const phrase = `C22 : ${q.length - n4} photo(s) de 4e laissée(s) pour un gabarit différent des autres couvertures (${pc.gabarit})`;
      passees.push({ ...pc, ecarts: [...pc.ecarts, phrase], ajustee: phrase });
    }
    const timbre = (p: PoseCouverture) => p.ecarts.some((e) => e.startsWith("4e en timbre"));
    return passees.find((p) => !timbre(p)) ?? passees[0] ?? null;
  }

  /** P-19 : le premier gabarit PROPOSÉ qui accepte les photos (autant de cadres que de photos sur chaque face) SANS couper ni cacher
   *  un visage ; sinon le premier du catalogue qui les accepte ainsi ; sinon le premier proposé qui les accepte (écart). */
  poserCouverture(cv: CouvertureTrame): PoseCouverture {
    const C = this.M.couv;
    const ecarts: string[] = [];
    const premiere = (cv.premiere ?? []).filter((id) => this.infos.has(id) || (ecarts.push(`photo ${id} absente de la table « photos »`), false));
    const quatrieme = (cv.quatrieme ?? []).filter((id) => this.infos.has(id) || (ecarts.push(`photo ${id} absente de la table « photos »`), false));
    const proposes = cv.gabarits ?? [];
    const refuses: { id: string; raison: string }[] = [];
    const compte = (g: GabaritCouverture, face: "premiere" | "quatrieme") => C.cadresPhotoCouverture(g).filter((c) => c.face === face).length;
    const accepte = (g: GabaritCouverture): string | null => {
      const p = compte(g, "premiere"), q = compte(g, "quatrieme");
      if (p !== premiere.length) return `${p} cadre(s) en 1re pour ${premiere.length} photo(s)`;
      if (q !== quatrieme.length) return `${q} cadre(s) en 4e pour ${quatrieme.length} photo(s)`;
      return null;
    };
    type Essai = ReturnType<Poseur["construireCouverture"]> & { g: GabaritCouverture };
    /* P2-07 (DA1-05) : une 4e sans personne (un large) n'est jamais un timbre ; le petit format de 4e est réservé aux gens */
    const timbre = (e: Essai): boolean => !cv.grilleVoulue && e.bilans.some((b) => b.role === "quatrieme" && b.visages === 0 && b.cadre.l * b.cadre.h < 0.5 * 210 * 297);
    let choix: Essai | null = null, premierAccepte: Essai | null = null, premierTimbre: Essai | null = null;
    for (const id of proposes) {
      const x = C.gabaritCouverture(id);
      if (!x) { refuses.push({ id, raison: "gabarit inconnu de l'éditeur" }); continue; }
      const r = accepte(x);
      if (r) { refuses.push({ id, raison: r }); continue; }
      const e = { ...this.construireCouverture(x, premiere, quatrieme, cv), g: x };
      premierAccepte ??= e;
      if (e.coupes) { refuses.push({ id, raison: `coupe ou cache un visage, ou son titre ne se lit pas (${e.ecarts.filter((t) => /visage|se lit/.test(t)).join(" ; ")})` }); continue; }
      if (timbre(e)) { premierTimbre ??= e; refuses.push({ id, raison: "sa 4e réduit un large sans personne à un timbre" }); continue; }
      choix = e; break;
    }
    if (!choix && premierTimbre) {
      choix = premierTimbre;
      ecarts.push(`4e en timbre : la photo de 4e (sans personne) tient dans le petit cadre de ${choix.g.id} ; aucun gabarit proposé n'a une 4e pleine pour une seule photo (CV-01, CV-03 et CV-04 en veulent deux)`);
    }
    if (!choix) {
      for (const x of C.GABARITS_COUVERTURE) {
        if (proposes.includes(x.id) || accepte(x)) continue;
        const e = { ...this.construireCouverture(x, premiere, quatrieme, cv), g: x };
        if (!e.coupes) { choix = e; break; }
      }
      if (choix) ecarts.push(`aucun gabarit proposé n'accepte ces photos sans couper un visage (1re ${premiere.length}, 4e ${quatrieme.length}) : pris ${choix.g.id}, le premier du catalogue qui le fait`);
    }
    if (!choix && premierAccepte) { choix = premierAccepte; ecarts.push(`tous les gabarits qui acceptent ces photos coupent un visage : ${choix.g.id} gardé`); }
    if (!choix) {
      const x = (proposes.map((id) => C.gabaritCouverture(id)).find((y) => !!y) ?? C.gabaritCouverture(C.GABARIT_COUVERTURE_DEFAUT))!;
      choix = { ...this.construireCouverture(x, premiere, quatrieme, cv), g: x };
      ecarts.push(`aucun gabarit de couverture n'accepte ces photos : ${x.id} posé, cadres vides ou photos en trop`);
    }
    const map = new Map([...this.infos.values()].map((i) => [i.id, i.ref]));
    const sujet = C.titreSurLeSujet(choix.couverture, map);
    /* P3-03, P3-00 : une couverture à cadre vide, qui coupe un visage ou dont le titre ne se lit pas, n'est jamais proposée (elle reste
       dans pose.json, sans rendu ni place dans le premier jet) */
    const retiree = choix.vides > 0 || choix.coupes > 0;
    return {
      type: cv.type, gabarit: choix.g.id, proposes, refuses, photos: choix.bilans, textes: choix.textes, titre_sur_le_sujet: r3(sujet),
      ecarts: [...ecarts, ...choix.ecarts, ...(retiree ? [choix.vides > 0
        ? `proposition RETIRÉE : ${choix.vides} cadre(s) photo vide(s) (la trame donne ${premiere.length} photo(s) en 1re et ${quatrieme.length} en 4e)`
        : `proposition RETIRÉE : tous les gabarits qui acceptent ces photos coupent un visage ou rendent le titre illisible (règle dure)`] : [])],
      couverture: retiree ? null : choix.couverture,
    };
  }

  /* ───── le magazine ───── */

  poser(): Resultat {
    /* CG-132 (réglage `faisceau`) : la pose en faisceau ; sans le réglage, le glouton d'avant tel quel */
    if (this.trame.faisceau) return this.poserEnFaisceau();
    const T = this.trame;
    const planchesT = [...(T.planches ?? [])].sort((a, b) => a.n - b.n);
    if (!planchesT.length) throw new ImpasseComposition("Aucune page à poser.", "La trame ne contient aucune planche : une erreur de l'outil, rien n'a été changé.", "Relance ; si ça recommence, dis-le.", "trame sans planche");
    if (planchesT[0].type !== "page1") this.ecartsGlobaux.push(`la planche 0 est « ${planchesT[0].type} », pas « page1 » : posée en page 1 (page droite seule)`);
    const derniereT = planchesT[planchesT.length - 1];
    const aDerniere = derniereT.type === "derniere" && planchesT.length >= 2;
    if (!aDerniere) this.ecartsGlobaux.push("la trame n'a pas de dernière page : une dernière page VIDE est ajoutée (l'éditeur l'exige)");
    this.nbPlanches = planchesT.length + (aDerniere ? 0 : 1);
    const planches: Planche[] = [];
    const poses: PosePlanche[] = [];
    let prec: { double: string | null; gauche: string | null; droite: string | null } = { double: null, gauche: null, droite: null };
    /* CG-19 (goût, 03/12) : la forme d'ouverture voulue par la trame s'impose une ouverture sur deux ; l'autre concourt avec la bibliothèque */
    let ouvertureForcee = false;
    planchesT.forEach((pt, i) => {
      if (this.surPlanche) { try { this.surPlanche(i + 1, planchesT.length); } catch { /* la progression n'arrête jamais la pose */ } }
      const premiere = i === 0, derniere = aDerniere && i === planchesT.length - 1;
      let force = pt.gabarit ?? null;
      if (force && !signatureHorsProposition(force) && goutAllume(this.trame, "CG-19")) {
        if (ouvertureForcee) { this.ecartsGlobaux.push(`CG-19 : planche ${i + 1}, la forme d'ouverture ${force} ne s'impose pas deux ouvertures de suite`); force = null; ouvertureForcee = false; }
        else ouvertureForcee = true;
      }
      const id = premiere ? "pl-1" : derniere ? "pl-fin" : `pl-${i + 1}`;
      const ecartsP: string[] = [];
      const couleur = typeof pt.couleur === "string" ? pt.couleur : pt.couleur?.role ?? null;
      if (couleur && !(this.M.nuancier.ROLES_COULEUR as readonly string[]).includes(couleur)) ecartsP.push(`couleur « ${couleur} » : pas un rôle du nuancier`);
      const couleurOk = couleur && (this.M.nuancier.ROLES_COULEUR as readonly string[]).includes(couleur) ? couleur : null;
      const textesDe = (c?: CoteTrame | null): TexteTrame[] => (c?.textes ?? []).filter((t) => t && typeof t.contenu === "string" && t.contenu.trim());
      const rupture = pt.rupture as { type?: string } | null | undefined;
      /* P2-06, P3-04 : une série = la trame le dit (rupture « serie »), ou QUATRE photos et plus, toutes de même poids, sans héros ni pleine
         (trois photos de même poids ne font pas une grille : l'éditeur n'a pas de triptyque, DP-01 laisse une page presque vide) */
      const estSerie = (ps: PhotoPlanche[]) => rupture?.type === "serie"
        || (ps.length >= 4 && ps.every((p) => !["heros", "pleine", "double"].includes(p.role)) && Math.max(...ps.map((p) => this.poidsDe(p))) - Math.min(...ps.map((p) => this.poidsDe(p))) < 0.01);
      const partie = (cible: Cible, photos: PhotoPlanche[], textes: TexteTrame[]): Partie => ({
        n: pt.n, index: i, cible, portee: cible === "double" ? "double" : "page", photos, textes, couleur: couleurOk, repetitionVoulue: !!pt.repetition_voulue, serie: estSerie(photos) || !!pt.serie, force, respiration: !!pt.respiration,
      });
      const parties: PosePartie[] = [];
      const precedent = (cible: Cible) => prec[cible];
      const nouvelle: Planche = { id, mode: "pages", double: null, gauche: null, droite: null };
      /* CG-71 : la double entière a gagné : le fond de la trame (page d'en face) n'a plus de page vide où se poser */
      let doubleGagnee = false;
      const ex = (c: CoteTrame | null | undefined) => c ?? { photos: [], textes: [] };
      const poserCote = (cible: "gauche" | "droite", cote: CoteTrame | null | undefined) => {
        const r = this.poserPartie(partie(cible, ex(cote).photos ?? [], textesDe(cote)), precedent(cible));
        nouvelle[cible] = r.disposition;
        if (r.pose) parties.push(r.pose);
        this.aEclairer.push(...r.ajoutes.filter((a) => a.surPhoto).map((a) => ({ planche: id, cible, a })));
      };
      if (premiere) {
        const cote = pt.droite ?? { photos: pt.photos, textes: pt.textes };
        if (pt.type === "page1" && pt.gauche) ecartsP.push("page 1 : une page gauche est donnée, ignorée (la page 1 est une page droite seule)");
        poserCote("droite", cote);
      } else if (derniere) {
        if (pt.droite) ecartsP.push("dernière page : une page droite est donnée, ignorée (la dernière est une page gauche seule)");
        poserCote("gauche", pt.gauche ?? { photos: pt.photos, textes: pt.textes });
      } else if (pt.type === "double") {
        const r = this.poserPartie(partie("double", pt.photos ?? [], (pt.textes ?? []).filter((t) => t && t.contenu?.trim())), precedent("double"));
        if (r.pages) { nouvelle.mode = "pages"; nouvelle.gauche = r.pages.gauche; nouvelle.droite = r.pages.droite; }
        else { nouvelle.mode = "double"; nouvelle.double = r.disposition; }
        if (r.pose) parties.push(r.pose);
        this.aEclairer.push(...r.ajoutes.filter((a) => a.surPhoto).map((a) => ({ planche: id, cible: (a.cote ?? "double") as Cible, a })));
        if (typeof pt.densite === "number" && pt.densite !== (pt.photos ?? []).length) ecartsP.push(`densité ${pt.densite} annoncée, ${(pt.photos ?? []).length} photo(s) données : posées telles quelles`);
      } else if (this.trame.doubleEntiere && pt.type === "pages" && (ex(pt.gauche).photos ?? []).length + (ex(pt.droite).photos ?? []).length > 0) {
        /* CG-71 (réglage `doubleEntiere`) : la planche « pages » est AUSSI posée en double entière, les mêmes photos et textes réunis, en
           essai (aucun compteur écrit) ; puis en deux pages comme avant. La meilleure reste : moins de fautes dures, puis moins de pages unies
           (M-07 : imprimée sous OCCUPATION_MIN sans texte), puis la note. Les compteurs sont ceux de la retenue seulement. */
        if (couleurOk) ecartsP.push(`couleur ${couleurOk} sur deux pages : aucun gabarit de page n'a d'aplat, non posée`);
        const avant = this.instantaneCompteurs();
        const photosD = [...(ex(pt.gauche).photos ?? []), ...(ex(pt.droite).photos ?? [])];
        const textesD = [...textesDe(pt.gauche), ...textesDe(pt.droite)];
        const rX = this.poserPartie({ ...partie("double", photosD, textesD), couleur: null }, precedent("double"), { essai: true, mesurer: true });
        const rG = this.poserPartie(partie("gauche", ex(pt.gauche).photos ?? [], textesDe(pt.gauche)), precedent("gauche"), { mesurer: true });
        const rD = this.poserPartie(partie("droite", ex(pt.droite).photos ?? [], textesDe(pt.droite)), precedent("droite"), { mesurer: true });
        const uP = this.pagesUnies(rG.pose, ["gauche"]) + this.pagesUnies(rD.pose, ["droite"]);
        const uX = rX.pose ? this.pagesUnies(rX.pose, ["gauche", "droite"]) : 2;
        const fP = (rG.fautes?.length ?? 0) + (rD.fautes?.length ?? 0), fX = rX.fautes?.length ?? Infinity;
        const sP = (rG.pose?.score ?? 0) + (rD.pose?.score ?? 0), sX = rX.pose?.score ?? Infinity;
        const double = !!rX.pose && !!(rX.disposition || rX.pages) && (fX < fP || (fX === fP && (uX < uP || (uX === uP && sX < sP - 1e-9))));
        const bilan = `fautes dures ${fX} contre ${fP}, pages unies ${uX} contre ${uP}, note ${Number.isFinite(sX) ? sX.toFixed(2) : "—"} contre ${sP.toFixed(2)}`;
        if (double) {
          this.restaurerCompteurs(avant);
          rX.compter?.();
          if (rX.pages) { nouvelle.mode = "pages"; nouvelle.gauche = rX.pages.gauche; nouvelle.droite = rX.pages.droite; }
          else { nouvelle.mode = "double"; nouvelle.double = rX.disposition; }
          const dit = `double entière préférée à « ${uP ? "photo + page unie" : "deux pages"} » : ${bilan} (CG-71)`;
          rX.pose!.ecarts.push(dit);
          ecartsP.push(dit);
          parties.push(rX.pose!);
          this.aEclairer.push(...rX.ajoutes.filter((a) => a.surPhoto).map((a) => ({ planche: id, cible: (a.cote ?? "double") as Cible, a })));
          doubleGagnee = true;
        } else {
          for (const [cible, r] of [["gauche", rG], ["droite", rD]] as const) {
            nouvelle[cible] = r.disposition;
            if (r.pose) parties.push(r.pose);
            this.aEclairer.push(...r.ajoutes.filter((a) => a.surPhoto).map((a) => ({ planche: id, cible, a })));
          }
          const garde = `CG-71 : deux pages gardées, la double entière ne fait pas mieux (${bilan})`;
          ecartsP.push(garde);
          (rG.pose ?? rD.pose)?.ecarts.push(garde);
        }
      } else {
        if (pt.type !== "pages") ecartsP.push(`type « ${pt.type} » inconnu au milieu du magazine : posé en deux pages`);
        if (couleurOk) ecartsP.push(`couleur ${couleurOk} sur deux pages : aucun gabarit de page n'a d'aplat, non posée`);
        poserCote("gauche", pt.gauche);
        poserCote("droite", pt.droite);
      }
      prec = {
        double: nouvelle.mode === "double" ? nouvelle.double?.templateId ?? null : null,
        gauche: nouvelle.mode === "pages" ? nouvelle.gauche?.templateId ?? null : null,
        droite: nouvelle.mode === "pages" ? nouvelle.droite?.templateId ?? null : null,
      };
      /* compositeur du 17/11 : le fond (lot G, `Planche.fond`) passe tel quel, un rôle du nuancier par côté ; la page 1 n'a que la droite,
         la dernière que la gauche */
      if (pt.fond && doubleGagnee) ecartsP.push("fond de la trame non posé : la double entière n'a plus de page vide (CG-71)");
      if (pt.fond && !doubleGagnee) {
        const roles = this.M.nuancier.ROLES_COULEUR as readonly string[];
        const f: { gauche?: string; droite?: string } = {};
        for (const c of ["gauche", "droite"] as const) {
          const v = pt.fond[c];
          if (!v) continue;
          if ((premiere && c === "gauche") || (derniere && c === "droite")) continue;
          if (roles.includes(v) || /^#[0-9a-f]{6}$/.test(v)) f[c] = v; else ecartsP.push(`fond « ${v} » : pas un rôle du nuancier`);
        }
        if (Object.keys(f).length) nouvelle.fond = f as NonNullable<Planche["fond"]>;
      }
      planches.push(nouvelle);
      poses.push({ n: pt.n, id, type: pt.type, idee: pt.idee, parties, ecarts: ecartsP });
    });
    return this.finirLaPose(planchesT, aDerniere, planches, poses);
  }

  /** CG-132 (06/12) : ce qui suit la pose des planches (dernière page ajoutée, M-07, fonds des accords, couvertures, tri, raisons),
   *  déplacé tel quel de `poser` pour servir aussi au faisceau (`poserEnFaisceau`) et à la fenêtre réparée (`poserFenetre`). */
  private finirLaPose(planchesT: PlancheTrame[], aDerniere: boolean, planches: Planche[], poses: PosePlanche[]): Resultat {
    const T = this.trame;
    if (!aDerniere) {
      planches.push({ id: "pl-fin", mode: "pages", double: null, gauche: null, droite: null });
      poses.push({ n: planchesT.length, id: "pl-fin", type: "derniere", parties: [], ecarts: ["ajoutée vide par le poseur"] });
    }

    /* M-07 (Mathias, 17/11) : jamais de vide complet : une page imprimée sous le seuil, sans texte, reçoit un fond pris dans la plus grande
       photo de la planche (C-047, la teinte calculée par le décideur), sinon l'aplat clair du nuancier */
    let profondsM07 = 0;
    const profondsM07Max = Math.max(1, Math.floor(Math.max(0, planches.length - 2) / REGLAGES_MAGAZINE_AZ.PROFOND_UNE_SUR));
    planches.forEach((pl, i) => {
      const parts = poses[i]?.parties.flatMap((x) => x.pages_imprimees ?? []) ?? [];
      for (const cote of ["gauche", "droite"] as const) {
        if ((i === 0 && cote === "gauche") || (i === planches.length - 1 && cote === "droite")) continue;
        const pi = parts.find((x) => x.page === cote);
        /* CG-17 (03/12, sous le réglage `gout`) : une page en BLANC MORT (CG-16) reçoit aussi son fond, comme une page presque vide */
        /* CG-108 (réglage `agrandirAvantFond`) : une page peu remplie qui porte des photos les fait d'abord grandir ; le fond ne vient qu'ensuite */
        if (this.trame.agrandirAvantFond && pi && pi.part < REGLAGES_POSE.OCCUPATION_MIN && !pl.fond?.[cote]) {
          const d0 = pl.mode === "double" ? pl.double : pl[cote];
          const ecrit = (d0?.textes ?? []).some((t) => t.contenu && t.contenu.trim() && !/^(Titre|Texte|Légende)$/.test(t.contenu));
          const dit = ecrit ? null : this.agrandirPage(pl, poses[i], cote);
          if (dit) poses[i].ecarts.push(dit);
          /* CG-115 (réglage `formeAvantFond`) : toujours trop peu remplie, une photo seule et couchée passe en bandeau à fond perdu */
          const pi2 = poses[i].parties.flatMap((x) => x.pages_imprimees ?? []).find((x) => x.page === cote);
          if (this.trame.formeAvantFond && !ecrit && pi2 && pi2.part < REGLAGES_POSE.OCCUPATION_MIN) {
            const dit2 = this.agrandirPage(pl, poses[i], cote, true);
            if (dit2) poses[i].ecarts.push(dit2);
          }
        }
        const mortCg17 = goutAllume(this.trame, "CG-17") && !!pi && pi.part < REGLAGES_BLANC.OCCUPATION_MAX && !pl.fond?.[cote] && this.pageMorte(pl, cote, poses[i]);
        if (!pi || (pi.part >= REGLAGES_POSE.OCCUPATION_MIN && !mortCg17) || pl.fond?.[cote]) continue;
        const d = pl.mode === "double" ? pl.double : pl[cote];
        if (!mortCg17 && (d?.textes ?? []).some((t) => t.contenu && t.contenu.trim() && !/^(Titre|Texte|Légende)$/.test(t.contenu))) continue;
        /* CG-108 : jamais un fond sur les deux pages d'une double derrière de petites photos : quand l'autre page porte des photos et a déjà
           reçu le sien, celle-ci reste au papier */
        if (this.trame.agrandirAvantFond && pl.fond?.[cote === "gauche" ? "droite" : "gauche"] && poses[i].parties.flatMap((x) => x.photos).some((b) => pageDuCadre(b.cadre) === cote)
          && poses[i].parties.flatMap((x) => x.photos).some((b) => pageDuCadre(b.cadre) === (cote === "gauche" ? "droite" : "gauche"))) {
          poses[i].ecarts.push(`page ${cote} imprimée à ${Math.round(pi.part * 100)} % : pas de second fond derrière de petites photos, la page reste au papier (CG-108)`);
          continue;
        }
        const grande = poses[i].parties.flatMap((x) => x.photos).sort((a, b) => b.cadre.l * b.cadre.h - a.cadre.l * a.cadre.h)[0];
        /* CG-20 (goût) : la teinte PROFONDE de la photo au lieu de la pâle (au banc, la pâle se lit comme du blanc) */
        const profonde = goutAllume(this.trame, "CG-20") && grande ? this.trame.photos[grande.id]?.teinteProfonde ?? null : null;
        /* CG-26 : sous les accords de couleur, le fond de M-07 est le PROFOND de l'accord retenu (une seule famille dans le magazine) */
        const teinte = this.trame.accords?.couleur?.profond ?? profonde ?? (grande ? this.trame.photos[grande.id]?.teinte : null);
        /* CG-17 : une page morte qui porte un texte prend l'aplat clair du nuancier (le texte reste lisible), sinon la teinte de sa photo */
        const avecTexte = mortCg17 && (d?.textes ?? []).some((t) => t.contenu && t.contenu.trim());
        /* CG-74, CG-75 (réglage `couleurUnique`) : le fond de M-07 est un RÔLE de l'accord retenu (le profond tant que la part des profonds
           le permet, sinon le clair), jamais une teinte de photo */
        const unique = this.accordUnique;
        if (unique && !avecTexte) {
          const pals = poses[i].parties.flatMap((x) => x.photos).map((b) => this.trame.photos[b.id]?.palette ?? []);
          const r = roleDeFond("vide", unique, pals, profondsM07 < profondsM07Max);
          if (r.role === "aplatSourd") profondsM07++;
          const role = r.role ?? "aplatSourd";
          pl.fond = { ...(pl.fond ?? {}), [cote]: role } as NonNullable<Planche["fond"]>;
          poses[i].ecarts.push(`M-07 : page ${cote} imprimée à ${Math.round(pi.part * 100)} %, sans texte : fond ${MOT_ROLE_FOND[role]} (${role}), ${r.raison} (CG-74)`);
          continue;
        }
        const fondPose = avecTexte ? "aplatClair" : (teinte ?? "aplatClair");
        pl.fond = { ...(pl.fond ?? {}), [cote]: fondPose } as NonNullable<Planche["fond"]>;
        poses[i].ecarts.push(mortCg17 && pi.part >= REGLAGES_POSE.OCCUPATION_MIN ? `CG-17 : page ${cote} en blanc mort (imprimée à ${Math.round(pi.part * 100)} %) : fond ${fondPose}` : `M-07 : page ${cote} imprimée à ${Math.round(pi.part * 100)} %, sans texte : fond ${teinte ?? "aplatClair"}`);
      }
    });

    const fondsAccord = this.trame.accords?.couleur ? this.fondsDesAccords(planches, poses) : null;

    /* couvertures : la première VALIDE va dans le magazine, les autres valides dans `couverturesProposees` (C22), toutes sont rendues.
       C22 (30/11) : tant qu'aucune n'est valide, chaque proposition se pose sur la liste de la PREMIÈRE (l'ordre du banc, ou le modèle du
       client en tête) : la couverture du magazine ne change donc pas pour un projet sans modèle. Ensuite, chacune se pose sur SA liste
       (une tête différente), les gabarits déjà pris passés à la fin : trois gabarits différents quand c'est possible. Les règles dures de
       `poserCouverture` (visage coupé, 4e en timbre, cadre vide = retirée) ne bougent pas. */
    const listeCouv = T.couvertures ?? [];
    const teteCouv = listeCouv[0]?.gabarits ?? [];
    const gabaritsPris = new Set<string>();
    let activeTrouvee = false;
    const couvertures = listeCouv.map((cv) => {
      const siens = cv.gabarits ?? [];
      const gabarits = activeTrouvee ? [...siens.filter((id) => !gabaritsPris.has(id)), ...siens.filter((id) => gabaritsPris.has(id))] : teteCouv;
      let pc = this.poserCouverture({ ...cv, gabarits });
      /* C22 : une proposition (après l'active) qui retombe sur un gabarit déjà pris, ou que les règles dures retirent, essaie un AUTRE
         gabarit du catalogue avec moins de photos en 4e (les siennes d'abord, dans l'ordre) : jamais une règle dure assouplie, seulement
         une autre pose ; gardée seulement si elle passe et que son gabarit est neuf */
      if (activeTrouvee && (!pc.couverture || (pc.gabarit !== null && gabaritsPris.has(pc.gabarit)))) {
        const autre = this.couvertureDifferente(cv, gabaritsPris);
        if (autre) pc = autre;
      }
      if (pc.couverture) { activeTrouvee = true; if (pc.gabarit) gabaritsPris.add(pc.gabarit); }
      return pc;
    });

    /* le tri */
    const ecarts: string[] = [...this.ecartsGlobaux];
    const vu = new Set<string>();
    const garder = (l: string[] | undefined, nom: string): string[] => (l ?? []).filter((id) => {
      if (!this.infos.has(id)) { ecarts.push(`tri ${nom} : ${id} absente de la table « photos »`); return false; }
      if (vu.has(id)) { ecarts.push(`tri : ${id} dans deux listes, gardée dans la première`); return false; }
      vu.add(id); return true;
    });
    const triT = T.tri ?? null;
    const choisies = garder(triT?.choisies, "choisies");
    const ecarteesT = (triT?.ecartees ?? []).map((e) => (typeof e === "string" ? { id: e, raison: "" } : e));
    const ecartees = garder(ecarteesT.map((e) => e.id), "écartées");
    const reserve = garder(triT?.reserve, "réserve");
    const visees = Number.isInteger(triT?.visees) && (triT!.visees as number) >= 1 ? (triT!.visees as number) : null;

    const magazine: Magazine = {
      version: 1, id: `jet-${T.lot}-${T.taille}`, titre: T.titre || `${T.lot} ${T.taille}`, planches,
      creeLe: this.quand, modifieLe: this.quand, derniere: true,
    };
    if (triT) {
      const tri: NonNullable<Magazine["tri"]> = { choisies, ecartees, visees };
      if (reserve.length) tri.reserve = reserve;
      /* étiquettes d'usage (aide à l'écran) : couverture, double, pleine, seulement sur des gardées */
      const gardees = new Set(choisies);
      const etiq: Record<"couverture" | "double" | "pleine", Set<string>> = { couverture: new Set(), double: new Set(), pleine: new Set() };
      for (const cv of T.couvertures ?? []) for (const id of cv.premiere ?? []) if (gardees.has(id)) etiq.couverture.add(id);
      for (const pt of planchesT) for (const p of [...(pt.photos ?? []), ...(pt.gauche?.photos ?? []), ...(pt.droite?.photos ?? [])]) {
        if (!gardees.has(p.id)) continue;
        if (p.role === "double") etiq.double.add(p.id);
        if (p.role === "pleine") etiq.pleine.add(p.id);
      }
      const etiquettes: Record<string, string[]> = {};
      for (const [k, s] of Object.entries(etiq)) if (s.size) etiquettes[k] = [...s];
      if (Object.keys(etiquettes).length) tri.etiquettes = etiquettes;
      magazine.tri = tri;
      const poses = new Set(planches.flatMap((p) => [p.double, p.gauche, p.droite]).flatMap((d) => d?.photos.map((a) => a.photoId) ?? []));
      for (const id of poses) if (id && !gardees.has(id)) ecarts.push(`photo posée ${id} absente des « choisies » du tri`);
    }
    if (this.style) magazine.style = this.style;
    /* compositeur, règle DA 10 : la couleur voulue d'un texte (rôle du nuancier) passe telle quelle sur le texte posé de la même planche */
    planchesT.forEach((pt, i) => {
      const voulus = new Map<string, string>();
      for (const t of [...(pt.textes ?? []), ...(pt.gauche?.textes ?? []), ...(pt.droite?.textes ?? [])] as (TexteTrame & { couleur?: string })[]) if (t.couleur) voulus.set(t.contenu, t.couleur);
      if (!voulus.size || !planches[i]) return;
      for (const d of [planches[i].double, planches[i].gauche, planches[i].droite]) for (const tx of d?.textes ?? []) {
        const c = voulus.get(tx.contenu);
        if (c) tx.couleur = c as TexteCadre["couleur"];
      }
    });
    const premiereCouv = couvertures.find((c) => c.couverture);
    if (premiereCouv?.couverture) magazine.couverture = premiereCouv.couverture;
    const autresCouv = couvertures.filter((c) => c !== premiereCouv && c.couverture).map((c) => c.couverture as Couverture).slice(0, PROPOSITIONS_COUVERTURE_MAX);
    if (premiereCouv && autresCouv.length) magazine.couverturesProposees = autresCouv;

    /* la table des noms et les raisons */
    const photosTable: Record<string, string> = {};
    for (const [id, p] of Object.entries(T.photos ?? {})) photosTable[id] = p.fichier;
    const raisons: Record<string, string> = {};
    for (const e of ecarteesT) {
      if (!e.raison || !this.infos.has(e.id) || !ecartees.includes(e.id)) continue;
      const r = e.raison.trim();
      raisons[e.id] = [...r].length > 120 ? [...r].slice(0, 119).join("") + "…" : r;
      if ([...r].length > 120) ecarts.push(`raison d'écart de ${e.id} coupée à 120 signes`);
    }
    /* une photo répétée sur l'intérieur (la couverture en écho est admise) */
    const compte = new Map<string, number>();
    for (const p of planches) for (const d of [p.double, p.gauche, p.droite]) for (const a of d?.photos ?? []) if (a.photoId) compte.set(a.photoId, (compte.get(a.photoId) ?? 0) + 1);
    for (const [id, k] of compte) if (k > 1) ecarts.push(`photo ${id} posée ${k} fois à l'intérieur`);
    return { magazine, photosTable, raisons, planches: poses, couvertures, ecarts, ...(fondsAccord ? { fondsAccord } : {}) };
  }

  /** Les textes ajoutés SUR une photo, à éclairer (encre ou papier selon la photo dessous) après la pose. */
  readonly aEclairer: { planche: string; cible: Cible; a: Ajoute }[] = [];
}

export type { CadreCouverture };

/** Ce que rend `poserPartie` (CG-132 : `options` sous `classement`, la retenue en tête). */
export type PartiePosee = { disposition: Disposition | null; pages?: { gauche: Disposition; droite: Disposition }; pose: PosePartie | null; ajoutes: Ajoute[]; compter?: () => void; fautes?: string[]; options?: PartiePosee[] };

/** CG-121 (04/12) : les fautes du PLI d'une forme posée, celles que le contrôle compte dures (P-15 visage dans le pli, DA-3 corps sur le pli).
 *  Lues par la mesure de CG-71 seulement (`poserPartie(…, { mesurer: true })`). */
export function fautesDuPli(photos: readonly { id: string; visages_pli: number; corps_pli: number }[]): string[] {
  const f: string[] = [];
  for (const b of photos) {
    if (b.visages_pli > 0) f.push(`${b.id} : visage dans le pli (P-15)`);
    if (b.corps_pli > 0) f.push(`${b.id} : personne sur le pli (DA-3)`);
  }
  return f;
}
