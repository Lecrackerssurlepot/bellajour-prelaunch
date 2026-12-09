# useHauteurColonne (09/12/2026, archivé le jour même)

Mesurait au défilement la hauteur de la colonne de filtres de la page Photos, quand elle était collante
dans une zone qui défilait. Le panneau a retrouvé une rangée bornée (`grid-template-rows: minmax(0, 1fr)`) :
la colonne a la hauteur du panneau, la grille défile dans sa zone, plus rien à mesurer. Écrire une hauteur
à chaque image du défilement rendait le défilement saccadé (retour de Mathias).
