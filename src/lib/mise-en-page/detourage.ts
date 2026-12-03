/**
 * Le DÉTOURAGE (01/12 nuit) : le fond d'une photo effacé, le sujet gardé. Ce que l'atelier faisait dans Canva pour glisser un titre
 * derrière une tête ou une statue, fait ici, dans la même vérité que l'export (D28).
 *
 * Le MASQUE est une image en niveaux de gris (0 = effacé, 255 = gardé) posée sur la photo DROITE (EXIF appliqué, avant tout quart de
 * tour ni miroir : il suit l'image comme ses pixels), en basse définition (`REGLAGES_DETOURAGE.COTE` au grand côté), gardé dans le
 * contenu du magazine en PNG gris 8 bits encodé en base64 (`Affectation.detourage`, sans migration). Ce module l'encode et le relit
 * lui-même (fflate, filtres PNG choisis de façon déterministe) : les mêmes octets dans le navigateur et dans le harnais, donc un
 * magazine se relit et s'exporte identique à l'octet.
 *
 * Le calcul du masque (le modèle MediaPipe « MagicTouch », dans le navigateur, aucune photo envoyée) vit dans
 * `[id]/detourageClient.ts` ; ici, seulement ce qui se prouve sans pixel de photo : le passage de la confiance du modèle au masque,
 * l'ajout et le retrait d'une zone, le bord net ou doux, l'encodage, la relecture. Aucune reconnaissance : on segmente, on n'identifie
 * personne (D29).
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { unzlibSync, zlibSync } from "fflate";

/** Le bord du détourage : net (le masque tel quel, à peine lissé) ou doux (fondu sur quelques millièmes de l'image). */
export type BordDetourage = "net" | "doux";
/** Ce qu'un placement porte : le masque (PNG gris 8 bits, base64) et le bord s'il est doux (absent = net). */
export type Detourage = { masque: string; bord?: "doux" };
/** Un masque décodé : `px[y * l + x]`, de 0 (effacé) à 255 (gardé). */
export type Masque = { l: number; h: number; px: Uint8Array };

/**
 * Les réglages du détourage, À CONFIRMER par Mathias sur un tirage (aucun n'a été mesuré sur papier) : ce sont des valeurs de départ,
 * nommées pour qu'un retour se règle ici et nulle part ailleurs.
 */
export const REGLAGES_DETOURAGE = {
  /** Le grand côté du masque gardé, en pixels (1,7 à 6,6 Ko de base64 par masque, mesurés sur quatre photos de Madère au banc du 01/12). */
  COTE: 640,
  /** Le rayon du PINCEAU, en fraction du grand côté de l'image (≈ 13 px de masque). */
  PINCEAU: 0.02,
  /** Un geste plus long que cette part de la largeur affichée est un TRAIT de pinceau ; plus court, c'est un clic. */
  TRAIT_MIN: 0.006,
  /** Les bornes d'un masque relu (technique : une faute de forme, pas une règle de produit). */
  COTE_MIN: 16,
  COTE_MAX: 1024,
  /** La longueur maximale du texte base64 d'un masque (≈ 192 Ko d'octets PNG). */
  TEXTE_MAX: 262_144,
  /** Le bord DOUX : le rayon du fondu, en fraction du grand côté du masque (0,006 × 640 ≈ 4 px de masque, ≈ 1,3 mm sur une page pleine). */
  DOUX: 0.006,
  /** La confiance du modèle devient le masque entre ces deux seuils (en dessous : effacé ; au-dessus : gardé ; entre : le bord lissé). */
  SEUIL_BAS: 0.35,
  SEUIL_HAUT: 0.65,
  /** L'écart de FORMAT toléré entre le masque et sa photo (le masque est arrondi au pixel). */
  ECART_FORMAT: 0.02,
  /** Un masque qui garde moins de cette part de l'image (ou en efface moins) ne détoure rien : l'écran le dit. */
  PART_MIN: 0.002,
  PART_MAX: 0.998,
} as const;

const R = REGLAGES_DETOURAGE;

/* ─────────────────────────── base64 (sans Buffer ni atob : le même code partout) ─────────────────────────── */

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_INV = (() => { const t = new Int16Array(128).fill(-1); for (let i = 0; i < 64; i++) t[B64.charCodeAt(i)] = i; return t; })();

export function versBase64(o: Uint8Array): string {
  let s = "";
  for (let i = 0; i < o.length; i += 3) {
    const a = o[i], b = i + 1 < o.length ? o[i + 1] : 0, c = i + 2 < o.length ? o[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < o.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < o.length ? B64[n & 63] : "=");
  }
  return s;
}

/** Les octets d'un texte base64 strict (longueur multiple de 4, `=` seulement en fin) ; null sinon. */
export function depuisBase64(s: string): Uint8Array | null {
  if (typeof s !== "string" || s.length % 4 !== 0) return null;
  const pad = s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0;
  const out = new Uint8Array((s.length / 4) * 3 - pad);
  let j = 0;
  for (let i = 0; i < s.length; i += 4) {
    const v = [0, 1, 2, 3].map((k) => {
      const ch = s.charCodeAt(i + k);
      if (ch === 61 && i + k >= s.length - pad) return 0;
      return ch < 128 ? B64_INV[ch] : -1;
    });
    if (v.some((x) => x < 0)) return null;
    const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3];
    if (j < out.length) out[j++] = (n >> 16) & 255;
    if (j < out.length) out[j++] = (n >> 8) & 255;
    if (j < out.length) out[j++] = n & 255;
  }
  return out;
}

/* ─────────────────────────── PNG gris 8 bits ─────────────────────────── */

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(o: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < o.length; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const u32 = (o: Uint8Array, i: number) => ((o[i] << 24) | (o[i + 1] << 16) | (o[i + 2] << 8) | o[i + 3]) >>> 0;
function morceau(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/**
 * Un masque en PNG gris 8 bits. Le filtre de chaque ligne est choisi parmi None, Sub et Up par la plus petite somme des écarts
 * (heuristique standard, déterministe), puis compressé au niveau 9 : mêmes octets dans le navigateur et dans le harnais.
 */
export function encoderPng(m: Masque): Uint8Array {
  const { l, h, px } = m;
  const brut = new Uint8Array(h * (l + 1));
  const ligne = new Uint8Array(l);
  for (let y = 0; y < h; y++) {
    let meilleur = 0, cout = Infinity;
    for (const f of [0, 1, 2]) {
      let s = 0;
      for (let x = 0; x < l; x++) {
        const v = px[y * l + x];
        const p = f === 1 ? (x ? px[y * l + x - 1] : 0) : f === 2 ? (y ? px[(y - 1) * l + x] : 0) : 0;
        const d = (v - p) & 255;
        s += d < 128 ? d : 256 - d;
      }
      if (s < cout) { cout = s; meilleur = f; }
    }
    for (let x = 0; x < l; x++) {
      const v = px[y * l + x];
      const p = meilleur === 1 ? (x ? px[y * l + x - 1] : 0) : meilleur === 2 ? (y ? px[(y - 1) * l + x] : 0) : 0;
      ligne[x] = (v - p) & 255;
    }
    brut[y * (l + 1)] = meilleur;
    brut.set(ligne, y * (l + 1) + 1);
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, l); dv.setUint32(4, h);
  ihdr[8] = 8; ihdr[9] = 0; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const parts = [Uint8Array.from(SIGNATURE), morceau("IHDR", ihdr), morceau("IDAT", zlibSync(brut, { level: 9 })), morceau("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** Un PNG gris 8 bits, non entrelacé, relu (les cinq filtres) ; null pour tout autre fichier ou un fichier abîmé. */
export function decoderPng(o: Uint8Array): Masque | null {
  try {
    if (o.length < 8 + 25 || SIGNATURE.some((v, i) => o[i] !== v)) return null;
    let i = 8, l = 0, h = 0;
    const idat: Uint8Array[] = [];
    let vuIhdr = false, fin = false;
    while (i + 12 <= o.length) {
      const n = u32(o, i);
      const type = String.fromCharCode(o[i + 4], o[i + 5], o[i + 6], o[i + 7]);
      if (i + 12 + n > o.length) return null;
      const data = o.subarray(i + 8, i + 8 + n);
      if (crc32(o.subarray(i + 4, i + 8 + n)) !== u32(o, i + 8 + n)) return null;
      if (type === "IHDR") {
        l = u32(data, 0); h = u32(data, 4);
        if (data[8] !== 8 || data[9] !== 0 || data[10] !== 0 || data[11] !== 0 || data[12] !== 0) return null;
        vuIhdr = true;
      } else if (type === "IDAT") idat.push(data);
      else if (type === "IEND") { fin = true; break; }
      i += 12 + n;
    }
    if (!vuIhdr || !fin || !idat.length || l < 1 || h < 1 || l > 8192 || h > 8192) return null;
    const z = new Uint8Array(idat.reduce((s, p) => s + p.length, 0));
    let k = 0;
    for (const p of idat) { z.set(p, k); k += p.length; }
    const brut = unzlibSync(z);
    if (brut.length !== h * (l + 1)) return null;
    const px = new Uint8Array(l * h);
    for (let y = 0; y < h; y++) {
      const f = brut[y * (l + 1)];
      for (let x = 0; x < l; x++) {
        const v = brut[y * (l + 1) + 1 + x];
        const a = x ? px[y * l + x - 1] : 0, b = y ? px[(y - 1) * l + x] : 0, c = x && y ? px[(y - 1) * l + x - 1] : 0;
        let p: number;
        if (f === 0) p = 0;
        else if (f === 1) p = a;
        else if (f === 2) p = b;
        else if (f === 3) p = (a + b) >> 1;
        else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        else return null;
        px[y * l + x] = (v + p) & 255;
      }
    }
    return { l, h, px };
  } catch {
    return null;
  }
}

/** Le texte gardé d'un masque (base64 du PNG). */
export const encoderMasque = (m: Masque): string => versBase64(encoderPng(m));

/* une petite mémoire : la sauvegarde et les invariants relisent le même masque à chaque geste (déterministe : seul le temps change) */
const MEMOIRE = new Map<string, Masque | null>();
/** Le masque d'un texte gardé, relu (null s'il ne se relit pas ou sort des bornes). Ne pas modifier le masque rendu (il est partagé). */
export function lireMasque(s: string): Masque | null {
  if (typeof s !== "string" || s.length > R.TEXTE_MAX) return null;
  if (MEMOIRE.has(s)) return MEMOIRE.get(s) ?? null;
  const o = depuisBase64(s);
  const m = o ? decoderPng(o) : null;
  const ok = m && m.l >= R.COTE_MIN && m.h >= R.COTE_MIN && m.l <= R.COTE_MAX && m.h <= R.COTE_MAX ? m : null;
  if (MEMOIRE.size >= 32) MEMOIRE.delete(MEMOIRE.keys().next().value as string);
  MEMOIRE.set(s, ok);
  return ok;
}

/* ─────────────────────────── le masque d'une photo ─────────────────────────── */

/** Les mesures du masque d'une photo DROITE de ces mesures : `COTE` au grand côté, le format gardé. */
export function dimsMasque(photo: { l: number; h: number }): { l: number; h: number } {
  const L = Number.isFinite(photo.l) && photo.l > 0 ? photo.l : 1, H = Number.isFinite(photo.h) && photo.h > 0 ? photo.h : 1;
  const k = R.COTE / Math.max(L, H);
  return { l: Math.max(R.COTE_MIN, Math.round(L * k)), h: Math.max(R.COTE_MIN, Math.round(H * k)) };
}

/** Le masque va-t-il à cette photo (même format, à l'arrondi près) ? Un masque d'une autre photo ne se pose jamais. */
export function masqueAccorde(m: { l: number; h: number }, photo: { l: number; h: number }): boolean {
  if (!(photo.l > 0 && photo.h > 0 && m.l > 0 && m.h > 0)) return false;
  const a = m.l / m.h, b = photo.l / photo.h;
  /* l'arrondi au pixel du petit côté vaut à lui seul jusqu'à 0,5 / petit côté */
  return Math.abs(a - b) / b <= Math.max(R.ECART_FORMAT, 0.75 / Math.min(m.l, m.h));
}

/** Un masque vide (tout effacé) de ces mesures. */
export const masqueVide = (l: number, h: number): Masque => ({ l, h, px: new Uint8Array(l * h) });

/**
 * La CONFIANCE du modèle (`conf[y * sl + x]`, de 0 à 1, à la taille de l'image analysée) ramenée aux mesures du masque (moyenne des
 * pixels couverts), en niveaux LINÉAIRES (0 à 255) : c'est la matière d'une ZONE, avant toute décision (`composerZones`).
 */
export function confianceRamenee(conf: ArrayLike<number>, sl: number, sh: number, dims: { l: number; h: number }): Masque {
  const { l, h } = dims;
  const px = new Uint8Array(l * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * sh) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * sh) / h));
    for (let x = 0; x < l; x++) {
      const x0 = Math.floor((x * sl) / l), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * sl) / l));
      let s = 0, n = 0;
      for (let yy = y0; yy < Math.min(y1, sh); yy++) for (let xx = x0; xx < Math.min(x1, sl); xx++) { const v = Number(conf[yy * sl + xx]); s += Number.isFinite(v) ? v : 0; n++; }
      px[y * l + x] = Math.round(255 * Math.min(1, Math.max(0, n ? s / n : 0)));
    }
  }
  return { l, h, px };
}

/** Une confiance (0 à 255) en niveau de masque : sous `SEUIL_BAS` effacé, au-dessus de `SEUIL_HAUT` gardé, entre les deux une courbe en S. */
function courbe(v: number): number {
  const t = Math.min(1, Math.max(0, (v / 255 - R.SEUIL_BAS) / (R.SEUIL_HAUT - R.SEUIL_BAS)));
  return Math.round(255 * t * t * (3 - 2 * t));
}

/** La confiance du modèle directement en masque (une seule zone gardée) : `composerZones` d'un seul clic. */
export function depuisConfiance(conf: ArrayLike<number>, sl: number, sh: number, dims: { l: number; h: number }): Masque {
  const z = confianceRamenee(conf, sl, sh, dims);
  return { l: z.l, h: z.h, px: z.px.map(courbe) };
}

/** Une zone montrée d'un clic : la confiance du modèle à cet endroit, à garder ou à effacer. */
export type Zone = { zone: Masque; mode: "ajouter" | "retirer" };

/**
 * Le masque d'une séance de clics. Un clic « garder » ajoute ce que le modèle voit au point ; un clic « effacer » ne retire PAS toute sa
 * zone : il retire seulement les pixels où le modèle est plus sûr de la zone effacée que de toutes les zones gardées (une CONCURRENCE).
 * Vu sur le portique de Madère (banc du 01/12) : un clic dans le ciel rendait une zone qui débordait sur le portique ; retirée telle
 * quelle, elle emportait le sujet. `base` : le masque déjà posé (on reprend un détourage), compté comme une zone gardée.
 */
export function composerZones(dims: { l: number; h: number }, zones: readonly Zone[], base?: Masque | null): Masque {
  const n = dims.l * dims.h;
  const pos = new Uint8Array(n), neg = new Uint8Array(n);
  if (base && base.l === dims.l && base.h === dims.h) pos.set(base.px);
  for (const { zone, mode } of zones) {
    if (zone.l !== dims.l || zone.h !== dims.h) continue;
    const t = mode === "ajouter" ? pos : neg;
    for (let i = 0; i < n; i++) if (zone.px[i] > t[i]) t[i] = zone.px[i];
  }
  const px = new Uint8Array(n);
  for (let i = 0; i < n; i++) px[i] = neg[i] >= pos[i] && neg[i] > 0 ? 0 : courbe(pos[i]);
  return { l: dims.l, h: dims.h, px };
}

/**
 * Le PINCEAU : un trait (points en fractions de l'image droite) qui efface (`valeur` 0) ou rend (255) le masque dans un disque de
 * `rayon` (fraction du grand côté) autour de chaque point, segments compris. Pour ce que le modèle ne sait pas séparer (le fond collé au
 * sujet, un objet fin) : la main reprend la main, sans modèle.
 */
export function peindre(m: Masque, trait: readonly { x: number; y: number }[], rayon: number, valeur: 0 | 255): Masque {
  const px = Uint8Array.from(m.px);
  const r = Math.max(0.5, rayon * Math.max(m.l, m.h));
  const pts = trait.map((p) => ({ x: p.x * m.l, y: p.y * m.h })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const disque = (cx: number, cy: number) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(m.h - 1, Math.ceil(cy + r)); y++)
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(m.l - 1, Math.ceil(cx + r)); x++)
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) px[y * m.l + x] = valeur;
  };
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[i + 1] ?? a;
    const pas = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(0.5, r / 2)));
    for (let k = 0; k <= pas; k++) disque(a.x + ((b.x - a.x) * k) / pas, a.y + ((b.y - a.y) * k) / pas);
  }
  return { l: m.l, h: m.h, px };
}

/** Un pas d'une séance de détourage : un clic (une zone du modèle) ou un trait de pinceau. */
export type PasDetourage = { type: "zone"; zone: Zone } | { type: "trait"; trait: readonly { x: number; y: number }[]; valeur: 0 | 255 };

/**
 * Le masque d'une SÉANCE, dans l'ordre des pas : les clics se composent entre eux (`composerZones`) ; un trait de pinceau s'applique sur
 * ce qui est composé jusque-là, qui devient la base des clics suivants (un clic ne défait jamais un trait d'avant). Sans aucun pas : la
 * base (le détourage repris), sinon null.
 */
export function masqueDeSeance(dims: { l: number; h: number }, pas: readonly PasDetourage[], base?: Masque | null): Masque | null {
  let courant: Masque | null = base && base.l === dims.l && base.h === dims.h ? base : null;
  let zones: Zone[] = [];
  const fixer = () => { if (zones.length) { courant = composerZones(dims, zones, courant); zones = []; } };
  for (const p of pas) {
    if (p.type === "zone") { zones.push(p.zone); continue; }
    fixer();
    courant = peindre(courant ?? masqueVide(dims.l, dims.h), p.trait, R.PINCEAU, p.valeur);
  }
  fixer();
  return courant;
}

/**
 * Composer un masque avec une zone déjà décidée (deux masques) : `ajouter` garde le plus fort des deux, `retirer` efface la zone. Gardé
 * pour composer deux masques ; un clic passe par `composerZones`.
 */
export function combiner(courant: Masque, zone: Masque, mode: "ajouter" | "retirer"): Masque {
  if (courant.l !== zone.l || courant.h !== zone.h) return courant;
  const px = new Uint8Array(courant.px.length);
  for (let i = 0; i < px.length; i++) px[i] = mode === "ajouter" ? Math.max(courant.px[i], zone.px[i]) : Math.min(courant.px[i], 255 - zone.px[i]);
  return { l: courant.l, h: courant.h, px };
}

/** La part de l'image gardée (pixels à plus de la moitié). */
export function partGardee(m: Masque): number {
  let n = 0;
  for (let i = 0; i < m.px.length; i++) if (m.px[i] >= 128) n++;
  return m.px.length ? n / m.px.length : 0;
}

/** Le masque détoure-t-il quelque chose (ni presque vide, ni presque plein) ? */
export const masqueUtile = (m: Masque): boolean => { const p = partGardee(m); return p >= R.PART_MIN && p <= R.PART_MAX; };

/** Un flou en boîte séparable, `passes` fois, de rayon `r`, bords prolongés ; en entiers (arrondi au plus proche) : déterministe. */
function boite(m: Masque, r: number, passes: number): Masque {
  const { l, h } = m;
  const a = Uint8Array.from(m.px);
  const b = new Uint8Array(a.length);
  const n = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += a[y * l + Math.min(l - 1, Math.max(0, k))];
      for (let x = 0; x < l; x++) {
        b[y * l + x] = Math.floor((s + (n >> 1)) / n);
        s += a[y * l + Math.min(l - 1, x + r + 1)] - a[y * l + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < l; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += b[Math.min(h - 1, Math.max(0, k)) * l + x];
      for (let y = 0; y < h; y++) {
        a[y * l + x] = Math.floor((s + (n >> 1)) / n);
        s += b[Math.min(h - 1, y + r + 1) * l + x] - b[Math.max(0, y - r) * l + x];
      }
    }
  }
  return { l, h, px: a };
}

/** Le rayon du bord doux pour un masque de ces mesures (px de masque, au moins 2). */
export const rayonDoux = (m: { l: number; h: number }): number => Math.max(2, Math.round(R.DOUX * Math.max(m.l, m.h)));

/**
 * Le masque tel qu'on le POSE : net = lissé d'un pixel (l'escalier du masque basse définition ne se voit pas une fois agrandi), doux =
 * fondu de `rayonDoux` en trois passes (≈ une gaussienne). L'écran, le PDF et le fichier de l'IDML lisent tous ce masque-là.
 */
export function masqueAdouci(m: Masque, bord: BordDetourage): Masque {
  return bord === "doux" ? boite(m, rayonDoux(m), 3) : boite(m, 1, 1);
}

/** Le bord d'un détourage (absent = net). */
export const bordDe = (d: Pick<Detourage, "bord"> | null | undefined): BordDetourage => (d?.bord === "doux" ? "doux" : "net");

/** Le masque POSÉ d'un détourage gardé (relu, adouci), ou null s'il ne se relit pas. Mémoïsé sur le texte et le bord. */
const MEMOIRE_POSE = new Map<string, Masque | null>();
export function masquePose(d: Detourage): Masque | null {
  const cle = `${bordDe(d)}:${d.masque}`;
  if (MEMOIRE_POSE.has(cle)) return MEMOIRE_POSE.get(cle) ?? null;
  const m = lireMasque(d.masque);
  const out = m ? masqueAdouci(m, bordDe(d)) : null;
  if (MEMOIRE_POSE.size >= 16) MEMOIRE_POSE.delete(MEMOIRE_POSE.keys().next().value as string);
  MEMOIRE_POSE.set(cle, out);
  return out;
}

/* ─────────────────────────── la relecture ─────────────────────────── */

/** Un détourage gardé est-il recevable : `{ masque }` et au plus `bord: "doux"`, un masque qui se relit dans les bornes, rien d'autre. */
export function detourageValide(v: unknown): v is Detourage {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  const cles = Object.keys(o);
  if (!cles.includes("masque") || cles.some((k) => k !== "masque" && k !== "bord")) return false;
  if (cles.includes("bord") && o.bord !== "doux") return false;
  return typeof o.masque === "string" && lireMasque(o.masque) !== null;
}

/** Un détourage propre (le bord écrit seulement quand il est doux) : jamais une clé `undefined`. */
export const detourage = (masque: string, bord: BordDetourage): Detourage => (bord === "doux" ? { masque, bord: "doux" } : { masque });

/** Une clé courte et stable d'un détourage (nom de fichier, cache) : FNV-1a 32 bits du masque et du bord, en hexa. */
export function cleDetourage(d: Detourage): string {
  let x = 0x811c9dc5;
  const s = `${bordDe(d)}:${d.masque}`;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; }
  return x.toString(16).padStart(8, "0");
}
