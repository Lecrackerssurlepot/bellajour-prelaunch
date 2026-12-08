# Ce que l'éditeur sait régler, et ce qui lui manque (08/12/2026)

> Demande de Mathias (08/12) : « tout contrôler de l'éditeur », des règles capables de faire un magazine de A à Z
> (tags, gabarits, photos, couleurs, choix du client, et sans choix le plus propre possible). Combien de règles,
> ce qui manque, à quel point c'est réglable par projet. Tout est vérifié dans le code de la branche ce jour-là.

## 1. Les règles en place

**557 règles** au registre (`src/lib/mise-en-page/regles/`, doc générée `docs/moteur/tunnel/REGISTRE.md`).

| Domaine | Codées | Confirmées par Mathias | Hypothèses (écrites, pas codées) | En ombre |
|---|---|---|---|---|
| Sélection | 18 | 9 | 58 | |
| Structure (chapitres, rythme) | 26 | 12 | 74 | 2 |
| Pose (gabarits, recadrage) | 32 | 13 | 56 | 8 |
| Couleur | 21 | 1 | 64 | 2 |
| Couverture | 19 | 7 | 14 | |
| Textes | 23 | 7 | 9 | |
| Typographie | 5 | 2 | 22 | |
| Analyse | 8 | 17 | 10 | |
| Filtres | 0 | 0 | 18 | |
| **Total** | **152** | **68** | **325** | **12** |

Lecture : environ 220 règles agissent vraiment (codées ou confirmées). Les 325 hypothèses sont la matière des cahiers
du tunnel : écrites, jamais jouées. Les plus grands trous : **couleur** (64 hypothèses pour 21 codées),
**typographie** (22 pour 5), **filtres** (rien de codé).

**Les interrupteurs du compositeur** (`ReglagesV2`) : 51 en tout, **50 allumés dans l'éditeur**
(`REGLAGES_EDITEUR`). Un seul reste au banc : « le lieu par le GPS et la vue » (CG-140 à CG-143).

## 2. La chaîne de A à Z, et ce qui la pilote

| Étape | Ce qui décide | Réglable par projet aujourd'hui ? |
|---|---|---|
| Lecture (tags) | lecture locale + lecture IA (26 tags par photo) | non : la lecture IA est refusée hors création libre (`gardeLecture`) |
| Sélection | notes, séries, doublons, réserve (M-09) | non |
| Taille du magazine | pages commandées, sinon la machine | **oui** : `Fiche.taille` |
| Densité (photos par double) | `PARAMETRES_PROFIL` : le profil choisit la moyenne et le plafond | **indirect** : on change le profil, pas le nombre |
| Chapitres et récit | `recit`, `titresJustes` | **en partie** : renommer un chapitre, le pays, les lieux à citer |
| Rythme, pages fortes | `rythme`, `gestesForts` (un geste par chapitre) | non (constantes) |
| Gabarits | classement par note, dessinés d'abord | non |
| Couleurs | accords du catalogue, `budgetCouleur` | **en partie** : l'ambiance (sobre, équilibre, stylisé) |
| Typographie | `typoProfil` (paire par profil et niveau) | non : le niveau graphique est fixé à 2 |
| Couverture | `couvertures*`, titre du client | **en partie** : le titre, le modèle choisi à la commande, les photos de 1re et 4e |
| Textes | lieux, légendes, titres lus | **en partie** : `lieux` |

**Ce que la fiche du projet porte vraiment** (`Fiche`, `compositeur/types.ts`) : thème, nombre de personnes, ambiance,
taille, lieux à citer, photos préférées, occasion, titre et histoire du client, pays, profil, noms de chapitres. Tout le
reste est une constante du moteur, la même pour tous les projets.

## 3. Ce que le client dit, et ce qui en arrive au moteur

Les huit goûts de l'Édition collective (`lib/collectif/goutsEditeur.ts`) :

| Goût | Ce qu'il devrait régler | Aujourd'hui |
|---|---|---|
| Ton (institutionnel / festif) | le thème | **appliqué** (bouton « Appliquer les goûts ») |
| Fond (papier clair / aplats) | l'ambiance des couleurs | **appliqué** |
| Densité (aérée / dense) | photos par double | **affiché, jamais appliqué** |
| Rythme (régulier / contrasté) | rythme et pages fortes | **affiché, jamais appliqué** |
| Les gens (fin du livre…) | la dernière page | **affiché, jamais appliqué** |
| Titres (classique / contemporain) | la paire de polices | **aucun réglage n'existe** |
| Texte (presque pas / légendes / vrai texte) | la place du texte | **aucun réglage n'existe** |
| Chapitres (par moments / un seul fil) | le découpage | **aucun réglage n'existe** |

Deux goûts sur huit agissent. Trois ont un réglage moteur qui existe mais que l'éditeur n'ouvre pas ; trois n'en ont aucun.

## 4. Les tags lus mais jamais utilisés

Sur les 26 tags de la lecture IA qui arrivent au compositeur, une recherche dans `compositeur/` n'en trouve **quatre
qu'aucune décision ne lit** : `insolite`, `texteLisible`, `candidate` (candidate de couverture), et l'ambiance de la
photo (`ambiance` d'IAPhoto). Ils sont payés à la lecture et ne servent qu'à l'affichage.

## 5. Ce qui manque pour « tout contrôler de l'éditeur »

Par ordre d'effet sur le résultat :

1. **Le moteur ne lit aucun réglage de projet.** Ses 50 interrupteurs et ses seuils sont les mêmes pour tous. La fiche
   du projet (lot 1, 08/12) calcule riches, aérées, folles, déposants, photographe : le compositeur ne la lit pas encore.
2. **La densité se règle par le profil, pas par un nombre.** Pour Agicap (riches à 5 ou 6, 20 % d'aérées), il faut un
   réglage qui passe avant `PARAMETRES_PROFIL`.
3. **Les goûts du client ne pilotent que deux choses sur huit** (section 3).
4. **Les gens ne sont pas comptés** : `PhotoCompo` n'a ni déposant ni appareil. L'équité entre participants et la part
   du photographe sont donc impossibles à appliquer.
5. **La lecture IA est fermée aux éditions** (`gardeLecture`), et son budget n'est pas un réglage.
6. **La couleur et la typographie sont les domaines les moins écrits** (64 et 22 hypothèses).
7. **Ce qui n'existe pas du tout** : couleur de marque (logo), double blanche en fin, message de la dernière page,
   niveau graphique par projet, quantité de texte.

## 6. Ce qu'on peut modifier : le lot 2, « le projet pilote le moteur »

Une seule entrée nouvelle au compositeur, `projet` (facultative) : **absente, le magazine sort à l'octet comme avant**
(le harnais le tient, comme pour chaque réglage depuis le 18/11). Présente, elle passe AVANT les constantes, et
chaque valeur montre sa source dans l'éditeur (client, atelier, machine, défaut), corrigeable d'un clic.

Dans l'ordre :

- **2a. Brancher ce qui existe déjà** : densité, rythme et pages fortes, dernière page (les trois goûts affichés),
  plus le nombre de pages fortes (`GESTES_PAR_CHAPITRE`) et le niveau graphique (fixé à 2).
- **2b. La densité en nombres** : riches, aérées et leur part (la fiche du lot 1) passent avant le profil.
**Fait le 08/12 au soir (2a et 2b, sur branche)** : `EntreeCompo.projet` et le réglage `projet` (CG-170 à CG-173,
`compositeur/projet.ts`) ; la carte « Réglages du projet » laisse l'atelier choisir Photos, Rythme, Dernière page et Niveau
(« Auto » = le client, sinon la machine) ; seules les valeurs DITES partent au moteur (`projetMoteur`). Le réglage reste ÉTEINT
dans l'éditeur jusqu'au oui de Mathias sur la planche `design-explorations/projet-pilote-2026-12-08/PROJET-AVANT-APRES.jpg`
(banc : `scripts/magazine-a-z.ts --editeur --projet '<json>' [--pages N]`). Projet absent, vide ou réglage éteint = sortie à l'octet.

- **2c. Les gens** : déposant et appareil dans `PhotoCompo`, plafond par déposant, part du photographe (30 %, 20 % au moins).
- **2d. Les goûts sans réglage** : texte (mots), chapitres (un seul fil), titres (classique ou contemporain).
- **2e. Les quatre tags inutilisés** : `candidate` pour la couverture, `insolite` pour les pages fortes, `texteLisible`
  pour ne pas poser de titre sur un texte.

Chaque marche se joue d'abord au banc (`scripts/magazine-a-z.ts`), avant / après sur Madère et une édition, et ne
s'allume dans l'éditeur qu'après ton oui sur planche, comme CG-144 et CG-145.
