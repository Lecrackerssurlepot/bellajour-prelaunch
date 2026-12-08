/**
 * Le harnais des RÈGLES DU FOND (04/12 soir, fondsRegles.ts, CG-160 à CG-167), appelé par verif-atelier.ts.
 *   1. l'avis sur le motif : refusé sous une pleine page, à côté d'une planche à motif, au-delà du plafond ; sinon la page la plus
 *      libre, le motif du magazine, fin sous un texte ;
 *   2. la couleur coupée : sur TOUS les gabarits page du catalogue, chaque coupe proposée garde ses bandes, ne traverse ni texte ni
 *      autre photo, et se relit ; elle suit le gabarit (un changement qui l'interdit l'efface au dessin, pas à la sauvegarde) ;
 *   3. la réserve sous un texte écrit d'une page à motif ;
 *   4. l'export : sans coupe ni motif, l'IDML et le PDF d'avant ; avec, des rectangles « Couleur coupée » et « Réserve du texte ».
 * Sans base, sans réseau, sans écriture.
 */

import { REGLAGES_FOND, avisMotif, coupesPossibles, coupesValides, lirePage, piecesDeCoupe, rectCoupe, reservesDuTexte, MOTIFS_FINS } from "@/lib/mise-en-page/fondsRegles";
import { TEMPLATES_DESSINES, type Disposition, type Magazine, type Planche } from "@/lib/mise-en-page/magazine";
import { contenuValide } from "@/lib/mise-en-page/sauvegarde";
import { construireIdml } from "@/lib/mise-en-page/idml";
import { planPdf } from "@/lib/mise-en-page/pdf";
import { borderFond, colorerFond, couperFond, poserMotif, retirerFond } from "@/lib/mise-en-page/editeur";
import { bandesValides, piecesDuFond } from "@/lib/mise-en-page/couleursLibres";
import { aplatsMotifsPlanche } from "@/lib/mise-en-page/motifsFond";
import { COULEURS_ORIGINE } from "@/lib/mise-en-page/style";
import { PAGE_H, PAGE_L } from "@/lib/mise-en-page/geometrie";

type Rapporter = (nom: string, reussi: boolean) => void;
const R0 = { zoom: 1, dx: 0, dy: 0 };

const dispo = (templateId: string, nP: number, textes: string[]): Disposition => ({
  templateId,
  photos: Array.from({ length: nP }, (_, i) => ({ photoId: `ph-${i}`, recadrage: { ...R0 } })),
  textes: textes.map((contenu) => ({ contenu, taille: 12, gras: false })),
});

export async function verifierMepFonds(ok: Rapporter, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, règles du fond (04/12 soir) : motif conseillé, couleur coupée sur une photo, réserve sous le texte —");
  const pages = TEMPLATES_DESSINES.filter((t) => t.portee === "page");
  const nPh = (id: string) => (TEMPLATES_DESSINES.find((t) => t.id === id)?.cadres ?? []).filter((c) => c.role === "photo").length;
  const nTx = (id: string) => (TEMPLATES_DESSINES.find((t) => t.id === id)?.cadres ?? []).filter((c) => c.role !== "photo").length;
  const planche = (id: string, gauche: Disposition | null, droite: Disposition | null, extra: Partial<Planche> = {}): Planche => ({ id, mode: "pages", double: null, gauche, droite, ...extra });

  /* un gabarit page à grande photo (pleine page) et un gabarit aéré (une photo, au moins un texte, peu de surface) */
  const lecture = (t: (typeof pages)[number]) => lirePage(planche("x", null, dispo(t.id, nPh(t.id), Array(nTx(t.id)).fill("Mot"))), "droite", null);
  const plein = pages.find((t) => lecture(t).pleine);
  const aere = pages.find((t) => { const l = lecture(t); return !l.pleine && l.partPhoto < 0.4 && l.photos.length >= 1 && l.ecrits.length >= 1; });
  ok(`fonds : le catalogue a un gabarit page plein (${plein?.id ?? "aucun"}) et un aéré avec texte (${aere?.id ?? "aucun"})`, !!plein && !!aere);
  if (!plein || !aere) return;
  const dPlein = dispo(plein.id, nPh(plein.id), Array(nTx(plein.id)).fill(""));
  const dAere = dispo(aere.id, nPh(aere.id), Array(nTx(aere.id)).fill("Le matin au port"));
  const style = { paire: "T-01", couleurs: { ...COULEURS_ORIGINE } };
  const mag = (planches: Planche[]): Magazine => ({ version: 1, id: "m", titre: "t", creeLe: "2026-12-04T00:00:00.000Z", modifieLe: "2026-12-04T00:00:00.000Z", planches, style });

  /* ─── 1. l'avis sur le motif ─── */
  const huit = Array.from({ length: 8 }, (_, i) => planche(`pl-${i + 1}`, i === 0 ? null : dPlein, dPlein));
  const m1 = mag(huit.map((p, i) => (i === 3 ? planche(p.id, dPlein, dAere) : p)));
  const a1 = avisMotif(m1, "pl-4", style);
  ok("fonds : CG-160 une planche dont les deux pages sont pleines n'a pas de motif conseillé ; CG-164 la page aérée d'à côté reçoit un motif FIN (texte écrit)",
    !avisMotif(m1, "pl-3", style).ok && a1.ok && a1.cote === "droite" && MOTIFS_FINS.includes(a1.motif) && a1.regle === "CG-164");
  const m2 = mag(m1.planches.map((p) => (p.id === "pl-5" ? { ...p, motif: { droite: { id: "MF-01", couleur: "aplatSourd" as const } } } : p)));
  ok("fonds : CG-161 jamais deux planches à motif de suite (la voisine en porte un : refus)", (() => { const a = avisMotif(m2, "pl-4", style); return !a.ok && a.regle === "CG-161"; })());
  const m3 = mag(m1.planches.map((p) => (p.id === "pl-1" ? { ...p, motif: { droite: { id: "MF-09", couleur: "aplatSourd" as const } } } : p)));
  const a3 = avisMotif(m3, "pl-4", style);
  ok("fonds : CG-162 le motif déjà posé ailleurs dans le magazine est celui conseillé (une famille par magazine)", a3.ok && a3.motif === "MF-09" && a3.regle === "CG-162");
  const m4 = mag(m1.planches.map((p) => (p.id === "pl-1" || p.id === "pl-7" ? { ...p, motif: { droite: { id: "MF-09", couleur: "aplatSourd" as const } } } : p)));
  ok(`fonds : CG-163 au plus une planche sur ${REGLAGES_FOND.MOTIF_UNE_PLANCHE_SUR} porte un motif (8 planches, 2 déjà : refus)`, (() => { const a = avisMotif(m4, "pl-4", style); return !a.ok && a.regle === "CG-163"; })());

  /* ─── 2. la couleur coupée, sur tous les gabarits page ─── */
  let essais = 0, fautes = 0;
  for (const t of pages) {
    const d = dispo(t.id, nPh(t.id), Array(nTx(t.id)).fill("Texte"));
    const m = mag([planche("pl-1", null, d), planche("pl-2", d, d)]);
    for (const k of coupesPossibles(m, "pl-2")) {
      essais++;
      const l = lirePage(m.planches[1], k.cote, null);
      const h = k.ligne === "haut" || k.ligne === "milieu" || k.ligne === "bas";
      const bande = h ? k.rect.h : k.rect.l, tout = h ? PAGE_H : PAGE_L;
      const pos = h ? (k.vers === "avant" ? k.rect.y + k.rect.h : k.rect.y) : (k.vers === "avant" ? k.rect.x + k.rect.l : k.rect.x);
      const coupeTexte = l.textes.some((r) => (h ? pos > r.y - REGLAGES_FOND.ECART_TEXTE_MM && pos < r.y + r.h + REGLAGES_FOND.ECART_TEXTE_MM : pos > r.x - REGLAGES_FOND.ECART_TEXTE_MM && pos < r.x + r.l + REGLAGES_FOND.ECART_TEXTE_MM));
      const apres = couperFond(m, "pl-2", k.cote, { couleur: "accent", photo: k.photo, ligne: k.ligne, vers: k.vers });
      if (bande < REGLAGES_FOND.BANDE_MIN_MM - 1e-6 || tout - bande < REGLAGES_FOND.BANDE_MIN_MM - 1e-6 || coupeTexte || apres === m || !contenuValide(apres)) fautes++;
    }
  }
  ok(`fonds : CG-165 sur les ${pages.length} gabarits page, ${essais} coupes proposées : bandes d'au moins ${REGLAGES_FOND.BANDE_MIN_MM} mm, aucune ligne dans un texte, toutes posées et relues (${fautes} faute(s))`, essais > 20 && fautes === 0);
  ok("fonds : CG-165 aucune coupe sur une pleine page ; au plus quatre propositions par planche",
    coupesPossibles(mag([planche("pl-1", null, dPlein), planche("pl-2", dPlein, dPlein)]), "pl-2").length === 0
      && pages.every((t) => { const d = dispo(t.id, nPh(t.id), []); return coupesPossibles(mag([planche("pl-1", null, d), planche("pl-2", d, d)]), "pl-2").length <= REGLAGES_FOND.COUPES_PROPOSEES; }));

  const mA = mag([planche("pl-1", null, dAere), planche("pl-2", dAere, dAere)]);
  const k0 = coupesPossibles(mA, "pl-2")[0];
  ok("fonds : la planche aérée a au moins une coupe proposée", !!k0);
  if (!k0) return;
  const coupe = { couleur: "accent" as const, photo: k0.photo, ligne: k0.ligne, vers: k0.vers };
  const mC = couperFond(mA, "pl-2", k0.cote, coupe);
  ok("fonds : couperFond écrit l'intention seule, relue exactement ; la reposer ne change rien ; null la retire et efface la clé",
    JSON.stringify(mC.planches[1].coupe?.[k0.cote]) === JSON.stringify(coupe) && contenuValide(mC) && couperFond(mC, "pl-2", k0.cote, coupe) === mC
      && !("coupe" in couperFond(mC, "pl-2", k0.cote, null).planches[1]));
  ok("fonds : la relecture refuse une coupe mal formée (ligne inconnue, clé en trop, côté gauche d'une première page)",
    !coupesValides({ gauche: { ...coupe, ligne: "biais" } }) && !coupesValides({ gauche: { ...coupe, x: 1 } }) && !coupesValides({ gauche: coupe }, "droite") && !coupesValides({}));
  ok("fonds : une coupe impossible sur le gabarit ne se pose pas (photo absente)", couperFond(mA, "pl-2", k0.cote, { ...coupe, photo: 9 }) === mA);
  /* la coupe suit le gabarit : passé en pleine page, elle ne se dessine plus, mais reste écrite (et revient si le gabarit revient) */
  const pC = mC.planches[1];
  const plein2: Planche = { ...pC, [k0.cote]: dPlein };
  ok("fonds : la coupe suit le gabarit (pleine page : rien ne se dessine ; le gabarit revient : la coupe aussi)",
    piecesDeCoupe(pC, null, { perdu: false }).length === 1 && piecesDeCoupe(plein2, null, { perdu: false }).length === 0 && rectCoupe(lirePage(pC, k0.cote, null), coupe) !== null);
  const perdu = piecesDeCoupe(pC, null, { perdu: true })[0];
  ok("fonds : à l'export la coupe déborde de 3 mm sur les bords extérieurs seulement, jamais au pli",
    !!perdu && (k0.cote === "droite" ? perdu.rect.x >= PAGE_L - 1e-6 : perdu.rect.x + perdu.rect.l <= PAGE_L + 1e-6));

  /* ─── 3. la réserve ─── */
  const mM = poserMotif(mC, "pl-2", "double", "MF-05", style);
  const res = reservesDuTexte(mM.planches[1], null);
  const ecrits = (["gauche", "droite"] as const).reduce((s, c) => s + lirePage(mM.planches[1], c, null).ecrits.length, 0);
  ok(`fonds : CG-167 une réserve unie sous chaque texte écrit d'une page à motif (${res.length} pour ${ecrits} textes), aucune sans motif`,
    res.length === ecrits && res.length > 0 && reservesDuTexte(mC.planches[1], null).length === 0 && res.every((r) => r.nature === "reserve"));
  const vides = { ...mM.planches[1], gauche: dispo(aere.id, nPh(aere.id), Array(nTx(aere.id)).fill("")), droite: dispo(aere.id, nPh(aere.id), Array(nTx(aere.id)).fill("")) };
  ok("fonds : un cadre texte vide n'a pas de réserve (il ne part pas à l'export)", reservesDuTexte(vides, null).length === 0);

  /* ─── 4. l'export ─── */
  const texte = (m: Magazine) => construireIdml(m, new Map(), { liens: { mode: "relatif" } }).filter((f) => /^Spreads\//.test(f.chemin)).map((f) => f.contenu).join("\n");
  let idmlOk = false;
  try {
    const avant = texte(mA), avec = texte(mM);
    idmlOk = !avant.includes("Couleur coupée") && avec.includes(`Name="Couleur coupée ${k0.cote}"`) && avec.includes("Réserve du texte");
  } catch { idmlOk = false; }
  ok("fonds : l'IDML sans coupe n'a ni « Couleur coupée » ni réserve ; avec, des rectangles nommés (D28 : le rectangle de fond déjà relu)", idmlOk);
  const pdfA = planPdf(mA)[1], pdfM = planPdf(mM)[1];
  ok("fonds : le PDF porte la coupe et les réserves comme des fonds (rectangles unis)",
    pdfM.objets.filter((o) => o.type === "fond").length === pdfA.objets.filter((o) => o.type === "fond").length + 1 + res.length);

  /* ─── 5. la hauteur du fond, tirée à la main (07/12) ─── */
  const moitie = { y0: PAGE_H / 2, y1: PAGE_H };
  ok("fonds : sans fond ni motif, régler la hauteur ne change rien", borderFond(mA, "pl-2", "double", moitie) === mA);
  const mF = colorerFond(mA, "pl-2", "double", "accent");
  const mB = borderFond(mF, "pl-2", "double", moitie);
  const pB = mB.planches[1];
  const ecran = piecesDuFond(pB.fond, null, { perdu: false }, pB.bande);
  const exp = piecesDuFond(pB.fond, null, { perdu: true }, pB.bande);
  ok("fonds : à mi-hauteur sur la double, une seule pièce sur les deux pages, de 148,5 à 297 mm ; relue ; reposée, rien ne change",
    ecran.length === 1 && ecran[0].cote === "double" && Math.abs(ecran[0].rect.y - PAGE_H / 2) < 1e-6 && Math.abs(ecran[0].rect.h - PAGE_H / 2) < 1e-6
      && contenuValide(mB) && borderFond(mB, "pl-2", "double", moitie) === mB);
  ok("fonds : à l'export la bande déborde de 3 mm au bord de la page seulement (en bas), pas en haut au milieu de la page",
    exp.length === 1 && Math.abs(exp[0].rect.y - PAGE_H / 2) < 1e-6 && Math.abs(exp[0].rect.y + exp[0].rect.h - (PAGE_H + 3)) < 1e-6);
  const mBM = poserMotif(mB, "pl-2", "double", "MF-05", style);
  const ap = aplatsMotifsPlanche(mBM.planches[1].motif, null, mBM.planches[1].bande);
  ok(`fonds : le motif suit la même bande (${ap.length} formes, aucune au-dessus de 148,5 mm)`, ap.length > 0 && ap.every((a) => a.y >= PAGE_H / 2 - 1e-6));
  const pdfB = planPdf(mB)[1].objets.filter((o) => o.type === "fond");
  ok("fonds : le PDF porte la bande comme un fond uni de la bonne hauteur", pdfB.length === 1 && pdfB[0].type === "fond" && Math.abs(pdfB[0].rect.y - PAGE_H / 2) < 1e-6);
  ok("fonds : la page entière efface la bande ; une bande trop mince ne se pose pas",
    !("bande" in borderFond(mB, "pl-2", "double", { y0: 0, y1: PAGE_H }).planches[1]) && !("bande" in borderFond(mB, "pl-2", "double", null).planches[1])
      && borderFond(mF, "pl-2", "double", { y0: 100, y1: 105 }) === mF);
  ok("fonds : la relecture refuse une bande hors page, trop mince, pleine, mal formée, ou du mauvais côté d'une page seule",
    !bandesValides({ gauche: { y0: 0, y1: 300 } }) && !bandesValides({ gauche: { y0: 10, y1: 12 } }) && !bandesValides({ gauche: { y0: 0, y1: PAGE_H } })
      && !bandesValides({ gauche: { y0: 0, y1: 100, x: 1 } }) && !bandesValides({ gauche: moitie }, "droite") && !bandesValides({}) && bandesValides({ droite: moitie }, "droite"));
  const mR = retirerFond(mBM, "pl-2", "double");
  ok("fonds : retirer le fond enlève d'un geste couleur, motif et hauteur, et se relit", !("fond" in mR.planches[1]) && !("motif" in mR.planches[1]) && !("bande" in mR.planches[1]) && contenuValide(mR) && retirerFond(mR, "pl-2", "double") === mR);
  const mG = colorerFond(mB, "pl-2", "gauche", null);
  ok("fonds : la couleur retirée d'une page emporte sa bande, l'autre page garde la sienne", !mG.planches[1].bande?.gauche && !!mG.planches[1].bande?.droite && contenuValide(mG));

  /* ─── 6. la largeur du fond, coupée sur les côtés (08/12) ─── */
  const PL = 2 * PAGE_L;
  const mL = borderFond(mF, "pl-2", "double", { y0: 0, y1: PAGE_H, x0: 30, x1: PL - 30 });
  const pL = mL.planches[1];
  const eL = piecesDuFond(pL.fond, null, { perdu: true }, pL.bande);
  ok("fonds : rentré de 30 mm de chaque côté sur la double, une seule pièce de 30 à 390 mm, sans fond perdu sur les côtés, avec en haut et en bas ; relue",
    eL.length === 1 && eL[0].cote === "double" && Math.abs(eL[0].rect.x - 30) < 1e-6 && Math.abs(eL[0].rect.x + eL[0].rect.l - (PL - 30)) < 1e-6
      && Math.abs(eL[0].rect.y + 3) < 1e-6 && contenuValide(mL) && pL.bande?.gauche?.x0 === 30 && pL.bande?.gauche?.x1 === undefined && pL.bande?.droite?.x1 === PAGE_L - 30);
  const aL = aplatsMotifsPlanche(poserMotif(mL, "pl-2", "double", "MF-05", style).planches[1].motif, null, pL.bande);
  ok(`fonds : le motif reste dans la largeur coupée (${aL.length} formes, toutes entre 30 et 390 mm)`, aL.length > 0 && aL.every((a) => a.x >= 30 - 1e-6 && a.x + a.l <= PL - 30 + 1e-6));
  const mH = borderFond(mF, "pl-2", "gauche", { y0: 0, y1: PAGE_H, x1: PAGE_L / 2 });
  const eH = piecesDuFond(mH.planches[1].fond, null, { perdu: true }, mH.planches[1].bande);
  ok("fonds : la page gauche coupée à mi-largeur s'arrête au milieu (fond perdu au bord extérieur), la droite reste pleine : deux pièces",
    eH.length === 2 && Math.abs(eH[0].rect.x + 3) < 1e-6 && Math.abs(eH[0].rect.x + eH[0].rect.l - PAGE_L / 2) < 1e-6 && eH[1].cote === "droite" && contenuValide(mH));
  ok("fonds : sur la double, un bord qui passe le pli ne se pose pas ; une largeur trop mince non plus",
    borderFond(mF, "pl-2", "double", { y0: 0, y1: PAGE_H, x0: PAGE_L + 20 }) === mF && borderFond(mF, "pl-2", "gauche", { y0: 0, y1: PAGE_H, x0: 50, x1: 55 }) === mF);
  ok("fonds : la relecture refuse un bord écrit collé à la page (x0 = 0, x1 = la page) et accepte une bande d'avant (hauteur seule)",
    !bandesValides({ gauche: { y0: 0, y1: PAGE_H, x0: 0 } }) && !bandesValides({ gauche: { y0: 0, y1: PAGE_H, x1: PAGE_L } })
      && bandesValides({ gauche: { y0: 0, y1: PAGE_H, x0: 20 } }) && bandesValides({ gauche: moitie }));
}
