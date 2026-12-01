/**
 * LES MESURES DU CHOIX DU GABARIT (01/12/2026, fiche C23) : ce que la liste ordonnée CG-01 à CG-13 doit améliorer, relu sur les sorties d'un
 * rejeu (`compositeur-rejeu.ts --matrice`). Lecture seule ; écrit `mesures-choix.json` dans le dossier des variantes et imprime le tableau.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/compositeur-mesures-choix.ts <dossier des variantes> <variante> [<variante>…] [--planches 17,18,20]
 *
 * Par variante : fautes dures ; gabarits distincts (une page d'une forme « deux pages » compte pour elle) et part du plus employé ;
 * photos de note ≥ 0,8 posées sous un cinquième de page (vignette, CG-08) ; chevauchements qui cachent un sujet (CG-07) ; et, pour les
 * planches demandées, leurs gabarits, leurs photos et leur cadre. Aucun réseau, rien en base, aucun nom de client ici.
 */

import fs from "node:fs";
import path from "node:path";
import { cadresDe, type Disposition, type Magazine } from "@/lib/mise-en-page/magazine";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import { templateParId } from "@/lib/mise-en-page/magazine";
import { REGLAGES_CHOIX } from "@/lib/mise-en-page/compositeur/choixGabarit";

const args = process.argv.slice(2);
const iP = args.indexOf("--planches");
const planchesVues = iP >= 0 ? args[iP + 1].split(",").map(Number) : [];
const [dossier, ...variantes] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!dossier || !variantes.length) { console.error("usage : compositeur-mesures-choix.ts <dossier> <variante>…"); process.exit(2); }

type Sel = { selection: { photos: { id: string; etat: string; note: number }[] }; controle: { fautes: { faute: string; ou: string; detail: string }[] }; decisions: { quoi: string; ou: string; detail: string }[] };
const PAGE = 210 * 297;
const sortie: Record<string, unknown>[] = [];
for (const v of variantes) {
  const s = JSON.parse(fs.readFileSync(path.join(dossier, v, "selection.json"), "utf8")) as Sel;
  const j = JSON.parse(fs.readFileSync(path.join(dossier, v, "premier-jet.json"), "utf8")) as { magazine: Magazine; photos: Record<string, string> };
  const m = j.magazine;
  const note = new Map(s.selection.photos.map((p) => [p.id, p.note]));
  const nom = (id: string) => (j.photos[id] ?? id).replace(/\.[^.]+$/, "");
  const gabarits: string[] = [];
  const vignettes: string[] = [];
  const niveaux: Record<string, number> = {};
  const planches: Record<string, unknown> = {};
  m.planches.forEach((pl, i) => {
    const disps: [Disposition | null, "double" | "gauche" | "droite"][] = pl.mode === "double" ? [[pl.double, "double"]] : [[pl.gauche, "gauche"], [pl.droite, "droite"]];
    const vue: string[] = [];
    for (const [d, cible] of disps) {
      if (!d || !d.photos.length) continue;
      gabarits.push(d.templateId);
      const t = templateParId(d.templateId);
      if (t) { const n = etiquettesDe(t).niveau; niveaux[n] = (niveaux[n] ?? 0) + 1; }
      const cadres = cadresDe(d, cible).filter((c) => c.role === "photo");
      d.photos.forEach((a, k) => {
        if (!a.photoId) return;
        const c = cadres[k];
        const s0 = note.get(a.photoId) ?? 0;
        const part = c ? (c.l * c.h) / PAGE : 0;
        if (s0 >= REGLAGES_CHOIX.NOTE_PHOTO_FORTE && part < REGLAGES_CHOIX.PART_PAGE_PHOTO_FORTE) vignettes.push(`${nom(a.photoId)} (${s0.toFixed(2)}, ${Math.round(part * 100)} % de page) planche ${i}`);
        vue.push(`${cible}:${d.templateId}:${nom(a.photoId)}@${s0.toFixed(2)}=${Math.round(part * 100)}%`);
      });
    }
    if (planchesVues.includes(i)) planches[i] = vue;
  });
  const compte = new Map<string, number>();
  for (const g of gabarits) compte.set(g, (compte.get(g) ?? 0) + 1);
  const [plus, nPlus] = [...compte].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  const caches = s.decisions.filter((d) => /\(CG-07\)/.test(d.detail)).map((d) => `${d.quoi} : ${d.detail}`);
  const r = {
    variante: v, fautes: s.controle.fautes.length, fautesListe: s.controle.fautes.map((f) => `${f.faute} · ${f.ou}`),
    gabaritsDistincts: compte.size, poses: gabarits.length, plusEmploye: `${plus} × ${nPlus}`, partPlusEmploye: Math.round((100 * nPlus) / Math.max(1, gabarits.length)),
    niveaux, photosFortesEnVignette: vignettes.length, vignettes, sujetsCaches: caches.length, caches, planches,
  };
  sortie.push(r);
  console.log(`\n${v} : ${r.fautes} fautes dures · ${r.gabaritsDistincts} gabarits distincts sur ${r.poses} poses · plus employé ${r.plusEmploye} (${r.partPlusEmploye} %) · niveaux ${JSON.stringify(niveaux)} · fortes en vignette ${r.photosFortesEnVignette} · sujets cachés ${r.sujetsCaches}`);
  for (const f of r.fautesListe) console.log(`   faute : ${f}`);
  for (const x of vignettes) console.log(`   vignette : ${x}`);
  for (const x of caches) console.log(`   caché : ${x}`);
  for (const [k, x] of Object.entries(planches)) console.log(`   planche ${k} : ${(x as string[]).join("  ")}`);
}
fs.writeFileSync(path.join(dossier, "mesures-choix.json"), JSON.stringify(sortie, null, 1));
