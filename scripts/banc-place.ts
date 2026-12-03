/**
 * BANC DE LA PLACE (02/12 soir, CG-29 à CG-32) : compose les deux bancs rejouables (Madère, le long voyage en famille) dans chaque variante
 * des accords (témoin, A, B, C, D, tous), SANS puis AVEC le réglage `place`, et rend : les mesures de `banc-accords-mesures.ts` (mêmes
 * colonnes que `mesures-passe2`), les fautes dures apparues et disparues, les pages qui s'impriment moins, et, pour chaque double qui
 * change, une image « avant | après » (une par paire distincte). Lit les bancs hors git ; ni base, ni réseau, AUCUN appel d'IA.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-place.ts <dossier de sortie> [--sans-images] [--bancs madere,joelle] [--variantes temoin,B]
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { Magazine, Planche } from "@/lib/mise-en-page/magazine";
import type { Faute, ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { BANCS_REJOUABLES, VARIANTES, mesurer, preparerBanc } from "./banc-accords-mesures";
import { mesuresPlanche } from "./banc-ab-mesures";
import { rendrePlancheJpeg } from "./banc-ab-rendu";

const option = (nom: string): string | null => { const i = process.argv.indexOf(nom); return i > 0 ? process.argv[i + 1] ?? null : null; };
const cleFaute = (f: Faute) => `${f.faute} · ${f.ou} · ${f.detail}`;
/** Ce que montre une planche (gabarits, cadres retouchés, photos et recadrages) : deux planches égales ici sont les mêmes à l'œil. */
const signature = (pl: Planche) => JSON.stringify({ d: pl.double, g: pl.gauche, r: pl.droite, f: pl.fond ?? null });
/** Les photos d'une planche, dans l'ordre. */
const photosDe = (pl: Planche) => [pl.double, pl.gauche, pl.droite].flatMap((d) => (d?.photos ?? []).map((a) => a.photoId).filter((x): x is string => !!x));

/** Les parts imprimées par page (photos et encre des textes), pour dire si une page a plus de blanc qu'avant. */
function parts(m: Magazine): Map<string, number> {
  const out = new Map<string, number>();
  for (let i = 1; i < m.planches.length - 1; i++) for (const p of mesuresPlanche(m, i).pages) out.set(`${i}:${p.page}`, p.occupee);
  return out;
}

export async function paire(a: string, b: string, titreA: string, titreB: string, sortie: string): Promise<void> {
  const [ma, mb] = await Promise.all([sharp(a).metadata(), sharp(b).metadata()]);
  const L = ma.width ?? 700, H = ma.height ?? 500, Lb = mb.width ?? L, Hb = mb.height ?? H;
  const bandeau = 40, ecart = 20;
  const svg = (t: string, l: number) => Buffer.from(`<svg width="${l}" height="${bandeau}"><text x="10" y="26" font-family="Helvetica" font-size="15" fill="#ffffff">${t.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text></svg>`);
  await sharp({ create: { width: L + ecart + Lb, height: bandeau + Math.max(H, Hb), channels: 3, background: { r: 136, g: 136, b: 136 } } })
    .composite([
      { input: svg(titreA, L), left: 0, top: 0 }, { input: svg(titreB, Lb), left: L + ecart, top: 0 },
      { input: a, left: 0, top: bandeau }, { input: b, left: L + ecart, top: bandeau },
    ]).jpeg({ quality: 82 }).toFile(sortie);
}

async function main(): Promise<void> {
  const dossier = process.argv[2];
  if (!dossier || dossier.startsWith("--")) throw new Error("usage : banc-place.ts <dossier de sortie>");
  fs.mkdirSync(dossier, { recursive: true });
  const images = !process.argv.includes("--sans-images");
  const bancs = option("--bancs")?.split(",") ?? BANCS_REJOUABLES.map((b) => b.nom);
  const variantes = option("--variantes")?.split(",") ?? Object.keys(VARIANTES);
  const json: Record<string, unknown> = {};
  const lignes: string[] = [];
  const vues = new Map<string, string>();
  const changees: { banc: string; variante: string; planche: number; image: string | null; avant: string[]; apres: string[] }[] = [];
  for (const cb of BANCS_REJOUABLES) {
    if (!bancs.includes(cb.nom)) continue;
    const { compo, sources } = await preparerBanc(cb);
    for (const v of variantes) {
      const acc = VARIANTES[v];
      const t0 = Date.now();
      const av = compo(acc), t1 = Date.now();
      const ap = compo(acc, undefined, { place: true }), t2 = Date.now();
      const ra: ResultatCompo = av.resultat, rb: ResultatCompo = ap.resultat;
      const ma = mesurer(ra, av.trame), mb = mesurer(rb, ap.trame);
      const fa = new Set(ra.controle.fautes.map(cleFaute)), fb = new Set(rb.controle.fautes.map(cleFaute));
      const nouvelles = [...fb].filter((f) => !fa.has(f)), parties = [...fa].filter((f) => !fb.has(f));
      const pa = parts(ra.jet.magazine), pb = parts(rb.jet.magazine);
      const memesPhotos = ra.jet.magazine.planches.length === rb.jet.magazine.planches.length
        && ra.jet.magazine.planches.every((pl, i) => photosDe(pl).slice().sort().join() === photosDe(rb.jet.magazine.planches[i]).slice().sort().join());
      /* une page « a plus de blanc » : même planche, mêmes photos, imprimée moins (à 0,5 point près) */
      const moins: string[] = [];
      for (const [k, x] of pa) { const y = pb.get(k); const i = Number(k.split(":")[0]); if (y !== undefined && y < x - 0.005 && photosDe(ra.jet.magazine.planches[i]).sort().join() === photosDe(rb.jet.magazine.planches[i]).sort().join()) moins.push(`${k} ${Math.round(x * 100)} → ${Math.round(y * 100)} %`); }
      const signaux = (r: ResultatCompo) => r.controle.signaux.filter((s) => /^CG-(29|30|31)$/.test(s.regle)).map((s) => `${s.regle} ${s.ou} : ${s.detail}`);
      json[`${cb.nom}/${v}`] = { avant: ma, apres: mb, nouvelles, parties, moins, memesPhotos, signauxApres: signaux(rb), decisions: rb.decisions.filter((d) => /\(CG-(29|30|31|32)\)/.test(d.detail)).map((d) => `${d.ou} : ${d.detail}`) };
      lignes.push(`${cb.nom.padEnd(7)} ${v.padEnd(7)} AVANT ${JSON.stringify(ma)}`, `${cb.nom.padEnd(7)} ${v.padEnd(7)} APRES ${JSON.stringify(mb)} (${((t1 - t0) / 1000).toFixed(1)} s / ${((t2 - t1) / 1000).toFixed(1)} s)`);
      for (const f of nouvelles) lignes.push(`   + faute ${f}`);
      for (const f of parties) lignes.push(`   - faute ${f}`);
      for (const x of moins) lignes.push(`   ! page imprimée moins : ${x}`);
      console.log(lignes.slice(-2 - nouvelles.length - parties.length - moins.length).join("\n"));
      /* les doubles qui changent */
      const A = ra.jet.magazine, B = rb.jet.magazine;
      const n = Math.min(A.planches.length, B.planches.length);
      for (let i = 1; i < n - 1; i++) {
        if (signature(A.planches[i]) === signature(B.planches[i])) continue;
        const cle = `${cb.nom}|${signature(A.planches[i])}|${signature(B.planches[i])}`;
        let image = vues.get(cle) ?? null;
        if (!image && images) {
          const nom = `${cb.nom}-p${String(i).padStart(2, "0")}-${v}`;
          const fa2 = path.join(dossier, `${nom}-avant.jpg`), fb2 = path.join(dossier, `${nom}-apres.jpg`);
          await rendrePlancheJpeg(A, i, sources, 700, fa2);
          await rendrePlancheJpeg(B, i, sources, 700, fb2);
          image = `${nom}-paire.jpg`;
          await paire(fa2, fb2, `${nom} AVANT (sans le réglage place)`, "APRÈS (place : CG-29 à CG-32)", path.join(dossier, image));
          fs.rmSync(fa2); fs.rmSync(fb2);
          vues.set(cle, image);
        }
        changees.push({ banc: cb.nom, variante: v, planche: i, image, avant: photosDe(A.planches[i]), apres: photosDe(B.planches[i]) });
      }
    }
  }
  json.changees = changees;
  fs.writeFileSync(path.join(dossier, "mesures-place.json"), JSON.stringify(json, null, 1));
  fs.writeFileSync(path.join(dossier, "mesures-place.txt"), lignes.join("\n") + "\n");
  console.log(`${changees.length} doubles changées, ${new Set(changees.map((c) => c.image)).size} images`);
}

if (process.argv[1]?.endsWith("banc-place.ts")) void main();
