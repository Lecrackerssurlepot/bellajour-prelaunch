/**
 * LE WORKER DU COMPOSITEUR (04/12/2026) : compose hors du fil principal, pour que l'éditeur ne gèle plus (≈ 70 s sur 164 photos).
 *
 * N'est JAMAIS importé par l'application : `scripts/bundle-worker-compositeur.ts` l'empaquette (esbuild, IIFE autonome) dans
 * `public/workers/compositeur-<hash>.js`, que l'éditeur ouvre par le nom du manifeste (`workerManifeste.ts`). Il appelle `composerSur`
 * TEL QUEL (même code que le chemin direct : le harnais compare les deux sorties à l'octet) et ne fait rien d'autre :
 *   - à son chargement : `{ type: "pret", version }` (la poignée de main) ;
 *   - à `{ type: "composer", id, entree }` : des `{ type: "avance" }` (« double i sur n », au plus une par planche), puis `{ type: "issue" }` ;
 *   - une sortie qui ne se clone pas : `{ type: "erreur" }` (la page compose alors sur le fil principal et le dit).
 * L'annulation : la page appelle `worker.terminate()`. Rien en base, rien sur le réseau.
 */

import { composerSur } from "./index";
import { VERSION_PROTOCOLE_WORKER, type DepuisWorker, type VersWorker } from "./protocoleWorker";

type Portee = { onmessage: ((ev: { data: VersWorker }) => void) | null; postMessage: (m: DepuisWorker) => void };
const portee = globalThis as unknown as Portee;

portee.onmessage = (ev) => {
  const m = ev.data;
  if (!m || m.type !== "composer") return;
  const { id } = m;
  try {
    const issue = composerSur(m.entree, { surAvance: (avance) => portee.postMessage({ type: "avance", id, avance }) });
    portee.postMessage({ type: "issue", id, issue });
  } catch (err) {
    portee.postMessage({ type: "erreur", id, message: err instanceof Error ? err.message : String(err) });
  }
};
portee.postMessage({ type: "pret", version: VERSION_PROTOCOLE_WORKER });
