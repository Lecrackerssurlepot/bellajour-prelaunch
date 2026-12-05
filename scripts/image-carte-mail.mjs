/**
 * Le fond de la carte cadeau des mails : LA carte du site (Carte.tsx, carte.css, fiche H),
 * face nuit, la couverture Lisbonne inclinée qui dépasse en bas à droite (emplacement
 * `offrir.carte`). Mathias, 02/12 : « le visuel de la carte, avec le magazine dedans ».
 *
 *   node scripts/image-carte-mail.mjs   → public/images/mails/charte/carte-cadeau-800.jpg
 *
 * Une IMAGE, parce que Gmail et Outlook ignorent `transform` et `position` (caniemail) ;
 * le texte (pour qui, la phrase, le montant) reste en HTML par-dessus, à gauche.
 * Mêmes valeurs que carte.css : couverture à 62 % de large, right −12 %, bottom −30 %,
 * rotation −12°, opacité 0,9, ombre --m-ombre-livre. Si la carte du site change, relancer.
 */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const couverture = readFileSync(resolve("public/images/v2/couvertures/lisbonne-1000.webp")).toString("base64");
const html = `<!doctype html><html><body style="margin:0;background:#0c0c0d">
<div id="c" style="position:relative;width:800px;height:504px;overflow:hidden;background:#0c0c0d">
  <div style="position:absolute;right:-12%;bottom:-30%;width:62%;aspect-ratio:210/297;
    background:url(data:image/webp;base64,${couverture}) center/cover;transform:rotate(-12deg);
    opacity:.9;box-shadow:0px 80px 140px -70px rgba(0,0,0,.45)"></div>
</div></body></html>`;

const nav = await chromium.launch();
const page = await nav.newPage({ viewport: { width: 800, height: 504 } });
await page.setContent(html, { waitUntil: "load" });
await page.locator("#c").screenshot({ path: resolve("public/images/mails/charte/carte-cadeau-800.jpg"), type: "jpeg", quality: 82 });
await nav.close();
console.log("✓ public/images/mails/charte/carte-cadeau-800.jpg");
