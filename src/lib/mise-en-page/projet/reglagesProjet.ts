/**
 * LES RÉGLAGES DU PROJET, lot 1 (08/12/2026, `design-explorations/agicap-noel-2026-12-08/REGLAGES-PROJET.md`, oui de Mathias le 08/12).
 *
 * Un projet a des VALEURS (pages, combien de photos garder, part de pages folles, participants, déposants, photographe…), chacune avec
 * sa SOURCE (atelier, client, photos, machine, défaut, décision). Les règles ne changent jamais : le client change des valeurs.
 *
 * LOT 1 = LECTURE SEULE. Ce module calcule la fiche et l'Analyse l'affiche.
 * LOT 2 (08/12, CG-170 à CG-173) : `projetMoteur` rend ce que le compositeur lit (`EntreeCompo.projet`, sous le réglage `projet`) : les
 * SEULES valeurs dites par le client ou l'atelier (densité, rythme, dernière page, niveau graphique). Ce que personne n'a dit n'y entre
 * pas : la machine décide alors avec ce qu'elle a, comme pour un particulier. Projet vide = sortie d'avant, à l'octet.
 *
 * Module PUR : ni base, ni réseau, ni horloge ; importable par le navigateur et par le worker. Ne lève jamais : une entrée illisible
 * donne le défaut et une alerte.
 */

import { lireGouts } from "@/lib/collectif/gouts";
import { REGLAGES_V2 } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";
import type { AmbianceFiche, ProjetCompo } from "@/lib/mise-en-page/compositeur/types";

/* ─────────────────────────── les sources ─────────────────────────── */

/** D'où vient une valeur. L'ordre de priorité (le plus fort d'abord) : geste dans l'éditeur, atelier, proposition, client, photos,
 *  machine, défaut. « decision » : une valeur tranchée par Mathias, la même pour tous les projets. */
export type Source = "atelier" | "client" | "proposition" | "photos" | "machine" | "defaut" | "decision";
export const MOT_SOURCE: Readonly<Record<Source, string>> = {
  atelier: "atelier", client: "client", proposition: "proposition validée", photos: "photos", machine: "machine", defaut: "défaut", decision: "décision",
};
export type Valeur<T> = { valeur: T; source: Source };

/* ─────────────────────────── les réglages de départ ─────────────────────────── */

/** Les trois pastilles du client (« Plus de photos · Comme proposé · Plus d'air ») : elles ne changent que le MÉLANGE des doubles. */
export const PASTILLES = ["plus_de_photos", "comme_propose", "plus_d_air"] as const;
export type Pastille = (typeof PASTILLES)[number];
export const MOT_PASTILLE: Readonly<Record<Pastille, string>> = { plus_de_photos: "Plus de photos", comme_propose: "Comme proposé", plus_d_air: "Plus d'air" };

/** Un mélange : photos d'une double riche, d'une double aérée, part minimale d'aérées. */
export type Melange = { densiteRiche: number; densiteAeree: number; aereMin: number };

/**
 * Réglages de départ (RD), validés pour un premier banc par Mathias le 08/12 : « riche peut aller au-delà de 5 photos » (jusqu'au
 * plafond N-45, 6 avec des gens), « aéré, 2 photos, c'est bien », « 20 % aéré à peu près ». « Plus d'air » : 4 photos, 30 % d'aérées (RD).
 */
export const MELANGES: Readonly<Record<Pastille, Melange>> = {
  plus_de_photos: { densiteRiche: REGLAGES_V2.PERSONNES_MAX_DOUBLE, densiteAeree: 2, aereMin: 0.2 },
  comme_propose: { densiteRiche: 5, densiteAeree: 2, aereMin: 0.2 },
  plus_d_air: { densiteRiche: 4, densiteAeree: 2, aereMin: 0.3 },
};

export const REGLAGES_PROJET_DEPART = {
  /** RD (iconographe, oui de Mathias le 08/12) : on retient deux fois plus de photos qu'on n'en imprime, pour avoir le choix. */
  MARGE_CHOIX: 2,
  /** RD (DA) : photos d'une double folle. */
  PHOTOS_FOLLE: 3,
  /** Décision de Mathias du 08/12 : « 2 ou 3 pages folles, pas plus ». */
  FOLLES_MAX: 3,
  /** RD (DA §2) : part de doubles folles selon le ton. */
  PART_FOLLES: { sobre: 0.1, equilibre: 0.15, stylise: 0.25 } as Readonly<Record<AmbianceFiche, number>>,
  /** RD : un déposant ne dépasse pas FOIS_PART_EGALE fois sa part égale (remplace « 25 % par téléphone », refusé le 08/12). */
  FOIS_PART_EGALE: 2,
  /** Oui de Mathias du 08/12 : le photographe à l'appareil vise 30 % du livre, 20 % au moins quand il a assez de bonnes photos. */
  PHOTOGRAPHE_PART_VISEE: 0.3,
  PHOTOGRAPHE_PART_MIN: 0.2,
  /** RD : un appareil photo n'est proposé comme celui du photographe qu'à partir de cette part du lot. */
  PHOTOGRAPHE_PART_LOT_MIN: 0.05,
} as const;

/* ─────────────────────────── le calcul des photos ─────────────────────────── */

export type CalculPhotos = {
  pages: number;
  doublesCorps: number;
  pagesLibresFin: number;
  doublesComposees: number;
  folles: number;
  /** Les doubles riches, dont `denses` à la densité pleine et les autres un cran en dessous (N-47 : jamais trois denses de suite). */
  riches: number;
  denses: number;
  aerees: number;
  photosCorps: number;
  photosImprimees: number;
  photosRetenues: number;
  /** Ce que le lot permet : `photosRetenues` est borné par lui. */
  disponibles: number;
  /** Les garde-fous qui ont joué (« N-47 : 3 aérées au moins »), en mots. */
  notes: string[];
};

/**
 * Combien de photos garder pour `pages` pages intérieures (page 1 à droite, doubles, dernière page à gauche : `trame.ts`).
 * N-47 : après `CHARGEES_DE_SUITE` doubles chargées, une respiration ; jamais plus de `DENSES_DE_SUITE` denses (≥ `DENSE_MIN`) d'affilée :
 * une riche sur trois descend alors sous `DENSE_MIN`. Rend `null` pour un nombre de pages impossible (impair, ou moins de 4).
 */
export function calculerPhotos(e: { pages: number; pagesLibresFin: number; melange: Melange; partFolles: number; follesMax: number; disponibles: number; derniereAvecPhoto?: boolean }): CalculPhotos | null {
  const { pages, melange } = e;
  if (!Number.isInteger(pages) || pages < 4 || pages % 2 !== 0) return null;
  const notes: string[] = [];
  const doublesCorps = (pages - 2) / 2;
  const libres = Math.max(0, Math.min(doublesCorps, Math.floor(e.pagesLibresFin)));
  const doublesComposees = doublesCorps - libres;
  const folles = Math.max(0, Math.min(e.follesMax, Math.round(e.partFolles * doublesComposees), doublesComposees));
  const reste = doublesComposees - folles;
  const K = REGLAGES_V2.CHARGEES_DE_SUITE;
  const aereesRythme = Math.floor(reste / (K + 1));
  const aereesVoulues = Math.round(melange.aereMin * reste);
  const aerees = Math.min(reste, Math.max(aereesVoulues, aereesRythme));
  if (aereesRythme > aereesVoulues) notes.push(`N-47 : ${aereesRythme} doubles aérées au moins (une respiration après ${K} chargées)`);
  const riches = reste - aerees;
  const densiteRiche = Math.min(melange.densiteRiche, REGLAGES_V2.PERSONNES_MAX_DOUBLE);
  let denses = riches;
  let photosRiches = riches * densiteRiche;
  if (densiteRiche >= REGLAGES_V2.DENSE_MIN) {
    const D = REGLAGES_V2.DENSES_DE_SUITE;
    const cassees = Math.floor(riches / (D + 1));
    denses = riches - cassees;
    photosRiches = denses * densiteRiche + cassees * (REGLAGES_V2.DENSE_MIN - 1);
    if (cassees > 0) notes.push(`N-47 : jamais ${D + 1} doubles de ${REGLAGES_V2.DENSE_MIN} photos de suite, ${cassees} riches à ${REGLAGES_V2.DENSE_MIN - 1}`);
  }
  const page1 = 1;
  const derniere = e.derniereAvecPhoto === false ? 0 : 1;
  const photosCorps = photosRiches + aerees * melange.densiteAeree + folles * REGLAGES_PROJET_DEPART.PHOTOS_FOLLE + page1 + derniere;
  const photosImprimees = photosCorps + 2;
  const voulues = photosImprimees * REGLAGES_PROJET_DEPART.MARGE_CHOIX;
  const disponibles = Math.max(0, Math.floor(e.disponibles));
  const photosRetenues = Math.min(voulues, disponibles);
  if (disponibles < photosImprimees) notes.push(`le lot n'a que ${disponibles} photos pour ${photosImprimees} imprimées`);
  else if (disponibles < voulues) notes.push(`peu de choix : ${disponibles} photos pour ${voulues} voulues`);
  return { pages, doublesCorps, pagesLibresFin: libres, doublesComposees, folles, riches, denses, aerees, photosCorps, photosImprimees, photosRetenues, disponibles, notes };
}

/* ─────────────────────────── les gens ─────────────────────────── */

export type PhotoProjet = { id: string; personne: string; lien: string | null; appareil?: string | null };

/** La clé d'un déposant : le lien ET le nom (deux « Marie » de deux liens ne se confondent pas ; deux du même lien, si : dit en alerte). */
export const cleDeposant = (p: Pick<PhotoProjet, "personne" | "lien">): string => `${p.lien ?? ""}\u0000${p.personne.trim().toLowerCase()}`;

/** Les téléphones, reconnus au nom du modèle EXIF. Tout autre appareil nommé est un appareil photo POSSIBLE (proposé, jamais retenu seul). */
const TELEPHONE = /iphone|ipad|pixel|galaxy|\bsm-[a-z0-9]|samsung|redmi|xiaomi|\bmi \d|poco|oneplus|huawei|honor|oppo|vivo|realme|motorola|moto |nokia|sony xperia|xperia|\bcph\d|asus_|fairphone|nothing/i;
export const estTelephone = (appareil: string): boolean => TELEPHONE.test(appareil);

export type Deposants = {
  nombre: number;
  /** Ceux qui ont au moins une photo gardée par la machine. */
  actifs: number;
  /** La part maximale d'un déposant (min(100 %, FOIS_PART_EGALE / actifs)) ; null sans déposant actif. */
  plafond: number | null;
  /** Le plus gros déposant, en part du lot. */
  plusGros: { part: number; photos: number } | null;
};

export type Photographe = {
  /** L'appareil photo proposé (le plus fourni, au moins `PHOTOGRAPHE_PART_LOT_MIN` du lot), à confirmer par l'atelier (lot 4). */
  candidat: { appareil: string; photos: number; deposants: number } | null;
  /** Les appareils connus : combien de photos en disent un. */
  appareilsConnus: number;
  partVisee: number;
  partMin: number;
};

function lesGens(photos: readonly PhotoProjet[], gardees: ReadonlySet<string>): { deposants: Deposants; photographe: Photographe } {
  const parDep = new Map<string, { photos: number; gardees: number }>();
  const parApp = new Map<string, { photos: number; deps: Set<string> }>();
  let appareilsConnus = 0;
  for (const p of photos) {
    const k = cleDeposant(p);
    const d = parDep.get(k) ?? { photos: 0, gardees: 0 };
    d.photos++;
    if (gardees.has(p.id)) d.gardees++;
    parDep.set(k, d);
    const a = typeof p.appareil === "string" ? p.appareil.replace(/\s+/g, " ").trim() : "";
    if (a) {
      appareilsConnus++;
      if (!estTelephone(a)) {
        const x = parApp.get(a) ?? { photos: 0, deps: new Set<string>() };
        x.photos++;
        x.deps.add(k);
        parApp.set(a, x);
      }
    }
  }
  const actifs = [...parDep.values()].filter((d) => d.gardees > 0).length;
  const plafond = actifs > 0 ? Math.min(1, REGLAGES_PROJET_DEPART.FOIS_PART_EGALE / actifs) : null;
  let plusGros: Deposants["plusGros"] = null;
  for (const d of parDep.values()) if (!plusGros || d.photos > plusGros.photos) plusGros = { photos: d.photos, part: photos.length ? d.photos / photos.length : 0 };
  let candidat: Photographe["candidat"] = null;
  for (const [appareil, x] of [...parApp.entries()].sort((a, b) => b[1].photos - a[1].photos || a[0].localeCompare(b[0]))) {
    if (photos.length && x.photos / photos.length >= REGLAGES_PROJET_DEPART.PHOTOGRAPHE_PART_LOT_MIN) candidat = { appareil, photos: x.photos, deposants: x.deps.size };
    break;
  }
  return {
    deposants: { nombre: parDep.size, actifs, plafond, plusGros },
    photographe: { candidat, appareilsConnus, partVisee: REGLAGES_PROJET_DEPART.PHOTOGRAPHE_PART_VISEE, partMin: REGLAGES_PROJET_DEPART.PHOTOGRAPHE_PART_MIN },
  };
}

/* ─────────────────────────── les choix du projet (lot 2) ─────────────────────────── */

export const RYTHMES = ["regulier", "contraste"] as const;
export type Rythme = (typeof RYTHMES)[number];
export const MOT_RYTHME: Readonly<Record<Rythme, string>> = { regulier: "Régulier", contraste: "Contrasté" };
export const DERNIERES = ["gens", "dernier_moment"] as const;
export type Derniere = (typeof DERNIERES)[number];
export const MOT_DERNIERE: Readonly<Record<Derniere, string>> = { gens: "Les gens", dernier_moment: "Dernier moment" };
export const NIVEAUX = [1, 2, 3] as const;
export type Niveau = (typeof NIVEAUX)[number];
export const MOT_NIVEAU: Readonly<Record<Niveau, string>> = { 1: "Sobre", 2: "Décalé", 3: "Très stylé" };

/** Ce que l'ATELIER a choisi dans la fiche du projet (gardé dans le navigateur avec la fiche) ; chaque clé absente = pas choisi. */
export type SaisieProjet = { pastille?: Pastille; rythme?: Rythme; derniere?: Derniere; niveau?: Niveau };

/** Relit une saisie gardée : une clé inconnue ou une valeur hors liste est ignorée, jamais une erreur. */
export function lireSaisieProjet(x: unknown): SaisieProjet {
  if (!x || typeof x !== "object") return {};
  const o = x as Record<string, unknown>;
  const s: SaisieProjet = {};
  if ((PASTILLES as readonly unknown[]).includes(o.pastille)) s.pastille = o.pastille as Pastille;
  if ((RYTHMES as readonly unknown[]).includes(o.rythme)) s.rythme = o.rythme as Rythme;
  if ((DERNIERES as readonly unknown[]).includes(o.derniere)) s.derniere = o.derniere as Derniere;
  if ((NIVEAUX as readonly unknown[]).includes(o.niveau)) s.niveau = o.niveau as Niveau;
  return s;
}

export type ChoixProjet = { pastille: Valeur<Pastille>; rythme: Valeur<Rythme | null>; derniere: Valeur<Derniere | null>; niveau: Valeur<Niveau | null> };

/**
 * Les choix du projet et leur source : l'atelier d'abord, puis la réponse du client (« Photos ? », « Rythme ? », « Les gens ? »), sinon
 * rien (valeur null, ou « Comme proposé » pour la pastille) : la machine décide. « Les gens : fin du livre » pose la dernière page sur les
 * gens ; « groupes partout » et « quelques-uns » ne disent rien de la dernière page. Le niveau graphique n'est pas une question au client.
 */
export function choixDuProjet(gouts: unknown, saisie: SaisieProjet | undefined): ChoixProjet {
  const d = gouts !== undefined && gouts !== null ? lireGouts(gouts).duels : {};
  const pastille: Valeur<Pastille> = saisie?.pastille ? { valeur: saisie.pastille, source: "atelier" }
    : d.dense === 0 ? { valeur: "plus_d_air", source: "client" } : d.dense === 1 ? { valeur: "plus_de_photos", source: "client" }
    : { valeur: "comme_propose", source: "defaut" };
  const rythme: Valeur<Rythme | null> = saisie?.rythme ? { valeur: saisie.rythme, source: "atelier" }
    : d.rythme === 0 ? { valeur: "regulier", source: "client" } : d.rythme === 1 ? { valeur: "contraste", source: "client" }
    : { valeur: null, source: "machine" };
  const derniere: Valeur<Derniere | null> = saisie?.derniere ? { valeur: saisie.derniere, source: "atelier" }
    : d.gens === 2 ? { valeur: "gens", source: "client" } : { valeur: null, source: "machine" };
  const niveau: Valeur<Niveau | null> = saisie?.niveau ? { valeur: saisie.niveau, source: "atelier" } : { valeur: null, source: "machine" };
  return { pastille, rythme, derniere, niveau };
}

/** CG-170 : la densité d'un mélange, en photos par double : la moyenne des riches et des aérées à leur part, le plafond = une riche. */
export function densiteDuMelange(m: Melange): { moyenne: number; plafond: number } {
  return { moyenne: Math.round(((1 - m.aereMin) * m.densiteRiche + m.aereMin * m.densiteAeree) * 100) / 100, plafond: m.densiteRiche };
}

const dit = (s: Source): boolean => s === "atelier" || s === "client";

/** Ce que le compositeur lit (`EntreeCompo.projet`) : les seules valeurs DITES (atelier, client). Rien de dit = `{}`. */
export function projetMoteur(c: ChoixProjet): ProjetCompo {
  return {
    ...(dit(c.pastille.source) ? { densite: densiteDuMelange(MELANGES[c.pastille.valeur]) } : {}),
    ...(c.rythme.valeur && dit(c.rythme.source) ? { pagesFortes: c.rythme.valeur === "contraste" } : {}),
    ...(c.derniere.valeur && dit(c.derniere.source) ? { derniere: c.derniere.valeur } : {}),
    ...(c.niveau.valeur && dit(c.niveau.source) ? { niveauGraphique: c.niveau.valeur } : {}),
  };
}

/* ─────────────────────────── la fiche ─────────────────────────── */

export type EntreesProjet = {
  /** « edition » (Édition collective), « particulier » (dossier), « libre » (création libre). */
  source: "edition" | "particulier" | "libre";
  /** Le nombre de pages PAYÉ d'un dossier (`nbPagesCible`) ; null s'il n'est pas connu. */
  pagesCommandees: number | null;
  /** La pagination prévue au devis d'une édition (`collectif_editions.pagination_prevue`) ; null ou absente s'il n'y en a pas. */
  pagesPrevues?: number | null;
  /** Les pages de la proposition de la machine (repli quand personne n'a rien dit). */
  pagesMachine: number | null;
  /** Les goûts du client d'une édition (jsonb brut, relu ici par `lireGouts`). */
  gouts?: unknown;
  /** Le ton : saisi par l'atelier, ou deviné par la machine. */
  ambiance: { saisie?: AmbianceFiche; devinee?: AmbianceFiche };
  participants: { saisie?: number; devinee?: number };
  photos: readonly PhotoProjet[];
  /** Les photos que la machine garde (sa sélection) : pour compter les déposants actifs. */
  gardees: ReadonlySet<string>;
  /** Lot 2 : ce que l'atelier a choisi dans la fiche (pastille, rythme, dernière page, niveau). */
  saisie?: SaisieProjet;
};

export type FicheProjet = {
  pages: Valeur<number | null>;
  /** Lot 1 : aucun critère n'existe encore, toujours 0 (défaut). */
  pagesLibresFin: Valeur<number>;
  pastille: Valeur<Pastille>;
  /** Lot 2 : rythme, dernière page, niveau graphique ; null = la machine décide. */
  rythme: Valeur<Rythme | null>;
  derniere: Valeur<Derniere | null>;
  niveau: Valeur<Niveau | null>;
  /** Lot 2 : ce que le compositeur lira (les valeurs dites seulement). */
  moteur: ProjetCompo;
  partFolles: Valeur<number>;
  follesMax: Valeur<number>;
  participants: Valeur<number | null>;
  photos: number;
  deposants: Deposants;
  photographe: Photographe;
  /** Le calcul pour la pastille retenue, et pour les trois (le tableau de l'Analyse) ; null sans pages possibles. */
  calcul: CalculPhotos | null;
  variantes: Readonly<Record<Pastille, CalculPhotos>> | null;
  alertes: string[];
};

const entierPositif = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0;

export function ficheDuProjet(e: EntreesProjet): FicheProjet {
  const alertes: string[] = [];

  /* les pages : commandées (dossier, le client a payé) > prévues au devis (édition, l'atelier) > la machine */
  let pages: Valeur<number | null>;
  if (entierPositif(e.pagesCommandees)) pages = { valeur: e.pagesCommandees, source: "client" };
  else if (entierPositif(e.pagesPrevues)) pages = { valeur: e.pagesPrevues, source: "atelier" };
  else if (entierPositif(e.pagesMachine)) pages = { valeur: e.pagesMachine, source: "machine" };
  else pages = { valeur: null, source: "defaut" };
  if (pages.valeur !== null && (pages.valeur % 2 !== 0 || pages.valeur < 4)) alertes.push(`${pages.valeur} pages : impossible à découper en doubles`);
  if (e.source === "edition" && pages.source === "machine") alertes.push("pagination prévue absente : la machine propose la taille");

  /* la pastille, le rythme, la dernière page, le niveau : l'atelier, puis la réponse du client, sinon la machine (lot 2) */
  const choix = choixDuProjet(e.gouts, e.saisie);
  const { pastille } = choix;

  const ton: Valeur<AmbianceFiche> = e.ambiance.saisie ? { valeur: e.ambiance.saisie, source: "atelier" }
    : e.ambiance.devinee ? { valeur: e.ambiance.devinee, source: "machine" } : { valeur: "equilibre", source: "defaut" };
  const partFolles: Valeur<number> = { valeur: REGLAGES_PROJET_DEPART.PART_FOLLES[ton.valeur], source: ton.source };
  const follesMax: Valeur<number> = { valeur: REGLAGES_PROJET_DEPART.FOLLES_MAX, source: "decision" };

  const participants: Valeur<number | null> = entierPositif(e.participants.saisie) ? { valeur: e.participants.saisie, source: "atelier" }
    : entierPositif(e.participants.devinee) ? { valeur: e.participants.devinee, source: "machine" } : { valeur: null, source: "defaut" };

  const { deposants, photographe } = lesGens(e.photos, e.gardees);
  if (e.source === "edition" && e.photos.length > 0 && photographe.appareilsConnus === 0) alertes.push("appareils inconnus : la route de l'édition ne les donne pas encore");

  const pagesLibresFin: Valeur<number> = { valeur: 0, source: "defaut" };
  let variantes: Record<Pastille, CalculPhotos> | null = null;
  if (pages.valeur !== null) {
    const v = {} as Record<Pastille, CalculPhotos>;
    let ok = true;
    for (const k of PASTILLES) {
      const c = calculerPhotos({ pages: pages.valeur, pagesLibresFin: pagesLibresFin.valeur, melange: MELANGES[k], partFolles: partFolles.valeur, follesMax: follesMax.valeur, disponibles: e.photos.length });
      if (!c) { ok = false; break; }
      v[k] = c;
    }
    variantes = ok ? v : null;
  }

  return {
    pages, pagesLibresFin, pastille, rythme: choix.rythme, derniere: choix.derniere, niveau: choix.niveau, moteur: projetMoteur(choix), partFolles, follesMax, participants,
    photos: e.photos.length, deposants, photographe,
    calcul: variantes ? variantes[pastille.valeur] : null, variantes, alertes,
  };
}
