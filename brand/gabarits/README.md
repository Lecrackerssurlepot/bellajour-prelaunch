# Les gabarits hors site : réseaux sociaux et brochure

01/12/2026. Le code graphique de Bellajour pour tout ce qui sort du site. Les règles sont dans
`brand/charte/N-declinaisons.md` ; ici, les gabarits prêts à remplir.
Louis peut les reprendre dans son outil : ces fichiers disent ce qui est la marque, pas la seule
façon de la mettre en page.

## Ce qu'il y a

| Fichier | Ce que c'est |
|---|---|
| `reseaux.html` | Quatre planches : post photo (1080 × 1350), post phrase (1080 × 1350), post magazine 3D (1080 × 1080), story (1080 × 1920) |
| `brochure.html` | La brochure A4 : couverture, page intérieure, dernière page |
| `commun.css` | Le socle : il lit les valeurs de la charte (`brand/build/tokens.css`), aucune couleur en dur |
| `exports/` | Les PNG et le PDF fabriqués (le résultat, à envoyer) |

## Fabriquer les images

Depuis la racine du dépôt :

```bash
node brand/scripts/gabarits.mjs
```

Une vingtaine de secondes. Pour voir les zones de sécurité d'Instagram, ouvrir `reseaux.html` dans
Chrome avec `?guides` à la fin de l'adresse.

## Changer un gabarit

- **La photo** : l'attribut `src` de l'image. Uniquement des visuels de `brand/assets/visuels/`
  marqués utilisables (voir son README), ou un rendu du magazine 3D.
- **Le magazine en 3D** : `node brand/assets/3d/magazine/exporter.mjs <couverture>` ; les PNG
  arrivent dans `brand/assets/3d/magazine/exports/<nom>/`.
- **Les textes** : directement dans le HTML. Courts : 2 à 6 mots pour un titre.
- **Une couleur, une police** : jamais ici. Dans `brand/tokens.json`, puis
  `node brand/scripts/build-tokens.mjs` : le site, les mails et ces gabarits changent ensemble.

## Le code graphique, en dix règles

1. Fond papier blanc, encre `#111`. Aucune autre couleur que celles des photos.
2. Une vraie photo, toujours. Jamais d'illustration, jamais d'image générée pour une couverture.
3. Pas une photo d'un magazine d'une autre marque, d'une affiche ou d'une BD, même en décor.
4. Pas de photo de client sans son accord écrit.
5. Titre en Fraunces, texte et étiquettes en Inter Tight, phrase seule en Interlope (la signature).
6. Sur une photo, toujours le voile de lecture (dégradé noir en bas) : le texte se lit, quoi qu'il y ait derrière.
7. Le logo petit, dans un coin. Noir sur papier, blanc sur photo ou sur nuit (le pack : `brand/assets/logo/pack/`).
8. Marges : 60 px sur les réseaux ; story : rien dans les 250 px du haut ni les 340 px du bas.
9. Brochure : A4, RVB, marges 15 mm, logo en haut à gauche, numéro de page en étiquette.
10. Pas de tiret long en guise de ponctuation, masculin générique, aucun chiffre ni prix sans source.

## Prompts pour Claude

À coller dans une session Claude Code ouverte sur ce dépôt.

**Un nouveau post**
> Lis `brand/gabarits/README.md` et `brand/charte/N-declinaisons.md`. Ajoute à `reseaux.html` une
> planche post portrait 1080 × 1350 avec la photo `brand/assets/visuels/<fichier>` et le titre
> « <titre> ». Respecte les dix règles, fabrique les exports, montre-moi le PNG.

**Une série pour un numéro**
> À partir de la couverture `<fichier>`, sors le magazine en 3D sous trois angles, puis fais trois
> posts (carré, portrait, story) dans `reseaux.html` avec ces rendus. Titre : « <titre> ». Montre-moi
> les trois PNG côte à côte.

**Une page de brochure**
> Dans `brand/gabarits/brochure.html`, ajoute une page intérieure sur le modèle de la page 02, titre
> « <titre> », deux colonnes « <étiquette> : <texte> », photo `<fichier>`. Refais le PDF.

**Une nouvelle police (si Louis en ajoute une)**
> Lis la fiche `brand/charte/D-typographie.md`. Vérifie la licence de `<police>` pour un usage web.
> Si elle le permet, fais-en le rôle `<titre | texte | signature>` et montre la page `/brand` avant
> et après.

## Pour Louis, dans son propre outil (Canva, Affinity, Figma)

Les valeurs à reprendre : `brand/tokens.json` (ou la page `/brand` du site, connexion admin).
Les polices : Fraunces, Inter Tight, Instrument Serif (Google Fonts, libres) et Interlope
(`src/app/polices/`, licence OFL). Le logo : `brand/assets/logo/pack/`.
