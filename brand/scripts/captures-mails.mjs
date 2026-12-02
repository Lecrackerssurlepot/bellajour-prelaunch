/**
 * Les vignettes des mails pour la charte (fiche N) et Notion.
 *   node scripts/mails-apercus-charte.mjs && node brand/scripts/captures-mails.mjs
 * Lit les aperçus de .mails-apercus/charte-v2/ et écrit brand/charte/visuels/mails/<code>.jpg
 * (un exemple par structure, la carte cadeau, et la pile en mode sombre).
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE = resolve(".mails-apercus/charte-v2");
const SORTIE = resolve("brand/charte/visuels/mails");
const CHOIX = [
  ["M0", "atelier"],
  ["M4", "lettre"],
  ["M7b", "magazine"],
  ["C1", "simple"],
  ["GC2", "carte-destinataire"],
  ["GC2b", "carte-partie"],
  ["N1", "noel"],
  ["sombre/M2b", "simple-sombre"],
];

mkdirSync(SORTIE, { recursive: true });
const nav = await chromium.launch();
const page = await nav.newPage({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 2 });
for (const [fichier, nom] of CHOIX) {
  await page.goto(pathToFileURL(resolve(SOURCE, `${fichier}.html`)).href, { waitUntil: "networkidle" });
  await page.screenshot({ path: resolve(SORTIE, `${nom}.jpg`), fullPage: true, type: "jpeg", quality: 78 });
  console.log(`  ${nom}.jpg`);
}
await nav.close();
