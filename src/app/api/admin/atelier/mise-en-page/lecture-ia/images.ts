/**
 * La VRAIE photo pour la Lecture (16/12, D40). Avant, l'écran envoyait la vignette de 320 px d'un dossier de particulier (il n'a pas
 * d'image moyenne) : l'IA lisait une image quatre fois trop petite. Ici le serveur lit l'original dans le coffre, le réduit, et rend avec lui
 * les deux mesures qui demandent la grande image. Rien n'est écrit, rien n'est gardé.
 */

import sharp from "sharp";
import { makeSupabase } from "@/lib/supabase";
import { lireObjet } from "@/lib/atelier/r2";
import { COULEUR_BORDS, FICHE_MAX_PX, bordsPour, type Bords } from "@/lib/mise-en-page/etapes/fichePhoto";
import { GRIS_COTE, PAIRE_MAX_PX } from "@/lib/mise-en-page/etapes/reprises";
import { COULEURS_PX, couleursDePixels, type CouleurLue } from "@/lib/mise-en-page/etapes/couleurs";
import { adoucir64, netteteImage } from "@/lib/mise-en-page/etapes/pixels";

export type ImageLue = { image: string; mini: string; gris: string; nettete: number; couleurs: CouleurLue[] };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const url = (b: Buffer): string => `data:image/jpeg;base64,${b.toString("base64")}`;

/** L'image à envoyer pour la fiche : la même, ou bordée de gris si elle est très allongée (voir `bordsPour`). */
export async function avecBords(image: string, l: number, h: number): Promise<{ image: string; bords: Bords | null }> {
  const b = bordsPour(l, h);
  if (!b) return { image, bords: null };
  try {
    const o = await sharp(Buffer.from(image.slice(image.indexOf(",") + 1), "base64")).extend({ left: b.x, right: b.L - b.l - b.x, top: b.y, bottom: b.H - b.h - b.y, background: COULEUR_BORDS }).jpeg({ quality: 82 }).toBuffer();
    return { image: url(o), bords: b };
  } catch { return { image, bords: null }; }
}

/** La photo `id` du dossier `cle` (« dossier:<token> »), ou null : inconnue, pas de ce dossier, ou illisible ici (HEIC : l'écran prend le relais). */
export async function photoDuDossier(cle: string, id: string): Promise<ImageLue | null> {
  if (!UUID.test(id)) return null;
  const sb = makeSupabase();
  const { data: n } = await sb.from("numeros").select("id").eq("token", cle.slice("dossier:".length)).maybeSingle<{ id: string }>();
  if (!n) return null;
  /* la photo doit être DE CE dossier : la clé ne donne jamais accès à une autre */
  const { data: p } = await sb.from("photos").select("r2_key").eq("id", id).eq("numero_id", n.id).maybeSingle<{ r2_key: string }>();
  if (!p) return null;
  try {
    const octets = await lireObjet(p.r2_key, AbortSignal.timeout(20_000));
    const grand = await sharp(octets).rotate().resize(FICHE_MAX_PX, FICHE_MAX_PX, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
    const [mini, gris, plein, petit] = await Promise.all([
      sharp(grand).resize(PAIRE_MAX_PX, PAIRE_MAX_PX, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer(),
      sharp(grand).greyscale().resize(GRIS_COTE, GRIS_COTE, { fit: "fill" }).raw().toBuffer(),
      sharp(grand).greyscale().raw().toBuffer({ resolveWithObject: true }),
      sharp(grand).resize(COULEURS_PX, COULEURS_PX, { fit: "inside", withoutEnlargement: true }).toColourspace("srgb").removeAlpha().raw().toBuffer(),
    ]);
    return { image: url(grand), mini: url(mini), gris: Buffer.from(adoucir64(gris)).toString("base64"), nettete: netteteImage(plein.data, plein.info.width, plein.info.height), couleurs: couleursDePixels(petit, 3) };
  } catch (e) {
    console.error("[lecture-ia] photo illisible au serveur", id, e instanceof Error ? e.name : "");
    return null;
  }
}
