/**
 * LES DISPOSITIONS DE TEXTE (02/12) : « comme les gabarits », un catalogue de DONNÉES. Une disposition = une combinaison NOMMÉE de la forme
 * d'un texte (formeTexte.ts : échelles, approche, interligne, biais, casse, lettres empilées, alignement, calage), d'un plan par rapport aux
 * photos (devant, derrière) et d'un contour éventuel, avec ses étiquettes (niveau, usage) et les conditions où elle convient. Aucune ligne de
 * code par disposition : en ajouter une = une entrée de `DISPOSITIONS_TEXTE`, avec ses sources.
 *
 * Tirées des références de Mathias (`design-explorations/gabarits-pinterest-2026-11-23/lectures-mm.jsonl`, codes V…), regardées pour le
 * GESTE, jamais copiées. Ce qui n'est pas fidèle à l'écran, au PDF et dans Affinity n'y est pas (l'arc, les lettres découpées, la photo
 * dans les lettres : voir l'en-tête de formeTexte.ts et le rapport du 02/12).
 *
 * `dispositionsPour(contexte)` rend celles qui conviennent à CE texte dans CETTE mise en page (son usage et sa longueur d'abord, exigés ;
 * puis la photo dessous, la page pleine ou aérée, le niveau graphique de la double), les meilleures d'abord. Pur, déterministe.
 */

import { cadresPropres, templateParId, type Cible, type Disposition } from "./magazine";
import { niveauDe, type NiveauGraphique } from "./etiquettes";
import type { Cadre } from "./types";
import type { CouleurLibre } from "./couleursLibres";
import { REGLAGES_LISIBILITE, coinsTournes, rotationTexte, type FormeDuTexte } from "./formeTexte";
import { PAGE_H } from "./geometrie";

export type NiveauTexte = "sobre" | "editorial" | "artistique" | "tres-crea";
export type UsageTexte = "titre" | "chapeau" | "legende" | "mot-geant";
export type Longueur = "court" | "moyen" | "long";
export type FondTexte = "photo" | "blanc";
export type PageTexte = "pleine" | "aeree";

export type DispositionTexte = {
  /** Stable (`DT-nn`) : jamais renuméroté. */
  id: string;
  /** 2 à 4 mots, ce que la vignette dit. */
  nom: string;
  niveau: NiveauTexte;
  usages: readonly UsageTexte[];
  longueurs: readonly Longueur[];
  /** Où elle se lit bien : sur une photo, sur le blanc (ou un aplat). */
  fonds: readonly FondTexte[];
  pages: readonly PageTexte[];
  /** La forme posée (null : le texte droit, sans forme). */
  forme: FormeDuTexte | null;
  /** Le contour : son épaisseur (mm), et les lettres vides. Sa couleur se choisit à l'application (celle du texte en réserve, sinon contrastée). */
  contour?: { mm: number; reserve?: true };
  /** Le plan : « derriere » n'est proposé qu'à un texte qui RECOUPE une photo sans y être tout entier. */
  plan?: "devant" | "derriere";
  /** Les références où le geste a été relevé (codes de `lectures-mm.jsonl`). */
  sources: readonly string[];
};

const TOUS_FONDS: readonly FondTexte[] = ["photo", "blanc"];
const TOUTES_PAGES: readonly PageTexte[] = ["pleine", "aeree"];

export const DISPOSITIONS_TEXTE: readonly DispositionTexte[] = [
  { id: "DT-01", nom: "Droit", niveau: "sobre", usages: ["titre", "chapeau", "legende", "mot-geant"], longueurs: ["court", "moyen", "long"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: null, sources: ["V002", "V565"] },
  { id: "DT-02", nom: "Centré", niveau: "sobre", usages: ["titre", "chapeau", "legende"], longueurs: ["court", "moyen", "long"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { aligne: "centre" }, sources: ["V565", "V577", "V709"] },
  { id: "DT-03", nom: "Fer à droite", niveau: "editorial", usages: ["titre", "chapeau", "legende"], longueurs: ["court", "moyen"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { aligne: "droite" }, sources: ["V602", "V785"] },
  { id: "DT-04", nom: "Capitales espacées", niveau: "editorial", usages: ["titre", "legende"], longueurs: ["court", "moyen"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { casse: "capitales", approche: 200 }, sources: ["V572", "V661", "V252"] },
  { id: "DT-05", nom: "Repère discret", niveau: "sobre", usages: ["legende"], longueurs: ["court", "moyen"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { casse: "capitales", approche: 120 }, sources: ["V694", "V663"] },
  { id: "DT-06", nom: "Très espacé", niveau: "artistique", usages: ["titre", "mot-geant"], longueurs: ["court"], fonds: TOUS_FONDS, pages: ["aeree"], forme: { casse: "capitales", approche: 600, aligne: "centre" }, sources: ["V572", "V661"] },
  { id: "DT-07", nom: "Serré", niveau: "editorial", usages: ["titre", "mot-geant"], longueurs: ["court", "moyen"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { approche: -50, interligne: 85 }, sources: ["V645", "V547"] },
  { id: "DT-08", nom: "Lettres hautes", niveau: "artistique", usages: ["titre", "mot-geant"], longueurs: ["court"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { casse: "capitales", echelleX: 80, echelleY: 180, approche: -30, interligne: 85 }, sources: ["V547", "V052", "V828", "V710"] },
  { id: "DT-09", nom: "Étiré en largeur", niveau: "artistique", usages: ["mot-geant", "titre"], longueurs: ["court"], fonds: TOUS_FONDS, pages: ["aeree"], forme: { casse: "capitales", echelleX: 160 }, sources: ["V052", "V795"] },
  { id: "DT-10", nom: "Écrasé large", niveau: "tres-crea", usages: ["mot-geant"], longueurs: ["court"], fonds: TOUS_FONDS, pages: ["aeree"], forme: { casse: "capitales", echelleX: 200, echelleY: 60, approche: -20 }, sources: ["V401", "V795"] },
  { id: "DT-11", nom: "Vertical montant", niveau: "editorial", usages: ["titre", "legende", "mot-geant"], longueurs: ["court", "moyen"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { biais: -90, casse: "capitales", approche: 100 }, sources: ["V463", "V252", "V645", "V003"] },
  { id: "DT-12", nom: "Vertical descendant", niveau: "editorial", usages: ["titre", "legende"], longueurs: ["court", "moyen"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { biais: 90, approche: 60 }, sources: ["V022", "V313", "V624"] },
  { id: "DT-13", nom: "Léger biais", niveau: "artistique", usages: ["titre", "mot-geant"], longueurs: ["court", "moyen"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { biais: -6 }, sources: ["V016", "V615"] },
  { id: "DT-14", nom: "En diagonale", niveau: "tres-crea", usages: ["titre", "mot-geant"], longueurs: ["court"], fonds: TOUS_FONDS, pages: ["aeree"], forme: { biais: -30, casse: "capitales", aligne: "centre", calage: "milieu" }, sources: ["V594", "V016"] },
  { id: "DT-15", nom: "Lettres empilées", niveau: "artistique", usages: ["titre", "mot-geant"], longueurs: ["court"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { empile: true, casse: "capitales", aligne: "centre", interligne: 90 }, sources: ["V400", "V644", "V049"] },
  { id: "DT-16", nom: "Géant derrière", niveau: "tres-crea", usages: ["mot-geant", "titre"], longueurs: ["court"], fonds: ["photo"], pages: TOUTES_PAGES, forme: { casse: "capitales", approche: -30, interligne: 85 }, plan: "derriere", sources: ["V466", "V482", "V766", "V706", "V022"] },
  { id: "DT-17", nom: "Géant devant", niveau: "artistique", usages: ["mot-geant", "titre"], longueurs: ["court", "moyen"], fonds: ["photo"], pages: TOUTES_PAGES, forme: { casse: "capitales", approche: -20 }, plan: "devant", sources: ["V589", "V780", "V800"] },
  { id: "DT-18", nom: "Contour seul", niveau: "tres-crea", usages: ["mot-geant", "titre"], longueurs: ["court"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { casse: "capitales" }, contour: { mm: 0.6, reserve: true }, sources: ["V042", "V399", "V594", "V579"] },
  { id: "DT-19", nom: "Contour plein", niveau: "artistique", usages: ["titre", "mot-geant"], longueurs: ["court", "moyen"], fonds: ["photo"], pages: TOUTES_PAGES, forme: null, contour: { mm: 0.3 }, sources: ["V654"] },
  { id: "DT-20", nom: "Chapeau aéré", niveau: "editorial", usages: ["chapeau"], longueurs: ["moyen", "long"], fonds: TOUS_FONDS, pages: ["aeree"], forme: { aligne: "centre", interligne: 140 }, sources: ["V023", "V709"] },
  { id: "DT-21", nom: "Minuscules en pied", niveau: "editorial", usages: ["titre", "mot-geant"], longueurs: ["court", "moyen"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { casse: "minuscules", calage: "bas", approche: -20 }, sources: ["V033", "V049"] },
  { id: "DT-22", nom: "Citation au centre", niveau: "editorial", usages: ["chapeau", "titre"], longueurs: ["moyen", "long"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { aligne: "centre", calage: "milieu", interligne: 130 }, sources: ["V374", "V595"] },
  { id: "DT-23", nom: "Pied à droite", niveau: "editorial", usages: ["titre", "chapeau", "legende"], longueurs: ["court", "moyen"], fonds: TOUS_FONDS, pages: TOUTES_PAGES, forme: { aligne: "droite", calage: "bas" }, sources: ["V602", "V785"] },
];

export const dispositionTexteParId = (id: string): DispositionTexte | null => DISPOSITIONS_TEXTE.find((d) => d.id === id) ?? null;

/**
 * Les seuils du contexte, À CONFIRMER par Mathias (de départ, pris sur les références) :
 * - `COURT`, `MOYEN` : un texte d'au plus 20 signes est court, d'au plus 90 moyen, long au-delà ;
 * - `GEANT_SIGNES`, `GEANT_HAUTEUR_MM` : un titre d'au plus 14 signes dans un cadre d'au moins 40 mm de haut se traite en mot géant ;
 * - `SUR_PHOTO` : un texte dont 30 % de l'aire est sur une photo est « sur photo » (le seuil de reglagesGabarit.ts) ;
 * - `CHEVAUCHE_MIN`, `CHEVAUCHE_MAX` : il RECOUPE une photo (le « mot qui passe derrière ») entre 5 % et 95 % de son aire ;
 * - `PAGE_PLEINE` : les photos couvrent au moins 60 % de la page ou de la double.
 * - `LISTE_MAX` : combien de dispositions la barre propose au plus (« Suivante » les fait défiler).
 */
export const REGLAGES_DISPOSITIONS = { COURT: 20, MOYEN: 90, GEANT_SIGNES: 14, GEANT_HAUTEUR_MM: 40, SUR_PHOTO: 0.3, CHEVAUCHE_MIN: 0.05, CHEVAUCHE_MAX: 0.95, PAGE_PLEINE: 0.6, LISTE_MAX: 16 } as const;

/** Ce qu'on sait du texte et de sa mise en page. */
/** `cadre` (02/12) : le cadre du texte dans le repère de sa disposition (rotation comprise) et `largeur` celle de la disposition (210 une page,
 *  420 une double) : une disposition qui TOURNE le texte n'est proposée que si le cadre tourné reste dans la page (même marge que « Hors page »). */
export type ContexteTexte = {
  usage: UsageTexte; longueur: Longueur; surPhoto: boolean; chevauche: boolean; page: PageTexte; niveau: NiveauGraphique;
  cadre?: { x: number; y: number; l: number; h: number; rotation?: number }; largeur?: number;
};

const aire = (c: { l: number; h: number }): number => Math.max(0, c.l) * Math.max(0, c.h);
const inter = (a: Cadre, b: Cadre): number => {
  const l = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return l > 0 && h > 0 ? l * h : 0;
};

/**
 * Le contexte du texte n° `index` (les textes comptés) d'une disposition, pour le texte AFFICHÉ (`contenu` : l'écrit, sinon le lieu). La part
 * sur photo est la somme des recouvrements (bornée à 1) : une approximation prudente, les photos d'une disposition se chevauchent peu.
 */
export function contexteDuTexte(d: Disposition, cible: Cible, index: number, contenu: string): ContexteTexte | null {
  const cadres = cadresPropres(d, cible);
  if (!cadres) return null;
  const textes = cadres.filter((c) => c.role !== "photo");
  const c = textes[index];
  if (!c || c.role === "photo") return null;
  const n = [...contenu.trim()].length;
  const R = REGLAGES_DISPOSITIONS;
  const longueur: Longueur = n <= R.COURT ? "court" : n <= R.MOYEN ? "moyen" : "long";
  const geant = !!c.geant || (c.role === "titre" && n > 0 && n <= R.GEANT_SIGNES && c.h >= R.GEANT_HAUTEUR_MM);
  const usage: UsageTexte = c.role === "legende" ? "legende" : c.role === "texte" ? "chapeau" : geant ? "mot-geant" : "titre";
  const photos = cadres.filter((x) => x.role === "photo");
  const part = aire(c) > 0 ? Math.min(1, photos.reduce((s, p) => s + inter(p, c), 0) / aire(c)) : 0;
  const t = templateParId(d.templateId);
  const surface = t ? (t.portee === "double" ? 2 : 1) * 210 * 297 : 210 * 297;
  const couverte = Math.min(1, photos.reduce((s, p) => s + aire(p), 0) / surface);
  return {
    usage, longueur, surPhoto: part >= R.SUR_PHOTO, chevauche: part > R.CHEVAUCHE_MIN && part < R.CHEVAUCHE_MAX,
    page: couverte >= R.PAGE_PLEINE ? "pleine" : "aeree", niveau: t ? niveauDe(t) : 1,
    cadre: { x: c.x, y: c.y, l: c.l, h: c.h, ...(c.rotation ? { rotation: c.rotation } : {}) }, largeur: cible === "double" ? 420 : 210,
  };
}

/** Le niveau d'une disposition sur l'échelle des gabarits (1 sobre, 2 éditorial et artistique, 3 très créa), en demi-crans. */
const RANG_NIVEAU: Readonly<Record<NiveauTexte, number>> = { sobre: 1, editorial: 1.5, artistique: 2.5, "tres-crea": 3 };

/**
 * Les dispositions qui conviennent à ce contexte, les meilleures d'abord. EXIGÉ : l'usage et la longueur ; « derrière » seulement sur un texte
 * qui recoupe une photo, « devant » sur un texte qui en touche une ; une disposition qui tourne le texte, seulement si le cadre tourné reste
 * dans la page (`sortDeLaPage`). Puis la note : le fond (+2), la page (+1), la distance au niveau de la
 * double (−1 par cran). À note égale, l'ordre du catalogue. Au plus `LISTE_MAX`.
 */
/** Le cadre de ce contexte, tourné par la forme `f`, sort-il de la page ? (la règle de la pastille « Hors page », `alertesForme`) */
export function sortDeLaPage(ctx: ContexteTexte, f: FormeDuTexte | null | undefined): boolean {
  if (!ctx.cadre || !f?.biais) return false;
  const m = REGLAGES_LISIBILITE.MARGE_HORS_PAGE_MM, L = ctx.largeur ?? 210;
  return coinsTournes(ctx.cadre, rotationTexte(ctx.cadre.rotation, f)).some((p) => p.x < -m - 1e-6 || p.x > L + m + 1e-6 || p.y < -m - 1e-6 || p.y > PAGE_H + m + 1e-6);
}

export function dispositionsPour(ctx: ContexteTexte): DispositionTexte[] {
  const fond: FondTexte = ctx.surPhoto ? "photo" : "blanc";
  return DISPOSITIONS_TEXTE
    .map((d, i) => ({ d, i }))
    .filter(({ d }) => d.usages.includes(ctx.usage) && d.longueurs.includes(ctx.longueur)
      && (d.plan !== "derriere" || ctx.chevauche) && (d.plan !== "devant" || ctx.chevauche || ctx.surPhoto) && !sortDeLaPage(ctx, d.forme))
    .map(({ d, i }) => ({ d, i, note: (d.fonds.includes(fond) ? 2 : 0) + (d.pages.includes(ctx.page) ? 1 : 0) - Math.abs(RANG_NIVEAU[d.niveau] - ctx.niveau) }))
    .sort((a, b) => b.note - a.note || a.i - b.i)
    .slice(0, REGLAGES_DISPOSITIONS.LISTE_MAX)
    .map((x) => x.d);
}

/**
 * Ce que l'application d'une disposition écrit (le geste `formerTexte`) : sa forme (ou aucune), son contour (ou aucun) et son plan. La couleur
 * du contour : celle du texte quand les lettres sont vides, sinon celle qui contraste avec lui (encre sous un texte clair, papier sinon).
 * La police du texte n'est pas touchée. `texteClair` : le texte est blanc ou papier.
 */
export function reglageDeDisposition(d: DispositionTexte, couleurTexte: CouleurLibre, texteClair: boolean): {
  forme: FormeDuTexte | null; contour: { mm: number; couleur: CouleurLibre; reserve?: true } | null; plan?: "devant" | "derriere";
} {
  return {
    forme: d.forme ? { ...d.forme } : null,
    contour: d.contour ? { mm: d.contour.mm, couleur: d.contour.reserve ? couleurTexte : texteClair ? "encre" : "papier", ...(d.contour.reserve ? { reserve: true as const } : {}) } : null,
    ...(d.plan ? { plan: d.plan } : {}),
  };
}
