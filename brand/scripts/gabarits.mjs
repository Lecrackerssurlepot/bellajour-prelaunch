// Exporte les gabarits hors site (fiche N) :
//   brand/gabarits/reseaux.html  → un PNG par .planche[data-nom], à sa taille exacte
//   brand/gabarits/brochure.html → brochure-a4.pdf (A4, RVB, polices incorporées)
// Résultat dans brand/gabarits/exports/. Lancement, depuis la racine du dépôt :
//   node brand/scripts/gabarits.mjs
// Les polices Google se chargent par le réseau ; Interlope vient du dépôt.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const ici = dirname(fileURLToPath(import.meta.url))
const dossier = join(ici, '..', 'gabarits')
const sortie = join(dossier, 'exports')
mkdirSync(sortie, { recursive: true })

const navigateur = await chromium.launch()
try {
  const page = await navigateur.newPage({ viewport: { width: 1200, height: 2000 }, deviceScaleFactor: 1 })

  await page.goto(pathToFileURL(join(dossier, 'reseaux.html')).href, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  for (const el of await page.$$('.planche[data-nom]')) {
    const nom = await el.getAttribute('data-nom')
    await el.screenshot({ path: join(sortie, `${nom}.png`) })
    console.log(`✓ ${nom}.png`)
  }

  await page.goto(pathToFileURL(join(dossier, 'brochure.html')).href, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.emulateMedia({ media: 'print' })
  await page.pdf({ path: join(sortie, 'brochure-a4.pdf'), preferCSSPageSize: true, printBackground: true })
  console.log('✓ brochure-a4.pdf')
} finally {
  await navigateur.close()
}
