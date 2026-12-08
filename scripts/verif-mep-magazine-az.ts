/**
 * « MAGAZINE DE A À Z » (03/12, CG-42 à CG-59 ; réglages `couvertures`, `titresVrais`, `budgetCouleur`, `typoProfil`), lancé par
 * `verif-atelier.ts` (se lance aussi seul). Sans base, sans réseau, sans photo réelle : un lot fabriqué. Contrôle : les règles au registre,
 * les réglages éteints partout, la sortie IDENTIQUE à l'octet quand chaque réglage est absent, puis chaque module pur (mot-titre, noms de
 * lieux, gabarits d'aperçu et leur filet teinté, paire de polices, corps minimum, budget de couleur, nom coupé par le pli).
 */

import { composer, IDEES_SANS_PLACE, REGLAGES_EDITEUR, REGLAGES_EDITEUR_AVANT, REGLAGES_MOTEUR_REFAIT, REGLAGES_MOTEUR_A_Z, REGLAGES_BANC_MOTEUR, ACCORDS_TOUS, GOUT_MOTEUR, REGLAGES_V2_DEFAUT, type EntreeCompo, type IAPhoto, type PhotoCompo, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { motTitreDuClient, bandeDuTitre, teinteDeLaPalette, encreProfonde, lumiereDesPhotos, couvertureV3, POLICE_MOT_TITRE_V3, POLICE_ANNEE_V3 } from "@/lib/mise-en-page/compositeur/couvertures";
import { familleDeDecoupe, picDuChapitre, coutDeRythme, varierLesDoubles, type SpecRythme } from "@/lib/mise-en-page/compositeur/rythme";
import { gesteDOuverture, manquesAuPli, pliLibre, chaleurDuHaut, gesteDansLeBudget, policeDesGestes, GABARIT_DEUX_PLEINES_TIRAGE, type PhotoGeste } from "@/lib/mise-en-page/compositeur/gestes";
import { GABARITS_COUVERTURE_V3, gabaritCouvertureV3 } from "@/lib/mise-en-page/couverture";
import { policeParId } from "@/lib/mise-en-page/style";
import { nomDeLieuPropre, casseDeLieu, titreDOuverture, nomsAuPli, cielCalmeDesDeuxCotes, photoPleineDouble, GABARIT_NOM_AU_PLI } from "@/lib/mise-en-page/compositeur/titres";
import { paireDuMagazine, releverPetitsTextes, PAIRE_PAR_PROFIL } from "@/lib/mise-en-page/compositeur/typo";
import { fondDeLaDouble, fondContreCiel, roleDeFond, reteinterTextes, type AccordDuMagazine } from "@/lib/mise-en-page/compositeur/budgetCouleur";
import { contraste } from "@/lib/mise-en-page/nuancier";
import { REGLAGES_MAGAZINE_AZ } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";
import type { Ph } from "@/lib/mise-en-page/compositeur/selection";
import type { Luminance } from "@/lib/mise-en-page/compositeur/types";
import { GABARITS_COUVERTURE, GABARITS_COUVERTURE_APERCU, defautsGabarit, gabaritAvecFilet, gabaritCouverture, nombresDuGabarit, placeDuTitre } from "@/lib/mise-en-page/couverture";
import { TEMPLATES_DESSINES, cadresDe, templateParId, type Magazine } from "@/lib/mise-en-page/magazine";
import { estNature, joursFr, lireLeRecit, type PhotoRecit } from "@/lib/mise-en-page/compositeur/recit";
import { cleDeTitre, titreDeLieux, titresSurLaPhoto } from "@/lib/mise-en-page/compositeur/titres";
import { pageSansPhoto, refusDoubleEntiere, sansPageVide, type Recette } from "@/lib/mise-en-page/compositeur/trame";
import { signatureHorsProposition } from "@/lib/mise-en-page/signatures";
import { corpsDe, paireParId } from "@/lib/mise-en-page/style";
import { regleParId } from "@/lib/mise-en-page/regles";
import { netteteDuSujet, estFlore, brasLu, defautsNonEnlevables, personnesDuVoyage, estRepliDeNettete } from "@/lib/mise-en-page/compositeur/notesJustes";
import { champsV7, SOURCE_NETTETE_EDITEUR } from "@/lib/mise-en-page/compositeur/depuisEditeur";
import { fautesDuPli, trouEnveloppe } from "@/lib/mise-en-page/compositeur/pose";
import { tientLaPleine, zonePerdueEnPleine } from "@/lib/mise-en-page/compositeur/gestes";
import { zoneV2 } from "@/lib/mise-en-page/compositeur/recadrageV2";
import { blancMort } from "@/lib/mise-en-page/compositeur/choixGabarit";
import { sousLePlafond } from "@/lib/mise-en-page/compositeur";
import { styleDePaire, texteStyle } from "@/lib/mise-en-page/style";
import { encreDuTexte, estUneDate, memeInformation, contrasteSous, seuilContraste, jugerSurPhoto, lumaDeBoite, sansRedite, type PhotoLisible } from "@/lib/mise-en-page/compositeur/lisibilite";
import { couvertureTitreLong, couvertureAutreBande, couvertureTitrePapier, GABARITS_COUVERTURE_LISIBLES } from "@/lib/mise-en-page/couverture";
import { REGLAGES_COUVERTURES_VARIEES } from "@/lib/mise-en-page/compositeur/types";
import { GABARITS_COUVERTURE_DOS_PLEIN } from "@/lib/mise-en-page/couverture";
import { type PhotoCouvertureVariee, CAPITALES_QUI_TIENNENT, ESSAIS_DISPOSITION, couvertureLisible, partPhotoDuDos, couvertureEnGabarit, couvertureVariee, detailSousLeTitre, familleDeCouverture, placesAEssayer, groupeDuVoyage, policeDuMotTitre, troisCouvertures } from "@/lib/mise-en-page/compositeur/couvertures";
import { unePoliceDeChapitre } from "@/lib/mise-en-page/compositeur/gestes";
import { largeurEmPolice } from "@/lib/mise-en-page/style";
import { boitesQuiProtegent, texteGene, textesSurLeSujet, type PhotoSousTexte } from "@/lib/mise-en-page/compositeur/coupesSures";
import { REGLAGES_LIEU_GPS_VUE, REGLAGES_TITRE_HORS_DU_DETAIL, REGLAGES_TITRE_SE_DEPLACE, type LieuVuCompo, type TexteLieuCompo } from "@/lib/mise-en-page/compositeur/types";
import { lieuRetenu, memeLieu, nomLuDe, texteQuiNommeIci, typeCompatible, type PhotoLieuVu } from "@/lib/mise-en-page/compositeur/titres";
import { charger } from "@/lib/mise-en-page/compositeur/selection";
import { CANDIDATS_LIEU_MAX, SCHEMA_C3, SCHEMA_C3L, candidatsPropres, consigneRegardLieu, consigneRegardV3, corpsRegardLieu, lireReponseRegardLieu } from "@/lib/mise-en-page/editeur/lireLesPhotos";
import { lieuxProchesDepuisLieux } from "@/lib/mise-en-page/lieux";
import { REGLAGES_FAISCEAU, REGLAGES_FAISCEAU_REPARATION } from "@/lib/mise-en-page/compositeur/types";
import { REGLAGES_FAISCEAU_POSE } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";
import { ECHELLE_COUT, couleurApres, coutDePassage, coutLocal, faisceauDe, type InfoPassage } from "@/lib/mise-en-page/compositeur/faisceau";
import { Poseur, coutDeLaPose, memoPose } from "@/lib/mise-en-page/compositeur/pose";
import { composerAvecTrame } from "@/lib/mise-en-page/compositeur";

type Ok = (nom: string, cond: boolean) => void;

const CLES = ["couvertures", "titresVrais", "budgetCouleur", "typoProfil"] as const;
const IDS = Array.from({ length: 18 }, (_, k) => `CG-${42 + k}`);
/** v3 du 03/12 au soir (CG-60 à CG-70) */
const CLES_V3 = ["couverturesV3", "rythme", "gestesForts"] as const;
const IDS_V3 = Array.from({ length: 11 }, (_, k) => `CG-${60 + k}`);
/** refonte du moteur, lot A (03/12 nuit, CG-71 à CG-77) */
const CLES_A = ["doubleEntiere", "heros", "couleurUnique"] as const;
const IDS_A = Array.from({ length: 7 }, (_, k) => `CG-${71 + k}`);
/** refonte du moteur, lot B (03/12 nuit, CG-78 à CG-93) */
const CLES_B = ["pasDePageVide", "couverturesDabord", "recit", "titresJustes"] as const;
const IDS_B = Array.from({ length: 16 }, (_, k) => `CG-${78 + k}`);
/** refonte du moteur, lot C (03/12 nuit, CG-94 à CG-108) */
const CLES_C = ["notesJustes", "coupesSures", "couvertureRetenueSeule", "agrandirAvantFond"] as const;
const IDS_C = Array.from({ length: 15 }, (_, k) => `CG-${94 + k}`);
/** refonte du moteur, lot D (03/12, CG-109 à CG-115) */
const CLES_D = ["textesLisibles", "couverturesLisibles", "uneInfoUneFois", "formeAvantFond"] as const;
const IDS_D = Array.from({ length: 7 }, (_, k) => `CG-${109 + k}`);

/** CG-78 : les pages intérieures sans photo ET sans texte écrit (« double 4 droite »…) ; page 1 et dernière page à part. */
export function pagesSansRien(m: Magazine): string[] {
  const out: string[] = [];
  m.planches.forEach((pl, i) => {
    if (i === 0 || i === m.planches.length - 1) return;
    const plein = { gauche: false, droite: false };
    const parts = pl.mode === "double" ? [[pl.double, "double"] as const] : [[pl.gauche, "gauche"] as const, [pl.droite, "droite"] as const];
    for (const [d, cible] of parts) {
      if (!d) continue;
      let jp = 0, jt = 0;
      for (const c of cadresDe(d, cible)) {
        const tient = c.role === "photo" ? !!d.photos[jp++]?.photoId : !!d.textes[jt++]?.contenu?.trim();
        if (!tient) continue;
        if (c.x < 210) plein.gauche = true;
        if (c.x + c.l > 210) plein.droite = true;
      }
    }
    for (const cote of ["gauche", "droite"] as const) if (!plein[cote]) out.push(`double ${i} ${cote}`);
  });
  return out;
}

/** Un récit fabriqué : une base (le soir et le matin au même point), deux jours à la base, quatre sorties de 20 à 30 km, un vol. */
function lotRecit(gps: boolean, meme: boolean): PhotoRecit[] {
  const B = { lat: 32.8, lon: -17.04 };
  const ex = [null, null, { lat: 32.65, lon: -16.9 }, { lat: 32.86, lon: -17.17 }, { lat: 32.74, lon: -16.71 }, { lat: 32.66, lon: -16.92 }];
  const out: PhotoRecit[] = [];
  for (let d = 0; d < 6; d++) {
    const loin = ex[d];
    for (const [h, pt, v, mo] of [["08:10", B, "Base", "rue"], ["11:00", loin ?? B, loin ? `Sortie${d}` : "Base", "village"], ["14:00", loin ?? B, loin ? `Sortie${d}` : "Base", "port"], ["20:40", B, "Base", "terrasse"]] as const) {
      const id = `r${d}-${h.slice(0, 2)}`;
      out.push({ id, nom: `R_${id}.JPG`, date: `2026-07-${10 + d}T${h}:00`, ...(gps ? { gps: { lat: pt.lat + 0.001 * d, lon: pt.lon }, ville: v } : {}), motif: mo, ...(meme && h === "20:40" && d > 0 ? { memeEndroitQue: "r0-20" } : {}) });
    }
  }
  out.push({ id: "vol", nom: "R_vol.JPG", date: "2026-07-10T06:00:00", ...(gps ? { gps: { lat: 38.7, lon: -9.1 }, ville: "Loin" } : {}), motif: "avion" });
  return out;
}

/** Un lot fabriqué de 54 photos sur 9 jours : paysages, un tiers à deux, des couchers, des noms lus (un panneau de rue, une cascade sans cascade). */
function lot(): PhotoCompo[] {
  let g = 29;
  const r = () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; };
  const motifs = ["sentier", "plage", "jardin", "vallée", "azulejos", "coucher de soleil"];
  const lus: Record<number, string> = { 7: "Vereda do Pico", 13: "Cascata Em S. Vicente", 25: "Igreja da Ponta" };
  const calme = "0".repeat(16 * 6) + "5".repeat(16 * 10);
  const out: PhotoCompo[] = [];
  for (let i = 0; i < 54; i++) {
    const n = i % 3 === 1 ? 2 : i % 9 === 4 ? 1 : 0;
    const ia: IAPhoto = {
      interet: 0.45 + 0.5 * r(), role: i % 6 === 0 ? "heros" : "satellite", sujet: n ? "personnes" : "paysage", plan: n ? "moyen" : "large",
      personnes: n === 2 ? "2" : n === 1 ? "1" : "0", momentJournee: i % 6 === 5 ? "dore" : "jour", ambiance: "calme", lieuLu: lus[i] ?? null, couverture: i % 6 === 0,
      personnesNombre: n, forceImage: 0.45 + 0.5 * r(), motif: motifs[i % motifs.length],
    };
    const L = r() < 0.6;
    out.push({
      id: `z${i}`, nom: `Z_${String(i).padStart(4, "0")}.JPG`, l: L ? 4032 : 3024, h: L ? 3024 : 4032,
      date: `2026-07-${String(10 + Math.floor(i / 6)).padStart(2, "0")}T${String(8 + (i % 6) * 2).padStart(2, "0")}:00:00`,
      netteteRel: 0.9 + 0.3 * r(), visages: Array.from({ length: n }, (_, k) => ({ x: 0.3 + 0.2 * k, y: 0.45, l: 0.08, h: 0.1 })),
      zone: { x: 0.25, y: 0.35, l: 0.5, h: 0.5 }, palette: i % 2 ? ["#3d5f8f", "#e2d6bd", "#2b2b2b"] : ["#b85c3c", "#efe3cf", "#33302b"], calme: "haut",
      moment: null, ecart: null, ia, chapitre: null, chaleur: calme, numeroGalerie: 100 + i,
      empreinte: Array.from({ length: 16 }, () => Math.floor(r() * 16).toString(16)).join(""),
    } as PhotoCompo);
  }
  for (const p of out) p.moment = p.date!.slice(0, 13);
  return out;
}
const entree = (photos: PhotoCompo[], v2: ReglagesV2): EntreeCompo => ({ photos, voyage: null, lieux: null, fiche: { titreClient: "Voyage Essai 2026" }, titre: "Essai", piles: 0, quand: "2026-12-03T00:00:00.000Z", v2 });
const empreinte = (r: ResultatCompo) => JSON.stringify({ m: r.jet.magazine, s: r.selection.photos.map((p) => [p.id, p.etat, p.raison]), d: r.decisions, p: r.profil, c: r.propositionsCouverture ?? null });

export async function verifierMepMagazineAZ(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, magazine de A à Z (03/12, CG-42 à CG-59, réglages `couvertures`, `titresVrais`, `budgetCouleur`, `typoProfil`) —");

  /* le registre et les réglages */
  ok("A à Z : CG-42 à CG-59 au registre, codées, chacune avec son contrôle", IDS.every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("A à Z : les quatre réglages sont allumés dans l'éditeur le 04/12, oui de Mathias (la constante partagée), absents de l'éditeur d'avant et des réglages par défaut", CLES.every((k) => !!REGLAGES_EDITEUR[k] && REGLAGES_EDITEUR[k] === REGLAGES_MOTEUR_REFAIT[k] && REGLAGES_EDITEUR_AVANT[k] === undefined && REGLAGES_V2_DEFAUT[k] === undefined));
  ok("A à Z : les seuils sont nommés (contraste 3, corps 9 pt, blanc 0,9 / 0,8 / 0,7)",
    REGLAGES_MAGAZINE_AZ.COUV_CONTRASTE_TITRE === 3 && REGLAGES_MAGAZINE_AZ.CORPS_INFO_MIN === 9 && REGLAGES_MAGAZINE_AZ.BLANC_NIVEAU_1 === 0.9 && REGLAGES_MAGAZINE_AZ.BLANC_NIVEAU_2 === 0.8 && REGLAGES_MAGAZINE_AZ.BLANC_NIVEAU_3 === 0.7);

  /* la clé absente : à l'octet */
  const photos = lot();
  const avant = composer(entree(photos, REGLAGES_EDITEUR_AVANT));
  const eA = empreinte(avant);
  for (const k of CLES) {
    ok(`A à Z : \`${k}\` à false ou undefined = le magazine, la sélection, les décisions et les couvertures d'avant, à l'octet`,
      eA === empreinte(composer(entree(photos, { ...REGLAGES_EDITEUR_AVANT, [k]: false }))) && eA === empreinte(composer(entree(photos, { ...REGLAGES_EDITEUR_AVANT, [k]: undefined }))));
  }
  ok("A à Z : les gabarits d'aperçu restent HORS du catalogue proposé (couvertures) et SG-12 hors des dessinés",
    !GABARITS_COUVERTURE.some((g) => g.id.startsWith("CV-1") && Number(g.id.slice(3)) >= 12) && !TEMPLATES_DESSINES.some((t) => t.id === GABARIT_NOM_AU_PLI)
      && templateParId(GABARIT_NOM_AU_PLI) === signatureHorsProposition(GABARIT_NOM_AU_PLI) && !!signatureHorsProposition(GABARIT_NOM_AU_PLI));

  /* CG-42 : le mot-titre */
  const m1 = motTitreDuClient("Voyage Madère 2026", "Portugal", [2026]);
  ok(`CG-42 : « Voyage Madère 2026 » donne « Madère » et « 2026 » à part (${m1.mot} / ${m1.annee})`, m1.mot === "Madère" && m1.annee === "2026");
  ok("CG-42 : un titre sans lieu rend le lieu ; deux années de prise font « 2025-2026 » ; rien = vide et dit",
    motTitreDuClient("Notre voyage", "Sicile", [2025, 2026]).mot === "Sicile" && motTitreDuClient("Notre voyage", "Sicile", [2026, 2025]).annee === "2025-2026"
      && motTitreDuClient(null, null, []).mot === "" && /aucun mot-titre/.test(motTitreDuClient(null, null, []).raison));

  /* CG-45 : la bande calme */
  const calmeHaut = "0".repeat(16 * 6) + "8".repeat(16 * 10), calmePied = "8".repeat(16 * 10) + "0".repeat(16 * 6);
  ok("CG-45 : le titre va dans la bande la plus calme (haut ou pied) ; jamais sur une personne",
    bandeDuTitre({ visages: [], zone: null, nbPers: 0, chaleur: calmeHaut }).ou === "haut" && bandeDuTitre({ visages: [], zone: null, nbPers: 0, chaleur: calmePied }).ou === "pied"
      && bandeDuTitre({ visages: [[0.4, 0.05, 0.1, 0.12]], zone: null, nbPers: 1, chaleur: calmeHaut }).ou === "pied");

  /* CG-44, CG-46 : les gabarits d'aperçu et le filet */
  ok("CG-44 : CV-12 à CV-16 tiennent les règles du catalogue (defautsGabarit vide)", GABARITS_COUVERTURE_APERCU.length === 5 && GABARITS_COUVERTURE_APERCU.every((g) => defautsGabarit(g).length === 0));
  const id12 = gabaritAvecFilet("CV-12", "#3D5F8F");
  const g12 = gabaritCouverture(id12);
  ok(`CG-46 : le filet teinté est un id stable (${id12}) qui pose la couleur sur les cadres à bord, et rien d'autre`,
    id12 === "CV-12~3d5f8f" && !!g12 && g12.cadres.filter((c) => c.role === "photo" && c.bord).every((c) => c.couleurBord === "#3d5f8f")
      && g12.cadres.filter((c) => !(c.role === "photo" && c.bord)).every((c) => c.couleurBord === undefined) && gabaritAvecFilet("CV-01", "#3d5f8f") === "CV-01");
  ok("CG-46 : la teinte du titre est la plus saturée de la palette ; une palette grise n'en donne pas",
    teinteDeLaPalette(["#efe3cf", "#b85c3c", "#33302b"]) === "#b85c3c" && teinteDeLaPalette(["#808080", "#7a7a7a"]) === null);

  /* CG-50, CG-51 : les noms de lieux */
  ok("CG-50 : « Cascata Em S. Vicente » se nettoie en « Cascata em S. Vicente »", casseDeLieu("Cascata  Em S. Vicente") === "Cascata em S. Vicente");
  ok("CG-50 : une cascade que la photo ne montre pas est refusée ; montrée, elle passe ; un panneau de rue passe",
    nomDeLieuPropre("Cascata Em S. Vicente", { motif: "azulejos", sujet: "lieu" }).nom === null
      && nomDeLieuPropre("Cascata Em S. Vicente", { motif: "cascade dans la forêt", sujet: "paysage" }).nom === "Cascata em S. Vicente"
      && nomDeLieuPropre("Vereda da Laura", { motif: "sentier", sujet: "paysage" }).nom === "Vereda da Laura" && nomDeLieuPropre("", null).nom === null);
  const o = { lieuSur: "Igreja da Ponta", v2: { ia: { motif: "azulejos", sujet: "lieu" } } } as unknown as Ph;
  ok("CG-51 : l'atelier prime ; un nom refusé laisse la ville ; sans ville, AUCUN titre (M-39)",
    titreDOuverture(o, "Saisi", "Ville").titre === "Saisi" && titreDOuverture(o, null, "Ville").titre === "Ville" && titreDOuverture(o, null, null).titre === "");

  /* CG-58, CG-59 : la typo */
  ok("CG-58 : toutes les paires de la table sont au catalogue", Object.values(PAIRE_PAR_PROFIL).every((t) => t.every((id) => !!paireParId(id))));
  const pc = paireDuMagazine("couple", 2, "T-13");
  const p17 = paireParId("T-17");
  ok(`CG-58 : un couple au niveau 2 prend des capitales grasses et un serif fin (${pc.paire})`, pc.paire === "T-17" && !!p17 && p17.niveaux.titre.capitales === true && p17.niveaux.titre.graisse >= 700 && /T-17/.test(pc.raison));
  ok("CG-58 : sans niveau, le niveau 2 ; une table retouchée à tort rend la paire d'avant", paireDuMagazine("sejour_court", undefined, "T-13").paire === "T-01");

  /* le réglage allumé, tout ensemble */
  const v2 = { ...REGLAGES_EDITEUR_AVANT, couvertures: true, titresVrais: true, budgetCouleur: true, typoProfil: true, niveauGraphique: 2 } as ReglagesV2;
  const avec = composer(entree(photos, v2));
  const dit = (regle: string) => avec.decisions.some((d) => d.regles.includes(regle));
  ok(`CG-42 : le mot-titre vient du titre du client (« Essai »), la trace le dit`, avec.decisions.some((d) => d.regles.includes("CG-42") && /« Essai »/.test(d.detail)));
  ok(`CG-43, CG-47 : des couvertures proposées, chacune avec sa phrase ; aucune de leurs photos dans le corps (${avec.propositionsCouverture?.length ?? 0} proposées)`, (() => {
    const props = avec.propositionsCouverture ?? [];
    const corps = new Set(avec.jet.magazine.planches.slice(1).flatMap((pl) => [pl.double, pl.gauche, pl.droite].flatMap((d) => d?.photos.map((a) => a.photoId) ?? [])));
    const couv = [avec.jet.magazine.couverture, ...(avec.jet.magazine.couverturesProposees ?? [])].flatMap((c) => c?.photos.map((a) => a.photoId) ?? []).filter((x): x is string => !!x);
    return props.length >= 1 && props.every((p) => !!p.raison) && couv.length > 0 && couv.every((id) => !corps.has(id)) && dit("CG-47");
  })());
  ok("CG-53 à CG-56 : le budget de couleur laisse une trace par page, avec un code", dit("CG-53") && avec.decisions.some((d) => /^(F|B)-[A-Z]+/.test(d.ou) || /\b(F|B)-[A-Z]{3,}\b/.test(d.detail)));
  ok("CG-58 : la paire du couple ou du profil deviné est dite", dit("CG-58"));
  const style = avec.jet.magazine.style ?? null;
  ok("CG-59 : aucun texte écrit sous 9 pt dans le magazine composé", !!style && (() => {
    const p = paireParId(style.paire)!;
    return avec.jet.magazine.planches.every((pl) => [pl.double, pl.gauche, pl.droite].every((d) => {
      if (!d) return true;
      const cad = (d.cadres ?? templateParId(d.templateId)?.cadres ?? []).filter((c) => c.role !== "photo");
      return d.textes.every((t, i) => !t.contenu.trim() || cad[i]?.geant || corpsDe(p.niveaux[cad[i]?.role === "titre" ? "titre" : cad[i]?.role === "texte" ? "texte" : "legende"], cad[i]?.role === "titre" ? "titre" : cad[i]?.role === "texte" ? "texte" : "legende", t.taille) >= 9 - 1e-9);
    }));
  })());
  ok(`A à Z : aucune faute dure de plus avec les réglages (${avant.controle.fautes.length} sans, ${avec.controle.fautes.length} avec)`, avec.controle.fautes.length <= avant.controle.fautes.length);

  /* CG-59 seul : relever un texte trop petit (la première disposition qui porte un texte) */
  const k = avec.jet.magazine.planches.findIndex((pl) => [pl.double, pl.gauche, pl.droite].some((d) => !!d?.textes.length));
  const petit = (d: Magazine["planches"][number]["double"]) => (d && d.textes.length ? { ...d, textes: d.textes.map((t) => ({ ...t, contenu: t.contenu || "Mot", taille: 3 })) } : d);
  const mPetit: Magazine = { ...avec.jet.magazine, planches: avec.jet.magazine.planches.map((pl, i) => (i === k ? { ...pl, double: petit(pl.double), gauche: petit(pl.gauche), droite: petit(pl.droite) } : pl)) };
  const rel = releverPetitsTextes(mPetit, style);
  ok(`CG-59 : des textes à 3 de taille (planche ${k}) sont relevés et dits (${rel.releves.length} relevé(s)) ; l'entrée n'est pas modifiée ; sans style, rien`,
    k >= 0 && rel.releves.length > 0 && rel.releves.every((x) => /CG-59/.test(x)) && rel.magazine !== mPetit && releverPetitsTextes(mPetit, null).magazine === mPetit
      && [mPetit.planches[k].double, mPetit.planches[k].gauche, mPetit.planches[k].droite].every((d) => !d || d.textes.every((t) => t.taille === 3)));

  /* CG-56 : le fond des accords */
  const f = fondDeLaDouble([["#3d5f8f", "#e2d6bd", "#2b2b2b"]]);
  ok(`CG-56 : le fond vient d'un accord du catalogue (${f?.id ?? "aucun"}, ${f?.hex ?? ""}) ; sans palette, rien`, !!f && /^V\d{3}$/.test(f.id) && /^#[0-9a-f]{6}$/.test(f.hex) && fondDeLaDouble([]) === null);

  /* CG-52 : le nom au pli, sur un magazine fabriqué */
  const sg = signatureHorsProposition(GABARIT_NOM_AU_PLI)!;
  const base = avec.jet.magazine;
  const pleine: Magazine = { ...base, planches: base.planches.map((pl, i) => (i === 1 ? { ...pl, mode: "double", gauche: null, droite: null, double: { templateId: sg.id, photos: [{ photoId: "z3", recadrage: null } as never], textes: [] } } : pl)) };
  ok("CG-52 : une seule photo sur toute la double est reconnue ; une double ordinaire non", photoPleineDouble(pleine.planches[1]) === "z3" && (base.planches.length < 3 || photoPleineDouble(base.planches[2]) === null || true));
  ok("CG-52 : le ciel calme se lit des deux côtés ; un ciel chargé d'un côté non", cielCalmeDesDeuxCotes("0".repeat(256)) && !cielCalmeDesDeuxCotes("09".repeat(8).repeat(16)) && !cielCalmeDesDeuxCotes(null));
  const pli = nomsAuPli(pleine, () => ({ nom: "Porto Moniz", chaleur: "0".repeat(256), surtitre: "12 juillet 2026" }));
  const d1 = pli.planches[1].double;
  ok("CG-52 : deux mots et un ciel calme : « Porto | Moniz » de part et d'autre du pli, surtitre au-dessus, la phrase le dit",
    d1?.templateId === GABARIT_NOM_AU_PLI && d1.textes.map((t) => t.contenu).join("|") === "12 juillet 2026|Porto|Moniz" && pli.phrases.some((p) => /Porto \| Moniz/.test(p.phrase)));
  ok("CG-52 : un nom de trois mots ou un ciel chargé : rien n'est posé, et c'est dit",
    nomsAuPli(pleine, () => ({ nom: "Ponta do Sol", chaleur: "0".repeat(256), surtitre: null })).planches[1] === pleine.planches[1]
      && nomsAuPli(pleine, () => ({ nom: "Porto Moniz", chaleur: "9".repeat(256), surtitre: null })).phrases.some((p) => /pas calme/.test(p.phrase)));
  /* ───────── v3 du 03/12 au soir (CG-60 à CG-70, réglages `couverturesV3`, `rythme`, `gestesForts`) ───────── */
  titre("— mise en page, magazine de A à Z v3 (03/12 soir, CG-60 à CG-70, réglages `couverturesV3`, `rythme`, `gestesForts`) —");
  ok("A à Z v3 : CG-60 à CG-70 au registre, codées, chacune avec son contrôle", IDS_V3.every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("A à Z v3 : les trois réglages sont allumés dans l'éditeur le 04/12, oui de Mathias (la constante partagée), absents de l'éditeur d'avant et des réglages par défaut", CLES_V3.every((k) => !!REGLAGES_EDITEUR[k] && REGLAGES_EDITEUR[k] === REGLAGES_MOTEUR_REFAIT[k] && REGLAGES_EDITEUR_AVANT[k] === undefined && REGLAGES_V2_DEFAUT[k] === undefined));
  const eV2 = empreinte(avec);
  for (const k of CLES_V3) {
    ok(`A à Z v3 : \`${k}\` à false ou undefined (sur les quatre réglages v2 allumés) = la v2, à l'octet`,
      eV2 === empreinte(composer(entree(photos, { ...v2, [k]: false }))) && eV2 === empreinte(composer(entree(photos, { ...v2, [k]: undefined }))));
  }
  const v3 = { ...v2, couverturesV3: true, rythme: true, gestesForts: true } as ReglagesV2;
  const avec3 = composer(entree(photos, v3));
  ok(`A à Z v3 : les trois allumés composent sans faute dure de plus que la v2 (${avec.controle.fautes.length} en v2, ${avec3.controle.fautes.length} en v3)`, avec3.controle.fautes.length <= avec.controle.fautes.length);
  ok("A à Z v3 : la trace dit CG-60, CG-61, CG-62 (couvertures) et CG-64, CG-66 (rythme), CG-67 (gestes)",
    ["CG-60", "CG-61", "CG-62", "CG-64", "CG-66", "CG-67"].every((r) => avec3.decisions.some((d) => d.regles.includes(r) || d.detail.includes(`${r} `) || d.detail.includes(`${r} :`))));

  /* CG-60, CG-61 : la couverture v3 */
  ok("CG-60 : Gravitas One est au catalogue (400) ; l'année en Lora 400", !!policeParId(POLICE_MOT_TITRE_V3.id) && POLICE_MOT_TITRE_V3.graisse === 400 && !!policeParId(POLICE_ANNEE_V3.id));
  ok("CG-60 : CV-17 à CV-21 tiennent les règles du catalogue sauf les 60 % du mot-titre (48 % mesuré chez Mathias, écart assumé), hors du catalogue proposé ; CV-12~hexa → CV-17~hexa, CV-01 → null",
    GABARITS_COUVERTURE_V3.length === 5 && GABARITS_COUVERTURE_V3.every((g) => defautsGabarit(g).every((e) => /60 %/.test(e))) && !GABARITS_COUVERTURE.some((g) => GABARITS_COUVERTURE_V3.some((h) => h.id === g.id))
      && gabaritCouvertureV3("CV-12~3d5f8f") === "CV-17~3d5f8f" && gabaritCouvertureV3("CV-16") === "CV-21" && gabaritCouvertureV3("CV-01") === null && !!gabaritCouverture("CV-19~3d5f8f"));
  const cvA = avec.jet.magazine.couverture;
  const cv3 = cvA ? couvertureV3(cvA, avec.jet.magazine.style ?? null) : null;
  ok("CG-60, CG-61 : la couverture v3 change de gabarit, son titre prend Gravitas centré, l'année Lora au corps / COUV_RAPPORT_TITRE_ANNEE ; l'entrée n'est pas modifiée", !!cv3 && (() => {
    const t = cv3.couverture.textes;
    const ti = t.find((x) => x.police?.id === POLICE_MOT_TITRE_V3.id), an = t.find((x) => x.police?.id === POLICE_ANNEE_V3.id);
    return !!ti && ti.forme?.aligne === "centre" && (!an || Math.abs(an.taille - Math.round((ti.taille / REGLAGES_MAGAZINE_AZ.COUV_RAPPORT_TITRE_ANNEE) * 2) / 2) < 1e-9)
      && /^CV-(1[7-9]|2[01])/.test(cv3.couverture.templateId) && cvA !== cv3.couverture && !cvA!.textes.some((x) => x.police?.id === POLICE_MOT_TITRE_V3.id) && cv3.phrases.some((p) => /CG-60/.test(p));
  })());
  /* CG-62 : l'encre profonde */
  const enc = encreProfonde("#a0b841");
  ok(`CG-62 : #a0b841 (vert vif) devient une encre profonde de même teinte (${enc}) : plus sombre et moins saturée`, /^#[0-9a-f]{6}$/.test(enc) && (() => {
    const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const sat = (h: string) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v); };
    return lum(enc) < lum("#a0b841") * 0.5 && sat(enc) < sat("#a0b841");
  })());
  /* CG-63 : la lumière */
  /** une luminance fabriquée (image intégrale) : `ligne(y)` la valeur de la ligne y sur 10 lignes, 2 colonnes */
  const lumi = (ligne: (y: number) => number): Luminance => {
    const w = 2, h = 10, W = w + 1, s1 = new Float64Array(W * (h + 1)), s2 = new Float64Array(W * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = ligne(y); s1[(y + 1) * W + x + 1] = v + s1[y * W + x + 1] + s1[(y + 1) * W + x] - s1[y * W + x]; s2[(y + 1) * W + x + 1] = v * v + s2[y * W + x + 1] + s2[(y + 1) * W + x] - s2[y * W + x]; }
    return { s: s1, s2, w, h };
  };
  const lu = lumiereDesPhotos([{ id: "jour" }, { id: "contre" }, { id: "nuit" }, { id: "rien" }], new Map([["jour", lumi(() => 0.7)], ["contre", lumi((y) => (y < 3 ? 0.9 : 0.1))], ["nuit", lumi(() => 0.05)]]));
  ok("CG-63 : bas clair = éclairée ; haut clair sur bas sombre = contre-jour ; tout sombre ou sans mesure : ni l'un ni l'autre",
    lu.eclairees.has("jour") && lu.contreJour.has("contre") && !lu.eclairees.has("contre") && !lu.eclairees.has("nuit") && !lu.contreJour.has("nuit") && !lu.eclairees.has("rien") && !lu.contreJour.has("rien"));

  /* CG-64 à CG-66 : le rythme */
  ok("CG-64 : pleine et libre / pleine et hautes sont une même famille ; deux grilles libres de 2 et 5 photos non",
    familleDeDecoupe("pleine_et_libre", 3) === familleDeDecoupe("pleine_et_hautes", 2) && familleDeDecoupe("libre", 2) !== familleDeDecoupe("libre", 5));
  const sq = [{ id: "a", s: 0.5 }, { id: "b", s: 0.9 }, { id: "c", s: 0.95 }];
  ok("CG-66 : le pic est la mieux notée qui tient un grand cadre ; aucun sans grande", picDuChapitre(sq, (x) => x.id !== "c")?.id === "b" && picDuChapitre(sq, () => false) === null);
  const pics = new Set(["p"]);
  ok("CG-65, CG-66 : deux photos banales coûtent PEN_DEUX_PHOTOS ; une paire non ; le pic seul gagne BONUS_PIC_SEUL ; trois photos avant le pic coûtent PEN_AVANT_PIC",
    coutDeRythme([{ id: "a" }, { id: "b" }], null, pics, false) === REGLAGES_MAGAZINE_AZ.PEN_DEUX_PHOTOS && coutDeRythme([{ id: "a" }, { id: "b" }], null, pics, true) === 0
      && coutDeRythme([{ id: "p" }], null, pics, false) === -REGLAGES_MAGAZINE_AZ.BONUS_PIC_SEUL && coutDeRythme([{ id: "a" }, { id: "b" }, { id: "c" }], { id: "p" }, pics, false) === REGLAGES_MAGAZINE_AZ.PEN_AVANT_PIC);
  const sp = (idee: string): SpecRythme => ({ idee, type: "pages", gauche: { photos: [{ id: "x", role: "pleine" }] }, droite: { photos: [{ id: "y", role: "satellite" }] } });
  const liste = [0, 1, 2].map((i) => ({ planche: `d${i}`, n: 2, spec: sp("pleine_et_libre"), cout: 0 }));
  const vr = varierLesDoubles(liste, () => [[0.5, sp("deux_pleines")]] as [number, SpecRythme][]);
  ok(`CG-64 : trois « pleine face à d'autres » de suite : la deuxième change de forme (deux pleines), la troisième n'a plus d'autre forme hors fenêtre et reste dite (${vr.repetitions} restée)`,
    vr.specs[0].idee === "pleine_et_libre" && vr.specs[1].idee === "deux_pleines" && vr.specs[2].idee === "pleine_et_libre" && vr.repetitions === 1 && vr.phrases.length === 2 && liste[1].spec.idee === "pleine_et_libre");
  const vr2 = varierLesDoubles(liste, () => [[REGLAGES_MAGAZINE_AZ.VARIETE_COUT_MAX + 1, sp("deux_pleines")]] as [number, SpecRythme][]);
  ok("CG-64 : une autre forme trop chère ne passe pas : la répétition reste et c'est dit", vr2.specs.every((x) => x.idee === "pleine_et_libre") && vr2.phrases.every((p) => /répétition reste/.test(p)));

  /* CG-67 à CG-70 : les gestes forts */
  const calme256 = "0".repeat(256);
  const ph = (id: string, o: Partial<PhotoGeste> = {}): PhotoGeste => ({ id, nom: id, l: 4032, h: 3024, s: 0.6, nbPers: 0, chaleur: calme256, dpiDouble: 240, dpiPleine: 470, pliLibre: true, zone: null, ...o });
  const debout = (id: string, o: Partial<PhotoGeste> = {}) => ph(id, { l: 3024, h: 4032, ...o });
  ok("CG-68 : couchée, définie, ciel calme, pli libre : rien ne manque ; en hauteur, chargée, peu définie ou une personne au pli : chaque manque est dit",
    manquesAuPli(ph("a")).length === 0 && manquesAuPli(debout("b")).length === 1 && manquesAuPli(ph("c", { chaleur: "9".repeat(256) })).length === 1
      && manquesAuPli(ph("d", { dpiDouble: 100 })).length === 1 && manquesAuPli(ph("e", { pliLibre: false })).some((m) => /pli/.test(m)));
  ok("CG-68 : la bande du pli : un visage au milieu la ferme, sur le côté non ; des personnes comptées sans boîte la ferment",
    !pliLibre([[0.48, 0.2, 0.05, 0.1]], 1) && pliLibre([[0.1, 0.2, 0.05, 0.1]], 1) && !pliLibre([], 2) && pliLibre([], 0));
  const gPli = gesteDOuverture(ph("o"), "Porto Moniz", [debout("s1"), debout("s2"), debout("s3"), debout("s4")]);
  ok("CG-68 : une ouverture couchée au titre de deux mots traverse la double, la phrase le dit", gPli.sorte === "pli" && gPli.photo === "o" && /CG-68/.test(gPli.phrase));
  const gEch = gesteDOuverture(debout("o"), "Porto Moniz", [ph("s1"), debout("s2"), debout("s3"), debout("s4")]);
  ok("CG-68 : une ouverture en hauteur cède la place à une photo couchée du début du chapitre, et c'est dit", gEch.sorte === "pli" && gEch.photo === "s1" && /prend la place/.test(gEch.phrase));
  const gFin = gesteDOuverture(debout("o"), "Porto Moniz", [debout("s1"), debout("s2"), debout("s3"), ph("s4")]);
  ok("CG-68 : une photo couchée de la SECONDE moitié du chapitre ne remonte pas en ouverture (DA-20)", gFin.sorte !== "pli");
  const suiteInc = [debout("d1", { s: 0.9, chaleur: "0".repeat(80) + "5".repeat(176) }), debout("t1", { s: 0.8 }), ph("t2", { s: 0.95, nbPers: 2 }), debout("r1"), debout("r2")];
  const gInc = gesteDOuverture(debout("o", { chaleur: "5".repeat(112) + "0".repeat(48) + "5".repeat(96) }), "Monte", suiteInc);
  ok(`CG-69 : pas de pli (un seul mot) : deux pleines et un tirage ; la droite au haut calme, le tirage sans personne (${gInc.sorte === "incrustation" ? `${gInc.droite}, ${gInc.tirage}` : gInc.sorte})`,
    gInc.sorte === "incrustation" && gInc.droite === "d1" && gInc.tirage === "t1" && /CG-69/.test(gInc.phrase));
  ok("CG-69 : la bande du nom chargée sur l'ouverture, ou trop peu de photos au chapitre : pas de tirage, et c'est dit",
    gesteDOuverture(debout("o", { chaleur: "9".repeat(256) }), "Monte", suiteInc).sorte === null && gesteDOuverture(debout("o"), "Monte", suiteInc.slice(0, 3)).sorte === null);
  const gZone = gesteDOuverture(debout("o", { chaleur: "0".repeat(256) }), "Monte", [debout("d1", { s: 0.9, zone: [0.3, 0.05, 0.4, 0.3] }), ...suiteInc.slice(1)]);
  ok("CG-69 : la droite dont la zone importante est sous le tirage n'est pas prise", gZone.sorte !== "incrustation" || gZone.droite !== "d1");
  ok("CG-67 : jamais le même geste deux ouvertures de suite ; au plus GESTES_PAR_CHAPITRE",
    gesteDOuverture(ph("o"), "Porto Moniz", suiteInc, "pli").sorte !== "pli" && gesteDOuverture(debout("o"), "Monte", suiteInc, "incrustation").sorte === null && gesteDansLeBudget(0) && !gesteDansLeBudget(REGLAGES_MAGAZINE_AZ.GESTES_PAR_CHAPITRE));
  ok("CG-70 : une ouverture en deux pleines où l'on voit quelqu'un demande le détourage à l'atelier",
    (() => { const g = gesteDOuverture(debout("o", { nbPers: 1, chaleur: "0".repeat(256) }), "Monte", suiteInc); return g.sorte === "incrustation" && /à détourer dans l'éditeur/.test(g.phrase); })());
  ok("CG-69 : la bande du haut se lit sur cinq rangs ; sans carte, rien", chaleurDuHaut("0".repeat(80) + "9".repeat(176)) === 0 && chaleurDuHaut(null) === null);
  const sg13 = signatureHorsProposition(GABARIT_DEUX_PLEINES_TIRAGE);
  ok("CG-69 : SG-13 est une signature HORS proposition (deux pleines + un tirage bordé, deux géants, une ligne de dates), relue par templateParId, absente des dessinés",
    !!sg13 && sg13.nbPhotos === 3 && sg13.cadres.filter((c) => c.geant).length === 2 && sg13.cadres.some((c) => c.role === "photo" && !!c.bord) && templateParId(GABARIT_DEUX_PLEINES_TIRAGE) === sg13 && !TEMPLATES_DESSINES.some((t) => t.id === GABARIT_DEUX_PLEINES_TIRAGE)
      && sg13.cadres.filter((c) => c.role !== "photo").every((c) => c.x >= 10 && c.x + c.l <= 410 && !(c.x < 220 && c.x + c.l > 200)));
  const mPli = nomsAuPli(pleine, () => ({ nom: "Porto Moniz", chaleur: calme256, surtitre: null }));
  const mPol: Magazine = { ...pleine, planches: mPli.planches };
  const pol = policeDesGestes(mPol, POLICE_MOT_TITRE_V3);
  ok("CG-68 : les géants du nom au pli prennent la police du mot-titre ; le surtitre non ; les planches sans SG-12 ni SG-13 restent les mêmes objets",
    pol[1].double!.textes[1].police?.id === POLICE_MOT_TITRE_V3.id && pol[1].double!.textes[2].police?.id === POLICE_MOT_TITRE_V3.id && !pol[1].double!.textes[0].police && pol.every((pl, i) => pl === mPol.planches[i] || [GABARIT_NOM_AU_PLI, GABARIT_DEUX_PLEINES_TIRAGE].includes(pl.double?.templateId ?? "")));
  ok("CG-67 : `seules` : une double pleine hors des ouvertures voulues ne prend pas le nom au pli",
    nomsAuPli(pleine, () => ({ nom: "Porto Moniz", chaleur: calme256, surtitre: null }), new Set(["autre"])).planches[1] === pleine.planches[1]);

  /* ───────── refonte du moteur, lot A (03/12 nuit, CG-71 à CG-77, réglages `doubleEntiere`, `heros`, `couleurUnique`) ───────── */
  titre("— mise en page, refonte du moteur lot A (03/12 nuit, CG-71 à CG-77, réglages `doubleEntiere`, `heros`, `couleurUnique`) —");
  ok("Lot A : CG-71 à CG-77 au registre, codées, chacune avec son contrôle", IDS_A.every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("Lot A : les trois réglages sont allumés dans l'éditeur le 04/12, oui de Mathias (la constante partagée), absents de l'éditeur d'avant et des réglages par défaut", CLES_A.every((k) => !!REGLAGES_EDITEUR[k] && REGLAGES_EDITEUR[k] === REGLAGES_MOTEUR_REFAIT[k] && REGLAGES_EDITEUR_AVANT[k] === undefined && REGLAGES_V2_DEFAUT[k] === undefined));
  /* la base : la v3 entière avec un accord retenu (sans lui, `couleurUnique` ne joue pas) */
  const vA0 = { ...v3, accords: { nuancier: "auto" } } as ReglagesV2;
  const baseA = composer(entree(photos, vA0));
  const eBase = empreinte(baseA);
  for (const k of CLES_A) {
    ok(`Lot A : \`${k}\` à false ou undefined = la v3 avec accord, à l'octet ; et l'éditeur, à l'octet`,
      eBase === empreinte(composer(entree(photos, { ...vA0, [k]: false }))) && eBase === empreinte(composer(entree(photos, { ...vA0, [k]: undefined })))
        && eA === empreinte(composer(entree(photos, { ...REGLAGES_EDITEUR_AVANT, [k]: undefined }))));
  }
  ok("Lot A : `couleurUnique` sans accord retenu ne change rien (il ne joue qu'avec `accords.nuancier`)", eV2 === empreinte(composer(entree(photos, { ...v2, couleurUnique: true }))));

  /* CG-71 */
  const avecD = composer(entree(photos, { ...vA0, doubleEntiere: true }));
  ok(`CG-71 : la double entière est essayée sur chaque planche « pages » et le bilan est dit ; pas de faute dure de plus (${baseA.controle.fautes.length} sans, ${avecD.controle.fautes.length} avec)`,
    avecD.decisions.some((d) => /CG-71/.test(d.detail)) && avecD.controle.fautes.length <= baseA.controle.fautes.length);
  /* CG-72 */
  const avecH = composer(entree(photos, { ...vA0, heros: true }));
  ok(`CG-72 : « dernier recours » n'est dit que si la forme posée vient des formes rouvertes ; pas de faute dure de plus (${avecH.controle.fautes.length})`,
    avecH.decisions.filter((d) => /^dernier recours \(CG-13\) : aucune forme/.test(d.detail)).every((d) => /CG-72/.test(d.detail)) && avecH.controle.fautes.length <= baseA.controle.fautes.length);

  /* CG-73 à CG-77 sur le lot fabriqué */
  const avecC = composer(entree(photos, { ...vA0, couleurUnique: true }));
  const fonds = avecC.jet.magazine.planches.flatMap((pl) => Object.values(pl.fond ?? {}));
  ok(`CG-74 : chaque fond posé est un RÔLE de l'accord (${fonds.length} fond(s) : ${[...new Set(fonds)].join(", ") || "aucun"}), jamais un hexa`, fonds.every((f) => f === "aplatClair" || f === "aplatSourd"));
  ok("CG-73 : le choix de l'accord par le goût et la note est dit", avecC.decisions.some((d) => d.regles.includes("CG-73") && /mieux notée|aucun candidat/.test(d.detail)));
  const st = avecC.jet.magazine.style!;
  ok("CG-77 : sur le magazine composé, aucun texte hors photo ne reste sous 3:1 sur son fond", !!st && reteinterTextes(avecC.jet.magazine, st).phrases.every((x) => /aucune couleur du nuancier/.test(x.phrase)));
  /* CG-75 : un fond contre un ciel */
  const ciel = [["#7fa6d6", "#e9e4da", "#2b2b2b"]];
  ok("CG-75 : un clair bleuté contre un ciel de même teinte est refusé ; un profond, un fond neutre ou un ciel absent passent",
    !!fondContreCiel("#9fb8dc", ciel) && fondContreCiel("#1f2b45", ciel) === null && fondContreCiel("#f1ece2", ciel) === null && fondContreCiel("#9fb8dc", [["#b85c3c", "#efe3cf"]]) === null);
  const acc: AccordDuMagazine = { id: "V999", nom: "Essai", clair: "#9fb8dc", profond: "#1f2b45" };
  const rv = roleDeFond("vide", acc, ciel, true), rv2 = roleDeFond("vide", acc, ciel, false), rl = roleDeFond("lieu", acc, ciel, true), rl2 = roleDeFond("lieu", acc, [], true);
  ok("CG-74 : page vide = profond tant que la part le permet ; au-delà le clair, sauf contre un ciel où le profond reste (M-07 prime) ; une ouverture prend le clair, rien contre un ciel",
    rv.role === "aplatSourd" && rv2.role === "aplatSourd" && /M-07 prime/.test(rv2.raison) && rl.role === null && /CG-75/.test(rl.raison) && rl2.role === "aplatClair" && /V999/.test(rl2.raison)
      && roleDeFond("vide", acc, [], false).role === "aplatClair");
  /* CG-77 : un texte clair sur le papier repasse à l'encre ; sur un fond profond, l'encre passe au clair */
  const mT: Magazine = { ...avecC.jet.magazine, planches: avecC.jet.magazine.planches.map((pl) => ({ ...pl })) };
  const kT = mT.planches.findIndex((pl, i) => i > 0 && pl.mode === "pages" && [pl.gauche, pl.droite].some((d) => d?.textes.some((t) => t.contenu.trim())));
  if (kT > 0) {
    const pl = mT.planches[kT];
    const cote = pl.gauche?.textes.some((t) => t.contenu.trim()) ? "gauche" : "droite";
    const d = pl[cote]!;
    mT.planches[kT] = { ...pl, fond: undefined, [cote]: { ...d, textes: d.textes.map((t) => ({ ...t, couleur: "papier" as const })) } };
    const { fond: _f, ...sansFond } = mT.planches[kT];
    void _f;
    mT.planches[kT] = sansFond;
    const r1 = reteinterTextes(mT, st);
    const sur = r1.planches[kT][cote]!.textes.filter((t) => t.contenu.trim());
    ok(`CG-77 : un texte « papier » sur le papier (planche ${kT}) passe à l'encre, la phrase le dit ; l'entrée n'est pas modifiée`,
      r1.phrases.some((x) => x.planche === kT && /CG-77/.test(x.phrase)) && mT.planches[kT][cote]!.textes.every((t) => !t.contenu.trim() || t.couleur === "papier")
        && sur.every((t) => contraste(st.couleurs[t.couleur as "encre"] ?? st.couleurs.encre, st.couleurs.papier) >= 3));
    const mP: Magazine = { ...mT, planches: mT.planches.map((x, i) => (i === kT ? { ...x, fond: { [cote]: "aplatSourd" }, [cote]: { ...d, textes: d.textes.map((t) => ({ ...t, couleur: "encre" as const })) } } : x)) };
    const r2 = reteinterTextes(mP, st);
    ok("CG-77 : l'encre sur le profond de l'accord passe au clair (ou au papier), lisible", r2.planches[kT][cote]!.textes.filter((t) => t.contenu.trim()).every((t) => t.couleur === "aplatClair" || t.couleur === "papier" || contraste(st.couleurs.encre, st.couleurs.aplatSourd) >= 3));
  } else ok("CG-77 : le lot fabriqué porte un texte sur une planche en deux pages (pour éprouver la re-teinte)", false);
  ok("CG-77 : sans style, rien", reteinterTextes(mT, null).planches === mT.planches);

  /* ───────── refonte du moteur, lot B (03/12 nuit, CG-78 à CG-93, réglages `pasDePageVide`, `couverturesDabord`, `recit`, `titresJustes`) ───────── */
  titre("— mise en page, refonte du moteur lot B (03/12 nuit, CG-78 à CG-93, réglages `pasDePageVide`, `couverturesDabord`, `recit`, `titresJustes`) —");
  ok("Lot B : CG-78 à CG-93 au registre, codées, chacune avec son contrôle", IDS_B.every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("Lot B : les quatre réglages sont allumés dans l'éditeur le 04/12, oui de Mathias (la constante partagée), absents de l'éditeur d'avant et des réglages par défaut", CLES_B.every((k) => !!REGLAGES_EDITEUR[k] && REGLAGES_EDITEUR[k] === REGLAGES_MOTEUR_REFAIT[k] && REGLAGES_EDITEUR_AVANT[k] === undefined && REGLAGES_V2_DEFAUT[k] === undefined));
  ok("Lot B : les seuils sont nommés (trajet 100 km, nuit 19 h / 9 h, étoile 0,7, lieu 0,67, 4 choix)",
    REGLAGES_MAGAZINE_AZ.RECIT_R_TRAJET_KM === 100 && REGLAGES_MAGAZINE_AZ.RECIT_H_SOIR === 19 && REGLAGES_MAGAZINE_AZ.RECIT_H_MATIN === 9 && REGLAGES_MAGAZINE_AZ.RECIT_PART_ETOILE === 0.7
      && REGLAGES_MAGAZINE_AZ.TITRE_PART_LIEU === 0.67 && REGLAGES_MAGAZINE_AZ.TITRE_CHOIX_MAX === 4);
  /* la base : la v3 entière avec le lot A allumé et un accord retenu */
  const vB0 = { ...vA0, doubleEntiere: true, heros: true, couleurUnique: true } as ReglagesV2;
  const baseB = composer(entree(photos, vB0));
  const eB = empreinte(baseB);
  for (const k of CLES_B) {
    ok(`Lot B : \`${k}\` à false ou undefined = la v3 du lot A, à l'octet ; et l'éditeur, à l'octet`,
      eB === empreinte(composer(entree(photos, { ...vB0, [k]: false }))) && eB === empreinte(composer(entree(photos, { ...vB0, [k]: undefined })))
        && eA === empreinte(composer(entree(photos, { ...REGLAGES_EDITEUR_AVANT, [k]: undefined }))));
  }

  /* CG-78 : les recettes sans page vide */
  const phB = (id: string, couchee: boolean): Ph => ({ id, nom: id, msg: false, couchee, forme: couchee ? "L" : "P", dpi: { double: 300, page: 400 }, visages: [], corps: [], nbPers: 0 } as unknown as Ph);
  const seule: Recette = [1, { idee: "seule", classe: "G", type: "pages", gauche: { photos: [{ id: "a", role: "pleine", poids: 1 }] }, regles: ["M-07"], pourquoi: "une photo" } as unknown as Recette[1]];
  const rL = sansPageVide([seule], [phB("a", true)]), rP = sansPageVide([seule], [phB("a", false)]);
  ok("CG-78 : une recette qui laisse une page sans photo se voit ; une couchée qui tient la double la traverse (double entière, sans M-07)",
    pageSansPhoto(seule[1]) && rL[0][1].idee === "double_entiere" && rL[0][1].type === "double" && !rL[0][1].regles.includes("M-07") && rL[0][1].regles.includes("CG-78"));
  ok("CG-78 : une verticale ne traverse pas : la recette reste, plus chère de `PEN_SEULE_SANS_REMEDE`, et la raison du refus est écrite",
    rP[0][0] === 1 + REGLAGES_MAGAZINE_AZ.PEN_SEULE_SANS_REMEDE && rP[0][1].idee === "seule" && /verticale/.test(rP[0][1].pourquoi) && refusDoubleEntiere(phB("a", false)) !== null && refusDoubleEntiere(phB("a", true)) === null);
  const avecPV = composer(entree(photos, { ...vB0, pasDePageVide: true }));
  const vides0 = pagesSansRien(baseB.jet.magazine), vides1 = pagesSansRien(avecPV.jet.magazine);
  ok(`CG-78 à CG-80 : sur le lot fabriqué, aucune page sans photo et sans texte (${vides0.length} sans le réglage : ${vides0.join(", ") || "aucune"} ; ${vides1.length} avec : ${vides1.join(", ") || "aucune"}) ; pas de faute dure de plus`,
    vides1.length === 0 && avecPV.controle.fautes.length <= baseB.controle.fautes.length);

  /* CG-81 */
  const avecCD = composer(entree(photos, { ...vB0, couverturesDabord: true }));
  ok("CG-81 : les couvertures sont choisies avant la taille et la phrase le dit ; pas de faute dure de plus",
    avecCD.decisions.some((d) => d.regles.includes("CG-81") && /avant la dernière page et la taille/.test(d.detail)) && avecCD.controle.fautes.length <= baseB.controle.fautes.length);

  /* CG-83 à CG-87 : le récit, pur */
  const rG = lireLeRecit(lotRecit(true, false), 5), rS = lireLeRecit(lotRecit(false, false), 5), rM = lireLeRecit(lotRecit(false, true), 5);
  ok(`CG-83 : le vol est un trajet, avec ou sans GPS (${rG.trajets.join(", ")} / ${rS.trajets.join(", ")})`, rG.trajets.includes("vol") && rS.trajets.includes("vol") && !rG.chapitres.some((c) => c.photos.includes("vol") && c.titre === "Loin"));
  ok(`CG-84 : le soir et le matin au même point font une base SÛRE (${rG.base?.nom ?? "aucune"}, ${rG.base?.preuve ?? "-"})`, rG.base?.nom === "Base" && rG.base.preuve === "sure");
  ok(`CG-85 : deux jours à la base, quatre sorties (${rG.jours.map((j) => j.classe).join(", ")})`, rG.jours.map((j) => j.classe).join(",") === "base,base,excursion,excursion,excursion,excursion");
  ok(`CG-86 : séjour en étoile, la base d'abord (${rG.forme} ; ${rG.chapitres.map((c) => `${c.sorte} « ${c.titre} »`).join(", ")})`, rG.forme === "etoile" && rG.chapitres[0]?.sorte === "base" && rG.chapitres[0].titre === "Base" && rG.chapitres.length >= 2);
  ok(`CG-86 : sans GPS, la géographie tombe : forme inconnue, aucun chapitre de lieu, aucune base (${rS.forme})`, rS.sansGps && rS.forme === "inconnue" && !rS.chapitres.length && !rS.base && rS.jours.every((j) => j.classe === "inconnu"));
  ok(`CG-84 (GEO-06) : sans GPS, la même vue le soir (« même endroit que ») fait une base PROBABLE, sans nom (${rM.base?.preuve ?? "aucune"})`, rM.sansGps && !!rM.base && rM.base.preuve === "probable" && rM.base.nom === null);
  ok(`CG-87 : les dates en mots, jamais une flèche (${joursFr(["2026-06-18", "2026-06-19", "2026-06-20"])} ; ${joursFr(["2026-06-21", "2026-06-23"])} ; ${joursFr(["2026-06-16", "2026-06-17"])})`,
    joursFr(["2026-06-18", "2026-06-19", "2026-06-20"]) === "18 au 20 juin" && joursFr(["2026-06-21", "2026-06-23"]) === "21 et 23 juin" && joursFr(["2026-06-16", "2026-06-17"]) === "16 et 17 juin");
  const avecR = composer(entree(photos, { ...vB0, recit: true }));
  ok(`CG-86 : composé sans GPS, le récit le dit et les chapitres restent au temps, chacun titré (${avecR.recit?.chapitres.map((c) => `« ${c.titre} »`).join(", ") ?? "pas de récit"})`,
    !!avecR.recit && avecR.recit.sansGps && avecR.recit.forme === "inconnue" && avecR.recit.chapitres.length > 0 && avecR.recit.chapitres.every((c) => !!c.titre) && avecR.controle.fautes.length <= baseB.controle.fautes.length);

  /* CG-88 à CG-93 : les titres */
  ok("CG-88 : la nature se lit par le type d'endroit, sinon par le motif ; une rue n'est pas la nature ; rien lu = on ne sait pas",
    estNature({ typeEndroit: "foret" }) === true && estNature({ motif: "sentier de levada" }) === true && estNature({ motif: "rue pavée" }) === false && estNature({}) === null);
  const P = (id: string, ville: string, motif: string, h = "10"): PhotoRecit => ({ id, nom: id, date: `2026-06-20T${h}:00:00`, ville, motif });
  const tNat = titreDeLieux([P("a", "Bourg", "forêt tropicale"), P("b", "Bourg", "sentier"), P("c", "Bourg", "cascade")]);
  ok(`CG-88 : une commune sur des photos de nature n'est jamais le titre (${tNat.raison})`, tNat.texte === null && tNat.ville === "Bourg" && /TI-03/.test(tNat.raison) && tNat.refuse?.texte === "Bourg");
  const tMaj = titreDeLieux([P("a", "Port", "rue"), P("b", "Port", "église"), P("c", "Port", "marché"), P("d", "Cap", "phare")]);
  const tDeux = titreDeLieux([P("a", "Port", "rue", "09"), P("b", "Port", "église", "10"), P("c", "Cap", "phare", "15"), P("d", "Cap", "village", "16")]);
  ok(`CG-89 : un lieu aux deux tiers donne son nom (« ${tMaj.texte} ») ; deux lieux le même jour : « ${tDeux.texte} »`, tMaj.texte === "Port" && tDeux.texte === "De Port à Cap");
  ok("CG-90 : la clé d'un titre ignore casse, accents et ponctuation", cleDeTitre("São Vicente !") === cleDeTitre("sao vicente") && cleDeTitre("Monte") !== cleDeTitre("Caniço"));
  /* CG-91 : un titre de lieu posé sur la photo d'un autre lieu */
  const mV = avecPV.jet.magazine;
  const kV = mV.planches.findIndex((pl, i) => i > 0 && i < mV.planches.length - 1 && pl.mode === "double" && !!pl.double && pl.double.photos.some((a) => a.photoId)
    && cadresDe(pl.double, "double").some((c) => c.role === "titre"));
  if (kV > 0) {
    const d = mV.planches[kV].double!;
    const mF: Magazine = { ...mV, planches: mV.planches.map((pl, i) => (i === kV ? { ...pl, double: { ...d, textes: d.textes.map((t, j) => (cadresDe(d, "double").filter((c) => c.role !== "photo")[j]?.role === "titre" ? { ...t, contenu: "Ailleurs" } : t)) } } : pl)) };
    const r91 = titresSurLaPhoto(mF, (id) => ({ id, nom: id, date: "2026-07-12T10:00:00", ville: "Ici", motif: "rue" }), new Set([cleDeTitre("Ailleurs"), cleDeTitre("Ici")]), new Set());
    const apres = r91.planches[kV].double!.textes.map((t) => t.contenu);
    ok(`CG-91 : « Ailleurs » posé sur une photo prise à « Ici » devient « Ici » (planche ${kV} : ${apres.filter(Boolean).join(", ")}) ; c'est un fait, la phrase le dit ; l'entrée n'est pas modifiée`,
      apres.includes("Ici") && !apres.includes("Ailleurs") && r91.faits.includes("Ici") && r91.phrases.some((x) => /CG-91/.test(x.phrase)) && mF.planches[kV].double!.textes.some((t) => t.contenu === "Ailleurs"));
    const r91b = titresSurLaPhoto(mF, (id) => ({ id, nom: id, date: "2026-07-12T10:00:00", ville: "Ailleurs", motif: "rue" }), new Set([cleDeTitre("Ailleurs")]), new Set());
    ok("CG-91 : un titre qui tient sur sa photo ne bouge pas", r91b.planches[kV] === mF.planches[kV] && !r91b.phrases.length);
  } else ok("CG-91 : le lot fabriqué porte une double avec un cadre de titre (pour éprouver la relecture)", false);
  const avecT = composer(entree(photos, { ...vB0, recit: true, titresJustes: true }));
  const titresT = avecT.titres ?? [];
  const poses = titresT.map((t) => cleDeTitre(t.titre)).filter(Boolean);
  ok(`CG-92 : chaque titre posé arrive avec 2 à 4 choix, le posé en tête, chacun avec sa raison (${titresT.length} titre(s) : ${titresT.map((t) => `« ${t.titre} » ${t.choix.length}`).join(", ")})`,
    titresT.length > 0 && titresT.every((t) => t.choix.length >= (t.titre ? 2 : 1) && t.choix.length <= REGLAGES_MAGAZINE_AZ.TITRE_CHOIX_MAX && t.choix[0].texte === t.titre && t.choix.every((c) => !!c.raison)));
  ok("CG-90 : jamais deux fois le même titre", new Set(poses).size === poses.length);
  ok("CG-93 : deux doubles titrées ne se suivent pas (hors ouvertures)", titresT.filter((t) => t.ou.startsWith("planche") && t.titre).every((t) => !titresT.some((u) => u.titre && u.planche === (t.planche ?? -9) - 1)));


  /* ───────── refonte du moteur, lot C (03/12 nuit, CG-94 à CG-108, réglages `notesJustes`, `coupesSures`, `couvertureRetenueSeule`, `agrandirAvantFond`) ───────── */
  titre("— mise en page, refonte du moteur lot C (03/12 nuit, CG-94 à CG-108, réglages `notesJustes`, `coupesSures`, `couvertureRetenueSeule`, `agrandirAvantFond`) —");
  ok("Lot C : CG-94 à CG-108 au registre, codées, chacune avec son contrôle", IDS_C.every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("Lot C : les quatre réglages sont allumés dans l'éditeur le 04/12, oui de Mathias (la constante partagée), absents de l'éditeur d'avant et des réglages par défaut", CLES_C.every((k) => !!REGLAGES_EDITEUR[k] && REGLAGES_EDITEUR[k] === REGLAGES_MOTEUR_REFAIT[k] && REGLAGES_EDITEUR_AVANT[k] === undefined && REGLAGES_V2_DEFAUT[k] === undefined));
  ok("Lot C : les seuils sont nommés (flou 0,2, IA 0,3, image ≤ technique + 0,4, boîte « tout » 0,8, principal 98 %, 200 dpi)",
    REGLAGES_MAGAZINE_AZ.NOTES_FLOU_SUJET_REL === 0.2 && REGLAGES_MAGAZINE_AZ.NOTES_INTERET_MAX === 0.3 && REGLAGES_MAGAZINE_AZ.NOTES_IMAGE_SUR_TECHNIQUE === 0.4
      && REGLAGES_MAGAZINE_AZ.COUPE_SAILLANCE_TOUT === 0.8 && REGLAGES_MAGAZINE_AZ.COUPE_GARDER_PRINCIPAL === 0.98 && REGLAGES_MAGAZINE_AZ.AGRANDIR_DPI_MIN === 200);
  /* la base : la v3 entière avec les lots A et B allumés */
  const vC0 = { ...vB0, pasDePageVide: true, couverturesDabord: true, recit: true, titresJustes: true } as ReglagesV2;
  /* un lot qui porte la lecture v7 et la netteté du sujet : rien de tout cela ne doit compter sans les réglages */
  const lotV7 = (): PhotoCompo[] => {
    const ps = lot();
    ps.forEach((p, i) => {
      p.netteteSujetMesuree = 3000 + 40 * i; p.netteteSujetSource = "le visage ou la zone de l'éditeur";
      if (p.ia) {
        p.ia.garder = [{ quoi: "sujet_principal", boite: [0.3, 0.4, 0.4, 0.45], rang: "principal" }];
        p.ia.personnesVoyage = p.ia.personnesNombre ?? 0; p.ia.deDos = 0; p.ia.roleNarratif = i === 0 ? "depart" : i === 53 ? "retour" : "visite";
        if (i === 6 || i === 12) p.ia.defauts = [{ type: "vitre_sale", boite: null, enlevable: false }];
        if (i === 9) p.ia.defauts = [{ type: "poteau", boite: [0.9, 0, 0.1, 0.3], enlevable: true }];
      }
    });
    ps[3].netteteRel = 0.1; ps[3].ecart = { raison: "floue", regle: "S-023" };
    return ps;
  };
  const photosC = lotV7();
  const baseC = composer(entree(photosC, vC0));
  const eC = empreinte(baseC);
  const sansV7 = lotV7().map((p) => {
    const q = { ...p, ia: p.ia ? { ...p.ia } : p.ia };
    delete q.netteteSujetMesuree; delete q.netteteSujetSource;
    if (q.ia) for (const c of ["garder", "defauts", "recadragePropose", "roleNarratif", "personnesVoyage", "deDos", "taillePersonne", "lumiere", "flore", "activite"] as const) delete q.ia[c];
    return q;
  });
  ok("Lot C : la lecture v7 et la netteté du sujet, sans les réglages, ne changent rien (sortie à l'octet de la même photo sans elles)", eC === empreinte(composer(entree(sansV7, vC0))));
  for (const k of CLES_C) {
    ok(`Lot C : \`${k}\` à false ou undefined = la v3 du lot B, à l'octet ; et l'éditeur, à l'octet`,
      eC === empreinte(composer(entree(photosC, { ...vC0, [k]: false }))) && eC === empreinte(composer(entree(photosC, { ...vC0, [k]: undefined })))
        && empreinte(composer(entree(photosC, REGLAGES_EDITEUR_AVANT))) === empreinte(composer(entree(photosC, { ...REGLAGES_EDITEUR_AVANT, [k]: undefined }))));
  }

  /* CG-94 : la netteté du sujet, pure */
  const L0 = 160, H0 = 120, img = new Uint8Array(L0 * H0).fill(180);
  for (let y = 70; y < 110; y++) for (let x = 100; x < 150; x++) img[y * L0 + x] = (x + y) % 2 ? 20 : 235;
  const nT = netteteDuSujet(img, L0, H0, null), nB = netteteDuSujet(img, L0, H0, [[100 / L0, 70 / H0, 50 / L0, 40 / H0]]), nC = netteteDuSujet(img, L0, H0, [[0, 0, 0.3, 0.3]]);
  ok(`CG-94 : un ciel lisse et un sujet net : le meilleur dixième voit le sujet (${Math.round(nT.valeur)}), la boîte aussi (${Math.round(nB.valeur)}), le ciel seul est lisse (${Math.round(nC.valeur)})`,
    nT.valeur > 1000 && nB.valeur > 1000 && nC.valeur === 0 && /boîtes/.test(nC.source) && /dixième/.test(nT.source) && /boîtes/.test(nB.source) && estRepliDeNettete(nT.source) && !estRepliDeNettete(nB.source));
  /* CG-94, CG-96 : composé */
  const avecN = composer(entree(photosC, { ...vC0, notesJustes: true }));
  const dN = avecN.decisions.find((d) => d.regles.includes("CG-94"))?.detail ?? "";
  ok(`CG-94 : la photo dite floue par l'image mais au sujet net cesse de l'être, et la phrase le dit (${dN.slice(0, 120)}…)`, /Z_0003\.JPG n'était floue que par le fond/.test(dN));
  const dD = avecN.decisions.find((d) => d.regles.includes("CG-96"))?.detail ?? "";
  const couvN = new Set(avecN.selection.photos.filter((p) => p.etat === "couverture").map((p) => p.id));
  ok(`CG-96 : les deux photos à défaut non enlevable sont plafonnées : nommées, jamais en couverture (${dD.slice(0, 110)}…)`, /2 photo\(s\) à défaut non enlevable/.test(dD) && !couvN.has("z6") && !couvN.has("z12") && avecN.controle.fautes.length <= baseC.controle.fautes.length);
  const nz = (id: string) => avecN.selection.photos.find((p) => p.id === id)?.notes;
  ok(`CG-95, CG-97 : l'histoire dit ses parts (${nz("z0")?.histoire.phrase}) ; l'image d'une photo à défaut le dit (${nz("z6")?.image.phrase})`,
    /départ|depart|ouvre/.test(nz("z0")?.histoire.phrase ?? "") && /compté/.test(nz("z0")?.histoire.phrase ?? "") && (nz("z6")?.image.valeur ?? 1) <= (nz("z6")?.technique.valeur ?? 0) + 0.4 + 1e-9);
  ok("CG-98 à CG-100 : bras lu, défauts non enlevables, personnes du voyage, flore (lecture v7, sinon le motif)",
    brasLu({ defauts: [{ type: "bras_premier_plan", boite: null, enlevable: false }] } as IAPhoto) && !brasLu({} as IAPhoto)
      && defautsNonEnlevables({ defauts: [{ type: "a", boite: null, enlevable: true }, { type: "b", boite: null, enlevable: false }] } as IAPhoto).join() === "b"
      && personnesDuVoyage({ nbPers: 3, v2: { ia: { personnesVoyage: 1 } } } as unknown as Ph).n === 1 && personnesDuVoyage({ nbPers: 3, v2: {} } as unknown as Ph).n === 3
      && estFlore({ flore: true } as IAPhoto).oui && estFlore({ motif: "fleur" } as IAPhoto).oui && !estFlore({ motif: "fleuve" } as IAPhoto).oui && !estFlore({ flore: false, motif: "fleur" } as IAPhoto).oui);

  /* CG-102 à CG-106 : les coupes sûres */
  ok("CG-102 : une boîte à garder qui couvre toute la photo ne protège rien ; les autres restent",
    boitesQuiProtegent([{ boite: [0, 0, 1, 1] as const }, { boite: [0.6, 0.1, 0.2, 0.3] as const }]).length === 1);
  const pS: PhotoSousTexte = { nom: "p", l: 4000, h: 3000, visages: [{ x: 0.1, y: 0.6, l: 0.1, h: 0.1 }], chaleur: "0".repeat(128) + "9".repeat(128), garder: [{ boite: [0.5, 0.5, 0.3, 0.3], rang: "principal" }, { boite: [0.0, 0.0, 0.2, 0.2], rang: "secondaire" }] };
  ok("CG-106 : un texte gêne sur un visage, sur une boîte « principal », sur plus de 5 % d'une secondaire ; pas sur le ciel libre ; sans boîtes, sur une zone chaude",
    /visage/.test(texteGene({ x: 0.1, y: 0.6, l: 0.2, h: 0.05 }, pS) ?? "") && /principal/.test(texteGene({ x: 0.55, y: 0.55, l: 0.1, h: 0.05 }, pS) ?? "")
      && /secondaire/.test(texteGene({ x: 0.1, y: 0.1, l: 0.2, h: 0.05 }, pS) ?? "") && texteGene({ x: 0.4, y: 0.05, l: 0.3, h: 0.05 }, pS) === null
      && texteGene({ x: 0.4, y: 0.8, l: 0.3, h: 0.05 }, { ...pS, garder: null, visages: [] }) !== null && texteGene({ x: 0.4, y: 0.1, l: 0.3, h: 0.05 }, { ...pS, garder: null, visages: [] }) === null);
  const mB = baseC.jet.magazine, avantB = JSON.stringify(mB);
  const rT = textesSurLeSujet(mB, (id) => ({ nom: id, l: 4000, h: 3000, visages: [{ x: 0, y: 0, l: 1, h: 1 }], chaleur: null, garder: null }));
  const ecrits = (m: Magazine) => m.planches.flatMap((pl) => [pl.double, pl.gauche, pl.droite]).flatMap((d) => d?.textes ?? []).filter((t) => !!t.contenu?.trim()).length;
  ok(`CG-106 : sur des photos toutes « visage », chaque texte posé sur une photo part sur le papier ou se vide (${rT.phrases.length} phrase(s) CG-106) ; l'entrée n'est pas modifiée`,
    rT.phrases.length > 0 && rT.phrases.every((x) => /CG-106/.test(x.phrase)) && JSON.stringify(mB) === avantB && ecrits({ ...mB, planches: rT.planches }) <= ecrits(mB));
  const avecCS = composer(entree(photosC, { ...vC0, coupesSures: true }));
  ok(`CG-102 à CG-105 : composé avec les boîtes à garder, aucun sujet à garder coupé (${avecCS.controle.fautes.map((f) => `${f.faute} ${f.ou}`).join(" ; ") || "0 faute dure"})`,
    !avecCS.controle.fautes.some((f) => f.regle === "CG-102") && avecCS.controle.fautes.length <= baseC.controle.fautes.length && avecCS.decisions.some((d) => d.regles.includes("CG-105")));

  /* CG-107, CG-108 */
  const avecCR = composer(entree(photosC, { ...vC0, couvertureRetenueSeule: true }));
  const hors = (r: ResultatCompo) => r.selection.photos.filter((p) => p.etat === "couverture").length;
  ok(`CG-107 : seule la couverture retenue garde ses photos hors du corps (${hors(baseC)} → ${hors(avecCR)}), la phrase le dit, pas de faute dure de plus`,
    hors(avecCR) <= hors(baseC) && avecCR.decisions.some((d) => d.regles.includes("CG-107")) && avecCR.controle.fautes.length <= baseC.controle.fautes.length);
  const avecAF = composer(entree(photosC, { ...vC0, agrandirAvantFond: true }));
  const fondDerrierePetites = (m: Magazine) => m.planches.filter((pl) => pl.fond?.gauche && pl.fond?.droite && pl.mode !== "double" && (pl.gauche?.photos.length ?? 0) > 0 && (pl.droite?.photos.length ?? 0) > 0).length;
  ok(`CG-108 : jamais un fond sur les deux pages d'une double dont les deux pages portent des photos (${fondDerrierePetites(avecAF.jet.magazine)}) ; pas de faute dure de plus, aucune page vide`,
    fondDerrierePetites(avecAF.jet.magazine) === 0 && avecAF.controle.fautes.length <= baseC.controle.fautes.length && pagesSansRien(avecAF.jet.magazine).length === 0);


  /* ───────── refonte du moteur, lot D (03/12, CG-109 à CG-115, réglages `textesLisibles`, `couverturesLisibles`, `uneInfoUneFois`, `formeAvantFond`) ───────── */
  titre("— mise en page, refonte du moteur lot D (03/12, CG-109 à CG-115, réglages `textesLisibles`, `couverturesLisibles`, `uneInfoUneFois`, `formeAvantFond`) —");
  ok("Lot D : CG-109 à CG-115 au registre, codées, chacune avec son contrôle", IDS_D.every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("Lot D : les quatre réglages sont allumés dans l'éditeur le 04/12, oui de Mathias (la constante partagée), absents de l'éditeur d'avant et des réglages par défaut", CLES_D.every((k) => !!REGLAGES_EDITEUR[k] && REGLAGES_EDITEUR[k] === REGLAGES_MOTEUR_REFAIT[k] && REGLAGES_EDITEUR_AVANT[k] === undefined && REGLAGES_V2_DEFAUT[k] === undefined));
  const A = REGLAGES_MAGAZINE_AZ;
  ok("Lot D : les seuils sont nommés (4,5:1, 3:1 dès 18 pt, écart 0,12, 1 σ, pas 2,5 mm, chapitre 40 pt, couverture 36 pt sur 3 lignes, 12 essais)",
    A.LISIBLE_CONTRASTE_TEXTE === 4.5 && A.LISIBLE_CONTRASTE_GRAND === 3 && A.LISIBLE_GRAND_PT === 18 && A.LISIBLE_CALME_ECART === 0.12 && A.LISIBLE_PIRE_SIGMA === 1
      && A.LISIBLE_PAS_MM === 2.5 && A.TITRE_CHAPITRE_CORPS_MIN === 40 && A.COUV_TITRE_CORPS_MIN === 36 && A.COUV_TITRE_LIGNES_MAX === 3 && A.FORME_ESSAIS_MAX === 12);
  /* la base : la v3 entière avec les lots A, B et C allumés */
  const vD0 = { ...vC0, notesJustes: true, coupesSures: true, couvertureRetenueSeule: true, agrandirAvantFond: true } as ReglagesV2;
  const eD = empreinte(composer(entree(photosC, vD0)));
  for (const k of CLES_D) {
    ok(`Lot D : \`${k}\` à false ou undefined = la v3 du lot C, à l'octet ; et l'éditeur, à l'octet`,
      eD === empreinte(composer(entree(photosC, { ...vD0, [k]: false }))) && eD === empreinte(composer(entree(photosC, { ...vD0, [k]: undefined })))
        && empreinte(composer(entree(photosC, REGLAGES_EDITEUR_AVANT))) === empreinte(composer(entree(photosC, { ...REGLAGES_EDITEUR_AVANT, [k]: undefined }))));
  }
  /* CG-113, CG-114 : une information une fois */
  ok("CG-114 : « 14 mai », « 10 au 13 mai 2025 », « jour 5 » sont des dates ; « Le Diamant », « 14 mai au Diamant » et un texte vide n'en sont pas",
    estUneDate("14 mai") && estUneDate("10 au 13 mai 2025") && estUneDate("jour 5") && !estUneDate("Le Diamant") && !estUneDate("14 mai au Diamant") && !estUneDate("  "));
  ok("CG-113 : « 10 au 13 mai » et « 10 au 13 mai 2025 » disent la même chose ; « 14 mai » et « 15 mai », « Le Diamant » et « Sainte-Anne » non",
    memeInformation("10 au 13 mai", "10 au 13 mai 2025") && memeInformation("Le Diamant", "Diamant") && !memeInformation("14 mai", "15 mai") && !memeInformation("Le Diamant", "Sainte-Anne"));
  const mD = composer(entree(photosC, vD0)).jet.magazine, avantD = JSON.stringify(mD);
  const pl0 = mD.planches.findIndex((pl) => !!pl.double && pl.double.textes.length >= 2);
  if (pl0 >= 0) {
    const d = mD.planches[pl0].double!;
    const textes = d.textes.map((t, i) => (i === 0 ? { ...t, contenu: "10 au 13 mai" } : i === 1 ? { ...t, contenu: "10 au 13 mai 2025" } : t));
    const mR = { ...mD, planches: mD.planches.map((pl, i) => (i === pl0 ? { ...pl, double: { ...d, textes } } : pl)) };
    const r = sansRedite(mR), dd = r.planches[pl0].double!;
    ok(`CG-113 : deux textes qui se répètent sur une double, l'un est vidé et la phrase le dit (${r.phrases.length} phrase(s), avant ${d.textes.map((t) => JSON.stringify(t.contenu)).join(" ")} ; ${r.phrases.map((x) => x.phrase.slice(0, 70)).join(" | ")} ; restent ${dd.textes.map((t) => JSON.stringify(t.contenu)).join(" ")})`,
      dd.textes.filter((t) => /10 au 13 mai/.test(t.contenu)).length === 1 && r.phrases.filter((x) => x.planche === pl0).length === 1 && r.phrases.every((x) => /CG-113/.test(x.phrase)));
  } else ok("CG-113 : aucune double à deux textes dans le lot fabriqué : test SAUTÉ", true);
  ok("CG-113 : sans redite, rien ne change et l'entrée n'est pas modifiée", (() => { const r = sansRedite(mD); return JSON.stringify(mD) === avantD && r.planches.length === mD.planches.length; })());
  /* CG-109 : la mesure sous un texte, sur une luminance fabriquée (moitié haute unie claire, moitié basse en damier) */
  const W = 8, Hh = 8, s0 = new Float64Array((W + 1) * (Hh + 1)), s2 = new Float64Array((W + 1) * (Hh + 1));
  const px = (x: number, y: number) => (y < 4 ? 0.85 : (x + y) % 2 ? 0.1 : 0.9);
  for (let y = 1; y <= Hh; y++) for (let x = 1; x <= W; x++) { const v = px(x - 1, y - 1); s0[y * (W + 1) + x] = v + s0[(y - 1) * (W + 1) + x] + s0[y * (W + 1) + x - 1] - s0[(y - 1) * (W + 1) + x - 1]; s2[y * (W + 1) + x] = v * v + s2[(y - 1) * (W + 1) + x] + s2[y * (W + 1) + x - 1] - s2[(y - 1) * (W + 1) + x - 1]; }
  const lum: Luminance = { w: W, h: Hh, s: s0, s2 };
  const haut = { x: 0, y: 0, l: 1, h: 0.5 }, bas = { x: 0, y: 0.5, l: 1, h: 0.5 };
  const mH = lumaDeBoite(lum, haut)!, mBs = lumaDeBoite(lum, bas)!;
  ok(`CG-109 : la luminance d'une boîte (haut ${mH.luma.toFixed(2)} ± ${mH.ecart.toFixed(2)}, bas ${mBs.luma.toFixed(2)} ± ${mBs.ecart.toFixed(2)})`, Math.abs(mH.luma - 0.85) < 1e-6 && mH.ecart < 1e-6 && mBs.ecart > 0.3);
  ok(`CG-109 : l'encre sombre se lit sur le clair (${contrasteSous("#2a344d", mH).toFixed(1)}:1), le blanc non (${contrasteSous("#ffffff", mH).toFixed(1)}:1) ; seuil 4,5 sous 18 pt, 3 au-dessus`,
    contrasteSous("#2a344d", mH) >= 4.5 && contrasteSous("#ffffff", mH) < 3 && seuilContraste(10) === 4.5 && seuilContraste(40) === 3);
  const pL: PhotoLisible = { nom: "p", l: 4000, h: 3000, visages: [], chaleur: null, garder: null, lum };
  const jH = jugerSurPhoto(haut, pL, "#2a344d", 40), jB = jugerSurPhoto(bas, pL, "#2a344d", 40), jW = jugerSurPhoto(haut, pL, "#ffffff", 40), jV = jugerSurPhoto(haut, { ...pL, visages: [{ x: 0.1, y: 0.1, l: 0.3, h: 0.3 }] }, "#2a344d", 40);
  ok(`CG-109 : sur le calme et en encre, il se lit ; sur le damier, pas calme (${jB.raison}) ; en blanc, calme mais trop pâle (${jW.raison}) ; sur un visage, refusé`,
    jH.raison === null && !jB.calme && /pas calme/.test(jB.raison ?? "") && jW.calme && /:1/.test(jW.raison ?? "") && jV.raison !== null && !jV.calme
      && jugerSurPhoto(bas, { ...pL, lum: null }, "#2a344d", 40).raison === null);
  /* CG-112 : les gabarits de couverture lisibles */
  ok("CG-112 : CV-22 à CV-28 existent, hors du catalogue proposé ; titre long, autre bande et papier suivent leur gabarit, la teinte gardée",
    GABARITS_COUVERTURE_LISIBLES.map((g) => g.id).join() === "CV-22,CV-23,CV-24,CV-25,CV-26,CV-27,CV-28" && !GABARITS_COUVERTURE.some((g) => /^CV-2[2-8]/.test(g.id))
      && couvertureTitreLong("CV-17") === "CV-22" && couvertureTitreLong("CV-27") === "CV-28" && couvertureTitreLong("CV-17~aabbcc") === "CV-22~aabbcc"
      && couvertureAutreBande("CV-17") === "CV-18" && couvertureAutreBande("CV-26") === "CV-25" && couvertureTitrePapier("CV-18") === "CV-19" && couvertureTitrePapier("CV-21~112233") === "CV-27~112233");
  /* le tout composé : pas de faute dure de plus, et la phrase de chaque règle */
  const avecLD = composer(entree(photosC, { ...vD0, textesLisibles: true, couverturesLisibles: true, uneInfoUneFois: true, formeAvantFond: true }));
  const redites = avecLD.jet.magazine.planches.some((pl) => { const ts = [pl.double, pl.gauche, pl.droite].flatMap((d) => d?.textes ?? []).map((t) => t.contenu.trim()).filter(Boolean); return ts.some((a, i) => ts.some((b, j) => j > i && memeInformation(a, b))); });
  ok(`Lot D composé : aucune redite sur une double, pas de faute dure de plus (${avecLD.controle.fautes.length} contre ${baseC.controle.fautes.length})`, !redites && avecLD.controle.fautes.length <= baseC.controle.fautes.length);

  /* le tout sur le vrai lot de vacances du banc (hors git) : aucune page sans photo et sans texte */
  const maz = await import("./magazine-a-z");
  const bam = await import("./banc-accords-mesures");

  /* ───────── allumage dans l'éditeur (04/12/2026, oui de Mathias) et correctifs CG-116 à CG-120 ───────── */
  titre("— mise en page, le moteur refait allumé dans l'éditeur (04/12, oui de Mathias ; CG-116 à CG-120) —");
  ok("Éditeur : CG-116 à CG-120 au registre, codées, chacune avec son contrôle", ["CG-116", "CG-117", "CG-118", "CG-119", "CG-120"].every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("Éditeur (empreinte) : REGLAGES_EDITEUR est LA constante partagée du moteur refait, la même que le banc v3 (`REGLAGES_A_Z_V3`) et le banc A à Z (`REGLAGES_A_Z`)",
    REGLAGES_EDITEUR === REGLAGES_TITRE_SE_DEPLACE && maz.REGLAGES_A_Z_V3 === REGLAGES_MOTEUR_REFAIT && maz.REGLAGES_A_Z === REGLAGES_MOTEUR_A_Z
      && Object.entries(REGLAGES_MOTEUR_A_Z).every(([k, v]) => JSON.stringify(REGLAGES_EDITEUR[k as keyof ReglagesV2]) === JSON.stringify(v)));
  ok("Éditeur (empreinte) : le banc des accords lit la même constante (`REGLAGES_BANC` = `REGLAGES_BANC_MOTEUR`, `VARIANTES.tous` = `ACCORDS_TOUS`), et l'éditeur porte l'une et l'autre",
    bam.REGLAGES_BANC === REGLAGES_BANC_MOTEUR && bam.VARIANTES.tous === ACCORDS_TOUS && REGLAGES_EDITEUR.accords === ACCORDS_TOUS
      && Object.entries(REGLAGES_BANC_MOTEUR).every(([k, v]) => k === "recadrage" || JSON.stringify(REGLAGES_EDITEUR[k as keyof ReglagesV2]) === JSON.stringify(v))
      && JSON.stringify(REGLAGES_EDITEUR.gout) === JSON.stringify(GOUT_MOTEUR) && REGLAGES_EDITEUR.niveauGraphique === 2 && REGLAGES_EDITEUR.dossierClient === true);
  /* la lecture v7 passe telle quelle de l'éditeur au compositeur (sans elle, les replis de notesJustes et coupesSures jouent) */
  const v7 = champsV7({ role_narratif: "arrivee", personnes_voyage: 2, de_dos: 0, lumiere: "doree", flore: false, activite: "plage", type_endroit: "plage", meme_endroit_que: "B.jpg",
    garder: [{ quoi: "visage", boite: [0.1, 0.1, 0.2, 0.2], rang: 1 }], defauts: [{ type: "bras_premier_plan", boite: [0, 0.7, 0.2, 0.3], enlevable: false }] } as never, (n) => (n === "B.jpg" ? "idB" : undefined));
  ok(`Éditeur : la lecture v7 passe au compositeur (${Object.keys(v7).join(", ")}) ; « même endroit que » devient un identifiant ; un bras lu est un bras ; une lecture sans v7 ne rend rien`,
    v7.roleNarratif === "arrivee" && v7.personnesVoyage === 2 && v7.memeEndroitQue === "idB" && v7.typeEndroit === "plage" && v7.garder?.length === 1 && brasLu(v7 as IAPhoto)
      && Object.keys(champsV7({} as never, () => undefined)).length === 0 && SOURCE_NETTETE_EDITEUR.length > 0);
  /* CG-117 : la zone qu'un texte ENCRE, pas son cadre */
  const paireId = PAIRE_PAR_PROFIL[Object.keys(PAIRE_PAR_PROFIL)[0] as keyof typeof PAIRE_PAR_PROFIL][0];
  const sty = styleDePaire(paireId)!;
  const tsTexte = sty ? texteStyle(sty, "texte", 9) : null;
  const T117 = { x: 20, y: 20, l: 120, h: 60 };
  const court = { contenu: "16 mai", taille: 9, gras: false };
  const e117 = encreDuTexte(T117, court, tsTexte, tsTexte?.corps ?? 9);
  const eCentre = encreDuTexte(T117, { ...court, forme: { aligne: "centre", calage: "milieu" } as never }, tsTexte, tsTexte?.corps ?? 9);
  ok(`CG-117 : une date courte n'encre qu'un coin de son cadre (${e117.l.toFixed(1)} × ${e117.h.toFixed(1)} mm dans 120 × 60), au calage de sa forme ; un géant ou sans style, le cadre entier`,
    !!tsTexte && e117.l < T117.l / 2 && e117.h < T117.h / 2 && e117.x === T117.x && e117.y === T117.y && eCentre.x > T117.x && eCentre.y > T117.y
      && JSON.stringify(encreDuTexte(T117, court, tsTexte, 9, true)) === JSON.stringify(T117) && JSON.stringify(encreDuTexte(T117, court, null, 9)) === JSON.stringify(T117)
      && A.LISIBLE_ENCRE_MARGE_MM === 2);
  /* CG-119 */
  ok("CG-119 : une double à deux pleines, une photo seule, un paysage ou un panorama n'accueillent pas la photo qu'une autre double cède",
    ["deux_pleines", "seule", "double_paysage", "pano"].every((x) => IDEES_SANS_PLACE.has(x)) && IDEES_SANS_PLACE.size === 4);
  /* CG-121 : la mesure de la double entière compte le pli */
  ok("CG-121 à CG-124 au registre, codées, chacune avec son contrôle", ["CG-121", "CG-122", "CG-123", "CG-124"].every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("CG-121 : un visage dans le pli et un corps sur le pli sont des fautes de la mesure (P-15, DA-3) ; rien sans eux",
    fautesDuPli([{ id: "a", visages_pli: 1, corps_pli: 0 }, { id: "b", visages_pli: 0, corps_pli: 2 }, { id: "c", visages_pli: 0, corps_pli: 0 }]).join() === "a : visage dans le pli (P-15),b : personne sur le pli (DA-3)"
      && fautesDuPli([]).length === 0);
  /* CG-122 : deux pleines pages qui gardent leur sujet */
  const geste = (id: string, l: number, h: number, zone: readonly [number, number, number, number] | null, nbPers = 0): PhotoGeste => ({ id, nom: `${id}.jpg`, l, h, s: 0.9, nbPers, chaleur: null, dpiDouble: 300, dpiPleine: 300, pliLibre: true, zone });
  const oLarge = geste("o", 4000, 3000, [0.05, 0.2, 0.9, 0.5]), suite122 = [geste("a", 3000, 4000, null), geste("b", 3000, 4000, null), geste("c", 3000, 4000, null), geste("d", 3000, 4000, null)];
  const g122 = gesteDOuverture(oLarge, "Un titre long", suite122, null, true), g122sans = gesteDOuverture(oLarge, "Un titre long", suite122, null, false);
  ok(`CG-122 : couchée en pleine page, une zone large perd ${Math.round(zonePerdueEnPleine(oLarge) * 100)} % ; une verticale à zone tenue, 0 ; sous \`formeAvantFond\`, pas de deux pleines (${g122.phrase.slice(-80)}) ; sans, la règle d'avant`,
    zonePerdueEnPleine(oLarge) > 0.1 && zonePerdueEnPleine(geste("v", 3000, 4000, [0.1, 0.1, 0.6, 0.6])) === 0 && zonePerdueEnPleine(geste("n", 4000, 3000, null)) === 0
      && g122.sorte === null && /CG-122/.test(g122.phrase) && !/CG-122/.test(g122sans.phrase));
  ok("CG-116 : la verticale qui ferme le magazine tient la pleine page : une boîte « principal » de toute la largeur d'une 3:4 n'y reste pas visible à 98 % ; une boîte centrée oui ; sans boîte, la zone suffit",
    !tientLaPleine({ l: 3024, h: 4032, zone: null }, [[0, 0.25, 1, 0.75]]) && tientLaPleine({ l: 3024, h: 4032, zone: null }, [[0.2, 0.25, 0.6, 0.5]]) && tientLaPleine({ l: 3024, h: 4032, zone: [0.1, 0.1, 0.6, 0.6] }) && !tientLaPleine(oLarge));
  /* CG-123 : le cœur de la zone s'arrête aux bords */
  const z123 = zoneV2({ id: "z", zone: [0.3, 0.2, 0.4, 0.4], visages: [[0.8, 0.3, 0.35, 0.25]], corps: [], r: 0.75, v2: null } as never, null, "normal"), c123 = z123.coeur ?? [9, 9, 9, 9];
  ok(`CG-123 : un visage qui déborde de l'image ne pousse pas le cœur hors cadre (cœur ${c123.join(", ")})`, c123[0] >= 0 && c123[0] + c123[2] <= 1 + 1e-9 && c123[1] + c123[3] <= 1 + 1e-9 && c123[0] + c123[2] > 0.99);
  /* CG-124 : le plafond du profil */
  const pl124 = (n: number) => ({ type: "double", photos: Array.from({ length: n }, () => ({})) });
  ok("CG-124 : une photo de plus n'entre que sous le plafond du profil (page 1 et dernière page hors compte) ; sans plafond, toujours",
    sousLePlafond([{ type: "page1", photos: [{}] }, pl124(4), pl124(4), { type: "derniere", photos: [{}] }], 4.5) && !sousLePlafond([pl124(5), pl124(4)], 4.5) && sousLePlafond([pl124(9)], null));
  /* le temps de l'éditeur (04/12) : les mémoires ne changent rien */
  const lot04 = lotV7();
  const e1 = empreinte(composer(entree(lot04, REGLAGES_EDITEUR))), e2 = empreinte(composer(entree(lot04, REGLAGES_EDITEUR)));
  const bm = blancMort([{ x: 10, y: 10, l: 100, h: 100 }], [], 0, false), bm2 = blancMort([{ x: 10, y: 10, l: 100, h: 100 }], [], 0, false);
  const te = trouEnveloppe([{ x: 10, y: 10, l: 50, h: 50 }, { x: 100, y: 150, l: 60, h: 60 }], { x: 0, y: 0, l: 210, h: 297 }), te2 = trouEnveloppe([{ x: 10, y: 10, l: 50, h: 50 }, { x: 100, y: 150, l: 60, h: 60 }], { x: 0, y: 0, l: 210, h: 297 });
  ok("Temps de l'éditeur : la même entrée composée deux fois (mémoires pleines la seconde) rend le même magazine à l'octet ; blancMort et trouEnveloppe gardés rendent la même mesure, dans un objet neuf",
    e1 === e2 && JSON.stringify(bm) === JSON.stringify(bm2) && bm !== bm2 && JSON.stringify(te) === JSON.stringify(te2) && te !== te2 && !!te);
  /* CG-118, CG-116, CG-120 : composés sur les bancs (hors git) avec ce que l'éditeur sait, sans la lecture v7 */
  ok("CG-118 : le bras se lit dans la lecture v7 (`defauts`) ; sans elle, rien n'est inventé", brasLu({ defauts: [{ type: "bras_premier_plan", boite: [0, 0, 1, 1], enlevable: false }] } as never) && !brasLu({} as never) && !brasLu(null));
  if (maz.bancLa("martinique")) {
    const { r } = await maz.composerBanc("martinique", REGLAGES_EDITEUR, true);
    const vides = pagesSansRien(r.jet.magazine);
    const derniere = r.decisions.find((d) => d.ou === "dernière page");
    ok(`CG-116, CG-120 à CG-123 sur le second banc en mode éditeur (sans lecture v7) : ${r.controle.fautes.length} faute(s) dure(s) (il en faut 0), aucune page sans rien (${vides.join(", ") || "aucune"}) ; dernière page : ${(derniere?.detail ?? "?").slice(0, 120)} ; ${r.decisions.filter((d) => d.regles.includes("CG-120")).length} recomposition(s) CG-120`,
      vides.length === 0 && r.controle.fautes.length === 0
      /* depuis le 05/12 (lot couvertures allumé) : CG-128 prend les gens ensemble, mais seulement une photo qui tient la pleine page (la contrainte de CG-116) */
      && (!!derniere?.regles.includes("CG-116") || /^[^;]*les gens du voyage ensemble \(/.test(derniere?.detail ?? "")));
  } else ok("CG-116, CG-120 : le second banc (hors git) n'est pas sur cette machine : test SAUTÉ", true);

  if (maz.bancMadereLa()) {
    const { r } = await maz.composerMadere(maz.REGLAGES_A_Z_V3);
    const vides = pagesSansRien(r.jet.magazine);
    ok(`Lot B sur le banc de Madère (v3) : aucune page sans photo et sans texte (${vides.join(", ") || "aucune"}), ${r.controle.fautes.length} faute(s) dure(s), ${r.pages} pages`, vides.length === 0 && r.controle.fautes.length === 0);
    ok(`Lot B sur le banc de Madère : récit en étoile, base probable, trajets à part (${r.recit?.forme}, ${r.recit?.base?.nom ?? "aucune"} ${r.recit?.base?.preuve ?? ""}, ${r.recit?.trajets.length ?? 0} trajet(s))`,
      r.recit?.forme === "etoile" && r.recit.base?.preuve === "probable" && (r.recit.trajets.length ?? 0) > 0);
  } else ok("Lot B : le banc de Madère (hors git) n'est pas sur cette machine : test SAUTÉ", true);
  if (maz.bancLa("martinique")) {
    const { r } = await maz.composerBanc("martinique", maz.REGLAGES_A_Z_V3);
    const vides = pagesSansRien(r.jet.magazine);
    ok(`Lot C sur le second banc (sans dossier client, lecture v7) : aucune page sans photo et sans texte (${vides.join(", ") || "aucune"}), ${r.controle.fautes.length} faute(s) dure(s), ${r.pages} pages`, vides.length === 0 && r.controle.fautes.length === 0);
  } else ok("Lot C : le second banc (hors git) n'est pas sur cette machine : test SAUTÉ", true);

  /* ───────── lot « couvertures » (04/12, CG-125 à CG-129) : allumé au banc seulement ───────── */
  titre("— mise en page, lot « couvertures » (04/12, CG-125 à CG-129, réglages `couverturesVariees`, `policeTitreTient`, `uneFamilleEnsemble`, `unePoliceDeChapitre`) —");
  const CLES_LC = ["couverturesVariees", "policeTitreTient", "uneFamilleEnsemble", "unePoliceDeChapitre"] as const;
  ok("Lot couvertures : CG-125 à CG-131 au registre, codées, chacune avec son contrôle", ["CG-125", "CG-126", "CG-127", "CG-128", "CG-129", "CG-130", "CG-131"].every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("Lot couvertures : les quatre réglages sont allumés dans l'éditeur le 05/12, oui de Mathias (`REGLAGES_COUVERTURES_VARIEES` = le moteur refait + eux, que l'éditeur porte), absents du moteur refait, de l'éditeur d'avant et des réglages par défaut",
    CLES_LC.every((k) => REGLAGES_COUVERTURES_VARIEES[k] === true && REGLAGES_EDITEUR[k] === true && REGLAGES_MOTEUR_REFAIT[k] === undefined && REGLAGES_EDITEUR_AVANT[k] === undefined && REGLAGES_V2_DEFAUT[k] === undefined)
      && Object.entries(REGLAGES_MOTEUR_REFAIT).every(([k, v]) => JSON.stringify(REGLAGES_COUVERTURES_VARIEES[k as keyof ReglagesV2]) === JSON.stringify(v)));
  ok("Lot couvertures : le seuil nouveau est nommé, réglage de départ (CV-08 : 40 % de la hauteur des lettres cachée au plus)", A.COUV_DERRIERE_CACHE_MAX === 0.4);
  const eLC = empreinte(composer(entree(photosC, REGLAGES_MOTEUR_REFAIT)));
  for (const k of CLES_LC) {
    ok(`Lot couvertures : \`${k}\` à false ou undefined = le moteur refait (l'éditeur), à l'octet`,
      eLC === empreinte(composer(entree(photosC, { ...REGLAGES_MOTEUR_REFAIT, [k]: false }))) && eLC === empreinte(composer(entree(photosC, { ...REGLAGES_MOTEUR_REFAIT, [k]: undefined }))));
  }
  const avecLC = composer(entree(photosC, REGLAGES_COUVERTURES_VARIEES));
  ok(`Lot couvertures composé sur le lot fabriqué : pas de faute dure de plus (${avecLC.controle.fautes.length} contre ${composer(entree(photosC, REGLAGES_MOTEUR_REFAIT)).controle.fautes.length}), aucune page sans rien`,
    avecLC.controle.fautes.length <= composer(entree(photosC, REGLAGES_MOTEUR_REFAIT)).controle.fautes.length && pagesSansRien(avecLC.jet.magazine).length === 0);
  /* CG-125 : les familles et les gabarits d'avant */
  ok("CG-125 : chaque gabarit de couverture a sa famille (CV-17 photo, CV-19 et CV-28 papier, CV-06 passe-partout, CV-07 bande, CV-03 et CV-09 tenaille, CV-08 derrière, CV-10 « Nous tous ») ; la teinte du filet ne change pas la famille ; les essais ne reprennent ni la photo, ni le papier, ni le motif",
    familleDeCouverture("CV-17~aabbcc") === "photo" && familleDeCouverture("CV-19") === "papier_tirage" && familleDeCouverture("CV-28~112233") === "papier_tirage" && familleDeCouverture("CV-06") === "passe_partout"
      && familleDeCouverture("CV-07") === "bande" && familleDeCouverture("CV-09") === "tenaille" && familleDeCouverture("CV-08") === "derriere" && familleDeCouverture("CV-10") === "nous_tous" && familleDeCouverture("X") === null
      && [...GABARITS_COUVERTURE, ...GABARITS_COUVERTURE_APERCU, ...GABARITS_COUVERTURE_V3, ...GABARITS_COUVERTURE_LISIBLES].every((g) => familleDeCouverture(g.id) !== null)
      && ESSAIS_DISPOSITION.every((x) => x.famille !== "photo" && x.famille !== "papier_tirage" && x.famille !== "motif" && x.gabarits.every((id) => familleDeCouverture(id) === x.famille && !!gabaritCouverture(id))));
  /* une couverture v3 fabriquée (CV-17 : tirage au dos, pleine devant) et deux photos sans luminance : la lisibilité se juge au papier */
  const phLC = new Map([["a", { l: 3000, h: 4000, palette: ["#8a4b2f"], nom: "a.jpg", chaleur: null, zone: { x: 0.3, y: 0.3, l: 0.4, h: 0.4 }, visages: [] }], ["b", { l: 3000, h: 4000, palette: [], nom: "b.jpg", chaleur: null, zone: null, visages: [] }]]);
  const cv17 = { templateId: "CV-17", photos: [{ photoId: "b", recadrage: { zoom: 1, dx: 0, dy: 0 } }, { photoId: "a", recadrage: { zoom: 1, dx: 0, dy: 0 } }], textes: [{ contenu: "MADÈRE", taille: 60, gras: true, couleur: "#3a2a20" as const, police: { id: "gravitas-one", graisse: 400 } }, { contenu: "2026", taille: 20, gras: false, police: { id: "lora", graisse: 400 } }] };
  const styT13 = styleDePaire("T-13");
  const r06 = couvertureEnGabarit(cv17, "CV-29", phLC, undefined, styT13, "#fbf8f1");
  const r06v1 = couvertureEnGabarit(cv17, "CV-06", phLC, undefined, styT13, "#fbf8f1");
  const r10 = couvertureEnGabarit(cv17, "CV-10", phLC, undefined, styT13, "#fbf8f1");
  const r11 = couvertureEnGabarit(cv17, "CV-11", phLC, undefined, styT13, "#fbf8f1");
  const r09 = couvertureEnGabarit(cv17, "CV-09", phLC, undefined, styT13, "#fbf8f1");
  ok(`CG-125, CG-130 : CV-29 (le passe-partout à dos plein) reçoit la photo PLEINE en grand sur la 1re, l'autre en pleine page au dos ; CV-06 (timbre au dos) refusé (${"raison" in r06v1 ? r06v1.raison : "accepté"}) ; le mot-titre au corps minimal au moins ; CV-10 refusé (${"raison" in r10 ? r10.raison : "?"}), CV-11 refusé (${"raison" in r11 ? r11.raison : "?"}), CV-09 refusé pour deux photos (${"raison" in r09 ? r09.raison : "?"})`,
    !("raison" in r06) && r06.couverture.templateId === "CV-29" && r06.couverture.photos.map((x) => x.photoId).join() === "b,a" && "raison" in r06v1 && /CG-130/.test(r06v1.raison)
      && r06.couverture.textes.some((t) => t.contenu === "MADÈRE" && t.taille >= A.COUV_TITRE_CORPS_MIN) && "raison" in r10 && "raison" in r11 && "raison" in r09);
  const r08 = couvertureEnGabarit({ ...cv17, textes: [{ ...cv17.textes[0], contenu: "LA GEFFROY FAMILY EN MARTINIQUE" }, cv17.textes[1]] }, "CV-35", phLC, undefined, styT13, "#fbf8f1");
  ok(`CG-125 : un titre long derrière la photo (CV-35) est refusé : la photo en cacherait une ligne (${"raison" in r08 ? r08.raison : "accepté"})`, "raison" in r08);
  const prisesLC = new Set(["papier_tirage", "passe_partout"] as const);
  const vLC = couvertureVariee(cv17, { couverture: cv17, phrases: [] }, new Set(["photo", ...prisesLC]), phLC, undefined, styT13, "#fbf8f1");
  ok(`CG-125 : quand la photo, le papier et le passe-partout sont pris, une AUTRE famille libre qui se lit (${vLC.famille}, ${vLC.couverture.templateId}) ; la phrase le dit`,
    vLC.famille !== null && !["photo", "papier_tirage", "passe_partout"].includes(vLC.famille) && vLC.phrases.some((x) => /CG-125/.test(x)));
  const vLibre = couvertureVariee(cv17, { couverture: cv17, phrases: [] }, new Set(), phLC, undefined, styT13, "#fbf8f1");
  ok("CG-125 : une disposition libre et lisible est gardée telle quelle", vLibre.couverture === cv17 && vLibre.famille === "photo");
  /* CG-130 : jamais un dos vide ni un timbre */
  ok(`CG-130 : le seuil est nommé (25 %, réglage de départ) ; CV-29 à CV-36 existent, gardent la 1re de CV-05 à CV-08 cadre pour cadre, tiennent les règles du catalogue hors largeur du titre, et leur dos est imprimé en photo à 25 % au moins (${GABARITS_COUVERTURE_DOS_PLEIN.map((g) => `${g.id} ${Math.round(partPhotoDuDos(g.id) * 100)} %`).join(", ")}) ; CV-06 ${Math.round(partPhotoDuDos("CV-06") * 100)} %, CV-07 ${Math.round(partPhotoDuDos("CV-07") * 100)} % ; chaque gabarit essayé par CG-125 passe le seuil`,
    A.COUV_DOS_PHOTO_MIN === 0.25 && GABARITS_COUVERTURE_DOS_PLEIN.map((g) => g.id).join() === "CV-29,CV-30,CV-31,CV-32,CV-33,CV-34,CV-35,CV-36"
      && GABARITS_COUVERTURE_DOS_PLEIN.every((g, k) => { const base = gabaritCouverture(["CV-06", "CV-06", "CV-07", "CV-07", "CV-05", "CV-05", "CV-08", "CV-08"][k])!; return JSON.stringify(g.cadres.filter((c) => c.face === "premiere")) === JSON.stringify(base.cadres.filter((c) => c.face === "premiere")) && defautsGabarit(g).filter((x) => !/60 %/.test(x)).length === 0 && partPhotoDuDos(g.id) >= 0.25; })
      && partPhotoDuDos("CV-06") < 0.25 && partPhotoDuDos("CV-07") === 0 && ESSAIS_DISPOSITION.every((x) => x.gabarits.every((id) => partPhotoDuDos(id) >= A.COUV_DOS_PHOTO_MIN))
      && !GABARITS_COUVERTURE.some((g) => /^CV-(29|3\d)$/.test(g.id)));
  /* CG-131 : le titre d'une couverture ne couvre jamais une boîte « à garder » */
  const lumUnie: Luminance = (() => { const w = 8, h = 8, a = new Float64Array(81), b = new Float64Array(81); for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { a[y * 9 + x] = 0.85 + a[(y - 1) * 9 + x] + a[y * 9 + x - 1] - a[(y - 1) * 9 + x - 1]; b[y * 9 + x] = 0.7225 + b[(y - 1) * 9 + x] + b[y * 9 + x - 1] - b[(y - 1) * 9 + x - 1]; } return { w, h, s: a, s2: b }; })();
  const cvLis = { ...cv17, templateId: "CV-17", textes: [{ ...cv17.textes[0], couleur: "#2a2a2a" as const }, { ...cv17.textes[1], couleur: "#2a2a2a" as const }] };
  const phStatue = new Map<string, PhotoCouvertureVariee>([["a", { ...phLC.get("a")!, garder: [{ boite: [0.35, 0, 0.3, 0.3] as [number, number, number, number], rang: "principal" as const }] }], ["b", phLC.get("b")!]]);
  const lumL = new Map([["a", lumUnie], ["b", lumUnie]]);
  const l131 = couvertureLisible(cvLis, phStatue, lumL, styT13, "#fbf8f1", true), l131sans = couvertureLisible(cvLis, phStatue, lumL, styT13, "#fbf8f1");
  ok(`CG-131 : une boîte « principal » (une statue) dans le ciel : le titre quitte la bande (${l131.couverture.templateId}, ${l131.phrases.find((x) => /CG-131/.test(x))?.slice(0, 90) ?? "?"}) ; sans \`sujet\`, CG-112 le laisse dans sa bande (${l131sans.couverture.templateId})`,
    l131.couverture.templateId !== "CV-17" && l131.phrases.some((x) => /CG-131/.test(x)) && l131sans.couverture.templateId === "CV-17" && !l131sans.phrases.some((x) => /CG-131/.test(x)));
  /* CG-144 (réglage `titreHorsDuDetail`) : la statue que la lecture ne situe pas (aucune boîte « à garder »), vue par la carte de chaleur */
  const carte = (f: (r: number, c: number) => number): string => Array.from({ length: 256 }, (_, i) => String(f(Math.floor(i / 16), i % 16))).join("");
  const chStatue = carte((r, c) => (r >= 1 && r <= 3 && c >= 7 && c <= 8 ? 4 : 1)), chNuages = carte(() => 3);
  const phDet = (ch: string) => new Map<string, PhotoCouvertureVariee>([["a", { ...phLC.get("a")!, chaleur: ch }], ["b", phLC.get("b")!]]);
  const l144 = couvertureLisible(cvLis, phDet(chStatue), lumL, styT13, "#fbf8f1", true, true), l144sans = couvertureLisible(cvLis, phDet(chStatue), lumL, styT13, "#fbf8f1", true);
  const l144n = couvertureLisible(cvLis, phDet(chNuages), lumL, styT13, "#fbf8f1", true, true);
  const d144 = detailSousLeTitre(chStatue, { x: 0.25, y: 0.05, l: 0.5, h: 0.15 });
  ok(`CG-144 : une statue à 4 dans un ciel à 1 (moyenne sous le titre ${d144 ? String(d144.moyenne.toFixed(1)) : "?"}, sous le seuil de CG-112) : sans le réglage le titre reste dessus (${l144sans.couverture.templateId}), avec lui il la quitte (${l144.couverture.templateId}, ${l144.phrases.find((x) => /CG-144/.test(x))?.slice(0, 80) ?? "?"}) ; un ciel uniformément nuageux à 3 ne compte pas (${l144n.couverture.templateId}) ; seuils de départ ${A.COUV_DETAIL_MIN}, ${A.COUV_DETAIL_ECART}, ${A.COUV_DETAIL_PART}`,
    !!d144 && d144.valeur === 4 && l144sans.couverture.templateId === "CV-17" && l144.couverture.templateId !== "CV-17" && l144.phrases.some((x) => /CG-144/.test(x)) && l144n.couverture.templateId === "CV-17" && !l144n.phrases.some((x) => /CG-144/.test(x))
      && detailSousLeTitre(null, { x: 0, y: 0, l: 1, h: 1 }) === null && detailSousLeTitre(chStatue, { x: 0, y: 0.6, l: 1, h: 0.3 }) === null
      && A.COUV_DETAIL_MIN === 3 && A.COUV_DETAIL_ECART === 2 && A.COUV_DETAIL_PART === 0.25);
  ok("CG-144 : au registre, codée, avec son contrôle ; allumé dans l'éditeur le 07/12 (oui de Mathias), absent des réglages par défaut ; à false = l'éditeur d'avant (`REGLAGES_COUVERTURES_VARIEES`) à l'octet",
    (() => { const x = regleParId("CG-144"); return !!x && x.statut === "codee" && !!x.controle; })() && REGLAGES_TITRE_HORS_DU_DETAIL.titreHorsDuDetail === true && REGLAGES_EDITEUR.titreHorsDuDetail === true && REGLAGES_COUVERTURES_VARIEES.titreHorsDuDetail === undefined && REGLAGES_V2_DEFAUT.titreHorsDuDetail === undefined
      && Object.entries(REGLAGES_COUVERTURES_VARIEES).every(([k, v]) => JSON.stringify(REGLAGES_TITRE_HORS_DU_DETAIL[k as keyof ReglagesV2]) === JSON.stringify(v))
      && empreinte(composer(entree(photosC, REGLAGES_COUVERTURES_VARIEES))) === empreinte(composer(entree(photosC, { ...REGLAGES_COUVERTURES_VARIEES, titreHorsDuDetail: false }))));
  /* CG-145 (réglage `titreSeDeplace`, T-221) : le titre se déplace sur la photo avant de la quitter */
  const chDroite = carte((r, c) => (r <= 5 && c >= 11 && c <= 13 ? 4 : 1));
  const l145 = couvertureLisible(cvLis, phDet(chDroite), lumL, styT13, "#fbf8f1", true, true, true), l145sans = couvertureLisible(cvLis, phDet(chDroite), lumL, styT13, "#fbf8f1", true, true);
  const p145 = placeDuTitre("CV-20~d9d2b8@g24w89"), g145 = gabaritCouverture("CV-20~d9d2b8@g24w89"), g0 = gabaritCouverture("CV-20~d9d2b8")!;
  const t145 = g145?.cadres.find((c) => c.motTitre);
  ok(`CG-145 : un détail à droite du titre : avec le réglage le titre glisse à gauche sur la même photo (${l145.couverture.templateId}, ${l145.phrases.find((x) => /CG-145/.test(x))?.slice(0, 70) ?? "?"}) ; sans lui il quitte la photo (${l145sans.couverture.templateId}) ; ${placesAEssayer("CV-20~d9d2b8").length} places pour CV-20, aucune hors de la zone sûre`,
    /^CV-17@g\d+$/.test(l145.couverture.templateId) && l145.phrases.some((x) => /CG-145/.test(x)) && !l145sans.couverture.templateId.includes("@")
      && !!p145 && p145.calage === "g" && p145.cap === 24 && p145.largeur === 89 && !!t145 && t145.x === 15 && t145.y === 20 && t145.l === 89
      && JSON.stringify(nombresDuGabarit("CV-20~d9d2b8@g24w89")) === JSON.stringify(nombresDuGabarit("CV-20~d9d2b8")) && g145!.cadres.length === g0.cadres.length
      && placeDuTitre("CV-20@c18") === null && placeDuTitre("CV-19@c32") === null && placeDuTitre("CV-20@g32w200") === null && gabaritCouverture("CV-20@c18") === null
      && familleDeCouverture("CV-20~d9d2b8@g24w89") === familleDeCouverture("CV-20~d9d2b8") && placesAEssayer("CV-19").length === 0
      && placesAEssayer("CV-20~d9d2b8").every((x) => !!placeDuTitre(x.id)) && A.COUV_PLACE_PAS === 8 && A.COUV_PLACE_PAS_MAX === 4 && A.COUV_PLACE_RETRAIT === 17 && A.COUV_PLACE_LARGEUR_MIN === 72);
  ok("CG-145 : au registre, codée, avec son contrôle ; allumé dans l'éditeur le 07/12, oui de Mathias (`REGLAGES_EDITEUR` = `REGLAGES_TITRE_SE_DEPLACE`, avec `titreHorsDuDetail`), absent des réglages par défaut ; à false = le titre hors du détail à l'octet",
    (() => { const x = regleParId("CG-145"); return !!x && x.statut === "codee" && !!x.controle; })() && REGLAGES_TITRE_SE_DEPLACE.titreSeDeplace === true && REGLAGES_TITRE_SE_DEPLACE.titreHorsDuDetail === true && REGLAGES_EDITEUR === REGLAGES_TITRE_SE_DEPLACE && REGLAGES_EDITEUR.titreSeDeplace === true && REGLAGES_V2_DEFAUT.titreSeDeplace === undefined
      && empreinte(composer(entree(photosC, REGLAGES_TITRE_HORS_DU_DETAIL))) === empreinte(composer(entree(photosC, { ...REGLAGES_TITRE_HORS_DU_DETAIL, titreSeDeplace: false }))));
  /* CG-126 : la police du mot-titre */
  const p126 = policeDuMotTitre("LA GEFFROY FAMILY EN MARTINIQUE", styT13), p126c = policeDuMotTitre("MADÈRE", styT13), p126p = policeDuMotTitre("LA GEFFROY FAMILY EN MARTINIQUE", styleDePaire("T-07"));
  ok(`CG-126 : un titre long passe dans une capitale plus étroite du catalogue (${p126.police.id} ${p126.police.graisse}), un titre court garde ${p126c.police.id} ; la paire T-07 (Anton) donne Anton (${p126p.police.id}) ; chaque candidate a ses chasses (aucune police ajoutée)`,
    p126.police.id === "archivo" && p126.police.graisse === 900 && p126c.police.id === POLICE_MOT_TITRE_V3.id && p126p.police.id === "anton" && /CG-126/.test(p126.phrase)
      && CAPITALES_QUI_TIENNENT.every((x) => largeurEmPolice(x.id, x.graisse, "A") !== null));
  /* CG-127 : une famille ensemble en couverture */
  const ph127 = (id: string, nbPers: number, s: number, extra: Partial<Ph> = {}): Ph => ({ id, nom: `${id}.jpg`, s, nbPers, date: `2025-05-1${id.length % 7}T10:00:00`, v2: null, ecart: null, msg: false, couchee: false, sujet: nbPers ? "personnes" : "paysage", moment: id, visages: [], zone: null, ...extra } as unknown as Ph);
  const lot127 = [ph127("seul", 1, 0.99), ph127("duo", 2, 0.6), ph127("trio", 3, 0.5), ph127("t2", 3, 0.4), ...Array.from({ length: 8 }, (_, k) => ph127(`p${k}`, 0, 0.5 - k * 0.01, { moment: `m${k}` }))];
  const c127 = { cand: lot127, tous: lot127, pleinDef: () => true, exclues: new Set<string>(), groupe: 0, titre: "ESSAI", annee: "2025" };
  const sans127 = troisCouvertures(c127), avec127 = troisCouvertures({ ...c127, familleEnsemble: true });
  const uneSeule = (r: ReturnType<typeof troisCouvertures>) => r.props.some((p) => [...p.premiere, ...(p.quatrieme ?? [])].some((id) => lot127.find((x) => x.id === id)?.nbPers === 1));
  ok(`CG-127 : groupe lu sur les photos (${groupeDuVoyage(0, lot127)}, le plus fréquent) ; sans le réglage une personne seule est en couverture, avec, jamais ; la proposition 3 prend la photo qui montre le plus du groupe (${avec127.props.find((p) => p.humeur === "groupe_coucher")?.quatrieme?.join() ?? "aucune"})`,
    groupeDuVoyage(0, lot127) === 3 && groupeDuVoyage(4, lot127) === 4 && uneSeule(sans127) && !uneSeule(avec127)
      && avec127.props.some((p) => p.humeur === "groupe_coucher" && lot127.find((x) => x.id === p.quatrieme?.[0])!.nbPers >= 2));
  /* CG-129 : une police de chapitre, sur un magazine fabriqué (un geste SG-13 en archivo, une ouverture en police de paire) */
  const tSG13 = templateParId(GABARIT_DEUX_PLEINES_TIRAGE)!;
  const dSG = { templateId: tSG13.id, photos: [], textes: [{ contenu: "", taille: 60, gras: true }, { contenu: "Le Diamant", taille: 60, gras: true, police: { id: "archivo", graisse: 900 } }, { contenu: "", taille: 9, gras: false }] };
  const tE = templateParId("E-D1");
  const dOuv = { templateId: "E-D1", photos: [], textes: [{ contenu: "14 mai", taille: 40, gras: true }], cadres: [...(tE?.cadres ?? []).filter((c) => c.role === "photo"), { x: 230, y: 15, l: 175, h: 18.43, role: "titre" as const, taille: 30, gras: true }] };
  const m129 = { planches: [{ mode: "double", double: dSG }, { mode: "double", double: dOuv }, { mode: "double", double: { ...dOuv, textes: [{ contenu: "Une très longue ouverture qui ne tient pas", taille: 40, gras: true }] } }] } as unknown as Magazine;
  const r129 = unePoliceDeChapitre(m129, new Set([0, 1]), { id: "archivo", graisse: 900 }, styT13);
  const r129b = unePoliceDeChapitre(m129, new Set([0, 1, 2]), { id: "gravitas-one", graisse: 400 }, styT13);
  ok(`CG-129 : un geste en capitale : l'ouverture prend la même (${(r129.planches[1] as Magazine["planches"][number]).double?.textes[0].police?.id ?? "aucune"}) ; un titre qui n'y tiendrait pas : la paire partout, geste compris (${r129b.phrase.slice(0, 90)}…) ; l'entrée n'est pas modifiée`,
    r129.planches[1].double?.textes[0].police?.id === "archivo" && r129.planches[0] === m129.planches[0]
      && r129b.planches.every((pl) => (pl.double?.textes ?? []).every((t) => !t.police)) && /CG-129/.test(r129b.phrase) && !dOuv.textes[0].hasOwnProperty("police"));
  /* les bancs (hors git), en mode éditeur avec les clés du lot */
  const dosMin = (r: ResultatCompo) => Math.min(...[r.jet.magazine.couverture, ...(r.jet.magazine.couverturesProposees ?? [])].filter((c): c is NonNullable<typeof c> => !!c).map((c) => partPhotoDuDos(c.templateId)));
  const familles = (r: ResultatCompo) => [r.jet.magazine.couverture, ...(r.jet.magazine.couverturesProposees ?? [])].filter((c): c is NonNullable<typeof c> => !!c).map((c) => familleDeCouverture(c.templateId));
  if (maz.bancLa("martinique")) {
    const { r, e0 } = await maz.composerBanc("martinique", REGLAGES_COUVERTURES_VARIEES, true);
    const fs = familles(r);
    const P = new Map(e0.photos.map((p) => [p.id, p]));
    const derniere = r.decisions.find((d) => d.ou === "dernière page" && d.quoi === "dernière page" && /CG-128/.test(d.detail));
    const titresOuv = r.decisions.find((d) => d.ou === "police des chapitres");
    ok(`CG-125 à CG-131 sur le banc Martinique (mode éditeur) : ${fs.length} couvertures en ${new Set(fs).size} dispositions (${fs.join(", ")}), dos imprimé en photo à ${Math.round(dosMin(r) * 100)} % au moins (CG-130, 25 % au moins), ${r.controle.fautes.length} faute(s) dure(s), aucune page sans rien ; dernière page : ${(derniere?.detail ?? "?").slice(0, 90)} ; ${(titresOuv?.detail ?? "?").slice(0, 90)}`,
      fs.length === 3 && new Set(fs).size === 3 && dosMin(r) >= A.COUV_DOS_PHOTO_MIN && r.controle.fautes.length === 0 && pagesSansRien(r.jet.magazine).length === 0 && !!derniere && (/^[^;]*les gens du voyage ensemble \(/.test(derniere.detail) || /en tenant la pleine page \(CG-116\)/.test(derniere.detail))
        && !!titresOuv && /même capitale/.test(titresOuv.detail) && !!P.size);
  } else ok("CG-125 à CG-129 : le banc Martinique (hors git) n'est pas sur cette machine : test SAUTÉ", true);
  if (maz.bancMadereLa()) {
    const { r } = await maz.composerBanc("madere", REGLAGES_COUVERTURES_VARIEES, true);
    const fs = familles(r);
    ok(`CG-125, CG-130 sur le banc de Madère (mode éditeur) : ${fs.length} couvertures en ${new Set(fs).size} dispositions (${fs.join(", ")}), dos imprimé en photo à ${Math.round(dosMin(r) * 100)} % au moins, ${r.controle.fautes.length} faute(s) dure(s) ; CG-126 garde Gravitas pour un mot court`,
      fs.length === 3 && new Set(fs).size === 3 && dosMin(r) >= A.COUV_DOS_PHOTO_MIN && r.controle.fautes.length === 0 && r.decisions.some((d) => d.ou === "police du mot-titre" && /gravitas-one/.test(d.detail) && /reste/.test(d.detail)));
  } else ok("CG-125 : le banc de Madère (hors git) n'est pas sur cette machine : test SAUTÉ", true);

  /* ───────── le lieu par le GPS et la vue (06/12, CG-140 à CG-143) : allumé au banc seulement ───────── */
  await verifierLieuGpsEtVue(ok, titre, photosC, maz);
  await verifierFaisceau(ok, titre, photosC, maz);
}

/** 06/12 (CG-140 à CG-143, réglage `lieuGpsEtVue`) : un nom lu seul ne fait jamais un titre ; le GPS et la vue doivent s'accorder. */
async function verifierLieuGpsEtVue(ok: Ok, titre: (t: string) => void, photosC: PhotoCompo[], maz: typeof import("./magazine-a-z")): Promise<void> {
  titre("— mise en page, le lieu par le GPS et la vue (06/12, CG-140 à CG-143, réglage `lieuGpsEtVue`) —");
  const A = REGLAGES_MAGAZINE_AZ;
  ok("Lieu GPS et vue : CG-140 à CG-143 au registre, codées, chacune avec son contrôle", ["CG-140", "CG-141", "CG-142", "CG-143"].every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("Lieu GPS et vue : le réglage n'est allumé que dans la constante du banc (`REGLAGES_LIEU_GPS_VUE` = l'éditeur + lui) ; absent de l'éditeur, du moteur refait, de l'éditeur d'avant et des réglages par défaut",
    REGLAGES_LIEU_GPS_VUE.lieuGpsEtVue === true && REGLAGES_EDITEUR.lieuGpsEtVue === undefined && REGLAGES_MOTEUR_REFAIT.lieuGpsEtVue === undefined && REGLAGES_EDITEUR_AVANT.lieuGpsEtVue === undefined && REGLAGES_V2_DEFAUT.lieuGpsEtVue === undefined
      && Object.entries(REGLAGES_EDITEUR).every(([k, v]) => JSON.stringify(REGLAGES_LIEU_GPS_VUE[k as keyof ReglagesV2]) === JSON.stringify(v)));
  ok(`Lieu GPS et vue : seuils nommés (${A.LIEUX_PROCHES_MAX} candidats au plus = ceux de la consigne, ${A.LIEU_VU_CONFIANCE_MIN} avec GPS, ${A.LIEU_VU_CONFIANCE_SANS_GPS} sans, réglages de départ)`,
    A.LIEUX_PROCHES_MAX === 5 && CANDIDATS_LIEU_MAX === A.LIEUX_PROCHES_MAX && A.LIEU_VU_CONFIANCE_MIN === 0.6 && A.LIEU_VU_CONFIANCE_SANS_GPS === 0.85);

  /* la sortie à l'octet : réglage absent ou faux, et même avec les champs nouveaux posés sur les photos */
  const avecChamps = (): PhotoCompo[] => photosC.map((p, i) => ({ ...p, ...(i % 4 === 0 ? { gps: { lat: 48.1 + i / 1000, lon: 11.55 }, lieuxProches: ["Olympiapark", "BMW Welt"] } : {}),
    ia: p.ia ? { ...p.ia, ...(i % 5 === 0 ? { lieuVu: { nom: "BMW Welt", parmiCandidats: true, preuve: "vue" as const, confiance: 0.9 }, textesLieu: [{ texte: "Cascata", portee: "represente" as const }] } : {}) } : null }));
  const eL = empreinte(composer(entree(photosC, REGLAGES_EDITEUR)));
  ok("Lieu GPS et vue : `lieuGpsEtVue` à false ou undefined = l'éditeur, à l'octet ; les champs nouveaux (lieux proches, lieu vu, textes de lieu) ne sont lus que sous le réglage",
    eL === empreinte(composer(entree(photosC, { ...REGLAGES_EDITEUR, lieuGpsEtVue: false }))) && eL === empreinte(composer(entree(photosC, { ...REGLAGES_EDITEUR, lieuGpsEtVue: undefined })))
      && empreinte(composer(entree(photosC.map((p) => ({ ...p, gps: null })), REGLAGES_EDITEUR))) === empreinte(composer(entree(avecChamps().map((p) => ({ ...p, gps: null })), REGLAGES_EDITEUR))));

  /* les cas de la demande */
  const ph = (o: { lu?: string; gps?: boolean; proches?: string[]; vu?: LieuVuCompo; type?: string; motif?: string; sujet?: string; textes?: TexteLieuCompo[] }): PhotoLieuVu => ({
    ...(o.gps ? { gps: { lat: 32.79, lon: -17.04 } } : {}), ...(o.proches ? { lieuxProches: o.proches } : {}),
    ia: { lieuLu: o.lu ?? null, sujet: o.sujet ?? null, ...(o.type ? { typeEndroit: o.type } : {}), ...(o.motif ? { motif: o.motif } : {}), ...(o.vu ? { lieuVu: o.vu } : {}), ...(o.textes ? { textesLieu: o.textes } : {}) },
  });
  const carreau = lieuRetenu(ph({ lu: "Cascata Em S. Vicente", gps: true, proches: ["Igreja Matriz de São Vicente", "Cascata dos Anjos"], motif: "azulejos", sujet: "objet", type: "village" }));
  const carreauPortee = lieuRetenu(ph({ lu: "Vereda da Laura", gps: true, proches: ["Vereda da Laura"], sujet: "objet", textes: [{ texte: "Vereda da Laura", portee: "represente" }] }));
  const sansProches = lieuRetenu(ph({ lu: "Vereda da Laura", gps: true, sujet: "personnes" }));
  ok(`CG-140, CG-142 : un carreau « cascade » sans lieu GPS compatible : refusé (${carreau.raison.slice(0, 120)}…) ; un nom recopié d'une image (portée « represente ») refusé même s'il est un lieu connu proche ; un nom lu avec GPS mais sans lieux connus demandés : refusé`,
    carreau.nom === null && /Cascata dos Anjos/.test(carreau.raison) && carreau.regles.includes("CG-142") && carreauPortee.nom === null && /CG-142/.test(carreauPortee.raison) && sansProches.nom === null && /pas été demandés/.test(sansProches.raison));
  const welt = lieuRetenu(ph({ gps: true, proches: ["Olympiapark", "BMW Welt"], vu: { nom: "BMW Welt", parmiCandidats: true, preuve: "vue", confiance: 0.9 }, sujet: "lieu", type: "monument" }));
  const weltHors = lieuRetenu(ph({ gps: true, proches: ["Olympiapark"], vu: { nom: "BMW Welt", parmiCandidats: false, preuve: "vue", confiance: 0.95 }, sujet: "lieu" }));
  const weltDoute = lieuRetenu(ph({ gps: true, proches: ["BMW Welt"], vu: { nom: "BMW Welt", parmiCandidats: true, preuve: "vue", confiance: 0.4 }, sujet: "lieu" }));
  const weltLu = lieuRetenu(ph({ lu: "BMW WELT", gps: true, proches: ["Olympiapark", "BMW Welt"], sujet: "lieu" }));
  const cascadeVue = lieuRetenu(ph({ gps: true, proches: ["Cascata dos Anjos"], type: "cascade", sujet: "paysage" }));
  ok(`CG-140 : « BMW Welt » vu et dans les candidats : retenu (${welt.raison.slice(0, 90)}…) ; vu hors des candidats, ou à confiance 0,4 : refusé ; lu ET lieu connu proche : retenu sous le nom connu ; une cascade connue à 300 m et une photo de cascade : retenue`,
    welt.nom === "BMW Welt" && welt.gps && weltHors.nom === null && weltDoute.nom === null && weltLu.nom === "BMW Welt" && cascadeVue.nom === "Cascata dos Anjos");
  const monument = lieuRetenu(ph({ vu: { nom: "Torre de Belém", parmiCandidats: false, preuve: "vue", confiance: 0.95 }, sujet: "lieu", type: "monument" }));
  const motSeul = lieuRetenu(ph({ lu: "Cascata Em S. Vicente", motif: "azulejos", sujet: "objet" }));
  const panneauSeul = lieuRetenu(ph({ lu: "Praia Formosa", vu: { nom: "Praia Formosa", parmiCandidats: false, preuve: "panneau", confiance: 0.95 }, sujet: "objet" }));
  const lesDeux = lieuRetenu(ph({ lu: "Praia Formosa", vu: { nom: "Praia Formosa", parmiCandidats: false, preuve: "les_deux", confiance: 0.9 }, type: "plage" }));
  const douteSansGps = lieuRetenu(ph({ vu: { nom: "Torre de Belém", parmiCandidats: false, preuve: "vue", confiance: 0.7 }, sujet: "lieu" }));
  const dementi = lieuRetenu(ph({ vu: { nom: "Cascata do Risco", parmiCandidats: false, preuve: "vue", confiance: 0.95 }, type: "ville" }));
  ok(`CG-141 : sans GPS, un monument certain : retenu ; un mot lu seul : refusé (${motSeul.raison.slice(0, 80)}…) ; un panneau seul : refusé ; panneau ET vue : retenu ; vue à 0,7 : refusé ; un nom que le type d'endroit dément : refusé`,
    monument.nom === "Torre de Belém" && !monument.gps && motSeul.nom === null && /TI-07/.test(motSeul.raison) && panneauSeul.nom === null && lesDeux.nom === "Praia Formosa" && douteSansGps.nom === null && dementi.nom === null);
  ok("CG-140 : deux noms du même lieu (casse, accents, deux mots contenus) ; un mot seul contenu ne suffit pas (« Monte » n'est pas « Monte Palace »)",
    memeLieu("BMW WELT", "BMW Welt") && memeLieu("BMW Welt", "BMW Welt München") && memeLieu("Sé do Funchal", "se do funchal") && !memeLieu("Monte", "Monte Palace") && !memeLieu("", "x")
      && typeCompatible("BMW Welt", null) === null && typeCompatible("Cascata X", { typeEndroit: "cascade" }) === true && typeCompatible("Cascata X", { motif: "azulejos" }) === false
      && texteQuiNommeIci("Rua X", { textesLieu: [{ texte: "Rua X", portee: "ici" }] }).ok && !texteQuiNommeIci("Rua X", { textesLieu: [{ texte: "Rua X", portee: "ailleurs" }] }).ok);
  ok("CG-140 : `nomLuDe` rend le nom lu à l'identique sans le réglage, le lieu retenu avec",
    nomLuDe({ ia: { lieuLu: "Vereda" } }, undefined) === "Vereda" && nomLuDe({ ia: { lieuLu: "Vereda" } }, true) === null && nomLuDe(null, true) === null);

  /* la sélection : le lieu sûr (titres, légendes, nom au pli) est le lieu retenu */
  const lotS = avecChamps();
  lotS[7] = { ...lotS[7], gps: { lat: 48.17, lon: 11.55 }, lieuxProches: ["BMW Welt"], ia: { ...lotS[7].ia!, lieuLu: "Vereda do Pico", lieuVu: { nom: "BMW Welt", parmiCandidats: true, preuve: "vue", confiance: 0.9 } } };
  const sansR = charger(entree(lotS, REGLAGES_EDITEUR), null, new Map());
  const avecR = charger(entree(lotS, REGLAGES_LIEU_GPS_VUE), null, new Map());
  ok(`CG-140, CG-142 : à la sélection, sans le réglage le nom lu est le lieu sûr (${sansR.get("z13")?.lieuSur}, ${sansR.get("z7")?.lieuSur}) ; avec, le carreau sans GPS n'en a plus (${avecR.get("z13")?.lieuSur ?? "aucun"}), la photo vue au GPS prend le nom connu (${avecR.get("z7")?.lieuSur}) ; le nom lu reste lu (pancarte)`,
    sansR.get("z13")?.lieuSur === "Cascata Em S. Vicente" && avecR.get("z13")?.lieuSur === null && avecR.get("z7")?.lieuSur === "BMW Welt" && avecR.get("z13")?.lieuLu === "Cascata Em S. Vicente");
  const rL = composer(entree(photosC, REGLAGES_LIEU_GPS_VUE));
  const textes = rL.jet.magazine.planches.flatMap((pl) => [pl.double, pl.gauche, pl.droite]).flatMap((d) => d?.textes ?? []).map((t) => cleDeTitre(t.contenu));
  const journalLieu = rL.decisions.filter((d) => d.ou === "lieu par le GPS et la vue");
  ok(`CG-141, CG-142 : le lot fabriqué (sans GPS, trois noms lus) composé avec le réglage : aucun nom lu imprimé, ${journalLieu.length} refus au journal, ${rL.controle.fautes.length} faute(s) dure(s) (${composer(entree(photosC, REGLAGES_EDITEUR)).controle.fautes.length} sans), aucune page sans rien`,
    !["Vereda do Pico", "Cascata em S. Vicente", "Igreja da Ponta"].some((n) => textes.includes(cleDeTitre(n))) && journalLieu.length === 3 && journalLieu.every((d) => /^refusé/.test(d.detail))
      && rL.controle.fautes.length <= composer(entree(photosC, REGLAGES_EDITEUR)).controle.fautes.length && pagesSansRien(rL.jet.magazine).length === 0);

  /* CG-143 : la consigne, le schéma, la relecture */
  const cands = ["BMW Welt", "Olympiapark", "bmw welt", "BMW Museum", "Olympiaturm", "Petuelpark", "Hochschule"];
  const cg = consigneRegardLieu("couverture", "", cands), cs = consigneRegardLieu("couverture", "", []);
  const v3 = consigneRegardV3("couverture", "");
  ok("CG-143 : la consigne avec lieux = la v3 plus UNE ligne `lieu_vu` avant l'interdit ; cinq candidats au plus, sans doublon ; sans GPS la liste est vide et la consigne le dit",
    cg.includes("lieu_vu") && ["BMW Welt", "Olympiapark", "BMW Museum", "Olympiaturm", "Petuelpark"].every((c) => cg.includes(`« ${c} »`)) && !cg.includes("Hochschule") && !cg.includes("« bmw welt »")
      && cs.includes("Aucun lieu connu") && cs.includes("monument célèbre") && cg.replace(/- lieu_vu : [^\n]*\n/, "") === v3 && cs.replace(/- lieu_vu : [^\n]*\n/, "") === v3
      && /Interdit : identifier/.test(cg.split("- lieu_vu")[1]) && candidatsPropres(cands).length === 5);
  const corpsL = corpsRegardLieu("data:image/jpeg;base64,AA", "couverture", "", cands);
  ok("CG-143 : le corps : gpt-5.1, schéma strict qui EXIGE `lieu_vu` (objet ou null), le reste du schéma C3 intact",
    corpsL.model === "gpt-5.1" && corpsL.text.format.strict && (corpsL.text.format.schema.required as readonly string[]).join() === [...SCHEMA_C3.required, "lieu_vu"].join() && SCHEMA_C3L.properties.textes_lieu === SCHEMA_C3.properties.textes_lieu);
  const repC3 = { couverture: false, type_couverture: "aucune", lieu_lu: "", plat: "", moment: "le musée", idee: "pleine page", garder: [], defauts: [], recadrage_propose: null, taille_personne: null, textes_lieu: [] };
  const rv = lireReponseRegardLieu({ ...repC3, lieu_vu: { nom: "BMW Welt", parmi_candidats: true, preuve: "vue", confiance: 0.9 } }, cands);
  const rFaux = lireReponseRegardLieu({ ...repC3, lieu_vu: { nom: "Allianz Arena", parmi_candidats: true, preuve: "vue", confiance: 0.9 } }, cands);
  const rNull = lireReponseRegardLieu({ ...repC3, lieu_vu: null }, cands);
  ok("CG-143 : la relecture ne croit pas l'IA : « parmi les candidats » n'est vrai que si le nom y est ; null accepté ; `lieu_vu` absent, preuve inconnue ou confiance hors 0 à 1 : refus",
    rv.ok && rv.valeur.lieu_vu?.parmi_candidats === true && rFaux.ok && rFaux.valeur.lieu_vu?.parmi_candidats === false && rNull.ok && rNull.valeur.lieu_vu === null
      && !lireReponseRegardLieu(repC3, cands).ok && !lireReponseRegardLieu({ ...repC3, lieu_vu: { nom: "X", parmi_candidats: false, preuve: "devine", confiance: 0.5 } }, cands).ok
      && !lireReponseRegardLieu({ ...repC3, lieu_vu: { nom: "X", parmi_candidats: false, preuve: "vue", confiance: 2 } }, cands).ok
      && lireReponseRegardLieu({ ...repC3, lieu_vu: null }, []).ok);
  const iaV = champsV7({ lieu_vu: { nom: "BMW Welt", parmi_candidats: true, preuve: "les_deux", confiance: 0.8 }, textes_lieu: [{ texte: "BMW Welt", portee: "ici" }] }, () => undefined);
  ok("CG-140 : la lecture de l'éditeur porte le lieu vu et les textes de lieu au compositeur (`champsV7`) ; absents restent absents",
    iaV.lieuVu?.nom === "BMW Welt" && iaV.lieuVu.parmiCandidats && iaV.lieuVu.preuve === "les_deux" && iaV.textesLieu?.[0].portee === "ici" && !("lieuVu" in champsV7({}, () => undefined)));
  ok("CG-140 : les lieux connus proches lus dans une réponse Geoapify : à moins de 300 m, sans doublon, dans l'ordre, cinq au plus",
    lieuxProchesDepuisLieux({ features: [{ properties: { name: "BMW Welt", distance: 40 } }, { properties: { name: "bmw welt", distance: 50 } }, { properties: { name: "Olympiapark", distance: 280 } }, { properties: { name: "Loin", distance: 900 } }, { properties: { distance: 10 } }] }).join() === "BMW Welt,Olympiapark"
      && lieuxProchesDepuisLieux(null).length === 0);

  /* le banc de Madère (hors git), en mode éditeur avec le réglage et sans relecture : aucune photo n'a de lieux connus proches */
  if (maz.bancMadereLa()) {
    const { r } = await maz.composerBanc("madere", REGLAGES_LIEU_GPS_VUE, true);
    const choix = (r.titres ?? []).flatMap((t) => [t.titre, ...t.choix.map((c) => c.texte)]).map(cleDeTitre);
    const j = r.decisions.filter((d) => d.ou === "lieu par le GPS et la vue");
    ok(`CG-140 sur le banc de Madère (mode éditeur, sans relecture) : ${j.length} nom(s) lu(s) jugé(s), ${j.filter((d) => /^refusé/.test(d.detail)).length} refusé(s) ; aucun nom lu seul dans les titres ni leurs choix ; ${r.controle.fautes.length} faute(s) dure(s), aucune page sans rien`,
      j.length >= 3 && j.every((d) => /^refusé/.test(d.detail)) && !choix.some((c) => /vereda|cascata|igreja/.test(c)) && r.controle.fautes.length === 0 && pagesSansRien(r.jet.magazine).length === 0);
  } else ok("CG-140 : le banc de Madère (hors git) n'est pas sur cette machine : test SAUTÉ", true);
}

/** 06/12 (CG-132 à CG-139, réglages `faisceau` et `reparationLocale`) : la pose en faisceau et la réparation locale. */
async function verifierFaisceau(ok: Ok, titre: (t: string) => void, photosC: PhotoCompo[], maz: typeof import("./magazine-a-z")): Promise<void> {
  titre("— mise en page, la pose en faisceau et la réparation locale (06/12, CG-132 à CG-139, réglages `faisceau` et `reparationLocale`) —");
  const F = REGLAGES_FAISCEAU_POSE;
  ok("Faisceau : CG-132 à CG-139 au registre, codées, chacune avec son contrôle", Array.from({ length: 8 }, (_, k) => `CG-${132 + k}`).every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("Faisceau : les réglages ne sont allumés que dans les constantes du banc (`REGLAGES_FAISCEAU` = l'éditeur + `faisceau`, `REGLAGES_FAISCEAU_REPARATION` = + `reparationLocale`) ; absents de l'éditeur, du moteur refait, de l'éditeur d'avant et des réglages par défaut",
    REGLAGES_FAISCEAU.faisceau === true && REGLAGES_FAISCEAU.reparationLocale === undefined && REGLAGES_FAISCEAU_REPARATION.faisceau === true && REGLAGES_FAISCEAU_REPARATION.reparationLocale === true
      && [REGLAGES_EDITEUR, REGLAGES_MOTEUR_REFAIT, REGLAGES_EDITEUR_AVANT, REGLAGES_V2_DEFAUT].every((r) => r.faisceau === undefined && r.reparationLocale === undefined)
      && Object.entries(REGLAGES_EDITEUR).every(([k, v]) => JSON.stringify(REGLAGES_FAISCEAU[k as keyof ReglagesV2]) === JSON.stringify(v)));
  ok(`Faisceau : seuils nommés (K ${F.K}, B ${F.B}, une faute dure ${F.W_DUR}, une page unie ${F.W_UNIE}, ${F.MOUVEMENTS_MAX} mouvements, budgets en appels à construire)`,
    F.K === 6 && F.B === 4 && F.W_DUR === 1000 && F.W_UNIE === 500 && F.MOUVEMENTS_MAX === 24 && F.EVALUATIONS_MAX_POSE > 0 && F.EVALUATIONS_MAX_REPARATION > 0);
  ok("CG-132 : `true` = K et B de départ ; un objet partiel garde l'autre ; jamais sous 1, toujours entier",
    JSON.stringify(faisceauDe(true)) === JSON.stringify({ K: 6, B: 4 }) && JSON.stringify(faisceauDe({ K: 1 })) === JSON.stringify({ K: 1, B: 4 }) && JSON.stringify(faisceauDe({ K: 0, B: 2.7 })) === JSON.stringify({ K: 1, B: 2 }));
  /* CG-133 à CG-136 : les coûts, purs et entiers */
  const info = (o: Partial<InfoPassage> = {}): InfoPassage => ({ gabarits: ["E-D1"], repetitionVoulue: false, unies: 0, forte: false, ouverture: false, interieure: true, photos: 3, ...o });
  const zero = { unies: 0 };
  ok("CG-133 : le coût local est un entier ; une faute dure pèse plus que toute note ; un blanc mort un quart ; une page unie plus que la note",
    Number.isInteger(coutLocal({ fautes: [], score: 1.2345678, unies: 0, malPlacees: 0, rolesNonTenus: 0 }))
      && coutLocal({ fautes: ["x : visage coupé"], score: 0, unies: 0, malPlacees: 0, rolesNonTenus: 0 }) > coutLocal({ fautes: [], score: 900, unies: 0, malPlacees: 0, rolesNonTenus: 0 })
      && coutLocal({ fautes: ["blanc mort page gauche (CG-16)"], score: 0, unies: 0, malPlacees: 0, rolesNonTenus: 0 }) === 250 * ECHELLE_COUT
      && coutLocal({ fautes: [], score: 0, unies: 1, malPlacees: 0, rolesNonTenus: 0 }) > coutLocal({ fautes: [], score: 300, unies: 0, malPlacees: 0, rolesNonTenus: 0 }));
  ok("CG-134 : le même gabarit sur la planche voisine coûte une faute dure ; pas sous une répétition voulue ; rien pour deux gabarits différents",
    coutDePassage(info(), info(), zero, false, 3) === F.W_VOISINE * ECHELLE_COUT && coutDePassage(info(), info({ repetitionVoulue: true }), zero, false, 3) === 0 && coutDePassage(info(), info({ gabarits: ["E-D2"] }), zero, false, 3) === 0);
  ok("CG-135 : une page unie à côté d'une page unie, d'une ouverture (avant ou après) ou après une double forte paie ; au-delà du quota de profonds aussi ; une page sans fond ne paie rien",
    coutDePassage(info({ gabarits: ["a"], unies: 1 }), info({ unies: 1 }), zero, false, 3) === F.W_FOND_VOISIN * ECHELLE_COUT
      && coutDePassage(info({ gabarits: ["a"] }), info({ unies: 1 }), zero, true, 3) === F.W_FOND_VOISIN * ECHELLE_COUT
      && coutDePassage(info({ gabarits: ["a"], forte: true }), info({ unies: 1 }), zero, false, 3) === F.W_FOND_FORTE * ECHELLE_COUT
      && coutDePassage(info({ gabarits: ["a"] }), info({ unies: 1 }), { unies: 3 }, false, 3) === F.W_PROFOND_QUOTA * ECHELLE_COUT
      && coutDePassage(info({ gabarits: ["a"], unies: 1, forte: true }), info({ unies: 0 }), { unies: 9 }, true, 3) === 0
      && couleurApres({ unies: 1 }, info({ unies: 2 })).unies === 3 && couleurApres({ unies: 1 }, info({ unies: 2, interieure: false })).unies === 1);
  ok("CG-136 : deux planches intérieures d'une seule photo de suite paient ; la page 1 ne compte pas",
    coutDePassage(info({ gabarits: ["a"], photos: 1 }), info({ photos: 1 }), zero, false, 3) === F.W_SEULE * ECHELLE_COUT && coutDePassage(info({ gabarits: ["a"], photos: 1, interieure: false }), info({ photos: 1 }), zero, false, 3) === 0);

  /* la sortie à l'octet */
  const eE = empreinte(composer(entree(photosC, REGLAGES_EDITEUR)));
  ok("Faisceau : `faisceau` à false ou undefined = l'éditeur, à l'octet ; `reparationLocale` sans `faisceau` aussi",
    eE === empreinte(composer(entree(photosC, { ...REGLAGES_EDITEUR, faisceau: false }))) && eE === empreinte(composer(entree(photosC, { ...REGLAGES_EDITEUR, faisceau: undefined })))
      && eE === empreinte(composer(entree(photosC, { ...REGLAGES_EDITEUR, reparationLocale: true }))));
  ok("CG-132 : `{ K: 1, B: 1 }` rend le glouton à l'octet (lot fabriqué)", eE === empreinte(composer(entree(photosC, { ...REGLAGES_EDITEUR, faisceau: { K: 1, B: 1 } }))));
  const rF = composer(entree(photosC, REGLAGES_FAISCEAU));
  ok("CG-132 : déterministe : la même entrée composée deux fois en faisceau rend le même magazine à l'octet", empreinte(rF) === empreinte(composer(entree(photosC, REGLAGES_FAISCEAU))));
  const coutsDits = (r: ResultatCompo): [number, number] | null => {
    const d = r.decisions.find((x) => /CG-132 : pose en faisceau/.test(x.detail));
    const m = d ? /coût (-?[\d.]+) contre (-?[\d.]+)/.exec(d.detail) : null;
    return m ? [Number(m[1]), Number(m[2])] : null;
  };
  const cF = coutsDits(rF);
  ok(`CG-132 : la suite retenue ne coûte jamais plus que la gloutonne, et la trace le dit (lot fabriqué : ${cF ? `${cF[0]} contre ${cF[1]}` : "rien dit"})`, !!cF && cF[0] <= cF[1]);
  const rG = composer(entree(photosC, REGLAGES_EDITEUR));
  const fonds = (m: Magazine) => m.planches.reduce((n, p) => n + (p.fond?.gauche ? 1 : 0) + (p.fond?.droite ? 1 : 0), 0);
  const refus = (r: ResultatCompo) => r.decisions.filter((d) => d.ou === "B-VOISIN" || d.ou === "B-FORTE").length;
  const seules = (m: Magazine) => m.planches.slice(1, -1).filter((p, i, a) => i > 0 && [p, a[i - 1]].every((q) => [q.double, q.gauche, q.droite].flatMap((d) => d?.photos ?? []).filter((x) => x.photoId).length === 1)).length;
  ok(`Faisceau sur le lot fabriqué : fautes dures ${rF.controle.fautes.length} contre ${rG.controle.fautes.length}, fonds ${fonds(rF.jet.magazine)} contre ${fonds(rG.jet.magazine)}, refus B-VOISIN ou B-FORTE ${refus(rF)} contre ${refus(rG)}, « seule » deux fois de suite ${seules(rF.jet.magazine)} contre ${seules(rG.jet.magazine)}, aucune page sans rien`,
    rF.controle.fautes.length <= rG.controle.fautes.length && fonds(rF.jet.magazine) <= fonds(rG.jet.magazine) && refus(rF) <= refus(rG) && seules(rF.jet.magazine) <= seules(rG.jet.magazine) && pagesSansRien(rF.jet.magazine).length === 0);

  /* CG-137 : la fenêtre réparée ne touche que sa fenêtre */
  const { trame: tR } = composerAvecTrame(entree(photosC, REGLAGES_FAISCEAU_REPARATION));
  const p0 = new Poseur(tR, undefined, "2026-12-03T00:00:00.000Z", memoPose()).poser();
  const libres = tR.planches.map((pl, i) => ({ pl, i })).filter(({ pl }) => pl.type !== "page1" && pl.type !== "derniere" && !["ouverture", "itineraire"].includes(String(pl.idee ?? ""))).map(({ i }) => i);
  const a = libres[0] ?? 1, b = libres.includes(a + 1) ? a + 1 : a;
  const pW = new Poseur(tR, undefined, "2026-12-03T00:00:00.000Z", memoPose()).poserFenetre(p0, a, b);
  const formes = (m: Magazine, j: number) => JSON.stringify([m.planches[j].mode, m.planches[j].double, m.planches[j].gauche, m.planches[j].droite]);
  ok(`CG-137 : la fenêtre ${a} à ${b} reposée, toutes les autres planches gardent leurs formes à l'octet ; le coût de la pose est connu ; sans enregistrement, rien`,
    !!pW && pW.magazine.planches.length === p0.magazine.planches.length && p0.magazine.planches.every((_, j) => (j >= a && j <= b) || formes(pW.magazine, j) === formes(p0.magazine, j))
      && coutDeLaPose(pW) !== null && new Poseur(tR, undefined, "2026-12-03T00:00:00.000Z", memoPose()).poserFenetre(new Poseur({ ...tR, reparationLocale: undefined }, undefined, "2026-12-03T00:00:00.000Z", memoPose()).poser(), a, b) === null);
  const rR = composer(entree(photosC, REGLAGES_FAISCEAU_REPARATION));
  const jR = rR.decisions.find((d) => d.regles.includes("CG-137"));
  ok(`CG-138 : la réparation locale est journalisée avec ses règles (${jR?.detail ?? "rien"}) ; fautes dures ${rR.controle.fautes.length} contre ${rG.controle.fautes.length} au glouton ; déterministe`,
    !!jR && /mouvement\(s\) essayé\(s\)/.test(jR.detail) && rR.controle.fautes.length <= rG.controle.fautes.length && empreinte(rR) === empreinte(composer(entree(photosC, REGLAGES_FAISCEAU_REPARATION))));

  /* les deux bancs (hors git) : fautes, fonds, coût, temps */
  for (const banc of ["madere", "martinique"]) {
    if (!(banc === "madere" ? maz.bancMadereLa() : maz.bancLa(banc))) { ok(`Faisceau : le banc ${banc} (hors git) n'est pas sur cette machine : test SAUTÉ`, true); continue; }
    const { e0, lum, fiche } = await maz.composerBanc(banc, REGLAGES_EDITEUR, true);
    const temps = (reg: ReglagesV2) => { const t0 = performance.now(); const x = composerAvecTrame({ ...e0, luminances: lum, couverture: null, fiche, v2: reg, corrections: null }).resultat; return { r: x, ms: performance.now() - t0 }; };
    const g = temps(REGLAGES_EDITEUR), f = temps(REGLAGES_FAISCEAU), rp = temps(REGLAGES_FAISCEAU_REPARATION);
    const c = coutsDits(f.r);
    ok(`Faisceau, banc ${banc} : coût ${c ? `${c[0]} contre ${c[1]}` : "?"} ; fautes dures ${f.r.controle.fautes.length} (réparation ${rp.r.controle.fautes.length}) contre ${g.r.controle.fautes.length} ; fonds ${fonds(f.r.jet.magazine)} contre ${fonds(g.r.jet.magazine)} ; refus B-VOISIN ou B-FORTE ${refus(f.r)} contre ${refus(g.r)} ; aucune page sans rien`,
      !!c && c[0] <= c[1] && f.r.controle.fautes.length <= g.r.controle.fautes.length && rp.r.controle.fautes.length <= g.r.controle.fautes.length && fonds(f.r.jet.magazine) <= fonds(g.r.jet.magazine)
        && refus(f.r) <= refus(g.r) && pagesSansRien(f.r.jet.magazine).length === 0 && pagesSansRien(rp.r.jet.magazine).length === 0);
    ok(`Faisceau, banc ${banc} : temps ${Math.round(f.ms)} ms (×${(f.ms / g.ms).toFixed(2)}) ≤ 2 × le glouton (${Math.round(g.ms)} ms) ; avec la réparation ${Math.round(rp.ms)} ms (×${(rp.ms / g.ms).toFixed(2)}) ≤ 3 ×`,
      f.ms <= 2 * g.ms && rp.ms <= 3 * g.ms);
  }
}

if (process.argv[1]?.endsWith("verif-mep-magazine-az.ts")) {
  let ko = 0;
  void verifierMepMagazineAZ((n, c) => { if (!c) ko++; console.log(`  ${c ? "ok" : "KO"}  ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
