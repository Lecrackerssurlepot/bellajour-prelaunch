/* /edition/[token]/dossier — « Documents » (PRD §4.2, révision §14.5,
   maquette Dossier). Simplifié le 30/11 : une courte liste « À faire » en
   tête (contenus encore attendus, proposition à lire), la liste des
   documents (toute la ligne ouvre), et le devis replié. Aucune fonction
   retirée : l'encart « Nouvelle proposition » est devenu une ligne de « À faire ».

   Seulement les documents posés par l'atelier (signés pour une heure), avec
   « Ouvrir » (dans la page, la visionneuse de T-152) et l'icône pour télécharger ; en tête, l'encart « Nouvelle proposition » quand une
   proposition complémentaire attend une réponse (elle se lit et s'accepte
   dans « Parler à l'atelier ») ; à droite, ce que prévoit le devis. La
   messagerie n'est plus ici. Un chiffre que l'atelier n'a pas encore saisi
   se dit « à confirmer », jamais inventé. */

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { formaterJourParis } from '@/lib/collectif/dates'
import { peut } from '@/lib/collectif/droits'
import { vuesDemandes } from '@/lib/collectif/demandes'
import { parler } from '@/lib/collectif/espace'
import { formaterJour } from '@/lib/collectif/livraison'
import { TEXTES_PROPOSITION } from '@/lib/collectif/propositionStyle'
import { cheminSection } from '@/lib/collectif/verrous'
import { EnTeteEcran } from '../../_composants/Ecran'
import { chargerDocuments, chargerEspace, chargerTableau, propositionEnAttente } from '../donnees'
import { chargerPropositionsStyle, type PropositionsEdition } from '../donneesProposition'
import ListeDocuments from './ListeDocuments'
import './documents.css'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const A_CONFIRMER = 'à confirmer avec l’atelier'

export default async function PageDocuments({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const acces = await chargerEspace(token)
  if (acces.statut !== 'ok') notFound()
  const { edition: e, role } = acces
  const p = parler(e.registre)
  const [documents, tableau] = await Promise.all([chargerDocuments(e), chargerTableau(e)])
  const enAttente = documents.find(propositionEnAttente) ?? null
  /* La proposition de style (lot 2, tranche 4) : une ligne DÉRIVÉE de son état (aucun fichier, aucune ligne en base). Une lecture
     ratée ne fait jamais tomber la page : sans la ligne, les documents restent ce qu'ils étaient. */
  let propositions: PropositionsEdition | null = null
  try {
    propositions = await chargerPropositionsStyle(e)
  } catch {
    propositions = null
  }
  const magazines = propositions?.magazines ?? []
  const lignesStyle = magazines.flatMap((m) => (m.proposition?.document ? [{ cle: m.magazine_id, nom: magazines.length > 1 ? m.nom : null, doc: m.proposition.document, etat: m.etat }] : []))
  const versStyle = cheminSection(token, 'style')
  const versAtelier = cheminSection(token, 'atelier')
  const ecrire = peut(role, 'ecrire_message')
  /* Les contenus que l'atelier a demandés et qui ne sont pas reçus : seul qui peut les envoyer les voit
     (le lien d'équipe revoit, sans rien pouvoir déposer). Le geste est celui du tableau de bord. */
  const attendus = peut(role, 'envoyer_contenu')
    ? vuesDemandes(e.contenus_demandes, e.registre).filter((d) => !tableau.envois.some((x) => x.type === d.cle))
    : []
  /* À valider : seulement qui peut le faire (le lien d'équipe et l'appareil inconnu la voient dans la liste, sans rien à répondre). */
  const aValider = peut(role, 'valider_proposition_style') && !acces.appareilInconnu ? lignesStyle.filter((l) => l.etat === 'publiee') : []
  const versEnvoi = (cle: string) => `${cheminSection(token, 'tableau')}?envoyer=${encodeURIComponent(cle)}#ec-tdb-contenus`

  const prevu: [string, string][] = [
    ['Magazines', tableau.magazines.map((m) => m.nom).join(', ') || A_CONFIRMER],
    ['Tirage', e.tirage ? `${e.tirage} exemplaires` : A_CONFIRMER],
    ['Pagination prévue', e.pagination_prevue ? `${e.pagination_prevue} pages (indicative)` : A_CONFIRMER],
    ['Tours de corrections', e.tours_inclus ? String(e.tours_inclus) : A_CONFIRMER],
    ['Propositions de couverture', e.nb_propositions_couverture ? String(e.nb_propositions_couverture) : A_CONFIRMER],
    ['Responsable du bon à tirer', e.responsable_nom ?? A_CONFIRMER],
    ['Clôture des photos', e.cloture_le ? formaterJourParis(e.cloture_le) : A_CONFIRMER],
    ['Livraison', [e.livraison?.adresse, e.livraison?.prevue_le ? `prévue le ${formaterJour(e.livraison.prevue_le)}` : null].filter(Boolean).join(' · ') || A_CONFIRMER],
  ]

  return (
    <section className="ec-ecran">
      <EnTeteEcran titre="Documents" sous="Tout ce qui est signé, facturé ou envoyé" />
      <div className="ec-ecran-corps ec-docs">
        {attendus.length > 0 || enAttente || aValider.length > 0 ? (
          <section className="ec-docs-afaire" aria-labelledby="ec-docs-afaire">
            <span className="ec-docs-etiquette" id="ec-docs-afaire">
              À faire
            </span>
            <ul>
              {aValider.map((l) => (
                <li key={l.cle}>
                  <Link className="ec-docs-nouvelle" href={versStyle} prefetch={false}>
                    <span className="ec-docs-nouvelle-texte">
                      <span className="ec-docs-etiquette ec-docs-accent">{l.doc.sous}</span>
                      <span>{l.nom ? `${l.doc.titre} · ${l.nom}` : l.doc.titre}</span>
                    </span>
                    <span className="ec-bouton ec-bouton--petit">{TEXTES_PROPOSITION.laVoir}</span>
                  </Link>
                </li>
              ))}
              {enAttente ? (
                <li>
                  <Link className="ec-docs-nouvelle" href={versAtelier} prefetch={false}>
                    <span className="ec-docs-nouvelle-texte">
                      <span className="ec-docs-etiquette ec-docs-accent">Nouvelle proposition</span>
                      <span>{enAttente.libelle}</span>
                    </span>
                    <span className="ec-bouton ec-bouton--petit">{ecrire ? 'Voir et accepter' : 'Voir'}</span>
                  </Link>
                </li>
              ) : null}
              {attendus.map((d) => (
                <li key={d.cle}>
                  <Link className="ec-docs-nouvelle" href={versEnvoi(d.cle)} prefetch={false}>
                    <span className="ec-docs-nouvelle-texte">
                      <span className="ec-docs-etiquette">À envoyer</span>
                      <span>{d.libelle}</span>
                    </span>
                    <span className="ec-bouton ec-bouton--clair ec-bouton--petit">{d.mode === 'questionnaire' ? 'Répondre' : 'Envoyer'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <section className="ec-docs-liste" aria-labelledby="ec-docs-titre">
          <div className="ec-docs-tete">
            <span className="ec-docs-etiquette" id="ec-docs-titre">
              {p('Vos documents', 'Tes documents')}
            </span>
            <span className="ec-note">{documents.length + lignesStyle.length}</span>
          </div>
          {lignesStyle.length > 0 ? (
            <ul className="ec-docs-lignes ec-docs-lignes--module">
              {lignesStyle.map((l) => (
                <li key={l.cle}>
                  <Link className="ec-docs-ouvrir" href={versStyle} prefetch={false}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M6 3h8l4 4v14H6z" />
                      <path d="M14 3v4h4" />
                    </svg>
                    <span className="ec-docs-nom">
                      <span>{l.nom ? `${l.doc.titre} · ${l.nom}` : l.doc.titre}</span>
                      <span className="ec-note">{l.doc.sous}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {documents.length === 0 && lignesStyle.length === 0 ? (
            <p className="ec-note ec-docs-vide">L&apos;atelier déposera ici le devis signé, les factures et les conditions.</p>
          ) : documents.length === 0 ? null : (
            <ListeDocuments documents={documents} aLire={documents.filter(propositionEnAttente).map((d) => d.id)} versAtelier={ecrire ? versAtelier : null} />
          )}
        </section>
        <details className="ec-docs-devis">
          <summary className="ec-docs-etiquette">Ce que prévoit le devis</summary>
          <ul className="ec-docs-prevu">
            {prevu.map(([libelle, valeur]) => (
              <li key={libelle}>
                <span>{libelle}</span>
                <span>{valeur}</span>
              </li>
            ))}
          </ul>
          <Link className="ec-docs-question" href={versAtelier} prefetch={false}>
            Une question sur le devis ? Parler à l&apos;atelier →
          </Link>
        </details>
      </div>
    </section>
  )
}
