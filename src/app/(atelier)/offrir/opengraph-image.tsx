/* L'aperçu du lien /offrir (26/12, Mathias) : le même que celui d'une carte
   cadeau ou d'une édition (logo, étiquette, le titre en grand, la pile de
   magazines). Pas de « Noël » : la page vit toute l'année. */

import { imagePartage, TAILLE_PARTAGE } from '@/lib/collectif/partageMeta'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const size = TAILLE_PARTAGE
export const contentType = 'image/png'
export const alt = 'Offrir une carte cadeau Bellajour'

export default async function Image() {
  return imagePartage('Offrez un magazine.', 'Carte cadeau')
}
