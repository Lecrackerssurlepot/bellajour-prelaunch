# Étude : les motifs dans l'algorithme (07/12)

État des lieux, et ce qu'il faudrait pour que le compositeur pose un motif comme il pose déjà un fond de couleur.
Rien n'est codé ici ; c'est une proposition à trancher.

## Ce qui existe déjà

- **Le fond de couleur automatique** : `fondsDesAccords` (CG-26, `compositeur/pose.ts`). Pour chaque double, il dit s'il y a
  un fond, de quel côté, et lequel : profond là où il y a du blanc, jamais sur une double dense, jamais deux de suite, une sur
  trois au plus. Chaque décision laisse une trace (« pas de fond : double dense », etc.).
- **L'avis sur un motif** : `avisMotif` (CG-160 à CG-164, `fondsRegles.ts`). Il dit déjà OÙ un motif est acceptable : jamais
  sous une pleine page, jamais à côté d'une planche à motif, une planche sur quatre au plus, le même motif dans tout le magazine,
  un motif fin sous un texte.
- **La couleur du motif** : `encreDuMotif` choisit le rôle de l'accord qui se lit le mieux sur le fond de la page.
- **La hauteur** (07/12, ce lot) : un fond et un motif peuvent n'occuper qu'une bande de la page.

Il manque donc une seule chose : **une étape qui CHOISIT de poser**, les garde-fous sont déjà écrits.

## Ce que je propose

Une étape juste après `fondsDesAccords`, éteinte par défaut, qui ne pose rien mais **propose** :

1. Candidates : les pages où CG-26 vient de poser un fond (donc du blanc, pas dense, rythme respecté), et que `avisMotif`
   accepte.
2. Au plus UNE proposition par magazine (on garde l'humain maître, comme tu le dis : ce sera rare).
3. Le motif : celui déjà posé ailleurs dans le magazine s'il y en a un (CG-162), sinon un motif fin (rayures, pois) quand la
   page porte un texte.
4. Sa place : sur le fond que CG-26 a choisi, et dans la bande libre de la page (sous ou au-dessus de la photo) grâce à la
   hauteur réglable, pour ne jamais passer sous une photo.
5. Sa trace : une ligne « motif proposé page droite : pourquoi », comme les autres règles.

À l'écran, cela apparaît comme les propositions actuelles de la palette (« Page d'en face ») : un clic pour accepter, rien
sinon.

## Ce qui reste à trancher par toi

- **Quel motif pour quel magazine** : je n'ai aucune donnée qui relie un motif à un voyage ou à un goût. Il faudrait soit une
  question de goût au client (« motifs : oui / non / discrets »), soit ta table : tel style → tels motifs. Je n'invente pas
  cette table.
- **Proposition ou pose automatique** : je recommande la proposition seule.

Coût : aucun appel d'IA, une fonction et ses tests. L'export n'a rien de nouveau (les motifs sont déjà fidèles à Affinity, D28).

## Règles retenues par Mathias (08/12), étude en pause

Le moteur n'est pas codé ; ces règles sont celles à suivre quand on reprendra.

- **Le fond de couleur suit déjà sa règle** (CG-26, en service) : seulement sur une page qui a du blanc (imprimée à moins de
  60 %, `FOND_PART_MAX`), jamais sur une double de plus de 3 photos (`FOND_DENSE_MAX`), une double sur 3 au plus
  (`FOND_RYTHME`), jamais deux de suite. C'est ce que Mathias demande : « quand il n'y a pas beaucoup de photos sur la page ou
  qu'il y a beaucoup de blanc, et pas tout le temps ».
- **Les motifs sont dominants, donc rares** : mêmes conditions que le fond (peu de photos, beaucoup de blanc), au plus un par
  magazine, et seulement dans les styles qui s'y prêtent (table style → motif toujours à fournir par Mathias).
- **Piste couverture** : un motif serait plus souvent à sa place en couverture qu'à l'intérieur. À regarder avec le chantier
  des couvertures, rien de fait.
- **La taille vient de la main** : l'algorithme pose un fond plein page ; couper en hauteur ou en largeur reste un geste de
  l'éditeur (`borderFond`).
