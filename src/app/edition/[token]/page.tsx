/* /edition/[token] — le tableau de bord du client (PRD §14.2, maquettes
   « direction visuelle » du 15/10, Porcelaine et Charbon).

   Un écran, sans défilement de page : l'en-tête (l'événement, « Bonjour »
   dessous, l'échéance unique), puis une grille de deux colonnes : en haut les
   DEUX ENCARTS (les photos, grand, à gauche ; le style, plus étroit, à droite),
   en bas, chacune en pleine largeur, sa ligne : ce qui reste à envoyer à
   l'atelier, puis le dernier message. Un petit bouton « Parler à l'atelier »
   se tient à droite du titre (alléger le visuel, 30/11 : aucune fonction retirée).
   Sur téléphone (une colonne), l'ordre suit ce qui attend le responsable
   (tableau.css, `order`) : le message de l'atelier s'il est non lu, ce qui reste
   à envoyer, les photos, puis le style quand il n'y a rien à y faire.
   Les étapes numérotées et la phrase « Ensuite » ont disparu avec la
   révision ; le curseur unique « photos par participant » aussi : chaque lien
   de contribution porte désormais son plafond.

   La porte (lien inconnu, archivé, migration absente) est tenue par le
   layout ; la page relit l'édition par le même `cache`, sans requête de plus. */

import { fichiersVisuels } from '@/components/Visuel'
import Link from 'next/link'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { formaterJour } from '@/lib/atelier/dates'
import { vuesDemandes } from '@/lib/collectif/demandes'
import { peut } from '@/lib/collectif/droits'
import { joursAvant, parler, phraseJours } from '@/lib/collectif/espace'
import { LIBELLE_ETAT_EDITION, collecteOuverte, etatEffectif } from '@/lib/collectif/etats'
import { TEXTES_GOUTS, TOTAL_QUESTIONS, avancementGouts, boutonGouts, goutsModifiables, lireGouts, phraseAvancement, styleOuvertPour } from '@/lib/collectif/gouts'
import { stylesOuverts } from '@/lib/collectif/interrupteur'
import { TEXTES_PROPOSITION, encartClient, estPubliee, type EtatProposition } from '@/lib/collectif/propositionStyle'
import { origineDepuis } from '@/lib/collectif/liens'
import { plafondLienMax } from '@/lib/collectif/plafonds'
import { phrasePhotosEffacees } from '@/lib/collectif/retention'
import { cheminSection } from '@/lib/collectif/verrous'
import { EnTeteEcran } from '../_composants/Ecran'
import CartePhotos from './CartePhotos'
import LigneContenus from './LigneContenus'
import { chargerEspace, chargerTableau, type Tableau } from './donnees'
import { chargerPropositionsStyle, type PropositionsEdition } from './donneesProposition'
import { PagesDuel } from './style/GoutsPages'
import './style/gouts.css'
import './tableau.css'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function TableauDeBord({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ envoyer?: string }> }) {
  /* « À faire » de Documents ouvre directement la fenêtre du contenu demandé (`?envoyer=<clé>`). */
  const { envoyer } = await searchParams
  const { token } = await params
  const acces = await chargerEspace(token)
  if (acces.statut !== 'ok') notFound()
  const { edition, role } = acces

  const maintenant = new Date()
  const p = parler(edition.registre)
  const tu = edition.registre === 'ecole_tu'
  const etat = etatEffectif(edition.etat, edition.cloture_le, maintenant)
  const ouverte = collecteOuverte(edition.etat, edition.cloture_le, maintenant)
  const h = await headers()
  const origine = origineDepuis(h.get('x-forwarded-host') ?? h.get('host'), h.get('x-forwarded-proto'))
  const tableau = await chargerTableau(edition, origine)
  /* La proposition de style (lot 2, tranche 3) : la carte de droite en suit l'état. Une lecture ratée ne fait JAMAIS tomber le
     tableau de bord (la carte d'avant reste) et ne dit jamais « l'atelier prépare » à sa place. */
  const styleOuvert = styleOuvertPour(edition)
  let propositions: PropositionsEdition | null = null
  try {
    propositions = await chargerPropositionsStyle(edition)
  } catch {
    propositions = null
  }
  const etatsProposition = (propositions?.magazines ?? []).map((m) => m.etat)
  const etatProposition = etatClient(etatsProposition)
  const goutsComplets = avancementGouts(lireGouts(edition.gouts)).complet
  /* Le responsable sur un appareil pas encore reconnu (T-154) reste salué : il lit, il est lui-même. */
  const prenom = role === 'responsable' || acces.appareilInconnu ? (edition.responsable_nom ?? '').trim().split(/\s+/)[0] : ''
  const delai = edition.cloture_le ? phraseJours(joursAvant(edition.cloture_le, maintenant)) : ''
  const cloture = edition.cloture_le ? formaterJour(edition.cloture_le) : ''

  return (
    <section className="ec-ecran ec-tdb">
      <EnTeteEcran titre={edition.evenement} sous={prenom ? `Bonjour ${prenom}` : edition.organisation}>
        <Link href={cheminSection(token, 'atelier')} prefetch={false} className="ec-bouton ec-bouton--discret ec-bouton--petit ec-tdb-parler">
          Parler à l’atelier
        </Link>
        {edition.cloture_le && etat === 'preparation' ? (
          <span className="ec-pilule">
            <span className="ec-pilule-point" aria-hidden="true" />
            Tout avant le {cloture} · {delai}
          </span>
        ) : (
          <span className="ec-pilule">
            {ouverte
              ? 'Collecte ouverte'
              : etat === 'preparation' || etat === 'composition'
                ? 'Collecte terminée : l’atelier compose'
                : etat === 'bat'
                  ? 'Bon à tirer à relire'
                  : LIBELLE_ETAT_EDITION[etat]}
          </span>
        )}
      </EnTeteEcran>

      <div className="ec-ecran-corps">
        <div className="ec-tdb-grille">
          <CartePhotos
            token={token}
            ecrire={peut(role, 'deposer_photos')}
            ouverte={ouverte}
            photos={tableau.photos}
            participants={tableau.participants}
            selection={tableau.selection}
            terminer={peut(role, 'terminer_collecte')}
            termineLe={ouverte ? null : edition.cloture_le}
            oubli={etat === 'composition'}
            dossiers={tableau.dossiers}
            mosaique={tableau.mosaique}
            liens={tableau.liens}
            max={plafondLienMax(edition)}
            organisation={edition.organisation}
            evenement={edition.evenement}
            cloture={cloture}
            statut={edition.cloture_le && ouverte ? `Clôture ${delai}` : ouverte ? 'Ouverte' : 'Collecte terminée'}
            lienPhotos={cheminSection(token, 'photos')}
            tu={tu}
            effacees={phrasePhotosEffacees(edition.photos_supprimees_le)}
          />

          {etatProposition === 'publiee' || etatProposition === 'validee' || (styleOuvert && goutsComplets && propositions) ? (
            <CarteProposition token={token} etat={etatProposition} couverture={premiereCouverture(propositions)} />
          ) : styleOuvert ? (
            <CarteGouts token={token} gouts={edition.gouts} ecrire={goutsModifiables({ role, styleOuvert: true, propositionPubliee: propositions?.publieeDansEdition ?? false }) && !acces.appareilInconnu} photos={tableau.mosaique} />
          ) : (
            <CarteStyle token={token} tableau={tableau} p={p} ecrire={peut(role, 'choisir_style')} ouverts={stylesOuverts()} />
          )}
          <LigneContenus token={token} demandes={vuesDemandes(edition.contenus_demandes, edition.registre)} envois={tableau.envois} ecrire={peut(role, 'envoyer_contenu')} tu={tu} ouvrir={typeof envoyer === 'string' ? envoyer : null} />

          <Link href={cheminSection(token, 'atelier')} prefetch={false} className="ec-tdb-message">
          <span className="ec-tdb-message-avatar" aria-hidden="true">
            B
          </span>
          {tableau.dernierMessage ? (
            <>
              <span className="ec-tdb-message-texte">
                <span className="ec-note">L&apos;atelier · {formaterJour(tableau.dernierMessage.quand)}</span>
                <span className="ec-tdb-message-ligne">{tableau.dernierMessage.texte}</span>
              </span>
              <span className="ec-tdb-message-action">{role === 'responsable' ? 'Répondre' : 'Lire'}</span>
            </>
          ) : (
            <>
              <span className="ec-tdb-message-texte">
                <span className="ec-note">L&apos;atelier</span>
                <span className="ec-tdb-message-ligne">{p('Aucun message pour l’instant. Une question ? Écrivez-nous.', 'Aucun message pour l’instant. Une question ? Écris-nous.')}</span>
              </span>
              <span className="ec-tdb-message-action">{role === 'responsable' ? 'Écrire' : 'Ouvrir'}</span>
            </>
          )}
          </Link>
        </div>
      </div>
    </section>
  )
}

/* Ce que le client lit de l'avancement des propositions (une par magazine) : une publiée et pas encore validée, c'est « prête » ;
   tout validé, c'est « validée » ; sinon l'atelier prépare (à préparer et brouillon se lisent pareil). */
function etatClient(etats: readonly EtatProposition[]): 'attente' | 'publiee' | 'validee' {
  if (etats.some((e) => e === 'publiee')) return 'publiee'
  if (etats.length > 0 && etats.every((e) => e === 'validee')) return 'validee'
  return 'attente'
}

/* La couverture que montre la carte (tranche 4) : validée, celle qui a été RETENUE ; publiée, la couverture EFFECTIVE (choisie par
   le client, sinon la première montrable), pas forcément la première candidate. Une proposition à lire d'abord, puis une validée. */
function premiereCouverture(propositions: PropositionsEdition | null): string | null {
  const mags = (propositions?.magazines ?? []).filter((m) => estPubliee(m.etat) && m.proposition)
  for (const m of [...mags.filter((x) => x.etat === 'publiee'), ...mags.filter((x) => x.etat === 'validee')]) {
    const p = m.proposition
    if (!p) continue
    const photo = m.etat === 'validee' ? p.retenu?.couverture : p.couvertures.find((c) => c.id.toLowerCase() === p.effectif.couverture)
    if (photo?.vignette) return photo.vignette
  }
  return null
}

/* L'éventail de l'encart Style : trois couvertures de Bellajour, toujours les
   mêmes (Mathias, 15/10 : « avoir vraiment la Côte d'Azur, Lisbonne et
   Aussie », celles de la maquette, plutôt que les couvertures d'essai du mur).
   Lisbonne à gauche, Aussie à droite, la Côte d'Azur devant. Les tuiles du bas
   disent, elles, le vrai style de chaque magazine. */
const EVENTAIL = [
  { slot: 'edition.eventail-1', place: 'gauche' },
  { slot: 'edition.eventail-2', place: 'droite' },
  { slot: 'edition.eventail-3', place: 'centre' },
] as const

/* Images : emplacements edition.eventail-* de la librairie (media.ts). */
async function Eventail() {
  const V = await fichiersVisuels(EVENTAIL.map((c) => c.slot))
  return (
    <div className="ec-tdb-eventail" aria-hidden="true">
      {EVENTAIL.filter((c) => V[c.slot]).map((c) => (
        <span key={c.slot} className={`ec-tdb-couv ec-tdb-couv--${c.place}`}>
          <img
            src={V[c.slot]}
            alt=""
            decoding="async"
          />
        </span>
      ))}
    </div>
  )
}

/* L'encart « Vos goûts » (lot 2, 01/12), à la place de l'encart Style quand l'atelier a ouvert le
   Style de CETTE édition : l'état sur huit, la consigne de la maquette, une jauge et UN bouton qui
   mène à la page Style (« Commencer », « Continuer », « Revoir » ; « Voir » en lecture seule). */
function CarteGouts({ token, gouts, ecrire, photos }: { token: string; gouts: unknown; ecrire: boolean; photos: string[] }) {
  const g = lireGouts(gouts)
  const { faits } = avancementGouts(g)
  return (
    <section className="ec-carte ec-tdb-carte ec-tdb-style ec-tdb-gouts" aria-labelledby="ec-tdb-gouts">
      <div className="ec-tdb-carte-tete">
        <span className="ec-tdb-etiquette">{TEXTES_GOUTS.titre}</span>
      </div>
      <h2 className="ec-tdb-titre" id="ec-tdb-gouts">
        {phraseAvancement(g)}
      </h2>
      {ecrire ? <p className="ec-texte">{TEXTES_GOUTS.carteChapo}</p> : null}
      <div className="ec-tdb-gouts-apercu" aria-hidden="true">
        <PagesDuel cle="dense" option={0} photos={photos} />
        <PagesDuel cle="dense" option={1} photos={photos} />
      </div>
      <div className="ec-gt-prog" role="progressbar" aria-label={TEXTES_GOUTS.titre} aria-valuemin={0} aria-valuemax={TOTAL_QUESTIONS} aria-valuenow={faits} aria-valuetext={`${faits} sur ${TOTAL_QUESTIONS}`}>
        {Array.from({ length: TOTAL_QUESTIONS }, (_, i) => (
          <i key={i} className={i < faits ? 'ec-gt-prog-on' : undefined} />
        ))}
      </div>
      <Link href={cheminSection(token, 'style')} prefetch={false} className="ec-bouton ec-bouton--plein">
        {ecrire ? boutonGouts(g) : 'Voir'}
      </Link>
    </section>
  )
}

/* La proposition de style, à la place de « Vos goûts » une fois les goûts donnés (lot 2, tranche 3) : trois états, UN bouton au plus.
   En attente : « L'atelier prépare votre proposition » (aucun bouton, rien à faire). Prête : « La voir ». Validée : le libellé du module. */
function CarteProposition({ token, etat, couverture }: { token: string; etat: 'attente' | 'publiee' | 'validee'; couverture: string | null }) {
  const e = encartClient(etat === 'validee' ? 'validee' : etat === 'publiee' ? 'publiee' : 'brouillon')
  return (
    <section className="ec-carte ec-tdb-carte ec-tdb-style ec-tdb-prop" aria-labelledby="ec-tdb-prop">
      <div className="ec-tdb-carte-tete">
        <span className="ec-tdb-etiquette">{TEXTES_PROPOSITION.documentNom}</span>
        {etat === 'publiee' ? <span className="ec-tdb-etat">{TEXTES_PROPOSITION.documentAValider}</span> : null}
        {etat === 'validee' ? <span className="ec-tdb-fait">{TEXTES_PROPOSITION.documentValidee}</span> : null}
      </div>
      <h2 className="ec-tdb-titre" id="ec-tdb-prop">
        {e.titre}
      </h2>
      <p className="ec-texte">{e.texte}</p>
      {couverture && etat !== 'attente' ? (
        <div className="ec-tdb-prop-apercu" aria-hidden="true">
          <img src={couverture} alt="" loading="lazy" decoding="async" />
        </div>
      ) : null}
      {e.bouton ? (
        <Link href={cheminSection(token, 'style')} prefetch={false} className="ec-bouton ec-bouton--plein">
          {e.bouton}
        </Link>
      ) : null}
    </section>
  )
}

function CarteStyleBientot({ token, p }: { token: string; p: <T>(vous: T, toi: T) => T }) {
  return (
    <section className="ec-carte ec-tdb-carte ec-tdb-style ec-tdb-style--bientot" aria-labelledby="ec-tdb-style">
      <div className="ec-tdb-carte-tete">
        <span className="ec-tdb-etiquette"><span className="ec-tdb-rang">1 · </span>Le style</span>
        <span className="ec-tdb-etat">Bientôt</span>
      </div>
      <h2 className="ec-tdb-titre" id="ec-tdb-style">
        {p('L’atelier prépare vos styles', 'L’atelier prépare tes styles')}
      </h2>
      <Eventail />
      <Link href={cheminSection(token, 'style')} prefetch={false} className="ec-bouton ec-bouton--plein">
        Voir nos magazines
      </Link>
    </section>
  )
}

/* L'encart Style (PRD §14.2, maquettes du 15/10) : en haut à droite « Fait »
   quand tous les briefs sont validés ; au centre l'éventail ; en bas une tuile
   par magazine (son nom, son style, ce qui reste à faire, qui y mène) et
   « Modifier ». */
function CarteStyle({ token, tableau, p, ecrire, ouverts }: { token: string; tableau: Tableau; p: <T>(vous: T, toi: T) => T; ecrire: boolean; ouverts: boolean }) {
  /* Le choix du style est fermé (interrupteur.ts, 19/10 au soir) : l'encart garde l'éventail,
     dit « Bientôt » et mène à la vitrine, jamais à un mur ou un brief fermés. */
  if (!ouverts) return <CarteStyleBientot token={token} p={p} />
  const mags = tableau.magazines
  const n = mags.length
  const avecStyle = mags.filter((m) => m.style).length
  const valides = mags.filter((m) => m.briefValide).length
  const fait = n > 0 && valides === n
  const sansStyle = mags.filter((m) => !m.style).length
  const aValider = mags.filter((m) => m.style && !m.briefValide).length
  const mur = cheminSection(token, 'style')
  const brief = `${mur}/brief`
  const titre =
    avecStyle === 0
      ? n > 1
        ? p('Choisissez l’univers de vos magazines', 'Choisis l’univers de tes magazines')
        : p('Choisissez l’univers de votre magazine', 'Choisis l’univers de ton magazine')
      : sansStyle
        ? sansStyle > 1
          ? `${sansStyle} magazines attendent leur style`
          : n > 1
            ? 'Un magazine attend son style'
            : 'Le magazine attend son style'
        : aValider
          ? aValider > 1
            ? `${aValider} briefs restent à valider`
            : n > 1
              ? 'Un brief reste à valider'
              : 'Le brief reste à valider'
          : p('Vos styles sont choisis', 'Tes styles sont choisis')

  return (
    <section className={fait ? 'ec-carte ec-tdb-carte ec-tdb-style ec-tdb-style--fait' : 'ec-carte ec-tdb-carte ec-tdb-style'} aria-labelledby="ec-tdb-style">
      <div className="ec-tdb-carte-tete">
        <span className="ec-tdb-etiquette"><span className="ec-tdb-rang">1 · </span>Le style</span>
        {fait ? (
          <span className="ec-tdb-fait">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12l5 5 9-10" />
            </svg>
            Fait
          </span>
        ) : (
          <span className="ec-tdb-etat">{avecStyle === 0 ? 'À faire' : `${valides} brief${valides > 1 ? 's' : ''} validé${valides > 1 ? 's' : ''} sur ${n}`}</span>
        )}
      </div>

      <h2 className="ec-tdb-titre" id="ec-tdb-style">
        {titre}
      </h2>

      <Eventail />

      {avecStyle === 0 ? (
        <Link href={mur} prefetch={false} className="ec-bouton ec-bouton--plein">
          Découvrir les styles
        </Link>
      ) : (
        <div className="ec-tdb-style-pied">
          {mags.map((m) => {
            const reste = !m.style ? 'Choisir le style' : !m.briefValide && ecrire ? 'Valider le brief' : null
            return (
              <Link
                key={m.id}
                href={!m.style ? `${mur}?m=${m.rang}` : !m.briefValide && ecrire ? `${brief}?m=${m.rang}` : `${mur}?m=${m.rang}`}
                prefetch={false}
                className={reste ? 'ec-tdb-tuile ec-tdb-tuile--a-faire' : 'ec-tdb-tuile'}
              >
                <span className="ec-note">{m.nom}</span>
                <strong>{m.style ?? 'À composer'}</strong>
                {reste ? <span className="ec-tdb-tuile-action">{reste} →</span> : null}
              </Link>
            )
          })}
          <Link href={mur} prefetch={false} className="ec-tdb-modifier">
            {ecrire ? 'Modifier' : 'Voir'}
          </Link>
        </div>
      )}
    </section>
  )
}
