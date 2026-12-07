/**
 * L'export PDF pour Canva (11/11) : le magazine en un PDF que Canva importe en design modifiable
 * (photos déplaçables, textes réécrits, aplats). Affinity garde l'IDML (`idml.ts`) ; ici, rien ne
 * se relie : chaque photo est RECADRÉE à son cadre et posée dans le PDF.
 *
 * Le format est celui des magazines que Mathias a finis dans Canva (Marjorie, Klervie, Lara, relus
 * le 11/11) : la planche 0 en page seule 216 × 303, les suivantes en doubles 426 × 303, fond perdu
 * de 3 mm compris (jamais au pli d'une double). Une page = une planche de l'outil.
 *
 * Deux temps :
 * - `planPdf` (pur) : les pages et, pour chacune, ses objets dans l'ordre de l'IDML (aplats, puis
 *   photos et textes dans l'ordre des calques), en mm repère planche. `cle` nomme chaque photo posée :
 *   le navigateur fabrique son JPEG recadré (`decoupe`) et le rend sous cette clé ;
 * - `ecrirePdf` : pdf-lib écrit le tout. Textes en Helvetica (l'Arial de l'IDML pour Canva) ; SOUS UN STYLE (lot C), dans la
 *   police de la paire, EMBARQUÉE (pdf-lib + @pdf-lib/fontkit, sous-ensemble des seuls caractères écrits), interlignage et première
 *   ligne de base tirés des métriques de la police. Rotation autour du centre, coins arrondis par découpe, bord blanc intérieur.
 *
 * Module pur : ni réseau, ni DOM, ni horloge (`updateMetadata: false`, aucune date écrite).
 */

import fontkit from "@pdf-lib/fontkit";
import {
  BlendMode,
  PDFDocument,
  PDFName,
  PDFRawStream,
  StandardFonts,
  appendBezierCurve,
  clip,
  closePath,
  concatTransformationMatrix,
  endPath,
  lineTo,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setCharacterSpacing,
  setLineWidth,
  setStrokingRgbColor,
  setTextRenderingMode,
  stroke,
  TextRenderingMode,
  type PDFFont,
  type PDFOperator,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import { FOND_PERDU, PAGE_H, PAGE_L, PLANCHE_L, PT_PAR_MM, boiteCouverture, type Rect } from "./geometrie";
import { INTERLIGNE_COUVERTURE, cadresCouverture, contenuImprime, decorCouverture, type Couverture } from "./couverture";
import { FLOU_MARGE_SIGMAS, cadrer, dimsOrientees, flouDe, matriceOrientation, type Recadrage } from "./recadrage";
import { cadrageDuCadre, unionsDesGroupes } from "./doublons";
import { segments, type Chemin } from "./formes";
import { cadresDe, coteSeul, decorDe, dispositionDe, type CoteSeul, type Disposition, type Magazine, type Planche, type TexteCadre } from "./magazine";
import type { Aplat, Cadre, Teinte } from "./types";
import { AVANCE_FINE_EM, paireParId, policeParId, premiereBase, roleDeTeinte, teinteAncienne, texteSousStyle, texteStyle, texteTypo, type StyleMagazine } from "./style";
import { hexVersRgb } from "./nuancier";
import { masquePose, type Detourage } from "./detourage";
import { OMBRE_DOUCE } from "./signatures";
import { hexDeCouleur, piecesDuFond, type CouleurLibre } from "./couleursLibres";
import { piecesDeCoupe, reservesDuTexte } from "./fondsRegles";
import { aplatsMotifsPlanche } from "./motifsFond";
import { FINE } from "./francais";
import { contenuForme, miseDuTexte, posesDesLignes, rotationTexte, texteStyleDuTexte, type MiseDuTexte } from "./formeTexte";

const K = PT_PAR_MM;

/** La résolution visée des photos recadrées : au-delà, le fichier grossit sans rien gagner à l'impression. */
export const DPI_PDF = 300;
export const QUALITE_JPEG_PDF = 0.88;
/** L'interligne de l'écran (`.ed-txt`, line-height 1.15) et sa première ligne de base (Arial : 0,905 + demi-interligne). */
export const INTERLIGNE = 1.15;
const PREMIERE_BASE = 0.92;
/** Le retrait horizontal de l'écran : 0,15 % de la planche. */
const RETRAIT_TEXTE = PLANCHE_L * 0.0015;

/** Lot C : ce que le style fait d'un texte, prêt à écrire (la police par son id, la couleur en hexa, le corps à l'échelle du gabarit). */
export type StyleTextePdf = { police: string; graisse: number; corps: number; interligne: number; capitales: boolean; approche: number; couleur: string };

export type ObjetPdf =
  /** Lot G : le FOND de couleur d'une page ou d'une double (`Planche.fond`), sous les aplats du gabarit : la couleur en hexa, et ce
   *  qui a été choisi (un rôle ou l'hexa). */
  | { type: "fond"; rect: Rect; couleur: string; teinte: CouleurLibre }
  /** `couleur` : la couleur du RÔLE sous un style (absente : la teinte d'avant). */
  | { type: "aplat"; rect: Rect; teinte: Teinte; couleur?: string; chemin?: Chemin }
  /** `couleurBord` : la couleur du bord intérieur, en hexa : celle CHOISIE pour ce cadre (habillage, `Cadre.couleurBord`), sinon le papier du
   *  style (absente : blanc). `groupe` (habillage) : le rectangle commun des fenêtres d'un groupe (doublons.ts), même repère que le cadre. */
  | { type: "photo"; cle: string; cadre: Cadre; photoId: string | null; recadrage: Recadrage; couleurBord?: string; groupe?: Rect;
      /** Détourage (01/12 nuit) : le masque posé sur la photo droite (detourage.ts) ; le PDF le porte en masque doux (SMask). */
      detourage?: Detourage }
  /** `interligne` (lot B) : celui de la couverture (120 %, comme Affinity) ; absent = celui de l'écran (`INTERLIGNE`). `style` (lot C) : sous un style, le contenu est déjà celui qu'on écrit (typographie française, capitales). */
  | { type: "texte"; cadre: Cadre; contenu: string; taille: number; gras: boolean; interligne?: number; style?: StyleTextePdf;
      /** Lot G, sans style : la couleur CHOISIE pour ce texte, en hexa (absente : le noir, ou le blanc du gabarit). Sous un style, elle est dans `style.couleur`. */
      couleur?: string;
      /** Habillage (01/12 soir) : le contour des lettres (mm, hexa) ; `reserve` : les lettres vides, seul le contour est tracé. */
      contour?: { mm: number; couleur: string; reserve: boolean };
      /** 02/12 (formeTexte.ts) : la MISE d'un texte déformé (échelles, alignement, calage, approche et interligne effectifs). Absente : l'écriture d'avant. */
      mise?: MiseDuTexte };

/** Une page du PDF : sa boîte en mm repère planche (fond perdu compris) et ce qu'elle porte. `fond` : le papier teinté du style (absent : blanc). */
export type PagePdf = { boite: Rect; objets: ObjetPdf[]; fond?: string };

/** La planche 0 : page droite seule, fond perdu sur ses quatre bords (216 × 303). */
export const BOITE_PAGE_SEULE: Rect = { x: PAGE_L - FOND_PERDU, y: -FOND_PERDU, l: PAGE_L + 2 * FOND_PERDU, h: PAGE_H + 2 * FOND_PERDU };
/** La dernière page (lot E) : page gauche seule, fond perdu sur ses quatre bords, 216 × 303 comme la première. */
export const BOITE_DERNIERE_PAGE: Rect = { x: -FOND_PERDU, y: -FOND_PERDU, l: PAGE_L + 2 * FOND_PERDU, h: PAGE_H + 2 * FOND_PERDU };
/** Une double : la planche et son fond perdu extérieur. */
export const BOITE_DOUBLE: Rect = { x: -FOND_PERDU, y: -FOND_PERDU, l: PLANCHE_L + 2 * FOND_PERDU, h: PAGE_H + 2 * FOND_PERDU };

/** Les dispositions d'une planche et leur cible : le même parcours que l'IDML. */
function partsDe(p: Planche, seul: CoteSeul | null): { d: Disposition; cible: "double" | "gauche" | "droite" }[] {
  if (seul) {
    const d = dispositionDe(p, seul);
    return d ? [{ d, cible: seul }] : [];
  }
  if (p.mode === "double") return p.double ? [{ d: p.double, cible: "double" }] : [];
  return [
    ...(p.gauche ? [{ d: p.gauche, cible: "gauche" as const }] : []),
    ...(p.droite ? [{ d: p.droite, cible: "droite" as const }] : []),
  ];
}

/** Le style qui s'applique : celui du magazine si sa paire est encore au catalogue, sinon aucun (le rendu d'avant). */
const styleActif = (m: Magazine): StyleMagazine | null => (m.style && paireParId(m.style.paire) ? m.style : null);

/** Les pages du PDF, une par planche. Un magazine vide donne une page seule vide. */
export function planPdf(magazine: Magazine): PagePdf[] {
  const planches = magazine.planches.length > 0 ? magazine.planches : [{ id: "pl-1", mode: "pages" as const, double: null, gauche: null, droite: null }];
  const sty = styleActif(magazine);
  return planches.map((p, i) => {
    const seul = coteSeul(magazine, i);
    const parts = partsDe(p, seul);
    /* lot G : le fond de la planche d'abord (la page seule déborde aussi côté pli : ses quatre fonds perdus), puis les aplats du gabarit */
    const aplatPdf = (a: Aplat): ObjetPdf => ({
      type: "aplat", rect: a.chemin ? rectSeul(a) : a, teinte: a.teinte, ...(sty ? { couleur: sty.couleurs[roleDeTeinte(a.teinte)] } : {}), ...(a.chemin ? { chemin: a.chemin } : {}),
    });
    const objets: ObjetPdf[] = [
      ...[...piecesDuFond(p.fond, seul, { perdu: true, pliPerdu: true }, p.bande), ...piecesDeCoupe(p, seul, { perdu: true, pliPerdu: true })].map((f): ObjetPdf => ({ type: "fond", rect: f.rect, couleur: hexDeCouleur(f.couleur, sty), teinte: f.couleur })),
      /* 04/12 : le motif de fond, entre le fond de couleur et les aplats du gabarit ; la réserve unie sous ses textes (CG-132) */
      ...aplatsMotifsPlanche(p.motif, seul, p.bande).map(aplatPdf),
      ...reservesDuTexte(p, seul).map((f): ObjetPdf => ({ type: "fond", rect: f.rect, couleur: hexDeCouleur(f.couleur, sty), teinte: f.couleur })),
      ...parts.flatMap(({ d, cible }) => decorDe(d, cible)).map(aplatPdf),
    ];
    let n = 0;
    for (const { d, cible } of parts) {
      let iP = 0, iT = 0;
      const tous = cadresDe(d, cible);
      /* habillage : les fenêtres d'un groupe (doublons.ts) se découpent dans leur rectangle commun */
      const unions = unionsDesGroupes(tous.filter((c) => c.role === "photo"));
      for (const cadre of tous) {
        if (cadre.role === "photo") {
          const a = d.photos[iP++];
          const u = cadre.groupe ? unions.get(cadre.groupe) : undefined;
          const bord = cadre.couleurBord ? { couleurBord: hexDeCouleur(cadre.couleurBord, sty) } : sty ? { couleurBord: sty.couleurs.papier } : {};
          objets.push({ type: "photo", cle: `${i}-${n++}`, cadre, photoId: a?.photoId ?? null, recadrage: a?.recadrage ?? { zoom: 1, dx: 0, dy: 0 }, ...bord, ...(u ? { groupe: u } : {}), ...(a?.detourage ? { detourage: a.detourage } : {}) });
        } else {
          const t = d.textes[iT++];
          const contenu = t?.contenu ?? "", taille = t?.taille ?? cadre.taille ?? 10, gras = t?.gras ?? cadre.gras ?? false;
          if (!contenu.trim()) continue; /* lot R (D2) : un cadre de texte vide n'est jamais exporté (le mot-repère reste à l'écran) */
          /* 02/12 : un texte qui porte une forme ou une police prend son propre chemin ; sans elles, celui d'avant, octet pour octet */
          if (t && (t.forme || t.police)) { objets.push(objetTexteForme(sty, cadre, t, contenu, taille, gras)); continue; }
          const ts = sty ? texteStyle(sty, cadre.role, taille, t?.couleur ?? cadre.couleur, { contenu, l: cadre.l, h: cadre.h }) : null;
          /* habillage : le contour d'un texte, sa couleur en hexa (le rôle lu dans le style, ou dans les couleurs d'origine) */
          const contour = t?.contour ? { contour: { mm: t.contour.mm, couleur: hexDeCouleur(t.contour.couleur, sty), reserve: t.contour.reserve === true } } : {};
          objets.push(ts
            ? { type: "texte", cadre, contenu: texteSousStyle(contenu, ts), taille, gras, style: { police: ts.police.id, graisse: ts.graisse, corps: ts.corps, interligne: ts.interligne, capitales: ts.capitales, approche: ts.approche, couleur: ts.couleur }, ...contour }
            : { type: "texte", cadre, contenu, taille, gras, ...(t?.couleur ? { couleur: hexDeCouleur(t.couleur, null) } : {}), ...contour });
        }
      }
    }
    return { boite: seul === "droite" ? BOITE_PAGE_SEULE : seul === "gauche" ? BOITE_DERNIERE_PAGE : BOITE_DOUBLE, objets, ...(sty && sty.couleurs.papier !== "#ffffff" ? { fond: sty.couleurs.papier } : {}) };
  });
}

/**
 * 02/12 : l'objet d'un texte qui porte une forme (formeTexte.ts) ou une police : le style du texte (`texteStyleDuTexte` : police, approche,
 * interligne, capitales, corps ajusté dans la boîte virtuelle), le texte tel qu'il s'écrit (`contenuForme`), la rotation augmentée du biais,
 * et la mise. Sans style ni police, le chemin Helvetica, avec la mise.
 */
function objetTexteForme(sty: StyleMagazine | null, cadre: Cadre, t: TexteCadre, contenu: string, taille: number, gras: boolean): Extract<ObjetPdf, { type: "texte" }> {
  const forme = t.forme ?? null;
  const role = cadre.role === "photo" ? "texte" : cadre.role;
  const ts = texteStyleDuTexte(sty, role, taille, t.couleur ?? cadre.couleur, t, cadre, contenu, true);
  const rotation = rotationTexte(cadre.rotation, forme);
  const c: Cadre = rotation !== (cadre.rotation || 0) ? { ...cadre, rotation } : cadre;
  const contour = t.contour ? { contour: { mm: t.contour.mm, couleur: hexDeCouleur(t.contour.couleur, sty), reserve: t.contour.reserve === true } } : {};
  const mise = miseDuTexte(forme, ts);
  if (ts) {
    return { type: "texte", cadre: c, contenu: contenuForme(sty ? texteTypo(contenu) : contenu, forme, ts.capitales), taille, gras,
      style: { police: ts.police.id, graisse: ts.graisse, corps: ts.corps, interligne: ts.interligne, capitales: ts.capitales, approche: ts.approche, couleur: ts.couleur },
      ...contour, ...(mise ? { mise } : {}) };
  }
  return { type: "texte", cadre: c, contenu: contenuForme(contenu, forme, false), taille, gras, ...(t.couleur ? { couleur: hexDeCouleur(t.couleur, null) } : {}), ...contour, ...(mise ? { mise } : {}) };
}

/** Les polices que le plan demande (une par famille et graisse) : ce que le navigateur doit lire pour que le PDF les embarque. */
export function policesDuPlan(pages: readonly PagePdf[]): { id: string; graisse: number }[] {
  const vus = new Map<string, { id: string; graisse: number }>();
  for (const pg of pages) for (const o of pg.objets) if (o.type === "texte" && o.style) vus.set(`${o.style.police}|${o.style.graisse}`, { id: o.style.police, graisse: o.style.graisse });
  return [...vus.values()];
}
/** La clé d'une police dans la table des octets que reçoit `ecrirePdf`. */
export const clePolice = (id: string, graisse: number): string => `${id}|${graisse}`;

/**
 * Lot B : la page de la COUVERTURE, à part (un fichier à elle) : 4e · dos · 1re, boîte 426 + dos × 303 (fond perdu de
 * 3 mm sur les quatre bords), le dos peint de sa couleur. Les clés de ses photos commencent par « c- » : elles ne se
 * mêlent jamais à celles de l'intérieur. La couverture reçue est prête (`couverturePourExport`).
 * Lot C : `style` (celui du magazine) donne à la couverture les polices, les couleurs par rôle et le papier de l'intérieur.
 */
export function planPdfCouverture(couverture: Couverture, dosMm: number, style?: StyleMagazine | null): PagePdf {
  const sty = style && paireParId(style.paire) ? style : null;
  const objets: ObjetPdf[] = decorCouverture(couverture, dosMm).map((a): ObjetPdf => ({ type: "aplat", rect: a, teinte: a.teinte, ...(sty ? { couleur: sty.couleurs[roleDeTeinte(a.teinte)] } : {}) }));
  let iP = 0, iT = 0;
  for (const { face: _f, motTitre: _m, repeter, ...cadre } of cadresCouverture(couverture, dosMm)) {
    void _f; void _m;
    if (cadre.role === "photo") {
      const a = couverture.photos[iP];
      /* 03/12 (CG-46) : un gabarit de couverture à filet teinté porte la couleur de son bord (`couleurBord`) ; sans elle, le papier, comme avant */
      const bord = cadre.couleurBord ? { couleurBord: hexDeCouleur(cadre.couleurBord, sty) } : sty ? { couleurBord: sty.couleurs.papier } : {};
      objets.push({ type: "photo", cle: `c-${iP}`, cadre, photoId: a?.photoId ?? null, recadrage: a?.recadrage ?? { zoom: 1, dx: 0, dy: 0 }, ...bord });
      iP++;
    } else {
      const t = couverture.textes[iT++];
      const contenu = contenuImprime(t?.contenu ?? "", { repeter }), taille = t?.taille ?? cadre.taille ?? 10, gras = t?.gras ?? cadre.gras ?? false;
      if (!contenu.trim()) continue; /* lot R (D2) : un cadre de texte vide n'est jamais exporté (la couverture non plus) */
      /* 03/12 v3 (CG-60, réglage `couverturesV3`) : un texte de couverture qui porte une forme ou une police (le mot-titre centré dans sa
         police display) prend le chemin des textes déformés de l'intérieur ; sans elles, celui d'avant, octet pour octet */
      if (t && (t.forme || t.police)) { objets.push({ ...objetTexteForme(sty, cadre, t, contenu, taille, gras), interligne: INTERLIGNE_COUVERTURE }); continue; }
      const ts = sty ? texteStyle(sty, cadre.role, taille, t?.couleur ?? cadre.couleur) : null;
      objets.push(ts
        ? { type: "texte", cadre, contenu: texteSousStyle(contenu, ts), taille, gras, interligne: INTERLIGNE_COUVERTURE, style: { police: ts.police.id, graisse: ts.graisse, corps: ts.corps, interligne: ts.interligne, capitales: ts.capitales, approche: ts.approche, couleur: ts.couleur } }
        : { type: "texte", cadre, contenu, taille, gras, interligne: INTERLIGNE_COUVERTURE, ...(t?.couleur ? { couleur: hexDeCouleur(t.couleur, null) } : {}) });
    }
  }
  return { boite: boiteCouverture(dosMm), objets, ...(sty && sty.couleurs.papier !== "#ffffff" ? { fond: sty.couleurs.papier } : {}) };
}

/** Les photos posées du plan, chacune avec ses cadres : le navigateur lit une photo une fois pour tous ses cadres. */
export function photosDuPlan(pages: PagePdf[]): Map<string, Extract<ObjetPdf, { type: "photo" }>[]> {
  const m = new Map<string, Extract<ObjetPdf, { type: "photo" }>[]>();
  for (const pg of pages) for (const o of pg.objets) if (o.type === "photo" && o.photoId) m.set(o.photoId, [...(m.get(o.photoId) ?? []), o]);
  return m;
}

/**
 * Ce qu'on découpe dans la photo DROITE (px) pour remplir le cadre, et la taille du JPEG rendu : le recadrage de
 * l'écran (`cadrer`), ramené à `DPI_PDF` au plus (jamais agrandi au-delà des pixels de l'original).
 */
export function decoupe(photoPx: { l: number; h: number }, cadre: { l: number; h: number; x?: number; y?: number }, r: Recadrage, dpi = DPI_PDF, groupe?: Rect): { sx: number; sy: number; sl: number; sh: number; l: number; h: number } {
  /* habillage : une fenêtre se découpe dans le rectangle de son groupe (le même calcul que l'écran et l'IDML, doublons.ts) ; les
     coordonnées (sx, sy, sl, sh) sont celles de l'image VUE (tournée, retournée : `dessinDecoupe` mène l'image droite jusqu'à elle) */
  const c = groupe && cadre.x !== undefined && cadre.y !== undefined
    ? cadrageDuCadre(photoPx, { x: cadre.x, y: cadre.y, l: cadre.l, h: cadre.h, groupe: "g" }, r, new Map([["g", groupe]]))
    : cadrer(photoPx, cadre, r);
  const sl = cadre.l / c.echelle;
  const sh = cadre.h / c.echelle;
  const k = Math.min(1, ((cadre.l / 25.4) * dpi) / sl);
  return { sx: -c.x / c.echelle, sy: -c.y / c.echelle, sl, sh, l: Math.max(1, Math.round(sl * k)), h: Math.max(1, Math.round(sh * k)) };
}

/** La découpe d'une photo du plan (fenêtre comprise) : ce que le navigateur dessine pour cet objet. */
export const decoupeObjet = (photoPx: { l: number; h: number }, o: Extract<ObjetPdf, { type: "photo" }>, dpi = DPI_PDF) =>
  decoupe(photoPx, o.cadre, o.recadrage, dpi, o.groupe);

/**
 * Habillage (01/12 soir) : comment DESSINER une découpe quand l'image est tournée ou retournée dans son cadre. La matrice de canvas
 * `[a, b, c, d, e, f]` (x' = a·x + c·y + e, y' = b·x + d·y + f) qui mène l'image DROITE (`photoPx`, celle que le navigateur décode, EXIF
 * appliqué) dans la sortie de `decoupe` décalée de `marge` px : `drawImage(image, 0, 0)` sous cette matrice rend la découpe. Sans quart
 * ni miroir, c'est une mise à l'échelle et une translation (le `drawImage(image, sx, sy, sl, sh, …)` d'avant).
 * `flouPx` : l'écart type du flou dans la SORTIE (px), 0 sans flou ; `marge` : ce qu'il faut dessiner autour pour que le flou ne lise
 * que de l'image (3 σ, arrondi au-dessus ; `cadrer` garantit que l'image les couvre).
 */
export function dessinDecoupe(photoPx: { l: number; h: number }, o: Extract<ObjetPdf, { type: "photo" }>, d: ReturnType<typeof decoupe>): { matrice: [number, number, number, number, number, number]; flouPx: number; marge: number } {
  const k = d.l / d.sl;
  const flouPx = flouDe(o.recadrage) * (d.l / o.cadre.l);
  const marge = flouPx > 0 ? Math.ceil(FLOU_MARGE_SIGMAS * flouPx) : 0;
  const [a, b, c, dd] = matriceOrientation(o.recadrage);
  const vue = dimsOrientees(photoPx, o.recadrage);
  /* droite (X, Y) → vue : M · ((X, Y) − centre droit) + centre vu ; puis sortie : k · (vue − (sx, sy)) + marge */
  const cx = photoPx.l / 2, cy = photoPx.h / 2;
  const tx = -(a * cx + c * cy) + vue.l / 2 - d.sx;
  const ty = -(b * cx + dd * cy) + vue.h / 2 - d.sy;
  return { matrice: [k * a, k * b, k * c, k * dd, k * tx + marge, k * ty + marge], flouPx, marge };
}

/** Un masque de découpe, en niveaux de gris (0 = transparent), aux mesures du JPEG de la découpe : le masque doux (SMask) du PDF. */
export type MasqueDecoupe = { l: number; h: number; octets: Uint8Array };

/**
 * Détourage (01/12 nuit) : le MASQUE de la découpe d'une photo détourée, aux mesures exactes du JPEG (`decoupe`), par la MÊME matrice que
 * l'image (`dessinDecoupe` : fenêtre, quart de tour, miroir) : chaque pixel de sortie relit le masque posé (detourage.ts, bord net ou doux)
 * au point de la photo droite qu'il montre, en interpolation bilinéaire (celle du navigateur qui agrandit le masque à l'écran). Pur : le
 * harnais le rejoue sans canvas. null sans détourage ou si le masque ne se relit pas (la photo part alors entière, et l'export le dit).
 */
export function masqueDeLaDecoupe(photoPx: { l: number; h: number }, o: Extract<ObjetPdf, { type: "photo" }>, d: ReturnType<typeof decoupe>): MasqueDecoupe | null {
  if (!o.detourage) return null;
  const mq = masquePose(o.detourage);
  if (!mq) return null;
  const { matrice, marge } = dessinDecoupe(photoPx, o, d);
  const [a, b, c, dd, e0, f0] = matrice;
  const e = e0 - marge, f = f0 - marge;
  const det = a * dd - b * c;
  if (!det) return null;
  /* l'inverse : sortie (u, v) → photo droite (X, Y) */
  const ia = dd / det, ib = -b / det, ic = -c / det, id = a / det;
  const sx = mq.l / Math.max(1, photoPx.l), sy = mq.h / Math.max(1, photoPx.h);
  const out = new Uint8Array(d.l * d.h);
  const L = mq.l, H = mq.h, px = mq.px;
  for (let v = 0; v < d.h; v++) {
    for (let u = 0; u < d.l; u++) {
      const pu = u + 0.5 - e, pv = v + 0.5 - f;
      const X = ia * pu + ic * pv, Y = ib * pu + id * pv;
      let mx = X * sx - 0.5, my = Y * sy - 0.5;
      mx = mx < 0 ? 0 : mx > L - 1 ? L - 1 : mx;
      my = my < 0 ? 0 : my > H - 1 ? H - 1 : my;
      const x0 = Math.floor(mx), y0 = Math.floor(my), x1 = Math.min(L - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
      const tx = mx - x0, ty = my - y0;
      const haut = px[y0 * L + x0] * (1 - tx) + px[y0 * L + x1] * tx;
      const bas = px[y1 * L + x0] * (1 - tx) + px[y1 * L + x1] * tx;
      out[v * d.l + u] = Math.round(haut * (1 - ty) + bas * ty);
    }
  }
  return { l: d.l, h: d.h, octets: out };
}

/* ─────────────────────────── Le texte ─────────────────────────── */

/** Le texte ramené à ce que la police sait écrire (WinAnsi : tout le français, pas les émojis). */
export function textePourPolice(texte: string, connus: ReadonlySet<number>): string {
  return [...texte.normalize("NFC")].map((ch) => {
    if (ch === "\n") return ch;
    const cp = ch.codePointAt(0) ?? 0;
    if (connus.has(cp)) return ch;
    if (/\s/.test(ch)) return " ";
    return "";
  }).join("");
}

/** Les lignes d'un texte dans une largeur donnée : les sauts de ligne gardés, coupure aux espaces, un mot trop long seul sur sa ligne. */
export function couperLignes(texte: string, largeur: number, mesure: (s: string) => number): string[] {
  const lignes: string[] = [];
  for (const para of texte.split(/\r\n|\r|\n/)) {
    const mots = para.split(/ +/).filter(Boolean);
    if (!mots.length) { lignes.push(""); continue; }
    let cour = mots[0];
    for (const m of mots.slice(1)) {
      const essai = `${cour} ${m}`;
      if (mesure(essai) <= largeur) cour = essai;
      else { lignes.push(cour); cour = m; }
    }
    lignes.push(cour);
  }
  return lignes;
}

/**
 * Sous un style : ce que la police embarquée sait écrire. Ce qui lui manque est ramené à son équivalent sûr (œ → oe, espace
 * insécable → espace, apostrophe courbe → droite…), puis, faute d'équivalent, retiré (émoji). L'espace fine insécable
 * (U+202F) ne se perd pas : AUCUNE police du catalogue ne l'a, `ecrireTexteStyle` la pose comme une fine avance.
 */
const REPLI: Readonly<Record<string, string>> = {
  "œ": "oe", "Œ": "OE", "æ": "ae", "Æ": "AE", "…": "...", "’": "'", "‘": "'", "“": '"', "”": '"', "«": '"', "»": '"',
  "–": "-", "—": "-", "\u00A0": " ", "\u2009": " ", "\u2002": " ", "\u2003": " ",
};
export function textePourPoliceStyle(texte: string, connus: ReadonlySet<number>): string {
  return [...texte.normalize("NFC")].map((ch) => {
    if (ch === "\n" || ch === FINE) return ch;
    const cp = ch.codePointAt(0) ?? 0;
    if (connus.has(cp)) return ch;
    const r = REPLI[ch];
    if (r !== undefined) return [...r].every((c) => connus.has(c.codePointAt(0) ?? 0)) ? r : "";
    if (/\s/.test(ch)) return " ";
    return "";
  }).join("");
}

/** L'avance d'une espace fine : un cinquième de cadratin (la même que celle des chasses, style.ts). */
export const FINE_EM = AVANCE_FINE_EM;

/** La largeur d'une ligne sous un style : la police, l'approche après chaque lettre, les fines avances. */
export function largeurLigne(ligne: string, corps: number, approche: number, mesure: (s: string) => number): number {
  const morceaux = ligne.split(FINE);
  const lettres = [...ligne.replaceAll(FINE, "")].length;
  return morceaux.reduce((s, m) => s + (m ? mesure(m) : 0), 0) + (morceaux.length - 1) * FINE_EM * corps + lettres * approche * corps;
}

/* ─────────────────────────── L'écriture ─────────────────────────── */

const TEINTES: Record<"aplat" | "noir" | "blanc", RGB> = {
  /* La nuance « Aplat » de l'IDML (COULEUR_APLAT, terracotta de la marque). */
  aplat: rgb(188 / 255, 151 / 255, 125 / 255),
  noir: rgb(0, 0, 0),
  blanc: rgb(1, 1, 1),
};
const VIDE = rgb(0.9, 0.9, 0.9);

/** Le chemin d'un rectangle (coins arrondis si r > 0), en pt, coin bas gauche (x, y). */
function chemin(x: number, y: number, l: number, h: number, r: number): PDFOperator[] {
  const rr = Math.max(0, Math.min(r, l / 2, h / 2));
  if (!rr) return [moveTo(x, y), lineTo(x + l, y), lineTo(x + l, y + h), lineTo(x, y + h), closePath()];
  const c = rr * 0.5523;
  return [
    moveTo(x + rr, y), lineTo(x + l - rr, y), appendBezierCurve(x + l - rr + c, y, x + l, y + rr - c, x + l, y + rr),
    lineTo(x + l, y + h - rr), appendBezierCurve(x + l, y + h - rr + c, x + l - rr + c, y + h, x + l - rr, y + h),
    lineTo(x + rr, y + h), appendBezierCurve(x + rr - c, y + h, x, y + h - rr + c, x, y + h - rr),
    lineTo(x, y + rr), appendBezierCurve(x, y + rr - c, x + rr - c, y, x + rr, y), closePath(),
  ];
}

/**
 * Place l'origine au CENTRE du rectangle (mm repère planche → pt de la page), tourné de `rotation` degrés dans le
 * sens horaire de l'écran. Le dessin se fait ensuite en (−l/2, −h/2, l, h).
 */
/** Le chemin d'une forme en SVG (points, origine au coin haut gauche de la boîte, y vers le bas). */
function cheminSvg(c: Chemin, l: number, h: number): string {
  const P = (p: readonly [number, number]) => `${(p[0] * l).toFixed(3)} ${(p[1] * h).toFixed(3)}`;
  return `M ${P(c[0].a)} ${segments(c).map((s) => `C ${P(s.c1)} ${P(s.c2)} ${P(s.p1)}`).join(" ")} Z`;
}

/** La boîte seule d'une FORME (le plan garde le chemin à part) ; un aplat sans forme garde son objet d'avant, plan identique à l'octet. */
const rectSeul = (a: Aplat): Rect => ({ x: a.x, y: a.y, l: a.l, h: a.h });

function ouvrir(page: PDFPage, boite: Rect, r: Rect, rotation: number | undefined): { l: number; h: number } {
  const l = r.l * K, h = r.h * K;
  const cx = (r.x - boite.x) * K + l / 2;
  const cy = (boite.y + boite.h - r.y) * K - h / 2;
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(1, 0, 0, 1, cx, cy));
  if (rotation && Number.isFinite(rotation) && rotation % 360 !== 0) {
    const a = (-rotation * Math.PI) / 180;
    page.pushOperators(concatTransformationMatrix(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0));
  }
  return { l, h };
}

/**
 * Lot Signatures (R184) : l'OMBRE DOUCE d'un tirage, en PDF. pdf-lib ne floute pas : `OMBRE_COUCHES` rectangles noirs en produit (Multiply),
 * du plus large (le rectangle décalé grossi de la moitié du flou) au plus étroit (rétréci d'autant), chacun d'une opacité telle que leur
 * empilement au centre fasse `OMBRE_DOUCE.opacite` : le bord s'efface en dégradé, comme le flou de l'écran et d'Affinity. Origine au centre
 * du cadre (`ouvrir`), y vers le haut.
 */
export const OMBRE_COUCHES = 12;
function ombrePdf(page: PDFPage, l: number, h: number): void {
  const o = OMBRE_DOUCE;
  const a = 1 - Math.pow(1 - o.opacite, 1 / OMBRE_COUCHES);
  const flou = o.flou * K;
  for (let k = 0; k < OMBRE_COUCHES; k++) {
    const e = flou / 2 - (flou * k) / (OMBRE_COUCHES - 1);
    page.drawRectangle({ x: -l / 2 - e + o.dx * K, y: -h / 2 - e - o.dy * K, width: l + 2 * e, height: h + 2 * e, color: rgb(0, 0, 0), opacity: a, blendMode: BlendMode.Multiply, borderWidth: 0 });
  }
}

/**
 * Habillage (01/12 soir) : le CONTOUR d'un texte, dans l'état graphique ouvert par `ouvrir` (refermé par son `Q`) : mode de rendu « remplir
 * puis tracer » (ou « tracer » seul pour le texte en réserve), trait centré sur le dessin des lettres, comme `-webkit-text-stroke` à l'écran.
 * Sans contour, rien n'est écrit : le PDF d'avant ne change pas d'un octet.
 */
function contourPdf(page: PDFPage, c: { mm: number; couleur: string; reserve: boolean } | undefined): void {
  if (!c || !(c.mm > 0)) return;
  const k = rgbDeHex(c.couleur);
  page.pushOperators(setTextRenderingMode(c.reserve ? TextRenderingMode.Outline : TextRenderingMode.FillAndOutline), setLineWidth(c.mm * K), setStrokingRgbColor(k.red, k.green, k.blue));
}

/** Une couleur hexa en couleur pdf-lib. */
const rgbDeHex = (hex: string): RGB => { const [r, g, b] = hexVersRgb(hex); return rgb(r / 255, g / 255, b / 255); };

/**
 * Écrit un texte sous un style, ligne par ligne : la police de la paire, le corps du gabarit, l'interlignage du style, la première
 * ligne de base tirée des métriques de la police (le modèle du navigateur : demi-interlignage + montée), l'approche (Tc) et les
 * espaces fines posées comme de fines avances (aucune police du catalogue n'a U+202F). Le repère est celui d'`ouvrir` : origine au
 * centre du cadre.
 */
function ecrireTexteStyle(page: PDFPage, boite: { l: number; h: number }, texte: string, st: StyleTextePdf, font: PDFFont, base: number): void {
  const retrait = RETRAIT_TEXTE * K;
  const mesure = (s: string) => font.widthOfTextAtSize(s, st.corps);
  const lignes = couperLignes(texte, boite.l - 2 * retrait, (s) => largeurLigne(s, st.corps, st.approche, mesure));
  const couleur = rgbDeHex(st.couleur);
  if (st.approche) page.pushOperators(setCharacterSpacing(st.approche * st.corps));
  lignes.forEach((ligne, k) => {
    const y = boite.h / 2 - st.corps * base - k * st.corps * st.interligne;
    let x = -boite.l / 2 + retrait;
    ligne.split(FINE).forEach((m, j) => {
      if (j > 0) x += FINE_EM * st.corps;
      if (!m) return;
      page.drawText(m, { x, y, size: st.corps, font, color: couleur });
      x += mesure(m) + [...m].length * st.approche * st.corps;
    });
  });
  if (st.approche) page.pushOperators(setCharacterSpacing(0));
}

/**
 * 02/12 : écrit un texte DÉFORMÉ (formeTexte.ts). Le repère d'`ouvrir` (origine au centre, y vers le haut) est mené au coin haut gauche du
 * cadre puis mis à l'échelle (sx, sy) : on compose alors dans la boîte VIRTUELLE (l / sx × h / sy), lignes coupées à sa largeur, alignées et
 * calées comme à l'écran (`posesDesLignes`), approche en Tc, espaces fines en fines avances. Le contour posé avant suit l'échelle, comme à l'écran.
 */
function ecrireTexteMis(page: PDFPage, boite: { l: number; h: number }, texte: string, corps: number, base: number, font: PDFFont, couleur: RGB, mise: MiseDuTexte): void {
  const { sx, sy, approche, interligne } = mise;
  const virt = { l: boite.l / sx, h: boite.h / sy };
  const retrait = RETRAIT_TEXTE * K;
  const mesure = (s: string) => font.widthOfTextAtSize(s, corps);
  const largeur = (s: string) => largeurLigne(s, corps, approche, mesure);
  const lignes = couperLignes(texte, virt.l - 2 * retrait, largeur);
  const poses = posesDesLignes(lignes.map(largeur), virt, corps, interligne, base, retrait, mise.aligne, mise.calage);
  page.pushOperators(concatTransformationMatrix(sx, 0, 0, sy, -boite.l / 2, boite.h / 2));
  if (approche) page.pushOperators(setCharacterSpacing(approche * corps));
  lignes.forEach((ligne, k) => {
    let x = poses[k].x;
    ligne.split(FINE).forEach((m, j) => {
      if (j > 0) x += FINE_EM * corps;
      if (!m) return;
      page.drawText(m, { x, y: -poses[k].y, size: corps, font, color: couleur });
      x += mesure(m) + [...m].length * approche * corps;
    });
  });
  if (approche) page.pushOperators(setCharacterSpacing(0));
}

export type ResultatPdf = {
  octets: Uint8Array; pages: number; photosPosees: number; cadresVides: number;
  /** Lot C : les polices embarquées (« Archivo 900 »), et ce qui n'a pas pu l'être (la police absente est remplacée par Helvetica : à dire). */
  polices: string[]; alertes: string[];
};

/**
 * Écrit le PDF. `images` : le JPEG recadré de chaque photo posée, par `cle` (absent = cadre vide, gris clair,
 * comme le cadre vide de l'IDML reste visible dans Affinity). `lieux` déjà appliqués au magazine par l'appelant.
 */
export async function ecrirePdf(pages: PagePdf[], images: ReadonlyMap<string, Uint8Array>, titre: string, octetsPolices?: ReadonlyMap<string, Uint8Array>,
  /** Détourage (01/12 nuit) : le masque de chaque découpe détourée, par `cle` (`masqueDeLaDecoupe`) ; absent = la photo entière. */
  masques?: ReadonlyMap<string, MasqueDecoupe>): Promise<ResultatPdf> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.setTitle(titre || "Magazine");
  doc.setCreator("Bellajour · mise en page");
  doc.setProducer("Bellajour");
  doc.setLanguage("fr-FR");
  const polices: Record<"r" | "g", PDFFont> = { r: await doc.embedFont(StandardFonts.Helvetica), g: await doc.embedFont(StandardFonts.HelveticaBold) };
  const connus = { r: new Set(polices.r.getCharacterSet()), g: new Set(polices.g.getCharacterSet()) };
  let photosPosees = 0, cadresVides = 0;

  /* Lot C : les polices de la paire, embarquées (sous-ensemble). Une police dont les octets manquent ou ne se lisent pas est
     remplacée par Helvetica, et le dit : un PDF qui change de police sans le dire est pire qu'un PDF refusé. */
  const embarquees = new Map<string, { font: PDFFont; connus: Set<number> }>();
  const alertes: string[] = [];
  const demandees = policesDuPlan(pages);
  if (demandees.length) doc.registerFontkit(fontkit);
  for (const d of demandees) {
    const cle = clePolice(d.id, d.graisse);
    const nom = `${policeParId(d.id)?.famille ?? d.id} ${d.graisse}`;
    const octets = octetsPolices?.get(cle);
    if (!octets) { alertes.push(`${nom} : fichier de police absent, remplacée par Helvetica`); continue; }
    try {
      const font = await doc.embedFont(octets, { subset: true });
      embarquees.set(cle, { font, connus: new Set(font.getCharacterSet()) });
    } catch {
      alertes.push(`${nom} : fichier de police illisible, remplacée par Helvetica`);
    }
  }

  for (const pg of pages) {
    const page = doc.addPage([pg.boite.l * K, pg.boite.h * K]);
    if (pg.fond) page.drawRectangle({ x: 0, y: 0, width: pg.boite.l * K, height: pg.boite.h * K, color: rgbDeHex(pg.fond), borderWidth: 0 });
    for (const o of pg.objets) {
      if (o.type === "fond") {
        const { l, h } = ouvrir(page, pg.boite, o.rect, undefined);
        page.drawRectangle({ x: -l / 2, y: -h / 2, width: l, height: h, color: rgbDeHex(o.couleur), borderWidth: 0 });
        page.pushOperators(popGraphicsState());
        continue;
      }
      if (o.type === "aplat") {
        const { l, h } = ouvrir(page, pg.boite, o.rect, undefined);
        /* lot formes (03/12) : le contour de Bézier, repère centré sur la boîte, y vers le bas comme le SVG que pdf-lib retourne */
        if (o.chemin) {
          page.drawSvgPath(cheminSvg(o.chemin, l, h), { x: -l / 2, y: h / 2, color: o.couleur ? rgbDeHex(o.couleur) : TEINTES[teinteAncienne(o.teinte)], borderWidth: 0 });
          page.pushOperators(popGraphicsState());
          continue;
        }
        page.drawRectangle({ x: -l / 2, y: -h / 2, width: l, height: h, color: o.couleur ? rgbDeHex(o.couleur) : TEINTES[teinteAncienne(o.teinte)], borderWidth: 0 });
        page.pushOperators(popGraphicsState());
        continue;
      }
      const c = o.cadre;
      if (o.type === "photo") {
        const { l, h } = ouvrir(page, pg.boite, c, c.rotation);
        const r = (c.rayon ?? 0) * K;
        /* lot Signatures (R184) : l'ombre douce d'un tirage, sous la photo, dans son repère tourné (comme l'écran) */
        if (c.ombre) ombrePdf(page, l, h);
        if (r > 0) page.pushOperators(...chemin(-l / 2, -h / 2, l, h, r), clip(), endPath());
        const jpeg = images.get(o.cle);
        if (jpeg) {
          const img = await doc.embedJpg(jpeg);
          /* détourage : le masque doux (SMask, gris 8 bits, Flate) aux mesures du JPEG ; sans masque, rien n'est écrit (le PDF d'avant) */
          const mq = masques?.get(o.cle);
          if (mq && mq.l === img.width && mq.h === img.height && mq.octets.length === mq.l * mq.h) {
            await img.embed();
            const flux = doc.context.lookup(img.ref);
            if (flux instanceof PDFRawStream) {
              const smask = doc.context.flateStream(mq.octets, { Type: "XObject", Subtype: "Image", Width: mq.l, Height: mq.h, ColorSpace: "DeviceGray", BitsPerComponent: 8 });
              flux.dict.set(PDFName.of("SMask"), doc.context.register(smask));
            }
          }
          page.drawImage(img, { x: -l / 2, y: -h / 2, width: l, height: h });
          photosPosees += 1;
        } else {
          page.drawRectangle({ x: -l / 2, y: -h / 2, width: l, height: h, color: VIDE, borderWidth: 0 });
          cadresVides += 1;
        }
        const b = (c.bord ?? 0) * K;
        const bc = o.couleurBord ? rgbDeHex(o.couleurBord) : null;
        if (b > 0) page.pushOperators(setLineWidth(b), bc ? setStrokingRgbColor(bc.red, bc.green, bc.blue) : setStrokingRgbColor(1, 1, 1), ...chemin(-l / 2 + b / 2, -h / 2 + b / 2, l - b, h - b, Math.max(0, r - b / 2)), stroke());
        page.pushOperators(popGraphicsState());
        continue;
      }
      if (o.style) {
        const emb = embarquees.get(clePolice(o.style.police, o.style.graisse));
        /* repli : Helvetica, en gras pour les graisses fortes ; le texte du style (capitales comprises) est déjà celui qu'on écrit */
        const secours = o.style.graisse >= 600 ? "g" : "r";
        const font = emb ? emb.font : polices[secours];
        const ok = emb ? emb.connus : connus[secours];
        const contenuS = textePourPoliceStyle(o.contenu, ok);
        if (!contenuS.trim()) continue;
        const pol = policeParId(o.style.police);
        const { l, h } = ouvrir(page, pg.boite, c, c.rotation);
        contourPdf(page, o.contour);
        const base = pol ? premiereBase(pol, o.style.interligne) : PREMIERE_BASE;
        if (o.mise) ecrireTexteMis(page, { l, h }, contenuS, o.style.corps, base, font, rgbDeHex(o.style.couleur), o.mise);
        else ecrireTexteStyle(page, { l, h }, contenuS, o.style, font, base);
        page.pushOperators(popGraphicsState());
        continue;
      }
      const cle = o.gras ? "g" : "r";
      const contenu = textePourPolice(o.contenu, connus[cle]);
      if (!contenu.trim()) continue;
      const police = polices[cle];
      const { l, h } = ouvrir(page, pg.boite, c, c.rotation);
      contourPdf(page, o.contour);
      if (o.mise) {
        /* 02/12 : le texte déformé sans style (Helvetica) ; la première ligne de base suit l'interligne (demi-interlignage, le modèle de l'écran) */
        ecrireTexteMis(page, { l, h }, contenu, o.taille, PREMIERE_BASE + (o.mise.interligne - INTERLIGNE) / 2, police,
          o.couleur ? rgbDeHex(o.couleur) : c.couleur === "blanc" ? TEINTES.blanc : TEINTES.noir, o.mise);
        page.pushOperators(popGraphicsState());
        continue;
      }
      const retrait = RETRAIT_TEXTE * K;
      const lignes = couperLignes(contenu, l - 2 * retrait, (s) => police.widthOfTextAtSize(s, o.taille));
      page.drawText(lignes.join("\n"), {
        x: -l / 2 + retrait,
        y: h / 2 - o.taille * PREMIERE_BASE,
        size: o.taille,
        lineHeight: o.taille * (o.interligne ?? INTERLIGNE),
        font: police,
        color: o.couleur ? rgbDeHex(o.couleur) : c.couleur === "blanc" ? TEINTES.blanc : TEINTES.noir,
      });
      page.pushOperators(popGraphicsState());
    }
  }
  return { octets: await doc.save(), pages: pages.length, photosPosees, cadresVides, polices: [...embarquees.keys()].map((k) => { const [id, g] = k.split("|"); return `${policeParId(id)?.famille ?? id} ${g}`; }), alertes };
}
