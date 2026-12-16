# Étape 1 : la Lecture

> Décisions : D39 (les frontières), **D40** (cette chaîne). Code : `src/lib/mise-en-page/etapes/`. Tests : `scripts/verif-mep-lecture-fiche.ts`.
> **La règle de l'étape : elle DÉCRIT, elle n'écarte rien.** Un champ que personne ne lit n'y entre pas. Un outil n'y entre qu'avec sa preuve.

## La chaîne

Un bouton, « Lire le projet » (éditeur, Étapes, onglet Lecture). Pilote : `[id]/lireLeProjet.ts`.

| # | Étage | Entre | Outil | Sort | Si ça manque |
|---|---|---|---|---|---|
| 1 | Dépôt | le fichier | EXIF au dépôt, Geoapify | date, dimensions, GPS, ville, appareil | « sans date », « inconnu » |
| 2 | Mesures | la vignette | navigateur (`mesuresClient.ts`) | empreinte, couleurs, lumière, carte de chaleur | la photo reste, sans zone calme |
| 3 | Fiches | l'ORIGINAL, réduit à 1 024 px par le serveur | `gpt-6-luna`, une photo = un appel, 20 de front | la fiche (cinq blocs) | une relance, puis « sans fiche », nommée |
| 4 | Reprises | les paires à 30 s au plus, même déposant ; une photo sans date, comparée à toutes par l'image | images comparées (64 × 64), puis l'IA sur les paires douteuses | rafale (3 s au plus), prise proche, la meilleure | paire non reliée |
| 5 | Contrôle | les fiches | calcul | chaque photo a sa fiche, ou son nom est dit | |
| 6 | Projet | le TEXTE des fiches | comptes calculés, puis l'IA raconte | jours, séjours, trajets, récit, manques | les comptes sans le récit |

Puis la lecture est gardée dans le navigateur, et sur le serveur (`mep_lectures`, migration 20261216, appliquée le 16/12/2026) ; entre les deux,
la plus récente gagne (`laPlusRecente`). La lecture suit les photos : les deux effacements
(`retentionLivres.ts`, `retentionAbandons.ts`) la suppriment, et la route n'en rend ni n'en reçoit plus pour un dossier effacé.

Chaque photo est rangée sous son nom de fichier ; deux photos au même nom (deux téléphones) portent en plus leur identifiant (`nomsDeLecture`).

Ne partent jamais à l'IA : une photo écartée par l'atelier, une capture d'écran (elle porte des données personnelles). Le relevé du projet ne
contient aucun nom de fichier, et un document y est une ligne vide. Aucune reconnaissance de personnes (D29).

## La fiche d'une photo, et qui la lit

| Bloc | Champs | Lu ensuite par |
|---|---|---|
| Identité | date, dimensions, GPS, ville, appareil | ordre, pleine page possible, titres |
| Place dans l'histoire | moment, séjour ou trajet, reprise | coupes entre doubles ; une seule photo par reprise (S-027) |
| Ce qu'on voit | description, motif, sujet et son cadre, endroit, personnes, plan, lumière, texte, lieu écrit | notes, recadrage (`garder`), titres, gabarit |
| Qualité | flou et sa cause, défauts, document, données personnelles | S-023, notes (CG-96) |
| Potentiel | intérêt (0 à 10), pleine page, couverture, place pour un titre | sélection, couverture |

Le pont vers le format que le compositeur lit déjà : `photoIADeFiche`. Le RÔLE n'est plus une opinion du modèle : `roleDeFiche` le tire des
faits par une règle écrite. Les écarts sont posés par le Tri seul : `compositeur/ecarts.ts` (D2).

**Pas encore lus par le Tri** (à brancher à l'étape 2) : `zone_titre`, `foule`, `corps_partiel`, `sensible`, la fiche du projet.

## Les couleurs (T-237)

Lues par le calcul, sans IA, sur la même image que la fiche (`etapes/couleurs.ts`), rangées DANS la fiche, donc gardées sur le serveur.

| Sort | Comment |
|---|---|
| Par photo : cinq dominantes au plus, chacune avec sa part | les pixels groupés comme l'œil les sépare (Lab) ; deux teintes trop proches n'en font qu'une ; la couleur rendue est celle d'un VRAI pixel |
| Par photo : deux accents au plus | une tache vive, 0,3 % de la photo au moins, loin des dominantes (gilet rose, fleurs jaunes, coucher de soleil) |
| Par projet : la gamme, famille par famille, avec le nombre de photos | jamais une moyenne entre photos : une vraie couleur de l'album représente sa famille |

Une couleur LUE n'est pas une couleur à POSER. Le compositeur lit encore l'ancienne palette (`Mesure.palette`) : le brancher est le travail de l'Habillage.
Mesuré sur 264 photos : la couleur vive de la photo est gardée 143 fois sur 152 (avant : 121). Écart moyen entre un pixel et sa couleur la plus proche : 6,9
(avant 7,1) : le gain est dans les couleurs vives et les parts, pas dans la précision moyenne. Pas vu : une tache de moins de 0,3 % (le perroquet rouge, 068).

## Le deuxième projet : Australie (164 photos, 16/12/2026 au soir)

Autre téléphone (photos 9:20), trois semaines, aucun GPS, 23 photos sans date, des groupes, 17 animaux. Vérité écrite AVANT toute lecture par l'IA
(`verites/australie.json`) ; 58 photos y admettent deux plans, l'œil ne tranchant pas.

| | Madrid | Australie |
|---|---|---|
| Lecture telle quelle, sans rien changer | 98,5 % | **97,7 %** |
| Après corrections | 98,3 à 98,6 % | 99,0 à 99,2 % |
| Temps, bouton pressé en production | 36 s | 57 s |
| Prix | 0,048 $ | 0,074 $ |

Ce qu'elle a appris, et qui vaut pour tout projet :

- **« Animal » n'existait pas** : 15 erreurs sur le sujet, 0 à 1 depuis.
- **Les photos très hautes** : le cadre du sujet glissait vers le bas (8 têtes coupées sur 22). Des bords gris jusqu'au 3:4 (`bordsPour`) : une sur 22.
  **Jamais sur une photo couchée** : essayé, et c'est pire (10 têtes coupées sur 19, contre 1 à 2 en l'envoyant telle quelle).
- **Les photos sans date** n'étaient jamais comparées : le doublon 143 et 152 est trouvé. Au plus trois questions à l'IA par photo.
- **Sans GPS**, aucun séjour n'est inventé : le tableau des jours montre le lieu écrit sur une photo, s'il y en a un.
- **Une raie d'aquarium** passait pour ratée : le seuil de netteté descend de 50 à 25.
- **Une carte de la route** n'est plus « à écarter » : seul un document à données personnelles l'est.

## Les preuves (banc du 16/12/2026, Madrid, 100 photos)

Vérité établie à l'œil (deux lectures indépendantes), puis corrigée sur l'ORIGINAL à chaque désaccord avec l'IA. Elle vit hors git
(`design-explorations/corpus-moteur/verites/`). Quand l'œil ne tranche pas, plusieurs réponses sont admises : c'est écrit photo par photo.

| Outil | Avant | Maintenant |
|---|---|---|
| Flou | 5 photos marquées, toutes nettes à l'œil ; la seule vraie floue, manquée | la vraie floue trouvée ; 30 photos floutées exprès sur 30 signalées |
| Personnes | un visage trouvé sur 1 photo | gens visibles ou non : 100 % des réponses admises |
| Les 10 champs vérifiés | | 98,5 à 98,6 % au mot près (2 passages, consigne du 16/12 au soir) |
| dont le plan (large, moyen, serré) | 71 % au mot près | 88 à 89 % au mot près ; jamais « large » pris pour « serré » |
| Reprises | 6 piles, dont 2 de scènes sans rapport | 57 ou 58 paires justes sur 58, aucune fausse |
| Séjours | 3, dont 2 d'une photo prise d'avion | 1 séjour, 1 trajet (741 km/h) |
| Copies d'un même fichier | | 98 à 99 sur 100 ; 49 sur 100 si la copie est rognée |
| Cadre du sujet | | vu sur 100 photos : 97 justes, 3 discutables |
| Prix d'une lecture | 0,27 $ (un tiers des photos en grand) | 0,046 $ (toutes en grand) |

**Une note corrigée.** Les 99,4 à 99,9 % annoncés d'abord comptaient juste un plan voisin (« large » pour « moyen »). Au mot près, le plan n'était
bon que sur 71 à 72 photos sur 100 : la consigne ne définissait pas « moyen ». Elle le fait depuis, et une règle (`planDe`) interdit « large » à un plat, un
objet, une œuvre ou un document. Ce qui reste : surtout des intérieurs de palais et d'église, entre « moyen » et « large ».

**En production** (16/12, le vrai bouton, Madrid) : 31 s, 0,045 $, 99 fiches sur 99 envoyées. Les mesures du poste étaient déjà faites : leur temps n'est pas relevé.

**Modèles comparés** (les 30 photos les plus difficiles, justesse et prix par photo) : `gpt-6-luna` 98,3 %, 0,00034 $ ; `gpt-5.6-luna` 97,3 %,
0,00074 $ ; `gpt-5.4-mini` 98,0 %, 0,0027 $ ; `gpt-5.1` (l'ancien) 98,3 %, 0,0050 $. **Taille :** 512 px perd les gens lointains et les petits
textes (98,7 %) ; 1 024 px est gardé. **Temps :** 8 appels de front 33 s, 20 de front 15 s.

**Essayé et rejeté.** L'empreinte (dHash, pHash) pour les reprises : la même table à 2 s d'écart a 24 bits de différence, autant que deux photos
sans rapport. La netteté mesurée seule : elle voit une mise au point ratée (sous 24 contre 80 au moins), pas un bougé. Demander « est-ce la même
scène ? » : l'IA répond « le même lieu » (41 %) ; la bonne question est « est-ce la même photo prise deux fois ? ».

## Ce qui n'est PAS prouvé

- **Les comparaisons de modèles et de tailles** datent de la première consigne, avec la note tolérante sur le plan.
- **Deux projets de voyage.** Pas encore vus : un mariage, une fête de nuit, des enfants, plusieurs déposants, de vraies photos bougées.
- Les corrections ont été réglées sur ces deux projets : le chiffre honnête pour un projet jamais vu est celui du premier passage, 97,7 %.
- L'IA invente encore parfois : une branche prise pour un lézard (photo 111, un passage sur trois).
- L'intérêt, la pleine page et la couverture sont des avis : personne ne les a notés. Ils se jugeront au Tri.
- **La composition réagit à ces petits écarts** : Madrid recomposé sur huit lectures (m1, m2, p20, s1 à s4, 16/12) donne 1 à 3 fautes et 15 à 38 signaux, avec
  l'ancienne consigne comme avec la nouvelle. À traiter à la Mise en page (étape 6), pas ici.
- Deux passages ne rendent pas exactement la même chose : 0 à 6 réponses sur 1 000 changent.

## Changer quelque chose ici

Une consigne, un modèle ou un seuil ne change qu'après avoir rejoué le banc (justesse avant / après), puis `npm run golden`.
