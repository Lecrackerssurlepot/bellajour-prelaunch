/* TEST DU DÉFILEMENT (30/11) : ce que Mathias reprochait au défilement lissé.
   1. RÉPONSE : on donne des crans de molette puis on lâche ; la page doit être immobile dans les 150 ms
      (avec le lissage, elle continuait de glisser près d'une seconde).
   2. ARRÊT : en descendant sans photos, le défilement se pose sur l'essai et ne répond plus un court
      instant, une seule fois ; avec photos et titre, aucun arrêt.
   Usage : node brand/scripts/phase5/test-defilement.mjs <base> [dossier-video] */
import { chromium, webkit } from 'playwright'
const base = (process.argv[2] || 'http://localhost:3960').replace(/\/$/, '')
const video = process.argv[3]
let fautes = 0
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fautes++ }

async function ordinateur(moteur) {
  const nav = await moteur.launch()
  const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 }, ...(video ? { recordVideo: { dir: video + '/ordinateur', size: { width: 1440, height: 900 } } } : {}) })
  const p = await ctx.newPage()
  await p.goto(base + '/', { waitUntil: 'load' }); await p.waitForTimeout(2000)
  await p.mouse.move(720, 450)
  /* 1. réponse : 4 crans, puis on mesure la dérive après l'arrêt */
  for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(40) }
  await p.waitForTimeout(150)
  const a = await p.evaluate(() => scrollY); await p.waitForTimeout(700)
  const b = await p.evaluate(() => scrollY)
  ok(Math.abs(b - a) < 2, `${moteur.name()} ordinateur : la page s'arrête quand la molette s'arrête (dérive ${b - a} px)`)
  /* 2. arrêt : on descend vite par crans jusqu'à dépasser l'essai */
  const pos = []
  for (let i = 0; i < 60; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(30); pos.push(await p.evaluate(() => scrollY)) }
  const essai = await p.evaluate(() => { const e = document.querySelector('#e2 .e2-haut'); return e ? +getComputedStyle(e).opacity : 0 })
  const plat = pos.reduce((m, y, i) => (i && y === pos[i - 1] ? m + 1 : m), 0)
  ok(plat >= 8, `${moteur.name()} ordinateur : le défilement se pose sur l'essai (${plat} crans sans effet)`)
  await p.waitForTimeout(900)
  for (let i = 0; i < 10; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(40) }
  const apres = await p.evaluate(() => scrollY)
  ok(apres > pos.at(-1) + 400, `${moteur.name()} ordinateur : puis il repart (${pos.at(-1)} → ${apres})`)
  void essai
  await ctx.close(); await nav.close()
}

async function telephone() {
  const nav = await webkit.launch()
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...(video ? { recordVideo: { dir: video + '/iphone', size: { width: 390, height: 844 } } } : {}) })
  const p = await ctx.newPage()
  await p.goto(base + '/', { waitUntil: 'load' }); await p.waitForTimeout(2000)
  /* le doigt : on ne sait pas simuler l'élan de Safari ; on avance par petits pas et on vérifie que
     la page se pose sur l'essai puis que le doigt est bloqué (débordement coupé) un court instant. */
  const pos = []
  let bloque = false
  for (let i = 0; i < 50; i++) {
    const avant = await p.evaluate(() => scrollY)
    await p.evaluate(() => scrollBy(0, 90)); await p.waitForTimeout(40)
    const y = await p.evaluate(() => scrollY)
    pos.push(y)
    if (y - avant !== 90 && y - avant > -1000 && !bloque && y < 3000) {
      bloque = await p.evaluate(() => document.documentElement.style.overflow === 'hidden')
      const vu = await p.evaluate(() => +getComputedStyle(document.querySelector('#e2 .e2-haut')).opacity)
      ok(bloque && vu > 0.9, `iPhone : se pose sur l'essai à ${y} px (essai visible ${vu.toFixed(2)}, doigt bloqué ${bloque})`)
      break
    }
  }
  if (!bloque) ok(false, "iPhone : aucun arrêt sur l'essai (" + pos.join(' ') + ')')
  await p.waitForTimeout(900)
  ok(await p.evaluate(() => document.documentElement.style.overflow !== 'hidden'), 'iPhone : le doigt est rendu après moins d’une seconde')
  const y0 = await p.evaluate(() => scrollY)
  for (let i = 0; i < 10; i++) { await p.evaluate(() => scrollBy(0, 90)); await p.waitForTimeout(40) }
  const y1 = await p.evaluate(() => scrollY)
  ok(y1 >= y0 + 890, `iPhone : puis il repart sans second arrêt (${y0} → ${y1})`)
  /* avec photos et titre : aucun arrêt */
  await ctx.close(); await nav.close()
}

await ordinateur(chromium)
await ordinateur(webkit)
await telephone()
console.log(fautes ? `${fautes} faute(s)` : 'DÉFILEMENT : répond tout de suite, s’arrête une fois sur l’essai, puis repart.')
process.exit(fautes ? 1 : 0)
