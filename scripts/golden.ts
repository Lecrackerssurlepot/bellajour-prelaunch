/**
 * LE CORPUS DE RÉFÉRENCE, REJOUÉ (14/12/2026, filet ; METHODE.md case 4, ticket T-234).
 *
 *   npm run golden                 rejoue chaque projet figé et dit ce qui a bougé
 *   BJ_CORPUS=<dossier> npm run golden
 *
 * Le corpus vit HORS GIT (le dépôt est public, décision du 14/12) : par défaut `design-explorations/corpus-moteur/`, un fichier
 * `*.json` par projet, écrit par le bouton « Figer » de la vue Étapes (`etapes/entrees.ts`). Ce script ne lit que ces fichiers : aucun
 * réseau, aucune base, aucun appel d'IA. Il ne réécrit jamais un fichier : une sortie de référence ne change que si Mathias refige.
 *
 * Aujourd'hui il rejoue l'étape 1 (Lecture). Chaque étape suivante s'y ajoute à son tour.
 */

import fs from "node:fs";
import path from "node:path";
import { donneesDepuisEntrees, ecritureStable, lireEntrees } from "@/lib/mise-en-page/etapes/entrees";
import { rapportDeLecture } from "@/lib/mise-en-page/etapes/lecture";

/** Les chemins où deux valeurs diffèrent, les premiers seulement. */
export function ecarts(attendu: unknown, rendu: unknown, chemin = "", max = 20, acc: string[] = []): string[] {
  if (acc.length >= max) return acc;
  if (ecritureStable(attendu) === ecritureStable(rendu)) return acc;
  const objet = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object";
  if (!objet(attendu) || !objet(rendu) || Array.isArray(attendu) !== Array.isArray(rendu)) {
    acc.push(`${chemin || "(racine)"} : attendu ${JSON.stringify(attendu)?.slice(0, 80)} · rendu ${JSON.stringify(rendu)?.slice(0, 80)}`);
    return acc;
  }
  for (const k of new Set([...Object.keys(attendu), ...Object.keys(rendu)])) ecarts(attendu[k], rendu[k], chemin ? `${chemin}.${k}` : k, max, acc);
  return acc;
}

if (process.argv[1]?.endsWith("golden.ts")) {
  const dossier = process.env.BJ_CORPUS || path.join(process.cwd(), "design-explorations", "corpus-moteur");
  const fichiers = fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => f.endsWith(".json")).sort() : [];
  if (!fichiers.length) { console.log(`Aucun projet figé dans ${dossier}. Rien à rejouer.`); process.exit(0); }
  let bouges = 0;
  for (const f of fichiers) {
    const lu = lireEntrees(fs.readFileSync(path.join(dossier, f), "utf8"));
    if (!lu.ok) { bouges++; console.log(`KO  ${f} : ${lu.phrase}`); continue; }
    const e = ecarts(lu.valeur.attendu.lecture, JSON.parse(JSON.stringify(rapportDeLecture(donneesDepuisEntrees(lu.valeur)))));
    if (!e.length) { console.log(`ok  ${f} · Lecture identique (${lu.valeur.catalogue.length} photos, figé le ${lu.valeur.quand.slice(0, 10)})`); continue; }
    bouges++;
    console.log(`KO  ${f} · la Lecture a bougé :`);
    for (const l of e) console.log(`      ${l}`);
  }
  console.log(bouges ? `\n${bouges} PROJET(S) ONT BOUGÉ sur ${fichiers.length}` : `\nAUCUN PROJET N'A BOUGÉ (${fichiers.length})`);
  process.exit(bouges ? 1 : 0);
}
