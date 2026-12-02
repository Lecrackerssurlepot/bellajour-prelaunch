/**
 * Les doubles STYLE (02/12) : des fonds qui ne sont pas (que) des aplats unis. Demi-page, bandeau, bloc décalé, damier, rayures,
 * marinière, ruban, affiche : chacun n'est fait que de RECTANGLES et de textes, ce que l'export sait déjà rendre (D28 : aplats et
 * fonds de page relus fidèlement par Affinity). Recherche d'origine et planche : `design-explorations/couleurs-2026-12-02/`
 * (`STYLES-HORS-APLATS.md`, styles S02, S04, S05, S08 à S10, S18, S20). Fiche : `docs/moteur/couches/C24-doubles-style.md`.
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
];
