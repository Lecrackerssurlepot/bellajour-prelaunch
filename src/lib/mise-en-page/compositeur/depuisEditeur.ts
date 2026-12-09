/**
 * Ce que l'éditeur sait déjà, dans la forme du compositeur (C20, 18/11/2026) : le catalogue, la lecture mesurée (netteté, visages, zone,
 * palette, chaleur, floues, piles), la lecture IA reliée (v2 ou v3 : rôles, sujets, tags de planche, lieux lus, voyage, lieux par
 * chapitre), le tri de l'atelier (ses écartées), la fiche. Module pur.
 */

import type { Catalogue } from "../editeur/types";
import type { Lecture } from "../editeur/mesures";
import type { LectureIAReliee, PhotoIA } from "../editeur/lectureIA";
import { nomComparable } from "../editeur/premierJet";
import { lieuDuVoyage } from "./fiche";
import { decoupage } from "../editeur/moments";
import type { Boite } from "../editeur/saillance";
import { REGLAGES_EDITEUR, type CorrectionsAtelier, type EntreeCompo, type Fiche, type IAPhoto, type LieuxChapitres, type Luminance, type PhotoCompo, type ProjetCompo, type ReglagesV2, type Voyage } from "./types";
import type { StyleMagazine } from "../style";
import { ficheAvecDossier, type DossierClient } from "./dossierClient";

/** La bande la plus calme pour un titre, lue sur la carte de chaleur 16 × 16 (le banc y ajoutait la texture des pixels, que l'éditeur ne
 *  garde pas : APPROXIMATION, une bande est calme si sa chaleur moyenne reste sous 2 sur 9, sans chevaucher la zone importante). */
export function bandeCalme(chaleur: string | undefined, zone: Boite | null): PhotoCompo["calme"] {
  if (!chaleur || chaleur.length < 256) return null;
  const bandes: [NonNullable<PhotoCompo["calme"]>, (r: number, c: number) => boolean][] = [
    ["haut", (r) => r < 5], ["bas", (r) => r >= 11], ["gauche", (_r, c) => c < 6], ["droite", (_r, c) => c >= 10],
  ];
  let meilleure: { ou: PhotoCompo["calme"]; a: number } = { ou: null, a: 1 };
  for (const [ou, dedans] of bandes) {
    let a = 0, n = 0, chevauche = 0;
    for (let r = 0; r < 16; r++) for (let q = 0; q < 16; q++) {
      if (!dedans(r, q)) continue;
      a += Number(chaleur[r * 16 + q]) / 9; n++;
      if (zone && (q + 0.5) / 16 >= zone.x && (q + 0.5) / 16 <= zone.x + zone.l && (r + 0.5) / 16 >= zone.y && (r + 0.5) / 16 <= zone.y + zone.h) chevauche++;
    }
    const ag = a / n + 0.5 * (chevauche / n);
    if (ag < meilleure.a) meilleure = { ou, a: ag };
  }
  return meilleure.a <= 2 / 9 ? meilleure.ou : null;
}

/** La source de la netteté du sujet mesurée par l'éditeur (A2 : le plus grand visage, sinon la zone) ; le banc écrit la même. */
export const SOURCE_NETTETE_EDITEUR = "le visage ou la zone de l'éditeur";

/** 04/12 : les champs de la lecture v7 d'une photo (`PhotoIA`, consigne « v3-garder »), dans la forme du compositeur ; une clé absente
 *  reste absente. `meme_endroit_que` (un nom de fichier) devient l'id de la photo, ou disparaît s'il ne se relie pas. */
export function champsV7(ia: PhotoIA, idDe: (nom: string) => string | undefined): Partial<IAPhoto> {
  const out: Partial<IAPhoto> = {};
  if (ia.role_narratif) out.roleNarratif = ia.role_narratif;
  if (typeof ia.personnes_voyage === "number") out.personnesVoyage = ia.personnes_voyage;
  if (typeof ia.de_dos === "number") out.deDos = ia.de_dos;
  if (ia.taille_personne !== undefined) out.taillePersonne = ia.taille_personne;
  if (ia.lumiere) out.lumiere = ia.lumiere;
  if (typeof ia.flore === "boolean") out.flore = ia.flore;
  if (ia.activite) out.activite = ia.activite;
  if (ia.type_endroit) out.typeEndroit = ia.type_endroit;
  if (ia.meme_endroit_que) { const id = idDe(ia.meme_endroit_que); if (id) out.memeEndroitQue = id; }
  if (ia.garder) out.garder = ia.garder.map((g) => ({ quoi: g.quoi, boite: [...g.boite] as [number, number, number, number], rang: g.rang }));
  if (ia.defauts) out.defauts = ia.defauts.map((d) => ({ type: d.type, boite: [...d.boite] as [number, number, number, number], enlevable: d.enlevable }));
  if (ia.recadrage_propose) out.recadragePropose = { boite: [...ia.recadrage_propose.boite] as [number, number, number, number], raison: ia.recadrage_propose.raison };
  /* 06/12 (CG-140 à CG-142, lus seulement sous `lieuGpsEtVue`) : les textes de lieu et leur portée, le lieu vu parmi les candidats du GPS */
  if (ia.textes_lieu) out.textesLieu = ia.textes_lieu.map((t) => ({ texte: t.texte, portee: t.portee }));
  if (ia.lieu_vu !== undefined) out.lieuVu = ia.lieu_vu ? { nom: ia.lieu_vu.nom, parmiCandidats: ia.lieu_vu.parmi_candidats, preuve: ia.lieu_vu.preuve, confiance: ia.lieu_vu.confiance } : null;
  return out;
}

export type DonneesEditeur = {
  catalogue: Catalogue;
  lecture: Lecture;
  lectureIA: LectureIAReliee | null;
  ecarteesAtelier: ReadonlySet<string>;
  fiche: Fiche;
  titre: string;
  quand: string;
  luminances?: ReadonlyMap<string, Luminance>;
  couverture?: { premiere: string[]; quatrieme: string[] } | null;
  /** C22 (30/11) : le modèle de couverture préféré à la commande (`Projet.dossier.modeleCouverture`), tel quel ; absent = l'ordre du banc. */
  modeleCouverture?: string | null;
  style?: StyleMagazine | null;
  /** M-13 : les marques de l'atelier (coups de cœur, gardées) : elles priment sur la machine. */
  marques?: { coeurs: readonly string[]; gardees: readonly string[] };
  /** M-13 : une lecture DOUTEUSE (`lectureSuspecte`) : ces photos sont prises sans lecture IA ; `toute` : le voyage et les lieux aussi. */
  douteuse?: { photos: ReadonlySet<string>; toute: boolean; raison: string } | null;
  /** M-15 : le nombre de pages commandé (payé) du dossier, s'il est connu. */
  pagesCommandees?: number | null;
  /** 18/11 : la version composée : 2 (la v2.1, par défaut) ou 1 (le témoin, rejouable). */
  version?: 1 | 2;
  /** Les réglages de la v2 (absents = `REGLAGES_EDITEUR`). */
  reglages?: ReglagesV2;
  /** D12 / M-27 : les corrections de l'atelier faites dans l'Analyse (tags, marques, réponses), gardées à part ; elles priment. */
  corrections?: CorrectionsAtelier | null;
  /** 03/12 (CG-37) : ce que le client a écrit dans /composer (`Projet.dossier` : occasion, histoire, titre). Lu seulement sous le réglage
   *  `dossierClient` : la fiche en est remplie, ce que l'atelier y a saisi primant. Absent ou réglage éteint : la fiche telle quelle. */
  dossier?: DossierClient | null;
  /** 06/12 (CG-140, lu seulement sous `lieuGpsEtVue`) : les lieux CONNUS proches du GPS de chaque photo (id de photo → noms, Geoapify, du
   *  plus proche au plus loin), tels que l'écran les a reçus de la route `lieux`. Absent = pas demandés : aucune seconde preuve. */
  lieuxProches?: ReadonlyMap<string, readonly string[]> | null;
  /** 08/12 (CG-170 à CG-173, lu seulement sous le réglage `projet`) : les valeurs DITES du projet (`projetMoteur`, reglagesProjet.ts). */
  projet?: ProjetCompo | null;
};

export function entreeDepuisEditeur(d: DonneesEditeur): EntreeCompo {
  const cat = d.catalogue;
  const mesures = d.lecture.mesures ?? {};
  const nets = [...cat.keys()].map((id) => mesures[id]?.netteteSujet ?? mesures[id]?.nettete).filter((v): v is number => typeof v === "number" && v > 0).sort((a, b) => a - b);
  const med = nets.length ? nets[Math.floor(nets.length / 2)] : 0;
  const floues = new Set(d.lecture.floues);
  const sousPile = new Map<string, string>();
  for (const p of d.lecture.piles) for (const id of p.autres) sousPile.set(id, p.raison);
  const parNom = new Map<string, string>();
  for (const p of cat.values()) { const k = nomComparable(p.nom); if (!parNom.has(k)) parNom.set(k, p.id); }
  const idDe = (nom: string) => parNom.get(nomComparable(nom));
  const decoupe = decoupage(cat);
  /* M-13 : une lecture toute douteuse ne donne ni voyage ni lieux (ils en sont tirés) */
  const src = d.douteuse?.toute ? null : d.lectureIA?.source ?? null;
  const douteuses = d.douteuse?.photos ?? new Set<string>();
  const gardees = new Set([...(d.marques?.coeurs ?? []), ...(d.marques?.gardees ?? [])]);

  /* le voyage (couche 7), ses chapitres rendus aux photos de l'éditeur */
  let voyage: Voyage | null = null;
  if (src?.voyage) {
    const v = src.voyage;
    voyage = {
      /* le lieu du voyage : une seule région lue → la région (« Madère »), sinon le pays */
      pays: lieuDuVoyage({ regions: v.ou.regions, pays: v.ou.pays }), type: v.type_voyage, qui: v.qui.type, profil: v.profil,
      chapitres: v.chapitres.map((c, i) => ({ numero: i + 1, titre: c.titre, photos: c.photos.map(idDe).filter((x): x is string => !!x) })),
    };
  }
  let lieux: LieuxChapitres | null = null;
  if (src?.lieux) {
    const l = src.lieux;
    lieux = { sorte: {}, sansDate: {}, ancre: {}, chapitres: {} };
    for (const n of l.noms) lieux.sorte[n.nom.toUpperCase()] = n.sorte;
    for (const s of l.sansDate) { const id = idDe(s.photo); if (id && s.chapitre > 0) lieux.sansDate[id] = s.chapitre; }
    for (const r of l.reperes) { const a = idDe(r.photo), b = idDe(r.repere); if (a && b) lieux.ancre[a] = b; }
    for (const c of l.chapitres) lieux.chapitres[c.numero] = { lieu: c.lieu, preuve: c.preuve, detail: c.detail };
  }

  const chapDe = new Map<string, number>();
  for (const c of voyage?.chapitres ?? []) for (const id of c.photos) if (!chapDe.has(id)) chapDe.set(id, c.numero);
  const photos: PhotoCompo[] = [...cat.values()]
    .sort((a, b) => (a.date === b.date ? (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0) : a.date === null ? 1 : b.date === null ? -1 : a.date < b.date ? -1 : 1))
    .map((p) => {
      const m = mesures[p.id];
      const zone = (d.lecture.zones[p.id] ?? m?.zone ?? null) as Boite | null;
      const ia = douteuses.has(p.id) ? undefined : d.lectureIA?.photos.get(p.id);
      const n = m?.netteteSujet ?? m?.nettete;
      const raisonPile = sousPile.get(p.id);
      const ecart = d.ecarteesAtelier.has(p.id) ? { raison: "écartée par l'atelier", regle: "atelier" }
        : raisonPile === "doublon" ? { raison: "doublon d'une autre photo du dépôt", regle: "S-020" }
        : floues.has(p.id) ? { raison: "floue", regle: "S-023" }
        : raisonPile === "rafale" ? { raison: "une autre de la rafale est gardée", regle: "S-027" } : null;
      return {
        id: p.id, nom: p.nom, l: p.l, h: p.h, date: p.date, dateEstimee: null,
        netteteRel: med && typeof n === "number" ? n / med : 1,
        visages: (m?.visages ?? []).map((v) => ({ x: v.x, y: v.y, l: v.l, h: v.h })),
        zone, palette: m?.palette ?? [], calme: bandeCalme(m?.chaleur, zone),
        moment: p.date ? decoupe.moment.get(p.id)?.cle ?? null : null,
        ecart,
        ia: ia?.role || ia?.sujet ? {
          interet: ia.role?.interet ?? 0.5, role: ia.role?.role ?? null, sujet: ia.sujet ?? null, plan: ia.plan ?? null, personnes: ia.personnes ?? null,
          momentJournee: ia.moment_journee ?? null, ambiance: ia.ambiance ?? null,
          lieuLu: ia.lieu && ia.lieu.source === "ia" && ia.lieu.preuve === "panneau" ? ia.lieu.nom : null, couverture: !!ia.role?.couverture,
          /* v4 (18/11) : le complément de planche ; ABSENT reste absent (une lecture ancienne n'a pas « 0 personne », le compte vient des visages) */
          ...(ia.personnes_nombre !== undefined ? { personnesNombre: ia.personnes_nombre } : {}),
          ...(ia.sujet_special && ia.sujet_special !== "aucun" ? { sujetSpecial: ia.sujet_special } : {}),
          ...(ia.force_image !== undefined ? { forceImage: ia.force_image } : {}),
          ...(ia.pose && ia.pose !== "sans_personne" ? { pose: ia.pose } : {}),
          ...(ia.geste !== undefined ? { geste: ia.geste } : {}), ...(ia.insolite !== undefined ? { insolite: ia.insolite } : {}),
          /* v5 (18/11) : le regard complémentaire et le classement des couvertures ; ABSENT reste absent, « sans_visage » devient null (lu, aucun visage) */
          ...(ia.expression !== undefined ? { expression: ia.expression === "sans_visage" ? null : ia.expression } : {}),
          ...(ia.yeux_fermes !== undefined ? { yeuxFermes: ia.yeux_fermes === "sans_visage" ? null : ia.yeux_fermes } : {}),
          ...(ia.point_accroche !== undefined ? { pointAccroche: ia.point_accroche } : {}),
          ...(ia.regard_vers !== undefined ? { regardVers: ia.regard_vers === "sans_visage" ? null : ia.regard_vers } : {}),
          ...(ia.couverture_classee ? { rangCouverture: ia.couverture_classee.rang } : {}),
          /* v6 (01/12, DA-19) : le motif ; absent reste absent */
          ...(ia.motif ? { motif: ia.motif } : {}),
          /* 03/12 (C25) : trois tags que le compositeur ne lisait pas, lus seulement sous `accords` ; absents restent absents */
          ...(typeof ia.texte === "boolean" ? { texteLisible: ia.texte } : {}),
          ...(ia.candidate && ia.candidate !== "aucune" ? { candidate: ia.candidate } : {}),
          ...(ia.visages ? { selfie: ia.visages.selfie } : {}),
          /* 04/12 (moteur refait allumé dans l'éditeur) : la lecture v7 « v3-garder », quand la lecture la porte (la route de production ne
             la demande pas encore) ; absente reste absente et chaque clé prend son repli (notesJustes, coupesSures, recit, titresJustes) */
          ...champsV7(ia, idDe),
        } : null,
        empreinte: m?.dhash ?? null, chaleur: m?.chaleur ?? null,
        /* 04/12 (CG-94, lue seulement sous `notesJustes` et `coupesSures`) : la netteté BRUTE du sujet que l'éditeur a mesurée (visage ou
           zone, A2), la même source que le banc ; absente (ni visage ni zone) = la netteté de l'image reste (repli dit au journal) */
        ...(typeof m?.netteteSujet === "number" && m.netteteSujet > 0 ? { netteteSujetMesuree: m.netteteSujet, netteteSujetSource: SOURCE_NETTETE_EDITEUR } : {}),
        /* 04/12 (GEO-01, GEO-02, lus seulement sous `recit`) : le GPS de la photo (base, Geoapify) ; le décalage horaire n'est pas connu ici */
        ...(p.gps && Number.isFinite(p.gps.lat) && Number.isFinite(p.gps.lon) ? { gps: { lat: p.gps.lat, lon: p.gps.lon } } : {}),
        ...(d.lieuxProches?.has(p.id) ? { lieuxProches: [...d.lieuxProches.get(p.id)!] } : {}),
        ...(ia?.regard?.recadrage ? { recadrageConseil: ia.regard.recadrage } : {}),
        chapitre: chapDe.get(p.id) ?? null,
        ...(p.ville?.trim() ? { ville: p.ville.trim() } : {}),
        ...(gardees.has(p.id) && !d.ecarteesAtelier.has(p.id) ? { gardee: true as const } : {}),
      };
    });
  return {
    photos, voyage, lieux, fiche: d.version !== 1 && (d.reglages ?? REGLAGES_EDITEUR).dossierClient ? ficheAvecDossier(d.fiche, d.dossier) : d.fiche, titre: d.titre, piles: d.lecture.piles.length, quand: d.quand,
    ...(d.luminances ? { luminances: d.luminances } : {}), ...(d.couverture !== undefined ? { couverture: d.couverture } : {}), ...(d.style !== undefined ? { style: d.style } : {}),
    ...(d.modeleCouverture ? { modeleCouverture: d.modeleCouverture } : {}),
    ...(d.marques ? { marques: d.marques } : {}),
    ...(d.pagesCommandees ? { pagesCommandees: d.pagesCommandees } : {}),
    ...(d.douteuse && d.douteuse.photos.size ? { lectureDouteuse: { photos: d.douteuse.photos.size, raison: d.douteuse.raison } } : {}),
    /* 18/11 : l'éditeur compose en v2.1 par défaut ; la v1 seulement sur demande */
    ...(d.version === 1 ? {} : { v2: d.reglages ?? REGLAGES_EDITEUR, ...(d.corrections ? { corrections: d.corrections } : {}), ...(d.projet && Object.keys(d.projet).length ? { projet: d.projet } : {}) }),
  };
}
