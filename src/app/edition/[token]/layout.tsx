/* La coquille persistante de l'espace client (PRD §4.1).

   Ce layout se lit UNE fois à l'arrivée sur l'espace ; ensuite les sections
   s'échangent sous lui sans recharger le document. Il fait la porte (lien
   inconnu, archivé ou d'une autre porte → 404 ; migration absente → l'écran
   qui le dit), puis pose le menu.

   Il lit peu, et vite : l'édition (partagée avec la page par `cache`) et le
   compte des messages non lus. `loading.tsx` ne couvre pas les lectures de
   ce layout (Next 16) : il ne doit pas en ajouter de lentes. */

import type { Metadata } from 'next'
import { cookies, headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { peut } from '@/lib/collectif/droits'
import { etatEffectif, invitationModifiable } from '@/lib/collectif/etats'
import { formaterJour } from '@/lib/atelier/dates'
import { initiales, libelleRole, voitLienEquipe } from '@/lib/collectif/espace'
import { liensEdition, origineDepuis } from '@/lib/collectif/liens'
import { MIGRATION_COLLECTIF } from '@/lib/collectif/migration'
import { verrousPour } from '@/lib/collectif/verrous'
import { adresseMasquee } from '@/lib/collectif/appareil'
import { COOKIE_APPAREIL, estAppareil } from '@/lib/collectif/collecte'
import { photosCoupeesDeLAppareil } from '@/lib/collectif/participantConnu'
import { teteObjet } from '@/lib/collectif/rattrapageCoffre'
import { quiEstConnecte } from '@/lib/admin-session'
import { makeSupabase } from '@/lib/supabase'
import { metaDeLEdition, metaNeutre } from '@/lib/collectif/partageMeta'
import Porte from '../_composants/Porte'
import { chargerEspace, compterNonLus } from './donnees'
import { compterAttendus } from './attendus'
import Coquille from './Coquille'
import './espace.css'

/* Le titre et l'aperçu d'un lien collé : le nom de l'événement, sans prix ni produit.
   Lien inconnu, fermé ou en panne : « Bellajour » seul, rien de l'édition. */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  try {
    const { token } = await params
    const acces = await chargerEspace(token)
    if (acces.statut !== 'ok') return metaNeutre()
    return metaDeLEdition({ evenement: acces.edition.evenement, registre: acces.edition.registre }, false)
  } catch {
    return metaNeutre()
  }
}

export default async function EspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const acces = await chargerEspace(token)

  if (acces.statut === 'ferme' || acces.statut === 'introuvable') notFound()
  if (acces.statut === 'migration_absente') {
    return (
      <Porte surtitre="Édition collective" titre="Migration collectif absente" detail={MIGRATION_COLLECTIF}>
        <p>Les tables de l&apos;Édition collective ne sont pas encore dans la base.</p>
        <p>Ce lien fonctionnera dès que la migration aura été appliquée.</p>
      </Porte>
    )
  }

  const { edition, role } = acces
  /* Le responsable sur un appareil pas encore reconnu (T-154) : il LIT (droits de
     l'équipe) mais reste lui-même à l'écran, et le menu lui propose le code. */
  const appareilInconnu = Boolean(acces.appareilInconnu)
  const responsableIci = role === 'responsable' || appareilInconnu
  const etat = etatEffectif(edition.etat, edition.cloture_le, new Date())
  const nom = responsableIci ? edition.responsable_nom ?? 'Responsable' : 'Équipe'
  /* 2A (26/10) : un envoi du responsable coupé sur CET appareil (onglet fermé pendant l'envoi) se dit
     dans la pastille d'envoi. Une lecture courte (des têtes au coffre seulement s'il y a des lignes
     en attente), en même temps que les non-lus. */
  const appareil = role === 'responsable' && peut(role, 'deposer_photos') ? (await cookies()).get(COOKIE_APPAREIL)?.value : undefined
  const [nonLus, coupees, attendus, vueAtelier] = await Promise.all([
    responsableIci ? compterNonLus(edition.id) : Promise.resolve(0),
    estAppareil(appareil) ? photosCoupeesDeLAppareil(makeSupabase(), edition.id, appareil, 'responsable', teteObjet) : Promise.resolve(0),
    /* Les contenus attendus : seulement pour qui peut les envoyer (le responsable reconnu). */
    role === 'responsable' && !appareilInconnu && peut(role, 'envoyer_contenu') ? compterAttendus(edition) : Promise.resolve(0),
    /* « Vue atelier » : l'atelier connecté qui ouvre le lien du responsable (il voit tout, sans prendre sa place). Lecture seule du cookie admin. */
    role === 'responsable' && !appareilInconnu ? quiEstConnecte().then((q) => Boolean(q)).catch(() => false) : Promise.resolve(false),
  ])
  /* Le curseur du suivi des messages (Coquille) : posé APRÈS le compte, pour ne pas compter deux fois un message arrivé entre les deux. */
  const depuis = new Date().toISOString()
  /* T-187 : « Partager avec mon équipe », au responsable seulement (voitLienEquipe).
     Le lien d'équipe n'entre jamais dans la page de l'équipe elle-même. */
  let lienEquipe: string | null = null
  if (voitLienEquipe(role, appareilInconnu)) {
    const h = await headers()
    lienEquipe = liensEdition(origineDepuis(h.get('x-forwarded-host') ?? h.get('host'), h.get('x-forwarded-proto')), edition).equipe
  }

  return (
    <Coquille
      token={token}
      organisation={edition.organisation}
      evenement={edition.evenement}
      nom={nom}
      initiales={responsableIci ? initiales(edition.responsable_nom) : 'É'}
      libelleRole={appareilInconnu ? 'Responsable · en lecture ici' : libelleRole(role === 'responsable' ? 'responsable' : 'equipe')}
      lectureSeule={role === 'equipe'}
      appareil={appareilInconnu ? { adresse: adresseMasquee(edition.responsable_email) } : null}
      lienEquipe={lienEquipe}
      verrous={verrousPour(etat)}
      nonLus={nonLus}
      attendus={attendus}
      vueAtelier={vueAtelier}
      suivreMessages={responsableIci}
      depuis={depuis}
      peutDeposer={peut(role, 'deposer_photos')}
      coupees={coupees}
      tu={edition.registre === 'ecole_tu'}
      invitation={{
        texte: edition.invitation_texte,
        /* 06/12 (D37) : le responsable reconnu (jamais l'équipe ni un appareil inconnu, qui ont le rôle `equipe`), tant que le dépôt sert. */
        peutModifier: peut(role, 'modifier_invitation') && invitationModifiable(etat),
        registre: edition.registre,
        cloture: edition.cloture_le ? formaterJour(edition.cloture_le) : '',
      }}
    >
      {children}
    </Coquille>
  )
}
