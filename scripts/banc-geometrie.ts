/**
 * BANC DE LA GÉOMÉTRIE (02/12 nuit, CG-33 à CG-36, réglage `geometrie`) : compose les deux bancs rejouables (Madère, le long voyage en
 * famille) AVANT (les réglages d'aujourd'hui, donc avec `place`) puis APRÈS (les mêmes + `geometrie`), dans la variante « editeur »
 * (`REGLAGES_EDITEUR` tels quels, sans niveau graphique) et dans les six variantes des accords du banc A/B (`banc-accords-mesures.ts`), et
 * rend : par voyage et variante, les fautes dures, les sujets entamés, les blancs morts, les bandes vides du pied, la perte de rapport
 * (moyenne, maximale, photos au-delà des plafonds souple et dur), les bords presque alignés ; les fautes dures apparues et disparues ; et,
 * pour chaque double qui change, une image « avant | après » (une par paire distincte), et `mesures.md`. Lit les bancs hors git ; ni base, ni réseau,
 * AUCUN appel d'IA, n'écrit que dans le dossier donné (les photos sont celles de clients : le dossier reste hors git).
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-geometrie.ts <dossier de sortie> [--sans-images] [--bancs madere,joelle] [--variantes editeur,A]
 */

import fs from "node:fs";
import path from "node:path";
import { composerAvecTrame, REGLAGES_EDITEUR, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { cadresDe, type Cible, type Disposition, type Magazine, type Planche } from "@/lib/mise-en-page/magazine";
import type { Rect } from "@/lib/mise-en-page/geometrie";
import type { Trame } from "@/lib/mise-en-page/compositeur/pose";
import { REGLAGES_GEOMETRIE } from "@/lib/mise-en-page/compositeur/reglagesCompositeur";
import { bandePied, bordsPresqueAlignes, perteRapport } from "@/lib/mise-en-page/compositeur/geometrie";
import { BANCS_REJOUABLES, BASE_BANC_AB, VARIANTES, mesurer, preparerBanc } from "./banc-accords-mesures";
import { completerChaleur, entreeDuBanc, luminancesDuBanc, ouvrirBanc } from "./compositeur-banc";
import { rendrePlancheJpeg } from "./banc-ab-rendu";
import { paire } from "./banc-place";

const option = (nom: string): string | null => { const i = process.argv.indexOf(nom); return i > 0 ? process.argv[i + 1] ?? null : null; };
const signature = (pl: Planche) => JSON.stringify({ d: pl.double, g: pl.gauche, r: pl.droite, f: pl.fond ?? null });
const ENTAMES = new Set(["zone importante coupée", "sujet entamé par le recadrage", "zone importante entamée", "recadrage sans sujet connu", "personne en pied coupée"]);

/** Les mesures géométriques d'un magazine, lues sur les cadres posés (repère planche) : rien de la pose, les deux côtés se mesurent pareil. */
export function mesuresGeometrie(m: Magazine, trame: Trame) {
  const pertes: { id: string; planche: number; perte: number }[] = [];
  const bandes: string[] = [];
  let presque = 0;
  for (let i = 1; i < m.planches.length - 1; i++) {
    const pl = m.planches[i];
    const disps: [Cible, Disposition | null | undefined][] = pl.mode === "double" ? [["double", pl.double]] : [["gauche", pl.gauche], ["droite", pl.droite]];
    const photos: Rect[] = [], textes: Rect[] = [];
    for (const [cible, d] of disps) {
      if (!d) continue;
      const cs = cadresDe(d, cible);
      let ip = 0, it = 0;
      for (const c of cs) {
        if (c.role === "photo") {
          const a = d.photos[ip++];
          if (!a?.photoId) continue;
          photos.push(c);
          const ph = trame.photos[a.photoId];
          if (ph) pertes.push({ id: a.photoId, planche: i, perte: perteRapport(c, ph) });
        } else {
          const t = d.textes[it++];
          if (t?.contenu?.trim()) textes.push(c);
        }
      }
    }
    presque += bordsPresqueAlignes(photos).length;
    for (const pg of ["gauche", "droite"] as const) { const b = bandePied(photos, textes, pg); if (b) bandes.push(`${i}:${pg} ${Math.round(b.h)} mm ${b.cote}`); }
  }
  const v = pertes.map((x) => x.perte);
  const pire = [...pertes].sort((a, b) => b.perte - a.perte)[0];
  return {
    perteMoyenne: v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 1000) / 10 : 0,
    perteMax: pire ? Math.round(pire.perte * 1000) / 10 : 0, pirePhoto: pire ? `${pire.id} (planche ${pire.planche})` : "",
    auDelaSouple: v.filter((x) => x > REGLAGES_GEOMETRIE.PERTE_SOUPLE + 1e-9).length, auDelaDur: v.filter((x) => x > REGLAGES_GEOMETRIE.PERTE_DURE + 1e-9).length,
    bandesPied: bandes.length, bandes, presqueAlignes: presque,
  };
}

type Mesures = ReturnType<typeof mesuresGeometrie> & { fautes: number; entames: number; blancsMorts: number };

/** `mesures.md` : par voyage, la table avant / après de chaque variante, puis les fautes dures apparues et disparues. Relit le JSON du banc. */
export function ecrireMesuresMd(dossier: string): void {
  const json = JSON.parse(fs.readFileSync(path.join(dossier, "mesures-geometrie.json"), "utf8")) as Record<string, { avant: Mesures; apres: Mesures; nouvelles: string[]; parties: string[] }>;
  const cles = Object.keys(json).filter((k) => k.includes("/"));
  const out: string[] = ["# Banc de la géométrie (CG-33 à CG-36)", "", "AVANT = réglages du jour avec `place` ; APRÈS = les mêmes + `geometrie`. Généré par `scripts/banc-geometrie.ts`.", ""];
  for (const voyage of [...new Set(cles.map((k) => k.split("/")[0]))]) {
    out.push(`## ${voyage}`, "", "| variante | fautes dures | sujets entamés | blancs morts | bandes vides du pied | perte moyenne | perte max | > souple | > dure |", "|---|---|---|---|---|---|---|---|---|");
    const fl = (a: number, b: number) => `${a} → ${b}`;
    for (const k of cles.filter((x) => x.startsWith(voyage + "/"))) {
      const { avant: a, apres: b } = json[k];
      out.push(`| ${k.split("/")[1]} | ${fl(a.fautes, b.fautes)} | ${fl(a.entames, b.entames)} | ${fl(a.blancsMorts, b.blancsMorts)} | ${fl(a.bandesPied, b.bandesPied)} | ${fl(a.perteMoyenne, b.perteMoyenne)} % | ${fl(a.perteMax, b.perteMax)} % | ${fl(a.auDelaSouple, b.auDelaSouple)} | ${fl(a.auDelaDur, b.auDelaDur)} |`);
    }
    out.push("");
    for (const k of cles.filter((x) => x.startsWith(voyage + "/"))) {
      const { nouvelles, parties } = json[k];
      if (nouvelles.length || parties.length) out.push(`- ${k.split("/")[1]} :`, ...nouvelles.map((f) => `  - + ${f}`), ...parties.map((f) => `  - − ${f}`));
    }
    out.push("");
  }
  fs.writeFileSync(path.join(dossier, "mesures.md"), out.join("\n"));
}

const sujetsEntames = (r: ResultatCompo) => [...r.controle.fautes, ...r.controle.signaux].filter((f) => ENTAMES.has(f.faute)).length;

async function main(): Promise<void> {
  const dossier = process.argv[2];
  if (!dossier || dossier.startsWith("--")) throw new Error("usage : banc-geometrie.ts <dossier de sortie>");
  fs.mkdirSync(dossier, { recursive: true });
  const images = !process.argv.includes("--sans-images");
  const bancs = option("--bancs")?.split(",") ?? BANCS_REJOUABLES.map((b) => b.nom);
  const variantes = option("--variantes")?.split(",") ?? ["editeur", ...Object.keys(VARIANTES)];
  const json: Record<string, unknown> = {};
  const lignes: string[] = [];
  const vues = new Map<string, string>();
  const changees: { banc: string; variante: string; planche: number; image: string | null; fautesAvant: number; fautesApres: number }[] = [];
  for (const cb of BANCS_REJOUABLES) {
    if (!bancs.includes(cb.nom)) continue;
    const { compo, sources } = await preparerBanc(cb);
    /* la variante « editeur » : les réglages de l'éditeur tels quels (sans niveau graphique ni revue du DA), la même entrée */
    const b = ouvrirBanc(path.resolve(BASE_BANC_AB, cb.banc), cb.projet);
    const e0 = entreeDuBanc(b);
    await completerChaleur(b, e0.photos);
    const lum = await luminancesDuBanc(b, e0.photos.map((p) => p.id));
    const editeur = (extra: Partial<ReglagesV2>) => composerAvecTrame({ ...e0, luminances: lum, couverture: null, fiche: { ...b.ficheDeBase, taille: "machine" }, v2: { ...REGLAGES_EDITEUR, ...extra }, corrections: null });
    for (const v of variantes) {
      const t0 = Date.now();
      const av = v === "editeur" ? editeur({}) : compo(VARIANTES[v], undefined, { place: true });
      const ap = v === "editeur" ? editeur({ geometrie: true }) : compo(VARIANTES[v], undefined, { place: true, geometrie: true });
      const t1 = Date.now();
      const ra = av.resultat, rb = ap.resultat;
      const ma = { ...mesurer(ra, av.trame), entames: sujetsEntames(ra), ...mesuresGeometrie(ra.jet.magazine, av.trame) };
      const mb = { ...mesurer(rb, ap.trame), entames: sujetsEntames(rb), ...mesuresGeometrie(rb.jet.magazine, ap.trame) };
      const cle = (f: { faute: string; ou: string; detail: string }) => `${f.faute} · ${f.ou} · ${f.detail}`;
      const fa = new Set(ra.controle.fautes.map(cle)), fb = new Set(rb.controle.fautes.map(cle));
      const nouvelles = [...fb].filter((f) => !fa.has(f)), parties = [...fa].filter((f) => !fb.has(f));
      const decisions = rb.decisions.filter((d) => /\(CG-3[3-6]\)/.test(d.detail)).map((d) => `${d.quoi} ${d.ou} : ${d.detail}`);
      json[`${cb.nom}/${v}`] = { avant: ma, apres: mb, nouvelles, parties, decisions, signauxApres: rb.controle.signaux.filter((s) => /^CG-3[3-6]$/.test(s.regle)).map((s) => `${s.regle} ${s.ou} : ${s.faute}, ${s.detail}`) };
      const court = (x: typeof ma) => `fautes ${x.fautes} entamés ${x.entames} blancsMorts ${x.blancsMorts} bandesPied ${x.bandesPied} perte ${x.perteMoyenne}/${x.perteMax} % (>${REGLAGES_GEOMETRIE.PERTE_SOUPLE * 100} : ${x.auDelaSouple}, >${REGLAGES_GEOMETRIE.PERTE_DURE * 100} : ${x.auDelaDur}) presque ${x.presqueAlignes} presqueVides ${x.presqueVides}`;
      lignes.push(`${cb.nom.padEnd(7)} ${v.padEnd(8)} AVANT ${court(ma)}`, `${cb.nom.padEnd(7)} ${v.padEnd(8)} APRES ${court(mb)} (${((t1 - t0) / 1000).toFixed(1)} s)`);
      for (const f of nouvelles) lignes.push(`   + faute ${f}`);
      for (const f of parties) lignes.push(`   - faute ${f}`);
      console.log(lignes.slice(-2 - nouvelles.length - parties.length).join("\n"));
      const A = ra.jet.magazine, B = rb.jet.magazine;
      const n = Math.min(A.planches.length, B.planches.length);
      const fautesDe = (r: ResultatCompo, i: number) => r.controle.fautes.filter((f) => f.ou === `double ${i}`).length;
      for (let i = 1; i < n - 1; i++) {
        if (signature(A.planches[i]) === signature(B.planches[i])) continue;
        const cleP = `${cb.nom}|${signature(A.planches[i])}|${signature(B.planches[i])}`;
        let image = vues.get(cleP) ?? null;
        if (!image && images) {
          const nom = `${cb.nom}-p${String(i).padStart(2, "0")}-${v}`;
          const fa2 = path.join(dossier, `${nom}-avant.jpg`), fb2 = path.join(dossier, `${nom}-apres.jpg`);
          await rendrePlancheJpeg(A, i, sources, 700, fa2);
          await rendrePlancheJpeg(B, i, sources, 700, fb2);
          image = `${nom}-paire.jpg`;
          await paire(fa2, fb2, `${nom} AVANT (place)`, "APRÈS (place + géométrie : CG-33 à CG-36)", path.join(dossier, image));
          fs.rmSync(fa2); fs.rmSync(fb2);
          vues.set(cleP, image);
        }
        changees.push({ banc: cb.nom, variante: v, planche: i, image, fautesAvant: fautesDe(ra, i), fautesApres: fautesDe(rb, i) });
      }
    }
  }
  json.changees = changees;
  fs.writeFileSync(path.join(dossier, "mesures-geometrie.json"), JSON.stringify(json, null, 1));
  fs.writeFileSync(path.join(dossier, "mesures-geometrie.txt"), lignes.join("\n") + "\n");
  ecrireMesuresMd(dossier);
  console.log(`${changees.length} doubles changées, ${new Set(changees.map((c) => c.image)).size} images`);
}

if (process.argv[1]?.endsWith("banc-geometrie.ts")) void main();
