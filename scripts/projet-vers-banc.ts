/**
 * L'EXPORT D'UN PROJET vers LE FORMAT DU BANC (01/12/2026) : prend un dossier exporté de l'éditeur (ce que l'écran sait d'un vrai
 * dossier) et l'écrit dans la forme que `scripts/compositeur-rejeu.ts` sait rejouer, pour comparer des réglages sur de vraies photos.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/projet-vers-banc.ts <export> <banc de sortie> <projet> [--titre "…"] [--modele <modèle>] [--verifier] [--sans-mesures] [--toutes-gardees] [--motifs <fichier>]
 *
 * <export> (lu seulement, HORS GIT) :
 *   photos.json            [{ id, nom_origine, largeur, hauteur, prise_le, gps_lat, gps_lon, lieu_ville, luminance, empreinte, ordre }]
 *   lecture-ia.json        une lecture IA de l'éditeur (`bellajour-lecture-ia`, versions 1 à 6), reliée par nom de fichier
 *   --motifs <fichier>     01/12 (DA-19) : les motifs lus à part (`scripts/lecture-motifs.ts`, { photos: { <nom>: <motif> } }), fondus dans la
 *                          lecture comme une lecture v6 les porterait (un motif déjà dans la lecture prime)
 *   mesures/mesures.json   facultatif : les mesures locales rejouées (`scripts/calibrer-lecture.ts` : netteté, zone, palette, tags, piles)
 *   photos/                les originaux (le nom de fichier, à l'extension près, est celui de `nom_origine`)
 * <banc de sortie> (écrit, HORS GIT) : sorties/<projet>/passe-1/{photos,ia,voyage,ensembles,projet}.json, passe-2/ia-complement.json,
 *   compo/passe-10/tout-garder/trame.json (le titre), cache/<projet>/v1024 et v320, compositeur/cache/<projet>/<id>.jpg (la luminance).
 *
 * L'adaptation suit `entreeDepuisEditeur` (compositeur/depuisEditeur.ts) champ par champ : mêmes moments (`decoupage`), même médiane de
 * netteté, même bande calme, même lecture IA (`lireLectureIA`, `relierLectureIA`), même ordre des photos. `--verifier` le PROUVE : le
 * même dossier composé par le chemin de l'éditeur et par le chemin du banc doit rendre les mêmes planches, gabarits et photos, la même
 * sélection et les mêmes fautes. `--sans-mesures` et `--toutes-gardees` rejouent une analyse faite sans mesures locales, toutes les photos
 * marquées gardées dans le tri (l'état de l'éditeur d'une trace qui dit « 0 en réserve avant la taille »).
 *
 * Aucun réseau, aucun appel d'IA, rien en base. Aucun nom de client ici : tout vient des fichiers de l'export et de la ligne de commande.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { bandeCalme, composer, entreeDepuisEditeur, REGLAGES_EDITEUR, type EntreeCompo, type Luminance } from "@/lib/mise-en-page/compositeur";
import { lireLectureIA, normaliserMotif, relierLectureIA, VERSION_LECTURE_IA_6, type LectureIAReliee, type PhotoIA } from "@/lib/mise-en-page/editeur/lectureIA";
import type { Lecture, Mesure, Pile } from "@/lib/mise-en-page/editeur/mesures";
import { decoupage } from "@/lib/mise-en-page/editeur/moments";
import { empreinteDe, souche as soucheDuNom } from "./compositeur-empreinte";
import type { Catalogue, PhotoMaq } from "@/lib/mise-en-page/editeur/types";

type J = Record<string, unknown>;
const lire = (f: string): unknown => JSON.parse(fs.readFileSync(f, "utf8")) as unknown;
const objet = (v: unknown): J => (v && typeof v === "object" && !Array.isArray(v) ? (v as J) : {});
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const chaine = (v: unknown): string | null => (typeof v === "string" ? v : null);
const nombre = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const ecrire = (f: string, x: unknown) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(x, null, 1)); };

const ARGS = process.argv.slice(2);
const option = (nom: string): string | null => { const i = ARGS.indexOf(nom); return i >= 0 ? ARGS[i + 1] ?? null : null; };
const positionnels = ARGS.filter((a, i) => !a.startsWith("--") && !(i > 0 && ARGS[i - 1].startsWith("--") && !["--verifier", "--sans-mesures", "--toutes-gardees"].includes(ARGS[i - 1])));
const [exportDir, bancDir, projet] = positionnels;
if (!exportDir || !bancDir || !projet) { console.error("usage : projet-vers-banc.ts <export> <banc de sortie> <projet> [--titre …] [--modele …] [--verifier]"); process.exit(2); }

/** Le nom sans dossier ni extension, en minuscules : `IMG_1.jpeg` (la base) et `IMG_1.jpg` (le fichier) sont la même photo. */
const souche = soucheDuNom;
/** Le banc nomme ses fichiers « NNN-nom.jpg » et prend les trois premiers caractères comme identifiant (`idDe` du rejeu). */
const LARGEUR_ID = 3;
const V1024 = 1024, V320 = 320, LUMINANCE_PX = 256;

async function main(): Promise<void> {
  /* ── 1. le catalogue, dans l'ordre de l'éditeur (date, puis nom ; sans date à la fin) ── */
  const brutes = liste(lire(path.join(exportDir, "photos.json"))).map(objet);
  const originaux = fs.readdirSync(path.join(exportDir, "photos"));
  const fichierOriginal = new Map(originaux.map((f) => [souche(f), f]));
  const cat = new Map<string, PhotoMaq>();
  const empreinte = new Map<string, string>();
  for (const p of brutes) {
    const id = String(p.id), nom = String(p.nom_origine);
    const lat = nombre(p.gps_lat), lon = nombre(p.gps_lon);
    cat.set(id, {
      id, nom, l: Number(p.largeur), h: Number(p.hauteur), date: chaine(p.prise_le),
      personne: "", lien: null, type: "atelier", coeur: false, signalee: false, autresMagazines: [], nouvelle: false, vignette: null,
      ville: chaine(p.lieu_ville), pays: null, gps: lat !== null && lon !== null ? { lat, lon } : null,
    });
    const e = chaine(p.empreinte);
    if (e) empreinte.set(id, e);
  }
  const ordre = [...cat.values()].sort((a, b) => (a.date === b.date ? (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0) : a.date === null ? 1 : b.date === null ? -1 : a.date < b.date ? -1 : 1));
  if (ordre.length > 10 ** LARGEUR_ID - 1) throw new Error(`plus de ${10 ** LARGEUR_ID - 1} photos : le banc ne sait pas les nommer`);
  const fichierDe = new Map(ordre.map((p, i) => [p.id, `${String(i + 1).padStart(LARGEUR_ID, "0")}-${souche(p.nom)}.jpg`]));
  const parSouche = new Map(ordre.map((p) => [souche(p.nom), p.id]));
  const catalogue: Catalogue = cat;

  /* ── 2. les mesures locales (facultatives) : la Lecture de l'éditeur ── */
  const fMes = path.join(exportDir, "mesures", "mesures.json");
  /* `--sans-mesures` : comme un onglet où les mesures locales n'ont pas tourné (la trace d'une analyse le dit) */
  const mesBrut = fs.existsSync(fMes) && !ARGS.includes("--sans-mesures") ? objet(lire(fMes)) : {};
  const mesures: Record<string, Mesure> = {};
  const floues: string[] = [];
  for (const [nom, m0] of Object.entries(objet(mesBrut.photos))) {
    const id = parSouche.get(souche(nom));
    if (!id) continue;
    const m = objet(m0);
    const z = objet(m.zone);
    const lumi = objet(m.lumi);
    mesures[id] = {
      nettete: Number(m.nettete), dhash: empreinte.get(id) ?? "",
      ...(m.zone ? { zone: { x: Number(z.x), y: Number(z.y), l: Number(z.l), h: Number(z.h) } } : {}),
      ...(m.lumi ? { lumi: { moyenne: Number(lumi.moyenne), noirs: Number(lumi.noirs), blancs: Number(lumi.blancs) } } : {}),
      ...(Array.isArray(m.palette) ? { palette: m.palette.map(String) } : {}),
      ...(nombre(m.aplats) !== null ? { aplats: Number(m.aplats) } : {}),
      ...(nombre(m.netteteSujet) !== null ? { netteteSujet: Number(m.netteteSujet) } : {}),
      ...(typeof m.chaleur === "string" ? { chaleur: m.chaleur } : {}),
    };
    if (liste(m.tags).includes("floue")) floues.push(id);
  }
  const rangDe = new Map(ordre.map((p, i) => [p.id, i]));
  floues.sort((a, b) => rangDe.get(a)! - rangDe.get(b)!);
  const piles: Pile[] = liste(mesBrut.piles).map(objet).map((p) => ({
    tete: parSouche.get(souche(String(p.tete))) ?? "", autres: liste(p.autres).map((n) => parSouche.get(souche(String(n))) ?? "").filter(Boolean),
    raison: p.raison === "doublon" ? "doublon" as const : "rafale" as const,
  })).filter((p) => p.tete && p.autres.length);
  const zones: Lecture["zones"] = {};
  for (const [id, m] of Object.entries(mesures)) if (m.zone) zones[id] = m.zone;
  const lecture: Lecture = { floues, piles, mesurees: Object.keys(mesures).length, zones, mesures };

  /* ── 3. la lecture IA, reliée comme dans l'éditeur ── */
  const lu = lireLectureIA(fs.readFileSync(path.join(exportDir, "lecture-ia.json"), "utf8"));
  if (!lu.ok) throw new Error(`lecture IA refusée : ${lu.phrase}`);
  /* 01/12 (DA-19) : les motifs lus à part, fondus dans la lecture comme une lecture v6 les porterait (un motif déjà lu prime) */
  const fMotifs = option("--motifs");
  let lectureIA = lu.lecture;
  if (fMotifs) {
    const parNom = new Map(Object.keys(lectureIA.photos).map((k) => [souche(k), k]));
    const photosIA: Record<string, PhotoIA> = { ...lectureIA.photos };
    let n = 0;
    for (const [nom, m] of Object.entries(objet(objet(lire(fMotifs)).photos))) {
      const k = parNom.get(souche(nom)), mot = normaliserMotif(m);
      if (!k || !mot || photosIA[k].motif) continue;
      photosIA[k] = { ...photosIA[k], motif: mot };
      n++;
    }
    lectureIA = { ...lectureIA, version: VERSION_LECTURE_IA_6, photos: photosIA };
    console.log(`motifs fondus : ${n} (${fMotifs})`);
  }
  const reliee: LectureIAReliee = relierLectureIA(lectureIA, catalogue);
  if (reliee.manquantes.length) console.log(`lecture IA : ${reliee.manquantes.length} nom(s) sans photo : ${reliee.manquantes.join(", ")}`);

  /* ── 4. le banc ── */
  const S = path.join(bancDir, "sorties", projet);
  const nets = ordre.map((p) => mesures[p.id]?.netteteSujet ?? mesures[p.id]?.nettete).filter((v): v is number => typeof v === "number" && v > 0).sort((a, b) => a - b);
  /* sans aucune mesure, l'éditeur prend une netteté relative de 1 ; le banc divise par la médiane : une médiane de 1 et des nettetés de 1 */
  const mediane = nets.length ? nets[Math.floor(nets.length / 2)] : 1;
  const dec = decoupage(catalogue);
  const photosBanc = ordre.map((p) => {
    const m = mesures[p.id];
    const zone = (lecture.zones[p.id] ?? m?.zone ?? null);
    return {
      fichier: fichierDe.get(p.id), id: p.id, nom: p.nom,
      c1: { l: p.l, h: p.h, date: p.date, dateEstimee: null, numeroGalerie: null, ville: p.ville ?? null, gps: p.gps ?? null },
      c2: {
        /* sans mesure, le banc lirait une netteté nulle là où l'éditeur prend la médiane : on écrit la médiane (netteté relative 1) */
        nettete: typeof (m?.netteteSujet ?? m?.nettete) === "number" ? m!.nettete : mediane,
        ...(m?.netteteSujet !== undefined ? { netteteSujet: m.netteteSujet } : {}),
        dhash: m?.dhash || empreinte.get(p.id) || null, visages: (m?.visages ?? []).map((v) => ({ x: v.x, y: v.y, l: v.l, h: v.h })),
        zone, palette: m?.palette ?? [], chaleur: m?.chaleur ?? null,
        nouvelles: { zoneCalme: { ou: bandeCalme(m?.chaleur, zone) } },
      },
    };
  });
  ecrire(path.join(S, "passe-1", "photos.json"), photosBanc);

  const f = (id: string) => fichierDe.get(id)!;
  const moments = new Map<string, string[]>();
  for (const p of ordre) { const r = p.date ? dec.moment.get(p.id) : undefined; if (r) moments.set(r.cle, [...(moments.get(r.cle) ?? []), f(p.id)]); }
  ecrire(path.join(S, "passe-1", "ensembles.json"), {
    dossier: projet, photos: ordre.length, medianeNettete: mediane,
    moments: [...moments].map(([cle, ph]) => ({ cle, photos: ph, n: ph.length })),
    doublons: piles.filter((p) => p.raison === "doublon").map((p) => ({ garder: f(p.tete), autres: p.autres.map(f) })),
    rafales: piles.filter((p) => p.raison === "rafale").map((p) => ({ garder: f(p.tete), autres: p.autres.map(f) })),
    floues: floues.map(f),
  });

  /* la lecture IA, partagée comme le banc la range : planche et regard (passe 1), complément (passe 2) */
  const ia: J[] = [];
  const comp: Record<string, J> = {};
  for (const p of ordre) {
    const x: PhotoIA | undefined = reliee.photos.get(p.id);
    if (!x || !(x.role || x.sujet)) continue;
    ia.push({
      fichier: f(p.id),
      planche: { role: x.role?.role ?? null, sujet: x.sujet ?? null, interet: x.role?.interet ?? 0.5, plan: x.plan ?? null, moment_journee: x.moment_journee ?? null, ambiance: x.ambiance ?? null, personnes: x.personnes ?? null },
      regard: { couverture: !!x.role?.couverture, lieu: x.lieu && x.lieu.source === "ia" && x.lieu.preuve === "panneau" ? x.lieu.nom : "", recadrage: x.regard?.recadrage ?? "" },
    });
    const k: J = {};
    if (x.personnes_nombre !== undefined || x.sujet_special !== undefined || x.force_image !== undefined || x.pose !== undefined || x.geste !== undefined || x.insolite !== undefined)
      k.planche = { personnes_nombre: x.personnes_nombre ?? null, sujet_special: x.sujet_special ?? "aucun", force_image: x.force_image ?? null, pose: x.pose ?? null, geste: x.geste === true, insolite: x.insolite === true };
    if (x.expression !== undefined || x.yeux_fermes !== undefined || x.point_accroche !== undefined || x.regard_vers !== undefined)
      k.regard = { expression: x.expression ?? null, yeux_fermes: x.yeux_fermes ?? null, point_accroche: x.point_accroche === true, regard: x.regard_vers ?? null };
    if (x.couverture_classee) k.couverture = { rang: x.couverture_classee.rang };
    if (x.motif) k.motif = x.motif;
    if (Object.keys(k).length) comp[f(p.id)] = k;
  }
  ecrire(path.join(S, "passe-1", "ia.json"), { photos: ia });
  ecrire(path.join(S, "passe-2", "ia-complement.json"), { photos: comp });
  const v = reliee.source.voyage;
  const idParNom = (n: string) => parSouche.get(souche(n));
  ecrire(path.join(S, "passe-1", "voyage.json"), v ? {
    ou: { pays: v.ou.pays }, type_voyage: v.type_voyage, qui: { type: v.qui.type }, profil: v.profil,
    chapitres: v.chapitres.map((c, i) => ({ numero: i + 1, titre: c.titre, photos: c.photos.map(idParNom).filter((x): x is string => !!x).map(f) })),
  } : {});
  if (reliee.source.lieux) {
    const l = reliee.source.lieux;
    ecrire(path.join(bancDir, "compositeur", "lieux-chapitres.json"), {
      noms_lus: l.noms, chapitres: l.chapitres,
      sans_date: l.sansDate.map((s) => ({ fichier: idParNom(s.photo) ? f(idParNom(s.photo)!) : null, chapitre: s.chapitre, raison: s.raison })),
      reperes: [],
    });
  }
  /* le titre (D30 : un fait, le nom du projet) et ce que le dossier sait de plus : la fiche part vide (« la machine propose ») */
  const titre = option("--titre") ?? "";
  const modele = option("--modele");
  ecrire(path.join(S, "passe-1", "projet.json"), { fiche: {}, titre, modeleCouverture: modele ?? null, style: "propose", lieux: !!reliee.source.lieux });
  ecrire(path.join(S, "compo", "passe-10", "tout-garder", "trame.json"), { titre });

  /* ── 5. les images : 1024 et 320 px (rendu), 256 px (luminance) ── */
  const C = path.join(bancDir, "cache", projet), CL = path.join(bancDir, "compositeur", "cache", projet);
  for (const d of [path.join(C, "v1024"), path.join(C, "v320"), CL]) fs.mkdirSync(d, { recursive: true });
  for (const p of ordre) {
    const o = fichierOriginal.get(souche(p.nom));
    if (!o) { console.log(`sans original : ${p.nom}`); continue; }
    const src = path.join(exportDir, "photos", o);
    const cible = f(p.id);
    if (!fs.existsSync(path.join(C, "v1024", cible))) await sharp(src).rotate().resize(V1024, V1024, { fit: "inside" }).jpeg({ quality: 85 }).toFile(path.join(C, "v1024", cible));
    if (!fs.existsSync(path.join(C, "v320", cible))) await sharp(src).rotate().resize(V320, V320, { fit: "inside" }).jpeg({ quality: 80 }).toFile(path.join(C, "v320", cible));
    const lum = path.join(CL, `${cible.slice(0, LARGEUR_ID)}.jpg`);
    if (!fs.existsSync(lum)) await sharp(src).rotate().resize(LUMINANCE_PX, LUMINANCE_PX, { fit: "inside" }).jpeg({ quality: 85 }).toFile(lum);
  }
  console.log(`banc écrit : ${S} (${ordre.length} photos, ${Object.keys(mesures).length} mesurées, ${ia.length} lues par l'IA, ${piles.length} piles, ${floues.length} floues)`);

  /* ── 6. la preuve : le chemin de l'éditeur et celui du banc rendent le même magazine ── */
  if (ARGS.includes("--verifier")) {
    const lums = new Map<string, Luminance>();
    for (const p of ordre) {
      const fl = path.join(CL, `${f(p.id).slice(0, LARGEUR_ID)}.jpg`);
      if (!fs.existsSync(fl)) continue;
      const N = 64, W = N + 1;
      const { data } = await sharp(fl).rotate().resize(N, N, { fit: "fill" }).greyscale().raw().toBuffer({ resolveWithObject: true });
      const s = new Float64Array(W * W), s2 = new Float64Array(W * W);
      for (let y = 0; y < N; y++) {
        let l1 = 0, l2 = 0;
        for (let xx = 0; xx < N; xx++) { const val = data[y * N + xx] / 255; l1 += val; l2 += val * val; s[(y + 1) * W + xx + 1] = s[y * W + xx + 1] + l1; s2[(y + 1) * W + xx + 1] = s2[y * W + xx + 1] + l2; }
      }
      lums.set(p.id, { w: N, h: N, s, s2 });
    }
    const e: EntreeCompo = entreeDepuisEditeur({
      catalogue, lecture, lectureIA: reliee, ecarteesAtelier: new Set(), fiche: { taille: "machine" }, titre, quand: "2026-11-18T00:00:00.000Z",
      luminances: lums, couverture: null, modeleCouverture: modele ?? null, marques: { coeurs: [], gardees: ARGS.includes("--toutes-gardees") ? ordre.map((p) => p.id) : [] }, reglages: REGLAGES_EDITEUR,
    });
    const r = composer(e);
    ecrire(path.join(bancDir, "preuve-editeur.json"), empreinteDe(r, (id) => cat.get(id)?.nom ?? id));
    console.log(`chemin de l'éditeur : ${r.pages} pages, ${r.selection.compte.posee} posées, ${r.selection.compte.couverture} couverture, ${r.selection.compte.reserve} réserve, ${r.controle.fautes.length} fautes, ${r.controle.signaux.length} signaux`);
    console.log(`preuve écrite : ${path.join(bancDir, "preuve-editeur.json")} (à comparer à la même empreinte du rejeu : compositeur-rejeu.ts --preuve)`);
  }
}

void main();
