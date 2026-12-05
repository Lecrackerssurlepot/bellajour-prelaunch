/**
 * DES COUPES SÛRES, le texte posé (03/12 nuit, refonte du moteur lot C, CG-106 ; R-C5 de l'iconographe). Lu SEULEMENT sous le réglage
 * `ReglagesV2.coupesSures`, après la pose (`apresLaPose`, avant le budget de couleur qui re-teinte les textes). Les règles R-C1 à R-C4
 * (la zone à garder, le demi-objet, le défaut enlevable, le plafond de taille) vivent dans la pose (`pose.ts`, `evaluer`), la trame
 * (`zoneV2`, `garderDe`) et `notesJustes.ts`. Module pur : ni réseau, ni horloge. Règle GÉNÉRALE (M-01).
 *
 * R-C5 : un texte écrit posé sur une photo se contrôle sur la photo VRAIMENT dessous (par la géométrie des cadres et du recadrage, jamais par
 * l'ordre des photos de la double). Il couvre 0 % des boîtes « principal » et des visages, `COUPE_TEXTE_SECONDAIRE` au plus d'une boîte
 * « secondaire » ; sans boîte lue, la chaleur moyenne dessous reste sous `COUPE_TEXTE_CHALEUR_MAX`. Sinon il quitte la photo : la page d'en
 * face si elle n'a aucune photo, sinon la place libre du papier la plus proche (sous la photo, à côté), sinon il est retiré (un cadre vide
 * n'est jamais exporté, D2). Sur le papier, un texte clair passe à l'encre.
 */

import { cadresDe, versGabarit, type Magazine, type Planche } from "../magazine";
import { RECADRAGE_NEUTRE, cadrer, type Recadrage } from "../recadrage";
import type { Cadre } from "../types";
import type { Boite } from "../editeur/saillance";
import { pageDuCadre, zoneUtile } from "./place";
import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";

/** CG-102 (R-C1) : une boîte à garder qui couvre presque toute la photo (`COUPE_SAILLANCE_TOUT` de sa surface ou plus) ne dit pas où est le
 *  sujet : elle ne protège rien, comme une saillance qui couvre tout. Seules les autres boîtes comptent (le recadrage, le texte). */
export function boitesQuiProtegent<T extends { boite: readonly [number, number, number, number] }>(garder: readonly T[] | null | undefined): T[] {
  return (garder ?? []).filter((g) => g.boite[2] * g.boite[3] < REGLAGES_MAGAZINE_AZ.COUPE_SAILLANCE_TOUT);
}

type Rect = { x: number; y: number; l: number; h: number };
export type PhotoSousTexte = { nom: string; l: number; h: number; visages: readonly Boite[]; chaleur: string | null; garder: readonly { boite: readonly [number, number, number, number]; rang: "principal" | "secondaire" }[] | null };

const aire = (r: Rect): number => Math.max(0, r.l) * Math.max(0, r.h);
const inter = (a: Rect, b: Rect): Rect | null => {
  const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.l, b.x + b.l), y1 = Math.min(a.y + a.h, b.y + b.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, l: x1 - x0, h: y1 - y0 } : null;
};
const grossir = (r: Rect, m: number): Rect => ({ x: r.x - m, y: r.y - m, l: r.l + 2 * m, h: r.h + 2 * m });
const r2 = (v: number): number => Math.round(v * 100) / 100;
/** Les couleurs de texte claires (sur une photo) qui ne se lisent pas sur le papier. */
const CLAIRES = new Set(["papier", "blanc", "aplatClair"]);

/** La part d'un rectangle de la PLANCHE qui tombe sur la photo du cadre `F` (recadrage `r`), en fractions de la photo. */
export function versPhoto(T: Rect, F: Rect, px: { l: number; h: number }, r: Recadrage): Rect | null {
  const i = inter(T, F);
  if (!i) return null;
  const c = cadrer(px, F, r);
  return { x: (i.x - F.x - c.x) / c.l, y: (i.y - F.y - c.y) / c.h, l: i.l / c.l, h: i.h / c.h };
}

/** R-C5 : ce que le texte couvre sur sa photo ; null s'il ne gêne rien, sinon la raison. */
export function texteGene(f: Rect, p: PhotoSousTexte): string | null {
  const A = REGLAGES_MAGAZINE_AZ;
  if (p.visages.some((v) => inter(f, v))) return "il couvre un visage";
  const g = p.garder ?? [];
  for (const b of g) {
    const B = { x: b.boite[0], y: b.boite[1], l: b.boite[2], h: b.boite[3] };
    const i = inter(f, B);
    if (!i) continue;
    if (b.rang === "principal") return "il couvre une boîte « principal » de la lecture";
    if (aire(i) / Math.max(1e-9, aire(B)) > A.COUPE_TEXTE_SECONDAIRE + 1e-9) return `il couvre ${Math.round((aire(i) / aire(B)) * 100)} % d'une boîte « secondaire »`;
  }
  if (!g.length && p.chaleur && /^[0-9]{256}$/.test(p.chaleur)) {
    let s = 0, n = 0;
    for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
      const cell = { x: c / 16, y: r / 16, l: 1 / 16, h: 1 / 16 };
      const i = inter(f, cell);
      if (!i) continue;
      const w = aire(i);
      s += w * Number(p.chaleur[r * 16 + c]); n += w;
    }
    const m = n ? s / n : 0;
    if (m > A.COUPE_TEXTE_CHALEUR_MAX + 1e-9) return `la photo n'y est pas calme (chaleur ${m.toFixed(1)} sur 9, ${A.COUPE_TEXTE_CHALEUR_MAX} au plus)`;
  }
  return null;
}

type Piece = { cible: "double" | "gauche" | "droite"; cadres: Cadre[] };

/**
 * CG-106 (R-C5) : relit chaque texte écrit posé sur une photo, sur la photo VRAIMENT dessous ; le déplace sur le papier ou le retire quand
 * il gêne. Rend les planches (l'entrée n'est pas modifiée) et une phrase par texte touché.
 */
export function textesSurLeSujet(
  m: Magazine, photoDe: (id: string) => PhotoSousTexte | null,
  /** CG-109 (refonte lot D, réglage `textesLisibles`) : un juge qui REMPLACE le contrôle sur la photo dessous (la raison, ou null pour un
   *  texte qui reste) ; la relocalisation sur le papier est la même. Absent = R-C5 tel quel. */
  juge?: (planche: number, cible: Piece["cible"], texte: number) => string | null,
): { planches: Planche[]; phrases: { planche: number; phrase: string }[] } {
  const planches = [...m.planches];
  const phrases: { planche: number; phrase: string }[] = [];
  for (let i = 0; i < planches.length; i++) {
    let pl = planches[i];
    const cibles = (pl.mode === "double" ? ["double"] : ["gauche", "droite"]) as Piece["cible"][];
    for (const cible of cibles) {
      const d0 = pl[cible];
      if (!d0) continue;
      const cadres0 = cadresDe(d0, cible);
      let k = -1;
      const textes = cadres0.map((c, j) => ({ c, j })).filter(({ c }) => c.role !== "photo").map((x) => ({ ...x, t: ++k }));
      for (const { c: T, t: kt } of textes) {
        const d = pl[cible]!;
        const texte = d.textes[kt];
        if (!texte?.contenu?.trim()) continue;
        /* les photos VRAIMENT dessous : les cadres photo de la planche que le texte touche, la plus haute des calques d'abord */
        const dessous: { F: Cadre; id: string; r: Recadrage }[] = [];
        for (const c2 of cibles) {
          const dd = pl[c2];
          if (!dd) continue;
          let jp = -1;
          for (const F of cadresDe(dd, c2)) {
            if (F.role !== "photo") continue;
            jp++;
            const a = dd.photos[jp];
            if (a?.photoId && inter(T, F)) dessous.unshift({ F, id: a.photoId, r: a.recadrage ?? RECADRAGE_NEUTRE });
          }
        }
        let gene: string | null = null, sur = "";
        if (juge) { gene = juge(i, cible, kt); sur = "une photo"; }
        else for (const x of dessous) {
          const p = photoDe(x.id);
          if (!p) continue;
          const f = versPhoto(T, x.F, p, x.r);
          if (!f) continue;
          gene = texteGene(f, p);
          if (gene) { sur = p.nom; break; }
        }
        if (!gene) continue;
        /* la place sur le papier : la page d'en face sans photo, sinon la place libre la plus proche, sinon rien */
        const tousCadres = cibles.flatMap((c2) => (pl[c2] ? cadresDe(pl[c2]!, c2).map((c, j) => ({ c, c2, j })) : []));
        const photos = tousCadres.filter((x) => x.c.role === "photo").map((x) => x.c as Rect);
        const autres = tousCadres.filter((x) => x.c.role !== "photo" && !(x.c2 === cible && x.c === T)).filter((x) => {
          const dd = pl[x.c2]!;
          const idx = cadresDe(dd, x.c2).filter((c) => c.role !== "photo").indexOf(x.c);
          return !!dd.textes[idx]?.contenu?.trim();
        }).map((x) => x.c as Rect);
        const pageT = pageDuCadre(T) ?? "gauche";
        const face = pageT === "gauche" ? "droite" : "gauche";
        const pagesPossibles = (["gauche", "droite"] as const).filter((pg) => !(i === 0 && pg === "gauche") && !(i === planches.length - 1 && pg === "droite"));
        const libre = (R: Rect) => !photos.some((P) => inter(R, grossir(P, 4))) && !autres.some((o) => inter(R, grossir(o, 3)));
        const vide = (pg: "gauche" | "droite") => !photos.some((P) => pageDuCadre(P) === pg || (P.x < (pg === "gauche" ? 210 : 420) && P.x + P.l > (pg === "gauche" ? 0 : 210)));
        let place: { R: Rect; pg: "gauche" | "droite" } | null = null;
        const chercher = (pg: "gauche" | "droite", haut: boolean) => {
          const Z = zoneUtile(pg);
          let best: { R: Rect; s: number } | null = null;
          for (let y = Z.y; y + T.h <= Z.y + Z.h + 1e-9; y += 2.5) for (let x = Z.x; x + T.l <= Z.x + Z.l + 1e-9; x += 2.5) {
            const R = { x, y, l: T.l, h: T.h };
            if (!libre(R)) continue;
            const s = haut ? y + Math.abs(x - Z.x) * 0.1 : Math.hypot(x - T.x, y - T.y);
            if (!best || s < best.s) best = { R, s };
          }
          return best ? { R: best.R, pg } : null;
        };
        if (pagesPossibles.includes(face) && vide(face)) place = chercher(face, true);
        if (!place && pagesPossibles.includes(pageT)) place = chercher(pageT, false);
        if (!place && pagesPossibles.includes(face)) place = chercher(face, false);
        const couleur = texte.couleur && CLAIRES.has(String(texte.couleur)) ? "encre" : texte.couleur;
        /* le cadre d'origine perd son texte (un cadre vide n'est jamais exporté, D2) */
        const vider = (dd: NonNullable<Planche["double"]>) => ({ ...dd, textes: dd.textes.map((t, j) => (j === kt ? { ...t, contenu: "" } : t)) });
        if (!place) {
          pl = { ...pl, [cible]: vider(d) };
          phrases.push({ planche: i, phrase: `CG-106 : « ${texte.contenu} » posé sur ${sur} : ${gene} ; aucune place libre sur le papier : le texte est retiré (R-C5)` });
          continue;
        }
        const dest: Piece["cible"] = pl.mode === "double" ? "double" : place.pg;
        const { couleur: _cc, ...cadreSansCouleur } = T as Cadre & { couleur?: unknown };
        void _cc;
        const neuf = versGabarit({ ...cadreSansCouleur, x: r2(place.R.x), y: r2(place.R.y) } as Cadre, dest, dest === "double" && !!pl.double?.miroir);
        const texteNeuf = { ...texte, ...(couleur ? { couleur } : {}) };
        if (dest === cible) {
          /* la même disposition : le cadre se déplace (cadres retouchés, repère du gabarit) */
          const base = d.cadres ?? cadresDe(d, cible).map((c) => versGabarit(c, cible, cible === "double" && !!d.miroir));
          let jt = -1;
          const cadres = base.map((c) => { if (c.role === "photo") return { ...c }; jt++; return jt === kt ? neuf : { ...c }; });
          pl = { ...pl, [cible]: { ...d, cadres, textes: d.textes.map((t, j) => (j === kt ? texteNeuf : t)) } };
        } else {
          /* l'autre page : le texte y arrive en cadre retouché, le cadre d'origine reste vide */
          const dd = pl[dest];
          if (!dd) { pl = { ...pl, [cible]: vider(d) }; phrases.push({ planche: i, phrase: `CG-106 : « ${texte.contenu} » posé sur ${sur} : ${gene} ; la page d'en face n'a pas de disposition : le texte est retiré (R-C5)` }); continue; }
          const base = dd.cadres ?? cadresDe(dd, dest).map((c) => versGabarit(c, dest, false));
          pl = { ...pl, [cible]: vider(d), [dest]: { ...dd, cadres: [...base.map((c) => ({ ...c })), neuf], textes: [...dd.textes, texteNeuf] } };
        }
        phrases.push({ planche: i, phrase: `CG-106 : « ${texte.contenu} » posé sur ${sur} : ${gene} ; il va sur le papier ${place.pg === pageT ? "de sa page" : "de la page d'en face"}${couleur !== texte.couleur ? ", à l'encre" : ""} (R-C5)` });
      }
    }
    planches[i] = pl;
  }
  return { planches, phrases };
}
