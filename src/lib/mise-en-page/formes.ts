/**
 * Les FORMES d'un aplat (03/12) : un aplat n'est plus seulement un rectangle. Son `chemin` (facultatif) est un contour fermé de nœuds de
 * Bézier, en FRACTIONS de sa boîte (0 à 1, origine en haut à gauche) : ovale, demi-disque, losange, polygone, vague. La boîte (`x`, `y`,
 * `l`, `h`) reste celle de l'aplat : tout ce qui mesure un aplat (fond perdu, miroir, tests) la lit sans rien savoir de la forme.
 *
 * Un aplat SANS chemin est un rectangle, rendu comme avant au bit près (écran, IDML, PDF). Les motifs du tableau « Couleurs » de Mathias
 * (pois, demi-cercles, vagues, losanges, diagonales) s'en servent. Export IDML : un `Polygon` dont le contour porte les poignées de Bézier ;
 * essai Affinity du 03/12 dans `docs/DECISIONS.md` (D28). Module PUR.
 */

/** Un point en fractions de la boîte. */
export type PointForme = readonly [number, number];
/** Un nœud : son ancre, sa poignée d'ENTRÉE (`g`, côté du nœud précédent) et de SORTIE (`d`). Sans poignée : un coin. */
export type Noeud = { a: PointForme; g?: PointForme; d?: PointForme };
export type Chemin = readonly Noeud[];

/** La constante des quarts d'ellipse en Bézier cubique. */
export const KAPPA = 0.5522847498;

/** L'ovale (le disque si la boîte est carrée), quatre nœuds, dans le sens horaire depuis le haut. */
export function ovale(): Chemin {
  const k = KAPPA / 2;
  return [
    { a: [0.5, 0], g: [0.5 - k, 0], d: [0.5 + k, 0] },
    { a: [1, 0.5], g: [1, 0.5 - k], d: [1, 0.5 + k] },
    { a: [0.5, 1], g: [0.5 + k, 1], d: [0.5 - k, 1] },
    { a: [0, 0.5], g: [0, 0.5 + k], d: [0, 0.5 - k] },
  ];
}

export type Sens = "haut" | "bas" | "gauche" | "droite";

/** Le demi-disque (demi-ellipse) qui remplit sa boîte, son côté plat vers le bas pour « haut » (un dôme), vers le haut pour « bas »… */
export function demiDisque(sens: Sens): Chemin {
  /* le dôme « haut » : de (0, 1) à (1, 1) par (0,5 ; 0), le bas fermé en ligne droite */
  const dome: Chemin = [
    { a: [0, 1], d: [0, 1 - KAPPA] },
    { a: [0.5, 0], g: [0.5 - KAPPA / 2, 0], d: [0.5 + KAPPA / 2, 0] },
    { a: [1, 1], g: [1, 1 - KAPPA] },
  ];
  const t = (p: PointForme): PointForme => sens === "haut" ? p : sens === "bas" ? [p[0], 1 - p[1]] : sens === "gauche" ? [p[1], p[0]] : [1 - p[1], p[0]];
  return transformer(dome, t);
}

/** Le losange inscrit dans sa boîte. */
export function losange(): Chemin {
  return [{ a: [0.5, 0] }, { a: [1, 0.5] }, { a: [0.5, 1] }, { a: [0, 0.5] }];
}

/** Un polygone à côtés droits, ses sommets en fractions de la boîte. */
export function polygone(points: readonly PointForme[]): Chemin {
  return points.map((a) => ({ a }));
}

/**
 * La VAGUE verticale : une bande qui ondule de haut en bas, `periodes` ondulations complètes, l'amplitude et l'épaisseur en fractions
 * de la LARGEUR de la boîte (amplitude + épaisseur = 1). Chaque demi-ondulation est une Bézier entre deux crêtes, tangentes verticales
 * aux crêtes (poignées à 0,3642 de la demi-période : l'approximation usuelle d'un sinus).
 */
export function vague(periodes: number, epaisseur: number): Chemin {
  const n = Math.max(1, Math.round(periodes)) * 2, amp = 1 - epaisseur, pas = 1 / n, k = 0.3642 * pas;
  const bord = (dx: number, descend: boolean): Noeud[] => Array.from({ length: n + 1 }, (_, i) => {
    const j = descend ? i : n - i, y = j * pas, x = dx + (j % 2 === 0 ? 0 : amp);
    const avant = descend ? -k : k, apres = descend ? k : -k;
    return { a: [x, y] as PointForme, ...(i > 0 ? { g: [x, y + avant] as PointForme } : {}), ...(i < n ? { d: [x, y + apres] as PointForme } : {}) };
  });
  return [...bord(0, true), ...bord(epaisseur, false)];
}

/** Applique une transformation aux ancres et aux poignées. */
export function transformer(c: Chemin, t: (p: PointForme) => PointForme): Chemin {
  return c.map((n) => ({ a: t(n.a), ...(n.g ? { g: t(n.g) } : {}), ...(n.d ? { d: t(n.d) } : {}) }));
}

/** Le miroir horizontal d'un chemin (x' = 1 − x), pour la page gauche et la double retournée. */
export const miroirChemin = (c: Chemin): Chemin => transformer(c, ([x, y]) => [1 - x, y]);

/** Les segments d'un chemin fermé : pour chaque nœud, la courbe vers le suivant (poignées absentes = ancres : un segment droit). */
export function segments(c: Chemin): { p0: PointForme; c1: PointForme; c2: PointForme; p1: PointForme }[] {
  return c.map((n, i) => {
    const s = c[(i + 1) % c.length];
    return { p0: n.a, c1: n.d ?? n.a, c2: s.g ?? s.a, p1: s.a };
  });
}

/** Un point d'une Bézier cubique. */
function bezier(s: { p0: PointForme; c1: PointForme; c2: PointForme; p1: PointForme }, t: number): PointForme {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * s.p0[0] + b * s.c1[0] + c * s.c2[0] + d * s.p1[0], a * s.p0[1] + b * s.c1[1] + c * s.c2[1] + d * s.p1[1]];
}

/** Le contour échantillonné (pour l'écran : `clip-path: polygon(...)`) : 12 points par courbe, l'ancre seule pour un segment droit. */
export function echantillonner(c: Chemin, parCourbe = 12): PointForme[] {
  const out: PointForme[] = [];
  for (const s of segments(c)) {
    const droit = s.c1 === s.p0 && s.c2 === s.p1;
    if (droit) { out.push(s.p0); continue; }
    for (let i = 0; i < parCourbe; i++) out.push(bezier(s, i / parCourbe));
  }
  return out;
}

/** Le `clip-path` CSS d'un chemin, en pourcentages de la boîte. */
export function clipDeChemin(c: Chemin): string {
  const pc = (v: number) => `${(Math.round(v * 10000) / 100).toString()}%`;
  return `polygon(${echantillonner(c).map(([x, y]) => `${pc(x)} ${pc(y)}`).join(", ")})`;
}

/**
 * Coupe un polygone (côtés droits) par un rectangle (Sutherland-Hodgman), tout en mm ; rend les sommets ou `null` s'il ne reste rien.
 * Sert aux bandes en diagonale : chacune est un parallélogramme coupé aux bords de sa zone.
 */
export function couperParRect(points: readonly PointForme[], r: { x: number; y: number; l: number; h: number }): PointForme[] | null {
  type Bord = { dedans: (p: PointForme) => boolean; inter: (a: PointForme, b: PointForme) => PointForme };
  const sur = (a: PointForme, b: PointForme, t: number): PointForme => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const enX = (x: number, garde: (v: number) => boolean): Bord => ({ dedans: (p) => garde(p[0]), inter: (a, b) => sur(a, b, (x - a[0]) / (b[0] - a[0])) });
  const enY = (y: number, garde: (v: number) => boolean): Bord => ({ dedans: (p) => garde(p[1]), inter: (a, b) => sur(a, b, (y - a[1]) / (b[1] - a[1])) });
  const bords: Bord[] = [enX(r.x, (v) => v >= r.x), enX(r.x + r.l, (v) => v <= r.x + r.l), enY(r.y, (v) => v >= r.y), enY(r.y + r.h, (v) => v <= r.y + r.h)];
  let pts: PointForme[] = [...points];
  for (const b of bords) {
    const entree = pts; pts = [];
    entree.forEach((p, i) => {
      const q = entree[(i + 1) % entree.length];
      if (b.dedans(p)) { pts.push(p); if (!b.dedans(q)) pts.push(b.inter(p, q)); }
      else if (b.dedans(q)) pts.push(b.inter(p, q));
    });
    if (pts.length === 0) return null;
  }
  return pts.length >= 3 ? pts : null;
}

/** Vérifie qu'un chemin est bien formé : au moins trois nœuds, chaque coordonnée finie entre −0,01 et 1,01. */
export function cheminValide(c: unknown): c is Chemin {
  if (!Array.isArray(c) || c.length < 3 || c.length > 64) return false;
  const point = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === "number" && Number.isFinite(v) && v >= -0.01 && v <= 1.01);
  return c.every((n) => typeof n === "object" && n !== null && Object.keys(n).every((k) => ["a", "g", "d"].includes(k))
    && point((n as Noeud).a) && ((n as Noeud).g === undefined || point((n as Noeud).g)) && ((n as Noeud).d === undefined || point((n as Noeud).d)));
}
