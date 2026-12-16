---
id: T-237
titre: Les couleurs, de la Lecture jusqu'aux titres, fonds et motifs
etat: nouveau
domaine: atelier
gravite: moyen
autonomie: avis-requis
ouvert: 2026-12-16
---
## D'où ça vient
Mathias, 16/12 : « Tout ce que tu as à retenir aujourd'hui, c'est la lecture des couleurs. » Le reste est noté pour l'étape Habillage : rien à décider ni à coder ici.

## Ce que la Lecture lit (vérifié dans le code, 16/12)
- Par photo : 5 teintes, de la plus à la moins présente (`paletteDePixels`, `editeur/mesures.ts`), mesurées dans le navigateur, sans IA.
- Pour le magazine : 6 teintes tirées des deux premières de chaque photo (`paletteDuMagazine`).
- La part de chaque teinte est calculée puis perdue : seul l'ordre reste. Aucune justesse mesurée au banc.
- Ces mesures restent dans le navigateur (T-225).

## À trancher plus tard, par Mathias
1. Une gamme pour tout le magazine, des couleurs page par page, ou les deux selon le type de projet, de page ou de gabarit ?
2. Faut-il de la couleur dans ce projet, ou rester blanc ? Quelle question poser au client ?
3. Comment placer titres, fonds et motifs en lien avec la page ?

## Le principe à garder
Une couleur LUE dans une photo n'est pas une couleur à POSER. Elle sert de point de départ pour choisir un fond, une typo ou un motif qui va avec.
Exemple de Mathias : des photos plutôt rouges, un fond d'une autre couleur qui s'accorde, le rouge rappelé dans le titre ; ou l'inverse ; ou fond blanc et titre en couleur.
Déjà là, à reprendre : les accords et styles de couleurs (C09, C13, C15, C17, C25 dans `docs/moteur/INDEX.md`).
