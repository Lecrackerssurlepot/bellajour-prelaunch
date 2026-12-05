/**
 * LE WORKER DU COMPOSITEUR (04/12/2026, le gel de l'éditeur) : empaquette `src/lib/mise-en-page/compositeur/worker.ts` en UN fichier
 * autonome (IIFE, aucun import), `public/workers/compositeur-<hash>.js`, et écrit le manifeste `compositeur/workerManifeste.ts` qui en
 * donne le nom à l'éditeur.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/bundle-worker-compositeur.ts
 *
 * Lancé par `predev` et `prebuild` (package.json). Pourquoi pas `new Worker(new URL("./x.ts", import.meta.url))` : Turbopack recopie le
 * .ts brut sans le compiler, le navigateur reçoit du TypeScript et le worker ne démarre jamais (mémoire « worker .ts non compilé »).
 * Le hash est celui des OCTETS produits (sha256, 12 hexas) : un nom = un contenu, donc une adresse qu'on peut garder en cache. Les
 * anciens fichiers hachés sont retirés de `public/workers/` (ce sont des produits, régénérés à chaque build, pas du code).
 * Le harnais (`verif-mep-worker.ts`) refait le paquet en mémoire et exige le même hash, le même nom et les mêmes octets.
 * Local : ni base, ni réseau.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { build } from "esbuild";

export const ENTREE_WORKER = "src/lib/mise-en-page/compositeur/worker.ts";
export const DOSSIER_WORKERS = "public/workers";
export const MANIFESTE_WORKER = "src/lib/mise-en-page/compositeur/workerManifeste.ts";
export const PREFIXE_WORKER = "compositeur-";
export const MOTIF_WORKER = /^compositeur-[0-9a-f]{12}\.js$/;

/** Le paquet, en mémoire : ses octets, leur hash et le nom du fichier. Déterministe (même esbuild, mêmes sources = mêmes octets). */
export async function construireWorker(racine = process.cwd()): Promise<{ code: Buffer; hash: string; nom: string }> {
  const r = await build({
    absWorkingDir: racine,
    entryPoints: [ENTREE_WORKER],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2020",
    minify: true,
    legalComments: "none",
    charset: "utf8",
    tsconfig: join(racine, "tsconfig.json"),
    logLevel: "silent",
  });
  const sortie = r.outputFiles?.[0];
  if (!sortie) throw new Error("esbuild n'a rien produit");
  const code = Buffer.from(sortie.contents);
  const hash = createHash("sha256").update(code).digest("hex").slice(0, 12);
  return { code, hash, nom: `${PREFIXE_WORKER}${hash}.js` };
}

export const texteManifeste = (nom: string): string =>
  `/* GÉNÉRÉ par scripts/bundle-worker-compositeur.ts (predev, prebuild) : jamais édité à la main. Le harnais exige que ce nom soit celui
   du paquet refait depuis les sources (verif-mep-worker.ts). */
export const WORKER_COMPOSITEUR = ${JSON.stringify(nom)};
`;

async function principal(): Promise<void> {
  const racine = process.cwd();
  const { code, nom } = await construireWorker(racine);
  const dossier = resolve(racine, DOSSIER_WORKERS);
  if (!existsSync(dossier)) mkdirSync(dossier, { recursive: true });
  const cible = join(dossier, nom);
  if (!existsSync(cible) || !readFileSync(cible).equals(code)) writeFileSync(cible, code);
  let retires = 0;
  for (const f of readdirSync(dossier)) if (f.startsWith(PREFIXE_WORKER) && f !== nom) { unlinkSync(join(dossier, f)); retires += 1; }
  const manifeste = resolve(racine, MANIFESTE_WORKER);
  const texte = texteManifeste(nom);
  /* réécrit seulement s'il change : un fichier touché pour rien relancerait la compilation du serveur de dev */
  if (!existsSync(manifeste) || readFileSync(manifeste, "utf8") !== texte) writeFileSync(manifeste, texte);
  console.log(`worker du compositeur : ${DOSSIER_WORKERS}/${nom} (${(code.length / 1024).toFixed(0)} Ko)${retires ? `, ${retires} ancien${retires > 1 ? "s" : ""} retiré${retires > 1 ? "s" : ""}` : ""}`);
}

if (process.argv[1]?.endsWith("bundle-worker-compositeur.ts")) {
  principal().catch((err: unknown) => {
    console.error("worker du compositeur : échec", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
