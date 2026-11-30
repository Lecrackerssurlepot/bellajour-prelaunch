/* Captures au défilement : une image tous les `pas` px, pour voir l'animation comme un client.
   Usage : node brand/scripts/phase5/defile.mjs <base> <chemin> <dossier> [largeur] [hauteur] [pas] */
import { chromium, webkit } from 'playwright'
import fs from 'node:fs'
const [base, chemin, dossier, L = '390', H = '844', P = '400', moteur = 'chromium'] = process.argv.slice(2)
fs.mkdirSync(dossier, { recursive: true })
const nav = await (moteur === 'webkit' ? webkit : chromium).launch()
const mobile = Number(L) < 700
const ctx = await nav.newContext({ viewport: { width: +L, height: +H }, deviceScaleFactor: 1, isMobile: mobile && moteur !== 'webkit' ? true : undefined, hasTouch: mobile })
const page = await ctx.newPage()
await page.goto(base + chemin, { waitUntil: 'load' })
await page.waitForTimeout(1500)
const total = await page.evaluate(() => document.documentElement.scrollHeight)
let i = 0
for (let y = 0; y < total; y += +P) {
  await page.evaluate((y) => window.scrollTo(0, y), y)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${dossier}/${String(i++).padStart(3, '0')}-${y}.png` })
}
console.log('captures', i, 'hauteur', total)
await nav.close()
