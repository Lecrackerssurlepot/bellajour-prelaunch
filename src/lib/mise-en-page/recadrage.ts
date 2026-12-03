/**
 * LE calcul de recadrage (brief §4) : une photo dans son cadre. Il est unique et
 * partagé : l'écran le lit pour dessiner, l'export IDML le lit pour écrire le
 * cadre Affinity. Deux calculs, c'est la garantie que l'un ment.
 *
 * Règle : remplissage (l'image couvre TOUT le cadre, jamais de blanc), zoom
 * borné à [1, 8] au-dessus du remplissage, décalage borné pour que le bord de
 * l'image ne rentre jamais dans le cadre. Tout en mm, sauf la photo en px.
 */

export type Recadrage = {
  /** 1 = remplissage exact ; 2 = deux fois plus serré. */
  zoom: number;
  /** Décalage du centre de l'image par rapport au centre du cadre, en mm. */
  dx: number;
  dy: number;
  /** Habillage (01/12 soir), facultatif, écrit seulement quand il existe : l'image TOURNÉE dans son cadre, par quarts de tour dans le
   *  sens horaire (1 = 90°, 2 = 180°, 3 = 270°). Les décalages se lisent sur l'image tournée, telle qu'on la voit. */
  quart?: 1 | 2 | 3;
  /** L'image RETOURNÉE de gauche à droite (miroir horizontal), appliqué AVANT le quart de tour. */
  miroir?: true;
  /** Le FLOU de l'image, en mm sur la page (écart type de la gaussienne), de `FLOU_MIN_MM` à `FLOU_MAX_MM`. L'image floutée garde
   *  `FLOU_MARGE_SIGMAS` écarts types d'image autour du cadre (`cadrer`) : le bord du flou ne se voit jamais, ni à l'écran ni à l'export. */
  flou?: number;
};

export const RECADRAGE_NEUTRE: Recadrage = { zoom: 1, dx: 0, dy: 0 };
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 8;

/**
 * Habillage (01/12 soir) : les bornes du flou, À CONFIRMER par Mathias. En mm d'écart type sur la page imprimée : 0,5 mm se devine,
 * 12 mm efface tout détail sur une double. Le pas d'écran est dans `CRANS_FLOU_MM` (editeur/habillage.ts).
 */
export const FLOU_MIN_MM = 0.5;
export const FLOU_MAX_MM = 12;
/** La marge d'image gardée autour d'un cadre flouté, en écarts types : à 3 σ, la gaussienne ne lit plus que 0,1 % hors de l'image. */
export const FLOU_MARGE_SIGMAS = 3;

/** Le flou valide d'un recadrage (mm), 0 sans flou. */
export const flouDe = (r: Pick<Recadrage, "flou">): number =>
  typeof r.flou === "number" && Number.isFinite(r.flou) && r.flou >= FLOU_MIN_MM ? Math.min(FLOU_MAX_MM, r.flou) : 0;
/** Le quart de tour valide (0 à 3). */
export const quartDe = (r: Pick<Recadrage, "quart">): 0 | 1 | 2 | 3 => (r.quart === 1 || r.quart === 2 || r.quart === 3 ? r.quart : 0);

/** Les mesures de l'image telle qu'on la VOIT (tournée d'un quart impair : largeur et hauteur échangées). */
export const dimsOrientees = (photo: { l: number; h: number }, r: Pick<Recadrage, "quart">): { l: number; h: number } =>
  quartDe(r) % 2 ? { l: photo.h, h: photo.l } : { l: photo.l, h: photo.h };

/** L'habillage d'un recadrage (quart, miroir, flou) : ce qui suit l'image quand on la déplace, la zoome ou la reporte ailleurs. */
export function habillageDe(r: Recadrage): Pick<Recadrage, "quart" | "miroir" | "flou"> {
  const q = quartDe(r), f = flouDe(r);
  return { ...(q ? { quart: q } : {}), ...(r.miroir === true ? { miroir: true as const } : {}), ...(f ? { flou: f } : {}) };
}
/** Un recadrage (zoom, décalages) avec l'habillage d'un autre : jamais une clé `undefined` (la sauvegarde la refuserait). */
export const avecHabillage = (base: { zoom: number; dx: number; dy: number }, r: Recadrage): Recadrage => ({ zoom: base.zoom, dx: base.dx, dy: base.dy, ...habillageDe(r) });

/**
 * La matrice (2 × 2, repère centré, y vers le bas) qui mène l'image DROITE à l'image VUE : le miroir d'abord, puis le quart de tour
 * horaire. [a, b, c, d] : x' = a·x + c·y, y' = b·x + d·y (l'ordre des matrices de canvas et d'IDML).
 */
export function matriceOrientation(r: Pick<Recadrage, "quart" | "miroir">): [number, number, number, number] {
  /* le miroir : x → −x */
  let m: [number, number, number, number] = r.miroir === true ? [-1, 0, 0, 1] : [1, 0, 0, 1];
  /* un quart horaire (y vers le bas) : (x, y) → (−y, x), soit R = [0, 1, −1, 0] ; M ← R · M */
  for (let k = 0; k < quartDe(r); k++) {
    const [a, b, c, d] = m;
    m = [-b, a, -d, c];
  }
  return m;
}

/**
 * Un rectangle en FRACTIONS de l'image vue (tournée, retournée) ramené en fractions de l'image DROITE : les mesures de la photo
 * (visages, zone importante, carte de chaleur) sont lues sur l'image droite ; le contrôle d'un cadre (sujet coupé, visage coupé,
 * sujet caché) les compare à ce que le cadre montre de l'image vue. Les quarts et le miroir ne font que permuter les axes.
 */
export function fractionVersPhoto(q: { x: number; y: number; l: number; h: number }, r: Pick<Recadrage, "quart" | "miroir">): { x: number; y: number; l: number; h: number } {
  if (!quartDe(r) && r.miroir !== true) return q;
  const [a, b, c, d] = matriceOrientation(r);
  /* l'inverse d'une matrice orthogonale entière est sa transposée */
  return transformerFraction(q, (x, y) => [a * x + b * y, c * x + d * y]);
}
/** L'inverse : un rectangle en fractions de l'image DROITE (une zone, un visage), en fractions de l'image vue. */
export function fractionVersVue(q: { x: number; y: number; l: number; h: number }, r: Pick<Recadrage, "quart" | "miroir">): { x: number; y: number; l: number; h: number } {
  if (!quartDe(r) && r.miroir !== true) return q;
  const [a, b, c, d] = matriceOrientation(r);
  return transformerFraction(q, (x, y) => [a * x + c * y, b * x + d * y]);
}
function transformerFraction(q: { x: number; y: number; l: number; h: number }, f: (x: number, y: number) => [number, number]): { x: number; y: number; l: number; h: number } {
  const [x1, y1] = f(q.x - 0.5, q.y - 0.5);
  const [x2, y2] = f(q.x + q.l - 0.5, q.y + q.h - 0.5);
  return { x: Math.min(x1, x2) + 0.5, y: Math.min(y1, y2) + 0.5, l: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

export type Cadrage = {
  zoom: number;
  dx: number;
  dy: number;
  /** mm par pixel de la photo une fois posée. */
  echelle: number;
  /** Coin haut gauche de l'image, relatif au coin haut gauche du cadre (mm, ≤ 0). */
  x: number;
  y: number;
  /** Taille de l'image posée (mm, ≥ celle du cadre). */
  l: number;
  h: number;
};

const borne = (v: number, min: number, max: number): number => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : 0);
/** Une mesure absurde (0, négative, NaN) vaut 1 : on ne divise jamais par zéro. */
const sur = (v: number): number => (Number.isFinite(v) && v > 0 ? v : 1);

export function cadrer(photoPx: { l: number; h: number }, cadreMm: { l: number; h: number }, r: Recadrage): Cadrage {
  /* habillage : l'image tournée d'un quart impair échange ses côtés ; sans quart ni flou, le calcul d'avant au bit près */
  const vue = dimsOrientees(photoPx, r);
  const pl = sur(vue.l);
  const ph = sur(vue.h);
  const cl = sur(cadreMm.l);
  const ch = sur(cadreMm.h);
  /* le flou garde FLOU_MARGE_SIGMAS écarts types d'image autour du cadre : on couvre le cadre ÉLARGI de cette marge */
  const marge = FLOU_MARGE_SIGMAS * flouDe(r);
  const zoom = Number.isFinite(r.zoom) ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, r.zoom)) : ZOOM_MIN;
  const echelle = (marge ? Math.max((cl + 2 * marge) / pl, (ch + 2 * marge) / ph) : Math.max(cl / pl, ch / ph)) * zoom;
  /* Le max() garantit l'inégalité exacte malgré l'arrondi flottant : l ≥ cl, h ≥ ch. */
  const l = Math.max(pl * echelle, cl + 2 * marge);
  const h = Math.max(ph * echelle, ch + 2 * marge);
  const mx = (l - cl) / 2 - marge;
  const my = (h - ch) / 2 - marge;
  const dx = borne(r.dx, -mx, mx);
  const dy = borne(r.dy, -my, my);
  return { zoom, dx, dy, echelle, x: (cl - l) / 2 + dx, y: (ch - h) / 2 + dy, l, h };
}

/** Déplacer l'image de (ddx, ddy) mm : le résultat est borné. L'habillage (quart, miroir, flou) suit. */
export function deplacer(r: Recadrage, ddxMm: number, ddyMm: number, photoPx: { l: number; h: number }, cadreMm: { l: number; h: number }): Recadrage {
  const c = cadrer(photoPx, cadreMm, { ...r, dx: r.dx + (Number.isFinite(ddxMm) ? ddxMm : 0), dy: r.dy + (Number.isFinite(ddyMm) ? ddyMm : 0) });
  return avecHabillage(c, r);
}

/** Changer le zoom : le décalage est reborné (dézoomer peut le rendre trop grand). L'habillage suit. */
export function zoomer(r: Recadrage, zoom: number, photoPx: { l: number; h: number }, cadreMm: { l: number; h: number }): Recadrage {
  const c = cadrer(photoPx, cadreMm, { ...r, zoom });
  return avecHabillage(c, r);
}

/**
 * Lot 2 (B2, R-20 à R-23) : le recadrage de départ quand on connaît la ZONE importante de la photo (fractions de l'image).
 * Même remplissage (zoom 1), mais l'image glisse pour que le centre de la zone soit au centre du cadre, borné comme
 * toujours : jamais de blanc. Sans zone, le neutre (centré). Sert à la pose ; l'atelier reste libre de déplacer ensuite.
 */
export function recadrageParContenu(photoPx: { l: number; h: number }, cadreMm: { l: number; h: number }, zone: { x: number; y: number; l: number; h: number } | null | undefined): Recadrage {
  if (!zone || ![zone.x, zone.y, zone.l, zone.h].every(Number.isFinite)) return { ...RECADRAGE_NEUTRE };
  const c = cadrer(photoPx, cadreMm, RECADRAGE_NEUTRE);
  /* le centre de la zone, en mm dans l'image posée ; le décalage qui l'amène au centre du cadre */
  const zx = (zone.x + zone.l / 2) * c.l, zy = (zone.y + zone.h / 2) * c.h;
  const dx = c.l / 2 - zx, dy = c.h / 2 - zy;
  const b = cadrer(photoPx, cadreMm, { zoom: 1, dx, dy });
  return { zoom: 1, dx: Math.round(b.dx * 100) / 100, dy: Math.round(b.dy * 100) / 100 };
}
