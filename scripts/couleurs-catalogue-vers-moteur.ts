/**
 * LE CATALOGUE DES ACCORDS DE COULEUR vers le moteur (03/12/2026, fiche C25) : lit `catalogue.json` de la conversation « couleurs »
 * (`design-explorations/couleurs-2026-12-02/`, hors git : nos règles, 157 accords nommés au 04/12, aucune image de tiers) et écrit
 * `src/lib/mise-en-page/accordsCatalogue.ts` (DONNÉES versionnées, jamais éditées à la main). Rejouable à l'identique. Ni base, ni réseau.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/couleurs-catalogue-vers-moteur.ts [<catalogue.json>]
 */

import fs from "node:fs";
import path from "node:path";

const DEFAUT = "/Users/mathiasdurand/bellajour-prelaunch/design-explorations/couleurs-2026-12-02/catalogue.json";
type Couleur = { nom: string; hex: string };
type V = { id: string; famille: string; familleNom: string; nom: string; clair: Couleur; profond: Couleur; accent: Couleur; niveau: string; source: string; deMathias: boolean };

function main(): void {
  const f = path.resolve(process.argv[2] ?? DEFAUT);
  const cat = JSON.parse(fs.readFileSync(f, "utf8")) as { variantes: V[] };
  const q = (s: string) => JSON.stringify(s);
  const c = (x: Couleur) => `{ nom: ${q(x.nom)}, hex: ${q(x.hex.toLowerCase())} }`;
  const lignes = cat.variantes.map((v) => `  { id: ${q(v.id)}, famille: ${q(v.famille)}, familleNom: ${q(v.familleNom)}, nom: ${q(v.nom)}, clair: ${c(v.clair)}, profond: ${c(v.profond)}, accent: ${c(v.accent)}, niveau: ${q(v.niveau)}, source: ${q(v.source)}, deMathias: ${v.deMathias} },`);
  const out = [
    "/**",
    " * LE CATALOGUE DES ACCORDS DE COULEUR (03/12/2026, fiche C25) : GÉNÉRÉ par `scripts/couleurs-catalogue-vers-moteur.ts` depuis",
    " * `design-explorations/couleurs-2026-12-02/catalogue.json`. Jamais édité à la main. Ce sont NOS règles (des accords nommés, relevés des",
    " * épingles de Mathias et des mots de l'atelier), pas des images de tiers. Un id ne se renumérote jamais.",
    " */",
    "",
    "export type CouleurNommee = { nom: string; hex: string };",
    "export type NiveauAccord = \"sobre\" | \"éditorial\" | \"affirmé\";",
    "export type Accord = { id: string; famille: string; familleNom: string; nom: string; clair: CouleurNommee; profond: CouleurNommee; accent: CouleurNommee; niveau: NiveauAccord; source: string; deMathias: boolean };",
    "",
    "export const CATALOGUE_ACCORDS: readonly Accord[] = [",
    ...lignes,
    "];",
    "",
  ].join("\n");
  const dest = path.join(process.cwd(), "src/lib/mise-en-page/accordsCatalogue.ts");
  fs.writeFileSync(dest, out);
  console.log(`${cat.variantes.length} accords écrits dans ${dest}`);
}
main();
