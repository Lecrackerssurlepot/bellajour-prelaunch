/**
 * La LECTURE IA (lot F, 14/11) : ce que la machine a vu et ce qu'elle PROPOSE sur chaque photo, chargé dans le tri.
 * Rien n'est décidé à la place de l'atelier : les marques (coup de cœur, gardée, réserve, écartée) restent les siennes.
 *
 * Un fichier = une ENVELOPPE JSON (format complet et exemple : `docs/moteur/LECTURE-IA.md`, `docs/moteur/exemple-lecture-ia.json`) :
 *   { "format": "bellajour-lecture-ia", "version": 1,
 *     "projet":  { type, source, raison }                       (facultatif : solo, couple, bande ; déclaré ou compté)
 *     "photos":  { "<nom de fichier d'origine>": { visages?, role?, lieu?, capture? } },
 *     "rafales": [ { photos, garder, usage, pourquoi } ],
 *     "groupes": [ { type, photos, idee } ],
 *     "couleurs": [ { nom, couleurs, raison, dansLesPhotos? } ] }   (pour le lot G : jamais affichées ici)
 *
 * D29 (14/11) : AUCUNE reconnaissance de visages. On COMPTE les visages (nombre, taille du plus grand, selfie), on ne dit
 * jamais qui est qui ni qui revient : le validateur refuse toute autre clé, donc toute identité.
 *
 * Les photos se relient par leur NOM DE FICHIER d'origine, comme le premier jet (`nomComparable` : casse, dossier, espaces
 * ignorés) ; une photo absente est listée, rien ne casse. La lecture ne touche JAMAIS au magazine ni à sa sauvegarde : elle vit
 * dans l'état d'écran (`EtatEditeur.lectureIA`) et dans ce navigateur (`[id]/lectureIAClient.ts`).
 *
 * VERSION 2 (17/11, bouton « Lire les photos ») : la version 1 ne se retouche pas ; la 2 = la 1 plus, par photo, `sujet`, `candidate`,
 * `texte` (ce que la planche de vignettes a dit), `regard` (ce que le regard fin a rendu : moment, idée, recadrage, plat) et
 * `corrige` (les tags corrigés par l'atelier, qui priment partout), plus `lecture` à la racine ({ modeles, dollars, quand }).
 * Le validateur lit les deux versions ; un fichier v1 se lit exactement comme avant (un champ de la v2 y reste un champ en trop).
 *
 * VERSION 3 (18/11, « Composer le magazine ») : la 2 plus, par photo, ce que la planche lit aussi (`plan`, `moment_journee`, `ambiance`,
 * `personnes` : un COMPTE en mots, 0, 1, 2 ou groupe, jamais qui), et à la racine `voyage` (couche 7 : qui à peu près, où, type, chapitres
 * en noms de fichier, profil) et `lieux` (M-05 : le lieu de chaque chapitre avec sa preuve, la sorte de chaque nom lu, le chapitre des
 * photos sans date). Les versions 1 et 2 se lisent exactement comme avant ; une 3 n'est écrite que si l'un de ces champs existe.
 *
 * Module PUR : ni React, ni réseau, ni horloge.
 */

import { ROLES_COULEUR, type Couleurs as CouleursMagazine } from "../style";
import { NOM_FICHIER_MAX, nomComparable, photosParNom } from "./premierJet";
import type { Pile } from "./mesures";
import { REGLAGES } from "./reglages";

export const FORMAT_LECTURE_IA = "bellajour-lecture-ia";
export const VERSION_LECTURE_IA = 1;
/** 17/11 : la version 2, écrite par « Lire les photos » (lireLesPhotos.ts). Une autre forme sera une autre version, jamais une retouche. */
export const VERSION_LECTURE_IA_2 = 2;
/** 18/11 : la version 3, écrite par « Composer le magazine » (tags de la planche, voyage, lieux). */
export const VERSION_LECTURE_IA_3 = 3;
/** 18/11 (définition v2, décision 11) : la version 4, les six tags du complément de planche (nombre exact de personnes, animal ou document,
 *  force d'image, posé ou spontané, geste, insolite). Les versions 1 à 3 se lisent toujours, à l'identique. */
export const VERSION_LECTURE_IA_4 = 4;
/** 18/11 (feat/analyse-et-v2, point 3 : « TOUS les tags de la définition ») : la version 5, le regard COMPLÉMENTAIRE du banc (expression,
 *  yeux fermés, point d'accroche et son mot, direction du regard) et le CLASSEMENT des candidates couverture (rang, type, raison). Tous
 *  facultatifs : un champ absent veut dire « pas lu », jamais « non » ni « zéro ». Les versions 1 à 4 se lisent toujours, à l'identique. */
export const VERSION_LECTURE_IA_5 = 5;
/** 01/12 (retours de Mathias sur un vrai voyage, DA-19) : la version 6, le MOTIF de chaque photo (« jardin japonais », « azulejos »,
 *  « statue ») : ce qu'elle montre, en deux à quatre mots génériques, pour garder ensemble les photos d'un même sujet. Facultatif : une
 *  lecture sans motif reste lisible, un motif absent veut dire « pas lu ». Les versions 1 à 5 se lisent toujours, à l'identique. */
export const VERSION_LECTURE_IA_6 = 6;
/** 03/12 (refonte du moteur, lot C, consigne « v3-garder ») : la version 7, ce que la lecture rend EN PLUS pour que chaque champ serve une
 *  règle (audits iconographe §3 et DA des titres §4) : boîtes à garder, défauts, recadrage proposé en boîte, rôle narratif, personnes du
 *  voyage et de dos, taille de la plus grande personne, lumière, flore, type d'endroit, activité, « même endroit que », textes qui nomment
 *  un lieu et leur portée. Tous facultatifs (absent = pas lu). Les versions 1 à 6 se lisent toujours, à l'identique. */
export const VERSION_LECTURE_IA_7 = 7;
export const VERSIONS_LECTURE_IA = [VERSION_LECTURE_IA, VERSION_LECTURE_IA_2, VERSION_LECTURE_IA_3, VERSION_LECTURE_IA_4, VERSION_LECTURE_IA_5, VERSION_LECTURE_IA_6, VERSION_LECTURE_IA_7] as const;
export type VersionLectureIA = (typeof VERSIONS_LECTURE_IA)[number];
/** Bornes TECHNIQUES (octets du fichier, nombre de photos) : un magazine en porte quelques centaines. */
export const TAILLE_MAX_LECTURE_IA = 8 * 1024 * 1024;
export const PHOTOS_MAX_LECTURE_IA = 10000;
/** La règle que porte une proposition venue de la lecture IA (`Proposition.regle`, et la leçon qui la renverse). */
export const REGLE_IA = "IA";

export const ROLES_IA = ["couverture", "pleine", "double", "heros", "satellite", "detail", "vue_ensemble", "a_ecarter"] as const;
export type RoleIA = (typeof ROLES_IA)[number];
export const COUVERTURES_IA = ["groupe", "couple", "combo", "paysage", "lieu", "detail"] as const;
export type CouvertureIA = (typeof COUVERTURES_IA)[number];
export const CAPTURES_IA = ["billet", "carte", "message", "recu", "meme", "autre"] as const;
export type TypeCapture = (typeof CAPTURES_IA)[number];
export const USAGES_RAFALE = ["meilleure_seule", "sequence", "photomaton", "page_rafale"] as const;
export type UsageRafale = (typeof USAGES_RAFALE)[number];
export const TYPES_GROUPE = ["duo", "trio", "combo"] as const;
export type TypeGroupe = (typeof TYPES_GROUPE)[number];
export const TYPES_PROJET = ["solo", "couple", "bande"] as const;
export type TypeProjet = (typeof TYPES_PROJET)[number];

/** Des MESURES, jamais une identité (D29) : combien de visages, la hauteur du plus grand (fraction de la photo), un selfie ou non. */
export type VisagesIA = { nombre: number; plusGrand: number | null; selfie: boolean };
export type RoleProposeIA = { role: RoleIA; interet: number; raison: string; couverture?: CouvertureIA | null };
/** Le lieu NOMMÉ (« BMW Welt »). `statut` « sur » exige une `preuve` (panneau ou enseigne lisible, GPS qui confirme, ou depuis le 20/12,
 *  décision B de Mathias, « vue » : le lieu reconnu à l'image par la Lecture) ; sinon « a_verifier ». */
export const PREUVES_LIEU_IA = ["panneau", "gps", "vue"] as const;
export type LieuIA = { nom: string; confiance: number; source: "ia" | "gps"; statut: "sur" | "a_verifier"; preuve?: (typeof PREUVES_LIEU_IA)[number] };
export type CaptureIA = { type: TypeCapture; dit: string; utile: boolean };
export type PhotoIA = {
  visages?: VisagesIA; role?: RoleProposeIA; lieu?: LieuIA; capture?: CaptureIA;
  /* v2 seulement */
  sujet?: SujetIA; candidate?: CandidateIA; texte?: boolean; regard?: RegardIA; corrige?: CorrigeIA;
  /* v3 seulement */
  plan?: PlanIA; moment_journee?: MomentIA; ambiance?: AmbianceIA; personnes?: PersonnesIA;
  /* v4 seulement (un COMPTE de personnes, jamais une identité : D29) */
  personnes_nombre?: number; sujet_special?: SujetSpecialIA; force_image?: number; pose?: PoseIA; geste?: boolean; insolite?: boolean;
  /* v5 seulement : le regard complémentaire (« sans_visage » = lu, aucun visage) et le classement des couvertures */
  expression?: ExpressionIA; yeux_fermes?: YeuxFermesIA; point_accroche?: boolean; accroche?: string; regard_vers?: RegardVersIA;
  couverture_classee?: CouvertureClassee;
  /* v6 seulement : le motif (DA-19), une chaîne courte NORMALISÉE (`normaliserMotif`) ; jamais une personne */
  motif?: string;
  /* v7 seulement (consigne « v3-garder », 03/12) : chaque champ cite la règle qui le lit ; aucun n'est une identité (D29) */
  /** Lu par N2 (histoire) et IC-N14 (page 1 = départ ou arrivée, dernière page = retour), N8 (ne sort pas s'il est le seul de son rôle). */
  role_narratif?: RoleNarratifIA;
  /** Lu par la note image (doré +), CG-63 (contre-jour : en tirage), IC-N04 (l'intrus de lumière change de double). */
  lumiere?: LumiereIA;
  /** La photo montre d'abord des plantes ou des fleurs : N7 (S-010 ne frappe plus la flore), IC-N12 (le détail en satellite). */
  flore?: boolean;
  /** Personnes du PREMIER PLAN, visages visibles, passants exclus (un compte) : N5, N6 (bonus gens), CG-43 (couverture « les nôtres »), DA-11. */
  personnes_voyage?: number;
  /** Personnes du premier plan vues de dos (un compte) : N5, N6, « groupe entier », DA-11. */
  de_dos?: number;
  /** Hauteur du plus grand corps, fraction de la hauteur de la photo ; null = personne. REPLI de N5 et DA-11 (passant sous 8 %) quand
   *  aucun visage n'est mesuré (gens de dos, MediaPipe muet) ; un visage mesuré prime toujours. */
  taille_personne?: number | null;
  /** Lu par TI-03 (jamais la commune sur la nature) et TI-02 (le site connu doit être d'un type compatible). */
  type_endroit?: TypeEndroitIA;
  /** Lu par TI-08 (l'activité en titre, seulement si dite par le client ET vue) et GEO-05 (le chapitre d'activité). */
  activite?: ActiviteIA;
  /** Le NOM DE FICHIER d'une photo de la même planche qui montre la même vue : GEO-06 (la même vue chaque soir = la base). */
  meme_endroit_que?: string;
  /** Les boîtes à ne pas couper, 6 au plus : R-C1 (zone = leur union), R-C2 (pas de demi-objet au bord), R-C5 (rien posé dessus), N1. */
  garder?: GarderIA[];
  /** Les défauts vus, 6 au plus : R-C3 (enlevable : on l'enlève), R-C4 (non enlevable : plafond de taille), N3, N5. */
  defauts?: DefautIA[];
  /** Le recadrage proposé (boîte) et le défaut qu'il retire ; null = rien à retirer : R-C3 (premier candidat de `meilleurRecadrage`). */
  recadrage_propose?: RecadrageProposeIA | null;
  /** Les textes lisibles qui nomment un lieu et leur PORTÉE : TI-04 (seul « ici » fait un titre), TI-02 (lieu lu sur place d'abord). */
  textes_lieu?: TexteLieuIA[];
  /** 06/12 : le lieu que l'IA VOIT, confronté aux lieux connus proches du GPS donnés à la consigne (`consigneRegardLieu`) ; null = aucun
   *  lieu vu. Lu par CG-140 (avec GPS : le lieu connu que la vue confirme) et CG-141 (sans GPS : seule une vue sans ambiguïté). */
  lieu_vu?: LieuVuIA | null;
};
/* ── v7 (03/12, consigne « v3-garder ») : les listes FERMÉES ── */
export const ROLES_NARRATIFS_IA = ["depart", "arrivee", "trajet", "hebergement", "repas", "activite", "visite", "retour", "aucun"] as const;
export type RoleNarratifIA = (typeof ROLES_NARRATIFS_IA)[number];
export const LUMIERES_IA = ["douce", "doree", "dure", "contre_jour", "couvert", "nuit", "interieur"] as const;
export type LumiereIA = (typeof LUMIERES_IA)[number];
/** La liste de la DA des titres (§4), plus « autre » : sans elle, le modèle forcerait un type faux. */
export const TYPES_ENDROIT_IA = [
  "ville", "village", "port", "plage", "piscine_naturelle", "foret", "sentier", "montagne", "cascade", "jardin", "monument", "belvedere",
  "interieur", "restaurant", "hebergement", "avion", "aeroport", "route", "autre",
] as const;
export type TypeEndroitIA = (typeof TYPES_ENDROIT_IA)[number];
/** La liste de la DA des titres (§4), plus « aucune » (rien ne se lit : TI-08 n'écrit alors jamais d'activité). */
export const ACTIVITES_IA = ["randonnee", "baignade", "repas", "visite", "promenade", "trajet", "repos", "aucune"] as const;
export type ActiviteIA = (typeof ACTIVITES_IA)[number];
export const QUOI_GARDER_IA = ["sujet_principal", "personne", "animal", "texte", "monument", "objet"] as const;
export type QuoiGarderIA = (typeof QUOI_GARDER_IA)[number];
export const RANGS_GARDER_IA = ["principal", "secondaire"] as const;
export type RangGarderIA = (typeof RANGS_GARDER_IA)[number];
export const TYPES_DEFAUT_IA = [
  "bras_premier_plan", "doigt", "passant", "tete_coupee_bord", "poteau", "fil", "rambarde", "reflet_vitre", "bord_hublot", "soleil_eblouissant", "horizon_penche",
] as const;
export type TypeDefautIA = (typeof TYPES_DEFAUT_IA)[number];
/** TI-04 : le texte nomme l'endroit où l'on est, ce que l'image représente (azulejo, affiche, carte), ou un ailleurs. */
export const PORTEES_TEXTE_IA = ["ici", "represente", "ailleurs"] as const;
export type PorteeTexteIA = (typeof PORTEES_TEXTE_IA)[number];
/** Une boîte en FRACTIONS de la photo : [x, y, largeur, hauteur], origine en haut à gauche, x + l ≤ 1 et y + h ≤ 1, l et h > 0. */
export type BoiteIA = [number, number, number, number];
export type GarderIA = { quoi: QuoiGarderIA; boite: BoiteIA; rang: RangGarderIA };
export type DefautIA = { type: TypeDefautIA; boite: BoiteIA; enlevable: boolean };
export type RecadrageProposeIA = { boite: BoiteIA; raison: TypeDefautIA };
export type TexteLieuIA = { texte: string; portee: PorteeTexteIA };
/** 06/12 (CG-140, CG-141) : vue (l'endroit se reconnaît), panneau (seul un texte le nomme), les_deux. */
export const PREUVES_LIEU_VU_IA = ["vue", "panneau", "les_deux"] as const;
export type PreuveLieuVuIA = (typeof PREUVES_LIEU_VU_IA)[number];
export type LieuVuIA = { nom: string; parmi_candidats: boolean; preuve: PreuveLieuVuIA; confiance: number };
export const GARDER_MAX = 6;
export const DEFAUTS_MAX = 6;
export const TEXTES_LIEU_MAX = 4;
/** Le débord toléré d'une boîte (arrondi du modèle) avant refus ; dans la tolérance, la boîte est ramenée dans la photo. */
export const BOITE_TOLERANCE = 0.01;
/** Une boîte relue : 4 nombres finis, dans la photo à `BOITE_TOLERANCE` près (ramenée dedans), aire non nulle ; sinon null. */
export function boiteIA(v: unknown): BoiteIA | null {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  const [x, y, l, h] = v as number[];
  const t = BOITE_TOLERANCE;
  if (x < -t || y < -t || l <= 0 || h <= 0 || x + l > 1 + t || y + h > 1 + t) return null;
  const r = (n: number) => Math.round(n * 1e4) / 1e4;
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const b: BoiteIA = [r(x0), r(y0), r(Math.min(1, x + l) - x0), r(Math.min(1, y + h) - y0)];
  return b[2] > 0 && b[3] > 0 ? b : null;
}
/** Les champs v7 d'une photo, relus. Partagé par le validateur du fichier et la relecture des réponses (`lireLesPhotos.ts`) : une seule
 *  vérité. Une clé absente reste absente ; une valeur hors liste ou une boîte illisible rend une phrase (refus). */
export function lireChampsV7(x: Record<string, unknown>, ou: string): string | Partial<PhotoIA> {
  const p: Partial<PhotoIA> = {};
  const compte = (v: unknown) => Number.isInteger(v) && entre(v, 0, PERSONNES_NOMBRE_MAX);
  if (x.role_narratif !== undefined) { if (!dans(ROLES_NARRATIFS_IA, x.role_narratif)) return `${ou} : rôle narratif inconnu (${ROLES_NARRATIFS_IA.join(", ")}).`; p.role_narratif = x.role_narratif; }
  if (x.lumiere !== undefined) { if (!dans(LUMIERES_IA, x.lumiere)) return `${ou} : lumière inconnue (${LUMIERES_IA.join(", ")}).`; p.lumiere = x.lumiere; }
  if (x.flore !== undefined) { if (typeof x.flore !== "boolean") return `${ou} : « flore » est vrai ou faux.`; p.flore = x.flore; }
  if (x.personnes_voyage !== undefined) { if (!compte(x.personnes_voyage)) return `${ou} : « personnes_voyage » est un compte de 0 à ${PERSONNES_NOMBRE_MAX}, jamais une identité.`; p.personnes_voyage = x.personnes_voyage as number; }
  if (x.de_dos !== undefined) { if (!compte(x.de_dos)) return `${ou} : « de_dos » est un compte de 0 à ${PERSONNES_NOMBRE_MAX}.`; p.de_dos = x.de_dos as number; }
  if (x.taille_personne !== undefined) { if (!(x.taille_personne === null || (entre(x.taille_personne, 0, 1) && x.taille_personne > 0))) return `${ou} : « taille_personne » est une fraction de 0 à 1 (null sans personne).`; p.taille_personne = x.taille_personne as number | null; }
  if (x.type_endroit !== undefined) { if (!dans(TYPES_ENDROIT_IA, x.type_endroit)) return `${ou} : type d'endroit inconnu (${TYPES_ENDROIT_IA.join(", ")}).`; p.type_endroit = x.type_endroit; }
  if (x.activite !== undefined) { if (!dans(ACTIVITES_IA, x.activite)) return `${ou} : activité inconnue (${ACTIVITES_IA.join(", ")}).`; p.activite = x.activite; }
  if (x.meme_endroit_que !== undefined) { if (!texte(x.meme_endroit_que, NOM_FICHIER_MAX)) return `${ou} : « meme_endroit_que » est le nom de fichier d'une autre photo.`; p.meme_endroit_que = x.meme_endroit_que.trim(); }
  if (x.garder !== undefined) {
    if (!Array.isArray(x.garder) || x.garder.length > GARDER_MAX) return `${ou} : « garder » est une liste de ${GARDER_MAX} boîtes au plus.`;
    const l: GarderIA[] = [];
    for (const g of x.garder) {
      const b = estObjet(g) ? boiteIA(g.boite) : null;
      if (!estObjet(g) || clesEn(g, ["quoi", "boite", "rang"]) || !dans(QUOI_GARDER_IA, g.quoi) || !dans(RANGS_GARDER_IA, g.rang) || !b) return `${ou} : une boîte à garder = { quoi (${QUOI_GARDER_IA.join(", ")}), boite [x, y, l, h] en fractions, rang (${RANGS_GARDER_IA.join(", ")}) }.`;
      l.push({ quoi: g.quoi, boite: b, rang: g.rang });
    }
    p.garder = l;
  }
  if (x.defauts !== undefined) {
    if (!Array.isArray(x.defauts) || x.defauts.length > DEFAUTS_MAX) return `${ou} : « defauts » est une liste de ${DEFAUTS_MAX} défauts au plus.`;
    const l: DefautIA[] = [];
    for (const d of x.defauts) {
      const b = estObjet(d) ? boiteIA(d.boite) : null;
      if (!estObjet(d) || clesEn(d, ["type", "boite", "enlevable"]) || !dans(TYPES_DEFAUT_IA, d.type) || typeof d.enlevable !== "boolean" || !b) return `${ou} : un défaut = { type (${TYPES_DEFAUT_IA.join(", ")}), boite [x, y, l, h] en fractions, enlevable }.`;
      l.push({ type: d.type, boite: b, enlevable: d.enlevable });
    }
    p.defauts = l;
  }
  if (x.recadrage_propose !== undefined) {
    const r = x.recadrage_propose;
    if (r === null) p.recadrage_propose = null;
    else {
      const b = estObjet(r) ? boiteIA(r.boite) : null;
      if (!estObjet(r) || clesEn(r, ["boite", "raison"]) || !dans(TYPES_DEFAUT_IA, r.raison) || !b) return `${ou} : « recadrage_propose » = { boite [x, y, l, h] en fractions, raison (un type de défaut) } ou null.`;
      p.recadrage_propose = { boite: b, raison: r.raison };
    }
  }
  if (x.textes_lieu !== undefined) {
    if (!Array.isArray(x.textes_lieu) || x.textes_lieu.length > TEXTES_LIEU_MAX) return `${ou} : « textes_lieu » est une liste de ${TEXTES_LIEU_MAX} textes au plus.`;
    const l: TexteLieuIA[] = [];
    for (const t of x.textes_lieu) {
      if (!estObjet(t) || clesEn(t, ["texte", "portee"]) || !texte(t.texte, 120) || !dans(PORTEES_TEXTE_IA, t.portee)) return `${ou} : un texte de lieu = { texte (120 signes au plus), portee (${PORTEES_TEXTE_IA.join(", ")}) }.`;
      l.push({ texte: t.texte.trim(), portee: t.portee });
    }
    p.textes_lieu = l;
  }
  if (x.lieu_vu !== undefined) {
    const v = x.lieu_vu;
    if (v === null) p.lieu_vu = null;
    else {
      if (!estObjet(v) || clesEn(v, ["nom", "parmi_candidats", "preuve", "confiance"]) || !texte(v.nom, 120) || typeof v.parmi_candidats !== "boolean" || !dans(PREUVES_LIEU_VU_IA, v.preuve) || !entre(v.confiance, 0, 1))
        return `${ou} : « lieu_vu » = { nom (120 signes au plus), parmi_candidats, preuve (${PREUVES_LIEU_VU_IA.join(", ")}), confiance de 0 à 1 } ou null.`;
      p.lieu_vu = { nom: v.nom.trim(), parmi_candidats: v.parmi_candidats, preuve: v.preuve, confiance: v.confiance as number };
    }
  }
  return p;
}
/** Les clés v7 d'une photo (ordre du type). */
export const CLES_V7 = [
  "role_narratif", "lumiere", "flore", "personnes_voyage", "de_dos", "taille_personne", "type_endroit", "activite", "meme_endroit_que", "garder", "defauts",
  "recadrage_propose", "textes_lieu", "lieu_vu",
] as const;
/** Le motif tient en `MOTIF_MOTS_MAX` mots et `MOTIF_SIGNES_MAX` signes (consigne de la planche). */
export const MOTIF_MOTS_MAX = 4;
export const MOTIF_SIGNES_MAX = 40;
/**
 * Le motif NORMALISÉ (DA-19) : minuscules, sans ponctuation ni article de tête, espaces simples, `MOTIF_MOTS_MAX` mots au plus. Deux
 * lectures du même sujet (« Jardin japonais. », « le jardin  japonais ») donnent la même chaîne ; « aucun » et le vide donnent null.
 */
export function normaliserMotif(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const m = v.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}' -]+/gu, " ").replace(/\s+/g, " ").trim()
    .replace(/^(?:(?:le|la|les|un|une|des|du|de la)\s+|l')/u, "").trim();
  const l = m.split(" ").filter(Boolean).slice(0, MOTIF_MOTS_MAX);
  /* un motif coupé ne finit jamais sur un mot vide (« chapelle en bord de ») */
  while (l.length > 1 && /^(de|du|des|d'|en|au|aux|à|a|la|le|les|l'|et|sur|sous|dans|avec)$/u.test(l[l.length - 1])) l.pop();
  const mots = l.join(" ").slice(0, MOTIF_SIGNES_MAX).trim();
  return !mots || mots === "aucun" || mots === "rien" ? null : mots;
}
export const EXPRESSIONS_IA = ["rire", "sourire", "tendre", "neutre", "grimace_subie", "sans_visage"] as const;
export type ExpressionIA = (typeof EXPRESSIONS_IA)[number];
export const YEUX_FERMES_IA = ["oui", "non", "incertain", "sans_visage"] as const;
export type YeuxFermesIA = (typeof YEUX_FERMES_IA)[number];
export const REGARDS_VERS_IA = ["gauche", "droite", "face", "sans_visage"] as const;
export type RegardVersIA = (typeof REGARDS_VERS_IA)[number];
export const TYPES_CLASSEMENT_IA = ["lieu", "lieu_avec_personnes", "groupe", "portrait", "detail"] as const;
export type TypeClassementIA = (typeof TYPES_CLASSEMENT_IA)[number];
/** Le rang parmi les candidates couverture classées ENSEMBLE (1 = la meilleure), le type et une raison de 8 mots au plus. */
export type CouvertureClassee = { rang: number; type: TypeClassementIA; raison: string };
/** Le mot du point d'accroche : 5 mots au plus (consigne du banc). */
export const ACCROCHE_MOTS_MAX = 5;
/** Le nombre de candidates classées ensemble (une planche de 16, consigne du banc). */
export const CLASSEMENT_MAX = 16;
export const SUJETS_SPECIAUX_IA = ["aucun", "animal", "document"] as const;
export type SujetSpecialIA = (typeof SUJETS_SPECIAUX_IA)[number];
export const POSES_IA = ["pose", "spontane", "sans_personne"] as const;
export type PoseIA = (typeof POSES_IA)[number];
/** Le nombre de personnes : 0 à 6, 7 pour « sept et plus ». */
export const PERSONNES_NOMBRE_MAX = 7;
export type RafaleIA = { photos: string[]; garder: string[]; usage: UsageRafale; pourquoi: string };
export type GroupeIA = { type: TypeGroupe; photos: string[]; idee: string };
export type ComboCouleurs = { nom: string; couleurs: CouleursMagazine; raison: string; dansLesPhotos?: boolean };
export type ProjetIA = { type: TypeProjet; source: "client" | "comptage"; raison: string };

/* ── v2 (17/11) ── */
/** Ce que la photo montre, lu sur la planche de vignettes (jamais qui : D29). */
export const SUJETS_IA = ["personnes", "paysage", "lieu", "plat", "objet", "autre"] as const;
export type SujetIA = (typeof SUJETS_IA)[number];
/** Ce que la planche pressent pour la photo (au plus une sur quatre). */
export const CANDIDATES_IA = ["aucune", "couverture", "pleine", "double"] as const;
export type CandidateIA = (typeof CANDIDATES_IA)[number];
/** Ce que le regard fin a rendu, en mots comptés (bornes du schéma C). Une chaîne vide = rien à dire. */
export type RegardIA = { moment: string; idee: string; recadrage: string; plat: string };
export const MOMENT_MOTS_MAX = 6;
export const IDEE_REGARD_MOTS_MAX = 10;
export const RECADRAGE_MOTS_MAX = 10;
/** Les tags corrigés par l'atelier : ils priment sur la proposition, partout (filtres, vignette, mises en avant). */
export type CorrigeIA = { role?: RoleIA; sujet?: SujetIA };
/* ── v3 (18/11) ── */
export const PLANS_IA = ["large", "moyen", "serre"] as const;
export type PlanIA = (typeof PLANS_IA)[number];
export const MOMENTS_IA = ["matin", "jour", "dore", "nuit", "interieur"] as const;
export type MomentIA = (typeof MOMENTS_IA)[number];
export const AMBIANCES_IA = ["calme", "vivant", "festif", "intime", "grandiose"] as const;
export type AmbianceIA = (typeof AMBIANCES_IA)[number];
/** Combien de personnes on voit nettement, en mots (D29 : un compte, jamais une identité). */
export const PERSONNES_IA = ["0", "1", "2", "groupe"] as const;
export type PersonnesIA = (typeof PERSONNES_IA)[number];
export const TYPES_VOYAGE_IA = ["road_trip", "circuit", "sejour", "city_break", "croisiere", "randonnee", "evenement", "vie_quotidienne", "autre"] as const;
export const QUI_IA = ["solo", "couple", "famille", "bande"] as const;
export const TONS_IA = ["tendre", "joyeux", "contemplatif", "aventureux", "festif", "elegant"] as const;
export const PROFILS_IA = ["long_voyage_famille", "vacances_festives_jeunes", "couple", "evenement_un_jour", "annee_de_vie"] as const;
/** Le voyage (couche 7) : chapitres en NOMS DE FICHIER (les numéros de l'appel ne valent que pour lui). Aucune identité : `qui` est une sorte de groupe. */
export type ChapitreIA = { titre: string; sous_titre: string; debut: string; fin: string; photos: string[]; pourquoi: string };
export type VoyageIA = {
  qui: { type: (typeof QUI_IA)[number]; raison: string };
  ou: { pays: string; regions: string[]; lieux: string[] };
  type_voyage: (typeof TYPES_VOYAGE_IA)[number];
  duree_jours: number;
  chapitres: ChapitreIA[];
  ton: (typeof TONS_IA)[number];
  profil: (typeof PROFILS_IA)[number];
  style_conseille: string;
  doutes: string;
};
/** M-05 : le lieu de chaque chapitre et sa preuve (« panneau » = sûr, « reconnu » = à vérifier, « aucune » = le nom thématique reste),
 *  la sorte de chaque nom lu (une enseigne n'est jamais un lieu), le chapitre de chaque photo sans date (0 = incertain). */
export type LieuxIA = {
  chapitres: { numero: number; lieu: string; preuve: "panneau" | "reconnu" | "aucune"; detail: string }[];
  noms: { nom: string; sorte: "lieu" | "enseigne" | "autre" }[];
  sansDate: { photo: string; chapitre: number; raison: string }[];
  /** La photo repère (datée) que chaque photo sans date rejoint (S-133). */
  reperes: { photo: string; repere: string }[];
};

/** Qui a lu, combien ça a coûté (jetons × prix datés), quand. */
export type SourceLecture = { modeles: string[]; dollars: number; quand: string };

export type LectureIA = {
  format: typeof FORMAT_LECTURE_IA;
  version: VersionLectureIA;
  projet?: ProjetIA;
  photos: Readonly<Record<string, PhotoIA>>;
  rafales: RafaleIA[];
  groupes: GroupeIA[];
  couleurs?: ComboCouleurs[];
  /** v2 : la lecture faite par « Lire les photos ». */
  lecture?: SourceLecture;
  /** v3 : le voyage et les lieux. */
  voyage?: VoyageIA;
  lieux?: LieuxIA;
  /** v7, 16/12 (D40) : la lecture photo par photo. Présente, elle remplace les « floues » et les « rafales » mesurées. */
  fiches?: FichesLecture;
};
/** La Lecture du 16/12 telle qu'elle est gardée : par nom de fichier, avec le temps et le prix de chaque étage. */
export type TempsEtage = { etage: string; ms: number; appels: number; dollars: number };
export type FichesLecture = {
  version: 1; photos: Readonly<Record<string, import("../etapes/fichePhoto").FichePhoto>>;
  groupes: import("../etapes/reprises").GroupeReprise[]; recit: import("../etapes/ficheProjet").RecitProjet | null; temps: TempsEtage[];
};

export type LectureLectureIA = { ok: true; lecture: LectureIA } | { ok: false; phrase: string };

/* ─────────────────────────── la lecture du fichier ─────────────────────────── */

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const mots = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length;
const entre = (v: unknown, a: number, b: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b;
const texte = (v: unknown, max: number): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const dans = <T extends string>(l: readonly T[], v: unknown): v is T => typeof v === "string" && (l as readonly string[]).includes(v);
const clesEn = (o: Record<string, unknown>, admises: readonly string[]): string | undefined => Object.keys(o).find((k) => !admises.includes(k));
const HEX = /^#[0-9a-f]{6}$/;

/** Bornes du contrat (LECTURE-IA.md) : la raison d'un rôle en 8 mots, l'idée d'un groupe en 6 mots au plus. */
export const RAISON_MOTS_MAX = 8;
export const IDEE_MOTS_MAX = 6;

const CLES_PHOTO_V1 = ["visages", "role", "lieu", "capture"] as const;
const CLES_PHOTO_V2 = [...CLES_PHOTO_V1, "sujet", "candidate", "texte", "regard", "corrige"] as const;
const CLES_PHOTO_V3 = [...CLES_PHOTO_V2, "plan", "moment_journee", "ambiance", "personnes"] as const;
const CLES_PHOTO_V4 = [...CLES_PHOTO_V3, "personnes_nombre", "sujet_special", "force_image", "pose", "geste", "insolite"] as const;
const CLES_PHOTO_V5 = [...CLES_PHOTO_V4, "expression", "yeux_fermes", "point_accroche", "accroche", "regard_vers", "couverture_classee"] as const;
const CLES_PHOTO_V6 = [...CLES_PHOTO_V5, "motif"] as const;
const CLES_PHOTO_V7 = [...CLES_PHOTO_V6, ...CLES_V7] as const;
/** Un texte de mots comptés : vide permis, 120 signes au plus. */
const motsAuPlus = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= 120 && mots(v) <= max;

function lirePhoto(nom: string, x: unknown, version: VersionLectureIA): string | PhotoIA {
  const ou = `la photo « ${nom} »`;
  if (!estObjet(x)) return `${ou} doit être un objet.`;
  const admises: readonly string[] = version === VERSION_LECTURE_IA ? CLES_PHOTO_V1 : version === VERSION_LECTURE_IA_2 ? CLES_PHOTO_V2 : version === VERSION_LECTURE_IA_3 ? CLES_PHOTO_V3 : version === VERSION_LECTURE_IA_4 ? CLES_PHOTO_V4 : version === VERSION_LECTURE_IA_5 ? CLES_PHOTO_V5 : version === VERSION_LECTURE_IA_6 ? CLES_PHOTO_V6 : CLES_PHOTO_V7;
  const k = clesEn(x, admises);
  if (k) return `${ou} : le champ « ${k} » n'existe pas (${admises.join(", ")}). Aucune identité de personne n'est admise.`;
  const p: PhotoIA = {};
  if (x.visages !== undefined) {
    const v = x.visages;
    if (!estObjet(v) || clesEn(v, ["nombre", "plusGrand", "selfie"])) return `${ou} : « visages » = { nombre, plusGrand, selfie }, rien d'autre (on compte les visages, on ne les reconnaît pas).`;
    if (!Number.isInteger(v.nombre) || !entre(v.nombre, 0, 200)) return `${ou} : « visages.nombre » doit être un entier de 0 à 200.`;
    if (!(v.plusGrand === null || entre(v.plusGrand, 0, 1))) return `${ou} : « visages.plusGrand » est une fraction de 0 à 1 (ou null sans visage).`;
    if (typeof v.selfie !== "boolean") return `${ou} : « visages.selfie » est vrai ou faux.`;
    p.visages = { nombre: v.nombre as number, plusGrand: v.plusGrand as number | null, selfie: v.selfie };
  }
  if (x.role !== undefined) {
    const r = x.role;
    if (!estObjet(r) || clesEn(r, ["role", "interet", "raison", "couverture"])) return `${ou} : « role » = { role, interet, raison, couverture? }.`;
    if (!dans(ROLES_IA, r.role)) return `${ou} : rôle inconnu (${ROLES_IA.join(", ")}).`;
    if (!entre(r.interet, 0, 1)) return `${ou} : « interet » va de 0 à 1.`;
    if (!texte(r.raison, 120) || mots(r.raison) > RAISON_MOTS_MAX) return `${ou} : la raison du rôle tient en ${RAISON_MOTS_MAX} mots au plus.`;
    if (!(r.couverture === undefined || r.couverture === null || dans(COUVERTURES_IA, r.couverture))) return `${ou} : type de couverture inconnu (${COUVERTURES_IA.join(", ")}).`;
    p.role = { role: r.role, interet: r.interet, raison: r.raison.trim(), ...(r.couverture ? { couverture: r.couverture } : {}) };
  }
  if (x.lieu !== undefined) {
    const l = x.lieu;
    if (!estObjet(l) || clesEn(l, ["nom", "confiance", "source", "statut", "preuve"])) return `${ou} : « lieu » = { nom, confiance, source, statut, preuve? }.`;
    if (!texte(l.nom, 120)) return `${ou} : le nom du lieu est un texte de 120 signes au plus.`;
    if (!entre(l.confiance, 0, 1)) return `${ou} : la confiance du lieu va de 0 à 1.`;
    if (!dans(["ia", "gps"] as const, l.source)) return `${ou} : la source du lieu est « ia » ou « gps ».`;
    if (!dans(["sur", "a_verifier"] as const, l.statut)) return `${ou} : le statut du lieu est « sur » ou « a_verifier ».`;
    if (!(l.preuve === undefined || dans(PREUVES_LIEU_IA, l.preuve))) return `${ou} : la preuve du lieu est « panneau », « gps » ou « vue ».`;
    if (l.statut === "sur" && !l.preuve) return `${ou} : un lieu « sûr » dit sa preuve (un panneau lisible, le GPS qui confirme ou le lieu reconnu à l'image) ; sinon il est « à vérifier ».`;
    p.lieu = { nom: l.nom.trim(), confiance: l.confiance, source: l.source, statut: l.statut, ...(l.preuve ? { preuve: l.preuve } : {}) };
  }
  if (x.capture !== undefined) {
    const c = x.capture;
    if (!estObjet(c) || clesEn(c, ["type", "dit", "utile"])) return `${ou} : « capture » = { type, dit, utile }.`;
    if (!dans(CAPTURES_IA, c.type)) return `${ou} : type de capture inconnu (${CAPTURES_IA.join(", ")}).`;
    if (!texte(c.dit, 300)) return `${ou} : ce que dit la capture tient en 300 signes au plus.`;
    if (typeof c.utile !== "boolean") return `${ou} : « utile » est vrai ou faux.`;
    p.capture = { type: c.type, dit: c.dit.trim(), utile: c.utile };
  }
  if (version === VERSION_LECTURE_IA) return p;
  if (x.sujet !== undefined) {
    if (!dans(SUJETS_IA, x.sujet)) return `${ou} : sujet inconnu (${SUJETS_IA.join(", ")}).`;
    p.sujet = x.sujet;
  }
  if (x.candidate !== undefined) {
    if (!dans(CANDIDATES_IA, x.candidate)) return `${ou} : candidate inconnue (${CANDIDATES_IA.join(", ")}).`;
    p.candidate = x.candidate;
  }
  if (x.texte !== undefined) {
    if (typeof x.texte !== "boolean") return `${ou} : « texte » (un texte lisible en grand) est vrai ou faux.`;
    p.texte = x.texte;
  }
  if (x.regard !== undefined) {
    const r = x.regard;
    if (!estObjet(r) || clesEn(r, ["moment", "idee", "recadrage", "plat"])) return `${ou} : « regard » = { moment, idee, recadrage, plat }.`;
    if (!motsAuPlus(r.moment, MOMENT_MOTS_MAX)) return `${ou} : le moment tient en ${MOMENT_MOTS_MAX} mots au plus.`;
    if (!motsAuPlus(r.idee, IDEE_REGARD_MOTS_MAX)) return `${ou} : l'idée tient en ${IDEE_REGARD_MOTS_MAX} mots au plus.`;
    if (!motsAuPlus(r.recadrage, RECADRAGE_MOTS_MAX)) return `${ou} : le recadrage tient en ${RECADRAGE_MOTS_MAX} mots au plus.`;
    if (!(typeof r.plat === "string" && r.plat.length <= 80)) return `${ou} : le plat tient en 80 signes au plus.`;
    p.regard = { moment: r.moment.trim(), idee: r.idee.trim(), recadrage: r.recadrage.trim(), plat: r.plat.trim() };
  }
  if (x.corrige !== undefined) {
    const c = x.corrige;
    if (!estObjet(c) || clesEn(c, ["role", "sujet"]) || !Object.keys(c).length) return `${ou} : « corrige » = { role?, sujet? }, au moins l'un des deux.`;
    if (c.role !== undefined && !dans(ROLES_IA, c.role)) return `${ou} : rôle corrigé inconnu (${ROLES_IA.join(", ")}).`;
    if (c.sujet !== undefined && !dans(SUJETS_IA, c.sujet)) return `${ou} : sujet corrigé inconnu (${SUJETS_IA.join(", ")}).`;
    p.corrige = { ...(dans(ROLES_IA, c.role) ? { role: c.role } : {}), ...(dans(SUJETS_IA, c.sujet) ? { sujet: c.sujet } : {}) };
  }
  if (version !== VERSION_LECTURE_IA_3 && version !== VERSION_LECTURE_IA_4 && version !== VERSION_LECTURE_IA_5 && version !== VERSION_LECTURE_IA_6 && version !== VERSION_LECTURE_IA_7) return p;
  if (x.plan !== undefined) { if (!dans(PLANS_IA, x.plan)) return `${ou} : plan inconnu (${PLANS_IA.join(", ")}).`; p.plan = x.plan; }
  if (x.moment_journee !== undefined) { if (!dans(MOMENTS_IA, x.moment_journee)) return `${ou} : moment de la journée inconnu (${MOMENTS_IA.join(", ")}).`; p.moment_journee = x.moment_journee; }
  if (x.ambiance !== undefined) { if (!dans(AMBIANCES_IA, x.ambiance)) return `${ou} : ambiance inconnue (${AMBIANCES_IA.join(", ")}).`; p.ambiance = x.ambiance; }
  if (x.personnes !== undefined) { if (!dans(PERSONNES_IA, x.personnes)) return `${ou} : « personnes » est un compte en mots (${PERSONNES_IA.join(", ")}), jamais une identité.`; p.personnes = x.personnes; }
  if (version !== VERSION_LECTURE_IA_4 && version !== VERSION_LECTURE_IA_5 && version !== VERSION_LECTURE_IA_6 && version !== VERSION_LECTURE_IA_7) return p;
  if (x.personnes_nombre !== undefined) { if (!Number.isInteger(x.personnes_nombre) || !entre(x.personnes_nombre, 0, PERSONNES_NOMBRE_MAX)) return `${ou} : « personnes_nombre » est un compte de 0 à ${PERSONNES_NOMBRE_MAX}, jamais une identité.`; p.personnes_nombre = x.personnes_nombre as number; }
  if (x.sujet_special !== undefined) { if (!dans(SUJETS_SPECIAUX_IA, x.sujet_special)) return `${ou} : sujet spécial inconnu (${SUJETS_SPECIAUX_IA.join(", ")}).`; p.sujet_special = x.sujet_special; }
  if (x.force_image !== undefined) { if (!entre(x.force_image, 0, 1)) return `${ou} : « force_image » va de 0 à 1.`; p.force_image = x.force_image as number; }
  if (x.pose !== undefined) { if (!dans(POSES_IA, x.pose)) return `${ou} : « pose » inconnue (${POSES_IA.join(", ")}).`; p.pose = x.pose; }
  if (x.geste !== undefined) { if (typeof x.geste !== "boolean") return `${ou} : « geste » est vrai ou faux.`; p.geste = x.geste; }
  if (x.insolite !== undefined) { if (typeof x.insolite !== "boolean") return `${ou} : « insolite » est vrai ou faux.`; p.insolite = x.insolite; }
  if (version !== VERSION_LECTURE_IA_5 && version !== VERSION_LECTURE_IA_6 && version !== VERSION_LECTURE_IA_7) return p;
  if (x.expression !== undefined) { if (!dans(EXPRESSIONS_IA, x.expression)) return `${ou} : expression inconnue (${EXPRESSIONS_IA.join(", ")}).`; p.expression = x.expression; }
  if (x.yeux_fermes !== undefined) { if (!dans(YEUX_FERMES_IA, x.yeux_fermes)) return `${ou} : « yeux_fermes » inconnu (${YEUX_FERMES_IA.join(", ")}).`; p.yeux_fermes = x.yeux_fermes; }
  if (x.point_accroche !== undefined) { if (typeof x.point_accroche !== "boolean") return `${ou} : « point_accroche » est vrai ou faux.`; p.point_accroche = x.point_accroche; }
  if (x.accroche !== undefined) { if (!motsAuPlus(x.accroche, ACCROCHE_MOTS_MAX)) return `${ou} : l'accroche tient en ${ACCROCHE_MOTS_MAX} mots au plus.`; p.accroche = x.accroche.trim(); }
  if (x.regard_vers !== undefined) { if (!dans(REGARDS_VERS_IA, x.regard_vers)) return `${ou} : « regard_vers » inconnu (${REGARDS_VERS_IA.join(", ")}).`; p.regard_vers = x.regard_vers; }
  if (x.couverture_classee !== undefined) {
    const c = x.couverture_classee;
    if (!estObjet(c) || clesEn(c, ["rang", "type", "raison"]) || !Number.isInteger(c.rang) || !entre(c.rang, 1, CLASSEMENT_MAX) || !dans(TYPES_CLASSEMENT_IA, c.type) || !motsAuPlus(c.raison, RAISON_MOTS_MAX)) {
      return `${ou} : « couverture_classee » = { rang (1 à ${CLASSEMENT_MAX}), type (${TYPES_CLASSEMENT_IA.join(", ")}), raison de ${RAISON_MOTS_MAX} mots au plus }.`;
    }
    p.couverture_classee = { rang: c.rang as number, type: c.type, raison: (c.raison as string).trim() };
  }
  if (version !== VERSION_LECTURE_IA_6 && version !== VERSION_LECTURE_IA_7) return p;
  if (x.motif !== undefined) {
    const m = normaliserMotif(x.motif);
    if (typeof x.motif !== "string" || x.motif.length > 120 || !m) return `${ou} : le motif est un nom court de ${MOTIF_MOTS_MAX} mots au plus (« jardin japonais »), jamais une personne.`;
    p.motif = m;
  }
  if (version !== VERSION_LECTURE_IA_7) return p;
  const v7 = lireChampsV7(x, ou);
  if (typeof v7 === "string") return v7;
  if (v7.meme_endroit_que !== undefined && nomComparable(v7.meme_endroit_que) === nomComparable(nom)) return `${ou} : « meme_endroit_que » désigne une AUTRE photo.`;
  return { ...p, ...v7 };
}

const courte = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** Le voyage (v3) : chaque champ dans son énumération ou ses bornes ; aucune identité (`qui` est une sorte de groupe). */
function lireVoyage(v: unknown): string | VoyageIA {
  const ou = "Le voyage";
  if (!estObjet(v) || clesEn(v, ["qui", "ou", "type_voyage", "duree_jours", "chapitres", "ton", "profil", "style_conseille", "doutes"])) return `${ou} = { qui, ou, type_voyage, duree_jours, chapitres, ton, profil, style_conseille, doutes }.`;
  const q = v.qui, o = v.ou;
  if (!estObjet(q) || clesEn(q, ["type", "raison"]) || !dans(QUI_IA, q.type) || !courte(q.raison, 300)) return `${ou} : « qui » = { type : ${QUI_IA.join(", ")} ; raison } (on compte, on ne nomme personne).`;
  if (!estObjet(o) || clesEn(o, ["pays", "regions", "lieux"]) || !courte(o.pays, 80) || !Array.isArray(o.regions) || !Array.isArray(o.lieux)
    || o.regions.length > 30 || o.lieux.length > 60 || ![...o.regions, ...o.lieux].every((x) => courte(x, 120))) return `${ou} : « ou » = { pays, regions, lieux } (des noms lus, courts).`;
  if (!dans(TYPES_VOYAGE_IA, v.type_voyage)) return `${ou} : type inconnu (${TYPES_VOYAGE_IA.join(", ")}).`;
  if (!Number.isInteger(v.duree_jours) || !entre(v.duree_jours, 0, 10000)) return `${ou} : la durée est un nombre de jours.`;
  if (!dans(TONS_IA, v.ton)) return `${ou} : ton inconnu (${TONS_IA.join(", ")}).`;
  if (!dans(PROFILS_IA, v.profil)) return `${ou} : profil inconnu (${PROFILS_IA.join(", ")}).`;
  if (!courte(v.style_conseille, 300) || !courte(v.doutes, 400)) return `${ou} : le style et les doutes sont des phrases courtes.`;
  if (!Array.isArray(v.chapitres) || v.chapitres.length > 20) return `${ou} : 20 chapitres au plus.`;
  const chapitres: ChapitreIA[] = [];
  const vus = new Set<string>();
  for (const [i, c] of v.chapitres.entries()) {
    if (!estObjet(c) || clesEn(c, ["titre", "sous_titre", "debut", "fin", "photos", "pourquoi"])) return `${ou} : le chapitre ${i + 1} = { titre, sous_titre, debut, fin, photos, pourquoi }.`;
    if (!texte(c.titre, 80) || !courte(c.sous_titre, 120) || !courte(c.pourquoi, 300)) return `${ou} : le chapitre ${i + 1} a un titre court.`;
    if (!(c.debut === "" || (typeof c.debut === "string" && JOUR.test(c.debut))) || !(c.fin === "" || (typeof c.fin === "string" && JOUR.test(c.fin)))) return `${ou} : le chapitre ${i + 1} a des dates AAAA-MM-JJ.`;
    const ph = Array.isArray(c.photos) ? c.photos : null;
    if (!ph || ph.length > PHOTOS_MAX_LECTURE_IA || !ph.every((n) => texte(n, NOM_FICHIER_MAX))) return `${ou} : le chapitre ${i + 1} liste ses photos par nom de fichier.`;
    for (const n of ph as string[]) { const k = nomComparable(n); if (vus.has(k)) return `${ou} : « ${n} » est dans deux chapitres.`; vus.add(k); }
    chapitres.push({ titre: c.titre.trim(), sous_titre: (c.sous_titre as string).trim(), debut: c.debut as string, fin: c.fin as string, photos: (ph as string[]).map((n) => n.trim()), pourquoi: (c.pourquoi as string).trim() });
  }
  return {
    qui: { type: q.type, raison: (q.raison as string).trim() }, ou: { pays: (o.pays as string).trim(), regions: (o.regions as string[]).map((x) => x.trim()), lieux: (o.lieux as string[]).map((x) => x.trim()) },
    type_voyage: v.type_voyage, duree_jours: v.duree_jours as number, chapitres, ton: v.ton, profil: v.profil, style_conseille: (v.style_conseille as string).trim(), doutes: (v.doutes as string).trim(),
  };
}

/** Les lieux par chapitre (v3, M-05). */
function lireLieux(v: unknown): string | LieuxIA {
  const ou = "Les lieux";
  if (!estObjet(v) || clesEn(v, ["chapitres", "noms", "sansDate", "reperes"])) return `${ou} = { chapitres, noms, sansDate, reperes }.`;
  if (!Array.isArray(v.chapitres) || !Array.isArray(v.noms) || !Array.isArray(v.sansDate) || !Array.isArray(v.reperes)) return `${ou} : quatre listes.`;
  if (v.chapitres.length > 20 || v.noms.length > 200 || v.sansDate.length > PHOTOS_MAX_LECTURE_IA || v.reperes.length > PHOTOS_MAX_LECTURE_IA) return `${ou} : listes trop longues.`;
  const chapitres: LieuxIA["chapitres"] = [];
  for (const c of v.chapitres) {
    if (!estObjet(c) || clesEn(c, ["numero", "lieu", "preuve", "detail"]) || !Number.isInteger(c.numero) || !entre(c.numero, 1, 20) || !courte(c.lieu, 120) || !dans(["panneau", "reconnu", "aucune"] as const, c.preuve) || !courte(c.detail, 200)) {
      return `${ou} : un chapitre = { numero, lieu, preuve : panneau, reconnu ou aucune, detail }.`;
    }
    if (c.preuve !== "aucune" && !(c.lieu as string).trim()) return `${ou} : un lieu prouvé a un nom.`;
    chapitres.push({ numero: c.numero as number, lieu: (c.lieu as string).trim(), preuve: c.preuve, detail: (c.detail as string).trim() });
  }
  const noms: LieuxIA["noms"] = [];
  for (const n of v.noms) {
    if (!estObjet(n) || clesEn(n, ["nom", "sorte"]) || !texte(n.nom, 120) || !dans(["lieu", "enseigne", "autre"] as const, n.sorte)) return `${ou} : un nom lu = { nom, sorte : lieu, enseigne ou autre }.`;
    noms.push({ nom: n.nom.trim(), sorte: n.sorte });
  }
  const sansDate: LieuxIA["sansDate"] = [];
  for (const s of v.sansDate) {
    if (!estObjet(s) || clesEn(s, ["photo", "chapitre", "raison"]) || !texte(s.photo, NOM_FICHIER_MAX) || !Number.isInteger(s.chapitre) || !entre(s.chapitre, 0, 20) || !courte(s.raison, 200)) return `${ou} : une photo sans date = { photo, chapitre (0 = incertain), raison }.`;
    sansDate.push({ photo: s.photo.trim(), chapitre: s.chapitre as number, raison: (s.raison as string).trim() });
  }
  const reperes: LieuxIA["reperes"] = [];
  for (const r of v.reperes) {
    if (!estObjet(r) || clesEn(r, ["photo", "repere"]) || !texte(r.photo, NOM_FICHIER_MAX) || !texte(r.repere, NOM_FICHIER_MAX)) return `${ou} : un repère = { photo, repere }.`;
    reperes.push({ photo: r.photo.trim(), repere: r.repere.trim() });
  }
  return { chapitres, noms, sansDate, reperes };
}

function listeNoms(v: unknown, min: number, max: number): string[] | null {
  if (!Array.isArray(v) || v.length < min || v.length > max) return null;
  const l = v.map((x) => (typeof x === "string" ? x.trim() : ""));
  if (l.some((x) => !x || x.length > NOM_FICHIER_MAX)) return null;
  if (new Set(l.map(nomComparable)).size !== l.length) return null;
  return l;
}

/** Lit une lecture IA (le texte JSON, ou l'objet déjà lu). Un refus rend UNE phrase, jamais une exception. */
export function lireLectureIA(entree: unknown): LectureLectureIA {
  const refus = (phrase: string): LectureLectureIA => ({ ok: false, phrase });
  let x = entree;
  if (typeof entree === "string") {
    if (entree.length > TAILLE_MAX_LECTURE_IA) return refus("Cette lecture est trop grosse.");
    try { x = JSON.parse(entree) as unknown; } catch { return refus("Ce fichier n'est pas du JSON lisible."); }
  }
  if (!estObjet(x)) return refus("Ce fichier n'est pas une lecture : il faut un objet JSON.");
  if (x.format !== FORMAT_LECTURE_IA) return refus(`Ce JSON n'est pas une lecture IA Bellajour : le champ « format » doit valoir « ${FORMAT_LECTURE_IA} ».`);
  if (x.version !== VERSION_LECTURE_IA && x.version !== VERSION_LECTURE_IA_2 && x.version !== VERSION_LECTURE_IA_3 && x.version !== VERSION_LECTURE_IA_4 && x.version !== VERSION_LECTURE_IA_5 && x.version !== VERSION_LECTURE_IA_6 && x.version !== VERSION_LECTURE_IA_7) return refus(`Version ${typeof x.version === "number" || typeof x.version === "string" ? String(x.version) : "absente"} inconnue : seules les versions 1 à 7 se chargent.`);
  const version: VersionLectureIA = x.version;
  const racine = ["format", "version", "projet", "photos", "rafales", "groupes", "couleurs", ...(version !== VERSION_LECTURE_IA ? ["lecture"] : []), ...(version === VERSION_LECTURE_IA_3 || version === VERSION_LECTURE_IA_4 || version === VERSION_LECTURE_IA_5 || version === VERSION_LECTURE_IA_6 || version === VERSION_LECTURE_IA_7 ? ["voyage", "lieux"] : []), ...(version === VERSION_LECTURE_IA_7 ? ["fiches"] : [])];
  const k = clesEn(x, racine);
  if (k) return refus(`Le champ « ${k} » n'existe pas dans une lecture (${racine.join(", ")}).`);

  let projet: ProjetIA | undefined;
  if (x.projet !== undefined) {
    const p = x.projet;
    if (!estObjet(p) || clesEn(p, ["type", "source", "raison"]) || !dans(TYPES_PROJET, p.type) || !dans(["client", "comptage"] as const, p.source) || !texte(p.raison, 160)) {
      return refus("« projet » = { type : solo, couple ou bande ; source : client ou comptage ; raison } (jamais une reconnaissance de visages).");
    }
    projet = { type: p.type, source: p.source, raison: p.raison.trim() };
  }

  if (!estObjet(x.photos)) return refus("Il manque la table « photos » : chaque nom de fichier d'origine y porte ce que la machine a vu.");
  const noms = Object.keys(x.photos);
  if (noms.length > PHOTOS_MAX_LECTURE_IA) return refus("Trop de photos dans cette lecture.");
  const photos: Record<string, PhotoIA> = {};
  const vus = new Map<string, string>();
  for (const nom of noms) {
    if (!nom.trim() || nom.length > NOM_FICHIER_MAX) return refus(`Un nom de fichier de « photos » est vide ou trop long (${NOM_FICHIER_MAX} signes au plus).`);
    const c = nomComparable(nom);
    if (vus.has(c)) return refus(`« ${vus.get(c)} » et « ${nom} » sont le même nom de fichier : une seule entrée par photo.`);
    vus.set(c, nom);
    const p = lirePhoto(nom, x.photos[nom], version);
    if (typeof p === "string") return refus(`${p.charAt(0).toUpperCase()}${p.slice(1)}`);
    photos[nom.trim()] = p;
  }

  let fiches: FichesLecture | undefined;
  if (x.fiches !== undefined) {
    const f = x.fiches;
    if (!estObjet(f) || f.version !== 1 || !estObjet(f.photos) || !Array.isArray(f.groupes) || !Array.isArray(f.temps) || !Object.values(f.photos).every((p) => estObjet(p) && typeof p.sujet === "string" && typeof p.flou === "string" && typeof p.interet === "number" && Array.isArray(p.sujet_boite))) return refus("« fiches » n'est pas une lecture photo par photo.");
    fiches = f as unknown as FichesLecture;
  }
  if (!Array.isArray(x.rafales)) return refus("Il manque la liste « rafales » (vide s'il n'y en a pas).");
  const rafales: RafaleIA[] = [];
  const enRafale = new Set<string>();
  for (const [i, r] of x.rafales.entries()) {
    const ou = `La rafale ${i + 1}`;
    if (!estObjet(r) || clesEn(r, ["photos", "garder", "usage", "pourquoi"])) return refus(`${ou} = { photos, garder, usage, pourquoi }.`);
    const ph = listeNoms(r.photos, 2, 60);
    if (!ph) return refus(`${ou} : de 2 à 60 noms de fichier, sans doublon.`);
    const ga = listeNoms(r.garder, 1, 60);
    const dedans = new Set(ph.map(nomComparable));
    if (!ga || ga.some((n) => !dedans.has(nomComparable(n)))) return refus(`${ou} : « garder » nomme au moins une photo, toutes prises dans la rafale.`);
    if (!dans(USAGES_RAFALE, r.usage)) return refus(`${ou} : usage inconnu (${USAGES_RAFALE.join(", ")}).`);
    if (!texte(r.pourquoi, 300)) return refus(`${ou} : « pourquoi » tient en 300 signes au plus.`);
    for (const n of ph) { const c = nomComparable(n); if (enRafale.has(c)) return refus(`« ${n} » est dans deux rafales : une photo n'est que dans une.`); enRafale.add(c); }
    rafales.push({ photos: ph, garder: ga, usage: r.usage, pourquoi: r.pourquoi.trim() });
  }

  if (!Array.isArray(x.groupes)) return refus("Il manque la liste « groupes » (vide s'il n'y en a pas).");
  const groupes: GroupeIA[] = [];
  const enGroupe = new Set<string>();
  for (const [i, g] of x.groupes.entries()) {
    const ou = `Le groupe ${i + 1}`;
    if (!estObjet(g) || clesEn(g, ["type", "photos", "idee"])) return refus(`${ou} = { type, photos, idee }.`);
    const ph = listeNoms(g.photos, 2, 12);
    if (!ph) return refus(`${ou} : de 2 à 12 noms de fichier (une double), sans doublon.`);
    const attendu: TypeGroupe = ph.length === 2 ? "duo" : ph.length === 3 ? "trio" : "combo";
    if (g.type !== attendu) return refus(`${ou} : ${ph.length} photos font un ${attendu}, pas « ${String(g.type)} ».`);
    if (!texte(g.idee, 60) || mots(g.idee) > IDEE_MOTS_MAX) return refus(`${ou} : l'idée tient en ${IDEE_MOTS_MAX} mots au plus.`);
    for (const n of ph) { const c = nomComparable(n); if (enGroupe.has(c)) return refus(`« ${n} » est dans deux groupes : une photo n'est que dans un.`); enGroupe.add(c); }
    groupes.push({ type: attendu, photos: ph, idee: g.idee.trim() });
  }

  let couleurs: ComboCouleurs[] | undefined;
  if (x.couleurs !== undefined) {
    if (!Array.isArray(x.couleurs) || x.couleurs.length > 12) return refus("« couleurs » est une liste de 12 combos au plus.");
    couleurs = [];
    for (const [i, c] of x.couleurs.entries()) {
      const ou = `Le combo de couleurs ${i + 1}`;
      if (!estObjet(c) || clesEn(c, ["nom", "couleurs", "raison", "dansLesPhotos"])) return refus(`${ou} = { nom, couleurs, raison, dansLesPhotos? }.`);
      if (!texte(c.nom, 60) || !texte(c.raison, 160)) return refus(`${ou} : un nom (60 signes) et une raison (160 signes).`);
      const cc = c.couleurs;
      if (!estObjet(cc) || Object.keys(cc).length !== ROLES_COULEUR.length || !ROLES_COULEUR.every((r) => typeof cc[r] === "string" && HEX.test(cc[r] as string))) {
        return refus(`${ou} : six couleurs #rrggbb en minuscules (${ROLES_COULEUR.join(", ")}).`);
      }
      if (!(c.dansLesPhotos === undefined || typeof c.dansLesPhotos === "boolean")) return refus(`${ou} : « dansLesPhotos » est vrai ou faux.`);
      couleurs.push({ nom: c.nom.trim(), couleurs: Object.fromEntries(ROLES_COULEUR.map((r) => [r, cc[r] as string])) as CouleursMagazine, raison: c.raison.trim(), ...(typeof c.dansLesPhotos === "boolean" ? { dansLesPhotos: c.dansLesPhotos } : {}) });
    }
  }

  let lecture: SourceLecture | undefined;
  if (x.lecture !== undefined) {
    const s = x.lecture;
    if (!estObjet(s) || clesEn(s, ["modeles", "dollars", "quand"])) return refus("« lecture » = { modeles, dollars, quand }.");
    const ms = s.modeles;
    if (!Array.isArray(ms) || ms.length > 8 || !ms.every((m) => texte(m, 60))) return refus("« lecture.modeles » est une liste de noms de modèles (8 au plus).");
    if (!entre(s.dollars, 0, 10000)) return refus("« lecture.dollars » est un coût en dollars, positif.");
    if (typeof s.quand !== "string" || s.quand.length > 40 || !Number.isFinite(Date.parse(s.quand))) return refus("« lecture.quand » est une date ISO.");
    lecture = { modeles: ms.map((m) => String(m).trim()), dollars: s.dollars, quand: s.quand };
  }

  let voyage: VoyageIA | undefined;
  if (x.voyage !== undefined) { const v = lireVoyage(x.voyage); if (typeof v === "string") return refus(v); voyage = v; }
  let lieux: LieuxIA | undefined;
  if (x.lieux !== undefined) { const v = lireLieux(x.lieux); if (typeof v === "string") return refus(v); lieux = v; }

  return { ok: true, lecture: { format: FORMAT_LECTURE_IA, version, ...(projet ? { projet } : {}), photos, rafales, groupes, ...(couleurs ? { couleurs } : {}), ...(lecture ? { lecture } : {}), ...(voyage ? { voyage } : {}), ...(lieux ? { lieux } : {}), ...(fiches ? { fiches } : {}) } };
}

/** Le fichier est-il une lecture IA (et pas un premier jet) ? Juste le marqueur : le bouton « Premier jet » aiguille ainsi. */
export const estLectureIA = (x: unknown): boolean => estObjet(x) && x.format === FORMAT_LECTURE_IA;

/* ─────────────────────────── le lien avec les photos importées ─────────────────────────── */

export type RafaleReliee = { photos: string[]; garder: string[]; usage: UsageRafale; pourquoi: string };
export type GroupeRelie = { cle: string; type: TypeGroupe; photos: string[]; idee: string };

/** La lecture reliée aux photos du catalogue : tout est en identifiants de l'éditeur. */
export type LectureIAReliee = {
  source: LectureIA;
  photos: ReadonlyMap<string, PhotoIA>;
  rafales: RafaleReliee[];
  groupes: GroupeRelie[];
  /** Les noms du fichier qu'aucune photo importée ne porte (listés, jamais bloquants). */
  manquantes: string[];
  /** Combien de noms du fichier ont trouvé leur photo, sur combien. */
  reliees: number;
  total: number;
};

/** Relie la lecture aux photos par leur NOM DE FICHIER (casse, dossier, espaces ignorés) ; la première du catalogue gagne. */
export function relierLectureIA(l: LectureIA, catalogue: ReadonlyMap<string, { nom: string }>): LectureIAReliee {
  const parNom = photosParNom(catalogue);
  const tous = new Map<string, string>();
  const noter = (n: string) => { const k = nomComparable(n); if (!tous.has(k)) tous.set(k, n); };
  Object.keys(l.photos).forEach(noter);
  for (const r of l.rafales) r.photos.forEach(noter);
  for (const g of l.groupes) g.photos.forEach(noter);
  const id = (n: string): string | undefined => parNom.get(nomComparable(n));
  const photos = new Map<string, PhotoIA>();
  for (const [n, p] of Object.entries(l.photos)) { const i = id(n); if (i && !photos.has(i)) photos.set(i, photoCorrigee(p)); }
  const rafales: RafaleReliee[] = [];
  for (const r of l.rafales) {
    const ph = [...new Set(r.photos.map(id).filter((x): x is string => !!x))];
    if (ph.length < 2) continue;
    const ga = [...new Set(r.garder.map(id).filter((x): x is string => !!x))];
    rafales.push({ photos: ph, garder: ga, usage: r.usage, pourquoi: r.pourquoi });
  }
  const groupes: GroupeRelie[] = [];
  l.groupes.forEach((g, i) => {
    const ph = [...new Set(g.photos.map(id).filter((x): x is string => !!x))];
    if (ph.length < 2) return;
    groupes.push({ cle: `g${String(i).padStart(4, "0")}`, type: ph.length === 2 ? "duo" : ph.length === 3 ? "trio" : "combo", photos: ph, idee: g.idee });
  });
  const manquantes = [...tous.entries()].filter(([k]) => !parNom.has(k)).map(([, n]) => n);
  return { source: l, photos, rafales, groupes, manquantes, reliees: tous.size - manquantes.length, total: tous.size };
}

/* ─────────────────────────── ce que l'écran en tire ─────────────────────────── */

/**
 * R194 (17/11) : la photo telle que l'écran la lit : un tag corrigé par l'atelier PRIME sur la proposition (rôle, sujet), partout.
 * Corrigée « à écarter », elle perd sa candidature à la couverture. Sans correction, la même photo (même objet).
 */
export function photoCorrigee(p: PhotoIA): PhotoIA {
  const c = p.corrige;
  if (!c) return p;
  const x: PhotoIA = { ...p };
  if (c.sujet) x.sujet = c.sujet;
  if (c.role) {
    const base: RoleProposeIA = p.role ?? { role: c.role, interet: 0, raison: "corrigé par l'atelier" };
    const { couverture, ...sans } = base;
    x.role = { ...sans, role: c.role, ...(couverture && c.role !== "a_ecarter" ? { couverture } : {}) };
  }
  return x;
}

/** R147 : le lieu nommé qu'on propose EN PREMIER dans les textes : seulement s'il est SÛR (preuve) et assez confiant. Sinon null. */
export function lieuSur(p: PhotoIA | undefined): string | null {
  const l = p?.lieu;
  return l && l.statut === "sur" && l.confiance >= REGLAGES.lieu_ia_confiance.valeur ? l.nom : null;
}

/** Les mises en avant (R143) : couverture (rôle ou candidate), pleine page, double. Rien d'autre n'a de repère sur la vignette.
 *  Une photo peut en avoir deux (une double candidate à la couverture « paysage ») : la couverture d'abord. */
export type MiseEnAvant = "couverture" | "pleine" | "double";
export function misesEnAvant(p: PhotoIA | undefined): MiseEnAvant[] {
  const r = p?.role;
  if (!r) return [];
  const l: MiseEnAvant[] = [];
  if (r.role === "couverture" || r.couverture) l.push("couverture");
  if (r.role === "pleine" || r.role === "double") l.push(r.role);
  return l;
}

/** Les tags de la lecture IA, filtrables comme ceux de la lecture locale (R143 à R147). */
export type TagIA = "ia_couverture" | "ia_pleine" | "ia_double" | "ia_ecarter" | "ia_groupe" | "ia_garder"
  | "ia_billet" | "ia_carte" | "ia_message" | "ia_recu" | "ia_meme" | "ia_capture" | "ia_inutile" | "ia_lieu" | "ia_lieu_a_verifier"
  /* 17/11 (R193) : le rôle et le sujet lus par « Lire les photos » */
  | "ia_heros" | "ia_satellite" | "ia_detail" | "ia_vue_ensemble"
  | "ia_personnes" | "ia_paysage" | "ia_sujet_lieu" | "ia_plat" | "ia_objet";
export const TAGS_IA: readonly TagIA[] = ["ia_couverture", "ia_pleine", "ia_double", "ia_groupe", "ia_garder", "ia_ecarter",
  "ia_heros", "ia_satellite", "ia_detail", "ia_vue_ensemble", "ia_personnes", "ia_paysage", "ia_sujet_lieu", "ia_plat", "ia_objet",
  "ia_billet", "ia_carte", "ia_message", "ia_recu", "ia_meme", "ia_capture", "ia_inutile", "ia_lieu", "ia_lieu_a_verifier"];
export const MOT_TAG_IA: Readonly<Record<TagIA, { mot: string; regle: string }>> = {
  ia_couverture: { mot: "Couverture", regle: "R143" },
  ia_pleine: { mot: "Pleine page", regle: "R143" },
  ia_double: { mot: "Double page", regle: "R143" },
  ia_ecarter: { mot: "À écarter", regle: "R143" },
  ia_groupe: { mot: "En groupe", regle: "R144" },
  ia_garder: { mot: "Rafale : à garder", regle: "R145" },
  ia_billet: { mot: "Billet", regle: "R146" },
  ia_carte: { mot: "Carte", regle: "R146" },
  ia_message: { mot: "Message", regle: "R146" },
  ia_recu: { mot: "Reçu", regle: "R146" },
  ia_meme: { mot: "Mème", regle: "R146" },
  ia_capture: { mot: "Capture", regle: "R146" },
  ia_inutile: { mot: "Capture inutile", regle: "R146" },
  ia_lieu: { mot: "Lieu nommé", regle: "R147" },
  ia_lieu_a_verifier: { mot: "Lieu à vérifier", regle: "R147" },
  ia_heros: { mot: "Principale", regle: "R193" },
  ia_satellite: { mot: "Accompagnement", regle: "R193" },
  ia_detail: { mot: "Détail", regle: "R193" },
  ia_vue_ensemble: { mot: "Vue d'ensemble", regle: "R193" },
  ia_personnes: { mot: "Personnes", regle: "R193" },
  ia_paysage: { mot: "Paysage", regle: "R193" },
  ia_sujet_lieu: { mot: "Lieu", regle: "R193" },
  ia_plat: { mot: "Plat", regle: "R193" },
  ia_objet: { mot: "Objet", regle: "R193" },
};
/** Le mot d'un sujet, sur la vignette et dans le petit choix qui le corrige. */
export const MOT_SUJET: Readonly<Record<SujetIA, string>> = { personnes: "Personnes", paysage: "Paysage", lieu: "Lieu", plat: "Plat", objet: "Objet", autre: "Autre" };
/** Les rôles que lit la planche (et que l'atelier corrige) : les autres (couverture, pleine, double) sont des mises en avant. */
export const ROLES_PLANCHE = ["heros", "satellite", "detail", "vue_ensemble", "a_ecarter"] as const;
export type RolePlanche = (typeof ROLES_PLANCHE)[number];
export const estRolePlanche = (r: unknown): r is RolePlanche => dans(ROLES_PLANCHE, r);
const TAG_SUJET: Readonly<Record<Exclude<SujetIA, "autre">, TagIA>> = { personnes: "ia_personnes", paysage: "ia_paysage", lieu: "ia_sujet_lieu", plat: "ia_plat", objet: "ia_objet" };
export const estTagIA = (t: string): t is TagIA => (TAGS_IA as readonly string[]).includes(t);
/** Le mot d'une capture lue (« Billet », « Carte »…) : ce que la capture raconte, sur la vignette. */
export const MOT_CAPTURE: Readonly<Record<TypeCapture, string>> = { billet: "Billet", carte: "Carte", message: "Message", recu: "Reçu", meme: "Mème", autre: "Capture" };
export const MOT_ROLE: Readonly<Record<RoleIA, string>> = {
  couverture: "Couverture", pleine: "Pleine page", double: "Double page", heros: "Principale", satellite: "Accompagnement", detail: "Détail", vue_ensemble: "Vue d'ensemble", a_ecarter: "À écarter",
};
export const MOT_USAGE: Readonly<Record<UsageRafale, string>> = { meilleure_seule: "la meilleure seule", sequence: "une séquence", photomaton: "un photomaton", page_rafale: "une page rafale" };

let memoTags: { r: LectureIAReliee; t: ReadonlyMap<string, TagIA[]> } | null = null;
export function tagsIA(r: LectureIAReliee | null): ReadonlyMap<string, TagIA[]> {
  if (!r) return new Map();
  if (memoTags && memoTags.r === r) return memoTags.t;
  const t = new Map<string, TagIA[]>();
  const ajouter = (id: string, x: TagIA) => { const l = t.get(id); if (!l) t.set(id, [x]); else if (!l.includes(x)) l.push(x); };
  for (const [id, p] of r.photos) {
    for (const m of misesEnAvant(p)) ajouter(id, `ia_${m}`);
    if (p.role?.role === "a_ecarter") ajouter(id, "ia_ecarter");
    const ro = p.role?.role;
    if (ro === "heros" || ro === "satellite" || ro === "detail" || ro === "vue_ensemble") ajouter(id, `ia_${ro}`);
    if (p.sujet && p.sujet !== "autre") ajouter(id, TAG_SUJET[p.sujet]);

    if (p.capture) { ajouter(id, p.capture.type === "autre" ? "ia_capture" : `ia_${p.capture.type}`); if (!p.capture.utile) ajouter(id, "ia_inutile"); }
    if (p.lieu) ajouter(id, lieuSur(p) ? "ia_lieu" : "ia_lieu_a_verifier");
  }
  for (const g of r.groupes) for (const id of g.photos) ajouter(id, "ia_groupe");
  for (const ra of r.rafales) for (const id of ra.garder) ajouter(id, "ia_garder");
  memoTags = { r, t };
  return t;
}

/** Le groupe d'une photo (R144), s'il y en a un. */
export function groupeDe(r: LectureIAReliee | null, id: string): GroupeRelie | null {
  return r?.groupes.find((g) => g.photos.includes(id)) ?? null;
}

/** La rafale d'une photo (R145), s'il y en a une. */
export function rafaleDe(r: LectureIAReliee | null, id: string): RafaleReliee | null {
  return r?.rafales.find((x) => x.photos.includes(id)) ?? null;
}

/**
 * R145 : les rafales de la lecture deviennent des PILES, qui priment sur celles mesurées dans le navigateur. La tête est la
 * première photo que la machine garde (sinon la première de la rafale) ; ouverte, la pile montre TOUTE la rafale. Une pile
 * mesurée qui partageait des photos avec une rafale de la lecture perd ces photos ; réduite à une seule, elle disparaît.
 * Sans lecture, les piles reviennent telles quelles (même tableau).
 */
export function pilesAvecIA(piles: readonly Pile[], r: LectureIAReliee | null): Pile[] {
  if (!r || !r.rafales.length) return piles as Pile[];
  const prises = new Set(r.rafales.flatMap((x) => x.photos));
  const out: Pile[] = [];
  for (const p of piles) {
    const reste = [p.tete, ...p.autres].filter((x) => !prises.has(x));
    if (reste.length < 2) continue;
    out.push(reste[0] === p.tete && reste.length === p.autres.length + 1 ? p : { ...p, tete: reste[0], autres: reste.slice(1) });
  }
  for (const x of r.rafales) {
    const tete = x.garder.find((id) => x.photos.includes(id)) ?? x.photos[0];
    out.push({ tete, autres: x.photos.filter((id) => id !== tete), raison: "rafale", source: "ia" });
  }
  return out;
}

/** R145 : ce que « Accepter » pose sur une rafale : les photos que la machine garde deviennent gardées, les autres écartées,
 *  SEULEMENT sur les photos encore sans marque (une marque de l'atelier n'est jamais touchée). */
export function propositionRafale(r: RafaleReliee, marque: (id: string) => string | null): { garder: string[]; ecarter: string[] } {
  const garde = new Set(r.garder);
  const libres = r.photos.filter((id) => marque(id) === null);
  return { garder: libres.filter((id) => garde.has(id)), ecarter: libres.filter((id) => !garde.has(id)) };
}
