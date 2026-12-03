/**
 * Le DÉTOURAGE côté NAVIGATEUR (01/12 nuit). Tout se calcule ici, sur la machine de l'atelier : aucune photo n'est envoyée nulle part.
 * - le modèle : « MagicTouch » de MediaPipe (`InteractiveSegmenterLegacy`, Apache 2.0, `public/modeles/LICENCES.md`), servi depuis notre
 *   origine comme le détecteur de visages (wasm de `public/mediapipe/1.2.2/`). On montre un point, il rend le masque de ce qui s'y trouve :
 *   on segmente, on n'identifie personne (D29) ;
 * - `segmenterAuPoint` : un clic → la confiance du modèle → une ZONE (`confianceRamenee`, pur, detourage.ts), que `composerZones` décide ;
 * - `useMasqueEcran` : le masque POSÉ (bord compris) en image à transparence, pour le `mask-image` CSS de la scène.
 * Ne lève jamais : null si le navigateur ou le modèle ne suit pas.
 */

import { useEffect, useSyncExternalStore } from "react";
import type { InteractiveSegmenterLegacy } from "@mediapipe/tasks-vision";
import { cleDetourage, confianceRamenee, dimsMasque, masquePose, type Detourage, type Masque } from "@/lib/mise-en-page/detourage";

const MEDIAPIPE = "/mediapipe/1.2.2";
export const MODELE_DETOURAGE = "/modeles/magic_touch.tflite";
/** Le grand côté de l'image ANALYSÉE (le modèle travaille en 512 × 512 : au-delà, on ne gagne rien ; en deçà, les bords s'empâtent). */
export const COTE_ANALYSE = 1024;

let segmenteurPromesse: Promise<InteractiveSegmenterLegacy | null> | null = null;
/** Le segmenteur, chargé une fois (≈ 6 Mo de modèle, mis en cache par le navigateur). */
export function segmenteur(): Promise<InteractiveSegmenterLegacy | null> {
  if (segmenteurPromesse) return segmenteurPromesse;
  segmenteurPromesse = (async () => {
    try {
      const { FilesetResolver, InteractiveSegmenterLegacy: IS } = await import("@mediapipe/tasks-vision");
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE);
      return await IS.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODELE_DETOURAGE, delegate: "CPU" },
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
    } catch (e) {
      console.warn("[mise-en-page] détourage : modèle indisponible", (e as Error)?.message);
      segmenteurPromesse = null;
      return null;
    }
  })();
  return segmenteurPromesse;
}

/** L'image à analyser : la photo DROITE (EXIF appliqué) ramenée à `COTE_ANALYSE` au grand côté. */
export async function imageAAnalyser(src: string): Promise<ImageBitmap | null> {
  try {
    const r = await fetch(src);
    if (!r.ok) return null;
    const brute = await createImageBitmap(await r.blob(), { imageOrientation: "from-image" });
    const k = Math.min(1, COTE_ANALYSE / Math.max(brute.width, brute.height));
    if (k >= 1) return brute;
    const im = await createImageBitmap(brute, { resizeWidth: Math.round(brute.width * k), resizeHeight: Math.round(brute.height * k), resizeQuality: "high" });
    brute.close();
    return im;
  } catch {
    return null;
  }
}

/**
 * La zone (confiance linéaire) de ce qui se trouve au point (x, y) (fractions de l'image droite), aux mesures du masque d'une photo de `photo` (dimsMasque).
 * Le modèle rend deux confiances (le fond, l'objet) : on garde celle qui est forte AU POINT montré, c'est l'objet.
 */
export async function segmenterAuPoint(image: ImageBitmap, x: number, y: number, photo: { l: number; h: number }): Promise<Masque | null> {
  const seg = await segmenteur();
  if (!seg) return null;
  try {
    const r = seg.segment(image, { keypoint: { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) } });
    try {
      const masques = r.confidenceMasks ?? [];
      if (!masques.length) return null;
      const w = masques[0].width, h = masques[0].height;
      const ix = Math.min(w - 1, Math.max(0, Math.round(x * (w - 1)))), iy = Math.min(h - 1, Math.max(0, Math.round(y * (h - 1))));
      let meilleur = masques[masques.length - 1].getAsFloat32Array();
      if (masques.length > 1) {
        const a = masques[0].getAsFloat32Array();
        if (a[iy * w + ix] > meilleur[iy * w + ix]) meilleur = a;
      }
      return confianceRamenee(meilleur, w, h, dimsMasque(photo));
    } finally {
      r.close();
    }
  } catch (e) {
    console.warn("[mise-en-page] détourage : segmentation échouée", (e as Error)?.message);
    return null;
  }
}

/* ─── le masque à l'écran : une image noire dont l'alpha est le masque posé, en adresse locale (blob:) ─── */

const urls = new Map<string, string | null>();
const enCours = new Set<string>();
const ecouteurs = new Set<() => void>();
const prevenir = () => { for (const f of ecouteurs) f(); };
const abonner = (f: () => void) => { ecouteurs.add(f); return () => { ecouteurs.delete(f); }; };

function fabriquer(cle: string, det: Detourage): void {
  if (urls.has(cle) || enCours.has(cle)) return;
  enCours.add(cle);
  void (async () => {
    let url: string | null = null;
    try {
      const m = masquePose(det);
      if (m) {
        const cv = document.createElement("canvas");
        cv.width = m.l; cv.height = m.h;
        const ctx = cv.getContext("2d");
        if (ctx) {
          const im = ctx.createImageData(m.l, m.h);
          for (let i = 0; i < m.px.length; i++) im.data[i * 4 + 3] = m.px[i];
          ctx.putImageData(im, 0, 0);
          const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, "image/png"));
          if (blob) url = URL.createObjectURL(blob);
        }
      }
    } catch { url = null; }
    urls.set(cle, url);
    enCours.delete(cle);
    prevenir();
  })();
}

/** L'adresse du masque posé d'un détourage (null tant qu'il se fabrique, ou sans détourage). */
export function useMasqueEcran(det: Detourage | null): string | null {
  const cle = det ? cleDetourage(det) : null;
  useEffect(() => { if (det && cle) fabriquer(cle, det); }, [det, cle]);
  return useSyncExternalStore(abonner, () => (cle ? urls.get(cle) ?? null : null), () => null);
}
