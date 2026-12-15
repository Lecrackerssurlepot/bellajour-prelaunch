/**
 * Les tests de LA VUE « ÉTAPES », ONGLET LECTURE (13/12/2026, D38, case 3 de `docs/moteur/METHODE.md`), lancés par `verif-atelier.ts`
 * (et seuls : `npx tsx --tsconfig tsconfig.json scripts/verif-mep-etape-lecture.ts`). Sans base ni réseau, sur un lot FABRIQUÉ.
 *
 * Ce qu'ils gardent : le rapport ne décide rien et n'invente rien. Chaque photo y est une fois ; ce qui « part au Tri » est l'objet même
 * rendu par le pont du moteur (`entreeDepuisEditeur`) ; l'entonnoir est celui du moteur (`entonnoirA`) ; une information absente reste
 * `null`, jamais un zéro ; aucun seuil n'est recopié dans le module ; les huit étapes suivent `ORDRE_MOTEURS`.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ETAPES, exportDuRapport, filtrerTraitements, rapportDeLecture, type DonneesLecture } from "@/lib/mise-en-page/etapes/lecture";
import { compositionDeReference } from "@/lib/mise-en-page/etapes/composition";
import { donneesDepuisEntrees, ecritureStable, exportDesEntrees, figerEntrees, lireEntrees, projetDesEntrees } from "@/lib/mise-en-page/etapes/entrees";
import { ORDRE_MOTEURS } from "@/lib/mise-en-page/moteurs/contrats";
import { REGLAGES, lireMesures, tagsDeLecture, type Mesure } from "@/lib/mise-en-page/editeur";
import { entonnoirA } from "@/lib/mise-en-page/editeur/lireLesPhotos";
import { FORMAT_LECTURE_IA, relierLectureIA, type LectureIA } from "@/lib/mise-en-page/editeur/lectureIA";
import type { PhotoMaq } from "@/lib/mise-en-page/editeur/types";
import { entreeDepuisEditeur } from "@/lib/mise-en-page/compositeur/depuisEditeur";

type Rapporter = (nom: string, reussi: boolean) => void;

function graine(n: number): () => number { let s = n >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const hex = (r: () => number) => Array.from({ length: 16 }, () => Math.floor(r() * 16).toString(16)).join("");
const nom = (i: number) => `P_${String(i).padStart(4, "0")}.JPG`;

/** 20 photos sur 2 jours : deux empreintes identiques (un doublon), une très floue, une trop petite, une jamais mesurée, une sans date ni GPS. */
function lot(): DonneesLecture {
  const r = graine(11);
  const cat = new Map<string, PhotoMaq>();
  const mes = new Map<string, Mesure>();
  for (let i = 0; i < 20; i++) {
    const id = `p${i}`;
    const petite = i === 7;
    cat.set(id, {
      id, nom: nom(i), l: petite ? 1200 : 4000, h: petite ? 900 : 3000, date: i === 19 ? null : `2026-06-${i < 10 ? "12" : "13"}T${String(9 + (i % 10)).padStart(2, "0")}:00:00`,
      personne: "atelier", lien: null, type: "atelier", coeur: false, signalee: false, autresMagazines: [], nouvelle: false, vignette: null,
      ville: i === 19 ? null : i < 10 ? "Ville A" : "Ville B", pays: i === 19 ? null : "Pays", gps: i === 19 ? null : { lat: 40 + i / 100, lon: -3 }, appareil: "Appareil",
    });
    if (i === 18) continue;   // jamais mesurée
    mes.set(id, {
      nettete: i === 4 ? 3 : 300 + Math.floor(r() * 200), dhash: i === 3 ? "" : hex(r), visages: i % 4 === 0 ? [{ x: 0.4, y: 0.3, l: 0.1, h: 0.12, nettete: 200 }] : [],
      zone: i % 4 === 0 ? { x: 0.3, y: 0.2, l: 0.4, h: 0.5 } : null, lumi: { moyenne: 120, noirs: 0.01, blancs: 0.01 }, palette: ["#4a6fa5", "#d9c7a7"],
    } as Mesure);
  }
  mes.get("p3")!.dhash = mes.get("p2")!.dhash;   // p2 et p3 : la même image
  const lecture = lireMesures(cat, mes);
  const ia: LectureIA = {
    format: FORMAT_LECTURE_IA, version: 2, rafales: [], groupes: [],
    photos: Object.fromEntries([0, 1, 5, 6].map((i) => [nom(i), { role: { role: "heros", interet: 0.8, raison: "essai" }, sujet: "paysage", ...(i === 0 ? { regard: { moment: "m", idee: "i", recadrage: "r", plat: "" } } : {}) }])),
    lecture: { modeles: ["modele-essai"], dollars: 0.12, quand: "2026-12-13T10:00:00.000Z" },
  } as LectureIA;
  return { catalogue: cat, lecture, lectureIA: relierLectureIA(ia, cat), ecarteesAtelier: new Set(["p9"]) };
}

export function verifierMepEtapeLecture(ok: Rapporter, titre: (t: string) => void): void {
  titre("Vue « Étapes », onglet Lecture (D38, case 3) : le rapport ne décide rien et n'invente rien");
  const d = lot();
  const R = rapportDeLecture(d);
  const ids = R.traitements.map((t) => t.id);

  ok("les huit étapes suivent ORDRE_MOTEURS (contrats.ts), dans l'ordre, numérotées de 1 à 8 ; seule la Lecture a son onglet",
    ETAPES.length === ORDRE_MOTEURS.length && ETAPES.every((e, i) => e.cle === ORDRE_MOTEURS[i] && e.numero === i + 1) && ETAPES.filter((e) => e.visible).map((e) => e.cle).join() === "lecture");
  ok(`chaque photo du catalogue apparaît une fois et une seule (${ids.length} pour ${d.catalogue.size})`, ids.length === d.catalogue.size && new Set(ids).size === ids.length && R.photos === d.catalogue.size);

  const entree = entreeDepuisEditeur({ catalogue: d.catalogue, lecture: d.lecture, lectureIA: d.lectureIA, ecarteesAtelier: d.ecarteesAtelier, fiche: {}, titre: "", quand: "" });
  ok("« ce qui part au Tri » est ce que le pont du moteur rend (entreeDepuisEditeur), photo par photo, à l'identique",
    R.versTri.photos === entree.photos.length && entree.photos.every((p) => JSON.stringify(R.traitements.find((t) => t.id === p.id)?.versTri) === JSON.stringify(p)));
  ok("les écarts comptés pour le Tri sont ceux que le pont a posés, ni plus ni moins",
    R.versTri.ecarts.reduce((n, e) => n + e.photos, 0) === entree.photos.filter((p) => p.ecart).length && R.versTri.ecarts.length > 0);

  const A = entonnoirA(d.catalogue, d.lecture, d.ecarteesAtelier);
  ok("l'entonnoir avant l'IA est celui du moteur (entonnoirA) : mêmes photos envoyables, mêmes raisons de retenue",
    R.traitements.every((t) => t.ia.envoyable === A.lues.includes(t.id) && (t.ia.retenue ?? null) === (A.ecartees.get(t.id) ?? null)));
  const de = (id: string) => R.traitements.find((t) => t.id === id)!;
  ok("D3 (D39) : seules la photo écartée par l'atelier et la trop petite sont retenues avant l'IA ; la floue et les deux photos de la pile partent",
    de("p9").ia.retenue === "ecartee" && de("p7").ia.retenue === "petite" && de("p4").ia.retenue === null && de("p4").ia.envoyable && [de("p2"), de("p3")].every((t) => t.ia.retenue === null && t.ia.envoyable));
  ok("les étiquettes sont celles du moteur (tagsDeLecture)", (() => { const t = tagsDeLecture(d.catalogue, d.lecture); return R.traitements.every((x) => x.tags.join() === (t.get(x.id) ?? []).join()); })());
  ok("la pile du doublon : une tête, une photo dessous, comptée dans le lot", de("p2").pile !== null && de("p3").pile !== null && [de("p2").pile!.place, de("p3").pile!.place].sort().join() === "sous,tete" && R.lot.piles.sous === 1);

  const val = (id: string, cle: string) => de(id).infos.find((i) => i.cle === cle)!.valeur;
  ok("une valeur absente n'est jamais un zéro : la photo jamais mesurée n'a ni netteté, ni empreinte, ni visages, ni zone",
    !de("p18").mesuree && ["nettete", "empreinte", "visages", "zone", "lumiere", "palette"].every((c) => val("p18", c) === null));
  ok("une photo mesurée sans visage dit « 0 », une photo non mesurée ne dit rien : les deux ne se confondent pas", val("p1", "visages") === "0" && val("p18", "visages") === null);
  ok("la photo sans date ni GPS le dit : date, GPS, ville et pays absents", ["date", "gps", "ville", "pays"].every((c) => val("p19", c) === null));
  ok("une photo pas lue par l'IA n'a ni rôle ni sujet ; une photo lue les a ; le regard fin n'est dit que là où il existe",
    val("p2", "role") === null && val("p2", "sujet") === null && val("p0", "role") === "heros" && de("p0").ia.regard && !de("p1").ia.regard && de("p1").ia.lue);
  ok("les champs que l'éditeur ne demande pas (rôle dans l'histoire, lumière lue, boîtes à garder, défauts, lieu vu) restent absents et sont comptés en manques",
    ["role_narratif", "lumiere_ia", "garder", "defauts", "lieu_vu"].every((c) => R.traitements.every((t) => t.infos.find((i) => i.cle === c)!.valeur === null))
    && ["Sans rôle dans l'histoire", "Sans lieu vu"].every((l) => R.manques.find((m) => m.libelle === l)?.photos === R.photos));
  ok("les manques sont comptés juste : 1 sans date, 1 sans mesure, 16 pas lues par l'IA",
    R.manques.find((m) => m.libelle === "Sans date de prise")?.photos === 1 && R.manques.find((m) => m.libelle === "Sans mesure locale")?.photos === 1 && R.manques.find((m) => m.libelle === "Pas lues par l'IA")?.photos === 16);

  const o = (k: string) => R.outils.find((x) => x.outil === k)!;
  ok("le tableau des outils : 10 outils ; mesure sur 19 photos ; IA par planches 4 lues ; regard fin 1 ; complément, voyage et lieux pas demandés ; atelier 1 écartée",
    R.outils.length === 10 && !o("ia_complement").fait && o("ia_complement").photos === 0 && o("mesure").photos === 19 && o("ia_planche").photos === 4 && o("ia_planche").fait && o("ia_regard").photos === 1 && !o("ia_voyage").fait && !o("ia_lieux").fait && o("atelier").fait);
  /* 13/12 (fiche complète) : tout ce que la fiche d'une photo lue peut porter est montré, avec l'outil qui l'a donné ; absent reste absent */
  ok("la fiche montre aussi le complément de planche, le regard complémentaire, le classement, le motif et le détail du regard fin, et rien quand ce n'est pas lu", (() => {
    const riche = { ...d.lectureIA!.source, photos: { ...d.lectureIA!.source.photos, [nom(1)]: { ...d.lectureIA!.source.photos[nom(1)], force_image: 0.7, pose: "spontane", geste: true, insolite: false, sujet_special: "animal", motif: "azulejos",
      expression: "sourire", yeux_fermes: "non", point_accroche: true, accroche: "le chien", regard_vers: "objectif", couverture_classee: { rang: 2, type: "portrait", raison: "r" } } } } as unknown as LectureIA;
    const S = rapportDeLecture({ ...d, lectureIA: relierLectureIA(riche, d.catalogue) });
    const v = (id: string, cle: string) => S.traitements.find((t) => t.id === id)!.infos.find((i) => i.cle === cle)!;
    return v("p1", "force_image").valeur === "0,7" && v("p1", "pose").valeur === "spontane" && v("p1", "geste").valeur === "oui" && v("p1", "insolite").valeur === "non" && v("p1", "motif").valeur === "azulejos"
      && v("p1", "expression").valeur === "sourire" && v("p1", "expression").outil === "ia_complement" && v("p1", "point_accroche").valeur === "le chien" && v("p1", "couverture_classee").valeur === "2 (portrait)"
      && S.outils.find((x) => x.outil === "ia_complement")!.fait && S.outils.find((x) => x.outil === "ia_complement")!.photos === 1
      && v("p0", "regard_moment").valeur === "m" && v("p0", "regard_plat").valeur === "aucun" && v("p0", "couverture").valeur === "non" && v("p1", "regard_moment").valeur === null
      && ["force_image", "expression", "motif", "flore", "type_endroit", "recadrage_propose", "aplats", "texte_lignes"].every((c) => v("p5", c).valeur === null)
      && new Set(S.traitements[0].infos.map((i) => i.cle)).size === S.traitements[0].infos.length;
  })());
  ok("le coût et le modèle de la lecture IA viennent de la lecture elle-même", R.lot.ia?.dollars === 0.12 && R.lot.ia.modeles.join() === "modele-essai" && R.lot.ia.chapitres === null);
  ok("sans lecture IA : aucune photo lue, aucun coût, l'outil est dit « pas fait »", (() => { const s = rapportDeLecture({ ...d, lectureIA: null }); return s.lot.ia === null && !s.outils.find((x) => x.outil === "ia_planche")!.fait && s.traitements.every((t) => !t.ia.lue); })());
  ok("les réglages montrés sont ceux de REGLAGES, tous, avec leur règle", R.reglages.length === Object.keys(REGLAGES).length && R.reglages.every((x) => x.valeur === REGLAGES[x.nom as keyof typeof REGLAGES].valeur && !!x.regle));

  ok("les filtres rangent sans perdre : mesurées + non mesurées = toutes ; lues + pas lues = toutes",
    filtrerTraitements(R.traitements, "mesurees").length + filtrerTraitements(R.traitements, "non_mesurees").length === R.photos
    && filtrerTraitements(R.traitements, "lues").length + filtrerTraitements(R.traitements, "non_lues").length === R.photos && filtrerTraitements(R.traitements, "toutes").length === R.photos);
  ok("déterminisme : deux rapports du même état sont identiques", JSON.stringify(rapportDeLecture(d)) === JSON.stringify(R));
  ok("l'export se relit, porte son format, et ne contient aucune image", (() => { const j = exportDuRapport(R, "Essai", "2026-12-13"); return JSON.parse(j).format === "bj-etape-lecture" && !/data:image|base64|https?:\/\//.test(j); })());

  const source = readFileSync(join(process.cwd(), "src/lib/mise-en-page/etapes/lecture.ts"), "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  ok("le module ne recopie aucun seuil : pas un nombre de décision dans son code (hors mise en forme)", !/[<>]=?\s*\d{2,}|\b0\.\d+\b/.test(code));
  /* 14/12 : la mesure bloquée à 33 photos sur 100 (cache du navigateur sans autorisation entre origines) */
  ok("la mesure et la lecture IA chargent leurs images par `chargerOctets` (reprise hors cache), jamais par un fetch nu", (() => {
    const lire = (f: string) => readFileSync(join(process.cwd(), "src/app/admin/atelier/mise-en-page/[id]", f), "utf8");
    const charge = lire("chargerImage.ts"), mesure = lire("mesuresClient.ts"), planche = lire("lireLesPhotosClient.ts");
    return /essai\("no-store"\)/.test(charge) && /chargerOctets\(source\)/.test(mesure) && !/await fetch\(source/.test(mesure)
      && /chargerOctets\(url, signal\)/.test(planche) && !/await fetch\(url, \{ signal \}\)/.test(planche);
  })());
  /* ── Filet, lot 1 (14/12) : les entrées figées pour le corpus de référence ── */
  {
    const dF = lot();
    const avecAdresse = new Map(dF.catalogue);
    const p0 = avecAdresse.get("p0")!;
    avecAdresse.set("p0", { ...p0, vignette: "https://exemple.test/v.jpg?signature=secret", lien: "blob:abc" });
    const f = figerEntrees({ ...dF, catalogue: avecAdresse }, "Essai", "2026-12-14T10:00:00.000Z");
    const texte = exportDesEntrees(f);
    ok("entrées figées : le fichier relu rend le même rapport de Lecture (aller-retour prouvé à l'écriture)", f.allerRetour === true);
    ok("entrées figées : aucune adresse dans le fichier (http, blob, data)", !/https?:|blob:|data:/.test(texte));
    const relu = lireEntrees(texte);
    ok("entrées figées : le fichier se relit, et le rapport rejoué égale le rapport attendu", relu.ok && ecritureStable(rapportDeLecture(donneesDepuisEntrees(relu.valeur))) === ecritureStable(relu.valeur.attendu.lecture));
    ok("entrées figées : un rapport attendu faussé se voit (le filet attrape un écart)", (() => {
      if (!relu.ok) return false;
      const faux = JSON.parse(texte) as { lecture: { floues: string[] } };
      faux.lecture.floues = [];
      const r2 = lireEntrees(JSON.stringify(faux));
      return r2.ok && ecritureStable(rapportDeLecture(donneesDepuisEntrees(r2.valeur))) !== ecritureStable(r2.valeur.attendu.lecture);
    })());
    ok("entrées figées : un autre format, une autre version ou un fichier abîmé sont refusés", !lireEntrees("{").ok && !lireEntrees(JSON.stringify({ ...f, format: "autre" })).ok && !lireEntrees(JSON.stringify({ ...f, version: 2 })).ok && !lireEntrees(JSON.stringify({ ...f, attendu: null })).ok);
    ok("entrées figées : sans lecture IA, le fichier porte null et se relit", (() => { const g = figerEntrees({ ...dF, lectureIA: null }, "Essai", "2026-12-14T10:00:00.000Z"); return g.lectureIA === null && g.allerRetour && lireEntrees(exportDesEntrees(g)).ok; })());
  }
  /* ── Filet, lot 2 (15/12) : la composition de référence (le Tri et la mise en page sur les entrées figées) ── */
  {
    const dC = lot();
    const pr = { titre: "Essai", pagesCommandees: null };
    const c1 = compositionDeReference(dC, pr);
    ok("composition de référence : deux rejeux du même projet sont identiques (date fixe, aucun hasard)", ecritureStable(c1) === ecritureStable(compositionDeReference(dC, pr)));
    ok("composition de référence : elle aboutit sur le lot fabriqué et rend ses doubles, sa sélection et ses gabarits", c1.ok && Array.isArray(c1.planches) && c1.planches.length > 0 && c1.gabarits.length > 0 && !!c1.selection);
    ok("composition de référence : une photo écartée par l'atelier change le magazine (le filet le verrait)", ecritureStable(c1) !== ecritureStable(compositionDeReference({ ...dC, ecarteesAtelier: new Set(["p0", "p1", "p5"]) }, pr)));
    const f2 = figerEntrees(dC, "Essai", "2026-12-15T10:00:00.000Z", { titre: "Essai", pagesCommandees: 24 });
    const r2 = lireEntrees(exportDesEntrees(f2));
    ok("entrées figées : le projet (titre, pages commandées) est porté et relu ; un fichier du lot 1 prend le titre du fichier et des pages inconnues",
      r2.ok && projetDesEntrees(r2.valeur).pagesCommandees === 24 && projetDesEntrees(figerEntrees(dC, "Ancien", "2026-12-14T10:00:00.000Z")).titre === "Ancien" && projetDesEntrees(figerEntrees(dC, "Ancien", "2026-12-14T10:00:00.000Z")).pagesCommandees === null);
  }
  ok("le module ne décide rien : il n'importe ni le tri ni la composition du moteur", !/selection|selectionV2|trame|pose"|compositeur\/index|composer\b/.test(code.split("\n").filter((l) => l.startsWith("import")).join("\n")));
}

if (process.argv[1]?.endsWith("verif-mep-etape-lecture.ts")) {
  let echecs = 0;
  verifierMepEtapeLecture((n, r) => { if (!r) echecs++; console.log(`  ${r ? "ok" : "KO"}  ${n}`); }, (t) => console.log(`\n${t}`));
  console.log(echecs ? `\n${echecs} ECHEC(S)` : "\nTOUT PASSE");
  process.exit(echecs ? 1 : 0);
}
