# Barre de filtres au-dessus de la grille (ordinateur), remplacée le 09/12/2026

`Listes.tsx` d'avant : une barre « Toutes · Favoris · Par lien » et deux boutons déroulants (« Lien », « Personnes ») au-dessus de la grille.
Retour de Mathias après un test à 60 participants et 1 262 photos : la barre se coupait, « Par lien » et « Personnes » se cachaient.
Remplacée par une colonne étroite à gauche (liste verticale : Toutes les photos, Liens, Personnes, taille des photos) ; « Favoris » vit à droite du titre.
Les règles CSS de la barre (`.ec-ph-barre`, `.ec-ph-seg` en barre, `.ec-ph-deroule`, `.ec-ph-volet`) sont restées dans `simple.css` ; elles ne sont plus rendues.
