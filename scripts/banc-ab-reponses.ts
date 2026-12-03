/**
 * LES RÉPONSES DE MATHIAS au « CHOIX A OU B » (03/12/2026, fiche C25) : lit une ligne « 1A 2B 3A … » (ou un fichier qui la contient) et
 * `choix-a-ou-b.json`, puis rend les règles GAGNANTES, les PERDANTES, celles sans avis, et la TABLE RECALIBRÉE (proposée, jamais appliquée :
 * un poids ne change qu'avec le oui de Mathias). Une paire sans réponse ou « = » (égal) ne compte pour aucune règle.
 *
 * Recalibrage (règle simple, dite) : une ligne de la table (A-…, E-…) dont toutes les paires gagnent garde son poids × `GAGNE` ; dont toutes
 * perdent, × `PERD` ; partagée, inchangée. Une règle CG-… gagnante passe « à allumer », perdante « à éteindre », partagée « à rejouer ».
 * Pur hors lecture de fichiers. Ni base, ni réseau, aucun appel d'IA.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-ab-reponses.ts "1A 2B 3A …" [<choix-a-ou-b.json>] [--json <sortie>]
 */

import fs from "node:fs";
import path from "node:path";
import { EMPLACEMENTS, REGLAGES_ACCORDS, TABLE_ACCORDS } from "@/lib/mise-en-page/compositeur/accords";

const DEFAUT = "/Users/mathiasdurand/bellajour-prelaunch/design-explorations/banc-ab-2026-12-03/choix-a-ou-b.json";
const GAGNE = 1.5, PERD = 0.5;

type Paire = { paire: number; regle: string; valeurs: Record<string, { A: number; B: number }> };

/** « 1A 2b 3= 4B » → { 1: "A", 2: "B", 3: "=" , 4: "B" } ; tout autre mot est ignoré et dit. */
export function lireReponses(ligne: string): { reponses: Map<number, "A" | "B" | "=">; ignores: string[] } {
  const reponses = new Map<number, "A" | "B" | "=">();
  const ignores: string[] = [];
  for (const mot of ligne.split(/[\s,;]+/).filter(Boolean)) {
    const m = /^(\d{1,2})\s*([ABab=])$/.exec(mot);
    if (m) reponses.set(Number(m[1]), m[2].toUpperCase() as "A" | "B" | "="); else ignores.push(mot);
  }
  return { reponses, ignores };
}

export type Bilan = { regle: string; gagne: number; perd: number; egal: number; verdict: "gagnante" | "perdante" | "partagée" | "sans avis" };

export function bilanDesRegles(paires: readonly Paire[], reponses: ReadonlyMap<number, "A" | "B" | "=">): Bilan[] {
  const b = new Map<string, Bilan>();
  for (const p of paires) {
    const r = reponses.get(p.paire);
    for (const [regle, v] of Object.entries(p.valeurs)) {
      const x = b.get(regle) ?? { regle, gagne: 0, perd: 0, egal: 0, verdict: "sans avis" as const };
      if (r === "=") x.egal++;
      else if (r) { const choisi = v[r], autre = v[r === "A" ? "B" : "A"]; if (choisi > autre) x.gagne++; else if (choisi < autre) x.perd++; }
      b.set(regle, x);
    }
  }
  for (const x of b.values()) x.verdict = !x.gagne && !x.perd ? "sans avis" : x.gagne && !x.perd ? "gagnante" : x.perd && !x.gagne ? "perdante" : "partagée";
  return [...b.values()].sort((a, c) => (a.regle < c.regle ? -1 : 1));
}

function main(): void {
  const args = process.argv.slice(2).filter((a, i, l) => a !== "--json" && l[i - 1] !== "--json");
  const ligne = args[0] && fs.existsSync(args[0]) ? fs.readFileSync(args[0], "utf8") : args[0] ?? "";
  const fichier = path.resolve(args[1] ?? DEFAUT);
  const doc = JSON.parse(fs.readFileSync(fichier, "utf8")) as { paires: Paire[] };
  const { reponses, ignores } = lireReponses(ligne);
  const bilan = bilanDesRegles(doc.paires, reponses);
  const sans = doc.paires.filter((p) => !reponses.has(p.paire)).map((p) => p.paire);
  console.log(`${reponses.size} réponses sur ${doc.paires.length} paires${sans.length ? ` (sans réponse : ${sans.join(", ")})` : ""}${ignores.length ? ` ; ignoré : ${ignores.join(" ")}` : ""}\n`);
  for (const v of ["gagnante", "perdante", "partagée", "sans avis"] as const) {
    const l = bilan.filter((x) => x.verdict === v);
    if (l.length) console.log(`${v.toUpperCase()}S : ${l.map((x) => `${x.regle} (${x.gagne} gagne, ${x.perd} perd${x.egal ? `, ${x.egal} égal` : ""})`).join(" ; ")}`);
  }
  /* la table recalibrée (PROPOSÉE) : chaque ligne avec son poids d'avant et celui que les réponses proposent */
  const parId = new Map(bilan.map((x) => [x.regle, x]));
  const table = [...TABLE_ACCORDS.map((l) => ({ id: l.id, poids: l.poids ?? REGLAGES_ACCORDS.POIDS_LIGNE, raison: l.raison })), ...EMPLACEMENTS.map((l) => ({ id: l.id, poids: l.poids ?? REGLAGES_ACCORDS.POIDS_EMPLACEMENT, raison: l.raison }))]
    .map((l) => { const x = parId.get(l.id); const f = x?.verdict === "gagnante" ? GAGNE : x?.verdict === "perdante" ? PERD : 1; return { ...l, propose: Math.round(l.poids * f * 100) / 100, verdict: x?.verdict ?? "sans avis" }; });
  console.log("\nTABLE RECALIBRÉE (proposée, à valider par Mathias) :");
  for (const l of table) console.log(`  ${l.id}  ${l.poids.toFixed(2)} → ${l.propose.toFixed(2)}  ${l.verdict === "sans avis" ? "" : `(${l.verdict})`}  ${l.raison}`);
  console.log("\nRÈGLES : " + bilan.filter((x) => x.regle.startsWith("CG-")).map((x) => `${x.regle} ${x.verdict === "gagnante" ? "à allumer" : x.verdict === "perdante" ? "à éteindre" : x.verdict === "partagée" ? "à rejouer" : "sans avis"}`).join(" ; "));
  const j = process.argv.indexOf("--json");
  if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify({ reponses: Object.fromEntries(reponses), bilan, table }, null, 1));
}

if (process.argv[1]?.endsWith("banc-ab-reponses.ts")) main();
