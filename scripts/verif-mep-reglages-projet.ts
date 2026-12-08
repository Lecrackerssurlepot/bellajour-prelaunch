/**
 * LES RÉGLAGES DU PROJET, lot 1 (08/12, `src/lib/mise-en-page/projet/reglagesProjet.ts`), lancé par `verif-atelier.ts` (se lance aussi seul).
 * Sans base, sans réseau. Contrôle : le calcul des photos (cas Agicap, 40 pages, une double libre), les garde-fous N-45 et N-47, les
 * sources des valeurs (commandé > prévu > machine), la pastille tirée des goûts, l'équité relative, le photographe à l'appareil, et que
 * le compositeur ne lit RIEN de la fiche (lot 1 = lecture seule).
 */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { calculerPhotos, cleDeposant, estTelephone, ficheDuProjet, MELANGES, REGLAGES_PROJET_DEPART, type PhotoProjet } from "@/lib/mise-en-page/projet/reglagesProjet";
import { REGLAGES_V2 } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";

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

  /* lot 1 = lecture seule : le compositeur n'importe pas la fiche */
  const dossier = join(process.cwd(), "src/lib/mise-en-page/compositeur");
  const lit = readdirSync(dossier).filter((n) => n.endsWith(".ts")).filter((n) => readFileSync(join(dossier, n), "utf8").includes("projet/reglagesProjet"));
  ok("lot 1 : aucun module du compositeur ne lit la fiche du projet", lit.length === 0);
}

if (process.argv[1]?.endsWith("verif-mep-reglages-projet.ts")) {
  let ko = 0;
  void verifierMepReglagesProjet((n, c) => { if (!c) ko++; console.log(`  ${c ? "ok" : "KO"}  ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
