/**
 * AVANT / APRÈS (01/12/2026) : une page locale pour Mathias, qui montre chaque double de trois variantes d'un rejeu côte à côte, RENDUE
 * pour de vrai (le PDF de l'éditeur, `magazine-editeur.pdf` du rejeu, relu page à page par pdf.js), avec en quelques mots ce qui a changé
 * et la règle ; en tête, le tableau des changements (ce qu'ils corrigent, fautes avant et après). Lecture seule de ses entrées.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/compositeur-avant-apres.ts <config.json>
 *
 * config.json (HORS GIT, à côté des sorties) :
 *   { "titre": "…", "sortie": "<dossier>", "colonnes": [{ "titre": "A · …", "dossier": "<variante du rejeu>" }, … trois],
 *     "mesures": "<mesures-revue.json>", "tableau": [{ "changement", "corrige", "avant": "<variante>", "apres": "<variante>", "mesure": "<clé>" }],
 *     "notes": ["…"] }
 * Écrit `<sortie>/AVANT-APRES.html` et ses images dans `<sortie>/avant-apres/`. Le PDF se tire ensuite avec Chrome sans tête.
 * Aucun réseau, rien en base, aucun nom de client ici : tout vient de la configuration et des sorties du rejeu.
 */

import fs from "node:fs";
import path from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Disposition, Magazine } from "@/lib/mise-en-page/magazine";

type Colonne = { titre: string; dossier: string };
type Ligne = { changement: string; corrige: string; avant: string; apres: string; mesure?: string; regle: string };
type Config = { titre: string; sortie: string; colonnes: Colonne[]; mesures: string[]; tableau: Ligne[]; notes?: string[]; nomDe?: string };
type Mesures = Record<string, unknown> & { variante: string; fautes: number; fautesParType: Record<string, number> };
type Toile = { getContext: (t: "2d") => unknown; toBuffer: (m: "image/jpeg", q: number) => Buffer };

const conf = JSON.parse(fs.readFileSync(process.argv[2], "utf8")) as Config;
const base = path.dirname(path.resolve(process.argv[2]));
const res = (f: string) => path.resolve(base, f);
const IMAGES = path.join(res(conf.sortie), "avant-apres");
const LARGEUR_PX = 640, QUALITE = 72;
fs.mkdirSync(IMAGES, { recursive: true });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Les pages du PDF de l'éditeur en JPEG, une par planche (la page 1, chaque double, la dernière page). */
async function rendre(pdf: string, prefixe: string): Promise<string[]> {
  const { createCanvas } = (await import("@napi-rs/canvas" as string)) as { createCanvas: (l: number, h: number) => Toile };
  const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(pdf)) }).promise;
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i);
    const v0 = p.getViewport({ scale: 1 });
    const v = p.getViewport({ scale: (LARGEUR_PX * (v0.width < v0.height ? 0.5 : 1)) / v0.width });
    const c = createCanvas(Math.round(v.width), Math.round(v.height));
    await p.render({ canvasContext: c.getContext("2d") as CanvasRenderingContext2D, viewport: v, canvas: c as unknown as HTMLCanvasElement }).promise;
    const f = `${prefixe}-${String(i - 1).padStart(2, "0")}.jpg`;
    fs.writeFileSync(path.join(IMAGES, f), c.toBuffer("image/jpeg", QUALITE));
    out.push(`avant-apres/${f}`);
  }
  return out;
}

/** Ce qu'une planche porte, pour dire ce qui a changé : photos par page, gabarits, textes. */
type Vue = { gauche: string[]; droite: string[]; gabarits: string[]; textes: string[] };
function vue(m: Magazine, i: number): Vue | null {
  const pl = m.planches[i];
  if (!pl) return null;
  const ids = (d: Disposition | null) => (d?.photos ?? []).map((a) => a.photoId ?? "").filter(Boolean);
  const textes = (d: Disposition | null) => (d?.textes ?? []).map((t) => t.contenu.trim()).filter(Boolean);
  if (pl.mode === "double") return { gauche: ids(pl.double), droite: [], gabarits: [pl.double?.templateId ?? ""], textes: textes(pl.double) };
  return { gauche: ids(pl.gauche), droite: ids(pl.droite), gabarits: [pl.gauche?.templateId ?? "", pl.droite?.templateId ?? ""], textes: [...textes(pl.gauche), ...textes(pl.droite)] };
}

/** En quelques mots, ce qui change de `a` à `b` sur cette planche, et la règle quand on la connaît. */
function phrase(a: Vue | null, b: Vue | null, dernier: boolean, villes: ReadonlySet<string>, avant: string): string {
  if (!a || !b) return "Absente d'un côté";
  const egal = (x: string[], y: string[]) => x.length === y.length && x.every((v, k) => v === y[k]);
  const ensemble = (v: Vue) => [...v.gauche, ...v.droite].sort();
  const memesPhotos = egal(ensemble(a), ensemble(b));
  const morceaux: string[] = [];
  if (dernier && !memesPhotos) morceaux.push("Fin sur le dernier moment · DA-17");
  else if (memesPhotos && egal(a.gauche, b.droite) && egal(a.droite, b.gauche) && a.gauche.length && a.droite.length) morceaux.push("Le temps d'abord · DA-16");
  else if (!memesPhotos) morceaux.push(`${ensemble(b).filter((x) => !ensemble(a).includes(x)).length || "Des"} photo(s) changent de double`);
  const lieux = b.textes.filter((t) => villes.has(t) && !a.textes.includes(t));
  if (lieux.length) morceaux.push(`Lieu écrit : ${lieux.join(", ")} · DA-15`);
  if (!egal(a.gabarits, b.gabarits) && memesPhotos && !morceaux.length) morceaux.push("Autre gabarit, sans bande vide · DA-14");
  else if (!egal(a.gabarits, b.gabarits) && memesPhotos) morceaux.push("Autre gabarit");
  if (!morceaux.length && !egal(a.textes, b.textes)) morceaux.push("Texte changé");
  return morceaux.length ? morceaux.join(" ; ") : `Comme ${avant}`;
}

async function main(): Promise<void> {
  const mags = conf.colonnes.map((c) => (JSON.parse(fs.readFileSync(path.join(res(c.dossier), "premier-jet.json"), "utf8")) as { magazine: Magazine }).magazine);
  const images = await Promise.all(conf.colonnes.map((c, k) => rendre(path.join(res(c.dossier), "magazine-editeur.pdf"), `${String.fromCharCode(97 + k)}`)));
  const mesures = new Map<string, Mesures>();
  for (const f of conf.mesures) for (const m of JSON.parse(fs.readFileSync(res(f), "utf8")) as Mesures[]) mesures.set(m.variante, m);
  const villes = new Set<string>();
  for (const m of mesures.values()) for (const t of (m.titresVille as string[] | undefined) ?? []) villes.add(t.split(" : ")[1] ?? "");
  const nom = new Map<string, string>(conf.nomDe ? Object.entries(JSON.parse(fs.readFileSync(res(conf.nomDe), "utf8")) as Record<string, string>) : []);

  const lignes = conf.tableau.map((l) => {
    const a = mesures.get(l.avant), b = mesures.get(l.apres);
    const val = (x: Mesures | undefined) => { const v = l.mesure ? x?.[l.mesure] : undefined; return Array.isArray(v) ? String(v.length) : String(v ?? "?").split(" (")[0]; };
    const m = l.mesure ? `${val(a)} → ${val(b)}` : "";
    return `<tr><td><b>${esc(l.changement)}</b><br><span class="r">${esc(l.regle)}</span></td><td>${esc(l.corrige)}</td><td class="n">${a?.fautes ?? "?"} → ${b?.fautes ?? "?"}</td><td class="n">${esc(m)}</td></tr>`;
  }).join("\n");

  const n = Math.max(...mags.map((m) => m.planches.length));
  const rangs: string[] = [];
  for (let i = 0; i < n; i++) {
    const vs = mags.map((m) => vue(m, i));
    const dernier = i === n - 1;
    const titre = i === 0 ? "Page 1" : dernier ? "Dernière page" : `Double ${i}`;
    const cellules = conf.colonnes.map((c, k) => {
      const ph = k === 0 ? "" : phrase(vs[k - 1], vs[k], dernier, villes, conf.colonnes[k - 1].titre.split(" ")[0]);
      const photos = vs[k] ? [...vs[k]!.gauche, ...vs[k]!.droite].map((id) => nom.get(id) ?? id).join(" · ") : "";
      return `<td><img src="${images[k][i] ?? ""}" alt=""><div class="ph${ph.startsWith("Comme") ? " pareil" : ""}">${esc(ph)}</div><div class="ids">${esc(photos)}</div></td>`;
    }).join("");
    rangs.push(`<tr class="rang"><th>${titre}</th>${cellules}</tr>`);
  }
  const couv = conf.colonnes.map((c) => {
    const m = mesures.get(path.basename(c.dossier));
    return `<td>${((m?.couvertures as string[] | undefined) ?? []).map((x) => esc(x)).join("<br>")}<br><span class="r">${esc(String(m?.groupe ?? ""))}</span></td>`;
  }).join("");
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(conf.titre)}</title><style>
@page { size: A4 landscape; margin: 8mm; }
body { font: 11px/1.35 -apple-system, Helvetica, sans-serif; color: #1c1c1c; margin: 12px; }
h1 { font-size: 20px; margin: 0 0 4px; } p.s { margin: 0 0 10px; color: #555; }
table { border-collapse: collapse; width: 100%; }
.t td, .t th { border-bottom: 1px solid #ddd; padding: 4px 6px; vertical-align: top; text-align: left; }
.t td.n { white-space: nowrap; font-variant-numeric: tabular-nums; }
.r { color: #777; font-size: 10px; }
.d th { width: 70px; text-align: left; vertical-align: top; padding-top: 4px; font-size: 12px; }
.d td { width: 32%; padding: 3px; vertical-align: top; }
.d img { width: 100%; display: block; border: 1px solid #ccc; background: #fff; }
.ph { font-weight: 600; margin-top: 2px; color: #1a4f8a; } .ph.pareil { color: #999; font-weight: 400; }
.ids { color: #888; font-size: 9px; }
.rang { break-inside: avoid; page-break-inside: avoid; }
.notes li { margin: 2px 0; }
</style></head><body>
<h1>${esc(conf.titre)}</h1>
<p class="s">Chaque double rendue par l'export PDF de l'éditeur. Sous chaque image : ce qui change par rapport à la colonne de gauche, et la règle.</p>
<table class="t"><tr><th>Changement</th><th>Ce qu'il corrige</th><th>Fautes dures</th><th>Mesure du DA</th></tr>
${lignes}
</table>
${conf.notes?.length ? `<ul class="notes">${conf.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
<table class="d"><tr><th></th>${conf.colonnes.map((c) => `<th style="text-align:left">${esc(c.titre)}</th>`).join("")}</tr>
<tr class="rang"><th>Couvertures</th>${couv}</tr>
${rangs.join("\n")}
</table></body></html>`;
  fs.writeFileSync(path.join(res(conf.sortie), "AVANT-APRES.html"), html);
  console.log(`AVANT-APRES.html : ${n} planches, ${conf.colonnes.length} colonnes, ${images.flat().length} images`);
}

void main();
