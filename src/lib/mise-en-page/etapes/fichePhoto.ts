/**
 * ÉTAPE 1, LA LECTURE : LA FICHE D'UNE PHOTO (16/12/2026, D40). Module PUR : la consigne, le format garanti, la relecture.
 *
 * UNE photo = UN appel, en grand (1 024 px), UNE consigne, toute la fiche d'un coup. Remplace, pour une lecture neuve, les planches de
 * vignettes, le regard fin et le regard complémentaire. Banc du 16/12/2026 sur les 100 photos de Madrid, contre une vérité établie à
 * l'œil (`docs/moteur/LECTURE.md`) : le modèle le moins cher lit aussi juste que les autres.
 *
 * Deux règles de relecture :
 *   - une valeur hors bornes est BORNÉE, jamais un motif de jeter la réponse (elle est payée) ;
 *   - une lecture ne décide rien : elle décrit. « Flou », « document » sont des faits que le Tri pèsera.
 * LES AVIS (décision C de Mathias, 20/12/2026) : `interet`, `pleine_page`, `couverture` ne sont PAS des faits de la Lecture. Le même appel les
 * rend encore (un appel de plus coûterait le double) parce que la composition en a besoin tant que le Tri n'existe pas ; ils sont rangés à part
 * (`AVIS_POUR_LE_TRI`), montrés sous « Vers le Tri » comme des avis provisoires, jamais dans la fiche de la Lecture. Le Tri les remplacera.
 * LE LIEU VISITÉ (décision B, 20/12/2026) : l'IA nomme le lieu qu'elle reconnaît (monument, musée, parc, plage connue), aidée de la ville du GPS
 * quand la photo en a une. Avant, seul un nom ÉCRIT dans l'image comptait.
 * Aucune identité, jamais (D29) : des personnes sont comptées, pas reconnues.
 */

import {
  EXPRESSIONS_IA, REGARDS_VERS_IA, ROLES_NARRATIFS_IA, YEUX_FERMES_IA, normaliserMotif,
  type ExpressionIA, type PhotoIA, type RegardVersIA, type RoleIA, type RoleNarratifIA, type SujetIA, type TypeDefautIA, type TypeEndroitIA, type YeuxFermesIA,
} from "../editeur/lectureIA";
import type { CouleurLue } from "./couleurs";
import type { CorpsCompo, Relu } from "../editeur/lireLesPhotos";

export const MODELE_FICHE = "gpt-6-luna" as const;
/** Le côté de l'image envoyée. Mesuré : 512 px perd les personnes lointaines et les petits textes pour moins d'un centime de gain. */
export const FICHE_MAX_PX = 1024;
/** Appels de front : 100 photos lues en 15 s à 20 de front, sans un échec (banc du 16/12). */
export const FICHES_EN_VOL = 20;

/** Le prix mesuré d'une Lecture entière (fiches, reprises, projet) : 0,0457 $ pour 100 photos, banc du 16/12/2026. */
export const BANC_16_12 = { dollars: 0.0457, photos: 100 } as const;
export const estimerFiches = (n: number): number => (Math.max(0, n) / BANC_16_12.photos) * BANC_16_12.dollars;

export const SUJETS_FICHE = ["personnes", "monument", "paysage", "rue", "interieur_lieu", "plat", "animal", "oeuvre", "objet", "document"] as const;
export const ENDROITS_FICHE = [
  "parc_jardin", "monument_exterieur", "musee_palais", "eglise", "rue_place", "restaurant_bar", "terrasse_toit", "hebergement", "avion", "gare_aeroport",
  "route", "commerce", "plage_mer", "montagne", "foret_campagne", "ecran", "autre",
] as const;
export const LUMIERES_FICHE = ["jour", "dore", "nuit", "interieur"] as const;
export const PLANS_FICHE = ["large", "moyen", "serre"] as const;
export const PERSONNES_FICHE = ["0", "1", "2", "groupe"] as const;
export const FOULES_FICHE = ["aucune", "quelques", "foule"] as const;
export const FLOUS_FICHE = ["net", "leger", "fort"] as const;
export const CAUSES_FLOU_FICHE = ["aucune", "bouge", "mise_au_point", "mouvement_du_sujet"] as const;
export const DEFAUTS_FICHE = ["doigt", "passant_genant", "contre_jour", "reflet_vitre", "horizon_penche", "sujet_coupe", "surexpose", "sous_expose", "objet_parasite"] as const;
export const AMBIANCES_FICHE = ["calme", "vivant", "festif", "intime", "grandiose"] as const;
export const POSES_FICHE = ["sans_personne", "pose", "spontane"] as const;
export const ZONES_TITRE_FICHE = ["haut", "bas", "gauche", "droite", "aucune"] as const;
/** Le décor (21/12, faits pour la couverture) : un lieu reconnaissable ou un grand paysage, un fond quelconque, ou pas de décor. */
export const DECORS_FICHE = ["marquant", "ordinaire", "aucun"] as const;
/** Comment la photo montre son sujet (21/12, Mathias : « une photo principale, une photo détail, une photo secondaire ») : un FAIT, le Tri en
 *  tirera la place de la photo dans sa famille. */
export const VUES_FICHE = ["ensemble", "partie", "detail", "interieur"] as const;
/** Au-delà, on ne compte plus une à une : 12 veut dire « douze ou plus ». */
export const PERSONNES_MAX = 12;

type De<T extends readonly string[]> = T[number];
export type BoiteFiche = [number, number, number, number];
export type FichePhoto = {
  description: string; motif: string; sujet: De<typeof SUJETS_FICHE>; type_endroit: De<typeof ENDROITS_FICHE>;
  cadre: "interieur" | "exterieur"; lumiere: De<typeof LUMIERES_FICHE>; plan: De<typeof PLANS_FICHE>;
  humains_visibles: boolean; personnes_sujet: De<typeof PERSONNES_FICHE>; corps_partiel: boolean; de_dos: boolean; foule: De<typeof FOULES_FICHE>;
  pose: De<typeof POSES_FICHE>; geste: boolean; insolite: boolean; expression: ExpressionIA; yeux_fermes: YeuxFermesIA; regard_vers: RegardVersIA;
  sujet_boite: BoiteFiche; a_ne_pas_couper: BoiteFiche[]; texte_lisible: boolean; lieu_lu: string;
  flou: De<typeof FLOUS_FICHE>; flou_cause: De<typeof CAUSES_FLOU_FICHE>; defauts: De<typeof DEFAUTS_FICHE>[];
  document: boolean; sensible: boolean; ambiance: De<typeof AMBIANCES_FICHE>; role_narratif: RoleNarratifIA;
  interet: number; pleine_page: boolean; couverture: boolean; zone_titre: De<typeof ZONES_TITRE_FICHE>;
  /** Le lieu visité reconnu (décision B, 20/12) ; absent d'une fiche d'avant. "" : rien de sûr. */ lieu_visite?: string;
  /** Faits pour la couverture et la pleine page (21/12) ; absents d'une fiche d'avant. Le nombre EXACT de personnes du sujet (0 à 12),
   *  les visages de ces personnes qu'on voit de face ou de trois quarts, un fond volontairement flou derrière un sujet net (mode portrait),
   *  et le décor. D29 : on compte, on ne reconnaît personne. */
  nb_personnes?: number; visages_visibles?: number; fond_flou?: boolean; decor?: De<typeof DECORS_FICHE>;
  /** Comment la photo montre son sujet (21/12) ; absent d'une fiche d'avant. */ vue?: De<typeof VUES_FICHE>;
  /** Les couleurs de la photo, calculées sur l'image (jamais demandées à l'IA) ; absentes d'une fiche d'avant le 16/12 au soir. */ couleurs?: CouleurLue[];
};

export const CONSIGNE_FICHE = `Tu lis UNE photo d'un album de voyage ou de famille, pour un magazine photo imprimé. Tu décris seulement ce qui se voit. Tu ne devines ni l'identité des personnes ni leur lien. Des bandes grises unies peuvent border l'image : elles ne font pas partie de la photo, ignore-les. Réponds par l'objet JSON demandé, rien d'autre.

Règles champ par champ :
- description : une phrase de 15 mots au plus, concrète (ce qu'on voit, pas une impression).
- motif : ce que montre la photo en 1 à 3 mots, sans article (« cathédrale », « verre de cocktail », « jardin de roses »).
- sujet : LE sujet principal. "personnes" (des gens posent ou sont clairement le sujet), "monument" (bâtiment, façade, architecture, statue en ville), "paysage" (nature, parc, eau, ciel, vue large sans bâtiment dominant), "rue" (scène de ville, place, terrasse animée), "interieur_lieu" (une salle, une nef, un hall, vus comme lieu), "plat" (nourriture, boisson, même tenue à la main), "animal" (la photo a été prise POUR un animal vivant, nettement reconnaissable ; des oiseaux sur l'eau d'un paysage n'en font pas le sujet ; dans le doute, pas "animal"), "oeuvre" (tableau, fresque, sculpture exposée en intérieur), "objet" (un objet, un détail), "document" (capture d'écran, écran photographié, billet, papier).
- type_endroit : où la photo est prise. "avion" dès qu'on voit le ciel ou la terre par un hublot.
- cadre : "interieur" ou "exterieur" (derrière une vitre ou un hublot en regardant dehors = exterieur ; une niche ou une façade en plein air = exterieur).
- lumiere : "interieur" pour toute photo prise à l'intérieur, même éclairée par des fenêtres. Sinon "jour", "dore" (soleil bas, lumière chaude, coucher de soleil, crépuscule encore clair) ou "nuit".
- plan : la distance, jugée sur ce que le cadre contient, jamais sur la taille réelle du sujet. "serre" : un objet, un visage, un texte, un verre ou un plat vu à portée de main, il occupe l'essentiel de la photo ou son premier plan. "moyen" : UN sujet domine et se détache (une statue, une façade, un portail, un plafond, un vitrail, un lustre, une table vue entière) ; on voit peu de ce qui l'entoure. "large" : la photo montre un espace (horizon, parc, place, rue, panorama, nef ou salle en profondeur) ; aucun élément ne domine, ou le sujet y est petit. Un grand monument qui remplit le cadre est "moyen", pas "large".
- humains_visibles : true dès qu'au moins un être humain réel se distingue, même petit, même de dos, même seulement des mains ou des jambes. Les statues, tableaux, affiches et mannequins ne comptent pas.
- personnes_sujet : le nombre de personnes qui SONT le sujet ou posent au premier plan : "0", "1", "2" ou "groupe" (3 et plus). Ne compte que quelqu'un que le photographe a voulu prendre : il pose, regarde l'objectif, ou la photo est cadrée sur lui, même de dos, en marche ou à distance. Les passants, la foule, une file d'attente, les visiteurs, les marchands, les gens occupés à autre chose et les silhouettes lointaines ne comptent pas, même au premier plan : dans ce cas "0". Des mains ou des jambes seules ne comptent pas.
- corps_partiel : true si l'on voit seulement des mains, des bras ou des jambes au premier plan (souvent ceux du photographe).
- nb_personnes : le nombre EXACT de ces mêmes personnes du sujet (0 si personnes_sujet vaut "0"), compté une à une, 12 au plus.
- visages_visibles : parmi elles, combien montrent leur visage (de face ou de trois quarts, assez grand pour se reconnaître sur la photo imprimée). Un visage de dos, caché ou minuscule ne compte pas.
- de_dos : true si les personnes du sujet sont toutes de dos.
- foule : "aucune", "quelques" (moins de dix personnes en arrière-plan) ou "foule".
- pose : "sans_personne" si personnes_sujet vaut "0", sinon "pose" (regarde l'objectif, se tient pour la photo) ou "spontane".
- geste : true si un geste ou une action se voit (trinquer, marcher, rire, montrer).
- insolite : true si la photo surprend ou fait sourire.
- expression, yeux_fermes, regard_vers : sur le visage principal des personnes du sujet ; "sans_visage" si aucun visage du sujet ne se voit.
- sujet_boite : le rectangle qui contient tout le sujet principal, [x, y, largeur, hauteur] en fractions de l'image de 0 à 1, origine en haut à gauche. Il ne dépasse jamais l'image : x + largeur ≤ 1 et y + hauteur ≤ 1. Il ne coupe ni le sommet ni les pieds du sujet.
- a_ne_pas_couper : au plus trois autres rectangles (même format) qu'un recadrage ne doit pas couper : visages, texte important, second sujet. Liste vide si rien.
- texte_lisible : true si un texte se lit nettement (enseigne, panneau, inscription, écran).
- lieu_lu : le nom d'un lieu écrit dans la photo et lisible, recopié tel quel, sinon "". Une marque, une enseigne, un commerce, un hôtel, un bateau n'est pas un lieu.
- lieu_visite : le nom propre du lieu que la photo montre, si tu le reconnais (monument, musée, église, palais, parc, ville ou village de bord de route, port, plage ou site connu), par son architecture, un panneau ou le paysage ; un nom de lieu écrit dans la photo y est recopié aussi. Jamais une marque, une enseigne, un hôtel, un restaurant ou un bateau ; jamais un mot que tu complètes toi-même (une lettre seule sur une façade ne fait pas un nom), en t'aidant de la ville donnée s'il y en a une. Le lieu précis, pas la ville ni le quartier quand on reconnaît le lieu (« Castelo de São Jorge », pas « Lisbonne » ni « Alfama »). Le nom en usage dans le pays, sans article. "" si tu n'es pas sûr, et pour une photo d'intérieur ordinaire, d'un plat, d'un objet ou d'une personne sans lieu reconnaissable.
- flou : "net", "leger" (un peu doux, utilisable en petit) ou "fort" (raté). Juge le sujet, pas le fond. Un fond flou derrière un sujet net = "net".
- fond_flou : true si le fond est flou EXPRÈS derrière un sujet net (mode portrait, faible profondeur de champ) ; c'est un choix de photographe, jamais un défaut. false sinon, et si toute la photo est floue. Une brume ou un voile atmosphérique n'est pas un flou.
- flou_cause : "aucune", "bouge", "mise_au_point" ou "mouvement_du_sujet".
- defauts : ce qui gêne vraiment dans l'image, parmi la liste. Liste vide si rien.
- document : true pour une capture d'écran, un écran photographié, un billet, un reçu, une page.
- sensible : true si des données personnelles se lisent (nom, numéro, adresse, réservation).
- ambiance : un seul mot de la liste.
- role_narratif : la place de la photo dans un récit de voyage : "depart", "arrivee", "trajet", "hebergement", "repas", "activite", "visite", "retour" ou "aucun". Dans le doute "aucun".
- interet : de 0 à 10, la valeur de cette photo pour un bel album. 0 à 2 : à écarter. 3 à 5 : utile en petit. 6 à 8 : belle, mérite de la place. 9 à 10 : exceptionnelle.
- pleine_page : true si la photo tient seule en pleine page (sujet clair, composition propre).
- couverture : true si elle peut faire une couverture (sujet fort, de la place pour un titre).
- decor : "marquant" seulement si le fond dirait à lui seul où l'on est ou arrêterait le regard : un monument célèbre ou un site connu reconnaissable, un grand paysage spectaculaire (falaises, mer à perte de vue, montagne, désert, panorama sur une ville). Une rue, une façade, une place, une terrasse, un parc, un musée vu de l'intérieur, une plage ordinaire, même jolis, sont "ordinaire". "aucun" si on ne voit pas de fond (gros plan, objet, ciel uni). Dans le doute, "ordinaire".
- vue : comment la photo montre son sujet. "ensemble" : le sujet est entier et on voit où il se trouve (tout le bâtiment, tout le paysage, les personnes en pied ou à mi-corps dans leur décor). "partie" : on n'en voit qu'un morceau, encore reconnaissable (une aile, un portail, la moitié d'une façade, un visage en gros plan). "detail" : un élément isolé, une matière, un ornement, un objet, un plat, un verre ; on ne voit pas le lieu entier. "interieur" : un lieu vu de l'intérieur (galerie, nef, salle), quand le lieu est le sujet.
- zone_titre : la zone la plus calme où poser un titre : "haut", "bas", "gauche", "droite" ou "aucune".`;

const E = (v: readonly string[]) => ({ type: "string", enum: [...v] });
const BOITE = { type: "array", items: { type: "number" }, minItems: 4, maxItems: 4 };
const BOOL = { type: "boolean" };
const CHAMPS = {
  description: { type: "string" }, motif: { type: "string" }, sujet: E(SUJETS_FICHE), type_endroit: E(ENDROITS_FICHE), cadre: E(["interieur", "exterieur"]),
  lumiere: E(LUMIERES_FICHE), plan: E(PLANS_FICHE), humains_visibles: BOOL, personnes_sujet: E(PERSONNES_FICHE), corps_partiel: BOOL, de_dos: BOOL, foule: E(FOULES_FICHE),
  pose: E(POSES_FICHE), geste: BOOL, insolite: BOOL, expression: E(EXPRESSIONS_IA), yeux_fermes: E(YEUX_FERMES_IA), regard_vers: E(REGARDS_VERS_IA),
  sujet_boite: BOITE, a_ne_pas_couper: { type: "array", items: BOITE }, texte_lisible: BOOL, lieu_lu: { type: "string" },
  flou: E(FLOUS_FICHE), flou_cause: E(CAUSES_FLOU_FICHE), defauts: { type: "array", items: E(DEFAUTS_FICHE) }, document: BOOL, sensible: BOOL,
  ambiance: E(AMBIANCES_FICHE), role_narratif: E(ROLES_NARRATIFS_IA), interet: { type: "integer" }, pleine_page: BOOL, couverture: BOOL, zone_titre: E(ZONES_TITRE_FICHE),
  lieu_visite: { type: "string" }, nb_personnes: { type: "integer" }, visages_visibles: { type: "integer" }, fond_flou: BOOL, decor: E(DECORS_FICHE), vue: E(VUES_FICHE),
};
/** Les avis rendus par le même appel, qui ne sont PAS des faits de la Lecture (décision C, 20/12/2026) : le Tri les remplacera. */
export const AVIS_POUR_LE_TRI = ["interet", "pleine_page", "couverture"] as const;
export const SCHEMA_FICHE = { type: "object", additionalProperties: false, required: Object.keys(CHAMPS), properties: CHAMPS };

/** `ou` : la ville et le pays lus au dépôt (GPS), ou null. Jamais un nom, jamais un nom de fichier.
 *  `pays` : sans GPS, le pays que le client a écrit (`paysDuVoyage`, 21/12) ; il n'est dit que si `ou` manque. */
export const corpsFiche = (image: string, ou: string | null = null, pays: string | null = null): CorpsCompo => ({
  model: MODELE_FICHE, reasoning: { effort: "none" },
  input: [{ role: "user", content: [{ type: "input_text", text: CONSIGNE_FICHE }, ...(ou ? [{ type: "input_text" as const, text: `Ville de la photo, d'après son GPS : ${ou}.` }] : pays ? [{ type: "input_text" as const, text: `Pays du voyage, d'après le client : ${pays}. Un lieu que tu nommes s'y trouve ; si tu en reconnais un qui serait ailleurs, laisse lieu_visite vide.` }] : []), { type: "input_image", image_url: image, detail: "high" }] }],
  text: { format: { type: "json_schema", name: "fiche_photo", strict: true, schema: SCHEMA_FICHE } },
});

/* ─────────────────────────── la relecture : borner, jamais jeter ─────────────────────────── */

const obj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const parmi = <T extends readonly string[]>(l: T, v: unknown, repli: T[number]): T[number] => (typeof v === "string" && l.includes(v) ? v : repli);
const num = (v: unknown, min: number, max: number, repli: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : repli);
const mot = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const milli = (v: number): number => Math.round(v * 1000) / 1000;
/** Une boîte ramenée DANS la photo ; null si elle est illisible ou réduite à rien (moins de 1 % d'un côté). */
export function bornerBoite(v: unknown): BoiteFiche | null {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  const [x0, y0, l0, h0] = v as number[];
  const x = Math.min(1, Math.max(0, x0)), y = Math.min(1, Math.max(0, y0));
  const l = Math.min(1, Math.max(0, x0 + l0)) - x, h = Math.min(1, Math.max(0, y0 + h0)) - y;
  return l < 0.01 || h < 0.01 ? null : [milli(x), milli(y), Math.min(milli(l), milli(1 - milli(x))), Math.min(milli(h), milli(1 - milli(y)))];
}

/** « Large » veut dire vue d'ensemble : un plat, un objet, une œuvre ou un document n'en est jamais une (banc du 16/12, deux petits-déjeuners lus « large »). */
/** Des gens ou un animal hauts d'une demi-photo : le sujet domine, ce n'est plus une vue d'ensemble. Mesuré sur deux projets : 8 photos corrigées, aucune abîmée. */
export const SUJET_HAUT = 0.5;
export const planDe = (sujet: FichePhoto["sujet"], plan: FichePhoto["plan"], boite?: BoiteFiche | null): FichePhoto["plan"] =>
  plan === "large" && (((sujet === "personnes" || sujet === "animal") && !!boite && boite[3] >= SUJET_HAUT) || sujet === "plat" || sujet === "objet" || sujet === "oeuvre" || sujet === "document") ? "moyen" : plan;

/**
 * LES PHOTOS TRÈS HAUTES (9:20 des téléphones récents). L'IA y place mal les cadres : mesuré sur 22 photos, 11 % d'erreur en bas et une tête
 * coupée sur trois. Avec des bords gris jusqu'au 3:4 : 3,7 %, et une tête coupée au plus. On envoie donc la photo avec ses bords, et les cadres
 * rendus sont ramenés à la vraie photo. JAMAIS sur une photo couchée : mesuré sur 19 photos, les bords y coupent des têtes que l'envoi tel quel garde. `l`, `h` : la photo ; `L`, `H` : l'image envoyée ; `x`, `y` : où la photo y est posée.
 */
export type Bords = { l: number; h: number; L: number; H: number; x: number; y: number };
export const RAPPORT_MAX = 4 / 3;
export const COULEUR_BORDS = "#808080";
export function bordsPour(l: number, h: number): Bords | null {
  if (!(l > 0) || !(h > 0) || h / l <= RAPPORT_MAX * 1.05) return null;
  const L = Math.round(h / RAPPORT_MAX);
  return { l, h, L, H: h, x: Math.floor((L - l) / 2), y: 0 };
}
const sansBords = (v: unknown, b: Bords | null): unknown => (!b || !Array.isArray(v) || v.length !== 4 || !v.every((n) => typeof n === "number") ? v
  : [(v[0] * b.L - b.x) / b.l, (v[1] * b.H - b.y) / b.h, (v[2] * b.L) / b.l, (v[3] * b.H) / b.h]);

/** Relit une réponse (texte JSON ou objet). Refusée seulement si ce n'est pas une fiche du tout. `bords` : ceux de l'image envoyée. */
export function lireReponseFiche(rep: unknown, bords: Bords | null = null): Relu<FichePhoto> {
  let x: unknown = rep;
  if (typeof rep === "string") { try { x = JSON.parse(rep); } catch { return { ok: false, phrase: "fiche illisible" }; } }
  if (!obj(x) || typeof x.sujet !== "string" || typeof x.interet !== "number") return { ok: false, phrase: "ce n'est pas une fiche de photo" };
  const boite = bornerBoite(sansBords(x.sujet_boite, bords));
  const cadre = parmi(["interieur", "exterieur"] as const, x.cadre, "exterieur");
  const personnes = parmi(PERSONNES_FICHE, x.personnes_sujet, "0");
  const flou = parmi(FLOUS_FICHE, x.flou, "net");
  const lum = parmi(LUMIERES_FICHE, x.lumiere, "jour");
  return { ok: true, valeur: {
    description: mot(x.description, 160), motif: normaliserMotif(x.motif) ?? "", sujet: parmi(SUJETS_FICHE, x.sujet, "objet"), type_endroit: parmi(ENDROITS_FICHE, x.type_endroit, "autre"),
    /* le cadre commande : une photo prise dedans a une lumière d'intérieur, même près d'une fenêtre */
    cadre, lumiere: cadre === "interieur" ? "interieur" : lum === "interieur" ? "jour" : lum, plan: planDe(parmi(SUJETS_FICHE, x.sujet, "objet"), parmi(PLANS_FICHE, x.plan, "moyen"), boite),
    humains_visibles: x.humains_visibles === true || personnes !== "0" || x.corps_partiel === true, personnes_sujet: personnes, corps_partiel: x.corps_partiel === true, de_dos: personnes !== "0" && x.de_dos === true,
    foule: parmi(FOULES_FICHE, x.foule, "aucune"), pose: personnes === "0" ? "sans_personne" : x.pose === "pose" ? "pose" : "spontane", geste: x.geste === true, insolite: x.insolite === true,
    expression: personnes === "0" ? "sans_visage" : parmi(EXPRESSIONS_IA, x.expression, "sans_visage"), yeux_fermes: personnes === "0" ? "sans_visage" : parmi(YEUX_FERMES_IA, x.yeux_fermes, "sans_visage"),
    regard_vers: personnes === "0" ? "sans_visage" : parmi(REGARDS_VERS_IA, x.regard_vers, "sans_visage"),
    sujet_boite: boite ?? [0, 0, 1, 1],
    a_ne_pas_couper: (Array.isArray(x.a_ne_pas_couper) ? x.a_ne_pas_couper : []).map((b) => bornerBoite(sansBords(b, bords))).filter((b): b is BoiteFiche => b !== null).slice(0, 3),
    texte_lisible: x.texte_lisible === true, lieu_lu: mot(x.lieu_lu, 80), flou, flou_cause: flou === "net" ? "aucune" : parmi(CAUSES_FLOU_FICHE, x.flou_cause, "aucune"),
    defauts: [...new Set((Array.isArray(x.defauts) ? x.defauts : []).filter((d): d is De<typeof DEFAUTS_FICHE> => typeof d === "string" && (DEFAUTS_FICHE as readonly string[]).includes(d)))],
    document: x.document === true || x.sujet === "document", sensible: x.sensible === true, ambiance: parmi(AMBIANCES_FICHE, x.ambiance, "calme"), role_narratif: parmi(ROLES_NARRATIFS_IA, x.role_narratif, "aucun"),
    interet: Math.round(num(x.interet, 0, 10, 5)), pleine_page: x.pleine_page === true, couverture: x.couverture === true, zone_titre: parmi(ZONES_TITRE_FICHE, x.zone_titre, "aucune"),
    /* moins de trois lettres n'est pas un nom de lieu (banc du 20/12 : « אנ » rendu sur une photo de bateau) */
    lieu_visite: (mot(x.lieu_visite, 80).match(/\p{L}/gu)?.length ?? 0) >= 3 ? mot(x.lieu_visite, 80) : "",
    ...faitsDeCouverture(x, personnes, flou), ...(typeof x.vue === "string" && (VUES_FICHE as readonly string[]).includes(x.vue) ? { vue: x.vue as De<typeof VUES_FICHE> } : {}),
  } };
}

/** Les faits de couverture relus (21/12) : le nombre suit la classe (« 2 » vaut 2, « groupe » au moins 3), les visages n'excèdent pas les personnes,
 *  un fond flou suppose un sujet net. */
function faitsDeCouverture(x: Record<string, unknown>, personnes: De<typeof PERSONNES_FICHE>, flou: De<typeof FLOUS_FICHE>): Pick<FichePhoto, "nb_personnes" | "visages_visibles" | "fond_flou" | "decor"> {
  const brut = Math.round(num(x.nb_personnes, 0, PERSONNES_MAX, 0));
  const nb = personnes === "0" ? 0 : personnes === "groupe" ? Math.max(3, brut) : Number(personnes);
  return { nb_personnes: nb, visages_visibles: Math.min(nb, Math.round(num(x.visages_visibles, 0, PERSONNES_MAX, 0))), fond_flou: x.fond_flou === true && flou === "net", decor: parmi(DECORS_FICHE, x.decor, "ordinaire") };
}

/* ─────────────────────────── le pont vers le format que le moteur lit déjà ─────────────────────────── */

const SUJET_IA: Readonly<Record<FichePhoto["sujet"], SujetIA>> = { personnes: "personnes", monument: "lieu", paysage: "paysage", rue: "lieu", interieur_lieu: "lieu", plat: "plat", animal: "autre", oeuvre: "objet", objet: "objet", document: "autre" };
const ENDROIT_IA: Readonly<Record<FichePhoto["type_endroit"], TypeEndroitIA>> = {
  parc_jardin: "jardin", monument_exterieur: "monument", musee_palais: "interieur", eglise: "monument", rue_place: "ville", restaurant_bar: "restaurant", terrasse_toit: "belvedere", hebergement: "hebergement",
  avion: "avion", gare_aeroport: "aeroport", route: "route", commerce: "ville", plage_mer: "plage", montagne: "montagne", foret_campagne: "foret", ecran: "autre", autre: "autre",
};

/** Le rôle proposé, TIRÉ des faits de la fiche par une règle écrite (avant : une opinion du modèle). Le Tri reste maître. */
export function roleDeFiche(f: FichePhoto): RoleIA {
  /* un document n'est pas un rebut : la carte de la route ou l'écran du vol racontent le voyage. Il sort s'il porte des données personnelles. */
  if ((f.document && f.sensible) || f.flou === "fort" || f.interet <= 2) return "a_ecarter";
  if (f.document) return "detail";
  if (f.interet >= 8 && f.couverture) return "couverture";
  if (f.interet >= 7 && f.pleine_page) return f.plan === "large" ? "double" : "pleine";
  if (f.plan === "serre") return "detail";
  if (f.plan === "large" && f.interet >= 6) return "vue_ensemble";
  return "satellite";
}

/** La part de la photo au-delà de laquelle le sujet est une vue d'ensemble, pas un sujet à protéger. */
export const SUJET_COMPACT = 0.6;
/** Compact : il tient dans la photo, sans la traverser d'un bord à l'autre (la photo le coupe alors déjà elle-même). */
export const sujetCompact = (b: BoiteFiche): boolean => b[2] * b[3] <= SUJET_COMPACT && b[2] < 0.9 && b[3] < 0.9;

const DEFAUT_IA: Partial<Record<FichePhoto["defauts"][number], TypeDefautIA>> = { doigt: "doigt", passant_genant: "passant", contre_jour: "soleil_eblouissant", reflet_vitre: "reflet_vitre", horizon_penche: "horizon_penche", sujet_coupe: "tete_coupee_bord" };

/** La fiche dite dans le format v7 de la lecture IA : le compositeur la lit sans rien changer. */
const memeNom = (a: string, b: string | undefined): boolean => !!a && !!b && a.toLocaleLowerCase("fr").trim() === b.toLocaleLowerCase("fr").trim();
/** Le lieu d'une fiche (décision B, 20/12) : le lieu visité ; pour une fiche d'avant, sans ce champ, le nom écrit. */
export const lieuDeFiche = (f: FichePhoto): string => (f.lieu_visite === undefined ? f.lieu_lu : f.lieu_visite);

export function photoIADeFiche(f: FichePhoto): PhotoIA {
  const role = roleDeFiche(f);
  const garder: NonNullable<PhotoIA["garder"]> = [
    { quoi: f.sujet === "personnes" ? "personne" : f.sujet === "monument" ? "monument" : f.sujet === "animal" ? "animal" : "sujet_principal", boite: f.sujet_boite, rang: "principal" },
    ...f.a_ne_pas_couper.map((b) => ({ quoi: "objet" as const, boite: b, rang: "secondaire" as const })),
  ];
  /* le nombre exact (21/12) ne passe PAS au compositeur : il change ses décisions, c'est au Tri d'en décider */
  const compte = f.personnes_sujet === "groupe" ? 3 : Number(f.personnes_sujet);
  return {
    role: { role, interet: f.interet / 10, raison: f.description.split(" ").slice(0, 8).join(" ").replace(/[,;:]$/, "") || "Fiche" },
    sujet: SUJET_IA[f.sujet], candidate: f.couverture ? "couverture" : role === "double" ? "double" : f.pleine_page ? "pleine" : "aucune", texte: f.texte_lisible,
    plan: f.plan, moment_journee: f.lumiere, ambiance: f.ambiance, personnes: f.personnes_sujet,
    personnes_nombre: compte, sujet_special: f.document ? "document" : f.sujet === "animal" ? "animal" : "aucun", force_image: f.interet / 10, pose: f.pose, geste: f.geste, insolite: f.insolite,
    expression: f.expression, yeux_fermes: f.yeux_fermes, regard_vers: f.regard_vers,
    ...(f.motif ? { motif: f.motif } : {}),
    /* un nom de lieu LU dans l'image est une preuve : le Tri et les titres s'en servent */
    /* décision B (20/12) : le LIEU est le lieu visité (preuve « panneau » s'il est aussi écrit, « vue » sinon) ; un mot écrit seul (enseigne,
       hôtel : vu en Australie le 20/12) n'en fait plus un. Une fiche d'avant le 20/12, sans lieu visité, garde son nom écrit. Même confiance : Mathias juge le risque très faible */
    ...(lieuDeFiche(f) ? { lieu: { nom: lieuDeFiche(f), confiance: 0.9, source: "ia" as const, statut: "sur" as const, preuve: f.lieu_visite === undefined || memeNom(f.lieu_lu, f.lieu_visite) ? "panneau" as const : "vue" as const } } : {}),
    ...(f.lieu_lu ? { textes_lieu: [{ texte: f.lieu_lu, portee: "ici" as const }] } : {}),
    /* les défauts vus, sans leur place exacte : ils pèsent sur la note, ils ne commandent aucun recadrage */
    ...(() => { const d = f.defauts.flatMap((x) => { const t = DEFAUT_IA[x]; return t ? [{ type: t, boite: [0, 0, 1, 1] as BoiteFiche, enlevable: false }] : []; }); return d.length ? { defauts: d } : {}; })(),
    role_narratif: f.role_narratif, personnes_voyage: compte, de_dos: f.de_dos ? compte : 0, type_endroit: ENDROIT_IA[f.type_endroit],
    /* un sujet compact se protège au recadrage ; une vue d'ensemble (plus de 60 % de la photo) supporte qu'on en rogne un bord, et la protéger
       interdirait tout cadrage. Les boîtes de l'IA sont approximatives, c'est écrit dans la documentation des modèles. */
    ...(sujetCompact(f.sujet_boite) ? { garder } : {}),
  };
}
