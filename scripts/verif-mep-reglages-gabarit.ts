/**
 * LES RÉGLAGES D'UN GABARIT (01/12 après-midi, fiche C23), lancé par `verif-atelier.ts`. Sans base, sans réseau, sans photo réelle.
 *   1. l'ENCODAGE dans l'id (`@R1.`) : aller-retour, une seule écriture, bornes ;
 *   2. réglages absents ou neutres = le MÊME gabarit (à l'octet), sur tous les gabarits de l'échantillon ;
 *   3. CHAQUE réglage (miroir, fond à gauche seul, à droite seul, inverse, aucun, taille max et min, déport, devant, derrière, vertical,
 *      absent) sur un échantillon LARGE (toute la bibliothèque, les dessinés, des générés, les grilles) : cadres dans la page, marges
 *      gardées au miroir, texte lisible sur son fond, corps plancher, ordre des calques, relu par `templateParId` ;
 *   4. l'EXPORT fidèle : PDF (ordre des objets, rotation des textes verticaux) et IDML (un lien par photo, un cadre de texte par texte, les
 *      verticaux tournés) ; la sauvegarde relit les ids réglés ;
 *   5. les GESTES : `reglerGabarit` (annulable, invariants, fond par côté) et `colorerFond` sur UN côté d'une double ;
 *   6. CG-14 (texte sur photo : cases froides, glissement, refus) et CG-15 (le miroir) au registre et dans la pose.
 */

import * as O from "@/lib/mise-en-page/editeur";
import type { EtatEditeur, PhotoMaq } from "@/lib/mise-en-page/editeur";
import { ENTREES_BIBLIOTHEQUE, SUFFIXE_FOND, fondReleve, ficheBibliotheque, gabaritBibliotheque, gabaritsBibliotheque, listerBibliotheque } from "@/lib/mise-en-page/bibliotheque";
import { TEMPLATES_DESSINES, cadresDe, nouveauMagazine, templateParId, type Disposition, type Magazine, type Planche, type PhotoRef } from "@/lib/mise-en-page/magazine";
import { decoupesDePage, templateDeDecoupe } from "@/lib/mise-en-page/genere";
import { grillesDouble, grillesPage } from "@/lib/mise-en-page/grilles";
import { FOND_PERDU, PAGE_H, PAGE_L, PLANCHE_L } from "@/lib/mise-en-page/geometrie";
import {
  BORNES_REGLAGES, REGLAGES_GABARIT, decoderReglages, empreinteCadre, encoderReglages, estVertical, idRegle, reglagesDeId, reglagesPropres, reglerGabarit,
  reglerGabaritAvecBilan, zonesTexte, type ReglagesGabarit,
} from "@/lib/mise-en-page/reglagesGabarit";
import { margesConstantes, REGLAGES_CHOIX, REGLES_CHOIX, sujetCache, texteSurZoneCalme } from "@/lib/mise-en-page/compositeur/choixGabarit";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import { COULEURS_ORIGINE, contraste, type RoleCouleur } from "@/lib/mise-en-page/nuancier";
import { planPdf } from "@/lib/mise-en-page/pdf";
import { construireIdml, type PhotoExport } from "@/lib/mise-en-page/idml";
import { contenuValide } from "@/lib/mise-en-page/sauvegarde";
import { regleParId } from "@/lib/mise-en-page/regles";
import { orientationDe, type Cadre, type Template } from "@/lib/mise-en-page/types";

type Ok = (nom: string, reussi: boolean) => void;
type R = { x: number; y: number; l: number; h: number };
const inter = (a: R, b: R) => Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const aire = (r: R) => r.l * r.h;
const json = (x: unknown) => JSON.stringify(x);

/* ─────────────────────────── l'échantillon ─────────────────────────── */

function echantillon(): Template[] {
  const gen = decoupesDePage().filter((_, i) => i % 35 === 0).map(templateDeDecoupe);
  const grilles = [1, 2, 3, 4, 5, 6].flatMap((n) => grillesPage(n).slice(0, 1)).concat([2, 4, 6, 8].flatMap((n) => grillesDouble(n).slice(0, 1)));
  return [...gabaritsBibliotheque(), ...ENTREES_BIBLIOTHEQUE.filter((_, i) => i % 7 === 0).map((e) => gabaritBibliotheque(e.id + SUFFIXE_FOND)!), ...TEMPLATES_DESSINES, ...gen, ...grilles];
}

/** Tous les textes d'un gabarit réglés pareil. */
const tousLesTextes = (t: Template, v: NonNullable<ReglagesGabarit["textes"]>[number]): ReglagesGabarit =>
  ({ textes: Object.fromEntries(zonesTexte(t).map((z) => [z.zone, v])) });

type Cas = { nom: string; r: (t: Template) => ReglagesGabarit | null };
const CAS: Cas[] = [
  { nom: "miroir", r: () => ({ miroir: true }) },
  { nom: "fond à gauche seul", r: (t) => (t.portee === "double" ? { fond: { gauche: "couleur", droite: "aucun" } } : null) },
  { nom: "fond à droite seul", r: (t) => ({ fond: t.portee === "double" ? { gauche: "aucun", droite: "couleur" } : { droite: "couleur" } }) },
  { nom: "inversé", r: (t) => ({ fond: t.portee === "double" ? { gauche: "inverse", droite: "inverse" } : { droite: "inverse" } }) },
  { nom: "sans fond", r: (t) => ({ fond: t.portee === "double" ? { gauche: "aucun", droite: "aucun" } : { droite: "aucun" } }) },
  { nom: "texte au plus grand", r: (t) => (zonesTexte(t).length ? tousLesTextes(t, { taille: REGLAGES_GABARIT.TAILLE_MAX }) : null) },
  { nom: "texte au plus petit", r: (t) => (zonesTexte(t).length ? tousLesTextes(t, { taille: REGLAGES_GABARIT.TAILLE_MIN }) : null) },
  { nom: "texte déporté", r: (t) => (zonesTexte(t).length ? tousLesTextes(t, { decalage: { x: REGLAGES_GABARIT.DECALAGE_MAX_MM, y: -REGLAGES_GABARIT.DECALAGE_MAX_MM } }) : null) },
  { nom: "texte derrière", r: (t) => (zonesTexte(t).length ? tousLesTextes(t, { plan: "derriere" }) : null) },
  { nom: "texte devant", r: (t) => (zonesTexte(t).length ? tousLesTextes(t, { plan: "devant" }) : null) },
  { nom: "texte vertical", r: (t) => (zonesTexte(t).length ? tousLesTextes(t, { vertical: true }) : null) },
  { nom: "texte absent", r: (t) => (zonesTexte(t).length ? tousLesTextes(t, { present: false }) : null) },
  { nom: "tout à la fois", r: (t) => ({ miroir: true, fond: { droite: "inverse" }, ...(zonesTexte(t).length ? { textes: { 0: { taille: 120, plan: "derriere", decalage: { x: 3, y: 2 }, vertical: true } } } : {}) }) },
];

/** Le contraste d'un texte sur le fond d'un rôle (au nuancier d'origine) : blanc = papier, sans couleur = l'encre. */
function contrasteSur(c: Cadre, fond: RoleCouleur): number {
  const col = c.couleur === undefined ? "encre" : c.couleur === "blanc" ? "papier" : c.couleur;
  return contraste(COULEURS_ORIGINE[col as RoleCouleur], COULEURS_ORIGINE[fond]);
}

/** Les fautes d'un gabarit réglé (vide = il tient). `t` : la base. */
function fautes(t: Template, r: ReglagesGabarit, x: Template, nonTenus: string[]): string[] {
  const f: string[] = [];
  const L = t.portee === "double" ? PLANCHE_L : PAGE_L;
  const photos = (u: Template) => u.cadres.filter((c) => c.role === "photo");
  if (x.nbPhotos !== t.nbPhotos || photos(x).length !== t.nbPhotos) f.push("nombre de photos");
  /* une photo garde sa taille ; au miroir d'une PAGE, un bord au pli passe au fond perdu extérieur (et l'inverse) et la grille n'est pas
     symétrique (marges 20 et 15) : la largeur bouge alors de la différence, l'orientation jamais */
  const tol = r.miroir && t.portee === "page" ? Math.abs(20 - 15) + FOND_PERDU + 0.01 : 0.01;
  const ph = photos(x), pt = photos(t);
  if (ph.some((c, i) => Math.abs(c.l - pt[i].l) > tol || Math.abs(c.h - pt[i].h) > 0.01 || (orientationDe(c.l, c.h) !== orientationDe(pt[i].l, pt[i].h) && Math.abs(c.l / c.h - 1) > 0.1))) f.push("taille ou orientation d'une photo");   // un presque-carré peut passer « C »
  /* dans la page : photos au fond perdu au plus, textes dans la page (si la base l'était) */
  const dansPage = (u: Template) => u.cadres.every((c) => {
    /* une photo se mesure sur son cadre (un tirage tourné déborde un peu, comme partout : `verif-mep-choix-gabarit.ts`), un texte sur son empreinte */
    const e = c.role === "photo" ? c : empreinteCadre(c);
    return c.role === "photo"
      ? e.x >= -FOND_PERDU - 0.6 && e.y >= -FOND_PERDU - 0.6 && e.x + e.l <= L + FOND_PERDU + 0.6 && e.y + e.h <= PAGE_H + FOND_PERDU + 0.6
      : e.x >= -0.6 && e.y >= -0.6 && e.x + e.l <= L + 0.6 && e.y + e.h <= PAGE_H + 0.6;
  });
  if (dansPage(t) && !dansPage(x) && !nonTenus.length) f.push("un cadre sort de la page");
  if (r.miroir) {
    if (margesConstantes(t) === null && margesConstantes(x) !== null) f.push(`marges perdues au miroir (${margesConstantes(x)})`);
    if (!r.fond && !r.textes && etiquettesDe(t).niveau !== etiquettesDe(x).niveau) f.push("niveau changé au miroir");
    if (t.portee === "double" && photos(x).some((c, i) => Math.abs(c.x - (PLANCHE_L - photos(t)[i].x - photos(t)[i].l)) > 0.01)) f.push("miroir de double faux");
  }
  /* le fond par côté */
  const cotes = t.portee === "double" ? (["gauche", "droite"] as const) : (["droite"] as const);
  for (const c of cotes) {
    const v = r.fond?.[c];
    if (v === "aucun" && x.fond?.[c]) f.push(`fond ${c} resté`);
    if (v === "couleur" && !x.fond?.[c]) f.push(`fond ${c} absent`);
    if (v === "inverse" && x.fond?.[c] !== "nuit") f.push(`fond ${c} pas inversé`);
    const autre = c === "gauche" ? "droite" : "gauche";
    if (t.portee === "double" && r.fond && r.fond[autre] === "aucun" && v && v !== "aucun" && x.fond?.[autre]) f.push(`fond sur les deux côtés au lieu d'un`);
  }
  /* texte lisible sur le fond de son côté (hors photo) */
  for (const c of x.cadres) {
    if (c.role === "photo") continue;
    const e = empreinteCadre(c);
    if (photos(x).some((p) => inter(empreinteCadre(p), e) > 0.3 * aire(e))) continue;
    const cote = t.portee === "page" || e.x + e.l / 2 >= PAGE_L ? "droite" : "gauche";
    const fond = x.fond?.[cote];
    if (fond && r.fond?.[t.portee === "page" ? "droite" : cote] && r.fond[t.portee === "page" ? "droite" : cote] !== "aucun" && contrasteSur(c, fond) < REGLAGES_GABARIT.CONTRASTE_MIN) f.push(`texte illisible sur ${fond}`);
    if (!c.geant && (c.taille ?? 99) < REGLAGES_GABARIT.CORPS_MIN_PT) f.push("corps sous le plancher");
  }
  /* textes : absents, verticaux, ordre */
  const zx = x.cadres.filter((c) => c.role !== "photo");
  const tv = Object.values(r.textes ?? {});
  if (tv.length && tv.every((v) => v.present === false) && zx.length) f.push("texte absent resté");
  /* la k-ième zone reste le k-ième texte (l'ordre des textes ne change jamais) */
  if (!tv.some((v) => v.present === false)) for (const [k, v] of Object.entries(r.textes ?? {})) if (v.vertical === true && zx[Number(k)] && !estVertical(zx[Number(k)])) f.push("texte non vertical");
  if (!nonTenus.some((n) => /contredit/.test(n)) && !tv.some((v) => v.present === false)) {
    const indexTextes = x.cadres.flatMap((c, i) => (c.role === "photo" ? [] : [i]));
    for (const [k, v] of Object.entries(r.textes ?? {})) {
      const i = indexTextes[Number(k)];
      if (!v.plan || i === undefined) continue;
      const c = x.cadres[i];
      x.cadres.forEach((p, j) => {
        if (p.role !== "photo" || inter(empreinteCadre(p), empreinteCadre(c)) <= 0) return;
        if (v.plan === "derriere" && i > j) f.push("texte devant une photo malgré « derrière »");
        if (v.plan === "devant" && i < j) f.push("texte derrière une photo malgré « devant »");
      });
    }
  }
  /* relu par l'id, le même objet ensuite */
  const relu = templateParId(x.id);
  if (!relu || json(relu.cadres) !== json(x.cadres) || json(relu.fond ?? null) !== json(x.fond ?? null) || templateParId(x.id) !== relu) f.push("id réglé mal relu");
  return f;
}

/* ─────────────────────────── l'export ─────────────────────────── */

const IDS = Array.from({ length: 12 }, (_, i) => `f${i}`);
const PHOTOS_EXPORT: Map<string, PhotoExport> = new Map(IDS.map((id, i) => [id, { id, nomLien: `${id}.jpg`, l: i % 2 ? 4032 : 3024, h: i % 2 ? 3024 : 4032 }]));
function dispo(t: Template): Disposition {
  return {
    templateId: t.id, photos: IDS.slice(0, t.nbPhotos).map((p) => ({ photoId: p, recadrage: { zoom: 1, dx: 0, dy: 0 } })),
    textes: t.cadres.filter((c) => c.role !== "photo").map((c) => ({ contenu: c.role === "titre" ? "Titre" : c.role === "legende" ? "Légende" : "Texte", taille: c.taille ?? 10, gras: c.gras ?? false })),
  };
}
const plancheDe = (i: number, t: Template): Planche => t.portee === "double"
  ? { id: `pl-${i}`, mode: "double", double: dispo(t), gauche: null, droite: null }
  : { id: `pl-${i}`, mode: "pages", double: null, gauche: null, droite: dispo(t) };
function magazineDe(ts: readonly Template[]): Magazine {
  const m = nouveauMagazine("reg", "Essai", "2026-12-01T10:00:00.000Z");
  return { ...m, planches: [m.planches[0], ...ts.map((t, i) => plancheDe(i + 2, t)), m.planches[m.planches.length - 1]] };
}

/* ─────────────────────────── l'éditeur ─────────────────────────── */

const maq = (id: string, l: number, h: number): PhotoMaq => ({
  id, nom: `${id}.jpg`, l, h, date: `2026-07-0${(id.charCodeAt(1) % 8) + 1}T10:00:00.000Z`, personne: "Atelier", lien: null, type: "atelier", coeur: false, signalee: false,
  autresMagazines: [], nouvelle: false, vignette: null,
});
const IDS_M = ["p1", "p2", "p3", "p4", "p5", "p6"];
const CATALOGUE: Map<string, PhotoMaq> = new Map(IDS_M.map((id, i) => [id, maq(id, i % 2 ? 3000 : 4000, i % 2 ? 4000 : 3000)]));

/* ─────────────────────────── le harnais ─────────────────────────── */

export async function verifierMepReglagesGabarit(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, les RÉGLAGES d'un gabarit (01/12, C23) : miroir, fond par côté, textes par zone ; CG-14, CG-15 —");

  /* ── 1. l'encodage ── */
  const r1: ReglagesGabarit = { miroir: true, fond: { gauche: "aucun", droite: "inverse" }, textes: { 0: { taille: 120, plan: "derriere", decalage: { x: -3, y: 2 }, vertical: true }, 2: { present: false } } };
  const code = encoderReglages(r1);
  ok(`encodage : « ${code} » se relit à l'identique et ne s'écrit que d'une façon`, code === "m.fga.fdi.t0s120bx-3y2v.t2n" && json(decoderReglages(code)) === json(reglagesPropres(r1)));
  ok("encodage : un code non canonique, inconnu ou hors bornes ne se relit pas (ordre, 100 %, déport nul, zéro en tête, taille 200)",
    ["fdi.m", "t0s100", "t0x0", "t0s070", "t0s200", "t0s103", "q", "", "t0x11", "m.m"].every((c) => decoderReglages(c) === null));
  const p = reglagesPropres({ textes: { 0: { taille: 200, decalage: { x: 40, y: -0.4 } }, 1: { taille: 12 }, 3: { taille: 103 }, 4: { taille: 100, decalage: { x: 0, y: 0 } } } });
  ok("bornes : la taille va de 70 à 150 % au pas de 5, le déport à ± 10 mm au pas de 1, une valeur neutre disparaît",
    json(p) === json({ textes: { 0: { taille: 150, decalage: { x: 10, y: 0 } }, 1: { taille: 70 }, 3: { taille: 105 } } })
      && BORNES_REGLAGES.taille.min === 70 && BORNES_REGLAGES.taille.max === 150 && BORNES_REGLAGES.decalage.max === 10);
  const b0 = ENTREES_BIBLIOTHEQUE[0].id;
  ok("ids : sans réglage, l'id de base ; un id réglé porte sa base et ses réglages ; une base inconnue, un code neutre ou illisible ne se relisent pas",
    idRegle(b0, {}) === b0 && idRegle(b0, null) === b0 && idRegle(`${b0}@R1.m`, { miroir: true }) === `${b0}@R1.m` && json(reglagesDeId(`${b0}@R1.m`)) === json({ miroir: true })
      && templateParId(`${b0}@R1.`) === null && templateParId(`${b0}@R1.t0s100`) === null && templateParId("inconnu@R1.m") === null && templateParId(`${b0}@R1.m@R1.m`) === null);

  /* ── 2. réglages absents = à l'octet ── */
  const tous = echantillon();
  const neutres = tous.filter((t) => reglerGabarit(t, {}) !== t || reglerGabarit(t, null) !== t || reglerGabarit(t, { textes: { 0: { taille: 100, decalage: { x: 0, y: 0 } } }, fond: {} }) !== t);
  ok(`neutre : sur ${tous.length} gabarits (bibliothèque, dessinés, générés, grilles), des réglages absents ou neutres rendent le MÊME gabarit${neutres.length ? ` (${neutres.slice(0, 3).map((t) => t.id).join(", ")})` : ""}`,
    neutres.length === 0);

  /* ── 3. chaque réglage sur l'échantillon ── */
  const fautesParCas: Record<string, string[]> = {};
  const vus: Record<string, number> = {};
  for (const cas of CAS) {
    fautesParCas[cas.nom] = [];
    vus[cas.nom] = 0;
    for (const t of tous) {
      const r = cas.r(t);
      if (!r) continue;
      const b = reglerGabaritAvecBilan(t, r, { fondCouleur: fondReleve(t.id) });
      if (b.template === t) continue;
      vus[cas.nom]++;
      for (const x of fautes(t, reglagesPropres(r), b.template, b.nonTenus)) fautesParCas[cas.nom].push(`${t.id} : ${x}`);
    }
  }
  for (const cas of CAS) {
    const fs = fautesParCas[cas.nom];
    ok(`réglage « ${cas.nom} » sur ${vus[cas.nom]} gabarits : cadres dans la page, texte lisible, ordre des calques, relu par l'id${fs.length ? ` (${fs.length} fautes : ${fs.slice(0, 3).join(" ; ")})` : ""}`,
      vus[cas.nom] > 0 && fs.length === 0);
  }
  const page = gabaritsBibliotheque().find((t) => t.portee === "page" && t.cadres.some((c) => c.role === "photo" && c.x === 0 && c.l < PAGE_L))!;
  const mp = reglerGabarit(page, { miroir: true });
  const ph0 = page.cadres.find((c) => c.role === "photo" && c.x === 0)!, phm = mp.cadres[page.cadres.indexOf(ph0)];
  ok(`miroir d'une page (${page.id}) : une photo collée au pli va au fond perdu extérieur, sur la grille (largeur ${ph0.l} → ${phm.l} mm), marges gardées`,
    Math.abs(phm.x + phm.l - (PAGE_L + FOND_PERDU)) < 0.01 && Math.abs(phm.l - ph0.l) <= 8 && (margesConstantes(page) !== null || margesConstantes(mp) === null));
  const vert = ENTREES_BIBLIOTHEQUE.find((e) => e.cadres.some((c) => c.vertical))!;
  const tv = gabaritBibliotheque(vert.id)!, kv = vert.cadres.find((c) => c.vertical)!;
  const cv = tv.cadres.find((c) => estVertical(c))!;
  const ev = empreinteCadre(cv);
  ok(`lecture respectée : un texte vertical (${vert.id}) garde son empreinte relevée et son sens de lecture au miroir`,
    Math.abs(ev.x - kv.x) < 0.02 && Math.abs(ev.l - kv.l) < 0.02 && Math.abs(ev.h - kv.h) < 0.02
      && reglerGabarit(tv, { miroir: true }).cadres.filter((c) => estVertical(c)).every((c) => c.rotation === cv.rotation));
  const dbl = gabaritsBibliotheque().find((t) => t.portee === "double" && zonesTexte(t).some((z) => !z.surPhoto))!;
  const g1 = reglerGabarit(dbl, { fond: { gauche: "couleur", droite: "aucun" } });
  ok(`fond sur UNE page d'une double (${dbl.id}) : à gauche seul, rien à droite ; « inversé » : nuit et textes clairs`,
    !!g1.fond?.gauche && !g1.fond?.droite && reglerGabarit(dbl, { fond: { droite: "inverse" } }).fond?.droite === "nuit");

  /* ── 4. l'export ── */
  const reglees: Template[] = [];
  for (const cas of CAS) {
    let n = 0;
    for (const t of tous) {
      if (n >= 24) break;
      const r = cas.r(t);
      if (!r || !zonesTexte(t).length) continue;
      const x = templateParId(idRegle(t.id, r));
      if (x && x.id !== t.id) { reglees.push(x); n++; }
    }
  }
  let invalides = 0, fautesPdf = 0, fautesIdml = 0, ordrePdf = 0, rotPdf = 0, rotIdml = 0, vertAttendus = 0;
  for (let i = 0; i < reglees.length; i += 40) {
    const paquet = reglees.slice(i, i + 40);
    const m = magazineDe(paquet);
    if (!contenuValide(m)) invalides++;
    const pdf = planPdf(m);
    const photosPdf = pdf.flatMap((pg) => pg.objets).filter((o) => o.type === "photo").length;
    const textesPdf = pdf.flatMap((pg) => pg.objets).filter((o) => o.type === "texte");
    const attendusP = paquet.reduce((s, t) => s + t.nbPhotos, 0), attendusT = paquet.reduce((s, t) => s + t.cadres.filter((c) => c.role !== "photo").length, 0);
    if (photosPdf !== attendusP || textesPdf.length !== attendusT) fautesPdf++;
    vertAttendus += paquet.reduce((s, t) => s + t.cadres.filter((c) => c.role !== "photo" && estVertical(c)).length, 0);
    rotPdf += textesPdf.filter((o) => o.type === "texte" && estVertical(o.cadre)).length;
    /* l'ordre des calques : la suite photo / texte du PDF est celle des cadres réglés */
    /* une page du PDF = une planche (pdf.ts) */
    if (pdf.length !== m.planches.length) ordrePdf++;
    m.planches.forEach((pl, k) => {
      const d = pl.double ?? pl.droite;
      if (!d || k === 0) return;
      const cible = pl.mode === "double" ? "double" : "droite";
      const attendu = cadresDe(d, cible).map((c) => `${c.role === "photo" ? "p" : "t"}${Math.round(c.x)}`).join(",");
      const vu = (pdf[k]?.objets ?? []).flatMap((o) => (o.type === "photo" || o.type === "texte" ? [`${o.type === "photo" ? "p" : "t"}${Math.round(o.cadre.x)}`] : [])).join(",");
      if (vu !== attendu) ordrePdf++;
    });
    const spreads = construireIdml(m, PHOTOS_EXPORT, { liens: { mode: "relatif" } }).filter((x) => x.chemin.startsWith("Spreads/")).map((x) => x.contenu).join("\n");
    const liens = (spreads.match(/LinkResourceURI="[^"]*f\d+\.jpg"/g) ?? []).length;
    const cadresTexte = spreads.match(/<TextFrame [^>]*>/g) ?? [];
    if (liens !== attendusP || cadresTexte.length !== attendusT) fautesIdml++;
    rotIdml += cadresTexte.filter((x) => { const m2 = /ItemTransform="([^"]+)"/.exec(x); const v = m2 ? m2[1].split(" ").map(Number) : [1]; return Math.abs(v[0]) < 1e-6; }).length;
  }
  ok(`export : ${reglees.length} gabarits réglés posés, la sauvegarde relit leurs ids, PDF et IDML une photo par cadre et un texte par zone${fautesPdf || fautesIdml || invalides ? ` (PDF ${fautesPdf}, IDML ${fautesIdml}, invalides ${invalides})` : ""}`,
    reglees.length > 100 && invalides === 0 && fautesPdf === 0 && fautesIdml === 0);
  ok(`export : l'ordre des calques (devant, derrière) est celui des cadres réglés dans le PDF${ordrePdf ? ` (${ordrePdf} planches fausses)` : ""}`, ordrePdf === 0);
  ok(`export : les ${vertAttendus} textes verticaux sont tournés d'un quart de tour dans le PDF (${rotPdf}) et dans l'IDML (${rotIdml})`, vertAttendus > 0 && rotPdf === vertAttendus && rotIdml === vertAttendus);

  /* ── 5. les gestes ── */
  const cat = CATALOGUE as unknown as ReadonlyMap<string, PhotoRef>;
  const tDouble = gabaritsBibliotheque().find((t) => t.portee === "double" && t.nbPhotos === 3 && zonesTexte(t).length > 0)!;
  const tPage = gabaritsBibliotheque().find((t) => t.portee === "page" && t.nbPhotos === 1 && zonesTexte(t).length > 0)!;
  let m = nouveauMagazine("rg", "Essai", "2026-12-01T10:00:00.000Z");
  m = O.insererDouble(m, "pl-1", "pl-2").magazine;
  m = O.insererDouble(m, "pl-2", "pl-3").magazine;
  m = O.ajouter(m, "pl-2", "double", ["p1", "p2", "p3"], cat).magazine;
  m = O.choisirGabarit(m, "pl-2", "double", tDouble.id, cat).magazine;
  m = O.ajouter(m, "pl-3", "gauche", ["p4"], cat).magazine;
  m = O.choisirGabarit(m, "pl-3", "gauche", tPage.id, cat).magazine;
  const err: string[] = [];
  const jouer = (e: EtatEditeur, g: O.Geste): EtatEditeur => { const x = O.appliquer(e, g); err.push(...O.verifierInvariants(x, e, g)); return x; };
  const e0 = O.creerEtat({ magazine: m, catalogue: CATALOGUE });
  const pl = (e: EtatEditeur, id: string) => e.magazine.planches.find((x) => x.id === id)!;
  const e1 = jouer(e0, { type: "reglerGabarit", plancheId: "pl-2", cible: "double", reglages: { miroir: true, fond: { gauche: "couleur", droite: "aucun" } } });
  ok(`geste reglerGabarit (double) : l'id porte les réglages, le fond est posé à GAUCHE seulement, les photos et leur ordre restent, une entrée d'historique, invariants${err.length ? ` (${err.slice(0, 2).join(" ; ")})` : ""}`,
    pl(e1, "pl-2").double!.templateId === idRegle(tDouble.id, { miroir: true, fond: { gauche: "couleur", droite: "aucun" } }) && !!pl(e1, "pl-2").fond?.gauche && !pl(e1, "pl-2").fond?.droite
      && json(pl(e1, "pl-2").double!.photos.map((a) => a.photoId)) === json(pl(e0, "pl-2").double!.photos.map((a) => a.photoId)) && err.length === 0 && contenuValide(e1.magazine)
      && json(O.reglagesDeDisposition(e1.magazine, "pl-2", "double")) === json({ miroir: true, fond: { gauche: "couleur", droite: "aucun" } }));
  const e1b = jouer(e1, { type: "annuler" });
  ok("geste reglerGabarit : Annuler rend le magazine d'avant", e1b.magazine === e0.magazine);
  const e2 = jouer(e1, { type: "reglerGabarit", plancheId: "pl-2", cible: "double", reglages: { fond: { gauche: "aucun", droite: "inverse" } } });
  const e3 = jouer(e2, { type: "reglerGabarit", plancheId: "pl-2", cible: "double", reglages: null });
  ok("geste reglerGabarit : les réglages REMPLACENT ceux d'avant (fond à droite inversé, plus rien à gauche) ; null rend le gabarit de base",
    pl(e2, "pl-2").fond?.droite === "nuit" && !pl(e2, "pl-2").fond?.gauche && pl(e3, "pl-2").double!.templateId === tDouble.id && err.length === 0);
  const e4 = jouer(e0, { type: "reglerGabarit", plancheId: "pl-3", cible: "gauche", reglages: { fond: { droite: "couleur" }, textes: { 0: { taille: 130 } } } });
  ok("geste reglerGabarit (page gauche) : le fond de la page posée, rien sur la page d'en face ; un texte écrit est gardé",
    !!pl(e4, "pl-3").fond?.gauche && !pl(e4, "pl-3").fond?.droite && pl(e4, "pl-3").gauche!.templateId.includes("@R1.") && err.length === 0);
  const e5 = jouer(e0, { type: "reglerGabarit", plancheId: "pl-2", cible: "double", reglages: {} });
  ok("geste reglerGabarit : des réglages neutres sur un gabarit de base ne font rien (aucune entrée)", e5.magazine === e0.magazine);
  /* colorerFond sait déjà UN côté d'une double */
  const c1 = jouer(e0, { type: "colorerFond", plancheId: "pl-2", cible: "gauche", couleur: "accent" });
  const c2 = jouer(c1, { type: "colorerFond", plancheId: "pl-2", cible: "droite", couleur: "nuit" });
  const c3 = jouer(c2, { type: "colorerFond", plancheId: "pl-2", cible: "gauche", couleur: null });
  ok("colorerFond : sur une double, un côté seul se colore et se retire sans toucher l'autre",
    pl(c1, "pl-2").fond?.gauche === "accent" && !pl(c1, "pl-2").fond?.droite && pl(c3, "pl-2").fond?.droite === "nuit" && !pl(c3, "pl-2").fond?.gauche && err.length === 0);

  /* ── 6. CG-14 et CG-15 ── */
  const CH = Array.from({ length: 256 }, (_, k) => { const x = k % 16, y = Math.floor(k / 16); return Math.abs(x - 7.5) < 4 && Math.abs(y - 7.5) < 4 ? "8" : "1"; }).join("");
  const cadre = { x: 0, y: 0, l: 200, h: 200 }, image = { x: 0, y: 0, l: 200, h: 200 };
  const froid = texteSurZoneCalme({ x: 5, y: 5, l: 40, h: 10 }, cadre, image, CH, null, []);
  const chaud = texteSurZoneCalme({ x: 80, y: 90, l: 40, h: 10 }, cadre, image, CH, null, []);
  const loin = texteSurZoneCalme({ x: 50, y: 60, l: 100, h: 80 }, cadre, image, CH, null, []);
  const visage = texteSurZoneCalme({ x: 5, y: 5, l: 40, h: 10 }, cadre, image, CH, null, [{ x: 0.05, y: 0.02, l: 0.1, h: 0.1 }]);
  const sansCarte = texteSurZoneCalme({ x: 5, y: 5, l: 40, h: 10 }, cadre, image, null, null, []);
  ok("CG-14 : sur des cases froides le texte reste ; sur le sujet il glisse au plus près (et la place tient) ; trop loin il n'est pas posé ; jamais sur un visage ; sans carte, refusé",
    froid.rect !== null && froid.glisse === 0 && chaud.rect !== null && chaud.glisse > 0 && chaud.glisse <= REGLAGES_CHOIX.GLISSEMENT_MAX_MM
      && sujetCache(CH, null, [], [{ x: chaud.rect.x / 200, y: chaud.rect.y / 200, l: 0.2, h: 0.05 }]) === null
      && loin.rect === null && !!loin.raison && visage.rect !== null && visage.glisse > 0 && sansCarte.rect === null);
  const ids = REGLES_CHOIX.map((x) => x.id);
  ok("CG-14 et CG-15 : dans la liste, à leur place d'application (CG-14 après CG-07, CG-15 avant le dernier recours), au registre avec leur contrôle",
    ids.indexOf("CG-14") === ids.indexOf("CG-07") + 1 && ids.indexOf("CG-15") === ids.indexOf("CG-13") - 1 && !!regleParId("CG-14")?.controle && !!regleParId("CG-15")?.controle
      && REGLAGES_CHOIX.PEN_MIROIR > 0 && REGLAGES_CHOIX.GLISSEMENT_MAX_MM === 40);

  /* ── 7. la bibliothèque vue par l'écran ── */
  const l2 = listerBibliotheque({ portee: "page", nbPhotos: 2, niveau: 2 });
  const f0 = ficheBibliotheque(`${b0}+f@R1.m`);
  ok(`écran : listerBibliotheque filtre (portée, nombre, niveau au plus : ${l2.length} têtes) ; la fiche se lit depuis un id avec fond ou réglé`,
    l2.length > 0 && l2.every((x) => x.portee === "page" && x.nbPhotos === 2 && x.niveau <= 2 && x.id === x.type)
      && listerBibliotheque({ variantes: true }).length === ENTREES_BIBLIOTHEQUE.length && listerBibliotheque().length < ENTREES_BIBLIOTHEQUE.length
      && f0?.id === b0 && f0.photos.length === f0.nbPhotos && f0.textes.every((z) => z.taillePct.min >= 70 && z.taillePct.max === 150));
  const surPhoto = ENTREES_BIBLIOTHEQUE.reduce((s, e) => s + e.cadres.filter((c) => c.sur === "photo").length, 0);
  const verticaux = ENTREES_BIBLIOTHEQUE.reduce((s, e) => s + e.cadres.filter((c) => c.vertical).length, 0);
  ok(`bibliothèque : ${surPhoto} textes marqués « sur photo », ${verticaux} textes verticaux (comptes du 01/12 après-midi : 172 et 33) ; aucun texte retiré pour « à cheval sur une photo »`,
    surPhoto === 172 && verticaux === 33 && !ENTREES_BIBLIOTHEQUE.some((e) => (e.effetsRetires ?? []).some((x) => /à cheval/.test(x))));
}
