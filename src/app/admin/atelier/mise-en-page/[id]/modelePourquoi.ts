/**
 * Le volet « Pourquoi » (01/12/2026), son modèle PUR : à partir de la TRACE d'une composition (`compositeur/trace.ts`) et de la double
 * sélectionnée, ce qu'on peut dire en français courant : le rôle de la double, pourquoi ces photos sont ensemble, pourquoi ce gabarit,
 * les fautes du contrôle, ce qu'on sait de chaque photo, et les photos du même moment laissées ailleurs.
 *
 * Mathias : « j'ai du mal à visualiser le choix des photos sur chaque page et pourquoi elles sont choisies ensemble… il ne faut pas que
 * ce soit opaque. » Lecture seule : rien n'est écrit, rien n'est deviné. Ce que la trace ne porte pas (le sujet d'une photo, le lieu,
 * la phrase « pourquoi ensemble » du compositeur) n'est PAS inventé : la ligne n'existe pas.
 *
 * Module pur : ni React, ni réseau, ni horloge. Aucun import de `compositeur/trace` en valeur (types seulement) : le navigateur ne
 * charge ici que `notes.ts` (les quarts du lot, les mêmes que ceux du compositeur) et la liste des cinq notes.
 */

import { cranDe, quarts } from "@/lib/mise-en-page/compositeur/notes";
import { NOMS_NOTES, type Cran, type Decision, type Faute } from "@/lib/mise-en-page/compositeur/types";
import type { PhotoTrace, TraceAnalyse } from "@/lib/mise-en-page/compositeur/trace";

/* ─────────────────────────── les mots ─────────────────────────── */

export const MOT_CRAN: Record<Cran, string> = { forte: "Forte", bonne: "Bonne", correcte: "Correcte", faible: "Faible" };
const RANG: Record<Cran, number> = { faible: 0, correcte: 1, bonne: 2, forte: 3 };
export const NOM_NOTE: Record<(typeof NOMS_NOTES)[number], string> = { gens: "Gens", image: "Image", histoire: "Histoire", unicite: "Unicité", technique: "Technique" };

/** Le rôle d'une double : le mot court et, dessous, ce que ça veut dire (2 à 6 mots). Les clés sont celles des « idées » de la trame. */
const ROLES: Record<string, { mot: string; sens: string }> = {
  ouverture: { mot: "Ouverture", sens: "Ouvre le chapitre" },
  itineraire: { mot: "Itinéraire", sens: "Les étapes et leurs dates" },
  pano: { mot: "Panorama", sens: "Une photo sur deux pages" },
  double_paysage: { mot: "Panorama", sens: "Une photo sur deux pages" },
  deux_pleines: { mot: "Deux pleines pages", sens: "Une pleine page chacune" },
  trois_bandes: { mot: "Trois bandes", sens: "Trois photos en bandes" },
  seule: { mot: "Photo seule", sens: "Seule sur sa page" },
  pleine_et_bandes: { mot: "Pleine et bandes", sens: "Une pleine, des bandes autour" },
  pleine_et_hautes: { mot: "Pleine et hautes", sens: "Une pleine, des hautes autour" },
  pleine_et_libre: { mot: "Pleine et libre", sens: "Une pleine, le reste libre" },
  hautes_et_bandes: { mot: "Hautes et bandes", sens: "Des photos du même format" },
  bandes_et_bandes: { mot: "Bandes", sens: "Des photos du même format" },
  hautes_et_hautes: { mot: "Hautes", sens: "Des photos du même format" },
  libre: { mot: "Moment libre", sens: "Le moment tel quel" },
  serie: { mot: "Série", sens: "La série reste ensemble" },
  dense: { mot: "Dense", sens: "Moment chargé, beaucoup de photos" },
  page1: { mot: "Première page", sens: "La plus forte des premiers moments" },
  derniere: { mot: "Dernière page", sens: "Les gens ensemble, en fin de voyage" },
  couverture: { mot: "Couverture", sens: "La photo qui ouvre le magazine" },
};

/** Les types de série, en mots. Un type inconnu s'affiche tel quel. */
const TYPE_SERIE: Record<string, string> = { angles: "angles différents", quasi_identiques: "presque identiques" };

/**
 * Le libellé court d'une règle, tiré du REGISTRE (`libelleRegle`, `regles/registre.ts`) et non recopié : il est rendu par le serveur dans la page
 * (`data-libelles-regles`, le navigateur n'importe jamais le registre entier) et passé ici en `EntreePourquoi.libelle`. Hors registre (P-…, R…) : null,
 * l'écran affiche alors le code nu. Sans résolveur (harnais), aucun libellé.
 */
export type LibelleRegle = (code: string) => string | null;

const MAJ = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
/** « interieur » → « Intérieur », « golden_hour » → « Golden hour » : les valeurs de la lecture IA, en mots. */
const MOMENTS_IA: Record<string, string> = { interieur: "Intérieur", exterieur: "Extérieur", nuit: "Nuit", jour: "Jour", aube: "Aube", crepuscule: "Crépuscule" };
const motIA = (s: string): string => MOMENTS_IA[s] ?? MAJ(s.replace(/_/g, " "));

export const nomCourt = (nom: string): string => (nom.split(/[\\/]/).pop() ?? nom).replace(/\.[a-z0-9]{2,5}$/i, "");

/* ─────────────────────────── le format de sortie ─────────────────────────── */

export type Ligne = { mot: string; detail?: string };
export type RegleVue = { code: string; texte: string | null };
export type NoteVue = { nom: string; cran: Cran };
export type CartePhoto = {
  id: string;
  nom: string;
  /** Faux : la photo est sur la double mais la trace ne la connaît pas (ajoutée à la main depuis). */
  dansLaTrace: boolean;
  /** « Forte », « Bonne », « Correcte », « Faible » : la note S-001 rangée dans les quarts du lot (null sans trace). */
  mot: { texte: string; cran: Cran } | null;
  /** Ce qui la porte : les notes forte ou bonne, les plus hautes d'abord (la meilleure seule si aucune ne l'est). */
  porte: string[];
  notes: NoteVue[];
  /** Ce que la lecture IA a vu, en mots. */
  lu: string[];
  /** « Page droite · G-P1-b ». */
  place: string | null;
  /** La raison de la trace, déjà en mots d'atelier (« Double 2, à côté d'une pleine page »). */
  raison: string | null;
  regles: RegleVue[];
  serie: string | null;
  /** 01/12 (C24) : ce que la trace sait de la photo en plus (le sujet lu par l'IA, le motif, la ville du GPS) ; null = pas lu, jamais deviné. */
  sujet: string | null;
  motif: string | null;
  ville: string | null;
};
export type Laissee = {
  id: string;
  nom: string;
  /** « En réserve », « Écartée », « Double 4 », « En couverture ». */
  etat: string;
  /** Vers quelle planche aller (index) quand elle est ailleurs dans le magazine ; null sinon. */
  vers: number | null;
  raison: string;
  regles: RegleVue[];
  ecart: string;
};
export type RaisonGabarit = {
  retenu: string; raison: string; ecartes: { gabarit: string; pourquoi: string }[];
  /** 01/12 : le niveau graphique du retenu (le plus haut des parties), la règle qui a écarté chaque suivant, en tête de sa raison (« CG-10 · … »). */
  niveau?: number | null;
  ecartesVus?: { gabarit: string; pourquoi: string; regle: string | null }[];
};
export type FauteVue = { texte: string; detail: string; regle: RegleVue; dur: boolean };
export type Fraicheur = "ok" | "retouchee" | "autre-version";

export type Pourquoi = {
  fraicheur: Fraicheur;
  /** La planche dans la trace (peut différer de l'index actuel si des planches ont bougé) ; null si introuvable. */
  indexTrace: number | null;
  role: { mot: string; sens: string } | null;
  chapitre: string | null;
  /** Pourquoi ces photos sont ensemble. */
  ensemble: Ligne[];
  /** Pourquoi ce gabarit : ce que la trace en dit. */
  gabarit: { ids: Ligne[]; lignes: Ligne[]; regles: RegleVue[]; raison: RaisonGabarit | null };
  fautes: FauteVue[];
  photos: CartePhoto[];
  laissees: Laissee[];
  /** Combien d'autres photos du même moment ne tiennent pas dans la liste. */
  plusLaissees: number;
  /** Les règles qui ont composé la double (décision de la planche). */
  regles: RegleVue[];
  /** 01/12 (C24) : la phrase de la trame sur cette double (`doubles[].pourquoi`), et le sens des classes de forme G, M, D qu'elle cite. */
  phrase: string | null;
  phraseRegles: RegleVue[];
  classes: Ligne[];
};

/* ─────────────────────────── les bornes ─────────────────────────── */

/** « Le même moment » : une photo prise à moins de dix minutes de la première ou de la dernière de la double. */
export const FENETRE_MOMENT_S = 600;
export const LAISSEES_MAX = 8;
const MEME_MINUTE_S = 90;
const MEME_MOMENT_S = 30 * 60;

/* ─────────────────────────── le calcul ─────────────────────────── */

const regleVue = (code: string, lib?: LibelleRegle): RegleVue => ({ code, texte: lib?.(code) ?? null });
const regles = (liste: readonly string[], lib?: LibelleRegle): RegleVue[] => [...new Set(liste)].map((c) => regleVue(c, lib));
const dateMs = (d: string | null): number | null => {
  if (!d) return null;
  const t = Date.parse(d);
  return Number.isFinite(t) ? t : null;
};
const pluriel = (n: number, s: string, p = `${s}s`): string => `${n} ${n > 1 ? p : s}`;
const minutes = (s: number): string => (s < 90 ? `${Math.max(1, Math.round(s))} s` : `${Math.round(s / 60)} min`);

/** Le mot de la note S-001 : les quarts du lot, comme les cinq notes (`N-40`). Le lot = les photos non écartées de la trace. */
function crans(trace: TraceAnalyse): (v: number) => Cran {
  const q = quarts(trace.photos.filter((p) => p.etat !== "ecartee").map((p) => p.note));
  return (v) => cranDe(v, q);
}

function luDe(p: PhotoTrace): string[] {
  const t = p.tags;
  if (!t) return [];
  const out: string[] = [];
  if (t.plan) out.push(`Plan ${t.plan}`);
  if (typeof t.personnesNombre === "number") out.push(t.personnesNombre === 0 ? "Sans personne" : pluriel(t.personnesNombre, "personne"));
  else if (t.personnes) out.push(`Personnes : ${t.personnes}`);
  if (t.visages > 0 && t.personnesNombre !== t.visages) out.push(pluriel(t.visages, "visage"));
  if (t.momentJournee) out.push(motIA(t.momentJournee));
  if (t.ambiance) out.push(`Ambiance ${t.ambiance}`);
  if (t.role) out.push(`Rôle IA : ${t.role}`);
  return out;
}

function lieuDe(p: PhotoTrace): string | null {
  const pl = p.place;
  if (!pl) return null;
  const cote = pl.cote === "gauche" ? "Page gauche" : pl.cote === "droite" ? "Page droite" : pl.cote === "double" ? "Double page" : "Couverture";
  return `${cote} · ${pl.gabarit}`;
}

function carte(p: PhotoTrace, cran: (v: number) => Cran, lib?: LibelleRegle): CartePhoto {
  const notes: NoteVue[] = p.notes ? NOMS_NOTES.filter((k) => p.notes?.[k]).map((k) => ({ nom: NOM_NOTE[k], cran: p.notes![k]!.cran })) : [];
  const classees = p.notes ? NOMS_NOTES.filter((k) => p.notes?.[k]).sort((a, b) => p.notes![b]!.valeur - p.notes![a]!.valeur) : [];
  const fortes = classees.filter((k) => RANG[p.notes![k]!.cran] >= RANG.bonne).slice(0, 3);
  const porte = (fortes.length ? fortes : classees.slice(0, 1)).map((k) => NOM_NOTE[k]);
  const c = cran(p.note);
  return {
    id: p.id, nom: nomCourt(p.nom), dansLaTrace: true, mot: { texte: MOT_CRAN[c], cran: c }, porte, notes, lu: luDe(p), place: lieuDe(p),
    raison: p.raison || null, regles: regles(p.regles, lib),
    sujet: p.sujet ?? null, motif: p.motif ?? null, ville: p.ville ?? null,
    serie: p.serie ? `Série ${p.serie.id}${p.serie.type ? `, ${TYPE_SERIE[p.serie.type] ?? p.serie.type}` : ""}${p.serie.elue ? " · l'élue" : ""}` : null,
  };
}

const carteInconnue = (id: string, nom: string): CartePhoto => ({
  id, nom: nomCourt(nom), dansLaTrace: false, mot: null, porte: [], notes: [], lu: [], place: null, raison: null, regles: [], serie: null, sujet: null, motif: null, ville: null,
});

/** Le rôle d'une double, lu dans le « (idée) » du mot de place (« double 3 (dense) ») ou dans le mot lui-même (« page 1 »). */
function roleDe(mots: string[], couverture: boolean): { cle: string } | null {
  if (couverture) return { cle: "couverture" };
  for (const m of mots) {
    const x = /\(([a-z_]+)\)/.exec(m);
    if (x) return { cle: x[1] };
    if (/^page 1\b/.test(m)) return { cle: "page1" };
    if (/^dernière page\b/.test(m)) return { cle: "derniere" };
  }
  return null;
}

/** Le mot d'un cadrage de la décision de la planche : « (M, fond perdu) » → « Fond perdu ». */
const fondPerdu = (detail: string): boolean => /\([^)]*fond perdu[^)]*\)/.test(detail);

/** Les fautes d'une double (`ou` : « double 3 »). */
function fautesDe(trace: TraceAnalyse, ou: string[], lib?: LibelleRegle): FauteVue[] {
  const vues = new Set<string>();
  const out: FauteVue[] = [];
  const ajouter = (f: Faute, dur: boolean) => {
    if (!ou.includes(f.ou.toLowerCase())) return;
    const cle = `${dur}|${f.faute}|${f.detail}`;
    if (vues.has(cle)) return;
    vues.add(cle);
    out.push({ texte: MAJ(f.faute), detail: f.detail, regle: regleVue(f.regle, lib), dur });
  };
  for (const f of trace.controle.fautes) ajouter(f, true);
  for (const f of trace.controle.signaux) ajouter(f, false);
  return out;
}

/**
 * La raison du gabarit, SI la trace la porte : le champ `doubles` de la trace (01/12, C23 ; format unique écrit dans
 * `docs/moteur/couches/C24-trace-des-doubles.md` et relu par `lireTrace`). Une entrée par planche ; une double en deux pages a deux
 * gabarits (gauche, droite), dits ensemble. Une trace d'avant n'a pas `doubles` : null, rien n'est inventé.
 */
export function lireRaisonGabarit(trace: TraceAnalyse, indexTrace: number, nomDe?: (id: string) => string | null, lib?: LibelleRegle): RaisonGabarit | null {
  const d = trace.doubles?.find((x) => x.planche === indexTrace);
  if (!d || !d.gabarits.length) return null;
  const cote = (c: string): string => (c === "gauche" ? "page gauche : " : c === "droite" ? "page droite : " : "");
  const plusieurs = d.gabarits.length > 1;
  /* `PAGES[a|b]` : les deux pages d'une double posée en pages ; un gabarit réglé garde son nom de base */
  const nom = (id: string): string => id.replace(/^PAGES\[(.*)\]$/, "$1").split("|").map((x) => nomDe?.(x.replace(/@R1\..*$/, "")) ?? x).join(" + ");
  const retenu = d.gabarits.map((g) => nom(g.retenu)).join(" + ");
  const raison = d.gabarits.map((g) => `${plusieurs ? cote(g.cote) : ""}${g.raison}`).join(" · ");
  const ecartes = d.gabarits.flatMap((g) => g.ecartes.map((e) => ({ gabarit: nom(e.id), pourquoi: `${plusieurs ? cote(g.cote) : ""}${e.raison}` }))).slice(0, 4);
  /* la règle en tête de chaque raison d'écart (« CG-10 · pas sur la planche voisine ») : son libellé vient du registre, le reste est dit tel quel */
  const ecartesVus = d.gabarits.flatMap((g) => g.ecartes.map((e) => {
    const m = /^([A-Z]{1,3}-?\d+[a-z]?)\s*·\s*(.*)$/.exec(e.raison);
    return { gabarit: nom(e.id), pourquoi: `${plusieurs ? cote(g.cote) : ""}${m ? m[2] : e.raison}`, regle: m ? (lib?.(m[1]) ?? m[1]) : null };
  })).slice(0, 4);
  const niveaux = d.gabarits.map((g) => g.niveau).filter((n): n is 1 | 2 | 3 => n !== undefined);
  return { retenu, raison, ecartes, niveau: niveaux.length ? Math.max(...niveaux) : null, ecartesVus };
}

export type EntreePourquoi = {
  trace: TraceAnalyse;
  /** L'index de la planche courante ; -1 pour la couverture à plat. */
  planche: number;
  /** Les photos posées sur la planche courante, dans l'ordre de lecture. */
  ids: readonly string[];
  /** Le nom de chaque photo du catalogue (pour une photo ajoutée depuis la trace). */
  noms: ReadonlyMap<string, string>;
  /** Le libellé court d'une règle (le registre, rendu par le serveur) ; absent : le code nu. */
  libelle?: LibelleRegle;
  /** Le nom lisible d'un gabarit par son id (la bibliothèque, le catalogue) ; absent : l'id. */
  nomGabarit?: (id: string) => string | null;
};

/** Le volet d'une double. Ne lève jamais : une trace qui ne dit rien donne des listes vides, pas une exception. */
export function pourquoiDeLaDouble(e: EntreePourquoi): Pourquoi {
  const { trace } = e;
  const lib = e.libelle;
  const cran = crans(trace);
  const couverture = e.planche < 0;
  const parId = new Map(trace.photos.map((p) => [p.id, p]));
  const actuelles = new Set(e.ids);

  /* La planche de la trace qui porte ces photos : l'index actuel s'il convient, sinon celle qui en a le plus (des planches ont pu bouger). */
  const compte = new Map<number, number>();
  for (const id of actuelles) {
    const pl = parId.get(id)?.place;
    if (pl) compte.set(pl.planche, (compte.get(pl.planche) ?? 0) + 1);
  }
  let indexTrace: number | null = null;
  let meilleur = 0;
  for (const [pl, n] of compte) if (n > meilleur || (n === meilleur && pl === e.planche)) { meilleur = n; indexTrace = pl; }
  const tracees = indexTrace === null ? [] : trace.photos.filter((p) => p.place?.planche === indexTrace && (p.etat === "posee" || p.etat === "couverture"));
  const part = actuelles.size ? meilleur / actuelles.size : 0;
  const identique = tracees.length === actuelles.size && tracees.every((p) => actuelles.has(p.id));
  const fraicheur: Fraicheur = identique ? "ok" : part >= 0.5 ? "retouchee" : "autre-version";

  const photos = e.ids.map((id) => {
    const p = parId.get(id);
    return p ? carte(p, cran, lib) : carteInconnue(id, e.noms.get(id) ?? id);
  });

  const base: Pourquoi = {
    fraicheur, indexTrace, role: null, chapitre: null, ensemble: [], gabarit: { ids: [], lignes: [], regles: [], raison: null },
    fautes: [], photos, laissees: [], plusLaissees: 0, regles: [], phrase: null, phraseRegles: [], classes: [],
  };
  /* Une double refaite depuis la trace : ses photos gardent leur carte, mais ni son rôle ni ses raisons ne sont dits (ils seraient faux). */
  if (fraicheur === "autre-version" || indexTrace === null) return base;

  /* ── le rôle ── */
  const roleCle = roleDe(tracees.map((p) => p.place?.mots ?? ""), couverture);
  const role = roleCle ? ROLES[roleCle.cle] ?? null : null;

  /* ── la décision de la planche : « planche N » (la composition), « page 1 », « dernière page » ── */
  const decisionsPlanche: Decision[] = trace.decisions.filter((d) => d.quoi === `planche ${indexTrace}`
    || (roleCle?.cle === "page1" && d.quoi === "page 1") || (roleCle?.cle === "derniere" && d.quoi === "dernière page")
    || (couverture && d.quoi === "couverture"));
  const principale = decisionsPlanche.find((d) => /^chapitre \d+$/.test(d.ou) || d.quoi === "page 1" || d.quoi === "dernière page");
  const reglesDouble = principale?.regles ?? [];

  /* ── le chapitre ── */
  const chapitres = [...new Set(tracees.map((p) => p.chapitre).filter((c): c is number => c !== null))].sort((a, b) => a - b);
  const titreDe = (n: number): string => trace.chapitres.find((c) => c.numero === n)?.titre ?? "";
  const chapitre = chapitres.length === 1
    ? `Chapitre ${chapitres[0]}${titreDe(chapitres[0]) ? ` · ${titreDe(chapitres[0])}` : ""}`
    : chapitres.length > 1 ? `Chapitres ${chapitres.join(" et ")}` : null;

  /* ── pourquoi ensemble ── */
  const ensemble: Ligne[] = [];
  if (chapitres.length === 1) ensemble.push({ mot: "Même chapitre", detail: titreDe(chapitres[0]) || `Chapitre ${chapitres[0]}` });
  else if (chapitres.length > 1) ensemble.push({ mot: "Chapitres voisins", detail: chapitres.join(" et ") });
  const dates = tracees.map((p) => dateMs(p.date)).filter((d): d is number => d !== null).sort((a, b) => a - b);
  if (dates.length >= 2) {
    const ecart = (dates[dates.length - 1] - dates[0]) / 1000;
    const memeJour = new Date(dates[0]).toDateString() === new Date(dates[dates.length - 1]).toDateString();
    if (ecart <= MEME_MINUTE_S) ensemble.push({ mot: "Même minute", detail: `${minutes(ecart)} d'écart` });
    else if (ecart <= MEME_MOMENT_S) ensemble.push({ mot: "Même moment", detail: `${minutes(ecart)} d'écart` });
    else if (memeJour) ensemble.push({ mot: "Même journée", detail: `${minutes(ecart)} d'écart` });
    else ensemble.push({ mot: "Jours différents" });
  }
  const series = new Map<string, PhotoTrace[]>();
  for (const p of tracees) if (p.serie) series.set(p.serie.id, [...(series.get(p.serie.id) ?? []), p]);
  for (const [id, liste] of series) {
    const type = liste[0].serie?.type ?? "";
    ensemble.push({ mot: `Même série ${id}`, detail: `${pluriel(liste.length, "photo")}${type ? `, ${TYPE_SERIE[type] ?? type}` : ""}` });
  }
  if (tracees.length >= 2) {
    const ambiances = new Set(tracees.map((p) => p.tags?.ambiance ?? ""));
    if (ambiances.size === 1 && [...ambiances][0]) ensemble.push({ mot: "Même ambiance", detail: [...ambiances][0] });
    const nombres = new Set(tracees.map((p) => p.tags?.personnesNombre ?? -1));
    if (nombres.size === 1 && [...nombres][0] > 0) ensemble.push({ mot: "Même groupe", detail: pluriel([...nombres][0], "personne") });
  }
  if (principale && roleCle?.cle === "ouverture" && chapitres.length === 1 && titreDe(chapitres[0])) ensemble.push({ mot: "Ouvre le chapitre", detail: titreDe(chapitres[0]) });

  /* ── pourquoi ce gabarit ── */
  const gabarits = new Map<string, string[]>();
  for (const p of tracees) {
    const pl = p.place;
    if (!pl) continue;
    const cote = pl.cote === "gauche" ? "Page gauche" : pl.cote === "droite" ? "Page droite" : pl.cote === "double" ? "Double page" : "Couverture";
    gabarits.set(pl.gabarit, [...new Set([...(gabarits.get(pl.gabarit) ?? []), cote])]);
  }
  const ids: Ligne[] = [...gabarits].map(([g, cotes]) => ({ mot: e.nomGabarit?.(g.replace(/@R1\..*$/, "")) ?? g, detail: cotes.join(" et ") }));
  const lignes: Ligne[] = [];
  if (role) lignes.push({ mot: role.mot, detail: role.sens });
  if (principale && fondPerdu(principale.detail)) lignes.push({ mot: "Fond perdu" });
  const parNom = new Map(trace.photos.map((p) => [p.id, nomCourt(p.nom)]));
  const enNoms = (s: string): string => s.replace(/(?:loc-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (id) => parNom.get(id) ?? "une photo");
  const remarques = couverture ? [] : decisionsPlanche.filter((d) => d !== principale).slice(0, 4);
  for (const d of remarques) lignes.push({ mot: "Pose", detail: enNoms(d.detail) });
  const reglesGabarit = regles([...reglesDouble, ...remarques.flatMap((d) => d.regles)], lib);

  /* ── les fautes ── */
  const ou = couverture ? ["couverture"] : [`double ${indexTrace}`, ...(indexTrace === 0 ? ["page 1"] : [])];
  const fautes = fautesDe(trace, ou, lib).map((f) => ({ ...f, detail: enNoms(f.detail) }));

  /* ── les photos du même moment, ailleurs ── */
  const laissees: Laissee[] = [];
  const bornes = tracees.map((p) => dateMs(p.date)).filter((d): d is number => d !== null);
  let plus = 0;
  if (bornes.length && !couverture) {
    const debut = Math.min(...bornes) - FENETRE_MOMENT_S * 1000, fin = Math.max(...bornes) + FENETRE_MOMENT_S * 1000;
    const ici = new Set(tracees.map((p) => p.id));
    const centre = (Math.min(...bornes) + Math.max(...bornes)) / 2;
    const voisines = trace.photos.filter((p) => {
      if (ici.has(p.id) || actuelles.has(p.id)) return false;
      const d = dateMs(p.date);
      return d !== null && d >= debut && d <= fin;
    }).sort((a, b) => {
      const ra = a.etat === "reserve" || a.etat === "ecartee" ? 0 : 1, rb = b.etat === "reserve" || b.etat === "ecartee" ? 0 : 1;
      return ra - rb || Math.abs((dateMs(a.date) ?? 0) - centre) - Math.abs((dateMs(b.date) ?? 0) - centre);
    });
    plus = Math.max(0, voisines.length - LAISSEES_MAX);
    for (const p of voisines.slice(0, LAISSEES_MAX)) {
      const d = dateMs(p.date) ?? centre;
      const dt = d < Math.min(...bornes) ? (Math.min(...bornes) - d) / 1000 : d > Math.max(...bornes) ? (d - Math.max(...bornes)) / 1000 : 0;
      const ecart = dt === 0 ? "Dans le même créneau" : `${minutes(dt)} d'écart`;
      if (p.etat === "reserve") laissees.push({ id: p.id, nom: nomCourt(p.nom), etat: "En réserve", vers: null, raison: p.raison, regles: regles(p.regles, lib), ecart });
      else if (p.etat === "ecartee") laissees.push({ id: p.id, nom: nomCourt(p.nom), etat: "Écartée", vers: null, raison: p.raison, regles: regles(p.regles, lib), ecart });
      else if (p.etat === "couverture") laissees.push({ id: p.id, nom: nomCourt(p.nom), etat: "En couverture", vers: null, raison: "Posée sur la couverture", regles: regles(p.regles, lib), ecart });
      else {
        const n = p.place?.planche ?? null;
        const meme = p.serie && tracees.some((x) => x.serie?.id === p.serie?.id);
        laissees.push({
          id: p.id, nom: nomCourt(p.nom), etat: n === null ? "Posée ailleurs" : n === 0 ? "Page 1" : `Double ${n}`, vers: n,
          raison: meme ? "Même série, posée à côté" : "Posée sur une autre double", regles: regles(p.regles, lib), ecart,
        });
      }
    }
  }

  /* C24 : la phrase de la trame sur cette double, ses règles, et le sens des classes G, M, D que les décisions de la planche citent */
  const doubleTrace = trace.doubles?.find((x) => x.planche === indexTrace);
  const citees = new Set(decisionsPlanche.flatMap((d) => [...d.detail.matchAll(/\((?:[^)]*,\s*)?([GMD])(?=[,)])/g)].map((m) => m[1])));
  const classesCitees: Ligne[] = trace.classes ? (["G", "M", "D"] as const).filter((k) => citees.has(k)).map((k) => ({ mot: `Classe ${k}`, detail: trace.classes![k] })) : [];
  return {
    ...base, role, chapitre, ensemble, gabarit: { ids, lignes, regles: reglesGabarit, raison: lireRaisonGabarit(trace, indexTrace, e.nomGabarit, lib) },
    fautes, laissees, plusLaissees: plus, regles: regles(reglesDouble, lib), phrase: doubleTrace?.pourquoi ?? null, phraseRegles: regles(doubleTrace?.regles ?? [], lib), classes: classesCitees,
  };
}
