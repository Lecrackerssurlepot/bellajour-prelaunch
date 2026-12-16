/**
 * LE PILOTE DE LA LECTURE (16/12/2026, D40) : un bouton, tous les étages, dans l'ordre, chacun avec son temps et son prix.
 *   1 dépôt · 2 mesures · 3 fiches (IA, une photo = un appel) · 4 reprises · 5 contrôle · 6 projet · 7 garde dans ce navigateur.
 * Les règles sont dans les modules purs (`etapes/`) ; ici, l'ordre, les appels et les reprises sur échec. Il n'écarte aucune photo.
 */

import { estCapture, estCleDossier, type Catalogue, type Geste, type LectureIA, type Lecture, type TempsEtage } from "@/lib/mise-en-page/editeur";
import { FICHES_EN_VOL, FICHE_MAX_PX, type FichePhoto } from "@/lib/mise-en-page/etapes/fichePhoto";
import { GRIS_COTE, PAIRE_MAX_PX, SANS_DATE, groupesDeReprises, pairesCandidates, pairesSansDate, ressemblance, verdictImage, type AvisPaire, type GroupeReprise, type PaireJugee } from "@/lib/mise-en-page/etapes/reprises";
import { COULEURS_PX, couleursDePixels, type CouleurLue } from "@/lib/mise-en-page/etapes/couleurs";
import { adoucir64, confirmerFlou, ficheDeCapture } from "@/lib/mise-en-page/etapes/pixels";
import { releveProjet, type RecitProjet } from "@/lib/mise-en-page/etapes/ficheProjet";
import { assemblerLecture } from "@/lib/mise-en-page/etapes/assembler";
import { comparerChrono } from "@/lib/mise-en-page/magazine";
import type { Adresse } from "./contexte";
import { chargerOctets } from "./chargerImage";
import { mesurerManquantes } from "./mesuresClient";


const ROUTE = "/api/admin/atelier/mise-en-page/lecture-ia";
export const ETAGES_LECTURE = ["depot", "mesures", "fiches", "reprises", "controle", "projet"] as const;
export type EtageLecture = (typeof ETAGES_LECTURE)[number];
export type Avance = { etage: EtageLecture; fait: number; total: number; temps: TempsEtage[] };
export type BilanLecture = { ok: true; lecture: LectureIA; sansFiche: string[]; capturesGardees: number } | { ok: false; phrase: string };
/** Les refus qui arrêtent tout : recommencer photo après photo ne servirait à rien. */
const BLOQUANTS: Readonly<Record<string, string>> = { photos_clients_non_autorisees: "Lecture fermée pour ces photos", openai_absente: "Clé OpenAI absente", non_authentifie: "Session expirée" };

type Rendu<T> = { ok: true; resultat: T; dollars: number; mini?: string; gris?: string; nettete?: number; couleurs?: CouleurLue[] } | { ok: false; erreur: string; dollars: number };
async function poster<T>(corps: Record<string, unknown>, signal: AbortSignal): Promise<Rendu<T>> {
  try {
    const r = await fetch(ROUTE, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(corps), signal });
    const j = (await r.json().catch(() => null)) as (Record<string, unknown> & { ok?: boolean; resultat?: T; error?: string }) | null;
    const dollars = typeof j?.dollars === "number" ? j.dollars : 0;
    if (r.ok && j?.ok && j.resultat !== undefined) return { ok: true, resultat: j.resultat, dollars, mini: j.mini as string | undefined, gris: j.gris as string | undefined, nettete: j.nettete as number | undefined, couleurs: j.couleurs as CouleurLue[] | undefined };
    return { ok: false, erreur: j?.error ?? `http_${r.status}`, dollars };
  } catch { return { ok: false, erreur: signal.aborted ? "arrete" : "reseau", dollars: 0 }; }
}

/** L'image envoyée par l'écran (création libre, HEIC que le serveur n'ouvre pas) : la PLUS GRANDE d'abord, jamais la vignette en premier. */
async function imageEcran(a: Adresse | undefined, signal: AbortSignal): Promise<{ image: string; mini: string; gris: string; couleurs: CouleurLue[] } | null> {
  for (const u of [a?.moyenne, a?.original, a?.vignette]) {
    if (!u || signal.aborted) continue;
    try {
      const octets = await chargerOctets(u, signal);
      if (!octets) continue;
      const im = await createImageBitmap(octets, { imageOrientation: "from-image" });
      const dessiner = (l: number, h: number) => { const cv = document.createElement("canvas"); cv.width = l; cv.height = h; const g = cv.getContext("2d", { willReadFrequently: true })!; g.drawImage(im, 0, 0, l, h); return { cv, g }; };
      const tenir = (cote: number) => { const k = Math.min(1, cote / Math.max(im.width, im.height)); return dessiner(Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k))).cv.toDataURL("image/jpeg", 0.82); };
      const px = dessiner(GRIS_COTE, GRIS_COTE).g.getImageData(0, 0, GRIS_COTE, GRIS_COTE).data;
      const g = new Uint8Array(GRIS_COTE * GRIS_COTE);
      for (let i = 0; i < g.length; i++) g[i] = Math.round(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]);
      const kc = Math.min(1, COULEURS_PX / Math.max(im.width, im.height)), pc = dessiner(Math.max(1, Math.round(im.width * kc)), Math.max(1, Math.round(im.height * kc)));
      const out = { couleurs: couleursDePixels(pc.g.getImageData(0, 0, pc.cv.width, pc.cv.height).data, 4), image: tenir(FICHE_MAX_PX), mini: tenir(PAIRE_MAX_PX), gris: btoa(String.fromCharCode(...adoucir64(g))) };
      im.close();
      return out;
    } catch { /* l'adresse suivante */ }
  }
  return null;
}
const octetsDe = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
async function enVol<T>(l: readonly T[], n: number, signal: AbortSignal, f: (x: T) => Promise<void>): Promise<void> {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length && !signal.aborted) await f(l[i++]); }));
}

export async function lireLeProjet(d: {
  catalogue: Catalogue; mesures: Lecture["mesures"]; ecartees: ReadonlySet<string>; adresses: ReadonlyMap<string, Adresse>; cle: string;
  /** Les fiches déjà lues : gardées, jamais repayées. */ deja: ReadonlyMap<string, FichePhoto>;
  /** Les reprises déjà trouvées : celles de photos non relues sont gardées. */ dejaGroupes?: readonly GroupeReprise[];
  envoyer: (g: Geste) => void; signal: AbortSignal; avance: (a: Avance) => void;
}): Promise<BilanLecture> {
  const temps: TempsEtage[] = [];
  const dire = (etage: EtageLecture, fait: number, total: number) => d.avance({ etage, fait, total, temps: [...temps] });
  const clore = (etage: EtageLecture, t0: number, appels: number, dollars: number) => temps.push({ etage, ms: Math.round(performance.now() - t0), appels, dollars });
  const photos = [...d.catalogue.values()].sort(comparerChrono);

  /* 1. le dépôt : déjà en base, rien à relire */
  let t0 = performance.now();
  dire("depot", photos.length, photos.length);
  clore("depot", t0, 0, 0);

  /* 2. les mesures du poste (empreinte, couleurs, lumière, zone calme) */
  t0 = performance.now();
  await mesurerManquantes(d.catalogue, d.adresses, d.envoyer, (f, t) => dire("mesures", f, t), d.signal);
  clore("mesures", t0, 0, 0);

  /* 3. les fiches : une photo, un appel ; une capture d'écran ne part pas ; un échec est relancé une fois */
  t0 = performance.now();
  const fiches = new Map<string, FichePhoto>(d.deja), minis = new Map<string, string>(), gris = new Map<string, Uint8Array>();
  let captures = 0, dollars = 0, appels = 0, fait = 0, bloque: string | null = null;
  const aLire = photos.filter((p) => {
    if (d.ecartees.has(p.id)) return false;
    if (estCapture(p, d.mesures?.[p.id])) { fiches.set(p.id, ficheDeCapture()); captures += 1; return false; }
    return !fiches.has(p.id);
  });
  const dossier = estCleDossier(d.cle);
  const lire = async (id: string): Promise<boolean> => {
    if (bloque) return false;
    let r: Rendu<FichePhoto> = { ok: false, erreur: "ecran", dollars: 0 };
    if (dossier) { r = await poster<FichePhoto>({ cle: d.cle, etape: "fiche", photo: id }, d.signal); appels += 1; dollars += r.dollars; }
    let ecran: Awaited<ReturnType<typeof imageEcran>> = null;
    if (!r.ok && (r.erreur === "ecran" || r.erreur === "photo_illisible")) {
      ecran = await imageEcran(d.adresses.get(id), d.signal);
      if (!ecran) return false;
      r = await poster<FichePhoto>({ cle: d.cle, etape: "fiche", image: ecran.image }, d.signal); appels += 1; dollars += r.dollars;
    }
    if (!r.ok) { if (BLOQUANTS[r.erreur]) bloque = BLOQUANTS[r.erreur]; return false; }
    const couleurs = r.couleurs ?? ecran?.couleurs;
    fiches.set(id, { ...confirmerFlou(r.resultat, r.nettete ?? null), ...(couleurs?.length ? { couleurs } : {}) });
    const m = r.mini ?? ecran?.mini, g = r.gris ?? ecran?.gris;
    if (m) minis.set(id, m);
    if (g) gris.set(id, octetsDe(g));
    return true;
  };
  dire("fiches", 0, aLire.length);
  const rates: string[] = [];
  await enVol(aLire, FICHES_EN_VOL, d.signal, async (p) => { if (!(await lire(p.id))) rates.push(p.id); dire("fiches", ++fait, aLire.length); });
  if (bloque) return { ok: false, phrase: bloque };
  const sansFiche: string[] = [];
  await enVol(rates, 4, d.signal, async (id) => { if (!(await lire(id))) sansFiche.push(id); });
  if (d.signal.aborted) return { ok: false, phrase: "Arrêté" };
  if (!fiches.size) return { ok: false, phrase: "Aucune photo lue" };
  clore("fiches", t0, appels, dollars);

  /* 4. les reprises : les images comparées, puis l'IA sur les paires douteuses */
  t0 = performance.now(); appels = 0; dollars = 0; fait = 0;
  const lisible = (id: string) => !fiches.get(id)?.document;
  const paires = pairesCandidates(photos.filter((p) => fiches.has(p.id) && lisible(p.id)));
  /* une fiche gardée d'avant n'a pas ses images : on les reprend de l'écran, seulement pour les paires */
  const manquent = [...new Set(paires.flatMap((p) => [p.a, p.b]))].filter((id) => !gris.has(id));
  await enVol(manquent, 4, d.signal, async (id) => { const e = await imageEcran(d.adresses.get(id), d.signal); if (e) { minis.set(id, e.mini); gris.set(id, octetsDe(e.gris)); } });
  paires.push(...pairesSansDate(photos.filter((p) => gris.has(p.id) && lisible(p.id)), gris));
  const jugees: PaireJugee[] = [];
  dire("reprises", 0, paires.length);
  await enVol(paires, FICHES_EN_VOL, d.signal, async (p) => {
    const ga = gris.get(p.a), gb = gris.get(p.b), ma = minis.get(p.a), mb = minis.get(p.b);
    if (ga && gb) {
      /* sans date, l'image ne suffit pas : l'IA confirme toujours */
      const r = ressemblance(ga, gb), v = p.secondes === SANS_DATE ? "demander" : verdictImage(r);
      const x = v !== "differente" && ma && mb ? await poster<AvisPaire>({ cle: d.cle, etape: "paire", images: [ma, mb] }, d.signal) : null;
      if (x) { appels += 1; dollars += x.dollars; }
      const avis = x?.ok ? x.resultat : null;
      jugees.push({ ...p, lien: v === "demander" ? avis?.lien ?? "differente" : v, par: v === "demander" && avis ? "ia" : "image", ressemblance: r, meilleure: avis?.meilleure === "1" ? "a" : avis?.meilleure === "2" ? "b" : null, raison: avis?.raison ?? "" });
    }
    dire("reprises", ++fait, paires.length);
  });
  const rang = new Map(photos.map((p, i) => [p.id, i] as const));
  const neufs = groupesDeReprises(jugees, (id) => fiches.get(id)?.interet ?? 0, (id) => rang.get(id) ?? 1e9);
  const pris = new Set(neufs.flatMap((g) => g.photos));
  const groupes = [...neufs, ...(d.dejaGroupes ?? []).filter((g) => g.photos.every((id) => d.deja.has(id) && !pris.has(id)))];
  if (d.signal.aborted) return { ok: false, phrase: "Arrêté" };
  clore("reprises", t0, appels, dollars);

  /* 5. le contrôle : chaque photo a sa fiche, ou son nom est dit */
  t0 = performance.now();
  dire("controle", fiches.size, photos.length - d.ecartees.size);
  clore("controle", t0, 0, 0);

  /* 6. la fiche du projet, sur le texte des fiches */
  t0 = performance.now();
  dire("projet", 0, 1);
  const r = await poster<RecitProjet>({ cle: d.cle, etape: "projet", releve: releveProjet(d.catalogue, fiches) }, d.signal);
  clore("projet", t0, 1, r.dollars);
  dire("projet", 1, 1);
  return { ok: true, sansFiche, capturesGardees: captures, lecture: assemblerLecture(d.catalogue, { fiches, groupes, recit: r.ok ? r.resultat : null, temps, quand: new Date().toISOString() }) };
}
