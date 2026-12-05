/**
 * Les opérations pures de l'éditeur : composer, ajouter, retirer, remplacer, échanger, déplacer,
 * réordonner, gabarits, fusion, séparation, planches. Aucune interface, aucune horloge.
 *
 * Chacune rend une `Issue` (le magazine, ou le MÊME objet s'il est refusé, plus le bilan) ou un magazine.
 * Toutes les règles de choix viennent de `gabaritsClasses` : le meilleur gabarit de la note.
 */

import {
  aDerniere, candidats, coteSeul, dispositionDe, ecrireTexte as ecrireTexteMagazine, recadrer as recadrerMagazine, supprimerPlanche as supprimerPlancheMagazine,
  templateParId, vider as viderMagazine, versionGabaritsEnregistres,
  type Cible, type CoteSeul, type Disposition, type Hesitation, type Magazine, type Planche, type PhotoRef, type RefCadre, type TexteCadre,
} from "../magazine";
import { MAX_PHOTOS_DOUBLE, MAX_PHOTOS_PAGE } from "../grilles";
import { partEnRupture, partVide } from "../genere";
import { genereesDoublesPour } from "../genereDouble";
import { rangerParTypes, typeContenant } from "../typesGabarits";
import { ZOOM_MIN, avecHabillage, cadrer, fractionVersVue, recadrageParContenu, type Recadrage } from "../recadrage";
import { apresRetrait, reborneGroupes, unionsDesGroupes } from "../doublons";
import type { Detourage } from "../detourage";
import { PAGE_L, type Rect } from "../geometrie";
import type { Template } from "../types";
import { REGLAGES } from "./reglages";
import { convientSignature, fondPropose } from "../signatures";
import { baseDeId, idRegle, reglagesDeId, reglagesPropres, type ReglagesGabarit } from "../reglagesGabarit";
import type { CouleurLibre } from "../couleursLibres";
import {
  BONUS_ORIGINE, CIBLES, LIBELLE, MALUS_RUPTURE, MALUS_SIGNATURE_HORS, MALUS_STYLE, MALUS_VIDE, PENALITE_PLI, PENALITE_REPETITION, POIDS_GRANDE_COUPE, TOLERANCE_RAPPORT,
  affectation, borner, cadresPhoto, cadresPhotoDe, cadresTexte, cadresTexteDe, dimsCadre, dimsDeRef, egal, estCouverture, estEntier, estNeutre, idsDispo, idsMagazine, idsPlanche,
  indexPlanche, maxDe, neutre, photosDe, plancheDe, porteeDe, saisi, texteDe, textesInitiaux,
} from "./outils";
import type { Dims, FamilleGabarits, Issue, Refus } from "./types";
import { ecrireCouverture, recadrerCouverture } from "./gestesCouverture";

/** Le catalogue vu par les opérations : seules les mesures comptent. */
export type CatalogueRef = ReadonlyMap<string, PhotoRef>;

/* ─────────────────────────── 2 à 7. Mesures et règles ─────────────────────────── */

/** La photo du catalogue, ou un fantôme carré : la note reste définie, l'id n'est jamais perdu. */
export function refPour(cat: CatalogueRef | null | undefined, id: string | null): PhotoRef {
  const p = cat && id !== null ? cat.get(id) : undefined;
  return p ?? { id: id ?? "", nom: id ?? "", l: 1, h: 1, date: null };
}

const rapport = (o: Dims): number => {
  const l = Number.isFinite(o.l) && o.l > 0 ? o.l : 1;
  const h = Number.isFinite(o.h) && o.h > 0 ? o.h : 1;
  return l / h;
};

/** La part (0 à 1) de la zone importante d'une photo qui tombe dans la bande du pli (± `pli_mm` autour de la pliure),
 *  une fois la photo posée dans ce cadre avec son recadrage par contenu. 0 si le cadre ne touche pas le pli. */
export function partDansLePli(photo: Dims, cadre: Rect, zone: { x: number; y: number; l: number; h: number }): number {
  return partDansLePliPose(photo, cadre, recadrageParContenu(photo, cadre, zone), zone);
}

/** F4 : la même mesure, avec le recadrage RÉEL du cadre (après les gestes de l'atelier). */
export function partDansLePliPose(photo: Dims, cadre: Rect, r: Recadrage, zone: { x: number; y: number; l: number; h: number }): number {
  const pli = REGLAGES.pli_mm.valeur;
  if (cadre.x + cadre.l <= PAGE_L - pli || cadre.x >= PAGE_L + pli) return 0;
  const c = cadrer(photo, cadre, r);
  /* habillage : la zone est lue sur la photo droite ; une image tournée ou retournée la montre ailleurs */
  const z = fractionVersVue(zone, r);
  /* la zone en mm, repère planche */
  const zx0 = cadre.x + c.x + z.x * c.l, zx1 = zx0 + z.l * c.l;
  const a = Math.max(zx0, PAGE_L - pli), b = Math.min(zx1, PAGE_L + pli);
  if (b <= a || zx1 <= zx0) return 0;
  return (b - a) / (zx1 - zx0);
}

/** 1 − min(rp, rc) / max(rp, rc), dans [0, 1[. */
export function perteCadre(photo: Dims, cadre: Dims): number {
  const rp = rapport(photo), rc = rapport(cadre);
  return 1 - Math.min(rp, rc) / Math.max(rp, rc);
}

/** La part (0 à 1) de la zone utile d'une page que ses photos laissent nue (genere.ts : `partVide`) ; une double (lot R) : la moyenne de ses deux pages. */
export const videDe = (t: Template): number => partVide(t);

/** Somme des pertes (une grande coupe compte plus, 09/11) + pénalité de répétition − le bonus de l'ORIGINE (`BONUS_ORIGINE` : les dessinés devant, puis les générés du lot D, jamais les grilles). */
export function noterGabarit(t: Template, photos: readonly (Dims & { zone?: { x: number; y: number; l: number; h: number } | null; date?: string | null })[], precedent: string | null): number {
  const cs = cadresPhoto(t);
  let s = 0;
  for (let i = 0; i < cs.length; i++) {
    const p = perteCadre(photos[i] ?? { l: 1, h: 1 }, cs[i]);
    s += p + POIDS_GRANDE_COUPE * p * p;
    /* lot 2 (B3, R-25) : rien d'important dans le pli d'une double ; un visage sur le pli coûte plus qu'une grande coupe */
    if (photos[i]?.zone && t.portee === "double") s += PENALITE_PLI * partDansLePli(photos[i], cs[i], photos[i].zone!);
  }
  if (t.id === precedent) s += PENALITE_REPETITION;
  s -= BONUS_ORIGINE[t.portee][t.origine];
  if (t.origine === "genere") s += MALUS_VIDE * videDe(t) + MALUS_RUPTURE * partEnRupture(t);
  /* lot Signatures (R183) : une signature qui ne convient pas aux photos (un fait sans date, deux jours pour une journée) passe derrière les dessinés */
  if (t.origine === "signature" && !convientSignature(t, photos)) s += MALUS_SIGNATURE_HORS;
  /* 02/12 : une double style ne se propose jamais d'office (au tiroir et sous R) */
  if (t.origine === "style") s += MALUS_STYLE;
  return s;
}

export type GabaritNote = { template: Template; note: number };

/** 06/11 : la famille d'un gabarit se LIT dans ses cadres : rien à ranger à la main. */
export const avecTexte = (t: Template): boolean => t.cadres.some((c) => c.role !== "photo");
export const dansFamille = (t: Template, f: FamilleGabarits): boolean => f === "tous" || (f === "avec") === avecTexte(t);

/* Lot D : une page de 3 photos a des centaines de candidats générés ; le tiroir redemande le classement à chaque survol et R à chaque
   pression. Les pages se mémoïsent par ce qui les détermine (les mesures des photos, le gabarit d'avant, les gabarits enregistrés) ; la note
   d'une page ne lit jamais `zone` (seul le pli d'une double s'en sert), les doubles ne se mémoïsent pas. Les listes rendues ne se modifient pas. */
const MEMO_CLASSES_MAX = 300;
const memoClasses = new Map<string, readonly GabaritNote[]>();

/**
 * Les gabarits de ce nombre et de cette portée, triés par note croissante. Tri stable : à égalité
 * (au milliardième près, pour absorber l'ordre des additions flottantes), l'ordre de `candidats`.
 */
export function gabaritsClasses(portee: "page" | "double", photos: readonly PhotoRef[], precedent: string | null): GabaritNote[] {
  if (!Array.isArray(photos) || photos.length === 0 || photos.length > maxDe(portee)) return [];
  const cle = portee === "page" ? `${versionGabaritsEnregistres()}|${precedent ?? ""}|${photos.map((p) => `${p.l}x${p.h}`).join(",")}` : null;
  if (cle !== null) {
    const deja = memoClasses.get(cle);
    if (deja) return deja.slice();
  }
  /* lot R (D1) : les doubles GÉNÉRÉES (deux pages de la grammaire) prennent place entre les dessinés et les grilles ; leur présélection
     par page se fait avec la note de page d'ici (un seul endroit règle l'ordre) */
  const brut = candidats(portee, [...photos]);
  const generees = portee === "double" ? genereesDoublesPour(photos, (t, ph) => noterGabarit(t, ph, null)) : [];
  const liste = (generees.length ? [...brut.filter((t) => t.origine !== "grille"), ...generees, ...brut.filter((t) => t.origine === "grille")] : brut)
    .filter((t) => t.nbPhotos === photos.length && t.portee === portee)
    .map((template, i) => {
      const note = noterGabarit(template, photos, precedent);
      return { template, note, cle: Math.round(note * 1e9), i };
    })
    .sort((a, b) => a.cle - b.cle || a.i - b.i)
    .map(({ template, note }) => ({ template, note }));
  if (cle !== null) {
    if (memoClasses.size >= MEMO_CLASSES_MAX) memoClasses.clear();
    memoClasses.set(cle, liste);
  }
  return liste.slice();
}

/** T23 : rapport à moins de 15 % = zoom gardé, décalages à l'échelle, rebornés ; sinon neutre. */
export function reporterRecadrage(r: Recadrage | null, photo: Dims, ancien: Dims | null, nouveau: Dims | null): Recadrage {
  /* habillage : le quart de tour, le miroir et le flou suivent l'image d'un cadre à l'autre, même quand le cadrage repart du neutre */
  if (!r || !ancien || !nouveau || estNeutre(r)) return r ? avecHabillage(neutre(), r) : neutre();
  const q = rapport(nouveau) / rapport(ancien);
  if (q < 1 / TOLERANCE_RAPPORT || q > TOLERANCE_RAPPORT) return avecHabillage(neutre(), r);
  const c = cadrer(photo, nouveau, { ...r, dx: r.dx * (nouveau.l / ancien.l), dy: r.dy * (nouveau.h / ancien.h) });
  return avecHabillage(c, r);
}

/** T24 : textes saisis reportés par rôle et par rang (1er titre → 1er titre) ; sans place = perdu. */
export function reporterTextes(anciens: readonly TexteCadre[], tA: Template | null, tB: Template): { textes: TexteCadre[]; perdus: number } {
  if (tA && tA.id === tB.id && anciens.length === cadresTexte(tB).length) {
    return { textes: anciens.map((t) => ({ ...t })), perdus: 0 };
  }
  const textes = textesInitiaux(tB);
  const rolesB = cadresTexte(tB).map((c) => c.role);
  const rolesA = tA ? cadresTexte(tA).map((c) => c.role) : [];
  const rang: Record<string, number> = {};
  let perdus = 0;
  anciens.forEach((t, j) => {
    const role = rolesA[j];
    if (!role) { if (saisi(t)) perdus++; return; }
    rang[role] = (rang[role] ?? -1) + 1;
    /* lot G : un texte coloré suit aussi, écrit ou non (sa couleur va avec lui) ; seul un texte écrit compte perdu */
    if (!saisi(t) && !t.couleur) return;
    let vu = -1, cible = -1;
    for (let x = 0; x < rolesB.length; x++) if (rolesB[x] === role && ++vu === rang[role]) { cible = x; break; }
    if (cible < 0) { if (saisi(t)) perdus++; }
    else textes[cible] = { ...textes[cible], ...(saisi(t) ? { contenu: t.contenu } : {}), ...(t.couleur ? { couleur: t.couleur } : {}) };
  });
  return { textes, perdus };
}

/* ─────────────────────────── 8. Le cœur : composer ─────────────────────────── */

type SourcePhoto = { r: Recadrage | null; cadre: Dims | null; hes?: Hesitation; det?: Detourage };

/** Le détourage (01/12 nuit) suit sa photo : le masque est posé sur la photo, pas sur le cadre (detourage.ts). Écrit seulement s'il existe. */
export const avecDetourage = <A extends Disposition["photos"][number]>(aff: A, det: Detourage | undefined): A =>
  det && aff.photoId ? { ...aff, detourage: det } : aff;

/** L'hésitation suit sa photo (lot 3) ; changée de cadre, la photo de derrière repart d'un recadrage neutre. */
export const avecHesitation = <A extends Disposition["photos"][number]>(aff: A, h: Hesitation | undefined): A =>
  h && aff.photoId && h.photoId !== aff.photoId ? { ...aff, hesitation: { ...h, recadrage: neutre() } } : aff;

/** Recadrage et cadre de chaque photo posée sur la planche (pour le report T23). */
function sourcesDe(p: Planche): Map<string, SourcePhoto> {
  const s = new Map<string, SourcePhoto>();
  for (const x of photosDe(p)) {
    if (!x.photoId) continue;
    const d = dispositionDe(p, x.ref.cible);
    if (!d) continue;
    s.set(x.photoId, { r: d.photos[x.ref.index].recadrage, cadre: dimsCadre(d, x.ref.index), hes: d.photos[x.ref.index].hesitation, det: d.photos[x.ref.index].detourage });
  }
  return s;
}

/** Le gabarit de la même cible sur la planche d'avant (page : même côté ; double : sa double). */
export function precedentDe(m: Magazine, i: number, cible: Cible): string | null {
  if (i <= 0) return null;
  const q = m.planches[i - 1];
  if (cible === "double") return q.mode === "double" && q.double ? q.double.templateId : null;
  return q.mode === "pages" && q[cible] ? q[cible].templateId : null;
}

export function composerDisposition(
  ids: readonly string[], portee: "page" | "double", cat: CatalogueRef, precedent: string | null, templateId: string | null,
  sources: ReadonlyMap<string, SourcePhoto>, anciens: readonly TexteCadre[], tA: Template | null,
): { disposition: Disposition | null; textesPerdus: number } {
  if (ids.length === 0) return { disposition: null, textesPerdus: anciens.filter(saisi).length };
  if (ids.length > maxDe(portee)) throw new Error(`composer : ${ids.length} photos pour une ${portee}`);
  const refs = ids.map((id) => refPour(cat, id));
  let t: Template | null = null;
  if (templateId) {
    const x = templateParId(templateId);
    if (x && x.portee === portee && x.nbPhotos === ids.length) t = x;
  }
  if (!t) t = gabaritsClasses(portee, refs, precedent)[0].template;
  const cs = cadresPhoto(t);
  const photos = ids.map((id, i) => {
    const src = sources.get(id);
    return avecDetourage(avecHesitation({ photoId: id, recadrage: src ? reporterRecadrage(src.r, refs[i], src.cadre, { l: cs[i].l, h: cs[i].h }) : recadrageParContenu(refs[i], cs[i], refs[i].zone) }, src?.hes), src?.det);
  });
  const { textes, perdus } = reporterTextes(anciens, tA, t);
  /* un gabarit enregistré par l'atelier (lot 4) : la disposition garde ses cadres, elle se relit sans lui */
  const propres = t.origine === "atelier" ? { cadres: t.cadres.map((c) => ({ ...c })) } : {};
  return { disposition: { templateId: t.id, photos, textes, ...propres }, textesPerdus: perdus };
}

/** Le gabarit vu par le report des textes : celui de la disposition, ou ses cadres retouchés (lot 4) sous un id qui
 *  ne peut égaler aucun gabarit (le report se fait alors par rôle et par rang). */
export function gabaritDe(d: Disposition | null): Template | null {
  if (!d) return null;
  if (!d.cadres) return templateParId(d.templateId);
  return { id: `${d.templateId}~retouche`, nom: "", portee: "page", nbPhotos: 0, signature: "", attribut: "original", origine: "atelier", cadres: d.cadres };
}

export function remplacerPlanche(m: Magazine, i: number, p: Planche): Magazine {
  if (m.planches[i] === p) return m;
  const planches = m.planches.slice();
  planches[i] = p;
  return { ...m, planches };
}

export const avecDispo = (p: Planche, cible: Cible, d: Disposition | null): Planche => (cible === "double"
  ? { ...p, mode: "double", double: d, gauche: null, droite: null }
  : { ...p, mode: "pages", double: null, [cible]: d });

export type OptionsComposer = { templateId?: string | null; sources?: ReadonlyMap<string, SourcePhoto> };

/**
 * Reconstruit la disposition d'une cible avec `ids` dans cet ordre : gabarit imposé ou le meilleur de la note,
 * photo i → cadre i, recadrages reportés, textes reportés. `ids` vide → null. Une cible « double » sur une
 * planche en pages la fait passer en double (fusion) ; une cible page sur une double est refusée (perte).
 */
export function composer(
  m: Magazine, plancheId: string, cible: Cible, ids: readonly string[], cat: CatalogueRef, opts?: OptionsComposer,
): { magazine: Magazine; textesPerdus: number } {
  const o = opts ?? {};
  const i = indexPlanche(m, plancheId);
  if (i < 0 || !CIBLES.includes(cible)) return { magazine: m, textesPerdus: 0 };
  const p = m.planches[i];
  if (cible !== "double" && p.mode === "double") return { magazine: m, textesPerdus: 0 };
  const seul = coteSeul(m, i);
  if (seul && cible !== seul) return { magazine: m, textesPerdus: 0 };
  const ancienne = dispositionDe(p, cible);
  const tA = gabaritDe(ancienne);
  const sources = sourcesDe(p);
  if (o.sources) for (const [k, v] of o.sources) if (!sources.has(k)) sources.set(k, v);
  const r = composerDisposition(ids, porteeDe(cible), cat, precedentDe(m, i, cible), o.templateId ?? null,
    sources, ancienne ? ancienne.textes : [], tA);
  /* Pages → double : les textes saisis sur les deux pages ne passent pas dans le gabarit double, ils sont perdus
     ET comptés (I18). Latent tant qu'aucun gabarit de page n'avait de texte ; les épingles du 29/10 en ont. */
  const pagesPerdues = cible === "double" && p.mode === "pages"
    ? [p.gauche, p.droite].reduce((n, d) => n + (d ? d.textes.filter(saisi).length : 0), 0) : 0;
  /* une double retournée (lot 4) le reste quand on y ajoute ou retire une photo */
  const neuve = r.disposition && cible === "double" && ancienne?.miroir ? { ...r.disposition, miroir: true as const } : r.disposition;
  return { magazine: remplacerPlanche(m, i, avecFondPropose(avecDispo(p, cible, neuve), p, cible, ancienne, neuve)), textesPerdus: r.textesPerdus + pagesPerdues };
}

/**
 * Lot Signatures (16/11, R182) : une signature qui PROPOSE un fond (`Template.fond`, un rôle du nuancier) le pose dans `Planche.fond` quand
 * elle arrive sur la planche (elle n'y était pas) et que la planche n'a AUCUN fond : jamais elle n'écrase une couleur posée par l'atelier.
 * Ensuite le fond est une couleur libre comme une autre ; Annuler le retire avec la pose (le même geste).
 */
function avecFondPropose(neuve: Planche, avant: Planche, cible: Cible, ancienne: Disposition | null, d: Disposition | null): Planche {
  if (!d || avant.fond || (ancienne && ancienne.templateId === d.templateId)) return neuve;
  const t = templateParId(d.templateId);
  const f = t ? fondPropose(t, cible, !!d.miroir) : null;
  return f ? { ...neuve, fond: f } : neuve;
}

/* ─────────────────────────── 9 à 21. Les opérations ─────────────────────────── */

export const issue = (magazine: Magazine, refus: Refus | null, extra?: Partial<Issue>): Issue => ({
  magazine, restees: [], textesPerdus: 0, refus, dejaLa: 0, posees: [], ignorees: 0, ...(extra ?? {}),
});

/** La cible réelle d'un dépôt : planche 1 → droite ; dernière planche → gauche (lot E) ; planche en double → double. */
function cibleReelle(m: Magazine, i: number, cible: Cible): Cible {
  const seul = coteSeul(m, i);
  if (seul) return seul;
  return m.planches[i].mode === "double" ? "double" : cible;
}

export type OptionsAjouter = { sources?: ReadonlyMap<string, SourcePhoto>; autorises?: ReadonlySet<string> };

/**
 * 9. Ajouter (T3, T5, T6, T7, T9) : n'évince jamais. Ids déjà sur la planche ignorés, ids inconnus du
 * catalogue ignorés (sauf `opts.autorises`), insertion à `position` ou à la fin, surplus dans `restees`.
 */
export function ajouter(
  m: Magazine, plancheId: string, cible: Cible, ids: readonly string[], cat: CatalogueRef, position?: number, opts?: OptionsAjouter,
): Issue {
  const o = opts ?? {};
  const i = indexPlanche(m, plancheId);
  if (i < 0 || !Array.isArray(ids)) return issue(m, "rien");
  const c = cibleReelle(m, i, cible);
  if (!CIBLES.includes(c)) return issue(m, "rien");
  const p = m.planches[i];
  const fusion = c === "double" && p.mode === "pages";
  const existantes = fusion ? [...idsDispo(p.gauche), ...idsDispo(p.droite)] : idsDispo(dispositionDe(p, c));
  const surPlanche = new Set(idsPlanche(p));
  const vus = new Set<string>();
  const nouvelles: string[] = [];
  let dejaLa = 0, ignorees = 0;
  for (const id of ids) {
    if (typeof id !== "string" || !(cat.has(id) || o.autorises?.has(id))) { ignorees++; continue; }
    if (surPlanche.has(id) || vus.has(id)) { dejaLa++; continue; }
    vus.add(id);
    nouvelles.push(id);
  }
  if (nouvelles.length === 0) return issue(m, dejaLa > 0 ? "deja_la" : "rien", { dejaLa, ignorees });
  const place = maxDe(porteeDe(c)) - existantes.length;
  if (place <= 0) return issue(m, "pleine", { restees: nouvelles, dejaLa, ignorees });
  const posees = nouvelles.slice(0, place);
  const restees = nouvelles.slice(place);
  const pos = position !== undefined && Number.isFinite(position) ? borner(Math.trunc(position), 0, existantes.length) : existantes.length;
  const liste = [...existantes.slice(0, pos), ...posees, ...existantes.slice(pos)];
  const r = composer(m, plancheId, c, liste, cat, { sources: o.sources });
  return issue(r.magazine, null, { restees, textesPerdus: r.textesPerdus, dejaLa, ignorees, posees });
}

/** 10. Retirer : la cible se recompose à n − 1 (meilleur gabarit), null à 0. */
export function retirer(m: Magazine, ref: RefCadre, cat: CatalogueRef): Issue {
  const a = affectation(m, ref);
  if (!a || !a.photoId) return issue(m, "rien");
  const p = plancheDe(m, ref.plancheId);
  const d = p ? dispositionDe(p, ref.cible) : null;
  if (!d) return issue(m, "rien");
  const liste = d.photos.flatMap((x, k) => (k === ref.index || !x.photoId ? [] : [x.photoId]));
  if (d.cadres && liste.length) {
    /* une page retouchée (lot 4) garde ses autres cadres : seul celui de la photo retirée s'en va */
    let k = -1;
    const cadres = d.cadres.filter((c) => c.role !== "photo" || ++k !== ref.index);
    const photos = d.photos.filter((_, j) => j !== ref.index);
    const i = indexPlanche(m, ref.plancheId);
    /* habillage (doublons.ts) : un doublon qui perd son origine la remplace, un groupe d'une fenêtre perd son nom, les fenêtres restantes se rebornent */
    const nd = reborneGroupes(apresRetrait({ ...d, photos, cadres }), (id) => refPour(cat, id));
    const reste = nd.photos.some((x) => x.photoId === a.photoId);
    return issue(remplacerPlanche(m, i, avecDispo(m.planches[i], ref.cible, nd)), null, reste ? {} : { retiree: a.photoId });
  }
  const r = composer(m, ref.plancheId, ref.cible, liste, cat);
  return issue(r.magazine, null, { textesPerdus: r.textesPerdus, retiree: a.photoId });
}

function poserAffectation(m: Magazine, ref: RefCadre, aff: Disposition["photos"][number]): Magazine {
  const i = indexPlanche(m, ref.plancheId);
  const p = m.planches[i];
  const d = dispositionDe(p, ref.cible);
  if (!d) return m;
  const photos = d.photos.slice();
  photos[ref.index] = aff;
  return remplacerPlanche(m, i, avecDispo(p, ref.cible, { ...d, photos }));
}


/** 12. Échanger deux photos posées ; gabarits inchangés ; recadrages reportés. Refus si doublon sur une planche (I9). */
export function echangerIssue(m: Magazine, a: RefCadre, b: RefCadre, cat: CatalogueRef): Issue {
  const fa = affectation(m, a), fb = affectation(m, b);
  if (!fa || !fb || !fa.photoId || !fb.photoId) return issue(m, "rien");
  if (a.plancheId === b.plancheId && a.cible === b.cible && a.index === b.index) return issue(m, "rien");
  if (fa.photoId === fb.photoId) return issue(m, "rien");
  if (a.plancheId !== b.plancheId) {
    const pa = plancheDe(m, a.plancheId), pb = plancheDe(m, b.plancheId);
    if (!pa || !pb) return issue(m, "rien");
    if (idsPlanche(pa).includes(fb.photoId) || idsPlanche(pb).includes(fa.photoId)) return issue(m, "deja_la");
  }
  const ca = dimsDeRef(m, a);
  const cb = dimsDeRef(m, b);
  const nA = avecDetourage(avecHesitation({ photoId: fb.photoId, recadrage: reporterRecadrage(fb.recadrage, refPour(cat, fb.photoId), cb, ca) }, fb.hesitation), fb.detourage);
  const nB = avecDetourage(avecHesitation({ photoId: fa.photoId, recadrage: reporterRecadrage(fa.recadrage, refPour(cat, fa.photoId), ca, cb) }, fa.hesitation), fa.detourage);
  return issue(poserAffectation(poserAffectation(m, a, nA), b, nB), null);
}
export const echanger = (m: Magazine, a: RefCadre, b: RefCadre, cat: CatalogueRef): Magazine => echangerIssue(m, a, b, cat).magazine;

/** 11. Remplacer (T17) : même gabarit, recadrage neutre ; déjà sur la planche → échange (T3). */
export function remplacer(m: Magazine, ref: RefCadre, photoId: string, cat: CatalogueRef): Issue {
  const a = affectation(m, ref);
  if (!a || !a.photoId || typeof photoId !== "string" || !cat.has(photoId) || a.photoId === photoId) return issue(m, "rien");
  const p = plancheDe(m, ref.plancheId);
  const autre = p ? photosDe(p).find((x) => x.photoId === photoId) : undefined;
  if (autre) {
    const r = echangerIssue(m, ref, autre.ref, cat);
    return issue(r.magazine, r.refus, { echange: true });
  }
  /* l'hésitation reste au cadre, sauf si la photo posée EST celle de derrière (elle ne peut pas être des deux côtés) */
  const h = a.hesitation && a.hesitation.photoId !== photoId ? a.hesitation : undefined;
  return issue(poserAffectation(m, ref, h ? { photoId, recadrage: neutre(), hesitation: h } : { photoId, recadrage: neutre() }), null, { posees: [photoId], retiree: a.photoId });
}

/** 14. Réordonner dans la même disposition ; gabarit gardé ; recadrages reportés. */
export function reordonner(m: Magazine, plancheId: string, cible: Cible, de: number, vers: number, cat: CatalogueRef): Magazine {
  const i = indexPlanche(m, plancheId);
  if (i < 0) return m;
  const p = m.planches[i];
  const d = dispositionDe(p, cible);
  if (!d) return m;
  const n = d.photos.length;
  if (!estEntier(de) || !estEntier(vers) || de < 0 || vers < 0 || de >= n || vers >= n || de === vers) return m;
  const cs = cadresPhotoDe(d);
  if (cs.length !== n) return m;
  const ordre = d.photos.map((a, k) => ({ a, k }));
  const [x] = ordre.splice(de, 1);
  ordre.splice(vers, 0, x);
  const photos = ordre.map(({ a, k }, j) => {
    const r = a.photoId ? reporterRecadrage(a.recadrage, refPour(cat, a.photoId), cs[k], cs[j]) : neutre();
    /* une photo restée à sa place garde son hésitation telle quelle */
    return avecDetourage(k === j && a.hesitation ? { photoId: a.photoId, recadrage: r, hesitation: a.hesitation } : avecHesitation({ photoId: a.photoId, recadrage: r }, a.hesitation), a.detourage);
  });
  return remplacerPlanche(m, i, avecDispo(p, cible, { ...d, photos }));
}

/** 13. Déplacer : retirer puis ajouter, atomique (refus = même magazine). Même cible : réordonner si position. */
export function deplacerPhoto(
  m: Magazine, de: RefCadre, vers: { plancheId: string; cible: Cible; position?: number } | null | undefined, cat: CatalogueRef,
): Issue {
  const a = affectation(m, de);
  if (!a || !a.photoId || !vers) return issue(m, "rien");
  const iv = indexPlanche(m, vers.plancheId);
  if (iv < 0) return issue(m, "rien");
  const c = cibleReelle(m, iv, vers.cible);
  if (!CIBLES.includes(c)) return issue(m, "rien");
  if (vers.plancheId === de.plancheId) {
    if (c === de.cible) {
      if (vers.position === undefined || !Number.isFinite(vers.position)) return issue(m, "rien");
      const g = Math.trunc(vers.position);
      const v = g > de.index ? g - 1 : g;
      const pd = plancheDe(m, de.plancheId);
      const dd = pd ? dispositionDe(pd, de.cible) : null;
      const n = dd ? dd.photos.length : 0;
      const m2 = reordonner(m, de.plancheId, de.cible, de.index, borner(v, 0, n - 1), cat);
      return issue(m2, m2 === m ? "rien" : null);
    }
    if (c === "double") return issue(m, "rien");
  }
  const photoId = a.photoId;
  const pd = plancheDe(m, de.plancheId);
  const src = new Map<string, SourcePhoto>([[photoId, { r: a.recadrage, cadre: pd ? dimsCadre(dispositionDe(pd, de.cible), de.index) : null, hes: a.hesitation, det: a.detourage }]]);
  const r1 = retirer(m, de, cat);
  const r2 = ajouter(r1.magazine, vers.plancheId, c, [photoId], cat, vers.position, { sources: src, autorises: new Set([photoId]) });
  if (r2.refus || r2.posees.length === 0) return issue(m, r2.refus ?? "pleine");
  return issue(r2.magazine, null, { textesPerdus: r1.textesPerdus + r2.textesPerdus });
}

/** 15. Choisir un gabarit de même nombre et même portée : photos et ordre gardés. */
export function choisirGabarit(m: Magazine, plancheId: string, cible: Cible, templateId: string, cat: CatalogueRef): Issue {
  const i = indexPlanche(m, plancheId);
  if (i < 0) return issue(m, "rien");
  const d = dispositionDe(m.planches[i], cible);
  const t = templateParId(templateId);
  const ids = idsDispo(d);
  /* le même gabarit sur une page retouchée (lot 4) la remet d'origine */
  if (!d || !t || t.portee !== porteeDe(cible) || t.nbPhotos !== ids.length || (t.id === d.templateId && !d.cadres)) return issue(m, "rien");
  const r = composer(m, plancheId, cible, ids, cat, { templateId });
  return issue(r.magazine, null, { textesPerdus: r.textesPerdus });
}

/**
 * 16. R (06/11 ; T-208, 16/11, R177) : la TÊTE du type suivant (ou précédent), en boucle, dans la famille choisie. Les types rangent
 * `gabaritsClasses` sans en changer l'ordre (`rangerParTypes`) : R passe d'une disposition à une autre, plus d'une taille à l'autre.
 * `quoi: "variante"` (touche V, R178) : la variante suivante DU TYPE POSÉ (la tête, puis l'ordre du classement), en boucle.
 * Un gabarit hors de la liste (retiré, retouché en libre) : R va à la tête du premier type, V ne fait rien.
 */
export function autreGabarit(m: Magazine, plancheId: string, cible: Cible, sens: 1 | -1, cat: CatalogueRef, famille: FamilleGabarits = "tous", quoi: "type" | "variante" = "type"): Issue {
  const i = indexPlanche(m, plancheId);
  if (i < 0) return issue(m, "rien");
  const d = dispositionDe(m.planches[i], cible);
  if (!d) return issue(m, "rien");
  const ids = idsDispo(d);
  const liste = gabaritsClasses(porteeDe(cible), ids.map((id) => refPour(cat, id)), precedentDe(m, i, cible))
    .filter((x) => dansFamille(x.template, famille) || x.template.id === d.templateId);
  if (liste.length < 2) return issue(m, "rien");
  const types = rangerParTypes(liste);
  const k = typeContenant(types, d.templateId);
  const s = sens === -1 ? -1 : 1;
  let suivant: Template;
  if (quoi === "variante") {
    if (k < 0 || types[k].membres.length < 2) return issue(m, "rien");
    const ms = types[k].membres;
    const j = ms.findIndex((x) => x.template.id === d.templateId);
    suivant = ms[(j + s + ms.length) % ms.length].template;
  } else {
    if (!types.length || (k >= 0 && types.length < 2)) return issue(m, "rien");
    suivant = k < 0 ? types[0].tete.template : types[(k + s + types.length) % types.length].tete.template;
  }
  return choisirGabarit(m, plancheId, cible, suivant.id, cat);
}

/**
 * 16 bis (01/12 après-midi, C23). RÉGLER LE GABARIT d'une disposition (« un gabarit = une ossature + des réglages ») : miroir, fond par côté, textes
 * par zone (`reglagesGabarit.ts`). L'id posé devient `<id de base>@R1.<réglages>` (`idRegle`) ; `null` ou des réglages neutres rendent le
 * gabarit de base. Les photos, leur ordre et leurs recadrages restent (`composer` avec le gabarit voulu) ; un texte écrit dans une zone
 * rendue absente est perdu ET compté (I18). Le FOND de la planche suit le réglage du côté : `aucun` retire le fond de ce côté (même posé
 * à la main), `couleur` / `inverse` posent le rôle du gabarit réglé ; un côté sans réglage n'est pas touché. Refus (rien) : planche ou
 * disposition absente, disposition RETOUCHÉE (ses cadres ne suivent plus un gabarit), id illisible, réglages déjà posés.
 */
export function reglerGabaritPlanche(m: Magazine, plancheId: string, cible: Cible, reglages: ReglagesGabarit | null, cat: CatalogueRef): Issue {
  const i = indexPlanche(m, plancheId);
  if (i < 0 || !CIBLES.includes(cible)) return issue(m, "rien");
  const p = m.planches[i];
  const d = dispositionDe(p, cible);
  if (!d || d.cadres || !d.photos.length) return issue(m, "rien");
  const id = idRegle(baseDeId(d.templateId), reglages);
  if (id === d.templateId) return issue(m, "rien");
  const t = templateParId(id);
  const ids = idsDispo(d);
  if (!t || t.portee !== porteeDe(cible) || t.nbPhotos !== ids.length) return issue(m, "rien");
  const r = composer(m, plancheId, cible, ids, cat, { templateId: id });
  /* le fond de la planche, côté par côté, selon le réglage (repère du gabarit → côtés de la planche) */
  const voulu = reglagesPropres(reglages).fond;
  let m2 = r.magazine;
  if (voulu) {
    const pl = m2.planches[i];
    const seul = coteSeul(m2, i);
    type Cote = "gauche" | "droite";
    const autre = (c: Cote): Cote => (c === "gauche" ? "droite" : "gauche");
    /* une page : son seul réglage (`droite`, ou `gauche` à défaut) vaut pour la page posée ; une double retournée échange ses côtés */
    const vp = voulu.droite ?? voulu.gauche;
    const paires: [Cote, NonNullable<typeof vp>][] = t.portee === "page"
      ? (vp && cible !== "double" ? [[seul ?? cible, vp]] : [])
      : (["gauche", "droite"] as const).flatMap((c): [Cote, NonNullable<typeof vp>][] => { const v = voulu[c]; return v ? [[d.miroir ? autre(c) : c, v]] : []; });
    const propose = fondPropose(t, cible, !!d.miroir) ?? {};
    const fond: Partial<Record<Cote, CouleurLibre>> = { ...(pl.fond ?? {}) };
    for (const [cp, v] of paires) {
      if (v === "aucun") delete fond[cp];
      else if (propose[cp]) fond[cp] = propose[cp]!;
    }
    const { fond: _f, ...reste } = pl;
    void _f;
    const neuve: Planche = fond.gauche || fond.droite ? { ...reste, fond: { ...(fond.gauche ? { gauche: fond.gauche } : {}), ...(fond.droite ? { droite: fond.droite } : {}) } } : reste;
    m2 = remplacerPlanche(m2, i, neuve);
  }
  return issue(m2, m2 === m ? "rien" : null, { textesPerdus: r.textesPerdus });
}

/** Les réglages du gabarit posé sur une disposition ({} sans réglage ; null sans disposition, retouchée, ou id illisible). */
export function reglagesDeDisposition(m: Magazine, plancheId: string, cible: Cible): ReglagesGabarit | null {
  const i = indexPlanche(m, plancheId);
  const d = i < 0 ? null : dispositionDe(m.planches[i], cible);
  return d && !d.cadres ? reglagesDeId(d.templateId) : null;
}

/** 17. Pages → double, gauche puis droite. Jamais de surplus (6 + 6 = 12). */
export function fusionner(m: Magazine, plancheId: string, cat: CatalogueRef): Issue {
  const i = indexPlanche(m, plancheId);
  if (i <= 0 || coteSeul(m, i) || m.planches[i].mode !== "pages") return issue(m, "rien");
  const p = m.planches[i];
  const r = composer(m, plancheId, "double", [...idsDispo(p.gauche), ...idsDispo(p.droite)], cat);
  return issue(r.magazine, null, { textesPerdus: r.textesPerdus });
}

/** 18. Double → pages : ceil(n/2) à gauche, le reste à droite (T26). */
export function separer(m: Magazine, plancheId: string, cat: CatalogueRef): Issue {
  const i = indexPlanche(m, plancheId);
  if (i <= 0 || coteSeul(m, i) || m.planches[i].mode !== "double") return issue(m, "rien");
  const p = m.planches[i];
  const d = p.double;
  const ids = idsDispo(d);
  const g = Math.ceil(ids.length / 2);
  const sources = sourcesDe(p);
  const tA = gabaritDe(d);
  const gauche = composerDisposition(ids.slice(0, g), "page", cat, precedentDe(m, i, "gauche"), null, sources, d ? d.textes : [], tA);
  const droite = composerDisposition(ids.slice(g), "page", cat, precedentDe(m, i, "droite"), null, sources, [], null);
  const q: Planche = { ...p, mode: "pages", double: null, gauche: gauche.disposition, droite: droite.disposition };
  return issue(remplacerPlanche(m, i, q), null, { textesPerdus: gauche.textesPerdus + droite.textesPerdus });
}

/** La règle d'ids du vrai code (`prochainId`) : pl-(max + 1). */
export function prochainId(m: Magazine): string {
  const max = m.planches.reduce((acc, p) => {
    const k = /^pl-(\d+)$/.exec(p.id);
    return k ? Math.max(acc, Number(k[1])) : acc;
  }, 0);
  return `pl-${max + 1}`;
}

/** 19. Une planche « pages » vide juste après. `idImpose` (unique) prime sur `prochainId`. Lot E : jamais après la dernière page, qui reste en dernier (après elle = juste avant elle). */
export function insererDouble(m: Magazine, apresPlancheId: string, idImpose?: string): { magazine: Magazine; plancheId: string | null } {
  const i = indexPlanche(m, apresPlancheId);
  if (i < 0) return { magazine: m, plancheId: null };
  const id = idImpose && indexPlanche(m, idImpose) < 0 ? idImpose : prochainId(m);
  const planches = m.planches.slice();
  planches.splice(Math.min(i + 1, aDerniere(m) ? planches.length - 1 : planches.length), 0, { id, mode: "pages", double: null, gauche: null, droite: null });
  return { magazine: { ...m, planches }, plancheId: id };
}

/**
 * 19 bis. Des doubles pages NEUVES pour des photos (lâcher sur le chemin de fer, « Poser » un groupe) : au plus
 * 12 par double, réparties à parts égales (20 → 10 + 10), insérées à la place `index` (jamais avant la planche 1, jamais après la dernière page, lot E).
 * Ids imposés `pl-<premierNumero + j>`. Une photo déjà posée ailleurs est acceptée, comme pour `ajouter`.
 */
export function creerDoubles(m: Magazine, index: number, ids: readonly string[], cat: CatalogueRef, premierNumero: number): Issue {
  if (!Array.isArray(ids) || !Number.isFinite(index)) return issue(m, "rien");
  const vus = new Set<string>();
  const valides: string[] = [];
  let ignorees = 0, dejaLa = 0;
  for (const id of ids) {
    if (typeof id !== "string" || !cat.has(id)) { ignorees++; continue; }
    if (vus.has(id)) { dejaLa++; continue; }
    vus.add(id);
    valides.push(id);
  }
  if (!valides.length) return issue(m, "rien", { ignorees, dejaLa });
  const k = Math.ceil(valides.length / MAX_PHOTOS_DOUBLE);
  let apres = m.planches[borner(Math.trunc(index), 1, m.planches.length - (aDerniere(m) ? 1 : 0)) - 1].id;
  let x = m, debut = 0, premiere: string | null = null;
  for (let j = 0; j < k; j++) {
    const n = Math.ceil((valides.length - debut) / (k - j));
    const r = insererDouble(x, apres, `pl-${premierNumero + j}`);
    if (!r.plancheId) return issue(m, "rien", { ignorees, dejaLa });
    x = ajouter(r.magazine, r.plancheId, "double", valides.slice(debut, debut + n), cat).magazine;
    premiere ??= r.plancheId;
    apres = r.plancheId;
    debut += n;
  }
  return issue(x, null, { posees: valides, ignorees, dejaLa, nouvellePlanche: premiere });
}

/** 20. Réordonner les planches ; la planche 1 ne bouge pas, rien ne passe devant elle ; la dernière page (lot E) non plus, rien ne passe derrière elle. */
export function deplacerPlanche(m: Magazine, plancheId: string, versIndex: number): Magazine {
  const i = indexPlanche(m, plancheId);
  if (i <= 0 || coteSeul(m, i) || !Number.isFinite(versIndex)) return m;
  const v = borner(Math.trunc(versIndex), 1, m.planches.length - 1 - (aDerniere(m) ? 1 : 0));
  if (v === i) return m;
  const planches = m.planches.slice();
  const [p] = planches.splice(i, 1);
  planches.splice(v, 0, p);
  return { ...m, planches };
}

/** La planche est-elle pleine ? `seul` : le côté de sa page seule (planche 1 : la droite ; dernière page : la gauche), `null` pour une planche courante. */
export function estPleine(p: Planche, seul: CoteSeul | null): boolean {
  const n = (d: Disposition | null) => idsDispo(d).length;
  if (seul) return n(p[seul]) >= MAX_PHOTOS_PAGE;
  if (p.mode === "double") return n(p.double) >= MAX_PHOTOS_DOUBLE;
  return n(p.gauche) >= MAX_PHOTOS_PAGE && n(p.droite) >= MAX_PHOTOS_PAGE;
}

/** T12 : la cible d'un dépôt sur une vignette ; null si la planche est pleine. */
export function cibleSurPlanche(m: Magazine, plancheId: string): Cible | null {
  const i = indexPlanche(m, plancheId);
  if (i < 0) return null;
  const p = m.planches[i];
  const seul = coteSeul(m, i);
  if (estPleine(p, seul)) return null;
  if (seul) return seul;
  if (p.mode === "double") return "double";
  return idsDispo(p.gauche).length <= idsDispo(p.droite).length ? "gauche" : "droite";
}

/** 21. Ajouter sur une planche du chemin de fer (T12). */
export function ajouterSurPlanche(m: Magazine, plancheId: string, ids: readonly string[], cat: CatalogueRef): Issue {
  if (indexPlanche(m, plancheId) < 0) return issue(m, "rien");
  const c = cibleSurPlanche(m, plancheId);
  if (!c) return issue(m, "pleine", { restees: Array.isArray(ids) ? ids.filter((id) => cat.has(id)) : [] });
  return ajouter(m, plancheId, c, ids, cat);
}

/** Vider sans effet si déjà vide (le vrai `vider` rend toujours un nouvel objet). */
export function vider(m: Magazine, plancheId: string): Magazine {
  const p = plancheDe(m, plancheId);
  if (!p || (!p.double && !p.gauche && !p.droite)) return m;
  return viderMagazine(m, plancheId);
}
export function supprimerPlanche(m: Magazine, plancheId: string): Magazine {
  const i = indexPlanche(m, plancheId);
  if (i < 0) return m;
  if (coteSeul(m, i)) return vider(m, plancheId);
  return supprimerPlancheMagazine(m, plancheId);
}

/** Recadrage borné (jamais de blanc), sans effet si identique. */
export function recadrerCadre(m: Magazine, ref: RefCadre, r: Recadrage | null | undefined, cat: CatalogueRef): Magazine {
  if (estCouverture(ref)) return recadrerCouverture(m, ref.index, r, cat);
  const a = affectation(m, ref);
  if (!a || !a.photoId || !r) return m;
  const cadre = dimsDeRef(m, ref) ?? { l: 1, h: 1 };
  const c = cadrer(refPour(cat, a.photoId), cadre, {
    ...r, zoom: Number.isFinite(r.zoom) ? r.zoom : ZOOM_MIN, dx: Number.isFinite(r.dx) ? r.dx : 0, dy: Number.isFinite(r.dy) ? r.dy : 0,
  });
  /* habillage : le quart, le miroir et le flou viennent du recadrage DEMANDÉ (le geste qui pivote ou floute les pose ici) */
  const b = avecHabillage(c, r);
  if (egal(b, a.recadrage)) return m;
  /* une fenêtre (doublons.ts) : toutes celles de son groupe prennent le même recadrage, l'image reste continue */
  return pourLeGroupe(m, ref, (x) => recadrerMagazine(x.m, x.ref, b));
}

/** Applique `f` au cadre visé et, s'il est une fenêtre d'un groupe, à chacune des autres fenêtres du groupe (une seule image). */
export function pourLeGroupe(m: Magazine, ref: RefCadre, f: (x: { m: Magazine; ref: RefCadre }) => Magazine): Magazine {
  const d = dispositionDe(plancheDe(m, ref.plancheId) ?? { id: "", mode: "pages", double: null, gauche: null, droite: null }, ref.cible);
  const cadres = cadresPhotoDe(d);
  const g = cadres[ref.index]?.groupe;
  const unions = g ? unionsDesGroupes(cadres) : null;
  if (!g || !unions?.has(g)) return f({ m, ref });
  let x = m;
  cadres.forEach((c, k) => { if (c.groupe === g) x = f({ m: x, ref: { ...ref, index: k } }); });
  return x;
}

/** Écrire un texte ; vide = le libellé revient (T29). */
export function ecrireTexteCadre(m: Magazine, ref: RefCadre, contenu: string): Magazine {
  if (estCouverture(ref)) return ecrireCouverture(m, ref.index, contenu);
  const t = texteDe(m, ref);
  if (!t || typeof contenu !== "string") return m;
  const p = plancheDe(m, ref.plancheId);
  const d = p ? dispositionDe(p, ref.cible) : null;
  const cadre = cadresTexteDe(d)[ref.index];
  if (!cadre) return m;
  const v = contenu === "" ? LIBELLE[cadre.role] : contenu;
  if (v === t.contenu) return m;
  return ecrireTexteMagazine(m, ref, { contenu: v });
}

/* ─────────────────────────── 22. Mesures diverses ─────────────────────────── */

export function photosIndisponibles(m: Magazine, cat: CatalogueRef): string[] {
  return [...new Set(idsMagazine(m).filter((id) => !cat.has(id)))];
}
export const dpi = (photo: Dims, cadre: Dims, r?: Recadrage | null): number => 25.4 / cadrer(photo, cadre, r ?? neutre()).echelle;
/** Le nombre de pages : la première (1) et la dernière (1) seules, deux par planche entre elles (lot E : toujours PAIR). Un magazine d'avant le lot E (sans dernière page) : 1 + 2 par planche suivante, impair. */
export const pagesDe = (m: Magazine): number => (aDerniere(m) ? 2 * (m.planches.length - 1) : 1 + 2 * (m.planches.length - 1));
