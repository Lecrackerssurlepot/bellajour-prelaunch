/**
 * LA PLANCHE DES COMBOS DE POLICES (06/12) : un PDF à regarder, hors git. Par type d'album, le combo que `choisirCombo` choisit, rendu
 * avec les VRAIES polices (celles déjà servies dans `public/polices/`, jamais `assets/typo/`), et ses trois alternatives ; puis le
 * classement de chaque police. Textes d'exemple inventés, aucune photo, aucune donnée de client.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/planche-accords-typo.ts [<fichier.pdf>]
 *
 * Par défaut : `design-explorations/polices-accords-2026-12-06/accords.pdf` du dépôt principal. Local, ni base, ni réseau.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import {
  CLASSEMENT, POLICES_CANVA_ABSENTES, TYPES_ALBUM, choisirCombo, nomFacette, type PropositionTypo, type TypeAlbum,
} from "@/lib/mise-en-page/accordsTypo";
import { nomFichierPolice } from "@/lib/mise-en-page/style";

const SORTIE = process.argv[2] ?? "/Users/mathiasdurand/bellajour-prelaunch/design-explorations/polices-accords-2026-12-06/accords.pdf";
const L = 842, H = 595;
const ENCRE = rgb(0.13, 0.1, 0.09), GRIS = rgb(0.45, 0.42, 0.4), FILET = rgb(0.82, 0.79, 0.75), PAPIER = rgb(0.98, 0.965, 0.94);

const EXEMPLES: Readonly<Record<TypeAlbum, { titre: string; sous: string }>> = {
  voyage: { titre: "Carnet du Sud", sous: "Douze jours, trois îles" },
  plage: { titre: "Plein été", sous: "La côte, de juillet à août" },
  ville: { titre: "La ville la nuit", sous: "Quatre jours, mille rues" },
  fete: { titre: "La bande", sous: "Une soirée qui a duré deux jours" },
  famille: { titre: "Maison de famille", sous: "Les étés chez nous" },
  mariage: { titre: "Le grand jour", sous: "Samedi, sous les platanes" },
  sport: { titre: "La course", sous: "Quarante-deux kilomètres" },
  enfance: { titre: "Premier été", sous: "Ses six premiers mois" },
  couple: { titre: "Nous deux", sous: "Un week-end à deux" },
  annee: { titre: "Notre année", sous: "Douze mois en images" },
};
const CORPS = "Le matin commence tôt. On marche jusqu'au port, on regarde les bateaux rentrer, on se promet de revenir. Plus tard, la lumière tombe sur les façades et tout devient plus lent : on s'assoit, on parle peu, on garde tout.";
const LEGENDE = "Samedi 12 juillet · 18 h 40";
const MOT_TYPE: Readonly<Record<TypeAlbum, string>> = {
  voyage: "Voyage", plage: "Plage", ville: "Ville", fete: "Fête", famille: "Famille", mariage: "Mariage", sport: "Sport", enfance: "Enfance", couple: "Couple", annee: "Une année",
};

async function main(): Promise<void> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const helvB = await doc.embedFont(StandardFonts.HelveticaBold);
  const cache = new Map<string, PDFFont>();
  const police = async (id: string, graisse: number): Promise<PDFFont> => {
    const k = `${id}|${graisse}`;
    const deja = cache.get(k);
    if (deja) return deja;
    const f = await doc.embedFont(readFileSync(join(process.cwd(), "public", "polices", nomFichierPolice(id, graisse))), { subset: true });
    cache.set(k, f);
    return f;
  };

  const fond = (pg: PDFPage): void => { pg.drawRectangle({ x: 0, y: 0, width: L, height: H, color: PAPIER }); };
  const lignes = (texte: string, f: PDFFont, t: number, largeur: number): string[] => {
    const out: string[] = [];
    let cur = "";
    for (const mot of texte.split(" ")) {
      const essai = cur ? `${cur} ${mot}` : mot;
      if (f.widthOfTextAtSize(essai, t) > largeur && cur) { out.push(cur); cur = mot; } else cur = essai;
    }
    if (cur) out.push(cur);
    return out;
  };
  const ajuster = (texte: string, f: PDFFont, t: number, largeur: number): number => {
    let s = t;
    while (s > 8 && f.widthOfTextAtSize(texte, s) > largeur) s -= 1;
    return s;
  };
  /** Écrit un paragraphe, rend le y sous la dernière ligne. */
  const para = (pg: PDFPage, texte: string, f: PDFFont, t: number, x: number, y: number, largeur: number, couleur = ENCRE, max = 99): number => {
    let yy = y;
    for (const l of lignes(texte, f, t, largeur).slice(0, max)) { pg.drawText(l, { x, y: yy - t, size: t, font: f, color: couleur }); yy -= t * 1.3; }
    return yy;
  };

  /** Un combo rendu dans une boîte : titre, sous-titre, corps, légende ; rend le y du bas. */
  const rendre = async (pg: PDFPage, pr: PropositionTypo, type: TypeAlbum, x: number, y: number, largeur: number, echelle: number, lignesCorps: number): Promise<number> => {
    const ex = EXEMPLES[type];
    const ft = await police(pr.titre.id, pr.titre.graisse);
    const titre = pr.titre.capitales ? ex.titre.toUpperCase() : ex.titre;
    const tt = ajuster(titre, ft, 64 * echelle, largeur);
    pg.drawText(titre, { x, y: y - tt, size: tt, font: ft, color: ENCRE });
    let yy = y - tt * 1.35;
    const fs = await police(pr.sousTitre.id, pr.sousTitre.graisse);
    const st = 15 * Math.max(echelle, 0.65);
    yy = para(pg, ex.sous, fs, st, x, yy, largeur, ENCRE, 2) - 4 * echelle;
    const fc = await police(pr.corps.id, pr.corps.graisse);
    yy = para(pg, CORPS, fc, 10.5 * Math.max(echelle, 0.8), x, yy, largeur, ENCRE, lignesCorps) - 4;
    const fl = await police(pr.legende.id, pr.legende.graisse);
    yy = para(pg, LEGENDE, fl, 7.5 * Math.max(echelle, 0.9), x, yy, largeur, GRIS);
    return yy;
  };
  const etiquette = (pr: PropositionTypo): string =>
    `${pr.combo} ${pr.nom} · titre ${nomFacette(pr.titre.id, pr.titre.graisse)}${pr.titre.capitales ? " (capitales)" : ""} · sous-titre ${nomFacette(pr.sousTitre.id, pr.sousTitre.graisse)} · corps ${nomFacette(pr.corps.id, pr.corps.graisse)} · légende ${nomFacette(pr.legende.id, pr.legende.graisse)}`;

  /* ── page 1 : le sommaire ── */
  {
    const pg = doc.addPage([L, H]);
    fond(pg);
    pg.drawText("Combos de polices : le choix par type d'album", { x: 40, y: H - 60, size: 22, font: helvB, color: ENCRE });
    pg.drawText("06/12/2026 · module accordsTypo.ts, NON branché · niveau décalé, ambiance devinée (aucune couleur ni tag : neutre)", { x: 40, y: H - 80, size: 9, font: helv, color: GRIS });
    let y = H - 115;
    pg.drawText("Type", { x: 40, y, size: 9, font: helvB, color: ENCRE });
    pg.drawText("Choisi", { x: 130, y, size: 9, font: helvB, color: ENCRE });
    pg.drawText("Autres propositions", { x: 470, y, size: 9, font: helvB, color: ENCRE });
    y -= 8;
    for (const t of TYPES_ALBUM) {
      const c = choisirCombo({ type: t });
      pg.drawLine({ start: { x: 40, y }, end: { x: L - 40, y }, thickness: 0.4, color: FILET });
      y -= 16;
      pg.drawText(MOT_TYPE[t], { x: 40, y, size: 10, font: helvB, color: ENCRE });
      const ft = await police(c.choisi.titre.id, c.choisi.titre.graisse);
      const nom = `${c.choisi.combo} ${c.choisi.nom}`;
      pg.drawText(nom, { x: 130, y, size: 13, font: ft, color: ENCRE });
      pg.drawText(`${nomFacette(c.choisi.titre.id, c.choisi.titre.graisse)} + ${nomFacette(c.choisi.corps.id, c.choisi.corps.graisse)}`, { x: 130, y: y - 11, size: 7.5, font: helv, color: GRIS });
      pg.drawText(c.alternatives.map((a) => `${a.combo} ${a.nom}`).join("  ·  "), { x: 470, y, size: 8.5, font: helv, color: ENCRE });
      y -= 20;
    }
    y -= 14;
    pg.drawText("Polices de « MAGAZINE - FONTS » absentes du catalogue (à acheter plus tard) :", { x: 40, y, size: 9, font: helvB, color: ENCRE });
    y -= 13;
    para(pg, POLICES_CANVA_ABSENTES.map((x) => (x.proche ? `${x.nom} (en attendant : ${nomFacette(x.proche, 400)})` : x.nom)).join(" · "), helv, 8.5, 40, y + 9, L - 80, GRIS);
  }

  /* ── une page par type ── */
  for (const t of TYPES_ALBUM) {
    const c = choisirCombo({ type: t });
    const pg = doc.addPage([L, H]);
    fond(pg);
    pg.drawText(`${MOT_TYPE[t].toUpperCase()}`, { x: 40, y: H - 40, size: 9, font: helvB, color: GRIS });
    pg.drawText(`choisi : ${c.choisi.raison}`, { x: 40, y: H - 53, size: 7.5, font: helv, color: GRIS });
    const xg = 40, lg = 470;
    await rendre(pg, c.choisi, t, xg, H - 95, lg, 1, 6);
    pg.drawText(etiquette(c.choisi).slice(0, 140), { x: xg, y: 70, size: 7, font: helv, color: GRIS });
    para(pg, `Pourquoi le sous-titre : ${c.choisi.sousTitre.raison}. Le corps : ${c.choisi.corps.raison}.`, helv, 7, xg, 60, lg, GRIS, 3);
    pg.drawLine({ start: { x: 540, y: 40 }, end: { x: 540, y: H - 40 }, thickness: 0.5, color: FILET });
    pg.drawText("AUTRES PROPOSITIONS", { x: 560, y: H - 40, size: 8, font: helvB, color: GRIS });
    let y = H - 60;
    for (const a of c.alternatives) {
      pg.drawText(`${a.combo} ${a.nom} · ${nomFacette(a.titre.id, a.titre.graisse)} + ${nomFacette(a.corps.id, a.corps.graisse)}`, { x: 560, y: y - 7, size: 6.5, font: helv, color: GRIS });
      const bas = await rendre(pg, a, t, 560, y - 14, 242, 0.42, 3);
      y = bas - 14;
      pg.drawLine({ start: { x: 560, y: y + 6 }, end: { x: 802, y: y + 6 }, thickness: 0.4, color: FILET });
    }
  }

  /* ── le classement de chaque police ── */
  const parPage = 18;
  for (let d = 0; d < CLASSEMENT.length; d += parPage) {
    const pg = doc.addPage([L, H]);
    fond(pg);
    pg.drawText(`Classement des polices du catalogue (${d + 1} à ${Math.min(d + parPage, CLASSEMENT.length)} sur ${CLASSEMENT.length}) · * = à confirmer`, { x: 40, y: H - 40, size: 11, font: helvB, color: ENCRE });
    let y = H - 64;
    for (const x of CLASSEMENT.slice(d, d + parPage)) {
      const f = await police(x.id, x.graisse);
      pg.drawText(nomFacette(x.id, x.graisse), { x: 40, y: y - 14, size: ajuster(nomFacette(x.id, x.graisse), f, 16, 190), font: f, color: ENCRE });
      const cats = x.categories.map((k) => (x.aConfirmer?.includes(k) ? `${k}*` : k)).join(", ");
      pg.drawText(cats, { x: 240, y: y - 8, size: 8, font: helvB, color: ENCRE });
      pg.drawText(`rôles : ${x.roles.join(", ")} · ambiances : ${x.ambiances.join(", ")}`, { x: 240, y: y - 18, size: 7, font: helv, color: GRIS });
      para(pg, x.pourquoi, helv, 7, 500, y - 1, L - 540, GRIS, 2);
      y -= 28;
      pg.drawLine({ start: { x: 40, y: y + 3 }, end: { x: L - 40, y: y + 3 }, thickness: 0.3, color: FILET });
    }
  }

  mkdirSync(dirname(SORTIE), { recursive: true });
  writeFileSync(SORTIE, await doc.save());
  console.log(`${SORTIE} : ${doc.getPageCount()} pages, ${cache.size} polices embarquées`);
}

void main();
