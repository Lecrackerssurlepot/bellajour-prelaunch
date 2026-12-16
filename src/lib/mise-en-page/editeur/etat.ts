/**
 * L'état d'écran et LE réducteur : `appliquer(etat, geste) -> etat`, immuable.
 *
 * Un geste inconnu ou invalide rend l'état reçu (même référence). Les gestes qui changent le magazine passent
 * tous par `executer` puis `adopter` : une entrée d'historique, le futur vidé, la sauvegarde « en attente ».
 * Ajouter un geste d'écran = une entrée dans la table `GESTES` ; un geste qui change le magazine = un `case`
 * dans `planifier` (plans.ts) et son nom dans `MODIFIANTS`.
 * C22 : à l'ouverture (`creerEtat`, `prendreSaVersion`), les couvertures proposées sont celles qu'on LIT (`avecPropositionsLues`) :
 * une proposition qui ne se relit pas est écartée, jamais le magazine.
 */

import { deplacer as deplacerRecadrage, zoomer as zoomerRecadrage } from "../recadrage";
import { avecPropositionsLues, contenuValide } from "../sauvegarde";
import { avecDerniere, coteSeul, type Magazine } from "../magazine";
import { ID_COUVERTURE } from "../couverture";
import { motSansTexte } from "./texteAjoute";
import { depuisBibliotheque, planDepot, planifier } from "./plans";
import { hesitationDe, hesitationsOuvertes } from "./hesitation";
import { LECTURE_VIDE } from "./mesures";
import { leconValide, leconsDeLaPose, leconsDuPreTri, leconsDuTri } from "./lecons";
import { TAGS } from "./tags";
import { recadrerCadre, ecrireTexteCadre, refPour } from "./operations";
import { colorerTexte } from "./couleurs";
import { appliquerPremierJet } from "./premierJet";
import { nomComparable } from "./premierJet";
import { REGLE_IA, TAGS_IA, lieuSur, pilesAvecIA, propositionRafale, rafaleDe, relierLectureIA, type LectureIA } from "./lectureIA";
import { marqueDe } from "./tri";
import { clesCriteres, criteres, selectionOrdonnee, visibles, visible } from "./bibliotheque";
import {
  FILTRES_DEFAUT, HISTORIQUE_MAX, affectation, aPhoto, borner, dimsDeRef, egal, indexPlanche, neutre, pluriel, texteDe,
} from "./outils";
import type { Catalogue,
  CibleDepot, EtatEditeur, EtatSauvegarde, Filtres, Geste, GesteCompose, GesteEcran, GesteModifiant, GestePrimitif, OptionsEtat,
  PhotoMaq, RefCadre, Issue,
} from "./types";

/* ─────────────────────────── Création ─────────────────────────── */

export const numeroDe = (id: string): number => { const k = /^pl-(\d+)$/.exec(id); return k ? Number(k[1]) : 0; };
/** Au-delà, les plus anciennes leçons non envoyées partent : la mémoire ne doit jamais alourdir l'écran. */
const LECONS_MAX = 500;

const numeroMax = (m: Magazine): number => m.planches.reduce((a, p) => Math.max(a, numeroDe(p.id)), 0);

export function creerEtat(o: OptionsEtat): EtatEditeur {
  /* lot E : un magazine d'avant reçoit sa dernière page (planche vide) ; un magazine qui l'a déjà revient tel quel (même objet) */
  const magazine = avecPropositionsLues(avecDerniere(o.magazine));
  const cat: ReadonlyMap<string, PhotoMaq> = o.catalogue instanceof Map ? o.catalogue : new Map((o.catalogue as readonly PhotoMaq[] ?? []).map((p) => [p.id, p]));
  const courante = o.plancheCourante && (o.plancheCourante === ID_COUVERTURE || indexPlanche(magazine, o.plancheCourante) >= 0) ? o.plancheCourante : magazine.planches[0].id;
  return {
    magazine,
    catalogue: cat,
    plancheCourante: courante,
    selection: { ids: [], ancre: null },
    cadreActif: null,
    cadresSel: [],
    echangeArme: null,
    recadrage: null,
    texte: null,
    filtres: { ...FILTRES_DEFAUT, ...(o.filtres ?? {}) },
    panneau: { ouvert: true, largeur: 320 },
    glisser: null,
    confirmation: null,
    message: null,
    historique: { passe: [], futur: [] },
    sauvegarde: { etat: "enregistre", version: o.version || 1, le: magazine.modifieLe },
    projet: o.projet ?? null,
    premiereId: magazine.planches[0].id,
    prochainNumero: numeroMax(magazine) + 1,
    halo: null,
    eclair: null,
    derniere: null,
    copieLocale: null,
    familleGabarits: "tous",
    lecture: LECTURE_VIDE,
    pilesOuvertes: [],
    lecons: [],
    pretri: {},
    lectureIA: null,
    lectureMesuree: LECTURE_VIDE,
  };
}

/** Les photos que leur fiche dit ratées (« fort »), dans l'ordre du catalogue. « Léger » reste un fait, jamais un rejet. */
function flouesDesFiches(f: NonNullable<LectureIA["fiches"]>, cat: Catalogue): string[] {
  const fortes = new Set(Object.entries(f.photos).filter(([, p]) => p.flou === "fort").map(([n]) => nomComparable(n)));
  return fortes.size ? [...cat.values()].filter((p) => fortes.has(nomComparable(p.nom))).map((p) => p.id) : [];
}

/**
 * Lot F (14/11) : la lecture IA, reliée au catalogue par les noms de fichier ; ses rafales entrent dans les piles (R145, la
 * lecture mesurée est gardée à part dans `lectureMesuree`) ; son lieu SÛR rejoint chaque photo (R147, `PhotoMaq.lieuIA`). Rien
 * ne touche au magazine. Rejoué quand la lecture mesurée arrive et quand le catalogue s'agrandit.
 */
function avecLectureIA(e: EtatEditeur, source: LectureIA | null): EtatEditeur {
  const reliee = source ? relierLectureIA(source, e.catalogue) : null;
  const voulu = (id: string): string | null => (reliee ? lieuSur(reliee.photos.get(id)) : null);
  let cat = e.catalogue;
  if ([...cat].some(([id, p]) => (p.lieuIA ?? null) !== voulu(id))) {
    const m = new Map(cat);
    for (const [id, p] of cat) {
      const v = voulu(id);
      if ((p.lieuIA ?? null) === v) continue;
      if (v) m.set(id, { ...p, lieuIA: v });
      else { const { lieuIA: _sans, ...reste } = p; void _sans; m.set(id, reste); }
    }
    cat = m;
  }
  /* 16/12 (D40) : lue photo par photo, la photo dit elle-même si elle est floue, et les reprises viennent des images comparées ; l'empreinte
     ne garde que ce qu'elle sait faire, les copies d'un même fichier (doublons) */
  const lm = reliee?.source.fiches ? { ...e.lectureMesuree, piles: e.lectureMesuree.piles.filter((p) => p.raison === "doublon"), floues: flouesDesFiches(reliee.source.fiches, e.catalogue) } : e.lectureMesuree;
  const piles = pilesAvecIA(lm.piles, reliee);
  const lecture = piles === lm.piles ? lm : { ...lm, piles };
  const tetes = new Set(lecture.piles.map((p) => p.tete));
  return { ...e, catalogue: cat, lectureIA: reliee, lecture, pilesOuvertes: e.pilesOuvertes.filter((t) => tetes.has(t)) };
}

export const lectureSeule = (e: EtatEditeur): boolean => e.sauvegarde.etat === "conflit" || e.sauvegarde.etat === "lecture_seule";

const enAttente = (s: EtatSauvegarde): EtatSauvegarde => ({ etat: "en_attente", version: s.version });

/* ─────────────────────────── Historique et séances ─────────────────────────── */

/** L'unique porte d'entrée du magazine : une entrée d'historique, futur vidé, sauvegarde en attente. */
function adopter(e: EtatEditeur, libelle: string, plancheId: string, magazine: Magazine, sansLecons = false): EtatEditeur {
  if (magazine === e.magazine) return e;
  /* lot 2 (G1) : un geste contraire à la lecture devient une leçon, sans rien demander. Lot E : pas le chargement d'un premier jet (ce n'est pas un geste de l'atelier) */
  const neuves = sansLecons ? [] : [...leconsDuTri(e.magazine, magazine, e.lecture, e.catalogue), ...leconsDeLaPose(e.magazine, magazine, e.lecture, e.catalogue), ...leconsDuPreTri(e.magazine, magazine, e.pretri)];
  if (neuves.length) e = { ...e, lecons: [...e.lecons, ...neuves].slice(-LECONS_MAX) };
  const passe = [...e.historique.passe, { libelle, avant: e.magazine, apres: magazine, plancheId }].slice(-HISTORIQUE_MAX);
  return { ...e, magazine, historique: { passe, futur: [] }, sauvegarde: enAttente(e.sauvegarde), eclair: plancheId };
}

/** Une séance (recadrage, texte) touche le magazine sans historique ; la fermeture pousse une entrée. */
function enSeance(e: EtatEditeur, magazine: Magazine): EtatEditeur {
  if (magazine === e.magazine) return e;
  return { ...e, magazine, sauvegarde: enAttente(e.sauvegarde) };
}

function pousserSeance(e: EtatEditeur, libelle: string, plancheId: string, avant: Magazine): EtatEditeur {
  if (e.magazine === avant || egal(e.magazine, avant)) return e.magazine === avant ? e : { ...e, magazine: avant };
  const passe = [...e.historique.passe, { libelle, avant, apres: e.magazine, plancheId }].slice(-HISTORIQUE_MAX);
  return { ...e, historique: { passe, futur: [] } };
}

function fermerSeances(e: EtatEditeur): EtatEditeur {
  let x = e;
  if (x.recadrage) { const { ref, avant } = x.recadrage; x = pousserSeance({ ...x, recadrage: null }, "Recadrer", ref.plancheId, avant); }
  if (x.texte) { const { ref, avant } = x.texte; x = pousserSeance({ ...x, texte: null }, "Modifier un texte", ref.plancheId, avant); }
  return x;
}

/** La planche à montrer : `id` si elle existe (la couverture existe toujours, lot B), sinon la plus proche de sa place dans `autre`. */
function plancheProche(m: Magazine, id: string, autre: Magazine | null): string {
  if (id === ID_COUVERTURE || indexPlanche(m, id) >= 0) return id;
  const k = autre ? indexPlanche(autre, id) : -1;
  return m.planches[k < 0 ? 0 : Math.min(k, m.planches.length - 1)].id;
}

/** Après tout geste : planche courante existante, cadres valides, sélection ⊆ catalogue sans doublon (I31).
 *  Un filtre ne vide plus la sélection : les photos masquées restent sélectionnées. */
function synchroniser(e: EtatEditeur): EtatEditeur {
  let x = e;
  if (x.plancheCourante !== ID_COUVERTURE && indexPlanche(x.magazine, x.plancheCourante) < 0) x = { ...x, plancheCourante: x.magazine.planches[0].id };
  if (x.cadreActif && !aPhoto(x.magazine, x.cadreActif)) x = { ...x, cadreActif: null };
  if (x.cadresSel.length) {
    const ok = x.cadresSel.filter((r) => aPhoto(x.magazine, r));
    if (ok.length !== x.cadresSel.length) x = { ...x, cadresSel: ok };
  }
  if (x.echangeArme && !aPhoto(x.magazine, x.echangeArme)) x = { ...x, echangeArme: null };
  if (x.recadrage && !aPhoto(x.magazine, x.recadrage.ref)) x = fermerSeances(x);
  if (x.texte && !texteDe(x.magazine, x.texte.ref)) x = fermerSeances(x);
  if (x.selection.ids.length) {
    const cat = x.catalogue;
    const ids = [...new Set(x.selection.ids)].filter((id) => cat.has(id));
    if (ids.length !== x.selection.ids.length) x = { ...x, selection: { ids, ancre: x.selection.ancre && ids.includes(x.selection.ancre) ? x.selection.ancre : null } };
  }
  return x;
}

/* ─────────────────────────── Traduction des gestes composés ─────────────────────────── */

const RIEN: GesteEcran = { type: "rien" };

type Touche = Extract<GesteCompose, { type: "touche" }>;

/** Pour R : la séance de recadrage, puis la page survolée (g.survol), puis le cadre actif,
 *  sinon la planche courante (double, gauche, droite). Un survol périmé (autre planche,
 *  côté qui n'existe plus dans ce mode) est ignoré. */
function cibleR(e: EtatEditeur, g: Touche): { plancheId: string; cible: RefCadre["cible"] } | null {
  if (e.recadrage && e.recadrage.ref) return { plancheId: e.recadrage.ref.plancheId, cible: e.recadrage.ref.cible };
  /* lot B : sur la couverture, R parcourt les gabarits de couverture */
  if (e.plancheCourante === ID_COUVERTURE) return { plancheId: ID_COUVERTURE, cible: "double" };
  const i = indexPlanche(e.magazine, e.plancheCourante);
  const p = e.magazine.planches[i];
  const s = g.survol;
  if (p && s && s.plancheId === p.id) {
    const okDouble = p.mode === "double" && s.cible === "double";
    const seul = coteSeul(e.magazine, i);
    const okPage = p.mode !== "double" && (seul ? s.cible === seul : s.cible === "droite" || s.cible === "gauche");
    if (okDouble || okPage) return { plancheId: p.id, cible: s.cible };
  }
  if (e.cadreActif) return { plancheId: e.cadreActif.plancheId, cible: e.cadreActif.cible };
  if (!p) return null;
  if (p.mode === "double") return { plancheId: p.id, cible: "double" };
  const seul = coteSeul(e.magazine, i);
  if (seul) return p[seul] ? { plancheId: p.id, cible: seul } : null;
  if (p.gauche) return { plancheId: p.id, cible: "gauche" };
  if (p.droite) return { plancheId: p.id, cible: "droite" };
  return null;
}

function primitifTouche(e: EtatEditeur, g: Touche): GestePrimitif {
  if (e.texte) return RIEN;
  const k = typeof g.cle === "string" ? g.cle : "";
  const bas = k.toLowerCase();
  if ((g.meta || g.ctrl) && bas === "z") return { type: g.shift ? "retablir" : "annuler" };
  /* lot 4 : l'ordre des calques, ⌘] ⌘[ comme Canva, Figma et InDesign ; ⌘↑ ⌘↓ pour les claviers où les crochets sont loin */
  if ((g.meta || g.ctrl) && e.cadreActif && (k === "]" || k === "[" || k === "ArrowUp" || k === "ArrowDown")) {
    const haut = k === "]" || k === "ArrowUp";
    return { type: "calque", ref: e.cadreActif, sens: g.alt ? (haut ? "devant" : "derriere") : (haut ? "avancer" : "reculer") };
  }
  if (g.meta || g.ctrl) return RIEN;
  if (e.confirmation && k === "Escape") return { type: "annulerConfirmation" };
  if (e.recadrage && (k === "Escape" || k === "Enter")) return { type: "fermerRecadrage" };
  switch (bas) {
    case "escape":
      if (e.glisser) return { type: "abandonnerGlisser" };
      if (e.echangeArme) return { type: "desarmerEchange" };
      if (e.selection.ids.length) return { type: "viderSelection" };
      return { type: "activerCadre", ref: null };
    case "m": return indexPlanche(e.magazine, e.plancheCourante) > 0 ? { type: "miroir", plancheId: e.plancheCourante } : RIEN;
    case "arrowleft": case "arrowright": {
      const s = bas === "arrowleft" ? -1 : 1;
      if (g.alt && e.cadreActif) {
        const r = e.cadreActif;
        return { type: "reordonner", plancheId: r.plancheId, cible: r.cible, de: r.index, vers: r.index + s };
      }
      return { type: "naviguer", sens: s };
    }
    case "backspace": case "delete":
      if (e.cadresSel.length > 1) return { type: "retirerCadres", refs: e.cadresSel };
      return e.cadreActif ? { type: "retirer", ref: e.cadreActif } : RIEN;
    case "r": { const c = cibleR(e, g); return c ? { type: "autreGabarit", ...c, sens: g.shift ? -1 : 1 } : RIEN; }
    /* T-208 (R178) : V parcourt les variantes du type posé (même disposition, une taille ou une orientation) ; la couverture n'a pas de types */
    case "v": { const c = cibleR(e, g); return c && c.plancheId !== ID_COUVERTURE ? { type: "autreGabarit", ...c, sens: g.shift ? -1 : 1, variante: true } : RIEN; }
    case "x": return e.cadreActif ? { type: "armerEchange", ref: e.cadreActif } : RIEN;
    case "enter": return e.cadreActif ? { type: "ouvrirRecadrage", ref: e.cadreActif } : RIEN;
    case "p": return { type: "panneau", basculer: true };
    case "t": {
      /* T (lot 3) : le cadre actif s'il hésite, sinon la seule hésitation ouverte de la double affichée */
      const ici = e.cadreActif && hesitationDe(e.magazine, e.cadreActif)?.ouverte ? [e.cadreActif] : hesitationsOuvertes(e.magazine, e.plancheCourante);
      return ici.length === 1 ? { type: "hesiter", ref: ici[0], action: "intervertir" } : RIEN;
    }
    default: return RIEN;
  }
}

/** Un geste composé (poser, clic, lâcher, touche) devient un geste primitif. */
export function primitif(e: EtatEditeur, g: Geste): GestePrimitif {
  switch (g.type) {
    case "poser": case "ajouter":
      return { type: "deposer", source: { type: "bibliotheque", ids: Array.isArray(g.ids) ? g.ids : selectionOrdonnee(e) }, cible: g.cible, confirme: g.confirme };
    case "cliquerCible": {
      const c = g.cible;
      if (!c) return RIEN;
      if (e.selection.ids.length) return { type: "deposer", source: { type: "bibliotheque", ids: selectionOrdonnee(e) }, cible: c };
      if (c.type === "cadre" && e.echangeArme) return { type: "echanger", a: e.echangeArme, b: c.ref, desarmer: true };
      if (c.type === "cadre") return { type: "activerCadre", ref: c.ref };
      return { type: "activerCadre", ref: null };
    }
    case "lacher":
      return e.glisser && e.glisser.survol ? { type: "deposer", source: e.glisser.source, cible: e.glisser.survol, depuisGlisser: true } : { type: "abandonnerGlisser" };
    /* lot G : la couleur du texte qu'on écrit se pose DANS la séance (une seule entrée « Modifier un texte » à la fermeture) */
    case "colorerTexte":
      return e.texte && g.ref && e.texte.ref.plancheId === g.ref.plancheId && e.texte.ref.cible === g.ref.cible && e.texte.ref.index === g.ref.index
        ? { type: "teinterTexte", couleur: g.couleur } : g;
    case "touche": return primitifTouche(e, g);
    default: return g;
  }
}

const SEANCE: ReadonlySet<string> = new Set(["deplacerImage", "zoomerImage", "recadrer", "recentrer", "fermerRecadrage", "taper", "fermerTexte", "teinterTexte"]);
export const SANS_FERMETURE: ReadonlySet<string> = new Set(["rien", "survoler", "annuler", "retablir", "fermerMessage", "annoncer",
  "sauvegardeEnvoi", "sauvegardeOk", "sauvegardeHorsLigne", "sauvegardeErreur", "sauvegardeMigrationAbsente", "sauvegardeConflit", "ajouterAuCatalogue", "poserLectureIA"]);
export const MODIFIANTS: ReadonlySet<string> = new Set(["deposer", "retirer", "remplacer", "echanger", "deplacerPhoto", "reordonner", "choisirGabarit",
  "autreGabarit", "reglerGabarit", "fusionner", "separer", "insererDouble", "deplacerPlanche", "supprimerPlanche", "vider", "ajouterSurPlanche", "creerDoubles", "marquer", "reglerTri", "etiqueter", "hesiter",
  "miroir", "placerCadre", "ajusterCadre", "calque", "retirerCadres", "styler", "pagesCouverture", "dosCouverture", "chargerPremierJet", "accepterRafale",
  /* C22 : les couvertures proposées */
  "choisirCouvertureProposee", "retirerCouvertureProposee", "proposerCouvertures",
  /* lot G : les couleurs libres */
  "colorerFond", "colorerTexte", "colorerTextes", "motifFond", "couperFond", "borderFond", "retirerFond",
  /* T-212 : un texte ajouté proprement */
  "ajouterTexte",
  /* habillage (01/12 soir) */
  "habillerPhotos", "reglerImage", "doublerPhoto", "contourTexte", "formerTexte", "reglerRegle",
  /* détourage (01/12 nuit) */
  "detourer", "bordDetourage", "texteDerriere"]);

export const estModifiant = (g: GestePrimitif): g is GesteModifiant => MODIFIANTS.has(g.type);

/** Le geste primitif, après fermeture des séances : ce que le réducteur exécute réellement. */
export function preparer(etat: EtatEditeur, geste: Geste): { e: EtatEditeur; g: GestePrimitif } {
  const g = primitif(etat, geste);
  const e = SEANCE.has(g.type) || SANS_FERMETURE.has(g.type) || (geste.type === "touche" && etat.texte) ? etat : fermerSeances(etat);
  return { e, g };
}

/* ─────────────────────────── L'exécution d'un plan ─────────────────────────── */

function executer(e: EtatEditeur, g: GesteModifiant): EtatEditeur {
  if (lectureSeule(e)) return e;
  const plan = planifier(e, g);
  if (!plan) return e;
  const is = plan.issue;
  let x: EtatEditeur = { ...e, glisser: null, confirmation: null, derniere: { refus: is.refus, restees: is.restees, dejaLa: is.dejaLa, textesPerdus: is.textesPerdus, libelle: plan.libelle } };
  if (is.refus === "pleine" && plan.op === "ajouterSurPlanche") return { ...x, message: { texte: "Double pleine · N pour une nouvelle" } };
  /* T-212 : rien de posé, l'écran dit pourquoi en deux mots */
  if (is.refus && plan.op === "ajouterTexte" && g.type === "ajouterTexte") return { ...x, message: { texte: motSansTexte(e.magazine, g.plancheId, g.cible) } };
  if (is.refus) return x;
  const signalees = is.posees.filter((id) => { const ph = e.catalogue.get(id); return ph && ph.signalee; });
  if (signalees.length && !g.confirme) {
    const total = plan.op === "remplacer" ? 1 : (plan.args.ids ?? []).length || is.posees.length;
    return { ...x, magazine: e.magazine, confirmation: { type: "signalee", nb: signalees.length, total, geste: { ...g, confirme: true } } };
  }
  const avant = x.magazine;
  /* lot F (R148) : accepter une rafale de la lecture IA laisse ses propositions ; renverser l'une d'elles ensuite est une leçon « IA » */
  if (g.type === "accepterRafale") {
    const r = rafaleDe(e.lectureIA, g.tete);
    if (r) {
      const p = propositionRafale(r, (id) => marqueDe(e.magazine, id));
      const raison = r.pourquoi.length > 150 ? `${r.pourquoi.slice(0, 149).trimEnd()}…` : r.pourquoi;
      const props = Object.fromEntries([...p.garder.map((id) => [id, { marque: "choisie" as const, raison, regle: REGLE_IA }]), ...p.ecarter.map((id) => [id, { marque: "ecartee" as const, raison, regle: REGLE_IA }])]);
      x = { ...x, pretri: { ...x.pretri, ...props } };
    }
  }
  /* lot E : le premier jet remplace les planches : le tri et les raisons qu'il porte, la première planche et le compteur suivent */
  if (g.type === "chargerPremierJet") {
    const r = appliquerPremierJet(g.jet, e.magazine, e.catalogue);
    x = adopter({ ...x, pretri: { ...x.pretri, ...r.propositions } }, plan.libelle, plan.plancheId, is.magazine, true);
    x = {
      ...x, plancheCourante: plan.plancheId, premiereId: x.magazine.planches[0].id, prochainNumero: Math.max(x.prochainNumero, numeroMax(x.magazine) + 1),
      cadreActif: null, cadresSel: [], echangeArme: null, eclair: null, halo: null,
      message: { texte: r.manquantes.length ? `Premier jet chargé · ${pluriel(r.manquantes.length, "photo introuvable", "photos introuvables")}` : "Premier jet chargé", action: { libelle: "Annuler" } },
    };
    return x;
  }
  x = adopter(x, plan.libelle, plan.plancheId, is.magazine);
  if ((plan.op === "insererDouble" || plan.op === "creerDoubles") && is.nouvellePlanche) {
    x = { ...x, plancheCourante: is.nouvellePlanche, prochainNumero: Math.max(x.prochainNumero, numeroMax(x.magazine) + 1) };
  } else {
    x = { ...x, plancheCourante: plancheProche(x.magazine, x.plancheCourante, avant) };
  }
  if (depuisBibliotheque(g)) {
    /* les posées sortent de la sélection ; les restées à côté y sont (ou y entrent) */
    const posees = new Set(is.posees);
    const ids = [...new Set([...e.selection.ids.filter((id) => !posees.has(id)), ...is.restees])];
    x = { ...x, selection: { ids, ancre: e.selection.ancre && ids.includes(e.selection.ancre) ? e.selection.ancre : ids[0] ?? null } };
  }
  if (g.type === "echanger" && g.desarmer) x = { ...x, echangeArme: null };
  /* lot 4 : le cadre suit sa nouvelle place (calques) ; une sélection de cadres ne survit pas à un changement */
  if (is.actif) x = { ...x, cadreActif: is.actif };
  x = { ...x, cadresSel: x.cadreActif && plan.op !== "retirerCadres" && plan.op !== "deplacerCadres" ? [x.cadreActif] : [] };
  if (plan.op === "retirerCadres" || plan.op === "deplacerCadres") x = { ...x, cadreActif: null };
  x = { ...x, message: null, halo: null };
  /* le tri ne touche aucune planche : pas d'éclair */
  if (plan.op === "marquer" || plan.op === "reglerTri" || plan.op === "etiqueter" || plan.op === "styler") x = { ...x, eclair: null };
  if (plan.op === "marquer" || plan.op === "etiqueter" || plan.op === "hesiter") x = { ...x, message: { texte: plan.libelle, action: { libelle: "Annuler" } } };
  if (is.textesPerdus > 0) {
    x = { ...x, message: { texte: `${pluriel(is.textesPerdus, "texte retiré", "textes retirés")}`, action: { libelle: "Annuler" } } };
  } else if (is.restees.length > 0) {
    x = { ...x, message: { texte: `${pluriel(is.restees.length, "photo restée", "photos restées")} à côté` } };
  } else if (plan.op === "retirer" && is.retiree) {
    if (visible(x, is.retiree)) x = { ...x, halo: is.retiree };
    else if (x.catalogue.has(is.retiree)) x = { ...x, message: { texte: "Retirée · masquée par les filtres", action: { libelle: "Voir", id: is.retiree } } };
  }
  return x;
}

/* ─────────────────────────── Les gestes, un par un ─────────────────────────── */

/** Une entrée qui ne touche ni les planches ni la couverture, ni ses propositions (C22) (le tri) laisse la double affichée. */
const seulTri = (en: { avant: Magazine; apres: Magazine }): boolean =>
  en.avant.planches === en.apres.planches && en.avant.couverture === en.apres.couverture && en.avant.couverturesProposees === en.apres.couverturesProposees;

function annulerEtat(e: EtatEditeur): EtatEditeur {
  if (e.texte || lectureSeule(e)) return e;
  const x = fermerSeances(e);
  const passe = x.historique.passe;
  if (!passe.length) return x;
  const en = passe[passe.length - 1];
  return {
    ...x, magazine: en.avant, historique: { passe: passe.slice(0, -1), futur: [...x.historique.futur, en] },
    /* lot E : le chargement d'un premier jet change l'id de la première planche, et défaire ou refaire le rend */
    premiereId: en.avant.planches[0].id, prochainNumero: Math.max(x.prochainNumero, numeroMax(en.avant) + 1),
    /* une entrée qui ne touche que le tri ne change pas la double affichée */
    ...(seulTri(en) ? { eclair: null } : { plancheCourante: plancheProche(en.avant, en.plancheId, en.apres), eclair: en.plancheId }),
    sauvegarde: enAttente(x.sauvegarde), glisser: null, confirmation: null, message: null,
  };
}
function retablirEtat(e: EtatEditeur): EtatEditeur {
  if (e.texte || lectureSeule(e)) return e;
  const x = fermerSeances(e);
  const futur = x.historique.futur;
  if (!futur.length) return x;
  const en = futur[futur.length - 1];
  return {
    ...x, magazine: en.apres, historique: { passe: [...x.historique.passe, en], futur: futur.slice(0, -1) },
    premiereId: en.apres.planches[0].id, prochainNumero: Math.max(x.prochainNumero, numeroMax(en.apres) + 1),
    ...(seulTri(en) ? { eclair: null } : { plancheCourante: plancheProche(en.apres, en.plancheId, en.avant), eclair: en.plancheId }),
    sauvegarde: enAttente(x.sauvegarde), glisser: null, confirmation: null, message: null,
  };
}

const UNITE = { l: 1, h: 1 };
const cadreDeRef = (e: EtatEditeur, ref: RefCadre): { l: number; h: number } => dimsDeRef(e.magazine, ref) ?? UNITE;

/** Remet un critère à sa valeur d'origine (tableau vide pour les listes). */
function defautDe<K extends keyof Filtres>(k: K): Filtres[K] {
  const d = FILTRES_DEFAUT[k];
  return (Array.isArray(d) ? [] : d) as Filtres[K];
}
function avecCle<K extends keyof Filtres>(f: Filtres, k: K, v: Filtres[K]): Filtres {
  return { ...f, [k]: v };
}
const choisir = <T extends string>(liste: readonly T[], x: unknown): T | null => liste.find((y) => y === x) ?? null;
const chaines = (x: unknown): string[] | null => (Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : null);

type Geste_<K extends GesteEcran["type"]> = Extract<GesteEcran, { type: K }>;
type Gestes = { [K in GesteEcran["type"]]: (e: EtatEditeur, g: Geste_<K>) => EtatEditeur };

const GESTES: Gestes = {
  rien: (e) => e,
  annuler: annulerEtat,
  retablir: retablirEtat,

  naviguer(e, g) {
    const pl = e.magazine.planches;
    let id: string | null = null;
    /* lot B : la couverture vient avant la planche 1 (index −1) ; ← depuis la planche 1 y mène, → en revient */
    if (typeof g.plancheId === "string" && (g.plancheId === ID_COUVERTURE || indexPlanche(e.magazine, g.plancheId) >= 0)) id = g.plancheId;
    else if (g.sens === 1 || g.sens === -1) {
      const k = borner(indexPlanche(e.magazine, e.plancheCourante) + g.sens, -1, pl.length - 1);
      id = k < 0 ? ID_COUVERTURE : pl[k].id;
    }
    if (!id || id === e.plancheCourante) return e;
    return { ...e, plancheCourante: id, cadreActif: null, cadresSel: [], echangeArme: null };
  },

  filtrer(e, g) {
    const f: Filtres = { ...e.filtres };
    const v: Record<string, unknown> = g.filtres ?? {};
    if (typeof v.recherche === "string") f.recherche = v.recherche;
    const personnes = chaines(v.personnes); if (personnes) f.personnes = personnes;
    const types = chaines(v.types); if (types) f.types = types as Filtres["types"];
    const orientations = chaines(v.orientations); if (orientations) f.orientations = orientations as Filtres["orientations"];
    if (typeof v.coeur === "boolean") f.coeur = v.coeur;
    if (typeof v.montrerSignalees === "boolean") f.montrerSignalees = v.montrerSignalees;
    if (typeof v.masquerUtilisees === "boolean") f.masquerUtilisees = v.masquerUtilisees;
    const statut = choisir(["toutes", "libres", "utilisees", "planche"] as const, v.statut); if (statut) f.statut = statut;
    const tri = choisir(["date", "nom", "personne"] as const, v.tri); if (tri) f.tri = tri;
    const groupe = choisir(["jour", "moment", "lieu", "personne", "type", "ia", "aucun"] as const, v.groupe); if (groupe) f.groupe = groupe;
    const marque = choisir(["toutes", "ecarter", "retenues", "choisies", "a_trier", "reserve", "ecartees"] as const, v.marque); if (marque) f.marque = marque;
    const etiquette = choisir(["", "couverture", "double", "pleine"] as const, v.etiquette); if (etiquette !== null) f.etiquette = etiquette;
    const lecture = choisir(["", ...TAGS, ...TAGS_IA] as const, v.lecture); if (lecture !== null) f.lecture = lecture;
    /* l'étiquette ne filtre qu'au tour ③ : changer de vue la relâche */
    if (marque && marque !== "choisies" && !("etiquette" in v)) f.etiquette = "";
    const taille = choisir(["S", "M", "L"] as const, v.taille); if (taille) f.taille = taille;
    return egal(f, e.filtres) ? e : { ...e, filtres: f };
  },
  retirerFiltre(e, g) {
    if (!(g.cle in FILTRES_DEFAUT)) return e;
    return { ...e, filtres: avecCle(e.filtres, g.cle, defautDe(g.cle)) };
  },
  familleGabarits(e, g) {
    const f = choisir(["tous", "avec", "sans"] as const, g.famille);
    return f && f !== e.familleGabarits ? { ...e, familleGabarits: f } : e;
  },
  leconsEnvoyees(e, g) {
    const n = Number.isInteger(g.n) && g.n > 0 ? g.n : 0;
    return n ? { ...e, lecons: e.lecons.slice(n) } : e;
  },
  ajouterLecon(e, g) {
    return leconValide(g.lecon) ? { ...e, lecons: [...e.lecons, g.lecon].slice(-LECONS_MAX) } : e;
  },
  poserLecture(e, g) {
    const l = g.lecture;
    if (!l || !Array.isArray(l.floues) || !Array.isArray(l.piles)) return e;
    const tetes = new Set(l.piles.map((p) => p.tete));
    /* lot 2 : la zone importante rejoint la photo du catalogue (les opérations pures la lisent pour poser et noter) */
    const zones = l.zones && typeof l.zones === "object" ? l.zones : {};
    let cat = e.catalogue;
    if (Object.keys(zones).length || [...e.catalogue.values()].some((p) => p.zone)) {
      const m = new Map(e.catalogue);
      for (const [id, p] of e.catalogue) {
        const z = zones[id] ?? null;
        if ((p.zone ?? null) !== z) m.set(id, { ...p, zone: z });
      }
      cat = m;
    }
    const x: EtatEditeur = { ...e, catalogue: cat, lecture: { ...l, zones }, lectureMesuree: { ...l, zones }, pilesOuvertes: e.pilesOuvertes.filter((t) => tetes.has(t)) };
    /* lot F : les rafales et les lieux de la lecture IA se reposent sur la nouvelle lecture mesurée */
    return e.lectureIA ? avecLectureIA(x, e.lectureIA.source) : x;
  },
  poserLectureIA(e, g) {
    if (g.lecture === null) return e.lectureIA ? avecLectureIA(e, null) : e;
    const l = g.lecture;
    if (!l || l.format !== "bellajour-lecture-ia" || typeof l.photos !== "object" || !Array.isArray(l.rafales) || !Array.isArray(l.groupes)) return e;
    return avecLectureIA(e, l);
  },
  basculerPile(e, g) {
    if (!e.lecture.piles.some((p) => p.tete === g.tete)) return e;
    const ouverte = e.pilesOuvertes.includes(g.tete);
    return { ...e, pilesOuvertes: ouverte ? e.pilesOuvertes.filter((t) => t !== g.tete) : [...e.pilesOuvertes, g.tete] };
  },
  effacerFiltres(e) {
    const { tri, groupe, taille, masquerUtilisees } = e.filtres;
    return { ...e, filtres: { ...FILTRES_DEFAUT, personnes: [], types: [], orientations: [], tri, groupe, taille, masquerUtilisees } };
  },

  cliquerPhoto(e, g) {
    const vis = visibles(e);
    const s = e.selection;
    /* une photo masquée ne se retire de la sélection que par « ajout » (Cmd+clic, cercle, × de la bande) */
    if (!vis.includes(g.id)) return g.mode === "ajout" && s.ids.includes(g.id) ? { ...e, selection: { ids: s.ids.filter((x) => x !== g.id), ancre: s.ancre === g.id ? null : s.ancre } } : e;
    if (g.mode === "ajout") {
      const ids = s.ids.includes(g.id) ? s.ids.filter((x) => x !== g.id) : [...s.ids, g.id];
      return { ...e, selection: { ids, ancre: g.id } };
    }
    if (g.mode === "plage" && s.ancre && vis.includes(s.ancre)) {
      const a = vis.indexOf(s.ancre), b = vis.indexOf(g.id);
      return { ...e, selection: { ids: vis.slice(Math.min(a, b), Math.max(a, b) + 1), ancre: s.ancre } };
    }
    return { ...e, selection: { ids: [g.id], ancre: g.id } };
  },
  selectionner(e, g) {
    const vis = new Set(visibles(e));
    const ids = [...new Set((g.ids ?? []).filter((id) => vis.has(id)))];
    return { ...e, selection: { ids, ancre: ids[0] ?? null } };
  },
  viderSelection: (e) => (e.selection.ids.length ? { ...e, selection: { ids: [], ancre: null } } : e),

  activerCadre(e, g) {
    const ref = g.ref && aPhoto(e.magazine, g.ref) ? { plancheId: g.ref.plancheId, cible: g.ref.cible, index: g.ref.index } : null;
    return { ...e, cadreActif: ref, cadresSel: ref ? [ref] : [] };
  },
  basculerCadre(e, g) {
    if (!g.ref || !aPhoto(e.magazine, g.ref)) return e;
    const ref = { plancheId: g.ref.plancheId, cible: g.ref.cible, index: g.ref.index };
    const meme = (r: RefCadre) => r.plancheId === ref.plancheId && r.cible === ref.cible && r.index === ref.index;
    /* une sélection de cadres reste sur UNE planche ; le cadre actif en fait partie */
    const base = (e.cadresSel.length ? e.cadresSel : e.cadreActif ? [e.cadreActif] : []).filter((r) => r.plancheId === ref.plancheId);
    if (base.some(meme)) {
      const reste = base.filter((r) => !meme(r));
      return { ...e, cadresSel: reste, cadreActif: reste.length ? reste[reste.length - 1] : null };
    }
    return { ...e, cadresSel: [...base, ref], cadreActif: ref };
  },
  armerEchange(e, g) {
    const ref = g.ref ?? e.cadreActif;
    return ref && aPhoto(e.magazine, ref) ? { ...e, echangeArme: ref, cadreActif: ref } : e;
  },
  desarmerEchange: (e) => (e.echangeArme ? { ...e, echangeArme: null } : e),

  panneau(e, g) {
    const ouvert = g.basculer ? !e.panneau.ouvert : typeof g.ouvert === "boolean" ? g.ouvert : e.panneau.ouvert;
    const largeur = g.largeur !== undefined && Number.isFinite(g.largeur) ? borner(g.largeur, 220, 640) : e.panneau.largeur;
    return { ...e, panneau: { ouvert, largeur } };
  },

  commencerGlisser(e, g) {
    if (lectureSeule(e) || !g.source) return e;
    return { ...e, glisser: { source: g.source, survol: null, depuis: null, apercu: null }, cadreActif: null, cadresSel: [] };
  },
  survoler(e, g) {
    if (!e.glisser) return e;
    const cible: CibleDepot | null = g.cible || null;
    const apercu = cible ? planDepot(e, e.glisser.source, cible).issue : null;
    return { ...e, glisser: { ...e.glisser, survol: cible, depuis: g.depuis !== undefined && Number.isFinite(g.depuis) ? g.depuis : null, apercu } };
  },
  abandonnerGlisser: (e) => (e.glisser ? { ...e, glisser: null } : e),

  ouvrirRecadrage(e, g) {
    if (lectureSeule(e) || !aPhoto(e.magazine, g.ref)) return e;
    return { ...e, recadrage: { ref: { plancheId: g.ref.plancheId, cible: g.ref.cible, index: g.ref.index }, avant: e.magazine }, cadreActif: g.ref };
  },
  recadrer(e, g) {
    if (!e.recadrage) return e;
    return enSeance(e, recadrerCadre(e.magazine, e.recadrage.ref, g.recadrage, e.catalogue));
  },
  deplacerImage(e, g) {
    if (!e.recadrage) return e;
    const ref = e.recadrage.ref;
    const a = affectation(e.magazine, ref);
    if (!a) return e;
    const r = deplacerRecadrage(a.recadrage, g.ddx, g.ddy, refPour(e.catalogue, a.photoId), cadreDeRef(e, ref));
    return enSeance(e, recadrerCadre(e.magazine, ref, r, e.catalogue));
  },
  zoomerImage(e, g) {
    if (!e.recadrage) return e;
    const ref = e.recadrage.ref;
    const a = affectation(e.magazine, ref);
    if (!a) return e;
    const r = zoomerRecadrage(a.recadrage, g.zoom, refPour(e.catalogue, a.photoId), cadreDeRef(e, ref));
    return enSeance(e, recadrerCadre(e.magazine, ref, r, e.catalogue));
  },
  recentrer(e) {
    if (!e.recadrage) return e;
    return enSeance(e, recadrerCadre(e.magazine, e.recadrage.ref, neutre(), e.catalogue));
  },
  fermerRecadrage: (e) => (e.recadrage ? fermerSeances(e) : e),

  ouvrirTexte(e, g) {
    if (lectureSeule(e) || !texteDe(e.magazine, g.ref)) return e;
    return { ...e, texte: { ref: { plancheId: g.ref.plancheId, cible: g.ref.cible, index: g.ref.index }, avant: e.magazine } };
  },
  taper(e, g) {
    if (!e.texte) return e;
    return enSeance(e, ecrireTexteCadre(e.magazine, e.texte.ref, g.contenu));
  },
  fermerTexte: (e) => (e.texte ? fermerSeances(e) : e),
  teinterTexte(e, g) {
    if (!e.texte || lectureSeule(e)) return e;
    return enSeance(e, colorerTexte(e.magazine, e.texte.ref, g.couleur));
  },

  confirmer(e) {
    if (!e.confirmation) return e;
    const g = e.confirmation.geste;
    return executer({ ...e, confirmation: null }, g);
  },
  annulerConfirmation: (e) => (e.confirmation ? { ...e, confirmation: null } : e),

  fermerMessage: (e) => (e.message ? { ...e, message: null } : e),
  annoncer: (e, g) => (typeof g.texte === "string" && g.texte ? { ...e, message: { texte: g.texte.slice(0, 80) } } : e),
  voirRetiree(e, g) {
    const ph = e.catalogue.get(g.id);
    if (!ph) return e;
    const c = criteres(e);
    let f: Filtres = { ...e.filtres };
    for (const k of clesCriteres()) {
      if (c[k](ph)) continue;
      f = k === "montrerSignalees" ? { ...f, montrerSignalees: true } : avecCle(f, k, defautDe(k));
    }
    return { ...e, filtres: f, halo: g.id, message: null };
  },

  sauvegardeEnvoi(e) {
    const s = e.sauvegarde;
    if (s.etat !== "en_attente" && s.etat !== "hors_ligne" && s.etat !== "erreur") return e;
    return { ...e, sauvegarde: { etat: "envoi", version: s.version } };
  },
  sauvegardeOk(e, g) {
    if (e.sauvegarde.etat !== "envoi") return e;
    const v = e.sauvegarde.version + 1;
    if (g.magazine && g.magazine !== e.magazine) return { ...e, sauvegarde: { etat: "en_attente", version: v } };
    return { ...e, sauvegarde: { etat: "enregistre", version: v, le: typeof g.le === "string" ? g.le : "" } };
  },
  sauvegardeHorsLigne: (e) => (e.sauvegarde.etat === "envoi" || e.sauvegarde.etat === "en_attente" ? { ...e, sauvegarde: { etat: "hors_ligne", version: e.sauvegarde.version } } : e),
  sauvegardeErreur: (e) => (e.sauvegarde.etat === "envoi" ? { ...e, sauvegarde: { etat: "erreur", version: e.sauvegarde.version } } : e),
  sauvegardeMigrationAbsente: (e) => ({ ...e, sauvegarde: { etat: "migration_absente", version: e.sauvegarde.version } }),
  sauvegardeConflit(e, g) {
    if (!g.enBase) return e;
    return { ...e, sauvegarde: { etat: "conflit", version: e.sauvegarde.version, enBase: g.enBase }, glisser: null, recadrage: null, texte: null };
  },
  prendreSaVersion(e, g) {
    if (!g.magazine || !contenuValide(g.magazine)) return e;
    const m = avecPropositionsLues(avecDerniere(g.magazine));
    return {
      ...e, magazine: m, copieLocale: e.magazine, historique: { passe: [], futur: [] },
      sauvegarde: { etat: "enregistre", version: Number.isInteger(g.version) ? (g.version as number) : e.sauvegarde.version, le: g.le || m.modifieLe },
      plancheCourante: plancheProche(m, e.plancheCourante, e.magazine), prochainNumero: Math.max(e.prochainNumero, numeroMax(m) + 1),
      premiereId: m.planches[0].id, cadreActif: null, echangeArme: null, selection: e.selection,
    };
  },
  garderLaMienne(e) {
    if (e.sauvegarde.etat !== "conflit") return e;
    return { ...e, sauvegarde: { etat: "envoi", version: e.sauvegarde.enBase.version } };
  },
  recupererCopieLocale(e) {
    if (!e.copieLocale || lectureSeule(e)) return e;
    const x = adopter({ ...e, copieLocale: null }, "Récupérer ma version", e.plancheCourante, e.copieLocale);
    return { ...x, prochainNumero: Math.max(x.prochainNumero, numeroMax(x.magazine) + 1) };
  },
  ajouterAuCatalogue(e, g) {
    const neuves = (Array.isArray(g.photos) ? g.photos : []).filter((p) => p && typeof p.id === "string" && !e.catalogue.has(p.id));
    if (!neuves.length) return e;
    const catalogue = new Map(e.catalogue);
    for (const p of neuves) catalogue.set(p.id, p);
    /* lot F : une photo importée après la lecture IA s'y relie aussitôt (par son nom) */
    return e.lectureIA ? avecLectureIA({ ...e, catalogue }, e.lectureIA.source) : { ...e, catalogue };
  },
  ouvrirLectureSeule(e, g) {
    const raison = choisir(["conflit", "photos_supprimees", "archive"] as const, g.raison) ?? "archive";
    return { ...e, sauvegarde: { etat: "lecture_seule", raison, version: e.sauvegarde.version } };
  },
};

/** Le réducteur, vu par son nom de geste : les gestes d'écran de la table, les modifiants par `executer`. */
function executerGeste(e: EtatEditeur, g: GestePrimitif): EtatEditeur | null {
  if (estModifiant(g)) return executer(e, g);
  if (!Object.prototype.hasOwnProperty.call(GESTES, g.type)) return null;
  const h = GESTES[g.type] as (e: EtatEditeur, g: GesteEcran) => EtatEditeur;
  return h(e, g);
}

/** LE réducteur : immuable ; un geste inconnu ou invalide rend l'état reçu. */
export function appliquer(etat: EtatEditeur, geste: Geste): EtatEditeur {
  if (!geste || typeof geste.type !== "string") return etat;
  const { e: e0, g } = preparer(etat, geste);
  if (!estModifiant(g) && !Object.prototype.hasOwnProperty.call(GESTES, g.type)) return etat;
  let e = e0;
  if ((e.halo || e.eclair) && !SANS_FERMETURE.has(g.type)) e = { ...e, halo: null, eclair: null };
  if (e.confirmation && !["confirmer", "annulerConfirmation", "survoler", "rien"].includes(g.type) && !MODIFIANTS.has(g.type) && !SANS_FERMETURE.has(g.type)) {
    e = { ...e, confirmation: null };
  }
  const x = executerGeste(e, g);
  if (!x) return etat;
  return x === etat ? etat : synchroniser(x);
}

export const apercu = (etat: EtatEditeur, geste: Geste): EtatEditeur => appliquer(etat, geste);
export function apercuDepot(etat: EtatEditeur, cible: CibleDepot, source?: Parameters<typeof planDepot>[1]): Issue {
  const s = source ?? (etat.glisser && etat.glisser.source);
  return planDepot(etat, s, cible).issue;
}
export const annuler = (etat: EtatEditeur): EtatEditeur => appliquer(etat, { type: "annuler" });
export const retablir = (etat: EtatEditeur): EtatEditeur => appliquer(etat, { type: "retablir" });
