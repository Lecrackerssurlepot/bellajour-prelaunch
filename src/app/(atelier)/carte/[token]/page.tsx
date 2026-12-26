/* /carte/<token> : la carte cadeau à imprimer (Noël 2026, lot 2).
   Le token (32 caractères) EST l'accès, comme /numero/<token> : jamais
   indexée, jamais en cache partagé. Lue côté serveur par la service key. */

import type { Metadata } from 'next'
import type React from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { makeSupabase } from '@/lib/supabase'
import { carteParToken } from '@/lib/atelier/carteServeur'
import { MONTANT_ILLIMITE_AFFICHE, PARAM_CARTE_COMPOSER } from '@/lib/atelier/carteCadeau'
import Carte from '../../offrir/Carte'
import { PHRASES } from '../../noel-preview/contenu'
import Imprimer from './Imprimer'
import { lireVisuel } from '@/components/Visuel'
import '../../magazine/magazine.css'
import '../../offrir/carte.css'
import '../../offrir/retour.css'

export const dynamic = 'force-dynamic'
/* Ce que montre le lien collé dans un message (26/12, Mathias) : la carte et
   ses prénoms, une phrase. L'image vient de opengraph-image.tsx. `url: "/"` :
   jamais le token dans les balises. */
const DESCRIPTION = 'Votre cadeau de Noël : un magazine Bellajour à composer.'
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params
  const carte = await carteParToken(makeSupabase(), token).catch(() => null)
  const titre = carte ? `Carte cadeau de Noël pour ${carte.destinataire_prenom}` : 'Votre carte cadeau · Bellajour'
  return {
    title: titre,
    description: DESCRIPTION,
    robots: { index: false, follow: false },
    openGraph: { title: titre, description: DESCRIPTION, url: '/', siteName: 'Bellajour', type: 'website', locale: 'fr_FR' },
    twitter: { card: 'summary_large_image', title: titre, description: DESCRIPTION },
  }
}

function validiteLisible(iso: string): string {
  return `Valable jusqu’au ${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })}`
}

/* Le bouton « Composer » ne s'offre qu'à une carte qui peut encore servir. */
function encoreUtilisable(carte: { statut: string; expire_le: string }): boolean {
  return carte.statut === 'payee' && Date.parse(carte.expire_le) > new Date().getTime()
}

export default async function CartePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const carte = await carteParToken(makeSupabase(), token)
  if (!carte) notFound()
  const annulee = carte.statut === 'remboursee'
  const utilisable = encoreUtilisable(carte)
  /* La couverture qui dépasse de la carte : le même emplacement que /offrir. */
  const visuel = await lireVisuel('offrir.carte')
  return (
    <main className="m-banc m-retour" style={visuel?.fichier ? ({ '--carte-visuel': `url(${visuel.fichier})` } as React.CSSProperties) : undefined}>
      <Link className="rt-logo nl-imprimer-non" href="/" aria-label="Bellajour, accueil"><span className="m-logo" /></Link>
      <div className="rt-corps">
        <div className="rt-carte">
          <Carte
            phrase={PHRASES[0]}
            montant={carte.illimitee ? MONTANT_ILLIMITE_AFFICHE : `${carte.montant_centimes / 100} €`}
            prenom={carte.destinataire_prenom}
            message={carte.message ?? ''}
            code={carte.code}
            validite={validiteLisible(carte.expire_le)}
          />
        </div>
        {annulee ? (
          <p className="rt-erreur" role="status">Cette carte a été annulée.</p>
        ) : (
          <>
            {carte.illimitee ? (
              <p className="rt-quoi nl-imprimer-non">Votre magazine, livraison comprise.</p>
            ) : (
              <p className="rt-note nl-imprimer-non">À utiliser sur bellajour.fr, au moment de payer son magazine.</p>
            )}
            <div className="rt-actions nl-imprimer-non">
              {utilisable ? (
                <Link className="m-btn" href={`/composer?${PARAM_CARTE_COMPOSER}=${encodeURIComponent(carte.code)}`}>
                  Composer mon magazine
                </Link>
              ) : null}
              {/* Une carte offerte arrive par un lien, pas sur papier : pas
                  d'impression. Le code ne sert que sur un AUTRE appareil
                  (celui-ci le garde tout seul après le clic). */}
              {carte.illimitee ? null : <Imprimer />}
            </div>
            {carte.illimitee && utilisable ? (
              <p className="rt-note nl-imprimer-non">Sur un autre appareil, tapez le code de la carte au moment de payer.</p>
            ) : null}
          </>
        )}
      </div>
    </main>
  )
}
