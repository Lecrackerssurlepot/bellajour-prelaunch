# La liste des dossiers de « Mes photos », au téléphone (retirée le 10/12/2026)

Dans `src/app/edition/[token]/photos/Collecte.tsx`, quand le responsable ouvrait « Mes photos » au téléphone
(Photos › Par lien › Mes photos), une liste « Tous vos dossiers » puis une ligne par dossier d'envoi s'affichait
au-dessus des photos.

Retour de Mathias (10/12) : « il faut absolument pas que ça soit comme ça, ça rajoute de la place, on se croirait
sur un truc desktop moche ». Les photos de « Mes photos » s'affichent maintenant directement, toutes ensemble.
Un dossier précis reste ouvrable depuis le tableau de bord (`?dossier=resp:…`, vue compacte).

`bloc-Collecte.tsx.txt` est le JSX tel qu'il était, à remettre au même endroit (avant « Par lien ») si besoin.
