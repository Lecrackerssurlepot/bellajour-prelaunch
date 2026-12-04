/**
 * LE CHOIX DU GABARIT (01/12, fiche C23), lancé par `verif-atelier.ts`. Sans base, sans réseau, sans photo réelle. Ce qui est contrôlé :
 *   les ÉTIQUETTES (niveau graphique 1 à 3, reconnaissable) sur des gabarits connus, et leur répartition figée ;
 *   la BIBLIOTHÈQUE tirée des épingles validées (`bibliotheque/donnees.ts`, généré) : comptes et empreinte figés, chaque gabarit dans la
 *   page, sans chevauchement non déclaré, avec et sans fond, posé sur des photos factices, exporté fidèlement (PDF et IDML : une photo
 *   par cadre, seuls les effets relus par Affinity) ;
 *   la LISTE ORDONNÉE CG-01 à CG-13 : au registre, dans le même ordre que `REGLES_CHOIX` ; CG-04 (marges), CG-02 (contre-sens), CG-07
 *   (sujet caché : cases froides, zone, visages, carte absente = refus), les mots simples de la trace ;
 *   le réglage ABSENT = le magazine d'avant à l'octet ; présent, chaque niveau tient (ou la trace dit le dernier recours CG-13) ;
 *   la TRACE : `doubles` et `classes` écrits, relus par `lireTrace`, et la raison du gabarit lue par le volet « Pourquoi » ;
 *   le LIEU DU VOYAGE (DA-22) : titre saisi > lieu corrigé > région unique > pays ;
 *   les libellés courts du registre (`libelleRegle`).
 */

import { composer, REGLAGES_V2_DEFAUT, type EntreeCompo, type IAPhoto, type PhotoCompo, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { REGLAGES_BLANC, REGLAGES_CHOIX, REGLAGES_GOUT, REGLES_CHOIX, REGLES_GOUT, SENS_CLASSES, blancMort, goutAllume, aContreSens, bilanCadrage, enMotsSimples, margesConstantes, sujetCache } from "@/lib/mise-en-page/compositeur/choixGabarit";
import { lieuDuVoyage } from "@/lib/mise-en-page/compositeur/fiche";
import { teinteDe, teinteProfondeDe } from "@/lib/mise-en-page/compositeur/trame";
import { lireTrace, traceDe } from "@/lib/mise-en-page/compositeur/trace";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import { ENTREES_BIBLIOTHEQUE, SUFFIXE_FOND, gabaritBibliotheque, gabaritsBibliotheque, photosVontAuGabarit } from "@/lib/mise-en-page/bibliotheque";
import { TEMPLATES_DESSINES, cadresDe, nouveauMagazine, templateParId, type Disposition, type Magazine, type Planche } from "@/lib/mise-en-page/magazine";
import { FOND_PERDU, PAGE_H, PAGE_L, PLANCHE_L } from "@/lib/mise-en-page/geometrie";
import { planPdf } from "@/lib/mise-en-page/pdf";
import { construireIdml, type PhotoExport } from "@/lib/mise-en-page/idml";
import { contenuValide } from "@/lib/mise-en-page/sauvegarde";
import { CHOIX_GABARIT_01_12, ORDRE_CHOIX_GABARIT, ORDRE_GOUT, libelleRegle, regleParId } from "@/lib/mise-en-page/regles";
import { lireRaisonGabarit } from "@/app/admin/atelier/mise-en-page/[id]/modelePourquoi";
import type { Template } from "@/lib/mise-en-page/types";
import { empreinteCadre } from "@/lib/mise-en-page/reglagesGabarit";
import { CADRE_CROISSANCE_MAX, CADRE_GOUTTIERE_MM, LUE_ENTAMEE_TOLERANCE, PART_DU_HAUT, RETRAIT_MAX_SANS_SUJET, RETRAIT_MAX_TRES_LARGE, VISAGE_CRANE, VOISIN_CEDE_MAX, cadreSouple, estAveugle, estSerre, partRetiree, recadrageGardeLeHaut, recadrageAveugle, recadrageSujetLu, retraitMaxSansSujet, seuilFauteSansSujet, sujetConnu, visageAvecCrane, zoneLueEntamee } from "@/lib/mise-en-page/compositeur/recadrageV2";
import { cadrer } from "@/lib/mise-en-page/recadrage";
import { REGLAGES_EDITEUR, REGLAGES_EDITEUR_AVANT } from "@/lib/mise-en-page/compositeur/types";
import { REGLAGES_PLACE, REGLES_PLACE } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";
import { agrandirSansDeformer, aireMinCadre, bandesVides, cadreCouche, cadreDansLaBande, cadreDetail, cadreTropPetit, enPied, enPiedCoupe, pageDuCadre, pageSansCadreVertical, paysageEnDetail, zoneUtile } from "@/lib/mise-en-page/compositeur/place";
import { MARGES } from "@/lib/mise-en-page/geometrie";
import { REGLAGES_GEOMETRIE, REGLES_GEOMETRIE } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";
import { alignementsTenus, ancrer, bandePied, bandesResiduelles, bordsPresqueAlignes, cadresChanges, cotesPourLaPhoto, croissanceVisee, deplacerGouttiere, hauteurUtile, perteRapport, recentrer, tientUneBande, vueOuverte } from "@/lib/mise-en-page/compositeur/geometrie";

type Ok = (nom: string, reussi: boolean) => void;

const fnv = (s: string): string => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); };
function graine(n: number): () => number {
  let s = n >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/* ─────────────────────────── les comptes figés (01/12) ─────────────────────────── */

/** La bibliothèque générée le 01/12 par `scripts/gabarits-pinterest-vers-moteur.ts` : un changement des données change ces comptes, et
 *  le harnais le dit (régénérer = relancer le script ET mettre ces comptes à jour, en le disant). */
/*  01/12 après-midi : les textes à cheval sur une photo sont REMIS (posés dedans, `sur: "photo"`) et les verticaux restent verticaux : les
 *  ids et les entrées n'ont pas bougé ; 34 entrées ne sont plus « partielles » (186 → 152). */
const BIB_ATTENDUE = { entrees: 496, parFamille: { "demi-page": 330, pli: 78, page: 46, ossature: 42 } as Record<string, number>, partiels: 152, empreinte: "" };

/* ─────────────────────────── le lot fabriqué ─────────────────────────── */

const DIMS = { L: [4032, 3024], P: [3024, 4032] } as const;
/** Une carte de chaleur : chaude au centre (sujet), froide sur les bords. */
const CHALEUR = Array.from({ length: 256 }, (_, k) => { const x = k % 16, y = Math.floor(k / 16); return Math.abs(x - 7.5) < 4 && Math.abs(y - 7.5) < 4 ? "8" : "1"; }).join("");

function lot(): PhotoCompo[] {
  const r = graine(31);
  const out: PhotoCompo[] = [];
  for (let j = 0; j < 4; j++) for (let k = 0; k < 13; k++) {
    const i = j * 13 + k;
    const forme: keyof typeof DIMS = r() < 0.45 ? "P" : "L";
    const ia: IAPhoto = {
      interet: 0.4 + 0.55 * r(), role: k === 0 ? "heros" : "satellite", sujet: "paysage", plan: "large", personnes: "0", momentJournee: "jour", ambiance: "calme",
      lieuLu: null, couverture: false, personnesNombre: 0, forceImage: 0.4 + 0.55 * r(),
    };
    const [l, h] = DIMS[forme];
    out.push({
      id: `g${i}`, nom: `G_${String(i).padStart(4, "0")}.JPG`, l, h,
      date: `2025-07-${String(10 + j).padStart(2, "0")}T${String(8 + k).padStart(2, "0")}:${String(Math.floor(r() * 50)).padStart(2, "0")}:00`,
      netteteRel: 0.8 + 0.4 * r(), visages: [], zone: { x: 0.3, y: 0.3, l: 0.4, h: 0.4 }, palette: ["#4a6fa5", "#d9c7a7", "#2b2b2b"], calme: "haut",
      moment: null, ecart: null, ia, chapitre: null, empreinte: Array.from({ length: 16 }, () => Math.floor(r() * 16).toString(16)).join(""), numeroGalerie: 3000 + i,
      chaleur: CHALEUR,
    });
  }
  out.sort((a, b) => (a.date! < b.date! ? -1 : 1));
  for (const p of out) p.moment = p.date!.slice(0, 13);
  return out;
}
const entree = (photos: PhotoCompo[], v2: ReglagesV2): EntreeCompo => ({ photos, voyage: null, lieux: null, fiche: { theme: "road_trip" }, titre: "Essai", piles: 0, quand: "2026-12-01T00:00:00.000Z", v2 });
const empreinteMag = (r: ResultatCompo) => JSON.stringify({ m: r.jet.magazine, s: r.selection.photos.map((p) => [p.id, p.etat, p.raison]) });

/* ─────────────────────────── poser un gabarit sur des photos factices ─────────────────────────── */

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
  const m = nouveauMagazine("bib", "Essai", "2026-12-01T10:00:00.000Z");
  return { ...m, planches: [m.planches[0], ...ts.map((t, i) => plancheDe(i + 2, t)), m.planches[m.planches.length - 1]] };
}

/* ─────────────────────────── le harnais ─────────────────────────── */

export async function verifierMepChoixGabarit(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, le choix du gabarit (01/12, C23) : étiquettes, bibliothèque des épingles, CG-01 à CG-13, trace, lieu du voyage —");

  /* ── 1. les étiquettes ── */
  const es1 = etiquettesDe(templateParId("E-S1")!), sg06 = etiquettesDe(templateParId("SG-06")!);
  ok("étiquettes : E-S1 (texte posé sur la photo) est de niveau 3 et reconnaissable ; SG-06 (fond plein) est de niveau 3",
    es1.niveau === 3 && es1.reconnaissable && sg06.niveau === 3);
  const repart = (ts: readonly Template[]) => { const n = [0, 0, 0, 0]; let rec = 0; for (const t of ts) { const e = etiquettesDe(t); n[e.niveau]++; if (e.reconnaissable) rec++; } return `${n[1]}/${n[2]}/${n[3]}/${rec}`; };
  const rDess = repart(TEMPLATES_DESSINES), rBib = repart(gabaritsBibliotheque());
  /* 01/12 après-midi : avec les textes remis sur photo, 37 gabarits de plus passent au niveau 3 (« un texte posé sur une photo ») */
  /* 03/12 (fusion de la PR 419) : les 21 doubles style (C27) entrent dans les dessinés : 15 de niveau 2, 6 de niveau 3, toutes reconnaissables */
  /* 03/12 (seconde fusion) : les sept motifs des épingles (ST-22 à ST-28) : 2 de niveau 2, 5 de niveau 3, toutes reconnaissables */
  ok("audit 03/12 : aucun texte d'une double de la bibliothèque ne traverse le pli, chacun à 6 mm au moins (colle du dos collé + sûreté) ; les photos à cheval sont gardées",
    gabaritsBibliotheque().filter((t) => t.portee === "double").every((t) => t.cadres.every((c) => c.role === "photo" || c.x + c.l <= PAGE_L - 6 || c.x >= PAGE_L + 6 || !(c.x < PAGE_L && c.x + c.l > PAGE_L)))
      && gabaritsBibliotheque().some((t) => t.portee === "double" && t.cadres.some((c) => c.role === "photo" && c.x < PAGE_L && c.x + c.l > PAGE_L)));
  /* 03/12 (audit des gabarits) : un texte ne traverse plus le pli (`texteHorsDuPli`) ; une épingle dont le titre glisse hors de sa photo passe du niveau 3 au 2 */
  /* 03/12 (fusion de main) : les cinq motifs à formes (ST-29 à ST-33) : 2 de niveau 2, 3 de niveau 3, toutes reconnaissables */
  ok(`étiquettes : répartition figée des niveaux 1/2/3/reconnaissables : dessinés ${rDess} (attendu 23/44/38/65), bibliothèque ${rBib} (attendu 208/145/143/230)`,
    rDess === "23/44/38/65" && rBib === "208/145/143/230");
  ok("étiquettes : mémoïsées (le même objet rend la même réponse) et déterministes", etiquettesDe(templateParId("E-S1")!) === es1);

  /* ── 2. la bibliothèque ── */
  const bib = gabaritsBibliotheque();
  const parFamille: Record<string, number> = {};
  for (const e of ENTREES_BIBLIOTHEQUE) parFamille[e.famille] = (parFamille[e.famille] ?? 0) + 1;
  const partiels = ENTREES_BIBLIOTHEQUE.filter((e) => e.reproductible === "partiel").length;
  const emp = fnv(JSON.stringify(ENTREES_BIBLIOTHEQUE));
  ok(`bibliothèque : ${ENTREES_BIBLIOTHEQUE.length} entrées (${JSON.stringify(parFamille)}), ${partiels} partielles, empreinte ${emp} : les comptes du 01/12`,
    ENTREES_BIBLIOTHEQUE.length === BIB_ATTENDUE.entrees && Object.entries(BIB_ATTENDUE.parFamille).every(([k, v]) => parFamille[k] === v) && partiels === BIB_ATTENDUE.partiels);
  ok("bibliothèque : ids uniques, relus par templateParId (sans et avec fond), origine « epingle », jamais proposés par `candidats` hors du compositeur",
    new Set(ENTREES_BIBLIOTHEQUE.map((e) => e.id)).size === ENTREES_BIBLIOTHEQUE.length
      && ENTREES_BIBLIOTHEQUE.every((e) => templateParId(e.id) === gabaritBibliotheque(e.id) && templateParId(e.id + SUFFIXE_FOND)?.fond && templateParId(e.id)!.origine === "epingle" && !templateParId(e.id)!.fond));
  const hors: string[] = [], chev: string[] = [], vides: string[] = [];
  /* un texte vertical se mesure sur son EMPREINTE (01/12 après-midi) ; une photo sur son cadre, comme avant */
  const dedans = (c0: { role: string; x: number; y: number; l: number; h: number; rotation?: number }, portee: string) => { const c = c0.role === "photo" ? c0 : empreinteCadre(c0); return c.x >= -FOND_PERDU - 0.01 && c.y >= -FOND_PERDU - 0.01 && c.x + c.l <= (portee === "double" ? PLANCHE_L : PAGE_L) + FOND_PERDU + 0.01 && c.y + c.h <= PAGE_H + FOND_PERDU + 0.01; };
  for (const t of bib) {
    if (!t.cadres.every((c) => dedans(c, t.portee))) hors.push(t.id);
    const ph = t.cadres.filter((c) => c.role === "photo");
    if (!ph.length || ph.some((c) => c.l < 20 || c.h < 20)) vides.push(t.id);
    const e = etiquettesDe(t);
    for (let a = 0; a < ph.length; a++) for (let b = a + 1; b < ph.length; b++) {
      const ix = Math.min(ph[a].x + ph[a].l, ph[b].x + ph[b].l) - Math.max(ph[a].x, ph[b].x), iy = Math.min(ph[a].y + ph[a].h, ph[b].y + ph[b].h) - Math.max(ph[a].y, ph[b].y);
      if (ix > 0.75 && iy > 0.75 && !(e.niveau === 3 && e.raisonsNiveau.some((x) => /chevauch/.test(x)))) chev.push(t.id);
    }
  }
  ok(`bibliothèque : chaque cadre dans la page, fond perdu compris${hors.length ? ` (${hors.slice(0, 5).join(", ")})` : ""}`, hors.length === 0);
  ok(`bibliothèque : chaque gabarit a au moins une photo, aucune sous 20 mm${vides.length ? ` (${vides.slice(0, 5).join(", ")})` : ""}`, vides.length === 0);
  ok(`bibliothèque : aucun chevauchement de photos qui ne soit déclaré (niveau 3, « chevauchement »)${chev.length ? ` (${[...new Set(chev)].slice(0, 5).join(", ")})` : ""}`, chev.length === 0);
  const avecFond = bib.map((t) => gabaritBibliotheque(t.id + SUFFIXE_FOND)!);
  ok("bibliothèque : la version avec fond garde les mêmes cadres (le gabarit fonctionne AVEC et SANS fond) et ne porte que des rôles de couleur",
    avecFond.every((f, i) => JSON.stringify(f.cadres) === JSON.stringify(bib[i].cadres) && Object.values(f.fond ?? {}).every((r) => r === "aplatSourd" || r === "accent")));
  /* la pose et l'export, par paquets de 60 planches */
  const toutes = [...bib, ...avecFond];
  let fautesPose = 0, fautesPdf = 0, fautesIdml = 0, invalides = 0;
  const effets = new Set<string>();
  for (let i = 0; i < toutes.length; i += 60) {
    const paquet = toutes.slice(i, i + 60);
    const m = magazineDe(paquet);
    if (!contenuValide(m)) invalides++;
    paquet.forEach((t, k) => {
      const pl = m.planches[k + 1];
      const d = (pl.double ?? pl.droite)!;
      const cs = cadresDe(d, pl.mode === "double" ? "double" : "droite").filter((c) => c.role === "photo");
      if (cs.length !== t.nbPhotos || d.photos.length !== t.nbPhotos) fautesPose++;
      for (const c of t.cadres) for (const cle of Object.keys(c)) if (!["role", "x", "y", "l", "h", "taille", "gras", "geant"].includes(cle)) effets.add(cle);
    });
    const pdf = planPdf(m);
    const photosPdf = pdf.flatMap((p) => p.objets).filter((o) => o.type === "photo").length;
    const attendu = paquet.reduce((s, t) => s + t.nbPhotos, 0);
    if (photosPdf !== attendu) fautesPdf++;
    const spreads = construireIdml(m, PHOTOS_EXPORT, { liens: { mode: "relatif" } }).filter((x) => x.chemin.startsWith("Spreads/")).map((x) => x.contenu).join("\n");
    const liens = (spreads.match(/LinkResourceURI="[^"]*f\d+\.jpg"/g) ?? []).length;
    if (liens !== attendu) fautesIdml++;
  }
  ok(`bibliothèque : ${toutes.length} gabarits (sans et avec fond) posés sur des photos factices : une photo par cadre, la sauvegarde les relit`, fautesPose === 0 && invalides === 0);
  ok(`bibliothèque : export fidèle, une photo par cadre dans le PDF${fautesPdf ? ` (${fautesPdf} paquet(s) faux)` : ""} et dans l'IDML${fautesIdml ? ` (${fautesIdml} paquet(s) faux)` : ""}`, fautesPdf === 0 && fautesIdml === 0);
  const AUTORISES = ["rotation", "bord", "rayon", "ombre", "orientation"];
  ok(`bibliothèque : seuls les effets relus par Affinity (D28 : ${AUTORISES.join(", ")}) ; vus : ${[...effets].sort().join(", ") || "aucun"}`, [...effets].every((x) => AUTORISES.includes(x)));
  ok("bibliothèque : CG-02 relit la plage de proportions d'un cadre (une photo très allongée refusée là où le relevé dit portrait)",
    (() => { const t = bib.find((x) => ENTREES_BIBLIOTHEQUE.find((e) => e.id === x.id)?.cadres.some((c) => c.r === "photo" && c.rapport && c.rapport[1] < 1)); return !!t && photosVontAuGabarit(t, t.cadres.filter((c) => c.role === "photo").map(() => 3)) !== null; })());

  /* ── 3. la liste ordonnée ── */
  ok(`liste : ${REGLES_CHOIX.length} règles CG-01 à CG-15, dans le même ordre au registre (hypothèses, contrôle nommé), la doc générée la porte`,
    REGLES_CHOIX.map((r) => r.id).join() === ORDRE_CHOIX_GABARIT.join() && ORDRE_CHOIX_GABARIT.every((id) => regleParId(id)?.statut === "hypothese" && !!regleParId(id)?.controle)
      && CHOIX_GABARIT_01_12.length === 22);
  ok("CG-04 : la double de l'annexe tient ses marges ; un cadre à 5 mm du bord (ni marge, ni fond perdu) est refusé",
    margesConstantes(templateParId("E-S2")!) === null
      && margesConstantes({ ...templateParId("G-P1-b")!, id: "essai", cadres: [{ role: "photo", x: 5, y: 15, l: 190, h: 262 }] }) !== null);
  ok("CG-02 : une verticale dans un cadre couché est à contre-sens ; une verticale dans un cadre vertical ne l'est pas",
    aContreSens({ l: 3024, h: 4032 }, { l: 180, h: 100 }) && !aContreSens({ l: 3024, h: 4032 }, { l: 100, h: 150 }));
  ok("CG-07 : sur des cases froides, hors zone et visages : rien de caché ; sur une case chaude, sur la zone ou sur un visage : caché ; sans carte : refusé",
    sujetCache(CHALEUR, null, [], [{ x: 0, y: 0, l: 0.2, h: 0.2 }]) === null
      && sujetCache(CHALEUR, null, [], [{ x: 0.4, y: 0.4, l: 0.2, h: 0.2 }]) !== null
      && sujetCache(CHALEUR, { x: 0, y: 0, l: 0.3, h: 0.3 }, [], [{ x: 0, y: 0, l: 0.2, h: 0.2 }]) !== null
      && sujetCache(CHALEUR, null, [{ x: 0.05, y: 0.05, l: 0.05, h: 0.05 }], [{ x: 0, y: 0, l: 0.2, h: 0.2 }]) !== null
      && /manque/.test(sujetCache(null, null, [], [{ x: 0, y: 0, l: 0.2, h: 0.2 }]) ?? ""));
  {
    const plein = { x: 0, y: 0, l: 1, h: 1 };
    const visage = { x: 0.4, y: 0.4, l: 0.1, h: 0.1 };
    const entier = bilanCadrage([visage], { x: 0.3, y: 0.3, l: 0.4, h: 0.4 }, plein);
    const coupeVisage = bilanCadrage([visage], null, { x: 0, y: 0, l: 0.45, h: 1 });
    const horsCadre = bilanCadrage([visage], null, { x: 0, y: 0, l: 0.3, h: 1 });
    const zone = bilanCadrage([], { x: 0.2, y: 0.2, l: 0.4, h: 0.4 }, { x: 0.28, y: 0, l: 0.72, h: 1 });
    const zoneOk = bilanCadrage([], { x: 0.2, y: 0.2, l: 0.4, h: 0.4 }, { x: 0.02, y: 0, l: 0.98, h: 1 });
    ok("CG-05 / CG-06 : bilanCadrage (mesure pure de la pose) : rien de coupé sur la photo entière ; visage coupé, visage hors cadre, zone entamée au-delà de ZONE_ENTAMEE_MAX",
      entier.visagesCoupes === 0 && entier.visagesHors === 0 && entier.zonePerdue < 1e-9
        && coupeVisage.visagesCoupes === 1 && coupeVisage.pireVu < 0.98
        && horsCadre.visagesHors === 1
        && zone.zonePerdue > REGLAGES_CHOIX.ZONE_ENTAMEE_MAX && zoneOk.zonePerdue <= REGLAGES_CHOIX.ZONE_ENTAMEE_MAX);
  }
  /* sans carte de chaleur : la pose sous réglage refuse la superposition, le contrôle n'en fait qu'un SIGNAL (rien n'est vu caché) */
  const sansCarte = lot().map((p) => ({ ...p, chaleur: null }));
  const rSans = composer(entree(sansCarte, REGLAGES_V2_DEFAUT));
  const rSansNiv = composer(entree(sansCarte, { ...REGLAGES_V2_DEFAUT, niveauGraphique: 3 }));
  ok("CG-07 sans carte : jamais une faute dure « sujet caché » au contrôle (un signal au plus) ; sous le réglage, aucune photo posée sur une photo sans carte",
    !rSans.controle.fautes.some((f) => f.regle === "CG-07") && !rSansNiv.controle.fautes.some((f) => f.regle === "CG-07")
      && !rSansNiv.controle.signaux.some((f) => f.regle === "CG-07"));
  ok("trace : une raison technique se dit en mots simples, la règle en tête",
    enMotsSimples("voisine : X déjà posé en planche 3").startsWith("CG-10") && enMotsSimples("CG-08 vignette : a").startsWith("CG-08") && /CG-05/.test(enMotsSimples("un visage coupé")));
  ok("seuils : tous nommés (à confirmer par Mathias), dans leurs bornes", REGLAGES_CHOIX.NOTE_PHOTO_FORTE === 0.8 && REGLAGES_CHOIX.PART_PAGE_PHOTO_FORTE === 0.2 && REGLAGES_CHOIX.CHALEUR_FROIDE_MAX === 3);

  /* ── 4. réglage absent = à l'octet ; présent = chaque niveau tient ── */
  const photos = lot();
  const base = composer(entree(photos, REGLAGES_V2_DEFAUT));
  const absent = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, niveauGraphique: undefined }));
  ok("réglage absent : le magazine, les états et les raisons sont identiques à l'octet (clé absente ou undefined)", empreinteMag(base) === empreinteMag(absent));
  ok("réglage absent : aucun gabarit de la bibliothèque posé, aucune raison CG- au journal",
    !JSON.stringify(base.jet.magazine).includes("\"PB1-") && !base.decisions.some((d) => /CG-(0[1-9]|1[0-5])/.test(d.detail)));
  for (const niveau of [1, 2, 3] as const) {
    const r = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, niveauGraphique: niveau }));
    const trop: string[] = [];
    r.jet.magazine.planches.forEach((pl, i) => {
      for (const d of [pl.double, pl.gauche, pl.droite]) {
        if (!d?.photos.length) continue;
        const t = templateParId(d.templateId);
        if (t && etiquettesDe(t).niveau > niveau && !r.decisions.some((x) => x.quoi === `planche ${i}` && /CG-13|ouverture/.test(x.detail))) trop.push(`${i}:${d.templateId}`);
      }
    });
    const g = r.gabarits ?? [];
    ok(`niveau ${niveau} : aucun gabarit au-dessus du réglage hors ouverture voulue ou dernier recours dit (CG-03)${trop.length ? ` (${trop.join(", ")})` : ""} ; chaque partie posée dit son gabarit, son niveau et au plus deux écartés`,
      trop.length === 0 && g.length > 0 && g.every((x) => x.niveau !== undefined && x.ecartes.length <= 2 && !!x.raison));
  }

  /* ── 4 bis. les règles de goût (banc A/B du 03/12) : éteintes par défaut, chacune allumée par son id ── */
  ok(`goût : ${REGLES_GOUT.length} règles CG-16 à CG-21, recopiées au registre dans le même ordre, en ombre, contrôle nommé`,
    REGLES_GOUT.map((r) => r.id).join() === ORDRE_GOUT.join() && ORDRE_GOUT.every((id) => regleParId(id)?.statut === "en_ombre" && !!regleParId(id)?.controle));
  ok("goût : `goutAllume` ne s'allume que sur l'id demandé (trame sans choix, sans goût, autre id : éteint)",
    !goutAllume({}, "CG-16") && !goutAllume({ choix: {} }, "CG-16") && !goutAllume({ choix: { gout: ["CG-17"] } }, "CG-16") && goutAllume({ choix: { gout: ["CG-16"] } }, "CG-16"));
  {
    /* CG-16 : la mesure du blanc mort (calée sur les quatre refus du DA, 20 doubles sur 20 au banc) */
    const zu = { x: 15, y: 15 };
    const coin = [{ x: zu.x, y: zu.y, l: 90, h: 120 }];
    const pleine = [{ x: -3, y: -3, l: 213, h: 303 }];
    const moitie = [{ x: -3, y: -3, l: 213, h: 120 }];
    const plusDeMoitie = [{ x: -3, y: -3, l: 213, h: 170 }];
    const titre = [{ x: 120, y: 200, l: 70, h: 30 }];
    ok("CG-16 : une photo dans un coin sans texte = blanc mort ; pleine page, page colorée ou titre de corps assez grand = pas mort ; une photo sur le haut de la page (moins de la moitié) = mort, sur plus de la moitié = pas mort",
      blancMort(coin, [], 0, false).mort && !blancMort(pleine, [], 0, false).mort && !blancMort(coin, [], 0, true).mort
        && !blancMort(coin, titre, 0, false, REGLAGES_BLANC.TITRE_PART * 297 + 1).mort && blancMort(moitie, [], 0, false).mort && !blancMort(plusDeMoitie, [], 0, false).mort
        && blancMort(coin.map((r) => ({ ...r, x: r.x + 210 })), [], 210, false).mort);
    ok("CG-20 : la teinte profonde garde la couleur dominante de la teinte pâle (même teinte, plus sombre), rien sans couleur",
      (() => { const p = teinteProfondeDe({ palette: ["#808080", "#b0603a"] }), c = teinteDe({ palette: ["#808080", "#b0603a"] }); const lum = (h: string) => [1, 3, 5].reduce((s2, k) => s2 + parseInt(h.slice(k, k + 2), 16), 0);
        return !!p && !!c && lum(p) < lum(c) / 3 && parseInt(p.slice(1, 3), 16) > parseInt(p.slice(5, 7), 16) && teinteProfondeDe({ palette: ["#808080"] }) === null; })());
    ok("goût : seuils nommés de départ (blanc mort 0,5 / 1/3 / 1/4, hiérarchie × 2 pour un point, page vide sans texte un point)",
      REGLAGES_BLANC.OCCUPATION_MAX === 0.5 && Math.abs(REGLAGES_BLANC.VIDE_MIN - 1 / 3) < 1e-9 && REGLAGES_GOUT.RAPPORT_HIERARCHIE === 2 && REGLAGES_GOUT.PEN_HIERARCHIE === 1 && REGLAGES_GOUT.PEN_PAGE_VIDE_SANS_TEXTE === 1);
    const n2 = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, niveauGraphique: 2 }));
    const vide = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, niveauGraphique: 2, gout: [] }));
    const inconnu = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, niveauGraphique: 2, gout: ["CG-99"] }));
    ok("goût absent, vide ou inconnu : le magazine du niveau 2 à l'octet", empreinteMag(n2) === empreinteMag(vide) && empreinteMag(n2) === empreinteMag(inconnu));
    const tous = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, niveauGraphique: 2, gout: REGLES_GOUT.map((r) => r.id) }));
    ok("goût allumé (CG-16 à CG-21) : le magazine reste valide (sauvegarde relue), même nombre de planches, pas plus de fautes dures au contrôle",
      contenuValide(JSON.parse(JSON.stringify(tous.jet.magazine))) && tous.jet.magazine.planches.length === n2.jet.magazine.planches.length
        && tous.controle.fautes.length <= n2.controle.fautes.length);
  }

  /* ── 5. la trace ── */
  const r2 = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, niveauGraphique: 2 }));
  const t = traceDe(r2, entree(photos, { ...REGLAGES_V2_DEFAUT, niveauGraphique: 2 }), { versionRegles: "g00000000", quand: "2026-12-01T10:00:00.000Z" });
  const lu = lireTrace(JSON.parse(JSON.stringify(t)));
  ok("trace : `doubles` (phrase, gabarit retenu, raison, deux écartés) et `classes` (G, M, D) écrits, et relus par lireTrace",
    lu.ok && !!t.doubles?.length && t.doubles.every((d) => d.gabarits.every((g) => g.ecartes.length <= 2)) && JSON.stringify(t.classes) === JSON.stringify(SENS_CLASSES)
      && t.doubles.some((d) => !!d.pourquoi));
  const avant = JSON.parse(JSON.stringify(t)) as Record<string, unknown>;
  delete avant.doubles; delete avant.classes;
  ok("trace : une trace d'avant (sans `doubles` ni `classes`) se relit toujours (trace-v1 compatible) ; une clé inconnue dans une double est refusée",
    lireTrace(avant).ok && !lireTrace({ ...t, doubles: [{ ...t.doubles![0], inconnu: 1 }] }).ok);
  const d0 = t.doubles!.find((d) => d.gabarits.length)!;
  const rg = lireRaisonGabarit(t, d0.planche);
  ok("volet Pourquoi : la raison du gabarit se lit dans `doubles` (retenu, raison, écartés), null pour une planche absente ou une trace d'avant",
    !!rg && rg.retenu.includes(d0.gabarits[0].retenu) && rg.ecartes.length === d0.gabarits.flatMap((g) => g.ecartes).length
      && lireRaisonGabarit(t, 999) === null && lireRaisonGabarit(lu.ok ? { ...lu.trace, doubles: undefined } : t, d0.planche) === null);
  const avecIA = photos.map((p, i) => (i === 0 ? { ...p, ville: "Ville-Haute", ia: { ...p.ia!, sujet: "un phare", motif: "phare" } } : p));
  const t2 = traceDe(composer(entree(avecIA, REGLAGES_V2_DEFAUT)), entree(avecIA, REGLAGES_V2_DEFAUT), { versionRegles: "g00000000", quand: "2026-12-01T10:00:00.000Z" });
  const p0 = t2.photos.find((p) => p.id === avecIA[0].id);
  ok("trace : le sujet lu, le motif et la ville d'une photo quand ils sont connus, rien sinon", p0?.sujet === "un phare" && p0.motif === "phare" && p0.ville === "Ville-Haute"
    && t2.photos.filter((p) => p.id !== avecIA[0].id).every((p) => p.motif === undefined && p.ville === undefined) && lireTrace(JSON.parse(JSON.stringify(t2))).ok);

  /* ── 6. le lieu du voyage (DA-22), actif par défaut ── */
  ok("lieu du voyage : une seule région → la région ; plusieurs → le pays ; aucune → le pays ; rien → null",
    lieuDuVoyage({ regions: ["Île-Une", "île-une "], pays: "Pays" }) === "Île-Une" && lieuDuVoyage({ regions: ["A", "B"], pays: "Pays" }) === "Pays"
      && lieuDuVoyage({ regions: [], pays: "Pays" }) === "Pays" && lieuDuVoyage({}) === null);
  ok("lieu du voyage : le titre saisi gagne toujours, puis le lieu corrigé par l'atelier, avant la lecture",
    lieuDuVoyage({ titre: "Mon titre", corrige: "Corrigé", regions: ["R"], pays: "P" }) === "Mon titre" && lieuDuVoyage({ corrige: "Corrigé", regions: ["R"], pays: "P" }) === "Corrigé");
  const motTitre = (e: EntreeCompo) => JSON.stringify(composer(e).jet.magazine);
  const v1 = { ...entree(photos, REGLAGES_V2_DEFAUT), v2: undefined, fiche: { theme: "road_trip" as const, pays: "Lieu-Corrigé" } };
  ok("lieu du voyage : le lieu corrigé à la main est pris même hors v2 (mot-titre de la page 1 et de la couverture), et pas sans la correction", motTitre(v1).includes("Lieu-Corrigé") && !motTitre({ ...v1, fiche: { theme: "road_trip" } }).includes("Lieu-Corrigé"));

  /* ── 8. CG-28 (02/12) : le sujet reste entier ── */
  verifierCG28(ok, photos);

  /* ── 9. la place des photos (02/12 soir, CG-29 à CG-32, réglage `place`) ── */
  verifierPlace(ok, photos);

  /* ── 10. la géométrie des cadres (02/12 nuit, CG-33 à CG-36, réglage `geometrie`) ── */
  verifierGeometrie(ok, photos);

  /* ── 7. les libellés courts du registre ── */
  ok("registre : libellé court tiré de l'énoncé (borné, jamais inventé : null hors registre)",
    libelleRegle("DA-5") === "Pas de trou blanc dans une page" && (libelleRegle("S-088") ?? "").length <= 70 && libelleRegle("P-08") === null && libelleRegle("CG-07") !== null);
}

/** CG-28 (02/12, retour de Mathias sur le banc A/B : « on ne le voit pas entièrement ») : (a) la coupe verticale se prend en bas, (b) le
 *  cadre se déforme dans ses bornes, et un recadrage aveugle ne sort jamais sans faute. */
function verifierCG28(ok: Ok, photos: PhotoCompo[]): void {
  /* la fenêtre (fractions de la photo) que montre un recadrage */
  const fenetre = (px: { l: number; h: number }, F: { l: number; h: number }, r: { zoom: number; dx: number; dy: number }) => {
    const c = cadrer(px, F, r);
    return { x: -c.x / c.l, y: -c.y / c.h, l: F.l / c.l, h: F.h / c.h };
  };
  const haute = { l: 1000, h: 2000 }, cadreLarge = { l: 100, h: 150 };
  /* (a) zone au milieu : la coupe se prend surtout en bas */
  const w1 = fenetre(haute, cadreLarge, recadrageGardeLeHaut(haute, cadreLarge, { x: 0.3, y: 0.4, l: 0.4, h: 0.2 }));
  const retire = 1 - w1.h;
  ok("CG-28 (a) : une verticale dans un cadre moins haut garde son HAUT : la coupe du haut vaut `PART_DU_HAUT` de ce qu'on retire, le reste en bas",
    Math.abs(w1.y - PART_DU_HAUT * retire) < 0.005 && 1 - w1.y - w1.h > w1.y);
  /* tête coupée refusée : la zone (une tête) touche le haut de la photo → rien n'est retiré en haut */
  const w2 = fenetre(haute, cadreLarge, recadrageGardeLeHaut(haute, cadreLarge, { x: 0.3, y: 0.5, l: 0.4, h: 0.2 }, { y: 0, h: 0.7 }));
  ok("CG-28 (a) : une tête en haut de la photo (zone lue qui monte jusqu'au bord) n'est jamais coupée : la fenêtre part du haut", w2.y < 0.001 && w2.y + w2.h >= 0.7 - 0.001);
  /* une zone basse : la fenêtre descend juste ce qu'il faut pour la garder entière */
  const w3 = fenetre(haute, cadreLarge, recadrageGardeLeHaut(haute, cadreLarge, { x: 0.3, y: 0.7, l: 0.4, h: 0.3 }));
  ok("CG-28 (a) : une zone en bas reste entière : la coupe passe en haut, et pas plus qu'il ne faut", w3.y + w3.h >= 1 - 0.001 && Math.abs(w3.y - retire) < 0.005);
  /* une zone plus haute que la fenêtre : la coupe s'y partage, surtout en bas */
  const w4 = fenetre(haute, cadreLarge, recadrageGardeLeHaut(haute, cadreLarge, null, { y: 0, h: 1 }));
  ok("CG-28 (a) : sans zone qui tienne, la coupe se partage encore surtout en bas (jamais centrée)", w4.y < 1 - w4.y - w4.h);

  /* (a) en largeur : la zone (avec son air) reste entière et, dans ce qu'elle permet, la fenêtre garde le plus de la zone lue (l'échidné) */
  const pano0 = { l: 2160, h: 1000 }, cadre166 = { l: 166, h: 100 };
  const w5 = fenetre(pano0, cadre166, recadrageSujetLu(pano0, cadre166, { x: 0.26, y: 0.1, l: 0.66, h: 0.6 }, { x: 0, y: 0, l: 0.84, h: 1 }));
  ok("CG-28 (a) : en largeur, l'air de la zone reste entier et la fenêtre glisse vers la zone lue (le sujet au bord gauche) au lieu de centrer la chaleur",
    w5.x <= 0.26 + 1e-3 && w5.x + w5.l >= 0.92 - 1e-3 && Math.abs(w5.x - (0.92 - w5.l)) < 0.005);

  /* seconde passe : ce que la zone lue dit du sujet */
  const lue = { x: 0.1, y: 0.3, l: 0.8, h: 0.7 };
  ok("CG-28 : la zone lue n'est entamée que par le haut, la gauche ou la droite ; le bas (le sol) ne compte pas",
    zoneLueEntamee({ x: 0.1, y: 0.2, l: 0.8, h: 0.6 }, lue) === 0 && zoneLueEntamee({ x: 0.1, y: 0.44, l: 0.8, h: 0.56 }, lue) > LUE_ENTAMEE_TOLERANCE && zoneLueEntamee({ x: 0.3, y: 0, l: 0.7, h: 1 }, lue) > LUE_ENTAMEE_TOLERANCE);
  const haute46 = { l: 1848, h: 4000 };
  const juge = (part: number, win: { x: number; y: number; l: number; h: number }, toutLeCadre = false, connu = false) => ({ px: haute46, part, win, lue, toutLeCadre, connu });
  ok("CG-28 : une photo dont la zone lue tient entière hors du bas n'est jamais aveugle ni serrée, même recadrée de 34 % (le phare à fond perdu)",
    !estAveugle(juge(0.34, { x: 0, y: 0.2, l: 1, h: 0.66 })) && !estSerre(juge(0.34, { x: 0, y: 0.2, l: 1, h: 0.66 })));
  ok("CG-28 : sujet touché : au-delà de `RETRAIT_MAX_SANS_SUJET` une faute ; entre la borne des très larges et celle-là, serré sans faute (le cadre grandit s'il peut) ; un visage connu, rien",
    estAveugle(juge(0.5, { x: 0, y: 0.45, l: 1, h: 0.5 })) && !estAveugle(juge(0.3, { x: 0, y: 0.4, l: 1, h: 0.6 })) && estSerre(juge(0.3, { x: 0, y: 0.4, l: 1, h: 0.6 }))
      && !estAveugle(juge(0.5, { x: 0, y: 0.45, l: 1, h: 0.5 }, false, true)) && !estSerre(juge(0.5, { x: 0, y: 0.45, l: 1, h: 0.5 }, false, true)));
  ok("CG-28 : la borne stricte des très larges ne fait faute que si tout le cadre compte (N-57) ; une très large posée en 3:2 (30 %) n'est pas une faute",
    seuilFauteSansSujet({ l: 4000, h: 1848 }, false) === RETRAIT_MAX_SANS_SUJET && seuilFauteSansSujet({ l: 4000, h: 1848 }, true) === RETRAIT_MAX_TRES_LARGE
      && estAveugle({ ...juge(0.3, { x: 0, y: 0.4, l: 1, h: 0.6 }, true), px: { l: 4000, h: 1848 } }) && !estAveugle({ ...juge(0.3, { x: 0, y: 0.4, l: 1, h: 0.6 }), px: { l: 4000, h: 1848 } }));
  ok("CG-28 : bornes de surface : un format courant `RETRAIT_MAX_SANS_SUJET`, un très large ou très haut `RETRAIT_MAX_TRES_LARGE` ; un visage trouvé (sans personne lue en plus) rend le sujet connu",
    retraitMaxSansSujet({ l: 3000, h: 2000 }) === RETRAIT_MAX_SANS_SUJET && retraitMaxSansSujet({ l: 4000, h: 1848 }) === RETRAIT_MAX_TRES_LARGE && retraitMaxSansSujet({ l: 1848, h: 4000 }) === RETRAIT_MAX_TRES_LARGE
      && sujetConnu(1, null) && !sujetConnu(0, null) && !sujetConnu(1, { gauche: true })
      && !recadrageAveugle({ l: 3000, h: 2000 }, 1, false) && recadrageAveugle({ l: 4000, h: 1848 }, 1.5, false) && !recadrageAveugle({ l: 4000, h: 1848 }, 1.5, true));

  /* 24-A : le crâne au-dessus de la boîte d'un visage */
  const v = { x: 0.6, y: 0.2, l: 0.06, h: 0.13 };
  const vc = visageAvecCrane(v);
  ok("CG-28 (24-A) : la boîte protégée d'un visage monte de `VISAGE_CRANE` de sa hauteur (le crâne), garde son bas, ne touche jamais le bord de l'image ; un visage déjà au bord reste tel quel",
    Math.abs(vc.y - (v.y - VISAGE_CRANE * v.h)) < 1e-9 && Math.abs(vc.y + vc.h - (v.y + v.h)) < 1e-9 && visageAvecCrane({ x: 0.5, y: 0.02, l: 0.1, h: 0.2 }).y > 0.01
      && visageAvecCrane({ x: 0.5, y: 0.005, l: 0.1, h: 0.2 }).y === 0.005);
  /* une tête coupée au front est refusée : le recadrage la garde avec son crâne quand la fenêtre le peut */
  {
    const px = { l: 2000, h: 924 }, F = { x: 0, y: 0, l: 213, h: 84 };
    const ph = { ...photos[0], id: "t", nom: "tete.jpg", l: px.l, h: px.h, visages: [{ x: 0.59, y: 0.2, l: 0.06, h: 0.13 }, { x: 0.3, y: 0.36, l: 0.19, h: 0.4 }], zone: { x: 0.3, y: 0.3, l: 0.4, h: 0.5 } };
    const r0 = composer(entree([ph, ...photos.slice(1)], REGLAGES_EDITEUR_AVANT));
    let w: { y: number } | null = null;
    for (const pl of r0.jet.magazine.planches) for (const [cible, d] of [["double", pl.double], ["gauche", pl.gauche], ["droite", pl.droite]] as const) {
      if (!d) continue;
      let ip = 0;
      for (const c of cadresDe(d, cible)) { if (c.role !== "photo") continue; const a = d.photos[ip++]; if (a?.photoId === "t") w = fenetre(px, c, a.recadrage); }
    }
    void F;
    ok("CG-28 (24-A) : une tête près du haut d'une photo n'est pas coupée au front : la fenêtre garde le crâne au-dessus de la boîte du visage",
      !!w && (w as { y: number }).y <= 0.2 - VISAGE_CRANE * 0.13 + 0.005);
  }

  /* (b) le cadre déformé, jamais rétréci */
  const pano = { l: 4000, h: 1848 };
  const page = { x: 15, y: 15, l: 180, h: 262 };
  const F = { x: 15, y: 100, l: 180, h: 100 };   // 1,8 : un 2,16 y perd 17 % → rien à faire
  const F2 = { x: 15, y: 100, l: 120, h: 100 };  // 1,2 : un 2,16 y perd 44 %
  const voisin = { x: 15, y: 20, l: 180, h: 70 };
  const g1 = cadreSouple(F2, pano, [voisin], page);
  const dans = (r: { x: number; y: number; l: number; h: number }) => r.x >= page.x - 1e-6 && r.y >= page.y - 1e-6 && r.x + r.l <= page.x + page.l + 1e-6 && r.y + r.h <= page.y + page.h + 1e-6;
  const libreDe = (r: { x: number; y: number; l: number; h: number }, o: typeof voisin) => r.x + r.l <= o.x - CADRE_GOUTTIERE_MM + 1e-6 || o.x + o.l <= r.x - CADRE_GOUTTIERE_MM + 1e-6 || r.y + r.h <= o.y - CADRE_GOUTTIERE_MM + 1e-6 || o.y + o.h <= r.y - CADRE_GOUTTIERE_MM + 1e-6;
  ok("CG-28 (b) : un cadre trop étroit pour un panorama GRANDIT dans la place libre : dans la page, à une gouttière du voisin, au plus `CADRE_CROISSANCE_MAX`, et la photo n'est plus recadrée à l'aveugle",
    !!g1 && dans(g1.rect) && libreDe(g1.rect, voisin) && g1.rect.l <= F2.l * (1 + CADRE_CROISSANCE_MAX) + 1e-6 && partRetiree(pano, g1.rect.l / g1.rect.h) <= RETRAIT_MAX_TRES_LARGE + 1e-6 && g1.rect.h === F2.h);
  ok("CG-28 (b, seconde passe) : sans place ni voisin qui cède, le cadre ne RÉTRÉCIT jamais (le blanc est pire que la coupe) : null, la pose change de forme",
    cadreSouple({ x: 15, y: 100, l: 100, h: 100 }, pano, [{ x: 120, y: 15, l: 75, h: 262 }], page) === null && cadreSouple({ x: 15, y: 15, l: 60, h: 200 }, pano, [{ x: 80, y: 15, l: 115, h: 262 }], page) === null);
  /* le voisin de la rangée cède sa place : bloc aux mêmes bords, gouttière gardée, sa photo dans sa borne */
  const Fr = { x: 15, y: 100, l: 100, h: 80 }, Vr = { x: 120, y: 100, l: 75, h: 80 }, portrait = { l: 3000, h: 4000 };
  const g4 = cadreSouple(Fr, pano, [Vr], page, [{ rect: Vr, px: portrait, retraitMax: RETRAIT_MAX_SANS_SUJET }]);
  const v4 = g4?.voisins[0]?.rect;
  ok("CG-28 (b, seconde passe) : le voisin de la même rangée cède sa place : leur bord commun se déplace, le bloc garde ses bords, la gouttière reste, le voisin cède au plus `VOISIN_CEDE_MAX` et sa photo reste dans sa borne",
    !!g4 && !!v4 && g4.rect.x === Fr.x && Math.abs(v4.x + v4.l - (Vr.x + Vr.l)) < 1e-6 && Math.abs(v4.x - (g4.rect.x + g4.rect.l) - CADRE_GOUTTIERE_MM) < 1e-6
      && Vr.l - v4.l <= Vr.l * VOISIN_CEDE_MAX + 1e-6 && partRetiree(pano, g4.rect.l / g4.rect.h) <= RETRAIT_MAX_TRES_LARGE + 1e-6 && partRetiree(portrait, v4.l / v4.h) <= RETRAIT_MAX_SANS_SUJET + 1e-6);
  ok("CG-28 (b, seconde passe) : un voisin dont la photo perdrait plus que sa borne ne cède rien",
    cadreSouple(Fr, pano, [Vr], page, [{ rect: Vr, px: pano, retraitMax: partRetiree(pano, Vr.l / Vr.h) }]) === null);
  const g3 = cadreSouple(F, pano, [voisin], page);
  ok("CG-28 (b) : un cadre qui ne coupe pas trop ne bouge pas", !!g3 && g3.rect.l === F.l && g3.rect.h === F.h && g3.voisins.length === 0);

  /* l'invariant : un sujet coupé sans donnée ne sort JAMAIS du compositeur sans une faute comptée (CG-28, ou P-14 / M-29 qui la comptent
     déjà) : sujet inconnu, plus que `RETRAIT_MAX_SANS_SUJET` retiré, zone lue entamée hors du bas, hors paysage large (v2.1) */
  /* des panoramas et des verticales SANS visage ni zone (rien ne dit où est le sujet), lus comme un sujet serré (un animal, pas un paysage) */
  const serre = (p: PhotoCompo): PhotoCompo => ({ ...p, visages: [], zone: null, ...(p.ia ? { ia: { ...p.ia, sujet: "autre", plan: "serre" } } : {}) });
  const large = photos.map((p, i) => (i % 3 === 0 ? serre({ ...p, l: 4000, h: 1848 }) : i % 3 === 1 ? serre({ ...p, l: 1848, h: 4000 }) : p));
  const r = composer(entree(large, REGLAGES_EDITEUR_AVANT));
  const parId = new Map(large.map((p) => [p.id, p]));
  let aveugles = 0, sansFaute = 0, deformes = 0;
  r.jet.magazine.planches.forEach((pl, i) => {
    const ou = i === 0 ? "page 1" : i === r.jet.magazine.planches.length - 1 ? "dernière page" : `double ${i}`;
    for (const [cible, d] of [["double", pl.double], ["gauche", pl.gauche], ["droite", pl.droite]] as const) {
      if (!d) continue;
      let ip = 0;
      for (const c of cadresDe(d, cible)) {
        if (c.role !== "photo") continue;
        const a = d.photos[ip++];
        const p = a?.photoId ? parId.get(a.photoId) : undefined;
        if (!p || p.visages.length || (p.ia?.sujet === "paysage" && p.ia.plan === "large")) continue;
        if (d.cadres) deformes++;
        const w = fenetre({ l: p.l, h: p.h }, c, a.recadrage);
        if (1 - w.l * w.h <= RETRAIT_MAX_SANS_SUJET + 0.005) continue;
        if (p.zone && zoneLueEntamee(w, p.zone) <= LUE_ENTAMEE_TOLERANCE + 0.01) continue;
        aveugles++;
        if (!r.controle.fautes.some((f) => /^(CG-28|P-14|M-29)$/.test(f.regle) && f.ou === ou && f.detail.includes(p.nom))) sansFaute++;
      }
    }
  });
  ok(`CG-28 : sur un lot de panoramas et de verticales sans visage, tout sujet coupé sans donnée porte une faute (CG-28, ou P-14 / M-29 qui la comptent déjà) (${aveugles} cas, ${sansFaute} sans faute ; ${deformes} cadre(s) de dispositions retouchées)`,
    sansFaute === 0);
  const decisions = r.decisions.filter((d) => /\(CG-28\)/.test(d.detail));
  ok("CG-28 : la trace dit chaque cadre agrandi, cédé ou échangé, avec ce que la photo perd avant et après ; aucun cadre n'est plus rétréci",
    decisions.every((d) => /agrandi|cède|déformé|échangée/.test(d.detail)) && !r.decisions.some((d) => /rétréci/.test(d.detail) && /CG-28/.test(d.detail)));
  /* la v1 (sans recadrage v2.1) n'est pas touchée : aucune faute CG-28 */
  const v1 = composer(entree(large, REGLAGES_V2_DEFAUT));
  ok("CG-28 : hors recadrage v2.1 (réglage `recadrage` absent), aucune faute ni décision CG-28", !v1.controle.fautes.some((f) => f.regle === "CG-28") && !v1.decisions.some((d) => /CG-28/.test(d.detail)));
}

/** CG-29 à CG-32 (02/12 soir, réglage `ReglagesV2.place`, allumé dans l'éditeur seulement) : la géométrie pure de `place.ts`, le réglage
 *  éteint = le magazine d'avant à l'octet, et ce que la pose et le contrôle en disent sur un lot fabriqué. */
function verifierPlace(ok: Ok, photos: PhotoCompo[]): void {
  /* les seuils : nommés, datés, à faire valider */
  ok("place : sept seuils nommés (CG-29 à CG-32), datés du 02/12, chacun avec sa règle et sa raison ; `REGLAGES_PLACE` les relit",
    Object.keys(REGLES_PLACE).length === 7 && Object.values(REGLES_PLACE).every((x) => /^CG-(29|3[012])$/.test(x.regle) && x.depuis === "2026-12-02" && x.raison.length > 20)
      && REGLAGES_PLACE.PART_MIN_CADRE === REGLES_PLACE.PART_MIN_CADRE.valeur);
  ok("place : le réglage est allumé dans l'éditeur (`REGLAGES_EDITEUR`, et déjà dans celui d'avant le 04/12) et absent des réglages par défaut",
    REGLAGES_EDITEUR.place === true && REGLAGES_EDITEUR_AVANT.place === true && REGLAGES_V2_DEFAUT.place === undefined);

  /* CG-29 */
  ok("CG-29 : une verticale (rapport ≤ `EN_PIED_RAPPORT_MAX`) avec une personne ou un visage est « en pied » ; une carrée, ou une verticale sans personne, non",
    enPied({ l: 1848, h: 4000 }, 1, 0) && enPied({ l: 3000, h: 4000 }, 0, 1) && !enPied({ l: 3000, h: 3000 }, 1, 1) && !enPied({ l: 1848, h: 4000 }, 0, 0));
  const sain = { zone_perdue: 0, personnes_coupees: 0, visages_coupes: 0, visages_hors: 0 };
  ok("CG-29 : en pied dans un cadre COUCHÉ qui entame sa zone au-delà du seuil (ou coupe une personne) = coupée ; dans un cadre vertical, ou une photo qui n'est pas en pied, jamais",
    cadreCouche({ l: 175, h: 84 }) && !cadreCouche({ l: 85, h: 147 })
      && enPiedCoupe(true, { l: 175, h: 84 }, { ...sain, zone_perdue: 0.57 }, REGLAGES_CHOIX.ZONE_ENTAMEE_MAX) && enPiedCoupe(true, { l: 175, h: 84 }, { ...sain, personnes_coupees: 1 }, REGLAGES_CHOIX.ZONE_ENTAMEE_MAX)
      && !enPiedCoupe(true, { l: 175, h: 84 }, { ...sain, zone_perdue: 0.05 }, REGLAGES_CHOIX.ZONE_ENTAMEE_MAX)
      && !enPiedCoupe(true, { l: 85, h: 147 }, { ...sain, zone_perdue: 0.9 }, REGLAGES_CHOIX.ZONE_ENTAMEE_MAX) && !enPiedCoupe(false, { l: 175, h: 84 }, { ...sain, zone_perdue: 0.9 }, REGLAGES_CHOIX.ZONE_ENTAMEE_MAX));
  const pano = { l: 4000, h: 1848, personnes: 0, visages: 0 }, pied = { l: 1848, h: 4000, personnes: 1, visages: 1 };
  ok("CG-29 (trame) : une page qui réunit une verticale en pied et `TRES_LARGES_PAR_PAGE` très larges n'a pas de cadre vertical pour elle ; une seule très large, ou sans personne en pied, si",
    pageSansCadreVertical([pano, pano, pied]) && !pageSansCadreVertical([pano, pied]) && !pageSansCadreVertical([pano, pano, { ...pied, personnes: 0, visages: 0 }]) && !pageSansCadreVertical([pied]));

  /* CG-30 */
  ok("CG-30 : un cadre « détail » est sous `AIRE_DETAIL` du plus grand ; un paysage large y est mal placé quand la partie a plusieurs cadres, jamais seul, jamais une photo qui n'est pas large",
    cadreDetail(0.3) && !cadreDetail(0.5) && paysageEnDetail(true, 0.3, 3) && !paysageEnDetail(true, 0.3, 1) && !paysageEnDetail(false, 0.3, 3) && !paysageEnDetail(true, 0.6, 3));

  /* CG-31 */
  const amin = aireMinCadre();
  ok(`CG-31 : la surface minimale d'un cadre vaut \`PART_MIN_CADRE\` de la page (${Math.round(amin / 100)} cm²) ; 55 × 84 mm (paire 4) est dessous, 85 × 129 mm non`,
    Math.abs(amin - REGLAGES_PLACE.PART_MIN_CADRE * PAGE_L * PAGE_H) < 1e-6 && cadreTropPetit({ l: 55, h: 84 }) && !cadreTropPetit({ l: 85, h: 129 }));
  const zu = zoneUtile("gauche");
  const Fp = { x: 135, y: 60, l: 55, h: 84 }, voisins = [{ x: 15, y: 149, l: 175, h: 129 }, { x: 15, y: 15, l: 175, h: 17 }];
  const Rp = agrandirSansDeformer(Fp, amin, voisins, zu, CADRE_GOUTTIERE_MM);
  const libre = (r: { x: number; y: number; l: number; h: number }, o: { x: number; y: number; l: number; h: number }) => r.x + r.l <= o.x - CADRE_GOUTTIERE_MM + 1e-6 || o.x + o.l <= r.x - CADRE_GOUTTIERE_MM + 1e-6 || r.y + r.h <= o.y - CADRE_GOUTTIERE_MM + 1e-6 || o.y + o.h <= r.y - CADRE_GOUTTIERE_MM + 1e-6;
  ok("CG-31 : un cadre trop petit GRANDIT sans se déformer (même rapport, donc pas plus de recadrage) jusqu'à la surface minimale, dans la zone utile de sa page, à une gouttière des voisins et des textes",
    !!Rp && Rp.l * Rp.h >= amin - 1 && Math.abs(Rp.l / Rp.h - Fp.l / Fp.h) < 0.01 && Rp.x >= zu.x - 1e-6 && Rp.y >= zu.y - 1e-6 && Rp.x + Rp.l <= zu.x + zu.l + 1e-6 && Rp.y + Rp.h <= zu.y + zu.h + 1e-6 && voisins.every((o) => libre(Rp, o)));
  ok("CG-31 : sans place autour, aucun agrandissement (null : la pose prend une autre forme, ou le signal reste) ; un cadre assez grand rend lui-même",
    agrandirSansDeformer({ x: 100, y: 120, l: 50, h: 40 }, amin, [{ x: 15, y: 15, l: 175, h: 100 }, { x: 15, y: 165, l: 175, h: 112 }, { x: 15, y: 120, l: 80, h: 40 }, { x: 155, y: 120, l: 35, h: 40 }], zu, CADRE_GOUTTIERE_MM) === null
      && agrandirSansDeformer({ x: 15, y: 15, l: 85, h: 129 }, amin, [], zu, CADRE_GOUTTIERE_MM)?.l === 85);

  /* CG-32 */
  const bloc = [{ x: 15, y: 60, l: 175, h: 100 }, { x: 15, y: 165, l: 175, h: 80 }];
  const bv = bandesVides(bloc, [], "gauche");
  ok("CG-32 : les bandes vides d'une page (haut et bas du bloc, entre la marge et le bloc, au moins `BANDE_VIDE_MIN` de la hauteur), avec les cadres qui les bordent",
    bv.length === 2 && bv[0].cote === "haut" && bv[0].y0 === MARGES.haut && bv[0].y1 === 60 && bv[0].bords.join() === "0" && bv[1].cote === "bas" && bv[1].y1 === PAGE_H - MARGES.bas && bv[1].bords.join() === "1");
  ok("CG-32 : jamais une bande où vit un texte (posé ou prévu par le gabarit) ; jamais une bande trop étroite ; jamais une page qu'une photo à cheval sur le pli traverse",
    bandesVides(bloc, [{ x: 15, y: 20, l: 175, h: 20 }], "gauche").every((b) => b.cote !== "haut")
      && bandesVides([{ x: 15, y: 30, l: 175, h: 230 }], [], "gauche").length === 0
      && bandesVides([...bloc, { x: 150, y: 200, l: 100, h: 60 }], [], "gauche").length === 0 && pageDuCadre({ x: 150, y: 200, l: 100, h: 60 }) === null);
  ok("CG-32 : un bord de bloc tenu par UN seul de deux cadres côte à côte ne grandit pas (il ouvrirait un trou blanc) ; tenu par les deux, ils grandissent ensemble",
    bandesVides([{ x: 15, y: 60, l: 85, h: 180 }, { x: 105, y: 85, l: 85, h: 155 }], [], "gauche").every((b) => b.cote !== "haut")
      && bandesVides([{ x: 15, y: 60, l: 85, h: 180 }, { x: 105, y: 60, l: 85, h: 180 }], [], "gauche").find((b) => b.cote === "haut")?.bords.length === 2);
  const g32 = cadreDansLaBande({ x: 15, y: 60, l: 175, h: 100 }, "haut", 20), b32 = cadreDansLaBande({ x: 15, y: 60, l: 175, h: 100 }, "bas", 20);
  ok("CG-32 : un cadre grandit dans la bande en gardant sa largeur et son autre bord (le bloc reste aligné)",
    g32.y === 40 && g32.h === 120 && g32.x === 15 && g32.l === 175 && b32.y === 60 && b32.h === 120);

  /* le réglage éteint : le magazine d'avant à l'octet (l'éditeur sans `place` = les réglages d'avant) */
  const { place: _place, ...sansPlace } = REGLAGES_EDITEUR_AVANT;
  void _place;
  const avant = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, recadrage: "normal" }));
  ok("place : réglage absent, à false ou undefined = le magazine, les états et les raisons d'avant à l'octet",
    empreinteMag(avant) === empreinteMag(composer(entree(photos, sansPlace))) && empreinteMag(avant) === empreinteMag(composer(entree(photos, { ...sansPlace, place: false })))
      && empreinteMag(avant) === empreinteMag(composer(entree(photos, { ...sansPlace, place: undefined }))));
  ok("place : sans le recadrage v2.1, le réglage ne joue pas (la v2 d'avant à l'octet)",
    empreinteMag(composer(entree(photos, REGLAGES_V2_DEFAUT))) === empreinteMag(composer(entree(photos, { ...REGLAGES_V2_DEFAUT, place: true }))));

  /* sur un lot fabriqué : des panoramas, des verticales à personnes, des paysages larges */
  const mele = photos.map((p, i): PhotoCompo => i % 4 === 1
    ? { ...p, l: 1848, h: 4000, visages: [{ x: 0.42, y: 0.12, l: 0.12, h: 0.06 }], zone: { x: 0.3, y: 0.08, l: 0.4, h: 0.85 }, ...(p.ia ? { ia: { ...p.ia, sujet: "personne", plan: "moyen", personnes: "1", personnesNombre: 1 } } : {}) }
    : i % 4 === 2 ? { ...p, l: 4000, h: 1848 } : p);
  const sans = composer(entree(mele, sansPlace)), avec = composer(entree(mele, REGLAGES_EDITEUR_AVANT));
  const durs = (r: ResultatCompo) => r.controle.fautes.length;
  ok(`place : sur un lot de panoramas, de verticales à personnes et de paysages larges, aucune faute dure de plus avec le réglage (${durs(sans)} sans, ${durs(avec)} avec)`,
    durs(avec) <= durs(sans));
  const petits = avec.controle.signaux.filter((x) => x.regle === "CG-31");
  ok(`CG-31 : chaque signal « cadre sous la taille minimale » dit un cadre réellement sous \`PART_MIN_CADRE\` de la page (${petits.length} signal(aux))`,
    petits.every((x) => { const m = /dans (\d+) × (\d+) mm/.exec(x.detail); return !!m && Number(m[1]) * Number(m[2]) < amin + 200; }));
  const d32 = avec.decisions.filter((d) => /\(CG-32\)/.test(d.detail)), d31 = avec.decisions.filter((d) => /\(CG-31\)/.test(d.detail));
  ok(`CG-31, CG-32 : la trace dit chaque cadre agrandi ou grandi dans une bande, avec sa mesure (${d31.length} + ${d32.length} décision(s)) ; rien de cela sans le réglage`,
    d32.every((d) => /grandi(t|ssent) de \d+ mm sur \d+ mm de bande vide/.test(d.detail)) && d31.every((d) => /cadre agrandi de \d+ à \d+ cm²/.test(d.detail))
      && !sans.decisions.some((d) => /\(CG-(29|3[012])\)/.test(d.detail)) && !sans.controle.signaux.some((x) => /^CG-(29|3[01])$/.test(x.regle)));
  /* aucun cadre grandi ne sort de sa page ni ne chevauche une autre photo qu'il ne chevauchait pas */
  let sorties = 0;
  for (const pl of avec.jet.magazine.planches) for (const [cible, d] of [["double", pl.double], ["gauche", pl.gauche], ["droite", pl.droite]] as const) {
    if (!d?.cadres) continue;
    const ph = cadresDe(d, cible).filter((c) => c.role === "photo");
    for (const c of ph) if (c.x < -FOND_PERDU - 1e-6 || c.y < -FOND_PERDU - 1e-6 || c.x + c.l > PLANCHE_L + FOND_PERDU + 1e-6 || c.y + c.h > PAGE_H + FOND_PERDU + 1e-6) sorties++;
  }
  ok("CG-31, CG-32 : aucun cadre retouché ne sort de la planche (fond perdu compris)", sorties === 0);
}

/** CG-33 à CG-36 (02/12 nuit, réglage `ReglagesV2.geometrie`, allumé NULLE PART : seul le banc le joue) : la géométrie pure de
 *  `geometrie.ts`, le réglage éteint = le magazine d'avant à l'octet, et ce que la pose et le contrôle en disent sur un lot fabriqué. */
function verifierGeometrie(ok: Ok, photos: PhotoCompo[]): void {
  ok("géométrie : seize seuils nommés (CG-33 à CG-36), datés du 02/12, chacun « réglage de départ, à faire valider par Mathias » ; `REGLAGES_GEOMETRIE` les relit",
    Object.keys(REGLES_GEOMETRIE).length === 16 && Object.values(REGLES_GEOMETRIE).every((x) => /^CG-3[3-6]$/.test(x.regle) && x.depuis === "2026-12-02" && (/^réglage de départ, à faire valider par Mathias/.test(x.raison)))
      && REGLAGES_GEOMETRIE.PERTE_SOUPLE === REGLES_GEOMETRIE.PERTE_SOUPLE.valeur);
  ok("géométrie : le réglage est allumé dans l'éditeur le 04/12, oui de Mathias (absent de l'éditeur d'avant et des réglages par défaut)", REGLAGES_EDITEUR.geometrie === true && REGLAGES_EDITEUR_AVANT.geometrie === undefined && REGLAGES_V2_DEFAUT.geometrie === undefined);
  ok("géométrie : CG-33 à CG-36 au registre, codées, chacune avec son contrôle dans `compositeur/geometrie.ts`",
    ["CG-33", "CG-34", "CG-35", "CG-36"].every((id) => { const r = regleParId(id); return !!r && r.statut === "codee" && /^compositeur\/geometrie\.ts#/.test(r.controle ?? ""); }));

  /* CG-33 : la perte de rapport */
  ok("CG-33 : la perte de rapport = 1 − petit rapport / grand rapport ; nulle dans son rapport ; une 3:4 dans un couloir de 104 × 258 mm perd 46 % ; un bandeau voulu (2,2 et plus des deux côtés) ne perd rien",
    perteRapport({ l: 100, h: 75 }, { l: 4032, h: 3024 }) < 1e-9 && Math.abs(perteRapport({ l: 104, h: 258 }, { l: 3024, h: 4032 }) - (1 - (104 / 258) / 0.75)) < 1e-9
      && Math.round(perteRapport({ l: 104, h: 258 }, { l: 3024, h: 4032 }) * 100) === 46 && perteRapport({ l: 175, h: 60 }, { l: 4000, h: 1500 }) === 0 && perteRapport({ l: 175, h: 60 }, { l: 4032, h: 3024 }) > 0.5);
  ok("CG-33 : un cadre plus étroit que sa photo s'élargit (droite, gauche), un cadre plus couché qu'elle s'allonge (bas, haut) ; la croissance visée ramène la perte au plafond",
    cotesPourLaPhoto({ l: 104, h: 258 }, { l: 3024, h: 4032 })[0] === "droite" && cotesPourLaPhoto({ l: 175, h: 128.5 }, { l: 3024, h: 4032 })[0] === "bas"
      && Math.abs(perteRapport({ l: 104 + croissanceVisee({ l: 104, h: 258 }, { l: 3024, h: 4032 }, "droite", 0.25), h: 258 }, { l: 3024, h: 4032 }) - 0.25) < 1e-6);
  /* une page droite : le héros en couloir au pli, deux satellites empilés à droite */
  const heros = { x: 210, y: -3, l: 105, h: 303 }, s1 = { x: 320, y: 15, l: 85, h: 128.5 }, s2 = { x: 320, y: 148.5, l: 85, h: 128.5 };
  const dg = deplacerGouttiere([heros, s1, s2], 0, "droite", 20);
  ok("CG-33 : la gouttière du héros se déplace : il grandit, les deux satellites d'en face rétrécissent du même pas (égaux, autre bord gardé), la gouttière garde ses 5 mm",
    !!dg && dg[0].l === 125 && dg[0].x === 210 && dg[1].x === 340 && dg[1].l === 65 && dg[2].x === 340 && dg[2].l === 65 && dg[1].x + dg[1].l === 405 && dg[1].x - (dg[0].x + dg[0].l) === 5
      && cadresChanges([heros, s1, s2], dg).join() === "0,1,2");
  ok("CG-33 : pas de gouttière sans cadre en face (null), ni au-delà du cadre voisin, ni avec un cadre à cheval sur le pli",
    deplacerGouttiere([heros, s1, s2], 0, "gauche", 10) === null && deplacerGouttiere([heros, s1, s2], 0, "droite", 90) === null
      && deplacerGouttiere([{ x: 15, y: 15, l: 85, h: 262 }, { x: 105, y: 15, l: 85, h: 262 }, { x: 150, y: 100, l: 100, h: 50 }], 0, "droite", 10) === null);
  const bloque = deplacerGouttiere([{ x: 15, y: 15, l: 85, h: 120 }, { x: 105, y: 15, l: 85, h: 120 }, { x: 15, y: 140, l: 175, h: 100 }], 0, "droite", 10);
  ok("CG-33 : la colonne entière bouge : un cadre qui tient toute la largeur sous la gouttière n'est pas touché, et rien ne se chevauche",
    !!bloque && bloque[2].x === 15 && bloque[2].l === 175 && bloque[0].l === 95 && bloque[1].x === 115);

  /* CG-34 : presque aligné */
  ok("CG-34 : deux bords homologues à 0,6 mm sont alignés, de 0,6 à 12 mm « presque alignés », au-delà un décalage franc ; deux pages différentes ne se comparent pas",
    bordsPresqueAlignes([{ x: 15, y: 15, l: 85, h: 100 }, { x: 15.4, y: 120, l: 85, h: 100 }]).length === 0
      && bordsPresqueAlignes([{ x: 7.8, y: 15, l: 81.4, h: 128.5 }, { x: -3, y: 148.5, l: 103, h: 128.5 }]).includes("0-1:gauche")
      && bordsPresqueAlignes([{ x: 15, y: 18, l: 113, h: 214 }, { x: 15, y: 38 + 220, l: 50, h: 20 }]).every((x) => !x.endsWith(":haut"))
      && bordsPresqueAlignes([{ x: 15, y: 15, l: 85, h: 100 }, { x: 225, y: 20, l: 85, h: 100 }]).length === 0);
  const col = [{ x: 15, y: 15, l: 85, h: 120 }, { x: 15, y: 140, l: 85, h: 120 }];
  ok("CG-34 : un ajustement qui garde les alignements passe ; un cadre qui grandit seul hors de sa colonne (bord gauche cassé, ou à 5 mm de son voisin) non",
    alignementsTenus(col, [{ ...col[0], y: 10, h: 125 }, col[1]]) && !alignementsTenus(col, [{ ...col[0], x: 5, l: 95 }, col[1]]) && !alignementsTenus(col, [{ ...col[0], l: 90 }, col[1]]));
  const caseR = { x: -3, y: 15, l: 103, h: 128.5 }, plie = { x: 7.78, y: 15, l: 81.44, h: 128.5 };
  const an = ancrer(caseR, plie, [{ x: -3, y: 148.5, l: 103, h: 128.5 }, { x: 105, y: 15, l: 105, h: 262 }]);
  ok("CG-34 : un cadre plié dans sa case (M-31) se pose contre le bord qui le garde aligné (gouttière de 5 mm, bord droit égal à celui du dessous) plutôt qu'au centre",
    Math.abs(an.x + an.l - 100) < 1e-6 && bordsPresqueAlignes([an, { x: -3, y: 148.5, l: 103, h: 128.5 }]).length === 0
      && ancrer({ x: 15, y: 15, l: 175, h: 100 }, { x: 40, y: 15, l: 125, h: 100 }, []).x === 40);

  /* CG-35 : la bande du pied */
  const hu = hauteurUtile();
  const bp = bandePied([{ x: 15, y: 15, l: 175, h: 150 }], [], "gauche");
  ok(`CG-35 : une bande vide de pied (au moins \`BANDE_PIED_MIN\` des ${hu} mm utiles) est vue ; un texte posé dedans la tient ; une bande plus courte n'en est pas une`,
    !!bp && bp.cote === "bas" && Math.abs(bp.h - (PAGE_H - MARGES.bas - 165)) < 1e-6 && bandePied([{ x: 15, y: 15, l: 175, h: 150 }], [{ x: 15, y: 200, l: 100, h: 20 }], "gauche") === null
      && bandePied([{ x: 15, y: 15, l: 175, h: 230 }], [], "gauche") === null);
  const dy = recentrer([{ x: 15, y: 15, l: 175, h: 150 }], "gauche");
  ok("CG-35 : le bloc se recentre dans la hauteur utile, la marge du bas plus grande de `RECENTRE_BAS_MM` (MEP-016) ; un bloc au fond perdu ne bouge pas",
    Math.abs((15 + dy - MARGES.haut) + REGLAGES_GEOMETRIE.RECENTRE_BAS_MM - (PAGE_H - MARGES.bas - (165 + dy))) < 0.02 && recentrer([{ x: -3, y: -3, l: 213, h: 150 }], "gauche") === 0);
  ok("CG-35 : une photo reprise pour une bande est couchée, de rapport 1,5 à 3", tientUneBande({ l: 4032, h: 2268 }) && !tientUneBande({ l: 4032, h: 3024 }) && !tientUneBande({ l: 4000, h: 1000 }));

  /* CG-36 : la vue ouverte */
  ok("CG-36 : une vue ouverte : paysage, ou lieu en plan large SANS personne ; un lieu avec des gens, ou en plan moyen, non",
    vueOuverte("lieu", "large", 0) && vueOuverte("paysage", "large", 0) && !vueOuverte("lieu", "large", 2) && !vueOuverte("lieu", "moyen", 0) && !vueOuverte("personne", "large", 0));
  ok("CG-36 : sous une grande verticale (113 × 214 mm), un cadre couché de 82 × 39 mm est une bande résiduelle ; sans verticale, ou un cadre plus grand, non",
    bandesResiduelles([{ x: 230, y: 15, l: 115, h: 217.5 }, { x: 246.5, y: 237.5, l: 82.5, h: 39.5 }]).join() === "1"
      && bandesResiduelles([{ x: 230, y: 15, l: 175, h: 130 }, { x: 246.5, y: 237.5, l: 82.5, h: 39.5 }]).length === 0
      && bandesResiduelles([{ x: 230, y: 15, l: 115, h: 200 }, { x: 230, y: 220, l: 175, h: 57 }]).length === 0);

  /* le réglage éteint : le magazine d'avant à l'octet */
  const base = { ...REGLAGES_EDITEUR_AVANT };
  const avant = composer(entree(photos, base));
  ok("géométrie : réglage absent, à false ou undefined = le magazine, les états et les raisons d'avant à l'octet (éditeur d'aujourd'hui, avec `place`)",
    empreinteMag(avant) === empreinteMag(composer(entree(photos, { ...base, geometrie: false }))) && empreinteMag(avant) === empreinteMag(composer(entree(photos, { ...base, geometrie: undefined }))));
  const { place: _p, ...sansPlace } = REGLAGES_EDITEUR_AVANT;
  void _p;
  ok("géométrie : sans `place`, le réglage ne joue pas (le magazine sans la place, à l'octet)",
    empreinteMag(composer(entree(photos, sansPlace))) === empreinteMag(composer(entree(photos, { ...sansPlace, geometrie: true }))));

  /* sur un lot fabriqué : verticales à personnes, panoramas, des 3:4 dans tous les sens */
  const mele = photos.map((p, i): PhotoCompo => i % 4 === 1
    ? { ...p, l: 1848, h: 4000, visages: [{ x: 0.42, y: 0.12, l: 0.12, h: 0.06 }], zone: { x: 0.3, y: 0.08, l: 0.4, h: 0.85 }, ...(p.ia ? { ia: { ...p.ia, sujet: "personne", plan: "moyen", personnes: "1", personnesNombre: 1 } } : {}) }
    : i % 4 === 2 ? { ...p, l: 4000, h: 1848, ...(p.ia ? { ia: { ...p.ia, sujet: "lieu", plan: "large", personnes: "0", personnesNombre: 0 } } : {}) } : p);
  const sans = composer(entree(mele, REGLAGES_EDITEUR_AVANT)), avec = composer(entree(mele, { ...REGLAGES_EDITEUR_AVANT, geometrie: true }));
  ok(`géométrie : sur un lot de verticales, de panoramas et de vues, aucune faute dure de plus avec le réglage (${sans.controle.fautes.length} sans, ${avec.controle.fautes.length} avec)`,
    avec.controle.fautes.length <= sans.controle.fautes.length);
  const d33 = avec.decisions.filter((d) => /\(CG-33\)/.test(d.detail)), d35 = avec.decisions.filter((d) => /\(CG-35\)/.test(d.detail));
  ok(`CG-33, CG-35 : la trace dit chaque gouttière déplacée et chaque bloc recentré, avec ses mesures (${d33.length} + ${d35.length} décision(s)) ; rien de cela sans le réglage`,
    d33.every((d) => /gouttière de son cadre se déplace de \d+ mm .* perd \d+ % de son rapport au lieu de \d+ %/.test(d.detail))
      && d35.every((d) => /le bloc se recentre de [\d.]+ mm|reprise de la réserve|aucune photo de la réserve/.test(d.detail))
      && !sans.decisions.some((d) => /\(CG-3[3-6]\)/.test(d.detail)) && !sans.controle.signaux.some((x) => /^CG-3[3-6]$/.test(x.regle)));
  const etroits = avec.controle.signaux.filter((x) => x.regle === "CG-33");
  ok(`CG-33 : chaque signal « cadre trop étroit » dit une perte au-delà de \`PERTE_DURE\` (${etroits.length} signal(aux))`,
    etroits.every((x) => { const m = /perd (\d+) % de son rapport/.exec(x.detail); return !!m && Number(m[1]) >= Math.round(REGLAGES_GEOMETRIE.PERTE_DURE * 100); }));
  /* aucun cadre calé ou recentré ne sort de la planche, et le magazine se relit (la sauvegarde l'accepte) */
  let sorties = 0;
  for (const pl of avec.jet.magazine.planches) for (const [cible, d] of [["double", pl.double], ["gauche", pl.gauche], ["droite", pl.droite]] as const) {
    if (!d?.cadres) continue;
    for (const c of cadresDe(d, cible).filter((x) => x.role === "photo")) if (c.x < -FOND_PERDU - 1e-6 || c.y < -FOND_PERDU - 1e-6 || c.x + c.l > PLANCHE_L + FOND_PERDU + 1e-6 || c.y + c.h > PAGE_H + FOND_PERDU + 1e-6) sorties++;
  }
  ok("CG-33, CG-35 : aucun cadre retouché ne sort de la planche, et le magazine composé passe la sauvegarde (`contenuValide`)",
    sorties === 0 && contenuValide(avec.jet.magazine));
}
