/**
 * LE CHOIX DU GABARIT, EN UNE LISTE ORDONNÉE DE RÈGLES (01/12/2026, fiche C23, `docs/moteur/couches/C23-choix-du-gabarit.md`).
 *
 * « On ne peut pas définir des petites règles par-ci par-là, on doit avoir une liste de règles qui fait que cela fonctionne » (Mathias).
 * La pose (`pose.ts`) applique `REGLES_CHOIX` DANS CET ORDRE : une règle dure écarte un gabarit (il n'est plus admissible) ; entre les
 * admissibles, la note décide (CG-12) ; si plus rien n'est admissible, on relâche de la DERNIÈRE relâchable vers la première (CG-13), jamais
 * une règle `jamais`. Chaque règle reprend ce qui existait (P-13, DA-7, DA-13, M-08, M-29, M-31, P3-00, DA-5) au lieu d'en ajouter.
 *
 * Tout ceci ne joue que sous le réglage `niveauGraphique` (`ReglagesV2`) : absent, la pose d'avant à l'identique. Seul CG-07 a aussi une
 * FAUTE au contrôle (« sujet caché »), toujours active (un fait, pas un goût).
 *
 * Module PUR : ni React, ni réseau, ni horloge.
 */

import { FOND_PERDU, GRILLE, MARGES, PAGE_H, PAGE_L } from "../geometrie";
import { orientationDe, type Template } from "../types";
import { REGLAGES_POSE } from "./reglagesCompositeur";

/** Les seuils nouveaux du choix. TOUS À CONFIRMER PAR MATHIAS (01/12) : réglages de départ, rejoués sur Madère. */
export const REGLAGES_CHOIX = Object.freeze({
  /** CG-08 : une photo de note S-001 au moins égale à cela est FORTE : jamais en vignette. */
  NOTE_PHOTO_FORTE: 0.8,
  /** CG-08 : une photo forte tient au moins cette part d'une page (0,2 = un cinquième de page, ≈ 125 cm²). */
  PART_PAGE_PHOTO_FORTE: 0.2,
  /** CG-08 : la photo la mieux notée prend le plus grand cadre : son cadre fait au moins cette part du plus grand (les gouttières). */
  AIRE_PLUS_GRAND: 0.95,
  /** CG-02 : une photo posée dans un cadre d'orientation contraire perd au plus cette part de son rapport (au-delà : à contre-sens). */
  PERTE_CONTRE_SENS_MAX: 0.35,
  /** CG-04 : tolérance de mesure des marges et des gouttières (mm). */
  TOLERANCE_MM: 0.6,
  /** CG-07 : une case de la carte de chaleur (0 à 9) au plus à cette valeur est FROIDE : on peut poser une photo dessus. */
  CHALEUR_FROIDE_MAX: 3,
  /** CG-07 : part de la zone importante (ou d'un visage) qu'une photo posée dessus peut couvrir : rien. */
  ZONE_CACHEE_MAX: 0.01,
  /** CG-06 : part de la zone importante qu'un recadrage peut entamer (M-29, la v2.1 : la même valeur que le contrôle). */
  ZONE_ENTAMEE_MAX: 0.1,
  /** CG-11 : un gabarit RECONNAISSABLE se pose au plus ce nombre de fois par magazine. */
  EMPLOIS_MAX_RECONNAISSABLE: 1,
  /** CG-11 : les reconnaissables tiennent au plus cette part des planches du magazine. */
  PART_MAX_RECONNAISSABLES: 0.25,
  /** CG-02 et CG-08 : ce que coûte, au premier tour, une affectation qui les violerait (oriente la méthode hongroise avant le refus). */
  PEN_ORIENTE: 5,
  /** CG-14 (01/12 après-midi) : mm au plus dont un texte du gabarit posé sur une photo GLISSE pour trouver des cases froides (sinon il n'est pas posé là). */
  GLISSEMENT_MAX_MM: 40,
  /** CG-14 : le pas de la recherche (mm). */
  GLISSEMENT_PAS_MM: 2,
  /** CG-14 : un texte glissé reste à cette distance du bord de sa photo (mm). */
  RETRAIT_TEXTE_PHOTO_MM: 2,
  /** CG-15 (01/12 après-midi) : ce que coûte le MIROIR d'un gabarit au premier tour (à note égale, le gabarit tel qu'il est dessiné passe devant). */
  PEN_MIROIR: 0.05,
});

export type RegleChoix = {
  id: string;
  /** Quand elle se lit : sur le gabarit seul, sur l'affectation des photos (premier tour), ou sur la pose entière (second tour). */
  quand: "gabarit" | "affectation" | "pose" | "note";
  /** « jamais » ne se relâche pas ; « relachable » peut céder en dernier recours (CG-13), et c'est écrit. */
  force: "jamais" | "relachable" | "preference";
  regle: string;
  raison: string;
  /** Les règles d'avant qu'elle range (aucune n'est retirée du registre). */
  reprend: string[];
};

/** LA LISTE, dans l'ordre où la pose l'applique. Une raison par ligne (Mathias, 01/12). */
export const REGLES_CHOIX: readonly RegleChoix[] = [
  { id: "CG-01", quand: "gabarit", force: "jamais", regle: "Le gabarit a autant de cadres photo que la planche a de photos, et sa portée (page ou double).", raison: "Un cadre vide ou une photo sans cadre se voit tout de suite.", reprend: ["P-08"] },
  { id: "CG-02", quand: "affectation", force: "relachable", regle: "Aucune photo à contre-sens (verticale dans un cadre couché ou l'inverse, au-delà de `PERTE_CONTRE_SENS_MAX`), et chaque photo dans la plage de proportions de son cadre quand le gabarit en porte une.", raison: "Une verticale rognée en paysage perd ce qui la faisait verticale.", reprend: ["P-14", "H-08"] },
  { id: "CG-03", quand: "gabarit", force: "relachable", regle: "Le niveau graphique du gabarit (1 sobre, 2 décalé, 3 très stylé, `etiquettes.ts`) ne dépasse pas le réglage `niveauGraphique` ; l'ouverture voulue par la trame passe toujours.", raison: "C'est le curseur de Mathias : à quel point le magazine est graphique.", reprend: ["M-06"] },
  { id: "CG-04", quand: "gabarit", force: "relachable", regle: "Marges et gouttières constantes : une photo qui n'est pas au fond perdu tient dans la zone utile du magazine, et deux photos voisines se touchent ou sont séparées d'au moins une gouttière ; et pas de trou blanc dans le bloc de photos d'une page (DA-5), hors respiration voulue et page de titre.", raison: "Une marge qui change d'une page à l'autre, ou un trou dans un bloc, se voit comme une erreur.", reprend: ["DA-5"] },
  { id: "CG-05", quand: "pose", force: "jamais", regle: "Jamais un visage ni une personne coupés, au pli, sous un texte ou sous une autre photo.", raison: "C'est la première faute qu'on voit sur un tirage.", reprend: ["P3-00", "M-31", "M-08"] },
  { id: "CG-06", quand: "pose", force: "jamais", regle: "Jamais la zone importante entamée de plus de `ZONE_ENTAMEE_MAX` par le recadrage.", raison: "Ce qui compte, c'est ce qu'on coupe (M-29).", reprend: ["M-29", "N-55"] },
  { id: "CG-07", quand: "pose", force: "jamais", regle: "Une photo posée sur une autre ne tombe que sur des cases FROIDES de sa carte de chaleur (≤ `CHALEUR_FROIDE_MAX`), hors de sa zone importante et de ses visages ; sans carte de chaleur, aucune superposition.", raison: "Une photo par-dessus ne doit jamais cacher un sujet.", reprend: ["P3-02"] },
  { id: "CG-14", quand: "pose", force: "jamais", regle: "Un texte du gabarit posé SUR une photo ne tombe que sur des cases FROIDES de sa carte de chaleur (le seuil de CG-07, `CHALEUR_FROIDE_MAX`), jamais sur un visage ni sur la zone importante ; sinon il GLISSE vers la place calme la plus proche dans la même photo (au plus `GLISSEMENT_MAX_MM`), sinon il n'est pas posé là ; sans carte de chaleur, il n'est pas posé sur la photo. La trace le dit.", raison: "Un titre sur un visage ou sur le sujet, c'est la photo gâchée.", reprend: ["P3-02", "CG-07"] },
  { id: "CG-08", quand: "affectation", force: "relachable", regle: "La photo la mieux notée de la planche prend le plus grand cadre, et une photo de note ≥ `NOTE_PHOTO_FORTE` tient au moins `PART_PAGE_PHOTO_FORTE` d'une page (jamais en vignette).", raison: "La meilleure photo du moment doit se voir la première.", reprend: ["DA-13", "P-13 bis", "M-32"] },
  { id: "CG-09", quand: "affectation", force: "preference", regle: "Les rôles de la trame : la pleine en pleine page, la double à cheval sur le pli, le héros au plus grand cadre.", raison: "La trame a déjà décidé du rythme ; la pose le tient.", reprend: ["P-13", "P-13 bis"] },
  { id: "CG-10", quand: "gabarit", force: "relachable", regle: "Jamais le même gabarit (la même famille pour un généré, le même type pour la bibliothèque) sur deux planches voisines ; pas deux fois en trois planches ; quatre fois au plus par 48 pages. Sous le réglage, une pleine page compte aussi.", raison: "La répétition est ce qui rend un magazine mécanique.", reprend: ["P2-01", "DA-7"] },
  { id: "CG-11", quand: "gabarit", force: "relachable", regle: "Un gabarit RECONNAISSABLE (`etiquettes.ts` : niveau 3, titre géant, petite photo seule, bandeau très allongé) se pose `EMPLOIS_MAX_RECONNAISSABLE` fois au plus, et les reconnaissables tiennent au plus `PART_MAX_RECONNAISSABLES` des planches.", raison: "Un gabarit qu'on remarque, on le remarque deux fois.", reprend: ["DA-7"] },
  { id: "CG-12", quand: "note", force: "preference", regle: "Entre les gabarits admissibles, la meilleure note : coupe des photos, poids et rôles, page vide ou trou blanc, textes sans cadre, origine (dessinés devant).", raison: "Quand tout est permis, la photo la moins rognée gagne.", reprend: ["R66", "DA-5", "M-07"] },
  { id: "CG-15", quand: "gabarit", force: "preference", regle: "Avant de changer de gabarit, son MIROIR est essayé (`reglagesGabarit.ts`, gauche ↔ droite, textes compris, lecture respectée) : il concourt sur la même note, au prix de `PEN_MIROIR`, et il est posé en entier juste après lui quand le gabarit laisse une faute dure (l'autre coin pour CG-07, la photo forte côté extérieur). Le fond n'est jamais décidé par la machine.", raison: "Le même gabarit retourné garde la même ossature ; c'est souvent lui qui évite le sujet caché ou met la meilleure photo au bon endroit.", reprend: ["CG-07", "M-32"] },
  { id: "CG-13", quand: "note", force: "preference", regle: "Si aucun gabarit n'est admissible, la répétition cède d'abord (CG-11, CG-10, jamais la planche voisine), puis CG-08, CG-04, CG-03 et CG-02 ensemble, chaque règle encore enfreinte au prix d'un point ; et si toutes les formes ouvertes laissent une faute dure du contrôle (visage, personne, sujet, trou blanc, page presque vide, personnes en vignette), les formes écartées par ces quatre règles reviennent : la forme qui laisse le MOINS de fautes dures gagne, puis la note. La trace le dit ; CG-01, CG-05, CG-06 et CG-07 ne cèdent jamais.", raison: "Mieux vaut une forme un peu moins juste qu'une faute qui se voit, à condition de le dire.", reprend: ["P-13 bis", "P3-00"] },
];

/* ─────────────────────────── CG-04 : marges et gouttières ─────────────────────────── */

type R = { x: number; y: number; l: number; h: number };
const memoMarges = new WeakMap<Template, string | null>();

/** CG-04 sur la géométrie seule (repère page ou planche) : null si les marges et les gouttières sont celles du magazine, sinon la raison. */
export function margesConstantes(t: Template): string | null {
  if (memoMarges.has(t)) return memoMarges.get(t)!;
  const T = REGLAGES_CHOIX.TOLERANCE_MM;
  const photos = t.cadres.filter((c) => c.role === "photo" && !c.rotation);
  const largeur = t.portee === "double" ? 2 * PAGE_L : PAGE_L;
  let raison: string | null = null;
  /* la zone utile de la page où tombe le cadre (une photo à cheval sur le pli prend l'extérieur des deux pages) */
  const zone = (c: R): { x0: number; x1: number } => {
    if (t.portee === "page") return { x0: MARGES.interieure, x1: PAGE_L - MARGES.exterieure };
    const gauche = c.x + c.l / 2 < PAGE_L;
    const traverse = c.x < PAGE_L - 5 && c.x + c.l > PAGE_L + 5;
    if (traverse) return { x0: MARGES.exterieure, x1: largeur - MARGES.exterieure };
    return gauche ? { x0: MARGES.exterieure, x1: PAGE_L - MARGES.interieure } : { x0: PAGE_L + MARGES.interieure, x1: largeur - MARGES.exterieure };
  };
  for (const c of photos) {
    const z = zone(c);
    const pli = t.portee === "page" ? 0 : PAGE_L;
    const bordG = c.x <= (t.portee === "page" ? T : -FOND_PERDU + T) || Math.abs(c.x - pli) <= T;
    const bordD = c.x + c.l >= largeur - T || (t.portee === "double" && Math.abs(c.x + c.l - PAGE_L) <= T);
    const bordH = c.y <= T, bordB = c.y + c.h >= PAGE_H - T;
    if ((!bordG && c.x < z.x0 - T) || (!bordD && c.x + c.l > z.x1 + T) || (!bordH && c.y < MARGES.haut - T) || (!bordB && c.y + c.h > PAGE_H - MARGES.bas + T)) { raison = "une photo sort de la zone utile sans aller au fond perdu"; break; }
  }
  if (!raison) {
    outer: for (let i = 0; i < photos.length; i++) for (let j = i + 1; j < photos.length; j++) {
      const a = photos[i], b = photos[j];
      const gx = Math.max(a.x, b.x) - Math.min(a.x + a.l, b.x + b.l), gy = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);
      /* voisines : elles se font face sur un axe (recouvrement sur l'autre) */
      const ecart = gx > 0 && gy < 0 ? gx : gy > 0 && gx < 0 ? gy : null;
      if (ecart !== null && ecart > T && ecart < GRILLE.gouttiere - T) { raison = `deux photos séparées de ${Math.round(ecart * 10) / 10} mm, moins qu'une gouttière`; break outer; }
    }
  }
  memoMarges.set(t, raison);
  return raison;
}

/* ─────────────────────────── CG-02 : à contre-sens ─────────────────────────── */

/** CG-02 : la photo (l × h) va-t-elle à contre-sens dans ce cadre ? Un carré n'est jamais à contre-sens. */
export function aContreSens(photo: { l: number; h: number }, cadre: { l: number; h: number }): boolean {
  const op = orientationDe(photo.l, photo.h), oc = orientationDe(cadre.l, cadre.h);
  if (op === "C" || oc === "C" || op === oc) return false;
  const rp = photo.l / photo.h, rc = cadre.l / cadre.h;
  return 1 - Math.min(rp, rc) / Math.max(rp, rc) > REGLAGES_CHOIX.PERTE_CONTRE_SENS_MAX;
}

/* ─────────────────────────── CG-07 : jamais un sujet caché ─────────────────────────── */

/**
 * CG-07 : la part couverte, en fractions de la PHOTO DU DESSOUS, de ce qui ne doit jamais être caché : les cases chaudes de sa carte de
 * chaleur (16 × 16, valeurs 0 à 9, `chaleurCompacte`), sa zone importante, ses visages. `dessus` : les rectangles posés par-dessus, en
 * fractions de la photo (déjà ramenés par le recadrage). Sans carte de chaleur, toute superposition qui touche la photo CACHE (le défaut
 * prudent : on ne sait pas ce qu'il y a dessous). Rend la raison, ou null.
 */
/** CG-07 : la raison quand la carte de chaleur manque (le contrôle en fait un SIGNAL, la pose sous réglage un refus). */
export const MOT_CARTE_ABSENTE = "une photo posée sur une autre dont la carte de chaleur manque (superposition refusée par prudence)";
export const CARTE_ABSENTE = /carte de chaleur manque/;
export function sujetCache(chaleur: string | null | undefined, zone: R | null, visages: readonly R[], dessus: readonly R[]): string | null {
  const surPhoto = dessus.map((d) => ({ x: Math.max(0, d.x), y: Math.max(0, d.y), l: Math.min(1, d.x + d.l) - Math.max(0, d.x), h: Math.min(1, d.y + d.h) - Math.max(0, d.y) })).filter((d) => d.l > 0 && d.h > 0);
  if (!surPhoto.length) return null;
  const inter = (a: R, b: R) => Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  for (const v of visages) if (surPhoto.some((d) => inter(d, v) > 0)) return "une photo posée sur un visage";
  if (zone) {
    const c = surPhoto.reduce((s, d) => s + inter(d, zone), 0) / Math.max(1e-9, zone.l * zone.h);
    if (c > REGLAGES_CHOIX.ZONE_CACHEE_MAX) return `une photo posée sur ${Math.round(c * 100)} % de la zone importante`;
  }
  if (!chaleur || chaleur.length < 256) return MOT_CARTE_ABSENTE;
  for (let k = 0; k < 256; k++) {
    if (Number(chaleur[k]) <= REGLAGES_CHOIX.CHALEUR_FROIDE_MAX) continue;
    const cel: R = { x: (k % 16) / 16, y: Math.floor(k / 16) / 16, l: 1 / 16, h: 1 / 16 };
    /* une case chaude couverte à plus de la moitié */
    if (surPhoto.some((d) => inter(d, cel) > 0.5 / 256)) return `une photo posée sur une case chaude (${chaleur[k]} sur 9) de la carte de chaleur`;
  }
  return null;
}

/* ─────────────────────────── CG-05 / CG-06 : ce que le CADRAGE coupe (mesure pure, 01/12) ─────────────────────────── */

/**
 * Ce que le cadrage d'une photo laisse voir d'un VISAGE : la part vue de son « air » (P-14), et sa nature. C'est la mesure que
 * `Poseur.evaluer` (pose.ts) lisait en ligne ; elle vit ici pour que l'écran dise la même chose que la pose. `win` = la fenêtre visible
 * en fractions de la photo. `plusGrand` = la hauteur du plus grand visage de la photo (P3-00, la personne secondaire).
 * Natures : `bord` (la PHOTO coupe déjà ce visage, P-14 ter), `hors` (hors cadre, non secondaire), `secondaire` (hors cadre, au bord de
 * l'image), `coupe` (vu à moins de 98 %), `entier`.
 */
export function etatVisage(v: R, win: R, plusGrand: number): { vu: number; nature: "bord" | "hors" | "secondaire" | "coupe" | "entier"; continuer: boolean } {
  const P = REGLAGES_POSE;
  const aire = (r: R) => Math.max(0, r.l) * Math.max(0, r.h);
  const inter = (a: R, b: R) => {
    const l = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return l > 0 && h > 0 ? l * h : 0;
  };
  const x0 = Math.max(0, v.x - P.AIR_COTE * v.l), y0 = Math.max(0, v.y - P.AIR_TETE * v.h);
  const x1 = Math.min(1, v.x + v.l * (1 + P.AIR_COTE)), y1 = Math.min(1, v.y + v.h * 1.05);
  const va: R = { x: x0, y: y0, l: x1 - x0, h: y1 - y0 };
  const vu = inter(va, win) / Math.max(1e-12, aire(va));
  const auBord = v.x <= 0.01 || v.y <= 0.01 || v.x + v.l >= 0.99 || v.y + v.h >= 0.99;
  if (auBord && vu < 0.98) return { vu, nature: "bord", continuer: vu < 0.02 };
  if (vu < 0.02) {
    const cx = v.x + v.l / 2, cy = v.y + v.h / 2;
    const secondaire = v.h < P.SECONDAIRE_TAILLE * plusGrand && Math.min(cx, 1 - cx, cy, 1 - cy) < P.SECONDAIRE_BORD;
    return { vu, nature: secondaire ? "secondaire" : "hors", continuer: true };
  }
  if (vu < 0.98) return { vu, nature: "coupe", continuer: false };
  return { vu, nature: "entier", continuer: false };
}

/** La part de la zone importante que la fenêtre `win` ne montre pas (0 à 1). */
export function zonePerdueDe(zone: R, win: R): number {
  const l = Math.min(zone.x + zone.l, win.x + win.l) - Math.max(zone.x, win.x);
  const h = Math.min(zone.y + zone.h, win.y + win.h) - Math.max(zone.y, win.y);
  const i = l > 0 && h > 0 ? l * h : 0;
  return 1 - i / Math.max(1e-12, Math.max(0, zone.l) * Math.max(0, zone.h));
}

/**
 * Le bilan du CADRAGE d'une photo (CG-05, CG-06, M-29, M-31) : visages coupés (vus à moins de 98 % de leur air, hors ceux que la photo
 * coupe déjà), visages hors cadre (non secondaires), et la part de zone importante perdue. `win` = la fenêtre visible en fractions de la
 * photo. Pur : la pose et l'écran lisent cette même mesure. Le seuil de la zone est `ZONE_ENTAMEE_MAX`.
 */
export function bilanCadrage(visages: readonly R[], zone: R | null, win: R): { zonePerdue: number; visagesCoupes: number; visagesHors: number; pireVu: number } {
  const plusGrand = Math.max(0, ...visages.map((v) => v.h));
  let visagesCoupes = 0, visagesHors = 0, pireVu = 1;
  for (const v of visages) {
    const e = etatVisage(v, win, plusGrand);
    if (e.nature === "coupe") { visagesCoupes++; pireVu = Math.min(pireVu, e.vu); }
    else if (e.nature === "hors") { visagesHors++; pireVu = Math.min(pireVu, e.vu); }
  }
  return { zonePerdue: zone ? zonePerdueDe(zone, win) : 0, visagesCoupes, visagesHors, pireVu };
}

/* ─────────────────────────── CG-14 : un texte sur une photo, seulement sur des cases froides ─────────────────────────── */

export type PlaceTexteSurPhoto = { rect: R; glisse: number; raison: null } | { rect: null; glisse: 0; raison: string };
/**
 * CG-14 (01/12 après-midi) : la place d'un texte du gabarit posé sur une photo. `texte` : son encre (mm, repère planche) ; `cadre` : le cadre de la
 * photo (mm) ; `image` : l'image posée dans ce cadre (mm, le recadrage déjà appliqué : `cadrer`) ; `chaleur`, `zone`, `visages` : la
 * lecture de la photo, en fractions de l'image ; `occupes` : les encres déjà posées. Le texte reste où le gabarit le met si `sujetCache`
 * (le même barème que CG-07) n'y voit rien ; sinon la place libre la plus proche dans le cadre (au plus `GLISSEMENT_MAX_MM`) ; sinon null,
 * avec la raison. Sans carte de chaleur : null (on ne sait pas ce qu'il y a dessous). Pur, déterministe.
 */
export function texteSurZoneCalme(texte: R, cadre: R, image: R, chaleur: string | null | undefined, zone: R | null, visages: readonly R[], occupes: readonly R[] = []): PlaceTexteSurPhoto {
  const C = REGLAGES_CHOIX;
  const frac = (q: R): R => ({ x: (q.x - image.x) / image.l, y: (q.y - image.y) / image.h, l: q.l / image.l, h: q.h / image.h });
  const recoupe = (a: R, b: R) => Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x) > 0 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0;
  const libre = (q: R) => !occupes.some((o) => recoupe(o, q));
  const premiere = sujetCache(chaleur, zone, visages, [frac(texte)]);
  if (premiere === null && libre(texte)) return { rect: texte, glisse: 0, raison: null };
  if (!chaleur || chaleur.length < 256) return { rect: null, glisse: 0, raison: MOT_CARTE_ABSENTE.replace("une photo posée sur une autre", "un texte posé sur une photo") };
  const m = C.RETRAIT_TEXTE_PHOTO_MM;
  const x0 = cadre.x + m, x1 = cadre.x + cadre.l - m - texte.l, y0 = cadre.y + m, y1 = cadre.y + cadre.h - m - texte.h;
  if (x1 < x0 || y1 < y0) return { rect: null, glisse: 0, raison: `${(premiere ?? "la place est prise").replace("une photo posée", "le texte posé")} ; la photo est trop petite pour qu'il glisse` };
  const essais: { q: R; d: number }[] = [];
  const pas = C.GLISSEMENT_PAS_MM, max = C.GLISSEMENT_MAX_MM;
  for (let dx = -max; dx <= max; dx += pas) for (let dy = -max; dy <= max; dy += pas) {
    if (!dx && !dy) continue;
    const q = { x: texte.x + dx, y: texte.y + dy, l: texte.l, h: texte.h };
    if (q.x < x0 - 1e-6 || q.x > x1 + 1e-6 || q.y < y0 - 1e-6 || q.y > y1 + 1e-6) continue;
    essais.push({ q, d: Math.hypot(dx, dy) });
  }
  essais.sort((a, b) => a.d - b.d || a.q.y - b.q.y || a.q.x - b.q.x);
  for (const e of essais) if (libre(e.q) && sujetCache(chaleur, zone, visages, [frac(e.q)]) === null) return { rect: e.q, glisse: Math.round(e.d * 10) / 10, raison: null };
  return { rect: null, glisse: 0, raison: `${(premiere ?? "la place est prise").replace("une photo posée", "le texte posé")} ; aucune place calme à moins de ${max} mm dans la photo` };
}

/* ─────────────────────────── CG-16 : le blanc mort (banc A/B, 03/12) ─────────────────────────── */

/** CG-16 (03/12/2026, grille de goût du DA, critère 3 « blanc » à 0) : réglages de départ, calés sur les 20 doubles de son étalon. */
export const REGLAGES_BLANC = Object.freeze({
  /** une page imprimée (photos et encre des textes écrits) sous cette part de sa surface est « occupée à moins de la moitié » */
  OCCUPATION_MAX: 0.5,
  /** le plus grand vide d'un seul tenant, en part de la page, au-delà duquel le blanc est mort */
  VIDE_MIN: 1 / 3,
  /** sur une page SANS aucun texte écrit, le vide d'un seul tenant n'a même pas l'excuse d'un mot : un quart de page suffit (a-20 de
   *  l'étalon : un blanc en L d'un quart, refusé) ; calé sur UN seul exemple, à surveiller */
  VIDE_MIN_SANS_TEXTE: 1 / 4,
  /** le pas de la grille de mesure (mm) */
  PAS_MM: 3,
  /** un texte dont le corps fait au moins cette part de la hauteur de page (le « titre qui se lit à trois mètres » du DA, 4 %) donne un
   *  rôle au blanc de sa page : elle n'est jamais morte (la page de titre d'ouverture) */
  TITRE_PART: 0.04,
});

/**
 * CG-16 : le BLANC MORT d'une page (le refus du DA que le trou blanc DA-5 ne voit pas : le vide AUTOUR du bloc, pas dedans, et le blanc
 * en L). Une page est morte quand elle est imprimée à moins de `OCCUPATION_MAX` ET que son plus grand vide d'un seul tenant dépasse
 * `VIDE_MIN` de la page (`VIDE_MIN_SANS_TEXTE` sur une page sans aucun texte écrit). Le vide d'un seul tenant est le plus grand des deux : le plus grand rectangle vide de la page, et la plus grande
 * région vide CONNEXE de la zone utile (les marges ne relient pas deux vides ; un blanc en L compte entier). Jamais morte : une page
 * COLORÉE (le DA la note 2, jamais 0), une page qui porte un titre de corps ≥ `TITRE_PART` de la page. `photos`, `textes` (l'ENCRE des
 * textes écrits) en mm, repère planche ; `x0` = 0 pour la gauche, 210 pour la droite. Pur, déterministe.
 */
/** 04/12 (temps de l'éditeur) : `blancMort` est pur et la pose le redemande, à l'identique, à chaque essai de la retouche : sa réponse se
 *  garde (bornée, vidée pleine). Sortie identique à l'octet. */
const MEMO_BLANC_MAX = 100000;
const memoBlanc = new Map<string, { occupee: number; vide: number; mort: boolean }>();
const cleR = (r: R): string => `${r.x},${r.y},${r.l},${r.h}`;
export function blancMort(photos: readonly R[], textes: readonly R[], x0: number, coloree: boolean, corpsTitreMm = 0): { occupee: number; vide: number; mort: boolean } {
  const cle = `${photos.map(cleR).join(";")}|${textes.map(cleR).join(";")}|${x0}|${coloree ? 1 : 0}|${corpsTitreMm}`;
  const deja = memoBlanc.get(cle);
  if (deja) return { ...deja };
  const r = blancMortCalcule(photos, textes, x0, coloree, corpsTitreMm);
  if (memoBlanc.size >= MEMO_BLANC_MAX) memoBlanc.clear();
  memoBlanc.set(cle, r);
  return { ...r };
}
function blancMortCalcule(photos: readonly R[], textes: readonly R[], x0: number, coloree: boolean, corpsTitreMm: number): { occupee: number; vide: number; mort: boolean } {
  const B = REGLAGES_BLANC, P = B.PAS_MM, W = Math.round(PAGE_L / P), H = Math.round(PAGE_H / P);
  const rs = [...photos, ...textes].map((r) => {
    const a = Math.max(r.x, x0), b = Math.max(r.y, 0), c = Math.min(r.x + r.l, x0 + PAGE_L), d = Math.min(r.y + r.h, PAGE_H);
    return c > a && d > b ? { x: a - x0, y: b, l: c - a, h: d - b } : null;
  }).filter((r): r is R => !!r);
  const plein: boolean[] = new Array(W * H).fill(false);
  let n = 0;
  /* 04/12 (temps de l'éditeur) : les colonnes et lignes couvertes par chaque cadre, lues une fois (mêmes centres, mêmes comparaisons :
     le même résultat, à l'octet) */
  const plage = (m: number, lo: number, hi: number): [number, number] => {
    let a = 0; while (a < m && !((a + 0.5) * P >= lo)) a++;
    let b = m - 1; while (b >= a && !((b + 0.5) * P <= hi)) b--;
    return [a, b];
  };
  const cols = rs.map((r) => plage(W, r.x, r.x + r.l)), rows = rs.map((r) => plage(H, r.y, r.y + r.h));
  for (let k = 0; k < rs.length; k++) for (let j = rows[k][0]; j <= rows[k][1]; j++) for (let i = cols[k][0]; i <= cols[k][1]; i++) {
    if (!plein[j * W + i]) { plein[j * W + i] = true; n++; }
  }
  /* le plus grand rectangle vide (histogrammes) */
  const haut = new Array(W).fill(0);
  let best = 0;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) haut[i] = plein[j * W + i] ? 0 : haut[i] + 1;
    const pile: number[] = [];
    for (let i = 0; i <= W; i++) {
      const h = i === W ? 0 : haut[i];
      while (pile.length && haut[pile[pile.length - 1]] >= h) {
        const hh = haut[pile.pop()!];
        const ll = pile.length ? i - pile[pile.length - 1] - 1 : i;
        best = Math.max(best, hh * ll);
      }
      pile.push(i);
    }
  }
  /* la plus grande région vide connexe de la zone utile (marges du magazine retirées ; le pli est à l'intérieur) */
  const mg = x0 === 0 ? MARGES.exterieure : MARGES.interieure, md = x0 === 0 ? MARGES.interieure : MARGES.exterieure;
  const utile = (i: number, j: number) => { const cx = (i + 0.5) * P, cy = (j + 0.5) * P; return cx >= mg && cx <= PAGE_L - md && cy >= MARGES.haut && cy <= PAGE_H - MARGES.bas; };
  const vu = new Uint8Array(W * H);
  let lie = 0;
  for (let k0 = 0; k0 < W * H; k0++) {
    if (vu[k0] || plein[k0] || !utile(k0 % W, Math.floor(k0 / W))) continue;
    let taille = 0;
    const pile = [k0];
    vu[k0] = 1;
    while (pile.length) {
      const k = pile.pop()!; taille++;
      const i = k % W, j = Math.floor(k / W);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj, q = b * W + a;
        if (a < 0 || b < 0 || a >= W || b >= H || vu[q] || plein[q] || !utile(a, b)) continue;
        vu[q] = 1; pile.push(q);
      }
    }
    lie = Math.max(lie, taille);
  }
  const occupee = n / (W * H), vide = Math.max(best, lie) / (W * H);
  const titre = corpsTitreMm >= B.TITRE_PART * PAGE_H;
  const sansTexte = !textes.some((r) => r.x < x0 + PAGE_L && r.x + r.l > x0);
  return { occupee, vide, mort: !coloree && !titre && occupee < B.OCCUPATION_MAX && vide > (sansTexte ? B.VIDE_MIN_SANS_TEXTE : B.VIDE_MIN) };
}

/** LES RÈGLES DE GOÛT (banc A/B du 03/12) : chacune ÉTEINTE par défaut, allumée par son id dans `ReglagesV2.gout` (sous `niveauGraphique`).
 *  Absentes, le magazine est le même à l'octet (le harnais le tient). Les seuils ci-dessous sont des réglages de DÉPART du banc. */
export const REGLAGES_GOUT = Object.freeze({
  /** CG-18 (R01 du DA) : la photo forte (note ≥ `NOTE_PHOTO_FORTE`) a au moins ce rapport de surface avec la suivante. */
  RAPPORT_HIERARCHIE: 2,
  /** CG-18 : ce que coûte au premier tour une forme qui pose la photo forte à égalité (l'ordre de grandeur de `PEN_REPETITION_FORCEE`). */
  PEN_HIERARCHIE: 1,
  /** CG-16 : ce que pèse une page en blanc mort dans le compte des fautes dures de la pose (un quart : elle départage, elle ne l'emporte
   *  jamais sur une coupe ; 1 au premier essai du banc a fait monter les fautes du contrôle de 10 à 13 sur un voyage). */
  POIDS_BLANC_MORT: 0.25,
  /** CG-21 : ce que coûte une page imprimée à moins de `OCCUPATION_MAX` qui ne porte pas le texte de la double. */
  PEN_PAGE_VIDE_SANS_TEXTE: 1,
});

/** LES RÈGLES DE GOÛT, en données (la source ; le registre les recopie, `regles/choixGabarit0112.ts`). ÉTEINTES par défaut : chacune ne
 *  joue que si son id est dans `ReglagesV2.gout`. Nées du banc A/B du 03/12 (grille du DA, juge IA étalonné) ; le verdict du banc est
 *  dans `docs/moteur/couches/C23-choix-du-gabarit.md`, jamais ici. */
export const REGLES_GOUT: readonly RegleChoix[] = [
  { id: "CG-16", quand: "pose", force: "jamais", regle: "Pas de BLANC MORT (R02 du DA) : une page occupée à moins de `OCCUPATION_MAX` qui garde un vide d'un seul tenant de plus de `VIDE_MIN` de sa zone utile (`VIDE_MIN_SANS_TEXTE` sans texte), sans fond ni titre, pèse `POIDS_BLANC_MORT` faute dure dans la pose : il départage deux formes également fautives, sans jamais faire choisir une forme qui coupe davantage. Hors respiration voulue et page de titre ; sous CG-17, la page est colorée au lieu d'être cherchée.", raison: "Un blanc sans rôle se lit comme un oubli.", reprend: ["DA-5", "M-07"] },
  { id: "CG-17", quand: "pose", force: "preference", regle: "Une page en blanc mort reçoit un FOND (R03 du DA) : la teinte de sa photo par M-07, l'aplat clair du nuancier si elle porte un texte ; le texte reste lisible.", raison: "La couleur rend le blanc voulu et lie les deux pages.", reprend: ["M-07"] },
  { id: "CG-18", quand: "affectation", force: "preference", regle: "Une photo FORTE (note ≥ `NOTE_PHOTO_FORTE`) commande (R01 du DA) : une forme où elle n'a pas `RAPPORT_HIERARCHIE` fois la surface de la suivante coûte `PEN_HIERARCHIE` au premier tour. Hors série et ouverture voulue.", raison: "Une image qui commande se lit en une seconde.", reprend: ["CG-08", "DA-13"] },
  { id: "CG-19", quand: "gabarit", force: "preference", regle: "La forme d'ouverture voulue par la trame s'impose une ouverture sur deux ; l'autre concourt avec la bibliothèque (M3 du DA : trois ouvertures pareilles, bonnes seules, mauvaises ensemble).", raison: "La répétition se juge sur le magazine, pas sur la double.", reprend: ["DA-1", "CG-10"] },
  { id: "CG-20", quand: "pose", force: "preference", regle: "Le fond que M-07 pose sur une page peu imprimée est la teinte PROFONDE de sa photo (`teinteProfondeDe`, trame.ts : L `L_PROFOND`, chroma × `CHROMA_PROFOND`), jamais la teinte pâle.", raison: "Au banc, une teinte pâle sous une vignette se lit comme du blanc mort ; une teinte profonde, comme un fond voulu.", reprend: ["M-07", "C-047"] },
  { id: "CG-21", quand: "note", force: "preference", regle: "Quand la double porte un texte, la page imprimée à moins de `OCCUPATION_MAX` le porte : une forme qui le pose ailleurs coûte `PEN_PAGE_VIDE_SANS_TEXTE` au premier tour. Hors respiration voulue.", raison: "Au banc, le même aplat se lit comme un oubli sans texte et comme voulu avec la date.", reprend: ["CG-16", "M-07"] },
];

/** Une règle de goût est-elle allumée (réglage `gout` de `ReglagesV2`, recopié dans la trame) ? Absente : jamais. */
export const goutAllume = (trame: { choix?: { gout?: readonly string[] } }, id: string): boolean => !!trame.choix?.gout?.includes(id);

/* ─────────────────────────── en mots simples (la trace) ─────────────────────────── */

/** Une raison technique de la pose, dite en mots simples pour la trace et le volet « Pourquoi » (la règle de la liste en tête). */
export function enMotsSimples(raison: string): string {
  const r = raison.trim();
  const regles: [RegExp, string][] = [
    [/^voisine/, "CG-10 · déjà posé sur la planche voisine"],
    [/^répétition : .*reconnaissable/, "CG-11 · gabarit reconnaissable déjà assez employé"],
    [/^répétition/, "CG-10 · déjà employé trop près ou trop souvent"],
    [/^CG-\d\d/, r],
    [/^texte .*(glissé|pas posé sur la photo)/, "CG-14 · texte sur une photo : seulement sur une zone calme"],
    [/visage|personne/, "CG-05 · couperait ou cacherait quelqu'un"],
    [/zone importante|sujet entamé/, "CG-06 · couperait le sujet"],
    [/aplat/, "la couleur demandée ne s'y voit pas"],
    [/pas en pleine page|ne traverse pas le pli|plus grand cadre|traverse le pli/, "CG-09 · ne tient pas le rôle voulu par la trame"],
    [/hors des \d+ posés en entier|premier tour/, "CG-12 · moins bonne note dès le premier tri"],
    [/score/, "CG-12 · posé en entier, moins bonne note"],
  ];
  for (const [re, mot] of regles) if (re.test(r)) return mot === r ? r : `${mot} (${r.length > 140 ? `${r.slice(0, 137)}…` : r})`;
  return r.length > 160 ? `${r.slice(0, 157)}…` : r;
}

/** Le sens des classes de forme de la trame (G, M, D) en un mot, pour la trace. */
export const SENS_CLASSES: Readonly<Record<"G" | "M" | "D", string>> = Object.freeze({ G: "grande : une ou deux photos en grand", M: "moyenne : deux à cinq photos, un héros et ses voisines", D: "dense : six photos et plus, ou le moment tel quel" });
