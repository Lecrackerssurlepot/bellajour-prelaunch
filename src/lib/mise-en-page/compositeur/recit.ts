/**
 * LE RÉCIT DU SÉJOUR (03/12 nuit, refonte du moteur lot B, L9 de l'architecte, §1 de l'avis du directeur artistique sur les titres),
 * sous le réglage `recit` de `ReglagesV2`, allumé NULLE PART (seul `scripts/magazine-a-z.ts --v3` le joue). Un éditeur de voyage trouve
 * d'abord la maison, puis raconte les sorties : on met les trajets à part (CG-83, GEO-01), on cherche le lieu de chaque nuit et la base
 * (CG-84, GEO-02, GEO-06), on classe chaque jour (CG-85, GEO-03), on reconnaît la forme du séjour et on en tire les chapitres, au temps
 * ET au lieu (CG-86, GEO-04), puis leur titre et les choix offerts à l'atelier (CG-87, GEO-05, TI-07, TI-12).
 *
 * Sans GPS (fichiers qui l'ont perdu), le repli est HONNÊTE : la forme est « inconnue », les chapitres se coupent au temps, les titres sont
 * des dates, des « Jour N » ou des moments ; la base ne se lit alors que si la lecture IA dit que deux photos du soir montrent la même vue
 * (`memeEndroitQue`, lecture v7, GEO-06), et elle n'a pas de nom.
 *
 * Tout ce qui est incertain est DIT (« probable », « inconnue ») ; une base probable n'est jamais affirmée. Seuils : `REGLAGES_MAGAZINE_AZ`
 * (réglages de départ, à faire valider par Mathias). Module pur : ni React, ni réseau, ni horloge.
 */

import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";

/** Ce que le récit lit d'une photo (une photo écartée n'y entre pas). */
export type PhotoRecit = {
  id: string;
  nom: string;
  /** Date de prise LOCALE ISO (« 2026-06-16T21:11:47 ») ; sans date, la photo ne compte pas dans le récit. */
  date: string | null;
  gps?: { lat: number; lon: number } | null;
  /** Le décalage horaire de l'appareil (« -04:00 ») ; absent = inconnu. */
  decalage?: string | null;
  /** La commune du GPS (un fait, souvent trop large). */
  ville?: string | null;
  /** Lecture v7 : le type d'endroit (liste fermée) ; absent = pas lu. */
  typeEndroit?: string | null;
  /** Lecture v6 : le motif lu (« forêt tropicale ») ; la grammaire des tags quand le type d'endroit manque. */
  motif?: string | null;
  /** Lecture v7 : l'id d'une autre photo qui montre la même vue depuis le même point (GEO-06). */
  memeEndroitQue?: string | null;
  /** L'activité écrite par le client et que la photo montre (CG-41), en mots (« randonnée »). */
  activite?: string | null;
};

export type ClasseJour = "base" | "excursion" | "etape" | "trajet" | "vide" | "inconnu";
export type FormeSejour = "fixe" | "etoile" | "itinerance" | "mixte" | "inconnue";
export type Point = { lat: number; lon: number };
export type NuitRecit = { sorte: "sure" | "probable" | "inconnue"; point: Point | null; groupe: number | null; preuve: string; photos: string[] };
export type JourRecit = { jour: string; rang: number; photos: string[]; classe: ClasseJour; nuit: NuitRecit; raison: string; centre: Point | null };
export type BaseRecit = { groupe: number; nom: string | null; nuits: string[]; preuve: "sure" | "probable"; raison: string; centre: Point | null };
export type SorteTitre = "lieu" | "date" | "jour" | "melange" | "activite" | "aucun";
export type ChoixTitre = { texte: string; sorte: SorteTitre; raison: string };
export type ChapitreRecit = { numero: number; jours: string[]; photos: string[]; sorte: "base" | "excursion" | "etape" | "temps"; titre: string; choix: ChoixTitre[]; raison: string };
export type Recit = {
  /** CG-83 : les photos de trajet (jamais un chapitre ni un titre de lieu). */
  trajets: string[];
  jours: JourRecit[];
  bases: BaseRecit[];
  /** La base retenue (la plus de nuits), avec son degré de preuve ; null = aucune. */
  base: BaseRecit | null;
  forme: FormeSejour;
  raisonForme: string;
  /** Vrai quand aucune photo n'a de GPS : tout ce qui est lieu tombe (repli honnête). */
  sansGps: boolean;
  /** CG-86 : les chapitres au temps ET au lieu ; vide quand la forme dit « par le temps » (le découpage N-32 garde la main). */
  chapitres: ChapitreRecit[];
  phrases: string[];
};

const R = REGLAGES_MAGAZINE_AZ;
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const sansAccents = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Distance à vol d'oiseau, en km (haversine). */
export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
}
const centreDe = (ps: readonly Point[]): Point | null => (ps.length ? { lat: ps.reduce((s, p) => s + p.lat, 0) / ps.length, lon: ps.reduce((s, p) => s + p.lon, 0) / ps.length } : null);
const heure = (d: string): number => Number(d.slice(11, 13)) + Number(d.slice(14, 16)) / 60;
const jourPlus = (j: string, n: number): string => new Date(Date.parse(`${j}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** GEO-02 : le JOUR DE VIE : une photo prise avant `RECIT_H_BASCULE` heures appartient à la veille. */
export const jourDeVie = (d: string): string => (heure(d) < R.RECIT_H_BASCULE ? jourPlus(d.slice(0, 10), -1) : d.slice(0, 10));
/** « 24 juin », sans l'année (un titre de double ou de chapitre ; l'année est sur la couverture). */
export const jourFr = (j: string): string => `${Number(j.slice(8, 10))} ${MOIS[Number(j.slice(5, 7)) - 1]}`;
/** Les jours d'un chapitre en mots : « 24 juin », « 21 et 23 juin », « 16 et 17 juin », « 18 au 20 juin », « 30 juin au 2 juillet » (jamais une flèche : une police d'affichage n'en a pas toujours le glyphe). */
export function joursFr(jours: readonly string[]): string {
  const j = [...jours].sort();
  if (!j.length) return "";
  if (j.length === 1) return jourFr(j[0]);
  const a = j[0], b = j[j.length - 1];
  const memeMois = a.slice(0, 7) === b.slice(0, 7);
  if (j.length === 2) return memeMois ? `${Number(a.slice(8, 10))} et ${jourFr(b)}` : `${jourFr(a)} et ${jourFr(b)}`;
  return memeMois ? `${Number(a.slice(8, 10))} au ${jourFr(b)}` : `${jourFr(a)} au ${jourFr(b)}`;
}
const joursN = (rangs: readonly number[]): string => { const r = [...new Set(rangs)].sort((a, b) => a - b); return r.length === 1 ? `Jour ${r[0]}` : r.length === 2 ? `Jours ${r[0]} et ${r[1]}` : `Jours ${r[0]} à ${r[r.length - 1]}`; };

/* ─────────────────────────── la grammaire des endroits (TI-03) ─────────────────────────── */

/** Les types d'endroit de la lecture v7 qui sont de la NATURE hors du bourg (TI-03). */
const TYPES_NATURE = new Set(["foret", "sentier", "montagne", "cascade"]);
/** La grammaire des tags quand le type d'endroit manque : les mots du motif qui disent la nature hors du bourg (forêt, sentier, montagne,
 *  cascade, côte sauvage, plage isolée, intérieur végétal). Un jardin, une vallée habitée, un belvédère, un port ne le sont pas. */
const MOTS_NATURE = ["foret", "sentier", "levada", "montagne", "sommet", "cascade", "chute", "presqu", "falaise", "rocher", "cote escarpee", "cote sauvage", "crique", "plage isolee", "volcan", "cratere", "canyon", "gorge", "torrent", "maquis", "jungle"];
const MOTS_TRAJET = ["avion", "aeroport", "hublot", "en vol", "aerogare"];

/** CG-88 (TI-03) : la photo montre-t-elle la nature hors du bourg ? Le type d'endroit lu d'abord, sinon les mots du motif ; null = on ne sait pas. */
export function estNature(p: Pick<PhotoRecit, "typeEndroit" | "motif">): boolean | null {
  if (p.typeEndroit) return TYPES_NATURE.has(sansAccents(p.typeEndroit));
  if (!p.motif) return null;
  const m = sansAccents(p.motif);
  return MOTS_NATURE.some((x) => m.includes(x));
}
const estTrajetLu = (p: PhotoRecit): boolean => (p.typeEndroit ? ["avion", "aeroport"].includes(sansAccents(p.typeEndroit)) : !!p.motif && MOTS_TRAJET.some((x) => sansAccents(p.motif!).includes(x)));

/* ─────────────────────────── 1. les trajets (GEO-01, CG-83) ─────────────────────────── */

/** CG-83 (GEO-01) : les photos de TRAJET : loin de la zone du voyage (au-delà de `RECIT_R_TRAJET_KM` de la médiane), lues « avion » ou
 *  « aéroport », ou prises à un autre décalage horaire que la majorité. Chacune avec sa raison. */
export function estTrajet(photos: readonly PhotoRecit[]): Map<string, string> {
  const out = new Map<string, string>();
  const g = photos.filter((p) => p.gps).map((p) => p.gps!);
  const med = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const centre = g.length ? { lat: med(g.map((p) => p.lat)), lon: med(g.map((p) => p.lon)) } : null;
  const decs = new Map<string, number>();
  for (const p of photos) if (p.decalage) decs.set(p.decalage, (decs.get(p.decalage) ?? 0) + 1);
  const majo = [...decs].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  for (const p of photos) {
    if (centre && p.gps && distanceKm(centre, p.gps) > R.RECIT_R_TRAJET_KM) out.set(p.id, `à ${Math.round(distanceKm(centre, p.gps))} km de la zone du voyage`);
    else if (estTrajetLu(p)) out.set(p.id, `lue « ${p.typeEndroit ?? p.motif} »`);
    else if (majo && p.decalage && p.decalage !== majo) out.set(p.id, `décalage horaire ${p.decalage} (le voyage est à ${majo})`);
  }
  return out;
}

/* ─────────────────────────── 2. les nuits et la base (GEO-02, GEO-06, CG-84) ─────────────────────────── */

type JourBrut = { jour: string; photos: PhotoRecit[] };

/** CG-84 (GEO-02, GEO-06) : le lieu de chaque nuit (dernière photo après `RECIT_H_SOIR`, première du lendemain avant `RECIT_H_MATIN`),
 *  sûre quand les deux sont à moins de `RECIT_R_NUIT_KM`, probable avec une seule ; les nuits regroupées ; une base = un groupe d'au moins
 *  `RECIT_NUITS_BASE` nuits. Sans GPS : deux photos du soir que la lecture dit « même vue » font le même groupe (GEO-06), sans nom. */
export function nuitsEtBases(jours: readonly JourBrut[]): { nuits: Map<string, NuitRecit>; bases: BaseRecit[] } {
  const nuits = new Map<string, NuitRecit>();
  const parJour = new Map(jours.map((j) => [j.jour, j.photos]));
  /* GEO-06 : les vues reliées (union des « même endroit que ») */
  const parent = new Map<string, string>();
  const racine = (x: string): string => { let r = x; while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!; return r; };
  for (const j of jours) for (const p of j.photos) if (p.memeEndroitQue) { const a = racine(p.id), b = racine(p.memeEndroitQue); if (a !== b) parent.set(a, b); }
  const vueDe = new Map<string, number>();
  const groupes: { centre: Point | null; vue: string | null; nuits: string[]; photos: PhotoRecit[] }[] = [];
  for (const j of jours) {
    const soir = [...j.photos].filter((p) => heure(p.date!) >= R.RECIT_H_SOIR || heure(p.date!) < R.RECIT_H_BASCULE).sort((a, b) => (a.date! < b.date! ? -1 : 1)).pop() ?? null;
    const lendemain = parJour.get(jourPlus(j.jour, 1)) ?? [];
    const matin = [...lendemain].filter((p) => heure(p.date!) < R.RECIT_H_MATIN && heure(p.date!) >= R.RECIT_H_BASCULE).sort((a, b) => (a.date! < b.date! ? -1 : 1))[0] ?? null;
    const ps = [soir, matin].filter((p): p is PhotoRecit => !!p);
    let nuit: NuitRecit;
    if (soir?.gps && matin?.gps) {
      const d = distanceKm(soir.gps, matin.gps);
      nuit = d <= R.RECIT_R_NUIT_KM ? { sorte: "sure", point: soir.gps, groupe: null, preuve: `le soir (${soir.nom}) et le matin (${matin.nom}) au même endroit`, photos: [soir.id, matin.id] }
        : { sorte: "inconnue", point: null, groupe: null, preuve: `le soir et le matin à ${Math.round(d)} km l'un de l'autre`, photos: [] };
    } else if (soir?.gps || matin?.gps) {
      const p = soir?.gps ? soir : matin!;
      nuit = { sorte: "probable", point: p.gps!, groupe: null, preuve: `${p === soir ? "la dernière photo du soir" : "la première photo du matin"} (${p.nom}, ${p.date!.slice(11, 16)})`, photos: [p.id] };
    } else if (ps.length) {
      /* GEO-06 : sans GPS, seule la même vue lue par l'IA dit la nuit */
      const vue = ps.map((p) => racine(p.id)).find((r) => [...parent.keys()].some((k) => racine(k) === r)) ?? null;
      nuit = vue ? { sorte: "probable", point: null, groupe: null, preuve: `${ps[0].nom} montre la même vue qu'une autre photo du soir (lecture IA)`, photos: ps.map((p) => p.id) }
        : { sorte: "inconnue", point: null, groupe: null, preuve: "une photo du soir ou du matin, mais sans GPS ni vue reconnue", photos: [] };
      if (vue) {
        let k = vueDe.get(vue);
        if (k === undefined) { k = groupes.length; vueDe.set(vue, k); groupes.push({ centre: null, vue, nuits: [], photos: [] }); }
        nuit.groupe = k; groupes[k].nuits.push(j.jour); groupes[k].photos.push(...ps);
      }
    } else nuit = { sorte: "inconnue", point: null, groupe: null, preuve: "aucune photo le soir ni le lendemain matin", photos: [] };
    if (nuit.point) {
      let k = groupes.findIndex((g) => g.centre && distanceKm(g.centre, nuit.point!) <= R.RECIT_R_NUIT_KM);
      if (k < 0) { k = groupes.length; groupes.push({ centre: nuit.point, vue: null, nuits: [], photos: [] }); }
      nuit.groupe = k; groupes[k].nuits.push(j.jour); groupes[k].photos.push(...ps.filter((p) => p.gps));
    }
    nuits.set(j.jour, nuit);
  }
  const bases: BaseRecit[] = [];
  groupes.forEach((g, k) => {
    if (g.nuits.length < R.RECIT_NUITS_BASE) return;
    const sures = g.nuits.filter((j) => nuits.get(j)!.sorte === "sure").length;
    const villes = new Map<string, number>();
    for (const p of g.photos) if (p.ville) villes.set(p.ville, (villes.get(p.ville) ?? 0) + 1);
    const nom = [...villes].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
    const preuve: "sure" | "probable" = sures >= R.RECIT_NUITS_BASE ? "sure" : "probable";
    const dits = g.nuits.map(jourFr).join(", ");
    const raison = g.vue
      ? `la même vue le soir, ${g.nuits.length} fois (${dits}), lue par l'IA, sans GPS : une base probable, sans nom (GEO-06)`
      : `${nom ?? "un même point"} : ${g.nuits.length} nuits au même point (${dits}), ${sures} sûre${sures > 1 ? "s" : ""} : ${preuve === "sure" ? "base sûre" : "base PROBABLE, à confirmer"} (GEO-02)`;
    bases.push({ groupe: k, nom: g.vue ? null : nom, nuits: [...g.nuits], preuve, raison, centre: g.centre });
  });
  return { nuits, bases };
}

/* ─────────────────────────── 3. classer chaque jour, la forme du séjour (GEO-03, GEO-04, CG-85, CG-86) ─────────────────────────── */

/** CG-85 (GEO-03) : la classe de chaque jour, de l'arrivée au départ (jours vides compris), et sa raison. */
export function classerJours(jours: readonly JourBrut[], trajets: ReadonlyMap<string, string>, nuits: ReadonlyMap<string, NuitRecit>, bases: readonly BaseRecit[], itinerance: boolean): JourRecit[] {
  if (!jours.length) return [];
  const premier = jours[0].jour, dernier = jours[jours.length - 1].jour;
  const parJour = new Map(jours.map((j) => [j.jour, j.photos]));
  const baseDe = (g: number | null) => (g === null ? null : bases.find((b) => b.groupe === g) ?? null);
  const out: JourRecit[] = [];
  let courante: BaseRecit | null = bases.length ? [...bases].sort((a, b) => (a.nuits[0] < b.nuits[0] ? -1 : 1))[0] : null;
  let groupeAvant: number | null = null;
  for (let j = premier, rang = 1; j <= dernier; j = jourPlus(j, 1), rang++) {
    const tous = parJour.get(j) ?? [];
    const sejour = tous.filter((p) => !trajets.has(p.id));
    const nuit = nuits.get(j) ?? { sorte: "inconnue", point: null, groupe: null, preuve: "aucune photo", photos: [] };
    const bNuit = baseDe(nuit.groupe);
    if (bNuit) courante = bNuit;
    const centre = centreDe(sejour.filter((p) => p.gps).map((p) => p.gps!));
    let classe: ClasseJour, raison: string;
    const loin = (p: PhotoRecit) => (courante?.centre && p.gps ? distanceKm(courante.centre, p.gps) : null);
    if (tous.length && !sejour.length) { classe = "trajet"; raison = "toutes ses photos sont de trajet (GEO-01)"; }
    else if (!tous.length) { classe = "vide"; raison = "aucune photo : un jour de repos, pas un trou à combler"; }
    else if (nuit.groupe !== null && groupeAvant !== null && nuit.groupe !== groupeAvant && (bNuit || itinerance)) { classe = "etape"; raison = `on dort ailleurs : ${nuit.preuve}`; }
    else if (courante?.centre && sejour.every((p) => (loin(p) ?? Infinity) <= R.RECIT_R_LOCAL_KM)) { classe = "base"; raison = `tout reste à moins de ${R.RECIT_R_LOCAL_KM} km de la base${courante.nom ? ` (${courante.nom})` : ""}`; }
    else if (courante && (bNuit === courante || nuit.sorte === "inconnue")) {
      const d = sejour.map(loin).filter((x): x is number => x !== null);
      classe = "excursion";
      raison = `${d.length ? `jusqu'à ${Math.round(Math.max(...d))} km de la base` : "on s'éloigne"}, ${bNuit === courante ? "et l'on y dort" : "rien ne dit qu'on a déménagé"}`;
    } else { classe = "inconnu"; raison = nuit.sorte === "inconnue" ? "aucune nuit lue, aucune base" : `la nuit est lue ailleurs (${nuit.preuve}) : longue sortie ou nuit ailleurs, inconnu`; }
    if (nuit.groupe !== null) groupeAvant = nuit.groupe;
    out.push({ jour: j, rang, photos: tous.map((p) => p.id), classe, nuit, raison, centre });
  }
  return out;
}

/** CG-86 (GEO-04) : la forme du séjour. Une sortie (excursion) compte comme une nuit à la base : on y rentre dormir. */
export function formeDuSejour(jours: readonly JourRecit[], bases: readonly BaseRecit[], itinerance: boolean, nuitsLues: number): { forme: FormeSejour; raison: string } {
  if (!nuitsLues) return { forme: "inconnue", raison: "aucune nuit lue (pas de GPS, pas de photo du soir, aucune vue reconnue) : on chapitre par le temps" };
  if (itinerance) return { forme: "itinerance", raison: `au moins trois lieux de nuit qui se suivent sans revenir : une étape par chapitre` };
  if (!bases.length) return { forme: "inconnue", raison: "aucun lieu de nuit ne revient : ni base, ni étapes ; on chapitre par le temps" };
  const b = [...bases].sort((x, y) => y.nuits.length - x.nuits.length)[0];
  const exc = jours.filter((j) => j.classe === "excursion");
  const chezB = b.nuits.length + exc.filter((j) => j.nuit.sorte === "inconnue").length;
  const ailleurs = jours.filter((j) => j.nuit.sorte !== "inconnue" && j.nuit.groupe !== b.groupe).length + jours.filter((j) => j.classe === "inconnu" && j.nuit.sorte === "inconnue").length;
  const part = chezB / Math.max(1, chezB + ailleurs);
  const loinMax = Math.max(0, ...exc.map((j) => (j.centre && b.centre ? distanceKm(j.centre, b.centre) : 0)));
  if (bases.length > 1) return { forme: "mixte", raison: `${bases.length} bases : on découpe par le temps, chaque base nommée à sa place` };
  if (!exc.length || loinMax <= 2 * R.RECIT_R_LOCAL_KM) return { forme: "fixe", raison: `une base${b.nom ? ` (${b.nom})` : ""}, des sorties courtes : par le temps` };
  if (part >= R.RECIT_PART_ETOILE) return { forme: "etoile", raison: `une base${b.nom ? ` (${b.nom})` : ""} pour ${Math.round(100 * part)} % des nuits (une sortie compte comme une nuit à la base), et ${exc.length} jours de sortie : la base, puis les sorties` };
  return { forme: "mixte", raison: `une base${b.nom ? ` (${b.nom})` : ""} pour ${Math.round(100 * part)} % des nuits seulement (moins de ${Math.round(100 * R.RECIT_PART_ETOILE)} %) : par le temps` };
}

/* ─────────────────────────── 4. les chapitres et leurs titres (CG-86, CG-87) ─────────────────────────── */

type Unite = { jours: JourRecit[]; sorte: ChapitreRecit["sorte"] };
const nbPhotos = (u: Unite) => u.jours.reduce((s, j) => s + j.photos.length, 0);

/** CG-86 : les unités d'une forme en étoile : la base et l'arrivée ; puis les sorties, une sortie marquante par chapitre (les jours de
 *  sortie qui se suivent dans la même zone, à `RECIT_R_ZONE_KM` l'un de l'autre, n'en font qu'une), les petites (moins de
 *  `RECIT_PETITE_SORTIE` photos) regroupées avec leur voisine petite ; un jour vide ne coupe pas. */
function unitesEtoile(jours: readonly JourRecit[]): Unite[] {
  const pleins = jours.filter((j) => j.classe !== "vide" && j.classe !== "trajet");
  const out: Unite[] = [];
  let k = 0;
  const debut: JourRecit[] = [];
  while (k < pleins.length && pleins[k].classe === "base") debut.push(pleins[k++]);
  if (debut.length) out.push({ jours: debut, sorte: "base" });
  for (; k < pleins.length; k++) {
    const j = pleins[k], der = out[out.length - 1];
    const dj = der?.jours[der.jours.length - 1];
    if (der && der.sorte === "excursion" && dj?.centre && j.centre && distanceKm(dj.centre, j.centre) <= R.RECIT_R_ZONE_KM) der.jours.push(j);
    else out.push({ jours: [j], sorte: j.classe === "base" ? "base" : "excursion" });
  }
  /* les petites sorties qui se suivent n'en font qu'un chapitre (un groupe de petites reste un groupe de petites) */
  const petite = new Set(out.filter((u) => u.sorte === "excursion" && nbPhotos(u) < R.RECIT_PETITE_SORTIE));
  for (let i = 1; i < out.length;) {
    const a = out[i - 1], b = out[i];
    if (petite.has(a) && petite.has(b)) { a.jours.push(...b.jours); out.splice(i, 1); }
    else i++;
  }
  return out;
}
/** CG-86 : itinérance : un chapitre par lieu de nuit (une étape), une étape de moins de `RECIT_PETITE_SORTIE` photos fondue dans sa voisine. */
function unitesItinerance(jours: readonly JourRecit[]): Unite[] {
  const out: Unite[] = [];
  for (const j of jours.filter((x) => x.classe !== "vide" && x.classe !== "trajet")) {
    const der = out[out.length - 1];
    if (der && j.classe !== "etape") der.jours.push(j);
    else out.push({ jours: [j], sorte: "etape" });
  }
  for (let i = out.length - 1; i > 0; i--) if (nbPhotos(out[i]) < R.RECIT_PETITE_SORTIE) { out[i - 1].jours.push(...out[i].jours); out.splice(i, 1); }
  return out;
}
/** Le nombre de chapitres borné (1 à `CHAPITRES_MAX`, `RECIT_CHAPITRES_PETIT_LOT` pour un petit lot) : les deux voisins les plus petits fusionnent. */
function borner(us: Unite[], max: number): Unite[] {
  const out = [...us.map((u) => ({ ...u, jours: [...u.jours] }))];
  while (out.length > Math.max(1, max)) {
    let best = 1, v = Infinity;
    for (let i = 1; i < out.length; i++) { const s = nbPhotos(out[i - 1]) + nbPhotos(out[i]); if (out[i - 1].sorte !== "base" && s < v) { v = s; best = i; } }
    out[best - 1].jours.push(...out[best].jours); out.splice(best, 1);
  }
  return out;
}

/** CG-89 (TI-06) appliqué à un ensemble de photos : un lieu porte au moins `TITRE_PART_LIEU` des photos ; sinon null. */
export function lieuMajoritaire(ps: readonly PhotoRecit[]): { ville: string; part: number; nature: boolean } | null {
  const v = ps.filter((p) => p.ville);
  if (!v.length) return null;
  const n = new Map<string, number>();
  for (const p of v) n.set(p.ville!, (n.get(p.ville!) ?? 0) + 1);
  const [ville, k] = [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  const part = k / ps.length;
  if (part < R.TITRE_PART_LIEU) return null;
  const de = v.filter((p) => p.ville === ville);
  const nat = de.filter((p) => estNature(p) === true).length;
  return { ville, part, nature: nat * 2 > de.length };
}

const pluriel = (m: string): string => (/[sx]$/.test(m) ? m : `${m}s`);
const capitale = (m: string): string => m.charAt(0).toUpperCase() + m.slice(1);

/** CG-87 (GEO-05, TI-07, TI-12, CG-92) : le titre d'un chapitre et ses choix (2 à `TITRE_CHOIX_MAX`, la machine en premier). */
export function titreDeChapitre(u: { jours: readonly JourRecit[]; sorte: ChapitreRecit["sorte"] }, photos: ReadonlyMap<string, PhotoRecit>, base: BaseRecit | null, trajets: ReadonlyMap<string, string>, sansGps: boolean, activitesPrises: Set<string>): { titre: string; choix: ChoixTitre[]; raison: string } {
  const jours = u.jours.map((j) => j.jour);
  const ps = u.jours.flatMap((j) => j.photos).map((id) => photos.get(id)!).filter((p) => p && !trajets.has(p.id));
  const date: ChoixTitre = { texte: joursFr(jours), sorte: "date", raison: jours.length > 1 ? "les jours du chapitre : une date ne ment jamais" : "le jour du chapitre" };
  const jour: ChoixTitre = { texte: joursN(u.jours.map((j) => j.rang)), sorte: "jour", raison: "le rang du jour depuis l'arrivée" };
  const choix: ChoixTitre[] = [];
  let raison = "";
  /* TI-12 : la base, nommée une fois, avec son degré de preuve */
  if (u.sorte === "base" && base?.nom) {
    choix.push({ texte: base.nom, sorte: "lieu", raison: `base ${base.preuve === "sure" ? "sûre" : "probable"}, ${base.nuits.length} soirs ici` });
    raison = `la base, ${base.preuve === "sure" ? "sûre" : "probable"} : ${base.raison} (TI-12)`;
  }
  /* TI-06, TI-03 : un lieu qui porte les deux tiers des photos, jamais une commune sur la nature */
  const maj = sansGps ? null : lieuMajoritaire(ps);
  if (!choix.length && maj && !maj.nature) { choix.push({ texte: maj.ville, sorte: "lieu", raison: `${Math.round(100 * maj.part)} % des photos y sont prises` }); raison = `« ${maj.ville} » porte ${Math.round(100 * maj.part)} % des photos du chapitre (TI-06)`; }
  /* GEO-05 : le chapitre d'activité : au moins deux jours de sortie, l'activité écrite par le client et vue sur la moitié des photos */
  const acts = new Map<string, number>();
  for (const p of ps) if (p.activite) acts.set(p.activite, (acts.get(p.activite) ?? 0) + 1);
  const [act, nAct] = [...acts].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  const joursAct = act ? new Set(u.jours.filter((j) => j.photos.some((id) => photos.get(id)?.activite === act)).map((j) => j.jour)).size : 0;
  const activite = act && u.sorte !== "base" && joursAct >= 2 && nAct * 2 >= ps.length ? capitale(pluriel(act)) : null;
  if (!choix.length && activite && !activitesPrises.has(activite)) {
    activitesPrises.add(activite);
    choix.push({ texte: activite, sorte: "activite", raison: `${joursAct} jours de ${act}, le mot du client` });
    raison = `${joursAct} jours de ${act} : vous l'avez écrit et ${nAct} photos sur ${ps.length} le montrent (GEO-05)`;
  }
  if (!choix.length) { choix.push(date); raison = sansGps ? "sans GPS : la date, la seule vérité sûre (TI-07)" : maj?.nature ? `aucun lieu sûr : « ${maj.ville} » est une commune et la photo montre la nature (TI-03) : la date (TI-07)` : "aucun lieu ne porte les deux tiers des photos : la date (TI-07)"; }
  /* les autres choix, dans l'ordre : la date, le mélange, le jour, l'activité ; un interdit seulement en dernier, avec sa raison (CH-02) */
  const premier = choix[0];
  if (premier.sorte !== "date") choix.push(date);
  if (premier.sorte === "lieu" && u.jours.length === 1) choix.push({ texte: `${premier.texte} · ${date.texte}`, sorte: "melange", raison: "le lieu en grand, la date en surtitre (TI-11)" });
  choix.push(jour);
  if (activite && premier.sorte !== "activite") choix.push({ texte: activite, sorte: "activite", raison: `vous avez écrit « ${act} »` });
  if (maj?.nature && premier.sorte !== "lieu") choix.push({ texte: maj.ville, sorte: "lieu", raison: "commune : la photo n'est pas la ville (TI-03)" });
  const vus = new Set<string>();
  const uniques = choix.filter((c) => !vus.has(c.texte) && vus.add(c.texte));
  return { titre: premier.texte, choix: uniques.slice(0, R.TITRE_CHOIX_MAX), raison };
}

/** CG-86 : les chapitres de la forme lue ; une forme « par le temps » rend une liste vide (le découpage N-32 garde la main). */
export function chapitresDuRecit(jours: readonly JourRecit[], forme: FormeSejour, nbPhotosLot: number, chapitresMax: number): Unite[] {
  if (forme !== "etoile" && forme !== "itinerance") return [];
  const max = nbPhotosLot <= R.RECIT_PETIT_LOT_PHOTOS ? Math.min(chapitresMax, R.RECIT_CHAPITRES_PETIT_LOT) : chapitresMax;
  return borner(forme === "etoile" ? unitesEtoile(jours) : unitesItinerance(jours), max);
}

/**
 * LE RÉCIT (CG-83 à CG-87) : trajets, nuits, base, classe des jours, forme, chapitres et titres. `chapitresMax` : la borne existante
 * (`CHAPITRES_MAX`). Les photos sans date ne comptent pas (elles suivent leur voisine de dépôt, côté compositeur).
 */
export function lireLeRecit(photos0: readonly PhotoRecit[], chapitresMax: number): Recit {
  const photos = photos0.filter((p) => p.date);
  const sansGps = !photos.some((p) => p.gps);
  const trajets = estTrajet(photos);
  const phrases: string[] = [];
  if (trajets.size) phrases.push(`CG-83 : ${trajets.size} photo(s) de trajet, jamais un chapitre ni un titre de lieu : ${[...trajets].map(([id, r]) => `${photos.find((p) => p.id === id)?.nom ?? id} (${r})`).join(", ")}`);
  const parJour = new Map<string, PhotoRecit[]>();
  for (const p of [...photos].sort((a, b) => (a.date! < b.date! ? -1 : a.date! > b.date! ? 1 : 0))) {
    const j = jourDeVie(p.date!);
    parJour.set(j, [...(parJour.get(j) ?? []), p]);
  }
  const bruts = [...parJour].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([jour, ps]) => ({ jour, photos: ps }));
  const sejour = bruts.map((j) => ({ jour: j.jour, photos: j.photos.filter((p) => !trajets.has(p.id)) }));
  const { nuits, bases } = nuitsEtBases(sejour);
  const lues = [...nuits.values()].filter((n) => n.sorte !== "inconnue");
  /* l'itinérance : au moins trois groupes de nuit qui se suivent sans jamais revenir */
  const suite: number[] = [];
  for (const n of [...nuits].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, n]) => n)) if (n.groupe !== null && suite[suite.length - 1] !== n.groupe) suite.push(n.groupe);
  const itinerance = suite.length >= 3 && new Set(suite).size === suite.length;
  const jours = classerJours(bruts, trajets, nuits, bases, itinerance);
  const { forme, raison: raisonForme } = formeDuSejour(jours, bases, itinerance, lues.length);
  const base = [...bases].sort((a, b) => b.nuits.length - a.nuits.length || (a.nuits[0] < b.nuits[0] ? -1 : 1))[0] ?? null;
  phrases.push(`CG-84 : ${lues.length} nuit(s) lue(s) sur ${nuits.size} ; ${base ? `base ${base.preuve === "sure" ? "sûre" : "probable"} : ${base.raison}` : "aucune base"}${sansGps ? " ; aucune photo n'a de GPS : la géographie tombe, repli par le temps" : ""}`);
  phrases.push(`CG-85 : ${jours.map((j) => `${jourFr(j.jour)} ${j.classe}`).join(", ")}`);
  phrases.push(`CG-86 : séjour ${forme === "etoile" ? "en étoile" : forme === "itinerance" ? "en itinérance" : forme === "inconnue" ? "inconnu" : forme} : ${raisonForme}`);
  const unites = chapitresDuRecit(jours, forme, photos.length, chapitresMax);
  const P = new Map(photos.map((p) => [p.id, p]));
  const prises = new Set<string>();
  const chapitres: ChapitreRecit[] = unites.map((u, k) => {
    const t = titreDeChapitre(u, P, base, trajets, sansGps, prises);
    return { numero: k + 1, jours: u.jours.map((j) => j.jour), photos: u.jours.flatMap((j) => j.photos), sorte: u.sorte, titre: t.titre, choix: t.choix, raison: t.raison };
  });
  /* GEO-01 : un trajet n'est jamais un chapitre : l'aller rejoint le premier, le retour le dernier */
  if (chapitres.length) {
    const debut = chapitres[0].jours[0], fin = chapitres[chapitres.length - 1].jours.slice(-1)[0];
    for (const j of jours) {
      if (chapitres.some((c) => c.jours.includes(j.jour))) continue;
      const c = j.jour < debut ? chapitres[0] : j.jour > fin ? chapitres[chapitres.length - 1] : chapitres.filter((x) => x.jours[0] < j.jour).pop() ?? chapitres[0];
      c.photos.push(...j.photos);
    }
    for (const c of chapitres) phrases.push(`CG-86 : chapitre ${c.numero} (${c.sorte}, ${joursFr(c.jours)}, ${c.photos.length} photos) : « ${c.titre} » : ${c.raison}`);
  }
  return { trajets: [...trajets.keys()], jours, bases, base, forme, raisonForme, sansGps, chapitres, phrases };
}

/** Les titres d'un chapitre coupé AU TEMPS (forme fixe, mixte ou inconnue) : la date, le « Jour N », le moment ; un lieu seulement s'il
 *  porte les deux tiers des photos et que la photo n'est pas la nature (jamais sans GPS). CG-87, TI-07. */
export function titreAuTemps(ids: readonly string[], recit: Recit, photos: ReadonlyMap<string, PhotoRecit>, prises: Set<string>): { titre: string; choix: ChoixTitre[]; raison: string } {
  const set = new Set(ids);
  const jours = recit.jours.filter((j) => j.photos.some((id) => set.has(id)) && j.classe !== "trajet");
  const js = jours.length ? jours : recit.jours.filter((j) => j.photos.some((id) => set.has(id)));
  const t = titreDeChapitre({ jours: js.map((j) => ({ ...j, photos: j.photos.filter((id) => set.has(id)) })), sorte: "temps" }, photos, null, new Map(recit.trajets.map((id) => [id, ""])), recit.sansGps, prises);
  /* les moments, sans GPS : un seul jour photographié surtout le soir ou le matin le dit */
  const heures = ids.map((id) => photos.get(id)?.date).filter((d): d is string => !!d).map(heure);
  const soir = heures.length >= 2 && heures.every((h) => h >= 17 || h < R.RECIT_H_BASCULE), matin = heures.length >= 2 && heures.every((h) => h < 10);
  if (js.length === 1 && (soir || matin)) t.choix = [...t.choix.slice(0, R.TITRE_CHOIX_MAX - 1), { texte: `${jourFr(js[0].jour)}, ${soir ? "le soir" : "au matin"}`, sorte: "melange", raison: "le moment de la journée (l'heure de l'appareil)" }];
  return t;
}
