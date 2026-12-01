/**
 * Le panneau « Gabarits » (01/12/2026, fiche C23 §7), son modèle PUR : lister la bibliothèque pour la page ou la double sélectionnée
 * (même nombre de photos, orientations compatibles, filtres courts), ranger les variantes sous la tête de leur type, et dire en mots courts
 * ce que les réglages d'un gabarit changent. Rien n'est écrit ici : les gestes (`choisirGabarit`, `reglerGabarit`) partent de l'écran.
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import {
  FORMES_RELEVEES, TONS_RELEVES, gabaritBibliotheque, listerBibliotheque, photosVontAuGabarit,
  type FamilleBib, type LigneBibliotheque,
} from "@/lib/mise-en-page/bibliotheque";
import type { NiveauGraphique } from "@/lib/mise-en-page/etiquettes";
import { reglagesPropres, type FondCote, type ReglageTexte, type ReglagesGabarit } from "@/lib/mise-en-page/reglagesGabarit";

/* ─────────────────────────── les mots ─────────────────────────── */

export const FAMILLES_BIB: readonly { f: FamilleBib; mot: string }[] = [
  { f: "demi-page", mot: "Demi-page" }, { f: "pli", mot: "Pli" }, { f: "page", mot: "Page" }, { f: "ossature", mot: "Ossature" },
];
const MOT_FAMILLE: Record<FamilleBib, string> = { "demi-page": "Demi-page", pli: "Pli", page: "Page", ossature: "Ossature" };
const MOT_FORME: Record<string, string> = {
  grille: "Grille", "heros-details": "Héros et détails", panoramique: "Panoramique", "pleine-page": "Pleine page", portrait: "Portrait",
  "scene-angles": "Scène, angles", "texte-fort": "Texte fort",
};
const MOT_TON: Record<string, string> = {
  artistique: "Artistique", classique: "Classique", editorial: "Éditorial", sobre: "Sobre", soiree: "Soirée", "tres-crea": "Très créatif",
};
const MOT_ORIENTATION = { P: "Verticale", L: "Horizontale", C: "Carrée" } as const;
const MOT_ROLE = { principale: "Principale", accompagnement: "Accompagnement", detail: "Détail" } as const;
const MOT_TEXTE: Record<string, string> = {
  "titre-geant": "Titre géant", titre: "Titre", numero: "Numéro", chapeau: "Chapeau", citation: "Citation", colonne: "Colonne", legende: "Légende",
};
const MOT_ROLE_TEXTE = { titre: "Titre", texte: "Texte", legende: "Légende" } as const;

export const motFamille = (f: FamilleBib): string => MOT_FAMILLE[f];
export const motForme = (f: string): string => MOT_FORME[f] ?? f;
export const motTon = (t: string): string => MOT_TON[t] ?? t;
export const motOrientation = (o: "P" | "L" | "C"): string => MOT_ORIENTATION[o];
export const motRolePhoto = (r: "principale" | "accompagnement" | "detail"): string => MOT_ROLE[r];
/** Le nom d'une zone de texte : sa forme relevée (« Chapeau »), sinon son rôle (« Titre »). */
export const motZone = (forme: string | null, role: "titre" | "texte" | "legende"): string => (forme ? MOT_TEXTE[forme] : undefined) ?? MOT_ROLE_TEXTE[role];

export const TONS: readonly { t: string; mot: string }[] = TONS_RELEVES.map((t) => ({ t, mot: motTon(t) }));
export const FORMES: readonly { f: string; mot: string }[] = FORMES_RELEVEES.map((f) => ({ f, mot: motForme(f) }));

/** Le nom court d'un gabarit de la bibliothèque : sa famille, son nombre de photos (« Demi-page · 2 photos »). */
export const nomCourtBib = (l: Pick<LigneBibliotheque, "famille" | "nbPhotos">): string =>
  `${MOT_FAMILLE[l.famille]} · ${l.nbPhotos} ${l.nbPhotos > 1 ? "photos" : "photo"}`;

/** L'empreinte courte d'un id (« 198d7e » dans `PB1-DP-198d7e~V305#0g`) : de quoi distinguer deux fiches de même nom. */
export const codeCourt = (id: string): string => id.replace(/^[A-Z0-9]+-[A-Z]+-/, "").replace(/\+f.*$/, "");

/* ─────────────────────────── les filtres ─────────────────────────── */

export type FiltresEcran = {
  famille: FamilleBib | null;
  /** Le nombre de photos voulu ; null = tous. Au départ : celui de la page. */
  nb: number | null;
  niveaux: readonly NiveauGraphique[];
  ton: string | null;
  forme: string | null;
  surPhoto: boolean;
  /** Seulement ce qui va aux photos posées (orientations, plages de proportions : CG-02). */
  convient: boolean;
};

export const filtresDeDepart = (nb: number): FiltresEcran => ({ famille: null, nb: nb > 0 ? nb : null, niveaux: [], ton: null, forme: null, surPhoto: false, convient: true });

/** Vrai si un filtre autre que celui de départ est posé (pour proposer « Tout effacer »). */
export const filtresChanges = (f: FiltresEcran, depart: FiltresEcran): boolean =>
  f.famille !== depart.famille || f.nb !== depart.nb || f.niveaux.length > 0 || f.ton !== null || f.forme !== null || f.surPhoto !== depart.surPhoto || f.convient !== depart.convient;

/** Un type de la bibliothèque tel que la liste le montre : sa tête (ou, à défaut, la première variante qui passe les filtres) et ses membres. */
export type GroupeBib = { type: string; tete: LigneBibliotheque; membres: LigneBibliotheque[] };

/**
 * Les gabarits de la bibliothèque pour cette portée, rangés par TYPE : une vignette par type, ses variantes dessous (`membres`).
 * `rapports` : ceux des photos posées, dans l'ordre (la photo i va au cadre i), pour « Convient ».
 */
export function groupesBibliotheque(f: FiltresEcran, portee: "page" | "double", rapports: readonly number[]): GroupeBib[] {
  const lignes = listerBibliotheque({
    variantes: true, portee, ...(f.famille ? { famille: f.famille } : {}), ...(f.nb !== null ? { nbPhotos: f.nb } : {}),
    ...(f.niveaux.length ? { niveau: f.niveaux } : {}), ...(f.ton ? { ton: [f.ton] } : {}), ...(f.forme ? { forme: [f.forme] } : {}), ...(f.surPhoto ? { texteSurPhoto: true } : {}),
  });
  const parType = new Map<string, LigneBibliotheque[]>();
  for (const l of lignes) {
    if (f.convient && rapports.length && photosVontAuGabarit(gabaritBibliotheque(l.id)!, rapports) !== null) continue;
    parType.set(l.type, [...(parType.get(l.type) ?? []), l]);
  }
  return [...parType].map(([type, membres]) => ({ type, tete: membres.find((m) => m.id === type) ?? membres[0], membres }));
}

/** Les familles qui existent pour cette portée (un pli n'est jamais une page) : les options du filtre « Famille ». */
export function famillesPour(portee: "page" | "double"): readonly { f: FamilleBib; mot: string }[] {
  const presentes = new Set(listerBibliotheque({ variantes: true, portee }).map((l) => l.famille));
  return FAMILLES_BIB.filter((x) => presentes.has(x.f));
}

/** Les photos vont-elles à ce gabarit ? (la règle CG-02 du moteur) */
export const convientAuxPhotos = (id: string, rapports: readonly number[]): boolean => {
  const t = gabaritBibliotheque(id);
  return !t || !rapports.length || photosVontAuGabarit(t, rapports) === null;
};

/* ─────────────────────────── les réglages ─────────────────────────── */

export const MOT_FOND: Record<FondCote, string> = { aucun: "Aucun", couleur: "Couleur", inverse: "Inversé" };

/** Les réglages avec un seul changement ; le résultat est canonique (`reglagesPropres`), vide = l'origine. */
export function avecMiroir(r: ReglagesGabarit, miroir: boolean): ReglagesGabarit {
  const { miroir: _m, ...reste } = r;
  void _m;
  return reglagesPropres(miroir ? { ...reste, miroir: true } : reste);
}
export function avecFond(r: ReglagesGabarit, cote: "gauche" | "droite", v: FondCote | null): ReglagesGabarit {
  const fond = { ...(r.fond ?? {}) };
  if (v) fond[cote] = v; else delete fond[cote];
  const { fond: _f, ...reste } = r;
  void _f;
  return reglagesPropres(fond.gauche || fond.droite ? { ...reste, fond } : reste);
}
export function avecTexte(r: ReglagesGabarit, zone: number, patch: Partial<ReglageTexte>): ReglagesGabarit {
  const textes = { ...(r.textes ?? {}) };
  textes[zone] = { ...(textes[zone] ?? {}), ...patch };
  return reglagesPropres({ ...r, textes });
}

/**
 * Ce que le moteur n'a pas pu tenir (`nonTenus`, des phrases), en trois mots, rangé par zone de texte (rang 0, 1, …) ; la clé -1 : hors zone.
 * La phrase entière reste à l'infobulle.
 */
export function nonTenusEnMots(phrases: readonly string[]): Map<number, { mot: string; phrase: string }[]> {
  const out = new Map<number, { mot: string; phrase: string }[]>();
  for (const phrase of phrases) {
    const z = /^zone de texte (\d+)/.exec(phrase);
    const cle = z ? Number(z[1]) - 1 : -1;
    const mot = /plus grande que sa page/.test(phrase) ? "Trop grand"
      : /sans photo à recouper/.test(phrase) ? "Rien à recouper"
      : /contredit l'ordre/.test(phrase) ? "Ordre des calques"
      : /n'en a que/.test(phrase) ? "Zone absente"
      : /déjà réglé/.test(phrase) ? "Déjà réglé"
      : "Non tenu";
    out.set(cle, [...(out.get(cle) ?? []), { mot, phrase }]);
  }
  return out;
}
