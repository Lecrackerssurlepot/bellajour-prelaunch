# Le moteur de mise en page : registre des couches

Le point d'entrée de tout travail sur ce que la machine VOIT, PROPOSE et APPREND dans l'éditeur
`/admin/atelier/mise-en-page`. Une couche = une fiche dans `couches/`. Une recette de Mathias = un rapport daté dans `recettes/`.

But final : un visuel client entièrement automatique, où le client ne fait que choisir. Chemin : l'éditeur interne,
puis des couches successives (règles, algorithmes, IA), chacune testable vite, mesurée, et qui laisse des données
pour entraîner un modèle plus tard.

**La méthode du moteur de composition (D38, D41)** : [METHODE.md](METHODE.md). À lire avant toute séance. Le modèle d'une fiche d'étape : [MODELE-ETAPE.md](MODELE-ETAPE.md). L'avancement est dans Notion ; l'ancienne feuille de route est dans [archive/](archive/README.md).

**Étape 1, la Lecture (D40, 16/12)** : [LECTURE.md](LECTURE.md) : la chaîne, qui lit quoi, les preuves, ce qui n'est pas prouvé.

**Étape 2, le Tri (réflexion du 21/12, rien de codé)** : [TRI.md](TRI.md) : ce que le code fait aujourd'hui, ce que le Tri doit devenir, ce qui reste ouvert.

**L'historique daté de tout l'éditeur** (ce qui est actif, remplacé, jamais branché, et ce qui reste fragile) : [HISTORIQUE.md](HISTORIQUE.md).

## La règle (aucune exception)
Une couche n'existe que si elle a :
1. **sa fiche** ici (ce qu'elle fait, ses règles Rxx, ses réglages, son code, son test, ses limites) ;
2. **son test au harnais** (`scripts/verif-mep-editeur.ts`, lancé par `verif-atelier.ts`) ;
3. **ses réglages nommés** dans `src/lib/mise-en-page/editeur/reglages.ts`, jamais un nombre épars ;
4. **un rejeu** sur des photos réelles avant d'être proposée (`scripts/calibrer-lecture.ts` sur un dossier du disque,
   puis les instantanés `mep_instantanes` quand ils existent) ;
5. **une ligne dans le tableau ci-dessous** et, après chaque recette, une ligne dans son historique.

Un réglage ne change que sur un oui de Mathias, avec la preuve chiffrée (leçons ou rejeu). La règle détaillée vit dans
`docs/reference/REGLES-TRI.md` (Rxx) ; la fiche dit POURQUOI et OÙ, la règle dit QUOI.

## Les couches

| Fiche | Couche | Règles | Statut au 16/11 |
|---|---|---|---|
| [C01](couches/C01-mesures.md) | Mesures : netteté, empreinte, lumière | R72, R73 | EN PROD (#356, 12/11), testé par Mathias le 10/11 |
| [C02](couches/C02-piles.md) | Piles : rafales, doublons, similaires | R74 à R77, R93 | EN PROD (#356, 12/11), recalibré le 10/11 |
| [C03](couches/C03-defauts.md) | Défauts : sombre, brûlée, capture, visage flou | R85 (A3, A4, A7) | EN PROD (#356, 12/11) |
| [C04](couches/C04-visages.md) | Visages détectés, jamais reconnus | R81 | EN PROD (#356, 12/11) |
| [C05](couches/C05-zone-pli.md) | Zone importante, recadrage par contenu, pli | R82, R83 | EN PROD (#356, 12/11) ; pli = HYPOTHÈSE 5 mm |
| [C06](couches/C06-pretri.md) | Pré-tri avec raisons, objectif, équité | R84 à R87, R89 | EN PROD (#356, 12/11) ; **ARCHIVÉ par la vague 1 du 16/11** (T-210, R154, #367) : `archive/pretri-2026-11/`. R89 (les leçons) vit encore |
| [C07](couches/C07-horloges.md) | Horloges entre téléphones | R88 | EN PROD (#356, 12/11) ; **ARCHIVÉ avec le pré-tri** (vague 1, 16/11, branche) : `decalagesHorloges` ne servait qu'à lui |
| [C08](couches/C08-moments-lieux.md) | Moments, séjours, lieux, faits | R70, R71, R91 | EN PROD : moments et lieux (#352), faits (#356, 12/11) |
| [C09](couches/C09-palette.md) | Palette | R92 | EN PROD (#356, 12/11) ; reliée aux aplats par le nuancier (C13, #360) et aux couleurs libres (C15, #364) |
| [C10](couches/C10-gabarits.md) | Choix du gabarit et sa note | R66, R67, R69, R83 | EN PROD (#351, #352) ; pli (#356, 12/11) ; gabarits générés (#358, #361) |
| [C11](couches/C11-qualite-export.md) | Qualité d'impression, contrôle avant export | R68, R90 | EN PROD : dpi (#352), contrôle avant export (#356, 12/11) |
| [C12](couches/C12-memoire.md) | Mémoire : réglages, leçons, instantanés | R78 à R80, R89 | EN PROD (#356, 12/11) ; tables `mep_lecons` et `mep_instantanes` créées (migration 20261110, vues en base le 12/11) |
| [C13](couches/C13-feuille-de-style.md) | Feuille de style : paire de polices, nuancier proposé, typographie française | R120 à R124 | EN PROD (lot C, #360, 12/11) ; relie la palette de C09 aux aplats |
| [C14](couches/C14-lecture-ia.md) | Lecture IA dans le tri : rôles, groupes, rafales, captures, lieux nommés (aucune reconnaissance de visages, D29) ; depuis le 17/11, « Lire les photos » la fait (entonnoir A local, B planches gpt-5.4, C regard fin gpt-5.1, format v2) | R142 à R148 (et R140, R141 sur C02, C03) ; R188 à R196 | EN PROD (lot F, #363, 14/11) ; « Lire les photos » sur branche (T-215, 17/11), création libre seulement (T-203) |
| [C15](couches/C15-couleurs-libres.md) | Couleurs libres (fond d'une page, couleur d'un texte) et combos tirés des photos | R149 à R153 | EN PROD (lot G, #364, 16/11) ; essai Affinity FIDÈLE (16/11, D28) |
| [C16](couches/C16-texte-ajoute.md) | Texte ajouté proprement : la place d'un titre (zone libre alignée sur la grille, sinon l'endroit calme d'une photo) | R159 | EN PROD (vague 1, #367, 16/11, T-212) |
| [C17](couches/C17-palette-a-glisser.md) | Palette à glisser : une couleur lâchée sur une page (fond uni) ou un texte, et ce qui va avec (texte lisible, page d'en face, fond) | R160 à R166 | EN PROD (vague 2, #369, 16/11, T-209 second temps) |
| [C18](couches/C18-types-de-gabarits.md) | Types de gabarits : une disposition par vignette du tiroir, ses variantes (taille, orientation, calage) dessous ; R par types, V par variantes | R170 à R179 | EN PROD (vague 2, #370, 16/11, T-208) |
| [C19](couches/C19-signatures.md) | Doubles signature tirées de la vitrine du 14/11 : textes tirés des faits, mot ou chiffre géant ajusté, fond proposé, ombre douce des tirages | R180 à R185 | EN PROD (vague 2, #371, 16/11, T-214) ; essai Affinity de l'ombre FIDÈLE (D28) |
| [C20](couches/C20-compositeur.md) | Le compositeur : les questions (fiche qui prime), l'analyse (planches B5, regard fin, voyage, lieux), la composition portée du banc du tunnel (sélection, trame, pose, contrôle), chargée comme un premier jet ; « Posées et laissées », M-10 | R197 à R205 ; M-01 à M-10, N-32 à N-36 | sur branche (T-217, 18/11), PAS en prod |
| [C21](couches/C21-analyse.md) | La page Analyse : le projet en une ligne, les questions, les chapitres, chaque photo (tags corrigeables, cinq notes, zone importante, relations), gardée / réserve / écartée renversable ; la composition qui se lance seule ; « Ce que j'ai changé » et ses leçons | M-30 à M-34, N-60, N-49b | sur branche (T-218, 18/11 soir), PAS en prod |
| [C22](couches/C22-couvertures-proposees.md) | Les couvertures proposées : trois couvertures (l'active et deux autres, gabarits différents), choisir l'une échange sa place avec l'active, aucune ne compte avant d'être choisie ; le modèle préféré du client en tête de la première | C22 ; P2-07, P3-03, M-03, M-04, M-10 inchangées | sur branche (`feat/trois-couvertures`, 30/11), PAS en prod ; table modèle → gabarit à confirmer par Mathias ; écran à faire |
| [C23](couches/C23-choix-du-gabarit.md) | Le choix du gabarit en liste ordonnée (CG-01 à CG-15), le niveau graphique 1 à 3, la bibliothèque des épingles (496 gabarits, textes sur photo et verticaux), « sujet caché », les réglages d'un gabarit (miroir, fond par côté, textes ; `@R1.`), le lieu du voyage, le sujet entier (CG-28, 02/12) | CG-01 à CG-15, CG-28, DA-22 | sur branche (`feat/madere-retours-da`, 01/12), PAS en prod ; réglage `niveauGraphique` absent par défaut ; seuils à confirmer par Mathias |
| [C24](couches/C24-trace-des-doubles.md) | La trace des doubles : la phrase de la trame, le gabarit retenu et deux écartés, sujet / motif / ville par photo, le sens de G, M, D | (format) | sur branche (01/12), PAS en prod |
| [C25](couches/C25-accords-photos-gabarits.md) | Les accords photos ↔ gabarits : table tags → formes/tons/niveaux et emplacements, type de magazine, pleine page obligatoire, accords de couleur du catalogue et fond par double, retour sélection ← mise en page | CG-22 à CG-27 | sur branche (03/12), PAS en prod ; réglage `accords` absent par défaut ; à trancher par CHOIX-A-OU-B |
| [C26](couches/C26-accords-du-catalogue.md) | Les accords du catalogue : 157 accords (clair, profond, accent), trois proposés d'après les photos (sobre, éditorial, affirmé), calés, avec leur version inversée et la bordure ; en tête des combos du panneau Style | E-01 à E-10 | sur branche (`feat/mise-en-page-accords-catalogue`, 02/12, numérotée C23 sur sa branche, renumérotée C26 à la fusion du 03/12), PAS en prod ; tous les seuils à confirmer ; rien n'est éprouvé à l'impression |
| [C27](couches/C27-doubles-style.md) | Les doubles style : trente-trois doubles à fond travaillé (demi-page, bandeau, bloc décalé, damier, rayures, marinière, ruban, affiche ; formes : traits fins, filet cadre, double filet, filet sur fond clair, gélule, médaillon ; motifs : quadrillage, vichy, barres décalées, carrés semés, croix, escalier ; motifs des épingles : écossais, briques, bordure damier, rayures décalées, patchwork, liteau, store ; formes : pois, demi-cercles, vagues, losanges, diagonales), faites de rectangles, de formes (essai Affinity FIDÈLE du 03/12) et de rôles du nuancier, jamais proposées d'office | ST-01 à ST-09 ; T-209 tenu | sur branche (`feat/mise-en-page-styles-de-fond`, 02/12), PAS en prod ; pas d'essai Affinity propre |
| [C28](couches/C28-dossier-client.md) | Ce que le client a dit : le dossier de /composer (occasion en cases, histoire, titre) entre dans la fiche ; le couple écrit (sinon deviné) fixe le profil, deux personnes attendues, dernière page à deux, selfie à deux ; les activités écrites deviennent des indices | CG-37 à CG-41 | sur branche (`feat/magazine-a-z`, 03/12), PAS en prod ; réglage `dossierClient` allumé nulle part |
| [C29](couches/C29-magazine-a-z.md) | Magazine de A à Z : trois couvertures à humeurs (mot-titre du client, titre dans la zone calme, couleur et filet tirés de la photo, aucune photo de couverture dans le corps), titres vrais (lieu montré, nom de point d'intérêt nettoyé ou refusé, jamais d'ambiance, nom coupé par le pli), budget de couleur (blanc par niveau, codes F-/B-, fond tiré des 157 accords), paire de polices par profil et corps minimum 9 pt ; v3 : couverture au titre display centré et encre profonde, variété et rythme des doubles, gestes forts aux ouvertures (nom au pli, deux pleines et un tirage) | CG-42 à CG-70 | sur branche (`feat/magazine-a-z`, 03/12), PAS en prod ; réglages `couvertures`, `titresVrais`, `budgetCouleur`, `typoProfil`, `couverturesV3`, `rythme`, `gestesForts` allumés nulle part |

Le **socle du moteur** (19/11, T-219, D34) n'est pas une couche : c'est le plan des sept moteurs et de l'échelle P0 à P7, en données
(`src/lib/mise-en-page/regles/socle/`), contrôlé (`scripts/verif-mep-socle.ts`), lisible dans [tunnel/socle/](tunnel/socle/) et
[tunnel/REGISTRE.md](tunnel/REGISTRE.md). Rien n'y est câblé : une couche future qui en applique une règle la cite par son identifiant.

La **lecture IA** (lot F, #363, 14/11) a son format : [LECTURE-IA.md](LECTURE-IA.md), exemple [exemple-lecture-ia.json](exemple-lecture-ia.json), chargée par le même bouton « Premier jet ».

Le **premier jet** (lot E, #362, 14/11) n'est pas une couche : c'est le format du magazine que la démo de composition écrit hors de l'éditeur et que « Premier jet » charge sur les photos importées, reliées par leur nom de fichier. [PREMIER-JET.md](PREMIER-JET.md), exemple [exemple-premier-jet.json](exemple-premier-jet.json), règle R136.

Le lot A (12/11, #356) = la branche `feat/mise-en-page-couche1-mesures`, fusionnée dans `main` avec l'export PDF de #353 : l'instantané, le jalon et les trois questions valent pour Canva (PDF) comme pour Affinity (IDML).

## Les couches à venir (ordre décidé le 10/11, aucune commencée au 16/11)
- **Page Analyse** : entre « Démarrer » et l'éditeur, fait passer C01 à C09 sur tout le dossier et montre le rapport.
- **Sélection dans une rafale** (garder 2 ou 3 selon mouvement, expression, angle : R-32, R-34, R-36 du rapport
  « éditeur magique ») avec un banc qui mesure l'accord avec Mathias.
- ~~Familles de gabarits générées~~ : faites (lot D #358 et lot R #361, 12/11). Reste la note expliquée.
- **IA** (yeux fermés, expressions, beauté, description) : après revalidation des clés et mesure du coût sur 3 dossiers.

## Où vivent les données d'apprentissage
| Donnée | Où | Lue par |
|---|---|---|
| Mesures par photo (netteté, empreinte, visages, zone, palette) | navigateur, IndexedDB `bj-mep-mesures` | l'écran ; l'instantané à l'export |
| Lecture IA d'un projet (lot F : rôles, groupes, rafales, captures, lieux) | navigateur, IndexedDB `bj-mep-lecture-ia`, clé = le projet | l'écran (jamais le magazine ni la base) |
| Leçons (geste contraire à la machine, réponses aux questions) | `mep_lecons` (base), sinon l'appareil (500 au plus) | `scripts/lecons.ts` |
| Instantané d'un magazine exporté (jamais de pixels) | `mep_instantanes` | rejeu des règles futures |
| Trace d'une analyse (30/11 : chaque photo, son état, sa raison, ses règles, ses notes, ses tags lus ; décisions, contrôle, couvertures proposées ; jamais de pixel ni de boîte de visage) | `mep_instantanes`, clé `trace:<clé d'écran>`, une ligne par composition (`compositeur/trace.ts`, route `traces`) | `scripts/expliquer-composition.ts` ; « Posées et laissées » sur un poste sans proposition locale |
| Proposition, fiche et corrections d'un projet | navigateur, IndexedDB `bj-mep-composer` (la trace en est la copie partagée) | l'écran Analyse |
| Réglages et leur version | `editeur/reglages.ts` (`versionReglages`) | chaque leçon emporte la version |
| Rejeu sur photos du disque | dossier de sortie local | `scripts/calibrer-lecture.ts` |

## Le tunnel (17/11/2026)
`tunnel/README.md` : de l'analyse au magazine proposé. L'analyse en sept couches, les règles générales par équipe, les retours de Mathias
(`tunnel/RETOURS-MATHIAS.md`, qui priment). Point d'entrée de tout travail sur l'analyse, la sélection et la composition automatique.

**Le registre des règles (18/11, T-216, M-11)** : les règles du tunnel sont des DONNÉES, dans `src/lib/mise-en-page/regles/`
(un identifiant, un domaine, interdit ou préférence avec un poids, quand / alors sur des données mesurables, profils, réglages, statut,
source, contrôle), versionnées (`versionRegles()`), contrôlées au harnais (`scripts/verif-mep-regles.ts`), montrées dans l'atelier
(`/admin/atelier/mise-en-page/regles`) et écrites en clair dans [`tunnel/REGISTRE.md`](tunnel/REGISTRE.md) (généré). C'est LA source ;
les fichiers des équipes (`tunnel/regles/`) sont la matière d'origine.

**L'état des réglages (08/12)** : [`ETAT-REGLAGES-2026-12-08.md`](ETAT-REGLAGES-2026-12-08.md), ce que l'éditeur sait régler par projet,
les goûts du client qui n'agissent pas, les tags lus sans usage, et le lot 2 « le projet pilote le moteur ».

| Rangé où | Quoi | Qui l'écrit |
|---|---|---|
| Règles du tunnel | `src/lib/mise-en-page/regles/` (`tunnel.ts` à la main, `reprise.ts` généré, `surcharges.ts`) | registre → contrôle → doc générée |
| Corrections par règle | `mep_lecons` lu par `GET …/lecons?bilan=regles`, compté par `correctionsParRegle` | l'écran « Règles » |

## Les recettes
Un fichier par séance de test : `recettes/AAAA-MM-JJ.md`, sur le modèle `recettes/MODELE.md`. Ce que Mathias a testé,
ce qu'il a dit (ses mots), ce qui a été mesuré, ce qui a changé, ce qui est enregistré et où.
