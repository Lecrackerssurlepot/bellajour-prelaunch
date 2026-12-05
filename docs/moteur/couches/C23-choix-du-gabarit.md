# C23 · Le choix du gabarit, la bibliothèque des épingles, le niveau graphique

Couche née le 01/12/2026, après la revue DA d'un voyage réel : la même pleine page partout (E-S1 sur 14 pages de 32), une photo forte
en vignette, une statue cachée sous une photo posée par-dessus. Mathias : un magazine qui ne se répète pas, la meilleure photo en grand,
et un curseur « à quel point c'est graphique ».

**Statut : sur branche (`feat/madere-retours-da`), PAS en prod.** Tout joue derrière le réglage `niveauGraphique` (`ReglagesV2`),
ABSENT par défaut : sans lui, le magazine est celui d'avant à l'octet (harnais). Deux choses changent SANS le réglage :
- la faute dure « sujet caché » (CG-07) au contrôle, et sa ligne au journal de la pose ;
- le lieu du voyage (DA-22) : une seule région lue nomme le voyage (voir plus bas).

## 1. Les étiquettes (`src/lib/mise-en-page/etiquettes.ts`)
Lues sur les cadres seuls, mémoïsées, pour TOUT gabarit (dessiné, généré, bibliothèque) :
- **niveau 3** : chevauchement de photos, rotation, texte posé sur une photo, fond plein (`Template.fond` ou un aplat ≥ 50 % d'une page) ;
- **niveau 2** : un cadre hors de la grille 6 × 6, blanc tournant, bandeau (rapport ≥ 2,2), aplat partiel, bord, ombre, coins, titre géant ;
- **niveau 1** : tout le reste (grille alignée).
- **reconnaissable** : niveau 3, titre géant, petite photo seule (< 25 % de la page) ou bandeau très allongé (≥ 2,5).
Répartition au 01/12 (niveaux 1/2/3, reconnaissables) : dessinés 23/25/24/32, bibliothèque 208/144/144/230 depuis les textes remis sur photo (figée au harnais ; 231/158/107/205 avant).

## 2. La bibliothèque (`src/lib/mise-en-page/bibliotheque/`)
`donnees.ts` est GÉNÉRÉ par `scripts/gabarits-pinterest-vers-moteur.ts` depuis la bibliothèque Pinterest validée (hors git, seule notre
géométrie relevée entre au dépôt, jamais une image) et les ossatures. Un gabarit par TYPE (`typeDeGabarit`), les autres membres en
variantes (`~V…`). `non` exclu ; `partiel` entre sans son effet (grain, noir et blanc, duotone, collage, découpe, photo dans la lettre,
pellicule : retirés et nommés). Doublons des gabarits existants écartés par la clé de type. Chaque entrée porte : l'origine `epingle` et
ses codes V, les besoins en photos (nombre, orientation, plage de proportions, rôle), des zones de texte facultatives par forme, un fond
par RÔLE seulement (`+f` : la version avec fond ; le gabarit marche avec et sans), le ton et la forme, le niveau, l'indicateur
reconnaissable. Comptes : 496 entrées (demi-pages 330, pli 78, pages 46, ossatures 42), 152 partielles (186 avant les textes remis sur photo) ; 269 exclues (159 sans photo,
34 à plus de 6 photos, 27 photos confondues, 18 illisibles, 17 « non », 7 chevauchant la photo du pli, 6 chevauchements, 1 à plus de 12) ;
250 hors lot (couvertures, affiches) ; 50 types doublons d'existants.
**Textes sur photo et verticaux (01/12 après-midi).** Les textes posés sur une photo dans l'épingle y restent (`CadreBib.sur: "photo"`) :
172 textes sur 128 entrées, dont 55 remis (ils étaient déplacés hors de la photo). Les titres verticaux (±15° de 90°) restent verticaux
(`CadreBib.vertical`, x/y/l/h = l'empreinte ; `cadreDe` en fait un cadre couché tourné) : 33 textes sur 23 entrées. Les ids n'ont pas bougé
(les clés se calculent sur l'ancienne géométrie). Un titre en biais (60°, −75°) reste posé droit. L'export sait déjà tourner un texte
(IDML `ItemTransform`, PDF `rotation`, comme les légendes ±90° de l'annexe, D28 FIDÈLE) ; aucun essai Affinity dédié n'a été refait.
Un texte sur photo n'est posé que sur des cases FROIDES (CG-14), sinon il glisse, sinon il n'est pas posé.
La bibliothèque n'entre PAS dans `candidats` (le tiroir de l'éditeur ne change pas) : seul le compositeur la propose, sous le réglage.

## 3. La liste ordonnée (`compositeur/choixGabarit.ts`, `REGLES_CHOIX`, au registre : `regles/choixGabarit0112.ts`)
Appliquée dans cet ordre ; une règle dure écarte, la note départage, le dernier recours relâche.

| Règle | Force | Ce qu'elle dit | Pourquoi |
|---|---|---|---|
| CG-01 | jamais | autant de cadres que de photos, la bonne portée | un cadre vide se voit |
| CG-02 | relâchable | aucune photo à contre-sens ; la plage de proportions du cadre | une verticale rognée en paysage n'est plus verticale |
| CG-03 | relâchable | niveau du gabarit ≤ réglage (l'ouverture voulue passe) | c'est le curseur de Mathias |
| CG-04 | relâchable | marges et gouttières constantes ; pas de trou blanc dans le bloc (DA-5) | une marge qui change se voit comme une erreur |
| CG-05 | jamais | aucun visage, aucune personne coupés ou cachés | la première faute vue sur un tirage |
| CG-06 | jamais | la zone importante entamée au plus de `ZONE_ENTAMEE_MAX` | ce qui compte, c'est ce qu'on coupe (M-29) |
| CG-07 | jamais | une photo par-dessus ne tombe que sur des cases FROIDES, hors zone et visages ; sans carte de chaleur, refus | jamais un sujet caché |
| CG-08 | relâchable | la mieux notée au plus grand cadre ; une forte (≥ 0,8) jamais sous un cinquième de page | la meilleure se voit la première |
| CG-09 | préférence | les rôles de la trame (pleine, pli, héros) | la trame a décidé du rythme |
| CG-10 | relâchable | pas sur la planche voisine, pas deux fois en trois, 4 par 48 pages ; les pleines pages comptent | la répétition rend mécanique |
| CG-11 | relâchable | un reconnaissable une fois au plus ; un quart des planches au plus | un gabarit qu'on remarque, on le remarque deux fois |
| CG-12 | préférence | entre admissibles, la meilleure note de la pose | la photo la moins rognée gagne |
| CG-14 | jamais | un texte sur une photo ne tombe que sur des cases FROIDES (seuil de CG-07), jamais sur un visage ni la zone ; sinon il glisse vers la zone calme la plus proche (`GLISSEMENT_MAX_MM`), sinon il n'est pas posé et la trace le dit | un titre ne cache jamais le sujet |
| CG-15 | préférence | avant de changer de gabarit, son MIROIR (`@R1.m`) : essayé juste après le candidat qui garde une faute dure, et dans le classement à la note + `PEN_MIROIR` | la même forme retournée garde l'intention |
| CG-13 | préférence | dernier recours : la répétition cède, puis CG-08, CG-04, CG-03, CG-02 ensemble (un point par règle enfreinte) ; si toutes les formes ouvertes laissent une faute dure, la forme qui en laisse le MOINS gagne | mieux vaut une forme un peu moins juste qu'une faute qui se voit |

Sans carte de chaleur (photo jamais mesurée) : toute superposition sur elle est REFUSÉE (CG-07), la forme suivante est prise.
Depuis CG-15, le miroir d'un gabarit de la bibliothèque est essayé en tant que tel (pas celui d'un dessiné ni d'un généré). Le fond n'est
JAMAIS décidé par la machine : il reste à l'atelier (le réglage, ou `colorerFond`).

### Seuils, tous À CONFIRMER PAR MATHIAS (`REGLAGES_CHOIX`, `REGLAGES_ETIQUETTES`, `TOLERANCE_RAPPORT_BIB`)
NOTE_PHOTO_FORTE 0,8 · PART_PAGE_PHOTO_FORTE 0,2 · AIRE_PLUS_GRAND 0,95 · PERTE_CONTRE_SENS_MAX 0,35 · TOLERANCE_MM 0,6 ·
CHALEUR_FROIDE_MAX 3 · ZONE_CACHEE_MAX 0,01 · ZONE_ENTAMEE_MAX 0,1 · EMPLOIS_MAX_RECONNAISSABLE 1 · PART_MAX_RECONNAISSABLES 0,25 ·
PEN_ORIENTE 5 · GLISSEMENT_MAX_MM 40 · GLISSEMENT_PAS_MM 2 · RETRAIT_TEXTE_PHOTO_MM 2 · PEN_MIROIR 0,05 ; étiquettes : bandeau 2,2, bandeau reconnaissable 2,5, petite seule 0,25, texte sur photo 0,3, fond plein 0,5, blanc
tournant 0,4 ; bibliothèque : tolérance de proportions 1,1.

## 4. Ce que la trace en garde
`ResultatCompo.gabarits` puis la trace (`doubles`, fiche C24) : pour chaque partie posée, le gabarit retenu, sa raison, son niveau et les
deux suivants avec la règle qui les a écartés, en mots simples (`enMotsSimples`).

## 5. Le lieu du voyage (DA-22, actif par défaut)
`lieuDuVoyage` (fiche.ts) : titre saisi > lieu corrigé à la main (même hors v2) > UNE seule région lue > pays. Appelé dans
`depuisEditeur.ts` (le voyage) et `index.ts` (le mot-titre). Ce qui change : le mot-titre de la page 1 et de la couverture, et le « Où » de
la page Analyse, pour un voyage dont toutes les photos sont dans une seule région.

## 6. Les réglages d'un gabarit (`src/lib/mise-en-page/reglagesGabarit.ts`, 01/12 après-midi)
« Un gabarit = une ossature + des réglages. » `reglerGabarit(template, reglages)` est pur : réglages absents ou neutres = le MÊME objet.
- **miroir** : une page, bord par bord (la marge intérieure reste intérieure) ; une double, symétrie autour du pli et fonds échangés. Un texte
  tourné garde son sens de lecture.
- **fond par côté** (`gauche`, `droite` ; sur une page, la clé est `droite`) : `aucun` (retire aussi le décor de ce côté), `couleur` (le rôle du
  gabarit, sinon le fond relevé de l'épingle, sinon `aplatSourd`), `inverse` (`nuit`, textes hors photo en `blanc`). Un texte qui ne se lit plus
  sur la couleur passe à la meilleure entre encre et blanc (contraste 4,5).
- **textes par zone** (`t<n>`, zones de `zonesTexte(t)`) : présent ou non, taille 70 à 150 % au pas de 5 (plancher 6 pt), plan devant ou
  derrière les photos, décalage ±10 mm au pas de 1, vertical.
- **marges : PAS un réglage.** CG-04 exige des marges constantes, elles sont en dur dans `geometrie.ts` et toute la grille en dérive.
Encodage dans l'id, sans migration : `<base>@R1.<segments>` (`m`, `fg<a|c|i>`, `fd<a|c|i>`, `t<zone>[n][s%][b|f][x][y][v|h]`), canonique ;
`templateParId` le relit partout (écran, sauvegarde, IDML, PDF). Ce qui ne peut pas être tenu est rendu par `reglerGabaritAvecBilan` (`nonTenus`).
Geste de l'éditeur : `reglerGabarit { plancheId, cible, reglages | null }` (annulable, invariants : photos et ordre, même base, autres planches).
`colorerFond` traite déjà un seul côté d'une double.

## 7. L'écran « Gabarits » (à faire, rien d'écrit côté écran)
Lister et filtrer : `listerBibliotheque(filtres)` (famille, portée, nombre de photos, niveau, ton, forme, texte sur photo, variantes ;
`TONS_RELEVES`, `FORMES_RELEVEES`). Fiche : `ficheBibliotheque(id)` (sources, effets retirés, besoins, zones de texte et leurs bornes, fond
relevé, étiquettes, variantes, template). Appliquer : `choisirGabarit` (ou `idRegle(id, reglages)`). Régler : le geste `reglerGabarit` ;
lire : `reglagesDeDisposition` ou `reglagesDeId`. Bornes : `BORNES_REGLAGES`. Planches filaires : `rejeu/catalogue-gabarits/` (hors git),
dont `REGLAGES.jpg` (cinq gabarits sous les sept réglages).

## 8. Les règles de goût (banc A/B du 03/12, `REGLES_GOUT`, réglage `gout`, éteintes par défaut ; CG-16, CG-20, CG-21 allumées dans l'éditeur le 04/12/2026, oui de Mathias)
Nées du banc A/B (`scripts/banc-ab.ts`, sorties hors git dans `design-explorations/banc-ab-2026-12-03/`, `RESULTATS.pdf`). Chacune ne
joue que si son id est dans `ReglagesV2.gout` (sous `niveauGraphique`) ; absentes, vide ou inconnues : le magazine est le même à l'octet
(harnais, et empreintes du banc de Madère et du voyage en famille relevées avant et après : identiques).
- **CG-16** pas de blanc mort (`blancMort`, mesure pure calée sur les 4 refus du DA, 20 doubles sur 20 ; `VIDE_MIN_SANS_TEXTE` n'est calé
  que sur une double : risque de sur-ajustement). Dans la pose, une page morte pèse `POIDS_BLANC_MORT` (un quart) de faute dure : compté
  pour une faute entière, il faisait choisir des formes plus coupées (fautes du contrôle 10 > 13 sur un voyage). Banc : +19, +23, -9 sur
  Madère, +2 sur le voyage en famille, aucune faute de plus : **gagne sur un seul voyage, non généralisée**.
- **CG-17** colorer la page morte (M-07 étendu) : écartée (juge : 1 gagne, 2 perdent, 3 égales ; la teinte pâle est lue comme du blanc).
- **CG-18** la photo forte deux fois plus grande que la suivante : presque sans effet (CG-08 le fait déjà).
- **CG-19** une ouverture de chapitre sur deux libre : les ouvertures pareilles baissent (4 > 2, 7 > 4), mais les doubles perdent (-11, -4)
  et une personne passe sur le pli : écartée.
- **CG-20** la teinte PROFONDE de la photo au lieu de la pâle pour M-07 (`teinteProfondeDe`, trame.ts) : +5 et +2 sur deux doubles, trop
  peu pour conclure.
- **CG-21** le texte de la double sur la page peu imprimée : aucune double changée sur les deux voyages.
Le juge : gpt-5.4, étalonné sur les 20 doubles du DA (15 verdicts sur 20, aucun refus manqué, corrélation du score 0,90) ; critères fiables :
hiérarchie, blanc, fond, tenue. Seuils de départ : `REGLAGES_BLANC`, `REGLAGES_GOUT` (choixGabarit.ts), `REGLAGES_TEINTE_PROFONDE`.

## 9. La suite : les accords photos ↔ gabarits (CG-22 à CG-27)
La table d'accords, la pleine page obligatoire, les couleurs et le retour vivent dans la fiche [C25](C25-accords-photos-gabarits.md).

## 10. Le sujet reste entier (CG-28, 02/12)
Retour de Mathias sur le banc A/B : un sujet coupé est éliminatoire (paires 2, 3, 11, 12, 24).

La cause, prouvée au banc (`scripts/banc-recadrage.ts`) :
- La zone importante vient de la carte de chaleur. Le ciel, un mur lisse, l'eau calme n'y votent pas.
- Elle tombe donc bas, ou sur une texture (reflets, piquants). La tête d'un oiseau, le haut d'un bâtiment, une ligne de ville restent dehors.
- Le recadrage CENTRAIT cette zone : il retirait le haut de la photo.
- Rien ne bornait ce qu'on retire quand aucun visage ne dit où est le sujet (M-29 a retiré la borne).
- La faute « sujet entamé » ne voit que la zone de chaleur. Quand elle se trompe, rien n'est compté.
- Quand elle est comptée, la pose garde la forme la moins fautive : rien ne déformait ni n'échangeait un cadre.

La règle, en v2.1 seulement (réglage `recadrage`, ce que compose l'éditeur). Active par défaut : c'est un défaut corrigé.
Seconde passe du 02/12 : la première rétrécissait des cadres et laissait du blanc (« utiliser plus d'espace »), et changeait de forme
pour des photos que rien ne disait coupées (le phare à fond perdu). Elle est refaite ainsi :
- Le sujet est TOUCHÉ quand la zone lue par l'éditeur (visages + saillance) est entamée par le haut, la gauche ou la droite de plus de
  `LUE_ENTAMEE_TOLERANCE` (le bas, souvent le sol, ne compte pas), ou quand tout le cadre compte (N-57). Sinon, rien ne bouge.
  Sans zone lue (zone de la seule chaleur), la borne de surface décide seule.
- (a) Touché et sans visage connu : la coupe verticale se prend surtout en bas (`PART_DU_HAUT`) et, en largeur, la fenêtre garde le plus
  de la zone lue que l'air de la zone permet (`recadrageSujetLu`). Un cadrage centré qui tenait la zone lue ne bouge pas.
- Au-delà de `retraitMaxSansSujet` (34 % d'un format courant, 25 % d'un très large ou très haut) la photo est SERRÉE : (b) le cadre
  grandit dans le blanc (`CADRE_CROISSANCE_MAX`) ou prend sur le voisin de SA rangée ou colonne, qui cède au plus `VOISIN_CEDE_MAX` sans
  dépasser sa propre borne : le bloc garde ses bords, la gouttière reste (`cadreSouple`). **Un cadre n'est jamais rétréci.** Refusé si
  un voisin y perd un visage ou si un trou blanc s'ouvre.
- (c) Sinon la photo s'échange avec un autre cadre, seulement si l'échange n'abîme ni visage, ni personne, ni cœur de zone, ni
  définition (`echangerPourLeSujet`).
- (d) Sinon la pose prend une autre forme, mais une forme qui garde un sujet de plus ne passe devant que si aucune de ses pages ne
  s'imprime moins (`COUVERTURE_CEDEE_MAX`, 5 points). La forme est jugée APRÈS l'ajustement M-31 qu'elle subira (le trou blanc qu'il
  ouvre compte au choix).
- La faute dure « recadrage sans sujet connu » : au-delà de `seuilFauteSansSujet` (34 % ; 25 % seulement quand tout le cadre compte),
  sujet touché, hors paysage en plan large sans personne (`vueLarge`, lecture IA). Une seule faute par photo : si P-14 ou M-29 la
  comptent déjà, CG-28 ne la recompte pas.
- La boîte d'un visage monte de `VISAGE_CRANE` de sa hauteur (le crâne), en plus de l'air de P-14.

Ce que la seconde passe ne tient pas (banc du 02/12, `recadrage-02-12/passe2/`) :
- L'otarie (planche 13) : trois photos (0,52, 2,16, 2,16) ne pavent pas la page gauche sans blanc ni coupe. Le seul gabarit qui la
  gardait imprimait la page à 47 % au lieu de 79 %. La tête du kookaburra est rendue, l'otarie reste coupée (faute P-14 comptée).
- L'homme sur le rocher (planche 10) : une verticale en pied dans le seul cadre paysage de la double ; sa tête est visible, il est coupé
  aux cuisses (P-14 comptée). Il faut un cadre vertical : c'est la trame (ou CG-27) qui doit le prévoir.
- La tête de l'homme à table : `VISAGE_CRANE` à 0,3 rend le front, pas tout le crâne ; à 0,6 la pose choisissait ailleurs une page presque vide.
- Le haut du selfie (ligne de ville) dans un bandeau 2,54 : les visages sont en bas, la ville en haut ; rien ne situe la ville.

Ce qui manque, dit tel quel :
- Aucune donnée ne situe le sujet d'une photo sans visage (animal, bâtiment) : ni boîte, ni point. La lecture IA dit « animal », pas où.
- Aucune donnée ne repère un passant coupé au bord (le détecteur de visages ne l'a pas vu, la lecture ne compte que les personnes du sujet).

Seuils à faire valider par Mathias : `RETRAIT_MAX_SANS_SUJET`, `RETRAIT_MAX_TRES_LARGE`, `LUE_ENTAMEE_TOLERANCE`, `PART_DU_HAUT`,
`CADRE_CROISSANCE_MAX`, `VOISIN_CEDE_MAX`, `POIDS_AVEUGLE_REPARABLE`, `POIDS_SERRE`, `COUVERTURE_CEDEE_MAX`, `VISAGE_CRANE`.

## 11. La place des photos (CG-29 à CG-32, 02/12 soir, réglage `place`)

Retours de Mathias sur le banc A/B (`REPONSES-MATHIAS-02-12.md`). Réglage `ReglagesV2.place`, allumé dans l'éditeur (`REGLAGES_EDITEUR`),
éteint ailleurs : sans lui (ou sans le recadrage v2.1), le magazine d'avant à l'octet (harnais). Géométrie pure dans
`compositeur/place.ts`, seuils dans `REGLES_PLACE` (`reglagesCompositeur.ts`), tous à faire valider par Mathias. Au registre :
`regles/place0212.ts`.

- **CG-29, une personne en pied a son cadre vertical.** Cause (planche 10, variante plein écran) : la recette « pleine et libre » met la
  pleine page d'un côté et entasse de l'autre deux panoramas 2,16 et une verticale à personne ; sur 433 formes de page, aucune ne lui
  donne un cadre vertical sans réduire les panoramas en vignettes. Dans l'ordre : (1) la trame paie `PEN_PAGE_EN_PIED` pour une telle
  page EN FACE D'UNE PLEINE (`pageSansCadreVertical` ; sans pleine en face, l'autre recette posait les panoramas en vignettes de 22 cm²,
  pire) ; (2) échange avec le cadre vertical d'une autre photo, si les deux restent saines ; (3) recherche parmi tous les candidats d'un
  cadre vertical, prise si moins de fautes dures et aucune page moins imprimée ; sinon faute dure « personne en pied coupée ».
- **CG-30, un paysage large jamais dans le plus petit cadre** (cadre « détail » des accords, `AIRE_DETAIL`) : échange avec une photo de
  détail, puis formes « deux pages » où le paysage partage sa page avec une photo au plus, prises sans faute dure de plus ni page moins
  imprimée ; reste = signal « paysage en vignette ».
- **CG-31, taille minimale** `PART_MIN_CADRE` (10 % de la page) : le cadre grandit SANS se déformer dans la place libre, jamais posé
  sur une autre photo ; sinon il pèse `POIDS_PLACE` au choix ; reste = signal. Pas sur une page de titre, une respiration, la page 1
  ni la dernière.
- **CG-32, les cadres prennent la place** : une bande vide de `BANDE_VIDE_MIN` en haut ou en bas d'une page, sans texte posé ni prévu,
  est prise par les cadres qui tiennent TOUT le bord du bloc, du même pas, tant que chaque photo reste saine, qu'aucun côté protégé
  (M-31) n'est rogné davantage et que chaque cadre garde son sens (une horizontale ne devient pas une verticale recadrée). Les deux pages d'une même forme dont
  les blocs s'alignaient grandissent du même pas (le plus petit). L'échange CG-29 / CG-30 exige aussi que chaque photo ne perde pas plus
  que sa borne de recadrage. Mêmes pages exclues.
- La place ne départage deux formes que si la gagnante n'a ni plus de fautes du contrôle, ni plus de souci (CG-28), ni une page moins
  imprimée ; les formes qu'elle ajoute ne retiennent pas la règle de répétition de céder.

Ce qui n'est pas tenu (banc du 02/12 soir, `design-explorations/banc-ab-2026-12-03/place-02-12/`, `mesures-place.md`) :
- Paire 13 (planche 19) : la ligne de ville reste dans le plus petit cadre (83 × 40 mm). Toute forme qui lui donne un cadre plus grand
  porte 5 fautes dures au lieu de 3 (personne coupée, zones entamées de 35 à 53 %) ; la lecture la tague `lieu` / `large`, rôle
  `vue_ensemble`. Signal CG-30 et CG-31.
- Planche 10 en plein écran : l'homme est entier (pleine page verticale à droite), mais la pleine qu'il prend décale la suite : à la
  planche 12, une photo perd 38 % de sa zone (faute nouvelle), deux autres fautes disparaissent (planches 10 et 14).
- Les cascades : changer une forme change les comptes de répétition des planches suivantes (variante « tous », planche 26 : page
  droite 85 → 67 %).

## 12. La géométrie des cadres (CG-33 à CG-36, 02/12 nuit, réglage `geometrie` ; allumé dans l'éditeur le 04/12/2026, oui de Mathias)

Règles du maquettiste du 02/12 (MQ-N01 à MQ-N06), lues sur les paires du banc de la place. Réglage `ReglagesV2.geometrie`, qui ne joue
qu'avec `place` et le recadrage v2.1 ; il était allumé NULLE PART jusqu'au 04/12 ; depuis, allumé dans l'éditeur (`REGLAGES_EDITEUR`), oui de Mathias ; `scripts/banc-geometrie.ts`
le joue. Sans lui, le magazine d'avant à l'octet (harnais). Géométrie pure dans `compositeur/geometrie.ts`, seuils dans `REGLES_GEOMETRIE`
(`reglagesCompositeur.ts`), TOUS des réglages de départ à faire valider par Mathias. Au registre : `regles/geometrie0212.ts`.

- **CG-33, le cadre du héros se cale sur sa photo** (MQ-N01, MQ-N02). Perte de rapport = 1 − petit rapport / grand rapport (bandeau
  voulu exempté au-delà de `BANDEAU_RAPPORT`). Quand le plus grand cadre fait perdre plus que `PERTE_SOUPLE` à sa photo, la gouttière qui
  le sépare de ses voisins se déplace (`deplacerGouttiere`) : toute sa colonne ou sa rangée grandit, celle d'en face rétrécit du même pas,
  jamais à cheval sur le pli. Le calage est gardé s'il gagne au moins `GAIN_MIN`, laisse chaque voisin à `MODULE_MIN_MM`, à sa taille M-08,
  à `PART_MIN_CADRE`, sous `PERTE_DURE`, sans texte recouvert, et si le héros en sort SAIN (aucun visage ni personne coupés, zone sous
  `ZONE_ENTAMEE_MAX`, jamais aveugle). Il se fait AVANT les échanges : un héros qui tient son cadre ne le cède plus à un paysage (CG-30).
  Au score, chaque point au-delà du plafond souple coûte `POIDS_PERTE`.
- **CG-34, ni alignement cassé ni « presque aligné »** (MQ-N04, MQ-N05). Deux bords homologues de la même page : alignés sous `ALIGNE_MM`,
  « presque alignés » jusqu'à `PRESQUE_MM`. Une croissance CG-31 ou CG-32 qui casse un alignement ou en crée un presque n'a pas lieu ; un
  cadre plié par M-31 se pose contre un bord de sa case (`ancrer`) quand le centre le laisse presque aligné, sauf si l'ancrage ouvre un trou
  blanc que le centre n'ouvrait pas. Les presque-alignés des gabarits eux-mêmes restent un signal.
- **CG-35, le blanc du pied a un rôle** (MQ-N03). Une bande sans photo ni texte posé de `BANDE_PIED_MIN` de la hauteur utile, après CG-32 :
  (1) une photo de la réserve, même chapitre et même moment, couchée (`REPRISE_RAPPORT_MIN` à `REPRISE_RAPPORT_MAX`), jamais faible, la
  rejoint (magazine reposé, gardé seulement sans faute dure de plus, si la bande disparaît et si la photo du plus grand cadre de la double y reste la plus grande, `REPRISE_ESSAIS_MAX`) ; (2) sinon le bloc se
  recentre, marge du bas plus grande de `RECENTRE_BAS_MM` (MEP-016 retenu contre la formule inverse du maquettiste), les deux pages d'une
  double alignées bougeant du même pas. Le reste est un signal.
- **CG-36, une vue ne finit pas en bande résiduelle** (MQ-N06, paire 13). Un cadre couché de `RESIDUELLE_RAPPORT` ou plus, sous
  `RESIDUELLE_PART` de la page, à côté d'une verticale de `VERTICALE_RAPPORT`, pèse `POIDS_PLACE` au choix quand une vue large (CG-30) y
  est posée ; si aucune forme de sa double ne l'en sort, elle passe sur la double voisine du même chapitre (magazine reposé, gardé seulement
  sans faute dure de plus et si la photo du plus grand cadre de la double qui la reçoit y reste la plus grande). La première version élargissait aussi la vue ouverte au recadrage de CG-28 (une ville en plan large sans
  personne = aucun sujet à garder) : au banc, deux sujets entamés de plus à Madère (double 15). Retiré : la vue garde toute la garde du sujet.
- Le recentrage CG-35 TRANSLATE les cadres sans refaire leur recadrage (refaire celui d'un cadre plié par M-31 coupait la personne
  qu'il gardait : « personne coupée » au banc, double 12, variante tous).

Ce qui n'est pas tenu (banc du 02/12 nuit, `design-explorations/banc-ab-2026-12-03/geometrie-02-12/`, `mesures.md`) : aucune variante ne
gagne de faute dure, aucune double non plus ; mais :
- La ville en vignette (joelle, planche 19) reste à 83 × 40 mm sous la verticale (signal CG-36) : la seule double voisine qui la prend sans
  faute de plus réduisait à une bande le panorama qui la commandait ; la garde du plus grand cadre l'a refusée.
- Joelle, planche 14 (témoin) : la page gauche garde 64 mm de blanc au pied, sous `BANDE_PIED_MIN` (65,5 mm) : ni reprise ni recentrage.
- La perte de rapport MOYENNE monte un peu à Madère (10 → 10,3 % en témoin) : le héros gagne, son voisin perd ; la perte maximale baisse
  (41,1 → 33,8 %).

## Tests
`scripts/verif-mep-choix-gabarit.ts` et `scripts/verif-mep-reglages-gabarit.ts` (dans `verif-atelier.ts`). CG-28 : section 8 du premier ;
CG-29 à CG-32 : section 9 (`verifierPlace`) ; CG-33 à CG-36 : section 10 (`verifierGeometrie`, dont l'octet identique sans la clé).
Bancs : `scripts/banc-place.ts`, `scripts/banc-geometrie.ts`.

## Historique
- 01/12/2026 : couche créée (branche `feat/madere-retours-da`), rejouée sur un voyage réel en A, D, E (niveau 2), F (niveau 3).
- 01/12/2026 après-midi : textes remis sur photo et verticaux, réglages d'un gabarit (`@R1.`), CG-14 et CG-15, geste `reglerGabarit`, contrat de l'écran.
- 03/12/2026 : banc A/B des doubles, règles de goût CG-16 à CG-21 éteintes par défaut (section 8), `Poseur.variantesDePlanche`, `composerAvecTrame`.
- 02/12/2026 : CG-28, le sujet reste entier (section 10), rejoué sur le banc A/B (`design-explorations/banc-ab-2026-12-03/recadrage-02-12/`, hors git).
- 02/12/2026 (seconde passe) : plus aucun cadre rétréci, le voisin cède sa place, forme jugée après M-31, sujet « touché » par la zone lue, faute seulement au-delà de 34 % hors paysage large, crâne au-dessus des visages (`passe2/`).
- 02/12/2026 (soir) : CG-29 à CG-32, la place des photos (section 11), réglage `place` allumé dans l'éditeur, rejoué sur les deux bancs dans les six variantes (`place-02-12/`).
- 02/12/2026 (nuit) : CG-33 à CG-36, la géométrie des cadres (section 12), réglage `geometrie` éteint partout, rejoué au banc (`design-explorations/banc-ab-2026-12-03/geometrie-02-12/`, hors git).
