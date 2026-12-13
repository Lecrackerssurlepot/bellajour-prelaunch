# La méthode du moteur de composition

> Passation du 11-12/12/2026 (conversation de cadrage hors dépôt), relue et corrigée contre `origin/main` le 12/12.
> **À lire avant toute séance sur le moteur.** Décision : D38 (`docs/DECISIONS.md`), **tranchée le 13/12/2026** (Phase 1 close).
> Les mentions **[proposé]** datent du 12/12 : elles sont entrées dans la feuille de route que Mathias a approuvée (plan du 12/12, Phase 1 du 13/12).

## La feuille de route : où on en est, quoi faire ensuite

On ne développe plus « par-ci par-là ». On suit cette liste dans l'ordre, une case à la fois.
Une case n'est cochée que quand sa sortie existe. **La case en cours : 3.**

| # | Case | Qui | Où | Sortie attendue | État |
|---|---|---|---|---|---|
| 0 | Enregistrer la méthode, la décision, les tickets | Claude | dépôt | ce fichier, D38, T-223 à T-234 | fait le 12/12 |
| 1 | Phase 1 : valider les 8 étapes | Mathias, avis de Claude | Notion | chaque étape en 2 lignes (rôle + sortie), sans chevauchement ; les 3 questions ouvertes tranchées | fait le 13/12 |
| 2 | Écrire la décision de la Phase 1 | Claude | `docs/DECISIONS.md` | D38 « tranchée », les 8 étapes figées | fait le 13/12 |
| 3 | **Installer la base sur l'éditeur : la traversée** | Claude (mode Plan d'abord) | dépôt | sur UN vrai projet, le résultat du moteur actuel rangé dans les huit paquets de `contrats.ts` et montré étape par étape, sans changer aucune décision ; le rapport de ce qui n'entre pas | **en cours** |
| 4 | Poser le filet et le garde-fou | Claude (mode Plan d'abord) | dépôt, T-234 | (a) le corpus de référence : `npm run golden`, 15 à 20 projets figés (le projet de la traversée est le premier), branché à la CI ; (b) le garde-fou : à chaque PR, chaque module déclare son étape et aucun ne lit une étape d'après | à faire |
| 5 | Étape 1 Lecture : les huit portes (voir plus bas) | les deux | Notion puis dépôt | étape « posée » | à faire |
| 6 | Étape 2 Tri : les huit portes | les deux | idem | étape « posée » | à faire |
| 7 | Étape 3 Récit | les deux | idem | étape « posée » | à faire |
| 8 | Étape 4 Assortiment | les deux | idem | étape « posée » | à faire |
| 9 | Étape 5 Annonce des textes | les deux | idem | étape « posée » | à faire |
| 10 | Étape 6 Mise en page | les deux | idem | étape « posée » | à faire |
| 11 | Étape 7 Habillage | les deux | idem | étape « posée » | à faire |
| 12 | Étape 8 Revérification | les deux | idem | étape « posée » | à faire |
| 13 | Critère d'arrêt | Mathias | atelier | 3 à 5 magazines d'affilée sans règle nouvelle | à faire |

**Ordre des cases 3 et 4 inversé le 13/12 (oui de Mathias).** La traversée ne change aucune décision du moteur : elle n'a pas besoin du
filet, et elle montre tout de suite ce que chaque étape rend sur un vrai projet. Le filet reste obligatoire avant la case 5,
c'est-à-dire avant de modifier la première règle.

Après la case 13, le moteur vit : une règle nouvelle repasse par les portes 2 à 8 de son étape, rien d'autre.

### Les huit portes d'une étape **[proposé]**

Identiques pour les huit étapes. On ne saute pas une porte.

| # | Porte | Qui | Sortie |
|---|---|---|---|
| 1 | Cadrage | Mathias, Notion | rôle + sortie en 2 lignes, ce que l'étape ne fait pas |
| 2 | Base | Mathias, Notion | entrées, sorties, règles classées (dure / préférence / paramètre / exception), replis |
| 3 | Avis | Claude | contradictions, chevauchements, ce que le code fait déjà (`docs/ENGINE-MAP.md`), ce qui n'est pas mesurable |
| 4 | Décision | Mathias | une entrée dans `docs/DECISIONS.md` |
| 5 | Filet | Claude | le corpus de référence couvre l'étape |
| 6 | Code | Claude | une séance = un objectif = une PR |
| 7 | Test | Claude puis Mathias | harnais vert + écarts du corpus relus EN IMAGE (la double avant / après, la règle en une phrase) |
| 8 | Clôture | Claude | étape marquée « posée » dans le tableau ci-dessus |

### Les trois règles qui tiennent la méthode

1. **Pas de règle hors étape.** Tout ce qui change une décision du moteur (règle, seuil, ordre) passe par les portes de son étape.
2. **La soupape [proposé].** Une panne qui touche une vraie cliente se répare tout de suite, à condition de ne changer aucune
   décision du moteur. Si la réparation change une décision, elle passe par les portes.
3. **Ajouter une étape** = modifier `ORDRE_MOTEURS` (`src/lib/mise-en-page/moteurs/contrats.ts`) + une décision. Jamais du code à côté.

---

## 1. Le problème de départ

- Mathias n'est pas développeur. Il construit l'éditeur avec Claude Code et se sent souvent perdu : on avance sur une règle
  isolée alors que ce n'était pas l'objectif, sans savoir où on en est.
- Objectif produit : le client dépose ses photos, répond à quelques questions, et obtient un magazine qui paraît « magique » ;
  chaque modification devient un moment agréable.
- Ce que Mathias veut : un algorithme qui vient de Bellajour, construit en vraies phases, même si c'est plus long. Claude est
  l'outil ; Mathias pense les surcouches (règles, goût, priorités).

## 2. Les phases

- **Phase 1 : valider la structure en 8 étapes** (§3). Réflexion, dans Notion. Aucun code.
- **Phase 2 : la base de chaque étape sur papier** (rôle, entrées et sorties, règles humaines, exceptions, replis). Notion.
- **Phase 3 : développement**, étape par étape.
- **Phase 4 : tests**, dont le corpus de référence (§5).

**[proposé] Deux changements d'ordre.** (a) La Phase 1 se fait pour les huit étapes d'un coup, puis les Phases 2 → 3 → 4 se
font étape par étape (les huit portes), pas « tout le papier d'abord » : le socle (1 234 règles écrites, lues par aucun module)
montre ce que donne le papier sans code. (b) Le corpus de référence se pose AVANT le premier code : c'est le filet, et il ne
change aucune règle.

Règles des séances de développement :
- explorer → planifier (mode Plan) → implémenter → vérifier → commit ;
- toujours une vérification que Claude peut lancer (test, harnais, comparaison) ;
- **une séance = un objectif** ; terminé = test qui passe + écart relu par Mathias + décision écrite s'il y en a une ;
- les décisions vont dans `docs/DECISIONS.md` (contexte / décision / conséquences).

## 3. La structure : les 8 étapes (à valider en Phase 1)

Elle existe sur papier : `src/lib/mise-en-page/moteurs/contrats.ts` (types et `ORDRE_MOTEURS`) et
`docs/moteur/tunnel/socle/PROCESSUS.md`. Le compositeur qui tourne (`src/lib/mise-en-page/compositeur/`) ne la suit pas encore.

| # | Étape | Rôle | Ce qu'elle rend |
|---|---|---|---|
| 1 | Lecture | observe et mesure, ne garde ni n'écarte rien | fiches photo, ensembles (doublons, séries, moments), lieux, projet lu |
| 2 | Tri | statut de chaque photo : posable / réserve / écartée | statut, raison, règle, 5 notes, tailles possibles, protections |
| 3 | Récit | l'histoire : chapitres, ordre, ouverture, sommet, fin, nombre de pages | le voyage |
| 4 | Assortiment | photos réparties en doubles, rôle de chacune | le chemin de fer |
| 5 | Annonce des textes | quelle double portera quel texte, sans aucun mot | les places de texte à garder |
| 6 | Mise en page | gabarit, cadres en mm, recadrage, pli, place du texte | la maquette |
| 7 | Habillage | textes, couleurs, polices, couverture (3 propositions) | l'habillage |
| 8 | Revérification | trouve les fautes, répare ou bloque | rapport : prête / à reprendre / bloquée |

Entrées transverses : questionnaire (réponses avec origine et confiance), corrections de l'atelier (jamais écrasées).
Sortie transverse : le journal (chaque décision avec sa règle).

Les 3 principes (déjà dans `contrats.ts`) :
1. Chaque valeur porte sa source et sa confiance ; une valeur absente n'est jamais un zéro.
2. Une étape ne revient jamais sur la précédente.
3. Chaque décision cite sa règle.

**Écarts du code actuel** (source : `docs/ENGINE-MAP.md` §2 et §4) :
- les chapitres (Récit) sont fixés AVANT le Tri ;
- des passes de reprise réécrivent la réserve APRÈS la mise en page ;
- l'habillage est éclaté en trois endroits ;
- `pose.ts` (3 688 lignes) mêle mise en page, habillage et tri.

**Tranché par Mathias le 13/12/2026 (Phase 1 close)**

- **A. Regrouper, trier, raconter.** Le découpage par dates et lieux (moments, journées) se fait avant le Tri et appartient à la
  Lecture ; le Récit (chapitres définitifs, nombre de pages) vient après le Tri. C'est ce que le code fait déjà : `chapitrer`
  (`compositeur/fiche.ts`) coupe au temps avant le tri, qui ne s'en sert que pour rattacher une photo sans date
  (`selectionV2.ts`, étape 5) ; fondre un chapitre trop petit (N-61) et fixer le nombre de pages (N-62) viennent après.
- **B. Les passes de reprise deviennent une boucle bornée** (`PROCESSUS.md` §7.4) : l'étape d'après demande, l'étape d'avant décide ;
  3 essais par faute, 5 tours au plus.
- **C. Les 8 étapes sont gardées telles quelles.** Le questionnaire n'est pas une étape : c'est une entrée lue par toutes.
- **Convention 1 : une règle appartient à l'étape qui DÉCIDE.** La Revérification recontrôle toutes les règles dures sans en être
  propriétaire. Une règle qui a deux décideurs se coupe en deux (« page presque vide » : Assortiment si la double a trop peu de
  photos, Mise en page si le gabarit laisse un trou).
- **Convention 2 : le partage de la taille.** Le Tri dit ce que la photo SUPPORTE (taille possible) ; l'Assortiment dit ce qu'elle
  MÉRITE dans sa double, sans dépasser ce plafond ; la Mise en page donne les millimètres, sans dépasser non plus.

**Corrections à porter dans les textes du plan** (à la case 3, avec la traversée ; `contrats.ts` et `PROCESSUS.md` ne sont pas
touchés avant) :
1. `TriPhoto.tailleMeritee` sort du Tri (convention 2) : le Tri ne rend que `taillePossible`.
2. Le découpage par dates et lieux est nommé dans la sortie de la Lecture (`Ensembles.moments`, `jours`).
3. La couverture suit la boucle B : quand la couverture choisie retire une photo de l'intérieur, l'Habillage demande et
   l'Assortiment refait.
4. « Une enseigne n'est jamais un titre » appartient à l'Annonce des textes, pas à l'Habillage (`PROCESSUS.md` §7.4, première ligne
   du tableau des réparations). `PROCESSUS.md` est écrit par `scripts/socle-import.ts` : il se corrige par sa source, pas à la main.

**Pas prouvé le 13/12 :** la chaîne est logique sur le papier (test de classement réussi), elle n'a pas été confrontée à un vrai
magazine. C'est l'objet de la traversée (case 3).

**Les questions telles qu'elles étaient posées le 12/12**, avec l'avis de Claude :
- **Récit avant ou après le Tri ?** [proposé] Après. Dans les contrats, la Lecture rend déjà les moments et les jours : le Tri
  peut équilibrer sans chapitres. NON VÉRIFIÉ : pourquoi le code fait l'inverse (`compositeur/index.ts`, vers la ligne 620).
  À lire, en lecture seule, avant de trancher.
- **Les passes de reprise : boucle ou suppression ?** [proposé] La boucle déjà décrite dans `PROCESSUS.md` §7.4 : bornée
  (3 essais par faute, 5 tours), et l'aval ne corrige jamais l'amont lui-même ; il écrit une demande (`Rendu.demande`) et
  l'amont décide. C'est compatible avec le principe 2.
- **Les 8 étapes sont-elles les bonnes ?** (fusion, découpe, étape manquante)
- **Critère de sortie de la Phase 1** : chaque étape tient en 2 lignes, sans chevauchement, et Mathias sait dire à quelle
  étape appartient n'importe quelle règle.

## 4. Penser les règles et le goût (pour la porte 2)

- On n'a pas besoin de DÉFINIR le beau : il faut savoir CHOISIR. Deux versions d'une même double, Mathias choisit et dit
  pourquoi en une phrase → règle candidate.
- Faire sortir le savoir tacite par triades : trois doubles, « en quoi deux se ressemblent et diffèrent de la troisième ? ».
- Partir des bases du design de magazine (grille, hiérarchie, blanc, rythme, alignements), puis ajuster.

**Les 3 couches du goût**
1. Règles universelles (lisibilité, résolution, pas de visage coupé) : non négociables.
2. Style maison Bellajour : le goût de Mathias, comme HYPOTHÈSE à confirmer par les chiffres.
3. Paramètres clients : 3 à 5 réglages au plus, bornés par le style maison, avec une valeur par défaut.

Test pour classer un choix : un client voudrait-il légitimement l'inverse ?
non → universel ; oui mais moins Bellajour → style maison ; oui et tout aussi Bellajour → paramètre.

**Les 4 types de règle :** dure / préférence (score) / paramètre (questionnaire) / exception.

**Ne rien oublier**
- matrice de couverture : étapes en lignes × dimensions (photo, paire, double, rythme du magazine, texte, cas limites) ;
- chaque modification demandée par un client = une règle manquante ou mal réglée ;
- routine par magazine de l'atelier (environ 20 min) : 3 comparaisons A/B et leur pourquoi, modifications journalisées,
  passe sur la matrice, règles candidates « à valider » (confirmées sur au moins 2 cas).

## 5. Le corpus de référence (case 3, ticket T-234)

- 15 à 20 projets réels représentatifs, sortie figée en JSON (décisions + règle citée, pas de pixels).
- Script `npm run golden` qui affiche les écarts en clair ; lancé en CI à chaque PR.
- Il fige le comportement ACTUEL, bon ou mauvais.
- [proposé] Ce que Mathias relit est une image de la double avant / après, jamais le JSON.
- Prompt prévu, à lancer en mode Plan le moment venu :
  « Propose un corpus de référence : 15 projets réels représentatifs (formes de séjour, tailles, densités, cas limites).
  Pour chacun, figer la sortie actuelle du compositeur en JSON lisible : retenues / réserve / écartées, gabarit par double,
  couverture, règle citée pour chaque décision. Script `npm run golden` qui affiche les écarts en clair. Le brancher dans
  `.github/workflows/verif.yml`. Tokens de test générés au lancement, jamais en dur. Ne modifie aucune règle du moteur.
  Plan seulement. »

## 6. Ce qui attend, en tickets `en pause`

T-223 à T-234 (`docs/backlog/`). Aucun n'est à traiter avant sa case de la feuille de route. T-235 (token dans l'historique public) a été contrôlé le 13/12 et infirmé : le token n'existe pas en production.

## 7. Le rôle de chacun

- **Mathias** : la structure, les règles humaines, les arbitrages, le goût, l'approbation des sorties de référence, les priorités.
- **Claude Code** : le code, les tests, les explications, et contredire les règles incohérentes.

## Corrections apportées à la passation (vérifiées le 12/12)

- La PR #467 est fusionnée (12/12) : `docs/ENGINE-MAP.md` et `docs/ENGINE-RULES.md` sont sur `main`.
- Il y a une CI : `.github/workflows/verif.yml` lance `verif`, `verif:atelier` et `verif:collectif` à chaque PR.
  `ENGINE-MAP.md` §5 et le `CLAUDE.md` racine disent le contraire (T-223). Les `verif-mep-*` sont 38, pas 37.
- `RETOURS-MATHIAS.md` est dans `docs/moteur/tunnel/`.
- Tailles mesurées : `src/lib/collectif/CLAUDE.md` 150 Ko (1 586 lignes), `src/lib/mise-en-page/CLAUDE.md` 54 Ko.
