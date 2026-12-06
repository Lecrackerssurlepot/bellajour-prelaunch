# C27 : les doubles style (des fonds qui ne sont pas que des aplats)

**Statut** : sur branche (`feat/mise-en-page-styles-de-fond`, 02/12), PAS en prod. Suit C26 (les accords du catalogue).
Recherche d'origine : `design-explorations/couleurs-2026-12-02/STYLES-HORS-APLATS.md` (21 styles dessinés, 9 portés ici).

## Ce qu'elle fait
- **Ajoute** neuf doubles DESSINÉES, ids stables `ST-01` à `ST-09`, origine `style` : Demi-page, Demi-page deux photos, Bandeau,
  Bloc décalé, Damier, Rayures, Marinière, Ruban, Affiche. Une ou deux photos, un titre GÉANT (`Cadre.geant`), parfois un texte.
- Chacune n'est faite que de **rectangles** (`Template.decor`), d'un **fond proposé** par côté (`Template.fond`) et de textes : rien
  que l'export ne sache déjà rendre (D28).
- Elle ne connaît que des **rôles** du nuancier : sous un accord du catalogue (C26), l'aplat clair est le clair de l'accord, l'aplat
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
- Aucun essai Affinity propre à ces doubles n'a été fait : elles n'emploient que des objets déjà éprouvés, mais leur rendu réel
  n'a été vu que par un dessin du plan d'export (`design-explorations/couleurs-2026-12-02/planches/doubles-style-editeur.jpg`).

## Les tests
`scripts/verif-mep-styles.ts` (10 vérifications). Tests d'avant ajustés : l'empreinte des classements écarte les doubles style comme
les signatures (rien d'avant ne bouge), R179 compte 78 dessinés proposés et 69 types, T-209 exclut les doubles style.

## Historique
- 02/12 : créée. Bloc décalé : l'accent puis le clair essayés et écartés au rendu, le profond retenu.
- 02/12 (soir), demande de Mathias « rajoute les formes aussi » : six doubles de plus, ST-10 Traits fins, ST-11 Filet cadre, ST-12 Double filet, ST-13 Filet sur fond clair (sa couverture « Côte d'Azur », S21), ST-14 Gélule, ST-15 Médaillon. Aucun objet nouveau à l'export : un filet est un RECTANGLE de 1,2 mm (0,5 pour le second contour), un cadre quatre filets, la gélule et le médaillon des cadres photo dont le `rayon` vaut la moitié du petit côté (rectangle arrondi, FIDÈLE à l'essai du 29/10 ; un rayon aussi grand n'a pas été essayé en propre dans Affinity). Restent hors d'atteinte sans essai : pois (cercles en aplat), diagonales, arche à deux coins. R179 : 84 dessinés proposés, 70 types.
- 03/12, précision de Mathias « formes, ce sont les motifs » : six doubles à MOTIFS, ST-16 Quadrillage, ST-17 Vichy, ST-18 Barres décalées (son épingle de papeterie rayée), ST-19 Carrés semés, ST-20 Croix, ST-21 Escalier. Rien que des rectangles répétés sur la page gauche (48 au plus, le vichy), la photo en pleine page en face ; le titre dans un cartouche papier quand le motif couvre la page. Les pois (cercles) et les diagonales restent à essayer dans Affinity avant d'entrer. R179 : 90 dessinés proposés, 70 types.
- 03/12, Mathias : « je parle des couleurs et formes ici » (le tableau « Couleurs », où il a mis 18 épingles de MOTIFS, pin 33 à 50). Sept doubles de plus, chacune d'après ses épingles : ST-22 Écossais (pin 33, 34, 41), ST-23 Briques (pin 35, 36 ; décalées d'un tiers, une demi-brique ferait un damier), ST-24 Bordure damier (pin 40), ST-25 Rayures décalées (pin 42), ST-26 Patchwork (pin 44), ST-27 Liteau (pin 48), ST-28 Store (pin 39, 46). Rien que des rectangles. Restent dehors, faute d'essai Affinity : demi-cercles (37), zébrures (38), vagues (43), losanges (45), diagonales (49), pois (50). R179 : 97 dessinés proposés, 70 types.
- 03/12, Mathias : « lance l'essai ». Un aplat peut avoir une FORME (`chemin`, formes.ts : ovale, demi-disque, losange, polygone, vague) ; essai Affinity FIDÈLE le 03/12 (D28, DECISIONS.md). Cinq doubles de plus : ST-29 Pois (pin 50), ST-30 Demi-cercles (pin 37, quarts de dôme aux bords du rang décalé), ST-31 Vagues (pin 43), ST-32 Losanges (pin 45, demi-losanges aux bords), ST-33 Diagonales (pin 49, bandes à 45° coupées au fond perdu et au pli). Zébrures (38) laissées dehors. R179 : 102 dessinés proposés, 70 types.
- 04/12, Mathias : « les motifs, je voudrais pouvoir les ajouter sur le fond ». Les motifs deviennent aussi des MOTIFS DE FOND (`motifsFond.ts`, MF-01 à MF-13 : pois, rayures, marinière, damier, quadrillage, carreaux, diagonales, losanges, écailles, vagues, briques, carrés semés, croix), sur toute la page, quel que soit le gabarit : glissés depuis la palette sur une page comme une couleur, retirés par la tuile barrée. Couleur = le rôle de l'accord le plus lisible sur le fond de la page. Écran, IDML, PDF ; tests `scripts/verif-mep-motifs.ts`.
- 04/12 (soir), Mathias : « des règles qui font qu'on comprend quand le motif, on peut l'appliquer », « couper la couleur en 2 par rapport à une photo ». Les RÈGLES DU FOND (`fondsRegles.ts`, CG-160 à CG-167), lues dans la géométrie des cadres, donc valables sur tout gabarit : le motif conseillé (jamais sous une pleine page, jamais deux planches de suite, une famille par magazine, une planche sur quatre au plus, fin sous un texte, franc sur une page aérée) ; la COULEUR COUPÉE sur un bord ou le milieu d'une photo (jamais à travers un texte ni une autre photo, jamais de lisière sous 25 mm) ; la RÉSERVE unie sous un texte posé sur un motif. La palette propose, un clic pose ; rien n'est imposé. Coupe et réserve sont des rectangles de fond (D28). Tests `scripts/verif-mep-fonds.ts`.
