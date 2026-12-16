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
| 4 | Reprises | les paires à 30 s au plus, même déposant | images comparées (64 × 64), puis l'IA sur les paires douteuses | rafale (3 s au plus), prise proche, la meilleure | paire non reliée |
| 5 | Contrôle | les fiches | calcul | chaque photo a sa fiche, ou son nom est dit | |
| 6 | Projet | le TEXTE des fiches | comptes calculés, puis l'IA raconte | jours, séjours, trajets, récit, manques | les comptes sans le récit |

Puis la lecture est gardée dans le navigateur, et sur le serveur si `mep_lectures` existe (migration 20261216, **pas appliquée**).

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

## Les preuves (banc du 16/12/2026, Madrid, 100 photos)

Vérité établie à l'œil (deux lectures indépendantes), puis corrigée sur l'ORIGINAL à chaque désaccord avec l'IA. Elle vit hors git
(`design-explorations/corpus-moteur/verites/`). Quand l'œil ne tranche pas, plusieurs réponses sont admises : c'est écrit photo par photo.

| Outil | Avant | Maintenant |
|---|---|---|
| Flou | 5 photos marquées, toutes nettes à l'œil ; la seule vraie floue, manquée | la vraie floue trouvée ; 30 photos floutées exprès sur 30 signalées |
| Personnes | un visage trouvé sur 1 photo | gens visibles ou non : 100 % des réponses admises |
| Les 10 champs vérifiés | | 99,4 à 99,9 % selon le passage (5 passages) |
| Reprises | 6 piles, dont 2 de scènes sans rapport | 57 ou 58 paires justes sur 58, aucune fausse |
| Séjours | 3, dont 2 d'une photo prise d'avion | 1 séjour, 1 trajet (741 km/h) |
| Copies d'un même fichier | | 98 à 99 sur 100 ; 49 sur 100 si la copie est rognée |
| Cadre du sujet | | vu sur 100 photos : 97 justes, 3 discutables |
| Prix d'une lecture | 0,27 $ (un tiers des photos en grand) | 0,046 $ (toutes en grand) |

**Modèles comparés** (les 30 photos les plus difficiles, justesse et prix par photo) : `gpt-6-luna` 98,3 %, 0,00034 $ ; `gpt-5.6-luna` 97,3 %,
0,00074 $ ; `gpt-5.4-mini` 98,0 %, 0,0027 $ ; `gpt-5.1` (l'ancien) 98,3 %, 0,0050 $. **Taille :** 512 px perd les gens lointains et les petits
textes (98,7 %) ; 1 024 px est gardé. **Temps :** 8 appels de front 33 s, 20 de front 15 s.

**Essayé et rejeté.** L'empreinte (dHash, pHash) pour les reprises : la même table à 2 s d'écart a 24 bits de différence, autant que deux photos
sans rapport. La netteté mesurée seule : elle voit une mise au point ratée (sous 24 contre 80 au moins), pas un bougé. Demander « est-ce la même
scène ? » : l'IA répond « le même lieu » (41 %) ; la bonne question est « est-ce la même photo prise deux fois ? ».

## Ce qui n'est PAS prouvé

- **Un seul projet.** Sont calés sur Madrid, à confirmer sur un deuxième : ressemblance 0,92 et 0,5, netteté 50, sujet compact 60 %, séjour 30 km.
- Aucune vraie photo bougée, aucun groupe qui pose, aucun enfant, aucune plage dans ce lot.
- L'intérêt, la pleine page et la couverture sont des avis : personne ne les a notés. Ils se jugeront au Tri.
- Deux passages ne rendent pas exactement la même chose : 0 à 6 réponses sur 1 000 changent.

## Changer quelque chose ici

Une consigne, un modèle ou un seuil ne change qu'après avoir rejoué le banc (justesse avant / après), puis `npm run golden`.
