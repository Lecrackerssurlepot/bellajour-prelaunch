/* ════════════════════════════════════════════════════════════
   Le pack logo à donner (Louis, imprimeur, partenaire) : noir et blanc seulement.
   Source unique : brand/assets/logo/bellajour.svg (tracé du PNG Procreate, 25/11).
   Sortie : brand/assets/logo/pack/ (SVG + PNG transparents, grands et moyens,
   et deux versions sur fond plein pour les outils qui ne gèrent pas la transparence).
   Usage : node brand/scripts/pack-logo.mjs
   ════════════════════════════════════════════════════════════ */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const RACINE = new URL('../../', import.meta.url).pathname
const ENCRE = '#111111' // --m-couleur-papier-texte
const PAPIER = '#ffffff' // --m-couleur-papier-fond
const SORTIE = join(RACINE, 'brand/assets/logo/pack')
mkdirSync(SORTIE, { recursive: true })

const source = readFileSync(join(RACINE, 'brand/assets/logo/bellajour.svg'), 'utf8')
const [, , , VW, VH] = source.match(/viewBox="([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)"/).map(Number)
const teinte = (c) => source.replace('fill="currentColor"', `fill="${c}"`)

/* le « b » seul, découpé dans le même tracé (comme le favicon) */
const bSource = readFileSync(join(RACINE, 'public/brand/favicon/bellajour-b.svg'), 'utf8')
  .replace(/<style>.*?<\/style>/s, '')
const bTeinte = (c) => bSource.replaceAll('#111111', c)

const ecrire = (nom, contenu) => { writeFileSync(join(SORTIE, nom), contenu); console.log('  ' + nom) }

for (const [nom, c] of [['noir', ENCRE], ['blanc', PAPIER]]) {
  const svg = teinte(c)
  ecrire(`bellajour-${nom}.svg`, svg)
  for (const l of [4000, 1200]) {
    ecrire(`bellajour-${nom}-${l}px.png`, await sharp(Buffer.from(svg), { density: 300 }).resize({ width: l }).png().toBuffer())
  }
  const b = bTeinte(c)
  ecrire(`monogramme-b-${nom}.svg`, b)
  ecrire(`monogramme-b-${nom}-1024px.png`, await sharp(Buffer.from(b), { density: 300 }).resize({ width: 1024 }).png().toBuffer())
}

/* sur fond plein, marge d'un quart de la hauteur (zone de protection, fiche B) */
for (const [nom, encre, fond] of [['noir-sur-blanc', ENCRE, PAPIER], ['blanc-sur-noir', PAPIER, ENCRE]]) {
  const l = 2400, h = Math.round(l * VH / VW), m = Math.round(h / 4)
  const logo = await sharp(Buffer.from(teinte(encre)), { density: 300 }).resize({ width: l }).png().toBuffer()
  ecrire(`bellajour-${nom}.png`, await sharp({ create: { width: l + 2 * m, height: h + 2 * m, channels: 3, background: fond } })
    .composite([{ input: logo, left: m, top: m }]).png().toBuffer())
}
console.log('Pack logo prêt : brand/assets/logo/pack/')
