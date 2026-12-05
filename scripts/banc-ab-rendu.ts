/**
 * BANC A/B (03/12/2026) : le RENDU FIDÈLE d'une planche, comme l'aperçu client (`[id]/rendreApercu.ts`) : un PDF écrit par les fonctions
 * de l'export (`planPdf`, `photosDuPlan`, `decoupe`, `ecrirePdf`, polices de `public/polices/`), puis la page rastérisée par pdf.js
 * (`@napi-rs/canvas`, comme `compositeur-avant-apres.ts`). Seules les images viennent des vignettes 1 024 px du banc. Rien d'autre.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Magazine, Planche } from "@/lib/mise-en-page/magazine";
import { avecLieuxParDefaut } from "@/lib/mise-en-page/editeur";
import { QUALITE_JPEG_PDF, clePolice, decoupe, ecrirePdf, photosDuPlan, planPdf, policesDuPlan, type PagePdf } from "@/lib/mise-en-page/pdf";
import { cheminPolice } from "@/lib/mise-en-page/style";

type Toile = { getContext: (t: "2d") => unknown; toBuffer: (m: "image/jpeg", q: number) => Buffer };
export type SourcesRendu = { v1024: string; fichierDe: Map<string, string> };

const cacheImages = new Map<string, { data: Buffer; l: number; h: number }>();
async function image(f: string): Promise<{ data: Buffer; l: number; h: number }> {
  const d = cacheImages.get(f);
  if (d) return d;
  const { data, info } = await sharp(f).rotate().toBuffer({ resolveWithObject: true });
  const v = { data, l: info.width, h: info.height };
  cacheImages.set(f, v);
  return v;
}

/** Le magazine réduit à une planche (la page 1 et la dernière vides autour) : le plan PDF n'écrit que ce qu'il faut. */
export function magazineDUnePlanche(m: Magazine, planche: Planche): Magazine {
  const vide = (id: string): Planche => ({ id, mode: "pages", double: null, gauche: null, droite: null });
  const { couverture: _c, couverturesProposees: _p, ...reste } = m;
  void _c; void _p;
  return { ...reste, planches: [vide("pl-1"), { ...planche, id: "pl-2" }, vide("pl-fin")], derniere: true };
}

/** La planche `i` du magazine, en JPEG de `largeur` px (la double entière, 426 × 303 mm avec le fond perdu, comme l'export). */
export async function rendrePlancheJpeg(m: Magazine, i: number, s: SourcesRendu, largeur: number, fichier: string, qualite = 0.85): Promise<{ alertes: string[] }> {
  const mag = avecLieuxParDefaut(m, new Map());
  return rendrePageJpeg(planPdf(mag)[i], s, largeur, fichier, qualite);
}

/** 03/12 (`magazine-a-z.ts`) : le même rendu pour UNE page de plan PDF déjà faite (une planche, ou la couverture de `planPdfCouverture`). */
export async function rendrePageJpeg(page: PagePdf, s: SourcesRendu, largeur: number, fichier: string, qualite = 0.85): Promise<{ alertes: string[] }> {
  const pages = [page];
  const images = new Map<string, Uint8Array>();
  for (const [id, objets] of photosDuPlan(pages)) {
    const nom = s.fichierDe.get(id);
    const f = nom ? path.join(s.v1024, nom) : null;
    if (!f || !fs.existsSync(f)) continue;
    const im = await image(f);
    for (const o of objets) {
      const d = decoupe({ l: im.l, h: im.h }, o.cadre, o.recadrage);
      const left = Math.max(0, Math.round(d.sx)), top = Math.max(0, Math.round(d.sy));
      const width = Math.max(1, Math.min(im.l - left, Math.round(d.sl))), height = Math.max(1, Math.min(im.h - top, Math.round(d.sh)));
      const b = await sharp(im.data).extract({ left, top, width, height }).resize(d.l, d.h, { fit: "fill" }).jpeg({ quality: Math.round(QUALITE_JPEG_PDF * 100) }).toBuffer();
      images.set(o.cle, new Uint8Array(b));
    }
  }
  const polices = new Map<string, Uint8Array>();
  for (const p of policesDuPlan(pages)) {
    const f = path.join(process.cwd(), "public", cheminPolice(p.id, p.graisse));
    if (fs.existsSync(f)) polices.set(clePolice(p.id, p.graisse), new Uint8Array(fs.readFileSync(f)));
  }
  const r = await ecrirePdf(pages, images, "banc", polices);
  const { createCanvas } = (await import("@napi-rs/canvas" as string)) as { createCanvas: (l: number, h: number) => Toile };
  const doc = await getDocument({ data: new Uint8Array(r.octets) }).promise;
  const p = await doc.getPage(1);
  const v0 = p.getViewport({ scale: 1 });
  const v = p.getViewport({ scale: largeur / v0.width });
  const c = createCanvas(Math.round(v.width), Math.round(v.height));
  const ctx = c.getContext("2d") as CanvasRenderingContext2D;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, Math.round(v.width), Math.round(v.height));
  await p.render({ canvasContext: ctx, viewport: v, canvas: c as unknown as HTMLCanvasElement }).promise;
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, c.toBuffer("image/jpeg", Math.round(qualite * 100)));
  await doc.loadingTask.destroy();
  return { alertes: r.alertes };
}
