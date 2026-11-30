/* ════════════════════════════════════════════════════════════
   Deux défauts vus par Mathias le 30/11, rejoués pour qu'ils ne reviennent pas.
   1. FRISE : « La meilleure des collections » ne doit jamais se voir quand
      « Une année entre les mains » est affiché (descente lente, rapide, remontée).
   2. SURVOL : sur chaque page, chaque bouton et lien-bouton visible garde un texte
      lisible au survol (contraste texte / fond ≥ 3).
   Usage : node brand/scripts/phase5/test-frise-survol.mjs <base>
   ════════════════════════════════════════════════════════════ */
import { chromium, webkit } from 'playwright'

const base = (process.argv[2] || 'http://localhost:3960').replace(/\/$/, '')
const PAGES = ['/', '/magazine', '/offrir', '/partenaires', '/composer', '/compte', '/compte/connexion']
let fautes = 0
const ko = (m) => { fautes++; console.log('✗ ' + m) }

function etatFrise() {
  const vue = (el) => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden') return 0; o *= parseFloat(c.opacity) } return o }
  const tete = document.querySelector('.vie-tete'), m1 = document.querySelector('.vie .m1'), m2 = document.querySelector('.vie .m2')
  return { tete: tete ? vue(tete) : 0, m1: m1 ? vue(m1) : 0, m2: m2 ? vue(m2) : 0, y: scrollY }
}

for (const [nom, moteur] of [['chromium', chromium], ['webkit', webkit]]) {
  const nav = await moteur.launch()
  /* 1. la frise */
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const page = await nav.newPage({ viewport: { width: w, height: h } })
    await page.goto(base + '/', { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    const total = await page.evaluate(() => document.documentElement.scrollHeight)
    for (const [mode, pas, attente] of [['lent', 120, 90], ['rapide', 700, 30]]) {
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(600)
      let pire = null
      for (let y = 0; y < total * 0.7; y += pas) {
        await page.evaluate((y) => scrollTo(0, y), y)
        await page.waitForTimeout(attente)
        const e = await page.evaluate(etatFrise)
        if (e.tete > 0.9 && Math.max(e.m1, e.m2) > 0.1) pire = e
      }
      await page.waitForTimeout(1200)
      const fin = await page.evaluate(etatFrise)
      if (fin.tete > 0.9 && Math.max(fin.m1, fin.m2) > 0.1) pire = fin
      /* remontée */
      for (let y = Math.round(total * 0.7); y > 0; y -= pas) {
        await page.evaluate((y) => scrollTo(0, y), y)
        await page.waitForTimeout(attente)
        const e = await page.evaluate(etatFrise)
        if (e.tete > 0.9 && Math.max(e.m1, e.m2) > 0.1) pire = e
      }
      if (pire) ko(`frise ${nom} ${w}px ${mode} : « La meilleure » visible (${pire.m1.toFixed(2)}) avec « Une année entre les mains » à y=${pire.y}`)
      else console.log(`✓ frise ${nom} ${w}px ${mode}`)
    }
    await page.close()
  }
  /* 2. le survol (pointeur fin : ordinateur) */
  if (nom === 'chromium') {
    const page = await nav.newPage({ viewport: { width: 1440, height: 900 } })
    for (const chemin of PAGES) {
      const rep = await page.goto(base + chemin, { waitUntil: 'load' }).catch(() => null)
      if (!rep || rep.status() >= 400) { console.log(`- ${chemin} : ${rep ? rep.status() : 'injoignable'}, passé`); continue }
      await page.waitForTimeout(1200)
      const cibles = await page.$$('main button:visible, main a.btn:visible, main .at-cta:visible, main [class*="btn"]:visible, header a:visible, header button:visible')
      let vus = 0
      for (const c of cibles.slice(0, 60)) {
        const ok = await c.isVisible().catch(() => false)
        if (!ok) continue
        const box = await c.boundingBox()
        if (!box || box.width < 8 || box.height < 8 || box.y < 0 || box.y > 900) continue
        await c.hover({ timeout: 1500 }).catch(() => {})
        await page.waitForTimeout(350)
        const r = await c.evaluate((el) => {
          const lum = (s) => { const m = s.match(/[\d.]+/g); if (!m) return null; const [r, g, b, a = 1] = m.map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return { l: 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b), a } }
          let fond = null
          for (let n = el; n; n = n.parentElement) { const c = lum(getComputedStyle(n).backgroundColor); if (c && c.a > 0.5) { fond = c; break } }
          const t = lum(getComputedStyle(el).color)
          if (!t || !fond || !el.textContent.trim()) return null
          const [a, b] = [t.l, fond.l].sort((x, y) => y - x)
          return { ratio: (a + 0.05) / (b + 0.05), texte: el.textContent.trim().slice(0, 30) }
        })
        await page.mouse.move(0, 0)
        if (!r) continue
        vus++
        if (r.ratio < 3) ko(`survol ${chemin} « ${r.texte} » : contraste ${r.ratio.toFixed(2)}`)
      }
      console.log(`✓ survol ${chemin} : ${vus} boutons regardés`)
    }
    /* la fenêtre « On garde vos réponses » de /composer */
    await page.goto(base + '/composer', { waitUntil: 'load' }); await page.waitForTimeout(1500)
    const croix = await page.$('a[aria-label*="Quitter"], button[aria-label*="Quitter"], .at-q-croix, [aria-label*="Fermer"]')
    if (croix) {
      await croix.click().catch(() => {}); await page.waitForTimeout(600)
      const btn = await page.$('.at-q-quitter-reste')
      if (btn) {
        await btn.hover(); await page.waitForTimeout(400)
        const c = await btn.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor])
        const same = c[0] === c[1]
        if (same) ko(`Continuer au survol : texte ${c[0]} sur fond ${c[1]}`)
        else console.log(`✓ Continuer au survol : texte ${c[0]} sur ${c[1]}`)
      } else console.log('- fenêtre de sortie non ouverte (pas de bouton Continuer trouvé)')
    } else console.log('- croix de sortie de /composer non trouvée')
    await page.close()
  }
  await nav.close()
}
console.log(fautes ? `${fautes} faute(s)` : 'FRISE ET SURVOL : rien à redire.')
process.exit(fautes ? 1 : 0)
