/* Vidéo de démonstration du défilement, à vitesse humaine (ordinateur à la molette, iPhone au doigt simulé). */
import { chromium, webkit } from 'playwright'
const base = (process.argv[2] || 'http://localhost:3960').replace(/\/$/, '')
const dir = process.argv[3] || 'brand/reports/phase5/video-defilement'
for (const [nom, moteur, vp] of [['ordinateur', chromium, { width: 1440, height: 900 }], ['iphone', webkit, { width: 390, height: 844 }]]) {
  const nav = await moteur.launch()
  const ctx = await nav.newContext({ viewport: vp, hasTouch: nom === 'iphone', recordVideo: { dir: dir + '/' + nom, size: vp } })
  const p = await ctx.newPage()
  await p.goto(base + '/', { waitUntil: 'load' }); await p.waitForTimeout(2500)
  await p.mouse.move(vp.width / 2, vp.height / 2)
  for (let i = 0; i < 110; i++) {
    if (nom === 'iphone') await p.evaluate(() => scrollBy(0, 70)); else await p.mouse.wheel(0, 100)
    await p.waitForTimeout(110)
  }
  await p.waitForTimeout(1200)
  await ctx.close(); await nav.close()
}
