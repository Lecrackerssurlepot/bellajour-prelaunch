# La méthode du moteur de composition

> **À lire avant toute séance sur le moteur.** Décisions : D38 (les 8 étapes, 13/12/2026) et D41 (ce cycle, 17 et 18/12/2026).
> Version précédente, avec sa feuille de route en cases : [`archive/METHODE-2026-12-12.md`](archive/METHODE-2026-12-12.md).
> **Ce fichier ne dit pas où on en est.** L'avancement vit dans Notion, page « Developpement de l'algorithme ».

## 1. Chaque information à un seul endroit

**Le dépôt dit comment ça marche. Notion dit où on en est et ce qui s'est passé.**

| Quoi | Où | Qui l'écrit |
|---|---|---|
| Le cycle, les règles de travail | ce fichier | Claude, sur un oui de Mathias |
| Comment marche une étape (entrées, sorties, outils, réglages, limites) | une fiche par étape : [`LECTURE.md`](LECTURE.md), puis `TRI.md`… sur [`MODELE-ETAPE.md`](MODELE-ETAPE.md) | Claude |
| Pourquoi on a décidé | `docs/DECISIONS.md` | Claude, sur une parole de Mathias |
| Ce qui reste à faire | `docs/backlog/` | Claude |
| Le graphe des 8 étapes et l'état de chacune | Notion | Claude |
| Une page par étape, en mots simples | Notion | Claude, après la conversation |
| Le journal : une ligne datée par changement (quoi, pourquoi, avant, après, liens, verdict) | Notion, base « Journal » | Claude, à chaque changement |
| Les questions et les manques, avec les étapes touchées | Notion, base « Questions et manques » | les deux |
| Les photos des clients, les rendus de test, le corpus | le Mac de l'atelier, hors git | personne d'autre |

Le dépôt est public : aucune photo, aucun nom, aucun lien de client dans git. Rien de cela dans Notion non plus sans l'accord de Mathias.

## 2. Ce que le moteur traite

```
ce qui entre  →  1 Lecture → 2 Tri → 3 Récit → 4 Assortiment → 5 Annonce des textes → 6 Mise en page → 7 Habillage → 8 Revérification  →  ce qui sort
```

- **Les 8 étapes** sont celles de D38, dans l'ordre de `ORDRE_MOTEURS` (`src/lib/mise-en-page/moteurs/contrats.ts`).
- **Ce qui entre** : les photos, ce que dit le client, le type de projet (particulier ou édition collective), et **le cadrage**
  (genre de magazine, style, densité). Le cadrage est une ENTRÉE, pas une étape (Mathias, 17/12) : il est fixé une seule fois,
  juste après la Lecture, sur une fiche que toutes les étapes lisent. Aucune étape ne le réinterprète de son côté.
- **Ce qui sort** : la proposition, ce que l'atelier retouche, ce que le moteur en apprend.

**Trois niveaux.** L'étape est un métier (le Tri). La décision est une question que le moteur tranche (« gardée, en réserve ou
écartée ? »). La règle est la réponse dans un cas précis. **On construit et on teste au niveau de la décision** : l'étape est trop
large pour être testée, la règle trop fine pour tenir le plan.

## 3. Le cycle, toujours le même

Six temps, pour chaque étape et pour chaque changement d'une étape. Dans Claude Code : `/moteur <temps> <étape>`
(`.claude/commands/moteur.md`), une conversation par temps.

| # | Temps | Qui | Ce qui en sort |
|---|---|---|---|
| 1 | **Réfléchir** | Mathias et Claude, dans une conversation | tout ce qu'on sait et veut de l'étape |
| 2 | **Planifier** | Claude ; oui de Mathias | le plan de toute la réflexion, en mode Plan |
| 3 | **Construire et mesurer** | Claude | le code, la mesure avant et après, l'avis du second regard |
| 4 | **Essayer** | Mathias, dans l'éditeur | son verdict, noté |
| 5 | **Mettre en ligne** | Claude, après le oui | la PR fusionnée |
| 6 | **Consigner** | Claude | la ligne du journal, la fiche à jour |

Si l'essai ne va pas : on corrige (retour au temps 3), puis Mathias réessaie. Un changement non consigné n'est pas fini.

### Réfléchir : le temps le plus complet

Une conversation par sujet, **avant** d'écrire quoi que ce soit au propre dans Notion. Claude y arrive avec les faits du code, chacun
avec sa source. On y passe, dans l'ordre :

1. à quoi sert l'étape, et ce qu'elle ne fait pas ;
2. ce qu'elle reçoit des autres et ce qu'elle leur rend ;
3. ses décisions, une par une ;
4. ses outils (mesure, IA, calcul) : lesquels, pour quoi, à quel prix ;
5. ses règles : dures, préférences, paramètres ;
6. ses exceptions ;
7. les « et si » : le client n'écrit rien, 60 personnes déposent, pas de date, un mariage, la nuit…
8. ce qu'on pourrait ajouter ;
9. ce que Mathias voudrait savoir et que personne ne lui dit.

Les sujets, dans l'ordre : ce qui entre (cadrage compris) ; la Lecture ; le Tri ; le Récit ; l'Assortiment ; l'Annonce des textes ;
la Mise en page (le gabarit, puis le recadrage et le pli) ; l'Habillage (les textes, les couleurs et polices, la couverture) ;
la Revérification ; ce qui sort. L'édition collective n'est pas un sujet : c'est un « et si » posé dans chacun.

### Essayer : le test s'adapte à l'étape

Mathias reçoit une adresse et trois à cinq choses à regarder. La forme dépend de l'étape : des fiches de photos à dire vraies ou
fausses (Lecture), la planche des gardées et des écartées (Tri), la frise (Récit), une double puis une autre (Assortiment), deux
versions de la même double (Mise en page), des couvertures côte à côte (Habillage), un magazine avec des fautes glissées exprès
(Revérification). Ce qu'il relit est une image, jamais un fichier de données.

## 4. L'échelle des tests

Du plus petit au plus grand. On ne monte pas d'un barreau tant que celui d'en dessous n'est pas bon, et la mesure dit toujours
quels barreaux ont été montés. *Proposée par Claude le 18/12, mise en place sur le oui de Mathias du 20/12.*

| # | Barreau | Ce qu'on y voit | Ce qu'il faut |
|---|---|---|---|
| 1 | Un cas | une photo, une double : la décision et son pourquoi | rien de plus que le code |
| 2 | Un projet connu | le projet pilote, Madrid, de bout en bout | le projet figé dans le corpus |
| 3 | Un projet jamais vu | ce que vaut l'étape sans réglage fait pour lui | un projet tenu à l'écart pendant la mise au point |
| 4 | Tout le corpus | des genres différents : voyage, fête, famille, plusieurs déposants | T-238 : des projets et leurs corrigés |
| 5 | Un vrai dossier de l'atelier | Mathias relit le résultat comme pour un client | son accord, dossier par dossier |

Au 20/12, seuls les barreaux 1 à 3 sont praticables, sur deux voyages.

## 5. Quand une étape est finie

Sept conditions, les mêmes pour les huit étapes. L'état de chacune est tenu dans Notion.

1. Ses entrées et ses sorties sont écrites dans sa fiche.
2. Elle est mesurée **contre un corrigé de Mathias**, sur plusieurs projets dont un jamais vu pendant la mise au point.
3. Un **second regard** a relu la mesure (voir §6).
4. L'étape d'après reçoit tout ce qu'elle rend, et s'en sert ou dit pourquoi non.
5. Mathias l'a essayée, et son verdict est noté.
6. Le filet a pris la nouvelle version comme référence (`npm run golden -- --accepter`, sur son oui seulement).
7. Sa décision est « tranchée » dans `docs/DECISIONS.md`.

## 6. Ce qui tient la preuve (renfort du 18/12)

Demande de Mathias : s'approcher de ce que fait une équipe sur un algorithme de cette taille. Six points.

| # | Le point | La règle de travail | Ce qui manque encore |
|---|---|---|---|
| 1 | **Des projets de référence avec corrigé** | Une mesure dit si la machine a raison : elle se compare à ce que Mathias aurait fait (gardé, coupé, mis en couverture). Sans corrigé, on écrit « régulier », jamais « juste ». Cible de la méthode du 12/12 : 15 à 20 projets. | T-238 |
| 2 | **Un filet qui ne tient pas à un fil** | `BJ_CORPUS=<dossier> npm run golden` avant chaque PR qui touche le moteur, résultat recopié dans la PR. | T-239 : une copie de secours, un lancement qui ne s'oublie pas |
| 3 | **Apprendre de l'atelier** | Les gestes contraires de l'atelier sont déjà notés (`mep_lecons`, `compositeur/releve.ts`). Avant de rouvrir une étape, on lit ses leçons. | T-240 : les compter par étape, tenir les quatre chiffres |
| 4 | **Un second regard** | Avant le temps 4, un agent séparé (le « juge ») refait la mesure à partir des données et du code, sans recevoir la conclusion de celui qui a construit. Les deux résultats sont dans la ligne du journal. S'ils divergent, on le dit à Mathias. | rien : c'est une règle, appliquée dès maintenant |
| 5 | **Des alarmes** | Un coût et une durée par lecture sont notés dans le journal. | T-241 : crédit de l'IA épuisé, lecture en échec |
| 6 | **Des réglages rangés** | Quand une étape passe par le cycle, ses seuils vont dans un seul fichier nommé, chacun avec sa source. Aucun nombre en dur ajouté. | T-227 |

**Les quatre chiffres** (page Notion de Mathias) : le score sur le corpus ; le nombre de modifications demandées par le client ;
le temps passé par magazine ; le taux de l'aperçu à l'achat. Aucun n'est relevé au 18/12.

## 7. Les règles qui tiennent la méthode

1. **Pas de règle hors étape.** Tout ce qui change une décision du moteur (règle, seuil, ordre) passe par le cycle de son étape.
2. **La soupape.** Une panne qui touche un vrai client se répare tout de suite, si la réparation ne change aucune décision du moteur.
3. **Ajouter une étape** = modifier `ORDRE_MOTEURS` + une décision. Jamais du code à côté.
4. **Claude n'invente rien.** Il montre ce qui existe, propose, contredit ; Mathias décide. Aucun chiffre sans sa source.
5. **Une règle a une source**, au moins une : un cas réel ; le magazine livré par Mathias pour ce projet ; une parole de Mathias datée ;
   une règle de métier citée ; une mesure.
6. **Séparer avant d'améliorer.** On montre l'étape, on pose le filet, on déplace son code sans rien changer, puis on améliore.
7. **Une étape à la fois dans le code** (Mathias, 21/12). Tant qu'une étape n'est pas finie (les sept conditions du §5), on ne
   développe rien sur une autre : ni règle, ni seuil, ni code. **Réfléchir en avance est permis** : le temps 1 d'une étape suivante
   peut s'ouvrir, et se consigner dans sa page Notion, marquée « réflexion en avance, rien n'est développé ». Ses temps 2 à 6
   attendent. La soupape (règle 2) reste la seule exception.

Le goût (les trois couches, les quatre types de règle, choisir entre deux plutôt que noter) : §4 de l'ancienne méthode, inchangé.

## 8. L'ancienne feuille de route

Les cases 0 à 15 du 12/12 sont dans l'archive. Leur état au 18/12, pour qui lit « case N » dans le code ou une décision :
cases 0 à 2 faites ; case 3 (la vue « Étapes ») faite pour la Lecture ; case 4 (le filet) en cours, T-234 ; case 5 (la Lecture)
en cours. Les cases 5 à 12 sont devenues « une étape passe par le cycle » ; les huit portes sont devenues les six temps.
