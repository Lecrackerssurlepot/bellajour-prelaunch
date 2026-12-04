/**
 * DES TEXTES LISIBLES, UNE INFORMATION UNE FOIS (03/12 nuit, refonte du moteur lot D, CG-109 à CG-113). Lu SEULEMENT sous les réglages
 * `ReglagesV2.textesLisibles` et `uneInfoUneFois`, en DERNIÈRE passe sur le magazine posé (`apresLaPose`, après le budget de couleur et la
 * typo : les fonds et les couleurs sont alors définitifs). Module pur : ni réseau, ni horloge. Règles GÉNÉRALES (M-01).
 *
 * - CG-109 : un texte posé sur une photo exige une ZONE CALME (l'écart-type de la luminance sous lui, `LISIBLE_CALME_ECART` ; la carte de
 *   chaleur sous `COUPE_TEXTE_CHALEUR_MAX` ; ni visage ni boîte à garder) ET un CONTRASTE mesuré sur les pixels dessous (la moyenne décalée de
 *   `LISIBLE_PIRE_SIGMA` écart-type vers la couleur du texte) : `LISIBLE_CONTRASTE_TEXTE`, ou `LISIBLE_CONTRASTE_GRAND` dès
 *   `LISIBLE_GRAND_PT`. Sinon : une autre couleur du nuancier ; sinon la place calme la plus proche d'une photo de la planche ; sinon le
 *   papier (`textesSurLeSujet`, R-C5) ; sur le papier, le contraste se mesure sur le fond de la page.
 * - CG-110 : un texte ne déborde jamais de son cadre : le cadre grandit dans la zone utile de sa page (largeur, puis hauteur) ; s'il ne le
 *   peut pas, le texte part comme en CG-109.
 * - CG-111 : un titre de chapitre (le titre d'une ouverture) s'imprime au moins à `TITRE_CHAPITRE_CORPS_MIN` ; son cadre grandit pour le tenir.
 * - CG-113 : jamais deux textes qui disent la même information sur une double (« 14 mai » et « 14 mai 2025 ») : le titre reste, l'autre se vide.
 */

import { cadresDe, versGabarit, type Magazine, type Planche, type TexteCadre } from "../magazine";
import { RECADRAGE_NEUTRE, type Recadrage } from "../recadrage";
import type { Cadre } from "../types";
import type { Boite } from "../editeur/saillance";
import { PT_PAR_MM } from "../geometrie";
import { contraste, COULEURS_ORIGINE } from "../nuancier";
import { largeurEmPolice, paireParId, placeDuTexte, roleDeTeinte, texteSousStyle, REFERENCE_CORPS, type StyleMagazine, type TexteStyle } from "../style";
import { texteStyleDuTexte } from "../formeTexte";
import { corpsAffiche } from "../editeur/lieuxTextes";
import { pageDuCadre, zoneUtile } from "./place";
import { texteGene, textesSurLeSujet, versPhoto } from "./coupesSures";
import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";
import type { Luminance } from "./types";

type Rect = { x: number; y: number; l: number; h: number };
type Cible = "double" | "gauche" | "droite";
const A = REGLAGES_MAGAZINE_AZ;

const aire = (r: Rect): number => Math.max(0, r.l) * Math.max(0, r.h);
const inter = (a: Rect, b: Rect): Rect | null => {
  const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.l, b.x + b.l), y1 = Math.min(a.y + a.h, b.y + b.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, l: x1 - x0, h: y1 - y0 } : null;
};
const dedans = (r: Rect, b: Rect, tol = 0.5): boolean => r.x >= b.x - tol && r.y >= b.y - tol && r.x + r.l <= b.x + b.l + tol && r.y + r.h <= b.y + b.h + tol;
const grossir = (r: Rect, m: number): Rect => ({ x: r.x - m, y: r.y - m, l: r.l + 2 * m, h: r.h + 2 * m });
const r2 = (v: number): number => Math.round(v * 100) / 100;
const fmt = (x: number): string => x.toFixed(1).replace(".", ",");
const ecrit = (t: TexteCadre | undefined): boolean => !!t?.contenu?.trim() && !/^(Titre|Texte|Légende)$/.test(t.contenu.trim());

/* ─────────────────────────── CG-113, CG-114 : une information une fois ─────────────────────────── */

const MOIS = new Set(["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre",
  "janv", "fevr", "avr", "juil", "sept", "oct", "nov", "dec"]);
const JOURS = new Set(["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]);
/** Les mots qui relient des dates sans rien dire de plus (« du 10 au 13 mai », « jour 5 », « le soir »). */
const LIENS_DATE = new Set(["au", "du", "le", "la", "l", "et", "a", "jour", "jours", "er", "de", "des", "soir", "matin", "midi", "apres", "nuit"]);
const motsDe = (s: string): string[] => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const estAnnee = (m: string): boolean => /^(19|20)\d{2}$/.test(m);

/** CG-114 : ce texte n'est-il QU'UNE DATE (jours, mois, années, « jour 5 », « le soir ») ? Un texte vide n'en est pas une. */
export function estUneDate(s: string): boolean {
  const ms = motsDe(s);
  return ms.length > 0 && ms.some((m) => /^\d+$/.test(m) || MOIS.has(m)) && ms.every((m) => /^\d+(er)?$/.test(m) || MOIS.has(m) || JOURS.has(m) || LIENS_DATE.has(m));
}

/**
 * CG-113 : deux textes disent-ils la MÊME information ? Oui quand les mots porteurs (sans l'année ni les mots de liaison) de l'un sont tous
 * dans l'autre, et qu'il en reste au moins un : « 14 mai » et « 14 mai 2025 », « 10 au 13 mai » et « du 10 au 13 mai 2025 ». « Funchal » et
 * « 14 mai » non ; « Madère » et « Madère, Porto Moniz » oui (le second dit déjà le premier).
 */
export function memeInformation(a: string, b: string): boolean {
  const porteurs = (s: string) => new Set(motsDe(s).filter((m) => !estAnnee(m) && !LIENS_DATE.has(m)));
  const pa = porteurs(a), pb = porteurs(b);
  if (!pa.size || !pb.size) return false;
  const [petit, grand] = pa.size <= pb.size ? [pa, pb] : [pb, pa];
  return [...petit].every((m) => grand.has(m));
}

type TexteVu = { cible: Cible; kt: number; t: TexteCadre; cadre: Cadre };
function textesEcrits(pl: Planche): TexteVu[] {
  const out: TexteVu[] = [];
  for (const cible of (pl.mode === "double" ? ["double"] : ["gauche", "droite"]) as Cible[]) {
    const d = pl[cible];
    if (!d) continue;
    const cadres = cadresDe(d, cible).filter((c) => c.role !== "photo");
    d.textes.forEach((t, kt) => { if (ecrit(t) && cadres[kt]) out.push({ cible, kt, t, cadre: cadres[kt] }); });
  }
  return out;
}

/**
 * CG-113 : sur chaque planche, un texte dont l'information est déjà dite par un autre texte se VIDE (un cadre vide n'est jamais exporté,
 * D2). Reste le TITRE (cadre de rôle titre), puis le plus grand corps, puis le plus long. Rend les planches (l'entrée n'est pas modifiée).
 */
export function sansRedite(m: Magazine): { planches: Planche[]; phrases: { planche: number; phrase: string }[] } {
  const phrases: { planche: number; phrase: string }[] = [];
  const planches = m.planches.map((pl, i) => {
    const vus = textesEcrits(pl);
    const rang = (x: TexteVu) => [x.cadre.role === "titre" ? 1 : 0, x.t.taille ?? x.cadre.taille ?? 0, x.t.contenu.length] as const;
    const avant = (x: TexteVu, y: TexteVu) => { const a = rang(x), b = rang(y); return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; };
    const vider = new Set<TexteVu>();
    for (const x of vus) for (const y of vus) {
      if (x === y || vider.has(x) || vider.has(y) || !memeInformation(x.t.contenu, y.t.contenu)) continue;
      const perd = avant(x, y) >= 0 ? y : x, garde = perd === x ? y : x;
      vider.add(perd);
      phrases.push({ planche: i, phrase: `« ${perd.t.contenu} » retiré : « ${garde.t.contenu} » dit déjà la même chose sur la double (CG-113)` });
    }
    if (!vider.size) return pl;
    const n: Planche = { ...pl };
    for (const v of vider) {
      const d = n[v.cible]!;
      n[v.cible] = { ...d, textes: d.textes.map((t, k) => (k === v.kt ? { ...t, contenu: "" } : t)) };
    }
    return n;
  });
  return { planches, phrases };
}

/* ─────────────────────────── CG-109 : la mesure sous un texte ─────────────────────────── */

/** La luminance (moyenne, écart-type, 0 à 1) d'une boîte de la photo en fractions, sur ses images intégrales ; null sans mesure. */
export function lumaDeBoite(L: Luminance | null | undefined, f: Rect): { luma: number; ecart: number } | null {
  if (!L || L.w < 1 || L.h < 1) return null;
  const x0 = Math.max(0, Math.min(L.w - 1, Math.floor(f.x * L.w))), y0 = Math.max(0, Math.min(L.h - 1, Math.floor(f.y * L.h)));
  const x1 = Math.max(x0 + 1, Math.min(L.w, Math.ceil((f.x + f.l) * L.w))), y1 = Math.max(y0 + 1, Math.min(L.h, Math.ceil((f.y + f.h) * L.h)));
  const W = L.w + 1;
  const somme = (a: Float64Array) => a[y1 * W + x1] - a[y0 * W + x1] - a[y1 * W + x0] + a[y0 * W + x0];
  const n = (x1 - x0) * (y1 - y0), m = somme(L.s) / n;
  return { luma: m, ecart: Math.sqrt(Math.max(0, somme(L.s2) / n - m * m)) };
}
const grisDe = (v: number): string => `#${Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0").repeat(3)}`;
const lumaHex = (hex: string): number => { const h = hex.replace("#", ""); return (0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4, 6), 16)) / 255; };
/** CG-109 : le contraste d'une couleur de texte sur ce qu'elle recouvre, au PIRE voisinage : la moyenne décalée de `LISIBLE_PIRE_SIGMA`
 *  écart-type vers la clarté du texte. */
export function contrasteSous(hex: string, m: { luma: number; ecart: number }): number {
  const vers = lumaHex(hex) >= m.luma ? 1 : -1;
  return contraste(hex, grisDe(m.luma + vers * A.LISIBLE_PIRE_SIGMA * m.ecart));
}
/** CG-109 : le seuil de contraste d'un texte imprimé à ce corps. */
export const seuilContraste = (corps: number): number => (corps >= A.LISIBLE_GRAND_PT ? A.LISIBLE_CONTRASTE_GRAND : A.LISIBLE_CONTRASTE_TEXTE);
/** La chaleur moyenne (0 à 9) d'une boîte de la photo ; null sans carte. */
export function chaleurDeBoite(chaleur: string | null | undefined, f: Rect): number | null {
  if (!chaleur || !/^[0-9]{256}$/.test(chaleur)) return null;
  let s = 0, n = 0;
  const c0 = Math.max(0, Math.floor(f.x * 16)), c1 = Math.min(16, Math.ceil((f.x + f.l) * 16)), l0 = Math.max(0, Math.floor(f.y * 16)), l1 = Math.min(16, Math.ceil((f.y + f.h) * 16));
  for (let r = l0; r < l1; r++) for (let c = c0; c < c1; c++) {
    const i = inter(f, { x: c / 16, y: r / 16, l: 1 / 16, h: 1 / 16 });
    if (!i) continue;
    s += aire(i) * Number(chaleur[r * 16 + c]); n += aire(i);
  }
  return n ? s / n : null;
}

export type PhotoLisible = { nom: string; l: number; h: number; visages: readonly Boite[]; chaleur: string | null; garder: readonly { boite: readonly [number, number, number, number]; rang: "principal" | "secondaire" }[] | null; lum: Luminance | null };

/** CG-109 : le jugement d'un texte de corps `corps` et de couleur `hex` posé sur la boîte `f` d'une photo : null s'il se lit, sinon la raison ;
 *  `calme` dit si seule la couleur manque. Sans mesure de luminance : « non mesuré », jamais un refus. */
export function jugerSurPhoto(f: Rect, p: PhotoLisible, hex: string, corps: number): { raison: string | null; calme: boolean; contraste: number | null } {
  const g = texteGene(f, { ...p, chaleur: null });
  if (g) return { raison: g, calme: false, contraste: null };
  const ch = chaleurDeBoite(p.chaleur, f);
  if (ch !== null && ch > A.COUPE_TEXTE_CHALEUR_MAX + 1e-9) return { raison: `la photo n'y est pas calme (chaleur ${fmt(ch)} sur 9)`, calme: false, contraste: null };
  const m = lumaDeBoite(p.lum, f);
  if (!m) return { raison: null, calme: true, contraste: null };
  if (m.ecart > A.LISIBLE_CALME_ECART + 1e-9) return { raison: `la photo n'y est pas calme (écart de luminance ${m.ecart.toFixed(2)}, ${A.LISIBLE_CALME_ECART} au plus)`, calme: false, contraste: null };
  const c = contrasteSous(hex, m), s = seuilContraste(corps);
  return c + 1e-9 >= s ? { raison: null, calme: true, contraste: c } : { raison: `${fmt(c)}:1 sur les pixels dessous (${fmt(s)}:1 au moins)`, calme: true, contraste: c };
}

/* ─────────────────────────── CG-109 à CG-111 : la passe ─────────────────────────── */

const RETRAIT_MM = 0.63;
const ALIAS = new Set(["aplat", "noir", "blanc"]);
/** La couleur hexa d'un texte (rôle, alias ou hexa) : celle de son style, sinon le nuancier d'origine ; l'encre par défaut. */
function hexDe(c: string | undefined, style: StyleMagazine | null | undefined): string {
  const v = c === undefined ? "encre" : ALIAS.has(c) ? roleDeTeinte(c as "aplat") : c;
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  const tab = (style?.couleurs ?? COULEURS_ORIGINE) as Readonly<Record<string, string>>;
  return tab[v] ?? "#000000";
}
/** Ce que le texte imprime : son style (corps ajusté) et s'il tient dans son cadre. */
function mesurer(t: TexteCadre, c: Cadre, style: StyleMagazine | null | undefined): { ts: TexteStyle | null; corps: number; tient: boolean } {
  const role = c.role === "photo" ? "texte" : c.role;
  const taille = corpsAffiche(c, t.contenu, style, t.forme) ?? t.taille;
  const ts = texteStyleDuTexte(style, role, taille, (t.couleur ?? c.couleur) as never, t, { l: c.l, h: c.h }, t.contenu, true);
  if (!ts) return { ts: null, corps: taille, tient: true };
  /* un GÉANT reçoit le corps qui remplit son cadre (`corpsGeant`, la mesure même de l'export) : il tient s'il n'est pas « trop » ;
     le relire au retrait près le dirait débordant d'un cheveu et le ferait retirer (Madère, lot D) */
  if (c.geant) return { ts, corps: ts.corps, tient: !ts.trop };
  const p = placeDuTexte(t.contenu, ts, { l: Math.max(0, c.l - 2 * RETRAIT_MM), h: c.h });
  return { ts, corps: ts.corps, tient: !ts.trop && (!p || p.tient) };
}
/** Les lignes d'un texte au corps `corps` dans la largeur `l` (mm) : leur nombre et la plus large (mm) ; null si un mot n'y entre pas. */
function lignesA(contenu: string, ts: TexteStyle, corps: number, l: number): { n: number; large: number } | null {
  const vu = texteSousStyle(contenu, ts);
  const em = (s: string) => (largeurEmPolice(ts.police.id, ts.graisse, s) ?? [...s].length * 0.55) + [...s].length * ts.approche;
  const limite = (l * PT_PAR_MM * 0.96) / corps;
  let n = 0, large = 0;
  for (const para of vu.split(/\n/)) {
    const ms = para.split(/ +/).filter(Boolean);
    if (!ms.length) { n++; continue; }
    let cour = ms[0];
    if (em(cour) > limite) return null;
    for (const w of ms.slice(1)) {
      if (em(w) > limite) return null;
      if (em(`${cour} ${w}`) <= limite) cour = `${cour} ${w}`; else { large = Math.max(large, em(cour)); n++; cour = w; }
    }
    large = Math.max(large, em(cour)); n++;
  }
  return { n, large: (large * corps) / PT_PAR_MM };
}
/**
 * CG-117 (04/12) : ce que les LETTRES couvrent dans leur cadre (repère planche), élargi de `LISIBLE_ENCRE_MARGE_MM` et borné au cadre : la
 * largeur de la plus longue ligne, la hauteur des lignes, à l'alignement et au calage du texte (gauche et haut par défaut, comme le PDF).
 * Un texte sans style, géant, déformé (échelle, biais, lettres empilées) ou qu'on ne sait pas mesurer garde tout son cadre.
 */
export function encreDuTexte(T: Rect, t: TexteCadre, ts: TexteStyle | null, corps: number, geant = false): Rect {
  const f = t.forme;
  if (!ts || geant || (f && (f.echelleX !== undefined || f.echelleY !== undefined || f.biais || f.empile))) return T;
  const li = lignesA(t.contenu, ts, corps, T.l - 2 * RETRAIT_MM);
  if (!li) return T;
  const m = A.LISIBLE_ENCRE_MARGE_MM;
  const l = Math.min(T.l, li.large + 2 * RETRAIT_MM + 2 * m);
  const h = Math.min(T.h, (li.n * ts.interligne * corps) / PT_PAR_MM + 2 * m);
  const x = f?.aligne === "centre" ? T.x + (T.l - l) / 2 : f?.aligne === "droite" ? T.x + T.l - l : T.x;
  const y = f?.calage === "milieu" ? T.y + (T.h - h) / 2 : f?.calage === "bas" ? T.y + T.h - h : T.y;
  return { x, y, l, h };
}
/** CG-110, CG-111 : le cadre (planche) qui tient ce texte à ce corps dans la zone utile de sa page, le plus étroit d'abord ; null sinon. */
function cadreQuiTient(T: Rect, contenu: string, ts: TexteStyle, corps: number): Rect | null {
  const page = pageDuCadre(T) ?? (T.x + T.l / 2 < 210 ? "gauche" : "droite");
  const Z = zoneUtile(page);
  for (let l = Math.min(Math.max(T.l, 20), Z.l); l <= Z.l + 1e-9; l = Math.min(Z.l, l + 5)) {
    const li = lignesA(contenu, ts, corps, l - 2 * RETRAIT_MM);
    const h = li ? li.n * ts.interligne * corps / PT_PAR_MM + 1.5 : Infinity;
    if (li && h <= Math.min(Z.h, Math.max(T.h, h))) {
      const hh = Math.max(T.h, h);
      return { x: r2(Math.min(Math.max(T.x, Z.x), Z.x + Z.l - l)), y: r2(Math.min(Math.max(T.y, Z.y), Z.y + Z.h - hh)), l: r2(l), h: r2(hh) };
    }
    if (l >= Z.l - 1e-9) break;
  }
  return null;
}
/** Remplace le cadre de texte `kt` d'une disposition (repère planche donné, réécrit au repère du gabarit) et, s'il est donné, son texte. */
function avecCadre(pl: Planche, cible: Cible, kt: number, R: Rect, texte?: TexteCadre): Planche {
  const d = pl[cible]!;
  const miroir = cible === "double" && !!d.miroir;
  const base = d.cadres ?? cadresDe(d, cible).map((c) => versGabarit(c, cible, miroir));
  const planche = cadresDe(d, cible);
  let jt = -1;
  const cadres = base.map((c, j) => {
    if (c.role === "photo") return { ...c };
    jt++;
    if (jt !== kt) return { ...c };
    const g = versGabarit({ ...planche[j], x: R.x, y: R.y, l: R.l, h: R.h }, cible, miroir);
    return { ...c, x: g.x, y: g.y, l: g.l, h: g.h };
  });
  return { ...pl, [cible]: { ...d, cadres, ...(texte ? { textes: d.textes.map((t, j) => (j === kt ? texte : t)) } : {}) } };
}

type PhotoPosee = { F: Cadre; id: string; r: Recadrage; cible: Cible };
function photosDe(pl: Planche): PhotoPosee[] {
  const out: PhotoPosee[] = [];
  for (const cible of (pl.mode === "double" ? ["double"] : ["gauche", "droite"]) as Cible[]) {
    const d = pl[cible];
    if (!d) continue;
    let jp = -1;
    for (const F of cadresDe(d, cible)) {
      if (F.role !== "photo") continue;
      jp++;
      const a = d.photos[jp];
      if (a?.photoId) out.push({ F, id: a.photoId, r: a.recadrage ?? RECADRAGE_NEUTRE, cible });
    }
  }
  return out;
}
const COULEURS_ESSAYEES = ["papier", "encre", "nuit"] as const;

/**
 * CG-109 à CG-111 : relit chaque texte écrit sur le magazine posé : corps d'un titre de chapitre (`chapitres` : les planches d'ouverture),
 * débordement, place et contraste ; recolore, agrandit le cadre, déplace sur une place calme d'une photo de la planche, ou envoie sur le
 * papier (`textesSurLeSujet`, sinon le texte se vide, D2). Rend les planches (l'entrée n'est pas modifiée) et une phrase par geste.
 */
export function textesLisibles(m: Magazine, photoDe: (id: string) => PhotoLisible | null, chapitres: ReadonlySet<number>): { planches: Planche[]; phrases: { planche: number; phrase: string }[] } {
  const style = m.style ?? null;
  const phrases: { planche: number; phrase: string }[] = [];
  const auPapier = new Map<string, string>();
  const planches = [...m.planches];
  const nTitre = style ? paireParId(style.paire)?.niveaux.titre ?? null : null;
  for (let i = 0; i < planches.length; i++) {
    for (const v0 of textesEcrits(planches[i])) {
      let pl = planches[i];
      const { cible, kt } = v0;
      let t = pl[cible]!.textes[kt];
      let T: Rect = cadresDe(pl[cible]!, cible).filter((c) => c.role !== "photo")[kt];
      let cadre = cadresDe(pl[cible]!, cible).filter((c) => c.role !== "photo")[kt];
      let me = mesurer(t, cadre, style);
      /* CG-111 : un titre de chapitre au corps d'un titre */
      if (chapitres.has(i) && cadre.role === "titre" && !cadre.geant && nTitre && me.ts && me.corps < A.TITRE_CHAPITRE_CORPS_MIN - 0.25) {
        const taille = Math.ceil(((A.TITRE_CHAPITRE_CORPS_MIN * REFERENCE_CORPS.titre) / nTitre.corps) * 2) / 2;
        const corps = (nTitre.corps * taille) / REFERENCE_CORPS.titre;
        const R = cadreQuiTient(T, t.contenu, me.ts, corps);
        if (R) {
          const avant = me.corps;
          t = { ...t, taille };
          pl = avecCadre(pl, cible, kt, R, t);
          T = R; cadre = { ...cadre, ...R, taille };
          me = mesurer(t, cadre, style);
          phrases.push({ planche: i, phrase: `titre de chapitre « ${t.contenu} » : ${fmt(avant)} pt → ${fmt(me.corps)} pt, cadre ${Math.round(R.l)} × ${Math.round(R.h)} mm (CG-111)` });
        } else phrases.push({ planche: i, phrase: `titre de chapitre « ${t.contenu} » laissé à ${fmt(me.corps)} pt : aucun cadre de sa page ne le tient à ${A.TITRE_CHAPITRE_CORPS_MIN} pt (CG-111)` });
      }
      /* CG-110 : jamais un texte qui déborde de son cadre */
      if (!me.tient && me.ts) {
        const R = cadreQuiTient(T, t.contenu, me.ts, me.ts.corps);
        if (R) { pl = avecCadre(pl, cible, kt, R); T = R; cadre = { ...cadre, ...R }; me = mesurer(t, cadre, style); phrases.push({ planche: i, phrase: `« ${t.contenu} » débordait de son cadre : le cadre grandit à ${Math.round(R.l)} × ${Math.round(R.h)} mm (CG-110)` }); }
      }
      planches[i] = pl;
      if (!me.tient) { auPapier.set(`${i}|${cible}|${kt}`, "il déborde de son cadre et aucun cadre de sa page ne le tient (CG-110)"); continue; }
      /* CG-109 : la photo vraiment dessous */
      const photos = photosDe(pl);
      /* CG-117 : la zone calme et le contraste se jugent sous les LETTRES, pas sous le cadre entier */
      const encre = (R: Rect, c: number): Rect => encreDuTexte(R, t, me.ts, c, !!cadre.geant);
      const E = encre(T, me.corps);
      const sous = photos.filter((x) => inter(E, x.F)).reverse();
      const hex = me.ts?.couleur ?? hexDe(t.couleur ?? cadre.couleur, style);
      if (!sous.length) continue;
      const haut = sous[0];
      const p = photoDe(haut.id);
      if (!p) continue;
      let raison: string | null = null;
      let calme = false;
      if (!dedans(E, haut.F) || sous.slice(1).some((x) => !dedans(E, x.F) && inter(E, x.F))) raison = "il est à cheval sur le bord d'une photo";
      else {
        const f = versPhoto(E, haut.F, p, haut.r);
        const j = f ? jugerSurPhoto(f, p, hex, me.corps) : { raison: null, calme: true, contraste: null };
        raison = j.raison; calme = j.calme;
      }
      if (!raison) continue;
      /* une autre couleur, à la même place */
      if (calme) {
        const f = versPhoto(E, haut.F, p, haut.r)!;
        const ok = COULEURS_ESSAYEES.map((c) => ({ c, j: jugerSurPhoto(f, p, hexDe(c, style), me.corps) })).filter((x) => !x.j.raison).sort((a, b) => (b.j.contraste ?? 0) - (a.j.contraste ?? 0))[0];
        if (ok) {
          planches[i] = { ...pl, [cible]: { ...pl[cible]!, textes: pl[cible]!.textes.map((x, k) => (k === kt ? { ...x, couleur: ok.c } : x)) } };
          phrases.push({ planche: i, phrase: `« ${t.contenu} » sur ${p.nom} : ${raison} ; il passe en ${ok.c} (${ok.j.contraste !== null ? `${fmt(ok.j.contraste)}:1` : "non mesuré"}) (CG-109)` });
          continue;
        }
      }
      /* la place calme la plus proche d'une photo de la planche */
      const autres = textesEcrits(pl).filter((x) => !(x.cible === cible && x.kt === kt)).map((x) => x.cadre as Rect);
      const chercher = (Lr: number, Hr: number, corpsR: number): { R: Rect; c: string; s: number; nom: string; contraste: number | null } | null => {
        let mieux: { R: Rect; c: string; s: number; nom: string; contraste: number | null } | null = null;
        for (const x of photos) {
          const px = photoDe(x.id);
          if (!px?.lum) continue;
          for (const page of ["gauche", "droite"] as const) {
            const Z = inter(zoneUtile(page), grossir(x.F, -3));
            if (!Z || Z.l < Lr || Z.h < Hr) continue;
            for (let y = Z.y; y + Hr <= Z.y + Z.h + 1e-9; y += A.LISIBLE_PAS_MM) for (let xx = Z.x; xx + Lr <= Z.x + Z.l + 1e-9; xx += A.LISIBLE_PAS_MM) {
              const R = { x: xx, y, l: Lr, h: Hr };
              if (photos.some((o) => o !== x && inter(R, grossir(o.F, 2)))) continue;
              if (autres.some((o) => inter(R, grossir(o, 3)))) continue;
              const s = Math.hypot(xx - T.x, y - T.y) + (cadre.role === "titre" ? (y - Z.y) * 0.2 : 0);
              if (mieux && s >= mieux.s) continue;
              const f = versPhoto(encre(R, corpsR), x.F, px, x.r);
              if (!f) continue;
              const ok = [t.couleur ?? cadre.couleur ?? "encre", ...COULEURS_ESSAYEES].map((c) => ({ c, j: jugerSurPhoto(f, px, hexDe(c, style), corpsR) })).find((z) => !z.j.raison);
              if (ok) mieux = { R: { x: r2(xx), y: r2(y), l: r2(Lr), h: r2(Hr) }, c: ok.c, s, nom: px.nom, contraste: ok.j.contraste };
            }
          }
        }
        return mieux;
      };
      let mieux = chercher(T.l, T.h, me.corps);
      /* un titre de chapitre trop grand pour la place calme : son cadre se resserre au corps minimal d'un titre (CG-111), puis cherche encore */
      if (!mieux && chapitres.has(i) && cadre.role === "titre" && me.ts && me.corps > A.TITRE_CHAPITRE_CORPS_MIN + 0.25) {
        const Rm = cadreQuiTient({ x: T.x, y: T.y, l: 20, h: 1 }, t.contenu, me.ts, A.TITRE_CHAPITRE_CORPS_MIN);
        if (Rm && (Rm.l < T.l - 1 || Rm.h < T.h - 1)) mieux = chercher(Math.min(T.l, Rm.l), Math.min(T.h, Rm.h), A.TITRE_CHAPITRE_CORPS_MIN);
      }
      if (mieux) {
        const texte = { ...t, ...(mieux.c !== (t.couleur ?? cadre.couleur) ? { couleur: mieux.c as TexteCadre["couleur"] } : {}) };
        planches[i] = avecCadre(pl, cible, kt, mieux.R, texte);
        phrases.push({ planche: i, phrase: `« ${t.contenu} » sur ${p.nom} : ${raison} ; il glisse de ${Math.round(Math.hypot(mieux.R.x - T.x, mieux.R.y - T.y))} mm vers la place calme de ${mieux.nom}${texte.couleur !== t.couleur ? `, en ${texte.couleur}` : ""} (${mieux.contraste !== null ? `${fmt(mieux.contraste)}:1` : "non mesuré"}) (CG-109)` });
        continue;
      }
      auPapier.set(`${i}|${cible}|${kt}`, `sur ${p.nom}, ${raison}, et aucune place calme d'une photo de la planche (CG-109)`);
    }
  }
  /* le papier : la relocalisation de R-C5 (la page d'en face sans photo, sinon la place libre la plus proche, sinon le texte se vide) */
  let sortie = planches;
  if (auPapier.size) {
    const r = textesSurLeSujet({ ...m, planches }, () => null, (i, cible, kt) => auPapier.get(`${i}|${cible}|${kt}`) ?? null);
    sortie = r.planches;
    for (const x of r.phrases) phrases.push({ planche: x.planche, phrase: x.phrase.replace(/ \(R-C5\)$/, " (CG-109)") });
  }
  /* sur le papier ou un fond : la couleur se lit sur la page (CG-109) */
  sortie = sortie.map((pl, i) => {
    let n = pl;
    const photos = photosDe(pl);
    for (const v of textesEcrits(pl)) {
      if (photos.some((x) => inter(v.cadre, x.F) && aire(inter(v.cadre, x.F)!) > 0.05 * aire(v.cadre))) continue;
      const page = pageDuCadre(v.cadre) ?? (v.cadre.x + v.cadre.l / 2 < 210 ? "gauche" : "droite");
      const fondHex = hexDe(pl.fond?.[page] ?? "papier", style);
      const me = mesurer(v.t, v.cadre, style);
      const hex = me.ts?.couleur ?? hexDe(v.t.couleur ?? v.cadre.couleur, style);
      const s = seuilContraste(me.corps);
      if (contraste(hex, fondHex) + 1e-9 >= s) continue;
      const ok = (["encre", "nuit", "papier"] as const).map((c) => ({ c, k: contraste(hexDe(c, style), fondHex) })).sort((a, b) => b.k - a.k)[0];
      if (!ok || ok.k < s) continue;
      const d = n[v.cible]!;
      n = { ...n, [v.cible]: { ...d, textes: d.textes.map((x, k) => (k === v.kt ? { ...x, couleur: ok.c } : x)) } };
      phrases.push({ planche: i, phrase: `« ${v.t.contenu} » se lisait à ${fmt(contraste(hex, fondHex))}:1 sur sa page (${fmt(s)}:1 au moins) : il passe en ${ok.c} (${fmt(ok.k)}:1) (CG-109)` });
    }
    return n;
  });
  return { planches: sortie, phrases };
}
