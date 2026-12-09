/**
 * LES RÉGLAGES DU PROJET, lot 1 (08/12, `src/lib/mise-en-page/projet/reglagesProjet.ts`), lancé par `verif-atelier.ts` (se lance aussi seul).
 * Sans base, sans réseau. Contrôle : le calcul des photos (cas Agicap, 40 pages, une double libre), les garde-fous N-45 et N-47, les
 * sources des valeurs (commandé > prévu > machine), la pastille tirée des goûts, l'équité relative, le photographe à l'appareil, et que
 * le compositeur ne lit RIEN de la fiche (lot 1 = lecture seule).
 * Lot 2 (08/12, CG-170 à CG-173) : les choix et leur source, `projetMoteur` (seules les valeurs dites), la densité d'un mélange, le
 * réglage `projet` éteint dans l'éditeur, projet absent, vide ou réglage éteint = sortie à l'octet, et chaque valeur dite appliquée.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { calculerPhotos, cleDeposant, estTelephone, ficheDuProjet, MELANGES, REGLAGES_PROJET_DEPART, type PhotoProjet } from "@/lib/mise-en-page/projet/reglagesProjet";
import { REGLAGES_V2, PARAMETRES_PROFIL } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";
import { choixDuProjet, densiteDuMelange, lireSaisieProjet, projetMoteur } from "@/lib/mise-en-page/projet/reglagesProjet";
import { composer, REGLAGES_EDITEUR, type EntreeCompo, type PhotoCompo, type ProjetCompo, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { REGLAGES_PROJET, REGLAGES_TITRE_SE_DEPLACE } from "@/lib/mise-en-page/compositeur/types";
import { parametresDuProjet, reglagesDuProjet } from "@/lib/mise-en-page/compositeur/projet";
import { regleParId } from "@/lib/mise-en-page/regles";
import { lot } from "./verif-mep-magazine-az";

type Ok = (nom: string, cond: boolean) => void;

export async function verifierMepReglagesProjet(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, les réglages du projet (08/12, lot 1, lecture seule) —");

  /* le calcul, cas Agicap : 40 pages, une double libre, 2 000 photos, « Comme proposé » */
  const base = { pages: 40, pagesLibresFin: 1, partFolles: 0.1, follesMax: 3, disponibles: 2000 };
  const c = calculerPhotos({ ...base, melange: MELANGES.comme_propose })!;
  ok("calcul : 40 pages = 19 doubles, 18 composées avec une double libre", c.doublesCorps === 19 && c.doublesComposees === 18);
  ok("calcul : 2 folles (10 % de 18), 13 riches, 3 aérées", c.folles === 2 && c.riches === 13 && c.aerees === 3);
  ok("calcul : 79 photos au corps (13 × 5 + 3 × 2 + 2 × 3 + page 1 + dernière), 81 imprimées, 162 retenues", c.photosCorps === 79 && c.photosImprimees === 81 && c.photosRetenues === 162);
  const sansLibre = calculerPhotos({ ...base, pagesLibresFin: 0, melange: MELANGES.comme_propose })!;
  ok("calcul : sans double libre, une double composée de plus", sansLibre.doublesComposees === 19);
  const plus = calculerPhotos({ ...base, melange: MELANGES.plus_de_photos })!;
  ok("N-45 : une riche ne dépasse jamais PERSONNES_MAX_DOUBLE", MELANGES.plus_de_photos.densiteRiche <= REGLAGES_V2.PERSONNES_MAX_DOUBLE);
  ok("N-47 : à 6 photos, jamais trois denses de suite (une riche sur trois à 5)", plus.denses === plus.riches - Math.floor(plus.riches / (REGLAGES_V2.DENSES_DE_SUITE + 1)) && plus.notes.some((n) => n.startsWith("N-47")));
  const air = calculerPhotos({ ...base, melange: MELANGES.plus_d_air })!;
  ok("pastilles : plus de photos > comme proposé > plus d'air", plus.photosImprimees > c.photosImprimees && c.photosImprimees > air.photosImprimees);
  const serre = calculerPhotos({ ...base, melange: { densiteRiche: 5, densiteAeree: 2, aereMin: 0 } })!;
  ok("N-47 : sans aérée voulue, une respiration toutes les CHARGEES_DE_SUITE riches quand même", serre.aerees === Math.floor((serre.doublesComposees - serre.folles) / (REGLAGES_V2.CHARGEES_DE_SUITE + 1)) && serre.aerees >= 3);
  ok("folles : jamais plus que le plafond (3)", calculerPhotos({ ...base, partFolles: 0.5, melange: MELANGES.comme_propose })!.folles === REGLAGES_PROJET_DEPART.FOLLES_MAX);
  const petit = calculerPhotos({ ...base, disponibles: 120, melange: MELANGES.comme_propose })!;
  ok("lot court : les retenues bornées par le lot, et dit", petit.photosRetenues === 120 && petit.notes.some((n) => n.includes("120")));
  ok("pages impossibles : impair ou moins de 4 = rien", calculerPhotos({ ...base, pages: 41, melange: MELANGES.comme_propose }) === null && calculerPhotos({ ...base, pages: 2, melange: MELANGES.comme_propose }) === null);
  ok("dernière page en texte seul : une photo de moins", calculerPhotos({ ...base, melange: MELANGES.comme_propose, derniereAvecPhoto: false })!.photosCorps === c.photosCorps - 1);

  /* la fiche : sources et priorités */
  const photos: PhotoProjet[] = [];
  for (let i = 0; i < 100; i++) photos.push({ id: `p${i}`, personne: `Personne ${i % 10}`, lien: "Lien général", appareil: i < 30 ? "ILCE-7M3" : "iPhone 15" });
  const gardees = new Set(photos.filter((_, i) => i % 3 === 0).map((x) => x.id));
  const entree = { source: "edition" as const, pagesCommandees: null, pagesPrevues: 40, pagesMachine: 32, ambiance: {}, participants: {}, photos, gardees };
  const f = ficheDuProjet(entree);
  ok("pages : la pagination prévue (atelier) passe avant la machine", f.pages.valeur === 40 && f.pages.source === "atelier");
  ok("pages : commandées (client) avant tout", ficheDuProjet({ ...entree, pagesCommandees: 48 }).pages.source === "client");
  ok("pages : sans rien, la machine, et l'édition le dit", (() => { const g = ficheDuProjet({ ...entree, pagesPrevues: null }); return g.pages.source === "machine" && g.alertes.some((a) => a.includes("pagination")); })());
  ok("lot 1 : aucune double libre tant qu'aucun critère n'existe", f.pagesLibresFin.valeur === 0);
  ok("pastille : « Aérée » du client = Plus d'air", ficheDuProjet({ ...entree, gouts: { duels: { dense: 0 } } }).pastille.valeur === "plus_d_air");
  ok("pastille : « Dense » du client = Plus de photos", ficheDuProjet({ ...entree, gouts: { duels: { dense: 1 } } }).pastille.valeur === "plus_de_photos");
  ok("pastille : goûts illisibles = Comme proposé, défaut", ficheDuProjet({ ...entree, gouts: "n'importe quoi" }).pastille.source === "defaut");
  ok("ton : saisi par l'atelier, la part de folles suit (sobre 10 %)", (() => { const g = ficheDuProjet({ ...entree, ambiance: { saisie: "sobre", devinee: "stylise" } }); return g.partFolles.valeur === 0.1 && g.partFolles.source === "atelier"; })());
  ok("participants : plus de 60 accepté (la fiche n'a pas de borne)", ficheDuProjet({ ...entree, participants: { saisie: 62 } }).participants.valeur === 62);

  /* les gens */
  ok("déposants : 10, tous actifs, plafond 20 % (deux fois la part égale)", f.deposants.nombre === 10 && f.deposants.actifs === 10 && Math.abs((f.deposants.plafond ?? 0) - 0.2) < 1e-9);
  ok("déposants : un seul = plafond 100 %", ficheDuProjet({ ...entree, photos: photos.map((x) => ({ ...x, personne: "Seul" })) }).deposants.plafond === 1);
  ok("déposants : deux « Marie » de deux liens ne se confondent pas", cleDeposant({ personne: "Marie", lien: "A" }) !== cleDeposant({ personne: "Marie", lien: "B" }));
  ok("photographe : l'appareil photo proposé, jamais un téléphone", f.photographe.candidat?.appareil === "ILCE-7M3" && f.photographe.candidat.photos === 30 && estTelephone("iPhone 15") && !estTelephone("ILCE-7M3"));
  ok("photographe : 30 % visés, 20 % au moins", f.photographe.partVisee === 0.3 && f.photographe.partMin === 0.2);
  ok("photographe : sans appareil connu, rien n'est deviné, et l'édition le dit", (() => { const g = ficheDuProjet({ ...entree, photos: photos.map((x) => ({ ...x, appareil: undefined })) }); return g.photographe.candidat === null && g.alertes.some((a) => a.includes("appareils")); })());

  /* lot 1 : le compositeur n'importe pas la fiche (il ne reçoit que `EntreeCompo.projet`, déjà réduit aux valeurs dites) */
  const dossier = join(process.cwd(), "src/lib/mise-en-page/compositeur");
  const lit = readdirSync(dossier).filter((n) => n.endsWith(".ts")).filter((n) => /from\s+["'][^"']*projet\/reglagesProjet["']/.test(readFileSync(join(dossier, n), "utf8")));
  ok("lot 1 : aucun module du compositeur n'importe la fiche du projet", lit.length === 0);

  /* ─────────── lot 2 : le projet pilote le moteur ─────────── */
  titre("— mise en page, le projet pilote le moteur (08/12, lot 2, CG-170 à CG-173, réglage `projet`) —");
  ok("lot 2 : CG-170 à CG-173 au registre, codées, chacune avec son contrôle", ["CG-170", "CG-171", "CG-172", "CG-173"].every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("lot 2 : `projet` allumé dans l'éditeur le 08/12, oui de Mathias (`REGLAGES_EDITEUR` = `REGLAGES_PROJET`) ; absent de l'éditeur d'avant",
    REGLAGES_EDITEUR === REGLAGES_PROJET && REGLAGES_PROJET.projet === true && REGLAGES_TITRE_SE_DEPLACE.projet === undefined);

  /* les choix et leur source */
  const rien = choixDuProjet(undefined, undefined);
  ok("choix : rien de dit = « Comme proposé » par défaut, rythme, dernière page et niveau à la machine",
    rien.pastille.valeur === "comme_propose" && rien.pastille.source === "defaut" && rien.rythme.valeur === null && rien.derniere.valeur === null && rien.niveau.valeur === null);
  ok("choix : rien de dit = rien pour le moteur (la machine décide, comme pour un particulier)", Object.keys(projetMoteur(rien)).length === 0);
  const client = choixDuProjet({ duels: { dense: 1, rythme: 0, gens: 2 } }, undefined);
  ok("choix : le client dit dense, régulier, les gens en fin de livre",
    client.pastille.valeur === "plus_de_photos" && client.pastille.source === "client" && client.rythme.valeur === "regulier" && client.rythme.source === "client" && client.derniere.valeur === "gens");
  ok("choix : « groupes partout » ne dit rien de la dernière page", choixDuProjet({ duels: { gens: 0 } }, undefined).derniere.valeur === null);
  const atelier = choixDuProjet({ duels: { dense: 1, rythme: 0 } }, { pastille: "plus_d_air", rythme: "contraste", derniere: "dernier_moment", niveau: 3 });
  ok("choix : l'atelier passe avant le client", atelier.pastille.valeur === "plus_d_air" && atelier.pastille.source === "atelier" && atelier.rythme.valeur === "contraste" && atelier.niveau.valeur === 3);
  const m = projetMoteur(client);
  ok("moteur : densité, pages fortes et dernière page dites ; aucun niveau inventé",
    !!m.densite && m.pagesFortes === false && m.derniere === "gens" && m.niveauGraphique === undefined);
  ok("moteur : « Comme proposé » choisi par l'atelier est dit (5 et 2 à 20 % = 4,4 par double, 5 au plus)",
    JSON.stringify(projetMoteur(choixDuProjet(undefined, { pastille: "comme_propose" })).densite) === JSON.stringify({ moyenne: 4.4, plafond: 5 }));
  ok("densité : plus d'air = 4 et 2 à 30 % = 3,4 par double, 4 au plus", JSON.stringify(densiteDuMelange(MELANGES.plus_d_air)) === JSON.stringify({ moyenne: 3.4, plafond: 4 }));
  ok("saisie : une valeur hors liste est ignorée, jamais une erreur",
    JSON.stringify(lireSaisieProjet({ pastille: "xx", rythme: "regulier", niveau: 7, autre: 1 })) === JSON.stringify({ rythme: "regulier" }) && Object.keys(lireSaisieProjet(null)).length === 0);

  /* les fonctions du compositeur */
  const j: { regles: string[] }[] = [];
  const pp = parametresDuProjet("evenement_un_jour", { densite: { moyenne: 4.4, plafond: 5 } }, j as never);
  ok("CG-170 : la densité dite remplace la fourchette et le plafond, le reste du profil reste",
    pp.moyenne[0] === 4.4 && pp.moyenne[1] === 4.4 && pp.plafond === 5 && pp.pleines === PARAMETRES_PROFIL.evenement_un_jour.pleines && j.some((d) => d.regles.includes("CG-170")));
  const ill: { regles: string[] }[] = [];
  ok("CG-170 : une densité illisible est dite et ignorée", parametresDuProjet("couple", { densite: { moyenne: 9, plafond: 3 } }, ill as never) === PARAMETRES_PROFIL.couple && ill.length === 1);
  ok("CG-171 à CG-173 : rien de dit = les mêmes réglages (le même objet)", reglagesDuProjet(REGLAGES_EDITEUR, {}, []) === REGLAGES_EDITEUR);
  const rr = reglagesDuProjet(REGLAGES_EDITEUR, { pagesFortes: false, derniere: "gens", niveauGraphique: 3 }, []);
  ok("CG-171 à CG-173 : régulier éteint les gestes forts, la dernière page et le niveau suivent", rr.gestesForts === false && rr.derniere === "gens" && rr.niveauGraphique === 3);

  /* le compositeur : à l'octet sans projet, et chaque valeur appliquée */
  const lotCompo: PhotoCompo[] = lot();
  const entreeCompo = (v2: ReglagesV2, projet?: ProjetCompo): EntreeCompo => ({ photos: lotCompo, voyage: null, lieux: null, fiche: { titreClient: "Voyage Essai 2026" }, titre: "Essai", piles: 0, quand: "2026-12-08T00:00:00.000Z", v2, ...(projet ? { projet } : {}) });
  const empreinte = (r: ResultatCompo) => JSON.stringify({ m: r.jet.magazine, s: r.selection.photos.map((p) => [p.id, p.etat, p.raison]), d: r.decisions, p: r.profil, c: r.propositionsCouverture ?? null });
  const eE = empreinte(composer(entreeCompo(REGLAGES_TITRE_SE_DEPLACE)));
  ok("compositeur : `projet` allumé sans projet = l'éditeur d'avant, à l'octet", eE === empreinte(composer(entreeCompo(REGLAGES_PROJET))));
  ok("compositeur : `projet` allumé, projet vide = l'éditeur d'avant, à l'octet", eE === empreinte(composer(entreeCompo(REGLAGES_PROJET, {}))));
  const dit: ProjetCompo = { densite: { moyenne: 5.2, plafond: 6 }, pagesFortes: false, derniere: "gens", niveauGraphique: 1 };
  ok("compositeur : `projet` éteint (l'éditeur d'avant), un projet dit ne change rien, à l'octet", eE === empreinte(composer(entreeCompo(REGLAGES_TITRE_SE_DEPLACE, dit))) && eE === empreinte(composer(entreeCompo({ ...REGLAGES_PROJET, projet: false }, dit))));
  const rP = composer(entreeCompo(REGLAGES_PROJET, dit));
  const cite = (id: string) => rP.decisions.some((d) => d.regles.includes(id));
  ok("compositeur : `projet` allumé, chaque valeur dite laisse sa décision (CG-170 à CG-173)", cite("CG-170") && cite("CG-171") && cite("CG-172") && cite("CG-173"));
  ok("compositeur : `projet` allumé, un projet dit change le magazine", empreinte(rP) !== eE);
}

if (process.argv[1]?.endsWith("verif-mep-reglages-projet.ts")) {
  let ko = 0;
  void verifierMepReglagesProjet((n, c) => { if (!c) ko++; console.log(`  ${c ? "ok" : "KO"}  ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
