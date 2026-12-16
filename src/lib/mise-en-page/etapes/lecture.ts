/**
 * LA VUE « ÉTAPES », ONGLET LECTURE (13/12/2026, D38, case 3 de `docs/moteur/METHODE.md`) : ce que l'étape 1 du moteur a FAIT sur le projet
 * ouvert, dit en clair : quel outil a fait quoi, comment chaque photo a été traitée, les informations tirées, ce qui part au Tri.
 *
 * CE MODULE NE DÉCIDE RIEN ET NE CALCULE RIEN À SA FAÇON. Il appelle les fonctions du moteur telles qu'elles sont (`tagsDeLecture`,
 * `entonnoirA`, `photosLues`, `decoupage`, `entreeDepuisEditeur`) sur l'état que l'éditeur tient déjà, et range leur résultat. Aucun seuil
 * n'est recopié ici : ceux qu'il montre sont lus dans `REGLAGES`. Une information absente reste `null` (« une valeur absente n'est jamais
 * un zéro », principe 1 des contrats) : l'écran écrit « non mesuré » ou « pas lu », jamais un nombre.
 *
 * Module pur : ni React, ni réseau, ni horloge. Testé par `scripts/verif-mep-etape-lecture.ts`.
 */

import { ORDRE_MOTEURS, type NomMoteur } from "../moteurs/contrats";
import { REGLAGES, decoupage, tagsDeLecture, versionReglages, type Lecture, type Mesure, type RaisonPile, type Tag } from "../editeur";
import { entonnoirA, photosLues, type RaisonA } from "../editeur/lireLesPhotos";
import type { LectureIAReliee, PhotoIA } from "../editeur/lectureIA";
import type { Catalogue } from "../editeur/types";
import { entreeDepuisEditeur } from "../compositeur/depuisEditeur";
import type { PhotoCompo } from "../compositeur/types";
import { fichesDe } from "./assembler";
import type { FichePhoto } from "./fichePhoto";

/* ─────────────────────────── les huit étapes, dans l'ordre des contrats ─────────────────────────── */

export const NOM_ETAPE: Readonly<Record<NomMoteur, string>> = {
  lecture: "Lecture", tri: "Tri", recit: "Récit", assortiment: "Assortiment", annonce_textes: "Annonce des textes", mise_en_page: "Mise en page",
  habillage: "Habillage", reverification: "Revérification",
};
/** L'ordre vient de `ORDRE_MOTEURS` (contrats.ts) : ajouter une étape = la déclarer là, cet écran la montre. `visible` : son onglet existe. */
export const ETAPES: readonly { cle: NomMoteur; numero: number; nom: string; visible: boolean }[] =
  ORDRE_MOTEURS.map((cle, i) => ({ cle, numero: i + 1, nom: NOM_ETAPE[cle], visible: cle === "lecture" }));

/* ─────────────────────────── les outils de la Lecture ─────────────────────────── */

export type Outil = "base" | "cartes" | "mesure" | "groupes" | "ia_planche" | "ia_regard" | "ia_complement" | "ia_voyage" | "ia_lieux" | "atelier" | "ia_fiche" | "ia_reprises" | "ia_projet";
export const NOM_OUTIL: Readonly<Record<Outil, string>> = {
  base: "La base, au dépôt", cartes: "Le service de cartes, au dépôt", mesure: "La mesure locale, dans le navigateur", groupes: "Le calcul des groupes",
  ia_planche: "L'IA, par planches", ia_regard: "L'IA, le regard fin", ia_complement: "L'IA, le complément (au bouton Composer)", ia_voyage: "L'IA, le voyage", ia_lieux: "L'IA, les lieux", atelier: "L'atelier",
  ia_fiche: "L'IA, la fiche", ia_reprises: "Les reprises, images puis IA", ia_projet: "L'IA, le projet",
};
export type LigneOutil = { outil: Outil; nom: string; fait: boolean; photos: number | null; sur: number; detail: string };

/* ─────────────────────────── une photo ─────────────────────────── */

/** Une information tirée d'une photo, et l'outil qui l'a donnée. `valeur` null = absente (non mesurée, pas lue, inconnue). */
export type InfoPhoto = { cle: string; libelle: string; valeur: string | null; outil: Outil };
export type PileDe = { place: "tete" | "sous"; raison: RaisonPile; source: "mesure" | "ia"; taille: number };
export type TraitementPhoto = {
  id: string; nom: string;
  mesuree: boolean;
  tags: Tag[];
  pile: PileDe | null;
  /** L'entonnoir avant l'IA (`entonnoirA`) : `retenue` = la raison pour laquelle elle ne part pas ; `lue` : une lecture existe (`photosLues`). */
  ia: { envoyable: boolean; retenue: RaisonA | null; lue: boolean; regard: boolean };
  moment: string | null;
  sejour: string | null;
  infos: InfoPhoto[];
  /** Ce que le Tri reçoit pour cette photo : l'objet même rendu par `entreeDepuisEditeur`, pas une copie réécrite. */
  versTri: PhotoCompo | null;
  /** La fiche (lecture photo par photo, D40) ; absente si la lecture est d'avant ou si la photo n'a pas été lue. */
  fiche?: FichePhoto;
};

export type RapportLecture = {
  /** Lecture photo par photo (D40) : les onglets de l'ancienne chaîne (outils, lot, vers le Tri) n'ont plus rien de vrai à dire. */
  parFiches: boolean;
  photos: number;
  versionReglages: string;
  outils: LigneOutil[];
  traitements: TraitementPhoto[];
  lot: {
    floues: number; piles: { rafale: number; doublon: number; parIA: number; sous: number }; similaires: number | null;
    moments: number; sejours: number; palette: string[] | null;
    ia: { version: number; modeles: string[]; dollars: number | null; quand: string | null; chapitres: number | null; lieux: number | null; nomsLus: number | null } | null;
  };
  /** Ce qui part au Tri : combien de photos, et les « écarts » déjà posés par le pont, comptés par règle. */
  versTri: { photos: number; ecarts: { regle: string; raison: string; photos: number }[] };
  /** Ce qui manque : pour chaque information, combien de photos ne l'ont pas. */
  manques: { libelle: string; photos: number; sur: number; outil: Outil }[];
  /** Les seuils nommés de l'éditeur, tels qu'ils sont dans `REGLAGES` (aucun n'est recopié). */
  reglages: { nom: string; valeur: number; regle: string; depuis: string; raison: string }[];
};

export type DonneesLecture = { catalogue: Catalogue; lecture: Lecture; lectureIA: LectureIAReliee | null; ecarteesAtelier: ReadonlySet<string> };

/* ─────────────────────────── dire une valeur, sans jamais en inventer ─────────────────────────── */

const nb = (v: number | undefined | null, d = 0): string | null => (typeof v === "number" && Number.isFinite(v) ? v.toLocaleString("fr-FR", { maximumFractionDigits: d }) : null);
const mot = (v: string | undefined | null): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const ouiNon = (v: boolean | undefined): string | null => (v === undefined ? null : v ? "oui" : "non");

function infosDe(p: { l: number; h: number; date: string | null; ville?: string | null; pays?: string | null; gps?: { lat: number; lon: number } | null; appareil?: string | null },
  m: Mesure | undefined, ia: PhotoIA | undefined): InfoPhoto[] {
  const i = (cle: string, libelle: string, valeur: string | null, outil: Outil): InfoPhoto => ({ cle, libelle, valeur, outil });
  return [
    i("dimensions", "Dimensions", p.l > 1 && p.h > 1 ? `${p.l} × ${p.h} px` : null, "base"),
    i("date", "Date de prise", mot(p.date), "base"),
    i("appareil", "Appareil", mot(p.appareil ?? null), "base"),
    i("gps", "Position GPS", p.gps ? `${p.gps.lat.toFixed(4)}, ${p.gps.lon.toFixed(4)}` : null, "base"),
    i("ville", "Ville", mot(p.ville ?? null), "cartes"),
    i("pays", "Pays", mot(p.pays ?? null), "cartes"),
    i("nettete", "Netteté", nb(m?.nettete), "mesure"),
    i("nettete_sujet", "Netteté du sujet", nb(m?.netteteSujet), "mesure"),
    i("empreinte", "Empreinte", mot(m?.dhash), "mesure"),
    i("visages", "Visages comptés", m?.visages ? String(m.visages.length) : null, "mesure"),
    i("zone", "Zone importante", m ? (m.zone ? "trouvée" : m.zone === null ? "aucune" : null) : null, "mesure"),
    i("lumiere", "Lumière (gris moyen)", nb(m?.lumi?.moyenne), "mesure"),
    i("noirs", "Part de noirs bouchés", m?.lumi ? `${Math.round(m.lumi.noirs * 100)} %` : null, "mesure"),
    i("blancs", "Part de blancs brûlés", m?.lumi ? `${Math.round(m.lumi.blancs * 100)} %` : null, "mesure"),
    i("palette", "Couleurs", m?.palette?.length ? m.palette.join(" ") : null, "mesure"),
    i("chaleur", "Carte de chaleur", m ? (m.chaleur ? "présente" : null) : null, "mesure"),
    i("aplats", "Part d'aplats", typeof m?.aplats === "number" ? `${Math.round(m.aplats * 100)} %` : null, "mesure"),
    i("texte_lignes", "Lignes de texte comptées", nb(m?.texte), "mesure"),
    i("role", "Rôle", mot(ia?.role?.role), "ia_planche"),
    i("interet", "Intérêt", nb(ia?.role?.interet, 2), "ia_planche"),
    i("raison", "Raison du rôle", mot(ia?.role?.raison), "ia_planche"),
    i("sujet", "Sujet", mot(ia?.sujet), "ia_planche"),
    i("plan", "Plan", mot(ia?.plan), "ia_planche"),
    i("personnes", "Personnes vues", mot(ia?.personnes), "ia_planche"),
    i("personnes_nombre", "Nombre de personnes", nb(ia?.personnes_nombre), "ia_planche"),
    i("moment_journee", "Moment de la journée", mot(ia?.moment_journee), "ia_planche"),
    i("ambiance", "Ambiance", mot(ia?.ambiance), "ia_planche"),
    i("candidate", "Pressentie pour", mot(ia?.candidate), "ia_planche"),
    i("texte", "Texte lisible", ouiNon(ia?.texte), "ia_planche"),
    i("sujet_special", "Sujet à part (animal, document)", mot(ia?.sujet_special), "ia_planche"),
    i("force_image", "Force de l'image", nb(ia?.force_image, 2), "ia_planche"),
    i("pose", "Posée ou spontanée", mot(ia?.pose), "ia_planche"),
    i("geste", "Geste", ouiNon(ia?.geste), "ia_planche"),
    i("insolite", "Insolite", ouiNon(ia?.insolite), "ia_planche"),
    i("motif", "Motif", mot(ia?.motif), "ia_planche"),
    i("couverture", "Couverture confirmée", ia?.regard ? (ia.role?.couverture ?? "non") : null, "ia_regard"),
    i("regard_moment", "Regard fin : ce que la photo raconte", ia?.regard ? ia.regard.moment.trim() || "rien" : null, "ia_regard"),
    i("regard_plat", "Regard fin : le plat", ia?.regard ? ia.regard.plat.trim() || "aucun" : null, "ia_regard"),
    i("regard_idee", "Regard fin : l'idée", mot(ia?.regard?.idee), "ia_regard"),
    i("regard_recadrage", "Regard fin : recadrage conseillé", mot(ia?.regard?.recadrage), "ia_regard"),
    i("lieu", "Lieu nommé", ia?.lieu ? `${ia.lieu.nom} (${ia.lieu.statut === "sur" ? "sûr" : "à vérifier"}, ${ia.lieu.source === "gps" ? "GPS" : "IA"})` : null, "ia_regard"),
    i("role_narratif", "Rôle dans l'histoire", mot(ia?.role_narratif), "ia_planche"),
    i("lumiere_ia", "Lumière lue", mot(ia?.lumiere), "ia_planche"),
    i("garder", "Boîtes à ne pas couper", ia?.garder ? String(ia.garder.length) : null, "ia_planche"),
    i("defauts", "Défauts vus", ia?.defauts ? String(ia.defauts.length) : null, "ia_planche"),
    i("flore", "Plantes ou fleurs d'abord", ouiNon(ia?.flore), "ia_planche"),
    i("personnes_voyage", "Personnes du premier plan", nb(ia?.personnes_voyage), "ia_planche"),
    i("de_dos", "Personnes de dos", nb(ia?.de_dos), "ia_planche"),
    i("type_endroit", "Type d'endroit", mot(ia?.type_endroit), "ia_planche"),
    i("activite", "Activité", mot(ia?.activite), "ia_planche"),
    i("meme_endroit_que", "Même vue qu'une autre photo", mot(ia?.meme_endroit_que), "ia_planche"),
    i("lieu_vu", "Lieu vu", ia?.lieu_vu === undefined ? null : ia.lieu_vu ? ia.lieu_vu.nom : "aucun", "ia_regard"),
    i("recadrage_propose", "Recadrage proposé (boîte)", ia?.recadrage_propose === undefined ? null : ia.recadrage_propose ? `retire : ${ia.recadrage_propose.raison}` : "rien à retirer", "ia_regard"),
    i("taille_personne", "Hauteur du plus grand corps", ia?.taille_personne === undefined ? null : ia.taille_personne === null ? "personne" : `${Math.round(ia.taille_personne * 100)} %`, "ia_regard"),
    i("textes_lieu", "Textes qui nomment un lieu", ia?.textes_lieu ? String(ia.textes_lieu.length) : null, "ia_regard"),
    i("expression", "Expression", mot(ia?.expression), "ia_complement"),
    i("yeux_fermes", "Yeux fermés", mot(ia?.yeux_fermes), "ia_complement"),
    i("point_accroche", "Point d'accroche", ia?.point_accroche === undefined ? null : ia.point_accroche ? mot(ia.accroche) ?? "oui" : "non", "ia_complement"),
    i("regard_vers", "Direction du regard", mot(ia?.regard_vers), "ia_complement"),
    i("couverture_classee", "Rang parmi les couvertures", ia?.couverture_classee ? `${ia.couverture_classee.rang} (${ia.couverture_classee.type})` : null, "ia_complement"),
    i("corrige", "Corrigé par l'atelier", ia?.corrige ? "oui" : null, "atelier"),
  ];
}

/** Lecture photo par photo : les mêmes informations, dites par leur vrai outil ; celles que la fiche ne porte pas (regard fin, rang) disparaissent. */
const infosParFiche = (l: InfoPhoto[]): InfoPhoto[] => l.flatMap((i) => (i.outil === "ia_planche" || i.outil === "ia_regard" || i.outil === "ia_complement" ? (i.valeur === null ? [] : [{ ...i, outil: "ia_fiche" as const }]) : [i]));

/* ─────────────────────────── le rapport ─────────────────────────── */

export function rapportDeLecture(d: DonneesLecture): RapportLecture {
  const cat = d.catalogue;
  const total = cat.size;
  const mesures = d.lecture.mesures ?? {};
  const tags = tagsDeLecture(cat, d.lecture);
  const A = entonnoirA(cat, d.lecture, d.ecarteesAtelier);
  const envoyables = new Set(A.lues);
  const lues = photosLues(d.lectureIA?.source ?? null, cat);
  const dec = decoupage(cat);
  const parFiches = !!d.lectureIA?.source.fiches;
  const fiches = fichesDe(d.lectureIA?.source ?? null, cat);
  const entree = entreeDepuisEditeur({ catalogue: cat, lecture: d.lecture, lectureIA: d.lectureIA, ecarteesAtelier: d.ecarteesAtelier, fiche: {}, titre: "", quand: "" });
  const versTri = new Map(entree.photos.map((p) => [p.id, p]));

  const pileDe = new Map<string, PileDe>();
  for (const pile of d.lecture.piles) {
    const base = { raison: pile.raison, source: pile.source === "ia" ? "ia" as const : "mesure" as const, taille: pile.autres.length + 1 };
    pileDe.set(pile.tete, { place: "tete", ...base });
    for (const id of pile.autres) pileDe.set(id, { place: "sous", ...base });
  }

  /* dans l'ordre où le Tri les reçoit ; une photo que le pont ne rend pas reste listée, à la fin */
  const ordre = [...entree.photos.map((p) => p.id), ...[...cat.keys()].filter((id) => !versTri.has(id))];
  const traitements: TraitementPhoto[] = ordre.flatMap((id) => {
    const p = cat.get(id);
    if (!p) return [];
    const ia = d.lectureIA?.photos.get(id);
    return [{
      id, nom: p.nom, mesuree: id in mesures, tags: tags.get(id) ?? [], pile: pileDe.get(id) ?? null,
      ia: { envoyable: envoyables.has(id), retenue: A.ecartees.get(id) ?? null, lue: lues.has(id), regard: ia?.regard !== undefined },
      moment: dec.moment.get(id)?.libelle ?? null, sejour: dec.lieu.get(id)?.libelle ?? null,
      infos: parFiches ? infosParFiche(infosDe(p, mesures[id], ia)) : infosDe(p, mesures[id], ia), versTri: versTri.get(id) ?? null, ...(fiches.has(id) ? { fiche: fiches.get(id) } : {}),
    }];
  });

  const compte = (f: (t: TraitementPhoto) => boolean): number => traitements.filter(f).length;
  const avec = (cle: string): number => compte((t) => t.infos.some((x) => x.cle === cle && x.valeur !== null));
  const src = d.lectureIA?.source ?? null;
  const mesurees = compte((t) => t.mesuree);
  const nLues = compte((t) => t.ia.lue);
  const nRegard = compte((t) => t.ia.regard);
  const nCorrigees = avec("corrige");
  const nComplement = compte((t) => t.infos.some((x) => x.outil === "ia_complement" && x.valeur !== null));
  const sous = d.lecture.piles.reduce((n, p) => n + p.autres.length, 0);
  const moments = new Set([...dec.moment.values()].map((r) => r.cle)).size;
  const sejours = new Set([...dec.lieu.values()].map((r) => r.cle)).size;

  const F = src?.fiches, etage = (e: string) => F?.temps.find((t) => t.etage === e);
  const dAvant: LigneOutil[] = [
    { outil: "base", nom: NOM_OUTIL.base, fait: total > 0, photos: avec("dimensions"), sur: total, detail: `dimensions ; date de prise sur ${avec("date")} ; appareil sur ${avec("appareil")} ; GPS sur ${avec("gps")}` },
    { outil: "cartes", nom: NOM_OUTIL.cartes, fait: avec("ville") > 0, photos: avec("ville"), sur: total, detail: "la ville et le pays, d'après la position GPS" },
    { outil: "mesure", nom: NOM_OUTIL.mesure, fait: mesurees > 0, photos: mesurees, sur: total, detail: `netteté, empreinte, lumière, couleurs ; visages comptés sur ${avec("visages")} ; zone importante trouvée sur ${compte((t) => t.infos.some((x) => x.cle === "zone" && x.valeur === "trouvée"))}` },
    { outil: "groupes", nom: NOM_OUTIL.groupes, fait: mesurees > 0, photos: mesurees, sur: total, detail: `${d.lecture.floues.length} floue(s) ; ${d.lecture.piles.length} pile(s), ${sous} photo(s) dessous ; ${d.lecture.similaires ? `${d.lecture.similaires.length} groupe(s) de similaires` : "similaires non calculés"} ; ${moments} moment(s) ; ${sejours} séjour(s)` },
    { outil: "ia_planche", nom: NOM_OUTIL.ia_planche, fait: nLues > 0, photos: nLues, sur: A.lues.length, detail: src ? `lecture version ${src.version}${src.lecture ? ` ; ${src.lecture.modeles.join(", ")}` : ""} ; ${total - A.lues.length} photo(s) retenue(s) avant l'envoi` : `aucune lecture ; ${A.lues.length} photo(s) partiraient, ${total - A.lues.length} retenue(s) avant l'envoi` },
    { outil: "ia_regard", nom: NOM_OUTIL.ia_regard, fait: nRegard > 0, photos: nRegard, sur: nLues, detail: "une idée et un recadrage conseillé, photo par photo" },
    { outil: "ia_complement", nom: NOM_OUTIL.ia_complement, fait: nComplement > 0, photos: nComplement, sur: nLues, detail: `expression, yeux fermés, point d'accroche, direction du regard sur ${avec("expression")} ; ${avec("couverture_classee")} couverture(s) classée(s)` },
    { outil: "ia_voyage", nom: NOM_OUTIL.ia_voyage, fait: !!src?.voyage, photos: null, sur: total, detail: src?.voyage ? `${src.voyage.chapitres.length} chapitre(s) proposé(s) ; ${src.voyage.type_voyage} ; ${src.voyage.duree_jours} jour(s)` : "pas demandé" },
    { outil: "ia_lieux", nom: NOM_OUTIL.ia_lieux, fait: !!src?.lieux, photos: null, sur: total, detail: src?.lieux ? `${src.lieux.chapitres.length} lieu(x) de chapitre ; ${src.lieux.noms.length} nom(s) lu(s), dont ${src.lieux.noms.filter((n) => n.sorte === "enseigne").length} enseigne(s)` : "pas demandé" },
    { outil: "atelier", nom: NOM_OUTIL.atelier, fait: d.ecarteesAtelier.size > 0 || nCorrigees > 0, photos: d.ecarteesAtelier.size + nCorrigees, sur: total, detail: `${d.ecarteesAtelier.size} photo(s) écartée(s) à la main ; ${nCorrigees} lecture(s) corrigée(s)` },
  ];
  const outils: LigneOutil[] = !F ? dAvant : [
    ...dAvant.filter((o) => o.outil === "base" || o.outil === "cartes" || o.outil === "mesure"),
    { outil: "ia_fiche", nom: NOM_OUTIL.ia_fiche, fait: fiches.size > 0, photos: fiches.size, sur: total, detail: `${src?.lecture?.modeles.join(", ") ?? ""} ; ${etage("fiches")?.appels ?? 0} appel(s)` },
    { outil: "ia_reprises", nom: NOM_OUTIL.ia_reprises, fait: !!etage("reprises"), photos: null, sur: total, detail: `${F.groupes.length} groupe(s) ; ${etage("reprises")?.appels ?? 0} paire(s) demandée(s)` },
    { outil: "ia_projet", nom: NOM_OUTIL.ia_projet, fait: !!F.recit, photos: null, sur: total, detail: F.recit ? `${F.recit.jours.length} jour(s) racontés` : "pas de récit" },
    ...dAvant.filter((o) => o.outil === "atelier"),
  ];

  const parRegle = new Map<string, { raison: string; photos: number }>();
  for (const p of entree.photos) {
    if (!p.ecart) continue;
    const e = parRegle.get(p.ecart.regle) ?? { raison: p.ecart.raison, photos: 0 };
    e.photos++;
    parRegle.set(p.ecart.regle, e);
  }

  const manque = (libelle: string, cle: string, outil: Outil, sur = total): RapportLecture["manques"][number] => ({ libelle, photos: sur - avec(cle), sur, outil });
  const manques = (F ? [
    manque("Sans date de prise", "date", "base"), manque("Sans position GPS", "gps", "base"), manque("Sans ville", "ville", "cartes"), manque("Sans appareil connu", "appareil", "base"),
    { libelle: "Sans mesure locale", photos: total - mesurees, sur: total, outil: "mesure" as const }, { libelle: "Sans fiche", photos: total - fiches.size, sur: total, outil: "ia_fiche" as const },
  ] : [
    manque("Sans date de prise", "date", "base"), manque("Sans position GPS", "gps", "base"), manque("Sans ville", "ville", "cartes"),
    manque("Sans appareil connu", "appareil", "base"),
    { libelle: "Sans mesure locale", photos: total - mesurees, sur: total, outil: "mesure" as const },
    manque("Sans netteté du sujet", "nettete_sujet", "mesure"), manque("Sans carte de chaleur", "chaleur", "mesure"),
    { libelle: "Pas lues par l'IA", photos: total - nLues, sur: total, outil: "ia_planche" as const },
    { libelle: "Sans regard fin", photos: total - nRegard, sur: total, outil: "ia_regard" as const },
    manque("Sans rôle dans l'histoire", "role_narratif", "ia_planche"), manque("Sans lumière lue", "lumiere_ia", "ia_planche"),
    manque("Sans boîtes à ne pas couper", "garder", "ia_planche"), manque("Sans défauts relevés", "defauts", "ia_planche"),
    manque("Sans lieu vu", "lieu_vu", "ia_regard"),
    manque("Sans force d'image", "force_image", "ia_planche"), manque("Sans motif", "motif", "ia_planche"),
    manque("Sans expression lue", "expression", "ia_complement"), manque("Sans type d'endroit", "type_endroit", "ia_planche"),
  ]).filter((m) => m.photos > 0);

  return {
    parFiches,
    photos: total,
    versionReglages: versionReglages(),
    outils,
    traitements,
    lot: {
      floues: d.lecture.floues.length,
      piles: {
        rafale: d.lecture.piles.filter((p) => p.raison === "rafale").length, doublon: d.lecture.piles.filter((p) => p.raison === "doublon").length,
        parIA: d.lecture.piles.filter((p) => p.source === "ia").length, sous,
      },
      similaires: d.lecture.similaires ? d.lecture.similaires.length : null,
      moments, sejours, palette: d.lecture.palette?.length ? d.lecture.palette : null,
      ia: src ? {
        version: src.version, modeles: src.lecture?.modeles ?? [], dollars: src.lecture ? src.lecture.dollars : null, quand: src.lecture?.quand ?? null,
        chapitres: src.voyage ? src.voyage.chapitres.length : null, lieux: src.lieux ? src.lieux.chapitres.length : null, nomsLus: src.lieux ? src.lieux.noms.length : null,
      } : null,
    },
    versTri: { photos: entree.photos.length, ecarts: [...parRegle].map(([regle, e]) => ({ regle, ...e })).sort((a, b) => b.photos - a.photos || a.regle.localeCompare(b.regle)) },
    manques,
    reglages: Object.entries(REGLAGES).map(([nom, r]) => ({ nom, valeur: r.valeur, regle: r.regle, depuis: r.depuis, raison: r.raison })),
  };
}

/* ─────────────────────────── les filtres de l'écran ─────────────────────────── */

export type FiltreLecture = "toutes" | "mesurees" | "non_mesurees" | "floues" | "piles" | "retenues" | "lues" | "non_lues" | "ecart" | "gens" | "floues_fiche" | "documents";
export const MOT_FILTRE: Readonly<Record<FiltreLecture, string>> = {
  toutes: "Toutes", mesurees: "Mesurées", non_mesurees: "Non mesurées", floues: "Floues", piles: "En pile", retenues: "Retenues avant l'IA",
  lues: "Lues par l'IA", non_lues: "Pas lues", ecart: "Écart posé pour le Tri",
  gens: "Gens du voyage", floues_fiche: "Pas nettes", documents: "Documents",
};
export const FILTRES_AVANT: readonly FiltreLecture[] = ["toutes", "mesurees", "non_mesurees", "floues", "piles", "retenues", "lues", "non_lues", "ecart"];
/** Lecture photo par photo : on filtre sur ce que la fiche dit, jamais sur une décision du Tri. */
export const FILTRES_FICHES: readonly FiltreLecture[] = ["toutes", "gens", "piles", "floues_fiche", "documents", "non_lues"];
export function filtrerTraitements(t: readonly TraitementPhoto[], f: FiltreLecture): TraitementPhoto[] {
  switch (f) {
    case "mesurees": return t.filter((x) => x.mesuree);
    case "non_mesurees": return t.filter((x) => !x.mesuree);
    case "floues": return t.filter((x) => x.tags.includes("floue"));
    case "piles": return t.filter((x) => x.pile !== null);
    case "retenues": return t.filter((x) => x.ia.retenue !== null);
    case "lues": return t.filter((x) => x.ia.lue);
    case "non_lues": return t.filter((x) => !x.ia.lue);
    case "gens": return t.filter((x) => !!x.fiche && x.fiche.personnes_sujet !== "0");
    case "floues_fiche": return t.filter((x) => !!x.fiche && x.fiche.flou !== "net");
    case "documents": return t.filter((x) => !!x.fiche?.document);
    case "ecart": return t.filter((x) => !!x.versTri?.ecart);
    default: return [...t];
  }
}

/** Le résultat à télécharger : le rapport, sans la moindre image. */
export const FORMAT_RAPPORT_LECTURE = "bj-etape-lecture";
export function exportDuRapport(r: RapportLecture, titre: string, quand: string): string {
  return JSON.stringify({ format: FORMAT_RAPPORT_LECTURE, version: 1, titre, quand, rapport: r }, null, 1);
}
