/**
 * Les faces d'un magazine, tirées de ses visuels, pour le modèle 3D de la
 * charte (brand/assets/3d/magazine). Navigateur seulement (canvas).
 *
 * Le modèle attend une image de PREMIÈRE seule, une image de QUATRIÈME seule
 * et une COULEUR de dos. Or le format courant de l'atelier est la planche À
 * PLAT, un seul fichier « 4e | dos | 1re » (l'export de Canva). On la découpe
 * donc ici, une fois :
 *   - la première : une page au format fini, calée à DROITE de la planche,
 *     ou là où l'atelier l'a cadrée (`object-position`) : la même coupe que
 *     la tuile à plat de la page (`object-fit: cover` dans un cadre A4) ;
 *   - la quatrième : une page au format fini, calée à GAUCHE ;
 *   - le dos : la couleur moyenne de la bande du milieu. Le modèle ne sait
 *     pas porter d'image sur le dos : le titre du dos ne s'y lit donc pas.
 *
 * L'image est relue par `fetch`, jamais par une balise : une photo déjà
 * affichée sans mode CORS reste en cache sans en-tête d'origine, et le canvas
 * qui la relit serait souillé (piège mesuré le 01/12 sur le coffre R2). Même
 * origine (`/api/atelier/visuel`) : le cache du navigateur sert, rien n'est
 * retéléchargé. Autre origine (lien signé du brouillon) : on contourne le
 * cache. Toute impossibilité lève : à l'appelant de garder l'image à plat.
 */

import { PAGE_H, PAGE_L } from '@/lib/mise-en-page/geometrie'

export type FacesMagazine = {
  /** Adresses `blob:` locales, à rendre par `liberer`. */
  premiere: string
  quatrieme: string | null
  /** La couleur du dos carré, ou null quand rien ne permet de la lire. */
  couleurDos: string | null
  liberer: () => void
}

const QUALITE = 0.92

async function lireImage(src: string): Promise<{ image: HTMLImageElement; rendre: () => void }> {
  const memeOrigine = new URL(src, window.location.href).origin === window.location.origin
  const rep = await fetch(src, memeOrigine ? { credentials: 'same-origin' } : { mode: 'cors', cache: 'reload' })
  if (!rep.ok) throw new Error('visuel')
  const adresse = URL.createObjectURL(await rep.blob())
  const image = new Image()
  image.decoding = 'async'
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('visuel'))
      image.src = adresse
    })
  } catch (e) {
    URL.revokeObjectURL(adresse)
    throw e
  }
  if (!image.naturalWidth || !image.naturalHeight) {
    URL.revokeObjectURL(adresse)
    throw new Error('visuel')
  }
  return { image, rendre: () => URL.revokeObjectURL(adresse) }
}

function enBlob(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('canvas'))),
      'image/jpeg',
      QUALITE,
    )
  })
}

/** La part horizontale d'un `object-position` (« 62% 50% », « right center »), de 0 à 1. */
export function partHorizontale(cadrage: string | undefined, defaut: number): number {
  const mot = (cadrage ?? '').trim().split(/\s+/)[0] ?? ''
  if (mot === 'left') return 0
  if (mot === 'center') return 0.5
  if (mot === 'right') return 1
  const m = /^(-?\d+(?:\.\d+)?)%$/.exec(mot)
  if (!m) return defaut
  return Math.min(1, Math.max(0, Number(m[1]) / 100))
}

/**
 * Les bandes d'une planche de `largeur` × `hauteur` pixels : la première, la
 * quatrième et le dos, en pixels. PUR (aucun DOM), pour pouvoir être éprouvé.
 */
export function bandesDePlanche(largeur: number, hauteur: number, cadragePremiere?: string) {
  /* Une page au format fini, à la hauteur de la planche ; jamais plus de la moitié. */
  const page = Math.max(1, Math.min(Math.round((hauteur * PAGE_L) / PAGE_H), Math.floor(largeur / 2)))
  const libre = largeur - page
  const xPremiere = Math.round(libre * partHorizontale(cadragePremiere, 1))
  /* Le dos : ce qui reste entre les deux pages, et au moins 1 % de la planche
     (une planche sans marge de dos garde son pli au milieu). */
  const reste = largeur - 2 * page
  const dos = Math.max(reste, Math.ceil(largeur * 0.01), 1)
  return {
    page,
    premiere: { x: xPremiere, l: page },
    quatrieme: { x: 0, l: page },
    dos: { x: Math.max(0, Math.round((largeur - dos) / 2)), l: Math.min(dos, largeur) },
  }
}

function couleurMoyenne(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, h: number): string | null {
  const { data } = ctx.getImageData(x, y, Math.max(1, l), Math.max(1, h))
  let r = 0
  let v = 0
  let b = 0
  const n = data.length / 4
  if (!n) return null
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]
    v += data[i + 1]
    b += data[i + 2]
  }
  const hex = (c: number) => Math.round(c / n).toString(16).padStart(2, '0')
  return `#${hex(r)}${hex(v)}${hex(b)}`
}

/** La planche à plat « 4e | dos | 1re », découpée en ses trois faces. */
export async function facesDepuisPlanche(src: string, cadragePremiere?: string): Promise<FacesMagazine> {
  const { image, rendre } = await lireImage(src)
  const adresses: string[] = []
  try {
    const L = image.naturalWidth
    const H = image.naturalHeight
    const bandes = bandesDePlanche(L, H, cadragePremiere)
    const face = async (x: number) => {
      const c = document.createElement('canvas')
      c.width = bandes.page
      c.height = H
      const ctx = c.getContext('2d')
      if (!ctx) throw new Error('canvas')
      ctx.drawImage(image, x, 0, bandes.page, H, 0, 0, bandes.page, H)
      const adresse = await enBlob(c)
      adresses.push(adresse)
      return adresse
    }
    const premiere = await face(bandes.premiere.x)
    const quatrieme = await face(bandes.quatrieme.x)

    /* Le dos : on réduit la bande à une petite toile et on en lit la moyenne. */
    let couleurDos: string | null = null
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 32
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      ctx.drawImage(image, bandes.dos.x, 0, bandes.dos.l, H, 0, 0, c.width, c.height)
      couleurDos = couleurMoyenne(ctx, 0, 0, c.width, c.height)
    }
    return { premiere, quatrieme, couleurDos, liberer: () => adresses.forEach((a) => URL.revokeObjectURL(a)) }
  } catch (e) {
    adresses.forEach((a) => URL.revokeObjectURL(a))
    throw e
  } finally {
    rendre()
  }
}

/**
 * Une couverture SEULE (et, quand elle existe, sa quatrième seule) : rien à
 * découper, mais les images passent par la même relecture, pour que le modèle
 * reçoive des adresses locales qu'aucun cache ne lui refuse.
 */
export async function facesDepuisCouverture(src: string, quatrieme?: string | null): Promise<FacesMagazine> {
  const adresses: string[] = []
  const locale = async (url: string) => {
    const memeOrigine = new URL(url, window.location.href).origin === window.location.origin
    const rep = await fetch(url, memeOrigine ? { credentials: 'same-origin' } : { mode: 'cors', cache: 'reload' })
    if (!rep.ok) throw new Error('visuel')
    const adresse = URL.createObjectURL(await rep.blob())
    adresses.push(adresse)
    return adresse
  }
  try {
    const premiere = await locale(src)
    /* Une quatrième illisible ne prive pas de la première : le modèle la laisse unie. */
    const arriere = quatrieme ? await locale(quatrieme).catch(() => null) : null
    return { premiere, quatrieme: arriere, couleurDos: null, liberer: () => adresses.forEach((a) => URL.revokeObjectURL(a)) }
  } catch (e) {
    adresses.forEach((a) => URL.revokeObjectURL(a))
    throw e
  }
}
