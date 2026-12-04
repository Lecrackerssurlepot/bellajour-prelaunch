/**
 * LES RÈGLES DU FOND (04/12, CG-125 à CG-132) : quand un MOTIF de fond se propose, comment une COULEUR se COUPE sur le bord d'une
 * photo, et la RÉSERVE unie sous un texte posé sur un motif. Tout se lit dans la GÉOMÉTRIE des cadres (`cadresDe`) : la règle suit
 * chaque gabarit, chaque retouche, chaque miroir, sans table par gabarit.
 *
 * - `avisMotif` : la page de la planche où un motif irait, le motif conseillé et pourquoi, ou le refus et pourquoi (CG-125 à CG-129).
 *   Un AVIS : l'éditeur le propose, il n'impose rien (un motif glissé à la main se pose toujours).
 * - `Planche.coupe` : `{ gauche?, droite? }`, chaque côté `{ couleur, photo, ligne, vers }` : la couleur remplit la page d'un bord
 *   jusqu'à une LIGNE tirée sur un bord (ou le milieu) d'une photo de la page. Seule l'INTENTION est écrite : le rectangle se
 *   recalcule à chaque lecture (`rectCoupe`) ; une coupe que le gabarit ne permet plus (photo absente, ligne dans un texte) ne se
 *   dessine pas (CG-130, CG-131).
 * - `reservesDuTexte` : sous chaque texte écrit d'une page à motif, un rectangle uni de la couleur de dessous (CG-132).
 *
 * Coupe et réserve sont des PIÈCES DE FOND (`PieceFond`, rectangles unis) : l'objet déjà relu fidèlement par Affinity (D28, 16/11).
 * Ordre de dessin : papier, fond, coupe, motif, réserves, aplats du gabarit, photos, textes.
 * Les seuils (`REGLAGES_FOND`) sont des réglages de départ, à faire valider par Mathias. Module pur, déterministe.
 */

import { FOND_PERDU, PAGE_H, PAGE_L, type Rect } from "./geometrie";
import { cadresDe, coteSeul, dispositionDe, type Cible, type CoteSeul, type Magazine, type Planche } from "./magazine";
import { couleurLibreValide, hexDeCouleur, type CoteFond, type CouleurLibre, type PieceFond } from "./couleursLibres";
import { COULEURS_ORIGINE, lchDeHex } from "./nuancier";
import { motifParId } from "./motifsFond";
import type { StyleMagazine } from "./style";

/* ─────────────────────────── les réglages ─────────────────────────── */

export const REGLAGES_FOND = {
  /** CG-125 : au-delà de cette part de la page couverte de photos, pas de motif (il ne se verrait que par éclats). */
  PART_PHOTO_MAX_MOTIF: 0.6,
  /** Une photo qui couvre au moins cette part de la page est une pleine page : ni motif ni coupe. */
  PART_PLEINE_PAGE: 0.9,
  /** CG-128 : au plus une planche sur N porte un motif. */
  MOTIF_UNE_PLANCHE_SUR: 4,
  /** CG-129 : sous cette chroma (LCh) de l'accent, l'accord est sobre : motif fin. */
  CHROMA_SOBRE: 30,
  /** CG-130 : la bande de couleur d'une coupe mesure au moins ceci (mm), et laisse au moins autant de papier. */
  BANDE_MIN_MM: 25,
  /** CG-130 : la ligne d'une coupe passe à au moins cet écart (mm) de tout texte de la page. */
  ECART_TEXTE_MM: 4,
  /** CG-130 : une autre photo que la ligne frôle à moins de ceci (mm) de son bord est alignée, pas traversée. */
  ALIGNE_MM: 1,
  /** CG-132 : la réserve déborde du cadre du texte de ceci (mm) de chaque côté. */
  RESERVE_MM: 3,
  /** Au plus ce nombre de coupes proposées par planche. */
  COUPES_PROPOSEES: 4,
} as const;

const R = REGLAGES_FOND;

/* ─────────────────────────── lire une page ─────────────────────────── */

/** Une page lue : son rectangle (repère planche), ses photos et ses textes coupés à la page, la part couverte de photos. */
export type LecturePage = {
  cote: CoteFond;
  page: Rect;
  photos: Rect[];
  /** Tous les cadres texte (écrits ou non) : la ligne d'une coupe ne doit en traverser aucun. */
  textes: Rect[];
  /** Les textes ÉCRITS seulement (un cadre vide ne part pas à l'export : il n'a pas de réserve). */
  ecrits: Rect[];
  partPhoto: number;
  pleine: boolean;
};

const inter = (a: Rect, b: Rect): Rect | null => {
  const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.l, b.x + b.l), y1 = Math.min(a.y + a.h, b.y + b.h);
  return x1 - x0 > 0.01 && y1 - y0 > 0.01 ? { x: x0, y: y0, l: x1 - x0, h: y1 - y0 } : null;
};
const aire = (r: Rect): number => r.l * r.h;

/** Les dispositions posées d'une planche, avec leur cible (une page seule ne lit que la sienne). */
function parts(p: Planche, seul: CoteSeul | null): { cible: Cible; cadres: ReturnType<typeof cadresDe>; textes: string[] }[] {
  const cibles: Cible[] = p.mode === "double" ? ["double"] : seul ? [seul] : ["gauche", "droite"];
  const out: { cible: Cible; cadres: ReturnType<typeof cadresDe>; textes: string[] }[] = [];
  for (const cible of cibles) {
    const d = dispositionDe(p, cible);
    if (d) out.push({ cible, cadres: cadresDe(d, cible), textes: d.textes.map((t) => t.contenu ?? "") });
  }
  return out;
}

/** La page `cote` d'une planche, lue dans ses cadres (repère planche, mm). */
export function lirePage(p: Planche, cote: CoteFond, seul: CoteSeul | null): LecturePage {
  const page: Rect = { x: cote === "gauche" ? 0 : PAGE_L, y: 0, l: PAGE_L, h: PAGE_H };
  const photos: Rect[] = [], textes: Rect[] = [], ecrits: Rect[] = [];
  for (const { cadres, textes: contenus } of parts(p, seul)) {
    let iT = 0;
    for (const c of cadres) {
      const r = inter(c, page);
      if (c.role === "photo") { if (r) photos.push(r); continue; }
      const ecrit = (contenus[iT++] ?? "").trim() !== "";
      if (!r) continue;
      textes.push(r);
      if (ecrit) ecrits.push(r);
    }
  }
  const pa = aire(page);
  const partPhoto = Math.min(1, photos.reduce((s, r) => s + aire(r), 0) / pa);
  return { cote, page, photos, textes, ecrits, partPhoto, pleine: photos.some((r) => aire(r) >= R.PART_PLEINE_PAGE * pa) };
}

const cotesDe = (seul: CoteSeul | null): CoteFond[] => (seul ? [seul] : ["gauche", "droite"]);

/* ─────────────────────────── l'avis sur le motif ─────────────────────────── */

/** Les motifs FINS (lignes, petites croix) : sous un texte, ou dans un accord sobre. Les FORTS : une page aérée d'un accord franc. */
export const MOTIFS_FINS: readonly string[] = ["MF-03", "MF-05", "MF-02", "MF-13", "MF-07"];
export const MOTIFS_FORTS: readonly string[] = ["MF-01", "MF-12", "MF-09", "MF-10", "MF-04", "MF-06", "MF-08", "MF-11"];

export type AvisMotif =
  | { ok: true; cote: CoteFond; motif: string; regle: string; raison: string }
  | { ok: false; regle: string; raison: string };

const aUnMotif = (p: Planche | undefined): boolean => !!(p?.motif && (p.motif.gauche || p.motif.droite));

/** Le motif déjà le plus posé du magazine (hors la planche `sauf`), ou null : CG-127, une seule famille par magazine. */
export function motifDuMagazine(m: Magazine, sauf?: string): string | null {
  const n = new Map<string, number>();
  for (const p of m.planches) {
    if (p.id === sauf || !p.motif) continue;
    for (const mp of [p.motif.gauche, p.motif.droite]) if (mp) n.set(mp.id, (n.get(mp.id) ?? 0) + 1);
  }
  let best: string | null = null, k = 0;
  for (const [id, v] of n) if (v > k) { best = id; k = v; }
  return best;
}

/**
 * L'avis sur un motif pour la planche `plancheId` (CG-125 à CG-129), dans cet ordre :
 * voisines (jamais deux planches à motif de suite), plafond (une planche sur `MOTIF_UNE_PLANCHE_SUR`), place (la page la moins
 * couverte de photos, jamais une pleine page), puis le motif : celui du magazine s'il y en a un, sinon fin (texte sur la page,
 * accord sobre) ou fort (page aérée d'un accord franc).
 */
export function avisMotif(m: Magazine, plancheId: string, style: StyleMagazine | null | undefined): AvisMotif {
  const i = m.planches.findIndex((p) => p.id === plancheId);
  if (i < 0) return { ok: false, regle: "CG-125", raison: "Planche inconnue" };
  const p = m.planches[i];
  if (aUnMotif(m.planches[i - 1]) || aUnMotif(m.planches[i + 1])) return { ok: false, regle: "CG-126", raison: "Voisine déjà à motif" };
  const avec = m.planches.filter((q) => q.id !== plancheId && aUnMotif(q)).length;
  const plafond = Math.max(1, Math.floor(m.planches.length / R.MOTIF_UNE_PLANCHE_SUR));
  if (!aUnMotif(p) && avec >= plafond) return { ok: false, regle: "CG-128", raison: "Assez de motifs" };
  const seul = coteSeul(m, i);
  const pages = cotesDe(seul).map((c) => lirePage(p, c, seul)).filter((l) => !l.pleine && l.partPhoto <= R.PART_PHOTO_MAX_MOTIF);
  /* un motif déjà posé d'un côté : l'autre côté ne reçoit que le même (CG-126, jamais deux motifs différents côte à côte) */
  const deja = p.motif?.gauche?.id ?? p.motif?.droite?.id ?? null;
  if (!pages.length) return { ok: false, regle: "CG-125", raison: "Trop de photo" };
  const page = [...pages].sort((a, b) => a.partPhoto - b.partPhoto || (a.cote === "droite" ? -1 : 1))[0];
  if (deja) return { ok: true, cote: page.cote, motif: deja, regle: "CG-126", raison: "Même motif, double entière" };
  const famille = motifDuMagazine(m, plancheId);
  if (famille) return { ok: true, cote: page.cote, motif: famille, regle: "CG-127", raison: "Le motif du magazine" };
  const couleurs = style?.couleurs ?? COULEURS_ORIGINE;
  const sobre = lchDeHex(couleurs.accent).C < R.CHROMA_SOBRE;
  const fin = sobre || page.ecrits.length > 0;
  const motif = (fin ? MOTIFS_FINS : MOTIFS_FORTS).find((id) => !!motifParId(id)) ?? "MF-05";
  return { ok: true, cote: page.cote, motif, regle: "CG-129", raison: page.ecrits.length ? "Texte : motif fin" : sobre ? "Accord sobre : motif fin" : "Page aérée : motif franc" };
}

/* ─────────────────────────── la couleur coupée ─────────────────────────── */

/** La ligne de coupe : un bord ou le milieu d'une photo, à l'horizontale (`haut`, `milieu`, `bas`) ou à la verticale (`gauche`, `centre`, `droite`). */
export const LIGNES_COUPE = ["haut", "milieu", "bas", "gauche", "centre", "droite"] as const;
export type LigneCoupe = (typeof LIGNES_COUPE)[number];
/** `avant` : la couleur va du bord HAUT (ou GAUCHE) de la page jusqu'à la ligne ; `apres` : de la ligne au bord bas (ou droit). */
export type VersCoupe = "avant" | "apres";
export type CoupeFond = { couleur: CouleurLibre; photo: number; ligne: LigneCoupe; vers: VersCoupe };
export type CoupesPlanche = Partial<Record<CoteFond, CoupeFond>>;

const horizontale = (l: LigneCoupe): boolean => l === "haut" || l === "milieu" || l === "bas";

export function coupeValide(v: unknown): v is CoupeFond {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  const k = Object.keys(o);
  return k.length === 4 && couleurLibreValide(o.couleur) && Number.isInteger(o.photo) && (o.photo as number) >= 0 && (o.photo as number) < 50
    && typeof o.ligne === "string" && (LIGNES_COUPE as readonly string[]).includes(o.ligne) && (o.vers === "avant" || o.vers === "apres");
}

/** Les coupes d'une planche, relues EXACTEMENT : clés `gauche` et/ou `droite` (au moins une) ; une page seule n'a que la sienne. */
export function coupesValides(v: unknown, seul: CoteSeul | null = null): v is CoupesPlanche {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const k = Object.keys(v);
  if (!k.length || k.some((c) => c !== "gauche" && c !== "droite")) return false;
  if (seul && k.some((c) => c !== seul)) return false;
  return k.every((c) => coupeValide((v as Record<string, unknown>)[c]));
}

/**
 * Le rectangle de couleur d'une coupe sur la page `l` (repère planche, sans fond perdu), ou null quand le gabarit ne la permet pas
 * (CG-130) : pleine page, photo absente, bande trop mince ou trop large, ligne dans un texte, ligne à travers une autre photo.
 */
export function rectCoupe(l: LecturePage, c: Pick<CoupeFond, "photo" | "ligne" | "vers">): Rect | null {
  if (l.pleine) return null;
  const ref = l.photos[c.photo];
  if (!ref) return null;
  const h = horizontale(c.ligne);
  const pos = c.ligne === "haut" ? ref.y : c.ligne === "bas" ? ref.y + ref.h : c.ligne === "milieu" ? ref.y + ref.h / 2
    : c.ligne === "gauche" ? ref.x : c.ligne === "droite" ? ref.x + ref.l : ref.x + ref.l / 2;
  const debut = h ? l.page.y : l.page.x, fin = h ? l.page.y + l.page.h : l.page.x + l.page.l;
  const bande = c.vers === "avant" ? pos - debut : fin - pos;
  if (bande < R.BANDE_MIN_MM || (fin - debut) - bande < R.BANDE_MIN_MM) return null;
  const traverse = (r: Rect, ecart: number): boolean => {
    const a = h ? r.y : r.x, b = h ? r.y + r.h : r.x + r.l;
    return pos > a - ecart && pos < b + ecart;
  };
  if (l.textes.some((t) => traverse(t, R.ECART_TEXTE_MM))) return null;
  if (l.photos.some((r, k) => k !== c.photo && traverse(r, -R.ALIGNE_MM))) return null;
  const arr = (v: number): number => Math.round(v * 1000) / 1000;
  return h
    ? { x: l.page.x, y: arr(c.vers === "avant" ? debut : pos), l: l.page.l, h: arr(bande) }
    : { x: arr(c.vers === "avant" ? debut : pos), y: l.page.y, l: arr(bande), h: l.page.h };
}

/** Le rectangle étendu au fond perdu : bords EXTÉRIEURS de la page seulement (jamais au pli, sauf `pliPerdu` d'une page seule). */
function avecPerdu(r: Rect, l: LecturePage, o: { perdu: boolean; pliPerdu?: boolean; seul: boolean }): Rect {
  if (!o.perdu) return r;
  const F = FOND_PERDU, e = 1e-6;
  let x0 = r.x, y0 = r.y, x1 = r.x + r.l, y1 = r.y + r.h;
  const pli = l.cote === "gauche" ? l.page.x + l.page.l : l.page.x;
  const ext = l.cote === "gauche" ? l.page.x : l.page.x + l.page.l;
  if (y0 <= l.page.y + e) y0 -= F;
  if (y1 >= l.page.y + l.page.h - e) y1 += F;
  const bord = (x: number): number => (Math.abs(x - ext) < e ? (l.cote === "gauche" ? x - F : x + F) : Math.abs(x - pli) < e && o.seul && o.pliPerdu ? (l.cote === "gauche" ? x + F : x - F) : x);
  x0 = bord(x0); x1 = bord(x1);
  return { x: Math.min(x0, x1), y: y0, l: Math.abs(x1 - x0), h: y1 - y0 };
}

/** Les pièces de coupe d'une planche (repère planche), au-dessus du fond et sous le motif. */
export function piecesDeCoupe(p: Planche, seul: CoteSeul | null, o: { perdu: boolean; pliPerdu?: boolean }): PieceFond[] {
  if (!p.coupe) return [];
  const out: PieceFond[] = [];
  for (const cote of cotesDe(seul)) {
    const c = p.coupe[cote];
    if (!c) continue;
    const l = lirePage(p, cote, seul);
    const r = rectCoupe(l, c);
    if (r) out.push({ cote, rect: avecPerdu(r, l, { ...o, seul: !!seul }), couleur: c.couleur, nature: "coupe" });
  }
  return out;
}

/** Une coupe proposée : la page, l'intention (sans couleur), son rectangle à l'écran, un libellé court. */
export type PropositionCoupe = { cote: CoteFond; photo: number; ligne: LigneCoupe; vers: VersCoupe; rect: Rect; libelle: string };

const LIBELLE_LIGNE: Record<LigneCoupe, string> = { haut: "au-dessus", bas: "en dessous", milieu: "à mi-photo", gauche: "à gauche", droite: "à droite", centre: "à mi-photo" };

/**
 * Les coupes possibles d'une planche (CG-131), les plus « magazine » d'abord : la ligne à mi-photo (la photo à cheval sur deux
 * couleurs), puis un bord ; l'horizontale avant la verticale ; au plus `COUPES_PROPOSEES`, deux rectangles égaux comptent pour un.
 */
export function coupesPossibles(m: Magazine, plancheId: string): PropositionCoupe[] {
  const i = m.planches.findIndex((p) => p.id === plancheId);
  if (i < 0) return [];
  const p = m.planches[i];
  const seul = coteSeul(m, i);
  const toutes: (PropositionCoupe & { rang: number })[] = [];
  const ordre: LigneCoupe[] = ["milieu", "centre", "haut", "bas", "gauche", "droite"];
  for (const cote of cotesDe(seul)) {
    const l = lirePage(p, cote, seul);
    l.photos.forEach((_, photo) => {
      ordre.forEach((ligne, rl) => {
        for (const vers of ["avant", "apres"] as const) {
          const rect = rectCoupe(l, { photo, ligne, vers });
          if (!rect) continue;
          const sens = horizontale(ligne) ? (vers === "avant" ? "En haut" : "En bas") : (vers === "avant" ? "À gauche" : "À droite");
          toutes.push({ cote, photo, ligne, vers, rect, libelle: `${sens}, ${LIBELLE_LIGNE[ligne]}`, rang: rl * 10 + photo });
        }
      });
    });
  }
  toutes.sort((a, b) => a.rang - b.rang || (a.cote === b.cote ? 0 : a.cote === "droite" ? -1 : 1));
  const vus = new Set<string>();
  const out: PropositionCoupe[] = [];
  for (const { rang: _r, ...x } of toutes) {
    void _r;
    const k = `${x.cote}|${x.rect.x}|${x.rect.y}|${x.rect.l}|${x.rect.h}`;
    if (vus.has(k)) continue;
    vus.add(k);
    out.push(x);
    if (out.length >= R.COUPES_PROPOSEES) break;
  }
  return out;
}

/* ─────────────────────────── la réserve sous le texte ─────────────────────────── */

/**
 * CG-132 : sous chaque texte ÉCRIT d'une page à motif, un rectangle uni (le cadre agrandi de `RESERVE_MM`, gardé dans la page) de
 * la couleur de dessous : la coupe si elle passe sous le centre du texte, sinon le fond de la page, sinon le papier.
 */
export function reservesDuTexte(p: Planche, seul: CoteSeul | null): PieceFond[] {
  if (!p.motif) return [];
  const out: PieceFond[] = [];
  for (const cote of cotesDe(seul)) {
    if (!p.motif[cote]) continue;
    const l = lirePage(p, cote, seul);
    const coupe = p.coupe?.[cote];
    const rc = coupe ? rectCoupe(l, coupe) : null;
    for (const t of l.ecrits) {
      const g = inter({ x: t.x - R.RESERVE_MM, y: t.y - R.RESERVE_MM, l: t.l + 2 * R.RESERVE_MM, h: t.h + 2 * R.RESERVE_MM }, l.page);
      if (!g) continue;
      const cx = t.x + t.l / 2, cy = t.y + t.h / 2;
      const dansCoupe = !!rc && cx >= rc.x && cx <= rc.x + rc.l && cy >= rc.y && cy <= rc.y + rc.h;
      const couleur: CouleurLibre = dansCoupe && coupe ? coupe.couleur : p.fond?.[cote] ?? "papier";
      const arr = (v: number): number => Math.round(v * 1000) / 1000;
      out.push({ cote, rect: { x: arr(g.x), y: arr(g.y), l: arr(g.l), h: arr(g.h) }, couleur, nature: "reserve" });
    }
  }
  return out;
}

/** La couleur proposée pour une coupe : le profond de l'accord (l'aplat sourd), ou le clair quand la page a déjà un fond sourd. */
export function couleurDeCoupe(p: Planche, cote: CoteFond, style: StyleMagazine | null | undefined): CouleurLibre {
  const f = p.fond?.[cote];
  if (!f) return "aplatSourd";
  const couleurs = style?.couleurs ?? COULEURS_ORIGINE;
  return hexDeCouleur(f, style) === couleurs.aplatSourd ? "aplatClair" : "aplatSourd";
}
