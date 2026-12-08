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
import { estNature, jourFr, type PhotoRecit } from "./recit";
import { RAYON_PRECIS_M } from "../lieux";
import type { IAPhoto, PhotoCompo } from "./types";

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

/* ─────────────────────────── des titres justes (03/12 nuit, refonte lot B, CG-88 à CG-93, réglage `titresJustes`) ─────────────────────────── */


export type TitreDeLieux = { texte: string | null; ville: string | null; raison: string; refuse?: { texte: string; raison: string } };
const motsDe = (s: string): number => s.split(/\s+/).filter(Boolean).length;

/**
 * CG-88 (TI-03) et CG-89 (TI-06) : le titre de LIEU d'une double qui couvre une ou plusieurs communes. Un lieu qui porte au moins
 * `TITRE_PART_LIEU` des photos donne son nom seul, sauf s'il ne s'appuie que sur la commune et que ses photos montrent la nature (forêt,
 * sentier, montagne, cascade, côte sauvage : le type d'endroit lu, sinon la grammaire du motif) ; deux lieux du même jour, dans l'ordre,
 * aux noms courts (`TITRE_MOTS_MAX` mots) et sûrs : « De A à B » ; sinon rien (la date décidera). `ville` : le lieu majoritaire, même refusé.
 */
export function titreDeLieux(ps: readonly PhotoRecit[]): TitreDeLieux {
  const v = ps.filter((p) => p.ville);
  if (!v.length) return { texte: null, ville: null, raison: "aucune photo n'a de lieu (pas de GPS)" };
  const n = new Map<string, PhotoRecit[]>();
  for (const p of [...v].sort((a, b) => ((a.date ?? "") < (b.date ?? "") ? -1 : 1))) n.set(p.ville!, [...(n.get(p.ville!) ?? []), p]);
  const nature = (l: readonly PhotoRecit[]) => l.filter((p) => estNature(p) === true).length * 2 > l.length;
  const tri = [...n].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
  const [ville, de] = tri[0];
  const part = de.length / ps.length;
  if (part >= REGLAGES_MAGAZINE_AZ.TITRE_PART_LIEU) {
    if (nature(de)) return { texte: null, ville, raison: `« ${ville} » est la commune et ses photos montrent la nature (${de.map((p) => p.typeEndroit ?? p.motif ?? "?").join(", ")}) : jamais son nom en titre (TI-03)`, refuse: { texte: ville, raison: "commune : la photo n'est pas la ville (TI-03)" } };
    return { texte: ville, ville, raison: `« ${ville} » porte ${Math.round(100 * part)} % des photos de la double (TI-06)` };
  }
  if (n.size === 2) {
    const [[a, la], [b, lb]] = [...n];
    const memeJour = [...la, ...lb].every((p) => p.date?.slice(0, 10) === la[0].date?.slice(0, 10));
    const courts = motsDe(a) <= REGLAGES_MAGAZINE_AZ.TITRE_MOTS_MAX && motsDe(b) <= REGLAGES_MAGAZINE_AZ.TITRE_MOTS_MAX;
    if (memeJour && courts && !nature(la) && !nature(lb)) return { texte: `De ${a} à ${b}`, ville, raison: `deux lieux le même jour, dans l'ordre du temps : « De ${a} à ${b} » (TI-06)` };
    return { texte: null, ville, raison: `deux lieux (${a}, ${b}) ${!memeJour ? "sur deux jours" : !courts ? "aux noms trop longs" : "dont l'un est la nature"} : la date plutôt qu'un lieu au hasard (TI-06)` };
  }
  return { texte: null, ville, raison: `${n.size} lieux sur la double : la date seule (TI-06)` };
}

/** CG-90 (TI-05) : la clé de comparaison d'un titre (casse, accents, ponctuation ignorés). */
export const cleDeTitre = (s: string): string => sansAccents(s).replace(/[^a-z0-9]+/g, " ").trim();

/**
 * CG-91 (TI-01) : chaque titre de LIEU posé est contrôlé sur la photo VRAIMENT dessous (celle dont le cadre contient le centre du cadre de
 * texte, la plus haute des calques ; un titre sur le papier se lit sur les photos de sa page). Si cette photo n'est pas prise à ce lieu, le
 * titre devient le lieu de la photo dessous (s'il n'a pas déjà servi et n'est pas la nature), sinon son jour. `lieuDe` : ville, nom lu,
 * date, type et motif d'une photo ; `lieux` : les clés des noms de lieu connus (seuls ces textes sont contrôlés).
 */
export function titresSurLaPhoto(m: Magazine, lieuDe: (photoId: string) => PhotoRecit & { lu?: string | null } | null, lieux: ReadonlySet<string>, dejaPoses: ReadonlySet<string>): { planches: Planche[]; phrases: { planche: number; phrase: string }[]; faits: string[]; changes: { planche: number; avant: string; apres: string; sorte: "lieu" | "date" | "aucun"; raison: string }[] } {
  const planches = [...m.planches];
  const phrases: { planche: number; phrase: string }[] = [];
  /* les titres nouveaux sont des FAITS (la ville GPS ou la date de la photo dessous) : le contrôle D30 doit les connaître */
  const faits: string[] = [];
  const changes: { planche: number; avant: string; apres: string; sorte: "lieu" | "date" | "aucun"; raison: string }[] = [];
  const poses = new Set(dejaPoses);
  for (let i = 1; i < m.planches.length - 1; i++) {
    const pl = planches[i];
    for (const cible of ["double", "gauche", "droite"] as const) {
      const d = pl[cible];
      if (!d) continue;
      const cadres = cadresDe(d, cible);
      const photosC = cadres.filter((c) => c.role === "photo"), textesC = cadres.filter((c) => c.role !== "photo");
      let textes = d.textes;
      textesC.forEach((tc, k) => {
        const t = textes[k];
        const cle = t ? cleDeTitre(t.contenu) : "";
        if (!t || tc.role !== "titre" || !cle || !lieux.has(cle)) return;
        const cx = tc.x + tc.l / 2, cy = tc.y + tc.h / 2;
        const dessous = photosC.map((c, j) => ({ c, id: d.photos[j]?.photoId ?? null })).filter((x) => x.id && cx >= x.c.x && cx <= x.c.x + x.c.l && cy >= x.c.y && cy <= x.c.y + x.c.h).pop();
        const ids = dessous ? [dessous.id!] : d.photos.map((a) => a.photoId).filter((x): x is string => !!x);
        const vus = ids.map((id) => ({ id, l: lieuDe(id) })).filter((x) => x.l);
        const tient = (x: { l: (PhotoRecit & { lu?: string | null }) | null }) => !!x.l && ((!!x.l.ville && cleDeTitre(x.l.ville) === cle) || (!!x.l.lu && cleDeTitre(x.l.lu).includes(cle)));
        if (!vus.length || vus.every(tient)) return;
        const faux = vus.find((x) => !tient(x))!;
        const v = faux.l!.ville;
        const jour = faux.l!.date ? jourFr(faux.l!.date.slice(0, 10)) : "";
        /* jamais deux fois le même titre (CG-90) : un lieu ou un jour déjà posé ailleurs laisse la double sans titre */
        const nouveau = v && !poses.has(cleDeTitre(v)) && estNature(faux.l!) !== true ? v : jour && !poses.has(cleDeTitre(jour)) ? jour : "";
        poses.add(cleDeTitre(nouveau));
        if (nouveau) faits.push(nouveau);
        changes.push({ planche: i, avant: t.contenu, apres: nouveau, sorte: !nouveau ? "aucun" : nouveau === v ? "lieu" : "date", raison: `la photo sous le titre (${faux.l!.nom}) est prise ${v ? `à ${v}` : "ailleurs"} (CG-91, TI-01)` });
        textes = textes.map((x, j) => (j === k ? { ...x, contenu: nouveau } : x));
        phrases.push({ planche: i, phrase: `CG-91 : « ${t.contenu} » était posé sur ${faux.l!.nom}, prise ${v ? `à ${v}` : "ailleurs"} : ${nouveau ? `« ${nouveau} » à la place` : "le titre est retiré"} (TI-01)` });
      });
      if (textes !== d.textes) planches[i] = { ...planches[i], [cible]: { ...d, textes } };
    }
  }
  return { planches, phrases, faits, changes };
}

/* ─────────────────────────── le lieu par le GPS ET la vue (06/12, CG-140 à CG-142, réglage `lieuGpsEtVue`) ─────────────────────────── */

/** Ce que la règle lit d'une photo : le nom lu (regard fin), la lecture (type d'endroit, sujet, motif, lieu vu, textes et leur portée), le
 *  GPS et les lieux connus proches (Geoapify). Une `PhotoCompo` s'y range telle quelle. */
export type PhotoLieuVu = Pick<PhotoCompo, "gps" | "lieuxProches" | "ruesProches"> & {
  ia?: Partial<Pick<IAPhoto, "lieuLu" | "typeEndroit" | "sujet" | "motif" | "lieuVu" | "textesLieu">> | null;
};
/** Le lieu retenu d'une photo : un nom (le nom CONNU quand le GPS le prouve), ou null ; la raison et les règles qui ont joué. */
export type LieuRetenu = { nom: string | null; raison: string; regles: string[]; gps: boolean };

/** CG-140 : deux noms désignent-ils le même lieu ? Même clé (casse, accents, ponctuation ignorés), ou le plus court (deux mots au moins)
 *  contenu en mots entiers dans l'autre (« BMW Welt » et « BMW Welt Munich »). « Monte » seul ne vaut pas « Monte Palace ». */
export function memeLieu(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = cleDeTitre(a ?? ""), y = cleDeTitre(b ?? "");
  if (!x || !y) return false;
  if (x === y) return true;
  const [court, long] = x.length <= y.length ? [x, y] : [y, x];
  return court.split(" ").length >= 2 && ` ${long} `.includes(` ${court} `);
}

/** Les types d'endroit (lecture v7) qui montrent l'élément qu'un nom annonce (CG-50) : la même liste que la lecture, aucun type inventé. */
const TYPES_DE_L_ELEMENT: Readonly<Record<string, readonly string[]>> = {
  "la cascade": ["cascade"], "l'église": ["monument"], "la plage": ["plage", "piscine_naturelle"], "le sommet": ["montagne"],
  "le belvédère": ["belvedere"], "le lac": [], "le phare": ["monument"], "le musée": ["monument", "interieur"], "le jardin": ["jardin"], "la levada": ["sentier"],
};
/**
 * CG-140 : le type d'endroit que la photo MONTRE est-il celui que le nom annonce ? Vrai si le nom commence par un élément (cascade,
 * église, plage…) que la lecture voit (type d'endroit v7, motif ou sujet) ; faux s'il l'annonce et que rien ne le montre ; null si le nom
 * n'annonce aucun élément (« BMW Welt ») : le type ne peut alors ni prouver ni démentir.
 */
export function typeCompatible(nom: string, ia: PhotoLieuVu["ia"]): boolean | null {
  const premier = sansAccents(nom.trim().split(/\s+/)[0] ?? "").replace(/[^a-z]/g, "");
  const el = ELEMENTS.find((e) => e.mots.includes(premier));
  if (!el) return null;
  if (ia?.typeEndroit && (TYPES_DE_L_ELEMENT[el.nom] ?? []).includes(ia.typeEndroit)) return true;
  const vu = sansAccents(`${ia?.motif ?? ""} ${ia?.sujet ?? ""}`);
  return el.vu.some((v) => vu.includes(v));
}

/**
 * CG-142 : un texte LU nomme-t-il l'endroit où l'on est ? Jamais s'il est recopié d'une image (portée « represente » : un carreau, une
 * affiche, une carte) ou s'il nomme un ailleurs ; jamais s'il annonce un élément que la photo ne montre pas (le carreau « Cascata » d'une
 * photo d'azulejos). Même vrai, il n'est qu'UNE preuve : il ne fait un titre qu'avec le GPS (CG-140) ou la vue (CG-141).
 */
export function texteQuiNommeIci(lu: string | null | undefined, ia: PhotoLieuVu["ia"]): { ok: boolean; raison: string } {
  const n = typeof lu === "string" ? lu.replace(/\s+/g, " ").trim() : "";
  if (!n) return { ok: false, raison: "aucun texte lu" };
  const t = (ia?.textesLieu ?? []).find((x) => memeLieu(x.texte, n) || cleDeTitre(x.texte) === cleDeTitre(n));
  if (t && t.portee !== "ici") return { ok: false, raison: `« ${n} » est ${t.portee === "represente" ? "écrit sur ce que l'image représente (carreau, affiche, carte)" : "le nom d'un autre endroit"} : il ne dit pas où la photo est prise (CG-142)` };
  if (typeCompatible(n, ia) === false) return { ok: false, raison: `« ${n} » annonce un endroit que la photo ne montre pas (lecture « ${ia?.typeEndroit ?? ia?.motif ?? ia?.sujet ?? "inconnue"} ») : un mot lu seul (CG-142)` };
  return { ok: true, raison: `« ${n} » lu sur la photo${t ? ", portée « ici »" : ""}` };
}

/**
 * CG-140 (AVEC GPS) : un nom de lieu n'est retenu que si deux preuves s'accordent : un lieu CONNU à moins de `RAYON_PRECIS_M` du GPS
 * (Geoapify, `lieuxProches`) ET la vue : l'IA voit ce lieu parmi les candidats qu'on lui a donnés (`lieuVu`, preuve « vue » ou « les_deux »,
 * confiance ≥ `LIEU_VU_CONFIANCE_MIN`), ou le type d'endroit montré est celui que le nom connu annonce, ou un texte lu « ici » nomme ce même
 * lieu connu. Le nom retenu est celui du lieu connu. Sans lieux connus demandés : aucune seconde preuve, rien n'est retenu.
 */
export function lieuAvecGps(p: PhotoLieuVu): LieuRetenu {
  const ia = p.ia ?? null;
  const lu = ia?.lieuLu?.trim() || null;
  const proches = p.lieuxProches;
  if (!proches) return { nom: null, gps: true, regles: ["CG-140"], raison: `${lu ? `« ${lu} » lu, mais ` : ""}les lieux connus autour du GPS n'ont pas été demandés : aucune seconde preuve, pas de nom de lieu (CG-140)` };
  const texte = lu ? texteQuiNommeIci(lu, ia) : null;
  const v = ia?.lieuVu ?? null;
  const vuFiable = !!v && v.parmiCandidats && v.confiance >= REGLAGES_MAGAZINE_AZ.LIEU_VU_CONFIANCE_MIN;
  const ecartes: string[] = [];
  for (const c of proches.slice(0, REGLAGES_MAGAZINE_AZ.LIEUX_PROCHES_MAX)) {
    const type = typeCompatible(c, ia);
    if (type === false) { ecartes.push(`« ${c} » (la photo ne le montre pas)`); continue; }
    const vuIci = vuFiable && memeLieu(v!.nom, c);
    if (vuIci && v!.preuve !== "panneau") return { nom: c, gps: true, regles: ["CG-140"], raison: `« ${c} » : un lieu connu à moins de ${RAYON_PRECIS_M} m du GPS, et l'IA le voit (${v!.preuve === "les_deux" ? "vue et panneau" : "vue"}, confiance ${v!.confiance}) (CG-140)` };
    if (texte?.ok && memeLieu(lu, c)) return { nom: c, gps: true, regles: ["CG-140", "CG-142"], raison: `« ${c} » : un lieu connu à moins de ${RAYON_PRECIS_M} m du GPS, et ${texte.raison} (CG-140)` };
    if (vuIci) return { nom: c, gps: true, regles: ["CG-140"], raison: `« ${c} » : un lieu connu à moins de ${RAYON_PRECIS_M} m du GPS, et un panneau le nomme selon l'IA (confiance ${v!.confiance}) (CG-140)` };
    if (type === true) return { nom: c, gps: true, regles: ["CG-140"], raison: `« ${c} » : un lieu connu à moins de ${RAYON_PRECIS_M} m du GPS, et la photo montre ce qu'il annonce (lecture « ${ia?.typeEndroit ?? ia?.motif ?? ia?.sujet} ») (CG-140)` };
  }
  const liste = proches.length ? proches.slice(0, REGLAGES_MAGAZINE_AZ.LIEUX_PROCHES_MAX).map((c) => `« ${c} »`).join(", ") : "aucun";
  const pourquoi = texte && !texte.ok ? texte.raison : lu ? `« ${lu} » n'est aucun des lieux connus à moins de ${RAYON_PRECIS_M} m (${liste})` : v ? `l'IA voit « ${v.nom} »${v.parmiCandidats ? "" : " hors des candidats"}${vuFiable ? "" : ` (confiance ${v.confiance})`}, aucun lieu connu proche ne s'accorde (${liste})` : `aucun lieu connu proche n'est montré par la photo (${liste})`;
  return { nom: null, gps: true, regles: ["CG-140", ...(lu ? ["CG-142"] : [])], raison: `${pourquoi}${ecartes.length ? ` ; écartés : ${ecartes.join(", ")}` : ""} : pas de nom de lieu, un mot lu seul ne suffit jamais (CG-140)` };
}

/**
 * CG-141 (SANS GPS) : seule une vue sans ambiguïté nomme le lieu : l'IA le voit (« vue », un monument reconnaissable) ou un panneau le
 * nomme ET la vue le confirme (« les_deux »), à `LIEU_VU_CONFIANCE_SANS_GPS` au moins, sans que le type d'endroit le démente. Un nom lu
 * seul, ou un panneau que la vue ne confirme pas : rien, la date décide (TI-07).
 */
export function lieuSansGps(p: PhotoLieuVu): LieuRetenu {
  const ia = p.ia ?? null;
  const lu = ia?.lieuLu?.trim() || null;
  const v = ia?.lieuVu ?? null;
  const seuil = REGLAGES_MAGAZINE_AZ.LIEU_VU_CONFIANCE_SANS_GPS;
  if (v && v.preuve !== "panneau" && v.confiance >= seuil && typeCompatible(v.nom, ia) !== false)
    return { nom: v.nom, gps: false, regles: ["CG-141"], raison: `« ${v.nom} » : sans GPS, l'IA le reconnaît sans doute (${v.preuve === "les_deux" ? "panneau et vue" : "vue"}, confiance ${v.confiance}) (CG-141)` };
  const pourquoi = v ? `l'IA dit « ${v.nom} » (${v.preuve === "panneau" ? "un panneau seul, la vue ne le confirme pas" : typeCompatible(v.nom, ia) === false ? "la photo ne montre pas ce que le nom annonce" : `confiance ${v.confiance}, sous ${seuil}`})` : lu ? `« ${lu} » est un mot lu seul` : "aucun lieu vu";
  return { nom: null, gps: false, regles: ["CG-141", ...(lu ? ["CG-142"] : [])], raison: `sans GPS, ${pourquoi} : pas de nom de lieu, la date décide (CG-141, TI-07)` };
}

/** CG-140 à CG-142 : le lieu retenu d'une photo, par le GPS et la vue (avec GPS : `lieuAvecGps`, sans : `lieuSansGps`). */
export const lieuRetenu = (p: PhotoLieuVu): LieuRetenu => (p.gps && Number.isFinite(p.gps.lat) && Number.isFinite(p.gps.lon) ? lieuAvecGps(p) : lieuSansGps(p));

/** Le nom lu d'une photo tel que les titres le lisent : sous `lieuGpsEtVue`, le lieu RETENU (CG-140 à CG-142) ; sans, le nom lu, à l'identique. */
export const nomLuDe = (p: PhotoLieuVu | null | undefined, gpsEtVue: boolean | undefined): string | null =>
  !p ? null : gpsEtVue ? lieuRetenu(p).nom : p.ia?.lieuLu ?? null;

/* ─────────────────────────── le panneau de rue en titre (08/12, CG-146, réglage `panneauEnTitre`) ─────────────────────────── */

/** Le texte commence-t-il par un mot de rue ou de chemin (« Vereda », « Rua », « Chemin »…) ? */
export const estNomDeRue = (n: string | null | undefined): boolean =>
  typeof n === "string" && RUES.has(sansAccents(n.trim().split(/\s+/)[0] ?? "").replace(/[^a-z]/g, ""));

/**
 * CG-146 : un nom de RUE ou de chemin lu sur un panneau devient un titre possible quand le GPS confirme qu'on y était : le texte est lu
 * « ici » (jamais recopié d'une image ni le nom d'un ailleurs, CG-142), la photo a son GPS, et une rue au point GPS porte ce nom
 * (`ruesProches`). Sans GPS, sans rues demandées, ou une autre rue au point GPS : rien. Le nom rendu est nettoyé (CG-50).
 */
export function panneauDeRue(p: PhotoLieuVu): { nom: string | null; raison: string } {
  const ia = p.ia ?? null;
  const candidats = [ia?.lieuLu ?? null, ...(ia?.textesLieu ?? []).filter((t) => t.portee === "ici").map((t) => t.texte)]
    .filter((t): t is string => typeof t === "string" && estNomDeRue(t));
  if (!candidats.length) return { nom: null, raison: "aucun nom de rue lu" };
  const lu = candidats[0].replace(/\s+/g, " ").trim();
  const texte = texteQuiNommeIci(lu, ia);
  if (!texte.ok) return { nom: null, raison: `${texte.raison} : pas de titre de panneau (CG-146)` };
  if (!(p.gps && Number.isFinite(p.gps.lat) && Number.isFinite(p.gps.lon))) return { nom: null, raison: `« ${lu} » lu sur un panneau, mais la photo n'a pas de GPS : rien ne confirme qu'on y était (CG-146)` };
  if (!p.ruesProches) return { nom: null, raison: `« ${lu} » lu sur un panneau, mais les rues au point GPS n'ont pas été demandées : aucune confirmation (CG-146)` };
  const rue = p.ruesProches.find((r) => memeLieu(r, lu) || cleDeTitre(r) === cleDeTitre(lu));
  if (!rue) return { nom: null, raison: `« ${lu} » lu sur un panneau, mais le GPS est ${p.ruesProches.length ? `sur ${p.ruesProches.map((r) => `« ${r} »`).join(", ")}` : "loin de toute rue nommée"} : pas de titre de panneau (CG-146)` };
  /* un panneau lu en capitales se titre en casse de lieu (« VEREDA DA LAURA » → « Vereda da Laura ») */
  const nom = casseDeLieu(lu === lu.toLocaleUpperCase("fr") ? lu.toLocaleLowerCase("fr").replace(/(^|[\s'’-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toLocaleUpperCase("fr")) : lu);
  return { nom, raison: `« ${nom} » : un panneau de rue lu « ici », et le GPS est bien sur « ${rue} » (CG-146)` };
}
