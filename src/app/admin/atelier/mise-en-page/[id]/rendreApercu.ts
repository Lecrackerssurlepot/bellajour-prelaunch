/**
 * L'APERÇU CLIENT, le RENDU (01/12/2026), côté NAVIGATEUR : une couverture à plat (C4 | dos | C1) ou une double, en JPEG.
 *
 * Le PDF est le rendu de référence de l'export : l'image en est la rastérisation. Pour chaque cible, on écrit un PDF d'UNE page avec
 * les fonctions de l'export (`planPdf`, `planPdfCouverture`, `ecrirePdf`, les mêmes photos recadrées par `decoupe`), puis pdf.js
 * dessine cette page (même chargement que `[token]/rendreBords.ts`, depuis `public/pdfjs/`). L'image ne peut donc pas mentir.
 *
 * Aucune écriture : rien ne part vers le coffre ici (voir `envoyerApercu.ts`). Ne lève jamais : un résultat typé.
 */

import type * as PdfJs from "pdfjs-dist";
import { photosDuPlan, ecrirePdf, policesDuPlan, type MasqueDecoupe, type PagePdf } from "@/lib/mise-en-page/pdf";
import type { CatalogueCharge, SourceCatalogue } from "./chargerCatalogue";
import { enParallele, lecteurOriginaux } from "./exporter";
import { chargerPolices, decoder, depuisAdresse } from "./exporterPdf";
import { jpegDeLObjet, masqueDeLObjet } from "./dessinPhoto";
import { DPI_APERCU, LARGEUR_IMAGE_PX, QUALITE_JPEG_APERCU } from "./apercuPur";

const PDFJS_URL = "/pdfjs/pdf.min.mjs";
async function chargerPdfJs(): Promise<typeof PdfJs> {
  const pdfjs = (await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ PDFJS_URL)) as typeof PdfJs;
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  return pdfjs;
}

export type ImageRendue = { blob: Blob; largeur: number; hauteur: number; indisponibles: string[] };
export type ResultatRendu = { ok: true; image: ImageRendue } | { ok: false; message: string };

/** Des pages d'un PDF (numéros depuis 1), en JPEG de `largeurPx` de large, avec le nombre de pages du PDF. Un seul chargement du document. */
export async function pagesDePdfEnJpeg(octets: Uint8Array, numeros: readonly number[] | "toutes", largeurPx: number, qualite = QUALITE_JPEG_APERCU): Promise<{ nbPages: number; pages: { numero: number; blob: Blob; largeur: number; hauteur: number }[] }> {
  const pdfjs = await chargerPdfJs();
  const doc = await pdfjs.getDocument({ data: octets.slice() }).promise;
  try {
    const voulues = numeros === "toutes" ? Array.from({ length: doc.numPages }, (_, i) => i + 1) : numeros.filter((n) => n >= 1 && n <= doc.numPages);
    const pages: { numero: number; blob: Blob; largeur: number; hauteur: number }[] = [];
    for (const numero of voulues) {
      const page = await doc.getPage(numero);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: largeurPx / base.width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas indisponible");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", qualite));
      page.cleanup();
      if (!blob) throw new Error("JPEG impossible");
      pages.push({ numero, blob, largeur: canvas.width, hauteur: canvas.height });
    }
    return { nbPages: doc.numPages, pages };
  } finally {
    await doc.loadingTask.destroy();
  }
}

/** Une page d'un PDF, en JPEG de `largeurPx` de large. Sert au rendu et à la preuve de fidélité. */
export async function pageDePdfEnJpeg(octets: Uint8Array, numeroPage: number, largeurPx: number, qualite = QUALITE_JPEG_APERCU): Promise<{ blob: Blob; largeur: number; hauteur: number }> {
  const r = await pagesDePdfEnJpeg(octets, [numeroPage], largeurPx, qualite);
  if (!r.pages[0]) throw new Error("page absente");
  return r.pages[0];
}

/** Le PDF d'UNE page, avec ses photos recadrées (les mêmes qu'à l'export, à 170 dpi). */
export async function pdfDeLaPage(args: {
  page: PagePdf; catalogue: CatalogueCharge; source: SourceCatalogue; titre: string; dpi?: number; signal?: AbortSignal;
}): Promise<{ octets: Uint8Array; indisponibles: string[] }> {
  const { page, signal } = args;
  const lecteur = lecteurOriginaux(args.catalogue, args.source, signal);
  await lecteur.pret();
  const parId = new Map(lecteur.catalogue().photos.map((p) => [p.id, p]));
  const parPhoto = photosDuPlan([page]);
  const images = new Map<string, Uint8Array>();
  /* détourage (01/12 nuit) : le masque de chaque découpe détourée, aux mesures de son JPEG */
  const masques = new Map<string, MasqueDecoupe>();
  const indisponibles: string[] = [];
  await enParallele([...parPhoto.keys()], async (id) => {
    const ph = lecteur.catalogue().photos.find((p) => p.id === id) ?? parId.get(id);
    const lu = ph ? await lecteur.lire(id) : { indisponible: "absente" };
    if (signal?.aborted) return;
    let image = "octets" in lu ? await decoder(lu.octets) : null;
    if (!image && ph) image = (await depuisAdresse(ph.moyenne, signal)) ?? (await depuisAdresse(ph.vignette, signal));
    if (!image) { indisponibles.push(ph?.nom ?? id); return; }
    try {
      /* le même dessin que l'export PDF (`dessinPhoto.ts` : fenêtre, quart de tour, miroir, flou), à `dpi` au plus */
      for (const o of parPhoto.get(id) ?? []) {
        const jpeg = await jpegDeLObjet(image, o, args.dpi ?? DPI_APERCU, 0.88);
        if (jpeg) images.set(o.cle, jpeg);
        const mq = masqueDeLObjet(image, o, args.dpi ?? DPI_APERCU);
        if (mq) masques.set(o.cle, mq);
      }
    } finally { image.close(); }
  }, signal);
  const polices = await chargerPolices(policesDuPlan([page]), signal);
  const r = await ecrirePdf([page], images, args.titre, polices, masques);
  return { octets: r.octets, indisponibles };
}

/** Rend une cible (une page du plan PDF) en JPEG de `LARGEUR_IMAGE_PX`. */
export async function rendreApercu(args: {
  page: PagePdf; catalogue: CatalogueCharge; source: SourceCatalogue; titre: string; signal?: AbortSignal;
}): Promise<ResultatRendu> {
  try {
    const { octets, indisponibles } = await pdfDeLaPage(args);
    if (args.signal?.aborted) return { ok: false, message: "Annulé" };
    const j = await pageDePdfEnJpeg(octets, 1, LARGEUR_IMAGE_PX);
    return { ok: true, image: { blob: j.blob, largeur: j.largeur, hauteur: j.hauteur, indisponibles } };
  } catch (e) {
    console.error("[mise-en-page] rendu de l'aperçu échoué", (e as Error)?.message);
    return { ok: false, message: "Rendu impossible" };
  }
}
