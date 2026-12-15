/**
 * LES ENTRÉES DU MOTEUR, FIGÉES (14/12/2026, filet, lot 1 ; METHODE.md case 4, ticket T-234).
 *
 * Ce que la vue « Étapes » tient d'un projet au moment où on le fige : le catalogue, les mesures locales, la lecture IA et les photos
 * écartées à l'atelier. C'est tout ce que `rapportDeLecture` lit. Le fichier porte aussi le rapport de Lecture RENDU ce jour-là : c'est
 * la sortie de référence que le corpus rejouera.
 *
 * Le fichier ne sort jamais du poste : le dépôt est public, le corpus vit hors git (décision de Mathias du 14/12). Aucune image, aucune
 * adresse : toute valeur qui ressemble à une adresse (http, blob, data) est remplacée par null à l'écriture.
 *
 * Module pur : aucun réseau, aucune base, rien du navigateur. Il ne change aucune décision du moteur.
 */

import { lireLectureIA, relierLectureIA, type LectureIA } from "../editeur/lectureIA";
import type { Lecture } from "../editeur/mesures";
import type { PhotoMaq } from "../editeur/types";
import type { ProjetFige } from "./composition";
import { rapportDeLecture, type DonneesLecture, type RapportLecture } from "./lecture";

export const FORMAT_ENTREES = "bj-moteur-entrees";
export const VERSION_ENTREES = 1;

export type EntreesFigees = {
  format: typeof FORMAT_ENTREES; version: typeof VERSION_ENTREES; titre: string; quand: string;
  /** Vrai quand le fichier, relu, rend le même rapport de Lecture que l'écran (prouvé à l'écriture). */
  allerRetour: boolean;
  catalogue: [string, PhotoMaq][];
  lecture: Lecture;
  lectureIA: LectureIA | null;
  ecarteesAtelier: string[];
  /** Lot 2 (15/12) : ce que la composition de référence lit du projet. Absent d'un fichier du lot 1 : le titre du fichier, pages inconnues. */
  projet?: ProjetFige;
  /** `composition` (lot 2) : posée par `npm run golden -- --accepter`, jamais par l'écran (la composition gèlerait l'éditeur). */
  attendu: { lecture: RapportLecture; composition?: unknown };
};

const estAdresse = (v: unknown): boolean => typeof v === "string" && /^(https?:|blob:|data:)/i.test(v);
/** Une photo sans la moindre adresse (les adresses signées expirent, et elles mènent aux images). */
function sansAdresses(p: PhotoMaq): PhotoMaq {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) o[k] = estAdresse(v) ? null : v;
  return o as PhotoMaq;
}

/** Les données de la Lecture, relues d'un fichier d'entrées déjà décodé. */
export function donneesDepuisEntrees(e: Pick<EntreesFigees, "catalogue" | "lecture" | "lectureIA" | "ecarteesAtelier">): DonneesLecture {
  const catalogue = new Map(e.catalogue);
  return { catalogue, lecture: e.lecture, lectureIA: e.lectureIA ? relierLectureIA(e.lectureIA, catalogue) : null, ecarteesAtelier: new Set(e.ecarteesAtelier) };
}

/** Le même objet, clés triées : deux rapports égaux s'écrivent à l'identique. */
export function ecritureStable(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x);
}

/** Fige les entrées et prouve l'aller-retour : le fichier relu doit rendre le rapport de l'écran. */
export function figerEntrees(d: DonneesLecture, titre: string, quand: string, projet?: ProjetFige): EntreesFigees {
  const base = {
    catalogue: [...d.catalogue].map(([id, p]): [string, PhotoMaq] => [id, sansAdresses(p)]),
    lecture: d.lecture,
    lectureIA: d.lectureIA ? d.lectureIA.source : null,
    ecarteesAtelier: [...d.ecarteesAtelier].sort(),
  };
  const attendu = rapportDeLecture(d);
  /* relu comme le fera le corpus : après un passage par le texte */
  const relu = JSON.parse(JSON.stringify(base)) as typeof base;
  const allerRetour = ecritureStable(rapportDeLecture(donneesDepuisEntrees(relu))) === ecritureStable(attendu);
  return { format: FORMAT_ENTREES, version: VERSION_ENTREES, titre, quand, allerRetour, ...base, ...(projet ? { projet } : {}), attendu: { lecture: attendu } };
}

export type EntreesLues = { ok: true; valeur: EntreesFigees } | { ok: false; phrase: string };
/** Relit un fichier d'entrées ; refuse ce qui n'en est pas un, sans rien deviner. */
export function lireEntrees(texte: string): EntreesLues {
  let x: unknown;
  try { x = JSON.parse(texte); } catch { return { ok: false, phrase: "entrées : le fichier n'est pas du JSON" }; }
  if (!x || typeof x !== "object" || Array.isArray(x)) return { ok: false, phrase: "entrées : il faut un objet" };
  const o = x as Record<string, unknown>;
  if (o.format !== FORMAT_ENTREES) return { ok: false, phrase: `entrées : format « ${String(o.format)} » inconnu` };
  if (o.version !== VERSION_ENTREES) return { ok: false, phrase: `entrées : version ${String(o.version)} inconnue` };
  if (!Array.isArray(o.catalogue) || !o.lecture || typeof o.lecture !== "object" || !Array.isArray(o.ecarteesAtelier)) return { ok: false, phrase: "entrées : catalogue, lecture ou photos écartées absents" };
  if (!o.attendu || typeof o.attendu !== "object" || !(o.attendu as Record<string, unknown>).lecture) return { ok: false, phrase: "entrées : le rapport attendu est absent" };
  if (o.lectureIA !== null) {
    const l = lireLectureIA(o.lectureIA);
    if (!l.ok) return { ok: false, phrase: `entrées : lecture IA refusée (${l.phrase})` };
  }
  return { ok: true, valeur: x as EntreesFigees };
}

/** Le projet d'un fichier : le sien, sinon le titre du fichier et un nombre de pages inconnu (fichier du lot 1). */
export const projetDesEntrees = (e: EntreesFigees): ProjetFige => e.projet ?? { titre: e.titre, pagesCommandees: null };

/** Le texte à télécharger. */
export const exportDesEntrees = (e: EntreesFigees): string => JSON.stringify(e, null, 1);
