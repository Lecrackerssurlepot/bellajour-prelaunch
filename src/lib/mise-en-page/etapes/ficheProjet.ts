/**
 * ÉTAPE 1, LA LECTURE : LA FICHE DU PROJET (16/12/2026, D40). Module PUR.
 *
 * - la fiche du projet : les COMPTES (jours, photos, lieux, personnes) sont calculés ici ; l'IA ne fait que raconter, à partir des fiches
 *   en texte, sans revoir une image. Ce que le client a écrit n'est pas envoyé : il est posé à côté, tel quel.
 * - décision B (20/12/2026) : les lieux VISITÉS reconnus par la fiche de chaque photo comptent comme les lieux écrits, et le récit les nomme.
 * - décision C (20/12/2026) : le relevé ne porte plus l'intérêt de chaque photo : c'est un avis, pas un fait de la Lecture.
 */

import type { Catalogue, PhotoMaq } from "../editeur/types";
import type { CorpsCompo, Relu } from "../editeur/lireLesPhotos";
import { comparerChrono } from "../magazine";
import { gammeDuProjet, type GammeProjet } from "./couleurs";
import { MODELE_FICHE, VUES_FICHE, lieuDeFiche, type FichePhoto } from "./fichePhoto";
import { estReprise, type GroupeReprise } from "./reprises";
import { VITESSE_TRAJET_KMH, sejoursGPS, type Sejour } from "./sejours";


/* ─────────────────────────── le récit par l'IA, à partir du texte seul ─────────────────────────── */

export const TYPES_ALBUM = ["city_trip", "voyage_itinerant", "sejour_nature", "plage", "fete_ou_evenement", "famille_quotidien", "mariage", "autre"] as const;
export type RecitProjet = {
  resume: string; type_album: (typeof TYPES_ALBUM)[number]; personnes: string; jours: { jour: string; recit: string }[];
  activites: string[]; ambiance: string; temps_forts: string[]; manques: string[]; hypotheses: string[];
};
export type JourProjet = { jour: string; photos: number; lieu: string | null; /** Les lieux du jour : écrits sur les photos, ou reconnus (décision B) ; dans l'ordre des photos. */ lieuxLus: string[]; trajet: boolean; recit: string };
export type FicheProjet = {
  premierJour: string | null; dernierJour: string | null; photos: number; sansDate: number; jours: JourProjet[]; sejours: Sejour[];
  lieuxLus: string[]; personnesSujet: number; documents: string[]; sensibles: string[]; flous: string[]; reprises: number; recit: RecitProjet | null; gamme: GammeProjet;
  /** Combien de photos portent une position : 0, et aucun séjour ne peut être calculé. */ situees: number;
  /** Faits pour la couverture (21/12), calculés sur les fiches ; null pour des fiches d'avant. Le groupe = le plus grand nombre de visages
   *  vus ENSEMBLE sur une photo du dossier (jamais deviné du texte) ; « tout le monde » = les photos qui le montrent, visages compris. */
  groupe: number | null; toutLeMonde: string[]; toutLeMondeDecor: string[]; decorsMarquants: string[]; fondsFlous: string[];
};

const jourDe = (d: string | null): string | null => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null);

/** Les comptes, calculés. `recit` s'ajoute quand l'IA a raconté. */
export function ficheProjet(cat: Catalogue, fiches: ReadonlyMap<string, FichePhoto>, groupes: readonly GroupeReprise[], recit: RecitProjet | null): FicheProjet {
  const l = [...cat.values()].sort(comparerChrono);
  const sejours = sejoursGPS(cat);
  const jours = new Map<string, PhotoMaq[]>();
  for (const p of l) { const j = jourDe(p.date); if (j) jours.set(j, [...(jours.get(j) ?? []), p]); }
  const ids = (f: (x: FichePhoto) => boolean) => l.filter((p) => { const x = fiches.get(p.id); return !!x && f(x); }).map((p) => p.id);
  const lus = (ph: readonly PhotoMaq[]): string[] => [...new Map([...ph].reverse().flatMap((p) => { const f = fiches.get(p.id), /* une carte ou un billet nomme des lieux où l'on n'est pas allé */ t = f && !f.document ? lieuDeFiche(f) : ""; /* le lieu visité, jamais une enseigne lue (20/12) */ return t ? [[t.toLowerCase(), t] as const] : []; })).values()].reverse();
  const cles = [...jours.keys()].sort();
  return {
    premierJour: cles[0] ?? null, dernierJour: cles[cles.length - 1] ?? null, photos: l.length, sansDate: l.filter((p) => !jourDe(p.date)).length,
    jours: cles.map((j) => {
      const ph = jours.get(j)!, s = sejours.filter((x) => x.photos.some((id) => ph.some((p) => p.id === id)));
      const compte = (x: Sejour) => x.photos.filter((id) => ph.some((p) => p.id === id)).length;
      const gros = [...s].sort((a, b) => compte(b) - compte(a))[0];
      return { jour: j, photos: ph.length, lieu: gros?.lieu ?? null, lieuxLus: lus(ph), trajet: gros?.type === "trajet", recit: recit?.jours.find((x) => x.jour === `${j.slice(8)}/${j.slice(5, 7)}`)?.recit ?? "" };
    }),
    sejours, lieuxLus: lus(l), personnesSujet: ids((x) => x.personnes_sujet !== "0").length,
    documents: ids((x) => x.document), sensibles: ids((x) => x.sensible), flous: ids((x) => x.flou === "fort"), reprises: groupes.filter(estReprise).length, recit,
    ...faitsCouvertureProjet(l, fiches),
    gamme: gammeDuProjet(l.flatMap((p) => { const f = fiches.get(p.id); return f?.couleurs && !f.document ? [f.couleurs] : []; })), situees: l.filter((p) => !!p.gps).length,
  };
}

export type LieuVu = { nom: string; vues: Record<(typeof VUES_FICHE)[number], string[]>; sansVue: string[]; photos: number };
const cleLieu = (n: string): string => n.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/^(the|le|la|les|l|el|los|las|il) /, "");
/** Les photos rangées par lieu visité, puis par la façon de le montrer (21/12) : la matière des « familles » du Tri. Rien n'est écarté ni classé.
 *  Un même nom avec ou sans article (« The Twelve Apostles ») ne fait qu'un lieu ; deux noms différents restent deux lieux. */
export function lieuxVus(l: readonly PhotoMaq[], fiches: ReadonlyMap<string, FichePhoto>): LieuVu[] {
  const m = new Map<string, LieuVu>();
  for (const p of l) {
    const f = fiches.get(p.id), nom = f && !f.document ? lieuDeFiche(f) : "";
    if (!f || !nom) continue;
    const c = cleLieu(nom), x = m.get(c) ?? { nom, vues: { ensemble: [], partie: [], detail: [], interieur: [] }, sansVue: [], photos: 0 };
    (f.vue ? x.vues[f.vue] : x.sansVue).push(p.id); x.photos++; m.set(c, x);
  }
  return [...m.values()].sort((a, b) => b.photos - a.photos);
}

/** Les faits de couverture du dossier (21/12). Une photo compte pour « tout le monde » si elle montre le groupe entier ET autant de visages. */
export function faitsCouvertureProjet(l: readonly PhotoMaq[], fiches: ReadonlyMap<string, FichePhoto>): Pick<FicheProjet, "groupe" | "toutLeMonde" | "toutLeMondeDecor" | "decorsMarquants" | "fondsFlous"> {
  const fs = l.flatMap((p) => { const f = fiches.get(p.id); return f && !f.document && f.nb_personnes !== undefined ? [[p.id, f] as const] : []; });
  if (!fs.length) return { groupe: null, toutLeMonde: [], toutLeMondeDecor: [], decorsMarquants: [], fondsFlous: [] };
  /* compté sur les VISAGES : deux inconnues vues de loin ne font pas un groupe (banc du 20/12, Madrid : le groupe sautait de 1 à 2 sur une photo) */
  const groupe = Math.max(...fs.map(([, f]) => Math.min(f.nb_personnes ?? 0, f.visages_visibles ?? 0)));
  const tous = groupe >= 1 ? fs.filter(([, f]) => f.nb_personnes === groupe && (f.visages_visibles ?? 0) >= groupe) : [];
  return {
    groupe, toutLeMonde: tous.map(([id]) => id), toutLeMondeDecor: tous.filter(([, f]) => f.decor === "marquant").map(([id]) => id),
    decorsMarquants: fs.filter(([, f]) => f.decor === "marquant").map(([id]) => id), fondsFlous: fs.filter(([, f]) => f.fond_flou).map(([id]) => id),
  };
}

/** Le relevé envoyé : une ligne par photo, SANS nom de fichier ni identité. Une photo qui porte des données personnelles part sans sa description. */
export function releveProjet(cat: Catalogue, fiches: ReadonlyMap<string, FichePhoto>): string {
  const trajets = new Map<string, Sejour>();
  for (const s of sejoursGPS(cat)) for (const id of s.photos) trajets.set(id, s);
  return [...cat.values()].sort(comparerChrono).map((p, i) => {
    const f = fiches.get(p.id), s = trajets.get(p.id), j = jourDe(p.date);
    const ou = s?.type === "trajet" ? (s.vitesse && s.vitesse >= VITESSE_TRAJET_KMH ? "en trajet rapide (avion ou train)" : "en trajet") : [p.ville, p.pays].filter(Boolean).join(", ") || "lieu inconnu";
    const quand = j ? `${j.slice(8)}/${j.slice(5, 7)} ${p.date!.slice(11, 16)}` : "sans date";
    if (!f) return `${i + 1}. ${quand} · ${ou} · pas lue`;
    if (f.sensible) return `${i + 1}. ${quand} · ${ou} · DOCUMENT`;
    return `${i + 1}. ${quand} · ${ou} · ${f.sujet} · ${f.type_endroit} · ${f.lumiere} · personnes ${f.personnes_sujet}${f.corps_partiel ? " (mains ou jambes)" : ""} · ${f.ambiance} · ${f.description}${lieuDeFiche(f) ? ` · lieu : ${lieuDeFiche(f)}` : ""}${f.lieu_lu && f.lieu_lu !== lieuDeFiche(f) ? ` · texte lu : ${f.lieu_lu}` : ""}`;
  }).join("\n");
}

export const CONSIGNE_PROJET = `Tu reçois le relevé de toutes les photos d'un album, dans l'ordre du temps, une ligne par photo. Tu n'as pas les images. Tu résumes ce que raconte l'album pour la personne qui va le composer. Règles : tu n'affirmes que ce que les lignes montrent ; un lien entre des personnes ne se devine pas, tu l'écris seulement dans "hypotheses" avec l'indice ; tu nommes les lieux visités que donnent les lignes « lieu : » : quelle église, quel palais, quel parc, plutôt que « une église » ; tu recopies le nom tel qu'il est écrit, sans rien y ajouter (ni ville, ni pays, ni mot) ; un « texte lu : » est un mot vu sur la photo (enseigne, panneau), jamais un lieu à nommer ; un lieu qu'aucune ligne « lieu : » ne nomme ne s'invente pas. Les lignes DOCUMENT ne sont pas des souvenirs : tu n'en parles pas. N'écris aucun compte de photos : il est calculé ailleurs. Phrases courtes, en français.
"jours" : une entrée par date présente, "jour" au format JJ/MM, "recit" en une phrase : ce qui a été fait, dans l'ordre, avec le nom des lieux visités. "resume" : deux phrases, où, quand, quoi. "personnes" : ce que les photos montrent des gens du voyage, une phrase. "ambiance" : trois adjectifs. "temps_forts" : six au plus. "manques" : ce qu'un album aurait et qu'on ne voit pas, trois au plus.`;
const S = { type: "string" }, L = { type: "array", items: S };
const CHAMPS_PROJET = { resume: S, type_album: { type: "string", enum: [...TYPES_ALBUM] }, personnes: S, jours: { type: "array", items: { type: "object", additionalProperties: false, required: ["jour", "recit"], properties: { jour: S, recit: S } } }, activites: L, ambiance: S, temps_forts: L, manques: L, hypotheses: L };
export const corpsProjet = (releve: string): CorpsCompo => ({
  model: MODELE_FICHE, reasoning: { effort: "low" },
  input: [{ role: "user", content: [{ type: "input_text", text: CONSIGNE_PROJET }, { type: "input_text", text: releve }] }],
  text: { format: { type: "json_schema", name: "fiche_projet", strict: true, schema: { type: "object", additionalProperties: false, required: Object.keys(CHAMPS_PROJET), properties: CHAMPS_PROJET } } },
});
export function lireReponseProjet(rep: unknown): Relu<RecitProjet> {
  let x: unknown = rep;
  if (typeof rep === "string") { try { x = JSON.parse(rep); } catch { return { ok: false, phrase: "récit illisible" }; } }
  const o = x as Record<string, unknown> | null;
  if (!o || typeof o !== "object" || typeof o.resume !== "string") return { ok: false, phrase: "ce n'est pas un récit de projet" };
  const t = (v: unknown, m: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, m) : "");
  const liste = (v: unknown, n: number) => (Array.isArray(v) ? v.map((y) => t(y, 240)).filter(Boolean).slice(0, n) : []);
  return { ok: true, valeur: {
    resume: t(o.resume, 600), type_album: (TYPES_ALBUM as readonly unknown[]).includes(o.type_album) ? o.type_album as RecitProjet["type_album"] : "autre", personnes: t(o.personnes, 400),
    jours: (Array.isArray(o.jours) ? o.jours : []).map((j) => ({ jour: t((j as Record<string, unknown>)?.jour, 5), recit: t((j as Record<string, unknown>)?.recit, 300) })).filter((j) => /^\d\d\/\d\d$/.test(j.jour)).slice(0, 60),
    activites: liste(o.activites, 12), ambiance: t(o.ambiance, 80), temps_forts: liste(o.temps_forts, 6), manques: liste(o.manques, 3), hypotheses: liste(o.hypotheses, 8),
  } };
}
