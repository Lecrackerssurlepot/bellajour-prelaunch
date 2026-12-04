# « Vos goûts » d'avant le 04/12/2026 : six duels, le mur, la place du texte

Rangé le 04/12/2026 (D36). Mathias a remplacé les huit questions de la maquette du 24/11 (six duels `dense`, `texte`,
`couleur`, `typo`, `rythme`, `recit` ; le mur de douze pages aimées ; « Quelle place pour le texte ? ») par huit questions
nouvelles à deux ou trois réponses (`ton`, `dense`, `couleur`, `rythme`, `typo`, `mots`, `gens`, `chapitres`).

Les trois fichiers sont les versions COMPLÈTES d'avant, recopiées telles quelles (hors du périmètre de `tsc`) :
- `gouts.ts` : `DUELS`, `MUR`, `CHOIX_TEXTE`, les gestes `aimer`, `continuer_mur`, `texte`, `lireGouts` qui lisait `mur`,
  `mur_fini`, `texte` ;
- `EcranGouts.tsx` : `MurDePages`, le cœur, la question du texte, le récapitulatif en trois rubriques ;
- `GoutsPages.tsx` : les dessins des duels `texte` et `recit`, les huit pages d'exemple du mur (`PageExemple`, `PageDuMur`).

Remplacés par `src/lib/collectif/gouts.ts` (huit questions, `QUESTIONS_GOUTS`) et l'écran minimal de
`src/app/edition/[token]/style/`. Les lignes de base d'avant restent lisibles : `lireGouts` reprend `dense`, `couleur`,
`typo`, `rythme`, convertit l'ancien `texte` en `mots` et ignore le reste. Le CSS du mur (`.ec-gt-mur`, `.ec-gt-aime`,
`.ec-gt-coeur`, `.ec-gt-trois`, `.ec-gt-puce`) est encore dans `gouts.css`, sans usage : au front de le ranger.

Pour revenir en arrière : recopier les trois fichiers à leur place ; les lignes écrites depuis le 04/12 (clés `ton`, `mots`,
`gens`, `chapitres`) seraient alors ignorées par l'ancien `lireGouts`, jamais refusées.

## CSS rangé le 04/12/2026 (front)
`gouts-mur.css` : les règles `.ec-gt-mur*`, `.ec-gt-aime*`, `.ec-gt-coeur`, `.ec-gt-trois`, `.ec-gt-puces`, `.ec-gt-puce`, retirées de
`gouts.css` après vérification par recherche (plus aucune utilisation dans `src/`). Les règles sont telles quelles, sous `.ec-espace`.
