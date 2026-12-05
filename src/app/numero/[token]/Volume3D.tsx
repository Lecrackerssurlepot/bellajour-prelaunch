'use client'

/**
 * Une couverture EN VOLUME sur la page du client (02/12/2026) : le magazine
 * 3D de la charte (brand/assets/3d/magazine), posé PAR-DESSUS la tuile à plat.
 *
 * Mathias : « mettre le mode 3D des magazines, juste pour le visuel, notamment
 * parce que le dos carré n'y est pas, et juste un tout petit peu d'effet ».
 *
 * CE QUI NE CHANGE PAS. La tuile à plat reste dans la page, à sa place, avec
 * son `alt` : c'est elle qu'on voit d'abord, et c'est elle qui reste si le
 * navigateur n'a pas de WebGL, si une image ne se laisse pas lire, si le
 * modèle tarde. Le volume ne la remplace (à l'œil seulement) qu'une fois son
 * premier rendu fait, de FACE et à la même taille : rien ne saute. Ce calque
 * est en `absolute`, il ne pèse rien dans la mise en page.
 *
 * LE PETIT EFFET. Une fois affiché, le magazine tourne doucement jusqu'à
 * l'angle nommé « trois-quarts-gauche » (la première ET le dos carré), puis ne
 * bouge plus : pas de rotation seule (26/11). Le doigt ou la souris le fait
 * tourner (geste du modèle), jusqu'à la quatrième. Un appui sans glisser
 * ouvre la loupe, comme avant. Avec « moins d'animations », le modèle se pose
 * à l'angle sans transition (c'est lui qui le sait).
 *
 * CHARGÉ APRÈS LA PAGE. Three.js ne se télécharge qu'une fois la page
 * chargée, au repos, et seulement quand la couverture approche de l'écran.
 *
 * L'épaisseur est celle de la formule de l'imprimeur pour le nombre de pages
 * du dossier (`dosMmPourPages`) ; sans nombre de pages, celle du modèle.
 * Rien n'est écrit dans `brand/` : seul le RECUL des angles est réglé, par
 * l'option `angles` du modèle, pour que le magazine de face ait exactement la
 * taille de la tuile qu'il recouvre.
 */

import { useEffect, useRef } from 'react'
import angles from '../../../../brand/assets/3d/magazine/angles.json'
import type { Studio } from '../../../../brand/assets/3d/magazine/magazine.js'
import { dosMmPourPages, type Finition } from '@/lib/atelier/impression'
import { PAGE_H, PAGE_L } from '@/lib/mise-en-page/geometrie'
import { facesDepuisCouverture, facesDepuisPlanche, type FacesMagazine } from '../../components/facesPlanche'

const DEPART = 'face'
const REPOS = 'trois-quarts-gauche'
/* Le calque dépasse la tuile (numero.css, `.nu-3d`) : le magazine tourné et
   son ombre ont besoin d'air. La part verticale DOIT rester celle de la CSS
   (`inset: -16% -22%` : 16 % en haut et en bas, 22 % de chaque côté.) */
const DEBORD_Y = 0.16
/* Un glissé de plus de quelques pixels est un geste de rotation, pas un clic. */
const SEUIL_GLISSE = 6

/** Le recul (en hauteurs de page) qui donne au magazine de face la hauteur de la tuile. */
function reculPour(largeur: number, hauteur: number): number {
  const champ = angles.angles[DEPART].camera.champ
  if (!(largeur > 0) || !(hauteur > 0)) return angles.angles[DEPART].camera.distance
  const aspect = largeur / hauteur
  const vue = 1 + 2 * DEBORD_Y
  return (vue / (2 * Math.tan((champ * Math.PI) / 360))) * (aspect < 1 ? aspect : 1)
}

function anglesAuRecul(distance: number) {
  const copie: typeof angles.angles = { ...angles.angles }
  for (const nom of [DEPART, REPOS] as const) {
    copie[nom] = { ...copie[nom], camera: { ...copie[nom].camera, distance } }
  }
  return { ...angles, angles: copie }
}

/** Attend que la page soit chargée et le navigateur au repos. */
function auRepos(): Promise<void> {
  return new Promise((resolve) => {
    const partir = () => {
      const w = window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number }
      if (w.requestIdleCallback) w.requestIdleCallback(() => resolve(), { timeout: 1500 })
      else window.setTimeout(resolve, 200)
    }
    if (document.readyState === 'complete') partir()
    else window.addEventListener('load', partir, { once: true })
  })
}

export default function Volume3D({
  src,
  format,
  quatrieme = null,
  cadrage,
  nbPages,
  finition,
  pret,
  onPret,
}: {
  /** Le visuel de la tuile : une planche à plat, ou une couverture seule. */
  src: string
  format: 'planche' | 'portrait'
  /** Couverture seule : l'image de la quatrième, quand le dossier en porte une. */
  quatrieme?: string | null
  /** Le cadrage de la première sur la planche (`object-position`), réglé par l'atelier. */
  cadrage?: string
  nbPages: number | null
  finition: Finition
  pret: boolean
  /** Vrai quand le volume est rendu (la tuile à plat s'efface), faux s'il faut y revenir. */
  onPret: (pret: boolean) => void
}) {
  const calque = useRef<HTMLSpanElement>(null)
  const dire = useRef(onPret)
  useEffect(() => {
    dire.current = onPret
  })

  useEffect(() => {
    const el = calque.current
    if (!el) return
    let annule = false
    let studio: Studio | null = null
    let faces: FacesMagazine | null = null
    let minuteur = 0

    const rendre = () => {
      window.clearTimeout(minuteur)
      studio?.liberer()
      studio = null
      faces?.liberer()
      faces = null
    }
    const abandonner = () => {
      rendre()
      if (!annule) dire.current(false)
    }

    const monter = async () => {
      try {
        await auRepos()
        if (annule) return
        const { creerStudio, webglDisponible } = await import('../../../../brand/assets/3d/magazine/magazine.js')
        if (annule) return
        if (!webglDisponible()) return
        faces = format === 'planche' ? await facesDepuisPlanche(src, cadrage) : await facesDepuisCouverture(src, quatrieme)
        if (annule) return rendre()
        const dos = nbPages ? dosMmPourPages(nbPages, finition) : null
        studio = creerStudio(el, {
          angles: anglesAuRecul(reculPour(el.clientWidth, el.clientHeight)),
          angle: DEPART,
          couverture: faces.premiere,
          ...(faces.quatrieme ? { quatrieme: faces.quatrieme } : {}),
          ...(faces.couleurDos ? { couleurDos: faces.couleurDos } : {}),
          largeurMm: PAGE_L,
          hauteurMm: PAGE_H,
          ...(nbPages ? { pages: nbPages } : {}),
          ...(dos ? { dosMm: dos } : {}),
          finition,
          fond: null,
          leger: window.matchMedia('(pointer: coarse)').matches,
          interactif: true,
          /* Pas de rotation seule (Mathias, 26/11). */
          rotationAuto: false,
        })
        studio.canvas.setAttribute('aria-hidden', 'true')
        /* Un contexte perdu (onglet mis de côté par le téléphone) : on revient à plat. */
        studio.canvas.addEventListener('webglcontextlost', abandonner)
        await studio.pret
        if (annule) return rendre()
        dire.current(true)
        /* Le temps du fondu, puis le magazine montre son dos carré. */
        minuteur = window.setTimeout(() => studio?.allerA(REPOS), 450)
      } catch {
        abandonner()
      }
    }

    /* On ne monte rien tant que la couverture est loin de l'écran. */
    let observateur: IntersectionObserver | null = null
    if ('IntersectionObserver' in window) {
      observateur = new IntersectionObserver(
        (entrees) => {
          if (!entrees.some((e) => e.isIntersecting)) return
          observateur?.disconnect()
          observateur = null
          void monter()
        },
        { rootMargin: '300px 0px' },
      )
      observateur.observe(el)
    } else {
      void monter()
    }

    return () => {
      annule = true
      observateur?.disconnect()
      rendre()
      dire.current(false)
    }
  }, [src, format, quatrieme, cadrage, nbPages, finition])

  /* Un glissé fait tourner le magazine ; il ne doit pas ouvrir la loupe au lâcher. */
  const prise = useRef<{ x: number; y: number; glisse: boolean } | null>(null)

  return (
    <span
      ref={calque}
      className={pret ? 'nu-3d est-pret' : 'nu-3d'}
      aria-hidden="true"
      onPointerDown={(e) => {
        prise.current = { x: e.clientX, y: e.clientY, glisse: false }
      }}
      onPointerMove={(e) => {
        const p = prise.current
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SEUIL_GLISSE) p.glisse = true
      }}
      onClickCapture={(e) => {
        if (prise.current?.glisse) {
          e.preventDefault()
          e.stopPropagation()
        }
        prise.current = null
      }}
    />
  )
}
