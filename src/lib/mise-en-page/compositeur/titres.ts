/**
 * DES TITRES VRAIS (03/12, lot 2 de « magazine de A à Z », CG-49 à CG-52), sous le réglage `titresVrais` de `ReglagesV2`, allumé NULLE
 * PART (seul `scripts/magazine-a-z.ts` le joue). Constat du 03/12 sur un voyage réel : un nom brut de point d'intérêt imprimé tel quel
 * (lu sur un azulejo, la photo ne montre pas le lieu), un nom de panneau posé deux doubles avant la photo du panneau, des noms de chapitre
 * d'AMBIANCE inventés par la lecture du voyage (M-39 l'interdit : « si on ne sait pas, on ne met rien par défaut »).
 *
 * - CG-49 : un titre est un lieu NOMMÉ que la double MONTRE : le nom lu sur une de ses photos (un panneau gagne), sinon la ville du GPS de
 *   ses photos ; il se pose sur la double qui porte la photo, jamais ailleurs.
 * - CG-50 : un nom de point d'intérêt se nettoie (particules en bas de casse) ; s'il commence par un ÉLÉMENT (cascade, église, plage,
 *   pic…), il ne passe que si la photo le montre (motif ou sujet lu) ; sinon on garde la ville. Un nom de rue (panneau) passe.
 * - CG-51 : jamais un titre d'ambiance : un chapitre sans lieu sûr prend la ville de la photo d'ouverture, sinon rien (M-39) ; ce que
 *   l'atelier a saisi prime toujours.
 * - CG-52 (OUV-N01) : une double pleine (une photo sur les deux pages) dont le lieu a deux mots et dont le ciel est calme des deux côtés
 *   porte le nom en très grand, coupé de part et d'autre du pli (gabarit SG-12), un surtitre minuscule au-dessus.
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { cadresDe, type Magazine, type Planche } from "../magazine";
import type { Ph } from "./selection";
import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";

const sansAccents = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** CG-50 : les éléments qu'un nom de lieu annonce par son premier mot, et ce que la lecture doit voir pour qu'il passe (motif ou sujet). */
const ELEMENTS: readonly { mots: readonly string[]; nom: string; vu: readonly string[] }[] = [
  { mots: ["cascata", "cascade", "cachoeira", "salto", "cascada", "chute", "waterfall", "falls"], nom: "la cascade", vu: ["cascade", "chute", "waterfall"] },
  { mots: ["igreja", "eglise", "capela", "chapelle", "se", "catedral", "cathedrale", "iglesia", "chiesa", "church", "basilica", "basilique"], nom: "l'église", vu: ["eglise", "chapelle", "cathedrale", "basilique", "church"] },
  { mots: ["praia", "plage", "playa", "spiaggia", "beach"], nom: "la plage", vu: ["plage", "beach", "sable"] },
  { mots: ["pico", "pic", "monte", "mont", "cima", "pizzo", "peak", "sommet"], nom: "le sommet", vu: ["sommet", "pic", "montagne", "cime", "crete"] },
  { mots: ["miradouro", "miradouros", "belvedere", "mirador", "viewpoint"], nom: "le belvédère", vu: ["belvedere", "point de vue", "panorama"] },
  { mots: ["lagoa", "lago", "lac", "lake"], nom: "le lac", vu: ["lac", "lagune", "lake"] },
  { mots: ["farol", "phare", "faro", "lighthouse"], nom: "le phare", vu: ["phare", "lighthouse"] },
  { mots: ["museu", "musee", "museo", "museum"], nom: "le musée", vu: ["musee", "museum", "salle", "oeuvre"] },
  { mots: ["jardim", "jardin", "jardines", "giardino", "garden"], nom: "le jardin", vu: ["jardin", "garden", "parc", "fleur"] },
  { mots: ["levada"], nom: "la levada", vu: ["levada", "canal", "sentier"] },
];
/** Un nom de RUE ou de chemin (un panneau de rue) dit où la photo est prise : il passe tel quel (nettoyé). */
const RUES = new Set(["vereda", "rua", "caminho", "travessa", "largo", "avenida", "estrada", "beco", "rue", "chemin", "avenue", "calle", "via", "street", "road"]);
const PARTICULES = new Set(["em", "da", "do", "de", "dos", "das", "e", "di", "del", "della", "la", "le", "les", "du", "des", "of", "the", "et", "y"]);

/** CG-50 : les particules en bas de casse (sauf le premier mot), les espaces réduits. « Cascata Em S. Vicente » → « Cascata em S. Vicente ». */
export function casseDeLieu(nom: string): string {
  return nom.replace(/\s+/g, " ").trim().split(" ").map((m, i) => (i > 0 && PARTICULES.has(sansAccents(m)) ? m.toLowerCase() : m)).join(" ");
}

export type NomDeLieu = { nom: string | null; raison: string };
/**
 * CG-50 : un nom de lieu lu, rendu propre, ou refusé. Un nom qui commence par un élément (cascade, église…) ne passe que si la lecture voit
 * cet élément sur la photo (motif, sujet) ; un nom de rue passe (panneau) ; un autre nom passe nettoyé.
 */
export function nomDeLieuPropre(lu: string | null | undefined, ia: { motif?: string | null; sujet?: string | null } | null | undefined): NomDeLieu {
  const n = typeof lu === "string" ? lu.replace(/\s+/g, " ").trim() : "";
  if (!n) return { nom: null, raison: "aucun nom lu" };
  const premier = sansAccents(n.split(" ")[0]).replace(/[^a-z]/g, "");
  const propre = casseDeLieu(n);
  if (RUES.has(premier)) return { nom: propre, raison: `« ${propre} » : un nom de rue ou de chemin lu sur un panneau, il dit où la photo est prise` };
  const el = ELEMENTS.find((e) => e.mots.includes(premier));
  if (!el) return { nom: propre, raison: `« ${propre} » : un nom de lieu lu${propre !== n ? ` (nettoyé de « ${n} »)` : ""}` };
  const vu = sansAccents(`${ia?.motif ?? ""} ${ia?.sujet ?? ""}`);
  if (el.vu.some((v) => vu.includes(v))) return { nom: propre, raison: `« ${propre} » : la photo montre ${el.nom} (lecture « ${ia?.motif ?? ia?.sujet} »)${propre !== n ? `, nettoyé de « ${n} »` : ""}` };
  return { nom: null, raison: `« ${n} » refusé : le nom annonce ${el.nom}, la photo ne la montre pas (lecture « ${ia?.motif ?? ia?.sujet ?? "inconnue"} »)` };
}

/**
 * CG-49, CG-51 : le titre d'une ouverture : ce que l'atelier a saisi (chapitre renommé, étape de la fiche) ; sinon le nom lu sur la photo
 * d'ouverture (CG-50) ; sinon la ville du GPS de la photo (hors ville de trajet) ; sinon RIEN (M-39). Le nom lu ailleurs dans le chapitre
 * ne va pas sur l'ouverture : il ira sur la double qui porte sa photo.
 */
export function titreDOuverture(o: Ph, saisi: string | null, ville: string | null): { titre: string; raison: string } {
  if (saisi) return { titre: saisi, raison: `« ${saisi} » : saisi par l'atelier, il prime` };
  const lu = nomDeLieuPropre(o.lieuSur, o.v2?.ia);
  if (lu.nom) return { titre: lu.nom, raison: `${lu.raison} ; la photo d'ouverture le porte (CG-49)` };
  if (ville) return { titre: ville, raison: `« ${ville} » : la ville du GPS de la photo d'ouverture${o.lieuSur ? ` (${lu.raison})` : ""} (CG-49)` };
  return { titre: "", raison: `aucun lieu sûr sur la photo d'ouverture${o.lieuSur ? ` (${lu.raison})` : ""} : pas de titre par défaut, ni date ni thème inventé (M-39, CG-51)` };
}

/* ─────────────────────────── CG-52 (OUV-N01) : le nom coupé par le pli ─────────────────────────── */

export const GABARIT_NOM_AU_PLI = "SG-12";

/** CG-52 : une planche dont une SEULE photo couvre les deux pages (90 % de chacune au moins) : son id, sinon null. */
export function photoPleineDouble(pl: Planche): string | null {
  const d = pl.mode === "double" ? pl.double : null;
  if (!d) return null;
  const ids = d.photos.map((a) => a.photoId).filter((x): x is string => !!x);
  if (ids.length !== 1) return null;
  const c = cadresDe(d, "double").find((x) => x.role === "photo");
  if (!c) return null;
  const part = (x0: number) => (Math.max(0, Math.min(c.x + c.l, x0 + 210) - Math.max(c.x, x0)) * Math.max(0, Math.min(c.y + c.h, 297) - Math.max(c.y, 0))) / (210 * 297);
  return part(0) >= 0.9 && part(210) >= 0.9 ? ids[0] : null;
}

/** CG-52 : le ciel est-il calme sur les deux pages : les cinq rangs du haut de la carte de chaleur, moitié gauche puis moitié droite. */
export function cielCalmeDesDeuxCotes(chaleur: string | null | undefined): boolean {
  if (!chaleur || chaleur.length !== 256) return false;
  const moitie = (c0: number) => { let s = 0; for (let r = 0; r < 5; r++) for (let c = c0; c < c0 + 8; c++) s += Number(chaleur[r * 16 + c]); return s / 40; };
  return moitie(0) <= REGLAGES_MAGAZINE_AZ.COUV_CHALEUR_CALME_MAX && moitie(8) <= REGLAGES_MAGAZINE_AZ.COUV_CHALEUR_CALME_MAX;
}

/**
 * CG-52 : pose le nom coupé par le pli sur chaque double pleine qui le permet : un lieu de DEUX mots (CG-50 passé, ou la ville), un ciel
 * calme des deux côtés. Rend les planches (copie de celles qui changent) et une phrase par double. Le recadrage de la photo est gardé.
 */
/** `seules` (03/12 soir, réglage `gestesForts`, CG-67) : les seules photos qui portent le nom au pli (les ouvertures voulues par la trame) ;
 *  une double pleine du corps reste une photo pleine, sans titre (un geste fort par chapitre). Absent = toute double pleine, comme avant. */
export function nomsAuPli(m: Magazine, lieuDe: (photoId: string) => { nom: string | null; chaleur: string | null; surtitre: string | null }, seules?: ReadonlySet<string>): { planches: Planche[]; phrases: { planche: number; phrase: string }[] } {
  const planches = [...m.planches];
  const phrases: { planche: number; phrase: string }[] = [];
  for (let i = 1; i < m.planches.length - 1; i++) {
    const pl = m.planches[i];
    const id = photoPleineDouble(pl);
    if (!id || !pl.double || (seules && !seules.has(id))) continue;
    const l = lieuDe(id);
    const mots = (l.nom ?? "").split(" ").filter(Boolean);
    if (mots.length !== 2) { if (l.nom) phrases.push({ planche: i, phrase: `CG-52 : « ${l.nom} » n'a pas deux mots : pas de nom coupé par le pli` }); continue; }
    if (!cielCalmeDesDeuxCotes(l.chaleur)) { phrases.push({ planche: i, phrase: `CG-52 : « ${l.nom} » : le ciel n'est pas calme des deux côtés du pli, le nom n'y est pas posé` }); continue; }
    planches[i] = { ...pl, double: { templateId: GABARIT_NOM_AU_PLI, photos: [pl.double.photos.find((a) => a.photoId === id)!], textes: [
      { contenu: l.surtitre ?? "", taille: 9, gras: false }, { contenu: mots[0], taille: 200, gras: true }, { contenu: mots[1], taille: 200, gras: true },
    ] } };
    phrases.push({ planche: i, phrase: `CG-52 : « ${mots[0]} | ${mots[1]} » en très grand de part et d'autre du pli, sur le ciel calme des deux pages${l.surtitre ? `, surtitre « ${l.surtitre} »` : ""} (OUV-N01)` });
  }
  return { planches, phrases };
}
