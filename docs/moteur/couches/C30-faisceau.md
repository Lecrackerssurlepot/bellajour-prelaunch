# C30 : la pose en faisceau et la réparation locale

**Statut** : sur branche (`feat/faisceau`, 06/12), PAS en prod. Réglages `faisceau` (lots F1 et F2) et `reparationLocale` (lot F3, lu
seulement avec `faisceau`) de `ReglagesV2`, **allumés NULLE PART dans l'éditeur** : seulement au banc (`REGLAGES_FAISCEAU`,
`REGLAGES_FAISCEAU_REPARATION`, `scripts/magazine-a-z.ts --faisceau [--reparation]`). Mathias voit les planches avant tout allumage.
Tous les poids sauf `W_DUR`, `W_BLANC_MORT`, `W_VOISINE` et `W_PLACE` sont des réglages de départ, à faire valider par Mathias
(`REGLES_FAISCEAU`, `compositeur/reglagesCompositeur.ts`). Plan : `design-explorations/refonte-moteur-2026-12-03/audit/faisceau-plan.md`.

## Le constat
La pose est GLOUTONNE : chaque double garde la meilleure forme ICI, sans voir ce qu'elle fait à la suivante (une répétition qui
interdit ensuite la bonne forme, deux fonds côte à côte). Et les quatre passes de retouche (CG-27, CG-36, CG-35, CG-115) reposaient
le magazine ENTIER à chaque essai : Martinique, cinq poses entières.

## Ce que la couche fait
- **CG-132** (`pose.ts`, `poserEnFaisceau`, `faisceau`, `optionsDePlanche`) : B suites (4) ; à chaque planche, chaque suite essaie K
  formes (6) : la première est celle du glouton depuis cet état (le corps de la boucle de `poser`, recopié), les suivantes sont les
  meilleures déjà construites par `poserPartie` (`classement`, la fin de la pose déplacée telle quelle dans `finir`) ; une planche
  « pages » donne des doubles entières (CG-71) et des paires gauche × droite. Chaque option est une copie profonde. Deux suites au même
  état (compteurs, gabarits précédents, CG-19, couleur, planche d'avant) fusionnent ; les B moins chères restent, la suite gloutonne
  toujours : le coût retenu n'est jamais plus haut que le sien. Budget : `EVALUATIONS_MAX_POSE` appels à `construire`, ensuite seule
  la gloutonne avance. Sous la clé, `premierTour` et `construire` se mettent en mémoire (purs) ; sans elle, rien ne change.
  `{ K: 1, B: 1 }` rend le glouton à l'octet. `finirLaPose` (M-07, fonds des accords, couvertures, tri) tourne sur la suite retenue.
- **CG-133** (`faisceau.ts`, `coutLocal`) : fautes dures × 1000 (blanc mort × 250), note, pages unies × 500, mal placées × 0,5, rôles
  non tenus × 1 ; en entiers (× 1e6).
- **CG-134 à CG-136** (`coutDePassage`) : même gabarit sur la voisine (une faute dure, sauf répétition voulue) ; une page unie à côté
  d'un fond ou d'une ouverture (B-VOISIN), après une double forte (B-FORTE), au-delà du quota de profonds (CG-74) ; deux doubles d'une
  seule photo de suite (CG-78).
- **CG-137** (`poserFenetre`) : une fenêtre de une ou deux planches est reposée en faisceau (K = 10) ; les autres sont reprises à
  l'octet de l'enregistrement brut de la pose d'avant (gardé à part, jamais dans la sortie), leurs compteurs posés avant et après.
- **CG-138** (`index.ts`, `reparerLocalement`) : les déclencheurs des quatre passes, leurs mouvements, gardés si les fautes dures du
  contrôle baissent ou, à égalité, le coût de la pose ; `herosGarde`, CG-119, CG-124, une photo reprise une fois ; arrêt : un tour
  sans gain, 24 mouvements, `EVALUATIONS_MAX_REPARATION`. Les journaux gardent la forme des quatre passes.
- **CG-139** : ensuite, les trois planches libres à la note la plus chère sont reposées seules dans le faisceau de la fenêtre.

## Ce qui n'est pas fait
- Le coût de rythme (CG-65, CG-66) est un coût du DÉCOUPAGE (trame) : la pose ne choisit pas les photos d'une double, il n'est pas
  repris ici.
- La réparation ne déplace pas encore une photo au-delà de la voisine, ni ne propose « mêmes photos, autre forme » hors des trois
  planches les plus chères.
- Hypothèses relevées dans un magazine fait à la main (06/12), non codées : une série sur une double, l'incrustation à filet blanc,
  la vignette à cheval sur le pli entre deux pleines, la pleine double réservée au moment fort, la fin calme.

## Tests
`scripts/verif-mep-magazine-az.ts`, `verifierFaisceau` : registre, réglages éteints hors du banc, coûts purs, clés absentes à
l'octet, `{ K: 1, B: 1 }` = le glouton à l'octet, déterminisme, coût ≤ glouton, fautes, fonds, refus B-VOISIN et B-FORTE et
« seule » deux fois ≤ glouton, fenêtre qui ne touche que sa fenêtre, réparation journalisée, et sur les deux bancs (hors git) :
fautes, fonds et temps (≤ 2 × le glouton, ≤ 3 × avec la réparation).

## Historique
- 06/12 : création (lots F1 à F3).
