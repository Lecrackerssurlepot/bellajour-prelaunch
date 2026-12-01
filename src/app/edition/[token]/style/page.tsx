/* /edition/[token]/style — le mur des styles (PRD §4.2, maquette Styles).
   `?m=<rang>` ouvre directement le brief d'un magazine (retour depuis la page
   d'un style). Style ouvert pour l'édition : « Vos goûts » prend la place (01/12). */

import { notFound } from 'next/navigation'
import { briefModifiable } from '@/lib/collectif/brief'
import { peut } from '@/lib/collectif/droits'
import { etatEffectif } from '@/lib/collectif/etats'
import { goutsModifiables, lireGouts, styleOuvertPour } from '@/lib/collectif/gouts'
import { stylesOuverts } from '@/lib/collectif/interrupteur'
import { chargerEspace, chargerMur, chargerVignettesGouts } from '../donnees'
import EcranGouts from './EcranGouts'
import Mur from './Mur'
import Vitrine from './Vitrine'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function PageStyle({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ m?: string }>
}) {
  const { token } = await params
  const acces = await chargerEspace(token)
  if (acces.statut !== 'ok') notFound()
  const { edition, role } = acces
  /* Le Style est OUVERT pour cette édition (l'atelier l'a ouvert, lot 2) : « Vos goûts ». Avant la
     migration la clé manque, `styleOuvertPour` dit non, et tout reste comme avant (la vitrine). */
  if (styleOuvertPour(edition)) {
    const photos = await chargerVignettesGouts(edition.id)
    return (
      <EcranGouts
        token={token}
        gouts={lireGouts(edition.gouts)}
        modifiable={goutsModifiables({ role, styleOuvert: true }) && !acces.appareilInconnu}
        photos={photos}
      />
    )
  }
  /* Le choix du style est fermé (interrupteur.ts, 19/10 au soir) : la vitrine de nos magazines. */
  if (!stylesOuverts()) return <Vitrine token={token} registre={edition.registre} />
  const { styles, magazines } = await chargerMur(edition)
  const m = Number((await searchParams).m)
  const rang = magazines.some((x) => x.rang === m) ? m : magazines.find((x) => !x.brief_valide_le)?.rang ?? magazines[0]?.rang ?? 1

  return (
    <Mur
      token={token}
      styles={styles}
      magazines={magazines}
      rangInitial={rang}
      ecrire={peut(role, 'choisir_style')}
      fige={!briefModifiable(etatEffectif(edition.etat, edition.cloture_le, new Date()))}
      aimeesMax={edition.couvertures_aimees_max}
      tu={edition.registre === 'ecole_tu'}
    />
  )
}
