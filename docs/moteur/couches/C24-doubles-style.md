# C24 : les doubles style (des fonds qui ne sont pas que des aplats)

**Statut** : sur branche (`feat/mise-en-page-styles-de-fond`, 02/12), PAS en prod. Suit C23 (les accords du catalogue).
Recherche d'origine : `design-explorations/couleurs-2026-12-02/STYLES-HORS-APLATS.md` (21 styles dessinés, 9 portés ici).

## Ce qu'elle fait
- **Ajoute** neuf doubles DESSINÉES, ids stables `ST-01` à `ST-09`, origine `style` : Demi-page, Demi-page deux photos, Bandeau,
  Bloc décalé, Damier, Rayures, Marinière, Ruban, Affiche. Une ou deux photos, un titre GÉANT (`Cadre.geant`), parfois un texte.
- Chacune n'est faite que de **rectangles** (`Template.decor`), d'un **fond proposé** par côté (`Template.fond`) et de textes : rien
  que l'export ne sache déjà rendre (D28).
- Elle ne connaît que des **rôles** du nuancier : sous un accord du catalogue (C23), l'aplat clair est le clair de l'accord, l'aplat
  sourd son profond. Un texte posé sur le profond prend le clair, et l'inverse (l'inversion, E-08).
- Elle ne se propose **jamais d'office** (`MALUS_STYLE`, outils.ts) : derrière tous les autres dessinés, au tiroir et sous R. Mathias,
  02/12 : « ça peut être sympa des fois, dans des trucs un peu stratégiques ».

## Et T-209 ?
T-209 (16/11) a retiré du tiroir les gabarits dont la seule différence était un **fond uni**, parce qu'un fond se pose en couleur
libre. Les doubles style ne rouvrent pas cela : un fond uni y passe par `Template.fond` (ST-01, ST-02, ST-09, sans aucun décor), et
leurs décors sont des **motifs** (bandeau, damier, rayures, ruban) qu'aucune couleur libre ne sait faire. Le harnais le tient : aucun
aplat d'une double style ne couvre une page entière, et hors doubles style aucun dessiné proposé ne porte de décor.

## Où
- `src/lib/mise-en-page/styles.ts` : `TEMPLATES_STYLES`. `magazine.ts` : à la suite de `TEMPLATES_DESSINES`.
- `types.ts` : l'origine `style`. `editeur/outils.ts` : `MALUS_STYLE`, `BONUS_ORIGINE`. `editeur/operations.ts` : le malus.
- Écran : `[id]/Gabarits.tsx` montre leur nom (comme les signatures).

## Ce qu'elle ne fait pas encore
- La machine ne choisit pas OÙ les mettre (couverture, ouverture de chapitre, double signature) ni LAQUELLE selon la photo : elles sont
  seulement disponibles à la main. Règles proposées, non codées : seulement aux endroits stratégiques ; un seul motif par magazine,
  repris deux ou trois fois ; aucune si le client a dit « sobre ».
- La couverture : ses gabarits (`CV-…`) gardent leurs propres aplats, aucun style n'y est porté.
- Les styles à filets, cercles ou formes (traits fins, quadrillage, pois, arche, filet autour de la photo) attendent un essai Affinity ;
  le titre répété et la lettre géante attendent un texte lié ; la bichromie est un traitement d'image.
- Aucun essai Affinity propre à ces neuf doubles n'a été fait : elles n'emploient que des objets déjà éprouvés, mais leur rendu réel
  n'a été vu que par un dessin du plan d'export (`design-explorations/couleurs-2026-12-02/planches/doubles-style-editeur.jpg`).

## Les tests
`scripts/verif-mep-styles.ts` (10 vérifications). Tests d'avant ajustés : l'empreinte des classements écarte les doubles style comme
les signatures (rien d'avant ne bouge), R179 compte 78 dessinés proposés et 69 types, T-209 exclut les doubles style.

## Historique
- 02/12 : créée. Bloc décalé : l'accent puis le clair essayés et écartés au rendu, le profond retenu.
