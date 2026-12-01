/**
 * Habillage (01/12 soir), côté NAVIGATEUR : les pixels d'une photo exportée, tournée, retournée ou floutée exactement comme l'écran la
 * montre. Les nombres viennent tous des modules purs (`decoupeObjet`, `dessinDecoupe` dans pdf.ts : le même `cadrer` que l'écran) ; ici,
 * seulement le canvas.
 * - `jpegDeLObjet` : la découpe d'un cadre pour le PDF (et l'aperçu) ; sans habillage, le `drawImage` d'avant, au pixel près ;
 * - `jpegFloute` : l'image ENTIÈRE floutée, pour le fichier de Links/ que l'IDML lie (Affinity ne relit aucun flou d'image : il est aplati).
 * Le flou est celui du canvas (`filter: blur(σ px)`), la même gaussienne que le `filter: blur()` de l'écran. Ne lève jamais : null si le
 * navigateur ne sait pas.
 */

import { decoupeObjet, dessinDecoupe, DPI_PDF, QUALITE_JPEG_PDF, type ObjetPdf } from "@/lib/mise-en-page/pdf";
import { FLOU_MARGE_SIGMAS, flouDe, quartDe } from "@/lib/mise-en-page/recadrage";

type ObjetPhoto = Extract<ObjetPdf, { type: "photo" }>;

const versOctets = async (cv: OffscreenCanvas, qualite: number): Promise<Uint8Array> =>
  new Uint8Array(await (await cv.convertToBlob({ type: "image/jpeg", quality: qualite })).arrayBuffer());

/** La découpe d'un cadre en JPEG, à `dpi` au plus : l'image droite (EXIF appliqué) menée à l'image vue, puis floutée s'il le faut. */
export async function jpegDeLObjet(image: ImageBitmap, o: ObjetPhoto, dpi = DPI_PDF, qualite = QUALITE_JPEG_PDF): Promise<Uint8Array | null> {
  try {
    const px = { l: image.width, h: image.height };
    const d = decoupeObjet(px, o, dpi);
    const habille = quartDe(o.recadrage) !== 0 || o.recadrage.miroir === true || flouDe(o.recadrage) > 0;
    if (!habille) {
      /* le chemin d'avant, inchangé */
      const cv = new OffscreenCanvas(d.l, d.h);
      const ctx = cv.getContext("2d");
      if (!ctx) return null;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, d.sx, d.sy, d.sl, d.sh, 0, 0, d.l, d.h);
      return await versOctets(cv, qualite);
    }
    const { matrice, flouPx, marge } = dessinDecoupe(px, o, d);
    const a = new OffscreenCanvas(d.l + 2 * marge, d.h + 2 * marge);
    const ca = a.getContext("2d");
    if (!ca) return null;
    ca.imageSmoothingQuality = "high";
    ca.setTransform(...matrice);
    ca.drawImage(image, 0, 0);
    if (!(flouPx > 0)) return await versOctets(a, qualite);
    /* le flou lit `marge` px autour de la découpe, que `cadrer` garantit dans l'image : aucun bord transparent n'entre */
    const b = new OffscreenCanvas(d.l, d.h);
    const cb = b.getContext("2d");
    if (!cb) return null;
    cb.filter = `blur(${flouPx}px)`;
    cb.drawImage(a, -marge, -marge);
    return await versOctets(b, qualite);
  } catch {
    return null;
  }
}

/**
 * L'image droite ENTIÈRE floutée de `sigmaPx` (écart type, px de l'image) : les bords sont prolongés de 3 σ avant le flou (sinon le
 * noir d'un canvas vide entrerait dans l'image), puis recoupés. Le fichier est stocké droit : l'IDML le lie avec l'orientation 1.
 */
export async function jpegFloute(image: ImageBitmap, sigmaPx: number, qualite = 0.92): Promise<{ octets: Uint8Array; l: number; h: number } | null> {
  try {
    const W = image.width, H = image.height;
    const M = Math.max(1, Math.ceil(FLOU_MARGE_SIGMAS * sigmaPx));
    const a = new OffscreenCanvas(W + 2 * M, H + 2 * M);
    const ca = a.getContext("2d");
    if (!ca) return null;
    ca.drawImage(image, M, M);
    /* les bords prolongés : une ligne ou une colonne de pixels étirée sur la marge, puis les quatre coins */
    ca.drawImage(image, 0, 0, 1, H, 0, M, M, H);
    ca.drawImage(image, W - 1, 0, 1, H, W + M, M, M, H);
    ca.drawImage(image, 0, 0, W, 1, M, 0, W, M);
    ca.drawImage(image, 0, H - 1, W, 1, M, H + M, W, M);
    ca.drawImage(image, 0, 0, 1, 1, 0, 0, M, M);
    ca.drawImage(image, W - 1, 0, 1, 1, W + M, 0, M, M);
    ca.drawImage(image, 0, H - 1, 1, 1, 0, H + M, M, M);
    ca.drawImage(image, W - 1, H - 1, 1, 1, W + M, H + M, M, M);
    const b = new OffscreenCanvas(W, H);
    const cb = b.getContext("2d");
    if (!cb) return null;
    cb.filter = `blur(${sigmaPx}px)`;
    cb.drawImage(a, -M, -M);
    return { octets: await versOctets(b, qualite), l: W, h: H };
  } catch {
    return null;
  }
}
