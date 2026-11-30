/* ════════════════════════════════════════════════════════════
   GARDE À L'ÉCRAN (30/11) : ce que Mathias a vu et que la passe 4 n'a pas attrapé.

   On fait défiler chaque page comme un client, par petits pas, en téléphone et en ordinateur,
   sur Chromium et WebKit (le moteur de l'iPhone), et à chaque arrêt on vérifie :
   1. SOUS L'EN-TÊTE : aucun texte lisible d'une section ÉPINGLÉE (l'animation la tient immobile)
      ne passe sous la barre fixe. Le contenu qui défile normalement, lui, a le droit d'y glisser.
   2. COUPÉ : aucun texte lisible ne dépasse du cadre qui le rogne (couverture, page, carte).
   3. COLLÉ : pendant l'essai photos, la couverture garde au moins 16 px d'air avec le titre
      au-dessus et avec les boutons en dessous.
   4. DÉBORDE : rien ne dépasse à droite (barre de défilement horizontale).
   5. PIED : le grand mot « Bellajour » du pied de page est entier.

   Usage : node brand/scripts/phase5/garde-ecran.mjs <base> [--pages=/,/magazine] [--moteurs=chromium,webkit]
   Sortie : la liste des fautes (page, écran, position, élément, mesure) ; code 1 s'il y en a.
   ════════════════════════════════════════════════════════════ */
import { chromium, webkit } from 'playwright'

const base = (process.argv[2] || 'http://localhost:3960').replace(/\/$/, '')
const arg = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || `=${d}`).split('=')[1].split(',')
const PAGES = arg('pages', '/,/magazine,/offrir,/partenaires')
const MOTEURS = arg('moteurs', 'chromium,webkit')
const ECRANS = [
  { nom: 'iphone', w: 390, h: 844, doigt: true },
  { nom: 'petit-tel', w: 360, h: 740, doigt: true },
  { nom: 'portable', w: 1280, h: 720 },
  { nom: 'bureau', w: 1440, h: 900 },
]

/* Exécuté dans la page, à chaque arrêt. */
function inspecter() {
  const fautes = []
  const vh = innerHeight
  const entete = [...document.querySelectorAll('.at-nav, .nl-noel-bandeau')]
    .filter((e) => getComputedStyle(e).position === 'fixed')
    .reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0)
  const opaciteVue = (el) => {
    let o = 1
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const c = getComputedStyle(n)
      if (c.display === 'none' || c.visibility === 'hidden') return 0
      o *= parseFloat(c.opacity)
    }
    return o
  }
  const nom = (el) => (el.id ? '#' + el.id : '') + '.' + [...el.classList].slice(0, 3).join('.') + ' « ' + el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) + ' »'
  /* Les porteurs de texte : un élément dont un enfant direct est du texte non vide. */
  const textes = [...document.querySelectorAll('main *, footer *')].filter((el) =>
    [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1),
  )
  for (const el of textes) {
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= vh) continue
    const op = opaciteVue(el)
    if (op < 0.5) continue
    /* 1. sous l'en-tête, dans une section épinglée */
    const sec = el.closest('section')
    const epinglee = sec && sec.parentElement?.classList.contains('pin-spacer') && Math.abs(sec.getBoundingClientRect().top) < 2
    if (epinglee && r.top < entete - 2 && r.bottom > 0) fautes.push({ type: 'sous-entete', el: nom(el), mesure: `haut ${Math.round(r.top)} < en-tête ${Math.round(entete)}` })
    /* 2. coupé par un cadre qui rogne (hors sections, qui cachent volontairement ce qui entre) */
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (a.tagName === 'SECTION' || a.tagName === 'MAIN' || a.tagName === 'FOOTER') break
      const c = getComputedStyle(a)
      if (!/hidden|clip/.test(c.overflow + c.overflowX + c.overflowY)) continue
      const ra = a.getBoundingClientRect()
      const dep = Math.max(ra.left - r.left, r.right - ra.right, ra.top - r.top, r.bottom - ra.bottom)
      if (dep > 3 && el.scrollWidth <= el.clientWidth + 1) fautes.push({ type: 'coupe', el: nom(el), mesure: `dépasse de ${Math.round(dep)} px de ${nom(a).split(' « ')[0]}` })
      break
    }
  }
  /* 3. l'essai photos : de l'air autour de la couverture */
  const e2h = document.querySelector('#e2 .e2-haut'), e2b = document.querySelector('#e2 .e2-bas'), couv = document.querySelector('.f1 .recto')
  if (e2h && e2b && couv && opaciteVue(e2h) > 0.9 && opaciteVue(e2b) > 0.9) {
    const rh = e2h.getBoundingClientRect(), rb = e2b.getBoundingClientRect(), rc = couv.getBoundingClientRect()
    if (rc.top - rh.bottom < 16) fautes.push({ type: 'colle', el: 'couverture / titre de l’essai', mesure: `${Math.round(rc.top - rh.bottom)} px` })
    if (rb.top - rc.bottom < 16) fautes.push({ type: 'colle', el: 'couverture / boutons de l’essai', mesure: `${Math.round(rb.top - rc.bottom)} px` })
    if (rh.top < entete) fautes.push({ type: 'sous-entete', el: 'titre de l’essai', mesure: `haut ${Math.round(rh.top)} < en-tête ${Math.round(entete)}` })
  }
  /* 3 ter. la frise épinglée montre toujours au moins un numéro (Safari l'envoyait hors de l'écran) */
  const vie = document.querySelector('#vie'), tete = document.querySelector('.vie-tete')
  if (vie && tete && Math.abs(vie.getBoundingClientRect().top) < 2 && opaciteVue(tete) > 0.9) {
    const vus = [...document.querySelectorAll('.moment')].filter((m) => { const r = m.getBoundingClientRect(); return r.right > 8 && r.left < innerWidth - 8 && r.width > 0 })
    if (!vus.length) fautes.push({ type: 'vide', el: 'frise « Chaque moment a le sien »', mesure: 'aucun numéro à l’écran' })
  }
  /* 3 bis. une feuille du livre ne montre jamais ses deux faces (Safari : le dos à l'envers) */
  for (const f of document.querySelectorAll('.feuille')) {
    const vis = [...f.querySelectorAll(':scope > .face')].filter((x) => getComputedStyle(x).visibility === 'visible')
    if (vis.length > 1) fautes.push({ type: 'envers', el: '.' + [...f.classList].join('.'), mesure: 'recto et verso visibles ensemble' })
  }
  /* 4. débordement horizontal */
  if (document.documentElement.scrollWidth > innerWidth + 1) fautes.push({ type: 'deborde', el: 'page', mesure: `${document.documentElement.scrollWidth} > ${innerWidth}` })
  return fautes
}

function pied() {
  const m = document.querySelector('.at-footer-word')
  if (!m) return []
  const r = m.getBoundingClientRect(), f = m.closest('footer').getBoundingClientRect()
  return r.bottom > f.bottom + 1 ? [{ type: 'coupe', el: 'mot du pied de page', mesure: `${Math.round(r.bottom - f.bottom)} px sous le pied` }] : []
}

const toutes = []
for (const m of MOTEURS) {
  const nav = await (m === 'webkit' ? webkit : chromium).launch()
  for (const e of ECRANS) {
    const ctx = await nav.newContext({ viewport: { width: e.w, height: e.h }, hasTouch: !!e.doigt, isMobile: m === 'chromium' && !!e.doigt })
    await ctx.addInitScript(() => { try { matchMedia('(prefers-reduced-motion: reduce)') } catch {} })
    const page = await ctx.newPage()
    for (const chemin of PAGES) {
      await page.goto(base + chemin, { waitUntil: 'load' })
      await page.waitForTimeout(1800)
      const total = await page.evaluate(() => document.documentElement.scrollHeight)
      const pas = Math.round(e.h / 3)
      const vues = new Set()
      for (let y = 0; y <= total; y += pas) {
        await page.evaluate((y) => window.scrollTo(0, y), y)
        await page.waitForTimeout(450)
        for (const f of await page.evaluate(inspecter)) {
          const cle = f.type + f.el
          if (vues.has(cle)) continue
          vues.add(cle)
          toutes.push({ moteur: m, ecran: e.nom, page: chemin, y, ...f })
        }
      }
      for (const f of await page.evaluate(pied)) toutes.push({ moteur: m, ecran: e.nom, page: chemin, y: total, ...f })
    }
    await ctx.close()
  }
  await nav.close()
}

if (!toutes.length) console.log('GARDE À L’ÉCRAN : rien sous l’en-tête, rien de coupé, rien de collé, rien qui déborde.')
for (const f of toutes) console.log(`✗ ${f.type.padEnd(12)} ${f.moteur}/${f.ecran} ${f.page} y=${f.y} : ${f.el} (${f.mesure})`)
process.exit(toutes.length ? 1 : 0)
