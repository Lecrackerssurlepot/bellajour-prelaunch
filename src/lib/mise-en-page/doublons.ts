/**
 * Habillage (01/12 soir) : la MÊME photo plusieurs fois sur une page, VOULUE.
 *
 * Deux usages, et un seul marqueur sur le placement (`Affectation.doublon: true`) :
 * - le FOND : la photo en grand derrière (souvent floutée), la même nette dans un cadre devant ;
 * - les FENÊTRES : des cadres du même `groupe` (`Cadre.groupe`, prévu depuis le lot 4) sont des fenêtres sur UNE image continue :
 *   l'image est cadrée sur le rectangle qui les réunit (`unionsDesGroupes`), chaque cadre en montre sa part (`cadrageDuCadre`).
 *
 * Les règles, tenues par `controleDoublons` (lu par la sauvegarde ET les invariants) :
 * - D1 : dans une disposition, une photo a exactement UN placement sans marqueur ; ses doublons (marqués) sont dans la MÊME disposition.
 *   Un doublon n'existe donc jamais sur deux doubles différentes ; une photo qui revient d'une double à l'autre reste le doublon par erreur
 *   (I9 par planche, ×n à l'écran), et la couverture n'est pas concernée (aucun doublon n'y entre) ;
 * - D2 : un doublon n'existe que dans une disposition retouchée (ses cadres sont à elle) et ne porte jamais d'hésitation ;
 * - D3 : les cadres d'un groupe montrent la même photo, au même recadrage, sans rotation de cadre.
 * Un doublon ne compte pas comme un usage (`utilisations`, `idsDispo` : la photo est posée UNE fois) ni dans le plafond de photos.
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import type { Rect } from "./geometrie";
import type { Cadre } from "./types";
import { avecHabillage, cadrer, quartDe, flouDe, type Cadrage, type Recadrage } from "./recadrage";

/** Le placement minimal que ces règles lisent (une `Affectation` de magazine.ts). */
type Placement = { photoId: string | null; recadrage: Recadrage; doublon?: true; hesitation?: unknown };

export const estDoublon = (a: { doublon?: true } | null | undefined): boolean => !!a && a.doublon === true;

/** Les rectangles qui réunissent chaque groupe d'au moins deux cadres photo (même repère que les cadres reçus). */
export function unionsDesGroupes(cadres: readonly Cadre[]): Map<string, Rect> {
  const parGroupe = new Map<string, Cadre[]>();
  for (const c of cadres) if (c.role === "photo" && c.groupe) parGroupe.set(c.groupe, [...(parGroupe.get(c.groupe) ?? []), c]);
  const out = new Map<string, Rect>();
  for (const [g, liste] of parGroupe) {
    if (liste.length < 2) continue;
    const x0 = Math.min(...liste.map((c) => c.x)), y0 = Math.min(...liste.map((c) => c.y));
    const x1 = Math.max(...liste.map((c) => c.x + c.l)), y1 = Math.max(...liste.map((c) => c.y + c.h));
    out.set(g, { x: x0, y: y0, l: x1 - x0, h: y1 - y0 });
  }
  return out;
}

/**
 * LE cadrage d'un cadre photo, groupe compris : l'écran, le PDF et l'IDML le lisent tous trois. Hors groupe, c'est `cadrer` tel quel ;
 * dans un groupe, l'image est cadrée sur le rectangle commun et le coin de l'image est rapporté au coin du cadre (une fenêtre).
 */
export function cadrageDuCadre(photoPx: { l: number; h: number }, cadre: Rect & { groupe?: string }, r: Recadrage, unions: ReadonlyMap<string, Rect>): Cadrage {
  const g = cadre.groupe ? unions.get(cadre.groupe) : undefined;
  if (!g) return cadrer(photoPx, { l: cadre.l, h: cadre.h }, r);
  const c = cadrer(photoPx, { l: g.l, h: g.h }, r);
  return { ...c, x: c.x + (g.x - cadre.x), y: c.y + (g.y - cadre.y) };
}

/** Les mesures sur lesquelles se borne le recadrage d'un cadre : celles du groupe s'il en a un, sinon les siennes. */
export function dimsDeRecadrage(cadresPhoto: readonly Cadre[], k: number): { l: number; h: number } | null {
  const c = cadresPhoto[k];
  if (!c) return null;
  const g = c.groupe ? unionsDesGroupes(cadresPhoto).get(c.groupe) : undefined;
  return g ? { l: g.l, h: g.h } : { l: c.l, h: c.h };
}

const memeRecadrage = (a: Recadrage, b: Recadrage): boolean =>
  a.zoom === b.zoom && a.dx === b.dx && a.dy === b.dy && quartDe(a) === quartDe(b) && (a.miroir === true) === (b.miroir === true) && flouDe(a) === flouDe(b);

/**
 * D1 à D3 sur une disposition : null si tout tient, sinon la phrase. `cadresPhoto` : ses cadres photo, dans l'ordre des placements.
 * `retouchee` : la disposition porte ses propres cadres. Une disposition sans doublon ni groupe tient toujours (le magazine d'avant).
 */
export function controleDoublons(photos: readonly Placement[], cadresPhoto: readonly Cadre[], retouchee: boolean): string | null {
  const sans = new Map<string, number>();
  let doublons = 0;
  for (const a of photos) {
    if (!a.photoId) { if (estDoublon(a)) return "D1 un doublon sans photo"; continue; }
    if (estDoublon(a)) { doublons++; if (a.hesitation !== undefined) return "D2 un doublon porte une hésitation"; }
    else sans.set(a.photoId, (sans.get(a.photoId) ?? 0) + 1);
  }
  if (doublons) {
    if (!retouchee) return "D2 un doublon dans une disposition non retouchée";
    for (const a of photos) if (a.photoId && estDoublon(a) && sans.get(a.photoId) !== 1) return `D1 le doublon de ${a.photoId} n'a pas son placement d'origine dans la disposition`;
  }
  const groupes = new Map<string, number[]>();
  cadresPhoto.forEach((c, k) => { if (c.groupe) groupes.set(c.groupe, [...(groupes.get(c.groupe) ?? []), k]); });
  for (const [g, ks] of groupes) {
    if (ks.length < 2) continue;
    const a0 = photos[ks[0]];
    for (const k of ks) {
      const a = photos[k], c = cadresPhoto[k];
      if (!a || !a0 || !a.photoId || a.photoId !== a0.photoId) return `D3 les fenêtres « ${g} » ne montrent pas la même photo`;
      if (!memeRecadrage(a.recadrage, a0.recadrage)) return `D3 les fenêtres « ${g} » n'ont pas le même recadrage`;
      if (c.rotation && c.rotation % 360 !== 0) return `D3 une fenêtre « ${g} » est tournée`;
    }
  }
  return null;
}

/* ─────────────────────────── retirer une photo liée ─────────────────────────── */

/**
 * Après le retrait d'un cadre d'une disposition retouchée : un doublon qui a perdu son placement d'origine en devient l'origine (le fond
 * reste quand on retire la photo de devant), et un groupe réduit à une fenêtre perd son nom. Rien ne change sans doublon ni groupe.
 */
export function apresRetrait<D extends { photos: Placement[]; cadres?: Cadre[] }>(d: D): D {
  const cadres = d.cadres;
  if (!cadres || (!d.photos.some((a) => estDoublon(a)) && !cadres.some((c) => c.groupe))) return d;
  const photos = d.photos.slice();
  const origines = new Set(photos.filter((a) => a.photoId && !estDoublon(a)).map((a) => a.photoId));
  photos.forEach((a, k) => {
    if (a.photoId && estDoublon(a) && !origines.has(a.photoId)) {
      const { doublon: _d, ...sans } = a;
      void _d;
      photos[k] = sans;
      origines.add(a.photoId);
    }
  });
  const comptes = new Map<string, number>();
  for (const c of cadres) if (c.role === "photo" && c.groupe) comptes.set(c.groupe, (comptes.get(c.groupe) ?? 0) + 1);
  const nCadres = cadres.map((c) => {
    if (!c.groupe || (comptes.get(c.groupe) ?? 0) >= 2) return c;
    const { groupe: _g, ...sans } = c;
    void _g;
    return sans;
  });
  return { ...d, photos, cadres: nCadres.every((c, k) => c === cadres[k]) ? cadres : nCadres };
}

/** Après un changement des cadres d'un groupe (une fenêtre retirée) : le recadrage de chaque fenêtre se reborne sur le rectangle du groupe. */
export function reborneGroupes<D extends { photos: Placement[]; cadres?: Cadre[] }>(d: D, mesures: (id: string) => { l: number; h: number }): D {
  const photosCadres = (d.cadres ?? []).filter((c) => c.role === "photo");
  const unions = unionsDesGroupes(photosCadres);
  if (!unions.size) return d;
  let change = false;
  const photos = d.photos.map((a, k) => {
    const g = photosCadres[k]?.groupe;
    const u = g ? unions.get(g) : undefined;
    if (!u || !a.photoId) return a;
    const c = cadrer(mesures(a.photoId), u, a.recadrage);
    if (c.zoom === a.recadrage.zoom && c.dx === a.recadrage.dx && c.dy === a.recadrage.dy) return a;
    change = true;
    return { ...a, recadrage: avecHabillage(c, a.recadrage) };
  });
  return change ? { ...d, photos } : d;
}
