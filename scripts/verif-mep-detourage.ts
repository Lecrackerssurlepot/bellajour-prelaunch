/**
 * Le DÉTOURAGE (01/12 nuit), lancé par `verif-atelier.ts`. Sans base, sans réseau, sans modèle exécuté : tout ce qui se prouve sans
 * pixel de photo. Le calcul du modèle (MagicTouch, dans le navigateur) a été jugé à part sur quatre photos réelles (banc hors dépôt,
 * images dans `design-explorations/madere-2026-12-01/ecran/detourage/`).
 *   1. le masque : PNG gris relu à l'octet, déterministe, bornes, format accordé à la photo ; zones, concurrence, pinceau, séance ;
 *   2. le bord net / doux, le masque posé ;
 *   3. la sauvegarde : accepté sur une photo posée, refusé ailleurs (cadre vide, couverture, masque illisible, clé en trop) ;
 *   4. les gestes : détourer, bord, restaurer, annulables, invariants tenus ; refus d'un masque d'un autre format ;
 *   5. « Texte derrière le sujet » en UN geste (photo entière, texte, sujet détouré : l'ordre des calques), son retour, le couple qui
 *      bouge ensemble, restaurer le sujet ;
 *   6. écran = PDF = IDML : le sélecteur de la scène, le plan PDF, le masque de la découpe (même matrice que l'image), le SMask écrit,
 *      l'IDML qui ne le porte pas (D28, et le dit) ou le lie en PNG quand on l'y autorise ;
 *   7. le modèle livré : taille et SHA-256 de `public/modeles/magic_touch.tflite`, sa fiche de licence.
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef } from "pdf-lib";
import * as O from "@/lib/mise-en-page/editeur";
import type { CadrePhoto, EtatEditeur, PhotoMaq } from "@/lib/mise-en-page/editeur";
import { type Affectation, type Disposition, type Magazine, type RefCadre } from "@/lib/mise-en-page/magazine";
import {
  REGLAGES_DETOURAGE, cleDetourage, composerZones, decoderPng, depuisBase64, detourage, detourageValide, dimsMasque, encoderMasque,
  encoderPng, lireMasque, masqueAccorde, masqueAdouci, masqueDeSeance, masquePose, masqueUtile, masqueVide, peindre, versBase64,
  type Masque,
} from "@/lib/mise-en-page/detourage";
import { decoupeObjet, dessinDecoupe, ecrirePdf, masqueDeLaDecoupe, planPdf, type MasqueDecoupe, type ObjetPdf } from "@/lib/mise-en-page/pdf";
import { DETOURAGE_IDML, cleDetouree, construireIdml, detoureesIdml, detouragesHorsIdml, type FichierIdml, type PhotoExport } from "@/lib/mise-en-page/idml";
import { contenuValide } from "@/lib/mise-en-page/sauvegarde";

type Ok = (nom: string, reussi: boolean) => void;
type Photo = Extract<ObjetPdf, { type: "photo" }>;
const json = (x: unknown) => JSON.stringify(x);

/** Le modèle livré (fiche `public/modeles/LICENCES.md`). */
const MODELE = { chemin: "public/modeles/magic_touch.tflite", octets: 6_227_884, sha256: "e24338a717c1b7ad8d159666677ef400babb7f33b8ad60c4d96db4ecf694cd25" };

/* ─────────────────────────── le banc ─────────────────────────── */

const DIMS: Record<string, [number, number]> = { p1: [4000, 3000], p5: [3000, 4000], p6: [4000, 3000] };
const maq = (id: string): PhotoMaq => ({
  id, nom: `${id}.jpg`, l: DIMS[id][0], h: DIMS[id][1], date: "2026-07-01T10:00:00.000Z", personne: "Atelier", lien: null, type: "atelier", coeur: false,
  signalee: false, autresMagazines: [], nouvelle: false, vignette: null,
});
const CATALOGUE: Map<string, PhotoMaq> = new Map(Object.keys(DIMS).map((id) => [id, maq(id)]));
const EXPORT: Map<string, PhotoExport> = new Map(Object.keys(DIMS).map((id) => [id, { id, nomLien: `${id}.jpg`, l: DIMS[id][0], h: DIMS[id][1] }]));
const a = (photoId: string): Affectation => ({ photoId, recadrage: { zoom: 1, dx: 0, dy: 0 } });

/** pl-1 : une photo seule (G-P1-a) ; pl-2 : E-S1, une photo pleine page sous un titre « Cristo Rei » et une légende vide. */
function magazineBanc(): Magazine {
  return {
    version: 1, id: "m-det", titre: "Détourage", creeLe: "2026-12-01T22:00:00.000Z", modifieLe: "2026-12-01T22:00:00.000Z",
    planches: [
      { id: "pl-1", mode: "pages", double: null, gauche: null, droite: { templateId: "G-P1-a", photos: [a("p1")], textes: [] } },
      { id: "pl-2", mode: "pages", double: null, gauche: { templateId: "G-P1-a", photos: [a("p6")], textes: [] },
        droite: { templateId: "E-S1", photos: [a("p5")], textes: [{ contenu: "Cristo Rei", taille: 60, gras: true }, { contenu: "", taille: 7, gras: false }] } },
    ],
  };
}
const R = (plancheId: string, cible: RefCadre["cible"], index: number): RefCadre => ({ plancheId, cible, index });
const dispoDe = (m: Magazine, ref: RefCadre): Disposition => {
  const p = m.planches.find((x) => x.id === ref.plancheId)!;
  return (ref.cible === "double" ? p.double : ref.cible === "gauche" ? p.gauche : p.droite)!;
};

/** Un masque d'essai : une ellipse gardée au centre (le « sujet »), bords francs. */
function ellipse(dims: { l: number; h: number }, rx = 0.3, ry = 0.35): Masque {
  const m = masqueVide(dims.l, dims.h);
  for (let y = 0; y < dims.h; y++) for (let x = 0; x < dims.l; x++) {
    const u = (x + 0.5) / dims.l - 0.5, v = (y + 0.5) / dims.h - 0.5;
    if ((u / rx) ** 2 + (v / ry) ** 2 <= 1) m.px[y * dims.l + x] = 255;
  }
  return m;
}
/** Une confiance du modèle d'essai (zone linéaire) : un disque centré en (cx, cy), rayon r (fractions), confiance `v` dedans. */
function zoneDisque(dims: { l: number; h: number }, cx: number, cy: number, r: number, v: number): Masque {
  const m = masqueVide(dims.l, dims.h);
  for (let y = 0; y < dims.h; y++) for (let x = 0; x < dims.l; x++) {
    if (((x + 0.5) / dims.l - cx) ** 2 + ((y + 0.5) / dims.h - cy) ** 2 <= r * r) m.px[y * dims.l + x] = v;
  }
  return m;
}
const px = (m: Masque, fx: number, fy: number) => m.px[Math.min(m.h - 1, Math.floor(fy * m.h)) * m.l + Math.min(m.l - 1, Math.floor(fx * m.l))];

/** Un JPEG gris uni de `l` × `h` (sharp, local) : de quoi écrire le PDF et vérifier le SMask. */
async function jpegUni(l: number, h: number): Promise<Uint8Array> {
  const sharp = (await import("sharp")).default;
  return new Uint8Array(await sharp({ create: { width: l, height: h, channels: 3, background: { r: 128, g: 120, b: 110 } } }).jpeg({ quality: 80 }).toBuffer());
}

const spreads = (f: FichierIdml[]) => f.filter((x) => /^Spreads\//.test(x.chemin)).map((x) => x.contenu).join("");
const liensIdml = (xml: string) => [...xml.matchAll(/LinkResourceURI="([^"]+)"/g)].map((m) => decodeURIComponent(m[1]));

/* ─────────────────────────── le harnais ─────────────────────────── */

export async function verifierMepDetourage(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, le DÉTOURAGE (01/12 nuit) : masque, pinceau, bord, gestes, texte derrière le sujet ; écran = PDF (SMask) = IDML (D28) —");
  const D5 = dimsMasque({ l: 3000, h: 4000 });
  const D1 = dimsMasque({ l: 4000, h: 3000 });

  /* ── 1. le masque ── */
  {
    ok(`mesures du masque : ${REGLAGES_DETOURAGE.COTE} px au grand côté, au format de la photo (3000 × 4000 → ${D5.l} × ${D5.h}, 4000 × 3000 → ${D1.l} × ${D1.h})`,
      D5.h === REGLAGES_DETOURAGE.COTE && D1.l === REGLAGES_DETOURAGE.COTE && D5.l === 480 && D1.h === 480);
    const m = ellipse(D5);
    m.px[0] = 17; m.px[m.px.length - 1] = 200; /* des gris aussi */
    const t1 = encoderMasque(m), t2 = encoderMasque({ l: m.l, h: m.h, px: Uint8Array.from(m.px) });
    const relu = lireMasque(t1);
    ok(`PNG gris 8 bits relu à l'octet (${t1.length} caractères de base64 pour une ellipse 480 × 640) et DÉTERMINISTE (mêmes octets à chaque encodage)`,
      !!relu && relu.l === m.l && relu.h === m.h && relu.px.every((v, i) => v === m.px[i]) && t1 === t2);
    const png = encoderPng(m);
    ok("PNG valide : signature, IHDR gris 8 bits, relu par notre décodeur ; base64 aller-retour exact",
      png[0] === 0x89 && png[1] === 0x50 && png[25] === 0 && png[24] === 8 && !!decoderPng(png) && json([...(depuisBase64(versBase64(png)) ?? [])]) === json([...png]));
    const abime = t1.slice(0, 40) + (t1[40] === "A" ? "B" : "A") + t1.slice(41);
    ok("masque abîmé (un caractère changé : CRC faux), base64 invalide, trop petit, trop grand : refusés à la relecture",
      lireMasque(abime) === null && lireMasque("!!pas du base64") === null && lireMasque(encoderMasque(masqueVide(8, 8))) === null
        && lireMasque(encoderMasque(masqueVide(1100, 20))) === null);
    ok("format accordé : le masque d'une photo portrait ne s'accorde pas à une paysage ; masque utile : ni vide, ni plein, une ellipse oui",
      masqueAccorde(m, { l: 3000, h: 4000 }) && !masqueAccorde(m, { l: 4000, h: 3000 }) && !masqueUtile(masqueVide(D5.l, D5.h))
        && !masqueUtile({ ...D5, px: new Uint8Array(D5.l * D5.h).fill(255) }) && masqueUtile(m));

    /* zones : un clic garde, un clic efface SEULEMENT là où il l'emporte (concurrence) */
    const sujet = zoneDisque(D5, 0.5, 0.5, 0.25, 230);
    const ciel = zoneDisque(D5, 0.5, 0.2, 0.25, 200); /* déborde sur le haut du sujet, avec MOINS de confiance que lui */
    const un = composerZones(D5, [{ zone: sujet, mode: "ajouter" }]);
    const deux = composerZones(D5, [{ zone: sujet, mode: "ajouter" }, { zone: ciel, mode: "retirer" }]);
    ok("zones : un clic « garder » garde le sujet (confiance au-dessus du seuil haut : 255), le fond reste effacé ; sous le seuil bas, effacé",
      px(un, 0.5, 0.5) === 255 && px(un, 0.05, 0.05) === 0 && px(composerZones(D5, [{ zone: zoneDisque(D5, 0.5, 0.5, 0.2, 60), mode: "ajouter" }]), 0.5, 0.5) === 0);
    ok("concurrence : « effacer ici » retire le ciel mais PAS la part du sujet où le modèle était plus sûr du sujet (le portique de Madère)",
      px(deux, 0.5, 0.5) === 255 && px(deux, 0.5, 0.3) === 255 && px(deux, 0.5, 0.05) === 0
        && px(composerZones(D5, [{ zone: zoneDisque(D5, 0.5, 0.5, 0.25, 150), mode: "ajouter" }, { zone: ciel, mode: "retirer" }]), 0.5, 0.3) === 0);
    /* pinceau */
    const efface = peindre(un, [{ x: 0.4, y: 0.5 }, { x: 0.6, y: 0.5 }], REGLAGES_DETOURAGE.PINCEAU, 0);
    const rendu = peindre(un, [{ x: 0.05, y: 0.05 }], REGLAGES_DETOURAGE.PINCEAU, 255);
    ok("pinceau : un trait efface le long du segment (milieu compris, pas seulement les deux bouts), au rayon réglé ; « garder » rend ; ailleurs rien ne bouge ; le masque d'entrée intact",
      px(efface, 0.5, 0.5) === 0 && px(efface, 0.45, 0.5) === 0 && px(efface, 0.5, 0.6) === 255 && px(rendu, 0.05, 0.05) === 255 && px(un, 0.5, 0.5) === 255
        && px(peindre(un, [{ x: 0.5, y: 0.5 }], REGLAGES_DETOURAGE.PINCEAU, 0), 0.5, 0.5 + 2 * REGLAGES_DETOURAGE.PINCEAU * (640 / 640) + 0.01) === 255);
    /* la séance : l'ordre compte, un clic d'après ne défait pas un trait d'avant */
    const s1 = masqueDeSeance(D5, [{ type: "zone", zone: { zone: sujet, mode: "ajouter" } }, { type: "trait", trait: [{ x: 0.5, y: 0.5 }], valeur: 0 }]);
    const s2 = masqueDeSeance(D5, [
      { type: "zone", zone: { zone: sujet, mode: "ajouter" } }, { type: "trait", trait: [{ x: 0.5, y: 0.5 }], valeur: 0 },
      { type: "zone", zone: { zone: zoneDisque(D5, 0.5, 0.9, 0.05, 240), mode: "ajouter" } },
    ]);
    const base = ellipse(D5);
    ok("séance : clics puis trait puis clic ; le trait reste (le clic suivant ne le défait pas), le nouveau clic s'ajoute ; sans pas, la base reprise ; sans rien, null",
      !!s1 && !!s2 && px(s1, 0.5, 0.5) === 0 && px(s2, 0.5, 0.5) === 0 && px(s2, 0.5, 0.9) === 255 && px(s2, 0.5, 0.65) === 255
        && masqueDeSeance(D5, [], base) === base && masqueDeSeance(D5, []) === null && masqueDeSeance(D5, [], masqueVide(10, 10)) === null);
  }

  /* ── 2. le bord ── */
  const mq = ellipse(D5);
  const det = detourage(encoderMasque(mq), "net");
  const detDoux = detourage(det.masque, "doux");
  {
    const net = masquePose(det)!, doux = masquePose(detDoux)!;
    const largeur = (m: Masque) => { let n = 0; for (const v of m.px) if (v > 10 && v < 245) n++; return n; };
    ok(`bord : net = lissé d'un pixel (${largeur(net)} px de transition), doux = fondu plus large (${largeur(doux)} px) ; le centre gardé, le coin effacé, dans les deux cas`,
      largeur(doux) > 2 * largeur(net) && largeur(net) > 0 && px(net, 0.5, 0.5) === 255 && px(doux, 0.5, 0.5) === 255 && px(net, 0.02, 0.02) === 0 && px(doux, 0.02, 0.02) === 0);
    ok("forme gardée : `{ masque }` pour net (pas de clé bord), `{ masque, bord: \"doux\" }` ; le bord change la clé de l'export, pas le masque ; un autre champ ou bord inconnu : refusés",
      json(Object.keys(det)) === json(["masque"]) && detDoux.bord === "doux" && cleDetourage(det) !== cleDetourage(detDoux)
        && detourageValide(det) && detourageValide(detDoux) && !detourageValide({ ...det, bord: "net" }) && !detourageValide({ ...det, x: 1 })
        && !detourageValide({ masque: "" }) && json(masqueAdouci(mq, "net")) === json(net));
  }

  /* ── 3. la sauvegarde ── */
  const m0 = magazineBanc();
  const relu = (m: Magazine) => contenuValide(JSON.parse(json(m)));
  {
    const avec = (aff: Affectation): Magazine => ({ ...m0, planches: [{ ...m0.planches[0], droite: { ...m0.planches[0].droite!, photos: [aff] } }, ...m0.planches.slice(1)] });
    ok("sauvegarde : un placement détouré (net ou doux) relu ; un magazine sans détourage relu tel quel",
      relu(avec({ ...a("p1"), detourage: detourage(encoderMasque(ellipse(D1)), "net") })) && relu(avec({ ...a("p1"), detourage: detourage(encoderMasque(ellipse(D1)), "doux") })) && relu(m0));
    ok("sauvegarde : refus d'un détourage sur un cadre vide, d'un masque illisible, d'un `detourage: undefined` écrit, d'une clé en trop",
      !relu(avec({ photoId: null, recadrage: { zoom: 1, dx: 0, dy: 0 }, detourage: det } as unknown as Affectation))
        && !relu(avec({ ...a("p1"), detourage: { masque: "AAAA" } })) && !contenuValide({ ...m0, planches: [{ ...m0.planches[0], droite: { ...m0.planches[0].droite!, photos: [{ ...a("p1"), detourage: undefined }] } }] })
        && !relu(avec({ ...a("p1"), detourage: { ...det, autre: 1 } as unknown as Affectation["detourage"] })));
  }

  /* ── 4. les gestes ── */
  const err: string[] = [];
  const jouer = (e: EtatEditeur, g: O.Geste): EtatEditeur => { const x = O.appliquer(e, g); err.push(...O.verifierInvariants(x, e, g).map((s) => `${g.type}: ${s}`)); return x; };
  const e0 = O.creerEtat({ magazine: m0, catalogue: CATALOGUE });
  const refP = R("pl-2", "droite", 0);
  const refT = R("pl-2", "droite", 0); /* le texte n° 0 : le titre */
  const e1 = jouer(e0, { type: "detourer", ref: refP, detourage: det });
  {
    ok("« Détourer » : le masque posé sur CE placement, une entrée d'historique, annulable à l'identique, sauvegarde relue, invariants tenus",
      dispoDe(e1.magazine, refP).photos[0].detourage?.masque === det.masque && e1.historique.passe.length === e0.historique.passe.length + 1
        && json(O.appliquer(e1, { type: "annuler" }).magazine) === json(e0.magazine) && relu(e1.magazine) && O.verifierInvariants(e1).length === 0);
    const eDoux = jouer(e1, { type: "bordDetourage", ref: refP, bord: "doux" });
    const eRest = jouer(e1, { type: "detourer", ref: refP, detourage: null });
    ok("« Doux » / « Net » : le même masque, seul le bord change ; « Restaurer » rend la photo entière (le placement d'avant, à l'octet)",
      dispoDe(eDoux.magazine, refP).photos[0].detourage?.bord === "doux" && dispoDe(eDoux.magazine, refP).photos[0].detourage?.masque === det.masque
        && dispoDe(jouer(eDoux, { type: "bordDetourage", ref: refP, bord: "net" }).magazine, refP).photos[0].detourage?.bord === undefined
        && json(eRest.magazine) === json(e0.magazine));
    const autreFormat = detourage(encoderMasque(ellipse(D1)), "net");
    ok("refus : un masque d'un autre format que la photo, un cadre vide, la couverture, un bord sans détourage (le magazine ne bouge pas)",
      json(O.appliquer(e0, { type: "detourer", ref: refP, detourage: autreFormat }).magazine) === json(e0.magazine)
        && json(O.appliquer(e0, { type: "detourer", ref: R("couverture", "droite", 0), detourage: det }).magazine) === json(e0.magazine)
        && json(O.appliquer(e0, { type: "bordDetourage", ref: refP, bord: "doux" }).magazine) === json(e0.magazine));
    const libelles = [O.appliquer(e0, { type: "detourer", ref: refP, detourage: det }), eRest].map((e) => e.historique.passe.at(-1)?.libelle ?? "");
    ok(`libellés d'historique : « ${libelles[0]} », « ${libelles[1]} »`, libelles[0] === "Détourer la photo" && libelles[1] === "Restaurer la photo");
    const f = O.cadresPlanche(e1, "pl-2").find((x): x is CadrePhoto => x.role === "photo" && x.ref.cible === "droite")!;
    ok("écran : le sélecteur de la scène porte le détourage du cadre (la scène en fait un `mask-image`), sans couple", f.detourage?.masque === det.masque && f.couple === null);
  }

  /* ── 5. texte derrière le sujet ── */
  {
    ok("« Texte derrière le sujet » proposé seulement sur un texte qui recoupe une photo détourée", O.texteEtSujet(e0.magazine, refT) === null && O.texteEtSujet(e1.magazine, refT) === "derriere"
      && O.texteEtSujet(e1.magazine, R("pl-2", "droite", 1)) === "derriere" /* la légende, en bas, recoupe aussi la photo pleine page */);
    const e2 = jouer(e1, { type: "texteDerriere", ref: refT });
    const d2 = dispoDe(e2.magazine, refP);
    const cad = d2.cadres!;
    const roles = cad.map((c) => c.role).join(",");
    ok(`UN geste : la photo ENTIÈRE au fond, le titre, le SUJET détouré par-dessus (calques : ${roles}) ; même rectangle, même groupe, même photo, le sujet est un doublon voulu`,
      e2.historique.passe.length === e1.historique.passe.length + 1 && roles === "photo,titre,photo,legende"
        && d2.photos.length === 2 && !d2.photos[0].detourage && !d2.photos[0].doublon && d2.photos[1].doublon === true && d2.photos[1].detourage?.masque === det.masque
        && !!cad[0].groupe && cad[0].groupe === cad[2].groupe && cad[0].x === cad[2].x && cad[0].y === cad[2].y && cad[0].l === cad[2].l && cad[0].h === cad[2].h
        && json(d2.photos[0].recadrage) === json(d2.photos[1].recadrage) && d2.textes[0].contenu === "Cristo Rei");
    ok("couple : sauvegarde relue, invariants tenus (I9 ne le compte pas, D1 à D3), le sélecteur dit « fond » et « sujet », un seul usage de la photo",
      relu(e2.magazine) && O.verifierInvariants(e2).length === 0
        && json(O.cadresPlanche(e2, "pl-2").filter((x): x is CadrePhoto => x.role === "photo" && x.ref.cible === "droite").map((x) => x.couple)) === json(["fond", "sujet"])
        && json(O.coupleDe(d2, 0, "droite")) === json({ fond: 0, sujet: 1 }));
    const e3 = jouer(e2, { type: "texteDerriere", ref: refT });
    ok("le même geste sur le texte derrière le REMET DEVANT : on revient à la photo détourée seule (contenu identique à avant le premier geste, cadres retouchés compris)",
      O.texteEtSujet(e2.magazine, refT) === "devant" && json(dispoDe(e3.magazine, refP).photos) === json(dispoDe(e1.magazine, refP).photos)
        && dispoDe(e3.magazine, refP).cadres!.every((c) => !c.groupe) && relu(e3.magazine));
    ok("« Annuler » après le geste rend la photo détourée telle quelle", json(O.appliquer(e2, { type: "annuler" }).magazine) === json(e1.magazine));
    /* depuis le fond, le détourage vise le sujet ; restaurer retire le sujet */
    const cible = O.cibleDetourage(e2.magazine, R("pl-2", "droite", 0));
    const eR = jouer(e2, { type: "detourer", ref: R("pl-2", "droite", 0), detourage: null });
    const dR = dispoDe(eR.magazine, refP);
    ok("depuis la photo entière d'un couple, le geste vise le SUJET ; « Restaurer » retire le sujet : une photo entière, le texte devant, aucun doublon",
      cible.index === 1 && dR.photos.length === 1 && !dR.photos[0].doublon && !dR.photos[0].detourage && dR.textes[0].contenu === "Cristo Rei" && relu(eR.magazine));
    const eDoux = jouer(e2, { type: "bordDetourage", ref: R("pl-2", "droite", 0), bord: "doux" });
    ok("« Doux » depuis la photo entière d'un couple règle le bord du SUJET", dispoDe(eDoux.magazine, refP).photos[1].detourage?.bord === "doux" && !dispoDe(eDoux.magazine, refP).photos[0].detourage);
    /* un recadrage règle les deux (même groupe), un déplacement les déplace ensemble */
    const eZ = jouer(jouer(e2, { type: "ouvrirRecadrage", ref: R("pl-2", "droite", 1) }), { type: "zoomerImage", zoom: 1.5 });
    const dZ = dispoDe(eZ.magazine, refP);
    ok("recadrer le sujet recadre la photo entière (même groupe, D3) : jamais de décalage entre le sujet et son fond",
      dZ.photos[0].recadrage.zoom === 1.5 && json(dZ.photos[0].recadrage) === json(dZ.photos[1].recadrage));
    const c0 = dispoDe(e2.magazine, refP).cadres!;
    /* `placerCadre` reçoit le rectangle en repère PLANCHE (celui que la scène lit) : le cadre se resserre et se décale de 10 mm */
    const fS = O.cadresPlanche(e2, "pl-2").find((x): x is CadrePhoto => x.role === "photo" && x.ref.cible === "droite" && x.ref.index === 0)!;
    const eM = jouer(e2, { type: "placerCadre", ref: R("pl-2", "droite", 0), x: fS.x + 10, y: fS.y + 10, l: fS.l - 20, h: fS.h - 20 });
    const cM = dispoDe(eM.magazine, refP).cadres!;
    ok("déplacer la photo entière déplace son sujet avec elle (couple superposé : même rectangle après le geste, couple toujours reconnu)",
      Math.abs(cM[0].x - (c0[0].x + 10)) < 1e-6 && json([cM[0].x, cM[0].y, cM[0].l, cM[0].h]) === json([cM[2].x, cM[2].y, cM[2].l, cM[2].h])
        && json(O.coupleDe(dispoDe(eM.magazine, refP), 0, "droite")) === json({ fond: 0, sujet: 1 }) && O.verifierInvariants(eM).length === 0);
    ok("couverture : « Texte derrière » ne s'y propose pas",
      O.texteEtSujet(e2.magazine, R("couverture", "droite", 0)) === null);

    /* ── 6. écran = PDF = IDML ── */
    const plan = planPdf(e2.magazine);
    const objs = plan.flatMap((p) => p.objets).filter((o): o is Photo => o.type === "photo" && o.photoId === "p5");
    const ordre = plan.flatMap((p) => p.objets).filter((o) => (o.type === "photo" && o.photoId === "p5") || (o.type === "texte" && /cristo/i.test(o.contenu))).map((o) => o.type).join(",");
    ok(`PDF, plan : le même ordre qu'à l'écran (${ordre}), seul le sujet porte le détourage ; un magazine sans détourage : aucun objet n'a la clé`,
      ordre === "photo,texte,photo" && !objs[0].detourage && objs[1].detourage?.masque === det.masque
        && planPdf(e0.magazine).flatMap((p) => p.objets).every((o) => o.type !== "photo" || !("detourage" in o)));
    /* le masque de la découpe : la même matrice que l'image ; le centre gardé, le coin effacé */
    const oS = objs[1];
    const d = decoupeObjet({ l: 3000, h: 4000 }, oS, 60);
    const md = masqueDeLaDecoupe({ l: 3000, h: 4000 }, oS, d)!;
    const { matrice, marge } = dessinDecoupe({ l: 3000, h: 4000 }, oS, d);
    /* un point de la photo droite (le centre de l'ellipse et un coin) envoyé dans la découpe par la matrice du dessin */
    const versSortie = (X: number, Y: number) => [Math.floor(matrice[0] * X + matrice[2] * Y + matrice[4] - marge), Math.floor(matrice[1] * X + matrice[3] * Y + matrice[5] - marge)];
    const [cu, cv] = versSortie(1500, 2000), [ku, kv] = versSortie(150, 200);
    const lu = (u: number, v: number) => md.octets[Math.min(md.h - 1, Math.max(0, v)) * md.l + Math.min(md.l - 1, Math.max(0, u))];
    ok(`PDF, masque de la découpe (${md.l} × ${md.h}, aux mesures du JPEG) : le centre de la photo gardé (255), son coin effacé (0) au point que la MÊME matrice que l'image y pose ; sans détourage, null`,
      md.l === d.l && md.h === d.h && lu(cu, cv) === 255 && lu(ku, kv) === 0 && masqueDeLaDecoupe({ l: 3000, h: 4000 }, objs[0], d) === null);
    const oMi = { ...oS, recadrage: { ...oS.recadrage, miroir: true as const, quart: 1 as const } };
    const dMi = decoupeObjet({ l: 3000, h: 4000 }, oMi, 60);
    const mMi = masqueDeLaDecoupe({ l: 3000, h: 4000 }, oMi, dMi)!;
    const mt = dessinDecoupe({ l: 3000, h: 4000 }, oMi, dMi);
    const vs = (X: number, Y: number) => [Math.floor(mt.matrice[0] * X + mt.matrice[2] * Y + mt.matrice[4] - mt.marge), Math.floor(mt.matrice[1] * X + mt.matrice[3] * Y + mt.matrice[5] - mt.marge)];
    const [mu, mv] = vs(1500, 2000);
    const dedans = (u: number, v: number) => u >= 0 && v >= 0 && u < mMi.l && v < mMi.h;
    ok("PDF, masque sous un quart de tour et un miroir : il suit l'image (le centre du sujet reste gardé là où la matrice le pose)",
      dedans(mu, mv) && mMi.octets[mv * mMi.l + mu] === 255);
    /* le PDF écrit : un SMask gris sur l'image du sujet, aucun sur la photo entière */
    const jpS = await jpegUni(d.l, d.h);
    const dF = decoupeObjet({ l: 3000, h: 4000 }, objs[0], 60);
    const jpF = await jpegUni(dF.l, dF.h);
    const images = new Map<string, Uint8Array>([[objs[0].cle, jpF], [oS.cle, jpS]]);
    const masques = new Map<string, MasqueDecoupe>([[oS.cle, md]]);
    const pageSeule = plan.filter((p) => p.objets.some((o) => o === oS));
    const ecrit = await ecrirePdf(pageSeule, images, "t", undefined, masques);
    const doc = await PDFDocument.load(ecrit.octets);
    const imagesPdf = doc.context.enumerateIndirectObjects().map(([, o]) => o).filter((o): o is PDFRawStream => o instanceof PDFRawStream && o.dict.get(PDFName.of("Subtype")) === PDFName.of("Image"));
    const avecSMask = imagesPdf.filter((s) => s.dict.get(PDFName.of("SMask")) instanceof PDFRef);
    const sm = avecSMask[0] ? doc.context.lookup(avecSMask[0].dict.get(PDFName.of("SMask")) as PDFRef) : null;
    const smDict = sm instanceof PDFRawStream ? sm.dict : sm instanceof PDFDict ? sm : null;
    ok(`PDF écrit : ${imagesPdf.length} images, UNE seule porte un SMask (le sujet), gris 8 bits aux mesures du JPEG (${d.l} × ${d.h}) ; sans masques, aucun SMask`,
      avecSMask.length === 1 && !!smDict && smDict.get(PDFName.of("ColorSpace")) === PDFName.of("DeviceGray")
        && String(smDict.get(PDFName.of("Width"))) === String(d.l) && String(smDict.get(PDFName.of("Height"))) === String(d.h) && ecrit.photosPosees === 2);
    const sansMasques = await PDFDocument.load((await ecrirePdf(pageSeule, images, "t")).octets);
    ok("PDF écrit sans masques (ou masque d'une autre taille que le JPEG) : aucun SMask, la photo part entière",
      !sansMasques.context.enumerateIndirectObjects().some(([, o]) => o instanceof PDFRawStream && o.dict.get(PDFName.of("SMask")))
        && !(await PDFDocument.load((await ecrirePdf(pageSeule, images, "t", undefined, new Map([[oS.cle, { ...md, l: md.l - 1 }]]))).octets))
          .context.enumerateIndirectObjects().some(([, o]) => o instanceof PDFRawStream && o.dict.get(PDFName.of("SMask"))));

    /* IDML : D28, rien que ce qu'Affinity relit ; le lien PNG attend son essai */
    const xOff = spreads(construireIdml(e2.magazine, EXPORT, { liens: { mode: "relatif" } }));
    const xAvant = spreads(construireIdml(e1.magazine, EXPORT, { liens: { mode: "relatif" } }));
    const nP5 = (x: string) => liensIdml(x).filter((l) => /p5/.test(l)).length;
    ok(`IDML, D28 : DETOURAGE_IDML = ${DETOURAGE_IDML} ; la photo détourée part ENTIÈRE (son original), le sujet du couple ne part pas (le titre reste lisible devant), et l'export le DIT (${detouragesHorsIdml(e2.magazine)} détourage à refaire dans Affinity)`,
      DETOURAGE_IDML === false && nP5(xOff) === 1 && nP5(xAvant) === 1 && /Cristo Rei/.test(construireIdml(e2.magazine, EXPORT, { liens: { mode: "relatif" } }).map((f) => f.contenu).join(""))
        && detouragesHorsIdml(e2.magazine) === 1 && detouragesHorsIdml(e1.magazine) === 1 && detouragesHorsIdml(e0.magazine) === 0 && detoureesIdml(e2.magazine, EXPORT).length === 0);
    const avecPng = new Map(EXPORT);
    const fab = detoureesIdml(e2.magazine, EXPORT, true);
    for (const x of fab) avecPng.set(x.cle, { id: x.cle, nomLien: "p5 - detoure 1.png", l: 3000, h: 4000, tag: 1 });
    const xOn = spreads(construireIdml(e2.magazine, avecPng, { liens: { mode: "relatif" }, detourage: true }));
    ok("IDML quand on l'autorise (l'essai Affinity) : UN PNG à fabriquer (clé masque + bord), le sujet le lie en PNG au-dessus du titre, la photo entière garde l'original",
      fab.length === 1 && fab[0].cle === cleDetouree("p5", det, 0) && liensIdml(xOn).filter((l) => /detoure 1\.png/.test(l)).length === 1 && liensIdml(xOn).filter((l) => /p5\.jpg$/.test(l)).length === 1
        && /Portable Network Graphics/.test(xOn) && detouragesHorsIdml(e2.magazine, true) === 0);
  }

  /* ── 7. le modèle livré ── */
  {
    let octets: Buffer | null = null;
    try { octets = readFileSync(resolve(process.cwd(), MODELE.chemin)); } catch { /* absent */ }
    const sha = octets ? createHash("sha256").update(octets).digest("hex") : "";
    let fiche = "";
    try { fiche = readFileSync(resolve(process.cwd(), "public/modeles/LICENCES.md"), "utf8"); } catch { /* absente */ }
    ok(`modèle livré : ${MODELE.chemin}, ${MODELE.octets} octets, SHA-256 attendu (celui de la fiche) ; la fiche nomme la source officielle et Apache 2.0`,
      !!octets && octets.length === MODELE.octets && sha === MODELE.sha256 && fiche.includes(MODELE.sha256)
        && fiche.includes("storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite") && /Apache License 2\.0/.test(fiche));
    let client = "";
    try { client = readFileSync(resolve(process.cwd(), "src/app/admin/atelier/mise-en-page/[id]/detourageClient.ts"), "utf8"); } catch { /* absent */ }
    ok("le modèle est servi depuis NOTRE origine (aucune adresse externe dans le client du détourage : aucune photo ne sort du navigateur)",
      client.includes("\"/modeles/magic_touch.tflite\"") && !/https?:\/\//.test(client));
  }

  ok(`invariants (dont DT1 et H1) tenus après chacun des gestes joués ci-dessus${err.length ? ` — ${err.slice(0, 4).join(" | ")}` : ""}`, err.length === 0);
}

if (process.argv[1]?.endsWith("verif-mep-detourage.ts")) {
  let ko = 0;
  void verifierMepDetourage((n, r) => { if (!r) ko++; console.log(`${r ? "ok  " : "KO  "} ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
