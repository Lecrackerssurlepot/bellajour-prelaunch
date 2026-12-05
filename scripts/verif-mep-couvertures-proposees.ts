/**
 * Le harnais des COUVERTURES PROPOSÉES (C22, 30/11), appelé par verif-atelier.ts : la lecture (un vieux magazine sans le champ, une
 * proposition invalide écartée sans refus), l'usage et l'export (les propositions n'y comptent jamais), les trois gestes de l'éditeur
 * rejoués avec les invariants (choisir aller-retour = le magazine d'origine, retirer, proposer pour un magazine fait à la main),
 * le compositeur (trois gabarits différents, le modèle du client en tête, un modèle inconnu = rien ne change, le déterminisme), le
 * premier jet, la route photos (repli 42703) et la table des modèles (chaque modèle de /composer y est).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as O from "@/lib/mise-en-page/editeur";
import type { EtatEditeur, Geste, PhotoMaq } from "@/lib/mise-en-page/editeur";
import {
  GABARITS_DU_BANC, GABARIT_DU_MODELE, PROPOSITIONS_COUVERTURE_MAX, cadresPhotoCouverture, couvertureNeuve, gabaritCouverture, gabaritDuModele,
  idsCouverture, ordreGabaritsProposes, type Couverture,
} from "@/lib/mise-en-page/couverture";
import { avecPropositionsLues, contenuValide, couverturesProposeesDe } from "@/lib/mise-en-page/sauvegarde";
import { choisirCouvertureProposee, proposerCouvertures, retirerCouvertureProposee } from "@/lib/mise-en-page/editeur/gestesCouverture";
import { appliquerPremierJet, lirePremierJet } from "@/lib/mise-en-page/editeur/premierJet";
import { nouveauMagazine, utilisations, type Magazine } from "@/lib/mise-en-page/magazine";
import { photosUtilisees } from "@/lib/mise-en-page/idml";
import { planPdf } from "@/lib/mise-en-page/pdf";
import { composer, entreeDepuisEditeur, REGLAGES_EDITEUR_AVANT, type PhotoCompo, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { EMPREINTE_IDML_INTERIEUR, empreinteIdml, magazineEtalon } from "./etalon-idml";
import { entree, voyageLarge } from "./verif-mep-compositeur";

const neutre = { zoom: 1, dx: 0, dy: 0 };
const QUAND = "2026-11-30T00:00:00.000Z";

function photoMaq(id: string, l: number, h: number, extra: Partial<PhotoMaq> = {}): PhotoMaq {
  return { id, nom: `${id}.jpg`, l, h, date: "2026-06-11T10:00:00.000Z", personne: "Inès", lien: null, type: "atelier", coeur: false, signalee: false,
    autresMagazines: [], nouvelle: false, vignette: null, ...extra };
}

/** Une couverture posée à la main : `ids` dans l'ordre des cadres photo du gabarit, textes d'origine sauf ceux donnés. */
function couv(templateId: string, ids: (string | null)[], textes: Record<number, string> = {}): Couverture {
  const c = couvertureNeuve(templateId);
  return { ...c, photos: c.photos.map((a, i) => ({ photoId: ids[i] ?? null, recadrage: { ...neutre } })), textes: c.textes.map((t, i) => (textes[i] !== undefined ? { ...t, contenu: textes[i] } : t)) };
}

/** Un lot de quatre journées de paysages (aucune personne), deux temps forts par jour : la trame y fait trois propositions. */
function paysages(): PhotoCompo[] {
  const out: PhotoCompo[] = [];
  for (let j = 0; j < 4; j++) for (let k = 0; k < 10; k++) {
    const i = j * 10 + k;
    out.push({
      id: `c${i}`, nom: `C_${String(i).padStart(4, "0")}.JPG`, l: k % 3 === 2 ? 4032 : 3024, h: k % 3 === 2 ? 3024 : 4032,
      date: `2025-08-0${1 + j}T${String(9 + k).padStart(2, "0")}:00:00`, netteteRel: 1, visages: [], zone: { x: 0.3, y: 0.35, l: 0.4, h: 0.4 },
      palette: ["#4a6fa5", "#d9c7a7", "#2b2b2b"], calme: "haut", moment: null, ecart: null, chapitre: null,
      ia: { interet: k < 2 ? 0.95 : 0.5 + k / 100, role: "satellite", sujet: "paysage", plan: "large", personnes: "0", momentJournee: "jour", ambiance: "calme", lieuLu: null, couverture: false },
    });
  }
  return out;
}
const FICHE_PAYSAGES = { theme: "road_trip" as const, lieux: ["Nice", "Antibes", "Cannes", "Menton"] };

export async function verifierMepCouverturesProposees(ok: (nom: string, reussi: boolean) => void, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, C22 : les couvertures proposées (trois couvertures, le modèle du client) —");

  /* ── la table des modèles ── */
  const modeles = [...readFileSync(resolve(process.cwd(), "src/app/(atelier)/composer/coverModels.ts"), "utf8").matchAll(/^\s+id: '([a-z0-9-]+)',/gm)].map((x) => x[1]);
  ok(`modèle du client : chacun des ${modeles.length} modèles de /composer a son gabarit (${modeles.filter((m) => !GABARIT_DU_MODELE[m]).join(", ") || "aucun oubli"}), chaque gabarit existe`,
    modeles.length >= 9 && modeles.every((m) => !!gabaritDuModele(m)) && Object.values(GABARIT_DU_MODELE).every((id) => !!gabaritCouverture(id)));
  ok("modèle du client : « cote-azur » → CV-06 ; inconnu, « aucune », vide, null, « constructor » → rien",
    gabaritDuModele("cote-azur") === "CV-06" && gabaritDuModele(" cote-azur ") === "CV-06"
      && [null, undefined, "", "aucune", "inconnu", "constructor", 3].every((v) => gabaritDuModele(v) === null));
  ok("ordre des gabarits : sans modèle, celui du banc (CV-01, CV-03, CV-04) ; avec, le modèle en tête sans doublon",
    ordreGabaritsProposes(null).join() === GABARITS_DU_BANC.join() && GABARITS_DU_BANC.join() === "CV-01,CV-03,CV-04"
      && ordreGabaritsProposes("CV-06").join() === "CV-06,CV-01,CV-03,CV-04" && ordreGabaritsProposes("CV-01").join() === "CV-01,CV-03,CV-04");

  /* ── la lecture ── */
  const m0 = nouveauMagazine("m", "Martinique", QUAND);
  const active = couv("CV-01", ["mer", "plage", "ciel"], { 0: "MARTINIQUE" });
  const pA = couv("CV-04", ["mer", "plage", "nous"]);
  const pB = couv("CV-07", ["ciel"]);
  const avecProps: Magazine = { ...m0, couverture: { ...active, dosMm: 3.1 }, couverturesProposees: [pA, pB] };
  ok("lecture : un vieux magazine SANS le champ se relit, n'a aucune proposition, et l'ouverture le rend tel quel (même objet)",
    contenuValide(m0) && couverturesProposeesDe(m0).length === 0 && avecPropositionsLues(m0) === m0 && !("couverturesProposees" in O.creerEtat({ magazine: m0, catalogue: [] }).magazine));
  ok("lecture : un magazine avec deux propositions valides se relit, elles sont lues telles quelles, l'ouverture garde le même objet",
    contenuValide(avecProps) && couverturesProposeesDe(avecProps).length === 2 && avecPropositionsLues(avecProps) === avecProps);
  const sale = { ...avecProps, couverturesProposees: [pA, { ...pB, templateId: "CV-99" }, { ...active, dosMm: 3.1 }, { ...pB, pages: 24 }, couv("CV-01", ["mer", "mer", "ciel"]), "pas une couverture", pA, pB] } as unknown as Magazine;
  const ouvert = O.creerEtat({ magazine: sale, catalogue: [] }).magazine;
  ok("lecture : une proposition INVALIDE (gabarit inconnu, l'active elle-même, pages saisies, une photo deux fois, pas un objet, un doublon) est ÉCARTÉE, jamais le magazine refusé",
    contenuValide(sale) && couverturesProposeesDe(sale).map((c) => c.templateId).join() === "CV-04,CV-07" && O.egal(ouvert.couverturesProposees, [pA, pB]));
  ok("lecture : au plus trois propositions lues ; une clé qui n'est pas une liste, ou écrite à undefined, fait refuser (comme toute clé facultative)",
    couverturesProposeesDe({ ...m0, couverturesProposees: [couv("CV-02", []), couv("CV-03", []), couv("CV-04", []), couv("CV-05", [])] }).length === PROPOSITIONS_COUVERTURE_MAX
      && !contenuValide({ ...m0, couverturesProposees: "CV-01" }) && !contenuValide({ ...m0, couverturesProposees: undefined }));

  /* ── l'usage et l'export : seule l'active compte ── */
  const etalon = magazineEtalon();
  const etalonP: Magazine = { ...etalon, couverturesProposees: [couv("CV-01", ["z", "p1", "y"]), couv("CV-07", ["x"])] };
  ok("usage : les photos d'une proposition ne sont PAS utilisées (utilisations, ids du magazine, photos de l'export identiques avec ou sans)",
    O.egal(utilisations(etalonP), utilisations(etalon)) && O.egal(O.idsMagazine(etalonP), O.idsMagazine(etalon)) && photosUtilisees(etalonP).join() === photosUtilisees(etalon).join()
      && !utilisations({ ...etalon, couverture: couv("CV-07", ["w"]), couverturesProposees: [couv("CV-07", ["x"])] }).has("x"));
  ok("export : l'IDML intérieur reste celui de l'étalon à l'octet, le PDF intérieur aussi, avec des propositions",
    empreinteIdml(etalonP) === EMPREINTE_IDML_INTERIEUR && JSON.stringify(planPdf(etalonP)) === JSON.stringify(planPdf(etalon)));
  ok("export : le magazine prêt à exporter garde les propositions sans y toucher (l'IDML et le PDF ne lisent que l'active)",
    O.egal(O.avecLieuxParDefaut(etalonP, new Map()).couverturesProposees, etalonP.couverturesProposees));

  /* ── les gestes, rejoués avec les invariants ── */
  const cat: PhotoMaq[] = [photoMaq("ciel", 3000, 4000), photoMaq("mer", 4000, 3000), photoMaq("plage", 4000, 3000), photoMaq("nous", 3000, 4000), photoMaq("sable", 3000, 4000)];
  let e: EtatEditeur = O.creerEtat({ magazine: avecProps, catalogue: cat, projet: { nom: "Martinique", source: "libre", nbPagesCible: null, finition: null, dossier: { occasion: null, histoire: null, titre: null, modeleCouverture: "cote-azur" } } });
  const fautes: string[] = [];
  const g = (x: Geste): EtatEditeur => {
    const avant = e;
    e = O.appliquer(avant, x);
    for (const f of O.verifierInvariants(e, avant, x)) fautes.push(`${x.type} : ${f}`);
    return e;
  };
  const origine = e.magazine;
  g({ type: "choisirCouvertureProposee", index: 1 });
  const apres1 = e.magazine;
  ok("choisir : la proposition 2 devient l'active (avec le dos saisi du magazine), l'active part à SA place avec tout son travail (photos, titre écrit), une entrée d'historique",
    apres1.couverture?.templateId === "CV-07" && apres1.couverture.dosMm === 3.1 && couverturesProposeesDe(apres1)[1]?.templateId === "CV-01"
      && couverturesProposeesDe(apres1)[1].textes[0].contenu === "MARTINIQUE" && !("dosMm" in couverturesProposeesDe(apres1)[1])
      && idsCouverture(couverturesProposeesDe(apres1)[1]).join() === "mer,plage,ciel" && e.historique.passe.length === 1 && apres1.planches === origine.planches);
  ok("choisir : la photo de la proposition choisie est maintenant utilisée, celles de l'ancienne active ne le sont plus",
    utilisations(apres1).get("ciel") === 1 && !utilisations(apres1).has("mer") && utilisations(origine).has("mer"));
  g({ type: "choisirCouvertureProposee", index: 1 });
  ok("choisir : la même place deux fois rend le magazine d'ORIGINE (aller-retour)", O.egal(e.magazine, origine) && e.historique.passe.length === 2);
  g({ type: "annuler" }); g({ type: "annuler" });
  ok("choisir : Annuler deux fois rend le magazine d'origine (même objet), sur la couverture", e.magazine === origine && e.plancheCourante === "couverture");
  g({ type: "choisirCouvertureProposee", index: 7 });
  ok("choisir : un index hors de la liste ne change rien (pas d'entrée d'historique)", e.magazine === origine && e.historique.passe.length === 0);
  g({ type: "retirerCouvertureProposee", index: 0 });
  ok("retirer : une proposition de moins, l'active n'a pas bougé, une entrée d'historique", couverturesProposeesDe(e.magazine).map((c) => c.templateId).join() === "CV-07"
    && e.magazine.couverture === origine.couverture && e.historique.passe.length === 1);
  g({ type: "retirerCouvertureProposee", index: 0 });
  ok("retirer : la dernière retirée, la clé disparaît (jamais une liste vide écrite), le magazine se relit", !("couverturesProposees" in e.magazine) && contenuValide(e.magazine));
  g({ type: "proposerCouvertures" });
  const prop = couverturesProposeesDe(e.magazine);
  ok(`proposer (fait à la main, modèle « cote-azur ») : ${prop.map((c) => c.templateId).join(", ")} : le modèle CV-06 en tête, trois gabarits différents entre eux et de l'actif, le titre saisi suit`,
    prop.length === PROPOSITIONS_COUVERTURE_MAX && prop[0].templateId === "CV-06" && new Set([...prop.map((c) => c.templateId), "CV-01"]).size === prop.length + 1
      && prop.every((c) => c.textes.some((t) => t.contenu === "MARTINIQUE")) && prop.every((c) => idsCouverture(c).includes("ciel")) && e.magazine.couverture === origine.couverture
      && e.magazine.planches === origine.planches);
  ok("proposer : la photo de 1re suit dans chaque proposition ; aucun gabarit dont la 1re n'a pas un cadre (CV-09, CV-10 jamais)",
    prop.every((c) => !["CV-09", "CV-10"].includes(c.templateId)) && prop.every((c) => { const g0 = gabaritCouverture(c.templateId)!; return cadresPhotoCouverture(g0).some((x, i) => x.face === "premiere" && c.photos[i].photoId === "ciel"); }));
  const avantRefaire = e.magazine;
  g({ type: "proposerCouvertures" });
  ok("proposer : refaire sur les mêmes photos ne change rien (déterministe, pas d'entrée d'historique en plus)", e.magazine === avantRefaire);
  g({ type: "annuler" });
  ok("proposer : Annuler rend la liste d'avant (ici aucune)", !("couverturesProposees" in e.magazine));
  ok(`gestes : zéro faute d'invariant${fautes.length ? ` (${fautes.join(" ; ")})` : ""}`, fautes.length === 0);

  /* proposer sans couverture active : les photos étiquetées « couverture » ; sans rien : refus */
  {
    const tri = { choisies: ["sable", "mer"], ecartees: [], visees: null, etiquettes: { couverture: ["sable", "mer"] } };
    const sansActive: Magazine = { ...m0, tri };
    const is = proposerCouvertures(sansActive, new Map(cat.map((p) => [p.id, p])), { modele: null });
    const l = couverturesProposeesDe(is.magazine);
    const enPremiere = (c: Couverture, id: string) => cadresPhotoCouverture(gabaritCouverture(c.templateId)!).some((x, i) => x.face === "premiere" && c.photos[i].photoId === id);
    ok(`proposer sans couverture active : les étiquetées « couverture » (la première en 1re, la suivante en 4e), ${l.map((c) => c.templateId).join(", ")} : gabarits différents, sans cadre vide, aucune active écrite, rien d'utilisé`,
      !is.refus && !is.magazine.couverture && l.length === PROPOSITIONS_COUVERTURE_MAX && new Set(l.map((c) => c.templateId)).size === l.length
        && l.every((c) => enPremiere(c, "sable") && idsCouverture(c).includes("mer") && c.photos.every((a) => !!a.photoId)) && O.egal(utilisations(is.magazine), utilisations(sansActive)));
    const ch = choisirCouvertureProposee(is.magazine, 0);
    ok("choisir sans active : la proposition devient l'active et quitte la liste", ch.magazine.couverture?.templateId === l[0].templateId && couverturesProposeesDe(ch.magazine).length === l.length - 1);
    const rien = proposerCouvertures(m0, new Map(cat.map((p) => [p.id, p])), {});
    ok("proposer sans photo de couverture ni étiquette : refus, même magazine", rien.refus === "rien" && rien.magazine === m0);
    ok("retirer un index hors de la liste : refus, même magazine", retirerCouvertureProposee(avecProps, 5).magazine === avecProps);
  }

  /* ── le compositeur ── */
  const compo = (o: Parameters<typeof entree>[1] = {}) => composer(entree(paysages(), { fiche: FICHE_PAYSAGES, ...o }));
  const gabarits = (r: ResultatCompo) => [r.jet.magazine.couverture?.templateId, ...(r.jet.magazine.couverturesProposees ?? []).map((c) => c.templateId)];
  /* 04/12 : la v2.1 est l’éditeur d’AVANT l’allumage (`REGLAGES_EDITEUR_AVANT`) ; l’éditeur compose depuis avec le moteur refait (couvertures v3, CV-17 à CV-28), tenu par verif-mep-magazine-az.ts */
  for (const [nom, v2] of [["v1", {}], ["v2.1", { v2: REGLAGES_EDITEUR_AVANT }]] as const) {
    const r = compo(v2);
    const gs = gabarits(r);
    ok(`compositeur ${nom} : trois couvertures, trois gabarits DIFFÉRENTS (${gs.join(", ")}), la première dans l'ordre du banc ; chaque proposition dit son type, son gabarit, sa raison et sa place`,
      gs.length === 3 && new Set(gs).size === 3 && gs[0] === "CV-01" && r.propositionsCouverture?.length === 3
        && r.propositionsCouverture.every((p) => p.type && p.gabarit && p.raison) && r.propositionsCouverture.map((p) => p.place).join() === "active,proposee,proposee"
        && r.propositionsCouverture.filter((p) => p.place === "proposee").map((p) => p.index).join() === "0,1");
    const enProp = new Set((r.jet.magazine.couverturesProposees ?? []).flatMap((c) => idsCouverture(c)));
    ok(`compositeur ${nom} : aucune faute M-10 ; les photos des propositions ne sont pas comptées utilisées`,
      !r.controle.fautes.some((f) => f.regle === "M-10") && [...enProp].every((id) => !idsCouverture(r.jet.magazine.couverture).includes(id)) && r.controle.fautes.length === 0);
    const rm = compo({ ...v2, modeleCouverture: "cote-azur" });
    const c0 = rm.jet.magazine.couverture;
    ok(`compositeur ${nom}, modèle « cote-azur » : la première couverture est en CV-06, sans cadre vide (une photo de 4e pour son petit cadre), les autres en d'autres gabarits`,
      c0?.templateId === "CV-06" && c0.photos.every((a) => !!a.photoId) && rm.propositionsCouverture?.[0]?.gabarit === "CV-06" && rm.propositionsCouverture[0].place === "active"
        && rm.propositionsCouverture[0].quatrieme.length === 1 && new Set(gabarits(rm)).size === gabarits(rm).length
        && rm.decisions.some((d) => d.regles.includes("C22") && d.detail.includes("CV-06")));
    for (const inconnu of ["inconnu", "aucune", "", null]) {
      ok(`compositeur ${nom}, modèle ${JSON.stringify(inconnu)} : rien ne change (le résultat entier est celui sans modèle)`, JSON.stringify(compo({ ...v2, modeleCouverture: inconnu })) === JSON.stringify(r));
    }
    ok(`compositeur ${nom} : déterministe, avec et sans modèle`, JSON.stringify(compo(v2)) === JSON.stringify(r) && JSON.stringify(compo({ ...v2, modeleCouverture: "cote-azur" })) === JSON.stringify(rm));
    /* le premier jet porte les propositions jusque dans l'éditeur */
    const lu = lirePremierJet(JSON.stringify(rm.jet));
    const cat2 = new Map(paysages().map((p) => [p.id, { nom: p.nom }]));
    const b = lu.ok ? appliquerPremierJet(lu.jet, nouveauMagazine("e", "e", QUAND), cat2) : null;
    ok(`compositeur ${nom} : le premier jet se relit et se charge avec ses propositions (photos reliées par leur nom)`,
      !!b && b.refus === null && b.manquantes.length === 0 && couverturesProposeesDe(b.magazine).length === (rm.jet.magazine.couverturesProposees ?? []).length
        && couverturesProposeesDe(b.magazine).every((c) => idsCouverture(c).every((id) => cat2.has(id))));
  }
  {
    /* le lot du compositeur (deux propositions) : la seconde retombait sur CV-01 en timbre ; elle est reposée sans photo de 4e */
    const r = composer(entree(voyageLarge(), { fiche: { theme: "road_trip", lieux: ["Lisbonne", "Porto", "Coimbra", "Faro"] } }));
    const gs = gabarits(r);
    ok(`compositeur : une proposition qui retomberait sur un gabarit déjà pris est reposée ailleurs (${gs.join(", ")}), et le dit (C22)`,
      gs.length === 2 && new Set(gs).size === 2 && gs[0] === "CV-01" && (r.propositionsCouverture ?? []).some((p) => p.place === "proposee" && /C22/.test(p.raison)));
  }
  ok("compositeur : le modèle passe de l'éditeur au compositeur (DonneesEditeur → EntreeCompo), absent quand il est vide",
    entreeDepuisEditeur({ catalogue: new Map(), lecture: O.LECTURE_VIDE, lectureIA: null, ecarteesAtelier: new Set(), fiche: {}, titre: "t", quand: QUAND, modeleCouverture: "sicile" }).modeleCouverture === "sicile"
      && !("modeleCouverture" in entreeDepuisEditeur({ catalogue: new Map(), lecture: O.LECTURE_VIDE, lectureIA: null, ecarteesAtelier: new Set(), fiche: {}, titre: "t", quand: QUAND, modeleCouverture: null })));

  /* ── la route photos : le modèle lu, avec son repli 42703 ── */
  const route = readFileSync(resolve(process.cwd(), "src/app/api/admin/atelier/mise-en-page/photos/route.ts"), "utf8");
  ok("route photos : lit `modele_couverture`, se replie sur 42703 (sans lui, puis sans la finition), le dit au journal du serveur, le rend en `modeleCouverture`",
    /finition, modele_couverture/.test(route) && (route.match(/=== "42703"/g) ?? []).length >= 2 && /console\.warn\([^)]*modele_couverture/.test(route) && /modeleCouverture:/.test(route));
}
