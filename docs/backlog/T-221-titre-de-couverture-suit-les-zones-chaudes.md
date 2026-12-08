---
id: T-221
titre: Sur la couverture, le titre cache un sujet de la photo (la statue de Madère) ou quitte la photo, au lieu de se déplacer pour l'éviter
etat: nouveau
domaine: atelier
gravite: serieux
autonomie: libre
ouvert: 2026-12-07
---
## Ce que Mathias a dit
« Parce que là, tu me parles d'allumer la règle de la statue dans l'éditeur, mais ça sera des règles de manière générale, c'est au niveau des zones chaudes, quoi. Je veux dire, cacher la statue, non, c'est pas possible. Tu vois, par exemple, si la statue était tout petit peu décalée à droite, ça veut dire que Madère, peut-être, il aurait fallu le mettre à gauche. Ou alors, tu vois, ça doit se préparer mathématiquement pour s'adapter à chaque projet. »

« Ou alors par exemple par rapport à, je sais pas, la photo, mettre le titre, ou tu vois le second titre, par exemple le 2026, la date, le mettre en dessous du titre ou alors en toute la photo. Ça c'est des dispositions à voir si mathématiquement, via l'algorithme mis en place, il est capable de faire ces modifications-là. »

## Ce que j'ai vérifié

## Ce que je propose
Point de départ : CG-144 (PR #439, clé `titreHorsDuDetail` éteinte) sait VOIR la zone chaude sous le titre (la carte de chaleur 16 × 16), mais quand elle bloque, le titre n'a que trois issues : l'autre bande, le papier (la photo devient un tirage), ou une autre disposition. Il ne se déplace jamais sur la photo.

Avant tout repli, chercher sur la photo la place du titre qui évite toutes les zones chaudes (visages, boîtes « à garder », cases qui se détachent) :
- alignement à gauche, au centre ou à droite (sujet à droite → titre à gauche) ;
- plus haut ou plus bas dans la bande calme ;
- corps réduit jusqu'au minimum lisible (`COUV_TITRE_CORPS_MIN`) ;
- l'année sous le titre, ou posée ailleurs sur la photo.

Choisir entre les places par un coût mesuré (zone chaude couverte, contraste, écart au centre, corps perdu), dit dans le pourquoi de la couverture. Garder la pleine page tant qu'une place tient. Rejouer Madère (statue) et la Martinique au banc, avant/après, derrière une clé, planche à Mathias avant d'allumer.

## Ce qui a été fait
