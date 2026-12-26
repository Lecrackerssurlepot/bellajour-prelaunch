/* L'aperçu du lien d'une carte cadeau, quand on l'envoie par message (26/12,
   Mathias) : comme celui des éditions, « Carte cadeau de Noël », les prénoms
   et la pile de magazines. Carte inconnue : « Bellajour » seul, rien d'autre. */

import { carteParToken } from '@/lib/atelier/carteServeur'
import { imagePartage, TAILLE_PARTAGE } from '@/lib/collectif/partageMeta'
import { makeSupabase } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const size = TAILLE_PARTAGE
export const contentType = 'image/png'
export const alt = 'Carte cadeau Bellajour'

const ETIQUETTE_CARTE = 'Carte cadeau de Noël'

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  let prenom: string | null = null
  try {
    const carte = await carteParToken(makeSupabase(), token)
    if (carte && carte.statut !== 'remboursee') prenom = carte.destinataire_prenom
  } catch {
    prenom = null
  }
  return imagePartage(prenom, ETIQUETTE_CARTE)
}
