/**
 * LE CORPUS DE RÉFÉRENCE, REJOUÉ (14/12/2026, filet ; METHODE.md case 4, ticket T-234).
 *
 *   npm run golden                 rejoue chaque projet figé et dit ce qui a bougé
 *   BJ_CORPUS=<dossier> npm run golden
 *
 * Le corpus vit HORS GIT (le dépôt est public, décision du 14/12) : par défaut `design-explorations/corpus-moteur/`, un fichier
 * `*.json` par projet, écrit par le bouton « Figer » de la vue Étapes (`etapes/entrees.ts`). Ce script ne lit que ces fichiers : aucun
 * réseau, aucune base, aucun appel d'IA. Sans `--accepter`, il n'écrit rien.
 *
 *   npm run golden -- --accepter   pose (ou remplace) la composition de référence de chaque projet : SEULEMENT sur l'ordre de Mathias,
 *                                  depuis une copie à jour de main ; c'est la seule écriture de ce script
 *
 * Il rejoue l'étape 1 (le rapport de Lecture, dont la référence vient de l'écran) et, depuis le 15/12, la composition de référence
 * (`etapes/composition.ts` : le Tri et la mise en page du moteur de l'éditeur sur les entrées figées, fiche vide).
 */

import fs from "node:fs";
import path from "node:path";
import { compositionDeReference } from "@/lib/mise-en-page/etapes/composition";
import { donneesDepuisEntrees, ecritureStable, lireEntrees, projetDesEntrees } from "@/lib/mise-en-page/etapes/entrees";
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
  const accepter = process.argv.includes("--accepter");
  const fichiers = fs.existsSync(dossier) ? fs.readdirSync(dossier).filter((f) => f.endsWith(".json")).sort() : [];
  if (!fichiers.length) { console.log(`Aucun projet figé dans ${dossier}. Rien à rejouer.`); process.exit(0); }
  let bouges = 0;
  for (const f of fichiers) {
    const chemin = path.join(dossier, f);
    const lu = lireEntrees(fs.readFileSync(chemin, "utf8"));
    if (!lu.ok) { bouges++; console.log(`KO  ${f} : ${lu.phrase}`); continue; }
    const e = lu.valeur;
    const d = donneesDepuisEntrees(e);
    const propre = (v: unknown): unknown => JSON.parse(JSON.stringify(v));
    const eL = ecarts(e.attendu.lecture, propre(rapportDeLecture(d)));
    const compo = propre(compositionDeReference(d, projetDesEntrees(e)));
    if (accepter) {
      /* la référence de la composition : posée ici, sur l'ordre de Mathias. La Lecture attendue, elle, ne vient que de l'écran. */
      const avant = e.attendu.composition === undefined ? null : ecarts(e.attendu.composition, compo, "", 1000).length;
      fs.writeFileSync(chemin, JSON.stringify({ ...e, attendu: { ...e.attendu, composition: compo } }, null, 1));
      console.log(`écrit  ${f} · composition de référence ${avant === null ? "posée" : avant ? `remplacée (${avant} écart(s) acceptés)` : "inchangée"}`);
      continue;
    }
    const eC = e.attendu.composition === undefined ? null : ecarts(e.attendu.composition, compo);
    const tete = `${f} (${e.catalogue.length} photos, figé le ${e.quand.slice(0, 10)})`;
    if (!eL.length && eC !== null && !eC.length) { console.log(`ok  ${tete} · Lecture identique · composition identique`); continue; }
    if (!eL.length && eC === null) { console.log(`ok  ${tete} · Lecture identique · composition PAS ENCORE FIGÉE (npm run golden -- --accepter)`); continue; }
    bouges++;
    console.log(`KO  ${tete}`);
    if (eL.length) { console.log("    la Lecture a bougé :"); for (const l of eL) console.log(`      ${l}`); }
    if (eC?.length) { console.log("    la composition a bougé :"); for (const l of eC) console.log(`      ${l}`); }
  }
  if (accepter) process.exit(0);
  console.log(bouges ? `\n${bouges} PROJET(S) ONT BOUGÉ sur ${fichiers.length}` : `\nAUCUN PROJET N'A BOUGÉ (${fichiers.length})`);
  process.exit(bouges ? 1 : 0);
}
