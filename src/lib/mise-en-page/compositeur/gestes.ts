/**
 * LES GESTES FORTS (03/12 soir, v3 lot C du « magazine de A à Z », CG-67 à CG-70), sous le réglage `gestesForts` de `ReglagesV2`, allumé
 * NULLE PART (seul `scripts/magazine-a-z.ts --v3` le joue). Source : Mathias sur la v2, « pas de prise de risque […] pas de photos bien
 * mises en avant », et ses deux doubles de Madère (« Porto Moniz » : le nom coupé par le pli sur une photo qui traverse ; « Monte Palace » :
 * deux pleines pages et un petit tirage sur le ciel), lues en règles GÉNÉRALES (M-01).
 *
 * - CG-67 : au plus `GESTES_PAR_CHAPITRE` geste fort par chapitre, et seulement à son temps fort : son OUVERTURE (DA-1).
 * - CG-68 (OUV-N01) : l'ouverture TRAVERSE la double (SG-12, le nom coupé par le pli, CG-52) quand sa photo est couchée
 *   (`OUV_PLI_RAPPORT_MIN`), tient la double (`OUV_PLI_DPI_MIN`), a un ciel calme des deux côtés du pli, et que le titre a deux mots.
 * - CG-69 (OUV-N02) : sinon, l'ouverture devient « deux pleines et un tirage » (SG-13) quand son chapitre a une photo en hauteur au haut
 *   calme (`INCRUSTATION_CHALEUR_MAX`) pour la page droite et une autre pour le tirage, en lui laissant `INCRUSTATION_SUITE_MIN` photos.
 * - CG-70 : un titre posé sur une photo où l'on voit quelqu'un passerait mieux DERRIÈRE le sujet ; le détourage ne se calcule que dans le
 *   navigateur (MediaPipe, `[id]/detourageClient.ts`) : la double le dit (« à détourer dans l'éditeur ») et le titre reste devant.
 * Chaque geste porte sa phrase « pourquoi ».
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";
import { ZONE_AIR_PERDUE_MAX } from "./controle";
import { FOND_PERDU, PAGE_H, PAGE_L } from "../geometrie";
import { cielCalmeDesDeuxCotes, GABARIT_NOM_AU_PLI } from "./titres";
import { cadresDe, templateParId, type Disposition, type Magazine, type Planche } from "../magazine";
import type { PoliceTexte } from "../formeTexte";
import { PT_PAR_MM } from "../geometrie";
import { mesureDuTexte } from "../couverture";
import { largeurEmPolice, type StyleMagazine } from "../style";

const R = REGLAGES_MAGAZINE_AZ;

export const GABARIT_DEUX_PLEINES_TIRAGE = "SG-13";

/** Ce qu'un geste lit d'une photo. `dpiDouble` / `dpiPleine` : sa définition posée sur la double, sur une pleine page ; `pliLibre` :
 *  aucun visage ni silhouette dans la bande du pli (`pliLibre`, plus bas), et pas de personnes comptées sans boîte. */
export type PhotoGeste = { id: string; nom: string; l: number; h: number; s: number; nbPers: number; chaleur: string | null; dpiDouble: number; dpiPleine: number; pliLibre: boolean; /** la zone importante [x, y, l, h] en fractions, ou null */ zone: readonly [number, number, number, number] | null };

/** CG-68 (DA-3 : jamais une personne sur le pli) : la bande du milieu de la photo, en fraction de sa largeur, où aucun visage ni corps
 *  ne doit tomber quand elle traverse la double (son recadrage sur 426 × 303 mm ne bouge presque pas le milieu d'un 4:3). */
export const BANDE_DU_PLI = { de: 0.44, a: 0.56 } as const;
export function pliLibre(boites: readonly (readonly [number, number, number, number])[], nbPers: number): boolean {
  if (nbPers > 0 && !boites.length) return false;
  return !boites.some(([x, , l]) => x < BANDE_DU_PLI.a && x + l > BANDE_DU_PLI.de);
}

export type GesteOuverture =
  /** `photo` : celle qui traverse ; une autre que l'ouverture = elle prend sa place, l'ouverture d'avant rejoint le chapitre */
  | { sorte: "pli"; photo: string; phrase: string }
  | { sorte: "incrustation"; droite: string; tirage: string; phrase: string }
  | { sorte: null; phrase: string };

/** CG-69 : la bande du haut (cinq rangs de seize) de la carte de chaleur, en moyenne (0 à 9) ; null sans carte. */
export function chaleurDuHaut(chaleur: string | null | undefined): number | null {
  if (!chaleur || chaleur.length !== 256) return null;
  let s = 0;
  for (let i = 0; i < 80; i++) s += Number(chaleur[i]);
  return s / 80;
}

const virgule = (x: number, d = 2) => x.toFixed(d).replace(".", ",");
const parNote = (a: PhotoGeste, b: PhotoGeste) => b.s - a.s || (a.id < b.id ? -1 : 1);

/** CG-69 : la moyenne de la carte de chaleur sur les rangs [r0, r1[ (0 à 16) ; null sans carte. */
export function chaleurDesRangs(chaleur: string | null | undefined, r0: number, r1: number): number | null {
  if (!chaleur || chaleur.length !== 256) return null;
  let s = 0;
  for (let i = r0 * 16; i < r1 * 16; i++) s += Number(chaleur[i]);
  return s / ((r1 - r0) * 16);
}
/** CG-69 : où SG-13 pose ses textes et son tirage, en fractions de la PAGE (la photo pleine page en suit à peu près le cadre) : le nom à
 *  mi-hauteur de la gauche (rangs 7 à 9 de la carte), le tirage dans le haut de la droite. */
export const SG13_BANDE_TITRE = { r0: 7, r1: 10 } as const;
export const SG13_TIRAGE: readonly [number, number, number, number] = [0.33, 0.03, 0.33, 0.31];
const seCroisent = (a: readonly [number, number, number, number], b: readonly [number, number, number, number]) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

/** CG-68 : ce qui manque à une photo pour traverser la double (vide = elle le peut). */
export function manquesAuPli(x: PhotoGeste): string[] {
  const rapport = x.l / Math.max(1, x.h);
  const m: string[] = [];
  if (rapport < R.OUV_PLI_RAPPORT_MIN) m.push(`pas assez couchée (${virgule(rapport)} pour ${virgule(R.OUV_PLI_RAPPORT_MIN, 1)})`);
  if (x.dpiDouble < R.OUV_PLI_DPI_MIN) m.push(`${Math.round(x.dpiDouble)} dpi sur la double (${R.OUV_PLI_DPI_MIN} au moins)`);
  if (!cielCalmeDesDeuxCotes(x.chaleur)) m.push("ciel pas calme des deux côtés du pli");
  if (!x.pliLibre) m.push("une personne tomberait dans le pli");
  return m;
}

/**
 * CG-67 à CG-69 : le geste fort de l'ouverture `o` d'un chapitre, titré `titre`, dont la suite (ses autres photos, dans l'ordre) est
 * `suite` ; `precedent` : le geste de l'ouverture d'avant (CG-67 : jamais le même deux ouvertures de suite, sinon le geste devient une
 * formule). OUV-N01 d'abord : l'ouverture, sinon une photo de la PREMIÈRE MOITIÉ du chapitre (DA-20 : l'ouverture vient de ses premiers
 * moments), qui traverse ; puis OUV-N02. Rend le geste et sa phrase ; aucun geste quand aucune règle ne tient (la phrase dit pourquoi).
 */
/** CG-122 (04/12, réglage `formeAvantFond`) : la part de la zone importante qu'une photo perd en PLEINE PAGE (rognée au rapport de la page,
 *  centrée sur sa zone) ; 0 sans zone. */
export function zonePerdueEnPleine(x: Pick<PhotoGeste, "l" | "h" | "zone">): number {
  if (!x.zone) return 0;
  const [, , zl, zh] = x.zone;
  const A = (PAGE_L + 2 * FOND_PERDU) / (PAGE_H + 2 * FOND_PERDU), a = x.l / Math.max(1, x.h);
  if (a > A) { const w = A / a; return zl > 0 ? Math.max(0, zl - w) / zl : 0; }
  const hf = a / A;
  return zh > 0 ? Math.max(0, zh - hf) / zh : 0;
}
/** CG-116, CG-122 (04/12) : une photo TIENT-ELLE la pleine page ? Sa zone importante y reste (`ZONE_AIR_PERDUE_MAX`) et, sous `coupesSures`,
 *  chaque boîte « principal » lue y reste visible à `COUPE_GARDER_PRINCIPAL` (une boîte de toute la largeur ne tient pas dans une page plus
 *  étroite que la photo). */
export function tientLaPleine(x: Pick<PhotoGeste, "l" | "h" | "zone">, principal: readonly (readonly [number, number, number, number])[] = []): boolean {
  if (zonePerdueEnPleine(x) > ZONE_AIR_PERDUE_MAX + 1e-9) return false;
  const A = (PAGE_L + 2 * FOND_PERDU) / (PAGE_H + 2 * FOND_PERDU), a = x.l / Math.max(1, x.h);
  const w = a > A ? A / a : 1, hf = a > A ? 1 : a / A;
  return principal.every(([, , bl, bh]) => Math.min(1, w / Math.max(1e-9, bl)) * Math.min(1, hf / Math.max(1e-9, bh)) >= R.COUPE_GARDER_PRINCIPAL - 1e-9);
}
/** `zoneEntiere` (CG-122, sous `formeAvantFond`) : les deux pleines pages de CG-69 tiennent leur zone importante (`ZONE_AIR_PERDUE_MAX`) ;
 *  sinon l'ouverture reste classique (une photo couchée en pleine page perdait un tiers de son sujet : faute M-29). */
export function gesteDOuverture(o: PhotoGeste, titre: string, suite: readonly PhotoGeste[], precedent: "pli" | "incrustation" | null = null, zoneEntiere = false): GesteOuverture {
  const mots = titre.trim().split(/\s+/).filter(Boolean);
  const raisons: string[] = [];
  if (precedent === "pli") raisons.push("l'ouverture d'avant traversait déjà la double");
  else if (mots.length !== 2) raisons.push(titre ? `« ${titre} » n'a pas deux mots pour le pli` : "pas de titre pour le pli");
  else {
    const debut = suite.slice(0, Math.ceil(suite.length / 2));
    const pli = [o, ...[...debut].sort(parNote)].find((x) => !manquesAuPli(x).length);
    if (pli) {
      const r = pli.l / Math.max(1, pli.h);
      return { sorte: "pli", photo: pli.id, phrase: `CG-68 (OUV-N01) : ${pli.nom} traverse la double et « ${mots[0]} | ${mots[1]} » se coupe au pli : couchée (${virgule(r)}), elle tient la double à ${Math.round(pli.dpiDouble)} dpi et son ciel est calme des deux côtés${pli.id !== o.id ? ` ; elle prend la place de ${o.nom} (en hauteur), venue comme elle des premiers moments du chapitre` : ""} ; c'est le temps fort du chapitre, on le pose en grand` };
    }
    raisons.push(`aucune photo du début du chapitre ne traverse (${o.nom} : ${manquesAuPli(o).join(", ")})`);
  }
  /* CG-69 : deux pleines et un tirage */
  if (precedent === "incrustation") return { sorte: null, phrase: `CG-67 : ouverture classique (${o.nom}) : ${raisons.join(" ; ")} ; l'ouverture d'avant était déjà en deux pleines et un tirage` };
  if (suite.length < R.INCRUSTATION_SUITE_MIN + 2) {
    return { sorte: null, phrase: `CG-67 : ouverture classique (${o.nom}) : ${raisons.join(" ; ")} ; pas de tirage, le chapitre n'a que ${suite.length} autre(s) photo(s) (il en faut ${R.INCRUSTATION_SUITE_MIN + 2})` };
  }
  if (zoneEntiere && zonePerdueEnPleine(o) > ZONE_AIR_PERDUE_MAX + 1e-9) return { sorte: null, phrase: `CG-67 : ouverture classique (${o.nom}) : ${raisons.join(" ; ")} ; pas de deux pleines pages, ${o.nom} y perdrait ${Math.round(zonePerdueEnPleine(o) * 100)} % de sa zone importante (CG-122)` };
  const bandeTitre = chaleurDesRangs(o.chaleur, SG13_BANDE_TITRE.r0, SG13_BANDE_TITRE.r1) ?? 9;
  if (bandeTitre > R.COUV_CHALEUR_CALME_MAX) return { sorte: null, phrase: `CG-67 : ouverture classique (${o.nom}) : ${raisons.join(" ; ")} ; pas de tirage, le nom n'aurait pas de bande calme à mi-hauteur de ${o.nom} (chaleur ${virgule(bandeTitre, 1)} pour ${virgule(R.COUV_CHALEUR_CALME_MAX, 1)} au plus)` };
  const droite = suite.filter((x) => x.h > x.l && (!zoneEntiere || zonePerdueEnPleine(x) <= ZONE_AIR_PERDUE_MAX + 1e-9) && x.dpiPleine >= R.OUV_PLI_DPI_MIN && (chaleurDuHaut(x.chaleur) ?? 9) <= R.INCRUSTATION_CHALEUR_MAX && !(x.zone && seCroisent(x.zone, SG13_TIRAGE))).sort(parNote)[0];
  if (!droite) return { sorte: null, phrase: `CG-67 : ouverture classique (${o.nom}) : ${raisons.join(" ; ")} ; pas de tirage, aucune photo en hauteur du chapitre n'a le haut calme (chaleur ${virgule(R.INCRUSTATION_CHALEUR_MAX, 1)} au plus) hors de sa zone importante` };
  /* le tirage : un détail sans personne (une personne dans 65 mm est une vignette, M-08), en hauteur d'abord comme son cadre */
  const tirage = suite.filter((x) => x.id !== droite.id && x.nbPers === 0).sort((a, b) => Number(b.h >= b.l) - Number(a.h >= a.l) || parNote(a, b))[0];
  if (!tirage) return { sorte: null, phrase: `CG-67 : ouverture classique (${o.nom}) : ${raisons.join(" ; ")} ; pas de tirage, aucune autre photo du chapitre sans personne` };
  return {
    sorte: "incrustation", droite: droite.id, tirage: tirage.id,
    phrase: `CG-69 (OUV-N02) : l'ouverture en deux pleines pages (${o.nom}, ${droite.nom}) et un petit tirage bordé de blanc (${tirage.nom}) sur le haut calme de la droite (chaleur ${virgule(chaleurDuHaut(droite.chaleur) ?? 0, 1)}) : ${raisons.join(" ; ")} ; alors le temps fort du chapitre s'ouvre sur deux grandes photos et un détail${o.nbPers > 0 ? " ; CG-70 : on y voit quelqu'un, le titre passerait mieux derrière lui : à détourer dans l'éditeur, il reste devant" : ""}`,
  };
}

/** CG-67 : le budget : un chapitre a au plus `GESTES_PAR_CHAPITRE` geste fort ; rend vrai si celui-ci entre encore. */
export function gesteDansLeBudget(dejaDansLeChapitre: number): boolean {
  return dejaDansLeChapitre < R.GESTES_PAR_CHAPITRE;
}

/**
 * CG-68, CG-69 (sous `couverturesV3`) : les GÉANTS des gestes forts (SG-12, SG-13) prennent la police du mot-titre de la couverture
 * (la capitale display des doubles de Mathias). Rend les planches (copie de celles qui changent) ; les autres restent les mêmes objets.
 */
export function policeDesGestes(m: Magazine, police: PoliceTexte): Planche[] {
  return m.planches.map((pl) => {
    const d = pl.mode === "double" ? pl.double : null;
    if (!d || (d.templateId !== GABARIT_NOM_AU_PLI && d.templateId !== GABARIT_DEUX_PLEINES_TIRAGE)) return pl;
    const k = new Set((templateParId(d.templateId)?.cadres ?? []).filter((c) => c.role !== "photo").flatMap((c, i) => (c.geant ? [i] : [])));
    return { ...pl, double: { ...d, textes: d.textes.map((t, i) => (k.has(i) && t.contenu.trim() ? { ...t, police: { ...police } } : t)) } };
  });
}

/**
 * CG-129 (04/12, réglage `unePoliceDeChapitre`) : UNE POLICE DE CHAPITRE. Les titres de chapitre (les géants des gestes et le titre de
 * chaque ouverture, `ouvertures` : les indices des planches d'idée « ouverture ») portent la même police et la même graisse.
 * - au moins un geste porte la police des gestes (`policeGeste`, celle du mot-titre de la couverture) : elle va à TOUS les titres
 *   d'ouverture, s'ils y tiennent sur leur cadre au corps d'un titre de chapitre (`TITRE_CHAPITRE_CORPS_MIN`, CG-111 les relève après) ;
 * - sinon (aucun geste, ou un titre qui n'y tiendrait pas) : la police de titre de la PAIRE partout, gestes compris (la police posée en
 *   plus est retirée).
 * Pourquoi : la double 8 de Martinique était une ouverture en geste (SG-13) dont la pose avait remis le titre dans un cadre ajouté, hors des
 * cadres géants (pas de place calme sur la photo, CG-14) ; `policeDesGestes` ne lit que les cadres géants : ce titre gardait la paire.
 * Rend les planches (copie de celles qui changent) et la phrase.
 */
export function unePoliceDeChapitre(m: Magazine, ouvertures: ReadonlySet<number>, policeGeste: PoliceTexte | null, style: StyleMagazine | null): { planches: Planche[]; phrase: string } {
  type Lieu = { i: number; cote: "double" | "gauche" | "droite"; k: number; contenu: string; taille: number; l: number; police?: PoliceTexte };
  const titres: Lieu[] = [];
  const estGeste = (d: Disposition | null | undefined) => !!d && (d.templateId === GABARIT_NOM_AU_PLI || d.templateId === GABARIT_DEUX_PLEINES_TIRAGE);
  m.planches.forEach((pl, i) => {
    const parts = pl.mode === "double" ? [["double", pl.double] as const] : [["gauche", pl.gauche] as const, ["droite", pl.droite] as const];
    for (const [cote, d] of parts) {
      if (!d || !(ouvertures.has(i) || estGeste(d))) continue;
      const cadres = cadresDe(d, cote === "double" ? "double" : cote).filter((c) => c.role !== "photo");
      cadres.forEach((c, k) => {
        const t = d.textes[k];
        if (c.role === "titre" && t?.contenu.trim()) titres.push({ i, cote, k, contenu: t.contenu, taille: t.taille, l: c.l, ...(t.police ? { police: t.police } : {}) });
      });
    }
  });
  if (!titres.length) return { planches: m.planches, phrase: "CG-129 : aucun titre de chapitre posé" };
  const gestes = policeGeste ? titres.filter((t) => t.police && t.police.id === policeGeste.id && t.police.graisse === policeGeste.graisse) : [];
  let police: PoliceTexte | null = null;
  let phrase: string;
  if (policeGeste && gestes.length) {
    const mes = mesureDuTexte(style, { police: { ...policeGeste } }) ?? ((l: string) => largeurEmPolice(policeGeste.id, policeGeste.graisse, l) ?? [...l].length * 0.6);
    const corpsDe = (t: Lieu) => Math.max(t.taille, R.TITRE_CHAPITRE_CORPS_MIN);
    const deborde = titres.filter((t) => !gestes.includes(t) && Math.max(...t.contenu.split("\n").map(mes)) * corpsDe(t) / PT_PAR_MM > t.l + 1e-9);
    if (!deborde.length) {
      police = policeGeste;
      phrase = `CG-129 : ${gestes.length} ouverture(s) en geste fort portent ${policeGeste.id} ${policeGeste.graisse} : la même capitale pour les ${titres.length} titres de chapitre (${titres.map((t) => `« ${t.contenu} »`).join(", ")}), une seule police et une seule graisse dans le magazine`;
    } else phrase = `CG-129 : ${deborde.map((t) => `« ${t.contenu} »`).join(", ")} ne tiendrai${deborde.length > 1 ? "ent" : "t"} pas dans ${deborde.length > 1 ? "leur" : "son"} cadre en ${policeGeste.id} à ${R.TITRE_CHAPITRE_CORPS_MIN} pt : la police de titre de la paire pour les ${titres.length} titres de chapitre, gestes compris`;
  } else phrase = `CG-129 : aucun titre de chapitre ne porte la police des gestes : la police de titre de la paire pour les ${titres.length} titres de chapitre`;
  const changes = new Map<number, Planche>();
  for (const t of titres) {
    const meme = police ? !!t.police && t.police.id === police.id && t.police.graisse === police.graisse : !t.police;
    if (meme) continue;
    const pl = changes.get(t.i) ?? m.planches[t.i];
    const d = pl[t.cote]!;
    const textes = d.textes.map((x, k) => {
      if (k !== t.k) return x;
      if (police) return { ...x, police: { id: police.id, graisse: police.graisse } };
      const { police: _p, ...reste } = x;
      void _p;
      return reste;
    });
    changes.set(t.i, { ...pl, [t.cote]: { ...d, textes } });
  }
  return { planches: changes.size ? m.planches.map((pl, i) => changes.get(i) ?? pl) : m.planches, phrase };
}
