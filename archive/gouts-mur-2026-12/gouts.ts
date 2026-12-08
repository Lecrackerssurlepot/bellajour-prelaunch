/**
 * « Vos goûts » : les huit questions que le responsable d'une édition répond
 * pendant la collecte (lot 2, tranche 1, 01/12/2026), et l'ouverture du Style
 * édition par édition. Module PUR : aucun accès base, aucun réseau, aucune
 * variable d'environnement. Importable par le navigateur.
 *
 * ══════════════════════════════════════════════════════════════════════════
 * LA SOURCE : la maquette validée par Mathias le 24/11
 * (design-explorations/edition-collective-2026-11-24/parcours-edition.html,
 * `DUELS`, `MUR`, `gouts()`, `goutsH()`). Clés, libellés et ordre en sont
 * RECOPIÉS ; l'écran lit ces données, il n'en réécrit aucune.
 *
 * Huit questions, dans l'ordre :
 * - six DUELS (deux pages, on touche la préférée ; réponse 0 ou 1, ou
 *   « Passer ») ;
 * - le MUR : douze pages, on aime autant qu'on veut, puis « Continuer » ;
 * - la PLACE DU TEXTE : trois choix (les clés de `PARTS_TEXTE`, brief.ts).
 *
 * « Passer » COMPTE comme répondu : la maquette efface la réponse (« Sans
 * avis » chez l'atelier) mais AVANCE à la question suivante, et la barre de
 * progression compte la question. On le garde donc en base (`"passe"`),
 * distinct d'une question jamais vue (clé absente). Le mur est fait quand on
 * touche « Continuer », avec ou sans page aimée (`mur_fini`).
 * ══════════════════════════════════════════════════════════════════════════
 *
 * En base : `collectif_editions.gouts` (jsonb, migration 20261201), `null` =
 * rien dit. On ne fait JAMAIS confiance à sa forme : tout passe par
 * `lireGouts`, qui rend une valeur sûre (clés inconnues et valeurs invalides
 * ignorées, mur borné aux douze clés et dédoublonné). L'écriture passe par
 * `versBase` (un état vide redevient `null`).
 *
 * Le Style d'UNE édition : `style_ouvert_le` (même migration), posé et vidé
 * par l'atelier depuis la fiche. Sans la colonne (`undefined`) : fermé.
 * L'état de l'édition (etats.ts) n'est PAS touché.
 */

import { PARTS_TEXTE, type PartTexte } from "./brief";
import { peut } from "./droits";
import { lireInstant } from "./etats";
import type { Role } from "./types";

/* ─────────────────────────── les six duels ─────────────────────────── */

/** Les deux pages d'un duel : `0` la première (à gauche), `1` la seconde. */
export type OptionDuel = { libelle: string };

/**
 * Les six duels de la maquette, dans son ordre. `nom` et `court` : la fiche
 * de l'atelier (`NOMG`, et `LIB` minuscule de la maquette). Les visuels des
 * deux pages sont un travail d'écran (la maquette les dessine en CSS sur ses
 * photos d'exemple) : rien ici ne les décrit.
 */
export const DUELS = [
  { cle: "dense", question: "Plus ou moins de photos ?", options: [{ libelle: "Aérée" }, { libelle: "Dense" }], nom: "Densité", court: ["aéré", "dense"] },
  { cle: "texte", question: "Avec ou sans texte ?", options: [{ libelle: "Presque pas" }, { libelle: "Un vrai texte" }], nom: "Texte", court: ["peu de texte", "du texte"] },
  { cle: "couleur", question: "Sobre ou coloré ?", options: [{ libelle: "Papier clair" }, { libelle: "Aplats de couleur" }], nom: "Couleur", court: ["papier clair", "aplats de couleur"] },
  { cle: "typo", question: "Quel titre ?", options: [{ libelle: "Classique" }, { libelle: "Contemporain" }], nom: "Titres", court: ["titre classique", "titre contemporain"] },
  { cle: "rythme", question: "Régulier ou contrasté ?", options: [{ libelle: "Deux images égales" }, { libelle: "Une image sur toute la double" }], nom: "Rythme", court: ["rythme régulier", "rythme contrasté"] },
  { cle: "recit", question: "Raconté ou montré ?", options: [{ libelle: "Dates et légendes" }, { libelle: "Les images seules" }], nom: "Récit", court: ["raconté", "montré"] },
] as const satisfies readonly { cle: string; question: string; options: readonly [OptionDuel, OptionDuel]; nom: string; court: readonly [string, string] }[];

export type CleDuel = (typeof DUELS)[number]["cle"];
export const CLES_DUELS: readonly CleDuel[] = DUELS.map((d) => d.cle);
/** Une réponse à un duel : une des deux pages, ou « Passer ». Absente = pas encore vue. */
export type ReponseDuel = 0 | 1 | "passe";

/* ─────────────────────────── le mur de douze pages ─────────────────────────── */

/**
 * Les douze pages du mur, dans l'ordre de la maquette (`MUR`). Deux sortes :
 * - `exemple` : une page du magazine d'exemple de la maquette (« Queensland »),
 *   `page` = ce que la maquette en dit (`PAGES` : « Couverture », « 2 – 3 »…) ;
 * - `duel` : la SECONDE page d'un duel (`d0` = celle du duel `dense`, etc.).
 * ⚠️ Les visuels de la maquette sont des pages d'EXEMPLE dessinées sur ses
 * photos : l'écran devra montrer de vraies pages de Bellajour. Les clés
 * restent celles-ci (elles sont en base).
 */
export const MUR = [
  { cle: "ouv", sorte: "exemple", page: "2 – 3" },
  { cle: "couv", sorte: "exemple", page: "Couverture" },
  { cle: "d0", sorte: "duel", duel: "dense", option: 1 },
  { cle: "bris", sorte: "exemple", page: "6 – 7" },
  { cle: "d2", sorte: "duel", duel: "couleur", option: 1 },
  { cle: "cote", sorte: "exemple", page: "12 – 13" },
  { cle: "dos", sorte: "exemple", page: "Quatrième" },
  { cle: "renc", sorte: "exemple", page: "24 – 25" },
  { cle: "d4", sorte: "duel", duel: "rythme", option: 1 },
  { cle: "soir", sorte: "exemple", page: "36 – 37" },
  { cle: "d5", sorte: "duel", duel: "recit", option: 1 },
  { cle: "cote2", sorte: "exemple", page: "16 – 17" },
] as const satisfies readonly ({ cle: string; sorte: "exemple"; page: string } | { cle: string; sorte: "duel"; duel: CleDuel; option: 0 | 1 })[];

export type ClePageMur = (typeof MUR)[number]["cle"];
export const CLES_MUR: readonly ClePageMur[] = MUR.map((p) => p.cle);

/* ─────────────────────────── la place du texte ─────────────────────────── */

/**
 * Les trois choix de la question 8, aux clés de `PARTS_TEXTE` (brief.ts :
 * photos, peu, beaucoup), dans le même ordre. `libelle` : la question ;
 * `court` : les pastilles du récapitulatif et la fiche de l'atelier.
 * ⚠️ Recouvre en partie le duel `texte` (« Avec ou sans texte ? ») : la
 * maquette pose les deux, on garde les deux.
 */
export const CHOIX_TEXTE = [
  { cle: "photos", libelle: "Presque pas, les photos parlent", court: "Presque pas" },
  { cle: "peu", libelle: "Un peu : titres et légendes", court: "Un peu" },
  { cle: "beaucoup", libelle: "Beaucoup : on raconte", court: "Beaucoup" },
] as const satisfies readonly { cle: PartTexte; libelle: string; court: string }[];

/* ─────────────────────────── les textes de l'écran (maquette, vouvoiement) ─────────────────────────── */

/**
 * Tous les mots que la maquette pose autour des questions. Elle ne parle
 * qu'en VOUS : aucune version tutoyée n'est validée, aucune n'est inventée ici.
 */
export const TEXTES_GOUTS = {
  titre: "Vos goûts",
  /** « Vos goûts · question 3 sur 8 », puis « Vos goûts · merci ». */
  etiquette: (question: number | null) => (question === null ? "Vos goûts · merci" : `Vos goûts · question ${question + 1} sur ${TOTAL_QUESTIONS}`),
  piedDuel: "Touchez celle que vous préférez",
  passer: "Passer",
  murQuestion: "Celles qui vous plaisent",
  murPied: "Autant que vous voulez",
  continuer: "Continuer",
  texteQuestion: "Quelle place pour le texte ?",
  /* Le récapitulatif, une fois les huit faites. */
  recapEtiquette: "Style",
  recapModifiable: "Touchez pour changer.",
  recapFige: "L'atelier s'en est servi.",
  vosReglages: "Vos réglages",
  leTexte: "Le texte",
  votreMur: "Votre mur",
  sansAvis: "Sans avis",
  recommencer: "Recommencer",
  /* Le tableau de bord : l'encart et la ligne. */
  carteChapo: "Deux pages. Vous touchez votre préférée.",
  commencer: "Commencer",
  reprendre: "Continuer",
  revoir: "Revoir",
  direVosGouts: "Dire vos goûts",
  donnes: "Donnés",
  /* La fiche de l'atelier. */
  atelierTitre: "Les goûts du client",
  atelierRien: "Le client n'a encore rien dit.",
  atelierPlaceTexte: "Place du texte",
  atelierDonnes: "Goûts donnés",
  atelierEnCours: "Goûts en cours",
  atelierADonner: "Goûts à donner",
} as const;

/* ─────────────────────────── la forme ─────────────────────────── */

export const TOTAL_QUESTIONS = 8;

export type Gouts = {
  /** Une clé absente = duel pas encore vu. */
  duels: Partial<Record<CleDuel, ReponseDuel>>;
  /** Les pages aimées, dans l'ordre du mur, sans doublon. */
  mur: ClePageMur[];
  /** « Continuer » touché sur le mur (la question 7 est faite, même sans page aimée). */
  mur_fini: boolean;
  texte: PartTexte | null;
};

export const GOUTS_VIDES: Gouts = Object.freeze({ duels: Object.freeze({}), mur: [], mur_fini: false, texte: null }) as Gouts;

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const estCleDuel = (v: unknown): v is CleDuel => typeof v === "string" && (CLES_DUELS as readonly string[]).includes(v);
const estClePageMur = (v: unknown): v is ClePageMur => typeof v === "string" && (CLES_MUR as readonly string[]).includes(v);
const estPartTexte = (v: unknown): v is PartTexte => typeof v === "string" && PARTS_TEXTE.some((p) => p.cle === v);
const estReponseDuel = (v: unknown): v is ReponseDuel => v === 0 || v === 1 || v === "passe";

/**
 * Un jsonb quelconque (ou `undefined` sans la migration) → des goûts sûrs.
 * Clés inconnues ignorées, valeurs invalides ignorées, mur borné aux douze
 * clés, dédoublonné et remis dans l'ordre du mur. Ne lève jamais. Lu par
 * `Object.hasOwn` : une clé `__proto__` ou `constructor` ne vaut rien.
 */
export function lireGouts(brut: unknown): Gouts {
  if (!estObjet(brut)) return { duels: {}, mur: [], mur_fini: false, texte: null };
  const duels: Partial<Record<CleDuel, ReponseDuel>> = {};
  const d = Object.hasOwn(brut, "duels") ? brut.duels : undefined;
  if (estObjet(d)) {
    for (const cle of CLES_DUELS) {
      if (!Object.hasOwn(d, cle)) continue;
      const v = d[cle];
      if (estReponseDuel(v)) duels[cle] = v;
    }
  }
  const m = Object.hasOwn(brut, "mur") ? brut.mur : undefined;
  const aimees = new Set(Array.isArray(m) ? m.filter(estClePageMur) : []);
  const mur = CLES_MUR.filter((c) => aimees.has(c));
  const murFini = Object.hasOwn(brut, "mur_fini") && brut.mur_fini === true;
  const t = Object.hasOwn(brut, "texte") ? brut.texte : undefined;
  return { duels, mur, mur_fini: murFini, texte: estPartTexte(t) ? t : null };
}

/** Rien n'a été touché (aucune réponse, aucun « Passer », mur vide et pas fini, texte vide). */
export function goutsVides(g: Gouts): boolean {
  return Object.keys(g.duels).length === 0 && g.mur.length === 0 && !g.mur_fini && g.texte === null;
}

/** Ce qu'on écrit en base : `null` quand tout est vide (« null = rien dit »), sinon la forme normalisée. */
export function versBase(g: Gouts): Gouts | null {
  const n = lireGouts(g);
  return goutsVides(n) ? null : n;
}

/* ─────────────────────────── les gestes ─────────────────────────── */

/** Un geste unitaire, tel que la route le reçoit (`{ token, geste }`). */
export type GesteGout =
  | { type: "duel"; cle: CleDuel; valeur: 0 | 1 }
  | { type: "passer"; cle: CleDuel }
  | { type: "aimer"; page: ClePageMur; aime: boolean }
  | { type: "continuer_mur" }
  | { type: "texte"; texte: PartTexte }
  | { type: "recommencer" };

/** Le geste reçu du navigateur (`unknown`), ou `null` s'il ne veut rien dire. */
export function lireGeste(brut: unknown): GesteGout | null {
  if (!estObjet(brut)) return null;
  const type = Object.hasOwn(brut, "type") ? brut.type : undefined;
  const cle = Object.hasOwn(brut, "cle") ? brut.cle : undefined;
  switch (type) {
    case "duel": {
      const v = Object.hasOwn(brut, "valeur") ? brut.valeur : undefined;
      return estCleDuel(cle) && (v === 0 || v === 1) ? { type, cle, valeur: v } : null;
    }
    case "passer":
      return estCleDuel(cle) ? { type, cle } : null;
    case "aimer": {
      const page = Object.hasOwn(brut, "page") ? brut.page : undefined;
      const aime = Object.hasOwn(brut, "aime") ? brut.aime : undefined;
      return estClePageMur(page) && typeof aime === "boolean" ? { type, page, aime } : null;
    }
    case "continuer_mur":
      return { type };
    case "texte": {
      const t = Object.hasOwn(brut, "texte") ? brut.texte : undefined;
      return estPartTexte(t) ? { type, texte: t } : null;
    }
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
      return { ...g, duels: { ...g.duels, [geste.cle]: geste.valeur } };
    case "passer":
      /* La maquette efface la réponse ET avance : « Sans avis », compté comme fait. */
      return { ...g, duels: { ...g.duels, [geste.cle]: "passe" } };
    case "aimer": {
      const aimees = new Set(g.mur);
      if (geste.aime) aimees.add(geste.page);
      else aimees.delete(geste.page);
      return { ...g, mur: CLES_MUR.filter((c) => aimees.has(c)) };
    }
    case "continuer_mur":
      return { ...g, mur_fini: true };
    case "texte":
      return { ...g, texte: geste.texte };
    case "recommencer":
      return { duels: {}, mur: [], mur_fini: false, texte: null };
  }
}

/** Deux goûts disent-ils la même chose ? (Pour ne rien écrire quand un geste ne change rien.) */
export function memesGouts(a: Gouts, b: Gouts): boolean {
  return JSON.stringify(versBase(a)) === JSON.stringify(versBase(b));
}

/* ─────────────────────────── l'avancement ─────────────────────────── */

export type Avancement = { faits: number; total: typeof TOTAL_QUESTIONS; complet: boolean };

/** Les questions faites sur huit : un duel répondu OU passé, le mur « Continuer », la place du texte choisie. */
export function avancementGouts(gouts: Gouts): Avancement {
  const g = lireGouts(gouts);
  const faits = CLES_DUELS.filter((c) => g.duels[c] !== undefined).length + (g.mur_fini ? 1 : 0) + (g.texte !== null ? 1 : 0);
  return { faits, total: TOTAL_QUESTIONS, complet: faits === TOTAL_QUESTIONS };
}

/**
 * La question à montrer (0 à 5 les duels, 6 le mur, 7 le texte) : la première
 * pas encore faite, dans l'ordre de la maquette ; `null` quand les huit sont
 * faites (le récapitulatif).
 */
export function questionEnCours(gouts: Gouts): number | null {
  const g = lireGouts(gouts);
  const i = CLES_DUELS.findIndex((c) => g.duels[c] === undefined);
  if (i >= 0) return i;
  if (!g.mur_fini) return CLES_DUELS.length;
  if (g.texte === null) return CLES_DUELS.length + 1;
  return null;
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

/* ─────────────────────────── la fiche de l'atelier ─────────────────────────── */

/**
 * Le client n'a « encore rien dit » (maquette `goutsH`) : aucun duel tranché,
 * aucune page aimée, pas de place du texte. Un « Passer » ne dit rien.
 */
export function rienDit(gouts: Gouts): boolean {
  const g = lireGouts(gouts);
  return !CLES_DUELS.some((c) => g.duels[c] === 0 || g.duels[c] === 1) && g.mur.length === 0 && g.texte === null;
}

export type LigneGout = { nom: string; choix: string; sansAvis: boolean };

/** Les sept lignes de la fiche (six duels, puis la place du texte), « Sans avis » pour un passé ou pas encore vu. */
export function lignesGoutsAtelier(gouts: Gouts): LigneGout[] {
  const g = lireGouts(gouts);
  const lignes: LigneGout[] = DUELS.map((d) => {
    const v = g.duels[d.cle];
    return v === 0 || v === 1 ? { nom: d.nom, choix: d.options[v].libelle, sansAvis: false } : { nom: d.nom, choix: TEXTES_GOUTS.sansAvis, sansAvis: true };
  });
  const t = CHOIX_TEXTE.find((c) => c.cle === g.texte);
  lignes.push(t ? { nom: TEXTES_GOUTS.atelierPlaceTexte, choix: t.court, sansAvis: false } : { nom: TEXTES_GOUTS.atelierPlaceTexte, choix: TEXTES_GOUTS.sansAvis, sansAvis: true });
  return lignes;
}

/** La pastille du magazine dans la fiche (maquette `puceMag`, avant la proposition). */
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
 * Le responsable peut-il encore dire ou changer ses goûts ? Tranche 1 : le
 * Style ouvert pour l'édition ET le droit `dire_gouts` (le responsable seul),
 * et pas de proposition publiée. Ni l'état de l'édition ni `COLLECTIF_STYLES`
 * n'entrent ici.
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
  if (goutsVides(avant)) return "gouts_commences";
  const a = avancementGouts(avant).complet;
  const b = avancementGouts(apres).complet;
  if (!a && b) return "gouts_donnes";
  if (a && b) {
    const t = lireInstant(majAvant);
    return t === null || maintenant.getTime() - t >= SESSION_GOUTS_MS ? "gouts_modifies" : null;
  }
  return null;
}
