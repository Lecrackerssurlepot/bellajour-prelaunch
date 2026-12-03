/**
 * CG-25 (03/12/2026, fiche C25) : la PARITÉ du portage TypeScript de la méthode de dérivation (`accordsCouleurs.ts`) avec le Python de la
 * conversation « couleurs » (`design-explorations/couleurs-2026-12-02/outils/derive.py`) : les mêmes trois propositions, les mêmes notes,
 * sur les sept lots rejoués de `propositions.json`. Lit des fichiers hors git ; n'écrit rien ; ni base, ni réseau, ni IA.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/couleurs-parite.ts
 */
import fs from "node:fs";
import { proposerAccords, signatureDuLot } from "@/lib/mise-en-page/accordsCouleurs";
const D = "/Users/mathiasdurand/bellajour-prelaunch/design-explorations/couleurs-2026-12-02";
const prop = JSON.parse(fs.readFileSync(`${D}/propositions.json`, "utf8")).lots;
const m = (n: string) => JSON.parse(fs.readFileSync(`${D}/travail/palettes-${n}.json`, "utf8")) as Record<string, { palette: string[]; L_med: number }>;
const lots: Record<string, Record<string, { palette: string[]; L_med: number }>> = {};
for (const n of ["madere", "candice", "japon", "marjorie", "jeanne"]) lots[n] = m(n);
lots.martinique = Object.fromEntries(Object.entries(m("eloise-martinique")).slice(0, 40));
const so: Record<string, { palette: string[]; L_med: number }> = {};
for (const n of ["eloise", "lara", "japon", "jeanne", "beta-margaux-andy", "candice", "marjorie"]) for (const [k, v] of Object.entries(m(n))) if (v.L_med < 30) so[`${n}/${k}`] = v;
lots.soiree = so;
for (const [nom, l] of Object.entries(lots)) {
  const ph = Object.values(l).map((v) => ({ palette: v.palette, lMed: v.L_med }));
  const r = proposerAccords(ph, null, 3);
  const py = prop[nom];
  const s = signatureDuLot(ph);
  const egal = JSON.stringify(r.candidats.map((c) => [c.id, c.note])) === JSON.stringify(py.propositions.map((c: { id: string; note: number }) => [c.id, c.note]));
  console.log(egal ? "IDENTIQUE" : "ÉCART", nom, "TS", r.candidats.map((c) => `${c.id}:${c.note}`).join(" "), "| PY", py.propositions.map((c: { id: string; note: number }) => `${c.id}:${c.note}`).join(" "), "| sig", s.dominante, s.lumiere, py.signature.dominante, py.signature.lumiere, "maxpart", Math.max(...s.familles.map(f=>f.part)).toFixed(2));
}
