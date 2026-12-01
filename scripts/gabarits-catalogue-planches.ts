/**
 * LES PLANCHES DU CATALOGUE (01/12/2026, fiche C23) : chaque gabarit de la bibliothèque des épingles en FILAIRE (cadres photo gris, textes
 * hachurés, aplats et fond par rôle), SANS et AVEC fond côte à côte, son id et ses étiquettes dessous. Une planche JPG par famille, nombre
 * de photos et niveau. Lecture seule du dépôt ; n'écrit que dans le dossier de sortie (hors git). Aucune image de tiers : seule notre
 * géométrie relevée.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/gabarits-catalogue-planches.ts <dossier de sortie>
 *
 * 01/12 après-midi : plus une planche `REGLAGES.jpg` : quelques gabarits (texte sur photo, vertical, double, page), chacun sous ses
 * RÉGLAGES (`reglagesGabarit.ts`) : sans fond, fond à gauche seul, fond à droite seul, inversé, miroir, texte devant, texte derrière.
 * Un texte est un rectangle rouge PLEIN (on voit s'il passe devant ou derrière une photo) ; sur un fond inversé, il est clair.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ENTREES_BIBLIOTHEQUE, SUFFIXE_FOND, gabaritBibliotheque } from "@/lib/mise-en-page/bibliotheque";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import { PAGE_H, PAGE_L, PLANCHE_L } from "@/lib/mise-en-page/geometrie";
import type { Template } from "@/lib/mise-en-page/types";
import { reglerGabarit, zonesTexte, type ReglagesGabarit } from "@/lib/mise-en-page/reglagesGabarit";
import { fondReleve } from "@/lib/mise-en-page/bibliotheque";

const sortie = process.argv[2];
if (!sortie) { console.error("usage : gabarits-catalogue-planches.ts <dossier de sortie>"); process.exit(2); }
fs.mkdirSync(sortie, { recursive: true });

const ECH = 0.55; // px par mm
const COULEUR: Record<string, string> = { aplatSourd: "#c9b9a3", accent: "#b5523b", aplatClair: "#ece4d8", nuit: "#22252b", papier: "#ffffff", encre: "#22252b" };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Un gabarit en filaire, à l'origine (0, 0), largeur de planche ou de page. */
function filaire(t: Template): { svg: string; l: number; h: number } {
  const L = (t.portee === "double" ? PLANCHE_L : PAGE_L) * ECH, H = PAGE_H * ECH;
  const out: string[] = [`<rect x="0" y="0" width="${L}" height="${H}" fill="#fff" stroke="#999" stroke-width="1"/>`];
  if (t.fond) {
    const cotes = t.portee === "double" ? (["gauche", "droite"] as const) : (["droite"] as const);
    cotes.forEach((c) => {
      const role = t.fond?.[c];
      if (!role) return;
      const x0 = t.portee === "double" && c === "droite" ? PAGE_L * ECH : 0;
      out.push(`<rect x="${x0}" y="0" width="${PAGE_L * ECH}" height="${H}" fill="${COULEUR[role] ?? "#ddd"}" opacity="0.55"/>`);
    });
  }
  for (const a of t.decor ?? []) out.push(`<rect x="${a.x * ECH}" y="${a.y * ECH}" width="${a.l * ECH}" height="${a.h * ECH}" fill="${COULEUR[a.teinte] ?? "#ddd"}" opacity="0.8"/>`);
  t.cadres.forEach((c, i) => {
    const x = c.x * ECH, y = c.y * ECH, l = c.l * ECH, h = c.h * ECH;
    const rot = c.rotation ? ` transform="rotate(${c.rotation} ${x + l / 2} ${y + h / 2})"` : "";
    if (c.role === "photo") {
      out.push(`<g${rot}><rect x="${x}" y="${y}" width="${l}" height="${h}" rx="${(c.rayon ?? 0) * ECH}" fill="#8e959e" stroke="#4c5158" stroke-width="${c.bord ? 3 : 0.8}"/>`
        + `<line x1="${x}" y1="${y}" x2="${x + l}" y2="${y + h}" stroke="#b4bac1" stroke-width="0.6"/><line x1="${x + l}" y1="${y}" x2="${x}" y2="${y + h}" stroke="#b4bac1" stroke-width="0.6"/>`
        + `<text x="${x + 3}" y="${y + 11}" font-size="10" font-family="Helvetica" fill="#fff">${i + 1}</text></g>`);
    } else {
      const clair = c.couleur === "blanc" || c.couleur === "papier";
      out.push(`<g${rot}><rect x="${x}" y="${y}" width="${l}" height="${h}" fill="${clair ? "#ffffff" : "#f3c9c2"}" fill-opacity="0.9" stroke="#c0392b" stroke-width="0.8" stroke-dasharray="3 2"/>`
        + `<text x="${x + 2}" y="${y + Math.min(h - 2, 10)}" font-size="${c.geant ? 12 : 8}" font-family="Helvetica" fill="#c0392b">${esc(c.geant ? "GÉANT" : c.role)}</text></g>`);
    }
  });
  if (t.portee === "double") out.push(`<line x1="${PAGE_L * ECH}" y1="0" x2="${PAGE_L * ECH}" y2="${H}" stroke="#999" stroke-dasharray="4 3"/>`);
  return { svg: out.join(""), l: L, h: H };
}

/* les groupes : famille, nombre de photos, niveau */
const groupes = new Map<string, Template[]>();
for (const e of ENTREES_BIBLIOTHEQUE) {
  const t = gabaritBibliotheque(e.id)!;
  const cle = `${e.famille}_${String(t.nbPhotos).padStart(2, "0")}-photos_niveau-${etiquettesDe(t).niveau}`;
  const l = groupes.get(cle) ?? [];
  l.push(t);
  groupes.set(cle, l);
}

const MAX_PAR_PLANCHE = 24, MARGE = 16, LEGENDE = 34;
async function principal(): Promise<void> {
let ecrites = 0;
const sommaire: string[] = [];
for (const [cle, ts] of [...groupes].sort((a, b) => a[0].localeCompare(b[0]))) {
  for (let p = 0; p * MAX_PAR_PLANCHE < ts.length; p++) {
    const lot = ts.slice(p * MAX_PAR_PLANCHE, (p + 1) * MAX_PAR_PLANCHE);
    const double = lot[0].portee === "double";
    const tuileL = (double ? PLANCHE_L : PAGE_L) * ECH, tuileH = PAGE_H * ECH;
    const parLigne = double ? 2 : 3; // un gabarit = deux tuiles (sans fond, avec fond)
    const caseL = 2 * tuileL + 3 * MARGE, caseH = tuileH + LEGENDE + MARGE;
    const lignes = Math.ceil(lot.length / parLigne);
    const W = parLigne * caseL + MARGE, Ht = lignes * caseH + 60;
    const parts: string[] = [`<rect width="${W}" height="${Ht}" fill="#f4f1ec"/>`, `<text x="${MARGE}" y="32" font-size="22" font-family="Helvetica" fill="#222">${esc(cle.replace(/_/g, " · "))}${ts.length > MAX_PAR_PLANCHE ? ` (${p + 1}/${Math.ceil(ts.length / MAX_PAR_PLANCHE)})` : ""} : sans fond | avec fond</text>`];
    lot.forEach((t, i) => {
      const cx = MARGE + (i % parLigne) * caseL, cy = 50 + Math.floor(i / parLigne) * caseH;
      const f = gabaritBibliotheque(t.id + SUFFIXE_FOND)!;
      const a = filaire(t), b = filaire(f);
      const e = etiquettesDe(t);
      parts.push(`<g transform="translate(${cx},${cy})">${a.svg}</g><g transform="translate(${cx + tuileL + MARGE},${cy})">${b.svg}</g>`);
      parts.push(`<text x="${cx}" y="${cy + tuileH + 14}" font-size="11" font-family="Helvetica" fill="#222">${esc(t.id)}</text>`);
      parts.push(`<text x="${cx}" y="${cy + tuileH + 27}" font-size="9" font-family="Helvetica" fill="#555">${esc(`niveau ${e.niveau}${e.raisonsNiveau.length ? ` (${e.raisonsNiveau.join(", ")})` : ""}${e.reconnaissable ? " · reconnaissable" : ""} · ${e.roles.join(", ")}`.slice(0, 120))}</text>`);
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Ht}">${parts.join("")}</svg>`;
    const nom = `${cle}${ts.length > MAX_PAR_PLANCHE ? `_${p + 1}` : ""}.jpg`;
    await sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toFile(path.join(sortie, nom));
    sommaire.push(`${nom} : ${lot.length} gabarit(s)`);
    ecrites++;
  }
}
await planReglages(sommaire);
fs.writeFileSync(path.join(sortie, "SOMMAIRE.txt"), sommaire.join("\n") + "\n");
console.log(`${ecrites} planches écrites dans ${sortie} (${ENTREES_BIBLIOTHEQUE.length} gabarits, ${groupes.size} groupes)`);
}
void principal();

/** La planche des RÉGLAGES : quelques gabarits choisis par ce qu'ils montrent, sous chaque réglage. */
async function planReglages(sommaire: string[]): Promise<void> {
  const bib = ENTREES_BIBLIOTHEQUE.map((e) => ({ e, t: gabaritBibliotheque(e.id)! }));
  const choisis = [
    bib.find((x) => x.e.portee === "double" && x.e.cadres.some((c) => c.sur === "photo") && zonesTexte(x.t).some((z) => !z.surPhoto)),
    bib.find((x) => x.e.portee === "double" && x.t.nbPhotos >= 3 && x.e.cadres.some((c) => c.sur === "photo")),
    bib.find((x) => x.e.portee === "page" && x.e.cadres.some((c) => c.vertical)),
    bib.find((x) => x.e.portee === "page" && x.e.cadres.some((c) => c.sur === "photo") && x.t.nbPhotos >= 2),
    bib.find((x) => x.e.famille === "ossature" && x.e.portee === "page" && zonesTexte(x.t).length > 0),
  ].filter((x, i, tous): x is { e: (typeof bib)[number]["e"]; t: Template } => !!x && tous.findIndex((y) => y?.e.id === x.e.id) === i);
  const toutesZones = (t: Template, v: NonNullable<ReglagesGabarit["textes"]>[number]): ReglagesGabarit => ({ textes: Object.fromEntries(zonesTexte(t).map((z) => [z.zone, v])) });
  const colonnes: { nom: string; r: (t: Template) => ReglagesGabarit }[] = [
    { nom: "sans fond", r: () => ({}) },
    { nom: "fond à gauche seul", r: (t) => (t.portee === "double" ? { fond: { gauche: "couleur" } } : { fond: { droite: "couleur" } }) },
    { nom: "fond à droite seul", r: () => ({ fond: { droite: "couleur" } }) },
    { nom: "inversé", r: (t) => (t.portee === "double" ? { fond: { gauche: "inverse", droite: "inverse" } } : { fond: { droite: "inverse" } }) },
    { nom: "miroir", r: () => ({ miroir: true }) },
    { nom: "texte devant", r: (t) => toutesZones(t, { plan: "devant" }) },
    { nom: "texte derrière", r: (t) => toutesZones(t, { plan: "derriere" }) },
  ];
  const ECH2 = 0.42;
  const tuileL = PLANCHE_L * ECH2, tuileH = PAGE_H * ECH2, M = 14, LEG = 30;
  const W = M + colonnes.length * (tuileL + M), H = 60 + choisis.length * (tuileH + LEG + M);
  const parts: string[] = [`<rect width="${W}" height="${H}" fill="#f4f1ec"/>`, `<text x="${M}" y="30" font-size="20" font-family="Helvetica" fill="#222">Réglages d'un gabarit : ${colonnes.map((c) => c.nom).join(" | ")}</text>`];
  choisis.forEach(({ e, t }, li) => {
    colonnes.forEach((col, ci) => {
      const x = reglerGabarit(t, col.r(t), { fondCouleur: fondReleve(t.id) });
      const f = filaire(x);
      const cx = M + ci * (tuileL + M), cy = 50 + li * (tuileH + LEG + M);
      const k = ECH2 / ECH;
      parts.push(`<g transform="translate(${cx},${cy}) scale(${k})">${f.svg}</g>`);
      parts.push(`<text x="${cx}" y="${cy + tuileH + 13}" font-size="10" font-family="Helvetica" fill="#222">${esc(col.nom)}</text>`);
      if (ci === 0) parts.push(`<text x="${cx}" y="${cy + tuileH + 25}" font-size="8" font-family="Helvetica" fill="#555">${esc(e.id)}</text>`);
    });
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${parts.join("")}</svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toFile(path.join(sortie, "REGLAGES.jpg"));
  sommaire.push(`REGLAGES.jpg : ${choisis.length} gabarits × ${colonnes.length} réglages (${choisis.map((x) => x.e.id).join(", ")})`);
}
