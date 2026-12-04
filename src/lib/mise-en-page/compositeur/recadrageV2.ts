/**
 * LE RECADRAGE v2.1 (18/11, retour de Mathias : « les découpages et rognages font partie du boulot aussi, c'est pour cela qu'il est
 * important d'avoir la heat map pour définir ce qu'on peut potentiellement enlever / mettre en avant », M-29).
 *
 * Ce qui compte, c'est CE QU'ON COUPE, pas COMBIEN. Un recadrage est permis, quelle que soit la surface retirée, tant que :
 *   1. la ZONE IMPORTANTE reste entière, avec une marge d'air (N-55) ;
 *   2. la définition restante suffit pour la taille du cadre (N-56, la règle de la pose P2-04 qui reste) ;
 *   3. aucun visage ni corps n'est coupé (P3-00, DA-3, qui restent).
 * La zone importante se LIT dans la carte de chaleur (16 × 16, `editeur/saillance.ts`) : la plus petite bande de colonnes et de lignes
 * qui porte la part voulue de la chaleur (réglage par mode), réunie aux visages et aux corps, avec de l'air du côté où la personne regarde.
 * « Tout le cadre compte » (N-57) : quand la chaleur est étalée sur toute la largeur (panorama, horizon, groupe étalé), la zone reste large.
 * Mettre en avant (N-58) : quand le sujet tient peu de place, resserrer sur lui est une PROPOSITION (jamais en mode prudent).
 * Module pur.
 */

import type { Boite4, Ph } from "./selection";

export const MODES_RECADRAGE = ["aucun", "prudent", "normal", "franc"] as const;
export type ModeRecadrage = (typeof MODES_RECADRAGE)[number];

type Seuil = { valeur: number; regle: string; raison: string };
const s = (valeur: number, regle: string, raison: string): Seuil => ({ valeur, regle, raison });

/** Les réglages du recadrage, par mode (les valeurs de départ, RD : à régler à l'œil sur la planche « Ce qu'on a rogné »). */
export const REGLES_RECADRAGE: Readonly<Record<Exclude<ModeRecadrage, "aucun">, { chaleur: Seuil; air: Seuil; airRegard: Seuil; zoomMax: Seuil; sujetPetit: Seuil }>> = {
  prudent: {
    chaleur: s(0.85, "N-55", "la zone garde 85 % de la chaleur au-dessus de la médiane de la photo"),
    air: s(0.08, "N-55", "8 % d'air autour de la zone (en part de la photo)"),
    airRegard: s(0.12, "N-55", "12 % d'air de plus du côté où la personne regarde"),
    zoomMax: s(1, "N-58", "prudent : jamais de resserrement"),
    sujetPetit: s(0, "N-58", "prudent : jamais de resserrement"),
  },
  normal: {
    chaleur: s(0.75, "N-55", "la zone garde 75 % de la chaleur au-dessus de la médiane"),
    air: s(0.05, "N-55", "5 % d'air autour de la zone"),
    airRegard: s(0.1, "N-55", "10 % d'air de plus du côté du regard"),
    zoomMax: s(1.25, "N-58", "un resserrement modeste quand le sujet est petit"),
    sujetPetit: s(0.12, "N-58", "un sujet sous 12 % de la surface est petit"),
  },
  franc: {
    chaleur: s(0.65, "N-55", "la zone garde 65 % de la chaleur au-dessus de la médiane"),
    air: s(0.03, "N-55", "3 % d'air autour de la zone"),
    airRegard: s(0.08, "N-55", "8 % d'air de plus du côté du regard"),
    zoomMax: s(1.6, "N-58", "un resserrement franc sur un sujet petit"),
    sujetPetit: s(0.2, "N-58", "un sujet sous 20 % de la surface est petit"),
  },
};
/** N-57 : la chaleur occupe au moins 85 % de la largeur (ou des visages s'étalent sur 60 %) : tout le cadre compte. */
export const TOUT_LE_CADRE_LARGEUR = 0.85;
export const TOUT_LE_CADRE_VISAGES = 0.6;
/** N-57 : la fenêtre de chaleur fait au moins 95 % de la largeur qu'aurait une chaleur uniforme : la chaleur est étalée. */
export const TOUT_LE_CADRE_ETALEMENT = 0.95;
/** N-57 : une photo dont tout le cadre compte garde toute sa largeur (sa zone importante est la largeur entière) ; le contrôle tolère 10 %. */
/** Le cadre le moins large qu'une très large doit pouvoir prendre pour être « recadrable » (une demi-page en hauteur : 190 × 130 mm). */
export const RECADRABLE_RAPPORT = 1.45;

/** La plus petite fenêtre [a, b) de cases consécutives qui porte la part `p` de la masse (déterministe : la plus à gauche à égalité). */
function fenetre(masse: number[], p: number): [number, number] {
  const tot = masse.reduce((a, b) => a + b, 0);
  if (tot <= 0) return [0, masse.length];
  let best: [number, number] = [0, masse.length];
  for (let a = 0; a < masse.length; a++) {
    let acc = 0;
    for (let b = a; b < masse.length; b++) {
      acc += masse[b];
      if (acc >= p * tot - 1e-9) { if (b + 1 - a < best[1] - best[0]) best = [a, b + 1]; break; }
    }
  }
  return best;
}

/** `zone` : avec son air (ce que le cadre doit contenir) ; `coeur` : sans l'air (ce qu'un recadrage ne doit jamais entamer). */
export type ZoneV2 = {
  zone: Boite4; coeur?: Boite4; toutLeCadre: boolean; regard: "gauche" | "droite" | null; source: string;
  /** M-31 : la fenêtre de chaleur (avant l'air) touche-t-elle ce bord de la photo ? (une personne peut y être, coupée par un rognage) */
  touche?: Cotes;
};
export type Cotes = { gauche: boolean; droite: boolean; haut: boolean; bas: boolean };

const union = (a: Boite4, b: Boite4): Boite4 => {
  const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), x1 = Math.max(a[0] + a[2], b[0] + b[2]), y1 = Math.max(a[1] + a[3], b[1] + b[3]);
  return [x0, y0, x1 - x0, y1 - y0];
};
const r4 = (v: number) => Math.round(v * 10000) / 10000;

/** La zone importante v2.1 d'une photo : chaleur + visages + corps + air (et l'air du regard). */
export function zoneV2(x: Ph, chaleur: string | null | undefined, mode: Exclude<ModeRecadrage, "aucun">, garder: readonly Boite4[] | null = null): ZoneV2 {
  const R = REGLES_RECADRAGE[mode];
  let z: Boite4 | null = null;
  let source = "zone de l'éditeur";
  let etalee = false;
  let touche: Cotes = { gauche: false, droite: false, haut: false, bas: false };
  if (garder?.length) {
    /* CG-102 (réglage `coupesSures`, R-C1) : la zone à ne pas couper = l'union des boîtes « principal » lues (et, plus bas, les visages et
       les corps) ; la chaleur ne fait plus la zone */
    z = garder.slice(1).reduce((a, b) => union(a, b), [...garder[0]] as Boite4);
    touche = { gauche: z[0] <= 0.01, droite: z[0] + z[2] >= 0.99, haut: z[1] <= 0.01, bas: z[1] + z[3] >= 0.99 };
    source = `boîtes à garder de la lecture (${garder.length})`;
  } else if (chaleur && /^[0-9]{256}$/.test(chaleur)) {
    /* la chaleur AU-DESSUS de la médiane de la photo : le fond uniforme (ciel, mer) ne vote pas pour rester */
    const brut = [...chaleur].map(Number);
    const med = [...brut].sort((a, b) => a - b)[128];
    const v = brut.map((c) => Math.max(0, c - med));
    const col = Array.from({ length: 16 }, (_, c) => v.filter((_, i) => i % 16 === c).reduce((a, b) => a + b, 0));
    const lig = Array.from({ length: 16 }, (_, r) => v.slice(r * 16, r * 16 + 16).reduce((a, b) => a + b, 0));
    if (v.some((c) => c > 0)) {
      const [c0, c1] = fenetre(col, R.chaleur.valeur), [l0, l1] = fenetre(lig, R.chaleur.valeur);
      /* N-57 : une chaleur aussi ÉTALÉE en largeur qu'une chaleur uniforme (la fenêtre vaut la part demandée) : l'horizon fait la photo */
      etalee = (c1 - c0) / 16 >= TOUT_LE_CADRE_ETALEMENT * R.chaleur.valeur;
      z = [c0 / 16, l0 / 16, (c1 - c0) / 16, (l1 - l0) / 16];
      touche = { gauche: c0 === 0, droite: c1 === 16, haut: l0 === 0, bas: l1 === 16 };
      source = `carte de chaleur (${Math.round(R.chaleur.valeur * 100)} % de la chaleur)`;
    } else {
      /* une chaleur uniforme ne désigne rien : la zone de l'éditeur, sinon le centre ; pour une très large, tout le cadre compte */
      z = x.zone ? ([...x.zone] as Boite4) : x.r >= 1.6 ? [0, 0, 1, 1] : [0.2, 0.2, 0.6, 0.6];
      source = "chaleur uniforme : zone de l'éditeur";
    }
  } else if (x.zone) z = [...x.zone] as Boite4;
  else z = [0, 0, 1, 1];
  for (const f of x.visages) z = union(z, f);
  for (const c of x.corps) z = union(z, c);
  const visL = x.visages.length >= 2 ? Math.max(...x.visages.map((f) => f[0] + f[2])) - Math.min(...x.visages.map((f) => f[0])) : 0;
  /* N-57 : « tout le cadre compte » ne vaut que pour une photo très large (panorama, horizon, groupe étalé) : une verticale se rogne en hauteur */
  const toutLeCadre = x.r >= 1.6 && (z[2] >= TOUT_LE_CADRE_LARGEUR || etalee || visL >= TOUT_LE_CADRE_VISAGES);
  const regard = x.v2?.ia?.regardVers === "gauche" || x.v2?.ia?.regardVers === "droite" ? x.v2.ia.regardVers : null;
  /* l'air : partout, et davantage du côté où la personne regarde (« on laisse de l'air devant le regard ») */
  const a = R.air.valeur, ar = regard ? R.airRegard.valeur : 0;
  let x0 = z[0] - a - (regard === "gauche" ? ar : 0), x1 = z[0] + z[2] + a + (regard === "droite" ? ar : 0);
  let y0 = z[1] - a, y1 = z[1] + z[3] + a;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1);
  /* CG-123 (04/12) : le cœur s'arrête aux bords de la photo. Un visage lu qui DÉBORDE l'image (boîte au-delà de 1) l'étirait hors cadre :
     aucune coupe ne peut montrer ce qui n'existe pas, et le contrôle comptait ce morceau comme « perdu » (34 % d'un selfie de groupe posé
     en pleine page, faute M-29 que rien ne pouvait éviter) */
  const cx0 = Math.max(0, z[0]), cy0 = Math.max(0, z[1]), cx1 = Math.min(1, z[0] + z[2]), cy1 = Math.min(1, z[1] + z[3]);
  const coeur: Boite4 = toutLeCadre ? [0, r4(cy0), 1, r4(Math.max(0, cy1 - cy0))] : [r4(cx0), r4(cy0), r4(Math.max(0, cx1 - cx0)), r4(Math.max(0, cy1 - cy0))];
  return { zone: toutLeCadre ? [0, r4(y0), 1, r4(y1 - y0)] : [r4(x0), r4(y0), r4(x1 - x0), r4(y1 - y0)], coeur, toutLeCadre, regard, source, touche };
}

/**
 * M-31 (18/11, Mathias : « TU ne coupes jamais une personne ! ») : les CÔTÉS d'une photo qu'aucun recadrage n'entame (N-60).
 * La zone à protéger porte déjà tous les visages ET corps détectés (`zoneV2`) ; mais un détecteur rate les personnes au bord, de profil, de
 * dos ou petites. Dans le doute, on ne coupe pas :
 *  - la lecture IA compte PLUS de personnes que le détecteur n'a trouvé de visages (ou des personnes et aucun visage) : la photo n'est plus
 *    rognée en LARGEUR, ni en hauteur du côté où la chaleur touche le bord (le côté que les visages trouvés ne couvrent pas) ;
 *  - sans lecture du nombre de personnes : chaque côté où la carte de chaleur touche le bord est protégé.
 * Rend null quand rien n'est à protéger de plus que les visages et corps détectés.
 */
export function cotesProteges(x: Ph, z: ZoneV2): (Cotes & { raison: string }) | null {
  const ia = x.v2?.ia ?? null;
  const lu = !!ia && (typeof ia.personnesNombre === "number" || (ia.personnes !== null && ia.personnes !== undefined));
  const t = z.touche ?? { gauche: false, droite: false, haut: false, bas: false };
  const nVis = x.visages.length;
  if (lu && x.nbPers > nVis) {
    const s = (n: number) => (n > 1 ? "s" : "");
    return {
      gauche: true, droite: true, haut: t.haut, bas: t.bas,
      raison: nVis ? `${x.nbPers} personnes lues, ${nVis} visage${s(nVis)} trouvé${s(nVis)} : jamais rognée en largeur` : `${x.nbPers} personne${s(x.nbPers)} lue${s(x.nbPers)}, aucun visage trouvé : jamais rognée en largeur`,
    };
  }
  if (!lu && (t.gauche || t.droite || t.haut || t.bas)) {
    const c = (["gauche", "droite", "haut", "bas"] as const).filter((k) => t[k]);
    return { ...t, raison: `sans lecture des personnes, la chaleur touche le bord (${c.join(", ")}) : ce côté n'est pas rogné` };
  }
  return null;
}
/** M-31 : la part d'un côté protégé qu'un recadrage peut quand même retirer (l'arrondi d'un gabarit, pas un rognage). */
export const PROTEGE_TOLERANCE = 0.02;

/** La zone (fractions) tient-elle dans un recadrage au rapport `rapport` (largeur / hauteur du cadre) de la photo `px` ? */
export function zoneTient(zone: Boite4, px: { l: number; h: number }, rapport: number): boolean {
  const zw = zone[2] * px.l, zh = zone[3] * px.h;
  const w = Math.max(zw, zh * rapport), h = w / rapport;
  return w <= px.l + 1e-6 && h <= px.h + 1e-6;
}

/** La part de la photo retirée par un recadrage au rapport `rapport` (au remplissage, zoom 1). */
export const partRetiree = (px: { l: number; h: number }, rapport: number): number => {
  const r = px.l / px.h;
  return r > rapport ? 1 - rapport / r : 1 - r / rapport;
};

/** N-55 : une très large est « recadrable » quand sa zone tient dans un cadre de demi-page (rapport 1,45) et que tout le cadre ne compte pas. */
export const recadrable = (x: Ph, z: ZoneV2): boolean => {
  const p = cotesProteges(x, z);
  /* M-31 : une très large dont la largeur est protégée (des personnes peut-être au bord) ne se recadre pas */
  return x.r >= 1.6 && !z.toutLeCadre && !(p && (p.gauche || p.droite)) && zoneTient(z.zone, { l: x.l, h: x.h }, RECADRABLE_RAPPORT);
};

/** N-58 : le zoom qui met le sujet en avant (1 = aucun), borné par le mode et la définition (200 ppp au cadre). */
export function zoomMiseEnAvant(z: ZoneV2, px: { l: number; h: number }, cadre: { l: number; h: number }, mode: Exclude<ModeRecadrage, "aucun">): number {
  const R = REGLES_RECADRAGE[mode];
  if (z.toutLeCadre || R.zoomMax.valeur <= 1 || z.zone[2] * z.zone[3] >= R.sujetPetit.valeur) return 1;
  const ech = Math.max(cadre.l / px.l, cadre.h / px.h);
  /* la part du cadre que la zone occupe au remplissage (zoom 1), dans chaque sens ; on vise 60 % dans le sens le plus plein */
  const fl = cadre.l / (px.l * ech), fh = cadre.h / (px.h * ech);
  const part = Math.max(z.zone[2] / fl, z.zone[3] / fh);
  const vise = 0.6 / Math.max(1e-6, part);
  const zoomDpi = 25.4 / (ech * 200);   // au-delà, moins de 200 ppp
  return Math.round(Math.max(1, Math.min(R.zoomMax.valeur, vise, zoomDpi)) * 100) / 100;
}

/* ─────────────────────────── CG-28 (02/12) : le sujet reste entier ─────────────────────────── */
/*
 * Retour de Mathias sur le banc A/B (02/12) : « une découpe mal respectée […] on ne le voit pas entièrement », « la photo est mal ajustée et
 * ça coupe le bâtiment, ce qui n'est pas acceptable ». La cause prouvée au banc (`scripts/banc-recadrage.ts`) : la zone importante vient de
 * la carte de chaleur, où le fond uniforme (ciel, mur, eau calme) ne vote pas ; elle tombe donc BAS et sur la texture (piquants, reflets),
 * et le recadrage qui la CENTRE retire le haut de la photo : têtes, sommets, ligne d'horizon. Et rien ne bornait ce qu'on retire quand
 * aucun visage ne dit où est le sujet. Quand le cadre ne peut pas contenir le sujet, dans l'ordre : (a) recadrer autrement, (b) déformer
 * le cadre dans ses bornes, (c) échanger avec un autre cadre de la double, (d) changer de gabarit.
 * Seconde passe (02/12) : (b) ne RÉTRÉCIT jamais un cadre (le blanc qu'il laissait était pire que la coupe) : il grandit dans le blanc, ou
 * prend sur le voisin de sa rangée (ou de sa colonne), gouttière constante, le bloc gardant ses bords ; (d) ne prend jamais une forme qui
 * imprime moins (`COUVERTURE_CEDEE_MAX`) ; une photo dont la zone lue tient déjà entière (hors du bas) n'est pas touchée.
 */

/** CG-28 : sans visage qui dise où est le sujet, un recadrage ne retire pas plus de cette part d'une photo de format courant (à faire
 *  valider par Mathias). Un tiers et un peu plus : une 3:2 dans un carré (33 %), la coupe la plus fréquente des gabarits, reste permise. */
export const RETRAIT_MAX_SANS_SUJET = 0.34;
/** CG-28 : la même borne pour une photo TRÈS LARGE ou TRÈS HAUTE (`FORMAT_TRES_LARGE`, le format 20:9 des téléphones) : elle porte un
 *  horizon, une ligne de ville ou un sujet en pied. Au banc du 02/12, toutes celles que Mathias a dites coupées perdaient 29 % ou plus
 *  (29, 30, 31, 37, 62, 70 %) ; 25 % les arrête toutes. À faire valider. */
export const RETRAIT_MAX_TRES_LARGE = 0.25;
/** CG-28 : à partir de ce rapport (ou sous son inverse), une photo est très large (ou très haute) : le seuil de N-57 (« tout le cadre compte »). */
export const FORMAT_TRES_LARGE = 1.6;
/** CG-28 : la borne de retrait sans sujet connu qui vaut pour cette photo. */
export const retraitMaxSansSujet = (px: { l: number; h: number }): number => {
  const r = px.l / Math.max(1, px.h);
  return r >= FORMAT_TRES_LARGE || r <= 1 / FORMAT_TRES_LARGE ? RETRAIT_MAX_TRES_LARGE : RETRAIT_MAX_SANS_SUJET;
};
/** CG-28 : la part de la zone LUE par l'éditeur (visages + saillance) qu'un recadrage peut retirer par le haut, la gauche ou la droite
 *  avant d'entamer le sujet (le bas, souvent le sol, ne compte pas). Au banc du 02/12 : le phare (zone lue entière hors du bas) n'est plus
 *  touché, l'otarie, l'homme sur le rocher, le pont et l'échidné le sont. À faire valider. */
export const LUE_ENTAMEE_TOLERANCE = 0.08;
/** CG-28 (a) : la part de la coupe verticale prise en HAUT de la photo (le reste en bas), tant que la zone importante reste entière.
 *  Le haut porte les têtes, les sommets et l'horizon ; le bas, le sol. Choix à faire valider (0 = tout en bas, 0,5 = centré). */
export const PART_DU_HAUT = 0.2;
/** CG-28 (b) : un côté du cadre grandit d'au plus cette part, dans la place libre de sa page (marges du gabarit, gouttière, jamais sur un
 *  autre cadre ni un texte). Choix à faire valider. */
export const CADRE_CROISSANCE_MAX = 0.5;
/** CG-28 (b) : un voisin de la même rangée (ou colonne) cède au plus cette part de son côté au cadre qui grandit, et seulement si sa propre
 *  photo n'y perd rien de plus que sa borne. Choix à faire valider. */
export const VOISIN_CEDE_MAX = 0.4;
/** CG-28 : au choix de la forme, un recadrage aveugle que (b) répare compte pour ce QUART de faute dure : il départage deux formes, il ne
 *  fait jamais quitter un gabarit pour un autre plus fautif (Mathias : « garder le gabarit, le même modèle, mais que la photo soit plus
 *  grande »). Sans réparation possible, il compte une faute entière (on change de forme, d). */
export const POIDS_AVEUGLE_REPARABLE = 0.25;
/** CG-28 (d) : au choix, un recadrage SERRÉ (sans faute) que le cadre déformé ne répare pas pèse ce dixième d'un aveugle : il départage
 *  deux formes (le pont du 24-A entier dans une autre forme), toujours sous `COUVERTURE_CEDEE_MAX`. À faire valider. */
export const POIDS_SERRE = 0.1;
/** CG-28 (d) : une forme qui garde un sujet de plus ne passe devant que si chacune de ses pages s'imprime au moins autant que dans l'autre,
 *  à cette part près (Mathias, cinq fois : « utiliser plus d'espace », « espace perdu »). Au banc : le pont du 24-A entier coûte 3 points
 *  de page (65 → 62 %), gardé ; la page de l'otarie entière en coûtait 32 (79 → 47 %), refusée. À faire valider. */
export const COUVERTURE_CEDEE_MAX = 0.05;
/** CG-28 (b) : l'écart gardé entre un cadre qui grandit et ses voisins : la gouttière de la grille (`GRILLE.gouttiere`, 5 mm). */
export const CADRE_GOUTTIERE_MM = 5;
/** CG-28 (02/12, 24-A) : la boîte d'un visage s'arrête aux sourcils ; le crâne et les cheveux montent au-dessus. En v2.1, la boîte
 *  protégée est agrandie de cette part de sa hauteur vers le haut (jamais jusqu'au bord de l'image), en plus de l'air de P-14 (`AIR_TETE`).
 *  Au banc : 0,3 rend le front de l'homme à table (coupé au front avant, à la racine des cheveux après) ; 0,6 rendait la tête entière mais
 *  faisait choisir ailleurs une page presque vide (M-07). À faire valider. */
export const VISAGE_CRANE = 0.3;

type Rect = { x: number; y: number; l: number; h: number };

/** CG-28 (24-A) : la boîte d'un visage avec son crâne : `VISAGE_CRANE` de sa hauteur en plus vers le haut, arrêtée juste avant le bord de
 *  l'image (un visage « au bord » se lit autrement, P-14 ter). Un visage qui touche déjà le bord reste tel quel. */
export const visageAvecCrane = <T extends Rect>(v: T): T => {
  if (v.y <= 0.011) return v;
  const y = Math.max(0.011, v.y - VISAGE_CRANE * v.h);
  return { ...v, y, h: v.h + (v.y - y) };
};

/** CG-28 : le sujet d'une photo est-il CONNU par une donnée sûre ? Seuls des visages trouvés, sans personne lue en plus, le disent ; la
 *  carte de chaleur ne suffit pas (elle a désigné des reflets, des piquants, une jetée au banc). */
export const sujetConnu = (visages: number, proteges: unknown): boolean => visages > 0 && !proteges;

/** CG-28 : la part de la zone lue qu'une fenêtre (fractions de la photo) retire par le HAUT, la GAUCHE ou la DROITE (la plus grande des
 *  trois) ; le bas ne compte pas. */
export function zoneLueEntamee(win: Rect, lue: Rect): number {
  const haut = Math.max(0, win.y - lue.y) / Math.max(1e-9, lue.h);
  const gauche = Math.max(0, win.x - lue.x) / Math.max(1e-9, lue.l);
  const droite = Math.max(0, lue.x + lue.l - (win.x + win.l)) / Math.max(1e-9, lue.l);
  return Math.min(1, Math.max(haut, gauche, droite));
}

/** CG-28 : au-delà de quelle part retirée un recadrage au sujet inconnu est une FAUTE : `RETRAIT_MAX_SANS_SUJET` pour toute photo, la
 *  borne plus stricte des très larges (`retraitMaxSansSujet`) seulement quand tout le cadre compte (N-57). Seconde passe : à 25 %, chaque
 *  très large posée en 3:2 (30 %) devenait fautive sans qu'aucune donnée dise qu'un sujet y était coupé. */
export const seuilFauteSansSujet = (px: { l: number; h: number }, toutLeCadre: boolean): number =>
  toutLeCadre ? retraitMaxSansSujet(px) : RETRAIT_MAX_SANS_SUJET;

type JugeRecadrage = { px: { l: number; h: number }; part: number; win: Rect; lue: Rect | null; toutLeCadre: boolean; connu: boolean };
/** Le sujet est-il touché ? La zone lue entamée hors du bas, ou une photo où tout le cadre compte. Sans zone lue, on ne sait pas : oui. */
const sujetTouche = (o: JugeRecadrage) => o.toutLeCadre || !o.lue || zoneLueEntamee(o.win, o.lue) > LUE_ENTAMEE_TOLERANCE + 1e-9;

/** CG-28 : ce recadrage est-il AVEUGLE (une faute) ? Sujet inconnu, plus que `seuilFauteSansSujet` retiré, ET le sujet touché. */
export function estAveugle(o: JugeRecadrage): boolean {
  return !o.connu && o.part > seuilFauteSansSujet(o.px, o.toutLeCadre) + 1e-9 && sujetTouche(o);
}

/** CG-28 (b) : ce recadrage est-il SERRÉ (sans faute) ? Sujet inconnu, plus que `retraitMaxSansSujet` retiré, le sujet touché : le cadre
 *  grandit dans le blanc (ou sur la place d'un voisin) s'il le peut, sans que la forme en soit jugée autrement (le pont du 24-A). */
export function estSerre(o: JugeRecadrage): boolean {
  return !o.connu && o.part > retraitMaxSansSujet(o.px) + 1e-9 && sujetTouche(o);
}

/** CG-28 : un cadre au rapport `rapport` retire-t-il trop de la photo (au remplissage) quand son sujet n'est pas connu ? (borne seule) */
export const recadrageAveugle = (px: { l: number; h: number }, rapport: number, connu: boolean): boolean =>
  !connu && partRetiree(px, rapport) > retraitMaxSansSujet(px) + 1e-9;

/**
 * CG-28 (a) : le recadrage de départ, zoom 1, quand le recadrage centré entame la zone lue. En LARGEUR, la zone importante (`zone`, avec
 * son air) reste entière et, dans ce qu'elle permet, la fenêtre garde le plus de la zone lue (`lue`). En HAUTEUR, la coupe se prend surtout
 * en bas (`PART_DU_HAUT` en haut), jamais au point d'entamer `zone` prolongée VERS LE HAUT jusqu'à la zone lue (le haut du sujet que la
 * chaleur a oublié). Une zone plus haute que la fenêtre : la coupe s'y partage de la même façon. Rend les décalages en mm (repère de `cadrer`).
 */
export function recadrageSujetLu(px: { l: number; h: number }, cadre: { l: number; h: number }, zone: Rect | null, lue: Rect | null = null): { zoom: 1; dx: number; dy: number } {
  const ech = Math.max(cadre.l / Math.max(1, px.l), cadre.h / Math.max(1, px.h));
  const L = px.l * ech, H = px.h * ech;
  const mx = (L - cadre.l) / 2, my = (H - cadre.h) / 2;
  const borne = (v: number, m: number) => Math.min(m, Math.max(-m, v));
  const r2 = (v: number) => Math.round(v * 100) / 100;
  let dx = 0;
  if (mx > 1e-6) {
    const w = cadre.l / L, retire = 1 - w;
    let x0 = zone ? zone.x + zone.l / 2 - w / 2 : retire / 2;
    if (zone) {
      const lo = Math.max(0, zone.x + zone.l - w), hi = Math.min(zone.x, retire);
      if (lo <= hi + 1e-9) {
        if (lue) {
          /* les positions qui perdent le moins de la zone lue : [lue.x + lue.l − w, lue.x] (ou l'inverse si elle est plus large que la fenêtre) */
          const a = Math.min(lue.x, lue.x + lue.l - w), b = Math.max(lue.x, lue.x + lue.l - w);
          x0 = Math.min(Math.max(x0, a), b);
        }
        x0 = Math.min(Math.max(x0, lo), hi);
      }
    }
    x0 = Math.min(retire, Math.max(0, x0));
    dx = borne(mx - x0 * L, mx);
  }
  let dy = 0;
  if (my > 1e-6) {
    const fenetre = cadre.h / H, retire = 1 - fenetre;
    let y0 = PART_DU_HAUT * retire;
    const zh = zone && lue ? { y: Math.min(zone.y, lue.y), h: zone.y + zone.h - Math.min(zone.y, lue.y) } : zone ?? lue;
    if (zh) {
      const lo = Math.max(0, zh.y + zh.h - fenetre), hi = Math.min(zh.y, retire);
      /* une zone plus haute que la fenêtre : la coupe se partage de la même façon DANS la zone (surtout en bas) */
      y0 = lo <= hi + 1e-9 ? Math.min(Math.max(y0, lo), hi) : zh.y + PART_DU_HAUT * (zh.h - fenetre);
    }
    y0 = Math.min(retire, Math.max(0, y0));
    /* le coin haut de l'image est à −y0·H du haut du cadre ; centrée, il serait à −my */
    dy = borne(my - y0 * H, my);
  }
  return { zoom: 1, dx: r2(dx), dy: r2(dy) };
}
/** L'ancien nom (première passe du 02/12) : la zone seule, la zone lue en hauteur. */
export const recadrageGardeLeHaut = (px: { l: number; h: number }, cadre: { l: number; h: number }, zone: Rect | null, zoneHauteur: { y: number; h: number } | null = zone): { zoom: 1; dx: number; dy: number } =>
  recadrageSujetLu(px, cadre, zone, zoneHauteur && zone ? { x: zone.x, l: zone.l, y: zoneHauteur.y, h: zoneHauteur.h } : zoneHauteur ? { x: 0, l: 1, ...zoneHauteur } : null);

/** CG-28 (b) : un voisin qui peut céder de sa place : son cadre (repère planche), sa photo, et ce que sa photo peut perdre au plus. */
export type VoisinCadre = { rect: Rect; px: { l: number; h: number }; retraitMax: number };

/**
 * CG-28 (b) : le cadre DÉFORMÉ qui garde la forme de la double et rapproche le cadre du format de la photo, SANS jamais le rétrécir.
 * D'abord il GRANDIT dans le sens qui manque, dans la place libre (`limite` : la page moins ses marges ; `obstacles` : les autres cadres et
 * les textes, à une gouttière près ; au plus `CADRE_CROISSANCE_MAX` du côté). Puis, s'il retire encore trop, le VOISIN de la même rangée
 * (ou colonne : mêmes bords à 1 mm, à une gouttière) lui cède sa place en déplaçant leur bord commun, au plus `VOISIN_CEDE_MAX` de son côté
 * et sans que sa photo perde plus que sa borne : le bloc garde ses bords, la gouttière reste. Null : rien de cela ne suffit.
 */
export function cadreSouple(F: Rect, px: { l: number; h: number }, obstacles: readonly Rect[], limite: Rect, voisins: readonly VoisinCadre[] = []):
  { rect: Rect; grandi: number; retreci: 0; voisins: { index: number; rect: Rect }[] } | null {
  const rp = px.l / px.h, rf = F.l / F.h;
  const max = retraitMaxSansSujet(px);
  const G = CADRE_GOUTTIERE_MM;
  const x0 = Math.min(limite.x, F.x), y0 = Math.min(limite.y, F.y);
  const lim: Rect = { x: x0, y: y0, l: Math.max(limite.x + limite.l, F.x + F.l) - x0, h: Math.max(limite.y + limite.h, F.y + F.h) - y0 };
  const libre = (r: Rect) => r.x >= lim.x - 1e-6 && r.y >= lim.y - 1e-6 && r.x + r.l <= lim.x + lim.l + 1e-6 && r.y + r.h <= lim.y + lim.h + 1e-6
    && obstacles.every((o) => r.x + r.l <= o.x - G + 1e-6 || o.x + o.l <= r.x - G + 1e-6 || r.y + r.h <= o.y - G + 1e-6 || o.y + o.h <= r.y - G + 1e-6);
  const place = (fait: (d: number) => Rect, m: number): number => {
    let d = 0;
    while (d + 0.5 <= m + 1e-9 && libre(fait(d + 0.5))) d += 0.5;
    return d;
  };
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const tient = (q: Rect) => partRetiree(px, q.l / q.h) <= max + 1e-9;
  let r: Rect = { ...F };
  const large = rp > rf;
  /* 1. grandir dans le blanc */
  if (libre(F)) {
    if (large) {
      const voulu = Math.min(F.h * rp - F.l, F.l * CADRE_CROISSANCE_MAX);
      if (voulu > 0) {
        const g = place((d) => ({ ...r, x: r.x - d, l: r.l + d }), voulu / 2), dr = place((d) => ({ ...r, l: r.l + g + d, x: r.x - g }), voulu - g);
        r = { ...r, x: r.x - g, l: r.l + g + dr };
        const g2 = place((d) => ({ ...r, x: r.x - d, l: r.l + d }), voulu - g - dr);
        r = { ...r, x: r.x - g2, l: r.l + g2 };
      }
    } else {
      const voulu = Math.min(F.l / rp - F.h, F.h * CADRE_CROISSANCE_MAX);
      if (voulu > 0) {
        const b = place((d) => ({ ...r, h: r.h + d }), voulu / 2), h0 = place((d) => ({ ...r, y: r.y - d, h: r.h + b + d }), voulu - b);
        r = { ...r, y: r.y - h0, h: r.h + b + h0 };
        const b2 = place((d) => ({ ...r, h: r.h + d }), voulu - b - h0);
        r = { ...r, h: r.h + b2 };
      }
    }
  }
  /* 2. le voisin de la rangée (ou de la colonne) cède sa place : leur bord commun se déplace */
  const cedes: { index: number; rect: Rect }[] = [];
  if (!tient(r)) {
    const pres = (a: number, b: number) => Math.abs(a - b) <= 1;
    const cible = large ? r.h * rp * (1 - max) : r.l / (rp * (1 - max));
    voisins.forEach((v, index) => {
      if (tient(r)) return;
      const V = v.rect;
      const manque = large ? cible - r.l : cible - r.h;
      if (manque <= 0) return;
      const peutPerdre = (q: Rect) => partRetiree(v.px, q.l / q.h) <= v.retraitMax + 1e-9;
      if (large && pres(V.y, r.y) && pres(V.h, r.h)) {
        const aDroite = pres(V.x, r.x + r.l + G), aGauche = pres(V.x + V.l, r.x - G);
        if (!aDroite && !aGauche) return;
        let d = 0;
        while (d + 0.5 <= Math.min(Math.ceil(manque * 2) / 2, V.l * VOISIN_CEDE_MAX) + 1e-9 && peutPerdre({ ...V, l: V.l - d - 0.5 })) d += 0.5;
        if (d <= 0) return;
        cedes.push({ index, rect: aDroite ? { ...V, x: V.x + d, l: V.l - d } : { ...V, l: V.l - d } });
        r = aDroite ? { ...r, l: r.l + d } : { ...r, x: r.x - d, l: r.l + d };
      } else if (!large && pres(V.x, r.x) && pres(V.l, r.l)) {
        const dessous = pres(V.y, r.y + r.h + G), dessus = pres(V.y + V.h, r.y - G);
        if (!dessous && !dessus) return;
        let d = 0;
        while (d + 0.5 <= Math.min(Math.ceil(manque * 2) / 2, V.h * VOISIN_CEDE_MAX) + 1e-9 && peutPerdre({ ...V, h: V.h - d - 0.5 })) d += 0.5;
        if (d <= 0) return;
        cedes.push({ index, rect: dessous ? { ...V, y: V.y + d, h: V.h - d } : { ...V, h: V.h - d } });
        r = dessous ? { ...r, h: r.h + d } : { ...r, y: r.y - d, h: r.h + d };
      }
    });
  }
  if (!tient(r)) return null;
  const rect = { x: r2(r.x), y: r2(r.y), l: r2(r.l), h: r2(r.h) };
  const grandi = Math.max(rect.l / F.l, rect.h / F.h) - 1;
  return { rect, grandi: r2(Math.max(0, grandi)), retreci: 0, voisins: cedes.map((c) => ({ index: c.index, rect: { x: r2(c.rect.x), y: r2(c.rect.y), l: r2(c.rect.l), h: r2(c.rect.h) } })) };
}
