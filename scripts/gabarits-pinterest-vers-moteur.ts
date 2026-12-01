/**
 * LA BIBLIOTHÈQUE DE GABARITS, ÉCRITE DEPUIS NOTRE RELEVÉ (01/12/2026, fiche C23). Reproductible : mêmes entrées, même fichier, à l'octet.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/gabarits-pinterest-vers-moteur.ts <dossier gabarits-pinterest> <ossatures.json> [<rapport.json>]
 *
 * Lit `lectures-mm.jsonl` et `types.json` (le relevé du 23/11 : nos cadres en fractions, jamais une image) et les 20 ossatures du maquettiste ;
 * écrit `src/lib/mise-en-page/bibliotheque/donnees.ts` (géométrie mm seulement) et, si demandé, le rapport (entrés, exclus et pourquoi,
 * doublons d'existants). Aucun réseau, aucune image lue, rien en base.
 *
 * Ce qui entre, dans l'ordre de la stratégie (STRATEGIE.md §5) :
 *   1. les DEMI-PAGES : chaque page des doubles relevées, ramenée au repère d'une page droite (la gauche en miroir) ;
 *   2. les doubles À CHEVAL SUR LE PLI (une photo traverse) : des gabarits de double ;
 *   3. les PAGES relevées seules ;
 *   4. les OSSATURES du maquettiste (même format, jamais aimantées : elles sont déjà dessinées dans le régime du moteur).
 * Pas encore : les doubles entières sans traversée (elles sont deux demi-pages : la pose les apparie sous `niveauGraphique`) et les
 * couvertures et affiches (le moteur de couverture a son catalogue `CV-…`). Le rapport les compte.
 *
 * La géométrie relevée est AIMANTÉE au régime en place : un bord à moins de `FOND_PERDU_MM` du bord de la page va au fond perdu (ou au
 * pli), tout autre bord de photo à la ligne la plus proche de la grille 6 × 6 (début de module à gauche et en haut, fin de module à droite
 * et en bas : la gouttière est alors exactement celle du magazine). Un texte garde sa hauteur relevée, aimanté en largeur ; un texte à cheval
 * sur le bord d'une photo après aimantation est glissé hors d'elle ; sinon (01/12 après-midi, Mathias : « remettre les textes sur photo ») il est posé
 * DEDANS la photo qu'il chevauche (retrait de `RETRAIT_SUR_PHOTO_MM`) et marqué `sur: "photo"` : la pose ne l'y garde que sur des cases
 * froides (`texteSurZoneCalme`, `compositeur/choixGabarit.ts` (CG-14)). Seul un texte qu'aucune photo ne peut porter est encore retiré (et c'est dit).
 * Un texte relevé à ±90° (à `TOLERANCE_VERTICAL` près) reste VERTICAL (`vertical`, son empreinte relevée) : l'export sait tourner un cadre
 * de texte (IDML `ItemTransform`, PDF `ouvrir`, déjà servi par les légendes tournées de l'annexe DP-03 ; D28 : rotation FIDÈLE).
 * Les CLÉS de type et de variante (donc les ids) se calculent sur la géométrie d'AVANT ce lot (`cadres`) : les ids du 01/12 ne bougent pas ;
 * les entrées portent la géométrie de sortie (`sortie`).
 * Un type = les membres de même clé `typeDeGabarit` ; sa TÊTE est la géométrie aimantée la plus fréquente (à égalité, le premier code),
 * les autres géométries sont ses VARIANTES. `reproductible: non` est exclu ; `partiel` entre sans son effet et le dit.
 */

import fs from "node:fs";
import path from "node:path";
import { typeDeGabarit } from "@/lib/mise-en-page/typesGabarits";
import { TEMPLATES_DESSINES } from "@/lib/mise-en-page/magazine";
import { decoupesDePage, templateDeDecoupe } from "@/lib/mise-en-page/genere";
import { grillesDouble, grillesPage } from "@/lib/mise-en-page/grilles";
import { FOND_PERDU, GRILLE, MARGES, PAGE_H, PAGE_L } from "@/lib/mise-en-page/geometrie";
import { signatureDe, type Cadre, type Template } from "@/lib/mise-en-page/types";
import type { CadreBib, EntreeBib, FondBib, FormeTexte, RolePhotoBib } from "@/lib/mise-en-page/bibliotheque/types";

const [dossier, fOssatures, fRapport] = process.argv.slice(2);
if (!dossier || !fOssatures) { console.error("usage : gabarits-pinterest-vers-moteur.ts <dossier gabarits-pinterest> <ossatures.json> [<rapport.json>]"); process.exit(2); }
const SORTIE = path.join(process.cwd(), "src/lib/mise-en-page/bibliotheque/donnees.ts");

/* ─────────────── les réglages de l'import (nommés ; à confirmer par Mathias) ─────────────── */
/** mm : un bord relevé à moins de cela du bord de la page va au fond perdu (≈ 4 % de la page, deux fois la précision du relevé). */
const FOND_PERDU_MM = 9;
/** mm : sous ce petit côté, un cadre photo n'est pas une photo imprimable : le visuel est exclu. */
const PHOTO_MIN_MM = 20;
/** La plage de proportions d'un cadre photo : son rapport aimanté, divisé et multiplié par ce facteur. */
const PLAGE_RAPPORT = 1.25;
/** Part de page sous laquelle une photo est un DÉTAIL. */
const DETAIL = 0.125;
const MAX_PAGE = 6, MAX_DOUBLE = 12;
/** mm : retrait d'un texte remis DANS la photo qu'il chevauchait (01/12 après-midi, à confirmer). */
const RETRAIT_SUR_PHOTO_MM = 3;
/** mm : un texte remis sur une photo reste à cette distance du bord de la page (01/12 après-midi, à confirmer). */
const RETRAIT_PAGE_MM = 5;
/** degrés : un texte relevé à 90 ± cela est VERTICAL (01/12 après-midi, à confirmer). */
const TOLERANCE_VERTICAL = 15;
/** Part de l'aire d'un texte posée sur une photo au-delà de laquelle il est `sur: "photo"` (= `REGLAGES_ETIQUETTES.texteSurPhoto`). */
const SUR_PHOTO = 0.3;

type CadreL = { role: string; x: number; y: number; l: number; h: number; rot?: number; forme?: string; bord?: boolean };
type Lecture = { code: string; sous: number; nature: string; lisible: boolean; cadres: CadreL[]; fond?: Record<string, string>; texte?: { forme: string; place: string }[]; effets?: string[]; etiquettes?: string[]; reproductible?: string; portee?: string; type?: string };

const lectures: Lecture[] = fs.readFileSync(path.join(dossier, "lectures-mm.jsonl"), "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as Lecture);
const typesRel = JSON.parse(fs.readFileSync(path.join(dossier, "types.json"), "utf8")) as { famille: string; cle: string; membres: string[] }[];

const TONS = new Set(["classique", "sobre", "editorial", "artistique", "tres-crea", "soiree"]);
/** Effets que l'export fidèle (D28) ne sait pas : retirés, le gabarit garde sa structure. */
const EFFETS_HORS = new Set(["grain", "noir-et-blanc", "duotone", "collage", "decoupe-papier", "photo-dans-lettre", "pellicule"]);
const EFFETS_CHEVAUCHEMENT = new Set(["chevauchement", "cadre-dans-photo", "collage"]);

/* ─────────────── l'aimant (repère page DROITE : x = 0 au pli) ─────────────── */
const pasL = GRILLE.moduleL + GRILLE.gouttiere, pasH = GRILLE.moduleH + GRILLE.gouttiere;
const DEBUTS_X = Array.from({ length: GRILLE.colonnes }, (_, k) => MARGES.interieure + k * pasL);
const FINS_X = DEBUTS_X.map((x) => x + GRILLE.moduleL);
const DEBUTS_Y = Array.from({ length: GRILLE.lignes }, (_, k) => MARGES.haut + k * pasH);
const FINS_Y = DEBUTS_Y.map((y) => y + GRILLE.moduleH);
const proche = (v: number, l: number[]) => l.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
const r2 = (v: number) => Math.round(v * 100) / 100;
type Rm = { x: number; y: number; l: number; h: number };

function aimanterPhoto(c: Rm): Rm {
  const x0 = c.x <= FOND_PERDU_MM ? 0 : proche(c.x, DEBUTS_X);
  let x1 = c.x + c.l >= PAGE_L - FOND_PERDU_MM ? PAGE_L + FOND_PERDU : proche(c.x + c.l, FINS_X);
  const y0 = c.y <= FOND_PERDU_MM ? -FOND_PERDU : proche(c.y, DEBUTS_Y);
  let y1 = c.y + c.h >= PAGE_H - FOND_PERDU_MM ? PAGE_H + FOND_PERDU : proche(c.y + c.h, FINS_Y);
  if (x1 <= x0) x1 = FINS_X.find((f) => f > x0) ?? PAGE_L + FOND_PERDU;
  if (y1 <= y0) y1 = FINS_Y.find((f) => f > y0) ?? PAGE_H + FOND_PERDU;
  return { x: r2(x0), y: r2(y0), l: r2(x1 - x0), h: r2(y1 - y0) };
}
function aimanterTexte(c: Rm): Rm {
  const x0 = proche(Math.max(c.x, MARGES.interieure), DEBUTS_X);
  let x1 = proche(Math.min(c.x + c.l, PAGE_L - MARGES.exterieure), FINS_X);
  if (x1 <= x0) x1 = x0 + GRILLE.moduleL;
  const h = Math.max(5, Math.min(c.h, PAGE_H - MARGES.bas - MARGES.haut));
  const y0 = Math.min(Math.max(c.y, MARGES.haut), PAGE_H - MARGES.bas - h);
  return { x: r2(x0), y: r2(y0), l: r2(x1 - x0), h: r2(h) };
}
/** Le pli d'une double : un bord de photo de la page gauche (repère planche) passe par le miroir. */
const versDroite = (c: Rm): Rm => ({ ...c, x: PAGE_L - c.x - c.l });
const inter = (a: Rm, b: Rm) => Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const aire = (r: Rm) => r.l * r.h;

/* ─────────────── une lecture → une ou deux pièces ─────────────── */
/** `cadres` : la géométrie d'AVANT le 01/12 après-midi (elle seule fait les clés, donc les ids) ; `sortie` : ce qui entre dans `donnees.ts`. */
type Piece = { portee: "page" | "double"; famille: "demi-page" | "pli" | "page"; cadres: CadreBib[]; sortie: CadreBib[]; aplats: Rm[]; fond: EntreeBib["fond"]; source: string; lecture: Lecture; retires: string[] };
type Exclu = { source: string; raison: string };
const exclus: Exclu[] = [];
const horsLot: Exclu[] = [];

const fondDe = (v: string | undefined): FondBib => (v === "aplat-photo" ? "aplat-photo" : v === "aplat-contraste" || v === "noir" ? "aplat-contraste" : "aucun");

function formeDe(c: CadreL, o: Lecture, h: number): { forme: FormeTexte; retire?: string } {
  const formes = new Set((o.texte ?? []).map((t) => t.forme));
  if (c.role === "legende") return { forme: "legende" };
  if (c.role === "titre") {
    if (formes.has("titre-geant") && h >= 0.15 * PAGE_H) return { forme: "titre-geant" };
    /* 01/12 après-midi : un titre vertical RESTE vertical (`texteDeSortie`) ; seule la géométrie d'avant (les clés) le posait droit */
    if (formes.has("titre-vertical") && c.rot) return { forme: "titre", retire: estVertical(c) ? undefined : "titre en biais posé droit (seul le vertical se tourne)" };
    if (formes.has("typo-effet") || formes.has("mot-decoupe")) return { forme: "titre", retire: "effet de typographie (déformée, découpée) retiré" };
    return { forme: "titre" };
  }
  return { forme: formes.has("chapeau") ? "chapeau" : formes.has("citation") ? "citation" : "colonne" };
}

const estVertical = (c: CadreL): boolean => !!c.rot && Math.abs(Math.abs(c.rot) - 90) <= TOLERANCE_VERTICAL;
const borne = (v: number, a: number, b: number) => (b < a ? a : Math.min(b, Math.max(a, v)));
/** Un texte posé DANS une photo (retrait `RETRAIT_SUR_PHOTO_MM`, jamais à moins de `RETRAIT_PAGE_MM` du bord de la page) ; null si la photo
 *  ne peut pas le porter (moins de 15 × 5 mm de place). Repère page droite, ou planche (`largeur` 420). */
function dansLaPhoto(r: Rm, p: Rm, largeur = PAGE_L): Rm | null {
  const x0 = Math.max(p.x + RETRAIT_SUR_PHOTO_MM, RETRAIT_PAGE_MM), x1 = Math.min(p.x + p.l - RETRAIT_SUR_PHOTO_MM, largeur - RETRAIT_PAGE_MM);
  const y0 = Math.max(p.y + RETRAIT_SUR_PHOTO_MM, RETRAIT_PAGE_MM), y1 = Math.min(p.y + p.h - RETRAIT_SUR_PHOTO_MM, PAGE_H - RETRAIT_PAGE_MM);
  const L = x1 - x0, H = y1 - y0;
  if (Math.max(L, H) < 15 || Math.min(L, H) < 5) return null;
  const l = Math.min(r.l, L), h = Math.min(r.h, H);
  return { x: r2(borne(r.x, x0, x1 - l)), y: r2(borne(r.y, y0, y1 - h)), l: r2(l), h: r2(h) };
}
/** L'empreinte relevée d'un texte VERTICAL, gardée dans la page (sa hauteur bornée à la zone utile). */
function empreinteVerticale(c: Rm): Rm {
  const l = Math.max(5, Math.min(c.l, 60)), h = Math.max(15, Math.min(c.h, PAGE_H - MARGES.haut - MARGES.bas));
  return { x: r2(borne(c.x, RETRAIT_PAGE_MM, PAGE_L - RETRAIT_PAGE_MM - l)), y: r2(borne(c.y, MARGES.haut, PAGE_H - MARGES.bas - h)), l: r2(l), h: r2(h) };
}
/** Compteurs du lot du 01/12 après-midi (rapport). */
const remis = { surPhoto: 0, verticaux: 0, retiresEncore: 0 };

/** Le texte de SORTIE (01/12 après-midi) : la géométrie d'avant quand elle tenait ; un vertical garde son empreinte ; un texte à cheval sur une photo
 *  va DEDANS (au lieu d'être retiré). Rend null s'il ne tient nulle part. */
function texteDeSortie(c: CadreL, brut: Rm, avant: Rm | null, forme: FormeTexte, photosR: Rm[], largeur = PAGE_L): CadreBib | null {
  const chevauche = (q: Rm) => photosR.find((p) => { const i = inter(p, q); return i > 0 && i < 0.95 * aire(q); });
  if (estVertical(c)) {
    let r = empreinteVerticale(brut);
    const p = chevauche(r);
    if (p) {
      const gauche = { ...r, x: r2(p.x - 3 - r.l) }, droite = { ...r, x: r2(p.x + p.l + 3) };
      const libre = (q: Rm) => q.x >= RETRAIT_PAGE_MM && q.x + q.l <= largeur - RETRAIT_PAGE_MM && photosR.every((ph) => inter(ph, q) === 0);
      const dedans = inter(p, r) >= 0.5 * aire(r) ? dansLaPhoto(r, p, largeur) : null;
      const n = dedans ?? (libre(gauche) ? gauche : libre(droite) ? droite : dansLaPhoto(r, p, largeur));
      if (!n) return null;
      r = n;
    }
    remis.verticaux++;
    return { r: c.role as CadreBib["r"], ...r, forme, vertical: c.rot! < 0 ? -90 : 90 };
  }
  if (avant) return { r: c.role as CadreBib["r"], ...avant, forme };
  /* l'ancien retrait : à cheval sur une photo après aimantation → dans cette photo */
  const r = aimanterTexte(brut);
  const p = chevauche(r) ?? photosR.reduce<Rm | null>((b, q) => (!b || inter(q, r) > inter(b, r) ? q : b), null);
  const d = p ? dansLaPhoto(r, p, largeur) : null;
  if (!d) return null;
  remis.surPhoto++;
  return { r: c.role as CadreBib["r"], ...d, forme };
}

/** Les cadres d'une page (déjà en repère page droite, mm) : aimantés, rôles, plages, effets. Rend null et la raison si la page ne tient pas.
 *  `cadres` = la géométrie d'avant (les clés) ; `sortie` = celle du 01/12 après-midi (textes remis sur photo, verticaux). */
function construirePage(cadresMm: { c: CadreL; r: Rm }[], o: Lecture, retires: string[]): { cadres: CadreBib[]; sortie: CadreBib[]; raison: string | null } {
  const effets = new Set(o.effets ?? []);
  const chevauchementVoulu = [...effets].some((e) => EFFETS_CHEVAUCHEMENT.has(e));
  const photos: { c: CadreL; r: Rm }[] = cadresMm.filter((x) => x.c.role === "photo").map((x) => ({ c: x.c, r: aimanterPhoto(x.r) }));
  if (!photos.length) return { cadres: [], sortie: [], raison: "page sans photo (le moteur ne pose pas encore une page de texte seule)" };
  if (photos.length > MAX_PAGE) return { cadres: [], sortie: [], raison: `plus de ${MAX_PAGE} photos sur une page` };
  if (photos.some((p) => Math.min(p.r.l, p.r.h) < PHOTO_MIN_MM)) return { cadres: [], sortie: [], raison: `un cadre photo sous ${PHOTO_MIN_MM} mm après aimantation` };
  for (let i = 0; i < photos.length; i++) for (let j = i + 1; j < photos.length; j++) {
    if (inter(photos[i].r, photos[j].r) > 1 && !chevauchementVoulu) return { cadres: [], sortie: [], raison: "deux photos se chevauchent après aimantation sans que le relevé le dise" };
    if (inter(photos[i].r, photos[j].r) > 0.9 * Math.min(aire(photos[i].r), aire(photos[j].r))) return { cadres: [], sortie: [], raison: "deux photos confondues après aimantation" };
  }
  const aPage = PAGE_L * PAGE_H;
  const aires = photos.map((p) => aire(p.r));
  const max = Math.max(...aires);
  const heros = photos.length === 1 || aires.filter((a) => a >= max / 1.7).length === 1;
  const out: CadreBib[] = photos.map((p, i) => {
    const rp = p.r.l / p.r.h;
    const role: RolePhotoBib = photos.length === 1 || (heros && aires[i] === max) ? "principale" : aires[i] < DETAIL * aPage ? "detail" : "accompagnement";
    const k: CadreBib = { r: "photo", ...p.r, rapport: [r2(rp / PLAGE_RAPPORT), r2(rp * PLAGE_RAPPORT)], role };
    if (p.c.rot) k.rotation = Math.round(p.c.rot);
    if (p.c.bord || effets.has("polaroid") || effets.has("bord-blanc") && chevauchementVoulu && i > 0) k.bord = 2.5;
    if (p.c.forme === "arrondi") k.rayon = 4;
    if (p.c.forme === "rond") retires.push("photo ronde posée en rectangle");
    if (p.c.forme === "decoupe") retires.push("photo découpée en forme libre posée en rectangle");
    if (effets.has("ombre") && (k.bord || i > 0 && photos.slice(0, i).some((q) => inter(q.r, p.r) > 1))) k.ombre = true;
    return k;
  });
  const photosR = out.map((k) => ({ x: k.x, y: k.y, l: k.l, h: k.h }));
  const sortie: CadreBib[] = [...out];
  for (const x of cadresMm.filter((y) => y.c.role === "titre" || y.c.role === "texte" || y.c.role === "legende")) {
    let r = aimanterTexte(x.r);
    const f = formeDe(x.c, o, r.h);
    if (f.retire) retires.push(f.retire);
    /* la géométrie d'avant (clés), puis la sortie du 01/12 après-midi */
    const avant = ((): Rm | null => {
    /* un texte à cheval sur le bord d'une photo : dedans s'il y était surtout, sinon glissé dessous ou dessus, sinon retiré */
    const chev = photosR.find((p) => { const i = inter(p, r); return i > 0 && i < 0.95 * aire(r); });
    if (chev) {
      if (inter(chev, r) >= 0.5 * aire(r)) {
        const x0 = Math.max(r.x, chev.x + 3), y0 = Math.max(r.y, chev.y + 3), x1 = Math.min(r.x + r.l, chev.x + chev.l - 3), y1 = Math.min(r.y + r.h, chev.y + chev.h - 3);
        r = x1 - x0 >= 15 && y1 - y0 >= 5 ? { x: r2(x0), y: r2(y0), l: r2(x1 - x0), h: r2(y1 - y0) } : r;
      } else {
        const dessous = { ...r, y: r2(chev.y + chev.h + 3) }, dessus = { ...r, y: r2(chev.y - 3 - r.h) };
        const libre = (q: Rm) => q.y >= MARGES.haut && q.y + q.h <= PAGE_H - MARGES.bas && photosR.every((p) => inter(p, q) === 0);
        r = libre(dessous) ? dessous : libre(dessus) ? dessus : r;
      }
      const reste = photosR.find((p) => { const i = inter(p, r); return i > 0 && i < 0.95 * aire(r); });
      if (reste) return null;
    }
    return r;
    })();
    if (avant) out.push({ r: x.c.role as CadreBib["r"], ...avant, forme: f.forme });
    const s = texteDeSortie(x.c, x.r, avant, f.forme, photosR);
    if (s) sortie.push(s);
    else { remis.retiresEncore++; retires.push(`${f.forme} retiré : aucune photo ne peut le porter (moins de 15 × 5 mm de place)`); }
  }
  return { cadres: out, sortie, raison: null };
}

function lirePieces(o: Lecture): Piece[] {
  const source = `${o.code}#${o.sous}`;
  if (!o.lisible) { exclus.push({ source, raison: "illisible au relevé" }); return []; }
  if (o.reproductible === "non") { exclus.push({ source, raison: "reproductible : non" }); return []; }
  if (o.nature === "couverture" || o.nature === "affiche") { horsLot.push({ source, raison: `${o.nature} : catalogue de couverture, pas dans ce lot` }); return []; }
  const retiresBase = [...new Set((o.effets ?? []).filter((e) => EFFETS_HORS.has(e)).map((e) => `effet « ${e} » retiré (hors export fidèle, à faire sur la photo)`))];
  const double = o.nature === "double" || (o.nature === "filaire" && o.fond?.gauche !== undefined);
  const aplatsDe = (cs: { c: CadreL; r: Rm }[]) => cs.filter((x) => x.c.role === "aplat").map((x) => ({ x: r2(Math.max(0, x.r.x)), y: r2(Math.max(0, x.r.y)), l: r2(Math.min(x.r.l, PAGE_L)), h: r2(Math.min(x.r.h, PAGE_H)) }));
  if (!double) {
    const cs = o.cadres.map((c) => ({ c, r: { x: c.x * PAGE_L, y: c.y * PAGE_H, l: c.l * PAGE_L, h: c.h * PAGE_H } }));
    const retires = [...retiresBase];
    const p = construirePage(cs, o, retires);
    if (p.raison) { exclus.push({ source, raison: p.raison }); return []; }
    return [{ portee: "page", famille: "page", cadres: p.cadres, sortie: p.sortie, aplats: aplatsDe(cs), fond: { droite: fondDe(o.fond?.droite) }, source, lecture: o, retires }];
  }
  const L = 2 * PAGE_L;
  const mm = o.cadres.map((c) => ({ c, r: { x: c.x * L, y: c.y * PAGE_H, l: c.l * L, h: c.h * PAGE_H } }));
  const traverse = mm.some((x) => x.c.role === "photo" && x.r.x < PAGE_L - 5 && x.r.x + x.r.l > PAGE_L + 5);
  if (traverse) {
    const retires = [...retiresBase];
    const p = construireTraversee(mm, o, retires);
    if (p.raison) { exclus.push({ source, raison: p.raison }); return []; }
    return [{ portee: "double", famille: "pli", cadres: p.cadres, sortie: p.sortie, aplats: [], fond: { gauche: fondDe(o.fond?.gauche), droite: fondDe(o.fond?.droite) }, source, lecture: o, retires }];
  }
  const out: Piece[] = [];
  for (const cote of ["gauche", "droite"] as const) {
    const ici = mm.filter((x) => (x.r.x + x.r.l / 2 < PAGE_L) === (cote === "gauche"))
      .map((x) => {
        const clip = cote === "gauche" ? { ...x.r, l: Math.min(x.r.l, PAGE_L - x.r.x) } : { ...x.r, x: Math.max(x.r.x, PAGE_L), l: x.r.x + x.r.l - Math.max(x.r.x, PAGE_L) };
        return { c: x.c, r: cote === "gauche" ? versDroite(clip) : { ...clip, x: clip.x - PAGE_L } };
      });
    const src = `${source}${cote === "gauche" ? "g" : "d"}`;
    const retires = [...retiresBase];
    const p = construirePage(ici, o, retires);
    if (p.raison) { exclus.push({ source: src, raison: p.raison }); continue; }
    out.push({ portee: "page", famille: "demi-page", cadres: p.cadres, sortie: p.sortie, aplats: aplatsDe(ici), fond: { droite: fondDe(o.fond?.[cote]) }, source: src, lecture: o, retires });
  }
  return out;
}

/** Une double à cheval sur le pli (repère planche) : la photo traversante aimantée à la grille de chaque page, le reste page par page. */
function construireTraversee(mm: { c: CadreL; r: Rm }[], o: Lecture, retires: string[]): { cadres: CadreBib[]; sortie: CadreBib[]; raison: string | null } {
  const photos = mm.filter((x) => x.c.role === "photo");
  if (photos.length > MAX_DOUBLE) return { cadres: [], sortie: [], raison: `plus de ${MAX_DOUBLE} photos sur une double` };
  const out: CadreBib[] = [];
  const parCote = { gauche: [] as { c: CadreL; r: Rm }[], droite: [] as { c: CadreL; r: Rm }[] };
  for (const x of mm) {
    if (x.c.role === "aplat") continue;
    if (x.c.role === "photo" && x.r.x < PAGE_L - 5 && x.r.x + x.r.l > PAGE_L + 5) {
      const g = aimanterPhoto(versDroite({ ...x.r, l: PAGE_L - x.r.x }));
      const d = aimanterPhoto({ ...x.r, x: 0, l: x.r.x + x.r.l - PAGE_L });
      const x0 = PAGE_L - g.x - g.l, x1 = PAGE_L + d.l;
      const y0 = Math.max(g.y, d.y) === g.y ? g.y : d.y, y1 = Math.max(g.y + g.h, d.y + d.h);
      const r = { x: r2(x0), y: r2(Math.min(g.y, d.y, y0)), l: r2(x1 - x0), h: r2(y1 - Math.min(g.y, d.y, y0)) };
      const rp = r.l / r.h;
      const k: CadreBib = { r: "photo", ...r, rapport: [r2(rp / PLAGE_RAPPORT), r2(rp * PLAGE_RAPPORT)], role: "principale" };
      if (x.c.rot) k.rotation = Math.round(x.c.rot);
      out.push(k);
    } else parCote[x.r.x + x.r.l / 2 < PAGE_L ? "gauche" : "droite"].push(x);
  }
  const trav = out.map((k) => ({ x: k.x, y: k.y, l: k.l, h: k.h }));
  const sortie: CadreBib[] = [...out];
  for (const cote of ["gauche", "droite"] as const) {
    const ici = parCote[cote].map((x) => ({ c: x.c, r: cote === "gauche" ? versDroite({ ...x.r, l: Math.min(x.r.l, PAGE_L - x.r.x) }) : { ...x.r, x: Math.max(0, x.r.x - PAGE_L) } }));
    if (!ici.length) continue;
    const textesSeuls = !ici.some((x) => x.c.role === "photo");
    const p = textesSeuls
      ? (() => {
        const cs = ici.map((x) => ({ r: x.c.role as CadreBib["r"], ...aimanterTexte(x.r), forme: formeDe(x.c, o, x.r.h).forme }));
        const ss = ici.flatMap((x, i) => { const k = texteDeSortie(x.c, x.r, cs[i], cs[i].forme, []); return k ? [k] : []; });
        return { cadres: cs, sortie: ss, raison: null };
      })()
      : construirePage(ici, o, retires);
    if (p.raison) return p;
    const enPlanche = (k: CadreBib): CadreBib => (cote === "gauche" ? { ...k, x: r2(PAGE_L - k.x - k.l) } : { ...k, x: r2(k.x + PAGE_L) });
    const aCheval = (back: CadreBib) => trav.find((t) => { const i = inter(t, back); return i > 0 && i < 0.95 * aire(back); });
    for (const k of p.cadres) {
      const back = enPlanche(k);
      if (k.r !== "photo" && aCheval(back)) continue;   // la géométrie d'avant le retirait ; la sortie le pose dedans (plus bas)
      if (k.r === "photo" && trav.some((t) => inter(t, back) > 1) && ![...(o.effets ?? [])].some((e) => EFFETS_CHEVAUCHEMENT.has(e))) return { cadres: [], sortie: [], raison: "une photo chevauche la photo du pli sans que le relevé le dise" };
      out.push(back);
    }
    /* 01/12 après-midi : un texte à cheval sur la photo du pli va DEDANS (marqué sur photo), au lieu d'être retiré */
    for (const k of p.sortie) {
      if (k.r === "photo") { sortie.push(enPlanche(k)); continue; }
      const back = enPlanche(k);
      const t = aCheval(back);
      if (!t) { sortie.push(back); continue; }
      const d = dansLaPhoto(back, t, 2 * PAGE_L);
      if (!d) { remis.retiresEncore++; retires.push(`${k.forme ?? k.r} retiré : à cheval sur la photo du pli, qui ne peut pas le porter`); continue; }
      sortie.push({ ...back, ...d });
    }
  }
  return { cadres: out, sortie, raison: null };
}

/* ─────────────── des pièces aux types ─────────────── */
/** 01/12 après-midi : un texte posé sur une photo (plus de `SUR_PHOTO` de son aire) est marqué `sur: "photo"` (la pose y lit la carte de chaleur). */
function marquerSurPhoto(cs: CadreBib[]): CadreBib[] {
  const ph = cs.filter((c) => c.r === "photo");
  return cs.map((c) => (c.r !== "photo" && ph.some((p) => inter(p, c) > SUR_PHOTO * aire(c)) ? { ...c, sur: "photo" as const } : c));
}
const templateDe = (id: string, portee: "page" | "double", cadres: CadreBib[]): Template => {
  const cs: Cadre[] = cadres.map((c) => ({ role: c.r, x: c.x, y: c.y, l: c.l, h: c.h, ...(c.rotation ? { rotation: c.rotation } : {}) }));
  return { id, nom: id, portee, nbPhotos: cs.filter((c) => c.role === "photo").length, signature: signatureDe(cs), attribut: "original", origine: "epingle", cadres: cs };
};
const geometrie = (cs: CadreBib[]) => JSON.stringify(cs.map((c) => [c.r, c.x, c.y, c.l, c.h, c.rotation ?? 0, c.bord ?? 0, c.rayon ?? 0, c.ombre ? 1 : 0, c.forme ?? ""]));
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0").slice(0, 6);
}

/* les clés des gabarits EXISTANTS (dessinés, générés, grilles), par portée */
const existants = new Map<string, string>();
const noter = (t: Template) => { const k = `${t.portee}|${typeDeGabarit(t)}`; if (!existants.has(k)) existants.set(k, t.id); };
for (const t of TEMPLATES_DESSINES) noter(t);
for (const d of decoupesDePage()) noter(templateDeDecoupe(d));
for (let n = 1; n <= MAX_PAGE; n++) for (const t of grillesPage(n)) noter(t);
for (let n = 1; n <= MAX_DOUBLE; n++) for (const t of grillesDouble(n)) noter(t);

const pieces: Piece[] = lectures.flatMap(lirePieces);
const CODE_FAMILLE = { "demi-page": "DP", pli: "PL", page: "PG" } as const;
const groupes = new Map<string, { famille: Piece["famille"]; portee: Piece["portee"]; cle: string; membres: Piece[] }>();
for (const p of pieces) {
  const cle = typeDeGabarit(templateDe("x", p.portee, p.cadres));
  const k = `${p.famille}|${cle}`;
  const g = groupes.get(k) ?? { famille: p.famille, portee: p.portee, cle, membres: [] };
  g.membres.push(p);
  groupes.set(k, g);
}

const entrees: EntreeBib[] = [];
const piecesParEntree = new Map<string, Piece>();
const doublons: { type: string; cle: string; existant: string; membres: number }[] = [];
const ids = new Set<string>();
const etiquettesDe = (ms: Piece[]): { ton: string[]; forme: string[] } => {
  const c = new Map<string, number>();
  for (const m of ms) for (const e of m.lecture.etiquettes ?? []) c.set(e, (c.get(e) ?? 0) + 1);
  const seuil = Math.max(1, ms.length / 3);
  const tri = [...c].filter(([, n]) => n >= seuil).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([e]) => e);
  return { ton: tri.filter((e) => TONS.has(e)), forme: tri.filter((e) => !TONS.has(e)) };
};
const tri = [...groupes.values()].sort((a, b) => ["demi-page", "pli", "page"].indexOf(a.famille) - ["demi-page", "pli", "page"].indexOf(b.famille) || b.membres.length - a.membres.length || a.cle.localeCompare(b.cle));
for (const g of tri) {
  const dup = existants.get(`${g.portee}|${g.cle}`);
  if (dup) { doublons.push({ type: `${g.famille} ${g.cle}`, cle: g.cle, existant: dup, membres: g.membres.length }); continue; }
  let id = `PB1-${CODE_FAMILLE[g.famille]}-${fnv(`${g.famille}|${g.cle}`)}`;
  while (ids.has(id)) id += "x";
  ids.add(id);
  /* la tête : la géométrie la plus fréquente ; les autres géométries : ses variantes */
  const parGeo = new Map<string, Piece[]>();
  for (const m of [...g.membres].sort((a, b) => a.source.localeCompare(b.source))) { const k = geometrie(m.cadres); parGeo.set(k, [...(parGeo.get(k) ?? []), m]); }
  const geos = [...parGeo.values()].sort((a, b) => b.length - a.length || a[0].source.localeCompare(b[0].source));
  const etq = etiquettesDe(g.membres);
  const nom = (n: number) => `${g.famille === "pli" ? "Double à cheval sur le pli" : g.famille === "demi-page" ? "Demi-page" : "Page"} · ${n} photo${n > 1 ? "s" : ""} · ${g.cle}`;
  geos.forEach((ms, i) => {
    const m = ms[0];
    const vid = i === 0 ? id : `${id}~${m.source.replace("#", ".")}`;
    const retires = [...new Set(ms.flatMap((x) => x.retires))].sort();
    const e: EntreeBib = {
      id: vid, type: id, nom: nom(m.cadres.filter((c) => c.r === "photo").length) + (i ? ` · variante ${m.source}` : ""), portee: g.portee, famille: g.famille, cle: g.cle,
      cadres: marquerSurPhoto(m.sortie), ...(m.aplats.length ? { aplats: m.aplats } : {}), fond: m.fond, ton: etq.ton, forme: etq.forme, sources: ms.map((x) => x.source),
      reproductible: ms.some((x) => x.lecture.reproductible === "partiel") || retires.length ? "partiel" : "oui", ...(retires.length ? { effetsRetires: retires } : {}),
    };
    entrees.push(e);
    piecesParEntree.set(vid, m);
  });
}

/* ─────────────── les ossatures du maquettiste (même format, jamais aimantées) ─────────────── */
type Oss = { id: string; nom: string; portee: "page" | "double"; nbPhotos: number | number[]; cadres: { role: string; x: number; y: number; l: number; h: number; ratio?: [number, number]; bord?: number; ombre?: boolean; geant?: boolean }[]; reglages: { miroir?: string[] | null }; tags: string[] };
const ossatures = JSON.parse(fs.readFileSync(fOssatures, "utf8")) as Oss[];
const ossExclus: Exclu[] = [];
const ossSignales: { id: string; cle: string; existant: string }[] = [];
/** Les déclinaisons par nombre (le nombre aligné est un réglage du maquettiste, pas un gabarit de plus) : cadres photo de la base repris. */
function decliner(o: Oss, n: number): Oss["cadres"] | null {
  const base = o.cadres;
  const ph = base.filter((c) => c.role === "photo"), tx = base.filter((c) => c.role !== "photo");
  if (ph.length === n) return base;
  const colonne = (x: number, l: number, y0: number, hTot: number, k: number, ratio?: [number, number]) => {
    const h = r2((hTot - (k - 1) * GRILLE.gouttiere) / k);
    return Array.from({ length: k }, (_, i) => ({ role: "photo", x, y: r2(y0 + i * (h + GRILLE.gouttiere)), l, h, ...(ratio ? { ratio } : {}) }));
  };
  const id = o.id;
  if (id === "OS-P07") return [...colonne(20, 115, 15, 262, n, [1.2, 2.0]), ...tx];
  if (id === "OS-P09" && n === 5) return [...ph.slice(0, 3), { ...ph[3], x: 50 }, { ...ph[4], x: 110 }, ...tx];
  if (id === "OS-P11" && n === 6) {
    const h = r2((262 - 2 * GRILLE.gouttiere) / 3);
    const rang = (y: number, large: boolean) => large ? [{ role: "photo", x: 20, y, l: 115, h, ratio: [1.0, 1.8] as [number, number] }, { role: "photo", x: 140, y, l: 55, h, ratio: [0.45, 0.8] as [number, number] }] : [{ role: "photo", x: 20, y, l: 55, h, ratio: [0.45, 0.8] as [number, number] }, { role: "photo", x: 80, y, l: 115, h, ratio: [1.0, 1.8] as [number, number] }];
    return [...rang(15, true), ...rang(r2(15 + h + 5), false), ...rang(r2(15 + 2 * (h + 5)), true)];
  }
  if (id === "OS-P13" && n === 4) return [ph[0], ...colonne(140, 55, 15, 173, 3, [0.7, 1.4]), ...tx];
  if (id === "OS-D01" && n === 6) {
    const cell = (x: number) => ({ role: "photo", x, y: 59.5, l: 55, h: 128.5, ratio: [0.35, 0.6] as [number, number] });
    return [cell(15), cell(75), cell(135), cell(230), cell(290), cell(350), tx[0]];
  }
  if (id === "OS-D06") {
    /* « répartis à égalité » : la page gauche prend la photo de plus quand le nombre est impair */
    return [...colonne(75, 115, 15, 262, Math.ceil(n / 2), [1.0, 2.6]), ...colonne(230, 115, 15, 262, Math.floor(n / 2), [1.0, 2.6]), ...tx];
  }
  return null;
}
for (const o of ossatures) {
  const ns = Array.isArray(o.nbPhotos) ? Array.from({ length: o.nbPhotos[1] - o.nbPhotos[0] + 1 }, (_, i) => o.nbPhotos as number[] && (o.nbPhotos as number[])[0] + i) : [o.nbPhotos];
  if (ns.every((n) => n === 0)) { ossExclus.push({ source: o.id, raison: "page sans photo (le moteur ne pose pas encore une page de texte seule)" }); continue; }
  const pleine = o.cadres.some((c) => c.role === "photo" && c.l >= 200);
  for (const n of ns) {
    const cs = decliner(o, n);
    if (!cs) { ossExclus.push({ source: `${o.id} à ${n} photos`, raison: "déclinaison non décrite par le maquettiste" }); continue; }
    const baseId = `OS1-${o.id.slice(3)}${ns.length > 1 ? `-${n}` : ""}`;
    const cadres: CadreBib[] = cs.map((c) => {
      if (c.role === "photo") {
        const k: CadreBib = { r: "photo", x: c.x, y: c.y, l: c.l, h: c.h, rapport: c.ratio ?? [r2(c.l / c.h / PLAGE_RAPPORT), r2((c.l / c.h) * PLAGE_RAPPORT)] };
        if (c.bord) k.bord = c.bord;
        if (c.ombre) k.ombre = true;
        return k;
      }
      const forme: FormeTexte = c.role === "legende" ? "legende" : c.role === "titre" ? (c.geant ? "titre-geant" : "titre") : c.h > 2 * c.l ? "colonne" : "chapeau";
      return { r: c.role as CadreBib["r"], x: c.x, y: c.y, l: c.l, h: c.h, forme };
    });
    const ph = cadres.filter((c) => c.r === "photo");
    const aires = ph.map((c) => c.l * c.h), max = Math.max(...aires);
    const unique = aires.filter((a) => a >= max / 1.7).length === 1;
    ph.forEach((c, i) => { c.role = ph.length === 1 || (unique && aires[i] === max) ? "principale" : aires[i] < DETAIL * PAGE_L * PAGE_H ? "detail" : "accompagnement"; });
    const cle = typeDeGabarit(templateDe("x", o.portee, cadres));
    const dup = existants.get(`${o.portee}|${cle}`);
    if (dup) ossSignales.push({ id: baseId, cle, existant: dup });
    const etq = { ton: o.tags.filter((t) => TONS.has(t)), forme: o.tags.filter((t) => !TONS.has(t)) };
    const e: EntreeBib = { id: baseId, type: baseId, nom: `${o.nom} (maquettiste, ${n} photo${n > 1 ? "s" : ""})`, portee: o.portee, famille: "ossature", cle, cadres: marquerSurPhoto(cadres), fond: o.portee === "double" ? { gauche: "aucun", droite: "aucun" } : { droite: "aucun" }, ...etq, sources: [o.id], reproductible: "oui" };
    entrees.push(e);
    /* le miroir horizontal d'une page (calage au pli ou à l'extérieur), quand le maquettiste le permet et que la page n'est pas pleine */
    if (o.portee === "page" && (o.reglages.miroir ?? []).includes("h") && !pleine) {
      const m = cadres.map((c) => ({ ...c, x: r2(MARGES.interieure + (PAGE_L - MARGES.exterieure) - c.x - c.l) }));
      entrees.push({ ...e, id: `${baseId}.h`, nom: `${e.nom}, en miroir`, cle: typeDeGabarit(templateDe("x", "page", m)), cadres: marquerSurPhoto(m) });
    }
  }
}

/* ─────────────── écrire ─────────────── */
const lignes = entrees.map((e) => `  ${JSON.stringify(e)},`);
const contenu = `/* GÉNÉRÉ par scripts/gabarits-pinterest-vers-moteur.ts : ne pas éditer. ${entrees.length} gabarits (géométrie mm, aucune image). */
import type { EntreeBib } from "./types";

export const ENTREES_BIBLIOTHEQUE: readonly EntreeBib[] = [
${lignes.join("\n")}
];
`;
fs.writeFileSync(SORTIE, contenu);

const compte = (f: string, tete?: boolean) => entrees.filter((e) => e.famille === f && (tete === undefined || (e.id === e.type) === tete)).length;
const rapport = {
  lectures: lectures.length,
  pieces: { "demi-page": pieces.filter((p) => p.famille === "demi-page").length, pli: pieces.filter((p) => p.famille === "pli").length, page: pieces.filter((p) => p.famille === "page").length },
  entres: Object.fromEntries((["demi-page", "pli", "page", "ossature"] as const).map((f) => [f, { types: compte(f, true), variantes: compte(f, false) }])),
  total: entrees.length,
  partiels: entrees.filter((e) => e.reproductible === "partiel").length,
  exclus: { total: exclus.length, parRaison: Object.fromEntries([...exclus.reduce((m, x) => m.set(x.raison, (m.get(x.raison) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])), liste: exclus },
  horsLot: { total: horsLot.length, liste: horsLot.map((x) => x.source) },
  doublonsExistants: { types: doublons.length, visuels: doublons.reduce((s, d) => s + d.membres, 0), liste: doublons },
  ossatures: { exclues: ossExclus, memeTypeQuUnExistant: ossSignales },
  typesRelevesDu23: typesRel.length,
  /* 01/12 après-midi : ce que le lot « textes sur photo, verticaux » a changé dans les ENTRÉES (géométrie de sortie contre géométrie d'avant) */
  lotTextesSurPhoto: {
    textesRemisSurPhoto: entrees.reduce((s, e) => s + (e.famille === "ossature" ? 0 : Math.max(0, e.cadres.filter((c) => c.r !== "photo").length - (piecesParEntree.get(e.id)?.cadres.filter((c) => c.r !== "photo").length ?? 0))), 0),
    textesSurPhoto: entrees.reduce((s, e) => s + e.cadres.filter((c) => c.sur === "photo").length, 0),
    entreesAvecTexteSurPhoto: entrees.filter((e) => e.cadres.some((c) => c.sur === "photo")).length,
    textesVerticaux: entrees.reduce((s, e) => s + e.cadres.filter((c) => c.vertical).length, 0),
    entreesAvecVertical: entrees.filter((e) => e.cadres.some((c) => c.vertical)).length,
    piecesRetiresEncore: remis.retiresEncore,
  },
};
if (fRapport) fs.writeFileSync(fRapport, JSON.stringify(rapport, null, 1));
console.log(`entrés ${entrees.length} :`, JSON.stringify(rapport.entres), `· partiels ${rapport.partiels}`);
console.log(`exclus ${exclus.length} :`, JSON.stringify(rapport.exclus.parRaison));
console.log(`hors de ce lot (couvertures, affiches) ${horsLot.length} · doublons d'existants ${doublons.length} types (${rapport.doublonsExistants.visuels} pièces)`);
console.log(`01/12 après-midi : ${JSON.stringify(rapport.lotTextesSurPhoto)}`);
console.log(`ossatures exclues ${ossExclus.length}, de même type qu'un existant ${ossSignales.length}`);
