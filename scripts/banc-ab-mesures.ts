/**
 * BANC A/B (03/12/2026) : les MESURES GRATUITES d'une planche posée, lues sur la géométrie seule (aucun pixel, aucun appel) :
 * le blanc mort de chaque page (CG-16, `blancMort` de `compositeur/choixGabarit.ts`), la plus grande photo, la part imprimée.
 * Importé par `banc-ab.ts` ; se lance seul pour caler CG-16 sur l'étalon du DA :
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-ab-mesures.ts <ETALON.json> <dossier des variantes du rejeu (variantes-3)>
 *
 * Les colonnes a, b, c de l'étalon sont D-revue-DA-complete, E-niveau-2, F-niveau-3 (`avant-apres-3.config.json`). Lecture seule.
 */

import fs from "node:fs";
import path from "node:path";
import { cadresDe, type Disposition, type Magazine, type Planche } from "@/lib/mise-en-page/magazine";
import type { Template } from "@/lib/mise-en-page/types";
import { typeDeGabarit } from "@/lib/mise-en-page/typesGabarits";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import { avecLieuxParDefaut } from "@/lib/mise-en-page/editeur";
import { blancMort } from "@/lib/mise-en-page/compositeur/choixGabarit";

type R = { x: number; y: number; l: number; h: number };
export type MesurePage = { page: "gauche" | "droite"; occupee: number; vide: number; mort: boolean; coloree: boolean };
export type MesuresPlanche = { pages: MesurePage[]; blancMort: boolean; photos: number; plusGrandePart: number };

/** L'encre estimée d'un texte : la hauteur de ses lignes (corps × 1,2 par ligne, 0,5 em de chasse), dans son cadre. */
function encre(c: R, contenu: string, taille: number | undefined): R {
  const mm = ((taille ?? 10) * 25.4) / 72;
  const parLigne = Math.max(1, Math.floor(c.l / (0.5 * mm)));
  const lignes = Math.max(1, Math.ceil(contenu.length / parLigne));
  const l = Math.min(c.l, contenu.length * 0.5 * mm), h = Math.min(c.h, lignes * mm * 1.2);
  return { x: c.x, y: c.y, l, h };
}

/** La forme posée d'une planche vue comme un gabarit (les cadres réellement remplis), pour en lire le niveau VU (`etiquettesDe`). */
export function gabaritVu(pl: Planche): Template {
  const cadres = [];
  for (const [cible, d] of (pl.mode === "double" ? [["double", pl.double]] : [["gauche", pl.gauche], ["droite", pl.droite]]) as ["double" | "gauche" | "droite", Disposition | null][]) {
    if (!d) continue;
    let ip = 0, it = 0;
    for (const c of cadresDe(d, cible)) {
      if (c.role === "photo") { if (d.photos[ip++]?.photoId) cadres.push(c); continue; }
      if (d.textes[it++]?.contenu?.trim()) cadres.push(c);
    }
  }
  const fond = pl.fond ? Object.fromEntries(Object.keys(pl.fond).map((k) => [k, "aplatSourd"])) : undefined;
  return { id: "vu", nom: "vu", portee: "double", nbPhotos: cadres.filter((c) => c.role === "photo").length, signature: "", attribut: "classique", origine: "grille", cadres, ...(fond ? { fond } : {}) };
}


/**
 * Le niveau MAGAZINE, gratuit (grille du DA, partie C, M3 et M6) : la RÉPÉTITION DE FAMILLE et pas seulement de gabarit. La famille d'une
 * planche = le type de sa forme VUE (`typeDeGabarit` sur les cadres remplis : la même ossature, quel que soit l'id du gabarit), plus
 * « titre géant » quand elle en porte un. Rend : la part de la famille la plus fréquente, les suites de familles identiques, les
 * ouvertures (titre géant) de la même famille, le nombre de pages en blanc mort (CG-16).
 */
export function mesuresMagazine(m0: Magazine): { familles: string[]; plusFrequente: { famille: string; part: number }; suitesIdentiques: number; ouverturesIdentiques: number; titresGeants: number; blancsMorts: number; doubles: number } {
  const m = avecLieuxParDefaut(m0, new Map());
  const interieures = m.planches.map((pl, i) => ({ pl, i })).filter(({ i }) => i > 0 && i < m.planches.length - 1);
  const familles = interieures.map(({ pl }) => {
    const t = gabaritVu(pl);
    const geant = t.cadres.some((c) => c.role !== "photo" && !!c.geant) || [pl.double, pl.gauche, pl.droite].some((d) => (d?.textes ?? []).some((x) => (x.taille ?? 0) >= 60 && x.contenu.trim()));
    return `${typeDeGabarit(t)}${geant ? "+geant" : ""}${etiquettesDe(t).niveau}`;
  });
  const compte = new Map<string, number>();
  for (const f of familles) compte.set(f, (compte.get(f) ?? 0) + 1);
  const [famille, n] = [...compte].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  let suites = 0;
  for (let k = 1; k < familles.length; k++) if (familles[k] === familles[k - 1]) suites++;
  const geants = familles.filter((f) => f.includes("+geant"));
  const cg = new Map<string, number>();
  for (const f of geants) cg.set(f, (cg.get(f) ?? 0) + 1);
  return {
    familles, plusFrequente: { famille, part: familles.length ? Math.round((n / familles.length) * 100) / 100 : 0 }, suitesIdentiques: suites,
    ouverturesIdentiques: Math.max(0, ...cg.values()), titresGeants: geants.length,
    blancsMorts: interieures.filter(({ i }) => mesuresPlanche(m0, i).blancMort).length, doubles: interieures.length,
  };
}

export function mesuresPlanche(m0: Magazine, i: number): MesuresPlanche {
  const m = avecLieuxParDefaut(m0, new Map());
  const pl = m.planches[i];
  const photos: R[] = [], textes: (R & { corps: number })[] = [];
  for (const [cible, d] of (pl.mode === "double" ? [["double", pl.double]] : [["gauche", pl.gauche], ["droite", pl.droite]]) as ["double" | "gauche" | "droite", typeof pl.double][]) {
    if (!d) continue;
    let ip = 0, it = 0;
    for (const c of cadresDe(d, cible)) {
      if (c.role === "photo") { const a = d.photos[ip++]; if (a?.photoId) photos.push(c); continue; }
      const t = d.textes[it++];
      if (t?.contenu?.trim()) textes.push({ ...encre(c, t.contenu.trim(), t.taille ?? c.taille), corps: ((t.taille ?? c.taille ?? 10) * 25.4) / 72 });
    }
  }
  const seul = i === 0 ? "droite" : i === m.planches.length - 1 && m.derniere ? "gauche" : null;
  const pages: MesurePage[] = [];
  for (const [page, x0] of [["gauche", 0], ["droite", 210]] as const) {
    if (seul && seul !== page) continue;
    const coloree = !!pl.fond?.[page];
    const corps = Math.max(0, ...textes.filter((t) => t.x < x0 + 210 && t.x + t.l > x0).map((t) => t.corps));
    pages.push({ page, coloree, ...blancMort(photos, textes, x0, coloree, corps) });
  }
  const aire = (r: R) => Math.max(0, Math.min(r.x + r.l, 420) - Math.max(r.x, 0)) * Math.max(0, Math.min(r.y + r.h, 297) - Math.max(r.y, 0));
  return { pages, blancMort: pages.some((p) => p.mort), photos: photos.length, plusGrandePart: photos.length ? Math.max(...photos.map(aire)) / (420 * 297) : 0 };
}

async function main(): Promise<void> {
  const [fe, dv] = process.argv.slice(2);
  const et = JSON.parse(fs.readFileSync(fe, "utf8")) as { doubles: { id: string; double: number; verdict: string; notes: Record<string, number | null> }[] };
  const col: Record<string, string> = { a: "D-revue-DA-complete", b: "E-niveau-2", c: "F-niveau-3" };
  let bons = 0, faux = 0, manques = 0;
  for (const d of et.doubles) {
    const m = (JSON.parse(fs.readFileSync(path.join(dv, col[d.id[0]], "premier-jet.json"), "utf8")) as { magazine: Magazine }).magazine;
    const r = mesuresPlanche(m, d.double);
    const da = d.notes.blanc === 0;
    if (da === r.blancMort) bons++; else if (r.blancMort) faux++; else manques++;
    console.log(`${d.id}\tDA blanc ${d.notes.blanc}\t${d.verdict}\tmesure ${r.blancMort ? "MORT" : "-"}\t${r.pages.map((p) => `${p.page[0]} occ ${Math.round(p.occupee * 100)} % vide ${Math.round(p.vide * 100)} %${p.coloree ? " coloree" : ""}`).join(" · ")}`);
  }
  console.log(`accord sur le blanc mort : ${bons}/${et.doubles.length} ; refus inventés ${faux} ; refus manqués ${manques}`);
}
if (process.argv[1] && /banc-ab-mesures\.ts$/.test(process.argv[1])) void main();
