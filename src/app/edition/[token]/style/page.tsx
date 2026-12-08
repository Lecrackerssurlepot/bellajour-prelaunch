/* /edition/[token]/style — le mur des styles (PRD §4.2, maquette Styles).
   `?m=<rang>` ouvre directement le brief d'un magazine (retour depuis la page
   d'un style). Style ouvert pour l'édition : « Vos goûts » prend la place (01/12).
   Une proposition publiée : trois vues (`?vue=deroule`, `?vue=gouts` ; absente = la proposition) et, avec
   plusieurs magazines, `?m=<rang>` choisit celui qu'on regarde (02/12).
   Une proposition de style PUBLIÉE se montre même si le Style est refermé (tranche 3, 01/12) :
   le client ne doit pas perdre ce que l'atelier lui a remis. */

import { notFound } from 'next/navigation'
import { quiEstConnecte } from '@/lib/admin-session'
import { briefModifiable } from '@/lib/collectif/brief'
import { peut } from '@/lib/collectif/droits'
import { etatEffectif } from '@/lib/collectif/etats'
import { goutsModifiables, lireGouts, styleOuvertPour } from '@/lib/collectif/gouts'
import { stylesOuverts } from '@/lib/collectif/interrupteur'
import { estPubliee } from '@/lib/collectif/propositionStyle'
import { libelleMagazine } from '@/lib/collectif/saisie'
import { chargerEspace, chargerMur, chargerVignettesGouts } from '../donnees'
import { chargerPropositionsStyle, type PropositionsEdition } from '../donneesProposition'
import EcranGouts from './EcranGouts'
import Mur from './Mur'
import Vitrine from './Vitrine'
import { EncartAttente, VueProposition } from './VueProposition'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function PageStyle({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ m?: string; vue?: string }>
}) {
  const { token } = await params
  const acces = await chargerEspace(token)
  if (acces.statut !== 'ok') notFound()
  const { edition, role } = acces
  /* Le Style est OUVERT pour cette édition (l'atelier l'a ouvert, lot 2) : « Vos goûts ». Avant la
     migration la clé manque, `styleOuvertPour` dit non, et tout reste comme avant (la vitrine).
     La proposition de style (tranche 3) se lit ICI : une lecture ratée LÈVE quand le Style est ouvert (on ne dit pas
     « l'atelier prépare » sur une lecture ratée) ; Style fermé, elle ne doit pas faire tomber la vitrine d'avant. */
  const ouvert = styleOuvertPour(edition)
  let propositions: PropositionsEdition | null = null
  try {
    propositions = await chargerPropositionsStyle(edition)
  } catch (e) {
    if (ouvert) throw e
  }
  /* Le client seul agit sur la proposition (droit `valider_proposition_style`) ; le lien d'équipe et l'appareil inconnu la lisent. */
  const peutValider = peut(role, 'valider_proposition_style') && !acces.appareilInconnu
  /* L'atelier connecté lit l'espace en APERÇU : la route refuse ses gestes (403 `atelier_pas_client`). L'écran le dit
     à la place du bouton « Valider », pour qu'on ne valide pas dans le vide (07/12). */
  const apercuAtelier = peutValider && Boolean(await quiEstConnecte())
  const publiees = (propositions?.magazines ?? []).filter((m) => estPubliee(m.etat) && m.proposition)
  if (ouvert || publiees.length > 0) {
    const photos = await chargerVignettesGouts(edition.id)
    const magazines = propositions?.magazines ?? []
    const plusieurs = magazines.length > 1
    const enAttente = magazines.filter((m) => !estPubliee(m.etat))
    const demande = await searchParams
    return (
      <EcranGouts
        token={token}
        gouts={lireGouts(edition.gouts)}
        modifiable={goutsModifiables({ role, styleOuvert: ouvert, propositionPubliee: propositions?.publieeDansEdition ?? false }) && !acces.appareilInconnu}
        photos={photos}
        fige={propositions?.publieeDansEdition ?? false}
        propositionPubliee={
          publiees.length
            ? publiees.map((m) => ({
                rang: m.rang,
                cle: m.magazine_id,
                libelle: libelleMagazine(m.rang, m.nom),
                /* La clé suit la version et l'état : après `router.refresh()` (l'atelier a repris la main, la proposition a bougé),
                   l'écran repart de ce que le serveur dit. */
                noeud: <VueProposition key={`${m.magazine_id}:${m.proposition?.version}:${m.etat}`} token={token} magazine={m} avecNom={plusieurs} modifiable={peutValider} apercuAtelier={apercuAtelier} />,
              }))
            : null
        }
        vueInitiale={demande.vue}
        rangInitial={Number(demande.m)}
        propositionAttente={
          ouvert && enAttente.length ? enAttente.map((m) => <EncartAttente key={m.magazine_id} nom={plusieurs ? m.nom : undefined} />) : null
        }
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
