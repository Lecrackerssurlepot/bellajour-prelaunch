import type { Metadata } from 'next'
import { isValidRefCode } from '@/lib/validation'
import { LOCALES, type Locale, type LegalDoc, type LocalizedDoc } from './types'
import { imagesOpenGraph, imagesTwitter } from '@/content/partage'

const SITE = 'https://www.bellajour.fr'

/* Helpers SERVEUR pour les pages légales. searchParams (Next 16) fournit lang ET
   ref → on construit les liens (retour, sélecteur de langue) côté serveur, en
   préservant les deux. isValidRefCode est une pure regex isomorphe → utilisable
   au SSR sans toucher à window. */

type RawParams = { [key: string]: string | string[] | undefined }

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v
}

/* Langue demandée (?lang=fr|en|pt), défaut 'fr'. */
export function pickLang(params: RawParams): Locale {
  const raw = (first(params.lang) || '').toLowerCase()
  return (LOCALES as string[]).includes(raw) ? (raw as Locale) : 'fr'
}

/* Code parrain (?ref) validé, ou null. */
export function pickRef(params: RawParams): string | null {
  const raw = (first(params.ref) || '').trim()
  return raw && isValidRefCode(raw) ? raw : null
}

/* Langue effectivement servie : la demandée si elle existe pour ce doc, sinon fr. */
export function resolveDoc(doc: LocalizedDoc, lang: Locale): { doc: LegalDoc; lang: Locale } {
  const available = doc[lang]
  return available ? { doc: available, lang } : { doc: doc.fr, lang: 'fr' }
}

/* T-083 — chaque langue a son ADRESSE, plus un paramètre de requête.
   Le français vit sur `/cgv` (racine, canonical du site) ; l'anglais et le
   portugais sur `/en/cgv` et `/pt/cgv`. Un moteur voit alors trois pages
   distinctes au lieu d'une seule à trois `?lang=` — et la version portugaise,
   qui fait foi en cas de litige, devient enfin indexable. */
export function legalPath(slug: string, lang: Locale): string {
  return lang === 'fr' ? `/${slug}` : `/${lang}/${slug}`
}

/* Lien vers une route légale, chemin par langue, `ref` préservé s'il existe. */
export function legalHref(slug: string, lang?: Locale | null, ref?: string | null): string {
  const path = legalPath(slug, lang ?? 'fr')
  return ref ? `${path}?ref=${encodeURIComponent(ref)}` : path
}

/* Les alternates d'une page légale : le canonical pointe sur ELLE-MÊME (la
   langue servie), et `languages` déclare les trois versions les unes aux autres
   (hreflang), avec `x-default` sur le français. On ne liste QUE les langues qui
   existent pour ce document — un hreflang vers une page absente est une erreur
   que Search Console signale. */
export function legalLanguages(slug: string, doc: LocalizedDoc): Record<string, string> {
  const languages: Record<string, string> = {}
  for (const loc of LOCALES) {
    if (doc[loc]) languages[loc] = SITE + legalPath(slug, loc)
  }
  languages['x-default'] = SITE + legalPath(slug, 'fr')
  return languages
}

export function legalAlternates(slug: string, servedLang: Locale, doc: LocalizedDoc): Metadata['alternates'] {
  return { canonical: SITE + legalPath(slug, servedLang), languages: legalLanguages(slug, doc) }
}

/* Métadonnées d'une route légale par langue (EN/PT). Le titre vient du contenu
   déjà traduit (jamais réécrit ici, T-083 ne touche aucun texte légal) ; les
   alternates rattachent la page à sa famille. */
export function legalRouteMetadata(slug: string, lang: Locale, doc: LocalizedDoc): Metadata {
  const d = doc[lang] ?? doc.fr
  return {
    title: `${d.title} · Bellajour`,
    alternates: legalAlternates(slug, lang, doc),
    openGraph: legalOpenGraph(slug, lang, d.title),
    ...legalPartage(lang, d.title),
  }
}

/* La description et la carte de partage d'une page légale (02/12, audit SEO). Sans elles, une page
   anglaise ou portugaise héritait de la description FRANÇAISE de l'accueil (« Vous envoyez vos
   photos… ») et de son titre Twitter. Une phrase par langue, qui nomme la page ; aucun texte
   légal n'est réécrit. */
const DESCRIPTION_LEGALE: Record<Locale, (titre: string) => string> = {
  fr: (t) => `${t} de Bellajour, le magazine photo imprimé composé par l’atelier.`,
  en: (t) => `${t} of Bellajour, the printed photo magazine composed by our atelier.`,
  pt: (t) => `${t} da Bellajour, a revista fotográfica impressa composta pelo atelier.`,
}
export function legalPartage(lang: Locale, titre: string): Pick<Metadata, 'description' | 'twitter'> {
  const description = DESCRIPTION_LEGALE[lang](titre)
  return {
    description,
    twitter: { card: 'summary_large_image', title: `${titre} · Bellajour`, description, images: imagesTwitter },
  }
}

/* ⚠️ NEXT N'HÉRITE PAS CHAMP PAR CHAMP DANS `openGraph` (piège D6).
   Une page qui n'en déclare pas hérite le bloc ENTIER du layout racine —
   titre, description ET url de la HOMEPAGE. Résultat, avant le 07/09 :
   partager `/pt/cgv` sur WhatsApp affichait « Bellajour, chaque moment
   mérite son numéro » avec l'adresse de l'accueil, alors que l'onglet du
   navigateur, lui, disait bien « Conditions générales de vente ».
   Le titre et l'adresse suffisent à corriger le mensonge ; la description
   du layout reste juste (elle décrit la maison, pas la page), et on ne
   réécrit AUCUN texte légal ici — T-083 s'en tenait déjà à cette règle. */
export function legalOpenGraph(slug: string, lang: Locale, titre: string): Metadata['openGraph'] {
  return {
    type: 'website',
    url: SITE + legalPath(slug, lang),
    title: `${titre} · Bellajour`,
    description: DESCRIPTION_LEGALE[lang](titre),
    images: imagesOpenGraph,
    locale: lang === 'fr' ? 'fr_FR' : lang === 'pt' ? 'pt_PT' : 'en_GB',
  }
}

/* Lien « retour » : l'accueil, toujours.
   ⚠️ Pointait vers `/preventes?ref=…` (T-070). Cette page est retiree de la
   ligne depuis le 28/08 : le bouton « Retour » des quatre pages legales menait
   donc a une redirection, et la fondatrice atterrissait sur l'accueil avec son
   code evapore — c'etait le dernier lien interne du site vers une redirection.
   On ne le remplace PAS par `/inviter?ref=` : cette page appartient a la
   MARRAINE (« Prenom, partagez votre code avec vos proches »), pas a la
   personne qui a recu son lien. L'y envoyer lui montrerait le code de
   quelqu'un d'autre comme si c'etait le sien.
   Aujourd'hui aucune page n'accueille une filleule : voir T-002, qui attend
   une decision produit. En attendant, l'accueil est la reponse honnete.
   Depuis le 07/09 (lot 1), ce lien n'est plus que le REPLI : RetourLien.tsx
   le rend tel quel, puis le remplace par un vrai retour d'historique quand
   la page precedente appartient au site. */
export function backHref(): string {
  return '/'
}
