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

import { RECADRAGE_NEUTRE, cadrer, recadrageParContenu, type Recadrage } from "../recadrage";
import { cadresPhotoCouverture, cadresTexteCouverture, largeurEm, couvertureAutreBande, couvertureAvecPlace, couvertureTitreLong, couvertureTitrePapier, gabaritAvecFilet, gabaritCouverture, gabaritCouvertureV3, mesureDuTexte, tailleMotTitre, type Couverture } from "../couverture";
import { PT_PAR_MM } from "../geometrie";
import { chaleurDeBoite, contrasteSous, lumaDeBoite, seuilContraste } from "./lisibilite";
import { contraste, hexDeLch, lchDeHex } from "../nuancier";
import { largeurEmPolice, paireParId, roleDeTeinte, type StyleMagazine } from "../style";
import type { PoliceTexte } from "../formeTexte";
import type { CouvertureTrame } from "./pose";
import type { Ph } from "./selection";
import type { Luminance } from "./types";
import { REGLAGES_MAGAZINE_AZ, REGLAGES_POSE } from "./reglagesCompositeur";
import { brasLu } from "./notesJustes";
import { texteGene, type PhotoSousTexte } from "./coupesSures";
import { ZONE_AIR_PERDUE_MAX } from "./controle";
import { REGLAGES_COMPO } from "./reglagesCompositeur";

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

export type HumeurCouverture = "personnes" | "paysage" | "personne_coucher" | "groupe_coucher";
export const MOT_HUMEUR: Readonly<Record<HumeurCouverture, string>> = {
  personnes: "les personnes du voyage", paysage: "le plus beau paysage en lumière", personne_coucher: "une personne et un coucher",
  /* CG-127 (réglage `uneFamilleEnsemble`) : la troisième humeur d'un groupe de plus de deux */
  groupe_coucher: "le groupe et un coucher",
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
  /** 04/12 (CG-127, réglage `uneFamilleEnsemble`) : un groupe de plus de deux (`groupeDuVoyage`) n'a jamais une personne seule en
   *  couverture ; la troisième proposition montre le plus de membres du groupe. Absent = l'ordre d'avant. */
  familleEnsemble?: boolean;
};

/**
 * CG-127, CG-128 : la taille du groupe du voyage : le groupe connu (`groupe`, fiche ou comptage), sinon le nombre de personnes le plus
 * fréquent sur les photos qui en montrent (le plus grand à égalité) ; 0 sans aucune personne lue.
 */
export function groupeDuVoyage(groupe: number, photos: readonly Pick<Ph, "nbPers">[]): number {
  if (groupe > 0) return groupe;
  const n = new Map<number, number>();
  for (const x of photos) if (x.nbPers >= 1) n.set(x.nbPers, (n.get(x.nbPers) ?? 0) + 1);
  let mieux = 0, compte = 0;
  for (const [k, v] of n) if (v > compte || (v === compte && k > mieux)) { mieux = k; compte = v; }
  return mieux;
}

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
  /* CG-127 (réglage `uneFamilleEnsemble`) : un groupe de plus de deux ; sans groupe connu, jamais une personne seule en 1re */
  const G3 = c.familleEnsemble ? groupeDuVoyage(c.groupe, c.tous) : 0;
  const famille = G3 > 2;
  const gens = (x: Ph) => (c.groupe >= 2 ? x.nbPers === c.groupe : famille ? x.nbPers >= 2 : x.nbPers >= 1);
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
        raison: `CG-43 : ${MOT_HUMEUR.personnes}, ${nomCourt(p1)} (${c.groupe >= 2 ? `les ${c.groupe} ensemble` : famille ? `${p1.nbPers} personnes du voyage, jamais une seule pour un groupe de ${G3} (CG-127)` : "une personne du voyage"}, la plus forte en pleine page${deLaReserve(p1)}) ; CG-44 : pleine devant, au dos une grille de quatre photos sans personne (${grille.map(nomCourt).join(", ")}), quatre moments différents ; CG-45 : ${b.raison}`,
      });
    } else phrases.push(`CG-43 : « ${MOT_HUMEUR.personnes} » sans grille de dos (${grille.length} photo(s) sans personne de moments différents, il en faut quatre) : sautée`);
  } else phrases.push(`CG-43 : « ${MOT_HUMEUR.personnes} » sautée : aucune photo pleine page ${c.groupe >= 2 ? `ne montre les ${c.groupe} ensemble` : famille ? `ne montre au moins deux personnes du groupe (CG-127)` : "ne montre une personne"}`);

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

  /* (3) une personne pleine au dos ; devant, sur le papier, le mot-titre puis un coucher en tirage. CG-127 (`uneFamilleEnsemble`) : pour un
     groupe de plus de deux, jamais une personne seule : la photo qui montre le plus de membres du groupe */
  const membres = (x: Ph) => Math.min(x.nbPers, G3);
  const p3 = famille
    ? avecReserve.filter((x) => libre(x) && c.pleinDef(x) && x.nbPers >= 2).sort((a, b) => membres(b) - membres(a) || Number(dore(b)) - Number(dore(a)) || parNote(a, b))[0]
    : avecReserve.filter((x) => libre(x) && c.pleinDef(x) && x.nbPers >= 1).sort((a, b) => Number(dore(b)) - Number(dore(a)) || Number(b.nbPers === 1) - Number(a.nbPers === 1) || parNote(a, b))[0];
  const h3: HumeurCouverture = famille ? "groupe_coucher" : "personne_coucher";
  if (p3) {
    prendre(p3);
    const coucher = c.cand.filter((x) => libre(x) && x.nbPers === 0 && !x.couchee).sort((a, b) => contre(b) - contre(a) || Number(dore(b)) - Number(dore(a)) || parNote(a, b))[0];
    if (coucher) {
      prendre(coucher);
      props.push({
        humeur: h3, type: "personnes", premiere: [coucher.id], quatrieme: [p3.id], gabarits: ["CV-14"],
        titre, sous_titre: c.annee,
        raison: `CG-43 : ${MOT_HUMEUR[h3]}, ${nomCourt(p3)} (${p3.nbPers === 1 ? "une personne" : `${p3.nbPers} personnes`}${famille ? `, le groupe en compte ${G3} : la photo qui en montre le plus, jamais une personne seule (CG-127)` : ""}${dore(p3) ? ", en lumière dorée" : ""}${deLaReserve(p3)}) pleine au dos ; ${nomCourt(coucher)} ${dore(coucher) ? "(un coucher)" : "(aucun coucher restant : le meilleur paysage vertical)"} en tirage devant ; CG-44 : cette fois la photo pleine est derrière, le papier devant ; CG-45 : le titre sur le papier, au-dessus du tirage`,
      });
    } else phrases.push(`CG-43 : « ${MOT_HUMEUR[h3]} » sans coucher ni paysage vertical pour le devant : sautée`);
  } else phrases.push(famille ? `CG-127 : « ${MOT_HUMEUR[h3]} » sautée : aucune photo pleine page ne montre au moins deux personnes du groupe (${G3}), et une personne seule n'est jamais la couverture d'un groupe` : `CG-43 : « ${MOT_HUMEUR.personne_coucher} » sautée : aucune photo pleine page ne montre une personne`);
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
export function couvertureV3(cv: Couverture, style: StyleMagazine | null = null, police: PoliceTexte = POLICE_MOT_TITRE_V3): { couverture: Couverture; phrases: string[] } {
  const id = gabaritCouvertureV3(cv.templateId);
  const g = id ? gabaritCouverture(id) : null;
  if (!id || !g) return { couverture: cv, phrases: [] };
  const cadresT = cadresTexteCouverture(g);
  const iTitre = cadresT.findIndex((x) => x.motTitre);
  const titre = cv.textes[iTitre];
  const forme = { aligne: "centre" as const };
  /* CG-126 (réglage `policeTitreTient`) : `police` est celle qui tient le titre (`policeDuMotTitre`) ; par défaut, la capitale v3 */
  const tTitre = titre ? { ...titre, police: { id: police.id, graisse: police.graisse }, forme } : null;
  const corps = tTitre && tTitre.contenu.trim() ? tailleMotTitre(tTitre.contenu, cadresT[iTitre], mesureDuTexte(style, tTitre)) : null;
  const textes = cv.textes.map((t, i) => {
    if (i === iTitre && tTitre) return { ...tTitre, ...(corps ? { taille: corps } : {}) };
    if (cadresT[i] && !cadresT[i].motTitre && t.contenu.trim()) return { ...t, police: { ...POLICE_ANNEE_V3 }, forme, ...(corps ? { taille: Math.round((corps / R.COUV_RAPPORT_TITRE_ANNEE) * 2) / 2 } : {}) };
    return t;
  });
  const phrases = [
    `CG-60 : le mot-titre « ${titre?.contenu ?? ""} » en ${police.id === POLICE_MOT_TITRE_V3.id && police.graisse === POLICE_MOT_TITRE_V3.graisse ? `${POLICE_MOT_TITRE_V3.id} (capitale display très large et très grasse, la plus proche de celle de Mathias)` : `${police.id} ${police.graisse} (la capitale qui tient le titre, CG-126)`}, centré sur la page de devant${corps ? `, ${corps} pt` : ""}`,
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

/** `visages`, `garder` (CG-131) : lus seulement quand `sujet` est demandé à `couvertureLisible`. */
export type PhotoCouvertureLisible = PhotoCouleur & { chaleur?: string | null; visages?: readonly { x: number; y: number; l: number; h: number }[]; garder?: PhotoSousTexte["garder"] };

/**
 * CG-144 (réglage `titreHorsDuDetail`) : le DÉTAIL qui se détache sous un texte posé sur une photo, ou null. Lu sur la carte de chaleur
 * 16 × 16 : une case que le texte couvre au moins à `COUV_DETAIL_PART`, qui vaut `COUV_DETAIL_MIN` au moins et dépasse de
 * `COUV_DETAIL_ECART` la chaleur moyenne sous le texte. La règle de la moyenne (CG-112) laisse passer un petit sujet net dans un ciel
 * calme (une statue) ; celle-ci non. Pur. `f` en fractions de la photo.
 */
export function detailSousLeTitre(chaleur: string | null | undefined, f: { x: number; y: number; l: number; h: number }): { valeur: number; moyenne: number } | null {
  if (!chaleur || !/^[0-9]{256}$/.test(chaleur)) return null;
  const moyenne = chaleurDeBoite(chaleur, f);
  if (moyenne === null) return null;
  let pire: { valeur: number; moyenne: number } | null = null;
  for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
    const x0 = Math.max(f.x, c / 16), x1 = Math.min(f.x + f.l, (c + 1) / 16), y0 = Math.max(f.y, r / 16), y1 = Math.min(f.y + f.h, (r + 1) / 16);
    if (x1 <= x0 || y1 <= y0 || (x1 - x0) * (y1 - y0) * 256 + 1e-9 < R.COUV_DETAIL_PART) continue;
    const v = Number(chaleur[r * 16 + c]);
    if (v >= R.COUV_DETAIL_MIN && v - moyenne + 1e-9 >= R.COUV_DETAIL_ECART && (!pire || v > pire.valeur)) pire = { valeur: v, moyenne };
  }
  return pire;
}
const raisonDuDetail = (nom: string, d: { valeur: number; moyenne: number }): string => `il couvrirait un détail qui se détache sur ${nom} (une case à ${d.valeur} sur 9 pour ${fmt(d.moyenne)} en moyenne sous lui, CG-144)`;

/**
 * CG-145 (T-221) : les PLACES du mot-titre à essayer sur la photo pleine d'une forme v3 (CV-17, CV-18, CV-20, CV-21), dans l'ordre du
 * moindre changement : à sa largeur d'abord, à sa hauteur (à gauche, à droite), puis de pas en pas plus haut et plus bas (centré, à
 * gauche, à droite), puis le cadre resserré. Vide hors de ces formes. Pur.
 */
export function placesAEssayer(id: string): { id: string; dit: string; largeur: number }[] {
  const m = /^(CV-(17|18|20|21))(~[0-9a-f]{6})?$/.exec(id);
  const g = m ? gabaritCouverture(id) : null;
  const t = g?.cadres.find((c) => c.motTitre && c.face === "premiere");
  if (!m || !t) return [];
  const cap0 = t.y + 4, l0 = t.l;
  const MOT = { g: "à gauche", c: "centré", d: "à droite" } as const;
  const out: { id: string; dit: string; largeur: number }[] = [];
  for (let l = l0; l >= R.COUV_PLACE_LARGEUR_MIN - 1e-9; l -= R.COUV_PLACE_RETRAIT) {
    for (let k = 0; k <= R.COUV_PLACE_PAS_MAX; k++) {
      for (const cap of k === 0 ? [cap0] : [cap0 - k * R.COUV_PLACE_PAS, cap0 + k * R.COUV_PLACE_PAS]) {
        for (const calage of ["c", "g", "d"] as const) {
          if (k === 0 && calage === "c" && l === l0) continue;
          const pid = couvertureAvecPlace(id, { calage, cap, largeur: l });
          if (!pid) continue;
          const ecart = cap === cap0 ? "à sa hauteur" : `${Math.abs(cap - cap0)} mm plus ${cap < cap0 ? "haut" : "bas"}`;
          out.push({ id: pid, largeur: l, dit: `${MOT[calage]}, ${ecart}${l === l0 ? "" : `, dans un cadre de ${Math.round(l)} mm`}` });
        }
      }
    }
  }
  return out;
}

/**
 * CG-112 (réglage `couverturesLisibles`, avec `couverturesV3`) : une couverture v3 dont le mot-titre ne se lit pas change de forme, jamais de
 * mot. (1) Le mot-titre s'imprime au moins à `COUV_TITRE_CORPS_MIN` : sinon il passe sur deux ou trois lignes dans le cadre large de la même
 * forme (`couvertureTitreLong`). (2) Posé sur une photo, il exige une zone calme (écart-type de la luminance sous son encre sous
 * `COUV_ECART_MAX`, chaleur sous `COUPE_TEXTE_CHALEUR_MAX`) et un contraste mesuré sur les pixels dessous (`LISIBLE_CONTRASTE_GRAND`, l'année
 * à son propre seuil) avec sa couleur, le blanc ou l'encre : sinon l'autre bande de la photo (`couvertureAutreBande`), sinon le papier
 * (`couvertureTitrePapier`, recadrages remis au neutre). Rend la couverture (copie) et une phrase par décision. Hors v3 : inchangée.
 */
export function couvertureLisible(cv: Couverture, photos: ReadonlyMap<string, PhotoCouvertureLisible>, luminances: ReadonlyMap<string, Luminance> | undefined, style: StyleMagazine | null, papier: string, sujet = false, detail = false, deplacer = false): { couverture: Couverture; phrases: string[] } {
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
      /* CG-131 (`sujet`, sous `couverturesVariees`) : jamais sur un visage ni sur une boîte « à garder » de la lecture (une statue, un monument) */
      const gene = sujet ? texteGene(f, { nom: ph.nom, l: ph.l, h: ph.h, visages: ph.visages ?? [], chaleur: ph.chaleur ?? null, garder: ph.garder ?? null }) : null;
      if (gene) return { ok: [], raison: `il couvrirait le sujet de ${ph.nom} : ${gene} (CG-131)` };
      const dt = detail ? detailSousLeTitre(ph.chaleur, f) : null;
      if (dt) return { ok: [], raison: raisonDuDetail(ph.nom, dt) };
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
  const formes: { id: string; photos: Couverture["photos"]; dit: string; place?: true }[] = [{ id: cv.templateId, photos: cv.photos, dit: "" }];
  /* CG-145 (`deplacer`, réglage `titreSeDeplace`) : d'abord une autre PLACE sur la même photo, la moins éloignée de celle d'origine */
  if (deplacer) {
    const places = placesAEssayer(cv.templateId);
    const l0 = places.length ? Math.max(...places.map((p) => p.largeur)) : 0;
    /* la photo de devant reprend son cadrage entier (le ciel au-dessus du sujet revient), comme Mathias à la main sur Madère */
    const g0 = gabaritCouverture(cv.templateId);
    const kDevant = g0 ? cadresPhotoCouverture(g0).findIndex((c) => c.face === "premiere") : -1;
    const r0 = kDevant >= 0 ? cv.photos[kDevant]?.recadrage : undefined;
    const entiere = r0 && JSON.stringify(r0) !== JSON.stringify(RECADRAGE_NEUTRE) ? cv.photos.map((a, k) => (k === kDevant ? { ...a, recadrage: { ...RECADRAGE_NEUTRE } } : a)) : null;
    const ronde = (ph: Couverture["photos"], dit: string, large: boolean) => { for (const p of places) if ((p.largeur === l0) === large) formes.push({ id: p.id, photos: ph, dit: `${p.dit}${dit}`, place: true }); };
    ronde(cv.photos, "", true);
    if (entiere) { formes.push({ id: cv.templateId, photos: entiere, dit: "à sa place, la photo de devant reprise entière", place: true }); ronde(entiere, ", la photo de devant reprise entière", true); }
    ronde(cv.photos, "", false);
    if (entiere) ronde(entiere, ", la photo de devant reprise entière", false);
  }
  const bande = couvertureAutreBande(cv.templateId);
  if (bande) formes.push({ id: bande, photos: cv.photos, dit: "dans l'autre bande de la photo" });
  const pap = couvertureTitrePapier(cv.templateId) ?? couvertureTitrePapier(couvertureAutreBande(cv.templateId) ?? "");
  if (pap) formes.push({ id: pap, photos: cv.photos.map((a) => ({ ...a, recadrage: { ...RECADRAGE_NEUTRE } })), dit: "sur le papier, la photo de devant en tirage" });
  const corps0 = titre.taille;
  for (const [n, fo] of formes.entries()) {
    const d = dimensionner(fo.id);
    if (fo.place && (d.id !== fo.id || d.corps < R.COUV_TITRE_CORPS_MIN)) continue;
    const j = juger(d.id, d.texte, d.corps, fo.photos);
    if (typeof j === "string") { if (!fo.place) phrases.push(`CG-112 : ${n === 0 ? "le titre posé" : `le titre ${fo.dit}`} ne se lit pas : ${j}`); continue; }
    if (fo.place) phrases.push(`CG-145 : le titre reste sur la photo et se déplace : ${fo.dit} (${n}e forme essayée)`);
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

/* ─────────────────────────── lot « couvertures » (04/12) : CG-125, CG-126 ─────────────────────────── */

/** CG-126 : les capitales display PLUS ÉTROITES que Gravitas One, toutes déjà au catalogue (`style.ts`, chasses dans `chassesPolices.ts`) :
 *  aucune police ajoutée. Dans l'ordre d'essai : Archivo Black (la plus proche de Gravitas, large et noire), Inter Tight ExtraBold, Anton
 *  (condensée). Les trois sont proposées à Mathias sur planche ; l'ordre est un réglage de départ. */
export const CAPITALES_QUI_TIENNENT: readonly PoliceTexte[] = [{ id: "archivo", graisse: 900 }, { id: "inter-tight", graisse: 800 }, { id: "anton", graisse: 400 }];

const memePolice = (a: PoliceTexte, b: PoliceTexte) => a.id === b.id && a.graisse === b.graisse;
/** La chasse d'une ligne dans une police, avec ce que le texte imprimera (capitales, approche du style), sinon les chasses brutes. */
const mesureEnPolice = (style: StyleMagazine | null, p: PoliceTexte): ((l: string) => number) =>
  mesureDuTexte(style, { police: { id: p.id, graisse: p.graisse }, forme: { aligne: "centre" } }) ?? ((l: string) => largeurEmPolice(p.id, p.graisse, l) ?? largeurEm(l));

/**
 * CG-126 (réglage `policeTitreTient`) : la police du mot-titre TIENT le titre. Le corps se mesure dans le cadre large de CG-112 (CV-22,
 * 180 × 52 mm), sur une ou deux lignes : Gravitas One (CG-60) quand elle y imprime le titre à `COUV_TITRE_CORPS_MIN` au moins ; sinon la
 * capitale de la PAIRE du magazine si elle est l'une des `CAPITALES_QUI_TIENNENT` et tient ; sinon la première de la liste qui tient ;
 * aucune ne tient : Gravitas, et CG-112 passera sur trois lignes. La phrase dit les corps mesurés de chacune.
 */
export function policeDuMotTitre(contenu: string, style: StyleMagazine | null): { police: PoliceTexte; phrase: string } {
  const mot = contenu.replace(/\s*\n\s*/g, " ").trim();
  const g = gabaritCouverture("CV-22");
  const cadre = g ? cadresTexteCouverture(g).find((c) => c.motTitre) : undefined;
  const v3: PoliceTexte = { ...POLICE_MOT_TITRE_V3 };
  if (!mot || !cadre) return { police: v3, phrase: "CG-126 : pas de mot-titre à mesurer : la capitale de la v3" };
  const surDeux = (p: PoliceTexte): number => {
    const m = mesureEnPolice(style, p);
    return Math.max(0, ...coupesDuTitre(mot, m).filter((t) => t.split("\n").length <= 2).map((t) => tailleMotTitre(t, cadre, m)));
  };
  const min = R.COUV_TITRE_CORPS_MIN;
  const c0 = surDeux(v3);
  if (c0 >= min) return { police: v3, phrase: `CG-126 : « ${mot} » tient en ${v3.id} (${fmt(c0)} pt sur deux lignes au plus, ${min} au moins) : la capitale de la v3 reste` };
  const niv = style ? paireParId(style.paire)?.niveaux.titre : undefined;
  const dePaire = niv ? CAPITALES_QUI_TIENNENT.find((p) => p.id === niv.police && p.graisse === niv.graisse) : undefined;
  const ordre = [...(dePaire ? [dePaire] : []), ...CAPITALES_QUI_TIENNENT.filter((p) => !dePaire || !memePolice(p, dePaire))];
  const mesures = ordre.map((p) => ({ p, corps: surDeux(p) }));
  const dit = mesures.map((x) => `${x.p.id} ${x.p.graisse} ${fmt(x.corps)} pt`).join(", ");
  const prise = mesures.find((x) => x.corps >= min);
  if (!prise) return { police: v3, phrase: `CG-126 : « ${mot} » ne tient sur deux lignes à ${min} pt dans aucune capitale du catalogue (${v3.id} ${fmt(c0)} pt ; ${dit}) : ${v3.id} reste, CG-112 le passe sur trois lignes` };
  return {
    police: { id: prise.p.id, graisse: prise.p.graisse },
    phrase: `CG-126 : en ${v3.id}, « ${mot} » ne s'imprimerait qu'à ${fmt(c0)} pt sur deux lignes (${min} au moins) : ${prise.p.id} ${prise.p.graisse}, plus étroite, ${fmt(prise.corps)} pt${dePaire && memePolice(prise.p, dePaire) ? ", la capitale de la paire du magazine" : niv ? ` (la paire du magazine titre en ${niv.police} ${niv.graisse}, qui n'est pas une capitale display de la liste)` : ""} ; mesurées : ${dit}`,
  };
}

/** CG-125 : les DISPOSITIONS du texte d'une couverture, une famille par gabarit. */
export type FamilleCouverture = "photo" | "papier_tirage" | "bande" | "passe_partout" | "derriere" | "tenaille" | "nous_tous" | "motif";
export const MOT_FAMILLE: Readonly<Record<FamilleCouverture, string>> = {
  photo: "le titre sur la photo", papier_tirage: "le titre sur le papier, une photo en tirage", bande: "le titre sur une bande ou un aplat",
  passe_partout: "le passe-partout", derriere: "le titre derrière la photo", tenaille: "la tenaille ou les photos entre les mots", nous_tous: "« Nous tous »",
  motif: "le titre en motif",
};
const FAMILLE_PAR_NUMERO: Readonly<Record<number, FamilleCouverture>> = {
  1: "photo", 2: "photo", 3: "tenaille", 4: "photo", 5: "bande", 6: "passe_partout", 7: "bande", 8: "derriere", 9: "tenaille", 10: "nous_tous", 11: "motif",
  12: "photo", 13: "photo", 14: "papier_tirage", 15: "photo", 16: "photo", 17: "photo", 18: "photo", 19: "papier_tirage", 20: "photo", 21: "photo",
  22: "photo", 23: "photo", 24: "papier_tirage", 25: "photo", 26: "photo", 27: "papier_tirage", 28: "papier_tirage",
  29: "passe_partout", 30: "passe_partout", 31: "bande", 32: "bande", 33: "bande", 34: "bande", 35: "derriere", 36: "derriere",
};
/** CG-125 : la famille de disposition d'un gabarit de couverture (teinte du filet comprise), ou null. */
export function familleDeCouverture(id: string): FamilleCouverture | null {
  /* CG-145 : un titre déplacé (`…@…`) garde la disposition de sa forme */
  const m = /^CV-(\d+)(?:~[0-9a-f]{6})?(?:@[gcd]\d{2,3}(?:w\d{2,3})?)?$/.exec(id);
  return m ? FAMILLE_PAR_NUMERO[Number(m[1])] ?? null : null;
}
/**
 * CG-125, CG-130 : les gabarits essayés, dans cet ordre, quand la disposition d'une couverture est déjà prise et que le papier avec tirage
 * l'est aussi. CV-05 à CV-08 passent par leur forme à DOS PLEIN (CV-29 à CV-36, CG-130) : la photo du dos en pleine page d'abord, en grand
 * tirage encadré si elle ne tient pas la pleine page (définition, zone importante, visage) ; CV-03, CV-09 et CV-10 ont déjà un dos plein.
 * Ne sont PAS essayés : CV-01, CV-02, CV-04 (titre sur la photo : la v3 les remplace, CV-17 à CV-26) ; CV-11 (le titre en motif répète le
 * mot-titre cinq fois : un titre de plusieurs mots ne s'y lit plus). Le titre DERRIÈRE LE SUJET (détourage, PR #425) ne se calcule que
 * dans le navigateur (CG-70) : jamais proposé par le compositeur.
 */
export const ESSAIS_DISPOSITION: readonly { famille: FamilleCouverture; gabarits: readonly string[] }[] = [
  { famille: "passe_partout", gabarits: ["CV-29", "CV-30"] },
  { famille: "bande", gabarits: ["CV-33", "CV-34", "CV-31", "CV-32"] },
  { famille: "tenaille", gabarits: ["CV-03", "CV-09"] },
  { famille: "derriere", gabarits: ["CV-35", "CV-36"] },
  { famille: "nous_tous", gabarits: ["CV-10"] },
];

/** CG-130 : la part de la 4e (210 × 297 mm, à la coupe) imprimée en photo ; les cadres qui se chevauchent comptent une fois (au mm²). */
export function partPhotoDuDos(gid: string): number {
  const g = gabaritCouverture(gid);
  if (!g) return 0;
  const cs = cadresPhotoCouverture(g).filter((c) => c.face === "quatrieme");
  let n = 0;
  for (let y = 0.5; y < 297; y++) for (let x = 0.5; x < 210; x++) if (cs.some((c) => x >= c.x && x < c.x + c.l && y >= c.y && y < c.y + c.h)) n++;
  return n / (210 * 297);
}

export type PhotoCouvertureVariee = PhotoCouvertureLisible & { zone?: { x: number; y: number; l: number; h: number } | null };
type Rect4 = { x: number; y: number; l: number; h: number };
const croise = (a: Rect4, b: Rect4) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * CG-125 : la couverture `cv` (une forme v3) posée dans un gabarit du catalogue d'avant (`gid`), lisible, ou la raison du refus.
 * - les photos : la photo pleine de la proposition d'abord (son humeur), dans le plus grand cadre de la 1re, puis celles de la 1re et de la 4e ; il
 *   en faut au moins autant que de cadres (une photo en trop reste hors de la couverture, dit) ; recadrées sur leur zone importante, aucun
 *   visage coupé, une photo agrandie tient la définition d'une pleine page (`AGRANDIR_DPI_MIN`) ;
 * - le mot-titre : dans la police de la couverture, en une à trois lignes (deux mots-titres : une ligne chacun), au corps qui remplit son
 *   cadre et au moins `COUV_TITRE_CORPS_MIN` ; l'année sur la ligne de la 1re, au rapport de la v3 (sans ligne sur la 1re, elle n'est pas posée, dit) ;
 * - la lisibilité de CG-112, sans rien assouplir : sur une photo, zone calme (écart et chaleur), aucun visage, contraste mesuré ; sur un aplat
 *   ou le papier, contraste à sa couleur ; une photo POSÉE DEVANT le titre (CV-08) n'en cache qu'une ligne, et au plus `COUV_DERRIERE_CACHE_MAX`.
 */
export function couvertureEnGabarit(cv: Couverture, gid: string, photos: ReadonlyMap<string, PhotoCouvertureVariee>, luminances: ReadonlyMap<string, Luminance> | undefined, style: StyleMagazine | null, papier: string, detail = false): { couverture: Couverture; phrases: string[] } | { raison: string } {
  const g0 = gabaritCouverture(cv.templateId), g = gabaritCouverture(gid);
  if (!g0 || !g) return { raison: `gabarit inconnu (${gid})` };
  if (g.cadres.some((c) => (c.repeter ?? 0) > 1)) return { raison: "le titre en motif répète le mot-titre : un titre de plusieurs mots ne s'y lit plus" };
  /* CG-130 : jamais un dos vide ni un timbre */
  const dos = partPhotoDuDos(gid);
  if (dos < R.COUV_DOS_PHOTO_MIN - 1e-9) return { raison: `son dos n'est imprimé en photo que sur ${Math.round(dos * 100)} % (${Math.round(R.COUV_DOS_PHOTO_MIN * 100)} % au moins, CG-130)` };
  const cT0 = cadresTexteCouverture(g0);
  const iT0 = cT0.findIndex((c) => c.motTitre);
  const titre = cv.textes[iT0];
  if (iT0 < 0 || !titre?.contenu.trim()) return { raison: "pas de mot-titre" };
  const iA0 = cT0.findIndex((c, k) => k !== iT0 && c.role !== "photo");
  const tAnnee = iA0 >= 0 ? cv.textes[iA0] : undefined;
  const annee = tAnnee?.contenu.trim() ?? "";
  const mot = titre.contenu.replace(/\s*\n\s*/g, " ").trim();
  const phrases: string[] = [];
  /* les photos */
  const cP0 = cadresPhotoCouverture(g0), cP = cadresPhotoCouverture(g);
  const sur = (face: "premiere" | "quatrieme") => cP0.flatMap((c, k) => (c.face === face && cv.photos[k]?.photoId ? [cv.photos[k].photoId as string] : []));
  /* la photo PLEINE de la proposition (le plus grand cadre sans filet) porte son humeur : elle reste la photo principale, même quand la
     forme v3 la mettait au dos (« le groupe et un coucher ») */
  const kPleine = [...cP0.keys()].filter((k) => !cP0[k].bord && cv.photos[k]?.photoId).sort((a, b) => cP0[b].l * cP0[b].h - cP0[a].l * cP0[a].h || a - b)[0];
  const pleine = kPleine !== undefined ? [cv.photos[kPleine].photoId as string] : [];
  const reserve = [...new Set([...pleine, ...sur("premiere"), ...sur("quatrieme")])];
  if (reserve.length < cP.length) return { raison: `il y faut ${cP.length} photos, la proposition en porte ${reserve.length}` };
  const ordre = [...cP.keys()].sort((a, b) => (cP[a].face === cP[b].face ? cP[b].l * cP[b].h - cP[a].l * cP[a].h || a - b : cP[a].face === "premiere" ? -1 : 1));
  const ids: string[] = new Array<string>(cP.length);
  ordre.forEach((k, j) => { ids[k] = reserve[j]; });
  const aff: Couverture["photos"] = [];
  for (const [k, c] of cP.entries()) {
    const ph = photos.get(ids[k]);
    if (!ph) return { raison: `photo inconnue (${ids[k]})` };
    const r = recadrageParContenu({ l: ph.l, h: ph.h }, c, ph.zone ?? null);
    const cd = cadrer({ l: ph.l, h: ph.h }, c, r);
    const vu = { x: -cd.x / cd.l, y: -cd.y / cd.h, l: c.l / cd.l, h: c.h / cd.h };
    if ((ph.visages ?? []).some((v) => v.x < vu.x - 1e-6 || v.y < vu.y - 1e-6 || v.x + v.l > vu.x + vu.l + 1e-6 || v.y + v.h > vu.y + vu.h + 1e-6)) return { raison: `un visage de ${ph.nom} serait coupé dans son cadre` };
    const dpi = Math.min(ph.l / (cd.l / 25.4), ph.h / (cd.h / 25.4));
    if (dpi < REGLAGES_COMPO.PLEINE_MIN_DPI) return { raison: `${ph.nom} n'y tiendrait que ${Math.round(dpi)} dpi (${REGLAGES_COMPO.PLEINE_MIN_DPI} au moins, S-004)` };
    /* la zone importante reste dans le cadre (la perte permise d'une pleine page, CG-122) */
    const z = ph.zone;
    if (z) {
      const il = Math.max(0, Math.min(z.x + z.l, vu.x + vu.l) - Math.max(z.x, vu.x)), ih = Math.max(0, Math.min(z.y + z.h, vu.y + vu.h) - Math.max(z.y, vu.y));
      const perdue = 1 - (il * ih) / Math.max(1e-9, z.l * z.h);
      if (perdue > ZONE_AIR_PERDUE_MAX + 1e-9) return { raison: `${ph.nom} y perdrait ${Math.round(perdue * 100)} % de sa zone importante (${Math.round(ZONE_AIR_PERDUE_MAX * 100)} % au plus)` };
    }
    aff.push({ photoId: ids[k], recadrage: r });
  }
  const restees = reserve.slice(cP.length);
  if (restees.length) phrases.push(`CG-125 : ${restees.map((id) => photos.get(id)?.nom ?? id).join(", ")} ${restees.length > 1 ? "restent" : "reste"} hors de cette couverture (${gid} a ${cP.length} cadre(s) photo)`);
  /* le mot-titre */
  const cT = cadresTexteCouverture(g);
  const iMots = cT.flatMap((c, k) => (c.motTitre && c.face === "premiere" ? [k] : []));
  if (!iMots.length) return { raison: "aucun mot-titre sur la 1re" };
  /* l'année se lit sous le mot-titre, sur la 1re ; une ligne de la 4e (la légende d'un petit tirage) ne la porte pas */
  const iAn = cT.findIndex((c) => !c.motTitre && c.face === "premiere");
  const mesure = mesureDuTexte(style, titre) ?? ((l: string) => (mesureDuTexte(style, { police: { ...POLICE_MOT_TITRE_V3 } }) ?? ((x: string) => [...x].length * 0.6))(l));
  let parts: string[], corps: number;
  if (iMots.length >= 2) {
    const deux = coupesDuTitre(mot, mesure).find((t) => t.split("\n").length === 2);
    if (!deux) return { raison: "un mot-titre d'un seul mot : rien à poser de part et d'autre des photos" };
    parts = deux.split("\n");
    corps = Math.min(...parts.map((t, j) => tailleMotTitre(t, cT[iMots[j]], mesure)));
  } else {
    const mieux = coupesDuTitre(mot, mesure).map((t) => ({ t, c: tailleMotTitre(t, cT[iMots[0]], mesure) })).sort((a, b) => b.c - a.c || a.t.split("\n").length - b.t.split("\n").length)[0];
    parts = [mieux.t]; corps = mieux.c;
  }
  if (corps < R.COUV_TITRE_CORPS_MIN) return { raison: `le mot-titre ne s'y imprimerait qu'à ${fmt(corps)} pt (${R.COUV_TITRE_CORPS_MIN} au moins)` };
  const corpsA0 = Math.round((corps / R.COUV_RAPPORT_TITRE_ANNEE) * 2) / 2;
  const corpsA = iAn >= 0 ? Math.min(corpsA0, Math.floor(((cT[iAn].h * PT_PAR_MM) / 1.25) * 2) / 2) : corpsA0;
  /* la lisibilité, texte par texte */
  const encre = style?.couleurs.encre ?? "#2a2a2a";
  const couleurs = [...new Set([titre.couleur ?? "#ffffff", "#ffffff", encre].filter((c): c is string => /^#[0-9a-f]{6}$/i.test(c)))];
  const indexPhoto = (i: number) => g.cadres.slice(0, i).filter((c) => c.role === "photo").length;
  const juger = (k: number, lignes: string[], corpsK: number, m: (l: string) => number): { ok: string[]; raison: string | null } => {
    const ct = cT[k], ti = g.cadres.indexOf(ct);
    const em = Math.max(...lignes.map(m));
    const lE = Math.min(ct.l, (em * corpsK) / PT_PAR_MM), hE = Math.min(ct.h, (lignes.length * 1.2 * corpsK) / PT_PAR_MM);
    let enc: Rect4 = { x: ct.x + (ct.l - lE) / 2, y: ct.y + (ct.h - hE) / 2, l: lE, h: hE };
    const devant = g.cadres.filter((c, i) => c.role === "photo" && i > ti && c.face === ct.face && croise(c, enc));
    if (devant.length) {
      if (familleDeCouverture(gid) !== "derriere" || lignes.length > 1) return { ok: [], raison: "une photo posée devant le cacherait" };
      const haut = Math.min(...devant.map((c) => c.y));
      const cache = (enc.y + enc.h - haut) / enc.h;
      if (haut <= enc.y + 1e-9 || cache > R.COUV_DERRIERE_CACHE_MAX + 1e-9) return { ok: [], raison: `la photo en cacherait ${Math.round(cache * 100)} % de la hauteur (${Math.round(R.COUV_DERRIERE_CACHE_MAX * 100)} % au plus)` };
      enc = { ...enc, h: haut - enc.y };
    }
    const seuil = seuilContraste(corpsK);
    const sous = [...g.cadres.keys()].reverse().find((i) => i < ti && g.cadres[i].role === "photo" && g.cadres[i].face === ct.face && croise(g.cadres[i], enc));
    if (sous === undefined) {
      const ap = [...g.decor].reverse().find((a) => a.face === ct.face && croise(a, enc));
      const fond = ap ? (style ? style.couleurs[roleDeTeinte(ap.teinte)] : null) : papier;
      if (!fond) return { ok: [], raison: "un aplat sans feuille de style : sa couleur est inconnue" };
      const ok = couleurs.filter((c) => contraste(c, fond) + 1e-9 >= seuil);
      return ok.length ? { ok, raison: null } : { ok: [], raison: `aucune couleur ne se lit à ${fmt(seuil)}:1 sur ${ap ? "l'aplat" : "le papier"}` };
    }
    const kP = indexPhoto(sous), cadreP = g.cadres[sous], a = aff[kP];
    const ph = a?.photoId ? photos.get(a.photoId) : undefined, L = a?.photoId ? luminances?.get(a.photoId) : undefined;
    if (!ph) return { ok: couleurs, raison: null };
    const c = cadrer({ l: ph.l, h: ph.h }, cadreP, a.recadrage);
    const f = { x: (enc.x - cadreP.x - c.x) / c.l, y: (enc.y - cadreP.y - c.y) / c.h, l: enc.l / c.l, h: enc.h / c.h };
    const gene = texteGene(f, { nom: ph.nom, l: ph.l, h: ph.h, visages: ph.visages ?? [], chaleur: ph.chaleur ?? null, garder: ph.garder ?? null });
    if (gene) return { ok: [], raison: `il couvrirait le sujet de ${ph.nom} : ${gene} (CG-131)` };
    const dt = detail ? detailSousLeTitre(ph.chaleur, f) : null;
    if (dt) return { ok: [], raison: raisonDuDetail(ph.nom, dt) };
    if (!L) return { ok: couleurs, raison: null };
    const me = lumaDeBoite(L, f);
    const ch = chaleurDeBoite(ph.chaleur ?? null, f);
    if (me && me.ecart > REGLAGES_POSE.COUV_ECART_MAX + 1e-9) return { ok: [], raison: `pas de zone calme sous lui sur ${ph.nom} (écart de luminance ${me.ecart.toFixed(2)}, ${REGLAGES_POSE.COUV_ECART_MAX} au plus)` };
    if (ch !== null && ch > R.COUPE_TEXTE_CHALEUR_MAX + 1e-9) return { ok: [], raison: `pas de zone calme sous lui sur ${ph.nom} (chaleur ${fmt(ch)} sur 9)` };
    if (!me) return { ok: couleurs, raison: null };
    const ok = couleurs.map((x) => ({ x, k: contrasteSous(x, me) })).filter((x) => x.k + 1e-9 >= seuil).sort((p, q) => q.k - p.k).map((x) => x.x);
    return ok.length ? { ok, raison: null } : { ok: [], raison: `aucune couleur ne s'y lit à ${fmt(seuil)}:1 sur ${ph.nom}` };
  };
  let okTitre: string[] | null = null;
  for (const [j, k] of iMots.entries()) {
    const jt = juger(k, (parts[j] ?? "").split("\n"), corps, mesure);
    if (jt.raison) return { raison: `le mot-titre : ${jt.raison}` };
    okTitre = okTitre ? okTitre.filter((x) => jt.ok.includes(x)) : jt.ok;
  }
  if (!okTitre?.length) return { raison: "aucune couleur ne se lit sous toutes les lignes du mot-titre" };
  const couleurTitre = okTitre[0];
  let couleurAnnee: string | null = null;
  if (annee && iAn >= 0) {
    const mA = mesureDuTexte(style, tAnnee ?? {}) ?? ((l: string) => largeurEm(l));
    const ja = juger(iAn, [annee], corpsA, mA);
    if (ja.raison) return { raison: `l'année : ${ja.raison}` };
    couleurAnnee = ja.ok.includes(couleurTitre) ? couleurTitre : ja.ok[0];
  } else if (annee) phrases.push(`CG-125 : l'année « ${annee} » n'a pas de ligne sous le mot-titre dans ${gid} : elle n'est pas posée`);
  const forme = { aligne: "centre" as const };
  const textes = cT.map((c, k): Couverture["textes"][number] => {
    const j = iMots.indexOf(k);
    if (j >= 0) return { ...titre, contenu: parts[j] ?? "", taille: corps, couleur: couleurTitre as `#${string}`, forme };
    if (k === iAn && annee && couleurAnnee) return { ...(tAnnee ?? { gras: false }), contenu: annee, taille: corpsA, couleur: couleurAnnee as `#${string}`, forme };
    return { contenu: "", taille: c.taille ?? 9, gras: false };
  });
  phrases.push(`CG-125 : ${MOT_FAMILLE[familleDeCouverture(gid) ?? "photo"]} (${gid}, « ${g.nom} ») : le mot-titre en ${parts.join(" | ").replace(/\n/g, " / ")}, ${fmt(corps)} pt, en ${couleurTitre}${couleurAnnee ? `, l'année ${fmt(corpsA)} pt` : ""} ; zone calme et contraste mesurés comme CG-112 ; photos recadrées sur leur zone importante, aucun visage coupé ; au dos ${dos >= 0.99 ? "une photo pleine page" : `un grand tirage encadré (${Math.round(dos * 100)} % du dos en photo)`} (CG-130)`);
  /* le filet d'un grand tirage au dos : la teinte du titre quand il est foncé, sinon l'encre (CG-46) */
  const filet = couleurTitre.toLowerCase() !== "#ffffff" ? couleurTitre : encre;
  return { couverture: { templateId: gabaritAvecFilet(gid, filet), photos: aff, textes, ...(cv.pages !== undefined ? { pages: cv.pages } : {}), ...(cv.dosMm !== undefined ? { dosMm: cv.dosMm } : {}) }, phrases };
}

/** CG-112 a-t-il renoncé (aucune forme ne rend le mot-titre lisible) ? */
const lisibleEchoue = (r: { phrases: string[] }): boolean => r.phrases.some((p) => p.startsWith("CG-112 : aucune forme ne rend le mot-titre lisible"));

/**
 * CG-125 (réglage `couverturesVariees`, avec `couverturesLisibles`) : jamais deux propositions dans la même disposition. `h1` : la
 * couverture habillée en v3 ; `lis` : ce que CG-112 en a fait ; `prises` : les familles des propositions déjà décidées (l'active d'abord).
 * Une famille libre et lisible est gardée. Sinon, dans l'ordre : le papier avec tirage, s'il est libre (la forme papier de CG-112) ; puis
 * les gabarits d'avant (`ESSAIS_DISPOSITION`), chacun jugé par `couvertureEnGabarit`. Aucune libre ne se lit : la couverture reste et le
 * journal le dit. Rien n'assouplit la lisibilité.
 */
export function couvertureVariee(h1: Couverture, lis: { couverture: Couverture; phrases: string[] }, prises: ReadonlySet<FamilleCouverture>, photos: ReadonlyMap<string, PhotoCouvertureVariee>, luminances: ReadonlyMap<string, Luminance> | undefined, style: StyleMagazine | null, papier: string, detail = false): { couverture: Couverture; phrases: string[]; famille: FamilleCouverture | null } {
  const lu = !lisibleEchoue(lis);
  const f0 = familleDeCouverture(lis.couverture.templateId);
  if (lu && f0 && !prises.has(f0)) return { ...lis, phrases: [...lis.phrases, `CG-125 : ${MOT_FAMILLE[f0]}, une disposition qu'aucune autre proposition ne prend`], famille: f0 };
  const pourquoi = lu && f0 ? `${MOT_FAMILLE[f0]} est déjà la disposition d'une autre proposition` : "le mot-titre ne se lit dans aucune forme de CG-112";
  const phrases = [...lis.phrases];
  if (!prises.has("papier_tirage") && f0 !== "papier_tirage") {
    const pap = couvertureTitrePapier(h1.templateId) ?? couvertureTitrePapier(couvertureAutreBande(h1.templateId) ?? "");
    if (pap) {
      const forcee: Couverture = { ...h1, templateId: pap, photos: h1.photos.map((a) => ({ ...a, recadrage: { ...RECADRAGE_NEUTRE } })) };
      const r = couvertureLisible(forcee, photos, luminances, style, papier, true, detail);
      if (!lisibleEchoue(r) && familleDeCouverture(r.couverture.templateId) === "papier_tirage") {
        return { couverture: r.couverture, famille: "papier_tirage", phrases: [...phrases, `CG-125 : ${pourquoi} : le titre va sur le papier, la photo de devant en tirage, une disposition libre`, ...r.phrases] };
      }
      phrases.push("CG-125 : le titre sur le papier, la photo de devant en tirage, ne se lit pas non plus");
    }
  }
  for (const { famille, gabarits } of ESSAIS_DISPOSITION) {
    if (prises.has(famille)) continue;
    for (const gid of gabarits) {
      const r = couvertureEnGabarit(h1, gid, photos, luminances, style, papier, detail);
      if ("raison" in r) { phrases.push(`CG-125 : ${MOT_FAMILLE[famille]} (${gid}) écarté : ${r.raison}`); continue; }
      return { couverture: r.couverture, famille, phrases: [...phrases, `CG-125 : ${pourquoi} : ${MOT_FAMILLE[famille]}, une disposition libre qui se lit`, ...r.phrases] };
    }
  }
  phrases.push(`CG-125 : aucune disposition libre ne se lit${prises.size ? ` (déjà prises : ${[...prises].map((f) => MOT_FAMILLE[f]).join(", ")})` : ""} : la couverture garde ${f0 ? MOT_FAMILLE[f0] : "sa forme"}, à reprendre par l'atelier`);
  return { couverture: lis.couverture, phrases, famille: f0 };
}
