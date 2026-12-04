/**
 * LES ACCORDS PHOTOS ↔ GABARITS (03/12, fiche C25), lancé par `verif-atelier.ts`. Sans base, sans réseau, sans photo réelle. Contrôle :
 *   réglage ABSENT, vide, ou tout éteint = le résultat d'avant À L'OCTET (et sans `niveauGraphique`, les accords ne jouent pas) ;
 *   la TABLE (CG-22) : chaque ligne a sa raison et sa source, ses formes et tons existent, chaque tag de la lecture a un emploi ou est dit
 *   sans emploi ; les emplacements (regard vers la droite = à gauche) ; le type du magazine (CG-23) ;
 *   la PLEINE PAGE obligatoire (CG-24) : plafond, ordre des causes, pleine définition exigée ;
 *   les COULEURS (CG-25, CG-26) : candidats distincts, nuancier valide, l'accord retenu dans le style, aucun fond clair sans réglage,
 *   jamais deux doubles de suite avec un fond, jamais sur une double dense ;
 *   le RETOUR (CG-27) : chaque retour gardé baisse les fautes, jamais plus de fautes qu'avant ;
 *   le registre : CG-22 à CG-27 recopiés dans l'ordre, en ombre, contrôle nommé.
 */

import { composer, REGLAGES_EDITEUR, REGLAGES_V2_DEFAUT, type EntreeCompo, type IAPhoto, type PhotoCompo, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import {
  EMPLACEMENTS, FORMES_ACCORD, MELANGE_NIVEAUX, REGLAGES_ACCORDS, REGLES_ACCORDS, TABLE_ACCORDS, TAGS_DE_LA_LECTURE, TAGS_SANS_EMPLOI, choisirPleinEcran,
  coutEmplacement, coutLigne, emplacementDe, emploisDesTags, formesDe, tagsDe, tient, typeDuMagazine,
} from "@/lib/mise-en-page/compositeur/accords";
import { candidatDuCatalogue, nuancierDeLAccord, proposerAccords } from "@/lib/mise-en-page/accordsCouleurs";
import { CATALOGUE_ACCORDS } from "@/lib/mise-en-page/accordsCatalogue";
import { FORMES_RELEVEES, TONS_RELEVES, gabaritBibliotheque, ENTREES_BIBLIOTHEQUE } from "@/lib/mise-en-page/bibliotheque";
import { styleValide } from "@/lib/mise-en-page/style";
import { contenuValide } from "@/lib/mise-en-page/sauvegarde";
import { ORDRE_ACCORDS, regleParId } from "@/lib/mise-en-page/regles";
import { bilanDesRegles, lireReponses } from "./banc-ab-reponses";

type Ok = (nom: string, reussi: boolean) => void;

function graine(n: number): () => number {
  let s = n >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const DIMS = { L: [4032, 3024], P: [3024, 4032] } as const;
const CHALEUR = Array.from({ length: 256 }, (_, k) => { const x = k % 16, y = Math.floor(k / 16); return Math.abs(x - 7.5) < 4 && Math.abs(y - 7.5) < 4 ? "8" : "1"; }).join("");
const PALETTES = [["#4a6fa5", "#d9c7a7", "#2b2b2b"], ["#c8693a", "#f1e3cf", "#3b2a20"], ["#5f7d4e", "#e8e2cf", "#1f2a1c"]];

/** Un lot varié : paysages, groupes, regards, nuit, objets, dans quatre jours. */
function lot(): PhotoCompo[] {
  const r = graine(77);
  const out: PhotoCompo[] = [];
  for (let j = 0; j < 4; j++) for (let k = 0; k < 13; k++) {
    const i = j * 13 + k;
    const forme: keyof typeof DIMS = r() < 0.5 ? "P" : "L";
    const sorte = i % 5;
    const ia: IAPhoto = {
      interet: 0.4 + 0.55 * r(), role: k === 0 ? "heros" : sorte === 3 ? "detail" : "satellite",
      sujet: sorte === 0 ? "paysage" : sorte === 1 || sorte === 2 ? "personnes" : "objet", plan: sorte === 0 ? "large" : sorte === 3 ? "serre" : "moyen",
      personnes: sorte === 1 ? "groupe" : sorte === 2 ? "1" : "0", momentJournee: j === 3 ? "nuit" : "jour", ambiance: j === 3 ? "festif" : "calme",
      lieuLu: null, couverture: false, personnesNombre: sorte === 1 ? 4 : sorte === 2 ? 1 : 0, forceImage: 0.4 + 0.55 * r(),
      ...(sorte === 2 ? { regardVers: r() < 0.5 ? ("droite" as const) : ("gauche" as const) } : {}),
    };
    const [l, h] = DIMS[forme];
    out.push({
      id: `a${i}`, nom: `A_${String(i).padStart(4, "0")}.JPG`, l, h,
      date: `2025-07-${String(10 + j).padStart(2, "0")}T${String(8 + k).padStart(2, "0")}:${String(Math.floor(r() * 50)).padStart(2, "0")}:00`,
      netteteRel: 0.8 + 0.4 * r(), visages: sorte === 1 || sorte === 2 ? [{ x: 0.42, y: 0.3, l: 0.12, h: 0.14 }] : [], zone: { x: 0.3, y: 0.3, l: 0.4, h: 0.4 },
      palette: PALETTES[i % 3], calme: "haut", moment: null, ecart: null, ia, chapitre: null,
      empreinte: Array.from({ length: 16 }, () => Math.floor(r() * 16).toString(16)).join(""), numeroGalerie: 4000 + i, chaleur: CHALEUR,
    });
  }
  out.sort((a, b) => (a.date! < b.date! ? -1 : 1));
  for (const p of out) p.moment = p.date!.slice(0, 13);
  return out;
}
const entree = (photos: PhotoCompo[], v2: ReglagesV2): EntreeCompo => ({ photos, voyage: null, lieux: null, fiche: { theme: "road_trip" }, titre: "Essai", piles: 0, quand: "2026-12-03T00:00:00.000Z", v2 });
const tout = (r: ResultatCompo) => JSON.stringify(r);

export async function verifierMepAccords(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("Mise en page : les accords photos ↔ gabarits (C25, CG-22 à CG-27)");
  const photos = lot();
  const N2: ReglagesV2 = { ...REGLAGES_V2_DEFAUT, recadrage: "normal", niveauGraphique: 2 };

  /* ── 1. éteint = à l'octet ── */
  const base = composer(entree(photos, N2));
  const vide = composer(entree(photos, { ...N2, accords: {} }));
  const eteint = composer(entree(photos, { ...N2, accords: { table: false, pleinEcran: false, retour: false, fondClair: true } }));
  ok("accords absents, vides ou tous éteints : le résultat ENTIER identique à l'octet (magazine, décisions, contrôle, trace)", tout(base) === tout(vide) && tout(base) === tout(eteint));
  const sansNiveau = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, recadrage: "normal" }));
  const sansNiveauAcc = composer(entree(photos, { ...REGLAGES_V2_DEFAUT, recadrage: "normal", accords: { table: true, pleinEcran: true, nuancier: "auto", retour: true } }));
  ok("sans `niveauGraphique`, les accords ne jouent pas : résultat identique à l'octet", tout(sansNiveau) === tout(sansNiveauAcc));

  /* ── 2. la table ── */
  const ids = [...TABLE_ACCORDS.map((l) => l.id), ...EMPLACEMENTS.map((l) => l.id)];
  ok(`table : ${TABLE_ACCORDS.length} lignes de gabarit et ${EMPLACEMENTS.length} d'emplacement, ids uniques, chacune une raison d'une phrase et une source`,
    new Set(ids).size === ids.length && [...TABLE_ACCORDS, ...EMPLACEMENTS].every((l) => l.raison.trim().endsWith(".") && l.raison.length <= 160 && !!l.source.ref.trim()));
  ok("table : chaque forme préférée existe (relevée dans la bibliothèque), chaque ton aussi",
    TABLE_ACCORDS.every((l) => (l.prefere.formes ?? []).every((f) => (FORMES_ACCORD as readonly string[]).includes(f) && FORMES_RELEVEES.includes(f)) && (l.prefere.tons ?? []).every((t) => TONS_RELEVES.includes(t))));
  const emplois = emploisDesTags();
  const sansEmploi = TAGS_DE_LA_LECTURE.filter((k) => !emplois[k]?.length);
  ok(`table : chaque tag de la lecture a un emploi (ou est dit sans emploi)${sansEmploi.length ? ` (sans : ${sansEmploi.join(", ")})` : ""}`, sansEmploi.every((k) => k in TAGS_SANS_EMPLOI));
  ok("conditions : liste, intervalle, tag absent = ne tient pas (jamais faux par défaut)",
    tient({ sujet: "paysage", forceImage: 0.8 }, { sujet: ["paysage"], forceImage: { min: 0.7 } }) && !tient({ sujet: "paysage" }, { forceImage: { min: 0.1 } }) && !tient({ sujet: "objet" }, { sujet: ["paysage"] }));
  const bibPano = ENTREES_BIBLIOTHEQUE.find((e) => e.forme.includes("panoramique"))!, bibGrille = ENTREES_BIBLIOTHEQUE.find((e) => e.forme.includes("grille") && !e.forme.includes("panoramique") && !e.forme.includes("pleine-page"))!;
  const tPano = gabaritBibliotheque(bibPano.id)!, tGrille = gabaritBibliotheque(bibGrille.id)!;
  const paysages = [{ sujet: "paysage", plan: "large" }, { sujet: "paysage", plan: "large" }] as const;
  ok("CG-22 : deux paysages larges ne coûtent rien sur une panoramique, coûtent sur une grille ; formes lues de la bibliothèque",
    coutLigne(TABLE_ACCORDS[0], paysages, tPano) === 0 && coutLigne(TABLE_ACCORDS[0], paysages, tGrille) > 0 && formesDe(tPano).includes("panoramique"));
  ok("CG-22 : emplacements : la principale au plus grand cadre, détail sous `AIRE_DETAIL` ; regarde à droite = à gauche, sinon un coût",
    emplacementDe(1) === "principale" && emplacementDe(0.3) === "detail" && emplacementDe(0.6) === "accompagnement"
      && coutEmplacement({ regardVers: "droite" }, 0.6, "gauche").cout === 0 && coutEmplacement({ regardVers: "droite" }, 0.6, "droite").cout > 0
      && coutEmplacement({ selfie: true }, 1, "gauche").cout > 0 && coutEmplacement({ selfie: true }, 0.5, "gauche").cout === 0);
  ok("CG-23 : type lu dans le curseur (1 simple, 2 créatif, 3 fou), sobre = simple, choisi d'abord ; le niveau préféré ne coûte rien",
    typeDuMagazine(undefined, 1, false) === "simple" && typeDuMagazine(undefined, 2, false) === "creatif" && typeDuMagazine(undefined, 3, true) === "simple" && typeDuMagazine("fou", 1, true) === "fou"
      && MELANGE_NIVEAUX.simple[1] === 0 && MELANGE_NIVEAUX.creatif[2] === 0 && MELANGE_NIVEAUX.fou[3] === 0);
  ok("tags : lus de la lecture IA sans inventer (absent reste absent, nombre de personnes compté)",
    JSON.stringify(tagsDe(null, 2)) === JSON.stringify({ personnes: 2 }) && tagsDe(photos[0].ia, 0).sujet === photos[0].ia!.sujet && !("selfie" in tagsDe(photos[0].ia, 0)));

  /* ── 3. la pleine page obligatoire ── */
  const c = (id: string, o: Partial<Parameters<typeof choisirPleinEcran>[0][number]>) => ({ id, tags: {}, note: 0.5, coeur: false, chapitre: 1, pleinDef: true, ...o });
  const pe = choisirPleinEcran([
    c("p1", { tags: { sujet: "paysage", plan: "large", forceImage: 0.9, interet: 0.9 }, note: 0.7 }), c("g1", { tags: { personnes: 4 }, note: 0.6 }),
    c("c1", { coeur: true, note: 0.4 }), c("x1", { tags: { personnes: 5 }, pleinDef: false }), c("m1", { note: 0.9, chapitre: 2 }),
  ], 4, 30);
  ok("CG-24 : coup de cœur, puis tout le monde, puis beau paysage, puis le moment ; jamais sans pleine définition ; plafond `PLEIN_ECRAN_PART`",
    [...pe.keys()].join() === "c1,g1,p1" && pe.get("g1") === "tout le monde" && !pe.has("x1") && choisirPleinEcran([c("a", { coeur: true }), c("b", { coeur: true })], 3, 5).size === 1
      && Math.floor(30 * REGLAGES_ACCORDS.PLEIN_ECRAN_PART) === 3);

  /* ── 4. les couleurs ── */
  const cand = proposerAccords(photos.map((p) => ({ palette: p.palette }))).candidats;
  ok(`CG-25 : ${cand.length} nuanciers candidats (1 à ${REGLAGES_ACCORDS.FOND_RYTHME + 2}), familles distinctes, chacun un nuancier valide`,
    cand.length >= 1 && cand.length <= 5 && new Set(cand.map((x) => x.famille)).size === cand.length && cand.every((x) => styleValide({ paire: "T-01", couleurs: nuancierDeLAccord(x) })));
  ok("CG-25 : un accord du catalogue se choisit par son id ; un id inconnu ne rend rien", candidatDuCatalogue(CATALOGUE_ACCORDS[0].id, [{ palette: PALETTES[0] }])?.id === CATALOGUE_ACCORDS[0].id && candidatDuCatalogue("V999", []) === null);
  const coul = composer(entree(photos, { ...N2, accords: { nuancier: "auto" } }));
  const fonds = coul.accords?.fonds ?? [];
  const avecFond = fonds.filter((f) => f.sorte !== "aucun").map((f) => f.planche).sort((a, b) => a - b);
  /* les fonds de M-07 sont obligatoires (page presque vide) : seuls ceux de CG-26 tiennent le rythme */
  const cg26 = fonds.filter((f) => f.sorte !== "aucun" && !/M-07/.test(f.raison)).map((f) => f.planche);
  ok(`CG-26 (sans \`couleurUnique\`) : l'accord retenu est le premier candidat et fait le style ; ${avecFond.length} fond(s) dont ${cg26.length} par CG-26, aucun clair hors M-07, jamais collé à un autre fond, jamais sur une double dense ; chaque double dit pourquoi`,
    coul.accords?.retenu === coul.accords?.candidats?.[0]?.id && coul.jet.magazine.style?.couleurs.aplatSourd === coul.accords?.candidats?.[0]?.roles.profond
      && fonds.every((f) => f.sorte !== "clair" || /M-07/.test(f.raison)) && cg26.every((n) => !avecFond.includes(n - 1) && !avecFond.includes(n + 1))
      && !fonds.some((f) => f.sorte !== "aucun" && /dense/.test(f.raison)) && fonds.length >= coul.jet.magazine.planches.length - 3 && contenuValide(JSON.parse(JSON.stringify(coul.jet.magazine))));
  /* 04/12 : dans l'éditeur, `couleurUnique` est allumé (oui de Mathias) : le goût de la fiche fixe les niveaux permis et la note choisit
     (CG-73) ; le retenu n'est donc plus forcément le premier candidat, mais il est TOUJOURS un candidat et il fait le style */
  const ed = composer(entree(photos, REGLAGES_EDITEUR));
  const retEd = ed.accords?.candidats?.find((x) => x.id === ed.accords?.retenu);
  ok(`CG-26, CG-73 (éditeur, \`couleurUnique\` allumé le 04/12) : l'accord retenu (${ed.accords?.retenu ?? "aucun"}) est un des ${ed.accords?.candidats?.length ?? 0} candidats, choisi par le goût puis la note, et il fait le style`,
    !!retEd && ed.jet.magazine.style?.couleurs.aplatSourd === retEd.roles.profond && contenuValide(JSON.parse(JSON.stringify(ed.jet.magazine))));
  const clair = composer(entree(photos, { ...N2, accords: { nuancier: CATALOGUE_ACCORDS[0].id, fondClair: true } }));
  ok("CG-26 : un accord imposé par son id est retenu ; `fondClair` permet le clair (et seulement lui)",
    clair.accords?.retenu === CATALOGUE_ACCORDS[0].id && (clair.accords?.fonds ?? []).every((f) => f.sorte === "aucun" || f.sorte === "clair" || /M-07/.test(f.raison)));

  /* ── 5. la table et la pleine page dans la composition ; le retour ── */
  for (const [nom, acc] of [["table", { table: true }], ["pleine page", { pleinEcran: true }], ["type fou", { table: true, type: "fou" }]] as const) {
    const r = composer(entree(photos, { ...N2, accords: acc }));
    ok(`${nom} : le magazine reste valide (sauvegarde relue), même nombre de planches`, contenuValide(JSON.parse(JSON.stringify(r.jet.magazine))) && r.jet.magazine.planches.length === base.jet.magazine.planches.length);
  }
  const ret = composer(entree(photos, { ...N2, accords: { retour: true } }));
  const retours = ret.accords?.retours ?? [];
  ok(`CG-27 : ${retours.length} retour(s) ; chacun baisse les fautes, une double ne cède qu'une fois, jamais plus de fautes qu'avant`,
    retours.every((m) => m.fautesApres < m.fautesAvant) && new Set(retours.map((m) => m.de)).size === retours.length && ret.controle.fautes.length <= base.controle.fautes.length
      && contenuValide(JSON.parse(JSON.stringify(ret.jet.magazine))));

  /* ── 6. les réponses du choix A ou B ── */
  const rep = lireReponses("1A 2b 3= x9 4B");
  const bil = bilanDesRegles([
    { paire: 1, regle: "CG-22", valeurs: { "CG-22": { A: 1, B: 0 }, "A-01": { A: 1, B: 0 } } }, { paire: 2, regle: "CG-22", valeurs: { "CG-22": { A: 1, B: 0 } } },
    { paire: 3, regle: "CG-26", valeurs: { "CG-26": { A: 0, B: 1 } } }, { paire: 4, regle: "CG-24", valeurs: { "CG-24": { A: 0, B: 1 } } },
  ], rep.reponses);
  const v = (id: string) => bil.find((x) => x.regle === id)?.verdict;
  ok("réponses « 1A 2B … » : lues (casse, égal, mot inconnu dit), une règle gagne si le côté choisi la porte, perd sinon, partagée si les deux",
    rep.reponses.size === 4 && rep.ignores.join() === "x9" && v("A-01") === "gagnante" && v("CG-22") === "partagée" && v("CG-26") === "sans avis" && v("CG-24") === "gagnante");

  /* ── 6. le registre ── */
  ok("registre : CG-22 à CG-27 recopiés de `REGLES_ACCORDS` dans le même ordre, en ombre, contrôle nommé",
    REGLES_ACCORDS.map((r) => r.id).join() === ORDRE_ACCORDS.join() && ORDRE_ACCORDS.every((id) => regleParId(id)?.statut === "en_ombre" && !!regleParId(id)?.controle));
}
