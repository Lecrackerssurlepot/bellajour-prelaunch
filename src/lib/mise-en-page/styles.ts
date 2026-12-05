/**
 * Les doubles STYLE (02/12) : des fonds qui ne sont pas (que) des aplats unis. Demi-page, bandeau, bloc décalé, damier, rayures,
 * marinière, ruban, affiche : chacun n'est fait que de RECTANGLES et de textes, ce que l'export sait déjà rendre (D28 : aplats et
 * fonds de page relus fidèlement par Affinity). Depuis le 03/12, ST-29 à ST-33 posent aussi des FORMES (`Aplat.chemin`, formes.ts ; essai Affinity
 * FIDÈLE du 03/12). Recherche d'origine et planche : `design-explorations/couleurs-2026-12-02/`
 * (`STYLES-HORS-APLATS.md`, styles S02, S04, S05, S08 à S10, S18, S20 ; le 02/12 au soir, les FORMES : S03, S06, S07, S16, S21 et le médaillon ; le 03/12, les MOTIFS : quadrillage, vichy, barres, carrés, croix, escalier, puis ceux des épingles de motifs du tableau « Couleurs »). Fiche : `docs/moteur/couches/C27-doubles-style.md`.
 *
 * Un style ne connaît que des RÔLES du nuancier (jamais une teinte) : appliqué sous un accord du catalogue (accords.ts), l'aplat clair
 * est le CLAIR de l'accord et l'aplat sourd son PROFOND ; il change donc de couleurs avec lui, et un texte posé sur l'un prend la couleur
 * de l'autre (l'inversion, E-08).
 *
 * Mathias, 02/12 : « ça peut être sympa des fois, dans des trucs un peu stratégiques ». Un style ne se propose donc JAMAIS d'office :
 * `MALUS_STYLE` (outils.ts) l'envoie derrière les autres dessinés ; il reste au tiroir et sous R, pour une ouverture de chapitre ou une
 * double qu'on veut marquer.
 *
 * Repère planche 420 × 297, fond perdu de 3 mm sur les bords extérieurs ; tout texte à 10 mm au moins du bord rogné et du pli (R185).
 * Les ids sont STABLES (`ST-` + deux chiffres) : un magazine sauvegardé les référence, ne jamais renuméroter. Module PUR.
 */

import { FOND_PERDU, PAGE_H, PAGE_L, PLANCHE_L, type Rect } from "./geometrie";
import { signatureDe, type Aplat, type Cadre, type Teinte, type Template } from "./types";
import { KAPPA, couperParRect, demiDisque, losange, miroirChemin, ovale, polygone, vague, type Chemin, type PointForme } from "./formes";

const FP = FOND_PERDU;
const rect = (x: number, y: number, l: number, h: number): Rect => ({ x, y, l, h });
const PLEINE_D: Rect = { x: PAGE_L, y: -FP, l: PAGE_L + FP, h: PAGE_H + 2 * FP };
const HAUT = -FP, TOUTE_H = PAGE_H + 2 * FP, TOUTE_L = PLANCHE_L + 2 * FP;

type Options = Partial<Cadre>;
const photo = (r: Rect, o: Options = {}): Cadre => ({ role: "photo", ...r, ...o });
/** Le titre d'une double style est GÉANT : son corps se calcule pour remplir son cadre (`Cadre.geant`, `corpsGeant`), `taille` n'est que le corps de départ. */
const titre = (r: Rect, taille: number, o: Options = {}): Cadre => ({ role: "titre", ...r, taille, gras: true, geant: true, ...o });
const texte = (r: Rect, taille: number, o: Options = {}): Cadre => ({ role: "texte", ...r, taille, gras: false, ...o });
const aplat = (r: Rect, teinte: Teinte): Aplat => ({ ...r, teinte });
/** Le texte posé sur le profond prend la couleur du clair, et l'inverse : c'est l'inversion de l'accord. */
const SUR_PROFOND: Options = { couleur: "aplatClair" };
const SUR_CLAIR: Options = { couleur: "aplatSourd" };

function st(id: string, nom: string, cadres: Cadre[], extra: Pick<Template, "decor" | "fond"> = {}): Template {
  return {
    id, nom, portee: "double", nbPhotos: cadres.filter((c) => c.role === "photo").length, signature: signatureDe(cadres),
    attribut: "original", origine: "style", cadres, ...extra,
  };
}

/* ─── ST-05 · le damier : deux rangs de six cases de 35 mm au pied de la page gauche, une case sur deux (les bords au fond perdu) ─── */
const CASE = 35;
const DAMIER: Aplat[] = [0, 1].flatMap((rang) => [0, 1, 2, 3, 4, 5].filter((col) => (col + rang) % 2 === 0).map((col) => {
  const x = col === 0 ? -FP : col * CASE, y = PAGE_H - (2 - rang) * CASE;
  return aplat(rect(x, y, col === 0 ? CASE + FP : CASE, rang === 1 ? CASE + FP : CASE), "aplatSourd");
}));

/* ─── ST-06 · les rayures : sept bandes de 15 mm tous les 30 mm sur la page gauche, du haut au bas du fond perdu ─── */
const RAYURES: Aplat[] = [0, 1, 2, 3, 4, 5, 6].map((i) => aplat(rect(i === 0 ? -FP : i * 30, HAUT, i === 0 ? 15 + FP : 15, TOUTE_H), "aplatSourd"));

/* ─── ST-07 · la marinière : cinq bandes de 9 mm tous les 22 mm sous la photo, sur toute la double ─── */
const MARINIERE: Aplat[] = [0, 1, 2, 3, 4].map((i) => aplat(rect(-FP, 186 + i * 22, TOUTE_L, 9), "aplatSourd"));

/* ─── Les FORMES (02/12 au soir) : un FILET est un rectangle très fin, un CADRE quatre filets ; une photo ronde ou en gélule est un cadre
   photo aux coins arrondis (`rayon`, D28 : rectangle arrondi fidèle). Rien de neuf pour l'export. ─── */
const FILET = 1.2, FILET_FIN = 0.5;
/** Quatre filets d'épaisseur `e` qui dessinent le contour de `r` (vers l'intérieur). */
const cadreFilet = (r: Rect, e: number, teinte: Teinte): Aplat[] => [
  aplat(rect(r.x, r.y, r.l, e), teinte), aplat(rect(r.x, r.y + r.h - e, r.l, e), teinte),
  aplat(rect(r.x, r.y + e, e, r.h - 2 * e), teinte), aplat(rect(r.x + r.l - e, r.y + e, e, r.h - 2 * e), teinte),
];
const autour = (r: Rect, ecart: number): Rect => rect(r.x - ecart, r.y - ecart, r.l + 2 * ecart, r.h + 2 * ecart);
/* ST-10 · les traits fins : six filets de 1,2 mm tous les 12 mm au pied de la page gauche */
const TRAITS: Aplat[] = [0, 1, 2, 3, 4, 5].map((i) => aplat(rect(20, 204 + i * 12, 170, FILET), "accent"));
const PHOTO_FILETS: Rect = rect(245, 50, 140, 196), PHOTO_AZUR: Rect = rect(240, 42, 150, 200);

/* ─── Les MOTIFS (03/12, « formes, ce sont les motifs ») : toujours des rectangles, répétés. Chacun tient sur la page gauche, le titre
   dans un cartouche papier quand le motif couvre la page ; la photo en pleine page en face. ─── */
const suite = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/* ST-16 · le quadrillage : des filets fins tous les 30 mm */
const QUADRILLAGE: Aplat[] = [
  ...suite(6).map((i) => aplat(rect(30 + i * 30, HAUT, FILET_FIN, TOUTE_H), "aplatSourd")),
  ...suite(9).map((i) => aplat(rect(-FP, 30 + i * 30, PAGE_L + FP, FILET_FIN), "aplatSourd")),
];
/* ST-17 · le vichy : des bandes du clair de 21 mm tous les 42 mm dans les deux sens, leurs croisements dans le profond */
const PAS_VICHY = 42, BANDE_VICHY = 21;
const VICHY: Aplat[] = [
  ...suite(5).map((c) => aplat(rect(c === 0 ? -FP : c * PAS_VICHY, HAUT, c === 0 ? BANDE_VICHY + FP : BANDE_VICHY, TOUTE_H), "aplatClair")),
  ...suite(7).map((l) => aplat(rect(-FP, l === 0 ? -FP : l * PAS_VICHY, PAGE_L + FP, l === 0 ? BANDE_VICHY + FP : BANDE_VICHY), "aplatClair")),
  ...suite(7).flatMap((l) => suite(5).map((c) => aplat(rect(c === 0 ? -FP : c * PAS_VICHY, l === 0 ? -FP : l * PAS_VICHY, c === 0 ? BANDE_VICHY + FP : BANDE_VICHY, l === 0 ? BANDE_VICHY + FP : BANDE_VICHY), "aplatSourd"))),
];
/* ST-18 · les barres décalées (son épingle de papeterie rayée) : dix barres de 15 mm au pied de la page, de hauteurs inégales, deux couleurs */
const HAUTS_BARRES = [170, 200, 150, 215, 185];
const BARRES: Aplat[] = suite(10).map((i) => {
  const y = HAUTS_BARRES[i % HAUTS_BARRES.length];
  return aplat(rect(i === 0 ? -FP : i * 21, y, i === 0 ? 15 + FP : 15, PAGE_H + FP - y), i % 2 === 0 ? "aplatSourd" : "accent");
});
/* ST-19 · les carrés semés : des carrés de 12 mm en quinconce, trois rangs au pied de la page */
const CARRES: Aplat[] = suite(3).flatMap((l) => suite(l % 2 === 0 ? 6 : 5).map((c) => aplat(rect(20 + c * 30 + (l % 2 === 0 ? 0 : 15), 190 + l * 30, 12, 12), "accent")));
/* ST-20 · les croix : des petites croix (deux rectangles de 10 × 2 mm) tous les 35 mm, trois rangs au pied de la page */
const CROIX: Aplat[] = suite(3).flatMap((l) => suite(5).flatMap((c) => {
  const x = 35 + c * 35, y = 196 + l * 35;
  return [aplat(rect(x - 5, y - 1, 10, 2), "aplatSourd"), aplat(rect(x - 1, y - 5, 2, 10), "aplatSourd")];
}));
/* ST-21 · l'escalier : cinq marches de 42 mm qui montent vers le pli */
const ESCALIER: Aplat[] = suite(5).map((i) => aplat(rect(i === 0 ? -FP : i * 42, PAGE_H - (i + 1) * 42, i === 0 ? 42 + FP : 42, (i + 1) * 42 + FP), "aplatSourd"));

/* ─── Les MOTIFS DU TABLEAU « Couleurs » (03/12) : les épingles de motifs de Mathias (pin 33 à 50), seulement celles qui se font en
   rectangles. Les ronds (pois, demi-cercles), les vagues, les zébrures, les losanges et les diagonales attendent un essai Affinity. ─── */
/* ST-22 · l'écossais (pin 33, 34, 41) : sur le profond, des bandes d'accent de 10 mm tous les 42 mm, un carré du clair à chaque croisement */
const PAS_ECOSSAIS = 42, BANDE_ECOSSAIS = 10, DEBUT_ECOSSAIS = 16;
const ECOSSAIS: Aplat[] = [
  ...suite(5).map((c) => aplat(rect(DEBUT_ECOSSAIS + c * PAS_ECOSSAIS, HAUT, BANDE_ECOSSAIS, TOUTE_H), "accent")),
  ...suite(7).map((l) => aplat(rect(-FP, DEBUT_ECOSSAIS + l * PAS_ECOSSAIS, PAGE_L + FP, BANDE_ECOSSAIS), "accent")),
  ...suite(7).flatMap((l) => suite(5).map((c) => aplat(rect(DEBUT_ECOSSAIS + c * PAS_ECOSSAIS, DEBUT_ECOSSAIS + l * PAS_ECOSSAIS, BANDE_ECOSSAIS, BANDE_ECOSSAIS), "aplatClair"))),
];
/* ST-23 · les briques (pin 35, 36) : six rangs de 30 mm au bas de la page, des briques de 28 mm tous les 42 mm, chaque rang décalé d'un
   tiers (14 mm) sur le précédent : un décalage d'une demi-brique ferait un damier */
const BRIQUES: Aplat[] = suite(6).flatMap((l) => suite(7).map((c) => {
  const x = c * 42 - 42 + ((l * 14) % 42) + 8, y = 120 + l * 30;
  const x0 = Math.max(x, -FP), x1 = Math.min(x + 28, PAGE_L);
  return aplat(rect(x0, y, x1 - x0, l === 5 ? 30 + FP - 3 : 27), "aplatSourd");
})).filter((a) => a.l > 0);
/* ST-24 · la bordure damier (pin 40) : un rang de carrés de 10 mm, un sur deux, autour de la page droite */
const CASE_BORD = 10, BORD_X = 220, BORD_Y = 13.5, BORD_COLS = 19, BORD_RANGS = 27;
const BORDURE: Aplat[] = [
  ...suite(BORD_COLS).filter((c) => c % 2 === 0).flatMap((c) => [0, BORD_RANGS - 1].map((l) => aplat(rect(BORD_X + c * CASE_BORD, BORD_Y + l * CASE_BORD, CASE_BORD, CASE_BORD), "aplatSourd"))),
  ...suite(BORD_RANGS).filter((l) => l % 2 === 0 && l > 0 && l < BORD_RANGS - 1).flatMap((l) => [0, BORD_COLS - 1].map((c) => aplat(rect(BORD_X + c * CASE_BORD, BORD_Y + l * CASE_BORD, CASE_BORD, CASE_BORD), "aplatSourd"))),
];
/* ST-25 · les rayures décalées (pin 42) : trois rangs de 50 mm au bas de la page, des traits de 8 mm tous les 21 mm, un rang sur deux décalé */
const DECALEES: Aplat[] = suite(3).flatMap((l) => suite(10).map((c) => {
  const x = c * 21 + (l % 2 === 0 ? 4 : 14.5), y = 148.5 + l * 50;
  return aplat(rect(x, y, Math.min(8, PAGE_L - x), l === 2 ? PAGE_H + FP - y : 50), "aplatSourd");
})).filter((a) => a.l > 0);
/* ST-26 · le patchwork (pin 44) : sur le profond, des colonnes du clair de 15 mm tous les 30 mm, des bandes d'accent de 10 mm tous les 45 mm */
const PATCHWORK: Aplat[] = [
  ...suite(7).map((c) => aplat(rect(c * 30 + 7.5, HAUT, 15, TOUTE_H), "aplatClair")),
  ...suite(7).map((l) => aplat(rect(-FP, l * 45 + 10, PAGE_L + FP, 10), "accent")),
];
/* ST-27 · le liteau (pin 48) : deux groupes de trois filets (2, 1 et 2 mm) le long des bords de la page gauche, comme un torchon */
const LITEAU: Aplat[] = [14, 186].flatMap((x) => [aplat(rect(x, HAUT, 2, TOUTE_H), "aplatSourd"), aplat(rect(x + 4.5, HAUT, 1, TOUTE_H), "aplatSourd"), aplat(rect(x + 8, HAUT, 2, TOUTE_H), "aplatSourd")]);
/* ST-28 · le store (pin 39, 46) : de larges rayures de 20 mm tous les 40 mm en haut de toute la double, comme un store de café */
/* 03/12 (audit) : la dernière bande finissait pile à la coupe droite (x = 420) : elle va au fond perdu, comme la première */
const STORE: Aplat[] = suite(11).map((i) => aplat(rect(i === 0 ? -FP : i * 40, HAUT, i === 0 || i === 10 ? 20 + FP : 20, 64 + FP), "aplatSourd"));

/* ─── Les motifs à FORMES (03/12, pin 37, 43, 45, 49, 50 du tableau « Couleurs ») : des aplats à chemin (formes.ts), même boîte, même rôle ─── */
const forme = (r: Rect, teinte: Teinte, chemin: Chemin): Aplat => ({ ...r, teinte, chemin });
/* ST-29 · les pois (pin 50) : quatre rangs de pois de 12 mm tous les 30 mm au bas de la page gauche, un rang sur deux décalé */
const POIS: Aplat[] = suite(4).flatMap((l) => suite(l % 2 === 0 ? 7 : 6).map((c) => forme(rect(9 + c * 30 + (l % 2 === 0 ? 0 : 15), 186 + l * 26, 12, 12), "aplatSourd", ovale())));
/* ST-30 · les demi-cercles (pin 37) : trois rangs de dômes de 42 × 27 mm au bas de la page gauche, un rang sur deux décalé d'un demi ;
 * le rang décalé finit par un QUART de dôme à chaque bord (jamais un dôme à cheval sur le pli) */
const QUART_DOME: Chemin = [{ a: [0, 0], d: [KAPPA, 0] }, { a: [1, 1], g: [1, 1 - KAPPA] }, { a: [0, 1] }];
/* le même quart, sa boîte élargie de `FP` à gauche : la bande de fond perdu, puis la courbe intacte */
const F_DOME = FP / (21 + FP);
const QUART_DOME_FP: Chemin = [{ a: [0, 0] }, { a: [F_DOME, 0], d: [F_DOME + KAPPA * (1 - F_DOME), 0] }, { a: [1, 1], g: [1, 1 - KAPPA] }, { a: [0, 1] }];
const DOMES: Aplat[] = suite(3).flatMap((l) => {
  const y = 219 + l * 27;
  if (l % 2 === 0) return suite(5).map((c) => forme(rect(c * 42, y, 42, 27), "aplatSourd", demiDisque("haut")));
  /* 03/12 (audit) : le quart de dôme de gauche a un côté droit sur la coupe : sa boîte part du fond perdu (sinon liseré blanc) */
  return [forme(rect(-FP, y, 21 + FP, 27), "aplatSourd", QUART_DOME_FP), ...suite(4).map((c) => forme(rect(21 + c * 42, y, 42, 27), "aplatSourd", demiDisque("haut"))),
    forme(rect(189, y, 21, 27), "aplatSourd", miroirChemin(QUART_DOME))];
});
/* ST-31 · les vagues (pin 43) : six bandes de 8 mm qui ondulent de haut en bas (12 mm d'amplitude, quatre ondulations) sur la page gauche */
const VAGUES: Aplat[] = suite(6).map((i) => forme(rect(4 + i * 35, HAUT, 20, TOUTE_H), "aplatSourd", vague(4, 0.4)));
/* ST-32 · les losanges (pin 45) : trois rangs de losanges de 30 × 42 mm au bas de la page gauche, un rang sur deux décalé, en arlequin ;
 * le rang décalé finit par un DEMI-losange (un triangle) à chaque bord */
const DEMI_LOSANGE: Chemin = polygone([[0, 0], [1, 0.5], [0, 1]]);
const F_LOS = FP / (15 + FP);
const DEMI_LOSANGE_FP: Chemin = polygone([[0, 0], [F_LOS, 0], [1, 0.5], [F_LOS, 1], [0, 1]]);
const LOSANGES: Aplat[] = suite(3).flatMap((l) => {
  const y = 171 + l * 42;
  if (l % 2 === 0) return suite(7).map((c) => forme(rect(c * 30, y, 30, 42), "aplatSourd", losange()));
  /* 03/12 (audit) : le demi-losange de gauche a un côté droit sur la coupe : sa boîte part du fond perdu (sinon liseré blanc) */
  return [forme(rect(-FP, y, 15 + FP, 42), "aplatSourd", DEMI_LOSANGE_FP), ...suite(6).map((c) => forme(rect(15 + c * 30, y, 30, 42), "aplatSourd", losange())),
    forme(rect(195, y, 15, 42), "aplatSourd", miroirChemin(DEMI_LOSANGE))];
});
/* ST-33 · les diagonales (pin 49) : des bandes de 12 mm tous les 30 mm à 45°, coupées aux bords (fond perdu compris) de la page gauche */
const ZONE_DIAG: Rect = rect(-FP, HAUT, PAGE_L + FP, TOUTE_H);
const DIAGONALES: Aplat[] = suite(18).flatMap((i) => {
  const x0 = -310 + i * 30, e = 12 * Math.SQRT2;
  const brute = couperParRect([[x0, 310], [x0 + e, 310], [x0 + e + 320, -10], [x0 + 320, -10]], ZONE_DIAG);
  const coupe = brute?.map(([px, py]): PointForme => [Math.round(px * 1000) / 1000, Math.round(py * 1000) / 1000]);
  if (!coupe) return [];
  /* au millième de mm : la coupe ne doit pas sortir du fond perdu d'un bruit de virgule flottante */
  const xs = coupe.map((p) => p[0]), ys = coupe.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys), l = Math.max(...xs) - x, h = Math.max(...ys) - y;
  if (l < 1 || h < 1) return [];
  return [forme(rect(x, y, l, h), "aplatSourd", polygone(coupe.map(([px, py]): PointForme => [(px - x) / l, (py - y) / h])))];
});

export const TEMPLATES_STYLES: readonly Template[] = [
  /* La demi-page : le profond à gauche, le clair à droite, la photo à cheval sur les deux ; chaque texte dans la couleur d'en face. */
  st("ST-01", "Demi-page", [
    photo(rect(135, 40, 150, 200)),
    texte(rect(20, 252, 105, 24), 10, SUR_PROFOND),
    titre(rect(295, 250, 105, 26), 30, SUR_CLAIR),
  ], { fond: { gauche: "aplatSourd", droite: "aplatClair" } }),

  /* La demi-page à deux photos : une par couleur, loin du pli. */
  st("ST-02", "Demi-page, deux photos", [
    photo(rect(30, 40, 150, 200)), photo(rect(240, 40, 150, 200)),
    texte(rect(30, 252, 150, 24), 10, SUR_PROFOND),
    titre(rect(240, 250, 150, 26), 30, SUR_CLAIR),
  ], { fond: { gauche: "aplatSourd", droite: "aplatClair" } }),

  /* Le bandeau : la photo sur toute la double, un tiers de profond au pied, un filet épais d'accent entre les deux. */
  st("ST-03", "Bandeau", [
    photo(rect(-FP, HAUT, TOUTE_L, 198 + FP)),
    titre(rect(20, 216, 170, 44), 40, SUR_PROFOND),
    texte(rect(230, 220, 170, 50), 10, SUR_PROFOND),
  ], { decor: [aplat(rect(-FP, 198, TOUTE_L, PAGE_H - 198 + FP), "aplatSourd"), aplat(rect(-FP, 198, TOUTE_L, 3), "accent")] }),

  /* Le bloc décalé : un rectangle du PROFOND sous la photo, décalé de 22 mm vers le haut et la droite ; le texte en face. Ni l'accent
     (réglé pour se lire en titre, il vire au kaki quand il est clair à l'origine) ni le clair (invisible sur le papier quand il est très
     pâle) : les deux essayés sur le rendu du 02/12. */
  st("ST-04", "Bloc décalé", [
    photo(rect(240, 52, 128, 176)),
    titre(rect(240, 244, 160, 26), 30),
    texte(rect(20, 52, 150, 70), 11),
  ], { decor: [aplat(rect(262, 30, 128, 176), "aplatSourd")] }),

  /* Le damier : le titre et le texte en haut de la page gauche, le damier à son pied, la photo en pleine page en face. */
  st("ST-05", "Damier", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 150, 70), 11),
  ], { decor: DAMIER }),

  /* Les rayures : la page gauche rayée, une photo à bord blanc posée dessus, le titre dans un cartouche papier ; une pleine page en face. */
  st("ST-06", "Rayures", [
    photo(rect(45, 30, 120, 160), { bord: 4 }), photo(PLEINE_D),
    titre(rect(40, 214, 130, 30), 30, SUR_CLAIR),
  ], { decor: [...RAYURES, aplat(rect(30, 204, 150, 52), "papier")] }),

  /* La marinière : la photo en haut de la double, des bandes dessous, le titre dans un cartouche papier à cheval sur les bandes. */
  st("ST-07", "Marinière", [
    photo(rect(-FP, HAUT, TOUTE_L, 166 + FP)),
    titre(rect(232, 204, 166, 34), 36, SUR_CLAIR),
  ], { decor: [...MARINIERE, aplat(rect(222, 196, 186, 50), "papier")] }),

  /* Le ruban : une bande de profond au bord extérieur de la page gauche, doublée d'un filet d'accent ; la photo en pleine page en face. */
  st("ST-08", "Ruban", [
    photo(PLEINE_D),
    titre(rect(52, 60, 140, 34), 36, SUR_CLAIR),
    texte(rect(52, 108, 130, 70), 11),
  ], { decor: [aplat(rect(-FP, HAUT, 30 + FP, TOUTE_H), "aplatSourd"), aplat(rect(30, HAUT, 4, TOUTE_H), "accent")] }),

  /* L'affiche : la double en profond, la photo dans sa marge, le titre en clair dessous. */
  st("ST-09", "Affiche", [
    photo(rect(15, 15, 390, 215)),
    titre(rect(15, 244, 185, 36), 38, SUR_PROFOND),
    texte(rect(230, 248, 175, 30), 10, SUR_PROFOND),
  ], { fond: { gauche: "aplatSourd", droite: "aplatSourd" } }),

  /* Les traits fins : le titre et le texte en haut de la page gauche, six filets d'accent à son pied, la photo en pleine page en face. */
  st("ST-10", "Traits fins", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 150, 70), 11),
  ], { decor: TRAITS }),

  /* Le filet cadre : un contour fin du profond à 12 mm des bords de la page gauche, le titre et le texte dedans ; une pleine page en face. */
  st("ST-11", "Filet cadre", [
    photo(PLEINE_D),
    titre(rect(30, 100, 150, 40), 38, SUR_CLAIR),
    texte(rect(30, 156, 150, 60), 11),
  ], { decor: cadreFilet(rect(12, 12, 186, 273), FILET, "aplatSourd") }),

  /* Le double filet : deux contours autour de la photo, un franc et un fin ; le titre et le texte sur la page d'en face. */
  st("ST-12", "Double filet", [
    photo(PHOTO_FILETS),
    titre(rect(20, 100, 170, 40), 38, SUR_CLAIR),
    texte(rect(20, 156, 150, 60), 11),
  ], { decor: [...cadreFilet(autour(PHOTO_FILETS, 6), FILET, "aplatSourd"), ...cadreFilet(autour(PHOTO_FILETS, 10), FILET_FIN, "aplatSourd")] }),

  /* Le filet autour de la photo, sur fond clair : la couverture « Côte d'Azur » de Mathias (BJ-A09, filet mesuré ≈ 1,2 mm), en double. */
  st("ST-13", "Filet sur fond clair", [
    photo(PHOTO_AZUR),
    titre(rect(20, 100, 170, 44), 40, SUR_CLAIR),
    texte(rect(20, 166, 150, 60), 11, SUR_CLAIR),
  ], { fond: { gauche: "aplatClair", droite: "aplatClair" }, decor: [...cadreFilet(autour(PHOTO_AZUR, 5), FILET, "aplatSourd"), aplat(rect(20, 152, 40, FILET), "aplatSourd")] }),

  /* La gélule : une photo aux bouts ronds sur le profond, le titre sur le clair en face. */
  st("ST-14", "Gélule", [
    photo(rect(250, 34, 130, 229), { rayon: 65 }),
    titre(rect(20, 100, 170, 40), 38, SUR_CLAIR),
    texte(rect(20, 156, 150, 60), 11, SUR_CLAIR),
  ], { fond: { gauche: "aplatClair", droite: "aplatSourd" } }),

  /* Le médaillon : une photo ronde sur le profond, son titre dessous en clair ; une pleine page en face. */
  st("ST-15", "Médaillon", [
    photo(rect(35, 40, 140, 140), { rayon: 70 }), photo(PLEINE_D),
    titre(rect(20, 200, 170, 34), 34, SUR_PROFOND),
    texte(rect(35, 244, 140, 30), 10, SUR_PROFOND),
  ], { fond: { gauche: "aplatSourd" } }),

  /* Le quadrillage : la page gauche quadrillée de filets fins, le titre dans un cartouche papier calé sur la grille. */
  st("ST-16", "Quadrillage", [
    photo(PLEINE_D),
    titre(rect(40, 134, 130, 32), 34, SUR_CLAIR),
  ], { decor: [...QUADRILLAGE, aplat(rect(30, 120, 150 + FILET_FIN, 60 + FILET_FIN), "papier")] }),

  /* Le vichy : la page gauche à carreaux, le titre dans un cartouche papier. */
  st("ST-17", "Vichy", [
    photo(PLEINE_D),
    titre(rect(31, 121, 148, 32), 34, SUR_CLAIR),
  ], { decor: [...VICHY, aplat(rect(21, 105, 168, 63), "papier")] }),

  /* Les barres décalées : le titre en haut, les barres de deux couleurs au pied de la page. */
  st("ST-18", "Barres décalées", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 100, 50), 11),
  ], { decor: BARRES }),

  /* Les carrés semés : le titre en haut, un semis de carrés d'accent au pied de la page. */
  st("ST-19", "Carrés semés", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 100, 50), 11),
  ], { decor: CARRES }),

  /* Les croix : le titre en haut, trois rangs de petites croix au pied de la page. */
  st("ST-20", "Croix", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 100, 50), 11),
  ], { decor: CROIX }),

  /* L'escalier : le titre en haut à gauche, cinq marches du profond qui montent vers le pli. */
  st("ST-21", "Escalier", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 100, 50), 11),
  ], { decor: ESCALIER }),

  /* L'écossais : la page gauche en tartan sur le profond, le titre dans un cartouche papier. */
  st("ST-22", "Écossais", [
    photo(PLEINE_D),
    titre(rect(36, 125, 138, 32), 34, SUR_CLAIR),
  ], { fond: { gauche: "aplatSourd" }, decor: [...ECOSSAIS, aplat(rect(26, 110, 158, 62), "papier")] }),

  /* Les briques : le titre en haut, six rangs de briques décalées au bas de la page. */
  st("ST-23", "Briques", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 100, 26), 11),
  ], { decor: BRIQUES }),

  /* La bordure damier : la photo dans un cadre de carrés sur le clair, le titre et le texte en face sur le papier. */
  st("ST-24", "Bordure damier", [
    photo(rect(235, 28.5, 160, 240)),
    titre(rect(20, 100, 170, 40), 38, SUR_CLAIR),
    texte(rect(20, 156, 150, 60), 11),
  ], { fond: { droite: "aplatClair" }, decor: BORDURE }),

  /* Les rayures décalées : le titre sur le clair en haut, trois rangs de traits décalés au bas de la page. */
  st("ST-25", "Rayures décalées", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 100, 50), 11, SUR_CLAIR),
  ], { fond: { gauche: "aplatClair" }, decor: DECALEES }),

  /* Le patchwork : la page gauche en carreaux de trois couleurs, le titre dans un cartouche papier. */
  st("ST-26", "Patchwork", [
    photo(PLEINE_D),
    titre(rect(32, 130, 146, 32), 34, SUR_CLAIR),
  ], { fond: { gauche: "aplatSourd" }, decor: [...PATCHWORK, aplat(rect(22, 115, 166, 62), "papier")] }),

  /* Le liteau : la page gauche sur le clair, bordée de filets de torchon, le titre au milieu. */
  st("ST-27", "Liteau", [
    photo(PLEINE_D),
    titre(rect(34, 110, 142, 40), 38, SUR_CLAIR),
    texte(rect(34, 162, 142, 50), 11, SUR_CLAIR),
  ], { fond: { gauche: "aplatClair" }, decor: LITEAU }),

  /* Le store : des rayures larges en haut de toute la double, le titre à gauche, la photo à droite sous le store. */
  st("ST-28", "Store", [
    photo(rect(225, 78, 185, 209)),
    titre(rect(20, 100, 170, 40), 38, SUR_CLAIR),
    texte(rect(20, 156, 150, 60), 11),
  ], { decor: STORE }),

  /* Les pois : le titre en haut, quatre rangs de pois au bas de la page. */
  st("ST-29", "Pois", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 100, 50), 11),
  ], { decor: POIS }),

  /* Les demi-cercles : le titre sur le clair en haut, trois rangs de dômes au bas de la page. */
  st("ST-30", "Demi-cercles", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 100, 50), 11, SUR_CLAIR),
  ], { fond: { gauche: "aplatClair" }, decor: DOMES }),

  /* Les vagues : la page gauche sur le clair, traversée de vagues, le titre dans un cartouche papier. */
  st("ST-31", "Vagues", [
    photo(PLEINE_D),
    titre(rect(40, 125, 125, 32), 34, SUR_CLAIR),
  ], { fond: { gauche: "aplatClair" }, decor: [...VAGUES, aplat(rect(30, 110, 145, 62), "papier")] }),

  /* Les losanges : le titre en haut, trois rangs de losanges en arlequin au bas de la page. */
  st("ST-32", "Losanges", [
    photo(PLEINE_D),
    titre(rect(20, 36, 170, 34), 38, SUR_CLAIR),
    texte(rect(20, 84, 100, 50), 11),
  ], { decor: LOSANGES }),

  /* Les diagonales : la page gauche rayée en biais sur le clair, le titre dans un cartouche papier. */
  st("ST-33", "Diagonales", [
    photo(PLEINE_D),
    titre(rect(36, 125, 138, 32), 34, SUR_CLAIR),
  ], { fond: { gauche: "aplatClair" }, decor: [...DIAGONALES, aplat(rect(26, 110, 158, 62), "papier")] }),
];
