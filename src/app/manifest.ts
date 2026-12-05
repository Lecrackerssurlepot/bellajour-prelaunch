import type { MetadataRoute } from 'next'

/* Le manifeste (02/12, audit SEO) : nom et icônes quand on ajoute le site à l'écran d'accueil
   d'un téléphone Android. Les icônes 192 et 512 existaient déjà dans public/, sans être déclarées. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Bellajour',
    short_name: 'Bellajour',
    description: 'Vos photos deviennent un vrai magazine, composé par l’atelier.',
    start_url: '/',
    display: 'browser',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    lang: 'fr',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
