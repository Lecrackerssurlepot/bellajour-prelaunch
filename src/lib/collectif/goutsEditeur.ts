/**
 * Les goûts du client → l'éditeur de mise en page (04/12/2026, D36). Module PUR : aucun accès base, aucun réseau, aucune horloge.
 * Importable par le navigateur.
 *
 * `reglagesDepuisGouts(gouts)` rend, pour chacune des huit questions de « Vos goûts » (gouts.ts) :
 *  - la ligne lisible pour l'atelier (la question, la réponse, « Sans avis ») ;
 *  - le réglage de DÉPART proposé, quand le moteur en a un, sinon `null` et la mention « pas encore de réglage ».
 *
 * Deux sortes de réglages, vérifiés nom par nom dans `compositeur/types.ts` et `compositeur/fiche.ts` (aucun n'est inventé) :
 *  - `fiche` : des champs de la `Fiche` (`theme`, `ambiance`), ceux que l'atelier règle déjà dans l'Analyse (ligne du projet). Ce sont
 *    les seuls que l'éditeur APPLIQUE, et seulement par un geste explicite (« Appliquer les goûts »), jamais sur un champ déjà saisi ;
 *  - `moteur` : des clés de `ReglagesV2` (`densite`, `rythme`, `gestesForts`, `derniere`). L'éditeur compose avec `REGLAGES_EDITEUR`
 *    (le moteur refait, oui de Mathias du 04/12) et aucune de ces clés n'est réglable par l'atelier aujourd'hui : elles sont AFFICHÉES
 *    comme proposition, jamais appliquées (une combinaison non jouée au banc ne part pas en silence).
 *
 * Arbitrages (deux questions sur le même réglage, on prend le plus prudent) :
 *  - `Fiche.ambiance` vient de la seule question « Fond ? ». « Aplats » avec « Aérée » donne « equilibre » et non « stylise » : la
 *    stylisée monte la densité d'un demi-cran (N-48b), ce que « Aérée » refuse ; « equilibre » garde des accords colorés (sobre et
 *    éditorial) sans monter la densité.
 *  - `Fiche.theme` vient de la seule question « Ton ? ».
 */

import { MOT_AMBIANCE, MOT_THEME } from "@/lib/mise-en-page/compositeur/fiche";
import type { Fiche, ReglagesV2 } from "@/lib/mise-en-page/compositeur/types";
import { QUESTIONS_GOUTS, indexValable, lireGouts, libelleReponse, TEXTES_GOUTS, type CleQuestion, type Gouts, type IndexReponse } from "./gouts";

/** Les champs de la fiche que les goûts peuvent proposer (et que l'éditeur sait appliquer). */
export type FicheDesGouts = Pick<Fiche, "theme" | "ambiance">;
/** Les clés de `ReglagesV2` que les goûts peuvent proposer (affichées seulement). */
export type MoteurDesGouts = Pick<ReglagesV2, "densite" | "rythme" | "gestesForts" | "derniere">;

export const MENTION_SANS_REGLAGE = "pas encore de réglage";
/** Les questions qu'aucun réglage du moteur ne lit aujourd'hui, quelle que soit la réponse : la mention s'affiche même « Sans avis ». */
export const QUESTIONS_SANS_REGLAGE: readonly CleQuestion[] = ["typo", "mots", "chapitres"];

export type LigneGoutEditeur = {
  cle: CleQuestion;
  /** Le nom de la question pour l'atelier (« Densité », « Les gens »). */
  nom: string;
  /** La réponse du client, ou « Sans avis ». */
  reponse: string;
  sansAvis: boolean;
  /** Le réglage de la fiche proposé (appliqué par « Appliquer les goûts »), ou `null`. */
  fiche: Partial<FicheDesGouts> | null;
  /** Le réglage du moteur proposé (affiché seulement), ou `null`. */
  moteur: Partial<MoteurDesGouts> | null;
  /** Ce que la ligne propose, en mots d'atelier (« Type Fête », « densité avant (moteur) »), ou `null`. */
  propose: string | null;
  /** « pas encore de réglage » quand rien ne correspond à la réponse, ou à la question entière (`QUESTIONS_SANS_REGLAGE`, même « Sans avis ») ; `null` sinon. */
  mention: string | null;
};

export type GoutsPourEditeur = {
  lignes: LigneGoutEditeur[];
  /** Toutes les propositions de fiche réunies (ce que « Appliquer les goûts » pose sur les champs encore vides). */
  fiche: Partial<FicheDesGouts>;
  /** Toutes les propositions du moteur réunies (affichées, jamais appliquées). */
  moteur: Partial<MoteurDesGouts>;
  /** Le client a-t-il dit quelque chose ? */
  rienDit: boolean;
};

type Proposition = { fiche?: Partial<FicheDesGouts>; moteur?: Partial<MoteurDesGouts> } | null;

/** La règle, question par question. `v` est un index valable de la question ; `tout` = les autres réponses (arbitrages). */
function proposer(cle: CleQuestion, v: IndexReponse, tout: Gouts["duels"]): Proposition {
  switch (cle) {
    case "ton":
      /* Institutionnel = un événement (profil « evenement_un_jour »), Festif = une fête (profil « vacances_festives_jeunes »), profilDe */
      return { fiche: { theme: v === 0 ? "evenement" : "fete" } };
    case "dense":
      /* `ReglagesV2.densite` : « avant » = 2,9 photos par double, le reste en réserve ; « serree » = jusqu'au plafond du profil */
      return { moteur: { densite: v === 0 ? "avant" : "serree" } };
    case "couleur":
      /* `Fiche.ambiance` : « sobre » ne permet que les accords sobres (NIVEAUX_PAR_AMBIANCE, index.ts) ; voir l'arbitrage en tête */
      if (v === 0) return { fiche: { ambiance: "sobre" } };
      return { fiche: { ambiance: tout.dense === 0 ? "equilibre" : "stylise" } };
    case "rythme":
      /* `ReglagesV2.rythme` (CG-64 à CG-66) et `gestesForts` (CG-67 à CG-70) : allumés dans l'éditeur ; « Régulier » les éteindrait */
      return { moteur: v === 0 ? { rythme: false, gestesForts: false } : { rythme: true, gestesForts: true } };
    case "gens":
      /* `ReglagesV2.derniere` (DA-17) : « gens » = la dernière page montre les gens ensemble. Les deux autres réponses : aucun réglage. */
      return v === 2 ? { moteur: { derniere: "gens" } } : null;
    case "typo":
      /* `typoProfil` choisit la paire par profil et niveau graphique : aucun réglage ne dit « classique » ou « contemporain ». */
    case "mots":
    case "chapitres":
      return null;
  }
}

const MOT_MOTEUR = (m: Partial<MoteurDesGouts>): string[] => {
  const mots: string[] = [];
  if (m.densite) mots.push(`densité ${m.densite === "avant" ? "d'avant" : "serrée"}`);
  if (m.rythme !== undefined) mots.push(m.rythme ? "rythme allumé" : "rythme éteint");
  if (m.gestesForts !== undefined) mots.push(m.gestesForts ? "gestes forts allumés" : "gestes forts éteints");
  if (m.derniere) mots.push(m.derniere === "gens" ? "dernière page aux gens" : "dernière page au dernier moment");
  return mots;
};

const MOT_FICHE = (f: Partial<FicheDesGouts>): string[] => {
  const mots: string[] = [];
  if (f.theme) mots.push(`Type ${MOT_THEME[f.theme]}`);
  if (f.ambiance) mots.push(`Ambiance ${MOT_AMBIANCE[f.ambiance].toLowerCase()}`);
  return mots;
};

/** Les goûts (n'importe quel jsonb, relu par `lireGouts`) → les huit lignes et les réglages de départ proposés. Ne lève jamais. */
export function reglagesDepuisGouts(brut: unknown): GoutsPourEditeur {
  const g = lireGouts(brut);
  const fiche: Partial<FicheDesGouts> = {};
  const moteur: Partial<MoteurDesGouts> = {};
  const lignes = QUESTIONS_GOUTS.map((q): LigneGoutEditeur => {
    const v = g.duels[q.cle];
    const reponse = libelleReponse(q.cle, v);
    if (!reponse || !indexValable(q.cle, v)) {
      return { cle: q.cle, nom: q.nom, reponse: TEXTES_GOUTS.sansAvis, sansAvis: true, fiche: null, moteur: null, propose: null,
        mention: QUESTIONS_SANS_REGLAGE.includes(q.cle) ? MENTION_SANS_REGLAGE : null };
    }
    const p = proposer(q.cle, v, g.duels);
    if (p?.fiche) Object.assign(fiche, p.fiche);
    if (p?.moteur) Object.assign(moteur, p.moteur);
    const mots = [...(p?.fiche ? MOT_FICHE(p.fiche) : []), ...(p?.moteur ? MOT_MOTEUR(p.moteur).map((m) => `${m} (moteur)`) : [])];
    return {
      cle: q.cle, nom: q.nom, reponse, sansAvis: false, fiche: p?.fiche ?? null, moteur: p?.moteur ?? null,
      propose: mots.length ? mots.join(", ") : null, mention: p ? null : MENTION_SANS_REGLAGE,
    };
  });
  return { lignes, fiche, moteur, rienDit: lignes.every((l) => l.sansAvis) };
}

/**
 * Ce que « Appliquer les goûts » pose sur la fiche SAISIE : seulement les champs que l'atelier n'a pas déjà saisis (jamais
 * d'écrasement). Rend `null` quand il n'y a rien à poser. Pur.
 */
export function ficheAAppliquer(saisie: Partial<Fiche>, gouts: GoutsPourEditeur): Partial<FicheDesGouts> | null {
  const out: Partial<FicheDesGouts> = {};
  if (gouts.fiche.theme !== undefined && saisie.theme === undefined) out.theme = gouts.fiche.theme;
  if (gouts.fiche.ambiance !== undefined && saisie.ambiance === undefined) out.ambiance = gouts.fiche.ambiance;
  return Object.keys(out).length ? out : null;
}
