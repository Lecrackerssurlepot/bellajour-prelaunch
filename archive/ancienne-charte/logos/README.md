# Anciens logos (archivés le 30/11/2026)

Sortis de `public/` : plus aucune page, aucun script du site ni aucun modèle Brevo ne les lit
(vérifié le 30/11 par recherche dans le code et dans les 200 modèles Brevo).

| Fichier ici | Ancien chemin servi |
|---|---|
| `ui-logo.webp` | `/images/ui/logo.webp` (logo raster d'avant le vectoriel) |
| `ui-signature-blanche.webp` | `/images/ui/signature-blanche.webp` |
| `collectif-logo-cuivre.webp` | `/images/collectif/logo-cuivre.webp` (ancienne charte cuivre) |
| `v2-logo-bellajour-240.webp` | `/images/v2/ui/logo-bellajour-240.webp` |

Le logo de référence est `brand/assets/logo/bellajour.svg`, et le pack à donner `brand/assets/logo/pack/`.

**Restés en place volontairement**
- `public/logo-mail-*.png` : lus par les mails déjà envoyés et par les modèles Brevo (cuivre, blanc, logo-mail).
- `public/images/collectif/logo-blanc.webp` et `logo-bleu.webp` : l'Édition collective les affiche (`src/lib/collectif/affichage.ts`).
- `public/images/v2/ui/logo-bellajour-640.webp` : montré comme « ancien » sur `/brand`.

`scripts/images-v2.mjs` et `scripts/optimize-images-night.mjs` (scripts ponctuels déjà joués) citent encore
`logo.webp` et `signature-blanche.webp` comme sources : pour les rejouer, reprendre les fichiers ici.
