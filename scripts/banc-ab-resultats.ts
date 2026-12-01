/**
 * BANC A/B (03/12/2026) : LE PDF POUR MATHIAS (`RESULTATS.pdf`), rien d'autre à lire. Gratuit : il ne relit que ce que le banc a écrit
 * (variantes, notes du juge, rejeu du tour 2) et rend les planches-contact du magazine avant et après. Hors git, aucun réseau.
 *
 *   npx tsx --tsconfig tsconfig.json scripts/banc-ab.ts …            # d'abord : variantes, juger, rejouer
 *   npx tsx --tsconfig tsconfig.json scripts/banc-ab-resultats.ts <dossier du banc> --modele gpt-5.4 --retenues CG-17 [--doubles 10]
 *
 * La note qui décide est celle du JUGE COMBINÉ (le plus proche du DA à l'étalonnage) : la note du juge IA, « blanc » forcé à 0 quand la
 * mesure gratuite du blanc mort le dit, et une faute dure du moteur vaut refus. La gagnante d'une double est la mieux notée.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Magazine } from "@/lib/mise-en-page/magazine";
import { score, verdict, type NoteA, type Notes } from "./banc-ab-juge";
import { rendrePlancheJpeg } from "./banc-ab-rendu";
import { ouvrirBanc } from "./compositeur-banc";
import type { ConfigRejeu, VarianteBanc } from "./banc-ab";

const ARGS = process.argv.slice(2);
const option = (nom: string): string | null => { const i = ARGS.indexOf(nom); return i >= 0 ? ARGS[i + 1] ?? null : null; };
const lireJson = <X>(f: string): X => JSON.parse(fs.readFileSync(f, "utf8")) as X;

/** Le juge combiné : la note IA, « blanc » à 0 sous la mesure du blanc mort, refus sur une faute dure. */
export function noteCombinee(v: VarianteBanc, n: NoteA | undefined): { score: number; verdict: string; notes: Notes | null } | null {
  if (v.fautesDures.length) return { score: 0, verdict: "refuser", notes: null };
  if (!n) return v.blancMort ? { score: 0, verdict: "refuser", notes: null } : null;
  const notes = v.blancMort ? { ...n.notes, blanc: 0 } : n.notes;
  return { score: score(notes), verdict: verdict(notes), notes };
}

const LISIBLE = new Set([..."’‘“”…–—•€œŒ"]);
const propre = (s: string) => [...s.replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/→/g, "->").replace(/×/g, "x").replace(/[  ]/g, " ")].map((c) => (c.charCodeAt(0) <= 0xff || LISIBLE.has(c) ? c : "")).join("");

function lignes(texte: string, f: PDFFont, taille: number, largeur: number): string[] {
  const out: string[] = [];
  let l = "";
  for (const m of propre(texte).split(/\s+/)) {
    const essai = l ? `${l} ${m}` : m;
    if (f.widthOfTextAtSize(essai, taille) > largeur && l) { out.push(l); l = m; } else l = essai;
  }
  if (l) out.push(l);
  return out;
}

const ENCRE = rgb(0.13, 0.12, 0.11), GRIS = rgb(0.45, 0.43, 0.4), BRIQUE = rgb(0.72, 0.29, 0.18), VERT = rgb(0.2, 0.45, 0.3);
const L = 842, H = 595, M = 28;

type Doc = { pdf: PDFDocument; f: PDFFont; fb: PDFFont };
function ecrire(p: PDFPage, d: Doc, texte: string, x: number, y: number, taille: number, opts: { gras?: boolean; couleur?: ReturnType<typeof rgb>; largeur?: number; max?: number } = {}): number {
  const f = opts.gras ? d.fb : d.f;
  const ls = lignes(texte, f, taille, opts.largeur ?? L - 2 * M).slice(0, opts.max ?? 99);
  ls.forEach((l, k) => p.drawText(l, { x, y: y - k * taille * 1.25, size: taille, font: f, color: opts.couleur ?? ENCRE }));
  return y - ls.length * taille * 1.25;
}

async function image(d: Doc, p: PDFPage, f: string, x: number, yHaut: number, l: number): Promise<number> {
  const b = await sharp(f).resize({ width: Math.round(l * 2) }).jpeg({ quality: 82 }).toBuffer();
  const im = await d.pdf.embedJpg(b);
  const h = (l * im.height) / im.width;
  p.drawImage(im, { x, y: yHaut - h, width: l, height: h });
  return h;
}

function legende(v: VarianteBanc): string {
  const e = v.etiquettes;
  if (e.sorte === "temoin") return "aujourd'hui (témoin)";
  if (e.sorte === "regle") return `avec ${v.regle}`;
  if (e.sorte === "fond") return `fond ${e.fond} ${e.fondCote ?? ""}`.trim();
  if (e.sorte === "texte") return "titre du lieu";
  return `${e.forme === "deux pages" ? "deux pages" : "gabarit"} niv. ${e.niveauVu}${e.miroir ? ", miroir" : ""}${e.pleineDouble ? ", pleine double" : e.pleinesPages ? `, ${e.pleinesPages} pleine(s) page(s)` : ""}`;
}

/** Une page : les variantes d'une double côte à côte, la gagnante entourée, sa raison en une ligne. */
async function pageDouble(d: Doc, titre: string, dt: string, vs: VarianteBanc[], notes: Record<string, NoteA>): Promise<void> {
  const p = d.pdf.addPage([L, H]);
  let y = ecrire(p, d, titre, M, H - M - 10, 13, { gras: true });
  const nc = vs.map((v) => ({ v, n: noteCombinee(v, notes[v.id]) }));
  const notees = nc.filter((x) => x.n);
  const gagnante = [...notees].sort((a, b) => b.n!.score - a.n!.score)[0];
  const col = vs.length <= 2 ? 2 : 3, lImg = (L - 2 * M - (col - 1) * 14) / col;
  y -= 8;
  let hLigne = 0;
  for (let k = 0; k < vs.length; k++) {
    const { v, n } = nc[k];
    const x = M + (k % col) * (lImg + 14);
    if (k % col === 0 && k) { y -= hLigne + 34; }
    const h = await image(d, p, path.join(dt, v.image), x, y, lImg);
    hLigne = h;
    const g = gagnante && gagnante.v.id === v.id;
    if (g) p.drawEllipse({ x: x + lImg / 2, y: y - h / 2, xScale: lImg / 2 + 9, yScale: h / 2 + 9, borderColor: BRIQUE, borderWidth: 2.5 });
    ecrire(p, d, legende(v), x, y - h - 12, 8.5, { gras: g, largeur: lImg });
    const txt = n ? (v.fautesDures.length ? "éliminée (faute dure du moteur)" : !notes[v.id] && v.blancMort ? "éliminée (blanc mort, gratuit)" : `${n.score}/100 · ${n.verdict}${v.blancMort ? " (blanc mort)" : ""}`) : "non notée";
    ecrire(p, d, txt, x, y - h - 23, 8.5, { couleur: g ? BRIQUE : GRIS, largeur: lImg });
  }
  if (gagnante) {
    const n = notes[gagnante.v.id];
    ecrire(p, d, `Gagnante (${legende(gagnante.v)}, ${gagnante.n!.score}/100) : ${n?.idee_en_une_phrase ?? ""}`, M, M + 22, 9.5, { gras: false, max: 2 });
  }
}

/** La planche-contact d'un magazine : chaque planche rendue à 300 px, quatre par ligne, un JPEG. */
async function contact(m: Magazine, sources: { v1024: string; fichierDe: Map<string, string> }, travail: string, nom: string): Promise<string> {
  const ims: string[] = [];
  for (let i = 1; i < m.planches.length - 1; i++) {
    const f = path.join(travail, `${nom}-${i}.jpg`);
    await rendrePlancheJpeg(m, i, sources, 300, f);
    ims.push(f);
  }
  const meta = await sharp(ims[0]).metadata();
  const lw = meta.width ?? 300, lh = meta.height ?? 213, g = 8, colonnes = 5;
  const lignesN = Math.ceil(ims.length / colonnes);
  const sortie = path.join(travail, `${nom}.jpg`);
  await sharp({ create: { width: colonnes * lw + (colonnes + 1) * g, height: lignesN * lh + (lignesN + 1) * g, channels: 3, background: "#e9e6e0" } })
    .composite(ims.map((f, k) => ({ input: f, left: g + (k % colonnes) * (lw + g), top: g + Math.floor(k / colonnes) * (lh + g) })))
    .jpeg({ quality: 85 }).toFile(sortie);
  return sortie;
}

async function main(): Promise<void> {
  const dossier = path.resolve(ARGS[0]);
  const modele = option("--modele") ?? "gpt-5.4";
  const retenues = (option("--retenues") ?? "").split(",").filter(Boolean);
  const nDoubles = Number(option("--doubles") ?? "10");
  const t1 = path.join(dossier, "tour-1"), t2 = path.join(dossier, option("--tour2") ?? "tour-2");
  const montrer = (option("--montrer") ?? "").split(",").filter(Boolean);
  const v1 = lireJson<VarianteBanc[]>(path.join(t1, "variantes.json"));
  const n1 = lireJson<Record<string, NoteA>>(path.join(t1, `notes-${modele}.json`));
  const v2 = fs.existsSync(path.join(t2, "variantes.json")) ? lireJson<VarianteBanc[]>(path.join(t2, "variantes.json")) : [];
  const n2 = fs.existsSync(path.join(t2, `notes-${modele}.json`)) ? lireJson<Record<string, NoteA>>(path.join(t2, `notes-${modele}.json`)) : {};
  const mags = fs.existsSync(path.join(t2, "magazines.json")) ? lireJson<Record<string, unknown>[]>(path.join(t2, "magazines.json")) : [];
  const resume = fs.existsSync(path.join(dossier, "travail", "resume.json")) ? lireJson<{ lignes: string[] }>(path.join(dossier, "travail", "resume.json")).lignes : [];

  const pdf = await PDFDocument.create();
  const d: Doc = { pdf, f: await pdf.embedFont(StandardFonts.Helvetica), fb: await pdf.embedFont(StandardFonts.HelveticaBold) };

  /* 1. la page de garde : ce qu'il faut retenir */
  {
    const p = pdf.addPage([L, H]);
    let y = ecrire(p, d, "Banc A/B des doubles, 03/12/2026", M, H - M - 14, 18, { gras: true });
    y = ecrire(p, d, "Les mêmes photos posées de plusieurs manières, notées par un juge IA calé sur la grille du directeur artistique. La gagnante de chaque double est entourée.", M, y - 8, 10.5, { couleur: GRIS });
    for (const l of resume) y = ecrire(p, d, `• ${l}`, M, y - 6, 10.5);
  }

  /* 2. la table des règles (tour 2) : le juge IA seul, puis le juge combiné (blanc mort mesuré = refus) */
  type Compte = { gagne: number; perd: number; egal: number; bancsGagnes: Set<string>; n: number };
  const vide = (): Compte => ({ gagne: 0, perd: 0, egal: 0, bancsGagnes: new Set<string>(), n: 0 });
  const parRegle = new Map<string, { ia: Compte; comb: Compte }>();
  const compter = (c: Compte, e: number, banc: string) => { c.n++; if (e >= 3) { c.gagne++; c.bancsGagnes.add(banc); } else if (e <= -3) c.perd++; else c.egal++; };
  for (const v of v2.filter((x) => x.regle)) {
    const t = v2.find((x) => !x.regle && x.banc === v.banc && x.planche === v.planche);
    if (!t) continue;
    const r = parRegle.get(v.regle!) ?? { ia: vide(), comb: vide() };
    if (n2[v.id] && n2[t.id]) compter(r.ia, score(n2[v.id].notes) - score(n2[t.id].notes), v.banc);
    const a = noteCombinee(v, n2[v.id]), b = noteCombinee(t, n2[t.id]);
    if (a && b) compter(r.comb, a.score - b.score, v.banc);
    parRegle.set(v.regle!, r);
  }
  const decisions = fs.existsSync(path.join(dossier, "travail", "regles.json")) ? lireJson<{ decisions: Record<string, string>; lignes: string[] }>(path.join(dossier, "travail", "regles.json")) : { decisions: {}, lignes: [] };
  {
    const p = pdf.addPage([L, H]);
    let y = ecrire(p, d, "Les règles testées : le magazine entier recomposé, règle allumée, contre aujourd'hui", M, H - M - 14, 14, { gras: true });
    y = ecrire(p, d, "Gagne / perd / égal : la double sous la règle notée au moins 3 points au-dessus / au-dessous de celle d'aujourd'hui. « IA » : le juge seul. « Combiné » : une page en blanc mort mesurée vaut refus (la règle du directeur artistique). Fautes, blancs morts, ouvertures pareilles : sur le magazine entier, avant > après.", M, y - 6, 8.5, { couleur: GRIS });
    const cols = [M, M + 78, M + 150, M + 222, M + 262, M + 340, M + 432, M + 516, M + 600];
    y -= 16;
    ["Règle", "IA g/p/é", "Combiné g/p/é", "Doubles", "Gagne sur", "Fautes", "Blancs morts", "Ouvertures pareilles", "Décision"].forEach((t, k) => p.drawText(t, { x: cols[k], y, size: 8.5, font: d.fb, color: ENCRE }));
    const nomBanc = (b: string) => (b === "madere" ? "Madère" : "famille");
    for (const id of [...new Set(mags.map((m) => String(m.regle)).filter((x) => x !== "temoin"))]) {
      y -= 15;
      const r = parRegle.get(id);
      const av = (b: string, k: string) => String(mags.find((t) => t.banc === b && t.regle === "temoin")?.[k]);
      const mm = mags.filter((m) => m.regle === id);
      const col = (k: string) => mm.map((m) => `${av(String(m.banc), k)}>${m[k]}`).join(" · ");
      const g = (c: Compte | undefined) => (c && c.n ? `${c.gagne}/${c.perd}/${c.egal}` : "-");
      const dec = decisions.decisions[id] ?? "écartée";
      const cells = [id, g(r?.ia), g(r?.comb), String(r?.ia.n ?? 0), r ? [...r.ia.bancsGagnes].map(nomBanc).join(", ") || "-" : "-", col("fautesControle"), col("blancsMorts"), col("ouverturesIdentiques"), dec];
      cells.forEach((t, k) => p.drawText(propre(t), { x: cols[k], y, size: 8.5, font: k === 8 ? d.fb : d.f, color: k === 8 ? (/^retenue/.test(dec) ? VERT : BRIQUE) : ENCRE }));
    }
    y -= 10;
    for (const l of decisions.lignes) y = ecrire(p, d, `• ${l}`, M, y - 5, 9);
  }

  /* 3. les doubles du tour 1 : les plus disputées d'abord (le plus grand écart entre la meilleure et le témoin) */
  const doubles = [...new Set(v1.map((v) => `${v.banc}|${v.planche}`))].map((k) => {
    const vs = v1.filter((v) => `${v.banc}|${v.planche}` === k);
    const sc = vs.map((v) => noteCombinee(v, n1[v.id])?.score ?? -1);
    const tem = vs.findIndex((v) => v.etiquettes.sorte === "temoin");
    return { k, vs, ecart: Math.max(...sc) - (sc[tem] ?? 0) };
  });
  const parBanc = new Map<string, typeof doubles>();
  for (const x of doubles) parBanc.set(x.k.split("|")[0], [...(parBanc.get(x.k.split("|")[0]) ?? []), x]);
  const choisies: typeof doubles = [];
  const listes = [...parBanc.values()].map((l) => [...l].sort((a, b) => b.ecart - a.ecart));
  for (let r = 0; choisies.length < nDoubles && listes.some((l) => l.length > r); r++) for (const l of listes) if (l[r] && choisies.length < nDoubles) choisies.push(l[r]);
  for (const x of choisies) {
    const vs = x.vs.map((v) => ({ v, s: noteCombinee(v, n1[v.id])?.score ?? -1 }));
    const tem = vs.filter((y) => y.v.etiquettes.sorte === "temoin");
    const elim = vs.filter((y) => y.v.elimine && !n1[y.v.id]).slice(0, 1);
    const autres = vs.filter((y) => y.v.etiquettes.sorte !== "temoin" && !elim.includes(y)).sort((a, b) => b.s - a.s).slice(0, 5 - elim.length);
    const montre = [...tem, ...autres, ...elim].map((y) => y.v);
    const c = x.vs[0].contexte;
    await pageDouble(d, `${x.vs[0].banc === "madere" ? "Madère" : "Long voyage en famille"}, double ${x.vs[0].planche} · ${c.nombre} photo(s) ${c.orientations} · ${x.vs[0].type}`, t1, montre, n1);
  }

  /* 4. le tour 2 : chaque double changée par une règle, aujourd'hui contre la règle */
  for (const v of v2.filter((x) => x.regle && (!montrer.length || montrer.includes(x.regle)))) {
    const t = v2.find((x) => !x.regle && x.banc === v.banc && x.planche === v.planche);
    if (!t) continue;
    await pageDouble(d, `Règle ${v.regle} · ${v.banc === "madere" ? "Madère" : "Long voyage en famille"}, double ${v.planche}`, t2, [t, v], n2);
  }

  /* 5. Madère, le magazine avant et après les règles retenues */
  const conf = fs.existsSync(path.join(dossier, "config-tour-2.json")) ? lireJson<ConfigRejeu>(path.join(dossier, "config-tour-2.json")) : null;
  const cb = conf?.bancs.find((b) => b.nom === "madere");
  const fApres = retenues.length === 1 ? path.join(t2, "magazines", `madere-${retenues[0].replace(/[ ()]/g, "")}.json`) : path.join(t2, "magazines", `madere-${option("--apres") ?? "retenues"}.json`);
  if (cb && fs.existsSync(fApres)) {
    const b = ouvrirBanc(path.resolve(dossier, cb.banc), cb.projet);
    const travail = path.join(dossier, "travail", "contact");
    fs.mkdirSync(travail, { recursive: true });
    for (const [nom, f] of [["avant", path.join(t2, "magazines", "madere-temoin.json")], ["apres", fApres]] as const) {
      const m = lireJson<{ magazine: Magazine }>(f).magazine;
      const j = await contact(m, { v1024: b.v1024, fichierDe: b.fichierDe }, travail, `madere-${nom}`);
      const p = pdf.addPage([L, H]);
      const y = ecrire(p, d, `Madère, le magazine ${nom === "avant" ? "AVANT (aujourd'hui)" : `APRÈS (${retenues.join(", ")})`}`, M, H - M - 14, 14, { gras: true });
      const im = await pdf.embedJpg(fs.readFileSync(j));
      const ech = Math.min((L - 2 * M) / im.width, (y - M - 10) / im.height);
      p.drawImage(im, { x: M, y: y - 10 - im.height * ech, width: im.width * ech, height: im.height * ech });
    }
  }

  fs.writeFileSync(path.join(dossier, "RESULTATS.pdf"), await pdf.save());
  console.log(`RESULTATS.pdf : ${pdf.getPageCount()} pages`);
}
if (process.argv[1] && /banc-ab-resultats\.ts$/.test(process.argv[1])) void main();
