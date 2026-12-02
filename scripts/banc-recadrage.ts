/**
 * BANC DU RECADRAGE (02/12/2026, CG-28) : pour les doubles où Mathias a vu un sujet coupé (banc A/B, paires 2, 3, 11, 12, 24), ce que le
 * compositeur SAVAIT de chaque photo (zone importante, visages, carte de chaleur, lecture IA) et ce que le cadrage retenu en montre. Rend
 * aussi les planches en JPEG (`--rendre <dossier> <suffixe>`) pour les paires avant/après. Lit les bancs hors git ; ni base, ni réseau,
 * AUCUN appel d'IA.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-recadrage.ts [--planches 1,24 [--accords '{"retour":true}']] [--rendre <dossier> <avant|apres>] [--json <fichier>]
 */

import fs from "node:fs";
import path from "node:path";
import type { ReglagesV2, ResultatCompo, PhotoCompo } from "@/lib/mise-en-page/compositeur";
import { cadresDe, type Magazine, type Planche } from "@/lib/mise-en-page/magazine";
import { cadrer } from "@/lib/mise-en-page/recadrage";
import { zonePerdueDe } from "@/lib/mise-en-page/compositeur/choixGabarit";
import { BANCS_REJOUABLES, preparerBanc } from "./banc-accords-mesures";
import { entreeDuBanc } from "./compositeur-banc";
import { rendrePlancheJpeg } from "./banc-ab-rendu";

type Cas = { nom: string; banc: "joelle" | "madere"; planche: number; reglages: Partial<ReglagesV2> };
/** Les doubles de la plainte (choix-a-ou-b.json) : la planche et les réglages de chaque côté jugé. */
export const CAS: readonly Cas[] = [
  { nom: "p13-simple", banc: "joelle", planche: 13, reglages: { accords: { table: true, type: "simple" } } },
  { nom: "p13-fou", banc: "joelle", planche: 13, reglages: { accords: { table: true, type: "fou" } } },
  { nom: "p10-pleinEcran", banc: "joelle", planche: 10, reglages: { accords: { pleinEcran: true } } },
  { nom: "p05-pleinEcran", banc: "joelle", planche: 5, reglages: { accords: { pleinEcran: true } } },
  { nom: "p28-temoin", banc: "joelle", planche: 28, reglages: {} },
  { nom: "p28-nuancier", banc: "joelle", planche: 28, reglages: { accords: { nuancier: "auto" } } },
  { nom: "p06-temoin", banc: "joelle", planche: 6, reglages: {} },
  { nom: "p07-pleinEcran", banc: "joelle", planche: 7, reglages: { accords: { pleinEcran: true } } },
  { nom: "p07-temoin", banc: "joelle", planche: 7, reglages: {} },
];

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Ce que montre chaque photo de la planche, et ce que le compositeur savait d'elle. */
export function lirePlanche(r: ResultatCompo, i: number, photos: Map<string, PhotoCompo>) {
  const m: Magazine = r.jet.magazine;
  const pl: Planche = m.planches[i];
  const out: Record<string, unknown>[] = [];
  const parts = (pl.mode === "double" ? [["double", pl.double]] : [["gauche", pl.gauche], ["droite", pl.droite]]) as ["double" | "gauche" | "droite", Planche["double"]][];
  for (const [cible, d] of parts) {
    if (!d) continue;
    let ip = 0;
    for (const c of cadresDe(d, cible)) {
      if (c.role !== "photo") continue;
      const a = d.photos[ip++];
      if (!a?.photoId) continue;
      const p = photos.get(a.photoId);
      if (!p) continue;
      const k = cadrer({ l: p.l, h: p.h }, { l: c.l, h: c.h }, a.recadrage);
      const win = { x: -k.x / k.l, y: -k.y / k.h, l: c.l / k.l, h: c.h / k.h };
      const z = r.zones?.[a.photoId];
      const zr = (b?: number[]) => (b ? { x: b[0], y: b[1], l: b[2], h: b[3] } : null);
      out.push({
        id: a.photoId, gabarit: d.templateId, cadre: `${r2(c.l)}×${r2(c.h)} mm (rapport ${r2(c.l / c.h)})`, photo: `${p.l}×${p.h} (rapport ${r2(p.l / p.h)})`,
        recadrage: a.recadrage, coupe: { haut: r2(win.y), bas: r2(1 - win.y - win.h), gauche: r2(win.x), droite: r2(1 - win.x - win.l), retire: r2(1 - win.l * win.h) },
        visages: p.visages.length, chaleur: !!p.chaleur, zoneEditeur: p.zone, coeur: z?.coeur ?? null, air: z?.air ?? null, toutLeCadre: z?.toutLeCadre ?? null, proteges: z?.proteges ?? null,
        coeurPerdu: z ? r2(zonePerdueDe(zr(z.coeur)!, win)) : null, airPerdu: z ? r2(zonePerdueDe(zr(z.air)!, win)) : null,
        ia: p.ia ? { role: p.ia.role, sujet: p.ia.sujet, plan: p.ia.plan, personnes: p.ia.personnes, personnesNombre: p.ia.personnesNombre ?? null, sujetSpecial: p.ia.sujetSpecial ?? null, pointAccroche: p.ia.pointAccroche ?? null, candidate: p.ia.candidate ?? null } : null,
        conseil: p.recadrageConseil ?? null,
      });
    }
  }
  const ou = `double ${i}`;
  return { photos: out, fautes: r.controle.fautes.filter((f) => f.ou === ou), signaux: r.controle.signaux.filter((f) => f.ou === ou && /zone|sujet|visage|personne|recadr/.test(f.faute)) };
}

async function main(): Promise<void> {
  const iR = process.argv.indexOf("--rendre");
  const dossier = iR > 0 ? process.argv[iR + 1] : null, suffixe = iR > 0 ? process.argv[iR + 2] : "";
  const iJ = process.argv.indexOf("--json");
  const json: Record<string, unknown> = {};
  const iP = process.argv.indexOf("--planches");
  /* `--planches 1,24` : ces planches du banc joelle, sans réglage (au lieu des cas de la plainte) */
  /* `--accords '{"retour":true}'` : ces planches sous ces accords (nommées `pNN-accords`) */
  const iA = process.argv.indexOf("--accords");
  const accords = iA > 0 ? (JSON.parse(process.argv[iA + 1]) as ReglagesV2["accords"]) : undefined;
  const choisis: readonly Cas[] = iP > 0 ? process.argv[iP + 1].split(",").map((n) => ({ nom: `p${n.padStart(2, "0")}-${accords ? "accords" : "temoin"}`, banc: "joelle" as const, planche: Number(n), reglages: accords ? { accords } : {} })) : CAS;
  for (const cb of BANCS_REJOUABLES) {
    const cas = choisis.filter((c) => c.banc === cb.nom);
    const tout = process.argv.includes("--madere") && cb.nom === "madere";
    if (!cas.length && !tout) continue;
    const { compo, sources, b } = await preparerBanc(cb);
    const photos = new Map(entreeDuBanc(b).photos.map((p) => [p.id, p]));
    /* la chaleur recalculée (completerChaleur) vit dans l'entrée de preparerBanc : on la relit par la composition */
    for (const c of cas) {
      const { resultat } = compo(c.reglages.accords, c.reglages.gout);
      const lu = lirePlanche(resultat, c.planche, photos);
      json[c.nom] = { ...lu, fautesTotal: resultat.controle.fautes.length };
      console.log(`\n=== ${c.nom} (fautes du magazine : ${resultat.controle.fautes.length})`);
      for (const p of lu.photos) console.log(JSON.stringify(p));
      for (const f of lu.fautes) console.log(`  FAUTE ${f.faute} : ${f.detail} (${f.regle})`);
      for (const f of lu.signaux) console.log(`  signal ${f.faute} : ${f.detail} (${f.regle})`);
      if (dossier) await rendrePlancheJpeg(resultat.jet.magazine, c.planche, sources, 1400, path.join(dossier, `${c.nom}-${suffixe}.jpg`));
    }
  }
  if (iJ > 0) fs.writeFileSync(process.argv[iJ + 1], JSON.stringify(json, null, 1));
}

if (process.argv[1]?.endsWith("banc-recadrage.ts")) void main();
