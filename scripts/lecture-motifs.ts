/**
 * LE MOTIF SEUL (01/12/2026, DA-19) : relire le MOTIF de chaque photo d'un dossier exporté (« jardin japonais », « azulejos »), sans
 * relancer toute l'analyse. Mêmes planches que la lecture de l'éditeur (16 vignettes numérotées, 4 colonnes, cases de 384 px, le numéro
 * blanc sur un pavé noir en haut à gauche, JPEG 0,82), même modèle et même effort que la planche (`MODELE_PLANCHE`, « low ») ; la
 * consigne et le schéma sont ceux du module pur (`CONSIGNE_MOTIF`, `corpsMotif`, `lireReponseMotif`).
 *
 *   npx tsx --tsconfig tsconfig.json scripts/lecture-motifs.ts <export> --env <.env.local> [--plafond 0.50] [--essai] [--planches <dossier>]
 *
 * <export> (lu seulement, HORS GIT) : photos.json ([{ nom_origine, prise_le, … }]) et photos/ (les originaux).
 * Écrit `<export>/lecture-ia-motifs.json` : { format, version, modele, effort, quand, dollars, jetons, photos: { <nom>: <motif> | null }, absents }.
 * `--essai` compose les planches et s'arrête AVANT tout appel (rien n'est envoyé). La clé est lue dans le fichier `--env`
 * (`OPENAI_API_KEY=`), jamais affichée ni écrite. La dépense est PLAFONNÉE (`--plafond`, 0,50 $ par défaut) : aucune planche ne part
 * si la dépense déjà faite plus la plus chère vue jusqu'ici (×1,5) dépasserait le plafond. Le coût réel (jetons × prix du module) est
 * affiché et écrit. Rien en base, aucun autre réseau qu'OpenAI.
 */

import fs from "node:fs";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import {
  CASE_PLANCHE_PX, COLONNES_PLANCHE, MODELE_PLANCHE, PAR_PLANCHE, PLANCHE_MAX_PX, QUALITE_JPEG, corpsMotif, coutDollars, lireEnveloppe, lireReponseMotif, type Jetons,
} from "@/lib/mise-en-page/editeur";

const ARGS = process.argv.slice(2);
const option = (nom: string): string | null => { const i = ARGS.indexOf(nom); return i >= 0 ? ARGS[i + 1] ?? null : null; };
const exportDir = ARGS.find((a, i) => !a.startsWith("--") && !(i > 0 && ARGS[i - 1].startsWith("--") && !["--essai"].includes(ARGS[i - 1])));
if (!exportDir) { console.error("usage : lecture-motifs.ts <export> --env <.env.local> [--plafond 0.50] [--essai] [--planches <dossier>]"); process.exit(2); }
const PLAFOND = Number(option("--plafond") ?? "0.5");
if (!(PLAFOND > 0 && PLAFOND <= 0.5)) { console.error("le plafond va de 0 à 0,50 $"); process.exit(2); }
const ESSAI = ARGS.includes("--essai");
const URL_OPENAI = "https://api.openai.com/v1/responses";

type J = Record<string, unknown>;
const souche = (n: string) => path.basename(n).replace(/\.[^.]+$/, "").toLowerCase();

/** La clé, lue dans le fichier d'environnement ; jamais affichée. */
function cle(): string {
  const f = option("--env");
  if (!f || !fs.existsSync(f)) throw new Error("--env : fichier d'environnement introuvable");
  const l = fs.readFileSync(f, "utf8").split(/\r?\n/).find((x) => /^\s*OPENAI_API_KEY\s*=/.test(x));
  const v = l?.replace(/^\s*OPENAI_API_KEY\s*=\s*/, "").trim().replace(/^["']|["']$/g, "") ?? "";
  if (!v) throw new Error("OPENAI_API_KEY absente du fichier d'environnement");
  return v;
}

/** La planche, comme `composerPlanche` du navigateur : fond blanc, vignette tenue dans la case moins 8 px, centrée, le numéro en haut à gauche. */
async function planche(fichiers: string[], n0: number): Promise<Buffer> {
  const c = CASE_PLANCHE_PX, col = COLONNES_PLANCHE, rangs = Math.ceil(fichiers.length / col);
  const L = Math.min(PLANCHE_MAX_PX, col * c), H = Math.min(PLANCHE_MAX_PX, rangs * c);
  const couches: OverlayOptions[] = [];
  for (let i = 0; i < fichiers.length; i++) {
    const x = (i % col) * c, y = Math.floor(i / col) * c;
    const { data, info } = await sharp(fichiers[i]).rotate().resize(c - 8, c - 8, { fit: "inside" }).jpeg({ quality: 92 }).toBuffer({ resolveWithObject: true });
    couches.push({ input: data, left: x + Math.floor((c - info.width) / 2), top: y + Math.floor((c - info.height) / 2) });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="58" height="42"><rect width="58" height="42" fill="#000"/><text x="6" y="33" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="34" fill="#fff">${n0 + i}</text></svg>`;
    couches.push({ input: Buffer.from(svg), left: x + 4, top: y + 4 });
  }
  return sharp({ create: { width: L, height: H, channels: 3, background: "#ffffff" } }).composite(couches).jpeg({ quality: Math.round(QUALITE_JPEG * 100) }).toBuffer();
}

async function appeler(image: string, k: string): Promise<{ texte: string; jetons: Jetons }> {
  for (let essai = 0; ; essai++) {
    const rep = await fetch(URL_OPENAI, { method: "POST", headers: { Authorization: `Bearer ${k}`, "Content-Type": "application/json" }, body: JSON.stringify(corpsMotif(image)), signal: AbortSignal.timeout(90_000) });
    if (rep.ok) {
      const e = lireEnveloppe(await rep.json());
      if (!e.ok) throw new Error(`réponse refusée : ${e.phrase}`);
      return e.valeur;
    }
    if ((rep.status === 429 || rep.status >= 500) && essai < 2) { await new Promise((ok) => setTimeout(ok, 3000 * (essai + 1))); continue; }
    throw new Error(`OpenAI ${rep.status}`);
  }
}

async function main(): Promise<void> {
  const photos = (JSON.parse(fs.readFileSync(path.join(exportDir!, "photos.json"), "utf8")) as J[])
    .map((p) => ({ nom: String(p.nom_origine), date: typeof p.prise_le === "string" ? p.prise_le : null }))
    .sort((a, b) => (a.date === b.date ? (a.nom < b.nom ? -1 : 1) : a.date === null ? 1 : b.date === null ? -1 : a.date < b.date ? -1 : 1));
  const originaux = new Map(fs.readdirSync(path.join(exportDir!, "photos")).map((f) => [souche(f), path.join(exportDir!, "photos", f)]));
  const lues = photos.filter((p) => originaux.has(souche(p.nom)));
  if (lues.length < photos.length) console.log(`sans original : ${photos.length - lues.length} photo(s), non lues`);
  const groupes: { n0: number; ph: typeof lues }[] = [];
  for (let i = 0; i < lues.length; i += PAR_PLANCHE) groupes.push({ n0: i + 1, ph: lues.slice(i, i + PAR_PLANCHE) });
  console.log(`${lues.length} photos, ${groupes.length} planche(s), modèle ${MODELE_PLANCHE}, plafond ${PLAFOND.toFixed(2)} $${ESSAI ? " (essai : aucun appel)" : ""}`);
  const dossierPl = option("--planches");
  if (dossierPl) fs.mkdirSync(dossierPl, { recursive: true });
  const k = ESSAI ? "" : cle();
  const motifs: Record<string, string | null> = {};
  const absents: string[] = [];
  let dollars = 0, plusChere = 0;
  const jetons: Jetons = { entree: 0, sortie: 0 };
  for (const g of groupes) {
    const img = await planche(g.ph.map((p) => originaux.get(souche(p.nom))!), g.n0);
    if (dossierPl) fs.writeFileSync(path.join(dossierPl, `planche-${g.n0}.jpg`), img);
    if (ESSAI) continue;
    if (dollars + plusChere * 1.5 > PLAFOND) { console.log(`plafond : planche ${g.n0} non envoyée (${dollars.toFixed(4)} $ dépensés)`); for (const p of g.ph) absents.push(p.nom); continue; }
    const r = await appeler(`data:image/jpeg;base64,${img.toString("base64")}`, k);
    const d = coutDollars(MODELE_PLANCHE, r.jetons);
    dollars += d; plusChere = Math.max(plusChere, d); jetons.entree += r.jetons.entree; jetons.sortie += r.jetons.sortie;
    const lu = lireReponseMotif(r.texte, g.n0, g.ph.length);
    if (!lu.ok) { console.log(`planche ${g.n0} : ${lu.phrase}`); for (const p of g.ph) absents.push(p.nom); continue; }
    g.ph.forEach((p, i) => { const n = g.n0 + i; if (lu.valeur.absents.includes(n)) absents.push(p.nom); else motifs[p.nom] = lu.valeur.motifs.get(n) ?? null; });
    console.log(`planche ${g.n0} : ${g.ph.length} photos, ${r.jetons.entree} + ${r.jetons.sortie} jetons, ${d.toFixed(4)} $`);
  }
  if (ESSAI) return;
  const sortie = path.join(exportDir!, "lecture-ia-motifs.json");
  fs.writeFileSync(sortie, JSON.stringify({ format: "bellajour-motifs", version: 1, modele: MODELE_PLANCHE, effort: "low", quand: new Date().toISOString(), dollars, jetons, photos: motifs, absents }, null, 1));
  console.log(`dépense réelle : ${dollars.toFixed(4)} $ (${jetons.entree} jetons en entrée, ${jetons.sortie} en sortie) ; écrit ${sortie}`);
}

void main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });
