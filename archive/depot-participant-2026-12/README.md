# Page de dépôt du participant : ce qui est parti le 09/12/2026

Retours de Mathias après l'essai de l'édition « SIMULATION 60 » (lien « Soirée de gala ») :

- **La ligne d'identité** « Vous envoyez en tant que Mathias » + « Ce n'est pas vous ? », sous le titre de
  l'album : trop présente. Elle vit maintenant dans le menu « ··· » de l'en-tête (`Album.tsx`, `.ec-dp-al-menu`).
- **Cocher pour supprimer** (« Supprimer des photos », les ronds sur la grille, la barre « Supprimer les N photos ») :
  on supprime désormais depuis la photo ouverte en grand, comme sur l'iPhone (`Regard.tsx`).
- **« Récupérables 30 jours »** dans la feuille et dans l'annonce : Mathias juge la corbeille inutile côté participant.
  La suppression reste une mise à la corbeille côté serveur (`/api/collectif/depot/supprimer`), que l'atelier
  garde (`PanneauCorbeille`, 30 jours) : seule la promesse affichée au participant est partie.

`Album-avant.tsx.txt` : le composant tel qu'il était (extension `.txt` : hors build, jamais importé).
`identite-et-cocher.css` : les règles retirées de `depot.css` (`.ec-dp-al-qui`, `.ec-dp-moi`, `.ec-dp-al-mes`,
`.ec-dp-t-coche`, `.ec-dp-t--cochee`).
