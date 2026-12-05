/**
 * LES COUVERTURES VUES CHEZ MATHIAS (03/12, lot 1 de « magazine de A à Z », CG-42 à CG-48), sous le réglage `couvertures` de `ReglagesV2`,
 * allumé NULLE PART (seul `scripts/magazine-a-z.ts` le joue). Source : l'aperçu que Mathias a fait à la main pour un voyage en couple
 * (trois couvertures, `design-explorations/regles-2026-12-02/apercu-madere-lecons.md`, COUV-N01 à COUV-N07), lu en règles GÉNÉRALES (M-01).
 *
 * - CG-42 : le MOT-TITRE vient du titre du client, débarrassé des mots génériques et de l'année ; sinon le lieu le plus juste (la région
 *   unique avant le pays, `lieuDuVoyage`) ; l'année à part, sur la ligne de légende (l'autre police de la paire).
 * - CG-43 : trois propositions, trois humeurs : les personnes du voyage (un couple : les deux ensemble), le plus beau paysage en lumière,
 *   une personne et un coucher.
 * - CG-44 : chaque proposition a un côté à fond perdu et un côté papier (crème) ; les trois ne mettent pas la photo pleine du même côté.
 * - CG-45 : le titre se pose dans la bande la plus calme de la photo (carte de chaleur), jamais sur une personne ; son contraste se mesure.
 * - CG-46 : la couleur du titre est tirée de la photo (la teinte la plus saturée), la même teinte fait le filet du tirage posé sur le papier ;
 *   le filet d'une grille est fin et clair.
 * - CG-47 : aucune photo de couverture (ni une photo du même motif le même jour) ne revient dans le corps.
 * - CG-48 : chaque décision de couverture a sa phrase de « pourquoi ».
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { RECADRAGE_NEUTRE, cadrer, type Recadrage } from "../recadrage";
import { cadresPhotoCouverture, cadresTexteCouverture, couvertureAutreBande, couvertureTitreLong, couvertureTitrePapier, gabaritAvecFilet, gabaritCouverture, gabaritCouvertureV3, mesureDuTexte, tailleMotTitre, type Couverture } from "../couverture";
import { PT_PAR_MM } from "../geometrie";
import { chaleurDeBoite, contrasteSous, lumaDeBoite, seuilContraste } from "./lisibilite";
import { contraste, hexDeLch, lchDeHex } from "../nuancier";
import type { StyleMagazine } from "../style";
import type { CouvertureTrame } from "./pose";
import type { Ph } from "./selection";
import type { Luminance } from "./types";
import { REGLAGES_MAGAZINE_AZ, REGLAGES_POSE } from "./reglagesCompositeur";
import { brasLu } from "./notesJustes";

const R = REGLAGES_MAGAZINE_AZ;

/* ─────────────────────────── CG-42 : le mot-titre ─────────────────────────── */

/** Les mots qui ne nomment pas un lieu dans un titre de client (« Voyage », « Notre », « été », « road trip »…). Comparés sans accents. */
const GENERIQUES = new Set(("voyage voyages vacances sejour escapade souvenirs souvenir album magazine carnet notre nos mon ma mes leur leurs "
  + "a au aux en de du des la le les l d et un une ete hiver printemps automne road trip roadtrip week end weekend lune miel noces "
  + "amoureux deux famille amis the our my trip holiday holidays in to of and summer").split(" "));
const sansAccents = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type MotTitre = { mot: string; annee: string | null; raison: string };

/**
 * CG-42 : le mot-titre et l'année. Le titre du client d'abord : ses mots génériques et son année retirés, ce qui reste est le mot
 * (« Voyage Madère 2026 » → « Madère », « 2026 ») ; s'il ne reste rien, le lieu (`lieu`, déjà résolu : région unique avant pays) ; sinon le
 * nom du projet. L'année : celle du titre, sinon celle des dates de prise (deux années : « 2025-2026 »), sinon rien.
 */
export function motTitreDuClient(titreClient: string | null | undefined, lieu: string | null | undefined, annees: readonly number[], projet = ""): MotTitre {
  const net = (x: string | null | undefined) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim() : "");
  const titre = net(titreClient);
  const anneeTitre = /\b(19|20)\d{2}\b/.exec(titre)?.[0] ?? null;
  const a = [...new Set(annees)].sort((x, y) => x - y);
  const anneeDates = a.length ? (a.length === 1 ? String(a[0]) : `${a[0]}-${a[a.length - 1]}`) : null;
  const annee = anneeTitre ?? anneeDates;
  const dAnnee = anneeTitre ? "l'année du titre" : anneeDates ? "l'année des dates de prise" : "";
  if (titre) {
    const mots = titre.replace(/\b(19|20)\d{2}\b/g, " ").split(/[\s,·:;!?«»"()/–—-]+/).filter((m) => m && !GENERIQUES.has(sansAccents(m).replace(/^[ld]'/, "")));
    const mot = mots.map((m) => m.replace(/^[ldLD]['’]/, "")).join(" ").trim();
    if (mot) return { mot, annee, raison: `mot-titre « ${mot} » tiré du titre du client « ${titre} » (les mots génériques et l'année retirés)${annee ? ` ; ${annee} à part, ${dAnnee}` : ""}` };
  }
  const l = net(lieu);
  if (l) return { mot: l, annee, raison: `mot-titre « ${l} » : ${titre ? `le titre du client « ${titre} » ne nomme aucun lieu ; ` : ""}le lieu lu (la région unique avant le pays)${annee ? ` ; ${annee} à part, ${dAnnee}` : ""}` };
  const p = net(projet);
  return { mot: p, annee, raison: p ? `mot-titre « ${p} » : ni titre du client ni lieu lu, le nom du projet` : "aucun mot-titre : ni titre du client, ni lieu, ni nom de projet" };
}

/* ─────────────────────────── CG-45 : la bande calme ─────────────────────────── */

/** La moyenne de la carte de chaleur (16 × 16 chiffres de 0 à 9) sur les rangs [r0, r1[ ; null sans carte. */
export function chaleurDesRangs(chaleur: string | null | undefined, r0: number, r1: number): number | null {
  if (!chaleur || chaleur.length !== 256) return null;
  let s = 0, n = 0;
  for (let r = r0; r < r1; r++) for (let c = 0; c < 16; c++) { s += Number(chaleur[r * 16 + c]); n++; }
  return n ? s / n : null;
}

/**
 * CG-45 : où poser le titre sur une photo pleine : la bande du haut (le tiers supérieur) ou celle du pied, la plus calme sur la carte de
 * chaleur ; une bande que la zone importante ou un visage touche coûte cher (une personne n'est jamais sous le titre). Sans carte : le haut
 * (le ciel), comme l'aperçu.
 */
export function bandeDuTitre(x: Pick<Ph, "visages" | "zone" | "nbPers"> & { chaleur?: string | null }): { ou: "haut" | "pied"; raison: string } {
  const haut = chaleurDesRangs(x.chaleur, 0, 5), pied = chaleurDesRangs(x.chaleur, 11, 16);
  const touche = (y0: number, y1: number) => x.visages.some((v) => v[1] < y1 && v[1] + v[3] > y0) ? 10 : x.zone && x.nbPers > 0 && x.zone[1] < y1 && x.zone[1] + x.zone[3] > y0 ? 3 : 0;
  if (haut === null || pied === null) return { ou: "haut", raison: "titre dans le haut : pas de carte de chaleur, le ciel par défaut" };
  const ch = haut + touche(0, 0.32), cp = pied + touche(0.68, 1);
  const ou = cp + 1e-9 < ch ? "pied" : "haut";
  const m = (v: number) => v.toFixed(1).replace(".", ",");
  return {
    ou, raison: `titre ${ou === "haut" ? "dans le haut" : "au pied"} : la bande la plus calme (chaleur ${m(ou === "haut" ? haut : pied)} contre ${m(ou === "haut" ? pied : haut)})${(ou === "haut" ? cp : ch) - (ou === "haut" ? pied : haut) > 0 ? ", l'autre touche une personne ou le sujet" : ""}${Math.min(haut, pied) > R.COUV_CHALEUR_CALME_MAX ? " ; aucune bande vraiment calme" : ""}`,
  };
}

/* ─────────────────────────── CG-43, CG-44 : trois humeurs ─────────────────────────── */

export type HumeurCouverture = "personnes" | "paysage" | "personne_coucher";
export const MOT_HUMEUR: Readonly<Record<HumeurCouverture, string>> = {
  personnes: "les personnes du voyage", paysage: "le plus beau paysage en lumière", personne_coucher: "une personne et un coucher",
};
const dore = (x: Ph): boolean => x.v2?.ia?.momentJournee === "dore" || x.v2?.ia?.momentJournee === "nuit";
const motifJour = (x: Ph): string | null => (x.v2?.ia?.motif && x.date ? `${x.v2.ia.motif}|${x.date.slice(0, 10)}` : null);
const nomCourt = (x: Ph) => x.nom;

export type ContexteCouvertures = {
  cand: readonly Ph[];
  tous: readonly Ph[];
  /** La photo pleine page tient-elle sa définition (portrait et assez de pixels) : `pleinDef` de la trame. */
  pleinDef: (x: Ph) => boolean;
  exclues: ReadonlySet<string>;
  /** Le groupe du voyage (2 pour un couple) ; 0 = inconnu. */
  groupe: number;
  titre: string;
  annee: string | null;
  /** 03/12 v3 (CG-63, réglage `couverturesV3`) : les photos ÉCLAIRÉES par leur lumière et les CONTRE-JOURS (`lumiereDesPhotos`). Absent = la v2. */
  lumiere?: { eclairees: ReadonlySet<string>; contreJour: ReadonlySet<string> } | null;
  /** 04/12 (CG-118, réglage `notesJustes`) : un bras ou un doigt au premier plan, lu (`brasLu`, lecture v7), écarte une photo de la
   *  couverture ACTIVE quand une autre candidate existe. Absent = l'ordre d'avant. */
  sansBras?: boolean;
};

/** CG-47 : les photos du même motif le même jour qu'une photo (elle comprise). */
export function soeursDuJour(x: Ph, tous: readonly Ph[]): Ph[] {
  const k = motifJour(x);
  return k ? tous.filter((y) => motifJour(y) === k) : [x];
}

/**
 * CG-43, CG-44 : les trois propositions de couverture, dans l'ordre : (1) les personnes, photo pleine devant et grille de quatre au dos ;
 * (2) le paysage en lumière, plein devant, un coucher (sinon un paysage) en tirage au dos ; (3) une personne pleine au dos, un coucher en
 * tirage sous le titre devant. Une humeur sans photo est sautée, et la phrase le dit. Chaque proposition dit son humeur, ses photos et la
 * place de son titre (CG-48).
 */
export function troisCouvertures(c: ContexteCouvertures): { props: (CouvertureTrame & { humeur: HumeurCouverture })[]; phrases: string[] } {
  const pris = new Set<string>();
  const phrases: string[] = [];
  /* CG-96, CG-105 : une photo plafonnée (défaut non enlevable, posé seulement sous `notesJustes` ou `coupesSures`) ne va jamais en couverture */
  const libre = (x: Ph) => !pris.has(x.id) && !c.exclues.has(x.id) && !x.ecart && !x.v2?.plafonne;
  const parNote = (a: Ph, b: Ph) => b.s - a.s || (a.id < b.id ? -1 : 1);
  const prendre = (...xs: Ph[]) => { for (const x of xs) for (const y of soeursDuJour(x, c.tous)) pris.add(y.id); };
  const props: (CouvertureTrame & { humeur: HumeurCouverture })[] = [];
  const titre = c.titre ? c.titre.toLocaleUpperCase("fr-FR") : null;
  const gens = (x: Ph) => (c.groupe >= 2 ? x.nbPers === c.groupe : x.nbPers >= 1);
  /* CG-43 : une photo de PERSONNES peut venir de la réserve (gardée, jamais écartée, donc ni floue ni doublon, ni capture) : elle n'entre pas dans le
     corps (CG-47), et le couple est souvent sur une photo que le corps n'a pas prise (un doublon d'une autre, une fin de chapitre pleine) */
  const reserve = c.tous.filter((x) => !c.cand.includes(x) && !x.ecart && !x.msg);
  const avecReserve = [...c.cand, ...reserve];
  const deLaReserve = (x: Ph) => (reserve.includes(x) ? ", prise dans la réserve : elle n'est pas dans le corps" : "");

  /* (1) les personnes : pleine devant ; au dos, quatre photos sans personne, de motifs du jour différents, celles qui emportent le moins
     de sœurs hors du corps d'abord (CG-47) */
  /* CG-118 (`sansBras`) : une photo de personnes sans bras au premier plan passe avant celle qui en montre un */
  const bras = (x: Ph): number => (c.sansBras && brasLu(x.v2?.ia) ? 1 : 0);
  const p1 = avecReserve.filter((x) => libre(x) && c.pleinDef(x) && gens(x)).sort((a, b) => bras(a) - bras(b) || parNote(a, b))[0];
  if (p1) {
    prendre(p1);
    const grille: Ph[] = [];
    const vus = new Set<string>();
    const note = (x: Ph) => x.s - R.COUV_GRILLE_SOEURS_POIDS * (soeursDuJour(x, c.tous).length - 1);
    /* les photos en lumière dorée ou de nuit vont aux deux autres humeurs (le paysage en lumière, le coucher) : la grille les prend en dernier */
    for (const x of c.cand.filter((y) => libre(y) && y.nbPers === 0).sort((a, b) => Number(dore(a)) - Number(dore(b)) || note(b) - note(a) || (a.id < b.id ? -1 : 1))) {
      const k = motifJour(x) ?? x.id;
      if (vus.has(k) || (x.moment && grille.some((g) => g.moment === x.moment))) continue;
      vus.add(k); grille.push(x);
      if (grille.length === 4) break;
    }
    if (grille.length === 4) {
      prendre(...grille);
      const b = bandeDuTitre({ ...p1, chaleur: p1.v2?.chaleur });
      props.push({
        humeur: "personnes", type: "personnes", premiere: [p1.id], quatrieme: grille.map((x) => x.id), grilleVoulue: true, gabarits: b.ou === "haut" ? ["CV-15", "CV-16"] : ["CV-16", "CV-15"],
        titre, sous_titre: c.annee,
        raison: `CG-43 : ${MOT_HUMEUR.personnes}, ${nomCourt(p1)} (${c.groupe >= 2 ? `les ${c.groupe} ensemble` : "une personne du voyage"}, la plus forte en pleine page${deLaReserve(p1)}) ; CG-44 : pleine devant, au dos une grille de quatre photos sans personne (${grille.map(nomCourt).join(", ")}), quatre moments différents ; CG-45 : ${b.raison}`,
      });
    } else phrases.push(`CG-43 : « ${MOT_HUMEUR.personnes} » sans grille de dos (${grille.length} photo(s) sans personne de moments différents, il en faut quatre) : sautée`);
  } else phrases.push(`CG-43 : « ${MOT_HUMEUR.personnes} » sautée : aucune photo pleine page ${c.groupe >= 2 ? `ne montre les ${c.groupe} ensemble` : "ne montre une personne"}`);

  /* (2) le paysage en lumière : pleine devant ; au dos, un coucher (sinon le meilleur paysage) en tirage encadré */
  const paysage = (x: Ph) => x.nbPers === 0 && (x.sujet === "paysage" || x.sujet === "lieu");
  /* CG-63 (v3) : la pleine page va au paysage ÉCLAIRÉ par sa lumière au ciel calme ; le contre-jour (un coucher, le sujet en silhouette) va
     en tirage encadré sur le papier, comme chez Mathias */
  const L = c.lumiere ?? null;
  const eclaire = (x: Ph) => (L ? Number(L.eclairees.has(x.id) && (chaleurDesRangs(x.v2?.chaleur, 0, 5) ?? 9) <= R.COUV_CHALEUR_CALME_MAX) : 0);
  const contre = (x: Ph) => (L ? Number(L.contreJour.has(x.id)) : 0);
  const p2 = c.cand.filter((x) => libre(x) && c.pleinDef(x) && paysage(x)).sort((a, b) => eclaire(b) - eclaire(a) || Number(dore(b)) - Number(dore(a)) || parNote(a, b))[0];
  if (p2) {
    prendre(p2);
    const dos = c.cand.filter((x) => libre(x) && x.nbPers === 0 && !x.couchee).sort((a, b) => contre(b) - contre(a) || Number(dore(b)) - Number(dore(a)) || parNote(a, b))[0];
    if (dos) {
      prendre(dos);
      const b = bandeDuTitre({ ...p2, chaleur: p2.v2?.chaleur });
      props.push({
        humeur: "paysage", type: "lieu", premiere: [p2.id], quatrieme: [dos.id], gabarits: b.ou === "haut" ? ["CV-12", "CV-13"] : ["CV-13", "CV-12"],
        titre, sous_titre: c.annee,
        raison: `CG-43 : ${MOT_HUMEUR.paysage}, ${nomCourt(p2)} (${dore(p2) ? "lumière dorée" : "aucun paysage en lumière dorée : le plus fort"}${L ? (eclaire(p2) ? ", éclairé par sa lumière, ciel calme : la pleine page (CG-63)" : ", aucun paysage éclairé au ciel calme : le plus fort (CG-63)") : ""}) ; CG-44 : pleine devant, au dos ${nomCourt(dos)} ${L && contre(dos) ? "(un contre-jour : il va en tirage, CG-63)" : dore(dos) ? "(un coucher)" : "(le meilleur paysage restant)"} en tirage encadré sur le papier ; CG-45 : ${b.raison}`,
      });
    } else phrases.push(`CG-43 : « ${MOT_HUMEUR.paysage} » sans photo verticale pour le dos : sautée`);
  } else phrases.push(`CG-43 : « ${MOT_HUMEUR.paysage} » sautée : aucun paysage sans personne ne tient une pleine page`);

  /* (3) une personne pleine au dos ; devant, sur le papier, le mot-titre puis un coucher en tirage */
  const p3 = avecReserve.filter((x) => libre(x) && c.pleinDef(x) && x.nbPers >= 1).sort((a, b) => Number(dore(b)) - Number(dore(a)) || Number(b.nbPers === 1) - Number(a.nbPers === 1) || parNote(a, b))[0];
  if (p3) {
    prendre(p3);
    const coucher = c.cand.filter((x) => libre(x) && x.nbPers === 0 && !x.couchee).sort((a, b) => contre(b) - contre(a) || Number(dore(b)) - Number(dore(a)) || parNote(a, b))[0];
    if (coucher) {
      prendre(coucher);
      props.push({
        humeur: "personne_coucher", type: "personnes", premiere: [coucher.id], quatrieme: [p3.id], gabarits: ["CV-14"],
        titre, sous_titre: c.annee,
        raison: `CG-43 : ${MOT_HUMEUR.personne_coucher}, ${nomCourt(p3)} (${p3.nbPers === 1 ? "une personne" : `${p3.nbPers} personnes`}${dore(p3) ? ", en lumière dorée" : ""}${deLaReserve(p3)}) pleine au dos ; ${nomCourt(coucher)} ${dore(coucher) ? "(un coucher)" : "(aucun coucher restant : le meilleur paysage vertical)"} en tirage devant ; CG-44 : cette fois la photo pleine est derrière, le papier devant ; CG-45 : le titre sur le papier, au-dessus du tirage`,
      });
    } else phrases.push(`CG-43 : « ${MOT_HUMEUR.personne_coucher} » sans coucher ni paysage vertical pour le devant : sautée`);
  } else phrases.push(`CG-43 : « ${MOT_HUMEUR.personne_coucher} » sautée : aucune photo pleine page ne montre une personne`);
  /* CG-118 (`sansBras`) : la couverture ACTIVE (la première) ne montre jamais un bras au premier plan quand une autre proposition n'en montre pas */
  const deBras = (p: CouvertureTrame) => p.premiere.some((id) => { const x = c.tous.find((y) => y.id === id) ?? c.cand.find((y) => y.id === id); return !!x && bras(x) === 1; });
  if (props.length > 1 && deBras(props[0])) {
    const k = props.findIndex((p) => !deBras(p));
    if (k > 0) {
      const [p] = props.splice(k, 1);
      phrases.push(`CG-118 : la couverture « ${MOT_HUMEUR[props[0].humeur]} » montre un bras au premier plan (${props[0].premiere.map((id) => c.tous.find((x) => x.id === id)?.nom ?? id).join(", ")}) : « ${MOT_HUMEUR[p.humeur]} » devient la couverture active`);
      props.unshift(p);
    }
  }
  return { props, phrases };
}

/** CG-47 : toutes les photos que les couvertures emportent hors du corps : les leurs, et celles du même motif le même jour. */
export function horsDuCorps(props: readonly CouvertureTrame[], tous: readonly Ph[]): Set<string> {
  const P = new Map(tous.map((x) => [x.id, x]));
  const out = new Set<string>();
  for (const p of props) for (const id of [...p.premiere, ...(p.quatrieme ?? [])]) {
    const x = P.get(id);
    if (!x) { out.add(id); continue; }
    for (const y of soeursDuJour(x, tous)) out.add(y.id);
  }
  return out;
}

/* ─────────────────────────── CG-45, CG-46 : la couleur ─────────────────────────── */

/** CG-46 : la TEINTE d'une palette : la couleur la plus saturée (C* ≥ `COUV_TEINTE_C_MIN`) ; null si la palette n'a que des gris. */
export function teinteDeLaPalette(palette: readonly string[]): string | null {
  const t = palette.filter((h) => /^#[0-9a-f]{6}$/i.test(h)).map((h) => ({ h: h.toLowerCase(), l: lchDeHex(h) })).filter((x) => x.l.C >= R.COUV_TEINTE_C_MIN).sort((a, b) => b.l.C - a.l.C || (a.h < b.h ? -1 : 1));
  return t[0]?.h ?? null;
}
/** La teinte ramenée à une clarté (L*), sa teinte et sa saturation gardées (au gamut près). */
export const aLaClarte = (hex: string, L: number, cMax = 999): string => { const l = lchDeHex(hex); return hexDeLch(L, Math.min(l.C, cMax), l.h); };
/** CG-46 : la teinte claire d'un lot de palettes (filet fin) : la couleur saturée la plus claire, ramenée à `COUV_FILET_FIN_L`. */
export function teinteClaire(palettes: readonly (readonly string[])[]): string | null {
  const t = palettes.flat().filter((h) => /^#[0-9a-f]{6}$/i.test(h)).map((h) => ({ h, l: lchDeHex(h) })).filter((x) => x.l.C >= R.COUV_TEINTE_C_MIN).sort((a, b) => b.l.L - a.l.L || (a.h < b.h ? -1 : 1));
  return t[0] ? aLaClarte(t[0].h, R.COUV_FILET_FIN_L, 30) : null;
}
/** Le gris (sRGB) d'une luminance mesurée de 0 à 1, en hexa. */
const grisDe = (v: number): string => `#${Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0").repeat(3)}`;

/** La luminance moyenne (0 à 1) d'un rectangle de la face, sur la photo qui le porte (images intégrales, la mesure de P2-05). */
export function lumaSous(L: Luminance, px: { l: number; h: number }, cadre: { x: number; y: number; l: number; h: number }, r: Recadrage, zone: { x: number; y: number; l: number; h: number }): number {
  const c = cadrer(px, cadre, r);
  const u0 = (zone.x - cadre.x - c.x) / c.l, v0 = (zone.y - cadre.y - c.y) / c.h, u1 = u0 + zone.l / c.l, v1 = v0 + zone.h / c.h;
  const x0 = Math.max(0, Math.min(L.w - 1, Math.floor(u0 * L.w))), y0 = Math.max(0, Math.min(L.h - 1, Math.floor(v0 * L.h)));
  const x1 = Math.max(x0 + 1, Math.min(L.w, Math.ceil(u1 * L.w))), y1 = Math.max(y0 + 1, Math.min(L.h, Math.ceil(v1 * L.h)));
  const W = L.w + 1;
  const somme = (a: Float64Array) => a[y1 * W + x1] - a[y0 * W + x1] - a[y1 * W + x0] + a[y0 * W + x0];
  return somme(L.s) / ((x1 - x0) * (y1 - y0));
}

export type PhotoCouleur = { l: number; h: number; palette: readonly string[]; nom: string };
const fmt = (x: number) => x.toFixed(1).replace(".", ",");

/**
 * CG-45, CG-46 : habille une couverture posée : la couleur du mot-titre et de l'année, la couleur du filet (portée par l'id du gabarit).
 * - la teinte vient de la photo PLEINE (le grand cadre sans filet) ; sans photo pleine, du tirage ;
 * - titre sur une photo : la teinte foncée (`COUV_TITRE_L_SOMBRE`) si elle tient `COUV_CONTRASTE_TITRE` sur ce qu'elle recouvre, sinon le
 *   blanc ; l'année en blanc quand il se lit, sinon comme le titre ; titre sur le papier : la teinte foncée (l'année aussi) ;
 * - le filet d'un tirage (bord épais) : la même teinte foncée ; le filet fin d'une grille : la teinte claire de ses photos.
 * Rend la couverture (copie) et une phrase par décision. Un gabarit d'avant (sans filet teinté) n'est jamais touché.
 */
export function habillerCouverture(cv: Couverture, photos: ReadonlyMap<string, PhotoCouleur>, luminances: ReadonlyMap<string, Luminance> | undefined, papier: string, encre?: (teinte: string) => string): { couverture: Couverture; phrases: string[] } {
  const g = gabaritCouverture(cv.templateId);
  if (!g || !/^CV-(1[2-9]|2[01])$/.test(g.id)) return { couverture: cv, phrases: [] };
  const cadresP = cadresPhotoCouverture(g), cadresT = cadresTexteCouverture(g);
  const phrases: string[] = [];
  const iPleine = cadresP.findIndex((c) => !c.bord);
  const source = cv.photos[iPleine >= 0 ? iPleine : 0]?.photoId ?? null;
  const ps = source ? photos.get(source) : undefined;
  const teinte = ps ? teinteDeLaPalette(ps.palette) : null;
  const fonce = teinte ? (encre ? encre(teinte) : aLaClarte(teinte, R.COUV_TITRE_L_SOMBRE)) : null;
  if (ps) phrases.push(teinte ? (encre ? `CG-62 : l'encre de la couverture ${fonce} vient de ${ps.nom} (sa couleur la plus saturée, ${teinte}, assombrie à L* ${R.COUV_ENCRE_L} et désaturée à C* ${R.COUV_ENCRE_C_MAX} au plus, sa teinte gardée ; la v2 l'aurait posée en ${aLaClarte(teinte, R.COUV_TITRE_L_SOMBRE)})` : `CG-46 : la teinte de la couverture ${fonce} vient de ${ps.nom} (sa couleur la plus saturée, ${teinte}, ramenée à une clarté de titre)`) : `CG-46 : ${ps.nom} n'a que des gris : titre en blanc sur la photo, à l'encre sur le papier`);
  const textes = cv.textes.map((t) => ({ ...t }));
  cadresT.forEach((ct, i) => {
    const t = textes[i];
    if (!t?.contenu.trim()) return;
    const k = [...cadresP.keys()].reverse().find((kk) => cadresP[kk].face === ct.face && cv.photos[kk]?.photoId && cadresP[kk].x < ct.x + ct.l && ct.x < cadresP[kk].x + cadresP[kk].l && cadresP[kk].y < ct.y + ct.h && ct.y < cadresP[kk].y + cadresP[kk].h);
    const qui = ct.motTitre ? "le mot-titre" : "l'année";
    if (k === undefined) {
      /* sur le papier */
      if (fonce && contraste(fonce, papier) >= R.COUV_CONTRASTE_TITRE) { t.couleur = fonce as `#${string}`; phrases.push(`CG-46 : ${qui} « ${t.contenu} » sur le papier, dans la teinte de la photo (${fmt(contraste(fonce, papier))}:1)`); }
      else phrases.push(`CG-46 : ${qui} « ${t.contenu} » sur le papier, à l'encre (aucune teinte de la photo ne s'y lit à ${R.COUV_CONTRASTE_TITRE}:1)`);
      return;
    }
    const a = cv.photos[k], ph = a.photoId ? photos.get(a.photoId) : undefined, L = a.photoId ? luminances?.get(a.photoId) : undefined;
    if (!ph || !L) { t.couleur = "#ffffff"; phrases.push(`CG-45 : ${qui} « ${t.contenu} » en blanc sur la photo (luminance inconnue, pas de mesure)`); return; }
    const fond = grisDe(lumaSous(L, { l: ph.l, h: ph.h }, cadresP[k], a.recadrage, ct));
    const cT = fonce ? contraste(fonce, fond) : 0, cB = contraste("#ffffff", fond);
    if (ct.motTitre) {
      if (fonce && cT >= R.COUV_CONTRASTE_TITRE) { t.couleur = fonce as `#${string}`; phrases.push(`CG-45 : le mot-titre « ${t.contenu} » dans la teinte de la photo, ${fmt(cT)}:1 sur ce qu'il recouvre (fond clair)`); }
      else { t.couleur = "#ffffff"; phrases.push(`CG-45 : le mot-titre « ${t.contenu} » en blanc, ${fmt(cB)}:1${fonce ? ` (la teinte de la photo n'y tiendrait que ${fmt(cT)}:1)` : ""}${cB < R.COUV_CONTRASTE_TITRE ? " : fond peu contrasté, le blanc faute de mieux" : ""}`); }
    } else {
      const titre = textes[cadresT.findIndex((x) => x.motTitre)];
      if (cB >= R.COUV_CONTRASTE_TITRE) { t.couleur = "#ffffff"; phrases.push(`CG-45 : l'année « ${t.contenu} » en blanc (${fmt(cB)}:1)`); }
      else { t.couleur = (titre?.couleur ?? "#ffffff") as `#${string}`; phrases.push(`CG-45 : l'année « ${t.contenu} » comme le mot-titre (le blanc n'y tiendrait que ${fmt(cB)}:1)`); }
    }
  });
  /* le filet */
  const epais = cadresP.some((c) => (c.bord ?? 0) >= 2), fins = cadresP.some((c) => c.bord && c.bord < 2);
  let filet: string | null = null;
  if (epais && fonce) { filet = fonce; phrases.push(`CG-46 : le filet du tirage dans la même teinte que le titre (${fonce})`); }
  else if (fins) {
    const pal = cadresP.flatMap((c, k) => (c.bord ? [cv.photos[k]?.photoId ? photos.get(cv.photos[k].photoId!)?.palette ?? [] : []] : []));
    filet = teinteClaire(pal);
    phrases.push(filet ? `CG-46 : le filet fin de la grille dans la teinte claire de ses photos (${filet})` : "CG-46 : la grille garde un filet papier (ses photos n'ont que des gris)");
  }
  const templateId = filet ? gabaritAvecFilet(cv.templateId, filet) : cv.templateId;
  return { couverture: { ...cv, templateId, textes }, phrases };
}

/* ─────────────────────────── v3 (03/12 soir) : CG-60 à CG-63 ─────────────────────────── */

/** CG-60 : la police du mot-titre (Gravitas One, la plus proche de celle de Mathias sur `v3/TYPOS-TITRE.jpg`) et celle de l'année (Lora,
 *  le serif fin de ses couvertures). Deux facettes du catalogue fermé (`style.ts`). */
export const POLICE_MOT_TITRE_V3 = { id: "gravitas-one", graisse: 400 } as const;
export const POLICE_ANNEE_V3 = { id: "lora", graisse: 400 } as const;

/** CG-62 : l'encre profonde d'une teinte de photo : sa teinte gardée, sa clarté ramenée à `COUV_ENCRE_L`, sa saturation plafonnée. */
export const encreProfonde = (teinte: string): string => { const l = lchDeHex(teinte); return hexDeLch(R.COUV_ENCRE_L, Math.min(l.C, R.COUV_ENCRE_C_MAX), l.h); };

/**
 * CG-63 : la LUMIÈRE d'une photo, mesurée sur ses luminances (images intégrales, la mesure de P2-05) : ÉCLAIRÉE quand la moyenne des 60 %
 * du bas atteint `COUV_ECLAIRE_BAS_MIN` (le sujet est dans la lumière) ; CONTRE-JOUR quand le bas est plus sombre ET le haut plus clair
 * que lui (un coucher, la silhouette). Une photo sans luminance n'est ni l'une ni l'autre.
 */
export function lumiereDesPhotos(photos: readonly { id: string }[], luminances: ReadonlyMap<string, Luminance> | undefined): { eclairees: Set<string>; contreJour: Set<string> } {
  const eclairees = new Set<string>(), contreJour = new Set<string>();
  for (const p of photos) {
    const L = luminances?.get(p.id);
    if (!L || L.w < 1 || L.h < 2) continue;
    const W = L.w + 1;
    const moy = (f0: number, f1: number) => { const y0 = Math.floor(f0 * L.h), y1 = Math.max(y0 + 1, Math.ceil(f1 * L.h)); return (L.s[y1 * W + L.w] - L.s[y0 * W + L.w] - L.s[y1 * W] + L.s[y0 * W]) / ((y1 - y0) * L.w); };
    const bas = moy(0.4, 1), haut = moy(0, 0.3);
    if (bas >= R.COUV_ECLAIRE_BAS_MIN) eclairees.add(p.id);
    else if (haut - bas >= R.COUV_CONTRE_JOUR_ECART) contreJour.add(p.id);
  }
  return { eclairees, contreJour };
}

/**
 * CG-60, CG-61 : une couverture d'aperçu (CV-12 à CV-16, déjà habillée par CG-45/CG-46) passe à sa forme v3 (CV-17 à CV-21) : le mot-titre
 * dans `POLICE_MOT_TITRE_V3`, centré, son corps recalculé sur cette police pour remplir son cadre ; l'année dans `POLICE_ANNEE_V3`, centrée,
 * au corps du titre divisé par `COUV_RAPPORT_TITRE_ANNEE`. Les couleurs et les affectations sont gardées. Une couverture qui n'est pas
 * d'aperçu n'est jamais touchée.
 */
export function couvertureV3(cv: Couverture, style: StyleMagazine | null = null): { couverture: Couverture; phrases: string[] } {
  const id = gabaritCouvertureV3(cv.templateId);
  const g = id ? gabaritCouverture(id) : null;
  if (!id || !g) return { couverture: cv, phrases: [] };
  const cadresT = cadresTexteCouverture(g);
  const iTitre = cadresT.findIndex((x) => x.motTitre);
  const titre = cv.textes[iTitre];
  const forme = { aligne: "centre" as const };
  const tTitre = titre ? { ...titre, police: { ...POLICE_MOT_TITRE_V3 }, forme } : null;
  const corps = tTitre && tTitre.contenu.trim() ? tailleMotTitre(tTitre.contenu, cadresT[iTitre], mesureDuTexte(style, tTitre)) : null;
  const textes = cv.textes.map((t, i) => {
    if (i === iTitre && tTitre) return { ...tTitre, ...(corps ? { taille: corps } : {}) };
    if (cadresT[i] && !cadresT[i].motTitre && t.contenu.trim()) return { ...t, police: { ...POLICE_ANNEE_V3 }, forme, ...(corps ? { taille: Math.round((corps / R.COUV_RAPPORT_TITRE_ANNEE) * 2) / 2 } : {}) };
    return t;
  });
  const phrases = [
    `CG-60 : le mot-titre « ${titre?.contenu ?? ""} » en ${POLICE_MOT_TITRE_V3.id} (capitale display très large et très grasse, la plus proche de celle de Mathias), centré sur la page de devant${corps ? `, ${corps} pt` : ""}`,
    `CG-61 : l'année centrée sous le titre, en ${POLICE_ANNEE_V3.id}, au corps du titre divisé par ${R.COUV_RAPPORT_TITRE_ANNEE} (mesuré sur ses couvertures) ; gabarit ${cv.templateId} → ${id}`,
  ];
  return { couverture: { ...cv, templateId: id, textes }, phrases };
}

/* ─────────────────────────── refonte lot D (03/12 nuit) : CG-112, des couvertures lisibles ─────────────────────────── */

/** CG-112 : les coupes d'un mot-titre en 1 à `COUV_TITRE_LIGNES_MAX` lignes (mots entiers), la plus équilibrée par nombre de lignes. */
export function coupesDuTitre(contenu: string, mesure: (ligne: string) => number): string[] {
  const mots = contenu.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const out: string[] = [];
  for (let n = 1; n <= Math.min(R.COUV_TITRE_LIGNES_MAX, mots.length); n++) {
    let mieux: { t: string; w: number } | null = null;
    const essayer = (debut: number, reste: number, lignes: string[]): void => {
      if (reste === 1) {
        const ls = [...lignes, mots.slice(debut).join(" ")];
        const w = Math.max(...ls.map(mesure));
        if (!mieux || w < mieux.w - 1e-9) mieux = { t: ls.join("\n"), w };
        return;
      }
      for (let k = debut + 1; k <= mots.length - reste + 1; k++) essayer(k, reste - 1, [...lignes, mots.slice(debut, k).join(" ")]);
    };
    essayer(0, n, []);
    if (mieux) out.push((mieux as { t: string }).t);
  }
  return out;
}

export type PhotoCouvertureLisible = PhotoCouleur & { chaleur?: string | null };

/**
 * CG-112 (réglage `couverturesLisibles`, avec `couverturesV3`) : une couverture v3 dont le mot-titre ne se lit pas change de forme, jamais de
 * mot. (1) Le mot-titre s'imprime au moins à `COUV_TITRE_CORPS_MIN` : sinon il passe sur deux ou trois lignes dans le cadre large de la même
 * forme (`couvertureTitreLong`). (2) Posé sur une photo, il exige une zone calme (écart-type de la luminance sous son encre sous
 * `COUV_ECART_MAX`, chaleur sous `COUPE_TEXTE_CHALEUR_MAX`) et un contraste mesuré sur les pixels dessous (`LISIBLE_CONTRASTE_GRAND`, l'année
 * à son propre seuil) avec sa couleur, le blanc ou l'encre : sinon l'autre bande de la photo (`couvertureAutreBande`), sinon le papier
 * (`couvertureTitrePapier`, recadrages remis au neutre). Rend la couverture (copie) et une phrase par décision. Hors v3 : inchangée.
 */
export function couvertureLisible(cv: Couverture, photos: ReadonlyMap<string, PhotoCouvertureLisible>, luminances: ReadonlyMap<string, Luminance> | undefined, style: StyleMagazine | null, papier: string): { couverture: Couverture; phrases: string[] } {
  if (!couvertureTitreLong(cv.templateId)) return { couverture: cv, phrases: [] };
  const g0 = gabaritCouverture(cv.templateId);
  if (!g0) return { couverture: cv, phrases: [] };
  const iT = cadresTexteCouverture(g0).findIndex((c) => c.motTitre);
  const titre = cv.textes[iT];
  if (iT < 0 || !titre?.contenu.trim()) return { couverture: cv, phrases: [] };
  const iA = cadresTexteCouverture(g0).findIndex((c, k) => k !== iT && c.role !== "photo");
  const annee = iA >= 0 ? cv.textes[iA] : undefined;
  const mesure = mesureDuTexte(style, titre) ?? ((l: string) => (mesureDuTexte(style, { police: { ...POLICE_MOT_TITRE_V3 } }) ?? ((x: string) => [...x].length * 0.6))(l));
  const phrases: string[] = [];
  const encre = style?.couleurs.encre ?? "#2a2a2a";
  /* (1) le corps : la forme et la coupe qui l'impriment le plus grand, au moins au minimum */
  const taille = (gid: string): { texte: string; corps: number } => {
    const g = gabaritCouverture(gid)!;
    const ct = cadresTexteCouverture(g)[iT];
    return coupesDuTitre(titre.contenu, mesure).map((t) => ({ texte: t, corps: tailleMotTitre(t, ct, mesure) })).sort((a, b) => b.corps - a.corps || a.texte.split("\n").length - b.texte.split("\n").length)[0];
  };
  const dimensionner = (gid: string): { id: string; texte: string; corps: number } => {
    const court = { id: gid, ...taille(gid) };
    const une = tailleMotTitre(titre.contenu.replace(/\s*\n\s*/g, " "), cadresTexteCouverture(gabaritCouverture(gid)!)[iT], mesure);
    if (une >= R.COUV_TITRE_CORPS_MIN) return { id: gid, texte: titre.contenu.replace(/\s*\n\s*/g, " "), corps: une };
    if (court.corps >= R.COUV_TITRE_CORPS_MIN) return court;
    const idL = couvertureTitreLong(gid);
    const long = idL && idL !== gid ? { id: idL, ...taille(idL) } : null;
    return long && long.corps > court.corps ? long : court;
  };
  /* (2) se lit-il là ? la couleur qui passe pour le titre et l'année, ou la raison */
  const juger = (gid: string, texte: string, corps: number, pl: Couverture["photos"]): { titre: string; annee: string | null } | string => {
    const g = gabaritCouverture(gid)!;
    const cT = cadresTexteCouverture(g), cP = cadresPhotoCouverture(g);
    const couleurs = [...new Set([titre.couleur ?? "#ffffff", "#ffffff", encre].filter((c): c is string => /^#[0-9a-f]{6}$/i.test(c)))];
    const lignes = texte.split("\n");
    const pourUn = (k: number, corpsK: number, l: string[]): { ok: string[]; raison: string | null } => {
      const ct = cT[k];
      const em = Math.max(...l.map(mesure));
      const lE = Math.min(ct.l, (em * corpsK) / PT_PAR_MM), hE = Math.min(ct.h, (l.length * 1.2 * corpsK) / PT_PAR_MM);
      const encreR = { x: ct.x + (ct.l - lE) / 2, y: ct.y + (ct.h - hE) / 2, l: lE, h: hE };
      const kP = [...cP.keys()].reverse().find((kk) => cP[kk].face === ct.face && pl[kk]?.photoId && cP[kk].x < encreR.x + encreR.l && encreR.x < cP[kk].x + cP[kk].l && cP[kk].y < encreR.y + encreR.h && encreR.y < cP[kk].y + cP[kk].h);
      const seuil = seuilContraste(corpsK);
      if (kP === undefined) {
        const ok = couleurs.filter((c) => contraste(c, papier) + 1e-9 >= seuil);
        return ok.length ? { ok, raison: null } : { ok: [], raison: "aucune couleur ne se lit sur le papier" };
      }
      const a = pl[kP], ph = a.photoId ? photos.get(a.photoId) : undefined, L = a.photoId ? luminances?.get(a.photoId) : undefined;
      if (!ph || !L) return { ok: couleurs, raison: null };
      const c = cadrer({ l: ph.l, h: ph.h }, cP[kP], a.recadrage);
      const f = { x: (encreR.x - cP[kP].x - c.x) / c.l, y: (encreR.y - cP[kP].y - c.y) / c.h, l: encreR.l / c.l, h: encreR.h / c.h };
      const m = lumaDeBoite(L, f);
      const ch = chaleurDeBoite(ph.chaleur ?? null, f);
      if (m && m.ecart > REGLAGES_POSE.COUV_ECART_MAX + 1e-9) return { ok: [], raison: `pas de zone calme sous lui sur ${ph.nom} (écart de luminance ${m.ecart.toFixed(2)}, ${REGLAGES_POSE.COUV_ECART_MAX} au plus)` };
      if (ch !== null && ch > R.COUPE_TEXTE_CHALEUR_MAX + 1e-9) return { ok: [], raison: `pas de zone calme sous lui sur ${ph.nom} (chaleur ${fmt(ch)} sur 9)` };
      if (!m) return { ok: couleurs, raison: null };
      const ok = couleurs.map((x) => ({ x, k: contrasteSous(x, m) })).filter((x) => x.k + 1e-9 >= seuil).sort((p, q) => q.k - p.k).map((x) => x.x);
      return ok.length ? { ok, raison: null } : { ok: [], raison: `aucune couleur ne s'y lit à ${fmt(seuil)}:1 sur ${ph.nom} (le blanc ${fmt(contrasteSous("#ffffff", m))}:1)` };
    };
    const jt = pourUn(iT, corps, lignes);
    if (jt.raison) return `le mot-titre : ${jt.raison}`;
    if (iA < 0 || !annee?.contenu.trim()) return { titre: jt.ok[0], annee: null };
    const corpsA = Math.round((corps / R.COUV_RAPPORT_TITRE_ANNEE) * 2) / 2;
    const ja = pourUn(iA, corpsA, [annee.contenu]);
    if (ja.raison) return `l'année : ${ja.raison}`;
    return { titre: jt.ok[0], annee: ja.ok.includes(jt.ok[0]) ? jt.ok[0] : ja.ok[0] };
  };
  const formes: { id: string; photos: Couverture["photos"]; dit: string }[] = [{ id: cv.templateId, photos: cv.photos, dit: "" }];
  const bande = couvertureAutreBande(cv.templateId);
  if (bande) formes.push({ id: bande, photos: cv.photos, dit: "dans l'autre bande de la photo" });
  const pap = couvertureTitrePapier(cv.templateId) ?? couvertureTitrePapier(couvertureAutreBande(cv.templateId) ?? "");
  if (pap) formes.push({ id: pap, photos: cv.photos.map((a) => ({ ...a, recadrage: { ...RECADRAGE_NEUTRE } })), dit: "sur le papier, la photo de devant en tirage" });
  const corps0 = titre.taille;
  for (const [n, fo] of formes.entries()) {
    const d = dimensionner(fo.id);
    const j = juger(d.id, d.texte, d.corps, fo.photos);
    if (typeof j === "string") { phrases.push(`CG-112 : ${n === 0 ? "le titre posé" : `le titre ${fo.dit}`} ne se lit pas : ${j}`); continue; }
    if (n === 0 && d.id === cv.templateId && d.texte === titre.contenu && j.titre === (titre.couleur ?? "#ffffff") && (iA < 0 || !annee?.contenu.trim() || j.annee === (annee.couleur ?? "#ffffff"))) {
      phrases.push(`CG-112 : le mot-titre se lit où il est (${fmt(d.corps)} pt, zone calme, contraste tenu)`);
      return { couverture: cv, phrases };
    }
    const corpsA = Math.round((d.corps / R.COUV_RAPPORT_TITRE_ANNEE) * 2) / 2;
    const textes = cv.textes.map((t, k) => (k === iT ? { ...t, contenu: d.texte, taille: d.corps, couleur: j.titre as `#${string}` } : k === iA && t.contenu.trim() ? { ...t, taille: corpsA, ...(j.annee ? { couleur: j.annee as `#${string}` } : {}) } : t));
    if (d.id !== fo.id) phrases.push(`CG-112 : le mot-titre ne s'imprimerait qu'à ${fmt(corps0)} pt (${R.COUV_TITRE_CORPS_MIN} pt au moins) : il passe sur ${d.texte.split("\n").length} ligne(s) dans le cadre large (${fo.id.replace(/~.*/, "")} → ${d.id.replace(/~.*/, "")}), ${fmt(d.corps)} pt`);
    else if (d.texte !== titre.contenu) phrases.push(`CG-112 : le mot-titre passe sur ${d.texte.split("\n").length} ligne(s), ${fmt(d.corps)} pt`);
    if (n > 0) phrases.push(`CG-112 : le titre va ${fo.dit} (${cv.templateId.replace(/~.*/, "")} → ${d.id.replace(/~.*/, "")}), en ${j.titre}`);
    else if (j.titre !== titre.couleur) phrases.push(`CG-112 : le mot-titre passe en ${j.titre} (contraste mesuré sur les pixels dessous)`);
    if (d.corps < R.COUV_TITRE_CORPS_MIN) phrases.push(`CG-112 : même sur trois lignes dans le cadre large, le mot-titre ne dépasse pas ${fmt(d.corps)} pt : à raccourcir par l'atelier`);
    return { couverture: { ...cv, templateId: d.id, photos: fo.photos, textes }, phrases };
  }
  phrases.push("CG-112 : aucune forme ne rend le mot-titre lisible (ni en place, ni dans l'autre bande, ni sur le papier) : la couverture reste telle quelle, à reprendre par l'atelier");
  return { couverture: cv, phrases };
}
