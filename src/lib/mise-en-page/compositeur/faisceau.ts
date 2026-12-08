/**
 * LA POSE EN FAISCEAU (06/12/2026, lots F1 et F2, CG-132 à CG-136), sous le réglage `faisceau` de `ReglagesV2`, allumé NULLE PART dans
 * l'éditeur (seul `scripts/magazine-a-z.ts --faisceau` le joue). Plan : `design-explorations/refonte-moteur-2026-12-03/audit/faisceau-plan.md`.
 *
 * Le glouton pose chaque double l'une après l'autre et garde la meilleure ICI ; une forme un peu moins bonne ici peut laisser une meilleure
 * double ensuite (une répétition évitée, un fond de moins). Le faisceau garde `B` suites de doubles et essaie `K` formes par planche ; chaque
 * suite paie un COÛT LOCAL (ce que la planche vaut seule) et un COÛT DE PASSAGE (ce qu'elle fait à sa voisine). Ce module porte ces deux
 * coûts, en ENTIERS (× 1e6 : aucun arrondi flottant ne départage deux suites). Le parcours est dans `pose.ts` (`poserEnFaisceau`).
 *
 * Module pur : ni React, ni réseau, ni horloge, ni hasard.
 */

import { REGLAGES_FAISCEAU_POSE } from "./reglagesCompositeur";

const F = REGLAGES_FAISCEAU_POSE;
/** Les coûts sont des entiers : un point = un million. */
export const ECHELLE_COUT = 1_000_000;
const entier = (x: number): number => (Number.isFinite(x) ? Math.round(x * ECHELLE_COUT) : Number.MAX_SAFE_INTEGER);

/** CG-132 : K et B d'une valeur du réglage (`true` = les réglages de départ). Entiers, 1 au moins. */
export function faisceauDe(v: boolean | { K?: number; B?: number } | undefined | null): { K: number; B: number } {
  const o = typeof v === "object" && v ? v : {};
  const n = (x: number | undefined, d: number) => Math.max(1, Math.floor(typeof x === "number" && Number.isFinite(x) ? x : d));
  return { K: n(o.K, F.K), B: n(o.B, F.B) };
}

/** Ce que le coût local lit d'une planche posée. */
export type MesureLocale = {
  /** les fautes dures de la planche, comptées comme la pose (`fautesDuresDe` et le pli) */
  fautes: readonly string[];
  /** la note de la pose (P-14, P-21), somme des parties */
  score: number;
  /** les pages que M-07 habillerait d'un fond (CG-71) */
  unies: number;
  /** les photos mal placées (CG-29, CG-30, CG-31) */
  malPlacees: number;
  /** les rôles de la trame non tenus (CG-72) */
  rolesNonTenus: number;
};

/** CG-16 : une page en blanc mort ne compte qu'un quart de faute (comme à la pose). */
const estBlancMort = (f: string): boolean => /blanc mort/.test(f);

/** CG-133 : LE COÛT LOCAL d'une planche, en entier. */
export function coutLocal(m: MesureLocale): number {
  const durs = m.fautes.filter((f) => !estBlancMort(f)).length, morts = m.fautes.length - durs;
  return entier(F.W_DUR * durs) + entier(F.W_BLANC_MORT * morts) + entier(m.score) + entier(F.W_UNIE * m.unies) + entier(F.W_PLACE * m.malPlacees) + entier(F.W_ROLE * m.rolesNonTenus);
}

/** Ce que le coût de passage lit d'une planche posée. */
export type InfoPassage = {
  /** les gabarits posés (double, ou gauche et droite) */
  gabarits: readonly string[];
  /** la trame veut la même forme (répétition voulue, série N-17) */
  repetitionVoulue: boolean;
  /** pages unies (fond de M-07 à venir) */
  unies: number;
  /** double forte (B-FORTE) : une ouverture, ou une page imprimée à 90 % ou plus */
  forte: boolean;
  /** l'idée de la planche est une ouverture de chapitre */
  ouverture: boolean;
  /** une planche intérieure (ni la page 1 ni la dernière) */
  interieure: boolean;
  /** les photos posées sur la planche */
  photos: number;
};

/** L'état couleur d'une suite (F2) : les pages unies déjà posées sur les planches intérieures. */
export type EtatCouleur = { unies: number };

/**
 * CG-134 à CG-136 : LE COÛT DE PASSAGE de `avant` à `ici`, en entier. `ouvertureApres` : la planche suivante de la trame est une ouverture
 * (B-VOISIN lui refuserait son fond à côté d'une page unie) ; `profondsMax` : le quota de profonds de M-07 (CG-74).
 */
export function coutDePassage(avant: InfoPassage | null, ici: InfoPassage, couleur: EtatCouleur, ouvertureApres: boolean, profondsMax: number): number {
  let c = 0;
  /* CG-134 (N-11 bis, N-17) : jamais le même gabarit sur la planche voisine, sauf une répétition voulue */
  if (avant && !ici.repetitionVoulue && !avant.repetitionVoulue && ici.gabarits.some((g) => avant.gabarits.includes(g))) c += entier(F.W_VOISINE);
  if (ici.unies > 0 && ici.interieure) {
    /* CG-135 (B-VOISIN) : un fond à côté d'un fond, ou d'une ouverture qui en voudrait un */
    if ((avant && avant.interieure && (avant.unies > 0 || avant.ouverture)) || ouvertureApres) c += entier(F.W_FOND_VOISIN);
    /* CG-135 (B-FORTE) : un fond juste après une double forte */
    if (avant && avant.interieure && avant.forte) c += entier(F.W_FOND_FORTE);
    /* CG-135 (CG-74, B-BUDGET) : chaque fond au-delà du quota de profonds */
    const depasse = Math.max(0, couleur.unies + ici.unies - Math.max(profondsMax, couleur.unies));
    c += entier(F.W_PROFOND_QUOTA * depasse);
  }
  /* CG-136 (CG-78) : deux doubles d'une seule photo de suite */
  if (avant && avant.interieure && ici.interieure && avant.photos === 1 && ici.photos === 1) c += entier(F.W_SEULE);
  return c;
}

/** L'état couleur après la planche `ici`. */
export const couleurApres = (c: EtatCouleur, ici: InfoPassage): EtatCouleur => ({ unies: c.unies + (ici.interieure ? ici.unies : 0) });
