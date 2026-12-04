/**
 * LES ACCORDS DE COULEUR DANS LE MOTEUR (03/12/2026, fiche C25, règles CG-25 et CG-26) : la méthode de dérivation de la conversation
 * « couleurs » (`design-explorations/couleurs-2026-12-02/METHODE-DERIVATION.md`, `outils/derive.py`), portée fonction pour fonction.
 *
 * Le principe (§ 0 de la méthode) : on ne FABRIQUE pas une palette à partir des photos (ce que fait `proposerNuancier`) ; on tient un
 * catalogue FERMÉ d'accords beaux par eux-mêmes (`accordsCatalogue.ts`, 157 accords au 04/12, données versionnées) et les photos servent à
 * CHOISIR ceux qui vont avec elles, puis à les CALER de quelques degrés. La couleur qui accompagne n'a pas besoin d'exister dans les photos.
 *
 *   palettes (5 hex par photo) → `signatureDuLot` → `noterAccord` (rappel, opposée, faux ami, heurt, lumière, peau) → `instancierAccord`
 *   (rôles, contrastes réparés, inversion) → `proposerAccords` (3 à 5 CANDIDATS, familles et profonds distincts)
 *
 * Tous les seuils sont des RÉGLAGES DE DÉPART (`REGLAGES_ACCORDS_COULEUR`, les noms de `derive.py`), à confirmer. Les mesures (Lab, LCh,
 * contraste, ΔE00) sont celles de `nuancier.ts` : rien n'est recopié. Ce qui diffère du Python, et pourquoi : la clarté médiane d'une
 * photo (`L_med`) n'est pas mesurée par le moteur ; à défaut, la clarté de la 1re couleur de sa palette (ce que la méthode prévoit, § 1).
 * Module PUR : ni React, ni réseau, ni horloge.
 */

import { contraste, deltaE00, ecartTeinte, estHex, hexDeLch, lchDeHex, type CouleursNuancier } from "./nuancier";
import { CATALOGUE_ACCORDS, type Accord, type NiveauAccord } from "./accordsCatalogue";

export { CATALOGUE_ACCORDS, type Accord, type NiveauAccord } from "./accordsCatalogue";

/** Les réglages de `derive.py` (REGLAGES), mêmes noms, mêmes valeurs. Réglages de départ, « à confirmer ». */
export const REGLAGES_ACCORDS_COULEUR = Object.freeze({
  FAMILLE_DH: 12, CHROMA_MIN: 8, CHROMA_PLEIN: 30, OMBRE_NULLE: 22, OMBRE_PLEINE: 34, CLAIR_PLEIN: 90, L_BRULE: 97, L_BOUCHE: 5,
  POIDS_RANG: [1, 0.67, 0.5, 0.4, 0.33] as readonly number[], POIDS_PEAU: 0.6, BONUS_RECURRENCE: 0.15,
  /** une couleur de l'accord « rappelle » une famille des photos à 15° au plus */
  ACCROCHE_DH: 15,
  /** on tourne l'accord de 12° au plus pour que le rappel tombe juste */
  CALAGE_MAX: 12,
  /** « presque la même, mais pas tout à fait » (I-04) : une SURFACE entre 15° et 45° d'une famille lourde */
  FAUX_AMI: [15, 45] as readonly [number, number], FAUX_AMI_PART: 0.18, FAUX_AMI_DL: 25, FAUX_AMI_DC: 20,
  /** deux saturées ni voisines ni opposées */
  HEURT: [35, 110] as readonly [number, number], HEURT_C_ACCORD: 30, HEURT_C_PHOTO: 35, HEURT_PART: 0.12,
  /** à 140° et plus : la couleur fait chanter les photos */
  OPPOSEE: 140,
  CIEL_RAPPEL: 0.5, SOMBRE_PROFOND_L: 22, SOMBRE_L: 35, SOMBRE_PART: 0.4, PEAU_PART: 0.25,
  /** contrastes : 4,5 un texte, 3 un titre, 7 un petit texte clair sur fond sombre (PROPOSÉ, à confirmer sur épreuve) */
  TEXTE: 4.5, TITRE: 3.0, TEXTE_INVERSE: 7.0,
  POIDS: Object.freeze({ accroche: 40, opposee: 22, faux_ami: 35, heurt: 30, mathias: 6, lumiere: 10, peau: 14 }),
  /** CG-25 : combien de CANDIDATS le moteur propose (la consigne : 3 à 5) */
  CANDIDATS: 4,
  /** § 8 de la méthode : un lot très mêlé (aucune famille au-dessus de 22 %) ne reçoit que du sobre (règle de repli proposée) */
  MELE_PART_MAX: 0.22,
});
const R = REGLAGES_ACCORDS_COULEUR;

/* ─────────────────────────── outils (couleurs.py) ─────────────────────────── */

const lch = (h: string): [number, number, number] => { const c = lchDeHex(h); return [c.L, c.C, c.h]; };
/** L'écart de teinte SIGNÉ de `de` vers `vers` (−180 à 180). */
const dhSigne = (de: number, vers: number): number => ((((vers - de + 180) % 360) + 360) % 360) - 180;
/** Change seulement la clarté (pas de 2) jusqu'au contraste demandé sur `fond` ; sens −1 assombrit, +1 éclaircit. */
export function reglerClarte(hex: string, fond: string, seuil: number, sens: -1 | 1): string {
  let [L] = lch(hex);
  const [, C, h] = lch(hex);
  let c = hex, n = 0;
  while (contraste(c, fond) < seuil && L > 2 && L < 98 && n < 60) { L += 2 * sens; c = hexDeLch(L, C, h); n++; }
  return c;
}
/** Tourne la teinte sans changer la clarté ni la saturation ; un jaune clair ne passe jamais 100° (il verdit) ; un neutre ne tourne pas. */
function tourner(hex: string, d: number): string {
  const [L, C, h] = lch(hex);
  if (C < 6) return hex;
  let n = (((h + d) % 360) + 360) % 360;
  if (h >= 80 && h <= 100 && L > 70) n = Math.min(n, 100);
  return hexDeLch(L, C, n);
}
const estPeau = (L: number, C: number, h: number): boolean => h >= 35 && h <= 70 && C >= 12 && C <= 38 && L >= 40 && L <= 80;
const mediane = (xs: readonly number[]): number => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/* ─────────────────────────── la signature du lot (§ 2) ─────────────────────────── */

export type FamilleLot = { h: number; hex: string; L: number; C: number; photos: number; score: number; part: number };
export type SignatureLot = {
  familles: FamilleLot[]; n: number; chaud: number; froid: number; vert: number; peau: number; sombre: number;
  lumiere: "sombre" | "claire" | "moyenne"; dominante: "chaude" | "froide" | "verte" | "mêlée"; lMed: number;
};
/** Une photo telle que la méthode la lit : sa palette (la plus présente d'abord) et sa clarté médiane (absente : la 1re couleur). */
export type PhotoCouleur = { palette: readonly string[]; lMed?: number | null };

export function signatureDuLot(photos: readonly PhotoCouleur[]): SignatureLot {
  type M = { hex: string; L: number; C: number; h: number; w: number; photo: number };
  const membres: M[] = [];
  let peau = 0, tot = 0;
  const lMeds: number[] = [];
  photos.forEach((p, i) => {
    const pal = p.palette.filter(estHex).slice(0, 5);
    lMeds.push(typeof p.lMed === "number" ? p.lMed : pal.length ? lch(pal[0])[0] : 50);
    pal.forEach((hx, rang) => {
      const [L, C, h] = lch(hx);
      const base = R.POIDS_RANG[rang];
      tot += base; peau += estPeau(L, C, h) ? base : 0;
      if (C < R.CHROMA_MIN || L > R.L_BRULE || L < R.L_BOUCHE) return;
      const ombre = Math.min(1, Math.max(0, (L - R.OMBRE_NULLE) / (R.OMBRE_PLEINE - R.OMBRE_NULLE)));
      const clair = L <= R.CLAIR_PLEIN ? 1 : Math.max(0, (R.L_BRULE - L) / (R.L_BRULE - R.CLAIR_PLEIN));
      const franc = Math.min(1, (C - R.CHROMA_MIN) / (R.CHROMA_PLEIN - R.CHROMA_MIN));
      const w = base * ombre * clair * franc * (estPeau(L, C, h) ? R.POIDS_PEAU : 1);
      if (w > 0.001) membres.push({ hex: hx, L, C, h, w, photo: i });
    });
  });
  const fams: { h: number; m: M[] }[] = [];
  for (const m of [...membres].sort((a, b) => b.w - a.w || (a.hex < b.hex ? -1 : a.hex > b.hex ? 1 : 0))) {
    const f = fams.find((x) => ecartTeinte(x.h, m.h) <= R.FAMILLE_DH);
    if (f) {
      f.m.push(m);
      const W = f.m.reduce((s, x) => s + x.w, 0);
      const sy = f.m.reduce((s, x) => s + x.w * Math.sin((x.h * Math.PI) / 180), 0) / W, sx = f.m.reduce((s, x) => s + x.w * Math.cos((x.h * Math.PI) / 180), 0) / W;
      f.h = ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360;
    } else fams.push({ h: m.h, m: [m] });
  }
  const out: FamilleLot[] = fams.map((f) => {
    const rep = f.m.reduce((a, b) => (b.w > a.w ? b : a));
    const ph = new Set(f.m.map((x) => x.photo)).size;
    return { h: rep.h, hex: rep.hex, L: rep.L, C: rep.C, photos: ph, score: f.m.reduce((s, x) => s + x.w, 0) + R.BONUS_RECURRENCE * ph, part: 0 };
  }).sort((a, b) => b.score - a.score);
  const T = out.reduce((s, f) => s + f.score, 0) || 1;
  for (const f of out) f.part = f.score / T;
  const n = Math.max(1, photos.length);
  const chaud = out.filter((f) => f.h < 110 || f.h >= 330).reduce((s, f) => s + f.part, 0);
  const froid = out.filter((f) => f.h >= 185 && f.h <= 300).reduce((s, f) => s + f.part, 0);
  const vert = out.filter((f) => f.h >= 110 && f.h < 185).reduce((s, f) => s + f.part, 0);
  const sombre = lMeds.filter((L) => L < R.SOMBRE_L).length / n;
  const lMed = lMeds.length ? mediane(lMeds) : 50;
  const lumiere = sombre >= R.SOMBRE_PART ? "sombre" : lMed >= 58 ? "claire" : "moyenne";
  const dominante = chaud >= 0.55 ? "chaude" : froid >= 0.5 ? "froide" : vert >= 0.4 ? "verte" : "mêlée";
  return { familles: out, n: photos.length, chaud, froid, vert, peau: tot ? peau / tot : 0, sombre, lumiere, dominante, lMed };
}

/* ─────────────────────────── la note d'un accord pour ce lot (§ 3) ─────────────────────────── */

type Cle = "clair" | "profond" | "accent";
const CLES: readonly Cle[] = ["clair", "profond", "accent"];
export type NoteAccord = { note: number; rot: number; cal: Record<Cle, string>; raison: string; detail: { accroche: number; opposee: number; faux: number; heurt: number } };

export function noterAccord(v: Accord, sig: SignatureLot): NoteAccord {
  const P = R.POIDS;
  const fams = sig.familles.filter((f) => f.part >= 0.04 && f.photos >= 2).map((f) => ({ ...f, rappel: f.part * (f.h >= 185 && f.h <= 295 && f.photos >= 0.15 * sig.n ? R.CIEL_RAPPEL : 1) }));
  const cols: Record<Cle, string> = { clair: v.clair.hex, profond: v.profond.hex, accent: v.accent.hex };
  /* 1. le rappel : la couleur de l'accord la plus proche d'une famille des photos ; on cale tout l'accord dessus */
  let meilleur: { val: number; k: Cle; d: number } | null = null;
  for (const k of CLES) {
    const [, C, h] = lch(cols[k]);
    if (C < 10) continue;
    for (const f of fams) {
      const d = dhSigne(h, f.h);
      if (Math.abs(d) <= R.ACCROCHE_DH + R.CALAGE_MAX) {
        const val = f.rappel * (k !== "accent" ? 1 : 0.8) * Math.exp(-((d / 25) ** 2));
        if (!meilleur || val > meilleur.val) meilleur = { val, k, d };
      }
    }
  }
  const rot = meilleur ? Math.max(-R.CALAGE_MAX, Math.min(R.CALAGE_MAX, meilleur.d)) : 0;
  /* on ne tourne que la couleur qui rappelle et ses sœurs de teinte (à 30°) : un crème tourné vers un ciel verdit */
  const href = meilleur ? lch(cols[meilleur.k])[2] : 0;
  const cal = {} as Record<Cle, string>;
  for (const k of CLES) cal[k] = meilleur && ecartTeinte(lch(cols[k])[2], href) <= 30 ? tourner(cols[k], rot) : cols[k];
  let accroche = 0;
  let rappel: { k: Cle; f: (typeof fams)[number] } | null = null;
  let detail: FamilleLot | null = null;
  for (const k of CLES) {
    const [, C, h] = lch(cal[k]);
    if (C < 10) continue;
    let best: (typeof fams)[number] | null = null, bv = -Infinity;
    for (const f of fams) { const val = f.rappel * Math.exp(-((ecartTeinte(h, f.h) / 10) ** 2)); if (val > bv) { bv = val; best = f; } }
    if (best && ecartTeinte(h, best.h) <= R.ACCROCHE_DH) {
      accroche += (k !== "accent" ? 1 : 0.7) * Math.min(1, best.rappel / 0.25) * Math.exp(-((ecartTeinte(h, best.h) / 14) ** 2));
      if (!rappel || best.part > rappel.f.part) rappel = { k, f: best };
    }
    if (k === "accent") {
      const det = sig.familles.filter((f) => f.photos >= 2 && f.C >= 40 && ecartTeinte(h, f.h) <= R.ACCROCHE_DH);
      if (det.length) { detail = det.reduce((a, b) => (b.C > a.C ? b : a)); accroche += 0.5; }
    }
  }
  accroche = Math.min(1.6, accroche);
  /* 2. opposée, faux ami, heurt */
  let opposee = 0, faux = 0, heurt = 0;
  for (const k of CLES) {
    const [L, C, h] = lch(cal[k]);
    if (C < 10) continue;
    const chezElle = sig.familles.some((f) => ecartTeinte(h, f.h) <= R.ACCROCHE_DH && f.C >= 35 && f.photos >= 2);
    for (const f of fams) {
      const d = ecartTeinte(h, f.h);
      if (d >= R.OPPOSEE && f.part >= 0.15 && k !== "accent") opposee = Math.max(opposee, Math.min(1, f.part / 0.35));
      if (d <= R.FAUX_AMI[1] && f.part >= R.FAUX_AMI_PART && k !== "accent" && Math.abs(L - f.L) < R.FAUX_AMI_DL && C >= 12 && (d > R.FAUX_AMI[0] || Math.abs(C - f.C) < R.FAUX_AMI_DC)) faux = Math.max(faux, Math.min(1, f.part / 0.35));
      if (R.HEURT[0] < d && d < R.HEURT[1] && !chezElle && C >= R.HEURT_C_ACCORD && f.C >= R.HEURT_C_PHOTO && f.part >= R.HEURT_PART) heurt = Math.max(heurt, Math.min(1, f.part / 0.3));
    }
  }
  /* 3. lumière et peau */
  const [Lc, Cc, hc] = lch(cal.clair), [Lp] = lch(cal.profond), [La, Ca, ha] = lch(cal.accent);
  const lumiere = sig.lumiere === "sombre" ? (Lp <= 20 ? 1 : 0.3) + (v.famille === "F12" || v.famille === "F09" ? 1.5 : 0) : sig.lumiere === "claire" ? (Lc >= 88 ? 1 : 0.4) : 0.6;
  let peau = 0;
  if (sig.peau >= R.PEAU_PART) {
    if (hc >= 95 && hc <= 135 && Cc > 12) peau -= 1;
    if (ha >= 15 && ha <= 55 && La >= 55 && La <= 80 && Ca >= 25) peau -= 0.6;
    if (Cc <= 12 && (hc < 110 || hc > 330)) peau += 0.5;
  }
  const note = 50 + P.accroche * accroche + P.opposee * opposee - P.faux_ami * faux - P.heurt * heurt + P.mathias * (v.deMathias ? 1 : 0) + P.lumiere * lumiere + P.peau * peau;
  const raisons: string[] = [];
  if (rappel) raisons.push(`« ${v[rappel.k].nom} » rappelle une couleur de ${rappel.f.photos} photos`);
  if (detail && (!rappel || rappel.k !== "accent")) raisons.push(`l'accent « ${v.accent.nom} » reprend un détail vif (${detail.photos} photos)`);
  if (opposee > 0.3) raisons.push("l'autre teinte est à l'opposé des photos : elle les fait ressortir");
  if (!rappel && opposee <= 0.3) raisons.push("des neutres : ils vont avec tout");
  if (faux) raisons.push("ATTENTION presque la couleur des photos, pas tout à fait");
  if (heurt) raisons.push("ATTENTION une teinte vive se dispute avec les photos");
  return { note: Math.round(note * 10) / 10, rot: Math.round(rot), cal, raison: raisons.join(" ; "), detail: { accroche: Math.round(accroche * 100) / 100, opposee: Math.round(opposee * 100) / 100, faux, heurt } };
}

/* ─────────────────────────── des trois couleurs aux rôles (§ 5) ─────────────────────────── */

export type RolesAccord = { papier: string; encre: string; clair: string; profond: string; accent: string; accentSurClair: string; accentSurProfond: string; accentSurPapier: string };
export type Instance = { roles: RolesAccord; contrastes: { texteNormal: number; texteInverse: number; titreNormal: number; titreInverse: number; encrePapier: number }; inversionTient: boolean };

export function instancierAccord(cal: Record<Cle, string>): Instance {
  const clair = cal.clair, accent = cal.accent;
  const [, Cc, hc] = lch(clair);
  const profond = reglerClarte(cal.profond, clair, R.TEXTE_INVERSE, -1);
  const papier = Cc < 4 || (hc > 150 && hc < 330) ? "#ffffff" : "#fbf8f0";
  const encre = lch(profond)[1] <= 30 ? reglerClarte(profond, papier, 9, -1) : hexDeLch(16, 6, lch(profond)[2]);
  const accentSurClair = reglerClarte(accent, clair, R.TITRE, -1);
  const accentSurProfond = reglerClarte(accent, profond, R.TITRE, 1);
  const accentSurPapier = reglerClarte(accent, papier, R.TITRE, -1);
  const c = (a: string, b: string) => Math.round(contraste(a, b) * 10) / 10;
  const k = { texteNormal: c(profond, clair), texteInverse: c(clair, profond), titreNormal: c(accentSurClair, clair), titreInverse: c(accentSurProfond, profond), encrePapier: c(encre, papier) };
  return { roles: { papier, encre, clair, profond, accent, accentSurClair, accentSurProfond, accentSurPapier }, contrastes: k, inversionTient: k.texteInverse >= R.TEXTE_INVERSE && k.titreInverse >= R.TITRE && lch(profond)[0] <= 34 };
}

/* ─────────────────────────── les candidats (§ 6) ─────────────────────────── */

export type CandidatAccord = { id: string; nom: string; niveau: NiveauAccord; famille: string; note: number; rot: number; raison: string } & Instance & { detail: NoteAccord["detail"] };

/**
 * CG-25 : les nuanciers CANDIDATS du lot, tirés du catalogue (ils vont AVEC les photos, pas seulement prélevés dedans), chacun avec sa
 * version inversée (`inversionTient`, rôles `profond` / `clair`). `gout` absent : un par niveau (sobre, éditorial, affirmé) puis les
 * suivants les mieux notés jusqu'à `CANDIDATS` ; présent : tous de ce niveau. Toujours : jamais deux de la même famille, les profonds à
 * ΔE00 > 10 entre eux ; un faux ami ou un heurt n'est jamais proposé ; un lot de nuit ne reçoit que des profonds à L ≤ 22 ; un lot très
 * mêlé (aucune famille au-dessus de `MELE_PART_MAX`) ne reçoit que du sobre (§ 8). Pur, déterministe (l'ordre du catalogue départage).
 */
export function proposerAccords(photos: readonly PhotoCouleur[], gout: NiveauAccord | null = null, n: number = R.CANDIDATS): { signature: SignatureLot; candidats: CandidatAccord[] } {
  const sig = signatureDuLot(photos);
  const notes: CandidatAccord[] = CATALOGUE_ACCORDS.map((v) => {
    const x = noterAccord(v, sig);
    return { id: v.id, nom: v.nom, niveau: v.niveau, famille: v.famille, note: x.note, rot: x.rot, raison: x.raison, detail: x.detail, ...instancierAccord(x.cal) };
  });
  const ordre = notes.map((x, i) => ({ x, i })).sort((a, b) => b.x.note - a.x.note || a.i - b.i).map((y) => y.x);
  const mele = !sig.familles.some((f) => f.part > R.MELE_PART_MAX);
  const choix: CandidatAccord[] = [];
  const admis = (x: CandidatAccord) => !(sig.lumiere === "sombre" && lch(x.roles.profond)[0] > R.SOMBRE_PROFOND_L) && !x.detail.heurt && !x.detail.faux
    && choix.every((y) => deltaE00(x.roles.profond, y.roles.profond) > 10 && x.famille !== y.famille) && !choix.includes(x);
  const niveaux: NiveauAccord[] = gout ? Array(n).fill(gout) : mele ? Array(n).fill("sobre") : ["sobre", "éditorial", "affirmé"];
  for (const niv of niveaux) { const x = ordre.find((y) => y.niveau === niv && admis(y)); if (x) choix.push(x); }
  for (const x of ordre) { if (choix.length >= n) break; if ((!gout || x.niveau === gout) && (!mele || x.niveau === "sobre") && admis(x)) choix.push(x); }
  return { signature: sig, candidats: choix.slice(0, n) };
}

/** CG-25 : un accord du catalogue CHOISI par son id (l'atelier l'impose), noté et calé sur le lot comme un candidat ; null : id inconnu. */
export function candidatDuCatalogue(id: string, photos: readonly PhotoCouleur[]): CandidatAccord | null {
  const v = CATALOGUE_ACCORDS.find((x) => x.id === id);
  if (!v) return null;
  const x = noterAccord(v, signatureDuLot(photos));
  return { id: v.id, nom: v.nom, niveau: v.niveau, famille: v.famille, note: x.note, rot: x.rot, raison: x.raison, detail: x.detail, ...instancierAccord(x.cal) };
}

/**
 * CG-25 : un candidat en nuancier du moteur (les six RÔLES de `nuancier.ts`) : le papier et l'encre de l'accord, l'aplat clair = son clair,
 * l'aplat sourd = son profond, l'accent = l'accent réglé sur le papier, la nuit = le profond. Rien n'est inventé : chaque hexa vient de
 * l'accord instancié.
 */
export function nuancierDeLAccord(c: Pick<CandidatAccord, "roles">): CouleursNuancier {
  return { papier: c.roles.papier, encre: c.roles.encre, aplatClair: c.roles.clair, aplatSourd: c.roles.profond, accent: c.roles.accentSurPapier, nuit: c.roles.profond };
}
