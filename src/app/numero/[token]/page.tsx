/**
 * /numero/[token] — LA page d'état (PRD §7.5).
 *
 * Une seule page, huit rendus. Pas de login : le token fait foi. C'est le seul
 * lien que la cliente possède, et il vaut pour toute la vie du numéro — de
 * « on a vos photos » à « le voilà chez vous ». C'est ce qui remplace un
 * espace client sans en coder un.
 *
 * Ce fichier est un composant SERVEUR : la ligne `numeros` est lue avec la
 * service key et seuls les champs nécessaires à l'affichage traversent le
 * réseau. Rien de sensible ne descend dans le navigateur — ni l'id interne,
 * ni l'email, ni les clés R2 (les aperçus descendent en URL signée à durée
 * de vie courte). Les deux seuls morceaux interactifs sont isolés dans des
 * composants clients : les cases de l'état 2 et le bouton de l'état 4.
 */

import { origineDuSite } from '@/lib/site'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Footer from '../../(atelier)/components/Footer'
import { COMPOSER_HREF, CTA_LABEL, CONTACT_EMAIL } from '../../(atelier)/content'
import { PARAM_NOUVEAU } from '../../(atelier)/composer/draft'
import { makeSupabase } from '@/lib/supabase'
import { isValidNumeroToken } from '@/lib/atelier/tokenForme'
import { ICONE_EXTERNE } from './icones'
import { resoudreApercu } from '@/lib/atelier/apercu'
import { eurosDuDossier, centimesDuDossier, formaterCentimes, type PalierCle } from '@/lib/atelier/prix'
import { finitionDuDossier } from '@/lib/atelier/impression'
import { totalCommande, portClient } from '@/lib/atelier/livraison'
import { quantiteDuDossier, totalExemplaires } from '@/lib/atelier/exemplaires'
import { regleDuDossier } from '@/lib/atelier/noelExemplaire'
import { creditDuPourMail, modeStripe } from '@/lib/atelier/fondatrice'
import { reglementAvecCarte } from '@/lib/atelier/carteCommande'
import { lireCarteDuNumero } from '@/lib/atelier/carteServeur'
import { DELAIS, JOURS_LIVRAISON, etapeDepot, QUI_ATTEND, type Camp, type EtapeDepot } from '@/lib/atelier/urgence'
import { JOURS_AVANT_AUTO_VALIDATION } from '@/lib/atelier/mails'
import { MIN_PHOTOS } from '../../(atelier)/composer/depot/paliers'
import { PARAM_PROVENANCE, marqueProvenance } from '../../(atelier)/composer/provenance'
import { ajouterJours, formaterJour } from '@/lib/atelier/dates'
import CasesEtCommande from './CasesEtCommande'
import AttentePaiement from './AttentePaiement'
import BoutonValider from './BoutonValider'
import BoutonEnvoyer from './BoutonEnvoyer'
import Apercu from './Apercu'
import LienPartage from '../../components/LienPartage'
import { compteOuvert, utilisateurConnecte } from '@/lib/compte/session'
import { rattacherParToken } from '@/lib/compte/donnees'
/* ── LA PRÉVISUALISATION (10/09/2026) ────────────────────────────────
   Le cookie admin, et le module PUR qui superpose un brouillon à la ligne
   lue. Rien de tout ça ne s'active sans `?brouillon=1` ET sans cookie :
   pour une cliente, cette page est exactement celle d'avant. */
import { quiEstConnecte } from '@/lib/admin-session'
import { appliquerBrouillon, lireBrouillon, TYPE_BROUILLON } from '@/lib/atelier/brouillon'
import { lireInterrupteur } from '@/lib/collectif/interrupteur'
import { montantCadeau, noelAuSite } from '@/lib/atelier/carteCadeau'
import '../numero.css'

/* L'adresse publique du site, pour écrire le lien EN TOUTES LETTRES sous les
   yeux de la cliente. Même valeur que celle des mails (mails.ts) : le lien
   qu'elle lit ici doit être exactement celui qu'elle a reçu. */
const SITE_URL_PUBLIC = origineDuSite(process.env.NEXT_PUBLIC_SITE_URL);

/* L'état change dans le dos de la cliente — un mail la ramène ici juste après
   une action de l'atelier. Aucune mise en cache : une page d'état périmée est
   pire qu'une page lente. */
export const dynamic = 'force-dynamic'

type Etat =
  | 'photos_recues'
  | 'photos_insuffisantes'
  | 'apercu_pret'
  | 'payee'
  | 'maquette_prete'
  | 'validee'
  | 'en_production'
  | 'expediee'
  | 'livree'

type Numero = {
  id: string
  /** Serveur uniquement : sert à retrouver le crédit fondateur, rien d'autre. */
  email: string | null
  token: string
  etat: Etat
  titre: string | null
  prenom: string | null
  nb_photos: number
  nb_pages: number | null
  palier: PalierCle | null
  apercu_urls: unknown
  maquette_pdf_url: string | null
  /** T-113 — archivé par l'atelier : la page répond 404 (migration 20260914 ; absent avant). */
  archive_le?: string | null
  canva_url: string | null
  cgv_ok: boolean
  renonciation_retractation: boolean
  /* Le SEUL signal serveur du dépôt terminé (cf. lib/atelier/urgence.ts). */
  consent_photos: boolean | null
  transporteur: string | null
  tracking_url: string | null
  /* Le NUMÉRO de suivi (le lien, lui, est dans `tracking_url`). Cloudprinter
     donne presque toujours un numéro : sans cette colonne, il se perdait. */
  tracking_code: string | null
  valide_le: string | null
  etat_maj_le: string
  /* T2-13 — la date du clic « j'ai noté des retouches », ou null. */
  retouches_demandees_le: string | null
  /* T2-1 — la case facultative « montrer des extraits », affichée en pied. */
  consent_communication: boolean | null
  /* T2-11 — hosted_invoice_url de Stripe, capté au webhook (best-effort). */
  facture_url: string | null
  /* Le magazine numérique (03/09) : clé R2 du PDF souvenir, et son poids —
     affiché avant le clic, le fichier garde le poids d'impression. */
  souvenir_pdf_key: string | null
  souvenir_pdf_octets: number | null
  /* Le prix GELÉ à la publication de l'aperçu (migration 20260910) :
     ce que cette page a annoncé est ce qui sera débité, quoi qu'il advienne
     de la grille. Optionnelle — le repli la laisse `undefined` et le prix
     retombe sur la grille, exactement comme avant le gel. */
  prix_centimes?: number | null
  /* Le PORT TTC gelé au devis (lot 6, 10/09) et sa destination. Optionnels
     comme le prix : le repli du select les laisse `undefined` tant que la
     migration 20260910 n'est pas passée. `null` veut dire « pas encore
     chiffré » — et la page se tait alors sur le total, elle n'invente rien. */
  livraison_centimes?: number | null
  pays_livraison?: string | null
  /* Le pelliculage de couverture choisi par le client (migration 20260911) :
     `gloss` ou `matte`, `null` tant qu'il n'a rien choisi. Optionnelle comme
     les autres colonnes fraîches — le repli la laisse `undefined`, et le
     sélecteur repart alors du brillant, qui est le défaut réel. */
  finition?: string | null
  /* Le HT gelé et les exemplaires (migration 20260916). Mêmes replis. */
  prix_ht_centimes?: number | null
  quantite?: number | null
}

/* ⚠️ `id` et `email` sont là pour le CRÉDIT FONDATEUR du bon de commande
   (lot 6) : `creditDuPourMail` cherche la ligne `waitlist` par email, et le
   rattachement manuel par id. Deux colonnes stables depuis toujours, donc
   aucun repli 42703 à prévoir pour elles. L'email ne descend JAMAIS dans le
   navigateur : il ne sert qu'à cette lecture serveur. */
const CHAMPS =
  'id, email, token, etat, titre, prenom, nb_photos, nb_pages, palier, apercu_urls, ' +
  'maquette_pdf_url, canva_url, cgv_ok, renonciation_retractation, consent_photos, ' +
  'transporteur, tracking_url, valide_le, etat_maj_le, retouches_demandees_le, ' +
  'consent_communication, facture_url'

/* Les colonnes arrivées après les autres (`tracking_code`, puis le souvenir
   20260903, puis le prix gelé 20260910) : tant qu'une migration n'est pas
   passée, PostgREST répond 42703 et la page entière tomberait pour une
   colonne d'affichage. Le repli est celui de `lireNumeros` côté atelier —
   d'abord sans le prix gelé, puis sans le souvenir, puis sans rien de frais. */
const CHAMPS_AVEC_SUIVI = `${CHAMPS}, tracking_code`
const CHAMPS_AVEC_SOUVENIR = `${CHAMPS_AVEC_SUIVI}, souvenir_pdf_key, souvenir_pdf_octets`
const CHAMPS_AVEC_PRIX = `${CHAMPS_AVEC_SOUVENIR}, prix_centimes, livraison_centimes, pays_livraison, livraison_niveau`
const CHAMPS_AVEC_FINITION = `${CHAMPS_AVEC_PRIX}, finition`
const CHAMPS_COMPLET = `${CHAMPS_AVEC_FINITION}, prix_ht_centimes, quantite`
/* T-113 — `archive_le` a SON niveau de repli, au-dessus du prix gelé et de la
   finition : tant que la migration 20260914 n'est pas passée, on retombe sur
   CHAMPS_COMPLET et la page garde le prix et le port gelés. La mettre au même
   niveau aurait fait perdre le port (donc refuser le checkout) pour une colonne
   qui ne change qu'un 404. */
const CHAMPS_AVEC_ARCHIVE = `${CHAMPS_COMPLET}, archive_le`

/**
 * De qui c'est le tour, en une phrase.
 *
 * Recette du 25/08 : « sur la page client on ne comprend pas trop si c'est
 * validé, on dirait que je dois encore faire l'étape ». Le fil des jalons dit
 * OÙ on en est ; il ne dit pas QUI DOIT JOUER. Or c'est la seule question que
 * se pose quelqu'un qui rouvre son lien : est-ce que j'attends, ou est-ce
 * qu'on m'attend ?
 *
 * La réponse ne se réinvente pas ici : `QUI_ATTEND` (urgence.ts) la donne déjà
 * à l'atelier pour trier sa journée. Les deux écrans lisent la même table, et
 * ne peuvent donc pas se contredire — la cliente ne peut pas lire « c'est à
 * nous » pendant que la table de travail range son dossier chez elle.
 */
/* Depuis le 18/09/2026 (refonte « au propre », planche validée par Mathias) :
   ce n'est plus une phrase qui concurrence le mot d'état, c'est une ÉTIQUETTE
   au-dessus du titre, trois mots, un point de couleur. Le sens ne bouge pas :
   à qui est la balle. La table QUI_ATTEND (urgence.ts) reste la source, ces
   mots n'en sont que l'habillage côté client. */
const MOT_DU_CAMP: Record<Camp, string | null> = {
  atelier: 'Entre nos mains',
  cliente: 'C’est à vous',
  dehors: 'En route',
  fini: 'Chez vous',
}

/* Cinq jalons, pas huit. La cliente ne connaît pas notre machine à états :
   elle veut savoir où en est son numéro, pas dans quelle case il dort. */
const JALONS = ['Photos', 'Couverture', 'Paiement', 'Maquette', 'Livraison']

const AVANCEMENT: Record<Etat, number> = {
  photos_insuffisantes: 0,
  photos_recues: 1,
  apercu_pret: 2,
  payee: 3,
  maquette_prete: 3,
  validee: 4,
  en_production: 4,
  expediee: 4,
  livree: 5,
}

/* Délai d'auto-validation (PRD §11) : la MÊME constante que celle que la
   relève applique et que M5 annonce — deux copies avaient fini par exister,
   et une date de courtoisie qui ne correspond pas à la bascule réelle est
   pire que pas de date. Idem pour la livraison (T2-8) : les chiffres promis
   ici sont ceux que l'admin surveille. */
const JOURS_AUTO_VALIDATION = JOURS_AVANT_AUTO_VALIDATION
const JOURS_COMPOSITION = DELAIS.payee?.joursOuvres ?? 3

async function lireNumero(token: string): Promise<Numero | null | 'panne'> {
  try {
    const supabase = makeSupabase()
    const lire = (champs: string) =>
      supabase.from('numeros').select(champs).eq('token', token).maybeSingle<Numero>()

    let { data, error } = await lire(CHAMPS_AVEC_ARCHIVE)
    if (error?.code === '42703') {
      ;({ data, error } = await lire(CHAMPS_COMPLET))
    }
    if (error?.code === '42703') {
      ;({ data, error } = await lire(CHAMPS_AVEC_FINITION))
    }
    if (error?.code === '42703') {
      ;({ data, error } = await lire(CHAMPS_AVEC_PRIX))
    }
    if (error?.code === '42703') {
      ;({ data, error } = await lire(CHAMPS_AVEC_SOUVENIR))
    }
    if (error?.code === '42703') {
      ;({ data, error } = await lire(CHAMPS_AVEC_SUIVI))
    }
    if (error?.code === '42703') {
      ;({ data, error } = await lire(CHAMPS))
    }

    if (error) {
      console.error('[numero] lecture échouée', error.code, error.message)
      return 'panne'
    }
    return data ?? null
  } catch (err) {
    console.error('[numero] exception', (err as Error)?.message)
    return 'panne'
  }
}

/**
 * Les derniers brouillons d'aperçu du dossier, dans l'ORDRE CHRONOLOGIQUE.
 *
 * Un dry-run d'admin en dépose un à chaque « Préparer » (voir la route de
 * transition) : on relit les cinq derniers et `lireBrouillon` retient le plus
 * récent qui tienne debout. Cinq et pas un seul, parce qu'un brouillon peut
 * avoir été écrit par une version antérieure du patch et se faire refuser à
 * la relecture — mieux vaut alors montrer l'avant-dernier que rien.
 *
 * Lecture en `created_at` DÉCROISSANT (c'est ce qu'un `limit` doit faire pour
 * rendre les plus RÉCENTS), puis renversée : `lireBrouillon` attend le plus
 * ancien d'abord. Jamais d'exception : sans brouillon, la page du client
 * s'affiche telle qu'elle est vraiment.
 */
async function lireBrouillons(numeroId: string): Promise<Array<{ type: string; payload: unknown }>> {
  try {
    const { data, error } = await makeSupabase()
      .from('evenements')
      .select('type, payload')
      .eq('numero_id', numeroId)
      .eq('type', TYPE_BROUILLON)
      .order('created_at', { ascending: false })
      .limit(5)
    if (error) {
      console.error('[numero] brouillons illisibles', error.code, error.message)
      return []
    }
    return ((data ?? []) as Array<{ type: string; payload: unknown }>).reverse()
  } catch (err) {
    console.error('[numero] brouillons exception', (err as Error)?.message)
    return []
  }
}

/* Le titre d'onglet ne dit jamais le nom du numéro : cette page vit dans
   l'historique d'un téléphone qu'on prête, et dans la liste des onglets
   ouverts qu'on montre par-dessus l'épaule. */
export const metadata: Metadata = {
  title: 'Votre numéro · Bellajour',
  robots: { index: false, follow: false },
}

export default async function NumeroPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ paiement?: string; de?: string; brouillon?: string; carte?: string; cadeau?: string }>
}) {
  const { token } = await params
  const { paiement, de, brouillon: brouillonDemande, carte: carteSaisie, cadeau: cadeauSaisi } = await searchParams

  /* Test §17.7 : un token inexistant donne une page d'erreur propre, et
     AUCUNE information ne fuite. Forme invalide et dossier introuvable
     rendent donc exactement la même page. */
  if (!isValidNumeroToken(token)) notFound()

  /* LE DOSSIER ET LA SESSION PARTENT ENSEMBLE (09/09/2026, audit vitesse).
     Savoir qui regarde ne dépend pas du dossier, et l'inverse non plus : les
     deux lectures partent donc en même temps. Idem pour la seconde paire plus
     bas (aperçu signé, rattachement au compte). La chaîne passe de quatre
     attentes réseau à deux.
     `utilisateurConnecte()` peut ainsi partir pour un token qui n'existe pas :
     c'est un appel perdu sur une page d'erreur, et il est déjà payé quand on
     s'en aperçoit — jamais une exception qui traîne.

     ⚠️ CE QUE CE LOT NE PROUVE PAS, ET IL FAUT LE DIRE. Comparaison A/B faite
     en production entre les deux déploiements, 16 mesures alternées sur un
     dossier LIVRÉ et un visiteur SANS session : 205 ms de médiane avant,
     210 après. Aucun gain — et c'est normal. Sans session, `utilisateurConnecte`
     ne touche pas le réseau (supabase-js court-circuite), `rattacherParToken`
     n'est pas appelé, et `resoudreApercu` ne l'est qu'à l'état `apercu_pret` :
     ce chemin-là n'a JAMAIS eu qu'une seule attente. Le gain n'existe que pour
     une cliente CONNECTÉE devant sa couverture, cas qu'on n'a pas pu mesurer
     faute de session. Les ~205 ms restantes sont le prix d'une route dynamique
     (~90 ms au-dessus d'une page statique) plus une lecture en base, pas celui
     d'appels enchaînés. Ne pas chercher ici une lenteur qui n'y est plus. */
  /* ── LE CRÉDIT FONDATEUR PART AVEC LE DOSSIER (lot 6, 10/09/2026) ──
     Le bon de commande doit dire le TOTAL, donc connaître la remise avant
     d'additionner. `creditDuPourMail` est en LECTURE SEULE : elle relit
     `waitlist` et le journal, elle ne frappe AUCUN coupon chez Stripe — un
     affichage n'écrit jamais chez un tiers (c'est le contrat du module, et
     c'est ce qui permet de l'appeler au rendu d'une page publique).
     Elle rejoint la paire existante plutôt que d'ajouter une attente : elle
     ne dépend ni de la session ni du dossier. Un doute rend `null`, et le bon
     de commande se contente alors de ne pas montrer de remise — jamais
     l'inverse, jamais une remise promise puis absente chez Stripe. */
  /* ── QUI REGARDE (10/09/2026) ────────────────────────────────────────
     `?brouillon=1` ne fait rien tout seul : il faut AUSSI le cookie admin.
     Sans lui, `quiEstConnecte()` rend null, la superposition n'a pas lieu et
     la page est celle du client, au caractère près. C'est ce qui permet de
     coller ce lien dans un mail sans conséquence.
     La lecture du cookie ne part QUE si le paramètre est là : une page de
     cliente ne paie pas la vérification d'une signature qui ne la concerne
     pas. */
  const [lu, qui, admin] = await Promise.all([
    lireNumero(token),
    compteOuvert() ? utilisateurConnecte() : null,
    brouillonDemande === '1' ? quiEstConnecte() : null,
  ])
  if (lu === null) notFound()
  /* T-113 — un dossier archivé par l'atelier n'a plus de page : ni un état à
     annoncer, ni un bouton à proposer. Récupéré, elle revient telle quelle. */
  if (lu !== 'panne' && lu.archive_le) notFound()

  if (lu === 'panne') {
    return (
      <Coquille titre="Votre numéro" avancement={-1} camp="fini" token={token}>
        <p className="nu-mot">La page ne répond pas.</p>
        <p className="nu-sub">
          Le dossier est intact : c’est l’affichage qui bloque. Rechargez dans
          un instant, ou écrivez-nous à <b>{CONTACT_EMAIL}</b>.
        </p>
      </Coquille>
    )
  }

  /* ── LE BROUILLON SE SUPERPOSE AVANT TOUT LE RESTE ───────────────────
     La ligne devient celle qu'elle SERA une fois l'aperçu publié, et tout ce
     qui suit — résolution des visuels, prix gelé, port, crédit fondateur,
     jalons — travaille dessus sans savoir qu'il s'agit d'un brouillon. C'est
     la seule façon d'être sûr que ce que Mathias voit est ce que le client
     verra : un rendu parallèle mentirait au premier écart.
     Rien n'est écrit : `appliquerBrouillon` rend une COPIE.
     Sans brouillon (aucun « Préparer » n'a eu lieu, ou le journal n'a rien
     gardé), il n'y a rien à superposer : la page reste celle du dossier, et
     le bandeau ne s'affiche pas — un bandeau « prévisualisation » au-dessus
     de la page RÉELLE serait le premier mensonge de cet écran. */
  const br = admin ? lireBrouillon(await lireBrouillons(lu.id)) : null
  const previsualisation = br !== null
  const numero: Numero = appliquerBrouillon(lu, br)

  /* ⚠️ D'OÙ L'ON VIENT (08/09/2026). Tous les liens de CETTE page vers le
     questionnaire disent qu'ils partent d'un numéro : sans ça, la croix du
     questionnaire ramenait à la page produit. Une cliente à qui l'atelier
     vient de demander des photos supplémentaires quittait le dépôt et
     atterrissait sur une fiche de vente, comme si elle n'avait rien commandé.
     `marqueProvenance` rend `null` si le token n'a pas la bonne forme — on
     n'écrit alors PAS le paramètre, et le défaut (/magazine) reprend la main :
     mieux vaut un retour moins fin qu'un lien bancal. */
  const marque = marqueProvenance('numero', numero.token)
  const dIci = marque ? `${PARAM_PROVENANCE}=${encodeURIComponent(marque)}` : ''

  const titre = numero.titre?.trim() || 'Votre numéro'
  /* Le prix gelé du dossier, jamais la grille du jour : cette page est
     l'endroit où le montant a été annoncé, elle ne peut pas en changer. */
  const euros = eurosDuDossier(numero)

  /* ── LE BON DE COMMANDE, ADDITIONNÉ CÔTÉ SERVEUR ────────────────────
     Le magazine, le port, la remise, le total : un seul calcul, dans un
     module PUR (`totalCommande`, livraison.ts), le MÊME que celui qu'éprouve
     verif-atelier.ts. Rien n'est recalculé dans le navigateur — il n'a qu'à
     afficher. Et rien n'est affiché tant que le port n'est pas chiffré :
     `livraison_centimes` à `null` (dossier d'avant le lot 6, devis raté, ou
     migration pas encore passée) laisse la page sur « le prix vous sera
     confirmé par mail », ce que le checkout refuserait de toute façon
     (`livraison_indisponible`). Mieux vaut se taire que montrer un total que
     Stripe ne demandera pas. */
  const livraisonCentimes =
    typeof numero.livraison_centimes === 'number' ? numero.livraison_centimes : null
  const paysLivraison = numero.pays_livraison ?? null
  const prixCentimes = centimesDuDossier(numero)

  /* La SECONDE paire — l'aperçu signé et le rattachement au compte. Ils ne
     se connaissent pas davantage que les deux premiers : l'un signe des URL
     R2, l'autre relit le dossier pour le compte. */
  const [apercu, lien, creditEuros] = await Promise.all([
    /* ⚠️ PAS de route stable en prévisualisation (16/11, dossier « Japon ») :
       /api/atelier/visuel ne sert que les clés que le dossier déclare EN
       BASE, et un brouillon n'y est pas encore. Avec le token, chaque visuel
       rendait 404 et l'atelier voyait des cadres vides avant de publier.
       Le brouillon garde donc les liens signés (une heure, l'atelier seul). */
    numero.etat === 'apercu_pret'
      ? resoudreApercu(numero.apercu_urls, previsualisation ? {} : { token: numero.token })
      : null,
    qui ? rattacherParToken(makeSupabase(), qui, token) : null,
    /* ── LE CRÉDIT FONDATEUR, EN LECTURE SEULE (lot 6, 10/09/2026) ──
       Le bon de commande doit dire un TOTAL, donc connaître la remise avant
       d'additionner. `creditDuPourMail` RELIT `waitlist` et le journal ; elle
       ne frappe AUCUN coupon chez Stripe — c'est son contrat, et c'est ce qui
       permet de l'appeler au rendu d'une page publique.
       Un doute rend `null` : le bon de commande ne montre alors pas de
       remise, ce qui est le sens sûr. L'inverse (promettre une remise que
       Stripe n'appliquera pas) ferait douter d'un prix au pire moment.
       Elle ne part QU'À l'état 2 : ailleurs il n'y a rien à vendre. */
    numero.etat === 'apercu_pret'
      ? creditDuPourMail(makeSupabase(), {
          id: numero.id,
          prenom: numero.prenom,
          email: numero.email,
          /* `CHAMPS` ne rapporte pas `email_canonical` : le module
             canonicalise lui-même, avec la MÊME fonction que la prévente. */
          email_canonical: null,
        })
      : null,
  ])

  /* ── LE BON DE COMMANDE, ADDITIONNÉ CÔTÉ SERVEUR ────────────────────
     Un seul calcul, dans un module PUR (`totalCommande`, livraison.ts), le
     MÊME que celui qu'éprouve verif-atelier.ts. Le navigateur n'a qu'à
     afficher. `null` tant que le port n'est pas chiffré — dossier d'avant le
     lot 6, devis raté, ou migration pas encore passée : la page reste alors
     sur « le prix vous sera confirmé par mail », ce que le checkout
     refuserait de toute façon (`livraison_indisponible`). Mieux vaut se taire
     que montrer un total que Stripe ne demandera pas. */
  /* ── LES EXEMPLAIRES ET LE PORT DE ZONE (15/09/2026) ────────────────
     La quantité vient du dossier ; le port gelé est le BRUT (zone ou devis)
     et `portClient` rejoue la règle du seuil avec le total des exemplaires.
     En zone A et B le port est connu même sans devis gelé (c'est une règle,
     pas une devinette) ; en zone C sans devis, la page se tait. */
  const quantite = quantiteDuDossier(numero.quantite)
  /* ── LA RÈGLE DE NOËL DU 2e EXEMPLAIRE (lot 4, 16/11/2026) ───────────
     Lue ici comme au checkout (`regleDuDossier`) : même jour, même pays,
     même couverture choisie. Hors fenêtre ou hors France, l'ordinaire. */
  const regle = await regleDuDossier(makeSupabase(), { id: numero.id, pays_livraison: paysLivraison })
  const port =
    prixCentimes !== null && paysLivraison
      ? portClient({
          pays: paysLivraison,
          totalProduitCentimes: totalExemplaires(prixCentimes, quantite, regle)?.totalCentimes ?? prixCentimes,
          devisTtcCentimes: livraisonCentimes,
        })
      : null
  const portBrut = port && port.source !== 'inconnu' ? port.brutCentimes : null
  /* ── UNE CARTE CADEAU AJOUTÉE À LA COMMANDE (Noël 2026, 16/11) ──────
     Par l'adresse (`?cadeau=5000`), comme le code d'une carte qui paie : le
     total, le seuil de la livraison offerte et le montant du bouton sont
     ceux du serveur. Seulement drapeau ouvert, à l'état 2, hors aperçu. */
  /* Une carte reçue (code ou crédit du compte) n'empêche plus d'en offrir
     une : le coupon ne vise que les magazines (`applies_to`, checkout, 17/11).
     Seul le crédit fondateur, un code promo Stripe qu'on ne peut pas
     restreindre, la refuse encore (`cadeau_refuse`) : on ne la propose pas. */
  const offrirCarte =
    lireInterrupteur(process.env.NEXT_PUBLIC_GIFT_CARD_ENABLED).ouvert && noelAuSite(new Date()) && creditEuros === null
  const cadeauCentimes =
    offrirCarte && numero.etat === 'apercu_pret' && !previsualisation ? montantCadeau(cadeauSaisi) ?? 0 : 0
  const commande =
    prixCentimes !== null && portBrut !== null
      ? totalCommande({
          prixCentimes,
          quantite,
          livraisonCentimes: portBrut,
          creditCentimes: (creditEuros ?? 0) * 100,
          portOffert: creditEuros !== null,
          regle,
          cadeauCentimes,
        })
      : null

  /* ── LA CARTE CADEAU ET LE CRÉDIT DU COMPTE (Noël 2026, lot 3) ───────
     Le MÊME calcul que `/api/atelier/checkout` (`reglementAvecCarte`) : le
     code arrive par l'adresse (`?carte=`), posé par le champ du bon de
     commande ; le crédit du compte s'applique tout seul. Seulement à l'état
     2, avec un total connu : ailleurs il n'y a rien à régler. */
  const livemode = modeStripe(process.env.STRIPE_SECRET_KEY) === 'live'
  const reglement =
    numero.etat === 'apercu_pret' && commande && !previsualisation
      ? await reglementAvecCarte(makeSupabase(), {
          email: numero.email,
          codeSaisi: carteSaisie ?? null,
          prixCentimes: commande.prix - commande.remise,
          livraisonCentimes: commande.livraison,
          fondateur: creditEuros !== null,
          livemode,
        })
      : null
  const carteVue = reglement
    ? {
        saisie: typeof carteSaisie === 'string' ? carteSaisie.slice(0, 40) : '',
        code: reglement.carte?.code ?? null,
        refus: reglement.refus,
        carteCentimes: reglement.imputation?.carteCentimes ?? 0,
        creditCentimes: reglement.imputation?.creditCentimes ?? 0,
        reliquatCentimes: reglement.imputation?.reliquatCentimes ?? 0,
        aPayerCentimes:
          reglement.imputation?.aPayerCentimes != null ? reglement.imputation.aPayerCentimes + cadeauCentimes : null,
      }
    : null
  /* Après le paiement : ce que la carte a payé, et ce qui reste au compte. */
  const carteUtilisee =
    numero.etat !== 'apercu_pret' ? await lireCarteDuNumero(makeSupabase(), numero.id) : null

  /* Le COMPTE (04/09) — il s'AJOUTE au token, jamais il ne le remplace.
     Déconnectée : une invitation discrète (« ce lien, à l'abri d'un compte »).
     Connectée : le dossier s'épingle au compte tout seul, best-effort
     (rattacherParToken), et la bande le dit. Un dossier qui n'est pas le
     sien : la bande se tait — le token affiche la page, le compte n'a rien
     à y dire. */
  const compte: 'invite' | 'lie' | null = !compteOuvert()
    ? null /* l'espace n'est pas ouvert : on ne propose rien, on ne promet rien */
    : !qui
    ? 'invite'
    : lien === 'lie'
      ? 'lie'
      : null

  /* ── D'OÙ ELLE VIENT, ET DONC OÙ LA FLÈCHE LA RAMÈNE (09/09/2026) ──
     Le bouton du haut de page menait toujours à /compte, la racine de
     l'espace. Une cliente qui arrivait ici depuis SON magazine livré
     (« Revoir la page de suivi », /compte/magazine/<token>) cliquait
     « ← Mon compte » et se retrouvait devant la liste de ses numéros, à
     devoir rouvrir la bibliothèque puis le magazine qu'elle venait de
     quitter. Une flèche « retour » qui ne revient pas là d'où l'on vient
     n'est pas un retour.

     La provenance voyage donc dans l'URL (`?de=magazine`), écrite par le
     seul lien qui vient de là — même patron que `?onglet=bibliotheque`
     (07/09) et que `PARAM_PROVENANCE` du questionnaire : lue côté serveur,
     sans l'historique du navigateur, donc juste aussi après un rechargement,
     un partage ou un retour de paiement.

     ⚠️ La destination est VÉRIFIÉE, jamais crue sur parole : /compte/magazine
     rend 404 si le numéro n'est pas livré ou n'est pas celui de ce compte. On
     n'y renvoie donc que si le dossier est `livree` ET rattaché à la session.
     Un `?de=magazine` collé à la main sur un dossier en cours retombe sur le
     comportement d'avant, sans page morte au bout de la flèche.

     Et sans provenance, un numéro livré ramène quand même à l'ONGLET
     bibliothèque : c'est là qu'il vit, « Mes numéros » ne le montre pas. */
  const retourMagazine = de === 'magazine' && compte === 'lie' && numero.etat === 'livree'
  const retour = retourMagazine
    ? { href: `/compte/magazine/${numero.token}`, mot: 'Mon magazine' }
    : {
        href: numero.etat === 'livree' ? '/compte?onglet=bibliotheque' : '/compte',
        mot: 'Mon compte',
      }

  /* Retour de Stripe, webhook pas encore arrivé. Tant que l'état n'a pas
     basculé, on masque le bouton de commande : le lui remontrer juste après
     un paiement réussi, c'est l'inviter à payer deux fois.
     T-056 — le compte d'essais vit dans AttentePaiement (état client), plus
     dans l'URL : la page ne se recharge plus, elle se rafraîchit. Un vieux
     lien portant `?essai=` reste inoffensif, le paramètre est ignoré. */
  const retourDePaiement = paiement === 'ok' && numero.etat === 'apercu_pret'

  /* La ligne naît à la fin de l'écran 4, DÉJÀ en `photos_recues`, avant que la
     moindre photo n'existe. Une cliente qui abandonne à l'écran 5 puis rouvre
     son lien lirait sinon « l'atelier a vos 0 photos ».

     ⚠️ 25/08 : le compteur de photos ne dit PAS si le dépôt est terminé. Une
     cliente avait monté 55 photos sans jamais cliquer « Envoyer », et cette
     page lui annonçait « l'atelier a vos 55 photos, couverture sous 48 h ».
     C'était faux, et c'est le pire des mensonges possibles ici : elle n'avait
     plus aucune raison de revenir, et personne ne composait rien. */
  const depot: EtapeDepot =
    numero.etat === 'photos_recues'
      ? etapeDepot(numero.consent_photos, numero.nb_photos ?? 0)
      : 'termine'
  const aTerminer = depot === 'abandonne'
  const aAssezDePhotos = (numero.nb_photos ?? 0) >= MIN_PHOTOS
  const sansPhotos = depot === 'vide'
  const attendPhotos = sansPhotos || numero.etat === 'photos_insuffisantes'

  /* Un dépôt resté en plan est chez la cliente, quoi qu'en dise l'état : la
     ligne est en `photos_recues`, mais la balle n'est pas dans notre camp
     tant qu'elle n'a pas envoyé. Même correction que dans la pile de
     l'atelier — c'est le même mensonge des deux côtés. */
  /* T2-13 — même logique, dans l'autre sens : des retouches demandées à
     l'état 4 remettent la balle chez l'atelier, et la ligne « c'est à vous »
     mentirait. La table de travail fait la même bascule (donnees.ts). */
  const retouches = numero.etat === 'maquette_prete' && Boolean(numero.retouches_demandees_le)
  const camp: Camp = depot !== 'termine' ? 'cliente' : retouches ? 'atelier' : QUI_ATTEND[numero.etat]

  return (
    <Coquille titre={titre} avancement={attendPhotos || aTerminer ? 0 : AVANCEMENT[numero.etat] ?? 0}
      camp={camp}
      montrerGardeLien={numero.etat !== 'livree'}
      compte={compte}
      retour={retour}
      previsualisation={previsualisation}
      token={numero.token}>
      {numero.etat === 'photos_recues' && depot === 'termine' && (
        <>
          <p className="nu-mot">L’atelier a vos {numero.nb_photos} photos.</p>
          <p className="nu-sub">
            Votre couverture arrive <b>sous 48 h</b>, par mail et sur cette page.
            Vous ne payez qu’après l’avoir vue, et seulement si elle vous plaît.
          </p>
        </>
      )}

      {/* ── LE DÉPÔT RESTÉ EN PLAN ──────────────────────────────────
          Ses photos sont arrivées, son accord non. On le lui dit dans cet
          ordre : d'abord la bonne nouvelle (rien n'est perdu), ensuite le
          geste qui manque. L'inverse se lit comme un reproche. */}
      {aTerminer && (
        <>
          <p className="nu-mot">
            {aAssezDePhotos ? 'Vos photos sont arrivées.' : 'Vos photos sont arrivées, il en manque un peu.'}
          </p>
          <p className="nu-sub">
            {aAssezDePhotos ? (
              <>
                Vos <b>{numero.nb_photos} photos</b> sont bien dans nos mains, en sécurité. Il ne
                manque qu’un geste : votre accord pour qu’on s’en serve. Un clic, et
                l’atelier commence.
              </>
            ) : (
              <>
                Nous en avons <b>{numero.nb_photos}</b>, et rien n’est perdu. Il en faut{' '}
                <b>{MIN_PHOTOS}</b> pour composer un vrai numéro sans répéter deux fois le
                même moment. Reprenez là où vous vous êtes arrêté.
              </>
            )}
          </p>
          {aAssezDePhotos ? (
            <BoutonEnvoyer token={numero.token} nbPhotos={numero.nb_photos ?? 0} />
          ) : (
            <div className="nu-actions">
              <a className="at-cta" href={`${COMPOSER_HREF}?reprendre=${numero.token}${dIci ? `&${dIci}` : ''}`}>
                Ajouter des photos <span className="at-cta-arrow">→</span>
              </a>
            </div>
          )}
        </>
      )}

      {attendPhotos && (
        <>
          <p className="nu-mot">
            {sansPhotos
              ? 'Il manque vos photos.'
              : 'On peut faire mieux avec quelques photos de plus.'}
          </p>
          <p className="nu-sub">
            {sansPhotos ? (
              <>
                Le dossier est ouvert, votre titre est réservé. Il faut{' '}
                <b>{MIN_PHOTOS} photos</b> au minimum pour composer un numéro. Comptez
                deux minutes depuis votre téléphone.
              </>
            ) : (
              <>
                Nous en avons {numero.nb_photos}. À partir de <b>{MIN_PHOTOS}</b>, il y a de
                quoi composer un vrai numéro sans répéter deux fois le même
                moment. Reprenez là où vous vous étiez arrêté.
              </>
            )}
          </p>
          <div className="nu-actions">
            {/* Reprise du dépôt sur le MÊME dossier : le token voyage dans
                l'URL, l'écran 5 le reconnaît et ne recrée rien. */}
            <a className="at-cta" href={`${COMPOSER_HREF}?reprendre=${numero.token}${dIci ? `&${dIci}` : ''}`}>
              {sansPhotos ? 'Déposer mes photos' : 'Ajouter des photos'}{' '}
              <span className="at-cta-arrow">→</span>
            </a>
          </div>
        </>
      )}

      {/* ── L'ÉTAT 2 — la page qui vend (PRD §8) ─────────────────────
          La seule page où l'on a le droit d'être spectaculaire. */}
      {numero.etat === 'apercu_pret' && (
        <>
          {retourDePaiement ? (
            <>
              <p className="nu-mot">Paiement reçu.</p>
              {/* Les deux textes (l'attente, puis « plus long que prévu »)
                  vivent dans AttentePaiement : c'est lui qui sait où en sont
                  les essais, et le lecteur d'écran doit entendre le
                  basculement sans que la page ne bouge. */}
              <AttentePaiement contactEmail={CONTACT_EMAIL} />
            </>
          ) : (
            <>
              <p className="nu-mot">Votre couverture.</p>
              <p className="nu-sub">
                Composée à la main à partir de vos {numero.nb_photos} photos. Rien
                n’est dû tant que vous n’avez pas dit oui.
              </p>
            </>
          )}

          <Apercu
            plat={apercu?.plat ?? null}
            plats={apercu?.plats ?? []}
            c1={apercu?.c1 ?? null}
            c4={apercu?.c4 ?? null}
            doubles={apercu?.doubles ?? []}
            doublesCadrage={apercu?.doublesCadrage ?? []}
            platsCadrageDroite={apercu?.platsCadrageDroite ?? []}
            platsCadrageGauche={apercu?.platsCadrageGauche ?? []}
            {...(previsualisation
              /* SANS TOKEN, LA VISIONNEUSE NE PEUT RIEN ÉCRIRE : c'est lui,
                 et lui seul, qui arme le bouton « Je préfère celle-ci » et
                 son PATCH. En prévisualisation, on regarde — le choix de
                 couverture appartient au client, pas à l'atelier.
                 ⚠️ 11/09/2026 : retirer le token SUFFISAIT à désarmer, mais
                 il faisait aussi DISPARAÎTRE les boutons, donc Mathias n'a
                 jamais vu l'écran de choix qu'il publiait. `previsualisation`
                 les rend visibles et éteints ; le token reste absent, ce qui
                 garde la garantie qu'aucune écriture n'est possible d'ici. */
              ? {}
              : { token: numero.token })}
            previsualisation={previsualisation}
            modifiable
            nbPages={numero.nb_pages}
            finition={finitionDuDossier(numero.finition)}
          />

          {!retourDePaiement && (
            <CasesEtCommande
              token={numero.token}
              nbPages={numero.nb_pages}
              euros={euros}
              /* Le prix GELÉ du magazine, seul, pour le cas où le PORT n'est
                 pas encore chiffré : le bon de commande montre alors ce qui
                 est connu (le numéro et sa pagination) et demande le pays à
                 la place de la ligne de livraison. `commande` reste null tant
                 que le total n'est pas calculable. */
              prixCentimes={prixCentimes}
              livraisonCentimes={portBrut}
              pays={paysLivraison}
              quantite={quantite}
              exemplaires={prixCentimes !== null ? totalExemplaires(prixCentimes, quantite, regle) : null}
              regle={regle}
              offrirCarte={offrirCarte}
              cadeauCentimes={cadeauCentimes}
              commande={commande}
              portOffert={creditEuros !== null}
              cgvOk={numero.cgv_ok}
              renonciation={numero.renonciation_retractation}
              joursComposition={JOURS_COMPOSITION}
              joursLivraison={JOURS_LIVRAISON}
              /* Le pelliculage déjà choisi, ou le défaut. Le composant ne
                 décide de rien : il montre l'état du dossier. */
              finition={finitionDuDossier(numero.finition)}
              previsualisation={previsualisation}
              carte={carteVue}
            />
          )}
        </>
      )}

      {numero.etat === 'payee' && (
        /* T2-10 — « Reçu. On compose. » était sec pour quelqu'un qui vient
           de payer 37 €. On remercie, puis trois lignes aérées : c'est payé,
           voilà ce qui se passe, voilà comment demander un détail. Les
           chiffres viennent de DELAIS, jamais en dur. */
        <>
          {/* 16/11 (retour de Mathias) : un récapitulatif en lignes courtes,
              plus quatre paragraphes. Le délai, ce que la carte a réglé, ce
              qui reste au compte, la facture : une ligne chacun. */}
          <p className="nu-mot">Merci.</p>
          <p className="nu-sub">Paiement reçu. L’atelier compose votre numéro.</p>
          <dl className="nu-recap">
            <div>
              <dt>Votre numéro</dt>
              <dd>Sous {JOURS_COMPOSITION} jours ouvrés</dd>
            </div>
            {carteUtilisee?.code ? (
              <div>
                <dt>Carte cadeau</dt>
                <dd>−{formaterCentimes(carteUtilisee.montantCentimes - carteUtilisee.reliquatCentimes)}</dd>
              </div>
            ) : null}
            {carteUtilisee && carteUtilisee.creditCentimes > 0 ? (
              <div>
                <dt>Crédit du compte</dt>
                <dd>−{formaterCentimes(carteUtilisee.creditCentimes)}</dd>
              </div>
            ) : null}
            {carteUtilisee && carteUtilisee.reliquatCentimes > 0 ? (
              <div>
                <dt>Reste sur votre compte</dt>
                <dd className="nu-recap-fort">{formaterCentimes(carteUtilisee.reliquatCentimes)}</dd>
              </div>
            ) : null}
            {numero.facture_url ? (
              <div>
                <dt>Facture</dt>
                <dd>
                  <a className="nu-lien" href={numero.facture_url} target="_blank" rel="noopener noreferrer">Voir</a>
                </dd>
              </div>
            ) : null}
          </dl>
          <p className="nu-note">Prévenu par mail. Un détail à changer ? Répondez-y.</p>
        </>
      )}

      {numero.etat === 'maquette_prete' && (
        <>
          <p className="nu-mot">{titre}, en entier.</p>
          <p className="nu-sub">
            Feuilletez, puis dites-nous si on imprime. Un détail à changer ?
            Écrivez-le dans le Canva, on repasse dessus.
          </p>
          <BoutonValider
            token={numero.token}
            pdfUrl={numero.maquette_pdf_url}
            canvaUrl={numero.canva_url}
            dateAuto={formaterJour(ajouterJours(numero.etat_maj_le, JOURS_AUTO_VALIDATION))}
            retouchesLe={numero.retouches_demandees_le}
          />
        </>
      )}

      {numero.etat === 'validee' && (
        <>
          {/* T-120 (18/09/2026) : « Parti à l'impression » se disait ici, avant
              toute commande. L'atelier prépare les fichiers ; le départ réel
              est l'état suivant, et c'est lui qui envoie M6. */}
          <p className="nu-mot">Validé. Nous préparons l’impression.</p>
          <p className="nu-sub">
            Plus rien à faire. Chez vous autour du{' '}
            <b>{formaterJour(ajouterJours(numero.valide_le ?? numero.etat_maj_le, JOURS_LIVRAISON))}</b>.
          </p>
        </>
      )}

      {numero.etat === 'en_production' && (
        <>
          <p className="nu-mot">Sous presse.</p>
          <p className="nu-sub">
            Livraison estimée autour du{' '}
            <b>{formaterJour(ajouterJours(numero.valide_le ?? numero.etat_maj_le, JOURS_LIVRAISON))}</b>.
            Vous recevrez le suivi dès le départ du colis.
          </p>
        </>
      )}

      {numero.etat === 'expediee' && (
        <>
          <p className="nu-mot">{titre} est en route.</p>
          <p className="nu-sub">Vous pouvez suivre le colis jusqu’à votre porte.</p>
          {/* ── LA CARTE DU COLIS (18/09/2026, planche validée) ──
              Même enveloppe que les cartes du document et de la commande :
              les deux champs à gauche, le geste « Suivre le colis » en verre
              à droite (dessous sur téléphone). Le numéro reste écrit même
              quand le lien existe : c'est lui qu'on recopie dans l'application
              du transporteur, et c'est tout ce qui reste quand on ne sait pas
              construire le lien. */}
          <div className="nu-carte nu-carte--suivi">
            <dl className="nu-carte-champs">
              <div className="nu-carte-champ">
                <dt>Transporteur</dt>
                <dd>{numero.transporteur?.trim() || 'En cours d’attribution'}</dd>
              </div>
              {numero.tracking_code ? (
                <div className="nu-carte-champ">
                  <dt>Suivi</dt>
                  <dd><span className="nu-suivi-code">{numero.tracking_code}</span></dd>
                </div>
              ) : null}
            </dl>
            {numero.tracking_url ? (
              <a className="nu-ghost" href={numero.tracking_url} target="_blank" rel="noopener noreferrer">
                {ICONE_EXTERNE}
                Suivre le colis
              </a>
            ) : null}
          </div>
        </>
      )}

      {numero.etat === 'livree' && (
        <>
          {numero.souvenir_pdf_key && (
            /* Le magazine numérique (03/09). C'est ICI que M7b atterrit : le
               mail n'envoie plus sur le fichier lui-même, qui se téléchargeait
               en laissant un onglet BLANC (Content-Disposition: attachment ne
               rend aucune page). Le mail fait le clic, la page fait le
               spectacle — la doctrine de mails-atelier.mjs.

               Le lien passe par la route qui re-signe au clic, jamais une URL
               R2 : elle serait morte à la réouverture. Le poids du fichier
               n'est PLUS annoncé ici (décision de Mathias, 03/09) : la phrase
               parlait de contrainte technique au moment d'offrir un cadeau. */
            <>
              <p className="nu-mot">{titre} est chez vous.</p>
              {/* 18/09 : une phrase, plus « cliquant sur le bouton ci-dessous »
                  (le bouton est là, il n'a pas besoin qu'on le désigne). */}
              <p className="nu-sub">Il existe aussi en numérique, à garder et à partager.</p>
              <div className="nu-actions">
                <a className="at-cta" href={`/api/atelier/souvenir?token=${numero.token}`}>
                  Télécharger mon magazine en PDF
                </a>
              </div>
            </>
          )}
          {/* La relance, en PIED DE PAGE et non en second bouton (03/09).
              Deux CTA pleins identiques l'un sous l'autre se lisaient comme
              une répétition, et le magazine offert perdait la vedette au
              profit de la vente. Ici : un filet séparateur, un ton plus bas,
              et un bouton d'une autre couleur — celui du magazine reste le
              seul geste plein de la page. */}
          <div className="nu-relance">
            <p className="nu-relance-mot">Et le prochain moment ?</p>
            <p className="nu-relance-sub">
              {numero.souvenir_pdf_key ? '' : `${titre} est chez vous. `}
              Un numéro par moment : la collection commence au deuxième.
            </p>
            {/* T-156 — « le prochain moment » COMMENCE un numéro : sans
                `nouveau=1`, /composer rouvrait le brouillon de ce navigateur,
                qui peut porter le dossier de quelqu'un d'autre. */}
            <a className="nu-cta-second" href={`${COMPOSER_HREF}?${PARAM_NOUVEAU}=1${dIci ? `&${dIci}` : ''}`}>
              {CTA_LABEL} <span className="at-cta-arrow">→</span>
            </a>
          </div>
        </>
      )}
    </Coquille>
  )
}

/* ---------------------------------------------------------------- coquille */

function Coquille({
  titre,
  avancement,
  camp,
  montrerCamp = true,
  montrerGardeLien = true,
  compte = null,
  retour = { href: '/compte', mot: 'Mon compte' },
  previsualisation = false,
  token,
  children,
}: {
  titre: string
  /* -1 = on ne sait pas où en est le dossier : le fil disparaît plutôt que
     de mentir. */
  avancement: number
  camp: Camp
  /* Le mot « c'est à vous / à nous » était masqué sur la page qui vend
     (02/09), parce qu'en phrase il doublait « Votre couverture ». Devenu une
     étiquette de trois mots au-dessus du titre (18/09), il ne double plus
     rien : il s'affiche partout. Le drapeau reste pour un cas futur. */
  montrerCamp?: boolean
  /* Le rappel « gardez ce lien » n'a de sens que TANT QUE le lien sert : il
     est la seule porte du dossier, sans compte ni mot de passe (PRD §7.5).
     À l'état livrée le parcours est fini, plus rien ne se joue derrière ce
     lien, et la consigne devient du bruit. Masqué LÀ SEULEMENT (03/09,
     décision de Mathias) : sur les états d'attente, une cliente qui perd le
     mail perd son dossier, et c'est cette phrase qui l'en empêche. */
  montrerGardeLien?: boolean
  /* La bande compte (04/09) : 'invite' (déconnectée, on propose), 'lie'
     (connectée, le dossier est épinglé au compte), null (rien à dire —
     dossier d'une autre, brique compte absente, ou page en panne). */
  compte?: 'invite' | 'lie' | null
  /* Où mène la flèche du haut de page, quand il y en a une (compte lié).
     Calculée par la page — elle seule sait d'où vient la cliente et si la
     destination existe. Voir « D'OÙ ELLE VIENT » plus haut. */
  retour?: { href: string; mot: string }
  /* La page est regardée par l'atelier AVANT publication (10/09/2026). Rien
     ne change dans le rendu du dossier : on ajoute un bandeau qui dit ce
     qu'on regarde, et la page se décale d'autant. */
  previsualisation?: boolean
  token: string
  children: React.ReactNode
}) {
  return (
    <div className={`nu${previsualisation ? ' nu--previs' : ''}`}>
      {/* ── LE BANDEAU DE PRÉVISUALISATION ────────────────────────────
          Une ligne, fixe, impossible à confondre avec la page du client :
          il dit les deux choses qu'on a besoin de savoir en la regardant
          (rien n'est parti) et comment en sortir. Il ne s'affiche QUE pour
          un admin porteur d'un brouillon — une cliente ne peut pas le voir,
          même en collant le paramètre dans son URL. */}
      {previsualisation && (
        <p className="nu-previs" role="status">
          Prévisualisation : rien n’est publié, aucun mail n’est parti. Fermez cet
          onglet pour revenir à l’atelier.
        </p>
      )}
      {/* Le haut de page du PARCOURS (04/09) : le logo officiel centré — le
          même fichier que Composer.tsx — à la place du mot en toutes lettres.
          La cliente arrive ici depuis le questionnaire : même maison, même
          seuil. */}
      <header className="nu-top">
        {/* Connectée, le haut de page porte un VRAI chemin de retour vers son
            espace — un bouton cerné, à gauche du logo. La ligne de service
            qui tenait ce rôle était « peu visible et pas sexy » (Mathias,
            04/09) : une cliente qui vient du compte doit pouvoir y revenir
            sans chercher, et sans la touche « précédent ». */}
        {compte === 'lie' ? (
          <a className="nu-retour" href={retour.href}>
            <span aria-hidden="true">←</span>
            <span className="nu-retour-mot">{retour.mot}</span>
          </a>
        ) : (
          <span className="nu-top-cale" />
        )}
        <img
          className="nu-top-logo-img"
          src="/images/v2/ui/logo-bellajour.svg"
          alt="Bellajour"
          width={240}
          height={91}
          decoding="async"
        />
        <span className="nu-top-cale" />
      </header>


      {/* Le sommaire du questionnaire, transposé aux cinq jalons du suivi
          (04/09, maquettes validées). Desktop : les noms, le courant souligné
          accent ; mobile : cinq segments + « n / 5 · nom ». Le visuel est
          aria-hidden comme dans Composer.tsx — la phrase pour le lecteur
          d'écran est juste en dessous. */}
      {avancement >= 0 && (
        <>
          <div className="nu-etapes" aria-hidden="true">
            <div className="nu-etapes-noms">
              {JALONS.map((jalon, i) => (
                <span
                  key={jalon}
                  className={`nu-etape ${i < avancement ? 'is-fait' : i === avancement ? 'is-la' : ''}`}
                >
                  {i < avancement && <i className="nu-etape-v">✓ </i>}
                  {String(i + 1).padStart(2, '0')} · {jalon}
                </span>
              ))}
            </div>
            <div className="nu-etapes-mini">
              <span className="nu-segments">
                {JALONS.map((jalon, i) => (
                  <i key={jalon} className={i <= avancement ? 'is-fait' : ''} />
                ))}
              </span>
              <span className="nu-etapes-ou">
                {Math.min(avancement + 1, JALONS.length)} / {JALONS.length} ·{' '}
                {JALONS[Math.min(avancement, JALONS.length - 1)]}
              </span>
            </div>
          </div>
          <p className="sr-only">
            Étape {Math.min(avancement + 1, JALONS.length)} sur {JALONS.length} :{' '}
            {JALONS[Math.min(avancement, JALONS.length - 1)]}
          </p>
        </>
      )}

      <main className="nu-main">
        {/* ── L'ÉTIQUETTE, PUIS LE TITRE (18/09/2026) ─────────────────────
            Le rappel « Maison d'édition du souvenir » est parti : le logo le
            dit déjà, et il prenait la première ligne de chaque page pour ne
            rien apprendre. À sa place, à qui est la balle — le point est
            cuivre quand c'est au client d'agir, gris sinon. */}
        {montrerCamp && MOT_DU_CAMP[camp] && (
          <p className={`nu-camp${camp === 'cliente' ? ' is-vous' : ''}`}>
            <i className="nu-camp-dot" aria-hidden="true" />
            {MOT_DU_CAMP[camp]}
          </p>
        )}
        <h1 className="nu-titre">{titre}</h1>


        {children}

        {/* ── LE LIEN, ET LA CONSIGNE DE LE GARDER ──────────────────────
            Il n'y a pas de compte, pas de mot de passe : ce lien EST son
            espace client (PRD §7.5). Elle le reçoit une fois, dans un mail
            qui peut tomber en Promotions.
            T2-12 : l'URL en toutes lettres ne donnait aucun geste à faire —
            deux boutons le donnent, l'URL n'apparaît plus en clair. */}
        {/* 18/09 : une LIGNE, les deux boutons à côté du texte et plus dans
            le paragraphe (où le texte coulait autour d'eux — le chevauchement
            vu par Mathias sur la page de Merisa). L'invitation à créer un
            compte quitte le haut de page pour ce même pied : le compte est
            une commodité qui s'ajoute au lien, il n'a rien à faire avant le
            titre. Une ligne, jamais un mur, même règle qu'avant. */}
        {(montrerGardeLien || compte === 'invite') && (
          <div className="nu-garde">
            {montrerGardeLien && (
              <div className="nu-garde-l">
                <p>
                  <b>Gardez ce lien.</b> C’est le seul, il suit votre numéro jusqu’à la
                  livraison, sans compte ni mot de passe.
                </p>
                <LienPartage url={`${SITE_URL_PUBLIC}/numero/${token}`} />
              </div>
            )}
            {compte === 'invite' && (
              <p className="nu-garde-compte">
                <a href={`/compte/connexion?suite=${encodeURIComponent(`/numero/${token}`)}`}>
                  Créer un compte
                </a>{' '}
                pour le retrouver sur tous vos appareils.
              </p>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
