/**
 * ÉTAPE 1, LA LECTURE : tout ce qui a été lu, réuni dans UNE lecture que le moteur sait déjà lire (format v7). Module PUR (16/12/2026, D40).
 * Les fiches, les reprises, le récit et les temps voyagent ensemble (`fiches`) ; les champs du compositeur en sont TIRÉS (`photoIADeFiche`).
 */

import { FORMAT_LECTURE_IA, VERSION_LECTURE_IA_7, type LectureIA, type TempsEtage } from "../editeur/lectureIA";
import { nomsDeLecture } from "../editeur/premierJet";
import type { Catalogue } from "../editeur/types";
import { MODELE_FICHE, photoIADeFiche, type FichePhoto } from "./fichePhoto";
import type { RecitProjet } from "./ficheProjet";
import { estReprise, type GroupeReprise } from "./reprises";

export type Lu = { fiches: ReadonlyMap<string, FichePhoto>; groupes: readonly GroupeReprise[]; recit: RecitProjet | null; temps: readonly TempsEtage[]; quand: string };

export function assemblerLecture(cat: Catalogue, lu: Lu): LectureIA {
  const noms = nomsDeLecture(cat), nom = (id: string): string | null => noms.get(id) ?? null;
  const photos: Record<string, ReturnType<typeof photoIADeFiche>> = {}, fiches: Record<string, FichePhoto> = {};
  for (const [id, f] of lu.fiches) { const n = nom(id); if (n) { fiches[n] = f; photos[n] = photoIADeFiche(f); } }
  const nommes = lu.groupes.map((g) => ({ ...g, photos: g.photos.map(nom).filter((n): n is string => !!n), meilleure: nom(g.meilleure) ?? "" })).filter((g) => g.photos.length >= 2);
  /* une reprise a sa meilleure ; une même scène n'en a pas (décision du 20/12) */
  const groupes = nommes.filter((g) => !estReprise(g) || g.photos.includes(g.meilleure));
  const reprises = groupes.filter(estReprise);
  /* la MÊME SCÈNE part en groupe « à placer ensemble », jamais en pile : aucune photo n'y est cachée sous une autre */
  const scenes = groupes.filter((g) => !estReprise(g) && g.photos.length <= 12)
    .map((g) => ({ type: g.photos.length === 2 ? "duo" as const : g.photos.length === 3 ? "trio" as const : "combo" as const, photos: g.photos, idee: "Même scène" }));
  return {
    format: FORMAT_LECTURE_IA, version: VERSION_LECTURE_IA_7, photos, groupes: scenes,
    rafales: reprises.map((g) => ({ photos: g.photos, garder: [g.meilleure], usage: "meilleure_seule" as const, pourquoi: g.raison || "même photo refaite" })),
    lecture: { modeles: [MODELE_FICHE], dollars: lu.temps.reduce((s, t) => s + t.dollars, 0), quand: lu.quand },
    fiches: { version: 1, photos: fiches, groupes, recit: lu.recit, temps: [...lu.temps] },
  };
}

/** Deux postes : la lecture la plus récente gagne ; à date égale (une correction de l'atelier ne change pas la date), celle du navigateur. */
export function laPlusRecente(ici: LectureIA | null, serveur: LectureIA | null): LectureIA | null {
  if (!ici || !serveur) return ici ?? serveur;
  return (serveur.lecture?.quand ?? "") > (ici.lecture?.quand ?? "") ? serveur : ici;
}

/** Les fiches d'une lecture, rendues aux photos du catalogue ; vide si la lecture est d'avant. */
export function fichesDe(l: LectureIA | null, cat: Catalogue): Map<string, FichePhoto> {
  const m = new Map<string, FichePhoto>();
  if (l?.fiches) for (const [id, n] of nomsDeLecture(cat)) { const f = l.fiches.photos[n]; if (f) m.set(id, f); }
  return m;
}
/** Les groupes d'une lecture, rendus aux photos du catalogue. */
export function groupesDe(l: LectureIA | null, cat: Catalogue): GroupeReprise[] {
  const id = new Map([...nomsDeLecture(cat)].map(([i, n]) => [n, i] as const));
  return (l?.fiches?.groupes ?? []).map((g) => ({ ...g, photos: g.photos.map((n) => id.get(n)).filter((x): x is string => !!x), meilleure: id.get(g.meilleure) ?? "" })).filter((g) => g.photos.length >= 2);
}
