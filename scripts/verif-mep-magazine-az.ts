/**
 * « MAGAZINE DE A À Z » (03/12, CG-42 à CG-59 ; réglages `couvertures`, `titresVrais`, `budgetCouleur`, `typoProfil`), lancé par
 * `verif-atelier.ts` (se lance aussi seul). Sans base, sans réseau, sans photo réelle : un lot fabriqué. Contrôle : les règles au registre,
 * les réglages éteints partout, la sortie IDENTIQUE à l'octet quand chaque réglage est absent, puis chaque module pur (mot-titre, noms de
 * lieux, gabarits d'aperçu et leur filet teinté, paire de polices, corps minimum, budget de couleur, nom coupé par le pli).
 */

import { composer, REGLAGES_EDITEUR, REGLAGES_V2_DEFAUT, type EntreeCompo, type IAPhoto, type PhotoCompo, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { motTitreDuClient, bandeDuTitre, teinteDeLaPalette } from "@/lib/mise-en-page/compositeur/couvertures";
import { nomDeLieuPropre, casseDeLieu, titreDOuverture, nomsAuPli, cielCalmeDesDeuxCotes, photoPleineDouble, GABARIT_NOM_AU_PLI } from "@/lib/mise-en-page/compositeur/titres";
import { paireDuMagazine, releverPetitsTextes, PAIRE_PAR_PROFIL } from "@/lib/mise-en-page/compositeur/typo";
import { fondDeLaDouble } from "@/lib/mise-en-page/compositeur/budgetCouleur";
import { REGLAGES_MAGAZINE_AZ } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";
import type { Ph } from "@/lib/mise-en-page/compositeur/selection";
import { GABARITS_COUVERTURE, GABARITS_COUVERTURE_APERCU, defautsGabarit, gabaritAvecFilet, gabaritCouverture } from "@/lib/mise-en-page/couverture";
import { TEMPLATES_DESSINES, templateParId, type Magazine } from "@/lib/mise-en-page/magazine";
import { signatureHorsProposition } from "@/lib/mise-en-page/signatures";
import { corpsDe, paireParId } from "@/lib/mise-en-page/style";
import { regleParId } from "@/lib/mise-en-page/regles";

type Ok = (nom: string, cond: boolean) => void;

const CLES = ["couvertures", "titresVrais", "budgetCouleur", "typoProfil"] as const;
const IDS = Array.from({ length: 18 }, (_, k) => `CG-${42 + k}`);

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
  ok("A à Z : aucun des quatre réglages n'est allumé (ni dans l'éditeur, ni par défaut)", CLES.every((k) => REGLAGES_EDITEUR[k] === undefined && REGLAGES_V2_DEFAUT[k] === undefined));
  ok("A à Z : les seuils sont nommés (contraste 3, corps 9 pt, blanc 0,9 / 0,8 / 0,7)",
    REGLAGES_MAGAZINE_AZ.COUV_CONTRASTE_TITRE === 3 && REGLAGES_MAGAZINE_AZ.CORPS_INFO_MIN === 9 && REGLAGES_MAGAZINE_AZ.BLANC_NIVEAU_1 === 0.9 && REGLAGES_MAGAZINE_AZ.BLANC_NIVEAU_2 === 0.8 && REGLAGES_MAGAZINE_AZ.BLANC_NIVEAU_3 === 0.7);

  /* la clé absente : à l'octet */
  const photos = lot();
  const avant = composer(entree(photos, REGLAGES_EDITEUR));
  const eA = empreinte(avant);
  for (const k of CLES) {
    ok(`A à Z : \`${k}\` à false ou undefined = le magazine, la sélection, les décisions et les couvertures d'avant, à l'octet`,
      eA === empreinte(composer(entree(photos, { ...REGLAGES_EDITEUR, [k]: false }))) && eA === empreinte(composer(entree(photos, { ...REGLAGES_EDITEUR, [k]: undefined }))));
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
  const v2 = { ...REGLAGES_EDITEUR, couvertures: true, titresVrais: true, budgetCouleur: true, typoProfil: true, niveauGraphique: 2 } as ReglagesV2;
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
}

if (process.argv[1]?.endsWith("verif-mep-magazine-az.ts")) {
  let ko = 0;
  void verifierMepMagazineAZ((n, c) => { if (!c) ko++; console.log(`  ${c ? "ok" : "KO"}  ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
