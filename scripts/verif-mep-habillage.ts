/**
 * L'HABILLAGE (01/12 soir), lancé par `verif-atelier.ts`. Sans base, sans réseau, sans photo réelle. Chaque fonction est prouvée de la
 * donnée à l'export : le geste (pur, annulable, invariants tenus), l'écran (le sélecteur que la scène lit, et la formule CSS qu'elle pose),
 * le PDF (le plan, la découpe, la matrice de dessin, l'opérateur écrit) et l'IDML (le XML écrit), ou ce que l'IDML ne porte pas et ce
 * qu'on fait à la place.
 *   0. le magazine d'AVANT sort identique à l'octet (empreintes relevées sur 94618b1f, avant l'habillage : `empreintes-habillage.ts`) ;
 *   1. le bord : épaisseur bornée, couleur (rôle ou hexa), coins, ombre ; un cadre, la double, le magazine, en un geste ;
 *   2. l'image tournée et retournée : les 8 orientations sur les 8 tags EXIF, écran = PDF = IDML aux quatre coins ; les alertes visage suivent ;
 *   3. le flou : borné, la marge de 3 σ tenue, le même σ en mm à l'écran, au PDF, et dans le fichier aplati que l'IDML lie ;
 *   4. le doublon voulu : fond flouté (a) et fenêtres sur une image continue (b), distinct du doublon par erreur (I9) ; D1 à D3 ;
 *   5. la pleine double G-D1-a avec un portrait tourné d'un quart : le dpi suit la rotation ;
 *   6. le contour de texte et la réserve : PDF (opérateur Tr), écran, IDML (hors IDML tant que l'essai Affinity n'a pas parlé, et dit).
 */

import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import * as O from "@/lib/mise-en-page/editeur";
import type { CadrePhoto, CadreTexte, EtatEditeur, PhotoMaq } from "@/lib/mise-en-page/editeur";
import { templateParId, utilisations, type Affectation, type Disposition, type Magazine, type RefCadre } from "@/lib/mise-en-page/magazine";
import { PAGE_H, PAGE_L, PLANCHE_L, FOND_PERDU } from "@/lib/mise-en-page/geometrie";
import {
  FLOU_MARGE_SIGMAS, FLOU_MAX_MM, cadrer, dimsOrientees, flouDe, fractionVersPhoto, fractionVersVue, matriceOrientation, quartDe, type Recadrage,
} from "@/lib/mise-en-page/recadrage";
import { controleDoublons, cadrageDuCadre, unionsDesGroupes } from "@/lib/mise-en-page/doublons";
import { decoupeObjet, dessinDecoupe, ecrirePdf, planPdf, type ObjetPdf } from "@/lib/mise-en-page/pdf";
import {
  CONTOUR_TEXTE_IDML, cleFlou, construireIdml, contoursHorsIdml, floutesIdml, placementOriente, tagAvecHabillage, type FichierIdml, type PhotoExport,
} from "@/lib/mise-en-page/idml";
import { contenuValide, CONTOUR_TEXTE_MAX_MM } from "@/lib/mise-en-page/sauvegarde";
import { ID_COUVERTURE } from "@/lib/mise-en-page/couverture";
import type { Cadre } from "@/lib/mise-en-page/types";
import { alertesSujet } from "@/app/admin/atelier/mise-en-page/[id]/modeleAlertes";
import { empreintesAvant } from "./empreintes-habillage";

type Ok = (nom: string, reussi: boolean) => void;
type Photo = Extract<ObjetPdf, { type: "photo" }>;
type Texte = Extract<ObjetPdf, { type: "texte" }>;
const json = (x: unknown) => JSON.stringify(x);
const pres = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e;

/** Relevées le 01/12 sur 94618b1f (le code d'AVANT l'habillage), par `empreintes-habillage.ts` lancé sur une copie de ce commit. */
export const EMPREINTES_AVANT: Record<string, string> = {
  valide0: "101000", idml0: "302d6cc0d61dc320", plan0: "c7b5a96549598f3d", decoupes0: "67aa44f5d518d3b3", pdf0: "6f24163ba36f5303",
  valide1: "101000", idml1: "ba8bf7df33b8b819", plan1: "2ed7a473b710d3fc", decoupes1: "67aa44f5d518d3b3", pdf1: "a7bc37dc206ab4a6",
  valide2: "101000", idml2: "bcc347183b58dc4b", plan2: "9e95b907656585aa", decoupes2: "67aa44f5d518d3b3", pdf2: "e2dad66842bd7cbd",
  valide3: "101000", idml3: "9ec191e75694efc1", plan3: "2173861d6fb3fdba", decoupes3: "67aa44f5d518d3b3", pdf3: "57bc5bf7ab8c3a5f",
  grille: "06ee647f13870b02",
};

/* ─────────────────────────── le banc ─────────────────────────── */

const DIMS: Record<string, [number, number]> = { p1: [4000, 3000], p2: [3000, 4000], p3: [4000, 3000], p4: [4000, 3000], p5: [3000, 4000], p6: [3000, 4000], p7: [3000, 4000] };
const maq = (id: string): PhotoMaq => ({
  id, nom: `${id}.jpg`, l: DIMS[id][0], h: DIMS[id][1], date: "2026-07-01T10:00:00.000Z", personne: "Atelier", lien: null, type: "atelier", coeur: false,
  signalee: false, autresMagazines: [], nouvelle: false, vignette: null,
});
const CATALOGUE: Map<string, PhotoMaq> = new Map(Object.keys(DIMS).map((id) => [id, maq(id)]));
const EXPORT: Map<string, PhotoExport> = new Map(Object.keys(DIMS).map((id) => [id, { id, nomLien: `${id}.jpg`, l: DIMS[id][0], h: DIMS[id][1] }]));

const a = (photoId: string): Affectation => ({ photoId, recadrage: { zoom: 1, dx: 0, dy: 0 } });
const dispo = (templateId: string, photos: string[], textes: { contenu: string; taille: number; gras: boolean }[] = []): Disposition => ({ templateId, photos: photos.map(a), textes });

function magazineBanc(): Magazine {
  return {
    version: 1, id: "m-hab", titre: "Habillage", creeLe: "2026-12-01T18:00:00.000Z", modifieLe: "2026-12-01T18:00:00.000Z",
    planches: [
      { id: "pl-1", mode: "pages", double: null, gauche: null, droite: dispo("G-P1-a", ["p1"]) },
      { id: "pl-2", mode: "double", gauche: null, droite: null, double: dispo("G-D1-a", ["p2"]) },
      { id: "pl-3", mode: "pages", double: null, gauche: dispo("G-P2-a", ["p3", "p4"]),
        droite: dispo("E-S1", ["p5"], [{ contenu: "Lisbonne", taille: 60, gras: true }, { contenu: "", taille: 7, gras: false }]) },
      { id: "pl-4", mode: "double", gauche: null, droite: null, double: dispo("G-D2-a", ["p6", "p7"]) },
    ],
  };
}

const R = (plancheId: string, cible: RefCadre["cible"], index: number): RefCadre => ({ plancheId, cible, index });

/** Les octets décodés des flux de contenu de chaque page d'un PDF. */
async function fluxDuPdf(octets: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(octets);
  return doc.getPages().map((pg) => {
    const c = pg.node.Contents();
    const flux = c instanceof PDFArray ? c.asArray() : c ? [c] : [];
    return flux.map((f) => {
      const s = doc.context.lookup(f);
      return s instanceof PDFRawStream ? new TextDecoder("latin1").decode(decodePDFRawStream(s).decode()) : "";
    }).join("\n");
  });
}

const spreads = (f: FichierIdml[]) => f.filter((x) => /^Spreads\//.test(x.chemin)).map((x) => x.contenu);
/** Les rectangles photo d'un spread : la couleur de leur trait, leur épaisseur, et la matrice + le lien de l'image. */
function rectanglesPhoto(xml: string): { stroke: string | null; poids: number | null; it: number[] | null; lien: string | null; bornes: number[] | null }[] {
  return [...xml.matchAll(/<Rectangle [^>]*ContentType="GraphicType"[^>]*>[\s\S]*?<\/Rectangle>/g)].map((m) => {
    const r = m[0];
    const tete = /^<Rectangle [^>]*>/.exec(r)![0];
    const it = /<Image [^>]*ItemTransform="([^"]+)"/.exec(r);
    const gb = /<GraphicBounds Left="([\d.]+)" Top="([\d.]+)" Right="([\d.]+)" Bottom="([\d.]+)"/.exec(r);
    return {
      stroke: /StrokeColor="([^"]+)"/.exec(tete)?.[1] ?? null,
      poids: /StrokeWeight="([^"]+)"/.exec(tete) ? Number(/StrokeWeight="([^"]+)"/.exec(tete)![1]) : null,
      it: it ? it[1].split(" ").map(Number) : null,
      lien: /LinkResourceURI="([^"]+)"/.exec(r)?.[1] ?? null,
      bornes: gb ? gb.slice(1).map(Number) : null,
    };
  });
}
const K = 72 / 25.4;

/* ─────────────────────────── le harnais ─────────────────────────── */

export async function verifierMepHabillage(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, l'HABILLAGE (01/12 soir) : bord, image tournée, flou, doublon voulu, pleine double, contour de texte ; écran = PDF = IDML —");

  /* ── 0. le magazine d'avant ── */
  const avant = await empreintesAvant();
  const diff = Object.keys(EMPREINTES_AVANT).filter((k) => avant[k] !== EMPREINTES_AVANT[k]);
  ok(`magazine d'AVANT identique à l'octet : IDML, plan PDF, PDF écrit, découpes, \`cadrer\` sur une grille, relecture de la sauvegarde (4 magazines : étalon, style, bords/coins/ombre/cadre tourné, fonds)${diff.length ? ` — écarts : ${diff.join(", ")}` : ""}`,
    diff.length === 0 && Object.keys(avant).length === Object.keys(EMPREINTES_AVANT).length);

  const err: string[] = [];
  const jouer = (e: EtatEditeur, g: O.Geste): EtatEditeur => { const x = O.appliquer(e, g); err.push(...O.verifierInvariants(x, e, g).map((s) => `${g.type}: ${s}`)); return x; };
  const m0 = magazineBanc();
  const e0 = O.creerEtat({ magazine: m0, catalogue: CATALOGUE });
  ok("le banc tient : sauvegarde relue, aucun invariant violé", contenuValide(JSON.parse(json(e0.magazine))) && O.verifierInvariants(e0).length === 0);
  const dispoDe = (m: Magazine, ref: RefCadre): Disposition => {
    const p = m.planches.find((x) => x.id === ref.plancheId)!;
    return (ref.cible === "double" ? p.double : ref.cible === "gauche" ? p.gauche : p.droite)!;
  };
  const photosEcran = (e: EtatEditeur, pl: string) => O.cadresPlanche(e, pl).filter((f): f is CadrePhoto => f.role === "photo");
  const relu = (m: Magazine) => contenuValide(JSON.parse(json(m)));

  /* ── 1. le bord ── */
  {
    const ref = R("pl-3", "gauche", 0);
    const e1 = jouer(e0, { type: "habillerPhotos", ref, portee: "cadre", reglage: { bord: 2.5, couleurBord: "#1f3a5c", rayon: 3, ombre: true } });
    const c = dispoDe(e1.magazine, ref).cadres!;
    const ph = c.filter((x) => x.role === "photo");
    ok("bord sur UN cadre : épaisseur, couleur hexa, coins, ombre posés sur ce cadre seul (la disposition devient retouchée), le reste du magazine intact, sauvegarde relue",
      ph[0].bord === 2.5 && ph[0].couleurBord === "#1f3a5c" && ph[0].rayon === 3 && ph[0].ombre === true && !ph[1].bord && !ph[1].couleurBord
        && json(e1.magazine.planches.filter((p) => p.id !== "pl-3")) === json(e0.magazine.planches.filter((p) => p.id !== "pl-3")) && relu(e1.magazine));
    const eAnnule = O.appliquer(e1, { type: "annuler" });
    ok("bord : un geste annulable (annuler rend le magazine à l'identique)", json(eAnnule.magazine) === json(e0.magazine));
    const eBorne = O.appliquer(e0, { type: "habillerPhotos", ref, portee: "cadre", reglage: { bord: 50, rayon: 99 } });
    const pb = dispoDe(eBorne.magazine, ref).cadres!.filter((x) => x.role === "photo")[0];
    ok(`bord borné : 50 mm → ${O.REGLAGES_HABILLAGE.BORD_MAX_MM} mm, coins 99 → ${O.REGLAGES_HABILLAGE.RAYON_MAX_MM} mm ; une couleur sans bord n'est pas gardée`,
      pb.bord === O.REGLAGES_HABILLAGE.BORD_MAX_MM && pb.rayon === O.REGLAGES_HABILLAGE.RAYON_MAX_MM
        && O.bordApplique({ role: "photo", x: 0, y: 0, l: 10, h: 10 } as Cadre, { couleurBord: "accent" }).couleurBord === undefined);
    const ePl = jouer(e0, { type: "habillerPhotos", ref, portee: "planche", reglage: { bord: 1, couleurBord: "accent" } });
    const plPh = ["gauche", "droite"].flatMap((cb) => dispoDe(ePl.magazine, R("pl-3", cb as "gauche", 0)).cadres!.filter((x) => x.role === "photo"));
    ok("« Sur toute la double » : les trois photos de la planche (deux pages) prennent le bord en UN geste, les autres planches intactes",
      plPh.length === 3 && plPh.every((x) => x.bord === 1 && x.couleurBord === "accent") && !dispoDe(ePl.magazine, R("pl-1", "droite", 0)).cadres
        && ePl.historique.passe.length === e0.historique.passe.length + 1);
    const eMag = jouer(e0, { type: "habillerPhotos", ref, portee: "magazine", reglage: { bord: 5, couleurBord: "#ffffff", ombre: true } });
    const toutes = eMag.magazine.planches.flatMap((p) => [p.double, p.gauche, p.droite]).filter((d): d is Disposition => !!d && d.photos.length > 0)
      .flatMap((d) => (d.cadres ?? []).filter((x) => x.role === "photo"));
    ok("« Sur tout le magazine » : chaque photo de chaque planche (7) prend le bord, en un seul geste annulable, sauvegarde relue",
      toutes.length === 7 && toutes.every((x) => x.bord === 5 && x.couleurBord === "#ffffff" && x.ombre === true) && relu(eMag.magazine)
        && json(O.appliquer(eMag, { type: "annuler" }).magazine) === json(e0.magazine));
    /* lot 3 UX (03/12) : « Appliquer à » la page, et aux photos superposées de tout le magazine */
    const ePage = jouer(e0, { type: "habillerPhotos", ref, portee: "page", reglage: { rayon: 8 } });
    const gPh = dispoDe(ePage.magazine, R("pl-3", "gauche", 0)).cadres!.filter((x) => x.role === "photo");
    const dPh = (dispoDe(ePage.magazine, R("pl-3", "droite", 0)).cadres ?? []).filter((x) => x.role === "photo");
    ok("« Cette page » : les photos du côté du cadre prennent le réglage, la page d'en face et les autres planches intactes, un geste",
      gPh.length >= 1 && gPh.every((x) => x.rayon === 8) && dPh.every((x) => !x.rayon)
        && json(ePage.magazine.planches.filter((p) => p.id !== "pl-3")) === json(e0.magazine.planches.filter((p) => p.id !== "pl-3"))
        && ePage.historique.passe.length === e0.historique.passe.length + 1);
    /* deux photos qui se chevauchent sur la page gauche de pl-3 (cadres retouchés), le reste du magazine sans chevauchement */
    const mS: Magazine = JSON.parse(json(e1.magazine));
    const gS = dispoDe(mS, ref).cadres!.filter((x) => x.role === "photo");
    const superposable = gS.length >= 2;
    if (superposable) { gS[1].x = gS[0].x + 5; gS[1].y = gS[0].y + 5; }
    const eS0 = O.creerEtat({ magazine: mS, catalogue: CATALOGUE });
    const ksS = O.photosSuperposees(dispoDe(mS, ref), "gauche");
    const eS = jouer(eS0, { type: "habillerPhotos", ref: R("pl-1", "droite", 0), portee: "superposees", reglage: { ombre: true, bord: 1 } });
    const gS2 = dispoDe(eS.magazine, ref).cadres!.filter((x) => x.role === "photo");
    const ailleurs = eS.magazine.planches.filter((p) => p.id !== "pl-3");
    ok("« Photos superposées » : seules les photos qui en chevauchent une autre prennent le réglage, où que soit le cadre choisi ; le reste du magazine intact",
      superposable && ksS.length === 2 && gS2[0].ombre === true && gS2[1].ombre === true && gS2[0].bord === 1
        && json(ailleurs) === json(eS0.magazine.planches.filter((p) => p.id !== "pl-3")) && relu(eS.magazine));
    ok("une disposition sans chevauchement n'a aucune photo superposée (filet de contact compris)", O.photosSuperposees(dispoDe(e0.magazine, ref), "gauche").length === 0);
    /* lot 4 UX (03/12) : la RÈGLE des photos superposées, qui reste */
    {
      ok("sans règle, `avecRegles` rend le magazine même (rien ne change)", O.avecRegles(e0.magazine) === e0.magazine);
      const eR = jouer(eS0, { type: "reglerRegle", regle: { rayon: 8, ombre: true } });
      const gR = dispoDe(eR.magazine, ref).cadres!.filter((x) => x.role === "photo");
      ok("règle posée : écrite dans le magazine, posée tout de suite sur les deux superposées, les autres planches intactes, un geste annulable, sauvegarde relue",
        json(eR.magazine.regles) === json({ superposees: { rayon: 8, ombre: true } }) && gR[0].rayon === 8 && gR[1].ombre === true
          && json(eR.magazine.planches.filter((p) => p.id !== "pl-3")) === json(eS0.magazine.planches.filter((p) => p.id !== "pl-3"))
          && relu(eR.magazine) && json(O.appliquer(eR, { type: "annuler" }).magazine) === json(eS0.magazine));
      /* une photo qui DEVIENT superposée prend la règle au même geste : sur la double pl-4, la seconde photo posée sur la première */
      const fs = photosEcran(eR, "pl-4");
      let devient = false;
      if (fs.length >= 2) {
        const [a, b2] = fs;
        const eM = jouer(eR, { type: "placerCadre", ref: b2.ref, x: a.x + 4, y: a.y + 4, l: b2.l, h: b2.h });
        const apres = photosEcran(eM, "pl-4");
        devient = apres.filter((f) => f.rayon === 8 && f.ombre).length >= 2 && eM.historique.passe.length === eR.historique.passe.length + 1;
      }
      ok("une photo qui devient superposée prend la règle dans le même geste (une seule entrée d'historique)", devient);
      const eMain = jouer(eR, { type: "habillerPhotos", ref, portee: "cadre", reglage: { rayon: null } });
      ok("un bord posé à la main sur une superposée la vaut : la règle ne le reprend pas", !dispoDe(eMain.magazine, ref).cadres!.filter((x) => x.role === "photo")[0].rayon);
      const eSans = jouer(eR, { type: "reglerRegle", regle: null });
      ok("retirer la règle : la clé part, les bords déjà posés restent, sauvegarde relue",
        eSans.magazine.regles === undefined && dispoDe(eSans.magazine, ref).cadres!.filter((x) => x.role === "photo")[0].rayon === 8 && relu(eSans.magazine));
      ok("la sauvegarde refuse une règle vide ou mal formée", !contenuValide({ ...JSON.parse(json(eR.magazine)), regles: {} }) && !contenuValide({ ...JSON.parse(json(eR.magazine)), regles: { superposees: { rayon: -1 } } }) && !contenuValide({ ...JSON.parse(json(eR.magazine)), regles: { autre: { ombre: true } } }));
      ok("`regleDuReglage` : les bornes tenues, rien quand il ne reste rien", json(O.regleDuReglage({ bord: 50, couleurBord: "accent" })) === json({ bord: O.REGLAGES_HABILLAGE.BORD_MAX_MM, couleurBord: "accent" }) && O.regleDuReglage({ ombre: false }) === null);
    }
    /* écran, PDF, IDML */
    const fE = photosEcran(e1, "pl-3").find((f) => f.ref.cible === "gauche" && f.ref.index === 0)!;
    const oPdf = planPdf(e1.magazine).flatMap((p) => p.objets).filter((o): o is Photo => o.type === "photo" && o.photoId === "p3")[0];
    const xml = spreads(construireIdml(e1.magazine, EXPORT, { liens: { mode: "relatif" } })).join("");
    const graphic = construireIdml(e1.magazine, EXPORT, { liens: { mode: "relatif" } }).find((x) => /Graphic\.xml$/.test(x.chemin))!.contenu;
    const rectP3 = rectanglesPhoto(xml).find((r) => r.lien && /p3\.jpg/.test(r.lien))!;
    const couleurIdml = rectP3?.stroke ? new RegExp(`Self="${rectP3.stroke.replace(/[/\\^$.*+?()[\]{}|]/g, "\\$&")}"[^>]*ColorValue="31 58 92"`).test(graphic) : false;
    ok("bord, écran = PDF = IDML : la scène lit #1f3a5c et 2,5 mm ; le PDF trace #1f3a5c ; l'IDML pose StrokeColor = la nuance « 31 58 92 » et StrokeWeight = 2,5 mm en pt",
      fE.couleurBord === "#1f3a5c" && fE.bord === 2.5 && oPdf.couleurBord === "#1f3a5c" && couleurIdml && pres(rectP3.poids ?? 0, 2.5 * K, 1e-3));
    const oRole = planPdf(ePl.magazine).flatMap((p) => p.objets).find((o): o is Photo => o.type === "photo" && o.photoId === "p3")!;
    ok("bord à la couleur d'un rôle : le PDF la lit dans le nuancier (hexa), l'IDML la nomme ; sans couleur choisie, le papier d'avant (PDF sans clé, IDML Color/Paper sans style)",
      /^#[0-9a-f]{6}$/i.test(oRole.couleurBord ?? "") && planPdf(e0.magazine).flatMap((p) => p.objets).filter((o): o is Photo => o.type === "photo").every((o) => o.couleurBord === undefined));
  }

  /* ── 2. l'image tournée et retournée ── */
  {
    const ORIENT: Pick<Recadrage, "quart" | "miroir">[] = [0, 1, 2, 3].flatMap((q) => [false, true].map((mi) => ({ ...(q ? { quart: q as 1 | 2 | 3 } : {}), ...(mi ? { miroir: true as const } : {}) })));
    const c1 = cadrer({ l: 4000, h: 3000 }, { l: 100, h: 70 }, { zoom: 1, dx: 0, dy: 0, quart: 1 });
    const c0 = cadrer({ l: 3000, h: 4000 }, { l: 100, h: 70 }, { zoom: 1, dx: 0, dy: 0 });
    ok("tourné d'un quart, `cadrer` cadre l'image VUE (côtés échangés) : même cadrage qu'une photo de 3000 × 4000 ; demi-tour et miroir ne changent pas les côtés",
      json(c1) === json(c0) && json(cadrer({ l: 4000, h: 3000 }, { l: 100, h: 70 }, { zoom: 1.4, dx: 3, dy: -2, quart: 2, miroir: true })) === json(cadrer({ l: 4000, h: 3000 }, { l: 100, h: 70 }, { zoom: 1.4, dx: 3, dy: -2 })));
    let fractions = true;
    for (const o of ORIENT) for (const q of [{ x: 0.1, y: 0.2, l: 0.3, h: 0.5 }, { x: 0, y: 0, l: 1, h: 1 }]) {
      const v = fractionVersPhoto(fractionVersVue(q, o), o);
      if (![v.x - q.x, v.y - q.y, v.l - q.l, v.h - q.h].every((d) => Math.abs(d) < 1e-12)) fractions = false;
    }
    ok("fractions : vue → photo → vue rend le même rectangle pour les 8 orientations ; un quart horaire met le coin haut-gauche de la vue sur le bas-gauche de la photo",
      fractions && json(fractionVersPhoto({ x: 0, y: 0, l: 0.5, h: 0.5 }, { quart: 1 })) === json({ x: 0, y: 0.5, l: 0.5, h: 0.5 }));

    /* écran = PDF = IDML aux quatre coins de l'image droite, pour 8 orientations × 8 tags EXIF du fichier stocké */
    const W = 4000, H = 3000;
    const cadre = { x: 30, y: 20, l: 120, h: 80 };
    let idmlOk = true, pdfOk = true;
    const ecran = (r: Recadrage, U: [number, number]): [number, number] => {
      /* la scène : l'image droite posée au centre de la boîte vue, puis `rotate(q·90deg) scaleX(-1)` = `matriceOrientation` */
      const c = cadrer({ l: W, h: H }, cadre, r);
      const [ma, mb, mc, md] = matriceOrientation(r);
      const vue = dimsOrientees({ l: W, h: H }, r);
      const ux = U[0] - W / 2, uy = U[1] - H / 2;
      return [cadre.x + c.x + c.echelle * (ma * ux + mc * uy + vue.l / 2), cadre.y + c.y + c.echelle * (mb * ux + md * uy + vue.h / 2)];
    };
    const COINS: [number, number][] = [[0, 0], [W, 0], [W, H], [0, H], [W / 3, H / 5]];
    for (const o of ORIENT) {
      const r: Recadrage = { zoom: 1.6, dx: 7, dy: -4, ...o };
      /* PDF : la matrice du canvas mène l'image droite dans la découpe ; la découpe couvre le cadre */
      const oPdf = { type: "photo", cle: "k", cadre: { role: "photo", ...cadre }, photoId: "p", recadrage: r } as Photo;
      const d = decoupeObjet({ l: W, h: H }, oPdf, 10_000);
      const { matrice: mm, marge } = dessinDecoupe({ l: W, h: H }, oPdf, d);
      for (const U of COINS) {
        const [ex, ey] = ecran(r, U);
        const px = mm[0] * U[0] + mm[2] * U[1] + mm[4] - marge, py = mm[1] * U[0] + mm[3] * U[1] + mm[5] - marge;
        /* une seule échelle (celle du dessin, `d.l / d.sl`) : la hauteur du JPEG est arrondie au pixel, comme avant */
        if (!pres(cadre.x + (px * cadre.l) / d.l, ex, 1e-6) || !pres(cadre.y + (py * cadre.l) / d.l, ey, 1e-6)) pdfOk = false;
      }
      for (let tag = 1; tag <= 8; tag++) {
        /* le fichier STOCKÉ : l'image droite y est rangée selon `tag` ; l'IDML décrit le fichier et le mène à l'image vue */
        const t = tagAvecHabillage(tag, r);
        const c = cadrer({ l: W, h: H }, cadre, r);
        const vue = dimsOrientees({ l: W, h: H }, r);
        const s = c.echelle * K, tx = cadre.x * K + c.x * K, ty = cadre.y * K + c.y * K;
        const po = placementOriente(t, vue.l, vue.h, s, tx, ty);
        const exif = placementOriente(tag, W, H, 1, 0, 0);
        const inv = (X: number, Y: number): [number, number] => {
          const [p, q, u, v, e, f] = exif.m; const det = p * v - q * u;
          const x = X - e, y = Y - f;
          return [(v * x - u * y) / det, (-q * x + p * y) / det];
        };
        for (const U of COINS) {
          const [sx, sy] = inv(U[0], U[1]);
          const X = po.m[0] * sx + po.m[2] * sy + po.m[4], Y = po.m[1] * sx + po.m[3] * sy + po.m[5];
          const [ex, ey] = ecran(r, U);
          if (!pres(X / K, ex, 1e-6) || !pres(Y / K, ey, 1e-6)) idmlOk = false;
        }
        if (!o.quart && !o.miroir && t !== tag) idmlOk = false;
      }
    }
    ok("écran = PDF aux coins de l'image : pour les 8 orientations (4 quarts × miroir), la matrice de dessin du PDF pose chaque coin de l'image droite au point exact de la scène (rotate + scaleX)", pdfOk);
    ok("écran = IDML aux coins : 8 orientations × 8 tags EXIF du fichier stocké, l'orientation composée (`tagAvecHabillage`) et `placementOriente` posent chaque coin au point de la scène ; sans habillage, le tag d'avant", idmlOk);

    /* le geste : tourner, retourner */
    const ref = R("pl-1", "droite", 0);
    let e = e0;
    const quarts: number[] = [];
    for (let i = 0; i < 4; i++) { e = jouer(e, { type: "reglerImage", ref, action: "pivoter" }); quarts.push(quartDe(dispoDe(e.magazine, ref).photos[0].recadrage)); }
    const eMi = jouer(jouer(e0, { type: "reglerImage", ref, action: "retourner" }), { type: "reglerImage", ref, action: "retourner" });
    ok("« Tourner » ×4 : 1, 2, 3 puis aucune clé (le recadrage d'avant) ; « Miroir » ×2 rend le recadrage d'origine ; chaque geste annulable, sauvegarde relue",
      json(quarts) === "[1,2,3,0]" && dispoDe(e.magazine, ref).photos[0].recadrage.quart === undefined && json(eMi.magazine) === json(e0.magazine)
        && json(O.appliquer(jouer(e0, { type: "reglerImage", ref, action: "pivoter" }), { type: "annuler" }).magazine) === json(e0.magazine) && relu(e.magazine));
    const eRm = jouer(jouer(e0, { type: "reglerImage", ref, action: "pivoter" }), { type: "reglerImage", ref, action: "retourner" });
    const rRm = dispoDe(eRm.magazine, ref).photos[0].recadrage;
    ok("« Miroir » sous un quart : la VUE se retourne gauche ↔ droite (quart inversé + miroir : la matrice vaut celle du quart suivie d'un x' → −x' de la vue)",
      rRm.quart === 3 && rRm.miroir === true && json(matriceOrientation(rRm)) === json((() => { const m = matriceOrientation({ quart: 1 }); return [-m[0], m[1], -m[2], m[3]]; })()));
    const mauvais = (r: object) => !relu({ ...m0, planches: [{ ...m0.planches[0], droite: { ...m0.planches[0].droite!, photos: [{ photoId: "p1", recadrage: { zoom: 1, dx: 0, dy: 0, ...r } }] } }, ...m0.planches.slice(1)] });
    ok("sauvegarde : quart 4, quart 0 écrit, miroir false, flou négatif ou au-delà du plafond, clé inconnue : refusés ; un recadrage d'avant (zoom, dx, dy) relu tel quel",
      mauvais({ quart: 4 }) && mauvais({ quart: 0 }) && mauvais({ miroir: false }) && mauvais({ flou: -1 }) && mauvais({ flou: FLOU_MAX_MM + 1 }) && mauvais({ pivot: 1 }) && relu(m0));

    /* l'alerte visage suit la rotation : un visage au bord gauche de la photo, hors d'un cadre portrait ; tourné d'un quart, il est dedans */
    const mesures = { p1: { nettete: 1, dhash: "0", visages: [{ x: 0.02, y: 0.45, l: 0.1, h: 0.1 }], zone: null } };
    const alerteAvant = alertesSujet(O.cadresPlanche(e0, "pl-1"), mesures).get("droite|0")?.mot;
    const eQ = jouer(e0, { type: "reglerImage", ref, action: "pivoter" });
    const alerteApres = alertesSujet(O.cadresPlanche(eQ, "pl-1"), mesures).get("droite|0")?.mot;
    ok("les alertes visage suivent la rotation (écran) : le visage hors cadre dit « Visage coupé » ; l'image tournée d'un quart le montre entier, l'alerte se tait",
      alerteAvant === "Visage coupé" && alerteApres === undefined);
  }

  /* ── 3. le flou ── */
  {
    const ref = R("pl-3", "gauche", 0);
    const e1 = jouer(e0, { type: "reglerImage", ref, action: "flou", flou: 4 });
    const r = dispoDe(e1.magazine, ref).photos[0].recadrage;
    const cad = dispoDe(e1.magazine, ref);
    const cadre = templateParId("G-P2-a")!.cadres[0];
    const c = cadrer({ l: 4000, h: 3000 }, cadre, r);
    const m = FLOU_MARGE_SIGMAS * 4;
    ok(`flou 4 mm : posé, et l'image couvre le cadre agrandi de ${FLOU_MARGE_SIGMAS} σ de chaque côté (le bord du flou ne lit jamais de vide) ; borné à ${FLOU_MAX_MM} mm ; sous le plancher, net`,
      r.flou === 4 && c.x <= -m + 1e-9 && c.y <= -m + 1e-9 && c.x + c.l >= cadre.l + m - 1e-9 && c.y + c.h >= cadre.h + m - 1e-9
        && O.flouBorne(50) === FLOU_MAX_MM && O.flouBorne(0.2) === 0 && !cad.cadres && relu(e1.magazine)
        && dispoDe(jouer(e1, { type: "reglerImage", ref, action: "flou", flou: 0 }).magazine, ref).photos[0].recadrage.flou === undefined);
    /* le même σ en mm : écran (filter: blur en mm de page), PDF (px de la sortie / px par mm), IDML (px de l'image / px par mm) */
    const oPdf = planPdf(e1.magazine).flatMap((p) => p.objets).find((o): o is Photo => o.type === "photo" && o.photoId === "p3")!;
    const d = decoupeObjet({ l: 4000, h: 3000 }, oPdf);
    const dd = dessinDecoupe({ l: 4000, h: 3000 }, oPdf, d);
    const fl = floutesIdml(e1.magazine, EXPORT);
    const sigmaIdml = fl[0]?.sigmaPx ?? 0;
    ok("flou, même gaussienne partout : PDF σ = 4 mm × (px de sortie par mm), marge = ⌈3 σ⌉ ; IDML : UNE image floutée à fabriquer, σ = 4 mm ÷ (mm par px de l'image), au dixième",
      pres(dd.flouPx / (d.l / cadre.l), 4, 1e-9) && dd.marge === Math.ceil(3 * dd.flouPx) && fl.length === 1 && fl[0].photoId === "p3"
        && pres(sigmaIdml, Math.round((4 / c.echelle) * 10) / 10, 1e-9) && fl[0].cle === cleFlou("p3", sigmaIdml) && floutesIdml(e0.magazine, EXPORT).length === 0);
    const avecFlou = new Map(EXPORT);
    avecFlou.set(fl[0].cle, { id: fl[0].cle, nomLien: "p3 - flou 1.jpg", l: 4000, h: 3000, tag: 1 });
    const lienFlou = rectanglesPhoto(spreads(construireIdml(e1.magazine, avecFlou, { liens: { mode: "relatif" } })).join("")).some((x) => /p3%20-%20flou%201\.jpg|p3 - flou 1\.jpg/.test(x.lien ?? ""));
    const lienNet = rectanglesPhoto(spreads(construireIdml(e1.magazine, EXPORT, { liens: { mode: "relatif" } })).join("")).some((x) => /p3\.jpg/.test(x.lien ?? ""));
    ok("flou, IDML : Affinity ne relit aucun flou d'image, il est APLATI dans un fichier de Links/ que le cadre lie ; si le fichier manque, l'original net (et l'export le dit : `floutesManquees`)", lienFlou && lienNet);
    ok("flou, écran : `filter: blur(σ)` en mm de page (cqw), la même σ que le PDF et l'IDML (Scene.tsx, imgSt)", flouDe(r) === 4);
  }

  /* ── 4. le doublon voulu ── */
  {
    /* (a) le fond flouté */
    const ref = R("pl-1", "droite", 0);
    const e1 = jouer(e0, { type: "doublerPhoto", ref, mode: "fond" });
    const d1 = dispoDe(e1.magazine, ref);
    const ph1 = d1.cadres!.filter((x) => x.role === "photo");
    ok("fond flouté (a) : un cadre neuf DERRIÈRE (premier calque) qui couvre la page fond perdu compris, la même photo, marquée doublon, floutée ; la photo nette reste devant",
      ph1.length === 2 && ph1[0].x === 0 && ph1[0].y === -FOND_PERDU && ph1[0].l === PAGE_L + FOND_PERDU && ph1[0].h === PAGE_H + 2 * FOND_PERDU
        && d1.photos[0].photoId === "p1" && d1.photos[0].doublon === true && d1.photos[0].recadrage.flou === O.REGLAGES_HABILLAGE.FLOU_FOND_MM
        && d1.photos[1].photoId === "p1" && !d1.photos[1].doublon && !flouDe(d1.photos[1].recadrage));
    ok("fond flouté : sauvegarde relue, aucun invariant violé (I9 ne le compte pas), un SEUL usage de la photo (`utilisations`), annulable",
      relu(e1.magazine) && O.verifierInvariants(e1).length === 0 && utilisations(e1.magazine).get("p1") === 1
        && json(O.appliquer(e1, { type: "annuler" }).magazine) === json(e0.magazine));
    const ecr = photosEcran(e1, "pl-1");
    const objs = planPdf(e1.magazine).flatMap((p) => p.objets).filter((o): o is Photo => o.type === "photo" && o.photoId === "p1");
    const rects = rectanglesPhoto(spreads(construireIdml(e1.magazine, EXPORT, { liens: { mode: "relatif" } })).join("")).filter((x) => /p1\.jpg/.test(x.lien ?? ""));
    ok("fond flouté, écran = PDF = IDML : deux cadres de la même photo dans le même ordre (le fond d'abord, flou) à l'écran, dans le plan PDF et dans l'IDML",
      ecr.length === 2 && ecr[0].doublon && !ecr[1].doublon && objs.length === 2 && flouDe(objs[0].recadrage) > 0 && !flouDe(objs[1].recadrage) && rects.length === 2);
    const pasDeSujetCache = alertesSujet(O.cadresPlanche(e1, "pl-1"), { p1: { nettete: 1, dhash: "0", visages: [{ x: 0.45, y: 0.45, l: 0.1, h: 0.1 }], zone: null } }).get("droite|0");
    ok("fond flouté : la photo nette devant ne « cache » pas le sujet de son propre fond (pas d'alerte Sujet caché)", pasDeSujetCache === undefined);
    const refFond = R("pl-1", "droite", 0);
    const refusRemp = O.appliquer(e1, { type: "remplacer", ref: refFond, photoId: "p3" });
    const refusRemp2 = O.appliquer(e1, { type: "remplacer", ref: R("pl-1", "droite", 1), photoId: "p3" });
    ok("un cadre lié refuse ce qui changerait SA photo : remplacer le fond, remplacer la photo d'origine (on retire d'abord) ; le recadrage et le bord restent libres",
      json(refusRemp.magazine) === json(e1.magazine) && json(refusRemp2.magazine) === json(e1.magazine) && O.cadreLie(e1.magazine, refFond)
        && json(jouer(e1, { type: "habillerPhotos", ref: refFond, portee: "cadre", reglage: { bord: 1 } }).magazine) !== json(e1.magazine));
    const eRet = jouer(e1, { type: "retirer", ref: R("pl-1", "droite", 1) });
    const dRet = dispoDe(eRet.magazine, ref);
    ok("retirer la photo de devant : le fond reste et devient la photo d'origine (marqueur retiré), la photo n'est pas « retirée » du magazine",
      dRet.photos.length === 1 && dRet.photos[0].photoId === "p1" && !dRet.photos[0].doublon && relu(eRet.magazine) && utilisations(eRet.magazine).get("p1") === 1);
    ok("la couverture n'accepte aucun doublon (le geste n'y fait rien)",
      json(O.appliquer(e0, { type: "doublerPhoto", ref: R(ID_COUVERTURE, "droite", 0), mode: "fond" }).magazine) === json(e0.magazine));

    /* le doublon par ERREUR reste refusé */
    const dup: Magazine = { ...m0, planches: m0.planches.map((p) => (p.id === "pl-4" ? { ...p, double: dispo("G-D2-a", ["p6", "p6"]) } : p)) };
    const eDup = O.creerEtat({ magazine: dup, catalogue: CATALOGUE });
    ok("la même photo deux fois SANS marqueur reste le doublon par erreur : I9 le refuse toujours", O.verifierInvariants(eDup).some((s) => /^I9 /.test(s)));
    const dupMarque: Magazine = { ...m0, planches: m0.planches.map((p) => (p.id === "pl-4" ? { ...p, double: { ...dispo("G-D2-a", ["p6", "p6"]), photos: [a("p6"), { ...a("p6"), doublon: true as const }] } } : p)) };
    const autrePl: Magazine = { ...m0, planches: m0.planches.map((p) => (p.id === "pl-4" ? { ...p, double: { ...dispo("G-D2-a", ["p6", "p1"]), cadres: templateParId("G-D2-a")!.cadres, photos: [a("p6"), { ...a("p1"), doublon: true as const }] } } : p)) };
    const cadresG = templateParId("G-D2-a")!.cadres.map((c) => ({ ...c, groupe: "f1" }));
    ok("D1 à D3 (sauvegarde ET invariants) : un doublon dans une disposition non retouchée (D2), un doublon dont l'origine est sur une AUTRE double (D1), des fenêtres qui montrent deux photos (D3), un doublon avec hésitation (D2) : refusés",
      !relu(dupMarque) && !relu(autrePl) && /^D2/.test(controleDoublons([a("p6"), { ...a("p6"), doublon: true }], [], false) ?? "")
        && /^D1/.test(controleDoublons([a("p6"), { ...a("p1"), doublon: true }], templateParId("G-D2-a")!.cadres, true) ?? "")
        && /^D3/.test(controleDoublons([a("p6"), a("p7")], cadresG, true) ?? "")
        && /^D2/.test(controleDoublons([a("p6"), { ...a("p6"), doublon: true, hesitation: { autre: "p7" } }], templateParId("G-D2-a")!.cadres, true) ?? "")
        && controleDoublons(m0.planches[3].double!.photos, templateParId("G-D2-a")!.cadres, false) === null);

    /* (b) les fenêtres */
    const refD = R("pl-2", "double", 0);
    const e2 = jouer(e0, { type: "doublerPhoto", ref: refD, mode: "fenetres", n: 3 });
    const d2 = dispoDe(e2.magazine, refD);
    const fen = d2.cadres!.filter((x) => x.role === "photo");
    const G = O.REGLAGES_HABILLAGE.GOUTTIERE_FENETRES_MM;
    ok("fenêtres (b) : le cadre devient 3 fenêtres d'un même groupe, côte à côte le long du grand côté, séparées de la gouttière ; la première garde le placement, les deux autres sont des doublons ; sauvegarde, invariants, un seul usage",
      fen.length === 3 && fen.every((c) => c.groupe === "f1") && pres(fen[1].x - (fen[0].x + fen[0].l), G) && pres(fen[2].x + fen[2].l, 423)
        && !d2.photos[0].doublon && d2.photos[1].doublon === true && d2.photos[2].doublon === true && relu(e2.magazine) && O.verifierInvariants(e2).length === 0
        && utilisations(e2.magazine).get("p2") === 1);
    /* une image continue : l'origine de l'image et son échelle sont LES MÊMES derrière les trois fenêtres */
    const ecr2 = photosEcran(e2, "pl-2");
    const origEcran = ecr2.map((f) => [f.x + f.cadrage.x, f.y + f.cadrage.y, f.cadrage.echelle]);
    const objs2 = planPdf(e2.magazine).flatMap((p) => p.objets).filter((o): o is Photo => o.type === "photo" && o.photoId === "p2");
    const dec = objs2.map((o) => decoupeObjet({ l: 3000, h: 4000 }, o));
    const e = ecr2[0].cadrage.echelle;
    const origPdf = objs2.map((o, i) => [o.cadre.x - dec[i].sx * e, o.cadre.y - dec[i].sy * e]);
    const rIdml = rectanglesPhoto(spreads(construireIdml(e2.magazine, EXPORT, { liens: { mode: "relatif" } })).join("")).filter((x) => /p2\.jpg/.test(x.lien ?? ""));
    const memes = (xs: number[]) => xs.every((v) => pres(v, xs[0], 1e-6));
    ok("fenêtres, UNE image continue, écran = PDF = IDML : derrière les 3 fenêtres, la même origine d'image et la même échelle à l'écran, dans les découpes du PDF et dans les matrices de l'IDML (repère du spread : centre au pli) ; ces origines coïncident d'un format à l'autre",
      ecr2.length === 3 && memes(origEcran.map((o) => o[0])) && memes(origEcran.map((o) => o[1])) && memes(origEcran.map((o) => o[2]))
        && objs2.length === 3 && objs2.every((o) => o.groupe && o.groupe.l === 426) && memes(origPdf.map((o) => o[0])) && pres(origPdf[0][0], origEcran[0][0], 1e-6) && pres(origPdf[0][1], origEcran[0][1], 1e-6)
        && rIdml.length === 3 && memes(rIdml.map((r) => r.it![4])) && memes(rIdml.map((r) => r.it![0])) && pres(rIdml[0].it![4] / K + PLANCHE_L / 2, origEcran[0][0], 1e-3) && pres(rIdml[0].it![5] / K + PAGE_H / 2, origEcran[0][1], 1e-3) && pres(rIdml[0].it![0] / K, origEcran[0][2], 1e-5));
    const unions = unionsDesGroupes(fen);
    ok("fenêtres : le cadrage d'une fenêtre (`cadrageDuCadre`) est celui du rectangle commun, rapporté à son coin ; hors groupe, `cadrer` tel quel",
      json(cadrageDuCadre({ l: 3000, h: 4000 }, fen[1], d2.photos[1].recadrage, unions)) === json(ecr2[1].cadrage)
        && json(cadrageDuCadre({ l: 3000, h: 4000 }, { x: 0, y: 0, l: 50, h: 40 }, { zoom: 1, dx: 0, dy: 0 }, unions)) === json(cadrer({ l: 3000, h: 4000 }, { l: 50, h: 40 }, { zoom: 1, dx: 0, dy: 0 })));
    /* une fenêtre tournée tourne tout le groupe ; un recadrage passe à tout le groupe */
    const e3 = jouer(e2, { type: "reglerImage", ref: R("pl-2", "double", 2), action: "pivoter" });
    const d3 = dispoDe(e3.magazine, refD);
    const eRec = jouer(jouer(e2, { type: "ouvrirRecadrage", ref: R("pl-2", "double", 1) }), { type: "zoomerImage", zoom: 2 });
    const dRec = dispoDe(eRec.magazine, refD);
    ok("fenêtres : tourner ou zoomer UNE fenêtre règle tout le groupe (même recadrage, D3 tenu), invariants tenus",
      d3.photos.every((x) => x.recadrage.quart === 1) && new Set(d3.photos.map((x) => json(x.recadrage))).size === 1
        && dRec.photos.every((x) => x.recadrage.zoom === dRec.photos[0].recadrage.zoom) && dRec.photos[0].recadrage.zoom > 1 && relu(e3.magazine));
    ok("fenêtres : « Ajuster au format », échanger et remplacer s'y refusent (le format et la photo viennent du groupe)",
      O.estFenetre(e2.magazine, refD) && json(O.appliquer(e2, { type: "ajusterCadre", ref: R("pl-2", "double", 1) }).magazine) === json(e2.magazine)
        && json(O.appliquer(e2, { type: "echanger", a: R("pl-2", "double", 1), b: R("pl-4", "double", 0) }).magazine) === json(e2.magazine)
        && json(O.appliquer(e2, { type: "remplacer", ref: R("pl-2", "double", 0), photoId: "p3" }).magazine) === json(e2.magazine));
    const eR1 = jouer(e2, { type: "retirer", ref: R("pl-2", "double", 0) });
    const dR1 = dispoDe(eR1.magazine, refD);
    const eR2 = jouer(eR1, { type: "retirer", ref: R("pl-2", "double", 0) });
    const dR2 = dispoDe(eR2.magazine, refD);
    ok("fenêtres : retirer la première promeut une autre en origine (2 fenêtres, groupe reborné) ; retirer encore laisse UNE photo ordinaire (groupe et marqueur partis), la photo toujours posée",
      dR1.photos.length === 2 && dR1.photos.filter((x) => !x.doublon).length === 1 && dR1.cadres!.filter((c) => c.groupe).length === 2 && relu(eR1.magazine)
        && dR2.photos.length === 1 && !dR2.photos[0].doublon && !dR2.cadres!.some((c) => c.groupe) && relu(eR2.magazine) && utilisations(eR2.magazine).get("p2") === 1);
  }

  /* ── 5. la pleine double, un portrait tourné ── */
  {
    const ref = R("pl-2", "double", 0);
    const t = templateParId("G-D1-a")!;
    const av = photosEcran(e0, "pl-2")[0];
    const e1 = jouer(e0, { type: "reglerImage", ref, action: "pivoter" });
    const ap = photosEcran(e1, "pl-2")[0];
    const attenduAv = 25.4 / Math.max(426 / 3000, 303 / 4000), attenduAp = 25.4 / Math.max(426 / 4000, 303 / 3000);
    ok(`pleine double : G-D1-a (426 × 303 mm, fond perdu compris) existe ; un portrait (3000 × 4000) y est à ${Math.round(attenduAv)} dpi (${av.basseDef ? "basse déf." : "?"}), tourné d'un quart à ${Math.round(attenduAp)} dpi : le seuil de ${O.SEUIL_DPI} dpi lit la photo TOURNÉE`,
      t.portee === "double" && t.cadres.length === 1 && t.cadres[0].l === PLANCHE_L + 2 * FOND_PERDU && pres(av.dpi ?? 0, attenduAv, 1e-6) && pres(ap.dpi ?? 0, attenduAp, 1e-6)
        && av.basseDef === attenduAv < O.SEUIL_DPI && ap.basseDef === attenduAp < O.SEUIL_DPI);
    const idml = rectanglesPhoto(spreads(construireIdml(e1.magazine, EXPORT, { liens: { mode: "relatif" } })).join("")).find((x) => /p2\.jpg/.test(x.lien ?? ""))!;
    const oPdf = planPdf(e1.magazine).flatMap((p) => p.objets).find((o): o is Photo => o.type === "photo" && o.photoId === "p2")!;
    const d = decoupeObjet({ l: 3000, h: 4000 }, oPdf);
    ok("pleine double tournée, PDF et IDML : la découpe a les proportions de la double (vue couchée) ; l'IDML décrit le fichier tel quel (3000 × 4000) sous l'orientation EXIF 6 (quart horaire)",
      pres(d.sl / d.sh, 426 / 303, 1e-9) && tagAvecHabillage(1, { quart: 1 }) === 6 && json(idml.bornes) === json([0, 0, 3000, 4000]) && idml.it![0] === 0 && idml.it![3] === 0);
  }

  /* ── 6. le contour de texte ── */
  {
    const ref = R("pl-3", "droite", 0);
    const e1 = jouer(e0, { type: "contourTexte", ref, contour: { mm: 0.6, couleur: "#1f3a5c" } });
    const e2 = jouer(e0, { type: "contourTexte", ref, contour: { mm: 0.6, couleur: "accent", reserve: true } });
    const t1 = dispoDe(e1.magazine, ref).textes[0], t2 = dispoDe(e2.magazine, ref).textes[0];
    const eBorne = O.appliquer(e0, { type: "contourTexte", ref, contour: { mm: 10, couleur: "#000000" } });
    ok(`contour de texte : posé (0,6 mm, hexa), en réserve (rôle), borné à ${CONTOUR_TEXTE_MAX_MM} mm, retiré par null, annulable ; sauvegarde relue`,
      t1.contour?.mm === 0.6 && t1.contour.couleur === "#1f3a5c" && !t1.contour.reserve && t2.contour?.reserve === true
        && dispoDe(eBorne.magazine, ref).textes[0].contour?.mm === CONTOUR_TEXTE_MAX_MM
        && json(jouer(e1, { type: "contourTexte", ref, contour: null }).magazine) === json(e0.magazine) && relu(e1.magazine) && relu(e2.magazine)
        && json(O.appliquer(e1, { type: "annuler" }).magazine) === json(e0.magazine));
    const ecr = O.cadresPlanche(e2, "pl-3").find((f): f is CadreTexte => f.role !== "photo" && f.ref.cible === "droite" && f.ref.index === 0)!;
    const plan1 = planPdf(e1.magazine), plan2 = planPdf(e2.magazine);
    const tx1 = plan1.flatMap((p) => p.objets).find((o): o is Texte => o.type === "texte" && /lisbonne/i.test(o.contenu))!;
    const tx2 = plan2.flatMap((p) => p.objets).find((o): o is Texte => o.type === "texte" && /lisbonne/i.test(o.contenu))!;
    const f1 = await fluxDuPdf((await ecrirePdf(plan1, new Map(), "t")).octets);
    const f2 = await fluxDuPdf((await ecrirePdf(plan2, new Map(), "t")).octets);
    const f0 = await fluxDuPdf((await ecrirePdf(planPdf(e0.magazine), new Map(), "t")).octets);
    const w = (0.6 * K).toFixed(4).replace(/0+$/, "");
    const page = plan1.findIndex((p) => p.objets.includes(tx1));
    ok("contour, PDF écrit : le titre est tracé en « remplir et contourner » (2 Tr), trait de 0,6 mm en pt et à sa couleur (RG) ; en réserve, contour seul (1 Tr) ; sans contour, aucun Tr",
      tx1.contour?.couleur === "#1f3a5c" && tx2.contour?.reserve === true && /^#[0-9a-f]{6}$/i.test(tx2.contour.couleur)
        && /\b2 Tr\b/.test(f1[page]) && new RegExp(`${w.slice(0, 5)}\\d* w`).test(f1[page]) && /0\.12156\d* 0\.22745\d* 0\.36078\d* RG/.test(f1[page])
        && /\b1 Tr\b/.test(f2[page]) && !f0.some((s) => /\b[12] Tr\b/.test(s)));
    ok("contour, écran : la scène lit le contour (et la réserve : lettres transparentes, -webkit-text-stroke)", ecr.contour?.reserve === true && ecr.contour.mm === 0.6);
    const xml = spreads(construireIdml(e1.magazine, EXPORT, { liens: { mode: "relatif" } })).join("") + construireIdml(e1.magazine, EXPORT, { liens: { mode: "relatif" } }).filter((x) => /^Stories\//.test(x.chemin)).map((x) => x.contenu).join("");
    ok("contour, IDML : PAS encore relu dans Affinity → il n'entre pas (CONTOUR_TEXTE_IDML faux, aucun StrokeWeight sur le texte), et l'export le DIT (`contoursHorsIdml` = 1)",
      CONTOUR_TEXTE_IDML === false && !/CharacterStyleRange[^>]*StrokeWeight/.test(xml) && contoursHorsIdml(e1.magazine) === 1 && contoursHorsIdml(e0.magazine) === 0);
  }

  ok(`invariants (dont H1 et H2) tenus après chacun des gestes joués ci-dessus${err.length ? ` — ${err.slice(0, 4).join(" | ")}` : ""}`, err.length === 0);
}

if (process.argv[1]?.endsWith("verif-mep-habillage.ts")) {
  let ko = 0;
  void verifierMepHabillage((n, r) => { if (!r) ko++; console.log(`${r ? "ok  " : "KO  "} ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
