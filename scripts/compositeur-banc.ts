/**
 * LE CHARGEMENT D'UN BANC du compositeur (03/12/2026) : ce que `compositeur-rejeu.ts` lisait en tête, sorti pour que le banc A/B
 * (`scripts/banc-ab.ts`) rejoue EXACTEMENT les mêmes entrées. Aucun changement de logique : la fonction `entree()` du rejeu, paramétrée
 * par le dossier du banc et le projet. Lecture seule ; aucun réseau, aucun appel d'IA.
 *
 *   <banc>/sorties/<projet>/passe-1/{photos,ia,voyage,ensembles}.json (+ projet.json pour un projet exporté de l'éditeur)
 *   <banc>/sorties/<projet>/passe-2/ia-complement.json (facultatif)
 *   <banc>/sorties/<projet>/compo/<passe>/tout-garder/trame.json (le titre et le style de référence)
 *   <banc>/compositeur/lieux-chapitres.json (facultatif), <banc>/compositeur/cache/<projet>/<id>.jpg (luminances)
 *   <banc>/cache/<projet>/v1024 et v320 (les vignettes)
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { lieuDuVoyage } from "@/lib/mise-en-page/compositeur/fiche";
import type { EntreeCompo, LieuxChapitres, Luminance, PhotoCompo, Voyage, Fiche } from "@/lib/mise-en-page/compositeur";
import type { StyleMagazine } from "@/lib/mise-en-page/style";
import { carteSaillance, chaleurCompacte } from "@/lib/mise-en-page/editeur/saillance";
import { netteteDuSujet } from "@/lib/mise-en-page/compositeur/notesJustes";

type J = Record<string, unknown>;
const lire = (f: string): J => JSON.parse(fs.readFileSync(f, "utf8")) as J;
const objet = (v: unknown): J => (v && typeof v === "object" ? (v as J) : {});
const liste = (v: unknown): J[] => (Array.isArray(v) ? (v as J[]) : []);
const chaine = (v: unknown): string | null => (typeof v === "string" ? v : null);
const nombre = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const idDe = (fichier: string) => fichier.slice(0, 3);

export type Banc = {
  banc: string; projet: string;
  entrees: string; cache: string; v1024: string; v320: string; projetJson: string | null;
  /** id de photo → nom de fichier de la vignette */
  fichierDe: Map<string, string>;
  /** La fiche de départ : celle du projet exporté (vide : « la machine propose »), sinon le road trip du projet de test du banc. */
  ficheDeBase: Fiche;
};

export function ouvrirBanc(banc: string, projet: string): Banc {
  const entrees = path.join(banc, "sorties", projet, "passe-1");
  const projetJson = fs.existsSync(path.join(entrees, "projet.json")) ? path.join(entrees, "projet.json") : null;
  return {
    banc, projet, entrees, projetJson,
    cache: path.join(banc, "compositeur", "cache", projet), v1024: path.join(banc, "cache", projet, "v1024"), v320: path.join(banc, "cache", projet, "v320"),
    fichierDe: new Map(liste(lire(path.join(entrees, "photos.json"))).map((p) => [idDe(String(p.fichier)), String(p.fichier)])),
    ficheDeBase: projetJson ? (objet(lire(projetJson).fiche) as Fiche) : { theme: "road_trip" },
  };
}

/** Les entrées du banc dans la forme du compositeur : la fonction `entree()` de `compositeur-rejeu.ts`, à l'identique. */
export function entreeDuBanc(b: Banc, passe = "passe-10"): Omit<EntreeCompo, "fiche" | "couverture"> {
  const ENTREES = b.entrees, REF = path.join(b.banc, "sorties", b.projet, "compo", passe), PROJET = b.projetJson;
  const photos = liste(lire(path.join(ENTREES, "photos.json")));
  const ia = new Map(liste(lire(path.join(ENTREES, "ia.json")).photos).map((x) => [String(x.fichier), x]));
  const voyageB = lire(path.join(ENTREES, "voyage.json"));
  const ens = lire(path.join(ENTREES, "ensembles.json"));
  const medNet = nombre(ens.medianeNettete) ?? 4000;
  const momentDe = new Map<string, string>();
  for (const m of liste(ens.moments)) for (const f of liste(m.photos)) momentDe.set(String(f), String(m.cle));
  const doublons = new Set(liste(ens.doublons).flatMap((d) => liste(d.autres).map(String)));
  const floues = new Set(liste(ens.floues).map(String));
  const iouB = (a: number[], c: number[]) => {
    const x0 = Math.max(a[0], c[0]), y0 = Math.max(a[1], c[1]), x1 = Math.min(a[0] + a[2], c[0] + c[2]), y1 = Math.min(a[1] + a[3], c[1] + c[3]);
    const i = Math.max(0, x1 - x0) * Math.max(0, y1 - y0), u = a[2] * a[3] + c[2] * c[3] - i;
    return u > 0 ? i / u : 0;
  };
  const sortes: Record<string, "lieu" | "enseigne" | "autre"> = {};
  const fLc = path.join(b.banc, "compositeur", "lieux-chapitres.json");
  const lc = fs.existsSync(fLc) ? lire(fLc) : {};
  for (const n of liste(lc.noms_lus)) sortes[String(n.nom).toUpperCase()] = n.sorte as "lieu" | "enseigne" | "autre";
  const fComp = path.join(b.banc, "sorties", b.projet, "passe-2", "ia-complement.json");
  const comp = fs.existsSync(fComp) ? objet(lire(fComp).photos) : {};
  const out: PhotoCompo[] = photos.map((p) => {
    const c1 = objet(p.c1), c2 = objet(p.c2);
    const f = String(p.fichier);
    const a = objet(ia.get(f)), pl = objet(a.planche), rg = objet(a.regard);
    const k = objet(comp[f]), kp = objet(k.planche), kr = objet(k.regard), kc = objet(k.couverture);
    const sansVisage = (v: unknown) => (v === "sans_visage" ? null : v);
    const vis: number[][] = liste(c2.visages).map((v) => [Number(v.x), Number(v.y), Number(v.l), Number(v.h)]);
    for (const x of liste(objet(c2.visagesTuiles).boites)) {
      const bb = [Number(x.x), Number(x.y), Number(x.l), Number(x.h)];
      if ((nombre(x.score) ?? 0) >= 0.6 && !vis.some((v) => iouB(bb, v) > 0.2)) vis.push(bb);
    }
    const z = c2.zone ? objet(c2.zone) : null;
    const nouv = objet(c2.nouvelles);
    const pers = chaine(pl.personnes);
    return {
      id: idDe(f), nom: String(p.nom), l: Number(c1.l), h: Number(c1.h), date: chaine(c1.date), dateEstimee: chaine(c1.dateEstimee),
      netteteRel: (nombre(c2.netteteSujet) || nombre(c2.nettete) || 0) / medNet,
      visages: vis.map((v) => ({ x: v[0], y: v[1], l: v[2], h: v[3] })),
      zone: z ? { x: Number(z.x), y: Number(z.y), l: Number(z.l), h: Number(z.h) } : null,
      palette: liste(c2.palette).map(String),
      calme: (chaine(objet(nouv.zoneCalme).ou) as PhotoCompo["calme"]) ?? null,
      moment: momentDe.get(f) ?? null,
      ecart: doublons.has(f) ? { raison: "doublon exact d'une autre photo du dépôt", regle: "S-020" } : floues.has(f) ? { raison: "floue", regle: "S-023" } : null,
      ia: a.planche ? {
        interet: nombre(pl.interet) ?? 0, role: chaine(pl.role), sujet: chaine(pl.sujet), plan: chaine(pl.plan) as never,
        personnes: (pers === "0" || pers === "1" || pers === "2" || pers === "groupe" ? pers : null),
        momentJournee: chaine(pl.moment_journee) as never, ambiance: chaine(pl.ambiance) as never,
        lieuLu: chaine(rg.lieu)?.trim() || null, couverture: !!rg.couverture,
        /* 03/12 (C25) : deux tags de la planche, lus seulement sous `accords` ; absents restent absents */
        ...(typeof pl.texte === "boolean" ? { texteLisible: pl.texte } : {}),
        ...(pl.candidate === "couverture" || pl.candidate === "pleine" || pl.candidate === "double" ? { candidate: pl.candidate } : {}),
        ...(k.planche ? {
          personnesNombre: nombre(kp.personnes_nombre), sujetSpecial: kp.sujet_special === "animal" || kp.sujet_special === "document" ? kp.sujet_special : null,
          forceImage: nombre(kp.force_image), pose: kp.pose === "pose" || kp.pose === "spontane" ? kp.pose : null, geste: kp.geste === true, insolite: kp.insolite === true,
        } : {}),
        ...(k.regard ? {
          expression: sansVisage(kr.expression) as never, yeuxFermes: sansVisage(kr.yeux_fermes) as never, pointAccroche: kr.point_accroche === true, regardVers: sansVisage(kr.regard) as never,
        } : {}),
        ...(k.couverture ? { rangCouverture: nombre(kc.rang) } : {}),
        ...(chaine(k.motif) ? { motif: chaine(k.motif) } : {}),
        /* 03/12 nuit (lecture v7, lue seulement sous `recit` et `titresJustes`) : le type d'endroit et la même vue, quand la lecture les porte */
        ...(chaine(pl.type_endroit ?? k.type_endroit) ? { typeEndroit: chaine(pl.type_endroit ?? k.type_endroit) } : {}),
        ...(chaine(pl.meme_endroit_que ?? k.meme_endroit_que) ? { memeEndroitQue: idDe(chaine(pl.meme_endroit_que ?? k.meme_endroit_que)!) } : {}),
        /* 03/12 nuit (lecture v7 « v3-garder », lue seulement sous `notesJustes` et `coupesSures`) : un numéro de photo vaut son id (« 008 ») */
        ...(nombre(pl.meme_endroit_que) !== null ? { memeEndroitQue: String(nombre(pl.meme_endroit_que)).padStart(3, "0") } : {}),
        ...lectureV7(pl, rg),
      } : null,
      chapitre: null,
      ...(chaine(c1.ville) ? { ville: chaine(c1.ville) } : {}),
      /* 03/12 nuit (GEO-01, GEO-02, lus seulement sous `recit`) : le GPS et le décalage horaire du fichier, quand le banc les a */
      ...(nombre(objet(c1.gps).lat) !== null && nombre(objet(c1.gps).lon) !== null ? { gps: { lat: nombre(objet(c1.gps).lat)!, lon: nombre(objet(c1.gps).lon)! } } : {}),
      ...(chaine(c1.decalage) ? { decalage: chaine(c1.decalage) } : {}),
      empreinte: chaine(c2.dhash), numeroGalerie: nombre(c1.numeroGalerie), chaleur: chaine(c2.chaleur), recadrageConseil: chaine(rg.recadrage) || null,
      /* 03/12 nuit (CG-94, lue seulement sous `notesJustes`) : la netteté du sujet que l'éditeur a mesurée (visage ou zone) ; sans elle,
         `completerNetteteSujet` la mesure sur la vignette */
      ...(nombre(c2.netteteSujet) ? { netteteSujetMesuree: nombre(c2.netteteSujet), netteteSujetSource: "le visage ou la zone de l'éditeur" } : {}),
    };
  });
  const voyage: Voyage = {
    pays: lieuDuVoyage({ regions: (Array.isArray(objet(voyageB.ou).regions) ? (objet(voyageB.ou).regions as unknown[]) : []).filter((x): x is string => typeof x === "string"), pays: chaine(objet(voyageB.ou).pays) }), type: chaine(voyageB.type_voyage), qui: chaine(objet(voyageB.qui).type), profil: chaine(voyageB.profil) as Voyage["profil"],
    chapitres: liste(voyageB.chapitres).map((c) => ({ numero: Number(c.numero), titre: String(c.titre), photos: liste(c.photos).map((f) => idDe(String(f))) })),
  };
  const reperes = new Map(liste(lc.reperes).map((r) => [String(r.label), String(r.fichier)]));
  const lieux: LieuxChapitres = { sorte: sortes, sansDate: {}, ancre: {}, chapitres: {} };
  const proj = PROJET ? lire(PROJET) : null;
  for (const s of liste(lc.sans_date)) {
    const f = chaine(s.fichier), ch = Number(s.chapitre);
    if (!f || !(ch > 0)) continue;
    lieux.sansDate[idDe(f)] = ch;
    const m = /C\d+-\d+/.exec(String(s.raison ?? ""));
    const rep = m ? reperes.get(m[0]) : undefined;
    if (rep) lieux.ancre[idDe(f)] = idDe(rep);
  }
  for (const c of liste(lc.chapitres)) lieux.chapitres[Number(c.numero)] = { lieu: String(c.lieu ?? ""), preuve: c.preuve as "panneau" | "reconnu" | "aucune", detail: String(c.detail ?? "") };
  const ref = lire(path.join(REF, "tout-garder", "trame.json"));
  const style = objet(ref.style);
  return {
    photos: out, voyage, lieux: proj && !proj.lieux ? null : lieux, titre: String(ref.titre ?? ""), piles: liste(ens.rafales).length + liste(ens.doublons).length,
    ...(proj && proj.style === "propose" ? {} : { style: style.paire ? ({ paire: String(style.paire), couleurs: objet(style.couleurs) } as StyleMagazine) : null }),
    ...(proj && chaine(proj.modeleCouverture) ? { modeleCouverture: chaine(proj.modeleCouverture) } : {}),
    quand: "2026-11-18T00:00:00.000Z",
  };
}

type B4 = [number, number, number, number];
const boite4 = (v: unknown): B4 | null => (Array.isArray(v) && v.length === 4 && v.every((x) => typeof x === "number" && Number.isFinite(x)) ? (v as B4) : null);
/** 03/12 nuit (lecture v7 « v3-garder ») : les champs de la planche et du regard fin, tels quels, seulement quand ils sont lus (absents sinon). */
function lectureV7(pl: J, rg: J): Partial<NonNullable<PhotoCompo["ia"]>> {
  const out: Partial<NonNullable<PhotoCompo["ia"]>> = {};
  if (chaine(pl.role_narratif)) out.roleNarratif = chaine(pl.role_narratif);
  if (nombre(pl.personnes_voyage) !== null) out.personnesVoyage = nombre(pl.personnes_voyage);
  if (nombre(pl.de_dos) !== null) out.deDos = nombre(pl.de_dos);
  if (chaine(pl.lumiere)) out.lumiere = chaine(pl.lumiere);
  if (typeof pl.flore === "boolean") out.flore = pl.flore;
  if (chaine(pl.activite)) out.activite = chaine(pl.activite);
  if (nombre(rg.taille_personne) !== null) out.taillePersonne = nombre(rg.taille_personne);
  if (Array.isArray(rg.garder)) out.garder = liste(rg.garder).map((g) => ({ quoi: String(g.quoi ?? "objet"), boite: boite4(g.boite), rang: g.rang === "principal" ? "principal" as const : "secondaire" as const })).filter((g): g is { quoi: string; boite: B4; rang: "principal" | "secondaire" } => !!g.boite);
  if (Array.isArray(rg.defauts)) out.defauts = liste(rg.defauts).map((d) => ({ type: String(d.type ?? "defaut"), boite: boite4(d.boite), enlevable: d.enlevable === true }));
  if (rg.recadrage_propose && boite4(objet(rg.recadrage_propose).boite)) out.recadragePropose = { boite: boite4(objet(rg.recadrage_propose).boite)!, raison: String(objet(rg.recadrage_propose).raison ?? "") };
  return out;
}

/** CG-94 (N1) : la netteté du SUJET des photos qui n'en ont pas (vignette de 1024 px en gris) : dans les boîtes « principal » à garder,
 *  sinon dans le meilleur dixième des cases 8 × 8 (`netteteDuSujet`). Rend le nombre de photos mesurées. */
export async function completerNetteteSujet(b: Banc, photos: readonly PhotoCompo[]): Promise<number> {
  let n = 0;
  for (const p of photos) {
    if (typeof p.netteteSujetMesuree === "number") continue;
    const f = path.join(b.v1024, b.fichierDe.get(p.id) ?? "");
    if (!fs.existsSync(f)) continue;
    const { data, info } = await sharp(f).rotate().greyscale().raw().toBuffer({ resolveWithObject: true });
    const boites = (p.ia?.garder ?? []).filter((g) => g.rang === "principal").map((g) => g.boite);
    const m = netteteDuSujet(data, info.width, info.height, boites.length ? boites : null);
    p.netteteSujetMesuree = m.valeur;
    p.netteteSujetSource = m.source;
    n++;
  }
  return n;
}

/** P2-05 : la luminance des photos du banc (64 × 64, images intégrales), comme `chargerLuminances` du poseur. */
export async function luminancesDuBanc(b: Banc, ids: string[]): Promise<Map<string, Luminance>> {
  const out = new Map<string, Luminance>();
  const N = 64, W = N + 1;
  for (const id of ids) {
    const f = path.join(b.cache, `${id}.jpg`);
    if (!fs.existsSync(f)) continue;
    const { data } = await sharp(f).rotate().resize(N, N, { fit: "fill" }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const s = new Float64Array(W * W), s2 = new Float64Array(W * W);
    for (let y = 0; y < N; y++) {
      let l1 = 0, l2 = 0;
      for (let x = 0; x < N; x++) { const v = data[y * N + x] / 255; l1 += v; l2 += v * v; s[(y + 1) * W + x + 1] = s[y * W + x + 1] + l1; s2[(y + 1) * W + x + 1] = s2[y * W + x + 1] + l2; }
    }
    out.set(id, { w: N, h: N, s, s2 });
  }
  return out;
}

/** CG-07 : la carte de chaleur recalculée comme l'éditeur la mesure (`--chaleur` du rejeu) pour les photos qui n'en ont pas. */
export async function completerChaleur(b: Banc, photos: readonly PhotoCompo[]): Promise<number> {
  let n = 0;
  for (const p of photos) {
    if (p.chaleur) continue;
    const f = path.join(b.v1024, b.fichierDe.get(p.id) ?? "");
    if (!fs.existsSync(f)) continue;
    const { data, info } = await sharp(f).resize(256, 256, { fit: "inside" }).greyscale().raw().toBuffer({ resolveWithObject: true });
    p.chaleur = chaleurCompacte(carteSaillance(data, info.width, info.height));
    n++;
  }
  return n;
}
