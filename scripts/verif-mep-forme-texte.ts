/**
 * LA FORME D'UN TEXTE (02/12), lancé par `verif-atelier.ts` (se lance aussi seul). Sans base, sans réseau, sans photo réelle.
 * Chaque geste de texte est prouvé de la donnée à l'export : la donnée (bornée, normalisée, relue par la sauvegarde), le geste pur
 * (`formerTexte`, une entrée, annulable, invariants tenus), l'ÉCRAN (le sélecteur que la scène lit et le style CSS qu'elle pose),
 * le PDF (le plan, puis l'opérateur écrit) et l'IDML (le XML écrit), ou ce que l'IDML ne porte pas, et que l'export dit.
 *   0. un magazine d'AVANT sort identique à l'octet (les empreintes de l'habillage, relevées avant lui) ;
 *   1. la donnée : bornes, pas, neutres retirés, relecture exacte, police du catalogue seulement ;
 *   2. le geste : forme, police, contour et plan en UNE entrée ; annuler ; retirer ; couverture refusée ; le plan derrière / devant ;
 *   3. écran = PDF = IDML, geste par geste : échelle X, échelle Y, approche, interligne, biais, vertical, casse, empilé, alignement, calage ;
 *   4. le titre ajusté dans sa boîte virtuelle : le même corps aux trois ;
 *   5. la police d'un texte : les 35 facettes du catalogue embarquées dans le PDF, nommées dans l'IDML ;
 *   6. les dispositions : un catalogue de données, proposées selon le texte et la page, appliquées puis rendues ;
 *   7. la lisibilité : « Trop petit », « Hors page », rien n'est bloqué ;
 *   8. la couverture (29/12) : l'écran lit la police et la forme d'un texte comme le PDF ; sans elles, le style d'avant.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFArray, PDFDocument, PDFRawStream, StandardFonts, decodePDFRawStream } from "pdf-lib";
import * as O from "@/lib/mise-en-page/editeur";
import type { CadreTexte, EtatEditeur, PhotoMaq } from "@/lib/mise-en-page/editeur";
import type { Disposition, Magazine, RefCadre, TexteCadre } from "@/lib/mise-en-page/magazine";
import { PLANCHE_L, PT_PAR_MM } from "@/lib/mise-en-page/geometrie";
import { clePolice, ecrirePdf, planPdf, planPdfCouverture, policesDuPlan, type ObjetPdf } from "@/lib/mise-en-page/pdf";
import { construireIdml, formesHorsIdml, famillesDesTextes, type FichierIdml, type PhotoExport } from "@/lib/mise-en-page/idml";
import { contenuValide } from "@/lib/mise-en-page/sauvegarde";
import { ID_COUVERTURE, couvertureNeuve, couverturePourExport } from "@/lib/mise-en-page/couverture";
import { COULEURS_ORIGINE } from "@/lib/mise-en-page/nuancier";
import { REGLAGES_TITRE, nomFichierPolice, paireParId, styleDePaire, texteStyle, texteTypo, type StyleMagazine } from "@/lib/mise-en-page/style";
import {
  BORNES_FORME, ECHELLE_TEXTE_IDML, INTERLIGNE_TEXTE_IDML, REGLAGES_LISIBILITE, alertesForme, contenuForme, empiler, facettesCatalogue,
  formeValide, normaliserForme, policeTexteValide, posesDesLignes, type FormeDuTexte,
} from "@/lib/mise-en-page/formeTexte";
import { DISPOSITIONS_TEXTE, REGLAGES_DISPOSITIONS, contexteDuTexte, dispositionsPour, reglageDeDisposition, sortDeLaPage } from "@/lib/mise-en-page/dispositionsTexte";
import { styleBoiteForme } from "@/app/admin/atelier/mise-en-page/[id]/formeEcran";
import { empreintesAvant } from "./empreintes-habillage";
import { EMPREINTES_AVANT } from "./verif-mep-habillage";

type Ok = (nom: string, reussi: boolean) => void;
type Texte = Extract<ObjetPdf, { type: "texte" }>;
const json = (x: unknown) => JSON.stringify(x);
const pres = (a: number, b: number, e = 1e-6) => Math.abs(a - b) <= e;
const K = PT_PAR_MM;

/* ─────────────────────────── le banc ─────────────────────────── */

const DIMS: Record<string, [number, number]> = { p1: [4000, 3000], p2: [3000, 4000], p3: [3000, 4000] };
const maq = (id: string): PhotoMaq => ({
  id, nom: `${id}.jpg`, l: DIMS[id][0], h: DIMS[id][1], date: "2026-07-01T10:00:00.000Z", personne: "Atelier", lien: null, type: "atelier", coeur: false,
  signalee: false, autresMagazines: [], nouvelle: false, vignette: null,
});
const CATALOGUE: Map<string, PhotoMaq> = new Map(Object.keys(DIMS).map((id) => [id, maq(id)]));
const EXPORT: Map<string, PhotoExport> = new Map(Object.keys(DIMS).map((id) => [id, { id, nomLien: `${id}.jpg`, l: DIMS[id][0], h: DIMS[id][1] }]));
const af = (photoId: string) => ({ photoId, recadrage: { zoom: 1, dx: 0, dy: 0 } });

/** La page droite de pl-2 : une photo, un TITRE qui la recoupe à moitié (devant elle), un chapeau sur le blanc. Repère page droite. */
const droiteRetouchee = (titre: TexteCadre, chapeau: TexteCadre): Disposition => ({
  templateId: "G-P1-a", photos: [af("p3")], textes: [titre, chapeau],
  cadres: [
    { role: "photo", x: 70, y: 60, l: 130, h: 200 },
    { role: "titre", x: 10, y: 120, l: 120, h: 60, taille: 48, gras: true },
    { role: "texte", x: 20, y: 20, l: 170, h: 30, taille: 10, gras: false },
  ],
});

function magazineBanc(style?: StyleMagazine, titre = "Madère"): Magazine {
  return {
    version: 1, id: "m-forme", titre: "Forme", creeLe: "2026-12-02T10:00:00.000Z", modifieLe: "2026-12-02T10:00:00.000Z",
    planches: [
      { id: "pl-1", mode: "pages", double: null, gauche: null, droite: { templateId: "G-P1-a", photos: [af("p1")], textes: [] } },
      { id: "pl-2", mode: "pages", double: null,
        gauche: { templateId: "E-S1", photos: [af("p2")], textes: [{ contenu: "Lisbonne", taille: 60, gras: true }, { contenu: "Été 2026", taille: 7, gras: false }] },
        droite: droiteRetouchee({ contenu: titre, taille: 48, gras: true }, { contenu: "Une semaine entre les falaises et la mer, à pied et en bateau.", taille: 10, gras: false }) },
    ],
    ...(style ? { style } : {}),
  };
}

const R = (plancheId: string, cible: RefCadre["cible"], index: number): RefCadre => ({ plancheId, cible, index });
const dispoDe = (m: Magazine, ref: RefCadre): Disposition => {
  const p = m.planches.find((x) => x.id === ref.plancheId)!;
  return (ref.cible === "double" ? p.double : ref.cible === "gauche" ? p.gauche : p.droite)!;
};

async function fluxDuPdf(octets: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(octets);
  return doc.getPages().map((pg) => {
    const c = pg.node.Contents();
    const flux = c instanceof PDFArray ? c.asArray() : c ? [c] : [];
    return flux.map((f) => { const s = doc.context.lookup(f); return s instanceof PDFRawStream ? new TextDecoder("latin1").decode(decodePDFRawStream(s).decode()) : ""; }).join("\n");
  });
}

/** Ce que l'IDML écrit pour le texte dont le contenu (sans casse) vaut `mot` : la plage, le paragraphe, le cadre et sa rotation. */
function texteIdml(f: FichierIdml[], mot: RegExp): { plage: string; paragraphe: string; contenu: string; cadre: string; angle: number } | null {
  const story = f.filter((x) => /^Stories\//.test(x.chemin)).map((x) => x.contenu).find((s) => mot.test(s.replace(/<Br\/>/g, "").replace(/<\/?Content>/g, "")));
  if (!story) return null;
  const sid = /<Story Self="([^"]+)"/.exec(story)![1];
  const spread = f.filter((x) => /^Spreads\//.test(x.chemin)).map((x) => x.contenu).join("");
  const cadre = new RegExp(`<TextFrame [^>]*ParentStory="${sid}"[^>]*>[\\s\\S]*?</TextFrame>`).exec(spread)?.[0] ?? "";
  const it = /ItemTransform="([^"]+)"/.exec(cadre)![1].split(" ").map(Number);
  return {
    plage: /<CharacterStyleRange [^>]*>/.exec(story)![0], paragraphe: /<ParagraphStyleRange [^>]*>/.exec(story)![0],
    contenu: [...story.matchAll(/<Content>([^<]*)<\/Content>|<Br\/>/g)].map((x) => (x[0] === "<Br/>" ? "\n" : x[1])).join(""),
    cadre, angle: (Math.atan2(it[1], it[0]) * 180) / Math.PI,
  };
}
const attr = (s: string, nom: string): string | null => new RegExp(`\\b${nom}="([^"]*)"`).exec(s)?.[1] ?? null;

/* ─────────────────────────── le harnais ─────────────────────────── */

export async function verifierMepFormeTexte(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, la FORME D'UN TEXTE (02/12) : déformation, dispositions, police du texte ; écran = PDF = IDML —");

  /* ── 0. le magazine d'avant ── */
  const avant = await empreintesAvant();
  const diff = Object.keys(EMPREINTES_AVANT).filter((k) => avant[k] !== EMPREINTES_AVANT[k]);
  ok(`magazine d'AVANT identique à l'octet après la forme du texte (IDML, plan PDF, PDF écrit, relecture ; 4 magazines)${diff.length ? ` — écarts : ${diff.join(", ")}` : ""}`, diff.length === 0);
  const sansForme = magazineBanc(), sansFormeSty = magazineBanc(styleDePaire("T-01")!);
  const idml0 = json(construireIdml(sansForme, EXPORT, { liens: { mode: "relatif" } }));
  ok("un texte sans forme ni police ne passe pas par le chemin neuf (aucun Justification, Tracking hors style, VerticalJustification, police de texte, dtN)",
    !/Justification="(Center|Right)Align"|VerticalJustification|FontFamily Self="dt/.test(idml0) && planPdf(sansFormeSty).every((p) => p.objets.every((o) => o.type !== "texte" || !o.mise)));

  /* ── 1. la donnée ── */
  {
    const n = normaliserForme({ echelleX: 1000, echelleY: 12, approche: 33, interligne: 101, biais: 270, casse: "capitales", empile: true, aligne: "gauche", calage: "haut" });
    ok("forme normalisée : bornes (échelle X ≤ 300, Y ≥ 30), pas (approche 30, interligne 100), biais ramené (270° → −90°), neutres retirés (gauche, haut)",
      json(n) === json({ echelleX: 300, echelleY: 30, approche: 30, interligne: 100, biais: -90, casse: "capitales", empile: true }));
    ok("forme neutre = aucune forme (null), et `formeValide` refuse le neutre, le hors pas, la clé inconnue, le vide",
      normaliserForme({ echelleX: 100, approche: 0, biais: 360, aligne: "gauche" }) === null && formeValide({ echelleX: 140 }) && !formeValide({ echelleX: 100 })
        && !formeValide({ echelleX: 143 }) && !formeValide({ arc: 30 }) && !formeValide({}) && !formeValide({ biais: -180 }));
    ok("police d'un texte : une facette du catalogue seulement (archivo 900 oui, archivo 700 non, une police hors catalogue non)",
      policeTexteValide({ id: "archivo", graisse: 900 }) && !policeTexteValide({ id: "archivo", graisse: 700 }) && !policeTexteValide({ id: "helvetica", graisse: 400 })
        && !policeTexteValide({ id: "archivo", graisse: 900, x: 1 }));
    const m = magazineBanc();
    const ok1 = (t: Partial<TexteCadre>) => contenuValide(JSON.parse(json({ ...m, planches: [m.planches[0], { ...m.planches[1], droite: droiteRetouchee({ contenu: "Madère", taille: 48, gras: true, ...t }, { contenu: "x", taille: 10, gras: false }) }] })));
    ok("sauvegarde : forme et police relues exactement ; une forme neutre, hors pas ou une police hors catalogue = refus",
      ok1({ forme: { echelleY: 180, casse: "capitales" }, police: { id: "anton", graisse: 400 } }) && !ok1({ forme: { echelleY: 100 } })
        && !ok1({ forme: { echelleY: 181 } }) && !ok1({ police: { id: "comic-sans", graisse: 400 } }));
  }

  const err: string[] = [];
  const jouer = (e: EtatEditeur, g: O.Geste): EtatEditeur => { const x = O.appliquer(e, g); err.push(...O.verifierInvariants(x, e, g).map((s) => `${g.type}: ${s}`)); return x; };
  const relu = (m: Magazine) => contenuValide(JSON.parse(json(m)));
  const refT = R("pl-2", "droite", 0);

  /* ── 2. le geste ── */
  {
    const e0 = O.creerEtat({ magazine: magazineBanc(), catalogue: CATALOGUE });
    const e1 = jouer(e0, { type: "formerTexte", ref: refT, reglage: { forme: { echelleY: 180, casse: "capitales" }, police: { id: "anton", graisse: 400 }, contour: { mm: 0.6, couleur: "encre", reserve: true } }, libelle: "Lettres hautes" });
    const t1 = dispoDe(e1.magazine, refT).textes[0];
    ok("formerTexte : forme, police et contour posés en UNE entrée (libellé de la disposition), contenu intact, sauvegarde relue",
      json(t1.forme) === json({ echelleY: 180, casse: "capitales" }) && t1.police?.id === "anton" && t1.contour?.reserve === true && t1.contenu === "Madère"
        && e1.historique.passe.length === e0.historique.passe.length + 1 && relu(e1.magazine));
    ok("annuler rend le magazine d'avant à l'octet ; tout retirer (null) aussi ; un réglage qui ne change rien n'écrit rien",
      json(O.appliquer(e1, { type: "annuler" }).magazine) === json(e0.magazine)
        && json(jouer(e1, { type: "formerTexte", ref: refT, reglage: { forme: null, police: null, contour: null } }).magazine) === json(e0.magazine)
        && O.appliquer(e1, { type: "formerTexte", ref: refT, reglage: { forme: { echelleY: 180, casse: "capitales" } } }).magazine === e1.magazine);
    ok("refus : la couverture, une police hors catalogue (rien n'est écrit)",
      O.appliquer(e0, { type: "formerTexte", ref: R(ID_COUVERTURE, "droite", 0), reglage: { forme: { echelleX: 50 } } }).magazine === e0.magazine
        && O.appliquer(e0, { type: "formerTexte", ref: refT, reglage: { police: { id: "comic-sans", graisse: 400 } } }).magazine === e0.magazine);
    const eD = jouer(e0, { type: "formerTexte", ref: refT, reglage: { plan: "derriere" } });
    const cD = dispoDe(eD.magazine, refT).cadres!;
    const eV = jouer(eD, { type: "formerTexte", ref: refT, reglage: { plan: "devant" } });
    ok("plan : « derrière » passe le titre sous la photo qu'il recoupe (l'ordre des calques), « devant » le remet ; l'ordre des textes ne change jamais ; planDuTexte le lit",
      O.planDuTexte(e0.magazine, refT) === "devant" && cD[0].role === "titre" && cD[1].role === "photo" && O.planDuTexte(eD.magazine, refT) === "derriere"
        && dispoDe(eD.magazine, refT).textes[0].contenu === "Madère" && json(dispoDe(eV.magazine, refT).cadres) === json(dispoDe(e0.magazine, refT).cadres) && relu(eD.magazine));
    ok("plan : un texte qui ne recoupe aucune photo ne bouge pas (rien)", O.appliquer(e0, { type: "formerTexte", ref: R("pl-2", "droite", 1), reglage: { plan: "derriere" } }).magazine === e0.magazine);
  }

  /* ── 3. écran = PDF = IDML, geste par geste ── */
  type Cas = { nom: string; forme: FormeDuTexte; style: boolean };
  const CAS: Cas[] = [
    { nom: "étiré en largeur", forme: { echelleX: 160 }, style: false },
    { nom: "étiré en hauteur", forme: { echelleY: 180, echelleX: 80 }, style: true },
    { nom: "très serré", forme: { approche: -60 }, style: true },
    { nom: "très espacé", forme: { approche: 600, casse: "capitales" }, style: false },
    { nom: "interligne serré", forme: { interligne: 80 }, style: true },
    { nom: "en biais", forme: { biais: -12 }, style: true },
    { nom: "vertical montant", forme: { biais: -90 }, style: false },
    { nom: "vertical descendant", forme: { biais: 90 }, style: true },
    { nom: "capitales", forme: { casse: "capitales" }, style: false },
    { nom: "bas de casse (sous un style en capitales)", forme: { casse: "minuscules" }, style: true },
    { nom: "lettres empilées", forme: { empile: true, aligne: "centre" }, style: true },
    { nom: "centré, au milieu", forme: { aligne: "centre", calage: "milieu" }, style: false },
    { nom: "fer à droite, en bas", forme: { aligne: "droite", calage: "bas" }, style: true },
  ];
  const T01 = styleDePaire("T-01", { ...COULEURS_ORIGINE })!;
  for (const c of CAS) {
    const e0 = O.creerEtat({ magazine: magazineBanc(c.style ? T01 : undefined), catalogue: CATALOGUE });
    const e = jouer(e0, { type: "formerTexte", ref: refT, reglage: { forme: c.forme } });
    const ecr = O.cadresPlanche(e, "pl-2").find((f): f is CadreTexte => f.role !== "photo" && f.ref.cible === "droite" && f.ref.index === 0)!;
    const plan = planPdf(e.magazine);
    const tx = plan[1].objets.find((o): o is Texte => o.type === "texte" && /mad[eè]re|m\na|M\nA/i.test(o.contenu))!;
    const xml = texteIdml(construireIdml(e.magazine, EXPORT, { liens: { mode: "relatif" } }), /mad[eè]re|m\s*a\s*d/i);
    const ts = ecr.style, mise = ecr.mise!;
    const css = styleBoiteForme(mise);
    /* le texte que l'écran montre (Scene.tsx : `contenuForme`), celui du PDF, celui de l'IDML (capitales par l'attribut) */
    const montre = contenuForme(ts ? texteTypo("Madère") : "Madère", ecr.forme, ts ? ts.capitales : false);
    const nv = c.style ? paireParId("T-01")!.niveaux.titre : null;
    const capsIdml = attr(xml!.plage, "Capitalization") ? attr(xml!.plage, "Capitalization") === "AllCaps" : !!nv?.capitales;
    const contenuIdml = capsIdml ? xml!.contenu.toLocaleUpperCase("fr") : xml!.contenu;
    const corpsIdml = Number(attr(xml!.plage, "PointSize") ?? nv?.corps);
    const approcheIdml = attr(xml!.plage, "Tracking") !== null ? Number(attr(xml!.plage, "Tracking")) / 1000 : nv?.approche ?? 0;
    const corpsPdf = tx.style ? tx.style.corps : tx.taille;
    const corpsEcran = ts ? ts.corps : ecr.taille;
    const alignIdml = attr(xml!.paragraphe, "Justification") ?? "LeftAlign";
    const calageIdml = attr(xml!.cadre, "VerticalJustification") ?? "TopAlign";
    const sxCss = css.transform ? Number(/scale\(([^,]+),/.exec(String(css.transform))![1]) : 1;
    const syCss = css.transform ? Number(/scale\([^,]+, ([^)]+)\)/.exec(String(css.transform))![1]) : 1;
    const egal = {
      contenu: montre === tx.contenu && montre === contenuIdml,
      corps: pres(corpsEcran, corpsPdf, 1e-9) && pres(corpsPdf, corpsIdml, 1e-9),
      rotation: pres(ecr.rotation, tx.cadre.rotation ?? 0) && pres(xml!.angle, ecr.rotation, 1e-3),
      approche: pres(mise.approche, tx.mise!.approche, 1e-9) && pres(mise.approche, approcheIdml, 5e-4)
        && (mise.approche ? String(css.letterSpacing) === `${mise.approche}em` : css.letterSpacing === undefined),
      aligne: tx.mise!.aligne === mise.aligne && { gauche: "LeftAlign", centre: "CenterAlign", droite: "RightAlign" }[mise.aligne] === alignIdml
        && css.textAlign === { gauche: "left", centre: "center", droite: "right" }[mise.aligne],
      calage: tx.mise!.calage === mise.calage && { haut: "TopAlign", milieu: "CenterAlign", bas: "BottomAlign" }[mise.calage] === calageIdml
        && css.justifyContent === { haut: "flex-start", milieu: "center", bas: "flex-end" }[mise.calage],
      echelle: pres(sxCss, mise.sx) && pres(syCss, mise.sy) && pres(tx.mise!.sx, mise.sx) && pres(tx.mise!.sy, mise.sy)
        && String(css.width) === `${100 / mise.sx}%` && (ECHELLE_TEXTE_IDML || !/HorizontalScale|VerticalScale/.test(xml!.plage)),
      interligne: pres(Number(css.lineHeight), mise.interligne) && pres(tx.mise!.interligne, mise.interligne) && (INTERLIGNE_TEXTE_IDML || !/Leading=/.test(xml!.plage)),
    };
    const faux = Object.entries(egal).filter(([, v]) => !v).map(([k]) => k);
    ok(`${c.nom}${c.style ? " (sous un style)" : " (sans style)"} : écran = PDF = IDML — contenu « ${montre.replace(/\n/g, "⏎")} », corps ${corpsPdf}, rotation ${ecr.rotation}°, approche, alignement, calage, échelle, interligne${faux.length ? ` — ÉCARTS : ${faux.join(", ")}` : ""}`,
      faux.length === 0 && relu(e.magazine));
  }

  /* ce que l'IDML ne porte pas, et que l'export dit ; le PDF écrit l'échelle (cm), l'approche (Tc) et pose la ligne où le modèle le dit */
  {
    const e0 = O.creerEtat({ magazine: magazineBanc(), catalogue: CATALOGUE });
    const e = jouer(e0, { type: "formerTexte", ref: refT, reglage: { forme: { echelleX: 80, echelleY: 150, approche: 40, interligne: 90, aligne: "droite" } } });
    const hors = formesHorsIdml(e.magazine);
    ok(`D28 : l'échelle (HorizontalScale/VerticalScale, jamais essayée) et l'interligne (exclu : Affinity relit 120 %) ne partent pas dans l'IDML, et l'export les COMPTE (${hors.echelles} étiré, ${hors.interlignes} interligne) ; un magazine sans forme : 0`,
      ECHELLE_TEXTE_IDML === false && INTERLIGNE_TEXTE_IDML === false && hors.echelles === 1 && hors.interlignes === 1 && json(formesHorsIdml(e0.magazine)) === json({ echelles: 0, interlignes: 0 }));
    const plan = planPdf(e.magazine);
    const flux = (await fluxDuPdf((await ecrirePdf(plan, new Map(), "t")).octets))[1];
    const l = 120 * K, h = 60 * K;
    const cm = new RegExp(`\\n0\\.8 0 0 1\\.5 ${(-l / 2).toString().slice(0, 8)}\\d* ${(h / 2).toString().slice(0, 7)}\\d* cm`);
    const helv = await (await PDFDocument.create()).embedFont(StandardFonts.HelveticaBold);
    const mot = "Madère", corps = 48, approche = 0.04;
    const largeur = helv.widthOfTextAtSize(mot, corps) + [...mot].length * approche * corps;
    const virt = { l: l / 0.8, h: h / 1.5 };
    const [pose] = posesDesLignes([largeur], virt, corps, 0.9, 0.92 + (0.9 - 1.15) / 2, PLANCHE_L * 0.0015 * K, "droite", "haut");
    const tm = /1 0 0 1 ([\d.-]+) ([\d.-]+) Tm/.exec(flux.slice(flux.search(cm)));
    ok("PDF écrit : la boîte virtuelle (cm 0,8 0 0 1,5 au coin haut gauche), l'approche (1,92 Tc = 0,04 em × 48 pt), la ligne calée à droite là où `posesDesLignes` la met (Tm)",
      cm.test(flux) && /\n1\.92 Tc\n/.test(flux) && !!tm && pres(Number(tm[1]), pose.x, 1e-6) && pres(Number(tm[2]), -pose.y, 1e-6));
  }

  /* ── 4. le titre ajusté dans sa boîte virtuelle ── */
  {
    const e0 = O.creerEtat({ magazine: magazineBanc(T01, "Funchal et Porto Moniz"), catalogue: CATALOGUE });
    const e = jouer(e0, { type: "formerTexte", ref: refT, reglage: { forme: { echelleX: 300 } } });
    const ecr = O.cadresPlanche(e, "pl-2").find((f): f is CadreTexte => f.role !== "photo" && f.ref.cible === "droite" && f.ref.index === 0)!;
    const tx = planPdf(e.magazine)[1].objets.find((o): o is Texte => o.type === "texte" && /FUNCHAL/.test(o.contenu))!;
    const xml = texteIdml(construireIdml(e.magazine, EXPORT, { liens: { mode: "relatif" } }), /Funchal/)!;
    const sansF = O.cadresPlanche(e0, "pl-2").find((f): f is CadreTexte => f.role !== "photo" && f.ref.cible === "droite" && f.ref.index === 0)!;
    ok(`titre sous style, étiré à 300 % de large : le corps est AJUSTÉ dans la boîte virtuelle (${ecr.style!.corps} pt, contre ${sansF.style!.corps} pt droit), le même à l'écran, au PDF et dans l'IDML, jamais sous ${REGLAGES_TITRE.CORPS_MIN} pt`,
      ecr.style!.corps === tx.style!.corps && Number(attr(xml.plage, "PointSize")) === tx.style!.corps && ecr.style!.corps >= REGLAGES_TITRE.CORPS_MIN && ecr.style!.corps < sansF.style!.corps);
  }

  /* ── 5. la police d'un texte : chaque facette du catalogue ── */
  {
    const facettes = facettesCatalogue();
    const ratees: string[] = [];
    for (const p of facettes) {
      const e = O.appliquer(O.creerEtat({ magazine: magazineBanc(), catalogue: CATALOGUE }), { type: "formerTexte", ref: refT, reglage: { police: { id: p.id, graisse: p.graisse } } });
      const plan = planPdf(e.magazine);
      const dem = policesDuPlan(plan);
      const octets = new Map(dem.map((d) => [clePolice(d.id, d.graisse), new Uint8Array(readFileSync(join(process.cwd(), "public", "polices", nomFichierPolice(d.id, d.graisse))))]));
      const r = await ecrirePdf(plan, new Map(), "t", octets);
      const xml = construireIdml(e.magazine, EXPORT, { liens: { mode: "relatif" } });
      const fonts = xml.find((x) => x.chemin === "Resources/Fonts.xml")!.contenu;
      const st = texteIdml(xml, /Mad/)!;
      if (r.alertes.length || !r.polices.some((x) => x.startsWith(p.nom.split(" ")[0])) || !fonts.includes(`FontFamily Self="dt1"`) || !st.plage.includes("FontStyle=")) ratees.push(p.nom);
    }
    ok(`police d'un texte : les ${facettes.length} facettes du catalogue (31 familles depuis Gravitas One, C29 v3) sont EMBARQUÉES dans le PDF (aucune alerte) et nommées dans l'IDML (Fonts.xml, FontStyle, AppliedFont)${ratees.length ? ` — ratées : ${ratees.join(", ")}` : ""}`,
      facettes.length === 35 && new Set(facettes.map((f) => f.id)).size === 31 && ratees.length === 0);
    const e = O.appliquer(O.creerEtat({ magazine: magazineBanc(T01), catalogue: CATALOGUE }), { type: "formerTexte", ref: refT, reglage: { police: { id: "anton", graisse: 400 } } });
    const ecr = O.cadresPlanche(e, "pl-2").find((f): f is CadreTexte => f.role !== "photo" && f.ref.cible === "droite" && f.ref.index === 0)!;
    ok("police d'un texte sous un style : l'écran lit sa variable (--pf-anton), l'export dit de l'installer (Anton), la police du style reste aux autres textes",
      ecr.style?.police.variable === "--pf-anton" && json(famillesDesTextes(e.magazine)) === json(["Anton"])
        && O.cadresPlanche(e, "pl-2").some((f) => f.role !== "photo" && f.ref.index === 1 && f.style?.police.id !== "anton"));
  }

  /* ── 6. les dispositions ── */
  {
    const ids = DISPOSITIONS_TEXTE.map((d) => d.id);
    ok(`dispositions : ${DISPOSITIONS_TEXTE.length} entrées de DONNÉES (≥ 20), ids DT-nn uniques, chaque forme relue exactement, chacune sourcée dans les références, quatre niveaux couverts`,
      DISPOSITIONS_TEXTE.length >= 20 && new Set(ids).size === ids.length && ids.every((i) => /^DT-\d\d$/.test(i))
        && DISPOSITIONS_TEXTE.every((d) => (d.forme === null || formeValide(d.forme)) && d.sources.length > 0 && d.sources.every((s) => /^V\d{3}$/.test(s)) && d.nom.split(" ").length <= 4)
        && new Set(DISPOSITIONS_TEXTE.map((d) => d.niveau)).size === 4);
    const m = magazineBanc();
    const ctxT = contexteDuTexte(dispoDe(m, refT), "droite", 0, "Madère")!;
    const ctxC = contexteDuTexte(dispoDe(m, refT), "droite", 1, "Une semaine entre les falaises et la mer, à pied et en bateau.")!;
    const ctxL = contexteDuTexte(dispoDe(m, R("pl-2", "gauche", 0)), "gauche", 1, "Été 2026")!;
    const pT = dispositionsPour(ctxT).map((d) => d.id), pC = dispositionsPour(ctxC).map((d) => d.id), pL = dispositionsPour(ctxL).map((d) => d.id);
    ok(`proposées selon CE texte : le titre court qui recoupe la photo (${ctxT.usage}, ${ctxT.longueur}, recoupe ${ctxT.chevauche}) reçoit « Géant derrière » ; le chapeau long (${ctxC.longueur}) jamais de lettres empilées ni de géant ; la légende des repères ; ≤ ${REGLAGES_DISPOSITIONS.LISTE_MAX} ; déterministe`,
      ctxT.chevauche && pT.includes("DT-16") && pT.includes("DT-15") && !pC.includes("DT-15") && !pC.includes("DT-16") && pC.includes("DT-20") && ctxL.usage === "legende"
        && pL.includes("DT-05") && !pL.includes("DT-16") && [pT, pC, pL].every((p) => p.length <= REGLAGES_DISPOSITIONS.LISTE_MAX)
        && json(dispositionsPour(ctxT)) === json(dispositionsPour({ ...ctxT })));
    const nonRecoupe = contexteDuTexte(dispoDe(m, refT), "droite", 1, "Madère")!;
    ok("« derrière » n'est proposé qu'à un texte qui recoupe une photo sans y être tout entier", !dispositionsPour(nonRecoupe).some((d) => d.plan === "derriere"));
    {
      /* une disposition qui TOURNE le texte n'est proposée que si le cadre tourné reste dans la page (la règle de « Hors page ») */
      const large = { ...ctxT, cadre: { x: 20, y: 200, l: 170, h: 50 }, largeur: 210 }, court = { ...ctxT, cadre: { x: 60, y: 100, l: 90, h: 30 }, largeur: 210 };
      const tournees = DISPOSITIONS_TEXTE.filter((d) => d.forme?.biais).map((d) => d.id);
      const pLarge = dispositionsPour(large).map((d) => d.id), pCourt = dispositionsPour(court).map((d) => d.id);
      const coherent = dispositionsPour(large).every((d) => alertesForme(d.forme, 48, large.cadre, d.forme?.biais ?? 0, { x0: 0, x1: 210 }).every((a) => a !== "hors-page"));
      ok(`une disposition tournée qui sortirait de la page n'est pas proposée (cadre 170 × 50 en pied : ${tournees.filter((i) => pLarge.includes(i)).join(", ") || "aucune"} ; cadre 90 × 30 au centre : ${tournees.filter((i) => pCourt.includes(i)).join(", ")}), et aucune proposée ne porte « Hors page »`,
        tournees.includes("DT-11") && !pLarge.includes("DT-11") && !pLarge.includes("DT-12") && pCourt.includes("DT-11") && coherent && sortDeLaPage(large, { biais: -90 }) && !sortDeLaPage(large, undefined));
    }
    /* appliquer, puis rendre : une disposition = un geste, et elle s'exporte */
    const e0 = O.creerEtat({ magazine: m, catalogue: CATALOGUE });
    const d16 = DISPOSITIONS_TEXTE.find((d) => d.id === "DT-16")!, d18 = DISPOSITIONS_TEXTE.find((d) => d.id === "DT-18")!;
    const e1 = jouer(e0, { type: "formerTexte", ref: refT, reglage: reglageDeDisposition(d16, "encre", false), libelle: d16.nom });
    const e2 = jouer(e1, { type: "formerTexte", ref: refT, reglage: reglageDeDisposition(d18, "encre", false), libelle: d18.nom });
    const t2 = dispoDe(e2.magazine, refT).textes[0];
    const origine = { forme: null, contour: null, plan: O.planDuTexte(e0.magazine, refT)! };
    const e3 = jouer(e2, { type: "formerTexte", ref: refT, reglage: origine, libelle: "Revenir" });
    ok("appliquer « Géant derrière » (forme + plan, une entrée), puis « Contour seul » (forme + contour en réserve), puis « Revenir » (forme, contour et plan d'origine) : le magazine d'avant à l'octet",
      O.planDuTexte(e1.magazine, refT) === "derriere" && json(t2.forme) === json(d18.forme) && t2.contour?.reserve === true && t2.contour.couleur === "encre"
        && json(e3.magazine) === json(e0.magazine) && e2.historique.passe.length === e0.historique.passe.length + 2);
    const tout = DISPOSITIONS_TEXTE.every((d) => {
      const e = O.appliquer(e0, { type: "formerTexte", ref: refT, reglage: reglageDeDisposition(d, "encre", false) });
      const plan = planPdf(e.magazine);
      return relu(e.magazine) && plan[1].objets.some((o) => o.type === "texte") && texteIdml(construireIdml(e.magazine, EXPORT, { liens: { mode: "relatif" } }), /m\s*a\s*d/i) !== null;
    });
    ok("chacune des dispositions s'applique au titre du banc, se relit, part au PDF et à l'IDML", tout);
  }

  /* ── 7. la lisibilité ── */
  {
    const r = { x: 220, y: 120, l: 120, h: 60 };
    ok(`lisibilité : 10 pt à 50 % = 5 pt apparents < ${REGLAGES_LISIBILITE.CORPS_MIN_PT} pt → « Trop petit » ; 12 pt à 50 % non ; un cadre basculé de 90° près du bord → « Hors page » ; rien n'est bloqué (le geste passe)`,
      alertesForme({ echelleY: 50 }, 10, r, 0).includes("trop-petit") && !alertesForme({ echelleY: 50 }, 12, r, 0).length
        && alertesForme({ biais: 90 }, 40, { x: 300, y: 2, l: 120, h: 20 }, 90).includes("hors-page"));
    const e = jouer(O.creerEtat({ magazine: magazineBanc(), catalogue: CATALOGUE }), { type: "formerTexte", ref: R("pl-2", "droite", 1), reglage: { forme: { echelleX: 40, echelleY: 40 } } });
    const ecr = O.cadresPlanche(e, "pl-2").find((f): f is CadreTexte => f.role !== "photo" && f.ref.cible === "droite" && f.ref.index === 1)!;
    ok("l'écran porte la pastille du texte déformé (le chapeau de 10 pt à 40 % : « Trop petit ») ; un texte non déformé n'en porte jamais", ecr.alertes.includes("trop-petit")
      && O.cadresPlanche(e, "pl-2").filter((f): f is CadreTexte => f.role !== "photo" && !f.forme).every((f) => f.alertes.length === 0));
    ok("empiler : une lettre par ligne, une ligne vide entre deux mots", empiler("la mer") === "l\na\n\nm\ne\nr");
    void BORNES_FORME;
  }

  /* ── 8. la couverture : l'écran = le PDF ── */
  {
    const dos = 3.2, style = styleDePaire("T-03")!; /* le titre du style est en Marcellus */
    const lire = (sty: StyleMagazine | undefined, retouche: Partial<TexteCadre>) => {
      const c0 = couvertureNeuve("CV-17");
      const c = { ...c0, textes: [{ ...c0.textes[0], contenu: "Rivages", ...retouche }, { ...c0.textes[1], contenu: "2026", ...retouche }] };
      const etat = O.creerEtat({ magazine: { ...magazineBanc(sty), couverture: c }, catalogue: CATALOGUE });
      const ecran = O.cadresDeCouverture(etat, dos).filter((f): f is Exclude<typeof f, { role: "photo" }> => f.role !== "photo");
      const pdf = planPdfCouverture(couverturePourExport(c, null, sty), dos, sty).objets.filter((o): o is Texte => o.type === "texte");
      return { ecran, pdf };
    };
    const pareil = ({ ecran, pdf }: ReturnType<typeof lire>) => ecran.length === 2 && pdf.length === 2 && ecran.every((f, i) => {
      const s = f.style, p = pdf[i].style;
      return (!s && !p || !!s && !!p && s.police.id === p.police && s.graisse === p.graisse && s.corps === p.corps && s.interligne === p.interligne
        && s.capitales === p.capitales && s.approche === p.approche && s.couleur === p.couleur)
        && json(f.mise) === json(pdf[i].mise ?? null) && f.rotation === (pdf[i].cadre.rotation || 0);
    });
    const police = { id: "gravitas-one", graisse: 400 };
    const propre = lire(style, { police, forme: { aligne: "centre" } });
    ok("couverture : une police propre et un titre centré se lisent à l'écran comme au PDF (Gravitas One, jamais la police du style ; corps, casse, alignement, calage, biais)",
      pareil(propre) && propre.ecran.every((f) => f.style?.police.id === "gravitas-one" && f.mise?.aligne === "centre")
        && ([{ police }, { forme: { aligne: "droite", calage: "bas", biais: -6, approche: 80 } }, { police, forme: { casse: "minuscules", echelleY: 140 } }] as Partial<TexteCadre>[])
          .every((r) => pareil(lire(style, r)) && pareil(lire(undefined, r))));
    const nue = lire(style, {});
    ok("couverture sans police ni forme : exactement le style d'avant (jamais ajusté), aucune mise ; sans style, aucun style",
      pareil(nue) && nue.ecran.every((f) => !f.mise && !f.forme && !f.police && json(f.style) === json(texteStyle(style, f.role, f.taille, "blanc")))
        && lire(undefined, {}).ecran.every((f) => f.style === null && f.mise === null));
  }

  ok(`invariants tenus après chacun des gestes joués ci-dessus${err.length ? ` — ${err.slice(0, 4).join(" | ")}` : ""}`, err.length === 0);
}

if (process.argv[1]?.endsWith("verif-mep-forme-texte.ts")) {
  let ko = 0;
  void verifierMepFormeTexte((n, r) => { if (!r) ko++; console.log(`${r ? "ok  " : "KO  "} ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
