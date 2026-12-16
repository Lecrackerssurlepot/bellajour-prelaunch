/**
 * ÉTAPE 1, LA LECTURE : LES REPRISES (16/12/2026, D40). Module PUR. Trois choses distinctes, là où tout s'appelait « rafale » :
 *   - DOUBLON : le même fichier, copié ou recompressé (empreinte presque identique, sans condition de temps) : reste mesuré par `mesures.ts` ;
 *   - RAFALE : la même photo refaite en 3 secondes au plus ;
 *   - PRISE PROCHE : la même photo refaite dans les 30 secondes.
 *
 * Pourquoi l'empreinte ne suffit pas (banc du 16/12, Madrid) : deux prises de la même table à 2 s d'écart ont 24 bits d'écart, autant que
 * deux photos sans rapport. On compare donc les images elles-mêmes, puis l'IA tranche les paires douteuses avec une question d'iconographe :
 * « est-ce la même photo prise deux fois ? ». Résultat sur Madrid : voir `docs/moteur/LECTURE.md`.
 *
 * Rien n'est écarté ici : un groupe et un avis sur la meilleure. Le Tri choisit.
 */

import { MODELE_FICHE } from "./fichePhoto";
import type { CorpsCompo, Relu } from "../editeur/lireLesPhotos";

/** Deux photos plus éloignées que cela ne sont pas une reprise. */
export const REPRISE_FENETRE_S = 30;
export const RAFALE_S = 3;
/** Au-dessus : la même photo, sans demander. Sur Madrid, aucune paire différente ne dépasse 0,88. */
export const RESSEMBLANCE_SURE = 0.92;
/** En dessous : deux photos différentes, sans demander. Sur Madrid, aucune vraie reprise n'est sous 0,71. */
export const RESSEMBLANCE_BASSE = 0.5;
export const PAIRE_MAX_PX = 512;
/** Le côté de l'image grise comparée, et le décalage cherché. */
export const GRIS_COTE = 64;
const DECALAGE = 10;

/**
 * La ressemblance de deux images grises 64 × 64, de -1 à 1 : la meilleure corrélation en décalant l'une sur l'autre de 10 px au plus.
 * Un léger déplacement du téléphone ne la fait pas tomber, contrairement à l'empreinte.
 */
export function ressemblance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const N = GRIS_COTE;
  if (a.length !== N * N || b.length !== N * N) return 0;
  let mieux = -1;
  for (let dy = -DECALAGE; dy <= DECALAGE; dy += 2) for (let dx = -DECALAGE; dx <= DECALAGE; dx += 2) {
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0;
    for (let y = Math.max(0, dy); y < Math.min(N, N + dy); y++) for (let x = Math.max(0, dx); x < Math.min(N, N + dx); x++) {
      const u = a[y * N + x], v = b[(y - dy) * N + (x - dx)];
      sa += u; sb += v; saa += u * u; sbb += v * v; sab += u * v; n += 1;
    }
    const d = Math.sqrt(Math.max(0, saa - (sa * sa) / n) * Math.max(0, sbb - (sb * sb) / n));
    if (d > 1e-6) mieux = Math.max(mieux, (sab - (sa * sb) / n) / d);
  }
  return mieux;
}

export type PhotoDatee = { id: string; date: string | null; personne: string };
export type PaireCandidate = { a: string; b: string; secondes: number };
/** L'écart de temps d'une paire sans date : inconnu, donc jamais une rafale. */
export const SANS_DATE = Number.MAX_SAFE_INTEGER;
const secondes = (d: string | null): number | null => { const t = d ? Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(d) ? d : `${d}Z`) : NaN; return Number.isFinite(t) ? t / 1000 : null; };

/** Les paires à comparer : même déposant, 30 s d'écart au plus. Deux téléphones n'ont pas la même horloge. */
export function pairesCandidates(photos: readonly PhotoDatee[]): PaireCandidate[] {
  const l = photos.map((p) => ({ ...p, t: secondes(p.date) })).filter((p): p is PhotoDatee & { t: number } => p.t !== null).sort((x, y) => x.t - y.t || (x.id < y.id ? -1 : 1));
  const out: PaireCandidate[] = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j].t - l[i].t <= REPRISE_FENETRE_S; j++) if (l[i].personne === l[j].personne) out.push({ a: l[i].id, b: l[j].id, secondes: l[j].t - l[i].t });
  return out;
}

/** Le côté de la miniature qui trie les paires sans date avant la vraie comparaison. */
const PETIT = 16;
function reduire(g: ArrayLike<number>): Float64Array {
  const o = new Float64Array(PETIT * PETIT), k = GRIS_COTE / PETIT;
  for (let i = 0; i < GRIS_COTE * GRIS_COTE; i++) o[Math.floor(Math.floor(i / GRIS_COTE) / k) * PETIT + Math.floor((i % GRIS_COTE) / k)] += g[i];
  const m = o.reduce((s, v) => s + v, 0) / o.length; let n = 0;
  for (let i = 0; i < o.length; i++) { o[i] -= m; n += o[i] * o[i]; }
  n = Math.sqrt(n) || 1;
  return o.map((v) => v / n);
}
/** Sous cette ressemblance de miniatures, deux photos ne valent pas la vraie comparaison. */
const PETIT_MIN = 0.8;
/** Sans date, seule la quasi-certitude compte : une photo reçue par messagerie est souvent la copie d'une autre (Australie : 0,97 ; la suivante, 0,84). */
export const RESSEMBLANCE_SANS_DATE = RESSEMBLANCE_SURE;
export const SANS_DATE_PAR_PHOTO = 3;
/** Les paires dont une photo au moins n'a pas de date (photos reçues par messagerie) : le temps n'aide pas, l'image décide seule qui mérite la question. */
export function pairesSansDate(photos: readonly PhotoDatee[], gris: ReadonlyMap<string, ArrayLike<number>>): PaireCandidate[] {
  const l = photos.filter((p) => gris.get(p.id)?.length === GRIS_COTE * GRIS_COTE).map((p) => ({ id: p.id, sans: secondes(p.date) === null, g: gris.get(p.id)!, m: reduire(gris.get(p.id)!) }));
  const trouvees: (PaireCandidate & { r: number })[] = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    if (!l[i].sans && !l[j].sans) continue;
    let c = 0;
    for (let k = 0; k < l[i].m.length; k++) c += l[i].m[k] * l[j].m[k];
    if (c < PETIT_MIN) continue;
    const r = ressemblance(l[i].g, l[j].g);
    if (r >= RESSEMBLANCE_SANS_DATE) trouvees.push({ a: l[i].id, b: l[j].id, secondes: SANS_DATE, r });
  }
  /* au plus trois questions par photo, les plus ressemblantes d'abord : un lot de cent brumes pareilles ne coûte pas cent fois cent appels */
  const n = new Map<string, number>(), out: PaireCandidate[] = [];
  for (const { r: _r, ...p } of trouvees.sort((x, y) => y.r - x.r)) {
    void _r;
    if ((n.get(p.a) ?? 0) >= SANS_DATE_PAR_PHOTO || (n.get(p.b) ?? 0) >= SANS_DATE_PAR_PHOTO) continue;
    n.set(p.a, (n.get(p.a) ?? 0) + 1); n.set(p.b, (n.get(p.b) ?? 0) + 1); out.push(p);
  }
  return out;
}

/** Ce que l'image dit seule : « reprise » (sûr : on ne demande à l'IA que la meilleure des deux), « differente » (aucun appel), ou « demander » (l'IA tranche). */
export const verdictImage = (r: number): "reprise" | "differente" | "demander" => (r >= RESSEMBLANCE_SURE ? "reprise" : r < RESSEMBLANCE_BASSE ? "differente" : "demander");

export const CONSIGNE_PAIRE = `Voici deux photos prises à quelques secondes d'écart par la même personne. Question d'iconographe : est-ce la MÊME PHOTO prise deux fois (une reprise), ou deux photos différentes ?
- "reprise" : le sujet principal est le même ET il est vu sous le même angle ET la composition se ressemble ; seuls changent un léger décalage, un zoom, le passage portrait/paysage, un geste. Dans un album, publier les deux ferait doublon.
- "differente" : le sujet principal change, OU l'angle de vue change, OU le photographe s'est tourné, OU une personne ou un objet important n'est que dans une des deux. Être au même endroit, dans le même bâtiment ou devant le même paysage ne suffit PAS.
Compare d'abord le sujet principal de chaque photo, puis sa place dans l'image, puis réponds.
"sujet_1" et "sujet_2" : le sujet principal de chaque photo en 6 mots au plus. "lien" : "reprise" ou "differente". "meilleure" : "1", "2" ou "egal" (netteté, cadrage, expression). "raison" : 8 mots au plus.`;
const SCHEMA_PAIRE = {
  type: "object", additionalProperties: false, required: ["sujet_1", "sujet_2", "lien", "meilleure", "raison"],
  properties: { sujet_1: { type: "string" }, sujet_2: { type: "string" }, lien: { type: "string", enum: ["reprise", "differente"] }, meilleure: { type: "string", enum: ["1", "2", "egal"] }, raison: { type: "string" } },
};
export const corpsPaire = (a: string, b: string): CorpsCompo => ({
  model: MODELE_FICHE, reasoning: { effort: "none" },
  input: [{ role: "user", content: [
    { type: "input_text", text: CONSIGNE_PAIRE }, { type: "input_text", text: "Photo 1 :" }, { type: "input_image", image_url: a, detail: "high" },
    { type: "input_text", text: "Photo 2 :" }, { type: "input_image", image_url: b, detail: "high" },
  ] }],
  text: { format: { type: "json_schema", name: "paire", strict: true, schema: SCHEMA_PAIRE } },
});
export type AvisPaire = { lien: "reprise" | "differente"; meilleure: "1" | "2" | "egal"; raison: string };
export function lireReponsePaire(rep: unknown): Relu<AvisPaire> {
  let x: unknown = rep;
  if (typeof rep === "string") { try { x = JSON.parse(rep); } catch { return { ok: false, phrase: "réponse illisible" }; } }
  const o = x as Record<string, unknown> | null;
  if (!o || typeof o !== "object" || (o.lien !== "reprise" && o.lien !== "differente")) return { ok: false, phrase: "ce n'est pas un avis sur deux photos" };
  return { ok: true, valeur: { lien: o.lien, meilleure: o.meilleure === "1" || o.meilleure === "2" ? o.meilleure : "egal", raison: typeof o.raison === "string" ? o.raison.replace(/\s+/g, " ").trim().slice(0, 80) : "" } };
}

/** Une paire jugée. `par` dit qui a tranché : l'image (gratuit) ou l'IA. */
export type PaireJugee = PaireCandidate & { lien: "reprise" | "differente"; par: "image" | "ia"; ressemblance: number; meilleure: "a" | "b" | null; raison: string };
export type GroupeReprise = { type: "rafale" | "prise_proche"; photos: string[]; meilleure: string; raison: string };

/**
 * Les groupes, d'après les paires jugées « reprise » : deux photos sont ensemble si une chaîne de reprises les relie. `rafale` si toutes
 * se suivent à 3 s au plus. La meilleure : le plus d'avis gagnés, puis l'intérêt de la fiche, puis la première. C'est un avis.
 */
export function groupesDeReprises(paires: readonly PaireJugee[], interet: (id: string) => number, ordre: (id: string) => number): GroupeReprise[] {
  const pere = new Map<string, string>();
  const racine = (x: string): string => { let r = x; while (pere.get(r) !== undefined && pere.get(r) !== r) r = pere.get(r)!; return r; };
  const liees = paires.filter((p) => p.lien === "reprise");
  for (const p of liees) { for (const id of [p.a, p.b]) if (!pere.has(id)) pere.set(id, id); pere.set(racine(p.a), racine(p.b)); }
  const g = new Map<string, string[]>();
  for (const id of pere.keys()) g.set(racine(id), [...(g.get(racine(id)) ?? []), id]);
  return [...g.values()].map((ids) => {
    const l = [...ids].sort((x, y) => ordre(x) - ordre(y) || (x < y ? -1 : 1));
    const dedans = liees.filter((p) => l.includes(p.a));
    const voix = new Map<string, number>();
    for (const p of dedans) if (p.meilleure) { const id = p[p.meilleure]; voix.set(id, (voix.get(id) ?? 0) + 1); }
    const meilleure = [...l].sort((x, y) => (voix.get(y) ?? 0) - (voix.get(x) ?? 0) || interet(y) - interet(x) || ordre(x) - ordre(y))[0];
    const serre = l.slice(1).every((id, i) => dedans.some((p) => p.secondes <= RAFALE_S && ((p.a === l[i] && p.b === id) || (p.b === l[i] && p.a === id))));
    return { type: serre ? "rafale" as const : "prise_proche" as const, photos: l, meilleure, raison: dedans.find((p) => p.meilleure && p[p.meilleure] === meilleure)?.raison || "même photo refaite" };
  }).sort((x, y) => ordre(x.photos[0]) - ordre(y.photos[0]));
}
