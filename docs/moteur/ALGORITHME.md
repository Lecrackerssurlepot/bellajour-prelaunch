# L'algorithme du compositeur, tel que le code le fait

Fiche écrite le 30/11/2026 d'après le CODE de `src/lib/mise-en-page/compositeur/` (pas d'après les docs). Chaque valeur est lue dans le code ; « à vérifier » dit ce que je n'ai pas pu prouver. Les chemins sont relatifs à `src/lib/mise-en-page/`. Le point d'entrée est `composer()` (`compositeur/index.ts:143`). L'éditeur compose en « v2.1 » : `entreeDepuisEditeur` met `v2 = REGLAGES_EDITEUR` sauf `version: 1` (`depuisEditeur.ts:149`). Réglages de l'éditeur : densité « serrée », lieux « nouveaux », entorses « normal », 150 ppp acceptés en double, recadrage « normal » (`types.ts:198-201`). Tout ce qui suit décrit ce chemin v2.1.

## 1. En une page (ordre réel d'exécution)

1. Corrections de l'atelier appliquées en premier : elles priment (`index.ts:85`).
2. Fiche, taille, profil, sobriété, chapitres (`index.ts:146-159`, `fiche.ts`).
3. Chargement des photos : forme, définition en ppp, nombre de personnes, note S-001 (`selection.ts:98`, `:168`).
4. Écarter : cinq causes fermées seulement (`selectionV2.ts:60`).
5. Les cinq notes, crans pris dans le lot (`notes.ts:99`).
6. Réserve des faibles, jamais sur un seul signal (`selectionV2.ts:80`).
7. Séries et quasi-identiques : une élue, les autres en réserve (`selectionV2.ts:92`).
8. Photos sans date : placées par ressemblance, jamais en réserve pour ça (`selectionV2.ts:133`).
9. Les candidates sont ce qui reste. Fonte des petits chapitres (`index.ts:48`, `:172`).
10. Taille proposée par la machine si personne ne l'a choisie (`index.ts:176`).
11. Page 1, dernière page, page itinéraire (`trame.ts:709-732`), titres de chapitre (`trame.ts:736`).
12. Densité visée, photos gardées pour la taille, les autres en réserve « pas de place » (`trame.ts:803-851`).
13. Ouvertures de chapitre et sommet (`trame.ts:854`, `:885`).
14. Découpage de chaque chapitre en doubles, héros, pleines pages, rythme (`trame.ts:416`, `densite.ts:63`).
15. Taille finale : on monte de 4 pages en 4 jusqu'à ce que ça se découpe, sinon on ajuste (`trame.ts:910-960`).
16. Trois propositions de couverture (`trame.ts:966-1004`).
17. La photo de couverture n'est pas répétée à l'intérieur : chapitres recomposés (`trame.ts:1008`).
18. Construction des planches et des textes (`trame.ts:1045-1152`).
19. Pose : gabarit de chaque page choisi par sa note, recadrage, textes (`pose.ts:1297`, `:613`).
20. Pose des couvertures, la première valide va dans le magazine (`pose.ts:1662`, `:1827`).
21. Contrôle final : fautes dures et signaux (`controle.ts:25`).
22. Étiquette finale de chaque photo : posée, couverture, réserve, écartée (`index.ts:246-257`).

## 2. Corrections de l'atelier (D12, M-13)

Entrée : `corrections` (tags, marques, réponses). Appliquées avant tout (`index.ts:144`, `:85-99`).
- Écartée par l'atelier : la photo reçoit un écart de règle « atelier ».
- Gardée ou coup de cœur : la photo est marquée « gardée ». Un coup de cœur ou une préférée de la fiche met aussi `coeur` (`index.ts:165-167`).
- « Sortie » : la photo va en réserve, raison « sortie par l'atelier » (`selectionV2.ts:82`).
- Les tags corrigés remplacent ceux de la lecture. Les réponses de l'atelier priment sur la fiche. Rien n'est écrit dans la lecture.
- Une photo gardée n'est jamais écartée par une mesure de la machine (floue, rafale, doublon) : `selection.ts:131`. Seule l'écartée de l'atelier reste écartée.
- Une gardée ou un coup de cœur ne va jamais en réserve par la note ni par une série (`selectionV2.ts:83`, `:114`).
- Exception constatée : la cause « inimprimable » (`selectionV2.ts:69`) ne regarde pas `gardee`. Une gardée trop petite est donc écartée quand même.

## 3. Fiche, taille, profil, chapitres

- Taille (`fiche.ts:117`) : choisie (nombre ou « tout ») sinon pages commandées (entier ≥ 4) sinon « la machine propose ».
- Profil (`fiche.ts:149`) : celui de la fiche ; sinon selon le thème (road trip ≥ 10 jours : long voyage famille, sinon séjour court ; fête : vacances festives ; événement ; année) ; sinon celui du voyage ; sinon par durée (plus de 90 jours : année de vie ; 1 à 3 jours : événement d'un jour ; 10 jours et plus : long voyage famille ; sinon séjour court).
- Sobre (`fiche.ts:169`) : l'ambiance de la fiche si donnée ; sinon vrai pour « long voyage famille » ou voyage « famille ». Sobre = aucun cadre tourné (`pose.ts:1320`).
- Chapitres (`fiche.ts:197`) : ceux du voyage lu s'il existe et si la fiche n'a pas d'étapes. Sinon, pour des photos datées : `k = clamp(round(jours photographiés / JOURS_PAR_CHAPITRE), CHAPITRES_MIN, CHAPITRES_MAX)` avec 3, 1 et 8 (`reglagesCompositeur.ts:41-43`), coupé aux plus grands silences ; une étape de la fiche donne un chapitre ; thème « année » : un chapitre par mois. Sans aucune date : `k = max(1, min(nb d'étapes ou 8, round(photos / 30) ou 1))`.
- Fonte N-61 (`index.ts:48`) : un chapitre de moins de `CHAPITRE_PHOTOS_MIN` = 4 photos candidates est fondu dans le précédent (sinon le suivant). Il ne coûte plus de double d'ouverture.
- Titre d'un chapitre (`trame.ts:736-772`) : nom renommé par l'atelier, sinon étape de la fiche, sinon (hors road trip) le nom par défaut ; en road trip, un mot de lieu lu sur au moins `LIEU_LECTURES_MIN` = 2 photos, sinon le lieu de l'IA prouvé par panneau, sinon reconnu (« à vérifier »), sinon un nom lu avec au moins `LIEU_MOTS_PORTEURS` = 2 mots porteurs, sinon repli thématique.

## 4. Les photos lues et la note S-001 (`selection.ts`)

- Forme (`:103`) : `r = largeur / hauteur`. U (très large) si r ≥ 1,9 ; H si r ≤ 0,55 ; P si r < 0,9 ; C si r < 1,15 ; sinon L.
- Définition (`:92-94`) : ppp calculés pour quatre cadres : double 420 × 297, pleine 210 × 297, demi 210 × 148,5, quart 105 × 148,5.
- Image de messagerie `msg` : sans date et grand côté ≤ `MSG_PX_MAX` = 2000 (S-022).
- `tropPetite` : aucun de pleine, demi, quart n'atteint 200 ppp.
- Nombre de personnes (v2, `:110-113`) : le nombre exact lu s'il existe ; sinon « groupe » = au moins 3 et au moins les visages ; sinon le nombre écrit ; sinon le nombre de visages comptés.
- Intérêt : celui de la lecture IA ; sans lecture, `INTERET_SANS_IA` = 0,6.
- Note S-001 (`:168`), arrondie à 3 décimales : intérêt, plus 0,10 si au moins une personne et sujet « personnes » (sinon 0,05), plus 0,04 si au moins 3 personnes, plus 0,03 si un lieu sûr, plus `0,04 × clamp(netteté relative − 1, −1, 1)`, moins 0,12 si message et moins de 3 personnes, moins 0,08 pour un objet ou « autre » serré d'intérêt < 0,5. Cette note `x.s` sert à : choisir ouvertures, page 1, dernière page, héros d'une double, candidates de couverture.

## 5. Écarter : cinq causes fermées (`selectionV2.ts:59-72`, N-41)

Rien d'autre n'écarte : ni une note, ni l'avis de l'IA seul.
1. Écartée par l'atelier (règle « atelier »).
2. Doublon exact (règle S-020, posée en amont par `depuisEditeur.ts:109`).
3. Floue SANS aucun visage et SANS zone de sujet (S-023). Floue avec visage ou zone : redevient vivante, passe en réserve plus bas.
4. Inimprimable : plus petit côté < `pxPour(VIGNETTE_MM, INIMPRIMABLE_DPI)` = 40 mm à 100 ppp, soit 157,5 px.
5. Hors sujet : sujet « document » ET rôle IA « à écarter » ET pas gardée. Un document autre est gardé mais marqué `oeuvre` (jamais seul ni en grand, S-013).
Les écarts de rafale (S-027) et tout autre écart de la lecture locale sont annulés (`:68`).

## 6. Les cinq notes (`notes.ts`, V2-NOT-01)

Chaque note vaut de 0 à 1 et porte sa phrase. Le cran vient du lot : `quarts()` prend les valeurs triées, seuils aux rangs `CRAN_BAS` 0,25, `CRAN_MILIEU` 0,5, `CRAN_HAUT` 0,75. Cran : faible sous le premier seuil, correcte, bonne, forte au-dessus du dernier (`:32-38`).
- Technique (`:51-53`) : `0,5 × min(1, netteté / NET_REFERENCE 1,5) + 0,3 × min(1, ppp pleine / DPI_REFERENCE 300) + 0,2 × (pas un message)`, moins 0,2 si floue.
- Histoire (`:55-60`) : intérêt lu (0,6 sans lecture), plus 0,08 un lieu sûr, plus 0,08 une action, plus 0,05 un groupe posé d'au moins 3.
- Image (`:63-71`) : force d'image lue, sinon `0,9 × intérêt` ; plus 0,06 lumière dorée, 0,03 zone calme, 0,05 point d'accroche ; moins 0,2 yeux fermés, moins 0,2 grimace subie ; coup de cœur : au moins 0,95.
- Gens (`:74-83`) : 0 sans personne ; sinon `0,35 + 0,1 × min(personnes, 4) + min(0,2, 2 × plus grand visage)` ; plus 0,15 groupe entier ; 0,10 rire ou sourire ; 0,05 sur le vif ; moins 0,15 si visages minuscules (< 0,04). Sans personne : cran « faible » d'office, et la photo n'entre pas dans les quarts de cette note.
- Unicité (`:86-91`) : 1 si la photo est la seule gardée de son moment ; sinon selon la distance d'empreinte (bits sur 64) aux autres du moment, divisée par `√(1 + voisines / 6)`.
Crans « le plus fort du lot » : `PART_TOP_IMAGE` = 0,1 : le dixième le plus fort en note image ne sort jamais pour la taille (`selectionV2.ts:156`).
Belle photo (`selectionV2.ts:163`, N-49) : coup de cœur, ou note image « forte » avec ni oeuvre, ni message, ni yeux fermés, ni grimace, et un point d'accroche si paysage sans personne. Elle va « pleine » si r ≤ 0,9 et 200 ppp en pleine page (`BELLE_DPI_PLEINE`) ; « double » si r ≥ 1,6, 150 ppp en double (`BELLE_DPI_DOUBLE`, réglage `dpiDouble150`), sans visage ni corps.

## 7. Réserve (`selectionV2.ts:80-88`, puis taille)

Pour chaque photo vivante, dans cet ordre (la première raison qui joue gagne) :
1. Sortie par l'atelier (D12).
2. Gardée ou coup de cœur : jamais en réserve.
3. Floue mais avec un sujet : « à ton œil » (N-41).
4. Faible (N-40, M-09) : technique « faible » ET histoire, gens et unicité toutes sous « bonne ». Jamais un seul signal.
5. « L'IA la juge faible (à confirmer) » : rôle IA « à écarter » ET histoire faible ET gens sous « bonne » ET ce n'est pas la seule trace de son moment.
Autres entrées en réserve, plus loin :
6. Presque identique à l'élue d'une série (voir 8).
7. « Bonne photo, mais pas de place dans N pages » (voir 10 et 11).
8. À l'étiquetage final seulement (`index.ts:254`) : « laissée par la composition : aucune double ne la tenait » (P-02), ou « proposée en couverture, gardée hors de l'intérieur » (M-10).
Le plancher de note 0,45 (`PLANCHER`) et « même scène à 5 min » (`MEME_SCENE_S` 300) ne servent qu'au chemin v1 (`selection.ts:182`), pas à l'éditeur.

## 8. Séries et quasi-identiques (`selectionV2.ts:92-128`, N-42)

- Entrée : photos vivantes, datées, hors réserve, triées par date. Une série est une suite où deux voisines sont à `SERIE_S` = 120 s au plus.
- Quasi-identiques : empreintes à `QUASI_IDENTIQUE_BITS` = 8 bits sur 64 au plus. Dans chaque groupe, l'élue est : gardée ou coeur d'abord, puis la meilleure note image, puis gens, puis technique, puis l'ordre. Les autres vont en réserve « presque identique à X (n bits sur 64) », sauf gardées et coups de cœur.
- Si au moins 3 photos assez différentes restent, c'est une série typée, toutes gardées et posées ensemble : « action » (étendue ≤ `ACTION_S` = 10 s et un geste lu), « photomaton » (la moitié au moins a un visage ≥ 12 % de largeur), sinon « angles ».
- Sans date (`:133-148`, N-43) : placée près de la voisine datée la plus proche (numéro de galerie ≤ `RESSEMBLANCE_GALERIE` = 40, puis couleurs, ΔE 76 sur les 3 premières teintes), dans son chapitre. Étiquette « à vérifier ». Jamais en réserve pour un rangement.

## 9. Photos visées, densité, nombre de pages

- Densité visée (`index.ts:30`, `trame.ts:804`) : milieu de la fourchette `moyenne` du profil, moins 0,25 si sobre, plus 0,25 si ambiance « stylisée » (`PARAMETRES_PROFIL`, `reglagesCompositeur.ts:216`). Moyennes : long voyage famille 2,5 à 3,2 ; vacances festives 3 à 5 ; couple 2 à 3 ; événement d'un jour 3 à 4 ; année de vie 2 à 3 ; séjour court 2,5 à 3. Plafonds : 4,5 ; 6 ; 3,5 ; 5 ; 4 ; 4.
- Taille proposée par la machine (N-62, `index.ts:37`, `:176`), seulement si ni choisie ni commandée : `pages = arrondi au multiple de 4 de (2 × photos candidates ÷ max(0,5, densité visée))`, bornée entre `VENDABLE_MIN` 24 et `VENDABLE_MAX` 60.
- Taille imposée (nombre de pages connu, `trame.ts:808-834`) : doubles disponibles `ndTotal = pages/2 − 1 (− 1 si page itinéraire)`. En réglage « serrée », la densité monte jusqu'au plafond du profil AVANT toute réserve : `min((plafond × ndTotal − ouvertures) / doubles du corps, max(densité visée, (photos − ouvertures) / doubles du corps))`. Si trop de photos, elles sortent dans l'ordre de sortie (ci-dessous) avec la raison « pas de place ».
- Ordre de sortie (`selectionV2.ts:157`) : jamais les gardées, coups de cœur, seules traces d'un moment, le dixième le plus fort en image, ni l'ouverture d'un chapitre. Sortent d'abord les photos sans personne, puis celles dont l'image n'est pas « forte », puis unicité la plus basse, puis histoire, puis image.
- Si le découpage ne tient pas (`trame.ts:917-941`) : la densité redescend de 0,25 jusqu'à `DENSITE_TAILLE` 2,9 ; puis jusqu'à 60 retraits de 2 photos dans le chapitre le plus à l'étroit ; puis la taille faisable la plus proche (`:944`, M-14).
- « Tout garder » : départ à `max(4, 4 × ceil(2 × (ceil(photos / densité) + pages avant) / 4))`, puis +4 pages jusqu'à `PAGES_MAX` 120 tant que ça ne se découpe pas.
- Table du nombre voulu par double (`densite.ts:63`) : max 9 photos (12 en série, borné par le profil) ; avec personnes max 6 (N-45) ; formats : très larges seules 6, verticales seules 8, mêlés 7 (N-46) ; une photo sous 200 ppp en demi ET en pleine ne va pas seule : min 2 (N-46b) ; sommet : 1 (N-23) ; belle photo : 1 si dans le dixième le plus fort, sinon 2 (N-49) ; sinon `round(densité × √(photos du moment / médiane des moments))` (N-48), borné.
- Rythme (N-47) : pas plus de 2 doubles « denses » (≥ 6 photos) de suite ; une respiration de 1 ou 2 photos après 4 doubles « chargées » (≥ 3) (coût 1,2 plutôt qu'interdit) ; chaque chapitre a une double d'au moins 3 photos (coût 1,5 sinon).

## 10. Héros, pleines pages, panoramas (`trame.ts`)

- Pleine page possible (`pleinDef`, `:24`) : au moins 200 ppp à 210 × 297, forme H ou P, pas un message.
- Ouverture de chapitre (`:854`, DA-1) : la photo retenue du chapitre la mieux notée (S-001) qui est `pleinDef` et a une note ≥ `OUVERTURE_MIN` 0,55. Posée pleine page sur le gabarit forcé `SG-06`, avec le titre du chapitre. Sans telle photo : pas de double d'ouverture.
- Page 1 (`:716-721`) : parmi les photos pleine page des 3 premiers moments du premier chapitre, la meilleure note, plus 0,12 si la zone calme est en haut. Sinon une photo non message de ces moments, sinon l'une des 12 premières.
- Dernière page (`:724-727`) : parmi les photos « personnes, au moins 2 » du dernier tiers (`DERNIER_TIERS` 0,66), la meilleure note plus 0,3 si pleine page possible, plus 0,05 si au moins 3 personnes ; sinon la meilleure du dernier tiers.
- Page itinéraire : la première photo « objet + lieu sûr + très large » (une carte), si elle existe.
- Panorama seul sur la double (`:189`, S-109) : une photo très large, 150 ppp au moins en double (`DOUBLE_MIN_DPI`), note ≥ `PANO_MIN` 0,78, sans personne ni corps.
- Sommet (`:885`, N-23, DA-9) : une belle photo « double », cherchée entre 55 % et 85 % du livre (`SOMMET_DEBUT`, `SOMMET_FIN`), la plus forte en image ; sinon pas de sommet. Il est seul sur sa double.
- Deux pleines (S-112) : deux verticales, chacune pleine page, la plus basse note ≥ 0,62.
- Héros d'une double : (a) recettes « libre » : la meilleure note S-001 hors messages (`:30`, `:231`) ; (b) double dense avec une belle photo admise (M-32) : la belle photo ; (c) verticales de plus de 2 : la meilleure. À la pose, le héros doit tenir le plus grand cadre (`PEN_HEROS` 2, aire relative ≥ 0,95).
- Une belle photo n'est jamais « noyée » : dans une double de 6 photos et plus, elle n'entre que si la double a du sens pour elle (paire, série, même moment, même scène à 30 min : `sensPourBelle`, `:337`, N-49b).
- Agrandie : une photo prend la pleine page si `pleinDef` ET (rôle « pleine » de la recette). Elle est donnée grande (poids 1) ou petite (satellite 0,4 à 0,6, détail 0,3, vue d'ensemble 0,6) par son rôle (`POIDS_ROLE`, `reglagesCompositeur.ts:59`). Un plan serré est « détail » (`:32`).

## 11. Découpage en doubles (`trame.ts:416-523`)

Programmation dynamique par chapitre : pour chaque suite de photos on cherche la meilleure coupe en `nd` doubles. Coûts : recette de forme choisie, écart au nombre voulu (`W_CIBLE` 0,35, au carré), coupure d'un moment (`C_COUPE_MOMENT` 0,35), coupure d'une paire (1,2) ou d'une série (2,4), transitions `C_GG` 0,7, `C_DD` 0,9, `C_MM` 0,15, page presque vide ou rigide (jusqu'à 8), détail seul (4), « ni écho ni contraste » (0,25 ; écho : ΔE ≤ 22, contraste : ΔE ≥ 48). Jamais plus de 2 doubles de suite sans fond perdu (DA-2), sauf repli. Paires (N-50, `:530`) : pancarte ou détail ramené près de son sujet de la même journée à une heure ou moins, d'au plus `ENTORSE_PLACES` 4 places.
Répartition des doubles entre chapitres : coût `ECART_REPARTITION` 0,4 par double d'écart ; le sommet vise 65 % du livre (`SOMMET_VISE`). Repli N-36 : recettes générales quand les recettes du banc ne découpent pas un chapitre.

## 12. Choix du gabarit d'une page et sa note

Pour chaque page ou double, la trame donne photos, rôles, poids. La pose (`pose.ts:1297`) fait :
1. Liste des gabarits du bon nombre de photos, triés par `noterGabarit` (`editeur/operations.ts:76`). Note, plus petit = meilleur : somme sur chaque cadre de `perte + 3 × perte²` où `perte = 1 − min(rapport photo, rapport cadre) / max(...)` (`POIDS_GRANDE_COUPE` 3) ; pour une double, plus `4 ×` la part de zone importante qui tombe à ± 5 mm du pli (`PENALITE_PLI` 4, `pli_mm` 5, hypothèse) ; plus 0,25 si même gabarit que le précédent ; moins le bonus d'origine : signature 0,30, annexe, épingles et gabarits de l'atelier 0,20, générés 0,05, grilles 0 (`outils.ts:35-46`) ; générés : plus `0,6 × part vide` et `0,25 × part en rupture` ; signature qui ne convient pas : plus 2.
2. Sobre : on retire les gabarits à cadre tourné.
3. Premier tour (`:734`) : pour chaque gabarit, affectation optimale photo-cadre (méthode hongroise), note de l'éditeur plus pénalités : héros hors du plus grand cadre 2, pleine pas en pleine page 1,5, double qui ne traverse pas le pli 4, photo qui traverse le pli sans demande 2, définition sous 150 ppp 100, sous 200 ppp 0,3, page presque vide 8, page maigre jusqu'à 5, trou blanc 1,5 ou 8 dans l'enveloppe, texte sans cadre 2,5, série mal alignée.
4. Répétition (`:812`) : un gabarit ne revient jamais sur la planche voisine (dur), pas deux fois à moins de 2 planches, au plus `ceil(6 × pages / 48)` emplois. Relâchée en dernier recours (+1 point).
5. Second tour : les `TOP_K` 16 meilleurs sont posés en entier (recadrage, textes). Tant que le meilleur coupe un visage, une personne ou laisse une page presque vide, on pose les suivants par paquets de 16 jusqu'à 96. Le meilleur score gagne.
6. Couleur d'aplat : un aplat n'est posé que sur un gabarit dessiné qui le porte (`pose.ts:1328`). Une page qui reste sous 40 % imprimée sans texte reçoit un fond pris dans sa plus grande photo (`OCCUPATION_MIN` 0,4, `pose.ts:1809`).

## 13. Recadrage : zone importante, ce qu'on ne coupe jamais

- Zone importante (`recadrageV2.ts:87`, N-55) : la plus petite bande de colonnes et de lignes de la carte de chaleur 16 × 16 qui porte une part de la chaleur AU-DESSUS de la médiane de la photo (mode « normal » : 75 %, « prudent » 85 %, « franc » 65 %), réunie à tous les visages et corps, plus de l'air : 5 % autour, 10 % de plus du côté du regard (normal). Sans chaleur : la zone de l'éditeur, sinon le centre (0,2 à 0,8) ; pour une très large : tout le cadre.
- Tout le cadre compte (N-57) : très large (r ≥ 1,6) dont la zone couvre ≥ 85 % de la largeur, ou chaleur étalée (≥ 95 % d'une chaleur uniforme), ou visages sur ≥ 60 % : rognée en hauteur seulement, au plus 10 % de largeur perdue.
- Côtés protégés (M-31, `:138`) : si la lecture compte plus de personnes que de visages trouvés, jamais rognée en largeur ; sans lecture, chaque côté où la chaleur touche le bord n'est pas rogné. Tolérance 0,02.
- Recadrable (`:173`) : très large, hors tout-le-cadre, largeur non protégée, zone qui tient dans un cadre de rapport 1,45.
- Mise en avant (N-58) : en « normal », zoom jusqu'à 1,25 si la zone couvre moins de 12 % ; jamais en « prudent » ; gardé seulement s'il ne coûte pas plus et reste à 200 ppp au moins (`pose.ts:613-632`).
- Recherche (`pose.ts:633-646`) : recadrage de l'éditeur d'abord ; s'il coupe un visage, met quelqu'un au pli ou sous un texte, on essaie des décalages et les zooms 1, 1,1, 1,2, 1,35, 1,5.
- Jamais : visage coupé (coût 100, faute dure), personne ou corps coupé (M-31), corps à moins de 15 mm du pli (DA-3), zone importante entamée de plus de 10 % (v2.1) ou perdue de plus de 50 %, visage sous un texte ou une autre photo.

## 14. Couverture (`trame.ts:966-1004`, `pose.ts:1662`)

Candidates : parmi les photos candidates (ni écartée ni en réserve), il faut TOUT :
- pleine page possible ;
- note S-001 dans le quart le plus haut du lot : `seuilFort` = la note au rang `trunc(0,25 × nb) − 1` en ordre décroissant (au moins le rang 0) ;
- soit aucune personne ni visage, soit tout le groupe (au moins G personnes : fiche, sinon le plus grand nombre exact vu sur au moins 3 photos, sinon visages) ;
- ni la page 1 ni la dernière page.
Tri : note plus 0,1 si zone calme en haut, puis, quand l'IA a classé des couvertures, par rang IA (sans rang : 99, après), ordre stable.
Propositions : jusqu'à 3, une seule par chapitre. Chacune = 1 photo en 1re plus jusqu'à 2 photos de 4e : les meilleures « pleine page, sans personne ni visage » non déjà prises (hors page 1 et dernière). Si l'atelier a choisi une couverture (M-10), elle est la 1re proposition, telle quelle. Gabarits proposés pour toutes : `CV-01`, `CV-03`, `CV-04` (`trame.ts:989`, `:999`), chacun avec 1 cadre en 1re et 2 cadres en 4e (`couverture.ts:101-138`).
Choix du gabarit (`pose.ts:1662-1708`) : le premier des proposés dont le nombre de cadres par face égale le nombre de photos, sans couper ni cacher un visage ni rendre le titre illisible, et sans réduire un large sans personne de 4e à un timbre (< 50 % d'une page). Sinon : le « timbre » accepté (écart dit), sinon le premier du catalogue `CV-01` à `CV-11` qui convient, sinon le premier qui accepte les photos. Une couverture à cadre vide ou qui coupe un visage est RETIRÉE (`:1714`).
Dans le magazine : la première proposition non retirée (`pose.ts:1878`).
Photo de couverture aussi à l'intérieur (M-10, `trame.ts:1008-1039`) : les photos de la PREMIÈRE proposition (`props[0]`) sont retirées des chapitres qui les portaient ; ces chapitres sont recomposés sans elles, sinon toute la répartition. Les photos des propositions 2 et 3 ne sont pas retirées. Au contrôle, une photo à la fois en couverture et à l'intérieur est une faute dure (`controle.ts:116`).

## 15. Contrôle final (`controle.ts:25`)

Fautes dures : pages pas multiple de 4 ; photo sous 150 ppp ; visage coupé ou hors cadre ; visage dans le pli ; personne coupée (M-31) ; personne sur le pli ; photo de personnes sous 70 mm de petit côté ou 100 cm² ; visage caché sous un texte ou une photo ; zone importante perdue à plus de 50 %, ou entamée de plus de 10 % (recadrage actif) ; tout-le-cadre rogné de plus de 10 % en largeur ; texte sans cadre (non facultatif) ; légende posée dans une photo ; texte qui n'est pas un fait (D30) ; page presque vide (sous 40 % sans fond ni texte, ou sous 30 % sans texte écrit, même colorée) ; trou blanc dans le bloc de photos (≥ 12 % de hauteur et 25 % de largeur) ; cadre vide ; planche sans disposition ; deux doubles voisines au même gabarit ; photo posée deux fois ; photo de couverture aussi à l'intérieur.
Signaux (non bloquants) : photo entre 150 et 200 ppp ; zone entamée de plus de 25 % ; page maigre habillée ; accent de couleur absent du magazine (DA-10) ; couverture non posée (`index.ts:234`).

## 16. Ce que le code ne fait PAS

- Il n'écarte jamais pour une note basse, un avis de l'IA, une rafale ou un flou avec sujet : ces cas vont en réserve, jamais en « écartée ».
- Il ne reconnaît personne : on compte les visages, on ne les identifie pas.
- Il ne lit pas `numeros.modele_couverture` (voir section 18) : le modèle de couverture voulu par le client n'influence ni les candidates ni le gabarit.
- Il ne lit pas le drapeau IA « couverture » d'une photo : `couvIa` est chargé (`selection.ts:126`) mais jamais utilisé. Seul le rang de classement des couvertures compte (`trame.ts:982`).
- Le gabarit de couverture n'est pas choisi parmi les 11 : seulement `CV-01`, `CV-03`, `CV-04` d'abord ; les autres ne servent qu'en repli.
- Il ne retire de l'intérieur que les photos de la 1re proposition de couverture, pas celles des deux autres.
- Les seuils `SIMILAIRE_BITS` (12), `ACTION_GARDE` (3), `PHOTOMATON_GARDE` (6), `ENTORSES_*`, `ENTORSE_PHOTOS_MIN` et le réglage `entorses` sont déclarés mais lus par aucun module du compositeur (recherche faite dans `src` et `scripts`). Une série « photomaton » ne se limite donc pas à 6 poses et « action » ne garde pas 3 photos.
- Les plafonds de photos par double des profils festifs (12 et 16) sont rabotés à 9 et 12 par `Math.min` (`trame.ts:897`).
- Il n'applique ni le plancher 0,45 ni « même scène à 5 min » en v2.1 (chemin v1 seulement).
- Il ne règle pas la finition mat ou brillant, ni le prix.
- Il ne crée aucun texte qui ne soit un fait lu (dates, lieux, titre du client) : le contrôle bloque sinon (D30).

## 17. Pourquoi une photo choisie n'est posée nulle part

Étiquette finale (`index.ts:246-257`) : écartée ; posée ; en couverture ; sinon réserve avec l'une de ces raisons :
1. Pas de place dans N pages (`trame.ts:829`, `:938`) : la taille ne la tient pas à la densité du profil.
2. Presque identique à l'élue d'une série.
3. Faible, floue avec sujet, jugée faible par l'IA, ou sortie par l'atelier.
4. « Proposée en couverture, gardée hors de l'intérieur » (M-10) : photo des propositions de couverture retirée ou non reposée.
5. « Laissée par la composition : aucune double ne la tenait » (P-02), par exemple une candidate sans chapitre (`trame.ts:775` ne retient que celles d'un chapitre), ou un cas de pose : plus de 6 photos sur une page ou 12 sur une double, photo absente de la table, photo en double (`pose.ts:1300-1313`).
6. Gardée par l'atelier mais sans place : raison affichée « Gardée par l'atelier, pas de place cette fois » (`index.ts:255`).

## 18. Où ça se règle

| Réglage | Fichier |
|---|---|
| Seuils de sélection, trame, couverture (`REGLES_COMPO` : plancher, ouverture 0,55, pano 0,78, dpi, chapitres 1 à 8, tailles 4 à 120) | `compositeur/reglagesCompositeur.ts:16` |
| Seuils de la pose (`REGLES_POSE` : pénalités, visages, plis, pages vides, `TOP_K`, zooms) | `compositeur/reglagesCompositeur.ts:63` |
| Seuils v2 (`REGLES_V2` : crans, écart 100 ppp, séries, densité, rythme, taille vendable 24 à 60, chapitre minuscule 4) | `compositeur/reglagesCompositeur.ts:152` |
| Densité, plafond, pleines par profil (`PARAMETRES_PROFIL`) | `compositeur/reglagesCompositeur.ts:216` |
| Réglages de l'éditeur (densité serrée, lieux, entorses, 150 ppp, recadrage normal) | `compositeur/types.ts:198-201` |
| Table du nombre de photos par double | `compositeur/densite.ts:19` |
| Modes de recadrage (chaleur, air, zoom) et seuils tout-le-cadre | `compositeur/recadrageV2.ts:25`, `:49-55` |
| Seuils du contrôle (30 %, 10 %) | `compositeur/controle.ts:19-23` |
| Poids des gabarits : bonus d'origine, perte, pli, répétition | `editeur/outils.ts:14-68` |
| Distance du pli (hypothèse) | `editeur/reglages.ts:22` |
| Gabarits de couverture et leurs cadres | `couverture.ts:101` |
| Mots d'atelier des raisons (réserve, écart) | `compositeur/mots.ts:44` |
| Profils, tailles proposées, paires de polices | `compositeur/fiche.ts:13`, `:149`, `:175` |

Règle de fabrique : un seuil ne change qu'avec un rejeu au banc (`scripts/compositeur-rejeu.ts`) et un oui de Mathias.
