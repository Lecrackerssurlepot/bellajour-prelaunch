/**
 * LE COMPOSITEUR (C20, 18/11/2026) : des photos lues à un magazine PROPOSÉ, chargé dans l'éditeur par le chemin du premier jet.
 *
 *   fiche (les questions, qui priment) → profil, sobriété (M-06), chapitres (M-05, N-32)
 *   → sélection (S-001, M-09 : la réserve ne garde que les faibles) → trame (decider.py : ouvertures, sommet, recettes, couvertures, M-10)
 *   → pose (poser/pose.ts : gabarits et recadrages du moteur de l'éditeur) → contrôle (mesurer.ts : les fautes)
 *
 * Portage fidèle du banc du tunnel (`design-explorations/tunnel-2026-11-17/compositeur/`, passe 10). Règles GÉNÉRALES seulement (M-01) :
 * aucun nom de projet, aucun numéro de photo. Module pur : ni React, ni réseau, ni horloge (`quand` est passé par l'appelant).
 */

import { COULEURS_ORIGINE, proposerNuancier } from "../nuancier";
import { styleValide, type StyleMagazine } from "../style";
import { FORMAT_PREMIER_JET, VERSION_PREMIER_JET, lirePremierJet, type PremierJet } from "../editeur/premierJet";
import { controler } from "./controle";
import { PAIRE_DU_PROFIL, chapitrer, devinerFiche, ficheEffective, lieuDuVoyage, profilDe, sobreDe, tailleACompose } from "./fiche";
import { Poseur, coutDeLaPose, memoPose, type MemoPose, type Resultat as ResultatPose, type Trame } from "./pose";
import { REGLAGES_FAISCEAU_POSE } from "./reglagesCompositeur";
import { candidatDuCatalogue, nuancierDeLAccord, proposerAccords, type CandidatAccord, type NiveauAccord } from "../accordsCouleurs";
import { REGLAGES_ACCORDS } from "./accords";
import type { ChoixDeTitreCompo, Controle, ResultatAccords } from "./types";
import { enMotsSimples } from "./choixGabarit";
import { charger, entonnoir } from "./selection";
import { entonnoirV2 } from "./selectionV2";
import { appliquerNotesJustes } from "./notesJustes";
import { boitesQuiProtegent, textesSurLeSujet } from "./coupesSures";
import { PARAMETRES_PROFIL } from "./reglagesCompositeur";
import { themeDeLOccasion } from "./fiche";
import { activiteMontree, coupleDevine, lireDossierClient, pourquoiActivite, pourquoiCouple, pourquoiCoupleDevine, pourquoiTheme, selfieADeux } from "./dossierClient";
import type { AmbianceFiche, EntreeCompo as Entree, PhotoCompo } from "./types";
import { ImpasseComposition, construireTrame, phraseAjustement, pleinDef } from "./trame";
import { pageDuCadre as pageDuCadreLD } from "./place";
import { motLaissee, motPlace } from "./mots";
import { REGLAGES_COMPO, REGLAGES_GEOMETRIE, REGLAGES_MAGAZINE_AZ, REGLAGES_V2 } from "./reglagesCompositeur";
import { bandesResiduelles, tientUneBande } from "./geometrie";
import type { Ph } from "./selection";
import type { Profil } from "./types";

/** N-48b : la densité visée d'un profil : le milieu de sa fourchette, un demi-cran plus bas en sobre, plus haut en stylisé (M-06). */
export function densiteVisee(profil: Profil, sobre: boolean, stylise: boolean): number {
  const m = PARAMETRES_PROFIL[profil].moyenne;
  return (m[0] + m[1]) / 2 + (sobre ? -0.25 : stylise ? 0.25 : 0);
}

/** N-62 : la taille que la machine propose : pages ≈ 2 × photos gardées ÷ densité visée, au multiple de 4 le plus proche, bornée par les
 *  tailles vendues (`VENDABLE_MIN`, `VENDABLE_MAX`, la grille des prix). */
export function tailleDeLaMachine(photos: number, densite: number): number {
  const brut = (2 * photos) / Math.max(0.5, densite);
  const p = Math.round(brut / 4) * 4;
  const min = Math.ceil(REGLAGES_V2.VENDABLE_MIN / 4) * 4, max = Math.floor(REGLAGES_V2.VENDABLE_MAX / 4) * 4;
  return Math.max(min, Math.min(max, p));
}

/**
 * N-61 : un chapitre de moins de `CHAPITRE_PHOTOS_MIN` photos gardées se FOND dans son voisin le plus proche dans le temps (le précédent,
 * sinon le suivant) : il ne coûte plus une double d'ouverture. Le voisin garde son nom. Rien ne bouge s'il n'y a qu'un chapitre.
 */
export function fondreChapitresMinuscules(P: ReadonlyMap<string, Ph>, cand: readonly Ph[], noms: ReadonlyMap<number, string>, journal: Decision[]): void {
  const min = REGLAGES_V2.CHAPITRE_PHOTOS_MIN;
  for (;;) {
    const compte = new Map<number, number>();
    for (const x of cand) if (x.chap !== null) compte.set(x.chap, (compte.get(x.chap) ?? 0) + 1);
    const chaps = [...compte.keys()].sort((a, b) => a - b);
    if (chaps.length < 2) return;
    const petit = chaps.filter((c) => compte.get(c)! < min).sort((a, b) => compte.get(a)! - compte.get(b)! || a - b)[0];
    if (petit === undefined) return;
    const i = chaps.indexOf(petit);
    const vers = i > 0 ? chaps[i - 1] : chaps[i + 1];
    for (const x of P.values()) if (x.chap === petit) x.chap = vers;
    journal.push({ quoi: `chapitre ${petit}`, ou: "structure", detail: `${compte.get(petit)} photo${compte.get(petit)! > 1 ? "s" : ""} gardée${compte.get(petit)! > 1 ? "s" : ""} seulement : fondu dans « ${noms.get(vers) ?? `chapitre ${vers}`} » (pas de double d'ouverture pour lui)`, regles: ["N-61"] });
  }
}
import { templateParId, type Magazine } from "../magazine";
import type { Decision, EntreeCompo, EtatPhoto, OptionsCompo, GabaritRetenu, IssueCompo, PhotoChoisie, PropositionCouvertureCompo, ResultatCompo } from "./types";
import { cadresTexteCouverture, gabaritCouverture, gabaritDuModele, type Couverture } from "../couverture";
import { POLICE_MOT_TITRE_V3, couvertureLisible, couvertureV3, couvertureVariee, encreProfonde, habillerCouverture, lumiereDesPhotos, motTitreDuClient, policeDuMotTitre, type FamilleCouverture } from "./couvertures";
import { estUneDate, sansRedite, textesLisibles } from "./lisibilite";
import { paireDuMagazine, releverPetitsTextes } from "./typo";
import { budgetDeCouleur, reteinterTextes } from "./budgetCouleur";
import { GABARIT_NOM_AU_PLI, cleDeTitre, lieuRetenu, nomDeLieuPropre, nomLuDe, nomsAuPli, titresSurLaPhoto } from "./titres";
import { lireLeRecit, titreAuTemps, type ChoixTitre, type Recit } from "./recit";
import { versRecit } from "./trame";
import { policeDesGestes, unePoliceDeChapitre } from "./gestes";
import { T, dateFr } from "./selection";

export * from "./types";
export * from "./releve";
export * from "./analyse";
export { REGLAGES_COMPO, REGLAGES_POSE, REGLES_COMPO, REGLES_POSE } from "./reglagesCompositeur";
export { AMBIANCES_FICHE, PROFILS, THEMES } from "./types";
export { LIEUX_MAX, MOT_AMBIANCE, MOT_THEME, TAILLES_PROPOSEES, autresTailles, devinerFiche, ficheEffective, lieuxDeTexte, lireFiche, profilDe, sobreDe, tailleACompose, titreImprimable } from "./fiche";
export { ImpasseComposition, motsPorteurs, phraseAjustement, teinteDe } from "./trame";
export { motLaissee, motPlace, nomCourt } from "./mots";
export { bandeCalme, entreeDepuisEditeur, type DonneesEditeur } from "./depuisEditeur";
export { GABARIT_DERNIERE_BANDEAU, REGLAGES_V2, REGLES_V2, PARAMETRES_PROFIL } from "./reglagesCompositeur";
export { TABLE_DENSITE, nombreVoulu, phraseDouble } from "./densite";
export { motsDesNotes, distanceEmpreinte } from "./notes";
export { QUESTIONS_CLIENT, themeDeLOccasion } from "./fiche";

/**
 * D12 (« OUI ») : les CORRECTIONS de l'atelier, gardées à part, priment TOUJOURS. Appliquées avant tout le reste : les tags corrigés
 * remplacent ceux de la lecture, les marques (coup de cœur, gardée, écartée, sortie) passent devant la machine, les réponses priment
 * sur la fiche. Rien n'est écrit dans la lecture : une nouvelle analyse ne les efface jamais.
 */
export function appliquerCorrections(e: Entree): Entree {
  const c = e.corrections;
  if (!c) return e;
  const ec = new Set(c.marques?.ecartees ?? []);
  const gardees = new Set([...(c.marques?.gardees ?? []), ...(c.marques?.coeurs ?? [])]);
  const photos: PhotoCompo[] = e.photos.map((p) => {
    const t = c.tags?.[p.id];
    let q: PhotoCompo = t ? { ...p, ia: { ...(p.ia ?? { interet: 0.6, role: null, sujet: null, plan: null, personnes: null, momentJournee: null, ambiance: null, lieuLu: null, couverture: false }), ...t } } : p;
    if (ec.has(p.id)) q = { ...q, ecart: { raison: "écartée par l'atelier", regle: "atelier" } };
    else if (gardees.has(p.id)) q = { ...q, gardee: true };
    return q;
  });
  const marques = { coeurs: [...new Set([...(e.marques?.coeurs ?? []), ...(c.marques?.coeurs ?? [])])], gardees: [...new Set([...(e.marques?.gardees ?? []), ...(c.marques?.gardees ?? [])])] };
  return { ...e, photos, fiche: { ...e.fiche, ...(c.reponses ?? {}) }, marques };
}

/** Les identifiants de règle qu'une phrase de pose cite (P-…, M-…, S-…, DA-…, N-…, D…). */
const REGLE = /\b(P\d?-\d+(?: bis| ter)?|M-\d+|S-\d+|DA-\d+|N-\d+|D\d+|C-\d+)\b/g;
const reglesDe = (s: string, defaut: string): string[] => { const m = s.match(REGLE); return m && m.length ? [...new Set(m)] : [defaut]; };

/** CG-25 (C25, réglage `accords.nuancier`, sous `niveauGraphique`) : les nuanciers candidats du catalogue et le retenu (« auto » = le
 *  premier ; un id du catalogue = celui-là, calé sur le lot). Null hors réglage : rien ne change. */
function accordsDeCouleur(e: EntreeCompo, gout?: { ambiance: AmbianceFiche | undefined; gardees: ReadonlySet<string> }): { candidats: CandidatAccord[]; retenu: CandidatAccord | null; raison?: string } | null {
  const n = e.v2?.niveauGraphique ? e.v2.accords?.nuancier : undefined;
  if (!n) return null;
  /* CG-73 (réglage `couleurUnique`) : seules les photos GARDÉES votent (la réserve ne choisit pas la couleur du magazine) */
  const votent = (p: PhotoCompo) => p.palette.length > 0 && !p.ecart && (!gout || gout.gardees.has(p.id));
  const photos = e.photos.filter(votent).map((p) => ({ palette: p.palette }));
  const { candidats } = proposerAccords(photos.length ? photos : e.photos.filter((p) => p.palette.length && !p.ecart).map((p) => ({ palette: p.palette })));
  if (gout && n === "auto") {
    /* CG-73 : le goût du client fixe les NIVEAUX permis, la note choisit parmi eux (jamais l'ordre des niveaux à la place de la note) */
    const niveaux = NIVEAUX_PAR_AMBIANCE[gout.ambiance ?? "equilibre"];
    const permis = candidats.filter((c) => niveaux.includes(c.niveau));
    const retenu = permis.reduce<CandidatAccord | null>((m, c) => (!m || c.note > m.note ? c : m), null) ?? candidats[0] ?? null;
    const autres = candidats.filter((c) => c !== retenu).map((c) => `${c.id}, ${c.niveau}, ${c.note}`).join(" ; ");
    const dit = gout.ambiance ? `goût « ${gout.ambiance} »` : "aucun goût dit";
    const raison = retenu ? (permis.length ? `${retenu.id} retenu : la mieux notée (${retenu.note}) parmi ${niveaux.join(" et ")} (${dit}) ; ${autres || "aucun autre candidat"}` : `aucun candidat ${niveaux.join(" ni ")} (${dit}) : ${retenu.id}, le premier, retenu`) : "aucun accord candidat";
    return { candidats, retenu, raison };
  }
  const retenu = n === "auto" ? candidats[0] ?? null : candidats.find((c) => c.id === n) ?? candidatDuCatalogue(n, photos);
  return { candidats, retenu };
}

/** CG-73 : les niveaux d'accord permis par le goût dit dans la fiche (l'affirmé jamais en automatique pour un magazine sobre ou équilibré). */
const NIVEAUX_PAR_AMBIANCE: Readonly<Record<AmbianceFiche, readonly NiveauAccord[]>> = {
  sobre: ["sobre"], equilibre: ["sobre", "éditorial"], stylise: ["éditorial", "affirmé"],
};

/** Le style proposé quand l'atelier n'en impose pas : la paire du profil, le nuancier tiré des couleurs réelles des photos (R-C-01). */
function styleDe(e: EntreeCompo, paire: string, accord: CandidatAccord | null = null): StyleMagazine | null {
  if (e.style !== undefined) return e.style;
  /* CG-25 : sous les accords de couleur, le nuancier est celui de l'accord retenu */
  if (accord) { const s: StyleMagazine = { paire, couleurs: nuancierDeLAccord(accord) }; if (styleValide(s)) return s; }
  const n = proposerNuancier(e.photos.map((p) => p.palette).filter((p) => p.length));
  const s: StyleMagazine = { paire, couleurs: { ...(n?.couleurs ?? COULEURS_ORIGINE) } };
  return styleValide(s) ? s : null;
}

/** E (18/11) : la page 1 ne montre jamais un repère (« Titre », « Légende ») comme un contenu proposé : un cadre de texte que la pose a
 *  laissé vide y est RETIRÉ (cadres retouchés), donc ni montré ni imprimé. */
function sansCadreVidePage1(m: Magazine): void {
  const d = m.planches[0]?.droite;
  if (!d || !d.textes.some((t) => !t.contenu.trim())) return;
  const t = d.cadres ? null : templateParId(d.templateId);
  const cadres = d.cadres ?? t?.cadres;
  if (!cadres) return;
  let k = 0;
  const garder: boolean[] = [];
  const nouveaux = cadres.filter((c) => {
    if (c.role === "photo") return true;
    const plein = !!d.textes[k++]?.contenu.trim();
    garder.push(plein);
    return plein;
  });
  m.planches[0] = { ...m.planches[0], droite: { ...d, textes: d.textes.filter((_, i) => garder[i] !== false), cadres: nouveaux.map((c) => ({ ...c })) } };
}

/** CG-27 : les fautes dures qu'un retour de photo peut réparer (une forme impossible pour CES photos). */
const FAUTES_RETOUR = new Set(["page presque vide", "page presque vide, même colorée", "sujet entamé par le recadrage", "zone importante coupée", "personne coupée",
  "visage coupé", "trou blanc dans le bloc de photos", "photo de personnes trop petite", "sujet caché", "photo où tout le cadre compte, rognée en largeur",
  /* CG-29 (réglage `place`) : elle n'existe que sous ce réglage */
  "personne en pied coupée"]);

/** CG-119 : les idées de double qui n'ont la place d'aucune photo de plus (chaque photo y tient une page ou la double). */
export const IDEES_SANS_PLACE: ReadonlySet<string> = new Set(["deux_pleines", "seule", "double_paysage", "pano"]);

/**
 * CG-27 (C25) : le RETOUR sélection ← mise en page. Pour chaque double qui garde une faute de `FAUTES_RETOUR` (jamais la page 1, la
 * dernière ni une ouverture) : UNE photo (celle que la faute cite, sinon la moins bien notée) part vers une voisine du même chapitre, sinon
 * en réserve « utilisable ailleurs ». Chaque essai repose le magazine entier ; il n'est gardé que si le nombre de fautes dures BAISSE. Une
 * double qui a cédé ne cède plus, une receveuse ne cède jamais (pas de cascade) ; `RETOUR_ESSAIS_MAX` poses au plus. Pur, déterministe.
 */
function retourSelection<Tr extends Trame & { faits: string[] }>(trame0: Tr, pose0: ResultatPose, controle0: Controle, poser: (t: Trame) => ResultatPose) {
  let trame: Tr = trame0, pose = pose0, controle = controle0;
  const retours: NonNullable<ResultatAccords["retours"]> = [];
  const intouchables = new Set<number>();
  let essais = 0;
  const idsDe = (pl: Tr["planches"][number]) => [...(pl.photos ?? []), ...(pl.gauche?.photos ?? []), ...(pl.droite?.photos ?? [])].map((p) => p.id);
  const libre = (pl: Tr["planches"][number] | undefined) => !!pl && pl.type !== "page1" && pl.type !== "derniere" && !["ouverture", "itineraire"].includes(String(pl.idee ?? ""));
  const fautives = [...new Set(controle.fautes.filter((f) => FAUTES_RETOUR.has(f.faute)).map((f) => /^double (\d+)$/.exec(f.ou)?.[1]).filter((x): x is string => !!x).map(Number))].sort((a, b) => a - b);
  for (const i of fautives) {
    if (essais >= REGLAGES_ACCORDS.RETOUR_ESSAIS_MAX) break;
    if (intouchables.has(i)) continue;
    const pl = trame.planches[i];
    if (!libre(pl)) continue;
    const ids = idsDe(pl);
    if (ids.length < 2) continue;
    const faute = controle.fautes.find((f) => f.ou === `double ${i}` && FAUTES_RETOUR.has(f.faute))!;
    const citee = ids.find((id) => faute.detail.includes(trame.photos[id]?.fichier ?? "\u0000"));
    const notes = trame.choix?.notes ?? {};
    const photo = citee ?? [...ids].sort((a, b) => (notes[a] ?? 0) - (notes[b] ?? 0) || (a < b ? -1 : 1))[0];
    /* CG-119 (04/12, réglage `formeAvantFond`) : une double dont l'idée ne laisse aucune place (deux pleines, une seule, double paysage,
       panorama) ne reçoit jamais une photo cédée : la photo de plus casserait sa forme (Martinique : deux pleines devenues deux vignettes) */
    const accueille = (j: number) => !trame.formeAvantFond || !IDEES_SANS_PLACE.has(String(trame.planches[j].idee ?? ""));
    const voisines = [i - 1, i + 1].filter((j) => libre(trame.planches[j]) && trame.planches[j].chapitre === pl.chapitre && !intouchables.has(j) && idsDe(trame.planches[j]).length < REGLAGES_V2.PHOTOS_MAX_DOUBLE && accueille(j));
    let mieux: { trame: Tr; pose: ResultatPose; controle: Controle; vers: number | "réserve" } | null = null;
    for (const vers of [...voisines, "réserve" as const]) {
      if (essais >= REGLAGES_ACCORDS.RETOUR_ESSAIS_MAX) break;
      essais++;
      const t2 = structuredClone(trame) as Tr;
      const p2 = t2.planches[i];
      const sans = <X extends { id: string }>(l?: X[]): X[] => (l ?? []).filter((p) => p.id !== photo);
      if (p2.photos) p2.photos = sans(p2.photos);
      if (p2.gauche?.photos) p2.gauche.photos = sans(p2.gauche.photos);
      if (p2.droite?.photos) p2.droite.photos = sans(p2.droite.photos);
      if (vers === "réserve") { if (t2.tri) { t2.tri.choisies = (t2.tri.choisies ?? []).filter((id) => id !== photo); t2.tri.reserve = [...(t2.tri.reserve ?? []), photo].sort(); } }
      else {
        const q = t2.planches[vers];
        const ajout = { id: photo, role: "satellite", poids: 0.35 };
        if (q.type === "double" || (!q.gauche && !q.droite)) q.photos = [...(q.photos ?? []), ajout];
        else { const cote = (q.gauche?.photos?.length ?? 0) <= (q.droite?.photos?.length ?? 0) ? "gauche" : "droite"; q[cote] = { ...(q[cote] ?? {}), photos: [...(q[cote]?.photos ?? []), ajout] }; }
      }
      const r2 = poser(t2);
      const c2 = controler(t2, r2, r2.magazine);
      if (c2.fautes.length < (mieux?.controle.fautes.length ?? controle.fautes.length)) mieux = { trame: t2, pose: r2, controle: c2, vers };
    }
    if (!mieux) continue;
    retours.push({ photo, de: pl.n, vers: mieux.vers === "réserve" ? "réserve" : trame.planches[mieux.vers].n, faute: `${faute.faute} (${faute.detail})`, fautesAvant: controle.fautes.length, fautesApres: mieux.controle.fautes.length });
    intouchables.add(i);
    if (mieux.vers !== "réserve") intouchables.add(mieux.vers);
    trame = mieux.trame; pose = mieux.pose; controle = mieux.controle;
  }
  return { trame, pose, controle, retours, essais };
}

/**
 * CG-35 (MQ-N03, premier levier, réglage `geometrie`) : la REPRISE d'une photo de la réserve. Pour chaque page dont la pose rend une bande
 * vide (`bande_pied` : CG-32 ne l'a pas prise ; la pose a déjà recentré le bloc en attendant) : la meilleure photo de la réserve du même
 * chapitre et du même moment qu'une photo de la planche, couchée (`tientUneBande`), jamais faible (`PLANCHER`), écartée ni trop petite,
 * rejoint cette page. Chaque essai repose le magazine entier ; il n'est gardé que si les fautes dures ne montent pas et que la page n'a plus
 * de bande. `REPRISE_ESSAIS_MAX` essais au plus ; une photo reprise ne l'est qu'une fois. Pur, déterministe.
 */
/** CG-35, CG-36 : la photo du plus grand cadre d'une double y reste la plus grande quand une photo la rejoint (au banc, la reprise et la
 *  vue déplacée réduisaient le panorama qui commandait la double voisine à une bande). */
function herosGarde(avant: ResultatPose, apres: ResultatPose, i: number): boolean {
  const plus = (ps: ResultatPose) => [...(ps.planches[i]?.parties ?? []).flatMap((x) => x.photos)].sort((a, b) => b.cadre.l * b.cadre.h - a.cadre.l * a.cadre.h);
  const a = plus(avant)[0], b = plus(apres);
  if (!a || !b.length) return true;
  const ici = b.find((x) => x.id === a.id);
  return !!ici && ici.cadre.l * ici.cadre.h >= b[0].cadre.l * b[0].cadre.h - 1e-6;
}

function repriseDeLaReserve<Tr extends Trame & { faits: string[] }>(trame0: Tr, pose0: ResultatPose, controle0: Controle, poser: (t: Trame) => ResultatPose, P: ReadonlyMap<string, Ph>, plafond: number | null = null) {
  let trame: Tr = trame0, pose = pose0, controle = controle0;
  const reprises: { photo: string; vers: number; n: number; page: "gauche" | "droite"; bande: number }[] = [];
  let essais = 0;
  const prises = new Set<string>();
  const idsDe = (pl: Tr["planches"][number]) => [...(pl.photos ?? []), ...(pl.gauche?.photos ?? []), ...(pl.droite?.photos ?? [])].map((p) => p.id);
  const bandes = pose0.planches.flatMap((pp, i) => pp.parties.flatMap((x) => (x.bande_pied ?? []).map((b) => ({ i, ...b }))));
  for (const bd of bandes) {
    if (essais >= REGLAGES_GEOMETRIE.REPRISE_ESSAIS_MAX) break;
    const pl = trame.planches[bd.i];
    if (!pl || pl.type === "page1" || pl.type === "derniere") continue;
    /* CG-124 : jamais au-dessus du plafond de densité du profil */
    if (!sousLePlafond(trame.planches, plafond)) continue;
    const posees = new Set(trame.planches.flatMap(idsDe));
    const ici = idsDe(pl);
    const moments = new Set(ici.map((id) => P.get(id)?.moment).filter((m): m is string => !!m));
    const chap = P.get(ici[0] ?? "")?.chap ?? null;
    const cand = [...P.values()].filter((x) => !!x.reserve && !x.ecart && !x.tropPetite && x.s >= REGLAGES_COMPO.PLANCHER && !posees.has(x.id) && !prises.has(x.id)
      && !!x.moment && moments.has(x.moment) && x.chap === chap && !!trame.photos[x.id] && tientUneBande({ l: x.l, h: x.h }))
      .sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1));
    if (!cand.length) continue;
    const photo = cand[0].id;
    essais++;
    prises.add(photo);
    const t2 = structuredClone(trame) as Tr;
    const q = t2.planches[bd.i];
    const ajout = { id: photo, role: "satellite", poids: 0.35 };
    if (q.type === "double" || (!q.gauche && !q.droite)) q.photos = [...(q.photos ?? []), ajout];
    else q[bd.page] = { ...(q[bd.page] ?? {}), photos: [...(q[bd.page]?.photos ?? []), ajout] };
    if (t2.tri) { t2.tri.reserve = (t2.tri.reserve ?? []).filter((id) => id !== photo); t2.tri.choisies = [...new Set([...(t2.tri.choisies ?? []), photo])].sort(); }
    const r2 = poser(t2);
    const c2 = controler(t2, r2, r2.magazine);
    const reste = r2.planches[bd.i]?.parties.some((x) => (x.bande_pied ?? []).some((b) => b.page === bd.page));
    if (c2.fautes.length > controle.fautes.length || reste || !herosGarde(pose, r2, bd.i)) continue;
    reprises.push({ photo, vers: bd.i, n: pl.n, page: bd.page, bande: bd.h });
    trame = t2; pose = r2; controle = c2;
  }
  return { trame, pose, controle, reprises, essais };
}

/**
 * CG-115 (réglage `formeAvantFond`, refonte lot D) : UNE FORME AVANT UN FOND. Une page qui porte des photos et qui a reçu à la pose un fond
 * plein que la trame ne voulait pas (M-07 : la photo y est restée petite, agrandir n'a pas suffi) cherche une autre forme, dans l'ordre :
 * (a) une photo de la RÉSERVE du même moment (sinon du même jour) et du même chapitre la rejoint ; (b) une autre photo du moment, qui tient
 * une pleine page, prend la place de la petite (qui va en réserve) ; (c) la planche en deux pages devient une double. Dernière page
 * comprise, jamais la page 1. Chaque essai repose le magazine entier ; il n'est gardé que si les fautes dures ne montent pas et que la page
 * n'a plus de fond. `FORME_ESSAIS_MAX` poses au plus ; une photo reprise ne l'est qu'une fois. Pur, déterministe.
 */
/** CG-124 (04/12) : une photo de plus sur les doubles intérieures tient-elle sous le plafond de densité du profil (N-47b) ? */
export function sousLePlafond(planches: readonly { type?: string; photos?: unknown[] | null; gauche?: { photos?: unknown[] | null } | null; droite?: { photos?: unknown[] | null } | null }[], plafond: number | null): boolean {
  if (plafond === null) return true;
  const int = planches.filter((pl) => pl.type !== "page1" && pl.type !== "derniere");
  const n = int.reduce((a, pl) => a + (pl.photos?.length ?? 0) + (pl.gauche?.photos?.length ?? 0) + (pl.droite?.photos?.length ?? 0), 0);
  return n + 1 <= plafond * Math.max(1, int.length) + 1e-9;
}
function formeAvantFond<Tr extends Trame & { faits: string[] }>(trame0: Tr, pose0: ResultatPose, controle0: Controle, poser: (t: Trame) => ResultatPose, P: ReadonlyMap<string, Ph>, plafond: number | null = null) {
  let trame: Tr = trame0, pose = pose0, controle = controle0;
  const formes: { n: number; i: number; cote: "gauche" | "droite"; sorte: "ajout" | "remplacement" | "double" | "voisine"; photo: string | null; avant: string | null; de?: number }[] = [];
  const restes: { n: number; cote: string; raison: string }[] = [];
  let essais = 0;
  const prises = new Set<string>();
  const idsDe = (pl: Tr["planches"][number]) => [...(pl.photos ?? []), ...(pl.gauche?.photos ?? []), ...(pl.droite?.photos ?? [])].map((p) => p.id);
  const cas = (ps: ResultatPose, tr: Tr): { i: number; cote: "gauche" | "droite" }[] => {
    const out: { i: number; cote: "gauche" | "droite" }[] = [];
    ps.magazine.planches.forEach((pl, i) => {
      const pt = tr.planches[i];
      if (i === 0 || !pt || pt.type === "page1" || ["itineraire"].includes(String(pt.idee ?? ""))) return;
      const photosIci = ps.planches[i]?.parties.flatMap((x) => x.photos) ?? [];
      for (const cote of (pt.type === "derniere" ? ["gauche"] : ["gauche", "droite"]) as ("gauche" | "droite")[]) {
        const avecPhoto = photosIci.some((b) => pageDuCadreLD(b.cadre) === cote || (pageDuCadreLD(b.cadre) === null && pl.mode === "double"));
        if (pl.fond?.[cote] && !pt.fond?.[cote] && avecPhoto) { out.push({ i, cote }); continue; }
        /* CG-114 : une page sans photo qui ne porte qu'une date n'est pas une page de texte (l'ouverture que la trame n'a pas pu combler) */
        if (!avecPhoto && pt.idee === "ouverture") {
          const ecrits = [pl.double, pl.gauche, pl.droite].flatMap((d) => d?.textes ?? []).map((x) => x.contenu.trim()).filter(Boolean);
          if (!ecrits.length || ecrits.every(estUneDate)) out.push({ i, cote });
        }
      }
    });
    return out;
  };
  /* une page de photo, sans photo ni texte écrit (pour qu'une forme n'en crée pas une ailleurs) */
  const vides = (ps: ResultatPose): number => ps.magazine.planches.reduce((n, pl, i) => n + (["gauche", "droite"] as const).filter((cote) => {
    if ((i === 0 && cote === "gauche") || (i === ps.magazine.planches.length - 1 && cote === "droite")) return false;
    const photos = (ps.planches[i]?.parties ?? []).flatMap((x) => x.photos).some((b) => pageDuCadreLD(b.cadre) !== (cote === "gauche" ? "droite" : "gauche"));
    const textes = [pl.double, pl.gauche, pl.droite].some((d) => d?.textes.some((t) => t.contenu.trim()));
    return !photos && !textes;
  }).length, 0);
  /* les fonds derrière une petite photo d'abord (ils prennent la réserve du moment), les pages qui ne portent qu'une date ensuite */
  const ordre = cas(pose0, trame0).sort((a, b) => Number(trame0.planches[a.i]?.idee === "ouverture") - Number(trame0.planches[b.i]?.idee === "ouverture") || a.i - b.i);
  for (const c0 of ordre) {
    const pl = trame.planches[c0.i];
    if (!pl) continue;
    const derniere = pl.type === "derniere";
    const deLaPage = derniere ? (pl.gauche?.photos ?? pl.photos ?? []) : pl.type === "double" ? (pl.photos ?? []) : (pl[c0.cote]?.photos ?? []);
    const ici = deLaPage.map((p) => p.id);
    const tous = idsDe(pl);
    const moments = new Set(tous.map((id) => P.get(id)?.moment).filter((m): m is string => !!m));
    const jours = new Set(tous.map((id) => P.get(id)?.date?.slice(0, 10)).filter((j): j is string => !!j));
    const chap = P.get(tous[0] ?? "")?.chap ?? null;
    const posees = new Set(trame.planches.flatMap(idsDe));
    const cand = [...P.values()].filter((x) => !!x.reserve && !x.ecart && !x.tropPetite && !x.msg && x.s >= REGLAGES_COMPO.PLANCHER && !posees.has(x.id) && !prises.has(x.id) && !!trame.photos[x.id]
      && x.chap === chap && ((!!x.moment && moments.has(x.moment)) || (!!x.date && jours.has(x.date.slice(0, 10)))))
      .sort((a, b) => Number(!!b.moment && moments.has(b.moment)) - Number(!!a.moment && moments.has(a.moment)) || b.s - a.s || (a.id < b.id ? -1 : 1));
    const essaisIci: { sorte: "ajout" | "remplacement" | "double" | "voisine"; photo: string | null; avant: string | null; t2: Tr; de?: number }[] = [];
    const versChoisies = (t2: Tr, entre: string | null, sort: string | null) => {
      if (!t2.tri) return;
      t2.tri.choisies = [...new Set([...(t2.tri.choisies ?? []).filter((id) => id !== sort), ...(entre ? [entre] : [])])].sort();
      t2.tri.reserve = [...new Set([...(t2.tri.reserve ?? []).filter((id) => id !== entre), ...(sort ? [sort] : [])])].sort();
    };
    /* (a) une photo du même moment en plus ; CG-124 : dans l'éditeur, le profil prime, jamais au-dessus de son plafond de densité */
    const place = derniere || sousLePlafond(trame.planches, plafond);
    if (place) for (const x of cand.slice(0, 2)) {
      const t2 = structuredClone(trame) as Tr;
      const q = t2.planches[c0.i];
      const ajout = { id: x.id, role: "satellite", poids: 0.35 };
      if (derniere) { if (q.gauche) q.gauche = { ...q.gauche, photos: [...(q.gauche.photos ?? []), ajout] }; else q.photos = [...(q.photos ?? []), ajout]; }
      else if (q.type === "double") q.photos = [...(q.photos ?? []), ajout];
      else q[c0.cote] = { ...(q[c0.cote] ?? {}), photos: [...(q[c0.cote]?.photos ?? []), ajout] };
      versChoisies(t2, x.id, null);
      essaisIci.push({ sorte: "ajout", photo: x.id, avant: null, t2 });
    }
    /* (b) une autre photo du moment, qui tient une pleine page, à la place de la petite */
    const pleine = cand.find((x) => pleinDef(x));
    if (ici.length === 1 && pleine) {
      const t2 = structuredClone(trame) as Tr;
      const q = t2.planches[c0.i];
      const rempl = <X extends { id: string; role: string }>(l?: X[]): X[] | undefined => l?.map((p) => (p.id === ici[0] ? { ...p, id: pleine.id, role: derniere || q.type !== "double" ? "pleine" : p.role } : p));
      q.photos = rempl(q.photos); if (q.gauche) q.gauche = { ...q.gauche, photos: rempl(q.gauche.photos) }; if (q.droite) q.droite = { ...q.droite, photos: rempl(q.droite.photos) };
      versChoisies(t2, pleine.id, ici[0]);
      essaisIci.push({ sorte: "remplacement", photo: pleine.id, avant: ici[0], t2 });
    }
    /* (c) la planche en deux pages devient une double */
    if (pl.type === "pages" && (pl.gauche?.photos?.length ?? 0) > 0 && (pl.droite?.photos?.length ?? 0) > 0) {
      const t2 = structuredClone(trame) as Tr;
      const q = t2.planches[c0.i];
      q.type = "double"; q.gabarit = null;
      q.photos = [...(q.gauche?.photos ?? []), ...(q.droite?.photos ?? [])];
      q.textes = [...(q.gauche?.textes ?? []), ...(q.droite?.textes ?? [])];
      q.gauche = null; q.droite = null;
      essaisIci.push({ sorte: "double", photo: null, avant: null, t2 });
    }
    /* CG-114 : l'ouverture unique (SG-06) dont la page de titre ne porte qu'une date : une photo du même moment vient sur cette page */
    if (pl.idee === "ouverture" && pl.type === "double" && (pl.photos?.length ?? 0) === 1) {
      essaisIci.length = 0;
      if (place) for (const x of cand.slice(0, 2)) {
        const t2 = structuredClone(trame) as Tr;
        const q = t2.planches[c0.i];
        const o = { ...q.photos![0], role: "pleine" };
        const nouvelle = { id: x.id, role: pleinDef(x) ? "pleine" : "heros", poids: 1.0 };
        const avecO = c0.cote === "droite" ? "gauche" : "droite";
        q.type = "pages"; q.gabarit = null;
        q[avecO] = { photos: [o], textes: [] };
        q[c0.cote] = { photos: [nouvelle], textes: q.textes ?? [] };
        q.photos = undefined; q.textes = undefined;
        versChoisies(t2, x.id, null);
        essaisIci.push({ sorte: "ajout", photo: x.id, avant: null, t2 });
      }
    }
    /* (d) une photo du même jour d'une planche voisine du chapitre qui en garde au moins deux la rejoint */
    const voisines = trame.planches.map((v, j) => ({ v, j })).filter(({ v, j }) => j !== c0.i && j > 0 && v.type !== "page1" && v.type !== "derniere" && !["ouverture", "itineraire"].includes(String(v.idee ?? ""))
      && (derniere ? j === c0.i - 1 : v.chapitre === pl.chapitre) && idsDe(v).length >= 3).sort((a, b) => Math.abs(a.j - c0.i) - Math.abs(b.j - c0.i));
    for (const { v, j } of voisines) for (const x of idsDe(v).map((id) => P.get(id)).filter((y): y is Ph => !!y && !!y.date && jours.has(y.date.slice(0, 10)) && !prises.has(y.id))
      .sort((a, b) => Number(!!b.moment && moments.has(b.moment)) - Number(!!a.moment && moments.has(a.moment)) || a.s - b.s || (a.id < b.id ? -1 : 1)).slice(0, 3)) {
      const t2 = structuredClone(trame) as Tr;
      const q = t2.planches[c0.i], w = t2.planches[j];
      const sans = <X extends { id: string }>(l?: X[] | null): X[] | undefined => l?.filter((p) => p.id !== x.id);
      w.photos = sans(w.photos); if (w.gauche) w.gauche = { ...w.gauche, photos: sans(w.gauche.photos) }; if (w.droite) w.droite = { ...w.droite, photos: sans(w.droite.photos) };
      const ajout = { id: x.id, role: "satellite", poids: 0.35 };
      if (derniere) { if (q.gauche) q.gauche = { ...q.gauche, photos: [...(q.gauche.photos ?? []), ajout] }; else q.photos = [...(q.photos ?? []), ajout]; }
      else if (q.type === "double") q.photos = [...(q.photos ?? []), ajout];
      else q[c0.cote] = { ...(q[c0.cote] ?? {}), photos: [...(q[c0.cote]?.photos ?? []), ajout] };
      essaisIci.push({ sorte: "voisine", photo: x.id, avant: null, t2, de: v.n });
    }
    let garde = false;
    for (const e2 of essaisIci) {
      if (essais >= REGLAGES_MAGAZINE_AZ.FORME_ESSAIS_MAX) break;
      essais++;
      const r2 = poser(e2.t2);
      const c2 = controler(e2.t2, r2, r2.magazine);
      const avant = new Set(cas(pose, trame).map((x) => `${x.i}|${x.cote}`));
      const apres = cas(r2, e2.t2);
      if (c2.fautes.length > controle.fautes.length || apres.some((x) => x.i === c0.i) || apres.some((x) => !avant.has(`${x.i}|${x.cote}`)) || vides(r2) > vides(pose)) continue;
      formes.push({ n: pl.n, i: c0.i, cote: c0.cote, sorte: e2.sorte, photo: e2.photo, avant: e2.avant, ...(e2.de !== undefined ? { de: e2.de } : {}) });
      if (e2.photo) prises.add(e2.photo);
      trame = e2.t2; pose = r2; controle = c2; garde = true;
      break;
    }
    if (!garde) restes.push({ n: pl.n, cote: c0.cote, raison: essaisIci.length ? `${essaisIci.length} forme(s) essayée(s) (${essaisIci.map((x) => x.sorte).join(", ")}), aucune sans fond ni sans faute de plus` : "aucune photo du même moment en réserve, la planche n'a qu'une page de photos" });
  }
  return { trame, pose, controle, formes, restes, essais };
}

/**
 * CG-36 (MQ-N06, réglage `geometrie`) : une VUE OUVERTE restée dans la bande résiduelle d'une grande verticale (aucune forme de sa double ne
 * la tient sans faute de plus) part sur la double VOISINE du même chapitre (avant, puis après), seulement si le magazine n'a pas plus de
 * fautes dures et qu'elle n'y est plus en bande résiduelle ni en vignette. Une double qui a cédé ou reçu ne bouge plus. Pur, déterministe.
 */
function deplacerLesVues<Tr extends Trame & { faits: string[] }>(trame0: Tr, pose0: ResultatPose, controle0: Controle, poser: (t: Trame) => ResultatPose) {
  let trame: Tr = trame0, pose = pose0, controle = controle0;
  const deplacees: { photo: string; de: number; vers: number }[] = [];
  const intouchables = new Set<number>();
  let essais = 0;
  const idsDe = (pl: Tr["planches"][number]) => [...(pl.photos ?? []), ...(pl.gauche?.photos ?? []), ...(pl.droite?.photos ?? [])].map((p) => p.id);
  const libre = (pl: Tr["planches"][number] | undefined) => !!pl && pl.type !== "page1" && pl.type !== "derniere" && !["ouverture", "itineraire"].includes(String(pl.idee ?? ""));
  const residuelle = (ps: ResultatPose, i: number, id: string): boolean => {
    const bs = (ps.planches[i]?.parties ?? []).flatMap((x) => x.photos);
    const k = bs.findIndex((b) => b.id === id);
    return k >= 0 && (bandesResiduelles(bs.map((b) => b.cadre)).includes(k) || bs[k].cadre.aire_rel < REGLAGES_ACCORDS.AIRE_DETAIL - 1e-9);
  };
  const cas = pose0.planches.flatMap((pp, i) => { const bs = pp.parties.flatMap((x) => x.photos); return bandesResiduelles(bs.map((b) => b.cadre)).map((k) => ({ i, id: bs[k].id })); })
    .filter((c) => !!trame0.photos[c.id]?.large);
  for (const c of cas) {
    if (essais >= REGLAGES_GEOMETRIE.REPRISE_ESSAIS_MAX || intouchables.has(c.i)) continue;
    const pl = trame.planches[c.i];
    if (!libre(pl) || idsDe(pl).length < 3) continue;
    const voisines = [c.i - 1, c.i + 1].filter((j) => libre(trame.planches[j]) && trame.planches[j].chapitre === pl.chapitre && !intouchables.has(j) && idsDe(trame.planches[j]).length < REGLAGES_V2.PHOTOS_MAX_DOUBLE);
    for (const vers of voisines) {
      if (essais >= REGLAGES_GEOMETRIE.REPRISE_ESSAIS_MAX) break;
      essais++;
      const t2 = structuredClone(trame) as Tr;
      const p2 = t2.planches[c.i];
      const sans = <X extends { id: string }>(l?: X[]): X[] => (l ?? []).filter((p) => p.id !== c.id);
      if (p2.photos) p2.photos = sans(p2.photos);
      if (p2.gauche?.photos) p2.gauche.photos = sans(p2.gauche.photos);
      if (p2.droite?.photos) p2.droite.photos = sans(p2.droite.photos);
      const q = t2.planches[vers];
      const ajout = { id: c.id, role: "satellite", poids: 0.35 };
      if (q.type === "double" || (!q.gauche && !q.droite)) q.photos = vers < c.i ? [...(q.photos ?? []), ajout] : [ajout, ...(q.photos ?? [])];
      else { const cote = vers < c.i ? "droite" : "gauche"; q[cote] = { ...(q[cote] ?? {}), photos: vers < c.i ? [...(q[cote]?.photos ?? []), ajout] : [ajout, ...(q[cote]?.photos ?? [])] }; }
      const r2 = poser(t2);
      const c2 = controler(t2, r2, r2.magazine);
      if (c2.fautes.length > controle.fautes.length || residuelle(r2, vers, c.id) || !herosGarde(pose, r2, vers)) continue;
      deplacees.push({ photo: c.id, de: c.i, vers });
      intouchables.add(c.i); intouchables.add(vers);
      trame = t2; pose = r2; controle = c2;
      break;
    }
  }
  return { trame, pose, controle, deplacees, essais };
}

/**
 * CG-137 à CG-139 (06/12, lot F3, réglage `reparationLocale`, avec `faisceau`) : LA RÉPARATION LOCALE, à la place des quatre passes qui
 * reposaient le magazine ENTIER à chaque essai (CG-27 `retourSelection`, CG-36 `deplacerLesVues`, CG-35 `repriseDeLaReserve`, CG-115
 * `formeAvantFond`, gardées telles quelles et jouées sans la clé). Les mêmes déclencheurs, puis les doubles au coût local le plus haut ;
 * chaque mouvement change les photos d'une FENÊTRE de une à deux planches libres du même chapitre (ni page 1, ni dernière, ni ouverture, ni
 * itinéraire), et seule cette fenêtre est reposée en faisceau (`poserFenetre`, `K_FENETRE` formes par planche) : le reste du magazine est
 * repris à l'octet. Un mouvement est gardé s'il baisse les fautes dures du CONTRÔLE (`controler`), ou, à fautes égales, le coût global de
 * la pose (`coutDeLaPose`) ; la photo du plus grand cadre d'une planche qui reçoit y reste la plus grande (`herosGarde`), CG-119 et CG-124
 * tiennent, une photo n'est reprise qu'une fois. Arrêt : un tour complet sans gain, `MOUVEMENTS_MAX` mouvements essayés, ou
 * `EVALUATIONS_MAX_REPARATION` appels à `construire`. Les journaux gardent la forme de ceux des quatre passes. Pur, déterministe.
 */
type MouvementLocal = {
  regle: "CG-27" | "CG-36" | "CG-35" | "CG-115" | "CG-139"; debut: number; fin: number; t2: Trame & { faits: string[] }; prise: string | null; recoit: number | null;
  journal: (avant: Controle, apres: Controle) => void;
};
function reparerLocalement<Tr extends Trame & { faits: string[] }>(trame0: Tr, pose0: ResultatPose, controle0: Controle, poserFenetre: (t: Trame, ancienne: ResultatPose, debut: number, fin: number) => ResultatPose | null, P: ReadonlyMap<string, Ph>, plafond: number | null, compteur: () => number) {
  const RF = REGLAGES_FAISCEAU_POSE;
  let trame: Tr = trame0, pose = pose0, controle = controle0;
  const retours: NonNullable<ResultatAccords["retours"]> = [];
  const deplacees: { photo: string; de: number; vers: number }[] = [];
  const reprises: { photo: string; vers: number; n: number; page: "gauche" | "droite"; bande: number }[] = [];
  const formes: { n: number; i: number; cote: "gauche" | "droite"; sorte: "ajout" | "remplacement" | "double" | "voisine"; photo: string | null; avant: string | null; de?: number }[] = [];
  const restes: { n: number; cote: string; raison: string }[] = [];
  const mouvements: { regle: string; debut: number; fin: number; garde: boolean; fautes: [number, number] }[] = [];
  const prises = new Set<string>();
  const ev0 = compteur();
  let essais = 0;
  const idsDe = (pl: Tr["planches"][number]) => [...(pl.photos ?? []), ...(pl.gauche?.photos ?? []), ...(pl.droite?.photos ?? [])].map((p) => p.id);
  const libre = (pl: Tr["planches"][number] | undefined) => !!pl && pl.type !== "page1" && pl.type !== "derniere" && !["ouverture", "itineraire"].includes(String(pl.idee ?? ""));
  const accueille = (tr: Tr, j: number) => !tr.formeAvantFond || !IDEES_SANS_PLACE.has(String(tr.planches[j].idee ?? ""));
  const sans = <X extends { id: string }>(l: X[] | null | undefined, id: string): X[] | undefined => l?.filter((p) => p.id !== id);
  const retirer = (q: Tr["planches"][number], id: string) => { q.photos = sans(q.photos, id); if (q.gauche) q.gauche = { ...q.gauche, photos: sans(q.gauche.photos, id) }; if (q.droite) q.droite = { ...q.droite, photos: sans(q.droite.photos, id) }; };
  const ajouter = (q: Tr["planches"][number], id: string, cote: "gauche" | "droite" | null, enTete = false) => {
    const ajout = { id, role: "satellite", poids: 0.35 };
    if (q.type === "double" || (!q.gauche && !q.droite)) { q.photos = enTete ? [ajout, ...(q.photos ?? [])] : [...(q.photos ?? []), ajout]; return; }
    const c = cote ?? ((q.gauche?.photos?.length ?? 0) <= (q.droite?.photos?.length ?? 0) ? "gauche" : "droite");
    q[c] = { ...(q[c] ?? {}), photos: enTete ? [ajout, ...(q[c]?.photos ?? [])] : [...(q[c]?.photos ?? []), ajout] };
  };
  const versChoisies = (t2: Tr, entre: string | null, sort: string | null) => {
    if (!t2.tri) return;
    t2.tri.choisies = [...new Set([...(t2.tri.choisies ?? []).filter((id) => id !== sort), ...(entre ? [entre] : [])])].sort();
    t2.tri.reserve = [...new Set([...(t2.tri.reserve ?? []).filter((id) => id !== entre), ...(sort ? [sort] : [])])].sort();
  };
  const voisinesDe = (tr: Tr, i: number, recevoir: boolean) => [i - 1, i + 1].filter((j) => libre(tr.planches[j]) && tr.planches[j].chapitre === tr.planches[i].chapitre
    && (!recevoir || (idsDe(tr.planches[j]).length < REGLAGES_V2.PHOTOS_MAX_DOUBLE && accueille(tr, j))));
  const reserveDe = (tr: Tr, i: number, filtre: (x: Ph) => boolean): Ph[] => {
    const tous = idsDe(tr.planches[i]);
    const moments = new Set(tous.map((id) => P.get(id)?.moment).filter((m): m is string => !!m));
    const jours = new Set(tous.map((id) => P.get(id)?.date?.slice(0, 10)).filter((j): j is string => !!j));
    const chap = P.get(tous[0] ?? "")?.chap ?? null;
    const posees = new Set(tr.planches.flatMap(idsDe));
    return [...P.values()].filter((x) => !!x.reserve && !x.ecart && !x.tropPetite && !x.msg && x.s >= REGLAGES_COMPO.PLANCHER && !posees.has(x.id) && !prises.has(x.id) && !!tr.photos[x.id]
      && x.chap === chap && ((!!x.moment && moments.has(x.moment)) || (!!x.date && jours.has(x.date.slice(0, 10)))) && filtre(x))
      .sort((a, b) => Number(!!b.moment && moments.has(b.moment)) - Number(!!a.moment && moments.has(a.moment)) || b.s - a.s || (a.id < b.id ? -1 : 1));
  };

  /** les mouvements du tour, déclencheur par déclencheur, dans l'ordre des quatre passes qu'ils remplacent */
  const mouvementsDu = (tr: Tr, ps: ResultatPose, ct: Controle): MouvementLocal[] => {
    const out: MouvementLocal[] = [];
    const clone = () => structuredClone(tr) as Tr;
    /* CG-27 : une double qui garde une faute de `FAUTES_RETOUR` cède une photo à sa voisine, sinon à la réserve */
    for (const f of ct.fautes.filter((x) => FAUTES_RETOUR.has(x.faute))) {
      const i = Number(/^double (\d+)$/.exec(f.ou)?.[1] ?? NaN);
      if (!Number.isInteger(i) || !libre(tr.planches[i])) continue;
      const ids = idsDe(tr.planches[i]);
      if (ids.length < 2) continue;
      const notes = tr.choix?.notes ?? {};
      const photo = ids.find((id) => f.detail.includes(tr.photos[id]?.fichier ?? "\u0000")) ?? [...ids].sort((a, b) => (notes[a] ?? 0) - (notes[b] ?? 0) || (a < b ? -1 : 1))[0];
      for (const vers of [...voisinesDe(tr, i, true), "réserve" as const]) {
        const t2 = clone();
        retirer(t2.planches[i], photo);
        if (vers === "réserve") { if (!t2.tri) continue; versChoisies(t2, null, photo); }
        else ajouter(t2.planches[vers], photo, null);
        out.push({ regle: "CG-27", debut: vers === "réserve" ? i : Math.min(i, vers), fin: vers === "réserve" ? i : Math.max(i, vers), t2, prise: null, recoit: vers === "réserve" ? null : vers,
          journal: (a, b) => retours.push({ photo, de: tr.planches[i].n, vers: vers === "réserve" ? "réserve" : tr.planches[vers].n, faute: `${f.faute} (${f.detail})`, fautesAvant: a.fautes.length, fautesApres: b.fautes.length }) });
      }
    }
    /* CG-36 : une vue ouverte en bande résiduelle part sur la double voisine du même chapitre */
    ps.planches.forEach((pp, i) => {
      const bs = pp.parties.flatMap((x) => x.photos);
      for (const k of bandesResiduelles(bs.map((b) => b.cadre))) {
        const id = bs[k].id;
        if (!tr.photos[id]?.large || !libre(tr.planches[i]) || idsDe(tr.planches[i]).length < 3) continue;
        for (const vers of voisinesDe(tr, i, true)) {
          const t2 = clone();
          retirer(t2.planches[i], id);
          ajouter(t2.planches[vers], id, vers < i ? "droite" : "gauche", vers > i);
          out.push({ regle: "CG-36", debut: Math.min(i, vers), fin: Math.max(i, vers), t2, prise: null, recoit: vers, journal: () => deplacees.push({ photo: id, de: i, vers }) });
        }
      }
    });
    /* CG-35 : une bande vide en pied de page reçoit une photo couchée de la réserve, du même moment et du même chapitre */
    ps.planches.forEach((pp, i) => {
      for (const bd of pp.parties.flatMap((x) => x.bande_pied ?? [])) {
        if (!libre(tr.planches[i]) || !sousLePlafond(tr.planches, plafond)) continue;
        const x = reserveDe(tr, i, (y) => tientUneBande({ l: y.l, h: y.h }) && !!y.moment)[0];
        if (!x) continue;
        const t2 = clone();
        ajouter(t2.planches[i], x.id, t2.planches[i].type === "double" ? null : bd.page);
        if (t2.tri) { t2.tri.reserve = (t2.tri.reserve ?? []).filter((id) => id !== x.id); t2.tri.choisies = [...new Set([...(t2.tri.choisies ?? []), x.id])].sort(); }
        out.push({ regle: "CG-35", debut: i, fin: i, t2, prise: x.id, recoit: i, journal: () => reprises.push({ photo: x.id, vers: i, n: tr.planches[i].n, page: bd.page, bande: bd.h }) });
      }
    });
    /* CG-115 (CG-114) : un fond plein derrière une petite photo, ou une page d'ouverture qui ne porte qu'une date : la réserve du moment, une
       pleine page à la place, les deux pages en double, une photo du même jour d'une voisine */
    ps.magazine.planches.forEach((pl, i) => {
      const pt = tr.planches[i];
      if (!libre(pt)) return;
      const photosIci = ps.planches[i]?.parties.flatMap((x) => x.photos) ?? [];
      for (const cote of ["gauche", "droite"] as const) {
        const avecPhoto = photosIci.some((b) => pageDuCadreLD(b.cadre) === cote || (pageDuCadreLD(b.cadre) === null && pl.mode === "double"));
        if (!(pl.fond?.[cote] && !pt.fond?.[cote] && avecPhoto)) continue;
        const ici = (pt.type === "double" ? pt.photos ?? [] : pt[cote]?.photos ?? []).map((p) => p.id);
        const cand = reserveDe(tr, i, () => true);
        if (sousLePlafond(tr.planches, plafond)) for (const x of cand.slice(0, 2)) {
          const t2 = clone();
          ajouter(t2.planches[i], x.id, t2.planches[i].type === "double" ? null : cote);
          versChoisies(t2, x.id, null);
          out.push({ regle: "CG-115", debut: i, fin: i, t2, prise: x.id, recoit: i, journal: () => formes.push({ n: pt.n, i, cote, sorte: "ajout", photo: x.id, avant: null }) });
        }
        const pleine = cand.find((x) => pleinDef(x));
        if (ici.length === 1 && pleine) {
          const t2 = clone();
          const q = t2.planches[i];
          const rempl = <X extends { id: string; role: string }>(l?: X[] | null): X[] | undefined => l?.map((p) => (p.id === ici[0] ? { ...p, id: pleine.id, role: q.type !== "double" ? "pleine" : p.role } : p));
          q.photos = rempl(q.photos); if (q.gauche) q.gauche = { ...q.gauche, photos: rempl(q.gauche.photos) }; if (q.droite) q.droite = { ...q.droite, photos: rempl(q.droite.photos) };
          versChoisies(t2, pleine.id, ici[0]);
          out.push({ regle: "CG-115", debut: i, fin: i, t2, prise: pleine.id, recoit: null, journal: () => formes.push({ n: pt.n, i, cote, sorte: "remplacement", photo: pleine.id, avant: ici[0] }) });
        }
        if (pt.type === "pages" && (pt.gauche?.photos?.length ?? 0) > 0 && (pt.droite?.photos?.length ?? 0) > 0) {
          const t2 = clone();
          const q = t2.planches[i];
          q.type = "double"; q.gabarit = null;
          q.photos = [...(q.gauche?.photos ?? []), ...(q.droite?.photos ?? [])];
          q.textes = [...(q.gauche?.textes ?? []), ...(q.droite?.textes ?? [])];
          q.gauche = null; q.droite = null;
          out.push({ regle: "CG-115", debut: i, fin: i, t2, prise: null, recoit: null, journal: () => formes.push({ n: pt.n, i, cote, sorte: "double", photo: null, avant: null }) });
        }
        const jours = new Set(idsDe(pt).map((id) => P.get(id)?.date?.slice(0, 10)).filter((j): j is string => !!j));
        for (const j of voisinesDe(tr, i, false).filter((j) => idsDe(tr.planches[j]).length >= 3)) {
          const x = idsDe(tr.planches[j]).map((id) => P.get(id)).filter((y): y is Ph => !!y && !!y.date && jours.has(y.date.slice(0, 10)) && !prises.has(y.id)).sort((a, b) => a.s - b.s || (a.id < b.id ? -1 : 1))[0];
          if (!x) continue;
          const t2 = clone();
          retirer(t2.planches[j], x.id);
          ajouter(t2.planches[i], x.id, t2.planches[i].type === "double" ? null : cote);
          out.push({ regle: "CG-115", debut: Math.min(i, j), fin: Math.max(i, j), t2, prise: x.id, recoit: i, journal: () => formes.push({ n: pt.n, i, cote, sorte: "voisine", photo: x.id, avant: null, de: tr.planches[j].n }) });
        }
      }
    });
    /* CG-115 (CG-114), le cas que `libre` écarte : une page d'ouverture sans photo qui ne porte qu'une date reçoit une photo du moment
       (la réserve), comme `formeAvantFond` ; seul mouvement permis sur une ouverture */
    ps.magazine.planches.forEach((pl, i) => {
      const pt = tr.planches[i];
      if (i === 0 || !pt || pt.type === "page1" || pt.type === "derniere" || pt.idee !== "ouverture") return;
      if (!sousLePlafond(tr.planches, plafond)) return;
      const photosIci = ps.planches[i]?.parties.flatMap((x) => x.photos) ?? [];
      for (const cote of ["gauche", "droite"] as const) {
        const avecPhoto = photosIci.some((b) => pageDuCadreLD(b.cadre) === cote || (pageDuCadreLD(b.cadre) === null && pl.mode === "double"));
        if (avecPhoto) continue;
        const ecrits = [pl.double, pl.gauche, pl.droite].flatMap((d) => d?.textes ?? []).map((x) => x.contenu.trim()).filter(Boolean);
        if (ecrits.length && !ecrits.every(estUneDate)) continue;
        for (const x of reserveDe(tr, i, () => true).slice(0, 2)) {
          const t2 = clone();
          ajouter(t2.planches[i], x.id, t2.planches[i].type === "double" ? null : cote);
          versChoisies(t2, x.id, null);
          out.push({ regle: "CG-115", debut: i, fin: i, t2, prise: x.id, recoit: i, journal: () => formes.push({ n: pt.n, i, cote, sorte: "ajout", photo: x.id, avant: null }) });
        }
      }
    });
    /* CG-139 : puis les planches libres au coût local le plus haut, reposées avec leurs photos (le faisceau de la fenêtre, plus large) */
    const couts = ps.planches.map((pp, i) => ({ i, c: pp.parties.reduce((s, x) => s + x.score, 0) })).filter((x) => libre(tr.planches[x.i])).sort((a, b) => b.c - a.c || a.i - b.i);
    for (const { i } of couts.slice(0, 3)) out.push({ regle: "CG-139", debut: i, fin: i, t2: clone(), prise: null, recoit: null, journal: () => undefined });
    return out;
  };

  const vus = new Set<string>();
  let gain = true;
  while (gain) {
    gain = false;
    for (const mv of mouvementsDu(trame, pose, controle)) {
      if (essais >= RF.MOUVEMENTS_MAX || compteur() - ev0 >= RF.EVALUATIONS_MAX_REPARATION) break;
      if (mv.prise && prises.has(mv.prise)) continue;
      const cle = `${mv.regle}|${mv.debut}|${mv.fin}|${JSON.stringify(mv.t2.planches.slice(mv.debut, mv.fin + 1))}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      essais++;
      const r2 = poserFenetre(mv.t2, pose, mv.debut, mv.fin);
      if (!r2) continue;
      const c2 = controler(mv.t2, r2, r2.magazine);
      const avant = coutDeLaPose(pose) ?? Infinity, apres = coutDeLaPose(r2) ?? Infinity;
      const mieux = c2.fautes.length < controle.fautes.length || (c2.fautes.length === controle.fautes.length && apres < avant);
      const garde = mieux && (mv.recoit === null || herosGarde(pose, r2, mv.recoit));
      mouvements.push({ regle: mv.regle, debut: mv.debut, fin: mv.fin, garde, fautes: [controle.fautes.length, c2.fautes.length] });
      if (!garde) continue;
      mv.journal(controle, c2);
      if (mv.prise) prises.add(mv.prise);
      trame = mv.t2 as Tr; pose = r2; controle = c2; gain = true;
      break;
    }
    if (essais >= RF.MOUVEMENTS_MAX || compteur() - ev0 >= RF.EVALUATIONS_MAX_REPARATION) break;
  }
  return { trame, pose, controle, retours, deplacees, reprises, formes, restes, mouvements, essais };
}

/** M-14 : le compositeur ne jette JAMAIS à l'écran : une issue, ou une phrase qui dit la cause et le geste. */
export function composerSur(e: EntreeCompo, o: OptionsCompo = {}): IssueCompo {
  try {
    return { ok: true, r: composer(e, o) };
  } catch (err) {
    if (err instanceof ImpasseComposition) return { ok: false, phrase: err.phrase, cause: err.cause, geste: err.geste, technique: err.technique };
    const t = err instanceof Error ? err.message : String(err);
    return { ok: false, phrase: "La machine n'a pas pu composer ce magazine.", cause: "Une erreur de l'outil, pas de tes photos : rien n'a été changé.", geste: "Relance ; si ça recommence, dis-le avec la trace ci-dessous.", technique: t };
  }
}

export function composer(e0: EntreeCompo, o: OptionsCompo = {}): ResultatCompo {
  return composerAvecTrame(e0, o).resultat;
}

/** BANC A/B (03/12/2026) : la composition ET sa trame (ce que la pose a reçu), pour rejouer une planche sur d'autres formes
 *  (`Poseur.variantesDePlanche`). Le résultat est celui de `composer`, à l'identique. */
export function composerAvecTrame(e0: EntreeCompo, o: OptionsCompo = {}): { resultat: ResultatCompo; trame: Trame } {
  const memo = memoPose();
  /* 04/12 : la progression (« double i sur n »), comptée sur toutes les poses de la composition ; elle n'entre pas dans le résultat */
  let passe = 0;
  const surAvance = o.surAvance;
  const nouvellePasse = surAvance ? (): ((double: number, doubles: number) => void) => { passe += 1; const k = passe; return (double, doubles) => surAvance({ passe: k, double, doubles }); } : null;
  const r = composerUneFois(e0, null, memo, nouvellePasse);
  /* CG-120 (04/12, réglage `couvertureRetenueSeule`) : la couverture RETENUE a été retirée à la pose (visage coupé, titre illisible) : la
     suivante deviendrait active alors que ses photos sont restées au corps (CG-107), deux fautes M-10. Le magazine est recomposé UNE fois,
     la 1re de couverture refusée n'étant plus proposée en 1re ; la seconde pose n'est gardée que si elle a moins de fautes dures. */
  if (r.horsCouverture && e0.v2?.couvertureRetenueSeule) {
    const r2 = composerUneFois(e0, r.horsCouverture, memo, nouvellePasse);
    if (r2.sortie.resultat.controle.fautes.length < r.sortie.resultat.controle.fautes.length) {
      r2.sortie.resultat.decisions.push({ quoi: "couverture", ou: "retenue", detail: `CG-120 : la couverture retenue (1re ${[...r.horsCouverture].map((id) => e0.photos.find((p) => p.id === id)?.nom ?? id).join(", ")}) était retirée à la pose ; recomposé sans elle en 1re (fautes dures ${r.sortie.resultat.controle.fautes.length} → ${r2.sortie.resultat.controle.fautes.length})`, regles: ["CG-120", "CG-107"] });
      return r2.sortie;
    }
  }
  return r.sortie;
}

function composerUneFois(e0: EntreeCompo, horsCouverture: ReadonlySet<string> | null, memo: MemoPose = memoPose(), nouvellePasse: (() => (double: number, doubles: number) => void) | null = null): { sortie: { resultat: ResultatCompo; trame: Trame }; horsCouverture: ReadonlySet<string> | null } {
  let e = e0.v2 ? appliquerCorrections(e0) : e0;
  const journal: Decision[] = [];
  const devinee = devinerFiche(e.photos, e.voyage);
  const fiche0 = ficheEffective(e.fiche, devinee);
  /* M-15 : la taille n'est jamais demandée avant ; la machine la résout (choisie > commandée > M-09) */
  const tt = tailleACompose(fiche0.taille, e.pagesCommandees);
  const fiche = { ...fiche0, taille: tt.taille };
  /* v2 (décision 10) : l'occasion du questionnaire aide à deviner le thème quand ni la fiche ni le voyage ne le disent */
  /* CG-37 (03/12, réglage `dossierClient`) : l'occasion se lit case par case ; la phrase dit la case du client */
  const dossier = e.v2?.dossierClient ? lireDossierClient(fiche) : null;
  if (dossier && !fiche.theme && dossier.theme) { fiche.theme = dossier.theme.theme; journal.push({ quoi: "fiche", ou: "thème", detail: pourquoiTheme(dossier.theme), regles: ["N-54", "CG-37"] }); }
  if (e.v2 && !fiche.theme) { const t = themeDeLOccasion(fiche.occasion); if (t) { fiche.theme = t; journal.push({ quoi: "fiche", ou: "thème", detail: `deviné par l'occasion : ${t}`, regles: ["N-54", "D10"] }); } }
  /* CG-38 (03/12, réglage `dossierClient`) : le COUPLE. Le client a le dernier mot sur la machine ; l'atelier (fiche saisie) sur les deux */
  let couple: "client" | "machine" | null = null;
  if (dossier && !e.fiche.profil) {
    if (dossier.couple) { fiche.profil = "couple"; couple = "client"; journal.push({ quoi: "fiche", ou: "profil", detail: pourquoiCouple(dossier.couple), regles: ["CG-38"] }); }
    else if (!e.fiche.theme && profilDe(fiche, e.voyage, e.photos) !== "couple") {
      const d = coupleDevine(e.photos);
      if (d) { fiche.profil = "couple"; couple = "machine"; journal.push({ quoi: "fiche", ou: "profil", detail: pourquoiCoupleDevine(d.aDeux), regles: ["CG-38"] }); }
    }
  }
  journal.push({ quoi: "taille", ou: "magazine", detail: tt.origine === "commandee" ? `${tt.taille} pages : le nombre commandé` : tt.origine === "machine" ? "la machine propose : tout garder (M-09)" : `${tt.taille === "tout" ? "tout garder" : `${tt.taille} pages`} : choisi par l'atelier`, regles: ["M-15", "M-09"] });
  if (e.lectureDouteuse) journal.push({ quoi: "lecture", ou: "lecture IA", detail: `douteuse, non utilisée pour ${e.lectureDouteuse.photos} photos : ${e.lectureDouteuse.raison}`, regles: ["M-13"] });
  const profil = profilDe(fiche, e.voyage, e.photos);
  /* CG-39 (réglage `dossierClient`) : un couple, c'est deux personnes attendues ; les autres visages sont des passants (DA-11) */
  const enCouple = !!dossier && profil === "couple";
  if (enCouple && e.v2) {
    if (!e.fiche.personnes) fiche.personnes = 2;
    if (!e.v2.passants) e = { ...e, v2: { ...e.v2, passants: true } };
    journal.push({ quoi: "fiche", ou: "personnes", detail: `deux personnes attendues (${couple === "client" ? "vous voyagiez en couple" : couple === "machine" ? "couple deviné" : "profil couple"}) : les autres visages sont des passants`, regles: ["CG-39", "DA-11"] });
  }
  const sobre = sobreDe(fiche, profil, e.voyage);
  journal.push({ quoi: "fiche", ou: "profil", detail: `${profil}${fiche.theme ? `, thème ${fiche.theme}` : ""}${e.fiche.theme ? " (saisi)" : ""}`, regles: ["PROFILS"] });
  journal.push({ quoi: "fiche", ou: "sobriété", detail: sobre ? "sobre : aucun cadre tourné, aucun timbre" : "stylisée", regles: ["M-06"] });
  const chap = chapitrer(e.photos, fiche, e.voyage);
  /* les étapes saisies recoupent le temps : les lieux de l'IA (numérotés sur les chapitres du voyage) ne valent plus */
  const lieux = chap.fiche.size ? null : e.lieux;
  const P = charger(e, lieux, chap.chapitreDe);
  /* CG-140 à CG-142 (réglage `lieuGpsEtVue`) : pour chaque photo qui porte un nom (lu ou vu) ou dont un lieu connu proche est retenu, le
     lieu retenu et pourquoi ; c'est lui seul qui sert aux titres, légendes et noms au pli (`lieuSur`, `nomLuDe`) */
  if (e.v2?.lieuGpsEtVue) for (const p of e.photos) {
    const r = lieuRetenu(p);
    if (!p.ia?.lieuLu?.trim() && !p.ia?.lieuVu && !r.nom) continue;
    journal.push({ quoi: p.nom, ou: "lieu par le GPS et la vue", detail: r.nom ? `retenu : ${r.raison}` : `refusé : ${r.raison}`, regles: r.regles });
  }
  /* CG-40 (réglage `dossierClient`, couple) : un selfie à deux vaut une photo de personnes */
  if (enCouple) {
    const selfies = [...P.values()].filter((x) => x.sujet !== "personnes" && selfieADeux(x.v2?.ia, x.visages.length));
    for (const x of selfies) x.sujet = "personnes";
    if (selfies.length) journal.push({ quoi: "personnes", ou: "lot", detail: `${selfies.length} selfie(s) à deux comptés comme des photos de vous deux (${selfies.map((x) => x.nom).join(", ")})`, regles: ["CG-40"] });
  }
  /* CG-41 (réglage `dossierClient`) : les activités écrites deviennent des indices, seulement sur les photos qui les montrent */
  if (dossier?.activites.length && e.v2) {
    const ecrites = dossier.activites.map((a) => a.id);
    const n = new Map<string, number>();
    for (const x of P.values()) {
      const a = activiteMontree(x.v2?.ia, ecrites);
      if (!a || x.ecart) continue;
      const nom = dossier.activites.find((y) => y.id === a)!.nom;
      x.v2!.activite = nom;
      n.set(a, (n.get(a) ?? 0) + 1);
    }
    for (const a of dossier.activites) journal.push({ quoi: "activité", ou: a.nom, detail: pourquoiActivite(a, n.get(a.id) ?? 0) + ((n.get(a.id) ?? 0) ? " : elles sortent en dernier si la place manque" : " : aucune photo ne la montre, rien ne change"), regles: ["CG-41"] });
  }
  /* CG-83 à CG-87 (réglage `recit`) : le récit du séjour : trajets, nuits, base, classe des jours, forme ; les chapitres au temps ET au lieu
     (forme en étoile ou en itinérance), sinon au temps (N-32, sans le voyage lu) ; leurs titres et leurs choix. Les étapes saisies priment. */
  let recit: Recit | null = null;
  const titresRecit = new Map<number, { titre: string; choix: ChoixTitre[]; raison: string }>();
  if (e.v2?.recit && !chap.fiche.size) {
    const vivants = [...P.values()].filter((x) => !x.ecart);
    const PR = new Map(vivants.map((x) => [x.id, versRecit(x)]));
    recit = lireLeRecit([...PR.values()], REGLAGES_COMPO.CHAPITRES_MAX);
    for (const ph of recit.phrases) journal.push({ quoi: "récit", ou: ph.slice(0, 5), detail: ph, regles: [ph.slice(0, 5)] });
    let de: Map<string, number>;
    if (recit.chapitres.length) {
      de = new Map();
      for (const c of recit.chapitres) { for (const id of c.photos) de.set(id, c.numero); titresRecit.set(c.numero, { titre: c.titre, choix: c.choix, raison: c.raison }); }
    } else {
      /* repli honnête : au temps (N-32), sans le voyage lu ; les titres disent la date, le jour, le moment */
      const tps = chapitrer(e.photos, fiche, null);
      de = tps.chapitreDe;
      const prises = new Set<string>();
      for (const num of [...tps.nom.keys()].sort((a, b) => a - b)) {
        const ids = [...de].filter(([id, n]) => n === num && PR.has(id)).map(([id]) => id);
        if (ids.length) titresRecit.set(num, titreAuTemps(ids, recit, PR, prises));
      }
      journal.push({ quoi: "récit", ou: "CG-86", detail: `CG-86 : séjour ${recit.forme} : chapitres au temps (N-32), ${titresRecit.size} chapitre(s) : ${[...titresRecit].map(([n, r]) => `${n} « ${r.titre} »`).join(", ")}`, regles: ["CG-86", "N-32"] });
    }
    chap.nom.clear();
    for (const [n, r] of titresRecit) chap.nom.set(n, r.titre);
    /* une photo que le récit n'a pas rangée (sans date) suit sa voisine de dépôt */
    const ordre = e.photos.map((p) => p.id);
    for (const x of P.values()) {
      let n = de.get(x.id);
      for (let d = 1; n === undefined && d < ordre.length; d++) n = de.get(ordre[x.ordre - d] ?? "") ?? de.get(ordre[x.ordre + d] ?? "");
      if (n !== undefined) { x.chap = n; x.chapSource = "récit du séjour (CG-86)"; }
    }
  }
  let selV2: ReturnType<typeof entonnoirV2> | null = null;
  if (e.v2) {
    const coeurs = new Set([...(e.marques?.coeurs ?? []), ...(fiche.preferees ?? [])]);
    const sorties = new Set(e.corrections?.marques?.sorties ?? []);
    for (const x of P.values()) { if (coeurs.has(x.id)) x.v2!.coeur = true; if (sorties.has(x.id)) x.v2!.sortie = true; }
    /* CG-94, CG-96, CG-105 (réglages `notesJustes`, `coupesSures`) : la netteté du sujet, les défauts non enlevables */
    if (e.v2.notesJustes || e.v2.coupesSures) {
      const mesures = new Map(e.photos.filter((p) => typeof p.netteteSujetMesuree === "number").map((p) => [p.id, { valeur: p.netteteSujetMesuree!, source: p.netteteSujetSource ?? null }]));
      appliquerNotesJustes(P, mesures, journal, { notes: !!e.v2.notesJustes, coupes: !!e.v2.coupesSures });
    }
    /* DA-11, DA-12 (01/12) : seulement quand leur réglage est actif */
    selV2 = entonnoirV2(P, fiche.personnes, journal, {
      ...(e.v2.passants && profil === "couple" ? { groupeProfil: REGLAGES_V2.GROUPE_COUPLE } : {}), ...(e.v2.plancherNote ? { plancherNote: true } : {}),
      ...(dossier?.activites.length ? { activites: true } : {}), ...(e.v2.notesJustes ? { notesJustes: true } : {}),
    });
  }
  const { cand } = selV2 ?? entonnoir(P, e.piles, journal);
  /* N-61 (18/11 au soir) : un chapitre minuscule ne coûte pas une double d'ouverture : il se fond dans son voisin */
  if (e.v2) fondreChapitresMinuscules(P, cand, chap.nom, journal);
  /* N-62 (18/11 au soir, recette réelle : 44 pages pour 50 photos) : quand la machine propose la taille, c'est celle qui TIENT la densité
     visée du profil (N-48b) sur les photos gardées, au multiple de 4, dans les tailles que le produit sait vendre ; « tout garder » reste
     proposé à côté. La composition tient ensuite cette taille en densifiant (N-47b) ; la réserve « pas de place » n'est que le dernier recours */
  if (e.v2 && tt.origine === "machine") {
    const d = densiteVisee(profil, sobre, fiche.ambiance === "stylise");
    const p = tailleDeLaMachine(cand.length, d);
    fiche.taille = p;
    tt.taille = p;
    journal.push({ quoi: "taille", ou: "magazine", detail: `la machine propose ${p} pages : ${cand.length} photos gardées à ${d.toFixed(2)} photos par double (densité visée du profil), entre ${REGLAGES_V2.VENDABLE_MIN} et ${REGLAGES_V2.VENDABLE_MAX} pages`, regles: ["N-62", "N-48b", "M-15"] });
  }
  /* M-14 : pas de quoi composer : la cause en clair, et le geste */
  if (cand.length < REGLAGES_COMPO.PHOTOS_MIN) {
    const tous = [...P.values()];
    const n = (f: (x: (typeof tous)[number]) => boolean) => tous.filter(f).length;
    const causes = ([
      [n((x) => x.ecart?.[1] === "atelier"), "écartée par l'atelier", "écartées par l'atelier"],
      [n((x) => !!x.ecart && x.ecart[1] !== "atelier"), "floue, doublon ou rafale", "floues, doublons ou rafales"],
      [n((x) => x.reserve?.[1].startsWith("S-025") ?? false), "jugée faible à la lecture", "jugées faibles à la lecture"],
      [n((x) => x.reserve?.[1] === "M-09"), "à note trop basse", "à note trop basse"],
      [n((x) => x.reserve?.[1].startsWith("S-017") ?? false), "trop petite pour l'impression", "trop petites pour l'impression"],
    ] as const).filter(([k]) => k > 0).map(([k, un, plus]) => `${k} ${k > 1 ? plus : un}`);
    throw new ImpasseComposition(
      cand.length ? `Seulement ${cand.length} photo${cand.length > 1 ? "s" : ""} utilisable${cand.length > 1 ? "s" : ""} : pas de quoi faire un magazine.` : "Aucune photo utilisable : pas de quoi faire un magazine.",
      `Sur ${tous.length} photos : ${causes.join(", ") || "aucune n'est lisible"}.`,
      causes.some((c) => c.includes("lecture")) ? "Relis les photos, ou garde à la main celles qui comptent, puis relance." : "Garde à la main les photos qui comptent, puis relance.",
      `${cand.length} candidates sur ${tous.length} (minimum ${REGLAGES_COMPO.PHOTOS_MIN})`,
    );
  }
  const couleurs = accordsDeCouleur(e, e.v2?.couleurUnique ? { ambiance: fiche.ambiance, gardees: new Set(cand.map((x) => x.id)) } : undefined);
  /* CG-58 (réglage `typoProfil`) : la paire d'après le profil et le niveau graphique ; sinon la paire du profil (T-13), à l'octet */
  const choixPaire = e.v2?.typoProfil ? paireDuMagazine(profil, e.v2.niveauGraphique, PAIRE_DU_PROFIL[profil]) : null;
  if (choixPaire) journal.push({ quoi: "style", ou: "paire", detail: choixPaire.raison, regles: ["CG-58"] });
  const style = styleDe(e, choixPaire?.paire ?? PAIRE_DU_PROFIL[profil], couleurs?.retenu ?? null);
  const parLieux = fiche.theme === "road_trip" || (!fiche.theme && e.voyage?.type === "road_trip");
  /* v2 (V2-TXT-03) : le titre du client d'abord (le seul texte qu'on n'invente pas), puis le lieu corrigé à la main (même hors v2),
     puis le lieu lu (`lieuDuVoyage` : la région unique, sinon le pays, déjà résolu dans `voyage.pays`), puis le nom du projet */
  /* CG-42 (réglage `couvertures`) : le mot-titre tiré du titre du client (ses mots génériques et son année retirés), sinon le lieu ; l'année à part */
  const motCouv = e.v2?.couvertures ? motTitreDuClient(fiche.titreClient, lieuDuVoyage({ corrige: fiche.pays, pays: e.voyage?.pays }), [...new Set(e.photos.filter((p) => p.date && !p.ecart).map((p) => Number(p.date!.slice(0, 4))))], e.titre) : null;
  if (motCouv) journal.push({ quoi: "couverture", ou: "mot-titre", detail: motCouv.raison, regles: ["CG-42", "CG-48"] });
  const motTitre = motCouv?.mot || lieuDuVoyage({ titre: e.v2 ? fiche.titreClient : null, corrige: fiche.pays, pays: e.voyage?.pays }) || e.titre.trim();
  /* C22 (30/11) : le modèle de couverture préféré à la commande met son gabarit en tête de la première proposition (lecture de l'atelier,
     à confirmer par Mathias) ; inconnu, « aucune » ou absent : rien ne change */
  const gabaritModele = gabaritDuModele(e.modeleCouverture);
  if (gabaritModele) journal.push({ quoi: "couverture", ou: "modèle du client", detail: `« ${String(e.modeleCouverture).trim()} » : ${gabaritModele} en tête de la première proposition (lecture de l'atelier, à confirmer)`, regles: ["C22"] });
  const ctxCouvertures = !!motCouv;
  const t = construireTrame({
    P, cand, chapNom: chap.nom, chapFiche: chap.fiche, parLieux, lieux: lieux ? { chapitres: recit ? {} : lieux.chapitres, ancre: lieux.ancre } : null,
    ...(recit ? { recit: { titres: titresRecit, trajets: new Set(recit.trajets) } } : {}),
    ...(e.v2?.couverturesDabord && tt.origine === "machine" ? { tailleMachine: (n: number) => tailleDeLaMachine(n, densiteVisee(profil, sobre, fiche.ambiance === "stylise")) } : {}),
    fiche, titre: e.titre.trim(), motTitre, profil, sobre, style, couverture: e.couverture ?? null, gabaritModele, ...(enCouple ? { couple: true } : {}), ...(horsCouverture ? { horsCouverture } : {}),
    ...(motCouv ? { couvertures: { mot: motCouv.mot, annee: motCouv.annee, ...(e.v2?.couverturesV3 ? { lumiere: lumiereDesPhotos(e.photos, e.luminances) } : {}) } } : {}),
    v2: e.v2 && selV2 ? { reglages: e.v2, profil: PARAMETRES_PROFIL[profil], groupe: selV2.groupe, ordreDeSortie: selV2.ordreDeSortie, stylise: fiche.ambiance === "stylise" } : null,
  }, journal);

  /* CG-81 : la taille recomptée sur le corps */
  if (t.tailleCorps !== undefined) { tt.taille = t.tailleCorps; fiche.taille = t.tailleCorps; }
  /* CG-26 : l'accord retenu va à la pose (le fond de chaque double) */
  if (couleurs?.retenu) {
    const r = couleurs.retenu;
    t.trame.accords = { ...(t.trame.accords ?? {}), couleur: { id: r.id, nom: r.nom, clair: r.roles.clair, profond: r.roles.profond, fondClair: !!e.v2?.accords?.fondClair } };
    journal.push({ quoi: "couleurs", ou: "magazine", detail: `accord « ${r.nom} » (${r.id}, ${r.niveau}) retenu parmi ${couleurs.candidats.map((c) => c.id).join(", ")} : ${r.raison}`, regles: ["CG-25"] });
    if (couleurs.raison) journal.push({ quoi: "couleurs", ou: "goût", detail: couleurs.raison, regles: ["CG-73"] });
  }
  /* 04/12 (temps de l'éditeur) : une mémoire des recadrages pour toutes les poses de cette composition, CG-120 compris (`MemoPose`, sortie identique) */
  const poserTrame = (tr: Trame): ResultatPose => { const r = new Poseur(tr, e.luminances, e.quand, memo, nouvellePasse ? nouvellePasse() : null).poser(); sansCadreVidePage1(r.magazine); return r; };
  let pose = poserTrame(t.trame);
  /* CG-137 à CG-139 (réglage `reparationLocale`, avec `faisceau`) : la réparation locale, À LA PLACE des quatre passes ci-dessous (CG-27,
     CG-36, CG-35, CG-115) ; leurs journaux sont écrits comme avant, depuis les mouvements gardés */
  const poserFenetre = (tr: Trame, ancienne: ResultatPose, debut: number, fin: number): ResultatPose | null => {
    const r = new Poseur(tr, e.luminances, e.quand, memo, nouvellePasse ? nouvellePasse() : null).poserFenetre(ancienne, debut, fin);
    if (r) sansCadreVidePage1(r.magazine);
    return r;
  };
  const rep = t.trame.reparationLocale && t.trame.faisceau
    ? reparerLocalement(t.trame, pose, controler(t.trame, pose, pose.magazine), poserFenetre, P, e.v2?.formeAvantFond ? PARAMETRES_PROFIL[profil].plafond : null, () => memo.evaluations ?? 0)
    : null;
  if (rep) {
    const gardes = rep.mouvements.filter((m) => m.garde);
    journal.push({ quoi: "réparation", ou: "magazine", detail: `réparation locale : ${rep.essais} mouvement(s) essayé(s), ${gardes.length} gardé(s)${gardes.length ? ` (${gardes.map((m) => `${m.regle} planches ${m.debut}${m.fin !== m.debut ? `-${m.fin}` : ""}, fautes ${m.fautes[0]} → ${m.fautes[1]}`).join(" ; ")})` : ""} (CG-137)`, regles: ["CG-137", "CG-138", ...new Set(gardes.map((m) => m.regle))] });
  }
  /* CG-27 (C25, réglage `accords.retour`) : une double qui garde une faute dure cède une photo, si le magazine y gagne */
  let retours: NonNullable<ResultatAccords["retours"]> | null = null;
  if (e.v2?.niveauGraphique && e.v2.accords?.retour) {
    const r = rep ? { trame: rep.trame, pose: rep.pose, retours: rep.retours, essais: rep.mouvements.filter((m) => m.regle === "CG-27").length } : retourSelection(t.trame, pose, controler(t.trame, pose, pose.magazine), poserTrame);
    retours = r.retours;
    if (r.retours.length) {
      t.trame = r.trame; pose = r.pose;
      for (const m of r.retours) {
        const x = P.get(m.photo);
        const nomP = x?.nom ?? m.photo;
        const pt = t.trame.planches.find((p) => p.n === m.de);
        if (m.vers === "réserve") { if (x) x.reserve = ["utilisable ailleurs : sa double n'avait aucune forme sans faute", "CG-27"]; t.place.delete(m.photo); t.lieu.delete(m.photo); }
        else { const pv = t.trame.planches.find((p) => p.n === m.vers); t.place.set(m.photo, `double ${m.vers} (${pv?.idee ?? ""})`); t.lieu.set(m.photo, { n: Number(m.vers), type: String(pv?.type ?? "double"), idee: String(pv?.idee ?? ""), role: "satellite" }); }
        const dd = t.doubles.find((d) => d.planche === m.de);
        const dit = `${nomP} ${m.vers === "réserve" ? "mise en réserve « utilisable ailleurs »" : `cédée à la double ${m.vers}`} : ${m.faute} (fautes ${m.fautesAvant} → ${m.fautesApres})`;
        if (dd) { dd.phrase = `${dd.phrase} ; ${dit}`; dd.regles = [...new Set([...dd.regles, "CG-27"])]; }
        journal.push({ quoi: `planche ${m.de}`, ou: pt?.idee ? String(pt.idee) : "double", detail: dit, regles: ["CG-27"] });
      }
    } else journal.push({ quoi: "retour", ou: "magazine", detail: `aucun retour ne baisse les fautes (${r.essais} essai${r.essais > 1 ? "s" : ""})`, regles: ["CG-27"] });
  }
  /* CG-36 (réglage `geometrie`) : une vue ouverte en bande résiduelle part sur la double voisine, si le magazine y gagne */
  if (t.trame.geometrie) {
    const r = rep ? { trame: rep.trame, pose: rep.pose, deplacees: rep.deplacees, essais: rep.mouvements.filter((m) => m.regle === "CG-36").length } : deplacerLesVues(t.trame, pose, controler(t.trame, pose, pose.magazine), poserTrame);
    for (const m of r.deplacees) {
      const x = P.get(m.photo);
      const pv = r.trame.planches[m.vers], pd = r.trame.planches[m.de];
      t.place.set(m.photo, `double ${pv?.n ?? m.vers} (${pv?.idee ?? ""})`);
      t.lieu.set(m.photo, { n: Number(pv?.n ?? m.vers), type: String(pv?.type ?? "double"), idee: String(pv?.idee ?? ""), role: "satellite" });
      const dit = `${x?.nom ?? m.photo} : vue ouverte en bande résiduelle sous une grande verticale ; elle passe sur la double ${pv?.n ?? m.vers} (CG-36)`;
      for (const n of [pd?.n, pv?.n]) { const dd = t.doubles.find((d) => d.planche === n); if (dd) { dd.phrase = `${dd.phrase} ; ${dit}`; dd.regles = [...new Set([...dd.regles, "CG-36"])]; } }
      journal.push({ quoi: `planche ${pd?.n ?? m.de}`, ou: pd?.idee ? String(pd.idee) : "double", detail: dit, regles: ["CG-36"] });
    }
    if (r.deplacees.length) { t.trame = r.trame; pose = r.pose; }
    else if (r.essais) journal.push({ quoi: "vues", ou: "magazine", detail: `aucune double voisine ne prend la vue en bande résiduelle sans faute de plus (${r.essais} essai${r.essais > 1 ? "s" : ""}) (CG-36)`, regles: ["CG-36"] });
  }
  /* CG-35 (réglage `geometrie`) : une bande vide qu'aucun cadre n'a prise reçoit une photo de la réserve, si le magazine y gagne */
  if (t.trame.geometrie) {
    const r = rep ? { trame: rep.trame, pose: rep.pose, reprises: rep.reprises, essais: rep.mouvements.filter((m) => m.regle === "CG-35").length } : repriseDeLaReserve(t.trame, pose, controler(t.trame, pose, pose.magazine), poserTrame, P, e.v2?.formeAvantFond ? PARAMETRES_PROFIL[profil].plafond : null);
    for (const m of r.reprises) {
      const x = P.get(m.photo);
      const pv = r.trame.planches[m.vers];
      t.place.set(m.photo, `double ${m.n} (${pv?.idee ?? ""})`);
      t.lieu.set(m.photo, { n: Number(m.n), type: String(pv?.type ?? "double"), idee: String(pv?.idee ?? ""), role: "satellite" });
      const dd = t.doubles.find((d) => d.planche === m.n);
      const dit = `${x?.nom ?? m.photo} reprise de la réserve pour les ${m.bande} mm de blanc de la page ${m.page} (CG-35)`;
      if (dd) { dd.phrase = `${dd.phrase} ; ${dit}`; dd.regles = [...new Set([...dd.regles, "CG-35"])]; }
      journal.push({ quoi: `planche ${m.n}`, ou: pv?.idee ? String(pv.idee) : "double", detail: dit, regles: ["CG-35"] });
    }
    if (r.reprises.length) { t.trame = r.trame; pose = r.pose; }
    else if (r.essais) journal.push({ quoi: "reprise", ou: "magazine", detail: `aucune photo de la réserve ne ferme une bande vide sans faute de plus (${r.essais} essai${r.essais > 1 ? "s" : ""}) (CG-35)`, regles: ["CG-35"] });
  }
  /* CG-115 (réglage `formeAvantFond`) : une page à fond plein derrière une petite photo cherche d'abord une autre forme */
  if (e.v2?.formeAvantFond) {
    const r = rep ? { trame: rep.trame, pose: rep.pose, formes: rep.formes, restes: rep.restes } : formeAvantFond(t.trame, pose, controler(t.trame, pose, pose.magazine), poserTrame, P, PARAMETRES_PROFIL[profil].plafond);
    for (const m of r.formes) {
      const x = m.photo ? P.get(m.photo) : null;
      const pv = r.trame.planches[m.i];
      if (m.photo) { t.place.set(m.photo, `double ${m.n} (${pv?.idee ?? ""})`); t.lieu.set(m.photo, { n: Number(m.n), type: String(pv?.type ?? "double"), idee: String(pv?.idee ?? ""), role: m.sorte === "remplacement" ? "pleine" : "satellite" }); }
      if (m.avant) { const y = P.get(m.avant); if (y) y.reserve = [`remplacée par ${x?.nom ?? m.photo} : elle restait petite devant un fond plein`, "CG-115"]; t.place.delete(m.avant); t.lieu.delete(m.avant); }
      const dit = m.sorte === "voisine" ? `${x?.nom ?? m.photo} (même jour) quitte la double ${m.de} pour la page ${m.cote} : une autre forme plutôt qu'un fond plein derrière une petite photo ou une page qui ne porte qu'une date (CG-115)`
        : m.sorte === "ajout" ? `${x?.nom ?? m.photo} (même moment, de la réserve) rejoint la page ${m.cote} : une autre forme plutôt qu'un fond plein derrière une petite photo ou une page qui ne porte qu'une date (CG-115)`
        : m.sorte === "remplacement" ? `${x?.nom ?? m.photo} (même moment, pleine page) prend la place de ${P.get(m.avant ?? "")?.nom ?? m.avant} sur la page ${m.cote} : plutôt qu'un fond plein derrière une petite photo (CG-115)`
          : `les deux pages deviennent une double : plutôt qu'un fond plein derrière une petite photo (CG-115)`;
      const dd = t.doubles.find((d) => d.planche === m.n);
      if (dd) { dd.phrase = `${dd.phrase} ; ${dit}`; dd.regles = [...new Set([...dd.regles, "CG-115"])]; }
      journal.push({ quoi: `planche ${m.n}`, ou: pv?.idee ? String(pv.idee) : "double", detail: dit, regles: ["CG-115"] });
    }
    for (const x of r.restes) journal.push({ quoi: `planche ${x.n}`, ou: "fond", detail: `page ${x.cote} : le fond reste derrière une petite photo : ${x.raison} (CG-115, dernier recours)`, regles: ["CG-115"] });
    if (r.formes.length) { t.trame = r.trame; pose = r.pose; }
  }
  /* CG-137 : la trame et la pose réparées, quels que soient les mouvements gardés (CG-139 compris) */
  if (rep) { t.trame = rep.trame; pose = rep.pose; }
  /* M-13 : les marques de l'atelier restent dans le tri du magazine proposé : ses coups de cœur restent des coups de cœur, ses gardées
     restent gardées (même hors des pages), aucune ne passe en réserve */
  if (e.marques && pose.magazine.tri) {
    const tri = pose.magazine.tri;
    const connues = new Set(Object.keys(pose.photosTable));
    const coeurs = e.marques.coeurs.filter((id) => connues.has(id));
    const gardees = new Set(e.marques.gardees.filter((id) => connues.has(id) && !coeurs.includes(id)));
    const ecartees = new Set(tri.ecartees);
    const choisies = [...new Set([...tri.choisies.filter((id) => !coeurs.includes(id)), ...[...gardees].filter((id) => !ecartees.has(id))])].sort();
    const garde = new Set([...coeurs, ...choisies]);
    pose.magazine.tri = { ...tri, choisies, ...(coeurs.length ? { coupsDeCoeur: coeurs } : {}) };
    const reserve = (tri.reserve ?? []).filter((id) => !garde.has(id));
    if (reserve.length) pose.magazine.tri.reserve = reserve; else delete pose.magazine.tri.reserve;
  }
  /* « magazine de A à Z » (03/12) : ce qui se règle sur le magazine POSÉ, chacun derrière son réglage (absent = rien ne change) */
  const apres = apresLaPose(e, pose, style, t.trame, journal);
  const jet: PremierJet = {
    format: FORMAT_PREMIER_JET, version: VERSION_PREMIER_JET, magazine: pose.magazine, photos: pose.photosTable,
    ...(Object.keys(pose.raisons).length ? { raisons: pose.raisons } : {}),
  };
  const relu = lirePremierJet(JSON.stringify(jet));
  if (!relu.ok) throw new ImpasseComposition("La proposition n'a pas pu être chargée.", "La machine a fabriqué une mise en page que l'éditeur refuse : une erreur de l'outil, rien n'a été changé.", "Relance ; si ça recommence, dis-le avec la trace ci-dessous.", `premier jet refusé par l'éditeur : ${relu.phrase}`);
  const controle = controler(t.trame, pose, pose.magazine);
  if (!pose.magazine.couverture && t.propositions.length) controle.signaux.push({ faute: "couverture non posée", ou: "couverture", detail: "aucune proposition ne passe sans couper un visage", regle: "P3-03" });

  /* les décisions de la pose, chacune avec sa règle */
  for (const p of pose.planches) for (const x of p.parties) for (const ec of [...x.ecarts]) journal.push({ quoi: `planche ${p.n}`, ou: x.gabarit, detail: ec, regles: reglesDe(ec, "P-08") });
  for (const ec of pose.ecarts) journal.push({ quoi: "pose", ou: "magazine", detail: ec, regles: reglesDe(ec, "P-08") });
  for (const c of pose.couvertures) for (const ec of c.ecarts) journal.push({ quoi: "couverture", ou: c.gabarit ?? "", detail: ec, regles: reglesDe(ec, "P-19") });

  /* M-02 : posées, couverture, réserve, écartées, chacune avec sa raison */
  const dansMag = new Set(pose.magazine.planches.flatMap((p) => [p.double, p.gauche, p.droite]).flatMap((d) => d?.photos.map((a) => a.photoId) ?? []).filter((x): x is string => !!x));
  const enCouverture = new Set((pose.magazine.couverture?.photos ?? []).map((a) => a.photoId).filter((x): x is string => !!x));
  const photos: PhotoChoisie[] = [];
  const pagesCompo = 2 * (pose.magazine.planches.length - 1);
  for (const x of P.values()) {
    const v2 = x.v2 ? { ...(x.v2.notes ? { notes: x.v2.notes } : {}), ...(x.v2.cause ? { cause: x.v2.cause } : {}), ...(x.v2.placement ? { placement: x.v2.placement } : {}), ...(x.v2.serie ? { serie: `${x.v2.serie.id} · ${x.v2.serie.type}${x.v2.serie.elue ? " · l'élue" : ""}` } : {}) } : {};
    const base = { id: x.id, chapitre: x.chap, note: x.s, ...v2 };
    /* E (18/11) : la raison en mots d'atelier ; la raison technique reste dans `detail` */
    if (x.ecart) photos.push({ ...base, etat: "ecartee", raison: motLaissee(x.ecart[0], pagesCompo), detail: x.ecart[0], regles: x.ecart[1].split(/,\s*/) });
    else if (dansMag.has(x.id)) photos.push({ ...base, etat: "posee", raison: motPlace(t.lieu.get(x.id)), detail: t.place.get(x.id) ?? "posée", regles: x.regles, place: t.place.get(x.id) });
    else if (enCouverture.has(x.id)) photos.push({ ...base, etat: "couverture", raison: "En couverture", detail: "en couverture", regles: ["M-03", "M-04", "M-10"] });
    else {
      const r = x.reserve ?? (t.nommees.has(x.id) ? ["proposée en couverture, gardée hors de l'intérieur", "M-10"] : ["laissée par la composition : aucune double ne la tenait", "P-02"]);
      photos.push({ ...base, etat: "reserve", raison: x.gardee && !x.reserve ? "Gardée par l'atelier, pas de place cette fois" : motLaissee(r[0], pagesCompo), detail: r[0], regles: r[1].split(/,\s*/) });
    }
  }
  const compte: Record<EtatPhoto, number> = { posee: 0, couverture: 0, reserve: 0, ecartee: 0 };
  for (const p of photos) compte[p.etat]++;
  const premiere = t.propositions[0];
  /* C22 : chaque proposition de la trame, ce que la pose en a fait (même ordre : `pose.couvertures[i]` vient de `t.propositions[i]`) */
  const proposees = pose.magazine.couverturesProposees ?? [];
  const propositionsCouverture: PropositionCouvertureCompo[] = pose.couvertures.map((c, i) => {
    const tp = t.propositions[i];
    const k = c.couverture ? proposees.indexOf(c.couverture) : -1;
    const place: PropositionCouvertureCompo["place"] = !c.couverture ? "retiree" : c.couverture === pose.magazine.couverture ? "active" : "proposee";
    /* les photos que la pose a vraiment prises (une proposition reposée pour un gabarit neuf a pu laisser une photo de 4e) */
    const surFace = (f: string) => c.photos.filter((b) => b.role === f).map((b) => b.id);
    const raison = [tp?.raison ?? "", c.ajustee ?? "", ...(c.couverture ? apres.phrasesCouverture.get(c.couverture) ?? [] : [])].filter(Boolean).join(" ; ");
    return { type: c.type, gabarit: c.gabarit, raison, place, ...(place === "proposee" && k >= 0 ? { index: k } : {}), premiere: c.couverture ? surFace("premiere") : tp?.premiere ?? [], quatrieme: c.couverture ? surFace("quatrieme") : tp?.quatrieme ?? [] };
  });
  const resultat: ResultatCompo = {
    jet, pages: pagesCompo, taille: tt.taille, origineTaille: tt.origine,
    ajustement: t.ajustement ? { ...t.ajustement, phrase: phraseAjustement(t.ajustement.demandee, t.ajustement.obtenue, t.ajustement.photos) } : null,
    profil, sobre, chapitres: t.chapitres,
    decisions: journal, selection: { photos, compte }, controle,
    ...(e.v2 ? { version: 2 as const, doubles: t.doubles, paires: t.paires } : {}),
    ...(e.v2?.recadrage && e.v2.recadrage !== "aucun" ? { zones: Object.fromEntries([...P.values()].filter((x) => x.v2?.zone21).map((x) => [x.id, { coeur: x.v2!.zone21!.coeur ?? x.v2!.zone21!.zone, air: x.v2!.zone21!.zone, toutLeCadre: x.v2!.zone21!.toutLeCadre, recadrable: !!x.v2!.recadrable, conseil: x.v2!.conseil ?? null, ...(x.v2!.proteges ? { proteges: x.v2!.proteges.raison } : {}) }])) } : {}),
    couverture: pose.magazine.couverture && premiere ? { premiere: premiere.premiere, quatrieme: premiere.quatrieme ?? [] } : null,
    propositionsCouverture,
    gabarits: gabaritsRetenus(pose.planches),
    ...(recit ? { recit: {
      forme: recit.forme, raisonForme: recit.raisonForme, sansGps: recit.sansGps, trajets: [...recit.trajets],
      base: recit.base ? { nom: recit.base.nom, preuve: recit.base.preuve, raison: recit.base.raison } : null,
      jours: recit.jours.map((j) => ({ jour: j.jour, rang: j.rang, classe: j.classe, nuit: `${j.nuit.sorte} : ${j.nuit.preuve}`, raison: j.raison, photos: j.photos.length })),
      chapitres: [...titresRecit].map(([numero, r]) => ({ numero, jours: recit!.chapitres.find((c) => c.numero === numero)?.jours ?? [], sorte: recit!.chapitres.find((c) => c.numero === numero)?.sorte ?? "temps", titre: r.titre, raison: r.raison })),
    } } : {}),
    ...(t.titres ? { titres: titresApresLaPose(t.titres, apres.titresChanges) } : {}),
    ...(couleurs || retours ? { accords: {
      ...(couleurs ? { candidats: couleurs.candidats.map((c) => ({ id: c.id, nom: c.nom, niveau: c.niveau, famille: c.famille, note: c.note, raison: c.raison, inversionTient: c.inversionTient, roles: { ...c.roles } })), retenu: couleurs.retenu?.id ?? null } : {}),
      ...(pose.fondsAccord ? { fonds: pose.fondsAccord } : {}),
      ...(retours ? { retours } : {}),
    } } : {}),
  };
  /* CG-120 : la 1re de la couverture retenue, quand la pose l'a retirée (une seule fois : jamais sur une recomposition) */
  const retenue = t.trame.couvertures?.[0];
  const retiree = !horsCouverture && e.v2?.couvertureRetenueSeule && ctxCouvertures && !e.couverture?.premiere.length && retenue && pose.couvertures[0] && pose.couvertures[0].couverture === null ? new Set(retenue.premiere) : null;
  return { sortie: { resultat, trame: t.trame }, horsCouverture: retiree };
}

/**
 * « Magazine de A à Z » (03/12) : les passes qui se jouent sur le magazine POSÉ, dans l'ordre : CG-45/CG-46 (habiller les couvertures :
 * couleurs du titre, de l'année et du filet), CG-52 (le nom coupé par le pli), CG-53 à CG-57 (le budget de couleur), CG-59 (aucun texte sous 9 pt). Chacune derrière son
 * réglage ; sans aucun, le magazine n'est pas touché (même objet). Les couvertures remplacées le sont aussi dans `pose.couvertures`
 * (l'identité sert à dire laquelle est active). Les champs du magazine de la POSE (un objet neuf, local à `composerAvecTrame`) sont
 * remplacés ; les planches et couvertures d'entrée ne sont jamais modifiées.
 */
type ChangeDeTitre = ReturnType<typeof titresSurLaPhoto>["changes"][number];
/** CG-91, CG-92 : la liste des choix suit le titre VRAIMENT imprimé (un titre relu sur sa photo passe en tête, l'ancien reste un choix). */
function titresApresLaPose(titres: ChoixDeTitreCompo[], changes: readonly ChangeDeTitre[] | undefined): ChoixDeTitreCompo[] {
  if (!changes?.length) return titres;
  return titres.map((t) => {
    const ch = changes.find((x) => x.planche === t.planche && x.avant === t.titre);
    if (!ch) return t;
    const choix = [{ texte: ch.apres, sorte: ch.sorte, raison: ch.apres ? ch.raison : `${ch.raison} ; son lieu et son jour sont déjà posés ailleurs : aucun titre (CG-90)` }, ...t.choix.filter((c) => c.texte !== ch.apres)].slice(0, REGLAGES_MAGAZINE_AZ.TITRE_CHOIX_MAX);
    return { ...t, titre: ch.apres, choix };
  });
}

function apresLaPose(e: EntreeCompo, pose: ResultatPose, style: StyleMagazine | null, trame: Trame, journal: Decision[]): { phrasesCouverture: Map<Couverture, string[]>; titresChanges?: ChangeDeTitre[] } {
  const phrasesCouverture = new Map<Couverture, string[]>();
  let titresChanges: ChangeDeTitre[] | undefined;
  const v2 = e.v2;
  if (!v2) return { phrasesCouverture };
  const variees = !!(v2.couverturesVariees && v2.couverturesV3 && v2.couverturesLisibles);
  let policeTitre: ReturnType<typeof policeDuMotTitre> | null = null;
  const remplacer = (avant: Couverture, apres: Couverture) => {
    if (avant === apres) return;
    const m = pose.magazine;
    if (m.couverture === avant) m.couverture = apres;
    if (m.couverturesProposees) m.couverturesProposees = m.couverturesProposees.map((c) => (c === avant ? apres : c));
    for (const c of pose.couvertures) if (c.couverture === avant) c.couverture = apres;
    const ph = phrasesCouverture.get(avant);
    if (ph) { phrasesCouverture.delete(avant); phrasesCouverture.set(apres, ph); }
  };
  if (v2.couvertures) {
    const photos = new Map(e.photos.map((p) => [p.id, { l: p.l, h: p.h, palette: p.palette, nom: p.nom }]));
    const papier = style?.couleurs.papier ?? "#ffffff";
    /* CG-125 (réglage `couverturesVariees`) : les dispositions déjà prises par les propositions décidées, l'active d'abord */
    const prises = new Set<FamilleCouverture>();
    for (const c of [pose.magazine.couverture, ...(pose.magazine.couverturesProposees ?? [])]) {
      if (!c) continue;
      const h0 = habillerCouverture(c, photos, e.luminances, papier, v2.couverturesV3 ? encreProfonde : undefined);
      /* CG-126 (réglage `policeTitreTient`) : la capitale du mot-titre qui TIENT le titre, mesurée une fois pour le magazine */
      if (v2.couverturesV3 && v2.policeTitreTient && !policeTitre) {
        const g0 = gabaritCouverture(h0.couverture.templateId);
        const t = h0.couverture.textes[g0 ? cadresTexteCouverture(g0).findIndex((x) => x.motTitre) : -1]?.contenu ?? "";
        policeTitre = policeDuMotTitre(t, style);
        journal.push({ quoi: "couverture", ou: "police du mot-titre", detail: policeTitre.phrase, regles: ["CG-126", "CG-60"] });
      }
      /* CG-60, CG-61 (réglage `couverturesV3`) : la forme v3, police display centrée et année au rapport mesuré */
      const v3 = v2.couverturesV3 ? (policeTitre ? couvertureV3(h0.couverture, style, policeTitre.police) : couvertureV3(h0.couverture, style)) : null;
      const h1 = v3 ? { couverture: v3.couverture, phrases: [...h0.phrases, ...v3.phrases] } : h0;
      /* CG-112 (réglage `couverturesLisibles`, avec `couverturesV3`) : un mot-titre lisible : corps minimal, zone calme, contraste mesuré */
      /* CG-131 (sous `couverturesVariees`) : le titre ne couvre ni un visage ni une boîte « à garder » de la lecture */
      const photosSujet = variees ? new Map(e.photos.map((p) => [p.id, { l: p.l, h: p.h, palette: p.palette, nom: p.nom, chaleur: p.chaleur ?? null, zone: p.zone, visages: p.visages, garder: p.ia?.garder ? boitesQuiProtegent(p.ia.garder).map((g) => ({ boite: g.boite, rang: g.rang })) : null }])) : null;
      const lis = v3 && v2.couverturesLisibles ? (photosSujet ? couvertureLisible(h1.couverture, photosSujet, e.luminances, style, papier, true, !!v2.titreHorsDuDetail, !!v2.titreSeDeplace) : couvertureLisible(h1.couverture, new Map(e.photos.map((p) => [p.id, { l: p.l, h: p.h, palette: p.palette, nom: p.nom, chaleur: p.chaleur ?? null }])), e.luminances, style, papier)) : null;
      /* CG-125 (réglage `couverturesVariees`) : jamais deux propositions dans la même disposition */
      const vari = lis && photosSujet ? couvertureVariee(h1.couverture, lis, prises, photosSujet, e.luminances, style, papier, !!v2.titreHorsDuDetail) : null;
      if (vari?.famille) prises.add(vari.famille);
      const h = vari ? { couverture: vari.couverture, phrases: [...h1.phrases, ...vari.phrases] } : lis ? { couverture: lis.couverture, phrases: [...h1.phrases, ...lis.phrases] } : h1;
      remplacer(c, h.couverture);
      phrasesCouverture.set(h.couverture, h.phrases);
      for (const ph of h.phrases) journal.push({ quoi: "couverture", ou: h.couverture.templateId, detail: ph, regles: [/^CG-(?:[456]\d|112|12[56]|13[01])/.exec(ph)?.[0] ?? "CG-46", "CG-48"] });
    }
    if (variees) journal.push({ quoi: "couverture", ou: "dispositions", detail: `CG-125 : ${prises.size} disposition(s) différente(s) pour les propositions ; le titre derrière le SUJET (détourage) ne se calcule que dans l'éditeur (CG-70) : le compositeur ne le propose jamais`, regles: ["CG-125"] });
  }
  /* CG-52 (réglage `titresVrais`, OUV-N01) : une double pleine au lieu de deux mots et au ciel calme porte le nom coupé par le pli */
  if (v2.titresVrais) {
    const P = new Map(e.photos.map((p) => [p.id, p]));
    /* CG-68 (réglage `gestesForts`) : une ouverture qui traverse la double garde le titre de son chapitre (celui que la trame a jugé) */
    const titreDuGeste = new Map<string, string>();
    if (v2.gestesForts) for (const pt of trame.planches) {
      if (pt.gabarit !== GABARIT_NOM_AU_PLI || !pt.photos?.[0]) continue;
      const t = (pt.textes ?? []).find((x) => x.role === "titre")?.contenu?.trim();
      if (t) titreDuGeste.set(pt.photos[0].id, t);
    }
    const r = nomsAuPli(pose.magazine, (id) => {
      const p = P.get(id);
      const lu = nomDeLieuPropre(nomLuDe(p, v2.lieuGpsEtVue), p?.ia);
      return { nom: titreDuGeste.get(id) ?? lu.nom ?? p?.ville ?? null, chaleur: p?.chaleur ?? null, surtitre: p?.date ? dateFr(T(p.date)) : null };
    }, v2.gestesForts ? new Set(titreDuGeste.keys()) : undefined);
    pose.magazine.planches = r.planches;
    for (const x of r.phrases) journal.push({ quoi: `planche ${x.planche}`, ou: "nom au pli", detail: x.phrase, regles: ["CG-52"] });
  }
  /* CG-91 (réglage `titresJustes`, TI-01) : chaque titre de lieu posé se relit sur la photo VRAIMENT dessous */
  if (v2.titresJustes) {
    const P = new Map(e.photos.map((p) => [p.id, p]));
    const lieux = new Set<string>();
    for (const p of e.photos) { if (p.ville) lieux.add(cleDeTitre(p.ville)); const lu = nomDeLieuPropre(nomLuDe(p, v2.lieuGpsEtVue), p.ia).nom; if (lu) lieux.add(cleDeTitre(lu)); }
    const poses = new Set(pose.magazine.planches.flatMap((pl) => [pl.double, pl.gauche, pl.droite]).flatMap((d) => d?.textes ?? []).map((t) => cleDeTitre(t.contenu)).filter(Boolean));
    const r = titresSurLaPhoto(pose.magazine, (id) => {
      const p = P.get(id);
      return p ? { id, nom: p.nom, date: p.date, ville: p.ville ?? null, typeEndroit: p.ia?.typeEndroit ?? null, motif: p.ia?.motif ?? null, lu: nomDeLieuPropre(nomLuDe(p, v2.lieuGpsEtVue), p.ia).nom } : null;
    }, lieux, poses);
    pose.magazine.planches = r.planches;
    const faitsT = (trame as Trame & { faits?: string[] }).faits;
    if (faitsT) for (const f of r.faits) if (!faitsT.includes(f)) faitsT.push(f);
    titresChanges = r.changes;
    for (const x of r.phrases) journal.push({ quoi: `planche ${x.planche}`, ou: "titre", detail: x.phrase, regles: ["CG-91"] });
  }
  /* CG-106 (réglage `coupesSures`, R-C5) : chaque texte écrit sur une photo se relit sur la photo VRAIMENT dessous ; s'il gêne, il va sur
     le papier (avant le budget de couleur, qui re-teinte les textes sur leur fond définitif) */
  if (v2.coupesSures) {
    const P = new Map(e.photos.map((p) => [p.id, p]));
    const r = textesSurLeSujet(pose.magazine, (id) => {
      const p = P.get(id);
      return p ? { nom: p.nom, l: p.l, h: p.h, visages: p.visages, chaleur: p.chaleur ?? null, garder: p.ia?.garder ? boitesQuiProtegent(p.ia.garder).map((g) => ({ boite: g.boite, rang: g.rang })) : null } : null;
    });
    pose.magazine.planches = r.planches;
    for (const x of r.phrases) journal.push({ quoi: `planche ${x.planche}`, ou: "texte", detail: x.phrase, regles: ["CG-106"] });
  }
  /* CG-68, CG-69 (réglages `gestesForts` et `couverturesV3`) : les géants des gestes forts dans la capitale display du mot-titre */
  if (v2.gestesForts && v2.couverturesV3) pose.magazine.planches = policeDesGestes(pose.magazine, policeTitre ? policeTitre.police : POLICE_MOT_TITRE_V3);
  /* CG-129 (réglage `unePoliceDeChapitre`) : tous les titres d'ouverture dans la même police et la même graisse */
  if (v2.unePoliceDeChapitre) {
    const ouvertures = new Set(trame.planches.map((pt, i) => (pt.idee === "ouverture" ? i : -1)).filter((i) => i >= 0));
    const r = unePoliceDeChapitre(pose.magazine, ouvertures, v2.gestesForts && v2.couverturesV3 ? (policeTitre ? policeTitre.police : POLICE_MOT_TITRE_V3) : null, style);
    pose.magazine.planches = r.planches;
    journal.push({ quoi: "titres", ou: "police des chapitres", detail: r.phrase, regles: ["CG-129"] });
  }
  if (v2.budgetCouleur && v2.niveauGraphique) {
    /* CG-74 (réglage `couleurUnique`) : le budget prend ses fonds dans l'accord RETENU (ses rôles), plus jamais dans un autre accord */
    const cu = trame.couleurUnique && trame.accords?.couleur ? trame.accords.couleur : null;
    const b = budgetDeCouleur(pose.magazine, trame, e.photos, v2.niveauGraphique, cu ? { id: cu.id, nom: cu.nom, clair: cu.clair, profond: cu.profond } : null, !!v2.pasDePageVide, !!v2.agrandirAvantFond);
    pose.magazine.planches = b.planches;
    for (const d of b.decisions) journal.push({ quoi: `planche ${d.planche}`, ou: d.code, detail: d.phrase, regles: d.regles });
    journal.push({ quoi: "couleurs", ou: "budget", detail: b.bilan, regles: ["CG-53"] });
  }
  /* CG-77 (réglage `couleurUnique`) : la dernière passe de couleur : chaque texte reprend une couleur lisible sur son fond définitif */
  if (trame.couleurUnique) {
    const r = reteinterTextes(pose.magazine, style);
    pose.magazine.planches = r.planches;
    for (const x of r.phrases) journal.push({ quoi: `planche ${x.planche}`, ou: "texte", detail: x.phrase, regles: ["CG-77"] });
  }
  if (v2.typoProfil) {
    const avant = { c: pose.magazine.couverture, p: [...(pose.magazine.couverturesProposees ?? [])] };
    const r = releverPetitsTextes(pose.magazine, style);
    if (r.magazine !== pose.magazine) {
      pose.magazine.planches = r.magazine.planches;
      if (avant.c && r.magazine.couverture) remplacer(avant.c, r.magazine.couverture);
      avant.p.forEach((c, k) => { const n = r.magazine.couverturesProposees?.[k]; if (n) remplacer(c, n); });
    }
    for (const x of r.releves) journal.push({ quoi: "texte", ou: "corps", detail: x, regles: ["CG-59"] });
  }
  /* CG-113 (réglage `uneInfoUneFois`) : jamais deux textes qui disent la même information sur une double */
  if (v2.uneInfoUneFois) {
    const r = sansRedite(pose.magazine);
    pose.magazine.planches = r.planches;
    for (const x of r.phrases) journal.push({ quoi: `planche ${x.planche}`, ou: "texte", detail: x.phrase, regles: ["CG-113"] });
  }
  /* CG-109 à CG-111 (réglage `textesLisibles`) : la DERNIÈRE passe, fonds et couleurs définitifs : un texte se lit (zone calme, contraste
     mesuré), ne déborde jamais, et un titre de chapitre est un titre */
  if (v2.textesLisibles) {
    const P = new Map(e.photos.map((p) => [p.id, p]));
    const chapitres = new Set(trame.planches.map((pt, i) => (pt.idee === "ouverture" ? i : -1)).filter((i) => i >= 0));
    const r = textesLisibles(pose.magazine, (id) => {
      const p = P.get(id);
      return p ? { nom: p.nom, l: p.l, h: p.h, visages: p.visages, chaleur: p.chaleur ?? null, garder: p.ia?.garder ? boitesQuiProtegent(p.ia.garder).map((g) => ({ boite: g.boite, rang: g.rang })) : null, lum: e.luminances?.get(id) ?? null } : null;
    }, chapitres);
    pose.magazine.planches = r.planches;
    for (const x of r.phrases) journal.push({ quoi: `planche ${x.planche}`, ou: "texte", detail: x.phrase, regles: [/CG-11[01]/.exec(x.phrase)?.[0] ?? "CG-109"] });
  }
  return { phrasesCouverture, ...(titresChanges ? { titresChanges } : {}) };
}

/** C23 : pour chaque partie posée, le gabarit retenu, pourquoi, et les deux suivants avec la règle qui les a écartés, en mots simples.
 *  Sous `niveauGraphique`, la pose les a déjà dits (`choix`) ; sinon ils se lisent dans ses écartés (premier de la liste = le plus proche). */
function gabaritsRetenus(planches: ReturnType<Poseur["poser"]>["planches"]): GabaritRetenu[] {
  const out: GabaritRetenu[] = [];
  for (const p of planches) for (const x of p.parties) {
    if (!x.gabarit || !x.photos.length) continue;
    const ecartes = (x.choix?.suivants ?? x.ecartes.slice(0, 2).map((e) => ({ id: e.id, raison: enMotsSimples(e.raison) }))).slice(0, 2);
    const raison = x.choix?.raison ?? `meilleure note de la pose parmi ${x.candidats} formes${x.rang_editeur ? ` (rang ${x.rang_editeur} au classement de l'éditeur)` : ""}`;
    out.push({ planche: p.n, cote: x.cible as GabaritRetenu["cote"], retenu: x.gabarit, raison, ...(x.choix ? { niveau: x.choix.niveau } : {}), ecartes });
  }
  return out;
}

/** Les fautes dures et leur nombre, pour un bandeau. */
export const nombreDeFautes = (r: ResultatCompo): number => r.controle.fautes.length;
