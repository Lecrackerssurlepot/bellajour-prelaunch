/**
 * LES PLANCHES DU CATALOGUE (01/12/2026, fiche C23) : chaque gabarit de la bibliothèque des épingles en FILAIRE (cadres photo gris, textes
 * hachurés, aplats et fond par rôle), SANS et AVEC fond côte à côte, son id et ses étiquettes dessous. Une planche JPG par famille, nombre
 * de photos et niveau. Lecture seule du dépôt ; n'écrit que dans le dossier de sortie (hors git). Aucune image de tiers : seule notre
 * géométrie relevée.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/gabarits-catalogue-planches.ts <dossier de sortie>
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ENTREES_BIBLIOTHEQUE, SUFFIXE_FOND, gabaritBibliotheque } from "@/lib/mise-en-page/bibliotheque";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import { PAGE_H, PAGE_L, PLANCHE_L } from "@/lib/mise-en-page/geometrie";
import type { Template } from "@/lib/mise-en-page/types";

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
      out.push(`<g${rot}><rect x="${x}" y="${y}" width="${l}" height="${h}" fill="none" stroke="#c0392b" stroke-width="0.8" stroke-dasharray="3 2"/>`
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
fs.writeFileSync(path.join(sortie, "SOMMAIRE.txt"), sommaire.join("\n") + "\n");
console.log(`${ecrites} planches écrites dans ${sortie} (${ENTREES_BIBLIOTHEQUE.length} gabarits, ${groupes.size} groupes)`);
}
void principal();
