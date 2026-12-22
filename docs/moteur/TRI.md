# Étape 2 : le Tri

> Fiche d'étape sur [`MODELE-ETAPE.md`](MODELE-ETAPE.md) (D41). **État au 21/12/2026 : réflexion finie (temps 1), rien de planifié ni de codé.**
> **22/12 : la Lecture est validée (D40 tranchée).** Le Tri lira la fiche de la Lecture (`FichePhoto`, `GroupeReprise`, `ficheProjet`)
> directement : le pont d'aujourd'hui (`photoIADeFiche`, format v7) laisse de côté le flou léger, le fond flou, le nombre de personnes,
> les « même scène » et le résumé, et s'appuie sur la note d'intérêt, qui change d'une lecture à l'autre.
> Cette fiche dit deux choses, toujours séparées : ce que le code fait AUJOURD'HUI (avec sa source), et ce que le Tri DOIT devenir
> (paroles de Mathias du 21/12, ou propositions de Claude marquées « non confirmé »). Où on en est : Notion, page « Étape 2 : le Tri ».

## But

**Le portier.** Il dit, pour chaque photo, si elle entre dans le choix, attend en réserve ou reste dehors, et pourquoi. Dans un groupe de
photos refaites, il dit laquelle passe devant.

Ce qu'il ne fait pas (Mathias, 21/12) : il ne supprime rien ; il ne choisit pas les photos du magazine (l'étape d'après pioche) ; il ne
dit jamais combien on en garde ; il ne connaît ni le nombre de pages ni la densité ; il ne note pas la beauté ; il n'appelle aucune IA ;
il ne fait pas les familles de photos du même sujet ; il ne décrit rien (la Lecture) ; il ne décide ni l'ordre ni la page (D38).

## Ce qu'il reçoit

| Quoi | D'où | Obligatoire ? |
|---|---|---|
| La fiche de chaque photo : flou (net, léger, fort), sa cause, fond flou, document, sensible, yeux fermés, expression, personnes, visages | la Lecture (`etapes/fichePhoto.ts`) | non : absent = non mesuré, jamais zéro (`fond_flou`, `nb_personnes`, `visages_visibles` manquent d'une fiche d'avant le 21/12) |
| Les photos refaites (reprises, avec leur meilleure) et les « même scène » | la Lecture (`etapes/reprises.ts`) | non |
| Les doublons : la même image, même réenregistrée, entre toutes les photos du projet, quelle que soit la personne qui l'a déposée (empreinte à 8 bits au plus, R75) | l'empreinte mesurée dans le navigateur (`editeur/mesures.ts:240-247`) | non |
| Les dimensions de la photo | le dépôt | oui |
| Les marques de l'atelier : écartée, gardée, coup de cœur | l'éditeur | non |
| Le résumé du projet et ses parts | la Lecture (`etapes/ficheProjet.ts`, `parts`, PR #491) | non ; **pas lu aujourd'hui** |

## Ce qu'il rend

Aujourd'hui (contrat écrit, `moteurs/contrats.ts:84-97`, `TriPhoto`) : statut (posable, réserve, écartée), raison, règle, cinq notes,
taille possible et méritée, rôles candidats, protections, série.

Voulu (21/12) : le tas et sa raison en mots ; le rang dans son groupe de photos refaites ; ce que la photo supporte (assez grande pour
une pleine page, sans défaut). **Plus de note en chiffres.** Le contrat est à réécrire au plan.

| Quoi | À qui | Qui s'en sert vraiment (fichier) |
|---|---|---|
| Écartée ou non, raison, règle | la composition | `compositeur/selection.ts:158`, `selectionV2.ts:66-78` |
| En réserve, raison | la composition, l'écran Analyse | `compositeur/index.ts:847-851` |
| Cinq notes et leurs crans | le découpage, l'ordre de sortie, la belle photo | `selectionV2.ts:162-180`, `densite.ts:92-99` |

## Ses décisions

### Ce que le code fait aujourd'hui

| La question tranchée | Comment (règle, mesure, IA) | Code |
|---|---|---|
| Un signal de la Lecture devient-il un écart ? | dans l'ordre : atelier, doublon, floue (flou « fort » de la fiche), rafale | `compositeur/ecarts.ts:10-15` ; `editeur/etat.ts:85-110` |
| Écartée ? | cinq causes fermées : atelier ; doublon exact ; floue sans visage ni zone ; inimprimable (moins de 100 ppp en vignette de 40 mm) ; document que la lecture juge à écarter | `selectionV2.ts:66-78` |
| La rafale de la Lecture ? | **son écart est annulé**, puis rejugé sur l'empreinte : 8 bits au plus, à 2 minutes au plus, la meilleure reste | `selectionV2.ts:74`, `:100-138` |
| Cinq notes | technique, histoire, image, gens, unicité ; crans par quarts du lot | `compositeur/notes.ts:179-196` |
| En réserve ? | sortie par l'atelier ; note sous 0,35 ; floue avec un sujet ; technique faible et rien d'autre de bon ; « l'IA la juge faible » | `selectionV2.ts:88-98` |
| Protégée ? | gardée, coup de cœur, seule trace de son moment, dixième le plus fort en note « image » | `selectionV2.ts:164-180` |
| « Pas de place » | décidé PENDANT la mise en page, qui repêche aussi des photos de la réserve | `trame.ts:1222`, `:1239`, `:1340` ; `index.ts:284`, `:367` |

### Ce qu'il doit devenir (Mathias, 21/12/2026)

| La question | La réponse | Source |
|---|---|---|
| Lecture et Tri réunis ? | non, séparés : des faits d'un côté, des décisions de l'autre ; ils s'enchaînent sans rien demander | Mathias, 21/12 |
| Combien de tas ? | trois : gardée, en réserve, écartée, chacun avec sa raison | Mathias, 21/12 |
| Écartée ? | rare : doublon pur, inimprimable, capture ou document, geste de l'atelier | Mathias, 21/12 |
| Floue ? | en réserve, jamais écartée ; un fond flou sous un sujet net n'est pas un flou | Mathias, 21/12 |
| Doublon ? | une seule, la meilleure ; envoyée par deux personnes : le fichier le plus grand | Mathias, 21/12 |
| Rafale ? | toujours sur la même page ou la même double ; en garder plusieurs est un choix de mise en page | Mathias, 21/12 |
| Presque identiques ? | « ça dépend à quel point » : jugé après le Tri, avec l'IA | Mathias, 21/12 |
| Le rang dans un groupe ? | il dit qui passe devant, jamais combien ; il ne met jamais une photo en réserve (des yeux fermés peuvent faire une très bonne photo) | Mathias, 21/12 |
| Trop de photos pour les pages ? | pas le Tri : il rend le même résultat pour 24 ou 60 pages | Mathias, 21/12 |
| Une note ? | non : des faits et un rang | proposé par Claude, accepté le 21/12 |
| De l'IA ? | non, elle commence après le Tri | Mathias, 21/12 (en finissant la Lecture il en voulait une : à reconfirmer) |
| Une photo manque à la mise en page ? | l'étape d'après pioche en réserve, dans l'ordre du Tri | Mathias, 21/12 |

**Non confirmé (propositions de Claude, 21/12)** : la marque de l'atelier ou du client gagne toujours sur la machine ; la seule photo
d'un moment ne part jamais en réserve pour faiblesse ; une floue qui est la seule à montrer quelqu'un reste gardée, « à ton œil » ; une
ligne de bilan par projet (combien par tas, premières raisons).

## Ses outils

| Outil | Pour quoi | Coût, durée | Ce qui se passe s'il tombe |
|---|---|---|---|
| Règles écrites | tout | calcul, dans le navigateur ; durée pas mesurée | sans objet |
| IA | aucune, par décision du 21/12 | 0 | sans objet |

## Ses réglages

**Pas dans un seul fichier** (T-227). Aujourd'hui dans `compositeur/reglagesCompositeur.ts` : `PLANCHER_PAGE_SEULE` 0,35 ;
`INIMPRIMABLE_DPI` 100 ; `VIGNETTE_MM` 40 ; `QUASI_IDENTIQUE_BITS` 8 ; `SERIE_S` 120 s ; `PART_TOP_IMAGE` 0,1 ; `CRAN_BAS`,
`CRAN_MILIEU`, `CRAN_HAUT` 0,25 / 0,5 / 0,75. Aucun n'a été rejoué pour le Tri à venir.

## Sa justesse, mesurée

**Jamais mesurée.** Aucun corrigé de Mathias n'existe (T-238) : la planche de ses choix sur le projet pilote n'a pas été faite.

Le test prévu (barreaux 2 et 3 de l'échelle) : la planche des trois tas, chaque photo avec sa raison, sur trois projets dont un jamais
vu ; Mathias dit d'accord ou pas, et sa réponse devient le corrigé. Il attend la Lecture validée, et un troisième projet.

## Ses exceptions et ses « et si »

| Cas | Traité ? |
|---|---|
| La même photo envoyée par deux personnes | décidé (un doublon, le plus grand fichier) ; détecté comme doublon par l'empreinte, toutes personnes confondues (`editeur/mesures.ts:240-247`) ; seules les photos REFAITES ne se comparent que chez un même déposant (`etapes/reprises.ts:62`) |
| 300 photos pour 24 pages | hors du Tri ; l'étape qui coupe n'est pas désignée |
| Les familles de photos du même sujet | hors du Tri ; personne ne les fait ; le nom du lieu ne suffit pas (session Lecture, 21/12) |
| Photos de 60 personnes | pas traité : la lecture par IA est fermée aux éditions collectives |
| Soirée, nuit, enfants, vraies photos ratées | jamais essayé : aucun projet du corpus n'en a |

## Ses limites

- **La note d'intérêt pilote presque tout** : elle fait la note S-001, l'essentiel de « histoire » et toute la note « image »
  (`etapes/fichePhoto.ts:255-258`, `compositeur/notes.ts:117-132`), alors qu'elle vaut 6 ou 7 pour 81 à 86 % des photos (`LECTURE.md`).
- **Le Tri défait la Lecture sur les photos refaites** (`selectionV2.ts:74`, `:116`) : l'empreinte y a été essayée et rejetée
  (`LECTURE.md`, « Essayé et rejeté »). Effet sur un vrai projet : pas mesuré.
- **Les « même scène » ne sont lues par aucun module du compositeur.**
- **Le tas d'une photo n'est connu qu'après la mise en page** : contraire à « une étape ne revient pas sur la précédente ».
- Pas lus : place pour un titre, foule, corps coupé, sensible, résumé du projet, nombre exact de personnes (T-236).
- Les captures d'écran sont repérées par une règle (R141, `editeur/tags.ts`), jamais mesurée.

## Pour la rejouer

Rien encore : le banc du Tri n'existe pas. Le corpus est hors git (`design-explorations/corpus-moteur/`).
