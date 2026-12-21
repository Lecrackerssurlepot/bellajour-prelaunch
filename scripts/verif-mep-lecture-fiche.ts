/**
 * Les tests de LA LECTURE PHOTO PAR PHOTO (16/12/2026, D40), lancés par `verif-atelier.ts` (et seuls :
 * `npx tsx --tsconfig tsconfig.json scripts/verif-mep-lecture-fiche.ts`). Sans base ni réseau : des réponses FABRIQUÉES.
 * Ce qu'ils gardent : une valeur fausse est bornée, jamais une réponse jetée ; la Lecture n'écarte rien ; une capture ne part pas ;
 * une reprise n'est pas une ressemblance de lieu ; un avion n'est pas un séjour ; aucun nom de fichier ne part dans le relevé.
 */

import { AVIS_POUR_LE_TRI, CONSIGNE_FICHE, SCHEMA_FICHE, bordsPour, bornerBoite, corpsFiche, lireReponseFiche, photoIADeFiche, planDe, roleDeFiche, sujetCompact, type FichePhoto } from "@/lib/mise-en-page/etapes/fichePhoto";
import { CONSIGNE_PAIRE, GRIS_COTE, LIENS_PAIRE, SANS_DATE, estReprise, groupesDeReprises, lireReponsePaire, pairesCandidates, pairesSansDate, ressemblance, verdictImage, type PaireJugee } from "@/lib/mise-en-page/etapes/reprises";
import { adoucir64, confirmerFlou, ficheDeCapture, netteteImage } from "@/lib/mise-en-page/etapes/pixels";
import { paysDuVoyage } from "@/lib/mise-en-page/etapes/paysDuVoyage";
import { CONSIGNE_PROJET, faitsCouvertureProjet, ficheProjet, lieuxVus, lireReponseProjet, partsProjet, releveProjet } from "@/lib/mise-en-page/etapes/ficheProjet";
import { sejoursGPS } from "@/lib/mise-en-page/etapes/sejours";
import { assemblerLecture, fichesDe, groupesDe, laPlusRecente } from "@/lib/mise-en-page/etapes/assembler";
import { lireDemandeLecture } from "@/lib/mise-en-page/etapes/demandes";
import { couleursDePixels, familleDe, gammeDuProjet } from "@/lib/mise-en-page/etapes/couleurs";
import { ecartDuTri } from "@/lib/mise-en-page/compositeur/ecarts";
import { corrigerTag, coutDollars, gardeLecture, verdictsDeLecture } from "@/lib/mise-en-page/editeur/lireLesPhotos";
import { lireLectureIA, relierLectureIA } from "@/lib/mise-en-page/editeur/lectureIA";
import { filtrerTraitements, rapportDeLecture } from "@/lib/mise-en-page/etapes/lecture";
import type { PhotoMaq } from "@/lib/mise-en-page/editeur/types";

type Rapporter = (nom: string, reussi: boolean) => void;

const REPONSE = {
  description: "Un homme pose devant une fontaine.", motif: "Le jardin", sujet: "personnes", type_endroit: "parc_jardin", cadre: "exterieur", lumiere: "jour", plan: "moyen", humains_visibles: true, personnes_sujet: "1",
  corps_partiel: false, de_dos: false, foule: "quelques", pose: "pose", geste: false, insolite: false, expression: "sourire", yeux_fermes: "non", regard_vers: "face", sujet_boite: [0.4, 0.5, 0.2, 0.4], a_ne_pas_couper: [],
  texte_lisible: false, lieu_lu: "", flou: "net", flou_cause: "aucune", defauts: [], document: false, sensible: false, ambiance: "calme", role_narratif: "visite", interet: 7, pleine_page: true, couverture: false, zone_titre: "haut",
};
const fiche = (x: Record<string, unknown> = {}): FichePhoto => { const r = lireReponseFiche({ ...REPONSE, ...x }); if (!r.ok) throw new Error(r.phrase); return r.valeur; };
const photo = (n: number, date: string | null, gps: { lat: number; lon: number } | null, ville: string | null, personne = "A"): PhotoMaq => ({
  id: `p${n}`, nom: `IMG_${n}.jpg`, l: 3000, h: 4000, date, appareil: null, personne, lien: null, type: "client", coeur: false, signalee: false, autresMagazines: [], nouvelle: false, vignette: null, moyenne: null, indisponible: false, ville, pays: null, gps,
} as unknown as PhotoMaq);
const image = (f: (x: number, y: number) => number): Uint8Array => { const g = new Uint8Array(GRIS_COTE * GRIS_COTE); for (let y = 0; y < GRIS_COTE; y++) for (let x = 0; x < GRIS_COTE; x++) g[y * GRIS_COTE + x] = f(x, y); return g; };

export function verifierMepLectureFiche(ok: Rapporter, titre: (t: string) => void): void {
  titre("La Lecture photo par photo (D40) : la fiche");
  const champs = Object.keys(SCHEMA_FICHE.properties);
  ok("chaque champ du format a sa règle écrite dans la consigne", champs.every((c) => CONSIGNE_FICHE.includes(c)));
  ok("le format garanti exige tous les champs, et aucun autre", SCHEMA_FICHE.required.length === champs.length && SCHEMA_FICHE.additionalProperties === false);
  ok("un seul modèle, et son prix est connu", coutDollars(corpsFiche("data:image/jpeg;base64,AA").model, { entree: 1e6, sortie: 1e6 }) === 0.6);
  ok("une boîte qui dépasse est rognée, pas refusée", JSON.stringify(bornerBoite([0.7, 0.5, 0.5, 0.8])) === "[0.7,0.5,0.3,0.5]");
  ok("une boîte réduite à rien ou illisible rend null", bornerBoite([1, 1, 0.5, 0.5]) === null && bornerBoite(["a", 0, 1, 1]) === null);
  const f = fiche({ sujet_boite: [0.8, 0.8, 0.9, 0.9], interet: 14, ambiance: "inconnue", defauts: ["doigt", "martien", "doigt"] });
  ok("des valeurs fausses sont bornées ou remplacées, la fiche reste", f.interet === 10 && f.ambiance === "calme" && f.defauts.join() === "doigt" && f.sujet_boite[0] + f.sujet_boite[2] <= 1);
  ok("ce qui n'est pas une fiche est refusé", !lireReponseFiche("{}").ok && !lireReponseFiche("pas du json").ok);
  ok("prise à l'intérieur = lumière d'intérieur, même près d'une fenêtre", fiche({ cadre: "interieur", lumiere: "jour" }).lumiere === "interieur");
  ok("sans personne du sujet : ni pose, ni expression, ni regard", ((x) => x.pose === "sans_personne" && x.expression === "sans_visage" && x.regard_vers === "sans_visage" && !x.de_dos)(fiche({ personnes_sujet: "0", de_dos: true })));

  titre("La Lecture photo par photo (D40) : le flou");
  ok("l'IA doute et la mesure confirme : ratée", confirmerFlou(fiche({ flou: "leger" }), 20).flou === "fort");
  ok("la mesure seule ne condamne jamais (ciel, brume, neige)", confirmerFlou(fiche({ flou: "net" }), 5).flou === "net");
  ok("sans mesure, l'avis de l'IA reste tel quel", confirmerFlou(fiche({ flou: "leger" }), null).flou === "leger");
  const L = 256, damier = Uint8Array.from({ length: L * L }, (_, i) => ((Math.floor((i % L) / 4) + Math.floor(i / L / 4)) % 2 ? 200 : 50)), uni = new Uint8Array(L * L).fill(120);
  ok("la netteté sépare une image détaillée d'une image unie", netteteImage(damier, L, L) > 1000 && netteteImage(uni, L, L) === 0);

  titre("La Lecture photo par photo (D40) : le pont vers le moteur");
  ok("document, ratée ou intérêt ≤ 2 : à écarter ; sinon jamais", roleDeFiche(fiche({ document: true, sensible: true })) === "a_ecarter" && roleDeFiche(fiche({ flou: "fort" })) === "a_ecarter" && roleDeFiche(fiche({ interet: 2 })) === "a_ecarter" && roleDeFiche(fiche({ interet: 3 })) !== "a_ecarter");
  ok("le sujet compact est protégé au recadrage, une vue d'ensemble non", !!photoIADeFiche(fiche()).garder && !photoIADeFiche(fiche({ sujet_boite: [0, 0.4, 1, 0.6] })).garder && !sujetCompact([0, 0, 0.8, 0.8]));
  ok("une capture a une fiche sans jamais partir : document, intérêt 0", ficheDeCapture().document && ficheDeCapture().interet === 0 && roleDeFiche(ficheDeCapture()) === "a_ecarter");
  ok("D2 : la Lecture signale, le Tri écarte (atelier, doublon, floue, reprise, dans cet ordre)", ecartDuTri({ ecarteeParAtelier: true, floue: true, sousPile: "doublon" })?.regle === "atelier" && ecartDuTri({ ecarteeParAtelier: false, floue: true, sousPile: "doublon" })?.regle === "S-020"
    && ecartDuTri({ ecarteeParAtelier: false, floue: true, sousPile: "rafale" })?.regle === "S-023" && ecartDuTri({ ecarteeParAtelier: false, floue: false, sousPile: "rafale" })?.regle === "S-027" && ecartDuTri({ ecarteeParAtelier: false, floue: false, sousPile: null }) === null);

  titre("La Lecture photo par photo (D40) : les reprises");
  const a = image((x, y) => (Math.sin(x / 5) + Math.cos(y / 7)) * 60 + 128), b = image((x, y) => (Math.sin((x - 4) / 5) + Math.cos((y - 2) / 7)) * 60 + 128), c = image((x, y) => ((x * 7 + y * 13) % 97) * 2);
  ok("une photo décalée de quelques pixels reste la même ; une autre image, non", ressemblance(a, b) > 0.92 && ressemblance(a, c) < 0.5 && ressemblance(a, new Uint8Array(3)) === 0);
  ok("une image unie ne ressemble à rien (jamais une division par zéro)", Number.isFinite(ressemblance(a, image(() => 100))) && adoucir64(a).length === GRIS_COTE * GRIS_COTE);
  ok("sûr, différent, ou on demande à l'IA", verdictImage(0.95) === "reprise" && verdictImage(0.3) === "differente" && verdictImage(0.8) === "demander");
  const P = [photo(1, "2026-05-01T10:00:00", null, null), photo(2, "2026-05-01T10:00:02", null, null), photo(3, "2026-05-01T10:00:20", null, null), photo(4, "2026-05-01T10:00:03", null, null, "B"), photo(5, "2026-05-01T10:05:00", null, null), photo(6, null, null, null)];
  ok("30 s au plus, même déposant, jamais une photo sans date", pairesCandidates(P).map((x) => `${x.a}${x.b}`).join(" ") === "p1p2 p1p3 p2p3");
  const j = (x: string, y: string, s: number, m: "a" | "b" | null): PaireJugee => ({ a: x, b: y, secondes: s, lien: "reprise", par: "ia", ressemblance: 0.8, meilleure: m, raison: "plus nette" });
  const g = groupesDeReprises([j("p1", "p2", 2, "b"), j("p3", "p5", 20, null), { ...j("p2", "p3", 18, null), lien: "differente" }], (id) => (id === "p5" ? 9 : 5), (id) => Number(id.slice(1)));
  ok("rafale à 3 s au plus, prise proche au-delà ; « differente » ne relie pas", g.length === 2 && g[0].type === "rafale" && g[1].type === "prise_proche");
  ok("la meilleure : l'avis de l'IA, sinon l'intérêt", g[0].meilleure === "p2" && g[1].meilleure === "p5");

  const pano = (f: number) => image((x, y) => (Math.sin(x / f) + Math.cos(y / 7)) * 60 + 128);
  const sd = pairesSansDate([photo(1, null, null, null), photo(2, null, null, null, "B"), photo(3, "2026-05-01T10:00:00", null, null), photo(4, "2026-05-02T10:00:00", null, null)], new Map([["p1", pano(5)], ["p2", pano(5)], ["p3", pano(11)], ["p4", pano(11)]]));
  ok("sans date, l'image décide : deux copies reçues par messagerie se retrouvent, deux photos datées à un jour d'écart jamais", sd.length === 1 && sd[0].a === "p1" && sd[0].b === "p2" && sd[0].secondes === SANS_DATE
    && groupesDeReprises([{ ...sd[0], lien: "reprise", par: "ia", ressemblance: 1, meilleure: null, raison: "" }], () => 5, () => 1)[0].type === "prise_proche");

  titre("Comment la photo montre son sujet, les lieux rangés, le pays du voyage (21/12)");
  {
    ok("la vue : quatre réponses, une valeur inconnue ne dit rien, le schéma la demande", fiche({ vue: "partie" }).vue === "partie" && fiche({ vue: "panorama" }).vue === undefined && fiche().vue === undefined && (SCHEMA_FICHE.required as string[]).includes("vue"));
    const ph = [1, 2, 3, 4].map((n) => photo(n, `2026-05-0${n}T10:00:00`, null, null));
    const v = lieuxVus(ph, new Map([[ph[0].id, fiche({ lieu_visite: "The Twelve Apostles", vue: "ensemble" })], [ph[1].id, fiche({ lieu_visite: "Twelve Apostles", vue: "detail" })], [ph[2].id, fiche({ lieu_visite: "Manly" })], [ph[3].id, fiche({ lieu_visite: "Manly", document: true })]]));
    ok("par lieu : l'article ne fait pas deux lieux, un document ne compte pas, une fiche sans vue est dite sans vue", v.length === 2 && v[0].photos === 2 && v[0].vues.ensemble.length === 1 && v[0].vues.detail.length === 1 && v[1].photos === 1 && v[1].sansVue.length === 1);
    ok("le pays du voyage : un nom de pays seulement, jamais un prénom, rien si rien", paysDuVoyage("Découverte de l'Australie", null) === "Australie" && paysDuVoyage("Dominique et Maurice à la mer") === null && paysDuVoyage("Notre été", "un mois en Écosse puis aux États-Unis") === "États-Unis, Royaume-Uni" && paysDuVoyage(null, undefined, "") === null);
    const dit = (c: unknown) => JSON.stringify(c);
    ok("le pays n'est dit que sans GPS", /Pays du voyage/.test(dit(corpsFiche("x", null, "Australie"))) && !/Pays du voyage/.test(dit(corpsFiche("x", "Sydney, Australie", "Australie"))) && !/Pays du voyage/.test(dit(corpsFiche("x"))));
  }

  titre("De quoi le projet est fait, les lieux réunis (21/12)");
  {
    const ph = [1, 2, 3, 4].map((n) => photo(n, n === 4 ? null as never : `2026-05-0${n === 3 ? 2 : n}T10:00:00`, null, null));
    const fs = new Map([[ph[0].id, fiche({ sujet: "personnes", personnes_sujet: "2", nb_personnes: 2, visages_visibles: 2, plan: "moyen", vue: "ensemble" })], [ph[1].id, fiche({ sujet: "paysage", personnes_sujet: "0", nb_personnes: 0, visages_visibles: 0, plan: "large", vue: "ensemble" })], [ph[2].id, fiche({ sujet: "plat", personnes_sujet: "0", nb_personnes: 0, visages_visibles: 0, plan: "serre", vue: "detail" })], [ph[3].id, fiche({ document: true })]]);
    const p = partsProjet(ph, fs, [{ type: "rafale", photos: [ph[0].id, ph[1].id], meilleure: ph[0].id, raison: "" }] as never);
    ok("les parts : un document ne compte pas, un portrait a un visage, le jour fort et les sans date sont comptés", p.total === 3 && p.sujets.paysage === 1 && p.gens === 1 && p.portraits === 1 && p.vues?.detail === 1 && p.refaites.photos === 2 && p.memeScene.groupes === 0 && p.sansDate === 1 && p.jourFort?.jour === "2026-05-02" && p.jourFort.photos === 2);
    ok("une fiche d'avant sans vue : non mesuré, jamais zéro", partsProjet(ph, new Map([[ph[0].id, fiche()]]), []).vues === null);
    const r = lireReponseProjet({ resume: "x", jours: [{ jour: "01/05", recit: "y", ville: "Madrid" }], lieux: [{ nom: "Inventé", noms: ["Almudena", "La Almudena", "Catedral de la Almudena"], ville: "Madrid", doute: "" }, { nom: "Almudena", noms: ["almudena"], ville: "", doute: "" }] });
    ok("les lieux réunis : un nom hors de ses noms est remplacé, un nom ne va que dans un lieu", r.ok && r.valeur.lieux?.length === 1 && r.valeur.lieux[0].nom === "Almudena" && r.valeur.lieux[0].noms.length === 2 && r.valeur.jours[0].ville === "Madrid");
    const d = lireReponseProjet({ resume: "x", jours: [{ jour: "01/05", recit: "Visite de Sintra, puis repas.", ville: "" }], lieux: [{ nom: "Sintra", noms: ["Sintra"], ville: "Sintra", doute: "le voyage est à Madrid" }] });
    ok("un lieu mis en doute garde son nom, avec sa réserve dans le récit", d.ok && d.valeur.jours[0].recit === "Visite de Sintra (nom à vérifier), puis repas." && d.valeur.lieux?.[0].doute !== "");
    const v = lieuxVus(ph, new Map([[ph[0].id, fiche({ lieu_visite: "La Almudena" })], [ph[1].id, fiche({ lieu_visite: "Catedral de la Almudena" })]]), r.ok ? r.valeur.lieux : []);
    ok("deux noms réunis font un seul lieu, avec sa ville", v.length === 1 && v[0].photos === 2 && v[0].ville === "Madrid");
  }

  titre("Faits pour la couverture (21/12) : combien de personnes, leurs visages, le fond flou voulu, le décor ; « tout le monde » calculé");
  {
    const g = fiche({ personnes_sujet: "groupe", nb_personnes: 4, visages_visibles: 6, decor: "marquant" }), d = fiche({ personnes_sujet: "2", nb_personnes: 5 }), z = fiche({ personnes_sujet: "0", nb_personnes: 3, visages_visibles: 2 });
    ok("le nombre suit la classe : groupe = au moins 3, « 2 » vaut 2, « 0 » vaut 0 ; jamais plus de visages que de personnes", g.nb_personnes === 4 && g.visages_visibles === 4 && d.nb_personnes === 2 && z.nb_personnes === 0 && z.visages_visibles === 0
      && fiche({ personnes_sujet: "groupe", nb_personnes: 1 }).nb_personnes === 3 && fiche({ personnes_sujet: "groupe", nb_personnes: 40 }).nb_personnes === 12);
    ok("un fond flou voulu suppose un sujet net ; un décor inconnu devient « ordinaire »", fiche({ fond_flou: true }).fond_flou === true && fiche({ fond_flou: true, flou: "leger" }).fond_flou === false && fiche({ decor: "spectaculaire" }).decor === "ordinaire");
    ok("la consigne dit qu'un fond flou voulu n'est jamais un défaut, et le schéma porte les quatre faits", /jamais un défaut/.test(CONSIGNE_FICHE) && ["nb_personnes", "visages_visibles", "fond_flou", "decor"].every((k) => (SCHEMA_FICHE.required as string[]).includes(k)));
    ok("le compositeur reçoit toujours « groupe » = 3 : le nombre exact est pour le Tri", photoIADeFiche(g).personnes_nombre === 3);
    const ph = [1, 2, 3, 4].map((n) => photo(n, `2026-05-0${n}T10:00:00`, null, null));
    const fs = new Map<string, FichePhoto>([[ph[0].id, g], [ph[1].id, fiche({ personnes_sujet: "groupe", nb_personnes: 4, visages_visibles: 3 })], [ph[2].id, fiche({ personnes_sujet: "groupe", nb_personnes: 4, visages_visibles: 4, decor: "ordinaire", fond_flou: true })], [ph[3].id, d]]);
    const c = faitsCouvertureProjet(ph, fs);
    ok("le groupe = le plus de personnes vues ensemble ; « tout le monde » exige leurs visages ; avec un décor marquant à part", c.groupe === 4 && c.toutLeMonde.join() === [ph[0].id, ph[2].id].join() && c.toutLeMondeDecor.join() === ph[0].id && c.fondsFlous.join() === ph[2].id);
    const vieille = { ...g }; delete vieille.nb_personnes;
    ok("le groupe se compte sur les visages : deux silhouettes sans visage ne le font pas monter", faitsCouvertureProjet(ph.slice(0, 2), new Map([[ph[0].id, fiche({ personnes_sujet: "1", nb_personnes: 1, visages_visibles: 1 })], [ph[1].id, fiche({ personnes_sujet: "2", nb_personnes: 2, visages_visibles: 1 })]])).groupe === 1);
    ok("des fiches d'avant le 21/12 ne disent rien (null), jamais un zéro inventé", faitsCouvertureProjet(ph.slice(0, 1), new Map([[ph[0].id, vieille]])).groupe === null);
  }

  titre("Décisions du 20/12 (essai de Mathias) : A rafale ou même scène, B le lieu visité, C les avis hors de la Lecture");
  ok("A : l'IA a trois réponses, et un angle différent n'est jamais une reprise", LIENS_PAIRE.join() === "reprise,meme_scene,differente" && /angle différent n'est JAMAIS une reprise/.test(CONSIGNE_PAIRE)
    && lireReponsePaire({ lien: "meme_scene", meilleure: "2", raison: "autre angle" }).ok && !lireReponsePaire({ lien: "peut-etre", meilleure: "1", raison: "" }).ok);
  const sc = groupesDeReprises([j("p1", "p2", 2, "b"), { ...j("p2", "p3", 10, "a"), lien: "meme_scene", raison: "autre angle" }, { ...j("p3", "p4", 12, null), lien: "meme_scene" }], () => 5, (id) => Number(id.slice(1)));
  const scene = sc.find((x) => !estReprise(x));
  ok("A : une même scène n'a pas de meilleure, et une rafale y entre par sa meilleure seule", sc.length === 2 && !!scene && scene.meilleure === "" && scene.photos.join() === "p2,p3,p4" && sc.filter(estReprise).length === 1);
  const catA = new Map([1, 2, 3].map((i) => [`p${i}`, photo(i, `2026-05-01T10:00:0${i}`, null, null)] as const));
  const lecA = assemblerLecture(catA as never, { fiches: new Map([1, 2, 3].map((i) => [`p${i}`, fiche()] as const)), groupes: [{ type: "rafale", photos: ["p1", "p2"], meilleure: "p2", raison: "" }, { type: "meme_scene", photos: ["p2", "p3"], meilleure: "", raison: "autre angle" }], recit: null, temps: [], quand: "2026-12-20T00:00:00.000Z" });
  ok("A : la rafale reste une pile (une seule gardée), la même scène part en groupe à placer ensemble, jamais en pile", lecA.rafales.length === 1 && lecA.rafales[0].garder.length === 1 && lecA.groupes.length === 1 && lecA.groupes[0].type === "duo" && lecA.groupes[0].idee === "Même scène"
    && lireLectureIA(JSON.parse(JSON.stringify(lecA))).ok);
  const fv = fiche({ lieu_visite: "Opéra de Sydney" });
  ok("B : le lieu visité est lu, avec la ville du GPS donnée à l'IA (jamais sans GPS)", fv.lieu_visite === "Opéra de Sydney" && JSON.stringify(corpsFiche("data:image/jpeg;base64,AA", "Sydney, Australie")).includes("Sydney, Australie")
    && !JSON.stringify(corpsFiche("data:image/jpeg;base64,AA")).includes("GPS :") && /lieu_visite/.test(CONSIGNE_FICHE));
  ok("B : moins de trois lettres n'est pas un lieu", fiche({ lieu_visite: "אנ" }).lieu_visite === "" && fiche({ lieu_visite: "Prado" }).lieu_visite === "Prado");
  ok("B : le lieu reconnu passe au moteur comme lieu sûr, preuve « vue », « panneau » s'il est aussi écrit", photoIADeFiche(fv).lieu?.preuve === "vue" && photoIADeFiche(fiche({ lieu_visite: "Palacio Real", lieu_lu: "PALACIO REAL" })).lieu?.preuve === "panneau");
  const enseigne = fiche({ lieu_visite: "", lieu_lu: "Westfield" });
  ok("une enseigne lue n'est ni le lieu de la photo, ni un lieu du projet, ni un « lieu : » du récit (Australie, 20/12)", !photoIADeFiche(enseigne).lieu && photoIADeFiche(enseigne).textes_lieu?.[0]?.texte === "Westfield"
    && ficheProjet(catA as never, new Map([["p1", enseigne]]), [], null).lieuxLus.length === 0 && releveProjet(catA as never, new Map([["p1", enseigne]])).includes("texte lu : Westfield") && !releveProjet(catA as never, new Map([["p1", enseigne]])).includes("lieu :"));
  const ancienne = fiche({ lieu_lu: "PALACIO REAL" }); delete (ancienne as { lieu_visite?: string }).lieu_visite;
  ok("une fiche d'avant le 20/12 garde son nom écrit comme lieu", photoIADeFiche(ancienne).lieu?.nom === "PALACIO REAL" && photoIADeFiche(ancienne).lieu?.preuve === "panneau");
  ok("le récit recopie un nom sans rien y ajouter", /sans rien y ajouter/.test(CONSIGNE_PROJET) && /texte lu/.test(CONSIGNE_PROJET));
  ok("B : le récit nomme les lieux visités, l'interdit d'avant est levé", !/n'est nommé que s'il est écrit/.test(CONSIGNE_PROJET) && /lieux visités/.test(CONSIGNE_PROJET));
  ok("C : les avis sont nommés à part, et le relevé du récit ne porte plus l'intérêt", AVIS_POUR_LE_TRI.join() === "interet,pleine_page,couverture" && !releveProjet(catA as never, new Map([["p1", fiche()]])).includes("intérêt"));
  const vieille = JSON.parse(JSON.stringify(lecA)) as { fiches: { photos: Record<string, Record<string, unknown>> } };
  for (const f of Object.values(vieille.fiches.photos)) delete f.lieu_visite;
  const relueV = lireLectureIA(vieille);
  ok("une fiche d'avant le 20/12, sans lieu visité, se lit toujours", relueV.ok && fichesDe(relueV.lecture, catA as never).size === 3);

  titre("La Lecture photo par photo (T-237) : les couleurs");
  const peindre = (l: [number, number, number, number][]): number[] => l.flatMap(([n, r, v, b]) => Array.from({ length: n }, () => [r, v, b]).flat());
  const ciel = couleursDePixels(peindre([[6000, 70, 140, 220], [2900, 200, 180, 140], [100, 220, 40, 30]]), 3);
  ok("les parts sont gardées, et une petite tache vive reste : c'est l'accent", ciel[0].famille === "bleu" && Math.abs(ciel[0].part - 2 / 3) < 0.01 && ciel.some((c) => c.accent && c.famille === "rouge") && ciel.filter((c) => c.accent).length === 1);
  ok("chaque couleur est celle d'un vrai pixel, jamais un mélange", couleursDePixels(peindre([[5000, 70, 140, 220], [5000, 220, 120, 30]]), 3).every((c) => ["#468cdc", "#dc781e"].includes(c.hex)));
  ok("même image, même réponse ; image vide, aucune couleur ; avec ou sans transparence", JSON.stringify(ciel) === JSON.stringify(couleursDePixels(peindre([[6000, 70, 140, 220], [2900, 200, 180, 140], [100, 220, 40, 30]]), 3)) && couleursDePixels([], 3).length === 0 && couleursDePixels([10, 20, 200, 255], 4)[0].part === 1);
  ok("les familles se lisent : voiture rouge sombre, sable, feuillage, nuit", familleDe("#7a1f12") === "rouge" && familleDe("#c8ba9d") === "beige" && familleDe("#4a6b2a") === "vert" && familleDe("#101014") === "sombre");
  const gam = gammeDuProjet([ciel, ciel, couleursDePixels(peindre([[9000, 60, 130, 210]]), 3), []]);
  ok("la gamme du projet compte les photos et ne moyenne pas : son bleu est un bleu d'une photo", gam.couleurs[0].famille === "bleu" && gam.couleurs[0].photos === 3 && ["#468cdc", "#3c82d2"].includes(gam.couleurs[0].hex) && gammeDuProjet([]).couleurs.length === 0);

  titre("La Lecture photo par photo (D40) : les photos très hautes");
  const bd = bordsPour(473, 1024)!;
  ok("un 9:20 part avec des bords gris jusqu'au 3:4 ; un 3:4, un carré ou une photo couchée, tel quel", bd.L === 768 && bd.H === 1024 && bd.x === 147 && bordsPour(768, 1024) === null && bordsPour(1000, 1000) === null && bordsPour(0, 10) === null && bordsPour(1024, 473) === null);
  const av = lireReponseFiche({ ...REPONSE, sujet_boite: [(147 + 473 * 0.25) / 768, 0.4, (473 * 0.5) / 768, 0.3], a_ne_pas_couper: [[0, 0, 0.1, 0.1]] }, bd);
  ok("le cadre revient sur la vraie photo, et un cadre tombé dans le gris disparaît", av.ok && Math.abs(av.valeur.sujet_boite[0] - 0.25) < 0.002 && Math.abs(av.valeur.sujet_boite[2] - 0.5) < 0.002 && av.valeur.sujet_boite[1] === 0.4 && av.valeur.a_ne_pas_couper.length === 0);

  titre("La Lecture photo par photo (D40) : ce que l'Australie a appris");
  ok("un animal est un sujet, et le moteur le sait", photoIADeFiche(fiche({ sujet: "animal", personnes_sujet: "0" })).sujet_special === "animal");
  ok("une carte de la route reste dans l'album ; un papier à données personnelles en sort", roleDeFiche(fiche({ document: true, sensible: false, interet: 4 })) === "detail" && roleDeFiche(fiche({ document: true, sensible: true, interet: 7 })) === "a_ecarter");
  ok("des gens hauts d'une demi-photo : plus une vue large", planDe("personnes", "large", [0.2, 0.3, 0.3, 0.6]) === "moyen" && planDe("personnes", "large", [0.2, 0.6, 0.1, 0.2]) === "large" && planDe("monument", "large", [0, 0, 1, 1]) === "large");

  titre("La Lecture photo par photo (D40) : séjours et projet");
  const M = { lat: 40.41, lon: -3.7 };
  const V = [...Array.from({ length: 6 }, (_, i) => photo(i, `2026-05-01T1${i}:00:00`, M, "Madrid")), photo(6, "2026-05-01T17:00:00", null, null), photo(7, "2026-05-02T08:00:00", { lat: 42.5, lon: -0.57 }, "Jaca"), photo(8, "2026-05-02T08:43:00", { lat: 45.36, lon: 4.82 }, "Salaise")];
  const cat = new Map(V.map((p) => [p.id, p])), s = sejoursGPS(cat);
  ok("une photo au vol n'est pas un séjour : un séjour, puis un trajet", s.length === 2 && s[0].type === "sejour" && s[0].lieu === "Madrid" && s[0].photos.length === 7 && s[1].type === "trajet" && (s[1].vitesse ?? 0) > 500);
  ok("une photo sans GPS suit sa voisine", s[0].photos.includes("p6"));
  ok("un album d'une seule photo située reste un séjour ; sans GPS, aucun", sejoursGPS(new Map([["p7", V[7]]]))[0]?.type === "sejour" && sejoursGPS(new Map([["p6", V[6]]])).length === 0);
  const F = new Map(V.map((p, i) => [p.id, i === 3 ? fiche({ document: true, sensible: true, description: "Réservation au nom de X", lieu_lu: "SECRET" }) : fiche()]));
  const rel = releveProjet(cat, F);
  ok("le relevé : une ligne par photo, aucun nom de fichier, un document ne dit rien", rel.split("\n").length === 9 && !/IMG_/.test(rel) && !/Réservation|SECRET/.test(rel) && rel.includes("DOCUMENT"));
  const fp = ficheProjet(cat, F, g, null);
  ok("les comptes du projet sont calculés : 2 jours, 7 et 2 photos, le trajet dit", fp.jours.map((x) => x.photos).join() === "7,2" && fp.jours[1].trajet && fp.documents.join() === "p3" && !fp.lieuxLus.includes("SECRET"));

  const sansGps = new Map([["a", { ...photo(1, "2026-05-01T10:00:00", null, null), id: "a" }], ["b", { ...photo(2, "2026-05-01T11:00:00", null, null), id: "b" }]]);
  const fg = ficheProjet(sansGps, new Map([["a", fiche({ lieu_lu: "Belle Baie", lieu_visite: "Belle Baie" })], ["b", fiche({ lieu_lu: "BELLE BAIE", lieu_visite: "BELLE BAIE" })]]), [], null);
  ok("un album sans GPS : aucun séjour inventé, mais le lieu ÉCRIT sur une photo du jour est dit, une seule fois", fg.situees === 0 && fg.sejours.length === 0 && fg.jours[0].lieu === null && fg.jours[0].lieuxLus.join() === "Belle Baie");

  titre("La Lecture photo par photo (D40) : la lecture réunie et la route");
  const lec = assemblerLecture(cat, { fiches: F, groupes: [{ type: "rafale", photos: ["p1", "p2"], meilleure: "p2", raison: "plus nette" }], recit: null, temps: [{ etage: "fiches", ms: 10, appels: 9, dollars: 0.003 }], quand: "2026-12-16T10:00:00.000Z" });
  const relue = lireLectureIA(JSON.stringify(lec));
  ok("le validateur du moteur l'accepte et la garde entière", relue.ok && fichesDe(relue.lecture, cat).size === 9 && groupesDe(relue.lecture, cat)[0]?.meilleure === "p2" && relue.lecture.rafales[0]?.garder[0] === "IMG_2.jpg");
  const corr = relue.ok ? corrigerTag(relue.lecture, cat, "p1", { role: "detail" }) : null;
  ok("un tag corrigé par l'atelier garde les fiches, et la lecture reste valable", !!corr && lireLectureIA(corr.lecture).ok && !!corr.lecture.fiches);
  ok("lue photo par photo, aucune planche n'est soupçonnée", relue.ok && verdictsDeLecture(relue.lecture, cat, [...cat.keys()]).length === 0);
  ok("un lieu lu et un défaut vu arrivent jusqu'au moteur", ((x) => x.lieu?.preuve === "panneau" && x.textes_lieu?.[0]?.texte === "MUSEO DEL PRADO" && x.defauts?.[0]?.type === "passant")(photoIADeFiche(fiche({ lieu_lu: "MUSEO DEL PRADO", lieu_visite: "Museo del Prado", defauts: ["passant_genant"] }))));
  ok("une fausse lecture photo par photo est refusée", !lireLectureIA({ ...lec, fiches: { version: 2 } }).ok);
  const deux = new Map([["u1", { ...photo(1, null, null, null), id: "u1", nom: "IMG_0001.JPG" }], ["u2", { ...photo(2, null, null, null), id: "u2", nom: "img_0001.jpg" }], ["u3", { ...photo(3, null, null, null), id: "u3", nom: "IMG_0003.JPG" }]]);
  const ld = assemblerLecture(deux, { fiches: new Map([["u1", fiche({ motif: "chat" })], ["u2", fiche({ motif: "chien", flou: "fort" })], ["u3", fiche({ motif: "pont" })]]), groupes: [], recit: null, temps: [], quand: "2026-12-16T10:00:00.000Z" });
  const lr = lireLectureIA(JSON.stringify(ld)), rl = lr.ok ? relierLectureIA(lr.lecture, deux) : null;
  ok("deux photos au même nom gardent chacune leur fiche (deux téléphones, deux IMG_0001)", lr.ok && ["chat", "chien", "pont"].join() === [...fichesDe(lr.lecture, deux).values()].map((f) => f.motif).join() && ["u1", "u2", "u3"].map((i) => rl?.photos.get(i)?.motif).join() === "chat,chien,pont");
  ok("« large » est une vue d'ensemble : ni un plat, ni un objet, ni une œuvre", planDe("plat", "large") === "moyen" && planDe("oeuvre", "large") === "moyen" && planDe("monument", "large") === "large" && planDe("plat", "serre") === "serre");
  const L0 = { floues: [], piles: [], mesures: {}, palette: [], zones: {}, similaires: [], mesurees: 0 } as unknown as Parameters<typeof rapportDeLecture>[0]["lecture"];
  const rap = rapportDeLecture({ catalogue: deux, lecture: L0, lectureIA: rl, ecarteesAtelier: new Set() });
  ok("la vue ne parle plus de l'ancienne chaîne : ni planche, ni regard fin, ni manque qui n'en est pas un", rap.parFiches && !rap.outils.some((o) => ["ia_planche", "ia_regard", "ia_complement", "ia_voyage", "ia_lieux"].includes(o.outil)) && !rap.manques.some((m) => /regard|lumière|défauts|rôle/i.test(m.libelle))
    && rap.traitements.every((t) => !!t.fiche && !t.infos.some((i) => i.outil === "ia_planche" || i.outil === "ia_regard")) && filtrerTraitements(rap.traitements, "floues_fiche").map((t) => t.id).join() === "u2");
  const tard = { ...lec, lecture: { ...lec.lecture!, quand: "2026-12-17T10:00:00.000Z" } }, jumelle = { ...lec };
  ok("deux postes : la plus récente gagne, à date égale celle du navigateur, et une seule suffit", laPlusRecente(lec, tard) === tard && laPlusRecente(tard, lec) === tard && laPlusRecente(lec, jumelle) === lec && laPlusRecente(null, lec) === lec && laPlusRecente(lec, null) === lec && laPlusRecente(null, null) === null);
  const img = "data:image/jpeg;base64,AAAA";
  ok("la route : une photo du dossier OU une image, jamais les deux, rien d'inconnu", lireDemandeLecture({ cle: "x", etape: "fiche", photo: "id" }).ok && lireDemandeLecture({ cle: "x", etape: "fiche", image: img }).ok
    && !lireDemandeLecture({ cle: "x", etape: "fiche", image: img, photo: "id" }).ok && !lireDemandeLecture({ cle: "x", etape: "fiche", image: img, modele: "cher" }).ok && !lireDemandeLecture({ cle: "x", etape: "paire", images: [img] }).ok);
  ok("la garde des photos de clients tient : une édition reste fermée", !gardeLecture("edition:1", { OPENAI_API_KEY: "k", MEP_LECTURE_IA_CLIENTS: "1" }).ok);
}

if (process.argv[1]?.endsWith("verif-mep-lecture-fiche.ts")) {
  let echecs = 0;
  verifierMepLectureFiche((n, r) => { if (!r) echecs++; console.log(`  ${r ? "ok" : "KO"}  ${n}`); }, (t) => console.log(`\n${t}`));
  console.log(echecs ? `\n${echecs} ECHEC(S)` : "\nTOUT PASSE");
  process.exit(echecs ? 1 : 0);
}
