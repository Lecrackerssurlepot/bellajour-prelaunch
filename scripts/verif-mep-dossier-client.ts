/**
 * CE QUE LE CLIENT A DIT (03/12, CG-37 à CG-41, réglage `dossierClient`), lancé par `verif-atelier.ts` (se lance aussi seul).
 * Sans base, sans réseau, sans photo réelle : un lot fabriqué. Contrôle : la lecture du dossier (cases, thème, couple, activités), la
 * fiche remplie par `entreeDepuisEditeur` (réglage éteint = la fiche telle quelle), la sortie IDENTIQUE à l'octet quand le réglage est
 * absent, et ce que le couple change (profil, deux personnes, dernière page, selfie à deux), avec ses phrases de « pourquoi ».
 */

import { composer, entreeDepuisEditeur, REGLAGES_EDITEUR, REGLAGES_EDITEUR_AVANT, REGLAGES_V2_DEFAUT, type EntreeCompo, type Fiche, type IAPhoto, type PhotoCompo, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { activiteMontree, casesDeLOccasion, coupleDevine, ficheAvecDossier, lireDossierClient, selfieADeux } from "@/lib/mise-en-page/compositeur/dossierClient";
import { REGLAGES_V2 } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";
import { regleParId } from "@/lib/mise-en-page/regles";

type Ok = (nom: string, cond: boolean) => void;

const OCCASION = "Un road trip · Un voyage · Un été · Voyage en amoureux";
const HISTOIRE = "Dix jours en amoureux. Randonnées, balades, paysages, baignades.";

/** Un lot fabriqué de 48 photos sur 8 jours : paysages, un tiers à deux personnes, des sentiers, des plages et des jardins. */
function lot(o: { trois?: boolean; selfie?: boolean } = {}): PhotoCompo[] {
  let g = 17;
  const r = () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; };
  const motifs = ["sentier", "plage", "jardin", "vallée", "église", "route"];
  const out: PhotoCompo[] = [];
  for (let i = 0; i < 48; i++) {
    const deux = i % 3 === 1, trois = !!o.trois && i % 12 === 5;
    const n = trois ? 3 : deux ? 2 : 0;
    const ia: IAPhoto = {
      interet: 0.45 + 0.5 * r(), role: i % 6 === 0 ? "heros" : "satellite", sujet: n ? "personnes" : "paysage", plan: n ? "moyen" : "large",
      personnes: n === 3 ? "groupe" : n ? "2" : "0", momentJournee: "jour", ambiance: "calme", lieuLu: null, couverture: false,
      personnesNombre: n, forceImage: 0.45 + 0.5 * r(), motif: motifs[i % motifs.length],
      ...(o.selfie && i === 46 ? { selfie: true, sujet: "autre" } : {}),
    };
    const L = r() < 0.6;
    out.push({
      id: `d${i}`, nom: `D_${String(i).padStart(4, "0")}.JPG`, l: L ? 4032 : 3024, h: L ? 3024 : 4032,
      date: `2025-08-${String(10 + Math.floor(i / 6)).padStart(2, "0")}T${String(9 + (i % 6) * 2).padStart(2, "0")}:00:00`,
      netteteRel: 0.9 + 0.3 * r(), visages: Array.from({ length: n }, (_, k) => ({ x: 0.3 + 0.2 * k, y: 0.3, l: 0.08, h: 0.1 })),
      zone: { x: 0.25, y: 0.25, l: 0.5, h: 0.5 }, palette: ["#4a6fa5", "#d9c7a7", "#2b2b2b"], calme: "haut",
      moment: null, ecart: null, ia, chapitre: null, empreinte: Array.from({ length: 16 }, () => Math.floor(r() * 16).toString(16)).join(""), numeroGalerie: 100 + i,
    });
  }
  for (const p of out) p.moment = p.date!.slice(0, 13);
  return out;
}
const entree = (photos: PhotoCompo[], v2: ReglagesV2, fiche: Fiche = {}): EntreeCompo => ({ photos, voyage: null, lieux: null, fiche, titre: "Essai", piles: 0, quand: "2026-12-03T00:00:00.000Z", v2 });
const empreinte = (r: ResultatCompo) => JSON.stringify({ m: r.jet.magazine, s: r.selection.photos.map((p) => [p.id, p.etat, p.raison]), d: r.decisions, p: r.profil });

export async function verifierMepDossierClient(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, ce que le client a dit (03/12, CG-37 à CG-41, réglage `dossierClient`) —");

  /* le registre et le réglage */
  ok("dossier client : CG-37 à CG-41 au registre, codées, chacune avec son contrôle", ["CG-37", "CG-38", "CG-39", "CG-40", "CG-41"].every((id) => { const x = regleParId(id); return !!x && x.statut === "codee" && !!x.controle; }));
  ok("dossier client : le réglage est allumé dans l'éditeur le 04/12, oui de Mathias (absent de l'éditeur d'avant et des réglages par défaut) ; son seuil est nommé (CG-38)",
    REGLAGES_EDITEUR.dossierClient === true && REGLAGES_EDITEUR_AVANT.dossierClient === undefined && REGLAGES_V2_DEFAUT.dossierClient === undefined && REGLAGES_V2.COUPLE_PHOTOS_A_DEUX_MIN === 3);
  /* 04/12 : l'éditeur passe le VRAI dossier du projet (`Projet.dossier`, Composer.tsx) sous le réglage allumé ; sans dossier, la fiche telle quelle */
  {
    const f0: Fiche = { theme: "road_trip" };
    const d0 = { catalogue: new Map(), lecture: { mesures: {}, zones: {}, floues: [], piles: [] }, lectureIA: null, ecarteesAtelier: new Set<string>(), fiche: f0, titre: "Essai", quand: "2026-12-04T00:00:00.000Z" } as unknown as Parameters<typeof entreeDepuisEditeur>[0];
    ok("dossier client (04/12, éditeur) : sous `REGLAGES_EDITEUR`, le dossier du projet remplit la fiche ; sans dossier, la fiche reste la même",
      entreeDepuisEditeur({ ...d0, dossier: { occasion: OCCASION, histoire: null, titre: "Du client" } }).fiche.titreClient === "Du client" && entreeDepuisEditeur({ ...d0, dossier: null }).fiche === f0);
  }

  /* CG-37 : la fiche et les cases */
  const f0: Fiche = { theme: "plage" };
  ok("CG-37 : sans dossier (ou un dossier vide), la fiche est le MÊME objet", ficheAvecDossier(f0, null) === f0 && ficheAvecDossier(f0, { occasion: " ", histoire: null, titre: "" }) === f0);
  const f1 = ficheAvecDossier({ titreClient: "Saisi" }, { occasion: OCCASION, histoire: HISTOIRE, titre: "Du client" });
  ok("CG-37 : le dossier remplit occasion et histoire ; le titre saisi par l'atelier prime", f1.occasion === OCCASION && f1.histoire === HISTOIRE && f1.titreClient === "Saisi");
  ok("CG-37 : l'occasion se coupe en cases aux « · » ; une phrase libre est une case", casesDeLOccasion(OCCASION).length === 4 && casesDeLOccasion(OCCASION)[3] === "Voyage en amoureux" && casesDeLOccasion("Les 40 ans de Paul").length === 1);
  const lu = lireDossierClient({ occasion: OCCASION, histoire: HISTOIRE });
  ok("CG-37 : la première case qui dit un thème le donne, et la case est citée", lu.theme?.theme === "road_trip" && lu.theme.case === "Un road trip");
  ok("CG-38 : « en amoureux » dans l'occasion est un couple écrit par le client", lu.couple?.mot === "en amoureux" && lu.couple.ou === "occasion");
  ok("CG-38 : « à deux », « lune de miel », « voyage de noces » aussi ; « Un anniversaire » ou « Voyage entre amis » non",
    lireDossierClient({ occasion: "Un week-end à deux" }).couple?.mot === "à deux" && lireDossierClient({ occasion: "Notre lune de miel" }).couple?.mot === "lune de miel"
      && lireDossierClient({ histoire: "Notre voyage de noces au soleil." }).couple?.ou === "histoire"
      && lireDossierClient({ occasion: "Un anniversaire" }).couple === null && lireDossierClient({ occasion: "Voyage entre amis" }).couple === null);
  ok("CG-41 : l'histoire donne trois activités (randonnée, baignade, balade), chacune avec le mot du client",
    lu.activites.map((a) => a.id).join() === "randonnee,baignade,balade" && lu.activites[0].mot === "randonnees");
  ok("CG-41 : une photo montre une activité ÉCRITE par son motif, son sujet ou son lieu lu ; sinon rien",
    activiteMontree({ motif: "levada", sujet: "paysage", lieuLu: null }, ["randonnee"]) === "randonnee" && activiteMontree({ motif: "piscines naturelles", sujet: "lieu", lieuLu: null }, ["randonnee", "baignade"]) === "baignade"
      && activiteMontree({ motif: "jardin japonais", sujet: "lieu", lieuLu: null }, ["balade"]) === "balade" && activiteMontree({ motif: "avion", sujet: "autre", lieuLu: null }, ["randonnee", "baignade", "balade"]) === null
      && activiteMontree({ motif: "sentier", sujet: "paysage", lieuLu: null }, ["baignade"]) === null && activiteMontree(null, ["randonnee"]) === null);

  /* CG-38 deviné, CG-40 selfie */
  ok("CG-38 : la machine devine un couple (jamais plus de deux, deux sur trois photos au moins) ; une photo à trois l'empêche ; des passants non",
    coupleDevine(lot())?.aDeux === 16 && coupleDevine(lot({ trois: true })) === null
      && coupleDevine([...lot(), { ...lot()[0], id: "x", visages: [], ia: { ...lot()[0].ia!, plan: "large", sujet: "lieu", personnes: "groupe", personnesNombre: 7 } }])?.aDeux === 16);
  ok("CG-40 : un selfie à deux (lecture « selfie », deux personnes ou deux visages) ; un selfie seul non",
    selfieADeux({ selfie: true, personnes: "2" }, 0) && selfieADeux({ selfie: true, personnes: null }, 2) && !selfieADeux({ selfie: true, personnes: "1", personnesNombre: 1 }, 1) && !selfieADeux({ selfie: false, personnes: "2" }, 2));

  /* le réglage absent : à l'octet */
  const photos = lot({ selfie: true });
  const ficheClient = ficheAvecDossier({}, { occasion: OCCASION, histoire: HISTOIRE });
  const avant = composer(entree(photos, REGLAGES_EDITEUR_AVANT, ficheClient));
  ok("dossier client : réglage absent, à false ou undefined = le magazine, la sélection et les décisions d'avant, à l'octet",
    empreinte(avant) === empreinte(composer(entree(photos, { ...REGLAGES_EDITEUR_AVANT, dossierClient: false }, ficheClient)))
      && empreinte(avant) === empreinte(composer(entree(photos, { ...REGLAGES_EDITEUR_AVANT, dossierClient: undefined }, ficheClient))));
  const cat = new Map(), lect = { floues: [], piles: [], mesurees: 0, zones: {} };
  const ed = (reglages: ReglagesV2, version?: 1) => entreeDepuisEditeur({ catalogue: cat, lecture: lect, lectureIA: null, ecarteesAtelier: new Set(), fiche: f0, titre: "", quand: "", reglages, dossier: { occasion: OCCASION, histoire: HISTOIRE, titre: "Du client" }, ...(version ? { version } : {}) });
  ok("CG-37 : `entreeDepuisEditeur` ne lit le dossier que sous le réglage (éteint, ou en v1 : la fiche est le MÊME objet)",
    ed(REGLAGES_EDITEUR_AVANT).fiche === f0 && ed({ ...REGLAGES_EDITEUR_AVANT, dossierClient: true }, 1).fiche === f0
      && ed({ ...REGLAGES_EDITEUR_AVANT, dossierClient: true }).fiche.occasion === OCCASION && ed({ ...REGLAGES_EDITEUR_AVANT, dossierClient: true }).fiche.titreClient === "Du client");

  /* le réglage allumé : le couple du client */
  const avec = composer(entree(photos, { ...REGLAGES_EDITEUR_AVANT, dossierClient: true }, ficheClient));
  const dit = (re: RegExp, regle: string) => avec.decisions.some((d) => d.regles.includes(regle) && re.test(d.detail));
  ok(`CG-38 : « en amoureux » fixe le profil couple, même quand le thème (road trip) en donnerait un autre (sans le réglage : ${avant.profil})`,
    avec.profil === "couple" && dit(/^couple : vous avez écrit « en amoureux »$/, "CG-38") && dit(/vous avez écrit « Un road trip »/, "CG-37"));
  ok("CG-39 : deux personnes attendues, la phrase le dit", dit(/deux personnes attendues \(vous voyagiez en couple\)/, "CG-39"));
  const derniere = avec.jet.magazine.planches[avec.jet.magazine.planches.length - 1].gauche?.photos.find((a) => a.photoId)?.photoId;
  const pd = photos.find((p) => p.id === derniere);
  ok(`CG-40 : la dernière page les montre tous les deux (${pd?.nom ?? "aucune"}), et la trace cite CG-40`,
    !!pd && (pd.ia?.personnesNombre === 2 || pd.visages.length === 2) && avec.decisions.some((d) => d.ou === "dernière page" && d.regles.includes("CG-40")));
  ok("CG-40 : le selfie à deux est compté comme une photo de vous deux", dit(/1 selfie\(s\) à deux comptés comme des photos de vous deux \(D_0046\.JPG\)/, "CG-40"));
  ok("CG-41 : chaque activité écrite a sa phrase (ce que le client a écrit, combien de photos la montrent)",
    dit(/^randonnée : vous avez écrit « randonnees » ; \d+ photos la montrent/, "CG-41") && dit(/^baignade : vous avez écrit « baignades » ; \d+ photos? la montre/, "CG-41") && dit(/^balade : /, "CG-41"));
  ok(`dossier client : aucune faute dure de plus avec le réglage (${avant.controle.fautes.length} sans, ${avec.controle.fautes.length} avec)`, avec.controle.fautes.length <= avant.controle.fautes.length);

  /* l'atelier prime ; la machine devine */
  const atelier = composer(entree(photos, { ...REGLAGES_EDITEUR_AVANT, dossierClient: true }, { ...ficheClient, profil: "sejour_court" }));
  ok("CG-38 : un profil saisi par l'atelier prime sur les mots du client", atelier.profil === "sejour_court" && !atelier.decisions.some((d) => d.regles.includes("CG-38")));
  const devine = composer(entree(lot(), { ...REGLAGES_EDITEUR_AVANT, dossierClient: true }, {}));
  ok("CG-38 : sans mots du client, la machine devine le couple et le dit", devine.profil === "couple" && devine.decisions.some((d) => d.regles.includes("CG-38") && /^couple : deviné/.test(d.detail)));
  const pasCouple = composer(entree(lot({ trois: true }), { ...REGLAGES_EDITEUR_AVANT, dossierClient: true }, {}));
  ok("CG-38 : une photo à trois, et la machine ne devine rien", pasCouple.profil !== "couple" && !pasCouple.decisions.some((d) => d.regles.includes("CG-38")));
}

if (process.argv[1]?.endsWith("verif-mep-dossier-client.ts")) {
  let ko = 0;
  void verifierMepDossierClient((n, c) => { if (!c) ko++; console.log(`  ${c ? "ok" : "KO"}  ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
