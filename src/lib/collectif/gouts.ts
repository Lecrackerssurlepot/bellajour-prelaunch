/**
 * « Vos goûts » : les huit questions que le responsable d'une édition répond
 * pendant la collecte, et l'ouverture du Style édition par édition. Module
 * PUR : aucun accès base, aucun réseau, aucune variable d'environnement.
 * Importable par le navigateur.
 *
 * ══════════════════════════════════════════════════════════════════════════
 * LA SOURCE : les huit questions validées par Mathias le 04/12/2026 (D36).
 * Elles REMPLACENT celles de la maquette du 24/11 (six duels, le mur de
 * douze pages, la place du texte), rangées dans `archive/gouts-mur-2026-12/`.
 *
 * Huit questions, dans l'ordre, chacune à deux ou trois réponses, plus
 * « Passer ». « Passer » COMPTE comme répondu (on avance, la barre le
 * compte) : il s'écrit `"passe"`, distinct d'une question jamais vue (clé
 * absente), et se lit « Sans avis » chez l'atelier.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * En base : `collectif_editions.gouts` (jsonb, migration 20261201), `null` =
 * rien dit. AUCUNE migration pour les huit questions : la forme reste
 * `{ duels: { [cle]: 0 | 1 | 2 | "passe" } }`. Les clés `dense`, `couleur`,
 * `typo`, `rythme` gardent leur sens et leurs index (une ligne d'avant reste
 * juste). On ne fait JAMAIS confiance au jsonb : tout passe par `lireGouts`,
 * qui reprend aussi les lignes d'avant (voir sa doc). L'écriture passe par
 * `versBase` (la nouvelle forme seule ; un état vide redevient `null`).
 *
 * Le Style d'UNE édition : `style_ouvert_le` (même migration), posé et vidé
 * par l'atelier depuis la fiche. Sans la colonne (`undefined`) : fermé.
 * L'état de l'édition (etats.ts) n'est PAS touché.
 */

import { peut } from "./droits";
import { lireInstant } from "./etats";
import type { Role } from "./types";

/* ─────────────────────────── les huit questions ─────────────────────────── */

/**
 * Les huit questions du 04/12, dans leur ordre. `reponses` : ce que le
 * client touche (deux ou trois) ; `court` : la ligne de résumé, en
 * minuscules ; `nom` : la fiche de l'atelier et l'éditeur. Les index des
 * réponses sont ceux écrits en base : on n'en change jamais l'ordre.
 */
export const QUESTIONS_GOUTS = [
  { cle: "ton", question: "Ton ?", reponses: ["Institutionnel", "Festif"], court: ["institutionnel", "festif"], nom: "Ton" },
  { cle: "dense", question: "Photos ?", reponses: ["Aérée", "Dense"], court: ["aéré", "dense"], nom: "Densité" },
  { cle: "couleur", question: "Fond ?", reponses: ["Papier clair", "Aplats"], court: ["papier clair", "aplats"], nom: "Fond" },
  { cle: "rythme", question: "Rythme ?", reponses: ["Régulier", "Contrasté"], court: ["régulier", "contrasté"], nom: "Rythme" },
  { cle: "typo", question: "Titres ?", reponses: ["Classique", "Contemporain"], court: ["titres classiques", "titres contemporains"], nom: "Titres" },
  { cle: "mots", question: "Texte ?", reponses: ["Presque pas", "Légendes", "Un vrai texte"], court: ["presque pas de texte", "des légendes", "un vrai texte"], nom: "Texte" },
  { cle: "gens", question: "Les gens ?", reponses: ["Groupes partout", "Quelques-uns", "Fin du livre"], court: ["groupes partout", "quelques groupes", "les gens en fin de livre"], nom: "Les gens" },
  { cle: "chapitres", question: "Chapitres ?", reponses: ["Par moments", "Un seul fil"], court: ["par moments", "un seul fil"], nom: "Chapitres" },
] as const satisfies readonly { cle: string; question: string; reponses: readonly string[]; court: readonly string[]; nom: string }[];

export type QuestionGout = (typeof QUESTIONS_GOUTS)[number];
export type CleQuestion = QuestionGout["cle"];
export const CLES_QUESTIONS: readonly CleQuestion[] = QUESTIONS_GOUTS.map((q) => q.cle);
/** Un index de réponse (0, 1 ou 2 selon la question). */
export type IndexReponse = 0 | 1 | 2;
/** Une réponse : un index de la question, ou « Passer ». Absente = pas encore vue. */
export type ReponseGout = IndexReponse | "passe";

/** La question d'une clé (toujours trouvée pour une `CleQuestion`). */
export const questionDe = (cle: CleQuestion): QuestionGout => QUESTIONS_GOUTS.find((q) => q.cle === cle) as QuestionGout;
/** Le nombre de réponses d'une question (2 ou 3). */
export const nbReponses = (cle: CleQuestion): number => questionDe(cle).reponses.length;
/** Un index valable POUR CETTE question (2 sur une question à deux réponses : non). */
export const indexValable = (cle: CleQuestion, v: unknown): v is IndexReponse => (v === 0 || v === 1 || v === 2) && v < nbReponses(cle);
/** Le libellé d'une réponse, ou `null` (passée, pas vue, hors borne). */
export function libelleReponse(cle: CleQuestion, v: ReponseGout | undefined): string | null {
  return indexValable(cle, v) ? ((questionDe(cle).reponses as readonly string[])[v] ?? null) : null;
}

/* ─────────────────────────── les textes de l'écran (vouvoiement, 2 à 6 mots) ─────────────────────────── */

export const TEXTES_GOUTS = {
  titre: "Vos goûts",
  /** « Vos goûts · question 3 sur 8 », puis « Vos goûts · merci ». */
  etiquette: (question: number | null) => (question === null ? "Vos goûts · merci" : `Vos goûts · question ${question + 1} sur ${TOTAL_QUESTIONS}`),
  piedQuestion: "Touchez votre préférée",
  passer: "Passer",
  /* Le récapitulatif, une fois les huit faites. */
  recapEtiquette: "Style",
  recapModifiable: "Touchez pour changer.",
  recapFige: "L'atelier s'en est servi.",
  vosReglages: "Vos réglages",
  sansAvis: "Sans avis",
  recommencer: "Recommencer",
  /* 04/12 : le récapitulatif en liste, un seul titre par écran. */
  position: (question: number) => `Vos goûts · ${question + 1} sur ${TOTAL_QUESTIONS}`,
  envoyes: "Envoyés à l'atelier",
  toutRefaire: "Tout refaire",
  retour: "Retour",
  plus: "Plus d'actions",
  /* Le tableau de bord : l'encart et la ligne. */
  carteChapo: "Huit questions, une touche.",
  commencer: "Commencer",
  reprendre: "Continuer",
  revoir: "Revoir",
  direVosGouts: "Dire vos goûts",
  donnes: "Donnés",
  /* La fiche de l'atelier. */
  atelierTitre: "Les goûts du client",
  atelierRien: "Le client n'a encore rien dit.",
  atelierDonnes: "Goûts donnés",
  atelierEnCours: "Goûts en cours",
  atelierADonner: "Goûts à donner",
} as const;

/* ─────────────────────────── la forme ─────────────────────────── */

export const TOTAL_QUESTIONS = 8;

export type Gouts = {
  /** Une clé absente = question pas encore vue. (Le nom `duels` est celui de la base, gardé sans migration.) */
  duels: Partial<Record<CleQuestion, ReponseGout>>;
};

export const GOUTS_VIDES: Gouts = Object.freeze({ duels: Object.freeze({}) }) as Gouts;

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const estCleQuestion = (v: unknown): v is CleQuestion => typeof v === "string" && (CLES_QUESTIONS as readonly string[]).includes(v);

/** L'ancienne question 8 (« Quelle place pour le texte ? », clés de `PARTS_TEXTE`) → l'index de `mots`. */
const ANCIEN_TEXTE: Readonly<Record<string, IndexReponse>> = { photos: 0, peu: 1, beaucoup: 2 };

/**
 * Un jsonb quelconque (ou `undefined` sans la migration) → des goûts sûrs.
 * Ne lève jamais. Lu par `Object.hasOwn` : `__proto__` ou `constructor` ne
 * valent rien. Les LIGNES D'AVANT le 04/12 :
 * - les clés `dense`, `couleur`, `typo`, `rythme` sont reprises telles quelles ;
 * - les anciennes clés de duel `texte` et `recit`, et les champs `mur`,
 *   `mur_fini`, sont ignorés (plus aucune question ne les porte) ;
 * - l'ancien champ `texte` (`photos` | `peu` | `beaucoup`) devient
 *   `duels.mots` (0, 1, 2) quand `mots` est absent.
 * Un index hors des réponses de SA question est refusé (2 sur une question à deux).
 */
export function lireGouts(brut: unknown): Gouts {
  if (!estObjet(brut)) return { duels: {} };
  const duels: Partial<Record<CleQuestion, ReponseGout>> = {};
  const d = Object.hasOwn(brut, "duels") ? brut.duels : undefined;
  if (estObjet(d)) {
    for (const cle of CLES_QUESTIONS) {
      if (!Object.hasOwn(d, cle)) continue;
      const v = d[cle];
      if (v === "passe" || indexValable(cle, v)) duels[cle] = v;
    }
  }
  if (duels.mots === undefined && Object.hasOwn(brut, "texte")) {
    const t = brut.texte;
    if (typeof t === "string" && Object.hasOwn(ANCIEN_TEXTE, t)) duels.mots = ANCIEN_TEXTE[t];
  }
  /* L'ordre des clés suit celui des questions : deux goûts égaux s'écrivent pareil. */
  const ranges: Partial<Record<CleQuestion, ReponseGout>> = {};
  for (const cle of CLES_QUESTIONS) if (duels[cle] !== undefined) ranges[cle] = duels[cle];
  return { duels: ranges };
}

/** Rien n'a été touché (aucune réponse, aucun « Passer »). */
export function goutsVides(g: Gouts): boolean {
  return Object.keys(g.duels).length === 0;
}

/** Ce qu'on écrit en base : `null` quand tout est vide (« null = rien dit »), sinon la nouvelle forme normalisée. */
export function versBase(g: Gouts): Gouts | null {
  const n = lireGouts(g);
  return goutsVides(n) ? null : n;
}

/* ─────────────────────────── les gestes ─────────────────────────── */

/** Un geste unitaire, tel que la route le reçoit (`{ token, geste }`). */
export type GesteGout =
  | { type: "duel"; cle: CleQuestion; valeur: IndexReponse }
  | { type: "passer"; cle: CleQuestion }
  | { type: "recommencer" };

/** Le geste reçu du navigateur (`unknown`), ou `null` s'il ne veut rien dire (valeur hors des réponses de la question comprise). */
export function lireGeste(brut: unknown): GesteGout | null {
  if (!estObjet(brut)) return null;
  const type = Object.hasOwn(brut, "type") ? brut.type : undefined;
  const cle = Object.hasOwn(brut, "cle") ? brut.cle : undefined;
  switch (type) {
    case "duel": {
      const v = Object.hasOwn(brut, "valeur") ? brut.valeur : undefined;
      return estCleQuestion(cle) && indexValable(cle, v) ? { type, cle, valeur: v } : null;
    }
    case "passer":
      return estCleQuestion(cle) ? { type, cle } : null;
    case "recommencer":
      return { type };
    default:
      return null;
  }
}

/** Les goûts après UN geste. Pur : `gouts` n'est jamais modifié. */
export function appliquerGout(gouts: Gouts, geste: GesteGout): Gouts {
  const g = lireGouts(gouts);
  switch (geste.type) {
    case "duel":
      return lireGouts({ duels: { ...g.duels, [geste.cle]: geste.valeur } });
    case "passer":
      /* « Sans avis », compté comme fait : on avance. */
      return lireGouts({ duels: { ...g.duels, [geste.cle]: "passe" } });
    case "recommencer":
      return { duels: {} };
  }
}

/** Deux goûts disent-ils la même chose ? (Pour ne rien écrire quand un geste ne change rien.) */
export function memesGouts(a: Gouts, b: Gouts): boolean {
  return JSON.stringify(versBase(a)) === JSON.stringify(versBase(b));
}

/* ─────────────────────────── l'avancement ─────────────────────────── */

export type Avancement = { faits: number; total: typeof TOTAL_QUESTIONS; complet: boolean };

/** Les questions faites sur huit : répondue OU passée. */
export function avancementGouts(gouts: Gouts): Avancement {
  const g = lireGouts(gouts);
  const faits = CLES_QUESTIONS.filter((c) => g.duels[c] !== undefined).length;
  return { faits, total: TOTAL_QUESTIONS, complet: faits === TOTAL_QUESTIONS };
}

/** La question à montrer (0 à 7) : la première pas encore faite, dans l'ordre ; `null` quand les huit sont faites (le récapitulatif). */
export function questionEnCours(gouts: Gouts): number | null {
  const g = lireGouts(gouts);
  const i = CLES_QUESTIONS.findIndex((c) => g.duels[c] === undefined);
  return i >= 0 ? i : null;
}

/** « Donnés » ou « 3 sur 8 » (l'encart et la ligne du tableau de bord). */
export function phraseAvancement(gouts: Gouts): string {
  const a = avancementGouts(gouts);
  return a.complet ? TEXTES_GOUTS.donnes : `${a.faits} sur ${a.total}`;
}

/** Le bouton de l'encart du tableau de bord : « Commencer », « Continuer » ou « Revoir ». */
export function boutonGouts(gouts: Gouts): string {
  const a = avancementGouts(gouts);
  return a.complet ? TEXTES_GOUTS.revoir : a.faits > 0 ? TEXTES_GOUTS.reprendre : TEXTES_GOUTS.commencer;
}

/** La ligne de résumé, en mots : « Festif · dense · aplats ». Les « sans avis » n'y figurent pas ; vide si rien n'est dit. */
export function resumeGouts(gouts: Gouts): string {
  const g = lireGouts(gouts);
  const mots = QUESTIONS_GOUTS.flatMap((q) => {
    const v = g.duels[q.cle];
    return indexValable(q.cle, v) ? [(q.court as readonly string[])[v]] : [];
  });
  const ligne = mots.join(" · ");
  return ligne.charAt(0).toUpperCase() + ligne.slice(1);
}

/* ─────────────────────────── la fiche de l'atelier ─────────────────────────── */

/** Le client n'a « encore rien dit » : aucune question tranchée. Un « Passer » ne dit rien. */
export function rienDit(gouts: Gouts): boolean {
  const g = lireGouts(gouts);
  return !CLES_QUESTIONS.some((c) => indexValable(c, g.duels[c]));
}

export type LigneGout = { cle: CleQuestion; nom: string; choix: string; sansAvis: boolean };

/** Les huit lignes de la fiche, dans l'ordre des questions ; « Sans avis » pour une question passée ou pas encore vue. */
export function lignesGoutsAtelier(gouts: Gouts): LigneGout[] {
  const g = lireGouts(gouts);
  return QUESTIONS_GOUTS.map((q) => {
    const choix = libelleReponse(q.cle, g.duels[q.cle]);
    return choix ? { cle: q.cle, nom: q.nom, choix, sansAvis: false } : { cle: q.cle, nom: q.nom, choix: TEXTES_GOUTS.sansAvis, sansAvis: true };
  });
}

/** La pastille du magazine dans la fiche (avant la proposition). */
export function etiquetteAtelier(gouts: Gouts): string {
  const a = avancementGouts(gouts);
  return a.complet ? TEXTES_GOUTS.atelierDonnes : a.faits > 0 ? TEXTES_GOUTS.atelierEnCours : TEXTES_GOUTS.atelierADonner;
}

/* ─────────────────────────── le Style d'une édition, et qui modifie ─────────────────────────── */

/**
 * Le Style est-il ouvert pour CETTE édition ? Vrai si `style_ouvert_le` est un
 * instant lisible (ISO 8601 avec fuseau, `lireInstant`). `null`, illisible, ou
 * colonne absente (`undefined`, migration 20261201 pas appliquée) : fermé.
 */
export function styleOuvertPour(edition: { style_ouvert_le?: string | null }): boolean {
  return lireInstant(edition.style_ouvert_le) !== null;
}

export type ContexteGouts = {
  role: Role;
  styleOuvert: boolean;
  /**
   * La proposition de style publiée fige les goûts (« L'atelier s'en est
   * servi. »). Tranche 3 (01/12) : `POST /api/collectif/gouts` le pose
   * (`propositionPublieeDansEdition`, propositionStyleServeur.ts) ; la page Style
   * le lit dans `chargerPropositionsStyle(...).publieeDansEdition`.
   */
  propositionPubliee?: boolean;
};

/**
 * Le responsable peut-il encore dire ou changer ses goûts ? Le Style ouvert
 * pour l'édition ET le droit `dire_gouts` (le responsable seul), et pas de
 * proposition publiée. Ni l'état de l'édition ni `COLLECTIF_STYLES` n'entrent ici.
 */
export function goutsModifiables(c: ContexteGouts): boolean {
  return c.styleOuvert && peut(c.role, "dire_gouts") && c.propositionPubliee !== true;
}

/* ─────────────────────────── le journal ─────────────────────────── */

/** Une session de réglages : des changements à moins de 30 minutes d'intervalle ne font qu'une ligne. */
export const SESSION_GOUTS_MS = 30 * 60 * 1000;

export type EvenementGouts = "gouts_commences" | "gouts_donnes" | "gouts_modifies" | "gouts_recommences";

/**
 * La ligne de journal d'un geste, ou `null` (le journal reste SOBRE : pas une
 * ligne par toucher). Une ligne quand on commence, quand les huit sont faites,
 * quand on recommence ; une fois complets, un changement par session
 * (`SESSION_GOUTS_MS` depuis la dernière écriture). La dernière écriture se lit
 * toujours dans `gouts_maj_le`.
 */
export function evenementGouts(avant: Gouts, apres: Gouts, geste: GesteGout, majAvant: string | null | undefined, maintenant: Date): EvenementGouts | null {
  if (memesGouts(avant, apres)) return null;
  if (geste.type === "recommencer") return "gouts_recommences";
  if (goutsVides(lireGouts(avant))) return "gouts_commences";
  const a = avancementGouts(avant).complet;
  const b = avancementGouts(apres).complet;
  if (!a && b) return "gouts_donnes";
  if (a && b) {
    const t = lireInstant(majAvant);
    return t === null || maintenant.getTime() - t >= SESSION_GOUTS_MS ? "gouts_modifies" : null;
  }
  return null;
}
