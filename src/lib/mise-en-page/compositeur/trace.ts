/**
 * LA TRACE D'UNE ANALYSE (C12 × C20, 30/11/2026) : ce que la machine a décidé pour un dossier, et pourquoi, gardé en base.
 *
 * Mathias : « j'aimerais qu'il m'explique comment il a fait pour sélectionner certaines photos, comment il a fait pour en enlever
 * d'autres. On doit les enregistrer pour créer notre algorithme et l'améliorer. » Jusqu'ici tout vivait dans le navigateur (IndexedDB
 * `bj-mep-composer`) : sur un autre poste, personne ne pouvait dire pourquoi une photo avait été gardée ou laissée.
 *
 * La trace porte, pour CHAQUE photo du dossier : son état (posée, couverture, réserve, écartée), sa raison en mots d'atelier, la raison
 * technique, les règles citées, la note S-001, les cinq notes et leurs crans, la série, le chapitre, la place (planche, côté, gabarit)
 * et les tags lus quand ils sont connus. Puis le journal des décisions, le contrôle, les chapitres, la fiche (saisie, devinée,
 * effective), la taille demandée et obtenue, et les couvertures proposées.
 *
 * Elle ne porte JAMAIS un pixel, ni une boîte de visage, ni rien qui reconnaisse quelqu'un (D29 : on COMPTE les visages, on ne reconnaît
 * personne). Module pur : ni React, ni réseau, ni horloge (la date est passée par l'appelant). Rangée dans `mep_instantanes` sous une
 * clé à elle (`PREFIXE_CLE_TRACE` + la clé d'écran), une ligne par composition : l'historique permet de comparer deux versions des règles.
 */

import type { Magazine } from "../magazine";
import { isValidNumeroToken } from "@/lib/atelier/tokenForme";
import { versionReglages } from "../editeur/reglages";
import { devinerFiche, ficheEffective, lireFiche } from "./fiche";
import { appliquerCorrections } from "./index";
import { REGLAGES_COMPO, REGLAGES_POSE, REGLAGES_V2 } from "./reglagesCompositeur";
import { SENS_CLASSES } from "./choixGabarit";
import {
  NOMS_NOTES,
  type Ajustement, type ChapitreCompo, type Controle, type Cran, type Decision, type EntreeCompo, type EtatPhoto, type Faute, type Fiche,
  type PhotoChoisie, type PhotoCompo, type Profil, type ReglagesV2, type ResultatCompo,
} from "./types";

export const FORMAT_TRACE = "bj-trace-analyse";
export const VERSION_TRACE = 1;
/** La clé d'une trace dans `mep_instantanes.cle` : ce préfixe + la clé d'écran du projet (`dossier:<token>`, `edition:<e>:<m>`, `libre:<id>`). */
export const PREFIXE_CLE_TRACE = "trace:";
/** Les bornes : un dossier de 3 000 photos tient (≈ 600 octets par photo), au-delà la trace est refusée, jamais tronquée en silence. */
export const TRACE_OCTETS_MAX = 2_500_000;
export const TRACE_PHOTOS_MAX = 3000;
export const TRACE_DECISIONS_MAX = 5000;
const TEXTE_MAX = 400;
const COURT_MAX = 80;

const ETATS: readonly EtatPhoto[] = ["posee", "couverture", "reserve", "ecartee"];
const CRANS: readonly Cran[] = ["faible", "correcte", "bonne", "forte"];

/* ─────────────────────────── le format ─────────────────────────── */

export type NoteTrace = { valeur: number; cran: Cran };
/** Ce qu'on sait d'une photo sans la regarder : mesures locales et lecture IA. Un champ absent = inconnu, jamais zéro. */
export type TagsTrace = {
  /** Netteté du sujet rapportée à la médiane du lot (1 = la médiane). */
  nettete?: number;
  /** Gris moyen 0-255 et parts écrêtées (mesure locale A3). */
  lumiere?: { moyenne: number; noirs: number; blancs: number };
  /** Visages COMPTÉS par le détecteur (D29 : un nombre, jamais une boîte ni une identité). */
  visages: number;
  /* la lecture IA */
  interet?: number;
  role?: string;
  plan?: string;
  momentJournee?: string;
  ambiance?: string;
  personnes?: string;
  personnesNombre?: number;
  forceImage?: number;
};
export type PlaceTrace = {
  /** L'index de la planche dans le magazine (0 = page 1). */
  planche: number;
  cote: "double" | "gauche" | "droite" | "couverture";
  gabarit: string;
  /** La place en mots (« double 3 (ouverture) »). */
  mots?: string;
};
export type PhotoTrace = {
  id: string;
  nom: string;
  etat: EtatPhoto;
  raison: string;
  detail: string;
  regles: string[];
  /** La note S-001 (0 à 1). */
  note: number;
  notes?: Partial<Record<(typeof NOMS_NOTES)[number], NoteTrace>>;
  cause?: string;
  placement?: string;
  serie?: { id: string; type: string; elue: boolean };
  chapitre: number | null;
  date: string | null;
  place?: PlaceTrace;
  tags?: TagsTrace;
  /* 01/12 (volet « Pourquoi ») : ce que la lecture IA dit de la photo, en mots ; absent = pas lu, jamais deviné */
  /** Le sujet lu par l'IA (« deux enfants sur un ponton »). */
  sujet?: string;
  /** Le motif (DA-19, « jardin japonais »), normalisé. */
  motif?: string;
  /** La ville du GPS (Geoapify), un fait. */
  ville?: string;
};
/**
 * 01/12 (C23, volet « Pourquoi ») : LA raison d'une double, en UN format (fiche `docs/moteur/couches/C24-trace-des-doubles.md`).
 * `planche` = l'index dans le magazine proposé (0 = page 1). `pourquoi` = la phrase de la trame (`PourquoiDouble.phrase`, v2 seulement),
 * `regles` ses règles. `gabarits` : une entrée par partie posée (une double ; deux pour une double en deux pages), le retenu, sa raison,
 * son niveau (sous `niveauGraphique`) et les DEUX suivants écartés avec la règle qui les a écartés, en mots simples.
 */
export type DoubleTrace = {
  planche: number;
  pourquoi?: string;
  regles?: string[];
  gabarits: { cote: "double" | "gauche" | "droite"; retenu: string; raison: string; niveau?: number; ecartes: { id: string; raison: string }[] }[];
};
/** Une couverture proposée : ses photos, sa raison, ses règles ; le type et la place (« active », « proposee », « retiree ») quand le
 *  compositeur les dit (`propositionsCouverture`, C22). */
export type CouvertureTrace = { premiere: string[]; quatrieme: string[]; raison: string; regles: string[]; gabarit?: string; type?: string; place?: string };

export type TraceAnalyse = {
  format: typeof FORMAT_TRACE;
  version: typeof VERSION_TRACE;
  /** L'heure de la composition (ISO), passée par l'appelant. */
  quand: string;
  /** La version du registre des règles (`versionRegles()`), celle des réglages de l'éditeur (`versionReglages()`), et l'empreinte des
   *  seuils du compositeur : deux traces de mêmes versions ont été décidées par les mêmes règles. */
  versionRegles: string;
  versionReglages: string;
  versionCompositeur: { moteur: 1 | 2; seuils: string };
  reglagesV2: ReglagesV2 | null;
  /** Le coût payé à l'IA pour cette analyse, quand il est connu. */
  dollars?: number;
  fiche: { saisie: Fiche; devinee: Fiche; effective: Fiche };
  corrections: { tags: number; coeurs: number; gardees: number; ecartees: number; sorties: number };
  taille: { demandee: "machine" | "tout" | number; composee: "tout" | number; origine: ResultatCompo["origineTaille"]; pages: number; pagesCommandees: number | null; ajustement: Ajustement | null };
  profil: Profil;
  sobre: boolean;
  chapitres: ChapitreCompo[];
  /** Le compte par état (le même que celui de la sélection). */
  compte: Record<EtatPhoto, number>;
  photos: PhotoTrace[];
  decisions: Decision[];
  /** Combien de décisions n'ont pas tenu dans la borne (0 d'ordinaire). */
  decisionsTronquees: number;
  controle: Controle;
  couverture: { premiere: string[]; quatrieme: string[] } | null;
  couverturesProposees: CouvertureTrace[];
  lectureDouteuse: { photos: number; raison: string } | null;
  /** 01/12 (C23) : la raison de chaque double et de son gabarit (facultatif : une trace d'avant ne l'a pas). */
  doubles?: DoubleTrace[];
  /** 01/12 : le sens des classes de forme G, M, D citées dans les décisions de la trame (« pleine_et_libre (M, fond perdu) »). */
  classes?: Record<"G" | "M" | "D", string>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** La clé d'écran d'un projet, telle que la fabrique `cleLocale` (sauvegardeClient.ts) : `dossier:<token>`, `edition:<uuid>:<uuid>`,
 *  `libre:<id>`. Rien d'autre n'entre dans `mep_instantanes.cle` par la route des traces. */
export function cleEcranValide(c: unknown): c is string {
  if (typeof c !== "string" || c.length > 120) return false;
  if (c.startsWith("dossier:")) return isValidNumeroToken(c.slice("dossier:".length));
  const e = /^edition:([0-9a-f-]{36}):([0-9a-f-]{36})$/i.exec(c);
  if (e) return UUID.test(e[1]) && UUID.test(e[2]);
  return /^libre:[A-Za-z0-9_-]{1,80}$/.test(c);
}

/* ─────────────────────────── fabriquer ─────────────────────────── */

const court = (s: unknown, n = TEXTE_MAX): string => (typeof s === "string" ? s : "").slice(0, n);
const r3 = (v: number): number => Math.round(v * 1000) / 1000;

/** L'empreinte des seuils du compositeur (FNV-1a, comme `versionReglages`) : `c` + 8 chiffres hexadécimaux. */
export function versionSeuilsCompositeur(): string {
  const tables: Record<string, Readonly<Record<string, unknown>>> = { compo: REGLAGES_COMPO, pose: REGLAGES_POSE, v2: REGLAGES_V2 };
  const s = Object.keys(tables).sort().map((t) => Object.keys(tables[t]).sort().map((k) => `${t}.${k}=${JSON.stringify(tables[t][k])}`).join(";")).join("|");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return `c${h.toString(16).padStart(8, "0")}`;
}

/** « S3 · quasi_identiques · l'élue » → { id, type, elue }. */
function lireSerie(s: string | undefined): PhotoTrace["serie"] {
  if (!s) return undefined;
  const [id, type, elue] = s.split(" · ");
  return id ? { id: court(id, COURT_MAX), type: court(type ?? "", COURT_MAX), elue: !!elue } : undefined;
}

/** Où chaque photo est posée dans le magazine : planche, côté, gabarit. */
export function placesDuMagazine(m: Magazine): Map<string, PlaceTrace> {
  const out = new Map<string, PlaceTrace>();
  m.planches.forEach((pl, i) => {
    for (const [cote, d] of [["double", pl.double], ["gauche", pl.gauche], ["droite", pl.droite]] as const) {
      for (const a of d?.photos ?? []) if (a.photoId && !out.has(a.photoId)) out.set(a.photoId, { planche: i, cote, gabarit: d!.templateId });
    }
  });
  for (const a of m.couverture?.photos ?? []) if (a.photoId && !out.has(a.photoId)) out.set(a.photoId, { planche: -1, cote: "couverture", gabarit: m.couverture!.templateId });
  return out;
}

function tagsDe(p: PhotoCompo, lumi: { moyenne: number; noirs: number; blancs: number } | undefined): TagsTrace {
  const t: TagsTrace = { visages: p.visages.length };
  if (Number.isFinite(p.netteteRel)) t.nettete = r3(p.netteteRel);
  if (lumi && [lumi.moyenne, lumi.noirs, lumi.blancs].every(Number.isFinite)) t.lumiere = { moyenne: r3(lumi.moyenne), noirs: r3(lumi.noirs), blancs: r3(lumi.blancs) };
  const ia = p.ia;
  if (ia) {
    if (Number.isFinite(ia.interet)) t.interet = r3(ia.interet);
    if (ia.role) t.role = court(ia.role, COURT_MAX);
    if (ia.plan) t.plan = ia.plan;
    if (ia.momentJournee) t.momentJournee = ia.momentJournee;
    if (ia.ambiance) t.ambiance = ia.ambiance;
    if (ia.personnes) t.personnes = ia.personnes;
    if (typeof ia.personnesNombre === "number" && Number.isFinite(ia.personnesNombre)) t.personnesNombre = ia.personnesNombre;
    if (typeof ia.forceImage === "number" && Number.isFinite(ia.forceImage)) t.forceImage = r3(ia.forceImage);
  }
  return t;
}

/** Une proposition de couverture, lue sans rien supposer de sa forme (le champ `couverturesProposees` du résultat est facultatif). */
function lireProposition(x: unknown): CouvertureTrace | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string").slice(0, 12).map((s) => court(s, COURT_MAX)) : []);
  const premiere = ids(o.premiere).length ? ids(o.premiere) : ids(o.photos);
  if (!premiere.length) return null;
  const raison = [o.raison, o.pourquoi, o.phrase, o.detail].find((v): v is string => typeof v === "string" && !!v.trim()) ?? "";
  const gabarit = [o.gabarit, o.templateId].find((v): v is string => typeof v === "string" && !!v);
  const regles = ids(o.regles).length ? ids(o.regles) : [...new Set(court(raison).match(/\b(?:M|S|N|DA|P\d?|C\d*)-\d+\b/g) ?? [])].slice(0, 12);
  return {
    premiere, quatrieme: ids(o.quatrieme), raison: court(raison), regles, ...(gabarit ? { gabarit: court(gabarit, COURT_MAX) } : {}),
    ...(typeof o.type === "string" && o.type ? { type: court(o.type, COURT_MAX) } : {}), ...(typeof o.place === "string" && o.place ? { place: court(o.place, COURT_MAX) } : {}),
  };
}

export type OptionsTrace = {
  /** La version du registre des règles (`versionRegles()`, lue au serveur ; le navigateur la tient de la page). */
  versionRegles: string;
  /** L'heure de la composition (ISO). */
  quand: string;
  /** Les mesures locales du lot, pour la lumière (`etat.lecture.mesures`). */
  mesures?: Readonly<Record<string, { lumi?: { moyenne: number; noirs: number; blancs: number } } | undefined>>;
  dollars?: number;
};

/**
 * LA TRACE d'une composition aboutie. `entree` est l'entrée passée à `composer` (avant les corrections de l'atelier : elles sont
 * réappliquées ici comme `composer` le fait, pour lire les mêmes tags). Déterministe : la même entrée et le même résultat rendent la même
 * trace, à la date près.
 */
export function traceDe(r: ResultatCompo, entree: EntreeCompo, o: OptionsTrace): TraceAnalyse {
  const e = entree.v2 ? appliquerCorrections(entree) : entree;
  const devinee = devinerFiche(e.photos, e.voyage);
  const saisie = lireFiche(entree.fiche);
  const choisies = new Map<string, PhotoChoisie>(r.selection.photos.map((p) => [p.id, p]));
  const places = placesDuMagazine(r.jet.magazine);
  const photos: PhotoTrace[] = [];
  const compte: Record<EtatPhoto, number> = { posee: 0, couverture: 0, reserve: 0, ecartee: 0 };
  const vues = new Set<string>();
  for (const p of e.photos.slice(0, TRACE_PHOTOS_MAX)) {
    if (vues.has(p.id)) continue;
    vues.add(p.id);
    const c = choisies.get(p.id);
    const notes: PhotoTrace["notes"] = c?.notes ? Object.fromEntries(NOMS_NOTES.map((k) => [k, { valeur: r3(c.notes![k].valeur), cran: c.notes![k].cran }])) : undefined;
    const place = places.get(p.id);
    const t: PhotoTrace = c
      ? {
        id: p.id, nom: court(p.nom, 200), etat: c.etat, raison: court(c.raison), detail: court(c.detail ?? ""), regles: c.regles.slice(0, 20).map((x) => court(x, COURT_MAX)),
        note: r3(c.note), chapitre: c.chapitre, date: p.date,
        ...(notes ? { notes } : {}), ...(c.cause ? { cause: c.cause } : {}), ...(c.placement ? { placement: court(c.placement) } : {}),
        ...(lireSerie(c.serie) ? { serie: lireSerie(c.serie) } : {}),
        ...(place && (c.etat === "posee" || c.etat === "couverture") ? { place: { ...place, ...(c.place ? { mots: court(c.place, COURT_MAX) } : {}) } } : {}),
        tags: tagsDe(p, o.mesures?.[p.id]?.lumi),
        ...luDe(p),
      }
      /* jamais vu : la composition n'a pas lu la photo (ne devrait pas arriver : `charger` lit toutes les photos de l'entrée) */
      : { id: p.id, nom: court(p.nom, 200), etat: "ecartee", raison: "Hors composition", detail: "absente de la sélection du compositeur", regles: ["M-02"], note: 0, chapitre: p.chapitre, date: p.date, tags: tagsDe(p, o.mesures?.[p.id]?.lumi) };
    compte[t.etat]++;
    photos.push(t);
  }
  /* C22 (un autre chantier, 30/11) : `propositionsCouverture` ; `couverturesProposees` reste lu si un résultat le porte. Forme jamais supposée */
  const brutes = r as unknown as { propositionsCouverture?: unknown; couverturesProposees?: unknown };
  const source = Array.isArray(brutes.propositionsCouverture) ? brutes.propositionsCouverture : Array.isArray(brutes.couverturesProposees) ? brutes.couverturesProposees : [];
  const propositions = source.map(lireProposition).filter((x): x is CouvertureTrace => !!x).slice(0, 12);
  const decisions = r.decisions.slice(0, TRACE_DECISIONS_MAX).map((d) => ({ quoi: court(d.quoi, 200), ou: court(d.ou, 200), detail: court(d.detail), regles: d.regles.slice(0, 20).map((x) => court(x, COURT_MAX)) }));
  const faute = (f: Faute): Faute => ({ faute: court(f.faute, 200), ou: court(f.ou, 200), detail: court(f.detail), regle: court(f.regle, COURT_MAX) });
  const c = entree.corrections;
  const doubles = doublesDe(r);
  return {
    format: FORMAT_TRACE, version: VERSION_TRACE, quand: o.quand,
    versionRegles: court(o.versionRegles, COURT_MAX), versionReglages: versionReglages(),
    versionCompositeur: { moteur: r.version ?? 1, seuils: versionSeuilsCompositeur() },
    reglagesV2: entree.v2 ?? null,
    ...(typeof o.dollars === "number" && Number.isFinite(o.dollars) ? { dollars: Math.round(o.dollars * 10000) / 10000 } : {}),
    fiche: { saisie, devinee, effective: ficheEffective(lireFiche(e.fiche), devinee) },
    corrections: { tags: Object.keys(c?.tags ?? {}).length, coeurs: c?.marques?.coeurs?.length ?? 0, gardees: c?.marques?.gardees?.length ?? 0, ecartees: c?.marques?.ecartees?.length ?? 0, sorties: c?.marques?.sorties?.length ?? 0 },
    taille: { demandee: saisie.taille ?? "machine", composee: r.taille, origine: r.origineTaille, pages: r.pages, pagesCommandees: entree.pagesCommandees ?? null, ajustement: r.ajustement },
    profil: r.profil, sobre: r.sobre,
    chapitres: r.chapitres.map((x) => ({ numero: x.numero, titre: court(x.titre, 200), statut: court(x.statut, 200), repli: court(x.repli, 200) })),
    compte, photos, decisions, decisionsTronquees: Math.max(0, r.decisions.length - decisions.length),
    controle: { fautes: r.controle.fautes.map(faute), signaux: r.controle.signaux.map(faute) },
    couverture: r.couverture ? { premiere: [...r.couverture.premiere], quatrieme: [...r.couverture.quatrieme] } : null,
    couverturesProposees: propositions.length ? propositions
      : r.couverture ? [{ premiere: [...r.couverture.premiere], quatrieme: [...r.couverture.quatrieme], raison: "La couverture posée par la machine", regles: ["M-03", "M-04"] }] : [],
    lectureDouteuse: entree.lectureDouteuse ? { photos: entree.lectureDouteuse.photos, raison: court(entree.lectureDouteuse.raison) } : null,
    ...(doubles.length ? { doubles } : {}),
    classes: { ...SENS_CLASSES },
  };
}

/** Le sujet, le motif et la ville d'une photo, quand ils sont connus (jamais une chaîne vide). */
function luDe(p: PhotoCompo): Pick<PhotoTrace, "sujet" | "motif" | "ville"> {
  const v = (x: string | null | undefined): string | null => (typeof x === "string" && x.trim() ? court(x.trim(), COURT_MAX) : null);
  const sujet = v(p.ia?.sujet), motif = v(p.ia?.motif), ville = v(p.ville);
  return { ...(sujet ? { sujet } : {}), ...(motif ? { motif } : {}), ...(ville ? { ville } : {}) };
}

/** Les doubles de la trace (C23) : la phrase de la trame et la raison des gabarits, rangées par planche. */
function doublesDe(r: ResultatCompo): DoubleTrace[] {
  const parPlanche = new Map<number, DoubleTrace>();
  const de = (n: number): DoubleTrace => {
    let d = parPlanche.get(n);
    if (!d) { d = { planche: n, gabarits: [] }; parPlanche.set(n, d); }
    return d;
  };
  for (const x of r.doubles ?? []) {
    const d = de(x.planche);
    if (x.phrase) d.pourquoi = court(x.phrase);
    if (x.regles.length) d.regles = x.regles.slice(0, 20).map((y) => court(y, COURT_MAX));
  }
  for (const g of r.gabarits ?? []) de(g.planche).gabarits.push({
    cote: g.cote, retenu: court(g.retenu, COURT_MAX), raison: court(g.raison), ...(typeof g.niveau === "number" ? { niveau: g.niveau } : {}),
    ecartes: g.ecartes.slice(0, 2).map((e) => ({ id: court(e.id, COURT_MAX), raison: court(e.raison) })),
  });
  return [...parPlanche.values()].sort((a, b) => a.planche - b.planche).slice(0, 400);
}

/* ─────────────────────────── relire (jamais cru du navigateur ni de la base) ─────────────────────────── */

export type LectureTrace = { ok: true; trace: TraceAnalyse } | { ok: false; raison: string };

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const chaine = (v: unknown, max = TEXTE_MAX): v is string => typeof v === "string" && v.length <= max;
const nombre = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const chaines = (v: unknown, n = 50): v is string[] => Array.isArray(v) && v.length <= n && v.every((x) => chaine(x, COURT_MAX));
const tailleValide = (v: unknown): boolean => v === "tout" || (nombre(v) && Number.isInteger(v) && v > 0 && v <= 400);

function photoValide(p: unknown): p is PhotoTrace {
  if (!estObjet(p)) return false;
  if (!chaine(p.id, COURT_MAX) || !p.id || !chaine(p.nom, 200) || !ETATS.includes(p.etat as EtatPhoto)) return false;
  if (!chaine(p.raison) || !chaine(p.detail) || !chaines(p.regles, 20) || !nombre(p.note)) return false;
  if (!(p.chapitre === null || (nombre(p.chapitre) && Number.isInteger(p.chapitre)))) return false;
  if (!(p.date === null || chaine(p.date, 40))) return false;
  if (p.notes !== undefined) {
    if (!estObjet(p.notes)) return false;
    for (const [k, n] of Object.entries(p.notes)) if (!(NOMS_NOTES as readonly string[]).includes(k) || !estObjet(n) || !nombre(n.valeur) || !CRANS.includes(n.cran as Cran)) return false;
  }
  if (p.serie !== undefined && !(estObjet(p.serie) && chaine(p.serie.id, COURT_MAX) && chaine(p.serie.type, COURT_MAX) && typeof p.serie.elue === "boolean")) return false;
  if (p.place !== undefined && !(estObjet(p.place) && nombre(p.place.planche) && ["double", "gauche", "droite", "couverture"].includes(p.place.cote as string) && chaine(p.place.gabarit, COURT_MAX))) return false;
  if (p.tags !== undefined) {
    if (!estObjet(p.tags) || !nombre(p.tags.visages)) return false;
    /* D29 : un nombre de visages, jamais une boîte ni un descripteur */
    for (const [k, v] of Object.entries(p.tags)) {
      if (k === "lumiere") { if (!(estObjet(v) && Object.keys(v).length === 3 && nombre(v.moyenne) && nombre(v.noirs) && nombre(v.blancs))) return false; }
      else if (!(nombre(v) || chaine(v, COURT_MAX))) return false;
    }
  }
  for (const k of ["cause", "placement"] as const) if (p[k] !== undefined && !chaine(p[k])) return false;
  for (const k of ["sujet", "motif", "ville"] as const) if (p[k] !== undefined && !(chaine(p[k], COURT_MAX) && p[k] !== "")) return false;
  return true;
}
const COTES_DOUBLE = ["double", "gauche", "droite"];
const doubleValide = (d: unknown): boolean => estObjet(d) && nombre(d.planche) && Number.isInteger(d.planche) && d.planche >= 0
  && (d.pourquoi === undefined || chaine(d.pourquoi)) && (d.regles === undefined || chaines(d.regles, 20))
  && Object.keys(d).every((k) => ["planche", "pourquoi", "regles", "gabarits"].includes(k))
  && Array.isArray(d.gabarits) && d.gabarits.length <= 2 && d.gabarits.every((g) => estObjet(g)
    && Object.keys(g).every((k) => ["cote", "retenu", "raison", "niveau", "ecartes"].includes(k))
    && COTES_DOUBLE.includes(g.cote as string) && chaine(g.retenu, COURT_MAX) && chaine(g.raison)
    && (g.niveau === undefined || (g.niveau === 1 || g.niveau === 2 || g.niveau === 3))
    && Array.isArray(g.ecartes) && g.ecartes.length <= 2 && g.ecartes.every((e) => estObjet(e) && Object.keys(e).length === 2 && chaine(e.id, COURT_MAX) && chaine(e.raison)));
const decisionValide = (d: unknown): boolean => estObjet(d) && chaine(d.quoi, 200) && chaine(d.ou, 200) && chaine(d.detail) && chaines(d.regles, 20);
const fauteValide = (f: unknown): boolean => estObjet(f) && chaine(f.faute, 200) && chaine(f.ou, 200) && chaine(f.detail) && chaine(f.regle, COURT_MAX);

/**
 * Relit une trace venue d'ailleurs (le corps d'une requête, une ligne de la base) : la forme entière, les bornes (`TRACE_OCTETS_MAX`,
 * `TRACE_PHOTOS_MAX`, `TRACE_DECISIONS_MAX`), aucune clé inconnue à la racine. Rend la trace, jamais une exception.
 */
export function lireTrace(x: unknown): LectureTrace {
  let octets: number;
  try { octets = JSON.stringify(x)?.length ?? 0; } catch { return { ok: false, raison: "illisible" }; }
  if (octets > TRACE_OCTETS_MAX) return { ok: false, raison: "trop_lourde" };
  if (!estObjet(x)) return { ok: false, raison: "pas_un_objet" };
  if (x.format !== FORMAT_TRACE) return { ok: false, raison: "format" };
  if (x.version !== VERSION_TRACE) return { ok: false, raison: "version" };
  const connues = new Set(["format", "version", "quand", "versionRegles", "versionReglages", "versionCompositeur", "reglagesV2", "dollars", "fiche", "corrections", "taille", "profil", "sobre", "chapitres", "compte", "photos", "decisions", "decisionsTronquees", "controle", "couverture", "couverturesProposees", "lectureDouteuse", "doubles", "classes"]);
  if (Object.keys(x).some((k) => !connues.has(k))) return { ok: false, raison: "cle_inconnue" };
  if (!chaine(x.quand, 40) || !Number.isFinite(Date.parse(x.quand))) return { ok: false, raison: "quand" };
  if (!chaine(x.versionRegles, COURT_MAX) || !chaine(x.versionReglages, COURT_MAX)) return { ok: false, raison: "versions" };
  if (!estObjet(x.versionCompositeur) || (x.versionCompositeur.moteur !== 1 && x.versionCompositeur.moteur !== 2) || !chaine(x.versionCompositeur.seuils, COURT_MAX)) return { ok: false, raison: "versions" };
  if (!(x.reglagesV2 === null || estObjet(x.reglagesV2))) return { ok: false, raison: "reglages" };
  if (x.dollars !== undefined && !nombre(x.dollars)) return { ok: false, raison: "dollars" };
  if (!estObjet(x.fiche) || !estObjet(x.fiche.saisie) || !estObjet(x.fiche.devinee) || !estObjet(x.fiche.effective)) return { ok: false, raison: "fiche" };
  if (!estObjet(x.corrections) || !["tags", "coeurs", "gardees", "ecartees", "sorties"].every((k) => nombre((x.corrections as Record<string, unknown>)[k]))) return { ok: false, raison: "corrections" };
  const t = x.taille;
  if (!estObjet(t) || !(t.demandee === "machine" || tailleValide(t.demandee)) || !tailleValide(t.composee) || !["commandee", "machine", "choisie"].includes(t.origine as string) || !nombre(t.pages) || !(t.pagesCommandees === null || nombre(t.pagesCommandees))) return { ok: false, raison: "taille" };
  if (!(t.ajustement === null || estObjet(t.ajustement))) return { ok: false, raison: "taille" };
  if (!chaine(x.profil, COURT_MAX) || typeof x.sobre !== "boolean") return { ok: false, raison: "profil" };
  if (!Array.isArray(x.chapitres) || x.chapitres.length > 200 || !x.chapitres.every((c) => estObjet(c) && nombre(c.numero) && chaine(c.titre, 200) && chaine(c.statut, 200) && chaine(c.repli, 200))) return { ok: false, raison: "chapitres" };
  if (!estObjet(x.compte) || !ETATS.every((k) => nombre((x.compte as Record<string, unknown>)[k]))) return { ok: false, raison: "compte" };
  if (!Array.isArray(x.photos) || x.photos.length > TRACE_PHOTOS_MAX) return { ok: false, raison: "photos" };
  if (!x.photos.every(photoValide)) return { ok: false, raison: "photo" };
  if (new Set(x.photos.map((p) => (p as PhotoTrace).id)).size !== x.photos.length) return { ok: false, raison: "photo_en_double" };
  if (!Array.isArray(x.decisions) || x.decisions.length > TRACE_DECISIONS_MAX || !x.decisions.every(decisionValide)) return { ok: false, raison: "decisions" };
  if (!nombre(x.decisionsTronquees)) return { ok: false, raison: "decisions" };
  const ct = x.controle;
  if (!estObjet(ct) || !Array.isArray(ct.fautes) || !Array.isArray(ct.signaux) || ct.fautes.length + ct.signaux.length > 2000 || !ct.fautes.every(fauteValide) || !ct.signaux.every(fauteValide)) return { ok: false, raison: "controle" };
  if (!(x.couverture === null || (estObjet(x.couverture) && chaines(x.couverture.premiere, 12) && chaines(x.couverture.quatrieme, 12)))) return { ok: false, raison: "couverture" };
  if (!Array.isArray(x.couverturesProposees) || x.couverturesProposees.length > 12 || !x.couverturesProposees.every((c) => estObjet(c) && chaines(c.premiere, 12) && chaines(c.quatrieme, 12) && chaine(c.raison) && chaines(c.regles, 50) && (c.gabarit === undefined || chaine(c.gabarit, COURT_MAX)) && (c.type === undefined || chaine(c.type, COURT_MAX)) && (c.place === undefined || chaine(c.place, COURT_MAX)))) return { ok: false, raison: "couvertures" };
  if (!(x.lectureDouteuse === null || (estObjet(x.lectureDouteuse) && nombre(x.lectureDouteuse.photos) && chaine(x.lectureDouteuse.raison)))) return { ok: false, raison: "lecture" };
  if (x.doubles !== undefined && !(Array.isArray(x.doubles) && x.doubles.length <= 400 && x.doubles.every(doubleValide))) return { ok: false, raison: "doubles" };
  if (x.classes !== undefined && !(estObjet(x.classes) && Object.keys(x.classes).length === 3 && ["G", "M", "D"].every((k) => chaine((x.classes as Record<string, unknown>)[k], COURT_MAX)))) return { ok: false, raison: "classes" };
  return { ok: true, trace: x as unknown as TraceAnalyse };
}

/* ─────────────────────────── relire pour l'écran ─────────────────────────── */

/**
 * Ce que l'écran « Posées et laissées » sait montrer, refait depuis une trace : quand le navigateur n'a pas de proposition à lui pour ce
 * dossier (autre poste, cache vidé), la page se remplit depuis la base au lieu de rester vide.
 */
export function resultatDeTrace(t: TraceAnalyse): Pick<ResultatCompo, "selection" | "chapitres" | "controle" | "couverture" | "profil" | "sobre" | "taille" | "origineTaille" | "ajustement"> {
  const photos: PhotoChoisie[] = t.photos.map((p) => ({
    id: p.id, etat: p.etat, chapitre: p.chapitre, raison: p.raison, detail: p.detail, regles: [...p.regles], note: p.note,
    ...(p.place?.mots ? { place: p.place.mots } : {}),
    ...(p.cause ? { cause: p.cause as PhotoChoisie["cause"] } : {}),
    ...(p.placement ? { placement: p.placement } : {}),
    ...(p.serie ? { serie: `${p.serie.id} · ${p.serie.type}${p.serie.elue ? " · l'élue" : ""}` } : {}),
  }));
  return {
    selection: { photos, compte: { ...t.compte } }, chapitres: t.chapitres.map((c) => ({ ...c })), controle: { fautes: [...t.controle.fautes], signaux: [...t.controle.signaux] },
    couverture: t.couverture, profil: t.profil, sobre: t.sobre, taille: t.taille.composee, origineTaille: t.taille.origine, ajustement: t.taille.ajustement,
  };
}

/** La valeur de `mep_instantanes.version` d'une trace : le format, puis la version des règles (pour comparer deux versions en SQL). */
export const versionColonneTrace = (t: TraceAnalyse): string => `trace-v${t.version} ${t.versionRegles || "sans-regles"}`;
