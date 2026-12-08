/**
 * LE MAGAZINE DE A À Z (03/12/2026) : Madère recomposé EN ENTIER, couvertures comprises, avec toutes les clés du compositeur allumées
 * (recadrage v2.1, `place`, `geometrie`, `dossierClient`, la revue du DA, `niveauGraphique: 2`, le goût et les accords du banc A/B), et
 * pour chaque double le POURQUOI : gabarit et niveau, chaque photo et son rôle, le fond, chaque texte, les règles qui ont joué.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/magazine-a-z.ts [<dossier de sortie>] [--sans-images] [--largeur 1600]
 *
 * Sortie par défaut : `design-explorations/magazine-a-z-2026-12-03/` (HORS GIT : ce sont des photos de clients, jamais ailleurs) :
 * `00-couverture-active.jpg`, `01-couverture-proposee-….jpg`, `NN-page-1.jpg` … `NN-double-K.jpg` … `NN-derniere-page.jpg`,
 * `MAGAZINE.jpg` (planche contact, 4 par ligne), `POURQUOI.md`, `MANQUES.md`, `magazine.json` (le magazine et la trace).
 * Lit les bancs hors git (`banc-accords-mesures.ts`) ; ni base, ni réseau, AUCUN appel d'IA (les lectures déjà payées seulement).
 * Ce que le client a écrit dans /composer pour ce voyage (occasion, histoire) est recopié ici tel que Mathias l'a donné le 03/12 : le
 * dossier n'est pas lu en base. Son TITRE (« Voyage Madère 2026 ») est celui du projet du banc, confirmé par l'aperçu de Mathias (v2, 03/12).
 * v2 (03/12) : + `couvertures`, `titresVrais`, `budgetCouleur`, `typoProfil` (C29, CG-42 à CG-59), sortie dans `…/v2/`, et
 * `COUVERTURES.jpg` : les couvertures de la machine au-dessus des trois de Mathias.
 * 04/12 : `--couvertures-variees` ajoute les clés du lot « couvertures » (CG-125 à CG-129) aux réglages joués.
 * 07/12 : `--titre-se-deplace` ajoute `titreSeDeplace` et `titreHorsDuDetail` (CG-145, T-221, le titre cherche sa place sur la photo).
 * 06/12 : `--titre-hors-du-detail` ajoute `titreHorsDuDetail` (CG-144, le titre de couverture hors du détail qui se détache).
 * 06/12 : `--lieu-gps-vue` ajoute `lieuGpsEtVue` (CG-140 à CG-143) ; `--lieux-lus <fichier.json>` pose les lieux connus proches et le lieu vu
 * d'une relecture (hors git).
 */

import fs from "node:fs";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { composerAvecTrame, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { REGLAGES_COUVERTURES_VARIEES, REGLAGES_EDITEUR, REGLAGES_LIEU_GPS_VUE, REGLAGES_PANNEAU_EN_TITRE, REGLAGES_TITRES_EN_CONTEXTE, REGLAGES_MOTEUR_A_Z, REGLAGES_TITRE_HORS_DU_DETAIL, REGLAGES_TITRE_SE_DEPLACE, REGLAGES_MOTEUR_REFAIT, type LieuVuCompo, type PhotoCompo, type TexteLieuCompo } from "@/lib/mise-en-page/compositeur/types";
import { ficheAvecDossier, lireDossierClient } from "@/lib/mise-en-page/compositeur/dossierClient";
import type { PlancheTrame, PhotoPlanche, TexteTrame } from "@/lib/mise-en-page/compositeur/pose";
import { avecLieuxParDefaut, pagesDe } from "@/lib/mise-en-page/editeur";
import { planPdf, planPdfCouverture, type PagePdf } from "@/lib/mise-en-page/pdf";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import { paireParId } from "@/lib/mise-en-page/style";
import type { Couverture } from "@/lib/mise-en-page/couverture";
import { dosDeLaCouverture } from "@/app/admin/atelier/mise-en-page/[id]/dosCouverture";
import { BANCS_REJOUABLES, BASE_BANC_AB, mesurer } from "./banc-accords-mesures";
import { completerChaleur, completerNetteteSujet, entreeDuBanc, luminancesDuBanc, ouvrirBanc } from "./compositeur-banc";
import { gabaritVu, mesuresPlanche } from "./banc-ab-mesures";
import { magazineDUnePlanche, rendrePageJpeg, rendrePlancheJpeg } from "./banc-ab-rendu";
import { Poseur, type VarianteDePlanche } from "@/lib/mise-en-page/compositeur/pose";
import type { Planche } from "@/lib/mise-en-page/magazine";

/** v3 (03/12 soir) : `--v3` allume aussi `couverturesV3`, `rythme`, `gestesForts` (CG-60 à CG-70) et écrit dans `…/v3/`. */
const V3 = process.argv.includes("--v3");
/** 03/12 nuit (refonte lot C) : `--banc martinique` compose un AUTRE banc rejouable, SANS dossier client (la fiche du banc, « la machine
 *  propose ») et sans les couvertures de Mathias. Sans l'option : Madère, comme avant. */
const BANC = (() => { const i = process.argv.indexOf("--banc"); return i > 0 ? process.argv[i + 1] ?? "madere" : "madere"; })();
const MADERE = BANC === "madere";
const NOM_BANC = MADERE ? "Madère" : BANC.charAt(0).toUpperCase() + BANC.slice(1);
const SORTIE_DEFAUT = `/Users/mathiasdurand/bellajour-prelaunch/design-explorations/magazine-a-z-2026-12-03/${V3 ? "v3" : "v2"}${MADERE ? "" : `-${BANC}`}`;
/** Les trois couvertures faites à la main par Mathias pour ce voyage (02/12), posées sous celles de la machine dans `COUVERTURES.jpg`. */
const COUVERTURES_MATHIAS = "/Users/mathiasdurand/bellajour-prelaunch/design-explorations/regles-2026-12-02/apercu-madere";
/** Ce que le client a écrit (03/12, donné par Mathias) : occasion (les cases cochées) et histoire. */
export const DOSSIER_MADERE = {
  occasion: "Un road trip · Un voyage · Un été · Voyage en amoureux",
  histoire: "Voyage à Madère. 10 jours en amoureux. Randonnées, balades, paysages, baignades.",
  titre: "Voyage Madère 2026",
};
const ENTAMES = new Set(["zone importante coupée", "sujet entamé par le recadrage", "zone importante entamée", "recadrage sans sujet connu", "personne en pied coupée"]);

const option = (nom: string): string | null => { const i = process.argv.indexOf(nom); return i > 0 ? process.argv[i + 1] ?? null : null; };

/** TOUTES les clés qui existent, allumées. Depuis le 04/12, la définition vit dans `src/` (`REGLAGES_MOTEUR_A_Z`, compositeur/types.ts). */
export const REGLAGES_A_Z: ReglagesV2 = REGLAGES_MOTEUR_A_Z;
/** v3 et refonte, lots A à D (CG-60 à CG-115) : `REGLAGES_MOTEUR_REFAIT`, la MÊME constante que l'éditeur (`REGLAGES_EDITEUR`, allumé
 *  dans l'éditeur le 04/12/2026, oui de Mathias). */
export const REGLAGES_A_Z_V3: ReglagesV2 = REGLAGES_MOTEUR_REFAIT;
/** `--editeur` (03/12, document « le processus de Madère ») : les réglages de l'éditeur EN LIGNE (`REGLAGES_EDITEUR`, depuis le 04/12 le
 *  moteur refait) ET ses données : le dossier du client passe par `entreeDepuisEditeur` (sous `dossierClient`), la netteté du sujet n'est
 *  que celle de l'éditeur (visage ou zone), aucune mesure sur la vignette. Sans l'option, rien ne change. */
const EDITEUR = process.argv.includes("--editeur");
/** `--avec-v7` (04/12, avec `--editeur`) : garde la lecture v7 du banc, comme un projet dont la lecture aurait été faite avec la consigne
 *  « v3-garder ». Sans l'option, l'éditeur tel qu'il lit aujourd'hui (lecture v6 au plus). */
const AVEC_V7 = process.argv.includes("--avec-v7");
/** Les champs de la lecture v7 (`IAPhoto`, compositeur/types.ts), absents d'une lecture faite par la route de production. */
const CHAMPS_V7 = ["typeEndroit", "memeEndroitQue", "garder", "defauts", "recadragePropose", "roleNarratif", "personnesVoyage", "deDos", "taillePersonne", "lumiere", "flore", "activite"] as const;
/** `--couvertures-variees` (04/12, lot « couvertures », CG-125 à CG-129) : ajoute aux réglages joués (l'éditeur avec `--editeur`, sinon la
 *  v3) les quatre clés du lot (`REGLAGES_COUVERTURES_VARIEES`), JAMAIS allumées dans l'éditeur tant que Mathias n'a pas vu les planches. */
const VARIEES = process.argv.includes("--couvertures-variees");
const CLES_VARIEES: Partial<ReglagesV2> = { couverturesVariees: true, policeTitreTient: true, uneFamilleEnsemble: true, unePoliceDeChapitre: true };
const REGLAGES_BASE = EDITEUR ? REGLAGES_EDITEUR : V3 ? REGLAGES_A_Z_V3 : REGLAGES_A_Z;
const REGLAGES_AVANT_LIEU: ReglagesV2 = VARIEES ? (REGLAGES_BASE === REGLAGES_MOTEUR_REFAIT ? REGLAGES_COUVERTURES_VARIEES : { ...REGLAGES_BASE, ...CLES_VARIEES }) : REGLAGES_BASE;
/** `--lieu-gps-vue` (06/12, CG-140 à CG-143) : ajoute `lieuGpsEtVue` aux réglages joués (avec `--editeur` : `REGLAGES_LIEU_GPS_VUE`),
 *  JAMAIS allumé dans l'éditeur tant que Mathias n'a pas vu l'exemple. `--lieux-lus <fichier.json>` (hors git) pose sur les photos du banc
 *  ce qu'une relecture a rapporté : `{ photos: { "<id ou nom de fichier>": { lieuxProches?: string[], lieuVu?: …|null, textesLieu?: […] } } }`.
 *  Sans les options, la sortie est identique. */
const LIEU_GPS_VUE = process.argv.includes("--lieu-gps-vue");
const REGLAGES_AVANT_DETAIL: ReglagesV2 = !LIEU_GPS_VUE ? REGLAGES_AVANT_LIEU : REGLAGES_AVANT_LIEU === REGLAGES_EDITEUR ? REGLAGES_LIEU_GPS_VUE : { ...REGLAGES_AVANT_LIEU, lieuGpsEtVue: true };
/** `--titre-hors-du-detail` (06/12, CG-144) : ajoute `titreHorsDuDetail` aux réglages joués (avec `--editeur` seul :
 *  `REGLAGES_TITRE_HORS_DU_DETAIL`). JAMAIS allumé dans l'éditeur tant que Mathias n'a pas vu la planche. */
const TITRE_HORS_DU_DETAIL = process.argv.includes("--titre-hors-du-detail");
/** `--titre-se-deplace` (07/12, CG-145, T-221) : ajoute `titreSeDeplace` ET `titreHorsDuDetail` (avec `--editeur` seul : `REGLAGES_TITRE_SE_DEPLACE`). */
const TITRE_SE_DEPLACE = process.argv.includes("--titre-se-deplace");
const REGLAGES_AVANT_PLACE: ReglagesV2 = !TITRE_HORS_DU_DETAIL && !TITRE_SE_DEPLACE ? REGLAGES_AVANT_DETAIL : REGLAGES_AVANT_DETAIL === REGLAGES_EDITEUR ? REGLAGES_TITRE_HORS_DU_DETAIL : { ...REGLAGES_AVANT_DETAIL, titreHorsDuDetail: true };
const REGLAGES_AVANT_PANNEAU: ReglagesV2 = !TITRE_SE_DEPLACE ? REGLAGES_AVANT_PLACE : REGLAGES_AVANT_PLACE === REGLAGES_TITRE_HORS_DU_DETAIL ? REGLAGES_TITRE_SE_DEPLACE : { ...REGLAGES_AVANT_PLACE, titreSeDeplace: true };
/** `--panneau-en-titre` (08/12, CG-146) : avec `--lieu-gps-vue`, ajoute `panneauEnTitre` (avec `--editeur` : `REGLAGES_PANNEAU_EN_TITRE`).
 *  La surcouche `--lieux-lus` peut porter `ruesProches` (les rues au point GPS). JAMAIS dans l'éditeur avant le oui de Mathias sur un rendu. */
const PANNEAU_EN_TITRE = LIEU_GPS_VUE && process.argv.includes("--panneau-en-titre");
const REGLAGES_AVANT_CONTEXTE: ReglagesV2 = !PANNEAU_EN_TITRE ? REGLAGES_AVANT_PANNEAU : REGLAGES_AVANT_PANNEAU === REGLAGES_LIEU_GPS_VUE ? REGLAGES_PANNEAU_EN_TITRE : { ...REGLAGES_AVANT_PANNEAU, panneauEnTitre: true };
/** `--titres-en-contexte` (08/12, CG-147 à CG-150) : avec `--lieu-gps-vue`, ajoute `titresEnContexte` (et `panneauEnTitre`).
 *  JAMAIS dans l'éditeur avant le oui de Mathias sur un rendu. */
const TITRES_EN_CONTEXTE = LIEU_GPS_VUE && process.argv.includes("--titres-en-contexte");
const REGLAGES: ReglagesV2 = !TITRES_EN_CONTEXTE ? REGLAGES_AVANT_CONTEXTE : REGLAGES_AVANT_CONTEXTE === REGLAGES_LIEU_GPS_VUE || REGLAGES_AVANT_CONTEXTE === REGLAGES_PANNEAU_EN_TITRE ? REGLAGES_TITRES_EN_CONTEXTE : { ...REGLAGES_AVANT_CONTEXTE, panneauEnTitre: true, titresEnContexte: true };
const LIEUX_LUS = option("--lieux-lus");

/** `--lieux-lus` : la surcouche d'une relecture, posée photo par photo (l'id « 031 » ou le nom de fichier « IMG_1593.jpeg »). */
export type SurcoucheLieux = { photos: Record<string, { lieuxProches?: string[]; ruesProches?: string[]; lieuVu?: LieuVuCompo | null; textesLieu?: TexteLieuCompo[] }> };
export function poserSurcouche(photos: readonly PhotoCompo[], s: SurcoucheLieux): number {
  let n = 0;
  for (const p of photos) {
    const x = s.photos[p.id] ?? s.photos[p.nom];
    if (!x) continue;
    n++;
    if (x.lieuxProches) p.lieuxProches = [...x.lieuxProches];
    if (x.ruesProches) p.ruesProches = [...x.ruesProches];
    if (p.ia && x.lieuVu !== undefined) p.ia.lieuVu = x.lieuVu;
    if (p.ia && x.textesLieu) p.ia.textesLieu = x.textesLieu.map((t) => ({ ...t }));
  }
  return n;
}
/** `--candidats` (03/12, document « le processus de Madère ») : pour chaque double, les AUTRES formes que la pose aurait pu prendre avec
 *  les mêmes photos (`Poseur.variantesDePlanche`, les candidats mêmes de la pose, sur un Poseur neuf : sans le contexte des doubles
 *  voisines), rendues dans `candidats/` avec `candidats.json` (niveau, règle qui écarte, fautes dures, note du premier tour). Sans l'option,
 *  la sortie est identique : rien n'est calculé ni écrit. */
const CANDIDATS = process.argv.includes("--candidats");

const nomPlanche = (i: number, n: number) => (i === 0 ? "page 1" : i === n - 1 ? "dernière page" : `double ${i}`);
const fichierPlanche = (i: number, n: number) => (i === 0 ? "page-1" : i === n - 1 ? "derniere-page" : `double-${String(i).padStart(2, "0")}`);

/** Les photos de la trame d'une planche, avec leur rôle. */
function photosTrame(t: PlancheTrame | undefined): (PhotoPlanche & { cote: string })[] {
  if (!t) return [];
  return [...(t.photos ?? []).map((p) => ({ ...p, cote: "double" })), ...(t.gauche?.photos ?? []).map((p) => ({ ...p, cote: "gauche" })), ...(t.droite?.photos ?? []).map((p) => ({ ...p, cote: "droite" }))];
}
function textesTrame(t: PlancheTrame | undefined): TexteTrame[] {
  if (!t) return [];
  return [...(t.textes ?? []), ...(t.gauche?.textes ?? []), ...(t.droite?.textes ?? [])];
}

const ROLE_MOT: Record<string, string> = { heros: "héros", satellite: "satellite", pleine: "pleine page", double: "photo à cheval sur le pli", detail: "détail", vue_ensemble: "vue d'ensemble" };
const mm = (x: number) => Math.round(x);
const police = (id: string) => id;

/** Le banc de Madère est-il sur cette machine (hors git) ? Le harnais saute son test sinon. */
export const bancMadereLa = (): boolean => fs.existsSync(path.resolve(BASE_BANC_AB, BANCS_REJOUABLES.find((x) => x.nom === "madere")!.banc));

/** Un banc rejouable est-il sur cette machine (hors git) ? */
export const bancLa = (nom: string): boolean => { const cb = BANCS_REJOUABLES.find((x) => x.nom === nom); return !!cb && fs.existsSync(path.resolve(BASE_BANC_AB, cb.banc, "sorties", cb.projet)); };

/** Madère composé avec ces réglages, comme `main` (lot B : partagé avec le harnais, qui y contrôle « aucune page sans photo et sans texte »). */
export async function composerMadere(reglages: ReglagesV2, editeur = false) {
  return composerBanc("madere", reglages, editeur);
}
/** Un banc rejouable composé avec ces réglages. Le dossier client n'existe que pour Madère : tout autre banc garde la fiche du banc.
 *  La netteté du sujet (CG-94) n'est mesurée que sous `notesJustes` ou `coupesSures` : sans eux, les entrées sont celles d'avant. */
export async function composerBanc(nom: string, reglages: ReglagesV2, editeur = false, surcouche: SurcoucheLieux | null = null) {
  const cb = BANCS_REJOUABLES.find((x) => x.nom === nom);
  if (!cb) throw new Error(`banc inconnu : ${nom} (connus : ${BANCS_REJOUABLES.map((x) => x.nom).join(", ")})`);
  const b = ouvrirBanc(path.resolve(BASE_BANC_AB, cb.banc), cb.projet);
  const e0 = entreeDuBanc(b);
  await completerChaleur(b, e0.photos);
  /* --editeur (04/12) : la netteté du sujet n'est que celle de l'éditeur (visage ou zone, `Mesure.netteteSujet`) : aucune mesure sur la
     vignette ; et la lecture v7 « v3-garder », que la route de production ne demande pas encore, est retirée (sauf `--avec-v7`) */
  if (editeur) {
    for (const p of e0.photos) if (p.netteteSujetSource !== "le visage ou la zone de l'éditeur") { delete p.netteteSujetMesuree; delete p.netteteSujetSource; }
    if (!AVEC_V7) for (const p of e0.photos) if (p.ia) for (const k of CHAMPS_V7) delete p.ia[k];
  } else if (reglages.notesJustes || reglages.coupesSures) await completerNetteteSujet(b, e0.photos);
  else for (const p of e0.photos) { delete p.netteteSujetMesuree; delete p.netteteSujetSource; }
  if (surcouche) poserSurcouche(e0.photos, surcouche);
  const lum = await luminancesDuBanc(b, e0.photos.map((p) => p.id));
  /* --editeur : depuis le 04/12, l'éditeur lit le dossier du projet sous `dossierClient` (`entreeDepuisEditeur`), comme ici ; un banc sans
     dossier garde sa fiche */
  const base = { ...b.ficheDeBase, taille: "machine" as const };
  const fiche = nom !== "madere" ? base : editeur ? (reglages.dossierClient ? ficheAvecDossier(base, DOSSIER_MADERE) : base) : ficheAvecDossier(base, DOSSIER_MADERE);
  const { resultat: r, trame } = composerAvecTrame({ ...e0, luminances: lum, couverture: null, fiche, v2: reglages, corrections: null });
  return { b, e0, r, trame, lum, fiche };
}

async function main(): Promise<void> {
  const dossier = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : SORTIE_DEFAUT;
  /* une sortie propre : les images d'un passage précédent (numérotées autrement) ne restent pas mêlées à celles-ci */
  if (fs.existsSync(dossier)) for (const f of fs.readdirSync(dossier)) if (/^\d\d-.*\.jpg$/.test(f)) fs.rmSync(path.join(dossier, f));
  if (!path.resolve(dossier).includes(`${path.sep}design-explorations${path.sep}`)) throw new Error("sortie refusée : les photos de clients ne s'écrivent que sous design-explorations/ (hors git)");
  fs.mkdirSync(dossier, { recursive: true });
  const images = !process.argv.includes("--sans-images");
  const largeur = Number(option("--largeur") ?? 1600);

  const t0 = Date.now();
  const surcouche = LIEUX_LUS ? (JSON.parse(fs.readFileSync(LIEUX_LUS, "utf8")) as SurcoucheLieux) : null;
  const { b, e0, r, trame, lum, fiche } = await composerBanc(BANC, REGLAGES, EDITEUR, surcouche);
  console.log(`composé en ${((Date.now() - t0) / 1000).toFixed(1)} s : ${r.pages} pages, profil ${r.profil}, ${r.controle.fautes.length} faute(s) dure(s)`);

  const m = r.jet.magazine;
  const mag = avecLieuxParDefaut(m, new Map());
  const plan = planPdf(mag);
  const n = m.planches.length;
  const style = m.style ?? null;
  const nomDe = (id: string) => e0.photos.find((p) => p.id === id)?.nom ?? id;
  const sources = { v1024: b.v1024, fichierDe: b.fichierDe };
  const sel = new Map(r.selection.photos.map((p) => [p.id, p]));
  const manques: string[] = [];
  const policesVues = new Map<string, number>();
  const corpsVus = new Set<string>();
  const fichiers: { fichier: string; titre: string }[] = [];

  /* ── les couvertures ── */
  const dosInfo = dosDeLaCouverture(null, null, { pagesMagazine: pagesDe(m) });
  const couvertures: { c: Couverture; place: string; prop: NonNullable<ResultatCompo["propositionsCouverture"]>[number] | undefined }[] = [];
  if (m.couverture) couvertures.push({ c: m.couverture, place: "active", prop: r.propositionsCouverture?.find((p) => p.place === "active") });
  (m.couverturesProposees ?? []).forEach((c, k) => couvertures.push({ c, place: `proposee-${k + 1}`, prop: r.propositionsCouverture?.filter((p) => p.place === "proposee")[k] }));
  const sectionsCouv: string[] = [];
  for (const [k, { c, place, prop }] of couvertures.entries()) {
    const titre = place === "active" ? "Couverture active" : `Couverture proposée ${place.split("-")[1]}`;
    const f = `${String(k).padStart(2, "0")}-couverture-${place}.jpg`;
    const lignes = [`### ${titre} (${f})`, ""];
    lignes.push(`- Gabarit : ${c.templateId}${prop?.gabarit && prop.gabarit !== c.templateId ? ` (la trame voulait ${prop.gabarit})` : ""}.`);
    lignes.push(`- Pourquoi : ${prop?.raison ?? "aucune raison rendue par le compositeur pour cette couverture."}${prop?.type ? ` Type « ${prop.type} ».` : ""}`);
    const ids = c.photos.map((a) => a.photoId).filter((x): x is string => !!x);
    for (const id of ids) {
      const face = prop?.premiere.includes(id) ? "1re de couverture" : prop?.quatrieme.includes(id) ? "4e de couverture" : "couverture";
      lignes.push(`- ${nomDe(id)} : ${face}. ${sel.get(id)?.raison ?? ""}`.trim());
    }
    for (const t of c.textes) lignes.push(t.contenu.trim() ? `- Texte « ${t.contenu.trim()} »${t.taille ? ` (${t.taille} pt au gabarit)` : ""}.` : "- Un cadre de texte vide (non imprimé).");
    if (dosInfo.dos === null) { lignes.push(`- Non rendue : dos inconnu (${dosInfo.manque}).`); manques.push(`${titre} : non rendue, le dos est inconnu (${dosInfo.manque}).`); }
    else {
      const page = planPdfCouverture(c, dosInfo.dos, style);
      for (const o of page.objets) if (o.type === "texte" && o.contenu.trim()) { const pol = o.style?.police ?? "Helvetica (sans style)"; policesVues.set(pol, (policesVues.get(pol) ?? 0) + 1); lignes.push(`  - police ${police(pol)}, ${o.style ? `${o.style.corps.toFixed(1)} pt` : `${o.taille} pt`} pour « ${o.contenu.trim().slice(0, 40)} »`); }
      if (images) await rendrePageJpeg(page, sources, largeur, path.join(dossier, f));
      fichiers.push({ fichier: f, titre });
    }
    sectionsCouv.push(lignes.join("\n"));
  }
  if (!couvertures.length) manques.push("Aucune couverture dans le magazine proposé.");
  if (dosInfo.finitionParDefaut && dosInfo.dos !== null) manques.push(`Le dos des couvertures (${dosInfo.dos} mm) est calculé sur les ${dosInfo.pages} pages COMPOSÉES et la finition par défaut documentée (brillant) : ni pages payées ni finition du dossier connues ici.`);

  /* ── les planches ── */
  let pagesBlanches = 0, pagesColorees = 0, pagesPleines = 0, pagesTotal = 0, sansTexte = 0, sansRaisonFond = 0, sansRaisonGabarit = 0;
  const fondsHex = new Map<string, number>();
  const sections: string[] = [];
  for (let i = 0; i < n; i++) {
    const pl = m.planches[i];
    const t = trame.planches[i];
    const titre = nomPlanche(i, n);
    const f = `${String(couvertures.length + i).padStart(2, "0")}-${fichierPlanche(i, n)}.jpg`;
    const page: PagePdf = plan[i];
    const L: string[] = [`### ${titre[0].toUpperCase()}${titre.slice(1)} (${f})`, ""];
    /* gabarit */
    const g = (r.gabarits ?? []).filter((x) => x.planche === i);
    const niveauVu = etiquettesDe(gabaritVu(pl)).niveau;
    const disps = [["double", pl.double], ["gauche", pl.gauche], ["droite", pl.droite]].filter(([, d]) => !!d) as ["double" | "gauche" | "droite", NonNullable<typeof pl.double>][];
    for (const [cote, d] of disps) {
      const gg = g.find((x) => x.cote === cote);
      L.push(`- Gabarit ${cote === "double" ? "de la double" : `page ${cote}`} : ${d.templateId}${gg?.niveau ? `, niveau ${gg.niveau}` : ""}. ${gg ? gg.raison : "Aucune raison de gabarit rendue (page 1, dernière page ou gabarit imposé par la trame)."}`);
      if (!gg) sansRaisonGabarit++;
      for (const e of gg?.ecartes ?? []) L.push(`  - écarté ${e.id} : ${e.raison}`);
    }
    L.push(`- Niveau graphique VU (cadres remplis) : ${niveauVu}.`);
    /* l'idée de la planche */
    const pd = (r.doubles ?? []).find((d) => t && d.planche === t.n);
    if (t?.idee || t?.raison) L.push(`- L'idée : ${t.idee ?? ""}${t.raison ? ` (${t.raison})` : ""}.`);
    if (pd) L.push(`- Pourquoi ${pd.photos} photo${pd.photos > 1 ? "s" : ""} ici : ${pd.phrase}.`);
    /* photos */
    const roles = new Map(photosTrame(t).map((p) => [p.id, p]));
    const posees = disps.flatMap(([cote, d]) => d.photos.filter((a) => a.photoId).map((a) => ({ id: a.photoId!, cote, a })));
    for (const { id, cote, a } of posees) {
      const rp = roles.get(id), s = sel.get(id);
      const role = rp ? ROLE_MOT[String(rp.role)] ?? String(rp.role) : "posée par l'atelier ou une règle tardive (pas dans la trame)";
      const z = a.recadrage.zoom > 1.001 ? `, resserrée ×${a.recadrage.zoom.toFixed(2)}` : "";
      L.push(`- ${nomDe(id)} (${cote}) : ${role}${rp?.poids ? `, poids ${rp.poids}` : ""}${z}. ${s?.raison ?? ""}${s?.detail ? ` (${s.detail})` : ""}`.trim());
    }
    if (!posees.length) L.push("- Aucune photo.");
    /* fond */
    const fonds = page.objets.filter((o): o is Extract<typeof o, { type: "fond" }> => o.type === "fond");
    const fa = (r.accords?.fonds ?? []).filter((x) => x.planche === i || (t && x.planche === t.n));
    const mp = i > 0 && i < n - 1 ? mesuresPlanche(m, i) : null;
    if (fonds.length) {
      for (const fo of fonds) { fondsHex.set(fo.couleur, (fondsHex.get(fo.couleur) ?? 0) + 1); }
      L.push(`- Fond : ${fonds.map((fo) => `${fo.couleur} (${String(fo.teinte)})`).join(", ")}. ${fa.length ? fa.map((x) => `${x.cote ?? "double"} ${x.sorte} : ${x.raison}`).join(" ; ") : pd?.couleur ? `La trame : ${pd.couleur}.` : "Aucune raison rendue pour ce fond."}`);
      if (!fa.length && !pd?.couleur) sansRaisonFond++;
    } else L.push(`- Fond : papier blanc${fa.length ? `. ${fa.map((x) => `${x.cote ?? "double"} ${x.sorte} : ${x.raison}`).join(" ; ")}` : ". Aucune règle n'a demandé de couleur ici."}`);
    if (mp) for (const p of mp.pages) { pagesTotal++; if (p.coloree) pagesColorees++; else if (p.occupee >= 0.9) pagesPleines++; else pagesBlanches++; }
    else { pagesTotal++; const occ = page.objets.some((o) => o.type === "fond"); if (occ) pagesColorees++; else pagesBlanches++; }
    /* textes */
    const textes = page.objets.filter((o): o is Extract<typeof o, { type: "texte" }> => o.type === "texte" && !!o.contenu.trim());
    const tt = textesTrame(t);
    if (textes.length) for (const o of textes) {
      const pol = o.style?.police ?? "Helvetica (sans style)";
      policesVues.set(pol, (policesVues.get(pol) ?? 0) + 1);
      const corps = o.style ? o.style.corps : o.taille;
      corpsVus.add(`${pol} ${Math.round(corps)}`);
      const src = tt.find((x) => x.contenu.trim() === o.contenu.trim());
      L.push(`- Texte « ${o.contenu.trim().slice(0, 80)} » : ${o.cadre.role}, ${police(pol)} ${o.style ? `graisse ${o.style.graisse}, ` : ""}${corps.toFixed(1)} pt, cadre ${mm(o.cadre.l)} × ${mm(o.cadre.h)} mm. ${src?.raison ?? (src?.source ? `source : ${src.source}` : "Aucune raison rendue pour ce texte (texte par défaut du gabarit : lieu ou fait).")}`);
    }
    else {
      sansTexte++;
      const vides = disps.reduce((s, [, d]) => s + d.textes.filter((x) => !x.contenu.trim()).length, 0);
      L.push(`- Pas de texte : ${vides ? `${vides} cadre(s) de texte du gabarit restés vides (jamais imprimés, D2) : la trame n'avait rien de vrai à y dire` : "le gabarit n'a pas de cadre de texte et la trame n'en a pas demandé"}.`);
    }
    /* règles */
    const regles = new Set<string>([...(pd?.regles ?? []), ...(t?.regles ?? [])]);
    const dec = r.decisions.filter((d) => d.quoi === `planche ${t?.n ?? i}` || (i === 0 && d.ou === "page 1") || (i === n - 1 && d.ou === "dernière page"));
    for (const d of dec) { for (const x of d.regles) regles.add(x); L.push(`- Décision : ${d.detail} (${d.regles.join(", ")}).`); }
    const fautes = r.controle.fautes.filter((x) => x.ou === `double ${i}` || x.ou === titre);
    for (const x of fautes) L.push(`- FAUTE DURE : ${x.faute}, ${x.detail} (${x.regle}).`);
    const signaux = r.controle.signaux.filter((x) => x.ou === `double ${i}` || x.ou === titre);
    for (const x of signaux) L.push(`- Signal : ${x.faute}, ${x.detail} (${x.regle}).`);
    L.push(`- Règles qui ont joué : ${[...regles].join(", ") || "aucune citée"}.`);
    sections.push(L.join("\n"));
    if (images) await rendrePageJpeg(page, sources, largeur, path.join(dossier, f));
    fichiers.push({ fichier: f, titre });
    process.stdout.write(".");
  }
  console.log("");

  /* ── --candidats : les autres formes possibles de chaque double ── */
  if (CANDIDATS) {
    const poseur = new Poseur(trame, lum, e0.quand);
    const dosC = path.join(dossier, "candidats");
    fs.mkdirSync(dosC, { recursive: true });
    for (const f of fs.readdirSync(dosC)) if (/\.jpg$/.test(f)) fs.rmSync(path.join(dosC, f));
    const idsPl = (pl: Planche) => [pl.double, pl.gauche, pl.droite].map((d) => d?.templateId).filter((x): x is string => !!x).sort().join("+");
    const plDe = (v: VarianteDePlanche, id: string): Planche => (v.pagesPosees ? { id, mode: "pages", double: null, gauche: v.pagesPosees.gauche, droite: v.pagesPosees.droite } : { id, mode: "double", double: v.disposition, gauche: null, droite: null });
    const sortie: Record<string, unknown>[] = [];
    for (let i = 1; i < n - 1; i++) {
      const t = trame.planches[i];
      if (!t) continue;
      const vs = poseur.variantesDePlanche(t.n, { max: 40, parFamille: 1 }) ?? [];
      const retenu = idsPl(m.planches[i]);
      const lignes = vs.map((v, rang) => {
        const pl = plDe(v, `cand-${i}-${rang}`);
        return { v, pl, rang: rang + 1, estRetenu: idsPl(pl) === retenu, admis: !v.exclu && !v.fautesDures.length };
      });
      /* à montrer : les deux meilleures formes admises qui ne sont pas la retenue, puis la meilleure écartée (règle ou faute dure) */
      /* une forme et son miroir (ou ses deux pages inversées) se voient pareil : une seule des deux */
      const base = (x: (typeof lignes)[number]) => (x.v.pages ? [...x.v.pages] : [x.v.gabarit]).map((g) => g.replace("@R1.m", "")).sort().join("+");
      const vus = new Set([retenu.split("+").map((g) => g.replace("@R1.m", "")).sort().join("+")]);
      const uniques = lignes.filter((x) => { const b2 = base(x); if (vus.has(b2)) return false; vus.add(b2); return true; });
      const montrer = [...uniques.filter((x) => x.admis).slice(0, 2), ...uniques.filter((x) => !x.admis).slice(0, 1)];
      const rendus: Record<string, unknown>[] = [];
      for (const [k, x] of montrer.entries()) {
        const f = `${fichierPlanche(i, n)}-c${k + 1}.jpg`;
        if (images) await rendrePlancheJpeg(magazineDUnePlanche(m, x.pl), 1, sources, Number(option("--largeur-candidats") ?? 900), path.join(dosC, f));
        rendus.push({ image: f, gabarit: x.v.gabarit, pages: x.v.pages ?? null, nom: x.v.nom, niveau: x.v.niveau, raisonsNiveau: x.v.raisonsNiveau, rang: x.rang, exclu: x.v.exclu, fautesDures: x.v.fautesDures, s1: x.v.s1, score: x.v.score, raisons: x.v.raisons, admis: x.admis });
      }
      sortie.push({
        planche: i, n: t.n, idee: t.idee ?? null, retenu, retenuParmiLesVariantes: lignes.find((x) => x.estRetenu)?.rang ?? null,
        variantes: vs.length, admises: lignes.filter((x) => x.admis).length, ecarteesParRegle: lignes.filter((x) => !!x.v.exclu).length,
        fautives: lignes.filter((x) => !x.v.exclu && x.v.fautesDures.length).length, montrees: rendus,
      });
      process.stdout.write("c");
    }
    console.log("");
    fs.writeFileSync(path.join(dossier, "candidats.json"), JSON.stringify(sortie, null, 1));
  }

  /* ── le bilan ── */
  const mz = mesurer(r, trame);
  const entames = [...r.controle.fautes, ...r.controle.signaux].filter((f) => ENTAMES.has(f.faute));
  const lu = lireDossierClient(fiche);
  const paire = style ? paireParId(style.paire) : null;
  const codesCouleur = new Map<string, number>();
  for (const d of r.decisions) if (/^[FB]-[A-Z]+$/.test(d.ou)) codesCouleur.set(d.ou, (codesCouleur.get(d.ou) ?? 0) + 1);
  const titresVrais = r.decisions.filter((d) => d.ou === "titre vrai" && !/^aucun lieu sûr/.test(d.detail) && !/refusé : le nom annonce|titre déjà un chapitre/.test(d.detail)).map((d) => (/^« ([^»]+) »/.exec(d.detail)?.[1] ?? "?").trim());
  const titresRefuses = r.decisions.filter((d) => /refusé : le nom annonce/.test(d.detail)).map((d) => /^« ([^»]+) »/.exec(d.detail)?.[1] ?? d.detail.slice(0, 40));
  const clientDit = r.decisions.filter((d) => d.regles.some((x) => /^CG-(3[7-9]|4[01])$/.test(x)));
  const bilan = [
    `# ${NOM_BANC} de A à Z : pourquoi chaque chose`, "",
    `Composé le 03/12/2026 par \`scripts/magazine-a-z.ts\` sur les lectures déjà payées du banc (aucun appel d'IA). Réglages : \`${JSON.stringify(REGLAGES)}\`.`, "",
    "## Bilan", "",
    `- ${n - 2} doubles intérieures, page 1 et dernière page, ${couvertures.length} couverture(s) (${r.pages} pages), profil **${r.profil}**${r.sobre ? ", sobre" : ""}.`,
    `- Pages intérieures et pages seules (${pagesTotal}) : ${pagesBlanches} sur fond blanc non pleines (${Math.round((100 * pagesBlanches) / pagesTotal)} %), ${pagesColorees} à fond coloré (${Math.round((100 * pagesColorees) / pagesTotal)} %), ${pagesPleines} pleines pages imprimées à 90 % (${Math.round((100 * pagesPleines) / pagesTotal)} %).`,
    `- Codes de couleur (CG-53 à CG-57) : ${[...codesCouleur].map(([c, k]) => `${c} × ${k}`).join(", ") || "aucun (réglage éteint)"}.`,
    `- Titres : ${titresVrais.length} lieu(x) nommé(s) posé(s) (${titresVrais.join(", ") || "aucun"}) ; ${titresRefuses.length} nom(s) lu(s) refusé(s) (${titresRefuses.join(" ; ") || "aucun"}).`,
    `- Typo : ${r.decisions.find((d) => d.regles.includes("CG-58"))?.detail ?? "paire du profil d'avant"} ; ${r.decisions.filter((d) => d.regles.includes("CG-59")).length} texte(s) relevé(s) à 9 pt.`,
    `- Fonds posés : ${[...fondsHex].map(([h, k]) => `${h} × ${k}`).join(", ") || "aucun"}. Accord retenu : ${r.accords?.retenu ?? "aucun"}.`,
    `- Style : paire ${style?.paire ?? "aucune"}${paire ? ` (${paire.titre} pour les titres, ${paire.texte} pour le texte)` : ""}. Polices imprimées : ${[...policesVues].map(([p, k]) => `${p} (${k} textes)`).join(", ") || "aucune"}. Corps distincts : ${corpsVus.size}.`,
    `- Fautes dures : ${r.controle.fautes.length}${r.controle.fautes.length ? ` (${r.controle.fautes.map((x) => `${x.faute} ${x.ou}`).join(" ; ")})` : ""}. Sujets entamés (fautes et signaux) : ${entames.length}${entames.length ? ` (${entames.map((x) => `${x.faute} ${x.ou}`).join(" ; ")})` : ""}.`,
    `- Sélection : ${r.selection.compte.posee} posées, ${r.selection.compte.couverture} en couverture, ${r.selection.compte.reserve} en réserve, ${r.selection.compte.ecartee} écartées. Blancs morts : ${mz.blancsMorts}. Pages presque vides : ${mz.presqueVides}. Doubles sans aucun texte : ${sansTexte} sur ${n}.`,
    "", "## Ce que le client a dit (CG-37 à CG-41)", "",
    MADERE ? `- Occasion : « ${DOSSIER_MADERE.occasion} » (${lu.cases.length} cases). Histoire : « ${DOSSIER_MADERE.histoire} ».` : "- Aucun dossier client : la fiche du banc seule (« la machine propose »).",
    ...clientDit.map((d) => `- ${d.detail} (${d.regles.join(", ")})`),
    ...(r.recit ? [
      "", "## Le récit du voyage (CG-83 à CG-87, réglage `recit`)", "",
      `- Forme : **${r.recit.forme}** : ${r.recit.raisonForme}.`,
      `- Base : ${r.recit.base ? `**${r.recit.base.nom ?? "sans nom"}**, ${r.recit.base.preuve === "sure" ? "SÛRE" : "PROBABLE"} : ${r.recit.base.raison}` : "aucune"}.`,
      `- Trajets (hors des chapitres et des titres) : ${r.recit.trajets.join(", ") || "aucun"}.${r.recit.sansGps ? " Sans GPS : chapitres par le temps." : ""}`,
      "", "| jour | classe | nuit | photos | raison |", "|---|---|---|---|---|",
      ...r.recit.jours.map((j) => `| ${j.jour} | ${j.classe} | ${j.nuit} | ${j.photos} | ${j.raison} |`),
      "", ...r.recit.chapitres.map((c) => `- Chapitre ${c.numero} (${c.sorte}, ${c.jours.join(", ")}) : « ${c.titre} » : ${c.raison}`),
    ] : []),
    ...(r.titres?.length ? [
      "", "## Les titres et leurs choix (CG-92, réglage `titresJustes`)", "",
      ...r.titres.flatMap((t) => [`- ${t.ou} : « ${t.titre} »`, ...t.choix.map((c, k) => `  ${k + 1}. « ${c.texte} » (${c.sorte}) : ${c.raison}`)]),
    ] : []),
    ...(REGLAGES.lieuGpsEtVue ? [
      "", "## Le lieu par le GPS et la vue (CG-140 à CG-143, réglage `lieuGpsEtVue`)", "",
      `- Relecture posée : ${LIEUX_LUS ? `\`${path.basename(LIEUX_LUS)}\` (lieux connus proches et lieu vu)` : "aucune (pas de lieux connus proches : toute photo à GPS reste sans seconde preuve)"}.`,
      ...r.decisions.filter((d) => d.ou === "lieu par le GPS et la vue").map((d) => `- ${d.quoi} : ${d.detail}`),
    ] : []),
    "", "## Couvertures", "", ...sectionsCouv, "", "## Planches", "", ...sections, "",
  ];
  fs.writeFileSync(path.join(dossier, "POURQUOI.md"), bilan.join("\n"));

  /* ── ce que la machine n'a pas su décider ── */
  if (sansRaisonGabarit) manques.push(`${sansRaisonGabarit} partie(s) de planche sans raison de gabarit (page 1, dernière page, gabarit imposé) : la trace C24 n'est écrite que pour les doubles choisies en liste ordonnée.`);
  if (sansRaisonFond) manques.push(`${sansRaisonFond} fond(s) posé(s) sans raison rendue par les accords ni par la trame.`);
  if (!r.accords?.retenu) manques.push("Aucun accord de couleur retenu (CG-25).");
  if (!codesCouleur.size) manques.push("Le budget de couleur (CG-53 à CG-57) n'a laissé aucun code : réglage éteint ou niveau graphique absent.");
  if (V3) {
    /* v3 (03/12 soir) : ce que les trois réglages du jugement de Mathias ne savent pas encore faire */
    const detourer = r.decisions.filter((d) => d.regles.includes("CG-70")).length;
    manques.push(`Texte derrière le sujet (CG-70) : le détourage ne se calcule que dans le navigateur (MediaPipe, \`[id]/detourageClient.ts\`) ; la machine ne le fait pas hors éditeur. ${detourer} ouverture(s) le demandent à l'atelier (« à détourer dans l'éditeur »), le titre y reste devant le sujet.`);
    manques.push("Le nom coupé par le pli (SG-12) : les deux mots prennent chacun le corps qui remplit leur cadre ; un mot court (« SÃO ») sort plus grand qu'un mot long (« VICENTE »), là où Mathias les pose au même corps. À régler (un corps commun) avant de proposer le geste.");
    manques.push("Les gabarits de la bibliothèque au niveau 3 ne sont pas posés aux temps forts : le niveau graphique reste 2 sur ce banc et seules les signatures SG-12 et SG-13 portent les gestes forts (CG-67 à CG-69).");
    if (MADERE) manques.push("Le nombre de photos par double reste près de 2 (45 photos pour 21 doubles) : plus de variété (CG-65) fait des doubles d'une seule photo, posées en pleine page face à une page unie ; une photo seule qui ne tient pas la double n'a pas encore de meilleure forme.");
    if (MADERE) manques.push("Deux chapitres portent le même titre « Porto Moniz » (la ville du GPS de leur ouverture) : CG-49 garde le titre vrai de chacun ; la machine ne sait pas encore nommer autrement le chapitre de la côte nord.");
  }
  manques.push("Les 28 doubles style et motifs (C27) ne sont jamais posées par le compositeur (`horsCompositeur`) : aucune règle ne sait quand une double à motif conviendrait. Le budget de couleur ne pose que des fonds unis tirés des 157 accords.");
  if (policesVues.size <= 1) manques.push(`La typographie ne varie pas : ${policesVues.size} police(s) pour tout le magazine (${[...policesVues.keys()].join(", ")}).`);
  manques.push("La paire de polices se choisit par profil et niveau (CG-58), d'après une table de l'atelier : ni les photos, ni le goût, ni l'occasion ne la font varier dans un même profil.");
  if (sansTexte > (n - 2) / 2) manques.push(`${sansTexte} planches sur ${n} n'ont aucun texte : la machine n'écrit que des faits (lieux lus, dates) ; elle ne sait pas rédiger de légende à partir de l'histoire du client (et ne doit rien inventer).`);
  manques.push("L'histoire du client n'est lue que pour ses activités (CG-41) et le couple (CG-38) : rien n'en sort en texte imprimé, ni en titre de chapitre.");
  manques.push("Aucun selfie n'est connu sur ce banc (la lecture du banc ne porte pas `visages.selfie`) : la règle « un selfie à deux vaut une photo de personnes » (CG-40) n'a pas pu jouer.");
  manques.push(`Les couvertures (CG-42 à CG-48) : ${couvertures.length} rendue(s). Elles ne passent ni par le goût ni par les accords ; la couleur du titre et du filet vient de la seule palette de la photo. Les visages ne sont pas mesurés sur ce banc (liste vide) : « jamais sur une personne » s'appuie sur le nombre de personnes lu et la zone importante.`);
  manques.push("Le « pourquoi » d'un texte par défaut (lieu ou fait posé par `avecLieuxParDefaut` à l'export) n'est pas dans la trace du compositeur : il est reconstitué ici comme « texte par défaut du gabarit ».");
  fs.writeFileSync(path.join(dossier, "MANQUES.md"), [`# Ce que la machine n'a pas su décider ou expliquer (${NOM_BANC} de A à Z, 03/12)`, "", ...manques.map((x) => `- ${x}`), ""].join("\n"));
  fs.writeFileSync(path.join(dossier, "magazine.json"), JSON.stringify({ reglages: REGLAGES, magazine: m, decisions: r.decisions, doubles: r.doubles, gabarits: r.gabarits, accords: r.accords, controle: r.controle, selection: r.selection, propositionsCouverture: r.propositionsCouverture, ...(r.recit ? { recit: r.recit } : {}), ...(r.titres ? { titres: r.titres } : {}) }, null, 1));

  /* ── la planche contact : 4 par ligne ── */
  if (images) {
    const L = 600, marge = 24, legende = 34;
    const tuiles = await Promise.all(fichiers.map(async ({ fichier, titre }) => {
      const buf = await sharp(path.join(dossier, fichier)).resize({ width: L }).jpeg({ quality: 82 }).toBuffer();
      const meta = await sharp(buf).metadata();
      return { buf, h: meta.height ?? 0, titre, fichier };
    }));
    const lignes: (typeof tuiles)[] = [];
    for (let k = 0; k < tuiles.length; k += 4) lignes.push(tuiles.slice(k, k + 4));
    const hauteurs = lignes.map((l) => Math.max(...l.map((x) => x.h)) + legende);
    const W = 4 * L + 5 * marge, H = hauteurs.reduce((s, h) => s + h + marge, marge);
    const comp: OverlayOptions[] = [];
    let y = marge;
    lignes.forEach((l, li) => {
      l.forEach((x, k) => {
        const xx = marge + k * (L + marge);
        comp.push({ input: x.buf, left: xx, top: y });
        const svg = `<svg width="${L}" height="${legende}"><text x="0" y="24" font-family="Helvetica" font-size="20" fill="#222">${x.fichier.replace(/\.jpg$/, "").replace(/&/g, "&amp;")}</text></svg>`;
        comp.push({ input: Buffer.from(svg), left: xx, top: y + x.h + 4 });
      });
      y += hauteurs[li] + marge;
    });
    await sharp({ create: { width: W, height: H, channels: 3, background: "#ececec" } }).composite(comp).jpeg({ quality: 80 }).toFile(path.join(dossier, "MAGAZINE.jpg"));
  }
  /* ── COUVERTURES.jpg : celles de la machine (en haut) au-dessus de celles de Mathias (en bas), à la même hauteur ── */
  if (images) {
    const H = 640, marge = 28, legende = 40;
    const rang = async (liste: { chemin: string; titre: string }[]) => Promise.all(liste.map(async ({ chemin, titre }) => {
      const buf = await sharp(chemin).resize({ height: H }).jpeg({ quality: 85 }).toBuffer();
      return { buf, l: (await sharp(buf).metadata()).width ?? 0, titre };
    }));
    const machine = await rang(fichiers.filter((x) => x.fichier.includes("-couverture-")).map((x) => ({ chemin: path.join(dossier, x.fichier), titre: `machine : ${x.titre}` })));
    const plats = MADERE && fs.existsSync(COUVERTURES_MATHIAS) ? fs.readdirSync(COUVERTURES_MATHIAS).filter((f) => /^plat-.*\.jpg$/.test(f)).sort() : [];
    if (!plats.length && MADERE) manques.push(`COUVERTURES.jpg sans les couvertures de Mathias : aucun plat-*.jpg dans ${COUVERTURES_MATHIAS}.`);
    const mathias = await rang(plats.map((f) => ({ chemin: path.join(COUVERTURES_MATHIAS, f), titre: `Mathias : ${f.replace(/\.jpg$/, "")}` })));
    const largeurRang = (r: { l: number }[]) => r.reduce((s, x) => s + x.l + marge, marge);
    const W = Math.max(largeurRang(machine), largeurRang(mathias), 400);
    const comp: OverlayOptions[] = [];
    [machine, mathias].forEach((r, k) => {
      let x = marge;
      const y = marge + k * (H + legende + marge);
      for (const t of r) {
        comp.push({ input: t.buf, left: x, top: y });
        comp.push({ input: Buffer.from(`<svg width="${t.l}" height="${legende}"><text x="0" y="28" font-family="Helvetica" font-size="22" fill="#222">${t.titre.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text></svg>`), left: x, top: y + H + 4 });
        x += t.l + marge;
      }
    });
    await sharp({ create: { width: W, height: marge + 2 * (H + legende + marge), channels: 3, background: "#ececec" } }).composite(comp).jpeg({ quality: 82 }).toFile(path.join(dossier, "COUVERTURES.jpg"));
    fs.writeFileSync(path.join(dossier, "MANQUES.md"), [`# Ce que la machine n'a pas su décider ou expliquer (${NOM_BANC} de A à Z, 03/12)`, "", ...manques.map((x) => `- ${x}`), ""].join("\n"));
  }
  console.log(`écrit dans ${dossier} : ${fichiers.length} images, POURQUOI.md, MANQUES.md, magazine.json${images ? ", MAGAZINE.jpg, COUVERTURES.jpg" : ""}`);
}

if (process.argv[1]?.endsWith("magazine-a-z.ts")) void main();
