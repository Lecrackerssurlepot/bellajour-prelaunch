/**
 * Composer SANS GELER l'éditeur (04/12/2026) : la composition part dans le worker `public/workers/compositeur-<hash>.js` (nom donné par
 * `workerManifeste.ts`, fichier fabriqué par `scripts/bundle-worker-compositeur.ts` en predev et prebuild). La page reste utilisable,
 * la progression arrive (« double i sur n »), « Annuler » termine le worker (`worker.terminate()`).
 *
 * Repli : si le worker ne vient pas (fichier absent, erreur, version d'un autre protocole, rien après `ATTENTE_PRET_MS`, sortie qui
 * ne se clone pas), la composition se fait sur le fil principal comme avant (`composerSur`, le même code) et l'écran le dit en une
 * ligne. Une composition faite est GARDÉE en mémoire de séance par son entrée (`cleEntree`, l'horodatage `quand` mis à part) : une
 * autre taille déjà calculée, l'Analyse rouverte sans changement, reviennent sans recalcul. Rien en base, rien sur le réseau.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { composerSur, type AvanceCompo, type EntreeCompo, type IssueCompo } from "@/lib/mise-en-page/compositeur";
import { VERSION_PROTOCOLE_WORKER, type DepuisWorker, type VersWorker } from "@/lib/mise-en-page/compositeur/protocoleWorker";
import { WORKER_COMPOSITEUR } from "@/lib/mise-en-page/compositeur/workerManifeste";

/** Le temps laissé au worker pour se charger et dire « prêt » (un fichier de 900 Ko à analyser) avant le repli. */
export const ATTENTE_PRET_MS = 15_000;
/** Combien de compositions la séance garde (une par taille et par état de l'Analyse). */
const MEMOIRE_MAX = 12;
export const ADRESSE_WORKER = `/workers/${WORKER_COMPOSITEUR}`;

export type Voie = "worker" | "direct" | "memoire";
export type IssueEnFond = { issue: IssueCompo; voie: Voie; repli: string | null };

/* ─────────────── la mémoire de séance ─────────────── */

const memoire = new Map<string, IssueCompo>();

function hacher(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${s.length}-${(h2 >>> 0).toString(16)}${(h1 >>> 0).toString(16)}`;
}

/** La clé d'une entrée : tout ce qu'elle porte, sauf `quand` (l'heure de l'appel), les luminances résumées par photo (taille et sommes
 *  des images intégrales). Deux entrées de même clé composent le même magazine. */
export function cleEntree(e: EntreeCompo): string {
  const lums = e.luminances ? [...e.luminances].map(([id, l]) => [id, l.w, l.h, l.s[l.s.length - 1] ?? 0, l.s2[l.s2.length - 1] ?? 0]) : null;
  return hacher(JSON.stringify({ ...e, quand: null, luminances: lums }));
}

export const issueGardee = (e: EntreeCompo): IssueCompo | null => memoire.get(cleEntree(e)) ?? null;

function garderIssue(cle: string, issue: IssueCompo): void {
  memoire.delete(cle);
  memoire.set(cle, issue);
  while (memoire.size > MEMOIRE_MAX) memoire.delete(memoire.keys().next().value as string);
}

/* ─────────────── le worker ─────────────── */

type Reponse = { ok: true; issue: IssueCompo } | { ok: false; raison: string } | null;

function parLeWorker(entree: EntreeCompo, signal: AbortSignal, surAvance?: (a: AvanceCompo) => void): Promise<Reponse> {
  if (typeof Worker === "undefined") return Promise.resolve({ ok: false, raison: "navigateur sans worker" });
  let w: Worker;
  try { w = new Worker(ADRESSE_WORKER); } catch (err) { return Promise.resolve({ ok: false, raison: (err as Error)?.message || "worker refusé" }); }
  return new Promise<Reponse>((resoudre) => {
    let fini = false;
    const finir = (r: Reponse) => {
      if (fini) return;
      fini = true;
      clearTimeout(minuteur);
      signal.removeEventListener("abort", surAnnulation);
      w.terminate();
      resoudre(r);
    };
    const surAnnulation = () => finir(null);
    if (signal.aborted) { finir(null); return; }
    signal.addEventListener("abort", surAnnulation);
    const minuteur = setTimeout(() => finir({ ok: false, raison: "worker muet" }), ATTENTE_PRET_MS);
    w.onerror = (ev) => { ev.preventDefault(); finir({ ok: false, raison: ev.message || "worker absent" }); };
    w.onmessageerror = () => finir({ ok: false, raison: "réponse illisible" });
    w.onmessage = (ev: MessageEvent<DepuisWorker>) => {
      const m = ev.data;
      if (m.type === "pret") {
        if (m.version !== VERSION_PROTOCOLE_WORKER) { finir({ ok: false, raison: `worker version ${m.version}` }); return; }
        clearTimeout(minuteur);
        const msg: VersWorker = { type: "composer", id: 1, entree };
        try { w.postMessage(msg); } catch (err) { finir({ ok: false, raison: (err as Error)?.message || "entrée non transmissible" }); }
      } else if (m.type === "avance") surAvance?.(m.avance);
      else if (m.type === "issue") finir({ ok: true, issue: m.issue });
      else if (m.type === "erreur") finir({ ok: false, raison: m.message });
    };
  });
}

/**
 * Compose `entree` hors du fil principal ; `null` si annulé (`signal`). Jamais d'exception : `composerSur` ne jette pas (M-14), et un
 * échec du worker devient le repli sur le fil principal (`surRepli` reçoit la raison AVANT le gel, pour que l'écran la montre).
 */
export async function composerEnFond(entree: EntreeCompo, o: { signal: AbortSignal; surAvance?: (a: AvanceCompo) => void; surRepli?: (raison: string) => void }): Promise<IssueEnFond | null> {
  const cle = cleEntree(entree);
  const gardee = memoire.get(cle);
  if (gardee) { garderIssue(cle, gardee); return { issue: gardee, voie: "memoire", repli: null }; }
  if (o.signal.aborted) return null;
  const r = await parLeWorker(entree, o.signal, o.surAvance);
  if (r === null || o.signal.aborted) return null;
  if (r.ok) { garderIssue(cle, r.issue); return { issue: r.issue, voie: "worker", repli: null }; }
  console.warn("[compositeur] worker indisponible, composition sur la page :", r.raison);
  o.surRepli?.(r.raison);
  /* le temps de peindre la ligne « Calcul sur la page » avant que le fil principal ne se fige */
  await new Promise((ok) => setTimeout(ok, 60));
  if (o.signal.aborted) return null;
  const issue = composerSur(entree);
  garderIssue(cle, issue);
  return { issue, voie: "direct", repli: r.raison };
}

/* ─────────────── l'état d'un calcul, pour un écran ─────────────── */

export type Calcul = { quoi: string; avance: AvanceCompo | null; repli: string | null };
/** La progression n'est repeinte qu'une fois par `PAS_AVANCE_MS` (une pose envoie une avance par planche, et il y a des dizaines de poses). */
const PAS_AVANCE_MS = 120;

/** Un calcul à la fois par écran : en lancer un annule le précédent ; quitter l'écran annule le sien. */
export function useCalcul(): { calcul: Calcul | null; lancer: (quoi: string, entree: EntreeCompo) => Promise<IssueEnFond | null>; annuler: () => void } {
  const [calcul, setCalcul] = useState<Calcul | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => { ctrl.current?.abort(); }, []);
  const lancer = useCallback(async (quoi: string, entree: EntreeCompo) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    let peint = 0;
    setCalcul({ quoi, avance: null, repli: null });
    const r = await composerEnFond(entree, {
      signal: c.signal,
      surAvance: (avance) => { const t = performance.now(); if (t - peint < PAS_AVANCE_MS) return; peint = t; if (ctrl.current === c) setCalcul((s) => (s ? { ...s, avance } : s)); },
      surRepli: (repli) => { if (ctrl.current === c) setCalcul((s) => (s ? { ...s, repli } : s)); },
    });
    if (ctrl.current === c) { ctrl.current = null; setCalcul(null); }
    return r;
  }, []);
  const annuler = useCallback(() => { ctrl.current?.abort(); ctrl.current = null; setCalcul(null); }, []);
  return { calcul, lancer, annuler };
}
