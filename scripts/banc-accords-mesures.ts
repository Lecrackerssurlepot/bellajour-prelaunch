/**
 * BANC DES ACCORDS (03/12/2026, fiche C25) : compose les bancs rejouables (Madère, le long voyage en famille) avec chaque accord allumé
 * seul (A table, B pleine page, C couleurs, D retour) puis tous, et rend des mesures GRATUITES : fautes dures du contrôle, pages presque
 * vides, blancs morts, répétition (suites identiques, famille la plus fréquente), part des niveaux 2 et 3, pleines pages, fonds posés.
 * Ni base, ni réseau, aucun appel d'IA. Lit les bancs hors git (`design-explorations/`).
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-accords-mesures.ts [--json <sortie.json>]
 */

import fs from "node:fs";
import path from "node:path";
import { composerAvecTrame, REGLAGES_V2_DEFAUT, REGLAGES_REVUE_DA, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { etiquettesDe } from "@/lib/mise-en-page/etiquettes";
import type { Magazine } from "@/lib/mise-en-page/magazine";
import { completerChaleur, entreeDuBanc, luminancesDuBanc, ouvrirBanc } from "./compositeur-banc";
import { gabaritVu, mesuresMagazine, mesuresPlanche } from "./banc-ab-mesures";
import type { Trame } from "@/lib/mise-en-page/compositeur/pose";

export const BASE_BANC_AB = "/Users/mathiasdurand/bellajour-prelaunch/design-explorations/banc-ab-2026-12-03";
export const BANCS_REJOUABLES = [
  { nom: "madere", banc: "../madere-2026-12-01/rejeu/banc-2", projet: "madere", type: "voyage nature, couple" },
  { nom: "joelle", banc: "../tunnel-2026-11-17", projet: "joelle", type: "long voyage en famille" },
  /* 03/12 nuit (refonte lot C) : un second voyage SANS dossier client (la fiche « la machine propose ») ; lecture v7 « v3-garder » */
  { nom: "martinique", banc: "../tunnel-2026-11-17", projet: "martinique", type: "séjour en famille, île" },
] as const;
export const REGLAGES_BANC: Partial<ReglagesV2> = { ...REGLAGES_REVUE_DA, densite: "serree", lieux: "nouveaux", entorses: "normal", dpiDouble150: true, recadrage: "normal", niveauGraphique: 2 };

export const VARIANTES: Record<string, ReglagesV2["accords"] | undefined> = {
  temoin: undefined,
  A: { table: true },
  B: { pleinEcran: true },
  C: { nuancier: "auto" },
  D: { retour: true },
  tous: { table: true, pleinEcran: true, nuancier: "auto", retour: true },
};

/** `extra` (02/12 soir) : d'autres réglages posés par-dessus ceux du banc (le réglage `place` de CG-29 à CG-32, `banc-place.ts`). */
export type Compositeur = (accords: ReglagesV2["accords"] | undefined, gout?: readonly string[], extra?: Partial<ReglagesV2>) => ReturnType<typeof composerAvecTrame>;

export async function preparerBanc(cb: (typeof BANCS_REJOUABLES)[number]) {
  const b = ouvrirBanc(path.resolve(BASE_BANC_AB, cb.banc), cb.projet);
  const e0 = entreeDuBanc(b);
  await completerChaleur(b, e0.photos);
  const lum = await luminancesDuBanc(b, e0.photos.map((p) => p.id));
  const compo: Compositeur = (accords, gout, extra) => composerAvecTrame({ ...e0, luminances: lum, couverture: null, fiche: { ...b.ficheDeBase, taille: "machine" }, v2: { ...REGLAGES_V2_DEFAUT, ...REGLAGES_BANC, ...(accords ? { accords } : {}), ...(gout?.length ? { gout } : {}), ...(extra ?? {}) }, corrections: null });
  return { b, compo, sources: { v1024: b.v1024, fichierDe: b.fichierDe } };
}

export function mesurer(r: ResultatCompo, trame?: Trame) {
  const m: Magazine = r.jet.magazine;
  const mm = mesuresMagazine(m);
  let n2 = 0, n3 = 0, pleines = 0, presqueVides = 0;
  const parties = Math.max(1, m.planches.length - 2);
  for (let i = 1; i < m.planches.length - 1; i++) {
    const niv = etiquettesDe(gabaritVu(m.planches[i])).niveau;
    if (niv === 2) n2++; else if (niv === 3) n3++;
    const mp = mesuresPlanche(m, i);
    /* une PLEINE page = une page imprimée à 90 % au moins par UNE seule photo (ou une photo seule à cheval sur le pli) */
    const pl = m.planches[i];
    const seules = (d: typeof pl.gauche) => (d?.photos ?? []).filter((a) => a.photoId).length === 1;
    if (pl.mode === "double") { if (seules(pl.double) && mp.pages.every((p) => p.occupee >= 0.9)) pleines += 2; }
    else for (const p of mp.pages) if (p.occupee >= 0.9 && seules(pl[p.page])) pleines++;
    presqueVides += mp.pages.filter((p) => p.occupee < 0.3).length;
  }
  return {
    fautes: r.controle.fautes.length, signaux: r.controle.signaux.length, doubles: m.planches.length - 2, presqueVides, blancsMorts: mm.blancsMorts,
    suitesIdentiques: mm.suitesIdentiques, familleFrequente: `${mm.plusFrequente.famille} ${Math.round(mm.plusFrequente.part * 100)} %`,
    niveau2: Math.round((n2 / parties) * 100), niveau3: Math.round((n3 / parties) * 100), pagesPleinesMesurees: pleines,
    /* les photos que la trame pose en pleine page ou en double (hors page 1, dernière page et ouvertures) */
    pleinesTrame: trame ? trame.planches.filter((p) => p.type !== "page1" && p.type !== "derniere" && p.idee !== "ouverture").flatMap((p) => [...(p.photos ?? []), ...(p.gauche?.photos ?? []), ...(p.droite?.photos ?? [])]).filter((x) => x.role === "pleine" || x.role === "double").length : null,
    pleineTenue: (r.doubles ?? []).reduce((s2, d) => s2 + (d.phrase.match(/en pleine page :/g)?.length ?? 0), 0), pleineManquee: (r.doubles ?? []).reduce((s2, d) => s2 + (d.phrase.match(/devait aller en pleine page/g)?.length ?? 0), 0),
    fonds: (r.accords?.fonds ?? []).filter((f) => f.sorte !== "aucun").length, retours: r.accords?.retours?.length ?? 0, retenu: r.accords?.retenu ?? null,
    pleineObligatoire: r.decisions.find((d) => d.regles.includes("CG-24") && d.ou === "lot")?.detail ?? null,
  };
}

async function main(): Promise<void> {
  const out: Record<string, Record<string, ReturnType<typeof mesurer>>> = {};
  for (const cb of BANCS_REJOUABLES) {
    const { compo } = await preparerBanc(cb);
    out[cb.nom] = {};
    for (const [nom, acc] of Object.entries(VARIANTES)) {
      const t0 = Date.now();
      const { resultat, trame } = compo(acc);
      out[cb.nom][nom] = mesurer(resultat, trame);
      console.log(`${cb.nom.padEnd(7)} ${nom.padEnd(7)} ${JSON.stringify(out[cb.nom][nom])} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }
  }
  const i = process.argv.indexOf("--json");
  if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(out, null, 1));
}

if (process.argv[1]?.endsWith("banc-accords-mesures.ts")) void main();
