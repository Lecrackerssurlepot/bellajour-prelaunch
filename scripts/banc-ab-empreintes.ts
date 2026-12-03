/**
 * BANC A/B (03/12/2026) : l'EMPREINTE de chaque variante d'une matrice sur un banc, SANS RENDU, pour prouver qu'une retouche du compositeur
 * ne change rien là où elle ne doit rien changer (réglage de goût absent = magazines identiques à l'octet).
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-ab-empreintes.ts <banc> <projet> <matrice.json> [--chaleur] > empreintes.txt
 *
 * Une ligne par variante : son nom, le sha256 de (magazine, sélection, contrôle, gabarits, doubles). Lecture seule, aucun réseau.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { composerSur, REGLAGES_V2_DEFAUT, type ReglagesV2, type Fiche } from "@/lib/mise-en-page/compositeur";
import { completerChaleur, entreeDuBanc, luminancesDuBanc, ouvrirBanc } from "./compositeur-banc";

type Ligne = { nom: string; version?: 1 | 2; taille?: "tout" | "machine" | number; reglages?: Partial<ReglagesV2>; reponses?: Fiche };

async function main(): Promise<void> {
  const [banc, projet, fm] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const b = ouvrirBanc(banc, projet);
  const e0 = entreeDuBanc(b);
  if (process.argv.includes("--chaleur")) await completerChaleur(b, e0.photos);
  const lum = await luminancesDuBanc(b, e0.photos.map((p) => p.id));
  const lignes = JSON.parse(fs.readFileSync(path.resolve(fm), "utf8")) as Ligne[];
  for (const l of lignes) {
    const taille = l.taille ?? 48;
    const i = composerSur({
      ...e0, luminances: lum, couverture: null, fiche: { ...b.ficheDeBase, ...(l.reponses ?? {}), taille: taille === "machine" ? "machine" : taille },
      ...((l.version ?? 2) === 2 ? { v2: { ...REGLAGES_V2_DEFAUT, ...(l.reglages ?? {}) }, corrections: null } : {}),
    });
    if (!i.ok) { console.log(`${l.nom}\tECHEC ${i.technique}`); continue; }
    const r = i.r;
    const h = crypto.createHash("sha256").update(JSON.stringify({ m: r.jet.magazine, s: r.selection, c: r.controle, g: r.gabarits ?? null, d: r.doubles ?? null })).digest("hex").slice(0, 16);
    console.log(`${l.nom}\t${h}\t${r.pages} p\t${r.controle.fautes.length} fautes`);
  }
}
void main();
