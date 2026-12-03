# Panneau « Réglages » du gabarit (archivé le 01/12/2026)

`ReglagesGabarit.tsx` et `reglages.css` (les règles `.ed-rg-*`) : l'ancien panneau sous la planche, qui portait le miroir, le fond gauche et
droite, et pour chaque zone de texte présent / vertical / plan / taille / décalage, plus « Revenir à l'origine ».

Retour de Mathias le 01/12 : le bandeau du bas était trop grand, le fond doit se régler sur les côtés de la page, le texte sur place, un seul
Miroir. Les réglages vivent maintenant à l'endroit de ce qu'ils règlent :

- le fond : `FondBord.tsx` (commande au bord extérieur de la page) ;
- le texte : `BarreTexte.tsx` (barre flottante près du texte sélectionné) ;
- le miroir : la pastille M de la planche (geste `miroir`) ;
- « Revenir à l'origine » : dans la ligne des filtres de `GabaritsBibliotheque.tsx`.

Les gestes sont les mêmes (`reglerGabarit`, annulable). Retour : `git mv` inverse, rendre `<ReglagesGabaritPanneau>` dans `Corps`.
