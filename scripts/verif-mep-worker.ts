/**
 * Les tests du WORKER DU COMPOSITEUR (04/12/2026, le gel de l'éditeur), lancés par `verif-atelier.ts` (se lance aussi seul).
 * Sans base, sans réseau, sans photo :
 *   - le fichier servi correspond aux sources : le paquet refait EN MÉMOIRE depuis les sources (esbuild, mêmes options que
 *     `scripts/bundle-worker-compositeur.ts`) a le hash du nom présent dans `public/workers/`, le nom du manifeste et les mêmes octets
 *     (comme les copies de `public/mediapipe/` et `public/polices/`, comparées à leur paquet) ;
 *   - le worker et le chemin direct donnent le même magazine À L'OCTET une fois sérialisé (`serialiserCompo`), sur un lot fabriqué
 *     composé avec les réglages de l'éditeur, luminances (Map de Float64Array) comprises : le fichier servi tourne dans un VRAI fil
 *     (worker_threads), messages passés par le clonage structuré ;
 *   - le rappel de progression ne change pas la sortie ; l'écran ne compose plus sur le fil principal (repli excepté) ; les autres
 *     tailles ne se composent qu'au clic.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
import { composerSur, REGLAGES_EDITEUR, type AvanceCompo, type EntreeCompo, type IssueCompo, type Luminance } from "@/lib/mise-en-page/compositeur";
import { VERSION_PROTOCOLE_WORKER, serialiserCompo, type DepuisWorker } from "@/lib/mise-en-page/compositeur/protocoleWorker";
import { WORKER_COMPOSITEUR } from "@/lib/mise-en-page/compositeur/workerManifeste";
import { DOSSIER_WORKERS, MOTIF_WORKER, PREFIXE_WORKER, construireWorker, texteManifeste, MANIFESTE_WORKER } from "./bundle-worker-compositeur";
import { entree, voyageLarge } from "./verif-mep-compositeur";

type Ok = (nom: string, reussi: boolean) => void;

/** Une luminance fabriquée (images intégrales d'un dégradé 16 × 16, clair en haut) : la forme exacte de `Luminance`. */
function luminanceFabriquee(graine: number): Luminance {
  const w = 16, h = 16;
  const s = new Float64Array((w + 1) * (h + 1)), s2 = new Float64Array((w + 1) * (h + 1));
  for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) {
    const v = Math.max(0, Math.min(255, 230 - 9 * y + ((x * 7 + graine * 13) % 23)));
    const i = y * (w + 1) + x;
    s[i] = v + s[i - 1] + s[i - (w + 1)] - s[i - (w + 1) - 1];
    s2[i] = v * v + s2[i - 1] + s2[i - (w + 1)] - s2[i - (w + 1) - 1];
  }
  return { w, h, s, s2 };
}

/** Le lot de la comparaison : un voyage de 60 photos, les réglages de l'éditeur, des marques et des luminances. */
export function lotDuWorker(): EntreeCompo {
  const e0 = entree(voyageLarge(), { fiche: { theme: "road_trip" } });
  const luminances = new Map(e0.photos.map((p, i) => [p.id, luminanceFabriquee(i)] as const));
  return { ...e0, v2: REGLAGES_EDITEUR, luminances, marques: { coeurs: [e0.photos[3].id], gardees: [e0.photos[3].id, e0.photos[10].id] } };
}

/** Le fichier servi, dans un vrai fil : `onmessage` / `postMessage` du worker branchés sur `parentPort`. */
function composerParLeFichier(fichier: string, e: EntreeCompo): Promise<{ pret: number | null; avances: AvanceCompo[]; issue: IssueCompo | null; erreur: string | null }> {
  const amorce = `
    const { parentPort, workerData } = require("node:worker_threads");
    globalThis.postMessage = (m) => parentPort.postMessage(m);
    parentPort.on("message", (d) => { if (typeof globalThis.onmessage === "function") globalThis.onmessage({ data: d }); });
    (0, eval)(require("node:fs").readFileSync(workerData.fichier, "utf8"));
  `;
  return new Promise((resoudre) => {
    const w = new Worker(amorce, { eval: true, workerData: { fichier } });
    let pret: number | null = null;
    const avances: AvanceCompo[] = [];
    const fin = (issue: IssueCompo | null, erreur: string | null) => { void w.terminate(); resoudre({ pret, avances, issue, erreur }); };
    w.on("error", (err) => fin(null, err.message));
    w.on("message", (m: DepuisWorker) => {
      if (m.type === "pret") { pret = m.version; w.postMessage({ type: "composer", id: 7, entree: e }); }
      else if (m.type === "avance") avances.push(m.avance);
      else if (m.type === "issue") fin(m.id === 7 ? m.issue : null, m.id === 7 ? null : `id ${m.id}`);
      else if (m.type === "erreur") fin(null, m.message);
    });
  });
}

export async function verifierMepWorker(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, le worker du compositeur (04/12, le gel de l'éditeur) : fichier servi = sources, worker = chemin direct à l'octet —");
  const racine = process.cwd();

  /* ── le fichier servi correspond aux sources ── */
  const dossier = resolve(racine, DOSSIER_WORKERS);
  const presents = existsSync(dossier) ? readdirSync(dossier).filter((f) => f.startsWith(PREFIXE_WORKER)) : [];
  ok(`worker : un seul fichier haché dans ${DOSSIER_WORKERS}/ (${presents.join(", ") || "aucun"}), celui du manifeste`, presents.length === 1 && presents[0] === WORKER_COMPOSITEUR && MOTIF_WORKER.test(WORKER_COMPOSITEUR));
  const refait = await construireWorker(racine);
  const fichier = resolve(dossier, WORKER_COMPOSITEUR);
  const servi = existsSync(fichier) ? readFileSync(fichier) : null;
  ok(`worker : le paquet refait depuis les sources a le hash du fichier servi (${refait.nom} = ${WORKER_COMPOSITEUR}) et les mêmes octets ; sinon : npm run predev`, refait.nom === WORKER_COMPOSITEUR && !!servi && servi.equals(refait.code));
  ok("worker : le manifeste est celui que le script écrit (jamais édité à la main)", readFileSync(resolve(racine, MANIFESTE_WORKER), "utf8") === texteManifeste(WORKER_COMPOSITEUR));
  const code = servi?.toString("utf8") ?? "";
  ok("worker : autonome (IIFE, aucun import ni require restant)", code.startsWith('"use strict";(()=>{') && !/\bimport\s*[({"'`]|\bimport\s+\w|\brequire\(/.test(code));
  const pkg = JSON.parse(readFileSync(resolve(racine, "package.json"), "utf8")) as { scripts: Record<string, string> };
  ok("worker : fabriqué en predev ET en prebuild (package.json)", ["predev", "prebuild"].every((k) => (pkg.scripts[k] ?? "").includes("scripts/bundle-worker-compositeur.ts")));

  /* ── le worker et le chemin direct : même magazine, à l'octet ── */
  const e = lotDuWorker();
  const direct = composerSur(e);
  ok(`worker : le lot de comparaison se compose (${direct.ok ? `${direct.r.pages} pages` : direct.technique})`, direct.ok);
  const avancesDirectes: AvanceCompo[] = [];
  const avecRappel = composerSur(e, { surAvance: (a) => avancesDirectes.push(a) });
  ok("worker : le rappel de progression ne change pas la sortie (à l'octet), et il est appelé (« double i sur n », passes comptées)",
    serialiserCompo(avecRappel) === serialiserCompo(direct) && avancesDirectes.length > 0
      && avancesDirectes.every((a) => a.double >= 1 && a.double <= a.doubles && a.passe >= 1) && avancesDirectes[0].passe === 1 && avancesDirectes[0].double === 1);
  const parWorker = servi ? await composerParLeFichier(fichier, e) : { pret: null, avances: [], issue: null, erreur: "fichier absent" };
  ok(`worker : la poignée de main dit la version du protocole (${parWorker.pret} = ${VERSION_PROTOCOLE_WORKER})`, parWorker.pret === VERSION_PROTOCOLE_WORKER);
  ok(`worker : le fichier servi compose dans un vrai fil et rend le MÊME magazine que le chemin direct, à l'octet une fois sérialisé${parWorker.erreur ? ` (${parWorker.erreur})` : ""}`,
    !!parWorker.issue && serialiserCompo(parWorker.issue) === serialiserCompo(direct));
  ok("worker : ses messages de progression sont ceux du chemin direct", serialiserCompo(parWorker.avances) === serialiserCompo(avancesDirectes));
  const clone = structuredClone(direct);
  ok("worker : la sortie traverse le clonage structuré sans perte (aucune fonction, aucune classe perdue)", serialiserCompo(clone) === serialiserCompo(direct));

  /* ── l'écran ── */
  const ecran = readFileSync(resolve(racine, "src/app/admin/atelier/mise-en-page/[id]/Composer.tsx"), "utf8");
  const client = readFileSync(resolve(racine, "src/app/admin/atelier/mise-en-page/[id]/compositeurClient.ts"), "utf8");
  ok("worker : l'écran ne compose plus sur le fil principal (aucun `composerSur(` dans Composer.tsx ; tout passe par `composerEnFond` ou `useCalcul`)",
    !/composerSur\(/.test(ecran.replace(/\/\*[\s\S]*?\*\//g, "")) && ecran.includes("await composerEnFond(entreeCompo") && (ecran.match(/lancerCalcul\(/g) ?? []).length >= 2 && ecran.includes('lancerVue("La composition", base.brute)'));
  ok("worker : les autres tailles ne se composent qu'au clic (`taillesProposees` ne compose rien ; l'ancien calcul d'office est archivé)",
    /function taillesProposees\([^)]*\): AutreTaille\[\] \{\s*return autresTailles\([^;]*\.map\(\(a\) => \(\{ mot: a\.mot, taille: a\.taille \}\)\);\s*\}/.test(ecran)
      && !ecran.includes("composerAutres(") && existsSync(resolve(racine, "archive/composer-synchrone-2026-12/README.md")));
  ok("worker : « Annuler » termine le worker, le repli recompose sur le fil principal et le dit, aucune adresse `new URL(… .ts)`",
    client.includes("w.terminate()") && client.includes("const issue = composerSur(entree);") && client.includes("o.surRepli?.(r.raison)")
      && ecran.includes(">Annuler</button>") && ecran.includes("Calcul sur la page") && !/new Worker\(new URL/.test(client + ecran));
  ok("worker : une composition déjà faite revient de la mémoire de séance, clé sans l'heure (`quand: null`)", client.includes("quand: null") && client.includes('voie: "memoire"'));
}

if (process.argv[1]?.endsWith("verif-mep-worker.ts")) {
  let echecs = 0;
  void verifierMepWorker((n, r) => { if (!r) echecs++; console.log(`  ${r ? "ok" : "KO"}  ${n}`); }, (t) => console.log(`\n${t}`)).then(() => {
    console.log(echecs ? `\n${echecs} ECHEC(S)` : "\nTOUT PASSE");
    process.exit(echecs ? 1 : 0);
  });
}
