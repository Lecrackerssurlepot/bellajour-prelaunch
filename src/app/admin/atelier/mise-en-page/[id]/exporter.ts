/**
 * L'export d'un magazine vers Affinity (T7) — côté NAVIGATEUR : `magazine.idml`
 * + `Links/` (les originaux des seules photos POSÉES, sous leur nom d'origine)
 * + `photos-utilisees.txt` + `photos-non-utilisees.txt`.
 *
 * Aucune écriture en base, aucun tiers : les originaux sont lus dans le coffre
 * par leurs adresses signées (celles de la route de lecture, relue si elles
 * ont expiré) et vont soit directement dans un dossier choisi (Chrome, Edge :
 * `showDirectoryPicker`), soit dans un zip téléchargé (`fflate`, `paquet.ts`).
 *
 * Trois points qui ne se devinent pas :
 * - le sélecteur de dossier s'ouvre AVANT tout `await` (activation utilisateur
 *   fraîche) : `choisirDestination()` est donc une étape à part, appelée dans
 *   le gestionnaire du clic, PUIS `exporter()` ;
 * - Affinity n'a pas retrouvé les liens relatifs (essai de Mathias) : les liens
 *   de l'IDML sont ABSOLUS (`file:` + le dossier que l'utilisateur donne, qui
 *   est celui où le paquet vit ou sera décompressé) ;
 * - l'orientation EXIF est relue DANS LES OCTETS de chaque original, jamais
 *   crue sur la base (voir `exporterPur.ts`, en tête).
 *
 * Une photo illisible (404 au coffre après la rétention, adresse refusée) ne
 * fait pas échouer l'export : elle est listée, son cadre est vide dans l'IDML.
 * `exporter` ne lève jamais : il rend un résultat typé.
 */

import { construireIdml, construireIdmlCouverture, contoursHorsIdml, formesHorsIdml, famillesDesTextes, detoureesIdml, detouragesHorsIdml, floutesIdml, photosUtilisees, DETOURAGE_IDML } from "@/lib/mise-en-page/idml";
import { jpegFloute, pngDetoure } from "./dessinPhoto";
import { avecLieuxParDefaut } from "@/lib/mise-en-page/editeur";
import type { Magazine } from "@/lib/mise-en-page/magazine";
import { zipperExport, zipperIdml } from "@/lib/mise-en-page/paquet";
import { adressesEncoreValables, chargerCatalogue, type CatalogueCharge, type SourceCatalogue } from "./chargerCatalogue";
import {
  decisionOrientation,
  dimensionsStockees,
  cibleDuChoix,
  dossierAbsolu,
  dossierPropose,
  listesExport,
  nomDeZip,
  nomsDesLiensExport,
  parentDe,
  photosPourIdml,
  type DecisionOrientation,
  type Indisponible,
} from "./exporterPur";

/* ─────────────────────────── le dossier mémorisé ─────────────────────────── */

const CLE_PARENT = "bj-mep-dossier-parent";

/** Le dossier des projets donné la dernière fois (localStorage), sinon test-idml du Bureau. Jamais d'exception. */
export function parentMemorise(): string {
  let parent = "";
  try { parent = window.localStorage.getItem(CLE_PARENT) ?? ""; } catch { /* stockage refusé : dossier par défaut */ }
  return parentDe(dossierPropose(parent, "x"));
}
export function memoriserDossier(dossier: string): void {
  const parent = parentDe(dossier);
  if (!parent) return;
  try { window.localStorage.setItem(CLE_PARENT, parent); } catch { /* stockage refusé : on reproposera le défaut */ }
}

/* ─────────────────────────── la destination ─────────────────────────── */

type OptionsPicker = { id?: string; mode?: "read" | "readwrite"; startIn?: string };
type AvecPicker = { showDirectoryPicker(o?: OptionsPicker): Promise<FileSystemDirectoryHandle> };

/** Chrome et Edge, testé à l'exécution (jamais par l'UA). */
export function peutEcrireDansUnDossier(): boolean {
  return typeof window !== "undefined" && typeof (window as unknown as AvecPicker).showDirectoryPicker === "function";
}

export type Destination = { type: "dossier"; dossier: FileSystemDirectoryHandle } | { type: "zip" };

/**
 * Ouvre le sélecteur de dossier si le navigateur le sait, sinon choisit le zip.
 * ⚠️ À appeler DIRECTEMENT dans le gestionnaire de clic, avant tout `await`.
 * Rend `null` si l'utilisateur ferme le sélecteur (il a changé d'avis : aucun
 * export ne part).
 */
export async function choisirDestination(): Promise<Destination | null> {
  if (!peutEcrireDansUnDossier()) return { type: "zip" };
  try {
    const dossier = await (window as unknown as AvecPicker).showDirectoryPicker({ id: "bellajour-mise-en-page", mode: "readwrite", startIn: "desktop" });
    return { type: "dossier", dossier };
  } catch {
    return null;
  }
}

/* ─────────────────────────── le résultat ─────────────────────────── */

export type ProgressionExport = {
  /** Photos traitées (lues) sur le total à lire ; la dernière étape (assemblage) ne compte pas dans `fait`. */
  fait: number;
  total: number;
  /** Le nom de la photo qui vient d'être traitée, null pendant l'assemblage. */
  photo: string | null;
};

export type ResultatExport =
  | {
      ok: true;
      livraison: "dossier" | "zip";
      /** Zip : le nom du fichier téléchargé ; il enveloppe le dossier du projet, à décompresser dans le dossier des projets. */
      nomZip: string | null;
      /** Le dossier absolu écrit dans les liens de l'IDML. */
      dossier: string;
      nbPhotos: number;
      indisponibles: Indisponible[];
      /** Noms des originaux stockés couchés (tag EXIF 5 à 8), à regarder en premier dans Affinity. */
      tournees: string[];
      /** Noms des photos dont les octets et la base ne donnent pas le même rapport (les octets ont servi). */
      ecartsDimensions: string[];
      /** Les photos dont les octets n'ont pas livré de dimensions (HEIC, WebP) : la base a servi. */
      dimensionsDeLaBase: string[];
      octets: number;
      /** Lot B : `couverture.idml` écrit (avec son dos), bloqué (la phrase), ou aucune couverture. */
      couverture: CouvertureExport;
      /** Habillage : les photos dont la version floutée n'a pas pu être fabriquée (leur cadre lie l'original net). */
      floutesManquees: string[];
      /** Habillage, D28 : le nombre de textes dont le contour ne part pas dans l'IDML (pas encore relu par Affinity ; le PDF le porte). */
      contoursHorsIdml: number;
      /** Détourage, D28 : les photos détourées que l'IDML porte entières (pas encore relu par Affinity ; le PDF les porte détourées). */
      detouragesHorsIdml: number;
      /** 02/12, D28 : les textes déformés dont l'échelle ou l'interligne ne part pas dans l'IDML (formeTexte.ts ; le PDF les porte). */
      formesHorsIdml: { echelles: number; interlignes: number };
      /** 02/12 : les familles choisies pour un texte (hors du style) : à installer comme celles du style. */
      famillesDesTextes: string[];
    }
  | { ok: false; raison: "annule" | "dossier_invalide" | "erreur"; message: string };

/** Lot B : la couverture d'un export. `bloquee` = le dos manque (jamais un dos inventé) : l'intérieur part seul. */
export type CouvertureExport = { etat: "ecrite"; dosMm: number } | { etat: "bloquee"; raison: string } | { etat: "aucune" };

/**
 * Lot B : ce que l'export fait de la couverture, et le magazine qu'il exporte. Sans dos, la couverture est retirée du
 * magazine exporté (ses photos ne partent pas dans Links/) et l'export le dit.
 */
export function couvertureDeLExport(magazine: Magazine, dosMm: number | null, raison: string | null): { magazine: Magazine; couverture: CouvertureExport } {
  if (!magazine.couverture) return { magazine, couverture: { etat: "aucune" } };
  if (dosMm === null) {
    const { couverture: _, ...sans } = magazine;
    void _;
    return { magazine: sans, couverture: { etat: "bloquee", raison: raison ?? "Dos inconnu" } };
  }
  return { magazine, couverture: { etat: "ecrite", dosMm } };
}

export type ArgumentsExport = {
  magazine: Magazine;
  /** Lot B : le dos de la couverture (null = inconnu : la couverture ne part pas) et la phrase qui dit pourquoi. */
  dosMm?: number | null;
  raisonDos?: string | null;
  catalogue: CatalogueCharge;
  /** Pour relire les adresses signées d'originaux quand elles ont expiré. */
  source: SourceCatalogue;
  /** Le dossier absolu saisi (« où je décompresse » / le dossier choisi). */
  dossier: string;
  destination: Destination;
  /** Titre du projet (nom du zip). */
  titre: string;
  onProgression?: (p: ProgressionExport) => void;
  signal?: AbortSignal;
};

async function ecrireDans(dossier: FileSystemDirectoryHandle, nom: string, octets: Uint8Array): Promise<void> {
  const poignee = await dossier.getFileHandle(nom, { create: true });
  const sortie = await poignee.createWritable();
  try {
    await sortie.write(new Blob([octets as BlobPart]));
  } finally {
    await sortie.close();
  }
}

export function telecharger(octets: Uint8Array, nom: string, type = "application/zip"): void {
  const url = URL.createObjectURL(new Blob([octets as BlobPart], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Combien d'originaux se lisent en même temps : borne technique, la bande passante fait le reste. */
const LECTURES_PARALLELES = 3;

const attendre = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

export type Lu = { octets: Uint8Array } | { indisponible: string };

/**
 * La lecture des originaux au coffre, partagée par l'export Affinity et l'export PDF : trois essais, une adresse
 * expirée (403) relit la route une fois, un 404 dit « absente ». `pret()` relit d'abord des adresses périmées
 * (écran ouvert depuis plus d'une heure).
 */
export function lecteurOriginaux(catalogue: CatalogueCharge, source: SourceCatalogue, signal?: AbortSignal): {
  catalogue: () => CatalogueCharge; pret: () => Promise<void>; lire: (id: string) => Promise<Lu>;
} {
  let cat = catalogue;
  const aborted = (): boolean => Boolean(signal?.aborted);
  let rafraichissement: Promise<boolean> | null = null;
  const rafraichir = (): Promise<boolean> => {
    rafraichissement ??= chargerCatalogue(source, signal).then((r) => {
      if (r.ok) cat = r;
      return r.ok;
    }).finally(() => { rafraichissement = null; });
    return rafraichissement;
  };
  const lire = async (id: string): Promise<Lu> => {
    for (let essai = 0; essai < 3; essai++) {
      if (aborted()) return { indisponible: "annulé" };
      const url = cat.originaux[id];
      if (!url) return { indisponible: "pas d'adresse signée (photo absente ou effacée)" };
      try {
        const rep = await fetch(url, { signal });
        if (rep.ok) return { octets: new Uint8Array(await rep.arrayBuffer()) };
        if (rep.status === 404 || rep.status === 410) return { indisponible: "absente du coffre (404)" };
        /* 403 : l'adresse a expiré en cours de route. On relit la route une fois, puis on réessaie. */
        if (rep.status === 403) { if (!(await rafraichir())) return { indisponible: "adresse refusée (403) et relecture impossible" }; continue; }
        await attendre(500 * (essai + 1));
      } catch {
        if (aborted()) return { indisponible: "annulé" };
        await attendre(500 * (essai + 1));
      }
    }
    return { indisponible: "lecture impossible après trois essais" };
  };
  return {
    catalogue: () => cat,
    pret: async () => { if (!adressesEncoreValables(cat, Date.now())) await rafraichir(); },
    lire,
  };
}

/** Lance `traiter` sur chaque élément, `LECTURES_PARALLELES` à la fois, jusqu'à l'annulation. */
export async function enParallele<T>(elements: readonly T[], traiter: (e: T) => Promise<void>, signal?: AbortSignal): Promise<void> {
  const file = [...elements];
  await Promise.all(Array.from({ length: Math.min(LECTURES_PARALLELES, file.length) }, async () => {
    for (let e = file.shift(); e !== undefined && !signal?.aborted; e = file.shift()) await traiter(e);
  }));
}

export async function exporter(args: ArgumentsExport): Promise<ResultatExport> {
  const { source, signal } = args;
  const { magazine, couverture } = couvertureDeLExport(args.magazine, args.dosMm ?? null, args.raisonDos ?? null);
  const annule = (): ResultatExport => ({ ok: false, raison: "annule", message: "Export annulé." });
  const aborted = (): boolean => Boolean(signal?.aborted);

  const dos = dossierAbsolu(args.dossier);
  if (!dos.ok) return { ok: false, raison: "dossier_invalide", message: dos.message };
  const dossier = dos.dossier;
  /* Le dossier choisi doit être le dossier des projets (on y crée celui du projet) ou celui du projet lui-même. */
  let enDossier: FileSystemDirectoryHandle | null = null;
  if (args.destination.type === "dossier") {
    const c = cibleDuChoix(args.destination.dossier.name, dossier);
    if (c.cas === "autre") return { ok: false, raison: "dossier_invalide", message: `Choisir le dossier « ${c.attendu} »` };
    enDossier = c.cas === "dedans" ? args.destination.dossier : null;
    if (c.cas === "creer") {
      try { enDossier = await args.destination.dossier.getDirectoryHandle(c.nom, { create: true }); }
      catch { return { ok: false, raison: "erreur", message: "Impossible de créer le dossier du projet." }; }
    }
  }
  memoriserDossier(dossier);

  try {
    const lecteur = lecteurOriginaux(args.catalogue, source, signal);
    const cat = (): CatalogueCharge => lecteur.catalogue();
    const parId = (): Map<string, CatalogueCharge["photos"][number]> => new Map(cat().photos.map((p) => [p.id, p]));
    const posees = photosUtilisees(magazine);
    const nomDe = (id: string): string => parId().get(id)?.nom ?? id;

    /* Les noms de Links/ : sur les seules photos posées, dans l'ordre du magazine, donc stables d'un export à l'autre. */
    const nomsLiens = nomsDesLiensExport(posees.map((id) => ({ id, nom: nomDe(id) })));
    await lecteur.pret();

    const total = posees.length;
    let fait = 0;
    const indisponibles: Indisponible[] = [];
    const decisions = new Map<string, DecisionOrientation>();
    const liens: { nomLien: string; octets: Uint8Array }[] = [];
    let octetsTotal = 0;
    const dossierLiens = enDossier ? await enDossier.getDirectoryHandle("Links", { create: true }) : null;
    const lire = lecteur.lire;
    /* habillage (01/12 soir) : les photos floutées dans au moins un cadre ; leurs octets sont gardés le temps d'en tirer la version floutée */
    const aDetourer = new Set(detoureesIdml(magazine, new Map(cat().photos.map((p) => [p.id, { id: p.id, nomLien: p.nom, l: p.l, h: p.h }]))).map((x) => x.photoId));
    const aFlouter = new Set(floutesIdml(magazine, new Map(cat().photos.map((p) => [p.id, { id: p.id, nomLien: p.nom, l: p.l, h: p.h }])), couverture.etat === "ecrite" ? couverture.dosMm : null).map((x) => x.photoId));
    const octetsGardes = new Map<string, Uint8Array>();

    const traiter = async (id: string): Promise<void> => {
      const nom = nomDe(id);
      const ph = parId().get(id);
      const lu = ph ? await lire(id) : { indisponible: "absente du catalogue" };
      if (aborted()) return;
      if ("indisponible" in lu) {
        indisponibles.push({ id, nom, raison: lu.indisponible });
      } else {
        /* L'orientation et la taille, relues dans LES OCTETS (jamais la base : voir exporterPur.ts). */
        const exifr = await import("exifr");
        const tag = await exifr.orientation(lu.octets).catch(() => undefined);
        decisions.set(id, decisionOrientation(dimensionsStockees(lu.octets), tag, { l: ph?.l ?? 1, h: ph?.h ?? 1 }));
        const nomLien = nomsLiens.get(id) ?? nom;
        if (aFlouter.has(id) || aDetourer.has(id)) octetsGardes.set(id, lu.octets);
        octetsTotal += lu.octets.byteLength;
        if (dossierLiens) await ecrireDans(dossierLiens, nomLien, lu.octets);
        else liens.push({ nomLien, octets: lu.octets });
      }
      fait += 1;
      args.onProgression?.({ fait, total, photo: nom });
    };

    args.onProgression?.({ fait: 0, total, photo: null });
    await enParallele(posees, traiter, signal);
    if (aborted()) return annule();

    /* L'assemblage : l'IDML d'abord construit (les cadres des photos illisibles restent vides), les listes ensuite. */
    const pret = avecLieuxParDefaut(magazine, new Map(cat().photos.map((p) => [p.id, p])));
    const pourIdml = photosPourIdml({ decisions, nomsLiens });
    /* habillage : IDML ne sait pas flouter une image ; chaque flou est APLATI dans un fichier de Links/ à part (« … - flou 12.5.jpg »), que
       le cadre flouté lie. Un flou qui n'a pas pu être fabriqué laisse l'original net, et le dit. */
    const floutesManquees: string[] = [];
    const prisLiens = new Set([...nomsLiens.values()].map((n) => n.toLowerCase()));
    for (const fl of floutesIdml(pret, pourIdml, couverture.etat === "ecrite" ? couverture.dosMm : null)) {
      if (aborted()) return annule();
      const octets = octetsGardes.get(fl.photoId);
      const image = octets ? await createImageBitmap(new Blob([octets as BlobPart]), { imageOrientation: "from-image" }).catch(() => null) : null;
      const rendu = image ? await jpegFloute(image, fl.sigmaPx) : null;
      image?.close();
      if (!rendu) { floutesManquees.push(nomDe(fl.photoId)); continue; }
      const base = (nomsLiens.get(fl.photoId) ?? fl.photoId).replace(/\.[^.]*$/, "");
      let nomLien = `${base} - flou ${fl.sigmaPx.toFixed(1)}.jpg`;
      for (let k = 2; prisLiens.has(nomLien.toLowerCase()); k++) nomLien = `${base} - flou ${fl.sigmaPx.toFixed(1)} (${k}).jpg`;
      prisLiens.add(nomLien.toLowerCase());
      pourIdml.set(fl.cle, { id: fl.cle, nomLien, l: rendu.l, h: rendu.h, tag: 1 });
      octetsTotal += rendu.octets.byteLength;
      if (dossierLiens) await ecrireDans(dossierLiens, nomLien, rendu.octets);
      else liens.push({ nomLien, octets: rendu.octets });
    }
    /* détourage (seulement quand l'IDML le porte, `DETOURAGE_IDML`, D28) : un PNG à transparence par photo et par masque, lié à la place */
    let detouresManques = 0;
    for (const dt of DETOURAGE_IDML ? detoureesIdml(pret, pourIdml) : []) {
      if (aborted()) return annule();
      const octets = octetsGardes.get(dt.photoId);
      const image = octets ? await createImageBitmap(new Blob([octets as BlobPart]), { imageOrientation: "from-image" }).catch(() => null) : null;
      const rendu = image ? await pngDetoure(image, dt.detourage, dt.sigmaPx) : null;
      image?.close();
      if (!rendu) { detouresManques++; continue; }
      const base = (nomsLiens.get(dt.photoId) ?? dt.photoId).replace(/\.[^.]*$/, "");
      let nomLien = `${base} - detoure.png`;
      for (let k = 2; prisLiens.has(nomLien.toLowerCase()); k++) nomLien = `${base} - detoure (${k}).png`;
      prisLiens.add(nomLien.toLowerCase());
      pourIdml.set(dt.cle, { id: dt.cle, nomLien, l: rendu.l, h: rendu.h, tag: 1 });
      octetsTotal += rendu.octets.byteLength;
      if (dossierLiens) await ecrireDans(dossierLiens, nomLien, rendu.octets);
      else liens.push({ nomLien, octets: rendu.octets });
    }
    octetsGardes.clear();
    const idml = zipperIdml(construireIdml(pret, pourIdml, { liens: { mode: "absolu", dossier } }));
    /* lot B : la couverture à part, mêmes liens (Links/ partagé), à côté de magazine.idml */
    const idmlCouverture = couverture.etat === "ecrite" && pret.couverture
      ? zipperIdml(construireIdmlCouverture(pret.couverture, pourIdml, { liens: { mode: "absolu", dossier }, dosMm: couverture.dosMm, style: pret.style }))
      : null;
    const listes = listesExport({
      utilisees: posees.map((id) => ({ id, nom: nomDe(id) })),
      catalogue: cat().photos.map((p) => ({ id: p.id, nom: p.nom })),
      nomsLiens,
      indisponibles,
    });
    const enTexte = (l: string[]): Uint8Array => new TextEncoder().encode(l.length ? `${l.join("\n")}\n` : "");

    let nomZip: string | null = null;
    if (enDossier) {
      /* L'IDML en dernier, après les liens : une annulation ne laisse jamais un IDML qui pointe des fichiers absents. */
      await ecrireDans(enDossier, "photos-utilisees.txt", enTexte(listes.utilisees));
      await ecrireDans(enDossier, "photos-non-utilisees.txt", enTexte(listes.nonUtilisees));
      if (idmlCouverture) await ecrireDans(enDossier, "couverture.idml", idmlCouverture);
      await ecrireDans(enDossier, "magazine.idml", idml);
    } else {
      const zip = zipperExport({ idml, ...(idmlCouverture ? { couverture: idmlCouverture } : {}), liens, utilisees: listes.utilisees, nonUtilisees: listes.nonUtilisees, racine: dossier.slice(dossier.lastIndexOf("/") + 1) });
      nomZip = `${nomDeZip(args.titre || magazine.titre, new Date().toISOString())}.zip`;
      telecharger(zip, nomZip);
    }
    args.onProgression?.({ fait: total, total, photo: null });

    const lesNoms = (filtre: (d: DecisionOrientation) => boolean): string[] => [...decisions].filter(([, d]) => filtre(d)).map(([id]) => nomDe(id));
    return {
      ok: true,
      livraison: enDossier ? "dossier" : "zip",
      nomZip,
      dossier,
      nbPhotos: decisions.size,
      indisponibles,
      tournees: lesNoms((d) => d.tournee),
      ecartsDimensions: lesNoms((d) => d.ecart),
      dimensionsDeLaBase: lesNoms((d) => d.source === "catalogue"),
      octets: octetsTotal,
      couverture,
      floutesManquees,
      contoursHorsIdml: contoursHorsIdml(pret),
      detouragesHorsIdml: detouragesHorsIdml(pret) + detouresManques,
      formesHorsIdml: formesHorsIdml(pret),
      famillesDesTextes: famillesDesTextes(pret),
    };
  } catch (e) {
    if (aborted()) return annule();
    console.error("[mise-en-page] export échoué", (e as Error)?.message);
    return { ok: false, raison: "erreur", message: "L'export a échoué : rien n'est garanti dans le dossier. Réessayer." };
  }
}
