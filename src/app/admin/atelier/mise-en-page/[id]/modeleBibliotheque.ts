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
import { fondReleve, ficheBibliotheque } from "@/lib/mise-en-page/bibliotheque";
import type { Cible } from "@/lib/mise-en-page/editeur";
import { dispositionDe, templateParId, type Disposition, type Planche } from "@/lib/mise-en-page/magazine";
import {
  REGLAGES_GABARIT, baseDeId, reglagesDeId, reglagesPropres, reglerGabaritAvecBilan, zonesTexte,
  type FondCote, type ReglageTexte, type ReglagesGabarit, type ZoneTexte,
} from "@/lib/mise-en-page/reglagesGabarit";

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

/* ─────────────────────────── les réglages, lus par la scène (le fond au bord de la page, la barre du texte) ─────────────────────────── */

/**
 * Le fond d'une page vu de la scène : sa valeur LUE SUR LA PLANCHE (`Planche.fond`, ce qui est peint : le rôle `nuit` est « inversé », une autre
 * couleur « couleur », rien « aucun »), si le gabarit se règle (`reglerGabarit` refuse une page vide ou retouchée : le fond passe alors par
 * `colorerFond`, sans « inversé »), et la recette à écrire pour changer CE côté. Les réglages de l'id parlent le repère du gabarit ; le miroir (M)
 * retourne la planche sans les réécrire : on ne garde donc d'un côté déjà réglé que ce qui dit encore ce que la planche montre.
 */
export function fondDeCote(pl: Planche, cible: Cible, cote: "gauche" | "droite"): { valeur: FondCote; reglable: boolean; recette: (v: FondCote) => ReglagesGabarit } {
  const d = dispositionDe(pl, cible);
  const t = d && !d.cadres ? templateParId(baseDeId(d.templateId)) : null;
  const reglable = !!d && !!t && d.photos.length > 0;
  const r = (d && !d.cadres ? reglagesDeId(d.templateId) : null) ?? {};
  const lire = (c: "gauche" | "droite"): FondCote => { const x = pl.fond?.[c]; return !x ? "aucun" : x === REGLAGES_GABARIT.ROLE_INVERSE ? "inverse" : "couleur"; };
  const autre = (c: "gauche" | "droite") => (c === "gauche" ? "droite" : "gauche");
  const recette = (v: FondCote): ReglagesGabarit => {
    const { fond: _f, ...reste } = r;
    void _f;
    /* une page n'a qu'un repère (`droite`) */
    if (!t || t.portee === "page") return avecFond(reste, "droite", v);
    const fond: { gauche?: FondCote; droite?: FondCote } = {};
    for (const s of ["gauche", "droite"] as const) {
      const k = d?.miroir ? autre(s) : s;
      if (s === cote) fond[k] = v;
      else if (r.fond?.[k] && r.fond[k] === lire(s)) fond[k] = r.fond[k];
    }
    return reglagesPropres({ ...reste, fond });
  };
  return { valeur: lire(cote), reglable, recette };
}

/** La zone de réglage du n-ième cadre de texte POSÉ d'une disposition (une zone masquée n'a plus de cadre : elle ne compte pas). */
export type ZoneDuTexte = { zone: ZoneTexte; reglages: ReglagesGabarit; reglage: ReglageTexte; forme: string | null; nonTenus: { mot: string; phrase: string }[]; miroir: boolean };
export function zoneDuTexte(d: Disposition | null, index: number, cible: Cible): ZoneDuTexte | null {
  if (!d || d.cadres) return null;
  const base = baseDeId(d.templateId);
  const t = templateParId(base);
  if (!t) return null;
  const reglages = reglagesDeId(d.templateId) ?? {};
  const posees = zonesTexte(t).filter((z) => reglages.textes?.[z.zone]?.present !== false);
  const zone = posees[index];
  if (!zone) return null;
  const bilan = reglerGabaritAvecBilan(t, reglages, { fondCouleur: fondReleve(base) }).nonTenus;
  const nonTenus = nonTenusEnMots(bilan).get(zone.zone) ?? [];
  const forme = ficheBibliotheque(base)?.textes[zone.zone]?.forme ?? null;
  /* le décalage s'écrit dans le repère du gabarit : une page gauche, ou une double retournée, le lit en miroir */
  return { zone, reglages, reglage: reglages.textes?.[zone.zone] ?? {}, forme, nonTenus, miroir: cible === "gauche" || (cible === "double" && !!d.miroir) };
}
