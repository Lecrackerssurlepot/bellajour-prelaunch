# Étape 1 : la Lecture

> Fiche d'étape sur [`MODELE-ETAPE.md`](MODELE-ETAPE.md) (D41), mise au modèle le 20/12/2026 sans retirer un fait de la version du 16/12.
> Décisions : D39 (les frontières), **D40** (cette chaîne, TRANCHÉE le 22/12/2026 : validée par Mathias). Code : `src/lib/mise-en-page/etapes/`, pilote
> `src/app/admin/atelier/mise-en-page/[id]/lireLeProjet.ts`. Test : `scripts/verif-mep-lecture-fiche.ts`.
> Où elle en est (les sept conditions de fin, le verdict de Mathias) : Notion, page « Developpement de l'algorithme ».

## But

**Décrire chaque photo et le projet, sans rien écarter.** Une fiche par photo, les mêmes photos prises deux fois, les jours, séjours et
trajets, un récit du projet.

Ce qu'elle ne fait pas : elle n'écarte aucune photo (les écarts sont posés par le Tri seul, `compositeur/ecarts.ts`, D2) ; elle ne nomme
pas les moments (le Récit le fait, D5) ; elle ne pose aucune couleur sur une page (l'Habillage) ; elle ne reconnaît personne (D29).
Un champ que personne ne lit n'y entre pas. Un outil n'y entre qu'avec sa preuve.

## Ce qu'elle reçoit

| Quoi | D'où | Obligatoire ? |
|---|---|---|
| Les photos du dossier (l'original, sa vignette) | coffre R2, table `photos` | oui |
| Date, dimensions, GPS, appareil, ville | EXIF lu au dépôt, ville par Geoapify (table `photos`, T-123) | non : « sans date », « inconnu » |
| Empreinte, couleurs, lumière, carte de chaleur | mesures faites dans le navigateur (`mesuresClient.ts`) | non : la photo reste, sans zone calme |
| Les photos écartées à la main par l'atelier | le tri de l'éditeur | non |
| Ce que le client a écrit (titre, occasion, histoire) | le dossier (`chargerCatalogue.ts`) | **non lu par la Lecture** : affiché à côté (« Le client a dit »), jamais envoyé à l'IA (`ficheProjet.ts`) |

Les photos sont rangées sous le dossier (le numéro du client : prénom, mail, lien privé), pas sous un compte. Le compte est facultatif et
ne fait que regrouper les dossiers d'une même personne (`numeros.compte_id`, voir `supabase/CLAUDE.md`). La Lecture n'envoie aucune identité.

## Ce qu'elle rend

### La chaîne

Un bouton, « Lire le projet » (éditeur, Étapes, onglet Lecture).

| # | Étage | Entre | Outil | Sort | Si ça manque |
|---|---|---|---|---|---|
| 1 | Dépôt | le fichier | EXIF au dépôt, Geoapify | date, dimensions, GPS, ville, appareil | « sans date », « inconnu » |
| 2 | Mesures | la vignette | navigateur (`mesuresClient.ts`) | empreinte, couleurs, lumière, carte de chaleur | la photo reste, sans zone calme |
| 3 | Fiches | l'ORIGINAL, réduit à 1 024 px par le serveur | `gpt-6-luna`, une photo = un appel, 20 de front | la fiche (cinq blocs) | une relance, puis « sans fiche », nommée |
| 4 | Reprises | les paires à 30 s au plus, même déposant ; une photo sans date, comparée à toutes par l'image | images comparées (64 × 64), puis l'IA sur les paires douteuses | rafale (3 s au plus), prise proche, la meilleure ; même scène (autre angle, à placer ensemble, sans meilleure) | paire non reliée |
| 5 | Contrôle | les fiches | calcul | chaque photo a sa fiche, ou son nom est dit | |
| 6 | Projet | le TEXTE des fiches | comptes calculés, puis l'IA raconte | jours, séjours, trajets, récit, manques | les comptes sans le récit |

Puis la lecture est gardée dans le navigateur, et sur le serveur (`mep_lectures`, migration 20261216, appliquée le 16/12/2026) ; entre
les deux, la plus récente gagne (`laPlusRecente`). La lecture suit les photos : les deux effacements (`retentionLivres.ts`,
`retentionAbandons.ts`) la suppriment, et la route n'en rend ni n'en reçoit plus pour un dossier effacé.

Chaque photo est rangée sous son nom de fichier ; deux photos au même nom (deux téléphones) portent en plus leur identifiant (`nomsDeLecture`).

### La fiche d'une photo, et qui la lit

| Bloc | Champs | Lu ensuite par |
|---|---|---|
| Identité | date, dimensions, GPS, ville, appareil | ordre, pleine page possible, titres |
| Place dans l'histoire | moment, séjour ou trajet, reprise | coupes entre doubles ; une seule photo par reprise (S-027) |
| Ce qu'on voit | description, motif, sujet et son cadre, endroit, personnes, plan, lumière, texte, lieu écrit, **lieu visité** (décision B), place pour un titre | notes, recadrage (`garder`), titres, gabarit |
| Qualité | flou et sa cause, défauts, document, données personnelles | S-023, notes (CG-96) |

**Les avis ne sont pas dans la fiche** (décision C de Mathias, 20/12/2026) : l'intérêt (0 à 10), « pleine page » et « couverture » sont des
avis de l'IA, pas des faits. Le même appel les rend encore (`AVIS_POUR_LE_TRI`, un appel de plus coûterait le double) parce que la
composition en a besoin tant que le Tri n'existe pas ; l'écran les range sous « Vers le Tri » et dans « Détail technique ». Le Tri les
remplacera. La zone d'intérêt (`sujet_boite`, `a_ne_pas_couper`) dit où ne pas couper ; elle ne dit pas que le reste de la photo est sans
importance (un sujet de plus de 60 % de la photo n'est même pas protégé, `sujetCompact`).

**Le lieu visité** (décision B, 20/12/2026) : l'IA nomme le lieu précis qu'elle reconnaît (« Castelo de São Jorge », pas « Alfama »), par
l'architecture, un panneau ou le paysage, aidée de la ville et du pays du GPS quand la photo en a (`corpsFiche(image, ou)`, lus en base par
`photoDuDossier`). Il passe au moteur comme lieu sûr, preuve `vue` ; un nom ÉCRIT dans l'image garde la priorité (preuve `panneau`).
L'interdit d'avant (« un lieu n'est nommé que s'il est écrit ») est levé : Mathias juge le risque très faible.

Le pont vers le format que le compositeur lit déjà : `photoIADeFiche` (appelé par `etapes/assembler.ts`). Le compositeur lit la lecture par
`compositeur/depuisEditeur.ts`.

### Ce que la Lecture donne aux étapes d'après (21/12)

La liste que Mathias a demandée. Tout est dans la fiche de la photo (`FichePhoto`), dans les groupes (`GroupeReprise`) et dans la fiche du
projet (`ficheProjet`). Une valeur absente veut dire « non mesuré », jamais zéro.

| Question d'une étape | Ce que la Lecture répond | Où |
|---|---|---|
| Lesquelles vont ensemble ? | la même photo refaite, la même scène ; le lieu, sous un seul nom, et sa ville ; le jour et l'heure | `groupes`, `lieuxVus`, `jours` |
| En quoi diffèrent-elles ? | le sujet, la façon de le montrer (`vue`), le plan, la lumière, les gens | fiche |
| Où y a-t-il trop de la même chose ? | les parts par sujet, les groupes de photos proches, le jour le plus photographié | `parts` |
| Quel genre d'album ? | le type d'album, les parts (gens, paysages, détails), l'ambiance | `recit`, `parts` |
| Peut-elle être grande ? | les pixels, la netteté, la cause du flou, le fond flou voulu | catalogue, fiche |
| Que ne faut-il pas couper ? | la place du sujet, les zones à garder | `sujet_boite`, `a_ne_pas_couper` |
| Où poser un texte ? | la zone calme | `zone_titre` |
| Quelle couverture est possible ? | qui montre le plus de monde, avec un décor marquant ou non ; les fonds flous | `faitsCouvertureProjet` |
| Quels mots sont prouvés ? | le lieu visité, le texte lu sur un panneau, la date et l'heure | fiche |
| Quelles couleurs ? | par photo, ses dominantes et ses accents ; par projet, la gamme | `couleurs`, `gamme` |
| À ne pas imprimer telle quelle ? | document, données personnelles, défauts, yeux fermés | fiche |

**Les parts** (`partsProjet`) : des comptes, sans IA ; les documents sont à part ; une photo peut compter dans deux lignes. « Trop petite » :
moins de 2 339 pixels au grand côté, soit 297 mm à 200 points par pouce (S-004).

**Les lieux réunis** (`recit.lieux`) : l'appel qui raconte le projet réunit aussi les noms d'un même endroit, donne la ville de chacun et la ville
du jour quand un lieu ou un panneau de CE jour la prouve, et dit un doute quand un nom ne va pas avec le reste. Un doute se MONTRE (« à vérifier ») ;
il n'efface rien et ne change rien à la composition. Banc du 21/12 : douze noms faux glissés exprès (six essais, « W Barcelona », « Sagrada Família » à Madrid…) : douze
signalés ; quatre doutes de trop sur les dix essais de cette consigne, dont un sur une vraie lecture (« Parque de Madrid »). Trois des douze étaient
encore cités par le récit : le code y ajoute « (nom à vérifier) ». Aucune réunion à tort (juge) ; les noms de l'Almudena et du Retiro sont réunis.
Sydney, Narooma et Melbourne tombent sur les bons jours, sans GPS ; les jours sans preuve restent vides. Instable : le 24/11 dit « Port Campbell »
ou « Victoria », les deux sont vrais.

**Solidité des champs** (`v1` contre `v2`, le même projet lu deux fois) : tous à 90 % ou plus, sauf l'intérêt (78 sur 100 à Madrid, 125 sur 164 en Australie), « pleine page »
(88 et 143), le décor (81 à Madrid) et le nom du lieu (85 à Madrid). Les deux premiers sont des AVIS, que le Tri doit cesser de lire.

**Pas encore lus par le Tri** (à brancher à l'étape 2, condition 4) : `zone_titre`, `foule`, `corps_partiel`, `sensible`, la fiche du projet.

### Les couleurs (T-237)

Lues par le calcul, sans IA, sur la même image que la fiche (`etapes/couleurs.ts`), rangées DANS la fiche, donc gardées sur le serveur.

| Sort | Comment |
|---|---|
| Par photo : cinq dominantes au plus, chacune avec sa part | les pixels groupés comme l'œil les sépare (Lab) ; deux teintes trop proches n'en font qu'une ; la couleur rendue est celle d'un VRAI pixel |
| Par photo : deux accents au plus | une tache vive, 0,3 % de la photo au moins, loin des dominantes (gilet rose, fleurs jaunes, coucher de soleil) |
| Par projet : la gamme, famille par famille, avec le nombre de photos | jamais une moyenne entre photos : une vraie couleur de l'album représente sa famille |

Une couleur LUE n'est pas une couleur à POSER. Le compositeur lit encore l'ancienne palette (`Mesure.palette`) : le brancher est le travail de l'Habillage.
Mesuré sur 264 photos : la couleur vive de la photo est gardée 143 fois sur 152 (avant : 121). Écart moyen entre un pixel et sa couleur la plus proche : 6,9
(avant 7,1) : le gain est dans les couleurs vives et les parts, pas dans la précision moyenne. Pas vu : une tache de moins de 0,3 % (le perroquet rouge, 068).

### La fiche du projet

Les comptes (jours, photos, lieux, personnes, documents, flous, reprises, gamme) sont calculés (`ficheProjet`). L'IA ne fait que raconter,
à partir d'un relevé en texte (`releveProjet`), sans revoir une image : résumé, type d'album, un récit par jour, ambiance, temps forts,
manques, hypothèses. Le relevé ne contient aucun nom de fichier, et un document à données personnelles y est une ligne « DOCUMENT », sans description (la version du 16/12 disait « une ligne vide » ; le code écrit « DOCUMENT »).

## Ses décisions

| La question tranchée | Comment (règle, mesure, IA) | Code |
|---|---|---|
| Quelle photo part à l'IA ? | toutes, sauf les écartées par l'atelier et les captures d'écran (données personnelles) ; floues, sombres, brûlées, sous une pile : lues (D3) | `lireLeProjet.ts`, `demandes.ts` |
| Qu'y a-t-il sur la photo ? | l'IA, une consigne unique, une valeur fausse bornée, jamais une réponse jetée | `fichePhoto.ts` |
| Large, moyen ou serré ? | l'IA, puis une règle : « large » interdit à un plat, un objet, une œuvre, un document (`planDe`) | `fichePhoto.ts` |
| Quel rôle pour la photo ? | plus une opinion du modèle : tiré des faits par une règle écrite (`roleDeFiche`) | `fichePhoto.ts` |
| Où est le sujet ? | l'IA rend un cadre ; une photo très haute est envoyée avec des bords gris jusqu'au 3:4 (`bordsPour`), jamais une photo couchée | `fichePhoto.ts` |
| Ratée ou nette ? | l'IA, plus une netteté mesurée sous 25 = mise au point ratée | `pixels.ts` |
| La même photo prise deux fois ? | images comparées, puis l'IA sur les paires douteuses, trois réponses (décision A, 20/12) : reprise (même cadrage), même scène (même lieu, même moment, autre angle), différente ; « un angle différent n'est jamais une reprise » | `reprises.ts` |
| Même scène : que faire ? | groupe « à placer ensemble ou proches » (2 à 12 photos, `SCENE_MAX`), jamais une pile : aucune n'est cachée ; le Tri ne choisit que s'il doit resserrer | `reprises.ts`, `assembler.ts` |
| Rafale ou prise proche ? | 3 s au plus = rafale ; sinon prise proche, dans 30 s | `reprises.ts` |
| Séjour ou trajet ? | le GPS : 30 km, 5 photos, 3 heures pour un séjour ; 200 km/h et plus = trajet rapide ; sans GPS, aucun séjour inventé | `sejours.ts` |
| Les couleurs de la photo | calcul (Lab), sans IA | `couleurs.ts` |

## Ses outils

| Outil | Pour quoi | Coût, durée | Ce qui se passe s'il tombe |
|---|---|---|---|
| EXIF, Geoapify | date, lieu | au dépôt | « sans date », « lieu inconnu » |
| Mesures du navigateur | empreinte, lumière, chaleur | faites à l'ouverture de l'éditeur | la photo reste, sans zone calme |
| `gpt-6-luna`, fiches | une fiche par photo | voir la table des temps ; Australie 34 s pour 162 fiches, 0,068 $ | une relance, puis « sans fiche », nommée ; aucune alarme si le crédit est vide (T-241) |
| Comparaison d'images + `gpt-6-luna` | reprises | Australie 5 s, 0,0002 $ ; Madrid 5 s, 0,003 $ | paire non reliée |
| `gpt-6-luna`, récit | fiche du projet | Australie 10 s, 0,0016 $ | les comptes sans le récit |
| Calcul des couleurs | dominantes, accents, gamme | dans le navigateur | pas de couleurs |

**Temps et prix en production** (le vrai bouton ; source : table `mep_lectures`, qui garde la DERNIÈRE lecture de chaque dossier, lue le 20/12) :

| | Madrid (16/12, 15 h 32 heure de Paris) | Australie (16/12, 15 h 57) |
|---|---|---|
| Fiches | 26,1 s · 99 appels · 0,0438 $ | 34,3 s · 162 appels · 0,0680 $ |
| Reprises | 5,0 s · 27 appels · 0,0031 $ | 5,1 s · 2 appels · 0,0002 $ |
| Projet | 5,4 s · 1 appel · 0,0009 $ | 9,9 s · 1 appel · 0,0016 $ |
| **Total** | **36 s · 0,048 $** | **49 s · 0,070 $** |

Les mesures du poste étaient déjà faites : leur temps n'est pas relevé. Une lecture plus ancienne de Madrid (31 s, 0,045 $, 99 fiches
sur 99, 16/12) a été remplacée en base par celle-ci. **Corrigé le 20/12 :** la version du 16/12 donnait 57 s et 0,074 $ pour l'Australie ;
aucune source ne porte ces chiffres (ni le banc, ni la base), ils sont retirés. Au banc, les fiches de l'Australie prenaient 27,5 à 29,2 s
(`aus/a1.txt`, `aus/f1.txt`) : ce n'est pas la même mesure que la production.

## Ses réglages

**Pas encore dans un seul fichier** (T-227 : ils y iront quand la Lecture repassera par le cycle). Aujourd'hui, six fichiers de `etapes/` :

| Nom | Valeur | Fichier | Source, date |
|---|---|---|---|
| `MODELE_FICHE` | `gpt-6-luna` | `fichePhoto.ts` | banc des modèles, 16/12 |
| `FICHE_MAX_PX` | 1 024 px | `fichePhoto.ts` | banc des tailles, 16/12 (voir « limites » : écart non prouvé) |
| `FICHES_EN_VOL` | 20 appels de front | `fichePhoto.ts` | banc : 8 de front 33 s, 20 de front 15 s (100 photos, 16/12) |
| `RAPPORT_MAX`, `COULEUR_BORDS` | 4/3, gris #808080 | `fichePhoto.ts` | têtes coupées sur l'Australie, 16/12 |
| `SUJET_HAUT`, `SUJET_COMPACT` | 0,5 ; 0,6 | `fichePhoto.ts` | règle `planDe`, 16/12 |
| `NETTETE_RATEE` | 25 | `pixels.ts` | une raie d'aquarium passait pour ratée (avant : 50), 16/12 |
| `REPRISE_FENETRE_S`, `RAFALE_S` | 30 s ; 3 s | `reprises.ts` | D40, 16/12 |
| `RESSEMBLANCE_SURE`, `RESSEMBLANCE_BASSE`, `PAIRE_MAX_PX` | 0,92 ; 0,5 ; 512 px | `reprises.ts` | banc des paires, 16/12 |
| `SANS_DATE_PAR_PHOTO` | 3 questions à l'IA au plus | `reprises.ts` | Australie, 16/12 |
| `SEJOUR_KM`, `SEJOUR_MIN_PHOTOS`, `SEJOUR_MIN_HEURES`, `VITESSE_TRAJET_KMH` | 30 km ; 5 ; 3 h ; 200 km/h | `sejours.ts` | Madrid (le trajet d'avion à 741 km/h), 16/12 |
| `COULEURS_PX`, `COULEURS_MAX`, `PART_MIN`, `ECART_FUSION`, `ACCENT` | 96 px ; 5 ; 4 % ; 11 ; tache de 0,3 % | `couleurs.ts` | banc des couleurs, 264 photos, 16/12 |
| `RELEVE_MAX` | 120 000 caractères | `demandes.ts` | taille du relevé du projet |

## Sa justesse, mesurée

**Aucun corrigé de Mathias** (condition 2, T-238). Les vérités sont écrites à l'œil par Claude, hors git
(`design-explorations/corpus-moteur/verites/`) ; quand l'œil ne tranche pas, plusieurs réponses sont admises, photo par photo (Madrid :
159 cases sur 1 000 ; Australie : 229 sur 1 640, dont le plan sur 58 photos). On dit donc « régulière », jamais « juste ».

| Projet | Corrigé de Mathias ? | Mesure (10 champs, au mot près) | Second regard (20/12) | Date, banc |
|---|---|---|---|---|
| Madrid, lecture telle quelle, sans rien changer | non | 98,5 % ; après corrections 98,3 à 98,6 % | confirmé : 983 à 986 sur 1 000 selon le passage | 16/12, `banc/` |
| Madrid, 100 photos | non | 98,5 à 98,6 % (deux passages, consigne du 16/12 au soir) | confirmé : 985 et 986 sur 1 000 (tours s3, s4, a1, b2) | 16/12, `banc/` |
| Madrid, le plan seul | non | 88 à 89 % (avant la consigne qui définit « moyen » : 71 %) | **88 à 89 % seulement sur s3, s4** ; 85 à 87 % sur les passages par le vrai code (a1, b1, b2, f1) | 16/12 |
| Australie, 164 photos, premier coup | non | **97,7 %** | confirmé : 1 603 sur 1 640 (tour t0) | 16/12, `aus/` |
| Australie, après corrections | non | 99,0 à 99,2 % | 99,0 à 99,2 % après la dernière correction (g1, g2) ; 99,3 % sur un passage antérieur (b2) | 16/12 |

La lecture faite en production n'est pas notée : `aus/prod.json` ne garde que le temps et le prix. Le chiffre honnête pour un projet jamais vu est celui du premier passage, 97,7 % : les corrections ont été réglées sur ces deux projets.
L'Australie est le seul « projet jamais vu » (barreau 3 de l'échelle) ; le barreau 4 attend T-238.

### Ce que les corrections ont appris (Australie : autre téléphone, photos 9:20, trois semaines, aucun GPS, 23 sans date, des groupes, 17 animaux)

Vérité écrite AVANT toute lecture par l'IA (`verites/australie.json`). Ce qui vaut pour tout projet :

- **« Animal » n'existait pas** : 15 erreurs sur le sujet, 0 à 1 depuis (0 à 2 selon le second regard de la conversation principale ; second regard : t0 dit « animal » 0 fois sur 19 photos où la vérité
  l'admet ; dès a1, 18 sur 19).
- **Les photos très hautes** : le cadre du sujet glissait vers le bas (8 têtes coupées sur 22). Des bords gris jusqu'au 3:4 : une sur 22.
  **Jamais sur une photo couchée** : essayé, et c'est pire (10 têtes coupées sur 19, contre 1 à 2 en l'envoyant telle quelle).
- **Les photos sans date** n'étaient jamais comparées : le doublon 143 et 152 est trouvé. Au plus trois questions à l'IA par photo.
- **Sans GPS**, aucun séjour n'est inventé : le tableau des jours montre le lieu écrit sur une photo, s'il y en a un.
- **Une raie d'aquarium** passait pour ratée : le seuil de netteté descend de 50 à 25.
- **Une carte de la route** n'est plus « à écarter » : seul un document à données personnelles l'est.

### Les preuves outil par outil (banc du 16/12/2026, Madrid, 100 photos)

Vérité établie à l'œil (deux lectures indépendantes), puis corrigée sur l'ORIGINAL à chaque désaccord avec l'IA.

| Outil | Avant | Maintenant | Second regard (20/12) |
|---|---|---|---|
| Flou | 5 photos marquées, toutes nettes à l'œil ; la seule vraie floue, manquée | la vraie floue trouvée ; 30 photos floutées exprès sur 30 signalées | les 30 = bougé, flou moyen, flou fort (10 de chaque), toutes signalées ; le flou « doux » : 8 sur 10 |
| Personnes | un visage trouvé sur 1 photo | gens visibles ou non : 100 % des réponses admises | confirmé |
| Plan | 71 % au mot près | 88 à 89 % ; jamais « large » pris pour « serré » | confirmé : 0 fois dans les deux sens, sur 26 passages ; l'erreur qui reste est « large » pour « moyen » (7 à 11 photos sur 100) |
| Reprises | 6 piles, dont 2 de scènes sans rapport | 57 ou 58 paires justes sur 58, aucune fausse | 57 sur 58, aucune fausse (un seul passage refaisable) ; la paire 9249 et 9258 est hors de la fenêtre de 30 s |
| Séjours | 3, dont 2 d'une photo prise d'avion | 1 séjour, 1 trajet (741 km/h) | non refait |
| Copies d'un même fichier | | 98 à 99 sur 100 ; 49 sur 100 si la copie est rognée | non refait |
| Cadre du sujet | | vu sur 100 photos : 97 justes, 3 discutables | non refait (il faut les photos) |
| Couleurs | la couleur vive gardée 121 fois sur 152 ; écart moyen 7,1 | 143 sur 152 ; écart moyen 6,9 (264 photos) | non refait |
| Prix d'une lecture | 0,27 $ (un tiers des photos en grand) | 0,046 $ au banc, 0,048 $ en production (toutes en grand) | coûts du banc cohérents avec `depense.json` |

**Une note corrigée (16/12).** Les 99,4 à 99,9 % annoncés d'abord comptaient juste un plan voisin (« large » pour « moyen »). Au mot près, le
plan n'était bon que sur 71 à 72 photos sur 100 : la consigne ne définissait pas « moyen ». Elle le fait depuis, et `planDe` interdit « large »
à un plat, un objet, une œuvre ou un document. Ce qui reste : surtout des intérieurs de palais et d'église, entre « moyen » et « large ».

**Modèles comparés** (les 30 photos les plus difficiles de Madrid, même consigne, la PREMIÈRE). Avec la note tolérante sur le plan, le 16/12 :
`gpt-6-luna` 98,3 % pour 0,00034 $ la photo ; `gpt-5.6-luna` 97,3 %, 0,00074 $ ; `gpt-5.4-mini` 98,0 %, 0,0027 $ ; `gpt-5.1` (l'ancien) 98,3 %,
0,0050 $. **Au mot près (second regard, 20/12) :** 288, 284, 286 et 289 réponses justes sur 300. L'écart entre modèles (au plus 5 réponses sur
300) est du même ordre que l'écart entre deux passages du même modèle : la justesse ne les départage pas ; le prix, si (`gpt-6-luna` est le moins cher).

**Taille** : le 16/12, 512 px semblait perdre les gens lointains et les petits textes (98,7 % avec la note tolérante). Au mot près sur 100 photos :
959 justes sur 1 000 à 512 px, 966 à 768 px, 967 à 1 024 px ; l'écart est du même ordre que celui entre deux passages. 1 024 px est gardé,
sans preuve qu'il fasse mieux que 768 px.

**Essayé et rejeté.** L'empreinte (dHash, pHash) pour les reprises : la même table à 2 s d'écart a 24 bits de différence, autant que deux photos
sans rapport. La netteté mesurée seule : elle voit une mise au point ratée (sous 24 contre 80 au moins), pas un bougé. Demander « est-ce la même
scène ? » : l'IA répond « le même lieu » (41 %) ; la bonne question est « est-ce la même photo prise deux fois ? ».

## Ses exceptions et ses « et si »

| Cas | Traité ? |
|---|---|
| Photo sans date | oui : comparée à toutes par l'image pour les reprises ; « sans date » sur la fiche |
| Pas de GPS | oui : aucun séjour inventé, le lieu écrit sur une photo est montré |
| Deux téléphones, même nom de fichier | oui : l'identifiant s'ajoute (`nomsDeLecture`) |
| Capture d'écran, document à données personnelles | jamais envoyé à l'IA ; ligne « DOCUMENT » dans le relevé |
| Photo très haute | oui : bords gris jusqu'au 3:4 ; jamais sur une photo couchée |
| Une même photo refaite à plus de 30 s | **non** : jamais comparée (Madrid 9249 et 9258) |
| Le client n'écrit rien | sans effet : la Lecture ne lit pas ce qu'il écrit |
| Ce qu'il écrit contredit les photos | **non traité** : rien ne les confronte (D9 de D39, essai jamais fait) |
| Photos de 60 personnes (édition collective) | **non** : la lecture par IA est fermée aux éditions collectives |
| Mariage, fête de nuit, enfants, vraies photos bougées | **jamais essayé** |
| Crédit de l'IA épuisé | l'atelier lit « saturé », sans alarme (T-241) |

## Ses limites

**Banc du 20/12/2026 après les décisions A, B, C** (tour `abc1`, vrais modules, 0,12 $ ; second regard par l'agent juge, chiffres refaits) :
la description ne bouge pas (Madrid 983 cases justes sur 1 000, comme f1 ; Australie 1 628 sur 1 640, f1 1 621, t0 1 603). Paires : à Madrid,
12 des 15 paires de la vérité retrouvées, aucune classée « différente » ; 19 paires deviennent « même scène ». **Limite A** : une paire très
ressemblante (≥ 0,92, `RESSEMBLANCE_SURE`) est classée reprise par l'image SANS demander à l'IA ; c'est le cas de 9201/9202 (0,96), que Mathias
juge « pas une rafale ». Changer ce seuil attend son oui. Une paire sous 0,5 n'est jamais demandée, donc jamais « même scène ». **Lieux (B)** :
56 photos sur 100 nommées à Madrid (19 lieux), 24 sur 164 en Australie (17) ; écarts vus : deux noms pour un même lieu (« Catedral de la
Almudena » et son nom long), une ville seule (« Melbourne »), un hôtel (« W Sydney »), une chaîne illisible (écartée depuis : trois lettres
au moins). Le récit nomme 15 lieux à Madrid, tous donnés par une fiche.

**Correction du 20/12 au soir** (vue en production sur l'Australie : « W Barcelona » dans le récit, enseignes parmi les lieux) : le lieu d'une
photo, des jours et du récit est le LIEU VISITÉ seul (`lieuDeFiche`) ; le nom écrit reste un « texte lu » (`textes_lieu`), jamais un lieu ;
la consigne du récit recopie un nom sans rien y ajouter. Une fiche d'avant le 20/12 garde son nom écrit. Banc `abc2` : description inchangée
(Australie 99,3 %, Madrid 98,4 %) ; plus aucune enseigne parmi les lieux ; reste une erreur de reconnaissance, l'hôtel W de Sydney nommé
« W Barcelona » par la fiche (photo 018).

**Faits pour la couverture (21/12)** (Mathias : « tout le monde, avec un décor marquant » est souvent la meilleure couverture ; le fond
flou du mode portrait n'est pas un flou ; la note d'intérêt ne sépare rien, 81 à 86 % des notes valent 6 ou 7) : la fiche porte quatre faits
de plus, `nb_personnes` (exact, 12 au plus, suit la classe `personnes_sujet`), `visages_visibles` (jamais plus que les personnes ; D29 : on
compte), `fond_flou` (seulement sous un sujet net) et `decor` (marquant, ordinaire, aucun). Le projet en tire `faitsCouvertureProjet` : le
groupe = le plus de VISAGES vus ensemble sur une photo (jamais deviné du texte du client), « tout le monde » = les photos qui le montrent,
visages compris, et celles-là avec un décor marquant. Des faits, pas un choix : le Tri s'en servira. Le compositeur reçoit toujours
`personnes_sujet` comme avant (« groupe » = 3) : le nombre exact change ses décisions, c'est au Tri d'en décider. Banc (trois passages
`cv1` à `cv3`, second regard du juge) : nombre de personnes identique aux trois passages sur 99/100 (Madrid) et 158/164 (Australie), visages
sur 99/100 et 162/164 ; Australie : groupe de 4, les 7 mêmes photos « tout le monde » aux trois passages (vérifiées à l'œil : les quatre y
sont) ; Madrid : groupe de 1 (le couple ne pose jamais ensemble). Fond flou voulu : 9207 (le spritz au fond flou) aux trois passages, seule
de Madrid, et nette (elle était « un peu floue, mise au point » au passage `f1`). Décor : la première consigne rendait « marquant » 81 à 87 %
des photos de Madrid et 68 à 70 % de l'Australie, donc rien ; resserrée (`cv3`) : 46 % et 22 %, mais ce fait reste le moins stable (même
réponse aux trois passages sur 57/100 et 77/164, consigne changée entre-temps : à remesurer).

**Comment la photo montre son sujet, le pays du voyage, les photos par lieu (21/12)** (Mathias : « ça c'est une photo principale, ça c'est
plutôt une photo détail » ; « avant que l'IA se lance, elle doit avoir les informations de localisation ») :
- la fiche porte `vue` : « ensemble », « partie », « detail » ou « interieur ». C'est un fait ; principale ou secondaire est une décision du Tri ;
- sans GPS, l'IA reçoit le ou les PAYS nommés dans le titre ou l'histoire du client (`paysDuVoyage`) ; le texte du client ne part pas avec la
  photo (il porte des prénoms), un pays qui est aussi un prénom (Dominique, Maurice) n'est pas lu, aucun pays trouvé = rien n'est dit ;
- l'onglet Projet range les photos nommées par lieu, puis par vue (`lieuxVus`) : la matière des familles du Tri. Rien n'y est écarté.

Banc du 21/12 (`v1`, `v2`, second regard du juge) : même vue aux deux passages sur 96/100 (Madrid) et 157/164 (Australie) ; sur 40 photos
regardées une à une par le juge, 34 accords, quatre des six écarts étant des cas limites (façade dont le haut est coupé). Le décor, à consigne
égale sur trois passages (`cv3`, `v1`, `v2`) : 76/100 et 141/164. Avec le pays, « W Barcelona » a disparu des deux passages. Limites : 27 à 30
photos sur 164 seulement ont un lieu nommé en Australie (45 à 47 sur 100 à Madrid), et un même lieu peut porter deux noms (« Catedral de la
Almudena » et son nom long, cinq noms pour le Retiro) : le Tri devra les réunir.


- **Deux seconds regards, le même modèle** (20/12) : l'un lancé depuis cette conversation (scripts gardés avec le banc), l'autre depuis la
  conversation principale (graine 20261220). Ils s'accordent sur les notes ; tous deux sont du même modèle que l'auteur des vérités.
- **La note sur dix champs flatte** (second regard de la conversation principale) : une réponse constante fait aussi bien que la machine sur
  le flou (Australie : 164 sur 164 contre 162), les données personnelles, les documents, et les personnes à Madrid. Le vrai travail se lit
  sur le sujet, le plan et les personnes de l'Australie.
- **Les données personnelles ne sont jamais vues** : sur 164 photos, la machine ne dit jamais « sensible », alors que la 066 montre une plaque
  lisible (Australie).
- **Des personnes manquées par instants** : 108 (un passage), 016 (un autre) (Australie).
- **Le corrigé lui-même a des fautes** : sur 15 photos tirées au sort par projet, Australie 2 cases fausses (091, un atrium de musée noté
  extérieur et jour, erreur que la machine partage) et 6 discutables ; Madrid 0 fausse, 6 discutables. Hors tirage : 089 faux (une femme
  visible derrière la vitre), 081 contraire à la consigne (une œuvre réservée à l'intérieur).

- **Aucun corrigé de Mathias** : les notes comparent à une vérité écrite par Claude. Cases de la vérité Australie à revoir à l'œil : 089
  « des gens visibles » (fausse selon les deux seconds regards), 091, 081, et 101 « nette » (fausse à presque tous les passages).
- **Deux projets de voyage seulement.** Les corrections ont été réglées sur eux.
- **Deux passages ne rendent pas la même chose** : 8 à 11 réponses sur 1 000 changent sur Madrid, 21 à 29 sur 1 640 sur l'Australie ; la note
  d'intérêt change sur 11 à 22 photos sur 100 (second regard, 20/12). **Corrigé :** la version du 16/12 disait « 0 à 6 sur 1 000 ».
- **Rafale trop large** (essai de Mathias, 20/12) : deux photos du même lieu au même moment, sous deux angles (Madrid 9201 et 9202), ont été
  jugées « même photo refaite » malgré la raison rendue par l'IA (« angle différent »), puis appelées « rafale » parce que prises à 3 s au plus
  (`reprises.ts`). Pour Mathias, ce n'est pas une rafale : c'est « la même scène ».
- **Le plan des intérieurs** (essai, 20/12) : une église dont on ne voit qu'une partie est encore dite « large » (Madrid 9222).
- **Les lieux ne sont pas nommés** : la consigne du récit interdit de nommer un lieu qui n'est pas écrit sur une photo ; une reconnaissance par la
  description va dans « hypothèses » (`ficheProjet.ts`). Mathias veut le lieu visité (quelle église, quel palais) : à trancher au cycle.
- **Un jour d'une seule photo** est raconté comme une journée (Madrid, le 19/12, une photo d'avion) : c'est un départ.
- L'IA invente encore parfois : une branche prise pour un lézard (Australie, photo 111, un passage sur trois ; le second regard voit aussi 038
  lue « animal » hors vérité).
- **L'intérêt, la pleine page et la couverture sont des avis** : personne ne les a notés. Dans les lectures gardées, aucune photo avec des
  gens n'est marquée « couverture » (Australie : 0 sur 51 ; Madrid : 0 sur 3). Ils se jugeront au Tri.
- **La composition réagit à ces petits écarts** : Madrid recomposé sur huit lectures (m1, m2, p20, s1 à s4, 16/12) donne 1 à 3 fautes et 15 à
  38 signaux, avec l'ancienne consigne comme avec la nouvelle. À traiter à la Mise en page (étape 6), pas ici.
- **Les consignes des passages du banc ne sont pas gardées avec eux** : quel passage correspond à quelle consigne se déduit des heures
  (`banc/depense.json`) et des champs présents, pas d'une source écrite (second regard). À corriger au prochain banc : écrire la consigne
  dans chaque fichier de sortie.
- Les comparaisons de modèles et de tailles datent de la première consigne.

## Pour la rejouer

Le banc vit hors git, sur le Mac de l'atelier : `design-explorations/corpus-moteur/banc-lecture-2026-12-16/`.

- `banc/` (Madrid) et `aus/` (Australie) : les sorties de l'IA (`tours/*.json`), les notes (`noter.py`, `noter-strict.py`, `aus/noter.py`), les
  dépenses (`banc/depense.json`), le relevé de production (`aus/prod.json`).
- `banc-scripts/` et `etapes-banc/` : les scripts de lancement. **Les photos n'y sont pas** : `banc/tirer.mts` et `etapes-banc/tirer-aus.mts`
  les retéléchargent, ce qui demande un token de client (accord de Mathias). Les chemins en dur des scripts pointent encore vers un dossier
  temporaire.
- `second-regard-2026-12-20/` : les calculs des deux seconds regards (`mesure.py` et suivants ; `principal/` pour celui de la conversation principale), qui ne demandent ni photo ni IA.
- Les vérités : `design-explorations/corpus-moteur/verites/madrid.json`, `australie.json`.

Une consigne, un modèle ou un seuil ne change qu'après avoir rejoué le banc (justesse avant / après), puis
`BJ_CORPUS=<corpus> npm run golden`.
