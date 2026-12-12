# ENGINE-MAP : la carte du moteur de composition

> Inventaire en lecture seule du 12/12/2026, sur `origin/main` (294d4a7a, après #466). Aucun code n'a été modifié.
> Les règles détectées sont listées à part : [ENGINE-RULES.md](ENGINE-RULES.md) (561 règles du registre + 115 règles R de l'éditeur,
> au format ID / étape / déclencheur / action / repli).
> Tout fait cité porte son `fichier:ligne` dans les parties détaillées. Ce qui n'a pas pu être prouvé est écrit « non vérifié ».

## 1. La bonne structure n'est pas en cinq étapes

Le découpage demandé (Intelligence, Sélection, Narrative, Layout, Questionnaire) ne correspond pas au code. Voici ce qui existe.

**Le plan écrit : sept moteurs.** `src/lib/mise-en-page/regles/socle/types.ts:15` déclare `MOTEURS = Lecture, Tri, Récit,
Assortiment, Mise en page, Habillage, Revérification`, et `moteurs/contrats.ts` donne les types de ce que chacun reçoit et rend.
Mais ce socle (1 234 règles, 151 informations, 27 questions) **n'est lu par aucun module de l'éditeur ni du compositeur**. Le code le dit
lui-même (`src/lib/mise-en-page/CLAUDE.md`, « Le socle »), et les six inventaires l'ont confirmé. C'est une cible, pas le moteur.

**Le moteur qui tourne : le compositeur.** Il vit dans `src/lib/mise-en-page/compositeur/` (point d'entrée `composer`, puis `composerUneFois`,
`compositeur/index.ts:545`). Il tourne dans un Web Worker de l'éditeur `/admin/atelier/mise-en-page/[id]` (bouton « Composer »). Il
s'appuie sur une lecture des photos faite AVANT, dans le navigateur et par une route d'IA. Le magazine proposé est chargé dans l'éditeur
par le même chemin que le « premier jet », et l'atelier le retouche ensuite à la main.

**Correspondance avec tes cinq étapes :**

| Ton étape | Moteur(s) du socle | Où c'est dans le code |
|---|---|---|
| Questionnaire | (aucun : questions Q-… du socle, non branchées) | `compositeur/fiche.ts`, `dossierClient.ts`, `projet.ts`, `projet/reglagesProjet.ts`, `depuisEditeur.ts` ; questionnaire du site `/composer` ; goûts de l'Édition collective `src/lib/collectif/gouts*.ts` |
| Intelligence | Lecture | navigateur `[id]/mesuresClient.ts` + `editeur/mesures.ts`, `saillance.ts`, `visagesTuiles.ts`, `tags.ts` ; IA `api/admin/atelier/mise-en-page/lecture-ia` + `editeur/lireLesPhotos.ts`, `lectureIA.ts`, `lectureComplete.ts` |
| Sélection | Tri | `compositeur/selectionV2.ts` (`entonnoirV2`), `notes.ts`, `notesJustes.ts`, `selection.ts` (`charger`, v1 témoin) |
| Narrative | Récit + Assortiment | `compositeur/fiche.ts` (`profilDe`, `chapitrer`), `recit.ts`, `trame.ts` (`construireTrame`), `rythme.ts`, `gestes.ts`, `titres.ts` |
| Layout | Mise en page + Habillage + Revérification | géométrie : `compositeur/pose.ts`, `choixGabarit.ts`, `recadrageV2.ts`, `place.ts`, `geometrie.ts`, `controle.ts` + le catalogue de gabarits ; habillage : `couvertures.ts`, `budgetCouleur.ts`, `accords*.ts`, `typo.ts`, `lisibilite.ts`, `apresLaPose` (index.ts) |

Layout est en réalité deux métiers distincts : la géométrie (gabarit, cadres, recadrage) et l'habillage (couverture, couleurs, polices,
textes). Ils sont donc inventoriés séparément, en 4a et 4b.

## 2. L'ordre réel d'une composition

Le code ne suit pas l'ordre Intelligence → Sélection → Narrative → Layout : **les chapitres sont fixés AVANT le tri**, et le statut final
d'une photo n'est connu qu'APRÈS la pose.

```
AVANT de composer (éditeur, navigateur)
  Intelligence : mesures locales (netteté, empreinte, visages MediaPipe, saillance, palette) → IndexedDB
                 lecture IA (route lecture-ia : gpt-5.4 planches de 16, gpt-5.1 regard fin, Geoapify lieux) → IndexedDB
  Questionnaire : dossier du client (base) + fiche de l'atelier (IndexedDB) + réglages du projet
        │  entreeDepuisEditeur (depuisEditeur.ts:99) → EntreeCompo
        ▼
composerUneFois (compositeur/index.ts:545), dans un Worker
  1. corrections de l'atelier (M-27), réglages du projet (CG-170 à CG-173)
  2. fiche : devinerFiche, ficheEffective, taille (M-15), dossier du client (CG-37, CG-38), thème (N-54)
  3. profil (profilDe), sobriété, chapitres (chapitrer, N-32) ; récit du séjour (recit.ts, CG-83 à CG-87)   ← Narrative, 1re partie
  4. charger → entonnoirV2 : posable / réserve / écartée, cinq notes                                         ← Sélection
  5. chapitres minuscules fondus (N-61), taille de la machine (N-62)
  6. accords de couleur, paire de polices, mot-titre de couverture                                           ← Habillage, 1re partie
  7. construireTrame : doubles, rôles, ouvertures, sommet, couvertures, titres                               ← Narrative, 2e partie
  8. Poseur.poser : gabarit, cadres, recadrage, pli                                                          ← Layout géométrie
  9. passes de reprise sur le magazine posé : retourSelection (CG-27), deplacerLesVues (CG-36),
     repriseDeLaReserve (CG-35), formeAvantFond (CG-115) : elles RÉÉCRIVENT la réserve                       ← Sélection, 2e passe
 10. apresLaPose : couvertures, titres, couleur, polices, lisibilité                                         ← Habillage, 2e partie
 11. controler : les fautes (Revérification) ; journal (chaque décision cite sa règle) ; sélection posée / réserve / écartée
```

## 3. Ce qui est allumé aujourd'hui

Le compositeur a une v1 et des couches v2, v2.1, v3, « A à Z », « refait »… Chacune est une clé de `ReglagesV2`. L'éditeur compose avec
`REGLAGES_EDITEUR = REGLAGES_PROJET` (`compositeur/types.ts:533`), qui porte 51 clés. **Une seule est éteinte dans l'éditeur :
`lieuGpsEtVue`** (CG-140 à CG-142, banc seulement). Dans `gout`, seules CG-16, CG-20 et CG-21 sont allumées (CG-17 à CG-19 au banc). La
v1 (`entonnoir`) ne sert plus que de témoin au harnais et au rejeu.

Conséquence : la plupart des règles « conditionnées par un réglage » jouent bel et bien en production. Leur « repli » est le comportement
d'avant, qui n'est plus atteint que sur les bancs.

## 4. Les constats transverses

**Données qui n'arrivent pas au moteur**
1. **La lecture IA v7 n'est pas produite en production.** La route appelle `corpsPlanche6(dem.image)` sans consigne
   (`api/admin/atelier/mise-en-page/lecture-ia/route.ts:118`) : les champs « à garder », défauts, lumière, rôle narratif et `lieu_vu`, que
   le compositeur sait lire, ne viennent que du banc. `notesJustes` et `coupesSures` tournent donc surtout sur leur repli. `corpsPlanche5/7`,
   `corpsMotif` et `corpsRegardLieu` (CG-143) n'ont aucun appelant.
2. **La fiche de l'atelier n'est gardée que dans le navigateur** (IndexedDB `bj-mep-composer`). Comme les mesures et la lecture IA, elle est
   perdue si l'atelier change de poste.
3. **Questionnaires.** Sur cinq, trois atteignent le moteur : le dossier du site particulier, la fiche de l'atelier, les réglages du projet.
   Pour l'Édition collective : aucun dossier n'est posé, l'événement et les dates n'atteignent pas la fiche (écart avec M-54), et la pagination
   prévue n'est pas transmise (taille « machine »). Sur les huit goûts, `typo`, `mots` et `chapitres` ne règlent rien. Le paramètre `gout` de
   `proposerAccords` n'a aucun appelant qui le remplisse.
4. Une forme de séjour fixe, mixte ou inconnue donne 0 chapitre au récit. Le repli `chapitrer(…, null)` (index.ts:630) ignore alors les
   chapitres lus par l'IA, même avec GPS. À confirmer comme voulu.

**Réglages et valeurs en dur**
5. Les seuils nommés sont répartis sur **41 objets `REGLAGES_*` dans 21 fichiers**. `compositeur/reglagesCompositeur.ts` en porte à lui seul
   environ 285, et `editeur/reglages.ts` 46. La règle du registre (« ses réglages nommés dans `editeur/reglages.ts` ») ne tient plus.
6. Il reste des décisions en dur hors des réglages : coûts des formes de `trame.ts`, environ 20 seuils de `recadrageV2.ts`, rapports de forme
   1,9 / 0,55 / 0,9 / 1,15, `200` littéral alors que `PLEINE_MIN_DPI` existe, 210 × 297 et marges recopiés dans cinq fichiers,
   `PAGE_PRESQUE_VIDE` en deux copies, bandes de couverture 0,32 / 0,68. Le détail par étape est dans les parties A à F.
7. Des réglages déclarés ne sont lus nulle part : `SIMILAIRE_BITS`, les champs `pleines` et `denses` de `PARAMETRES_PROFIL`, `TABLE_DENSITE`
   (texte de documentation). D'autres sont écrasés : `maxDouble` 12 et `maxSerie` 16 du profil festif sont plafonnés à 9 et 12 par un `Math.min`
   (trame.ts:1297).
8. Le pli a trois définitions, aucune confirmée par l'imprimeur : ±5 mm pour le cadre à cheval, ±5 mm pour `pli_mm` (HYPOTHÈSE), ±15 mm pour
   visages et corps (HYPOTHÈSE).

**Registre et documentation**
9. Le registre et le code divergent sur le statut. 46 règles citées et contrôlées dans le code ne sont pas `codee` : DA-11 à DA-21 et
   CG-01 à CG-15 sont encore « hypothese », CG-16 à CG-27 « en_ombre » alors que CG-16, CG-20 et CG-21 sont allumées. À l'inverse, I-02, I-03,
   I-05 et I-07 sont `codee` mais ne sont citées par aucun module hors `regles/`. 34 identifiants cités dans le code n'existent pas au registre
   (N-32 à N-36, CG-132, R-T-01…, et les C-01 à C-30 du catalogue des artistes, qui entrent en collision avec les C-001 du cahier couleur).
   E-01 à E-10 désigne aussi deux choses différentes.
10. Des en-têtes de fichiers sont périmés : ils disent « allumé NULLE PART » pour des réglages allumés dans l'éditeur (recit.ts, rythme.ts,
    gestes.ts, typo.ts, budgetCouleur.ts, couvertures.ts, `REGLES_GEOMETRIE`, `regles/dossierClient0312.ts`, `docs/moteur/INDEX.md` pour
    C28 et C29). Le code fait foi.
11. CG-10 : le texte dit 4 emplois par 48 pages, le code lit `MAX_FOIS` = 6 et le message dit « 15 % » pour `PART_MAX` = 0,25.

**Structure du code**
12. Trois fichiers concentrent la logique : `pose.ts` (3 688 lignes : gabarit, recadrage, textes, couleur, couvertures et tri mêlés),
    `trame.ts` (1 983 lignes, presque tout dans la fermeture `construireTrame` avec une trentaine de variables partagées) et
    `lireLesPhotos.ts` (1 405 lignes). C'est la raison pour laquelle `construireTrame` et `decouperV2` n'ont pas de test direct.
13. Deux implémentations des accords de couleur coexistent : `accords.ts` (combos, budget) et `accordsCouleurs.ts` (accord retenu). Les 157
    accords y sont identiques, mais aucun test ne compare leurs classements.

## 5. Les tests

- **Pas de framework de test ni de CI.** Le seul harnais est `scripts/verif-atelier.ts`, lancé à la main. Il exécute les 38
  `scripts/verif-mep-*.ts` (`verif-mep-compositeur-v2` passe par `verif-mep-compositeur`).
- Sur 143 modules de `src/lib/mise-en-page/` : 91 sont importés directement par un harnais, 50 ne sont atteints qu'indirectement (exécutés par
  une composition, sans assertion qui les nomme) et 2 jamais (`compositeur/worker.ts` et `editeur/types.ts`, qui ne contient que des types).
  Les modules atteints seulement indirectement comprennent `compositeur/controle.ts`, `notes.ts`, `densite.ts`, `analyse.ts`,
  `editeur/saillance.ts`, `tags.ts`, `lectureComplete.ts`, `operations.ts`, `habillage.ts` et `couleurs.ts`.
- Fonctions qui décident sans test direct : `chapitrer`, `profilDe`, `sobreDe`, `devinerFiche`, `themeDeLOccasion`, `tailleACompose`,
  `construireTrame`, `decouperV2`, `appliquerCorrections`, `appliquerNotesJustes`, `netteteLocale`, `pilesAvecIA`, `bandeCalme`,
  `kMoyennes`. Règles citées dans le code et absentes de tout harnais : N-32, N-35, N-36, N-42, N-43, N-50, N-53, CG-79, CG-82, CG-101.
- **Non couverts du tout** : les clients navigateur (`mesuresClient.ts`, `compositeurClient.ts`), les routes d'IA, le Worker.
- **La fidélité au banc Python n'est pas vérifiable depuis le dépôt.** `scripts/compositeur-rejeu.ts` compare le portage TypeScript aux
  sorties Python de `design-explorations/tunnel-2026-11-17/`, qui est hors git (D4). `verif-atelier.ts` n'en dépend pas.
- Le harnais n'a pas été relancé pour cet inventaire : la copie lue n'a pas de `node_modules`, et l'inventaire ne change aucun code.

## 6. Le détail par étape

Les six parties qui suivent ont été écrites étape par étape, chacune sur le code lu, avec `fichier:ligne`. Chacune donne : fichiers,
entrées / sorties, règles implémentées (déclencheur, action, repli), valeurs en dur, tests, écarts.


---

## A. Questionnaire : ce que le client ou l'atelier dit au moteur

Dépôt lu : `origin/main` (294d4a7a). Racine abrégée `L/` = `src/lib/mise-en-page/`, `C/` = `L/compositeur/`.

### 1. Fichiers

| Chemin | Lignes | Rôle |
|---|---|---|
| `C/fiche.ts` | 272 | `Fiche` (cinq questions), `QUESTIONS_CLIENT`, `devinerFiche`, `ficheEffective`, `profilDe`, `sobreDe`, `tailleACompose`, `chapitrer` (N-32), `themeDeLOccasion`, `lieuDuVoyage` |
| `C/dossierClient.ts` | 134 | CG-37 à CG-41 : le dossier de /composer lu par le compositeur (`ficheAvecDossier`, `lireDossierClient`, `coupleDevine`, `activiteMontree`) |
| `C/projet.ts` | 52 | CG-170 à CG-173 : pose `ProjetCompo` sur le profil et les réglages (`parametresDuProjet`, `reglagesDuProjet`) |
| `L/projet/reglagesProjet.ts` | 355 | Valeurs du projet avec source ; `choixDuProjet` (goûts B2B + saisie atelier), `projetMoteur` (seules les valeurs DITES), `ficheDuProjet` (Analyse) |
| `C/depuisEditeur.ts` | 206 | `entreeDepuisEditeur` : état de l'éditeur vers `EntreeCompo` (dossier, projet, fiche) |
| `C/index.ts` | 1074 | `composerUneFois` (l. 543 et suivantes) : là où fiche, dossier et projet sont consommés |
| `C/types.ts` | n/a | `Fiche` (l. 170), `EntreeCompo` (l. 223), `ProjetCompo` (l. 262), `ReglagesV2` |
| `src/lib/atelier/questionnaire.ts` | 293 | Champs et validation du questionnaire client (site particulier) |
| `src/app/(atelier)/composer/**` | 3418 (dir) | Tunnel /composer : `Composer.tsx` 944, `screens/Screen1..6`, `draft.ts` 242, `coverModels.ts` 408 |
| `src/app/api/atelier/numero/route.ts` | n/a | POST/PATCH qui écrit le dossier en base |
| `src/app/api/admin/atelier/mise-en-page/photos/route.ts` | n/a | Route qui relit le dossier pour l'éditeur (l. 44-95) |
| `src/app/admin/atelier/mise-en-page/[id]/chargerCatalogue.ts` | n/a | `catalogueDeDossier` (l. 180-195) et `catalogueDEdition` (l. 200-216) : construisent `projet.dossier` / `projet.goutsClient` |
| `src/app/admin/atelier/mise-en-page/[id]/Composer.tsx` | n/a | `entreeLocale` (l. 119-136), `projetDe` (l. 98), saisie de la fiche (l. 195-260, 498-508) |
| `src/app/admin/atelier/mise-en-page/[id]/Analyse.tsx` | n/a | Questions affichées à l'atelier (l. 114-148), `EditeurMot` (l. 263-299), `GoutsDuClient` (l. 232) |
| `src/app/admin/atelier/mise-en-page/[id]/composerClient.ts` | n/a | Garde la fiche saisie (IndexedDB `bj-mep-composer`, magasin `projets`, l. 16-17, 76-81) |
| `src/lib/collectif/gouts.ts` | 339 | Les huit questions de goût (`QUESTIONS_GOUTS` l. 43), `lireGouts` l. 137 |
| `src/lib/collectif/goutsEditeur.ts` | 141 | `reglagesDepuisGouts` / `ficheAAppliquer` : goût vers réglage de départ proposé à l'atelier |
| `src/lib/collectif/propositionStyle.ts` | 1107 | Proposition de style B2B (ambiances = palettes d'un style existant). Ne lit PAS les goûts (grep : zéro occurrence de `gout`) |
| `src/lib/collectif/propositionStyleServeur.ts` | 181 | Lectures Supabase de la proposition ; fige les goûts quand publiée (l. 52) |
| `L/regles/socle/questions.ts` | 164 | `QUESTIONS_SOCLE` : 27 questions théoriques (données, pas du code exécuté) |
| `docs/moteur/tunnel/socle/QUESTIONS-PARAMETRES.md` | 458 | Plan théorique des questions et de leurs paramètres |
| `L/regles/dossierClient0312.ts`, `L/regles/projet0812.ts` | n/a | Registre des règles CG-37 à CG-41 et CG-170 à CG-173 |

### 2. Les questionnaires

Il y en a cinq. Résumé de ce qui atteint le moteur :

| # | Questionnaire | Atteint le moteur ? |
|---|---|---|
| A | Site particulier /composer (occasion, histoire, titre, modèle de couverture, nb pages) | OUI, mais seulement via la page admin de l'éditeur (route `photos`), sous le réglage `dossierClient`. Le client ne parle jamais au compositeur directement |
| B | Fiche du compositeur (3 questions client + thème, ambiance, profil, où, chapitres) | OUI, saisie par l'ATELIER dans l'Analyse. Aucun écran client |
| C | Choix du projet (pastille, rythme, dernière page, niveau) | OUI, sous le réglage `projet` : pastille/rythme/dernière page viennent du client B2B (goûts) OU de l'atelier ; niveau = atelier seul |
| D | Huit goûts de l'Édition collective | PARTIELLEMENT : 3 questions sur 8 atteignent le compositeur (voir C), 2 passent par un bouton atelier (Ton, Fond), 3 ne règlent rien |
| E | Plan théorique `QUESTIONS_SOCLE` (Q-C01 à Q-D04) | NON : données de documentation, aucun import côté compositeur |

#### A. Site particulier /composer

Champs (`src/lib/atelier/questionnaire.ts:67-85`) : `occasion` (écran 1), `histoire` (écran 2), `titre` (écran 3), `prenom`, `email`, `telephone`, `pays` (écran 4). Seuils : occasion >= 2 car. (l. 29), histoire >= 20 (l. 40), titre >= 2 (l. 43). Plafonds d'écriture : occasion 240, histoire 4000, titre 34 (`route.ts:53-57`).
Hors `CHAMPS_QUESTIONNAIRE` (facultatifs) : `sous_titre` (80), `mot_quatrieme` (160), `modele` de couverture (liste blanche `MODELES_VALIDES`, `route.ts:258-259`).
Écran 1 : douze mots-clés cumulables joints par " · " (`Screen1Occasion.tsx:14-17`) : Un anniversaire, Un mariage, Une soirée, Un festival, Un road trip, Un voyage, Un week-end, Un été, Une naissance, La famille, Les amis, Une année entière, plus un champ libre.
Qui répond : le client (ou l'atelier connecté sur le lien, `dossier.ts:19`).
Stockage : table `numeros`, colonnes `occasion`, `histoire`, `titre`, `modele_couverture` (`route.ts:284-286, 305`), `nb_pages` (null à la création, `route.ts:405`, payé ensuite). Brouillon navigateur : `draft.ts:18-31` (non lié au moteur).
Chemin jusqu'au moteur :
1. `GET /api/admin/atelier/mise-en-page/photos` lit `numeros` (`route.ts:51-52`, repli 42703 sur `modele_couverture` l. 55) et rend `occasion`, `histoire`, `titre`, `nbPages`, `modeleCouverture` (l. 88-95).
2. `catalogueDeDossier` (`chargerCatalogue.ts:188`) range `{occasion, histoire, titre, modeleCouverture}` dans `projet.dossier`, et `nbPages` dans `projet.nbPagesCible` (l. 184).
3. `entreeLocale` (`Composer.tsx:129`) : `dossier: e.projet?.dossier`, `pagesCommandees: e.projet?.nbPagesCible` (l. 131), `modeleCouverture` (l. 127).
4. `entreeDepuisEditeur` (`depuisEditeur.ts:197`) : `ficheAvecDossier(d.fiche, d.dossier)` seulement si `version !== 1` ET `reglages.dossierClient` (vrai dans `REGLAGES_EDITEUR`, hérité de `REGLAGES_MOTEUR_A_Z`, `types.ts:504`).
5. `composerUneFois` (`index.ts:558`) : `lireDossierClient(fiche)` si `e.v2?.dossierClient`.
Non transmis au moteur : `prenom`, `email`, `telephone`, `pays` de livraison, `sous_titre`, `mot_quatrieme` (aucune lecture dans `L/` : grep `sous_titre|mot_quatrieme` ne trouve que le chapitrage de la lecture IA, pas le dossier).

#### B. Fiche du compositeur (cinq questions + corrections Analyse)

Questions client codées dans `QUESTIONS_CLIENT` (`fiche.ts:73-77`) :
- `personnes` : « Combien étiez-vous ? » (M-04), si vide : le plus grand groupe compté sur >= 3 photos.
- `lieux` : « Les lieux ou les étapes à ne pas oublier ? » (M-05), si vide : lieux lus, sinon chapitres au temps.
- `preferees` : « Vos photos préférées ? » (N-49), si vide : la note « image » décide.
Autres champs de `Fiche` (`types.ts:170-203`) : `theme` (7 valeurs, `types.ts:162`), `ambiance` (sobre/equilibre/stylise, l. 164), `taille` ("machine"/"tout"/nombre, jamais demandée, M-15), `occasion`, `titreClient`, `histoire`, `pays` (« où » corrigé), `profil` (corrigé, M-34), `chapitres` (renommés).
Qui répond : l'ATELIER (le client n'a pas d'écran : `questions.ts:57` « l'écran client n'existe pas encore »). Écrans : `Analyse.tsx:127-139` (personnes, lieux, préférées par coeur), `EditeurMot` l. 263-299 (qui, où, type, profil, ambiance).
Stockage : IndexedDB du navigateur de l'atelier, base `bj-mep-composer`, magasin `projets`, clé = clé de projet (`composerClient.ts:16-17, 76-81`), relue par `lireFiche` (l. 108). RIEN en base de données pour la fiche. `taille` est retirée à l'écriture (`Composer.tsx:246-248`).
Chemin : `ficheSaisie()` (`Composer.tsx:498-503`) vers `entreeLocale(..., fiche, ...)` (l. 119), `entreeDepuisEditeur` (`depuisEditeur.ts:197`, éventuellement complétée par le dossier), puis `composerUneFois` : `ficheEffective(e.fiche, devinerFiche(...))` (`index.ts:545-546`), `tailleACompose` (l. 554).
Pré-remplissage affiché : `devinee` (`Composer.tsx:222-226`) via `devinerFiche`.

#### C. Réglages du projet (pastille, rythme, dernière page, niveau)

Choix (`reglagesProjet.ts:33, 199-210`) : pastille (Plus de photos / Comme proposé / Plus d'air), rythme (régulier / contrasté), dernière page (gens / dernier moment), niveau (1 sobre, 2 décalé, 3 très stylé).
Qui : l'atelier (`SaisieProjet`, gardée en IndexedDB `Garde.projet`, `composerClient.ts:70-73`) ; le client B2B via les goûts `dense`, `rythme`, `gens` (`choixDuProjet`, `reglagesProjet.ts:231-243`). Niveau : atelier seul (« n'est pas une question au client », l. 229).
Chemin : `projetDe(goutsClient.valeur, saisie)` (`Composer.tsx:98, 203, 703`) vers `projetMoteur(choixDuProjet(...))` (`reglagesProjet.ts:253`), `Extra.projet`, `entreeLocale` (`Composer.tsx:135`), `entreeDepuisEditeur` (`depuisEditeur.ts:204`, seulement si objet non vide), `composerUneFois` : `reglagesDuProjet` (`index.ts:550`) puis `parametresDuProjet` (l. 574). Réglage `projet` allumé : `REGLAGES_EDITEUR = REGLAGES_PROJET` (`types.ts:532-533`).

#### D. Huit goûts de l'Édition collective (B2B)

Questions (`gouts.ts:43-52`) : `ton` « Ton ? » (Institutionnel/Festif), `dense` « Photos ? » (Aérée/Dense), `couleur` « Fond ? » (Papier clair/Aplats), `rythme` « Rythme ? » (Régulier/Contrasté), `typo` « Titres ? » (Classique/Contemporain), `mots` « Texte ? » (Presque pas/Légendes/Un vrai texte), `gens` « Les gens ? » (Groupes partout/Quelques-uns/Fin du livre), `chapitres` « Chapitres ? » (Par moments/Un seul fil). Réponse : index 0/1/2 ou "passe".
Qui : le responsable de l'édition, sur `/edition/[token]/style` (`EcranGouts.tsx`), droit `dire_gouts`, Style ouvert et pas de proposition publiée (`gouts.ts:309-311`).
Stockage : `collectif_editions.gouts` (jsonb, migration 20261201, `gouts.ts:18`), forme `{duels: {cle: 0|1|2|"passe"}}`, écriture par `POST /api/collectif/gouts` (`route.ts:107-150`).
Chemin vers le moteur, deux voies distinctes :
1. Voie automatique (sous `projet`) : route admin `editions/[id]/mise-en-page/photos` (`route.ts:176`, `lireGouts`) vers `catalogueDEdition` (`chargerCatalogue.ts:212`, `goutsClient`) vers `projetDe` (`Composer.tsx:203, 703`) vers `choixDuProjet` (`reglagesProjet.ts:232`) : seules `dense`, `rythme`, `gens` (=2 seulement) comptent.
2. Voie manuelle : `reglagesDepuisGouts` / `ficheAAppliquer` (`Analyse.tsx:233-234`) : `ton` vers `Fiche.theme`, `couleur` vers `Fiche.ambiance`, posés sur la fiche seulement si l'atelier clique « Appliquer les goûts » et seulement sur champ vide (`goutsEditeur.ts:136-141`).
`typo`, `mots`, `chapitres` : « pas encore de réglage » (`goutsEditeur.ts:34`, l. 84-88).
Pas de `proposerAccords(..., gout)` alimenté par les goûts : voir section 7. Les accords de couleur sont pesés par `Fiche.ambiance` (CG-73), donc indirectement par la question `couleur` si l'atelier applique les goûts.

#### E. Plan théorique `QUESTIONS_SOCLE`

27 questions (`verif-mep-socle.ts:185`) : Q-C01 à Q-C10 (client), Q-A01 à Q-A13 (atelier), Q-D01 à Q-D04 (doutes). États (`questions.ts`) : `posee_site` Q-C04/C05/C06 (l. 26, 36, 43) ; `atelier` Q-C01/02/03/07/08, Q-A01 à Q-A07, Q-D* ; `tranchee` Q-A08 à Q-A13 ; `retiree` Q-C09 (M-55, l. 94) ; `reserve` Q-C10 (l. 99). Aucune de ces questions n'est lue comme donnée par le compositeur : `QUESTIONS_SOCLE` n'est importé que par `socle/index.ts:12`, `scripts/socle-doc.ts:16`, `scripts/socle-import.ts:23`, `verif-mep-socle.ts:25` (grep). Les effets qu'elles décrivent (theme_album, ton, finition, rythme_contraste, place_des_personnes, densité) n'ont pas de code correspondant sauf quand la même idée existe sous un autre nom (fiche, projet).

### 3. Entrées / sorties

| Type | Fichier:ligne | Champs |
|---|---|---|
| `Fiche` | `C/types.ts:170` | theme, personnes, ambiance, taille, lieux, preferees, occasion, titreClient, histoire, pays, profil, chapitres |
| `DossierClient` | `C/dossierClient.ts:24` | occasion, histoire, titre (tous string \| null) |
| `LectureDossier` | `C/dossierClient.ts:74` | cases, theme, couple, activites |
| `ProjetCompo` | `C/types.ts:262` | densite {moyenne, plafond}, pagesFortes, derniere, niveauGraphique |
| `EntreeCompo` | `C/types.ts:223` | photos, voyage, lieux, fiche, titre, style, couverture, modeleCouverture, pagesCommandees, marques, v2, corrections, projet |
| `DonneesEditeur` | `C/depuisEditeur.ts:64` | ... fiche, dossier (l. 91), pagesCommandees (l. 82), projet (l. 96) |
| `Gouts` | `collectif/gouts.ts:113` | duels: Partial<Record<CleQuestion, 0\|1\|2\|"passe">> |
| `SaisieProjet` | `reglagesProjet.ts:210` | pastille, rythme, derniere, niveau |
| `ChoixProjet` | `reglagesProjet.ts:224` | chaque choix avec sa `Source` (atelier, client, defaut, machine...) |

Quel paramètre change quelle réponse :

| Réponse | Paramètre du moteur | Fichier:ligne |
|---|---|---|
| fiche.theme | profil (`profilDe`), chapitres (`annee` = un chapitre par mois, `road_trip` = étapes), thème deviné | `fiche.ts:171-188`, `fiche.ts:224, 240` |
| fiche.profil | profil direct (M-34), prime sur tout | `fiche.ts:173` |
| fiche.ambiance | sobriété (`sobreDe`), densité visée +/-0,25, niveaux d'accords permis (CG-73) | `fiche.ts:192`, `index.ts:40-43, 149-151` |
| fiche.personnes | taille du groupe de couverture (M-04), entonnoir v2 | `trame.ts:921`, `index.ts:660` |
| fiche.lieux | chapitres nommés par les étapes (N-32/M-05), faits de page | `fiche.ts:224`, `trame.ts:1442` |
| fiche.preferees | coeurs (`x.v2.coeur = true`) | `index.ts:651-653` |
| fiche.titreClient | mot-titre de couverture (le seul texte non inventé) | `index.ts:705-707` |
| fiche.pays | lieu du voyage (mot-titre) | `fiche.ts:24-34`, `index.ts:705` |
| fiche.chapitres | renommage de chapitres | `trame.ts:1089, 1469` |
| fiche.occasion (case) | thème (N-54), profil couple (CG-38), activités (CG-41) | `index.ts:559-566, 607` |
| fiche.histoire | couple (mots) et activités seulement ; jamais imprimée | `dossierClient.ts:91-98` |
| dossier.titre | `fiche.titreClient` | `dossierClient.ts:40` |
| nbPages commandé | taille composée (choisie > commandée > machine) | `fiche.ts:139-143` |
| modeleCouverture | gabarit de la 1re couverture proposée | `depuisEditeur.ts:199` |
| projet.densite | `ParametresProfil.moyenne` = [m, m] et `plafond` | `projet.ts:33` |
| projet.pagesFortes | `ReglagesV2.gestesForts` | `projet.ts:40` |
| projet.derniere | `ReglagesV2.derniere` | `projet.ts:44` |
| projet.niveauGraphique | `ReglagesV2.niveauGraphique` | `projet.ts:48` |

### 4. Règles implémentées

| ID | Fichier#fonction | Déclencheur | Action | Repli |
|---|---|---|---|---|
| M-25 | `fiche.ts#QUESTIONS_CLIENT` | fiche remplie | trois questions facultatives ; occasion et titre repris du dossier | tout peut rester vide (`definitionV2.ts:23`) |
| M-04 | `trame.ts:921-977` | couverture | `fiche.personnes` sinon plus grand groupe >= 3 photos (`fiche.ts:123`) | groupe compté |
| M-05 | `fiche.ts#chapitrer` | étapes saisies | autant de chapitres que d'étapes, coupes aux plus grands silences | chapitres du voyage lu, sinon au temps |
| N-49 | `index.ts:651` | photos préférées | coeur | « la note image décide » |
| M-06 | `fiche.ts#sobreDe` | toujours | sobre si ambiance saisie = sobre, sinon profil famille | non sobre |
| M-15 | `fiche.ts#tailleACompose` | toujours | taille choisie > pages commandées (>= 4) > « tout » | `tout` (M-09) |
| N-62 | `index.ts:672-675`, `fiche.ts#autresTailles` | origine machine | taille = photos gardées / densité visée, au multiple de 4 | borné par `VENDABLE_MIN/MAX` |
| M-34 | `fiche.ts#profilDe`, `lireFiche` | profil/pays/chapitres corrigés | priment sur le déduit | profil par thème, voyage lu, durée |
| N-32 | `fiche.ts#chapitrer` | pas de voyage lu | 1 chapitre pour 3 jours (1 à 8), `annee` = par mois | dépôt coupé en k morceaux sans date |
| N-54 | `fiche.ts#themeDeLOccasion`, `index.ts:560` | pas de thème (fiche/voyage) | thème deviné par mots-clés | thème absent |
| CG-37 | `dossierClient.ts#ficheAvecDossier`, `lireDossierClient` | réglage `dossierClient` | occasion/titre/histoire remplissent les champs VIDES ; thème par case (`index.ts:559`) | sans dossier : même objet (`dossierClient.ts:35`) |
| CG-38 | `dossierClient.ts#MOTS_COUPLE`, `coupleDevine`, `index.ts:563-568` | pas de profil saisi par l'atelier | mot de couple écrit : profil `couple` ; sinon deviné (aucune photo > 2 personnes, >= 3 à deux) | profil par thème |
| CG-39 | `index.ts:575-581` | profil couple (avec dossier) | `fiche.personnes = 2` si non saisi, `passants: true` | n/a |
| CG-40 | `dossierClient.ts#selfieADeux`, `index.ts:597-601` | couple | selfie à deux = photo de personnes | sujet inchangé |
| CG-41 | `dossierClient.ts#ACTIVITES`, `activiteMontree`, `index.ts:604-614` | activité écrite | photos qui la montrent sortent en dernier si place manque | « aucune photo ne la montre, rien ne change » |
| CG-73 | `index.ts:127-149` (`accordsDeCouleur`, `NIVEAUX_PAR_AMBIANCE`) | `couleurUnique` + `accords.nuancier = "auto"` | niveaux d'accord permis par `fiche.ambiance` ; la note choisit | `equilibre` si aucune ambiance, sinon 1er candidat |
| CG-25 | `index.ts:127-153` | accords allumés | nuancier du catalogue | `proposerNuancier` (`index.ts:154-160`) |
| CG-170 | `projet.ts#parametresDuProjet` | `projet` + densité dite | moyenne et plafond du projet | densité illisible = dite au journal, profil gardé (`projet.ts:27-30`) |
| CG-171 | `projet.ts#reglagesDuProjet` | rythme dit | `gestesForts` true/false | réglages de l'éditeur |
| CG-172 | idem | dernière page dite | `derniere` | machine |
| CG-173 | idem | niveau dit (atelier) | `niveauGraphique` | niveau 2 des réglages |
| M-54 | `socle/decisions.ts:246` | lecture de l'occasion | « pas de question nouvelle, relire le dossier » | non codé en tant que tel (principe) |
| M-55 | `socle/questions.ts:94` (Q-C09) | n/a | question « dans cinq ans » retirée | n/a |
| M-47, M-50, M-35 à M-45 | cités dans `questions.ts` uniquement | | données de documentation | aucun contrôle compositeur (non vérifié ligne à ligne) |

CG-174 et plus : non cherchés (hors périmètre ; `projet0812.ts` ne cite que CG-170 à CG-173).

### 5. Valeurs en dur (20 au plus)

| Fichier:ligne | Valeur | Effet |
|---|---|---|
| `fiche.ts:83` | `/road ?trip\|circuit\|itin[ée]rant/` | thème road_trip |
| `fiche.ts:84` | `/anniversaire\|mariage\|bapt[êe]me\|communion\|f[êe]te\|soir[ée]e\|enterrement de vie/` ; `soir[ée]e\|f[êe]te entre` donne fete, sinon evenement | thème evenement ou fete |
| `fiche.ts:85` | `/ann[ée]e\|12 mois\|grandir/` | thème annee |
| `fiche.ts:86` | `/plage\|mer\b\|bord de mer/` | thème plage |
| `fiche.ts:87` | `/week-end [àa] \|city\|ville/` | thème ville |
| `fiche.ts:119-120` | durée > 90 j = annee ; 1 à 2 jours avec >= 60 photos = evenement | thème deviné par les photos |
| `fiche.ts:123` | groupe k de 2 à 8 visages compté >= 3 fois | `personnes` deviné |
| `fiche.ts:125-126` | `qui = famille` ou profil long_voyage_famille = sobre ; vacances_festives_jeunes = stylise | ambiance devinée |
| `fiche.ts:176-186` | durée >= 10 j = long_voyage_famille, sinon sejour_court ; fete = vacances_festives_jeunes ; evenement = evenement_un_jour ; annee = annee_de_vie | profil par thème |
| `fiche.ts:199` | `PAIRE_DU_PROFIL` : T-13 pour les six profils | paire de polices (identique partout) |
| `dossierClient.ts:50-60` | 9 motifs couple (lune de miel, voyage de noces, en amoureux, amoureux, en couple, couple, à deux / tous les deux / rien que nous deux, romantique, Saint-Valentin) | profil couple |
| `dossierClient.ts:64-71` | 3 activités (randonnée, baignade, balade), regex client et regex « montre » (levada, sentier, plage, crique, jardin, quai...) | indice de sortie en dernier |
| `reglagesCompositeur.ts:209` | `COUPLE_PHOTOS_A_DEUX_MIN` = 3 (CG-38, à valider) | seuil couple deviné |
| `reglagesCompositeur.ts:41-43` | `CHAPITRES_MIN` 1, `CHAPITRES_MAX` 8, `JOURS_PAR_CHAPITRE` 3 (N-32) | chapitrage sans voyage |
| `reglagesProjet.ts:44-48` | `MELANGES` : plus_de_photos {riche 6 (`PERSONNES_MAX_DOUBLE`), aérée 2, 20 %}, comme_propose {5, 2, 20 %}, plus_d_air {4, 2, 30 %} | densité en photos par double (densiteDuMelange, l. 246) |
| `reglagesProjet.ts:233-241` | `dense` 0 = plus_d_air, 1 = plus_de_photos ; `rythme` 0 = régulier, 1 = contrasté ; `gens` 2 = dernière page « gens » | goûts vers projet |
| `reglagesProjet.ts:58` | `PART_FOLLES` sobre 0,10, equilibre 0,15, stylise 0,25 ; `FOLLES_MAX` 3 | lot 1 seulement (Analyse), non lu par le moteur |
| `goutsEditeur.ts:70, 76-77` | `ton` 0 = evenement, 1 = fete ; `couleur` 0 = sobre, 1 = stylise (equilibre si `dense = 0`) | fiche proposée |
| `index.ts:149-151` | `NIVEAUX_PAR_AMBIANCE` : sobre [sobre], equilibre [sobre, éditorial], stylise [éditorial, affirmé] | accords permis |
| `index.ts:42` | densité visée = milieu de fourchette -0,25 (sobre) / +0,25 (stylise) | N-48b |

### 6. Tests

| Script | Couvre |
|---|---|
| `scripts/verif-mep-dossier-client.ts` (130 l.) | CG-37 à CG-41 (cases, couple, activités, selfie, `ficheAvecDossier`) |
| `scripts/verif-mep-reglages-projet.ts` (131 l.) | `ficheDuProjet`, `choixDuProjet`, `projetMoteur`, CG-170 à CG-173 (`parametresDuProjet`, `reglagesDuProjet`) |
| `scripts/verif-mep-compositeur.ts` | `autresTailles` (l. 240), `lireFiche` (l. 249), `entreeDepuisEditeur` (l. 152, 268) |
| `scripts/verif-mep-compositeur-v2.ts`, `verif-mep-magazine-az.ts` | CG-73 (l. 382 de magazine-az), compositeur de bout en bout ; `verif-mep-accords.ts` l. 132-135 pour CG-73/CG-26 |
| `scripts/verif-mep-socle.ts` (l. 184-185) | `QUESTIONS_SOCLE` : 27 questions, états valides |
| `scripts/verif-collectif.ts` (l. 10340-10410, 10951-10993) | `lireGouts`, `versBase`, avancement ; `reglagesDepuisGouts` et pureté de `goutsEditeur.ts` |
| `scripts/verif-atelier.ts` (l. 113-117, 2816-2818, 6642) | `reponseValide`, `premierManquant`, `CHAMPS_QUESTIONNAIRE`, route `numero` |

Sans test dédié (grep dans `scripts/`) : `themeDeLOccasion` (seulement via `compositeur`/`magazine-a-z`, aucune assertion directe : `verif-mep-dossier-client.ts` passe par `lireDossierClient`) ; `devinerFiche`, `ficheEffective`, `profilDe`, `sobreDe`, `tailleACompose`, `chapitrer`, `lieuDuVoyage` (aucun script ne les importe nommément, seuls `compositeur-banc.ts` et `compositeur-rejeu.ts` appellent des parties) ; le chemin `chargerCatalogue.ts#catalogueDeDossier` (non vérifié : pas cherché dans les `verif-*`) ; `Analyse.tsx#EditeurMot` (écran). Non vérifié : que `verif-atelier.ts` exécute `composer`.
`verif-atelier.ts` ne touche pas le compositeur : il teste le questionnaire côté site, pas son passage dans l'éditeur.

### 7. Écarts et risques

1. **Doc périmée.** `L/regles/dossierClient0312.ts:3-4` dit « ALLUMÉ NULLE PART ». Faux : `dossierClient: true` est dans `REGLAGES_MOTEUR_A_Z` (`types.ts:504`) donc dans `REGLAGES_EDITEUR`. Même chose, dans le même esprit, pour la doc de `goutsEditeur.ts:12-14` qui dit que `densite`, `rythme`, `gestesForts`, `derniere` sont « affichées, jamais appliquées » : depuis le 08/12 `choixDuProjet` applique dense, rythme, gens automatiquement (voie 1, section 2.D). Les deux voies coexistent sans se coordonner.
2. **Le paramètre `gout` de `proposerAccords` n'est alimenté par aucun questionnaire.** Appelants : `couleursEcran.ts:45` (`combosDuCatalogue(p, L)`, sans gout), `Accords.tsx:59` (`proposerAccords(photos, null, SUGGERES)`), `compositeur/index.ts:133` (sans gout). Le goût passe uniquement par `fiche.ambiance` vers `NIVEAUX_PAR_AMBIANCE` (CG-73) et donc seulement si l'atelier applique ou saisit l'ambiance. La question `couleur` du B2B (papier clair ou aplats) n'atteint pas le moteur sans geste manuel.
3. **Les 3 questions sur 8 qui ne règlent rien** : `typo`, `mots`, `chapitres` (`goutsEditeur.ts:34`). Le responsable répond, l'atelier le voit, le moteur ne le lit pas. Aussi `gens` = 0 ou 1 (groupes partout, quelques-uns) ne dit rien de la dernière page (`reglagesProjet.ts:229`, `goutsEditeur.ts:83`).
4. **`ton` du B2B écrase un thème possible** : « Institutionnel/Festif » devient `theme` evenement/fete, qui détermine le profil (`profilDe`). Appliqué seulement sur champ vide (`goutsEditeur.ts:138`), donc risque faible, mais le thème « ville » ou « plage » ne peut pas venir des goûts.
5. **Édition collective : pas de dossier.** `catalogueDEdition` ne pose pas `projet.dossier` (`chargerCatalogue.ts:200-216`) donc `ficheAvecDossier` ne fait rien (`depuisEditeur.ts:197`). M-54 (`decisions.ts:249-251`) dit de lire organisation, événement, dates, texte d'invitation : seul le nom `organisation · evenement` passe, comme `titre` du projet (`catalogueDEdition`, `nom`), pas comme occasion/histoire. L'invitation (`invitation_texte`) et les dates (`dates_texte`) n'atteignent pas le moteur. Q-C05/Q-C06 « posee_site » ne s'appliquent donc qu'au particulier.
6. **Pagination prévue du B2B non transmise.** `pagination_prevue` arrive en `pagesPrevues` (route `photos` de l'édition, l. 189 ; `chargerCatalogue.ts:211`) mais le commentaire dit « PAS pour la taille composée (lot 2) » ; `entreeLocale` met `pagesCommandees: e.projet?.nbPagesCible` (`Composer.tsx:132`), nul en édition (`chargerCatalogue.ts:208`). Une édition compose donc à la taille « machine ».
7. **Réponses perdues entre navigateurs.** La fiche saisie (personnes, lieux, préférées, thème, ambiance, profil) et la saisie projet vivent dans IndexedDB du navigateur de l'atelier (`composerClient.ts:76-81`), pas en base : changer de poste ou vider le stockage les perd (la proposition, elle, est reprise depuis la trace en base, l. 99-103). Les préférées (« Vos photos préférées ») n'ont aucun écran client.
8. **Champs du site qui ne nourrissent pas le moteur** : `sous_titre`, `mot_quatrieme`, `pays` de livraison, `prenom` ; `histoire` n'est lue que pour couple et activités (aucun ton, aucune ambiance : Q-C05 décrit des effets sur `ton`/`rythme_contraste` qui n'existent pas dans le code).
9. **Le titre client est tronqué à 34** à l'écriture (`route.ts:56`) alors que `lireFiche` accepte 80 (`fiche.ts:49`) : pas de conflit, mais deux plafonds.
10. **`QUESTIONS_SOCLE` décrit un moteur non branché** : Q-C01 (« Combien étiez-vous ? ») promet `groupe_taille`, `photos_max_double +2` pour 7 et plus, etc. ; seul le premier a un équivalent (`fiche.personnes`). Q-A03 « Ambiance » : sobriété 0,2/0,5/0,8 n'existe pas en code (le code a un booléen `sobre`). À ne pas lire comme une spec livrée.
11. **Doublons de questions** : « personnes » est posée à l'atelier (Analyse) ET devinée (M-04) ET écrasée à 2 par un couple (CG-39) ; la valeur effective dépend de `e.fiche.personnes` (`index.ts:578`) : une saisie atelier prime, sinon 2 si couple. « Ambiance » : saisie atelier, déduite du voyage (`fiche.ts:125-126`) et proposée par le goût `couleur`.
12. **Ordre de priorité du thème** : fiche saisie, puis case d'occasion (CG-37), puis `themeDeLOccasion` sur la phrase entière (N-54, `index.ts:560`), puis `devinerFiche` (`ficheEffective` a déjà posé le deviné avant, `index.ts:546` : donc le thème deviné par les photos/voyage EST dans `fiche.theme` AVANT la lecture de l'occasion, et l'occasion n'est lue que s'il est vide). Conséquence : une occasion « Un road trip » ne l'emporte pas sur un thème que les photos ont deviné (annee ou evenement par durée). Non testé directement.

---

## B. Intelligence : la lecture des photos (moteur « Lecture »)

Dépôt lu : `origin/main` (294d4a7a). Aucun fichier du dépôt modifié. Chemins relatifs à `src/lib/mise-en-page/` sauf mention. Les lignes sont celles de ce dépôt.

Vue d'ensemble vérifiée : la lecture est faite en DEUX temps, tous deux déclenchés depuis l'écran admin.
(1) Mesure locale sans IA, dans le NAVIGATEUR (`[id]/mesuresClient.ts`) : netteté, empreinte, visages (MediaPipe), saillance, lumière, palette, aplats, chaleur. Le module pur `editeur/mesures.ts#lireMesures` en tire floues, piles, similaires.
(2) Lecture IA, par la route `api/admin/atelier/mise-en-page/lecture-ia` (OpenAI, gpt-5.4 planches, gpt-5.1 regard/voyage). Les pixels ne sont lus que dans le navigateur ; la route relaie.
Le plan « socle » (moteur Lecture, `moteurs/contrats.ts` ligne 34 et suivantes, règles `LEC-xxx`) n'est lu par aucun module de l'éditeur ni du compositeur : voir §6.

### 1. Fichiers

| Chemin | Lignes | Rôle |
|---|---|---|
| editeur/mesures.ts | 344 | Type `Mesure`, netteté (laplacien par cases), dHash, `lireMesures` (floues, piles rafale/doublon, similaires, zones, palette), k-moyennes. |
| editeur/saillance.ts | 165 | Carte de saillance (résidu spectral FFT 64x64), `zoneImportante` (visages + masse), `chaleurCompacte` 16x16. |
| editeur/visagesTuiles.ts | 50 | Détection de visages en tuiles (M-31/N-60) : découpe `tuilesDe`, fusion `fusionnerVisages`. |
| editeur/tags.ts | 123 | Tags locaux (floue, doublon, rafale, similaire, sombre, brulee, capture, visage_flou, visages), `estCapture`, `lectureDePhoto`. |
| editeur/lectureIA.ts | 877 | Format `bellajour-lecture-ia` v1 à v7 : types, validateur `lireLectureIA`, `relierLectureIA`, tags IA, `lieuSur`, `pilesAvecIA`. |
| editeur/lireLesPhotos.ts | 1405 | Entonnoir A, consignes/schémas OpenAI (planche B, regard C, voyage, lieux), garde `gardeLecture`, relecture des réponses, M-13, `versLectureIA`. |
| editeur/lectureComplete.ts | 395 | Complément d'une lecture ancienne (planche P six/dix, regard R, classement K), `planComplement`, `appliquerComplement`. |
| editeur/moments.ts | 107 | Moments (pause 120 min) et séjours (changement de ville), nom du moment par l'heure. |
| editeur/faits.ts | 115 | Faits calculés sur les dates (jour, étendue, heure, nombre) pour titres/légendes ; `texteDeFait`. |
| editeur/reglages.ts | 76 | `REGLAGES` : 46 seuils nommés (valeur, règle, date, raison), `versionReglages`. |
| lieux.ts | 120 | Lecture pure des réponses Geoapify (inverse, lieux proches, ville), `assembler`, `choixDeLieux`, `pointsValides`. |
| compositeur/depuisEditeur.ts | 206 | PONT lecture vers compositeur : `entreeDepuisEditeur` (Mesure + LectureIA vers `PhotoCompo`), `bandeCalme`, `champsV7`. |
| compositeur/selection.ts (fonction `charger`, l.118-195) | 254 | `PhotoCompo` vers `Ph` : forme, dpi, nombre de personnes, lieu sûr, corps. Entrée du sélecteur (étape suivante). |
| compositeur/analyse.ts | 170 | Page Analyse : ligne du projet, tags corrigeables, filtres. Présentation et corrections, ne lit rien. |
| doublons.ts | 142 | HORS ÉTAPE : « doublon » = même photo posée deux fois VOULUE (habillage), pas un doublon détecté. |
| etiquettes.ts | 187 | HORS ÉTAPE : étiquettes d'un GABARIT (niveau graphique, rôles), pas d'une photo. |
| detourage.ts | 435 | PÉRIPHÉRIE : codec du masque de détourage (PNG base64) ; le calcul est dans `[id]/detourageClient.ts`. |
| (app) api/admin/atelier/mise-en-page/lecture-ia/route.ts | 172 | Relais OpenAI (Responses API), garde, relecture stricte, coût. N'écrit rien. |
| (app) api/.../mise-en-page/lieux/route.ts | 64 | 3 appels Geoapify par point, relus par `lieux.ts`. N'écrit rien. |
| (app) api/.../mise-en-page/photos/route.ts | 107 | Lecture seule des photos d'un dossier : dimensions, `prise_le`, appareil, ville, pays, GPS, empreinte, URLs signées R2. |
| (app) admin/atelier/mise-en-page/[id]/mesuresClient.ts | 219 | Mesure navigateur (canvas 256 px, MediaPipe), cache IndexedDB `v5`, `mesurerManquantes`, `useLecture`. |
| (app) [id]/{lectureIAClient,lireLesPhotosClient,completerClient,lieuxClient}.ts | 60 / 144 / 150 / 74 | Pilotes navigateur : lecture IA gardée en IndexedDB, appels route, lieux gardés en localStorage. |
| (app) [id]/chargerCatalogue.ts | 276 | `photoMaqDeDossier` / `photoMaqDEdition` : base vers `PhotoMaq` (date, appareil, ville, pays, gps). |

`editeur/pretri.ts` n'existe pas dans ce dépôt (le wc a échoué). Le tri est `editeur/tri.ts` (autre étape).

### 2. Entrées / sorties

**Entrées**
- Pixels : vignette 256 px max, gris (0,299 R + 0,587 V + 0,114 B), `mesuresClient.ts:105-141`. Source : `vignette` sinon `moyenne` de l'adresse (l.174).
- EXIF/base : `PhotoDossierMep` (`api/.../photos/route.ts:75-88` : `priseLe`, `appareil`, `lieuVille`, `lieuPays`, `gpsLat/gpsLon`, `empreinte`), mis en `PhotoMaq` par `chargerCatalogue.ts:128-152` (type `PhotoMaq`, `editeur/types.ts:41`). `empreinte` de la base n'est PAS reprise dans `PhotoMaq` (écart, §6).
- GPS vers lieux : `pointsValides` (`lieux.ts:110`, 12 points max) puis Geoapify (`api/.../lieux/route.ts:48-53`).
- Réponses IA : enveloppe OpenAI relue par `lireEnveloppe` (`lireLesPhotos.ts:289`), puis `lireReponsePlanche6` (l.710), `lireReponseRegard` (l.340), `lireReponseVoyage` (l.1103), `lireReponseLieux` (l.1175), `lireReponseComplement/Classement/RegardComplement` (`lectureComplete.ts:173,203,223`). Toute clé inconnue est refusée (donc aucune identité, D29).

**Sorties (types réels)**
- `Mesure` (`mesures.ts:31`) : `nettete`, `dhash`, `visages?`, `zone?`, `lumi?`, `palette?`, `netteteSujet?`, `aplats?`, `chaleur?`, `texte?`. Gardée en IndexedDB `bj-mep-mesures`, version `v5` (`mesuresClient.ts:23-24`). Rien en base.
- `Lecture` (`mesures.ts:155`) : `floues`, `piles: Pile[]` (`Pile` l.154, `raison` rafale|doublon, `source?: "ia"`), `similaires?`, `zones`, `mesures?`, `palette?`, `mesurees`. Posée dans l'état par le geste `poserLecture` (`mesuresClient.ts:183`).
- `Tag` local (`tags.ts:13`) calculé à la volée par `tagsDeLecture` (l.62), jamais stocké.
- `Decoupage` moment/lieu (`moments.ts:20`), `Fait` (`faits.ts:14`), `LieuDetaille` (`lieux.ts:13`).
- `LectureIA` (`lectureIA.ts`, version max 7, l.59) : `photos: Record<nom de fichier, PhotoIA>` (`PhotoIA` l.87), `rafales`, `groupes`, `voyage?`, `lieux?`, `lecture {modeles, dollars, quand}`. Gardée dans le navigateur (IndexedDB, `lectureIAClient.ts:2-19`). Rien en base, aucune image gardée (en-tête route l.31).
- `TagIA` (24 valeurs, `lectureIA.ts:767-776`), `LectureIAReliee` via `relierLectureIA` (l.702).

**Consommation par l'étape suivante**
- `entreeDepuisEditeur` (`compositeur/depuisEditeur.ts:99`) fabrique `PhotoCompo` : `netteteRel` (netteté sujet / médiane, l.150-152), `visages`, `zone`, `palette`, `calme` (`bandeCalme`), `moment` (clé du `decoupage`), `ecart` (règles `atelier`, S-020 doublon, S-023 floue, S-027 rafale, l.146-149), `ia` (rôle, sujet, plan, personnes, lieu lu, champs v7 via `champsV7` l.44), `empreinte`=dHash, `chaleur`, `gps`, `chapitre`.
- `charger` (`compositeur/selection.ts:118`) la transforme en `Ph` : `forme` U/H/P/C/L (l.123-124), `dpi` par taille de cadre, `nbPers`, `lieuSur`, `corps`, `interet` (`ia.interet` sinon `REGLAGES_COMPO.INTERET_SANS_IA`).
- Côté éditeur manuel : `tagsDeLecture`, `sousPiles`, `pilesAvecIA` (`lectureIA.ts:855`) alimentent la bibliothèque et le tri.

### 3. Règles implémentées (ID tels que dans le code)

| ID | fichier#fonction | Déclencheur (seuil nommé) | Action | Repli |
|---|---|---|---|---|
| R72 | mesures.ts#netteteLocale (l.68), varianceLaplacien (l.84), dHash (l.106) | toute image grise l x h | netteté = 2e meilleure variance du laplacien sur 4x4 cases ; empreinte dHash 64 bits (9x8) | image < 12 px de côté : variance globale (l.70) ; < 3 px : 0 |
| R73 | mesures.ts#lireMesures (l.205-208, 267-270) | `flou_absolu` 40 ; `flou_relatif` 0,2 x médiane ; `flou_min_mesures` 12 ; `flou_nuit` 70 | photo floue si sous 40 OU sous 20 % de la médiane (sauf gris moyen < 70 : seulement sous 40) ; une floue sous une pile n'est pas signalée | moins de 12 mesures : `seuil` = -1 donc AUCUNE floue, même sous 40 (l.208, l.270) |
| R74 | mesures.ts#lireMesures (l.230-236) | par déposant : `rafale_secondes` 2 s + consécutives + `rafale_proche_hamming` 24 ; ou `rafale_large_secondes` 60 s + `rafale_hamming` 16 | union des photos en rafale | photo sans date : exclue des rafales (l.213-219) |
| R140 | mesures.ts#lireMesures (l.232-235) | consécutives, `rafale_suite_secondes` 30 s, hamming <= `rafale_suite_hamming` 20 + `rafale_tournee_marge` 4 si orientations différentes | rafale aussi | aucun repli (condition seule) |
| R75 | mesures.ts#lireMesures (l.240-246) | hamming <= `doublon_hamming` 8, toutes paires du catalogue | union en pile « doublon » (« rafale » si un membre est en rafale, l.257) | empreinte mal formée : distance 64 (l.135), jamais unie |
| R76 | mesures.ts#meilleure (l.190) | choix de la tête d'une pile | plus nette, puis plus grande en pixels, puis id | netteté absente = -1 |
| R93 | mesures.ts#lireMesures (l.275-292) ; tags.ts MOT_TAG | `similaire_hamming` 12, `similaire_minutes` 10, hors même pile | groupes « similaires » (tag seul, rien n'est caché) | sans date ou empreinte : exclue |
| R94 | tags.ts (en-tête, MOT_TAG l.17) | chaque tag | affiche la règle d'origine | aucun repli codé |
| A3 | tags.ts#estSombre / estBrulee (l.50-51) | gris moyen < `sombre_moyenne` 35 (ou > `claire_moyenne` 225) ET part écrêtée > `ecretage_part` 0,4 | tag sombre / brulee | sans `lumi` : faux |
| A4 / R141 | tags.ts#estCapture (l.41) | pas d'appareil OU pas de date ; ET rapport >= `capture_rapport` 1,9 ; ET (nom en .png OU `texte` >= `capture_texte_lignes` 10 sans visage et `aplats` >= `capture_aplat_texte` 0,3) | tag capture | `texte` jamais posé par le navigateur (mesures.ts:41) : branche texte dormante ; appareil absent (édition collective) ne compte que par `!date` |
| A7 | tags.ts#aVisageFlou (l.52) | netteté du plus grand visage < `visage_flou` 0,35 de celle de l'image ET image > 0,5 x médiane | tag visage_flou | sans netteté de visage : faux |
| A6 | mesuresClient.ts#visagesDetecteur (l.59) ; tags `visages` | `visage_confiance` 0,5 (MediaPipe BlazeFace short range) | boîtes de visages | détecteur indisponible : zone de la seule saillance (`visagesDe` rend `null`, `zoneImportante(visages ?? [], carte)`) |
| M-31 / N-60 | visagesTuiles.ts#tuilesDe, fusionnerVisages ; mesuresClient.ts:78-98 | photo avec rapport > `TUILES_RAPPORT_MIN` 1,2 ; tuile gardée si note >= `TUILES_SCORE_MIN` 0,6 ; fusion IoU > `TUILES_IOU_MEME` 0,3 | image entière + carrés au pas de `TUILES_PAS` 0,6 | erreur de détection : `null`, la photo reste sans visage |
| R-20 / R-21 | saillance.ts#zoneImportante (l.139) | `masse_saillance` 0,85 ; `air_tete` 0,15 | zone = visages + 15 % de hauteur au-dessus, élargie à la masse saillante si compacte (< 0,6 de l'image, l.147) | sans visage ni carte : `null` (recadrage centré) |
| B1 | saillance.ts#carteSaillance (l.76), chaleurCompacte (l.157) | chaque mesure | carte 64x64 puis 16x16 en chiffres 0-9 (256 caractères) | aucun repli codé |
| E1 | mesures.ts#paletteDePixels (l.333), paletteDuMagazine (l.340) | chaque mesure ; pas de 8 px | 5 teintes par photo, 6 pour le magazine (k-moyennes 12 itérations) | liste vide : `[]` |
| A2 | mesuresClient.ts#netteteDans (l.118) | boîte >= 8 px | `netteteSujet` (visage le plus grand, sinon zone) | boîte trop petite : absente |
| R71 | lieux.ts (assembler l.83, choixDeLieux l.94) | lieu nommé <= `RAYON_PRECIS_M` 300 m ; ville <= `RAYON_VILLE_M` 50 km | propositions de lieux pour titres | tout `null` : `assembler` rend `null` |
| CG-140 / CG-143 | lieux.ts#lieuxProchesDepuisLieux (l.63, max 5) ; lireLesPhotos.ts#consigneRegardLieu (l.894), corpsRegardLieu (l.904) | candidats du GPS donnés à l'IA | `lieu_vu` (lectureIA.ts:129) | pas branché à la route (§6) |
| R-66 / D7 | faits.ts#faitsDePage (l.21) | photos de la page avec date | jour, moment, heure (1 photo), nombre du jour, mois | photo sans date : aucun fait |
| R180 | faits.ts#texteDeFait (l.90) | cadre de signature avec `fait` | texte du fait par défaut | sans date : `null` |
| (aucun ID) | moments.ts#decouper (l.59) | `PAUSE_MOMENT_MIN` 120 min ou jour différent ; changement de commune | moment, séjour | lieu absent : reprend celui d'avant puis d'après (l.90-91) ; sans date : « Sans date » |
| R190 | lireLesPhotos.ts#choisirPourRegard (l.438) | `PART_REGARD` 0,25 ; max `REGARD_MAX_CANDIDATES` 40 ; texte lisible max `REGARD_MAX_TEXTES` 20 | photos envoyées au regard fin (gpt-5.1) | déjà regardées exclues |
| R192 | lireLesPhotos.ts#aEnvoyer (l.125) | photo déjà lue | jamais renvoyée sauf « Relire tout » | aucun repli codé |
| A (entonnoir) | lireLesPhotos.ts#entonnoirA (l.109) | écartée atelier, sous pile, floue, capture, sombre, brûlée, ou grand côté < `TROP_PETITE_PX` 1600 | non envoyée à l'IA, raison gardée | aucun repli codé |
| R194 | lectureIA.ts#photoCorrigee (l.736) ; lireLesPhotos.ts#corrigerTag (l.605) | correction de l'atelier | la correction prime partout | sans correction : même objet |
| R143 à R146, R193 | lectureIA.ts#tagsIA (l.818), MOT_TAG_IA (l.776-799) | rôle IA, groupes, rafales, captures | 24 tags IA filtrables | lecture absente : table vide |
| R145 | lectureIA.ts#pilesAvecIA (l.855), propositionRafale (l.873) | rafale lue par l'IA | piles IA priment sur les piles mesurées | sans lecture : piles inchangées |
| R147 | lectureIA.ts#lieuSur (l.750) | `lieu_ia_confiance` 0,7 ET statut « sur » | lieu proposé en premier | sinon `null` ; `CONFIANCE_LIEU_LU` 0,9 pour un lieu lu sur panneau (lireLesPhotos.ts:477) |
| R196 / T-203 | lireLesPhotos.ts#gardeLecture (l.375) | clé `libre-<uuid>` ; `dossier:<token>` seulement si env `MEP_LECTURE_IA_CLIENTS=1` ; sans `OPENAI_API_KEY` | autorise ou refuse (403 `photos_clients_non_autorisees`, 503) | une édition collective ne passe jamais |
| M-13 | lireLesPhotos.ts#arretIllisibles (l.1338), plancheSansVide (l.1345), lectureSuspecte (l.1363) | illisibles > `lecture_illisibles_max` 0,1 ; « à écarter » > `lecture_ecarter_max` 0,5 ; planche >= `lecture_planche_uniforme_min` 8 au même rôle | arrêt avant paiement ; lecture marquée douteuse, non utilisée | un rôle corrigé n'est jamais douteux |
| M-05 | lireLesPhotos.ts#consigneLieux (l.1153), lireReponseLieux (l.1175) | chapitres du voyage ; `LIEUX_PAR_CHAPITRE` 3 ; `LIEUX_SANS_DATE_MAX` 36 | lieu par chapitre avec preuve, sorte de chaque nom | photo sans preuve : « douteuse » dans `charger` (`charger`, boucle sur `lieux.sansDate`, après l.195 : l.196-200 environ, non revérifié) |
| (dégradation, « 1 € par projet ») | lireLesPhotos.ts#planDegradation (l.1232), heriterPlanche (l.1254) | plus de `LECTURE_MAX_PHOTOS` 600 photos | 600 lues réparties, les autres héritent de la plus proche (dHash puis temps) | non mesuré sur un gros lot (commentaire l.1230) |
| N-33 / M-01 | selection.ts#charger (l.126-134) ; depuisEditeur.ts | lecture IA absente ou sans le champ | nombre de personnes = visages comptés (min 3 en v1) | v1 : `ia ? groupe=3 : min(3, visages)` |
| D29 | lectureIA.ts, lireLesPhotos.ts (validateurs) | toute réponse IA | clé inconnue refusée : jamais une identité | aucun repli codé |

IDs repris des commentaires seulement ; les IDs de sélection S-0xx cités ci-dessus (S-020, S-023, S-027) sont posés par `depuisEditeur.ts:146-149`, la règle S-0xx elle-même est une autre étape.

### 4. Valeurs en dur (hors `reglages.ts`)

Fichiers de réglages nommés : `editeur/reglages.ts` 46 seuils (grep `valeur:` = 46) ; `compositeur/reglagesCompositeur.ts` 285 seuils `r(...)` en 6 tables (REGLES_COMPO l.16, POSE l.63, V2 l.152, PLACE l.226, GEOMETRIE l.241, MAGAZINE_AZ l.266), surtout hors étape ; `etiquettes.ts#REGLAGES_ETIQUETTES` 11 seuils (gabarits, hors étape) ; `detourage.ts#REGLAGES_DETOURAGE` 12 entrées ; `visagesTuiles.ts` 4 constantes ; `lieux.ts` 3 constantes.

| fichier:ligne | valeur | ce que ça décide |
|---|---|---|
| mesures.ts:69 | N = 4, on garde la 2e variance | netteté = zone nette, pas moyenne (R72) |
| mesures.ts:106-107 | dHash 9x8 | empreinte 64 bits, base de toutes les piles |
| mesures.ts:333 | 5 teintes ; mesures.ts:343 : 6 teintes, 2 premières par photo, poids 2/1 | palette photo et magazine |
| tags.ts:55 | 0,5 x médiane | seuil de netteté d'image pour juger un visage flou |
| tags.ts:57 | médiane = élément `t[len>>1]` (médiane haute) | médiane de netteté des tags (différente de mesures.ts:183 qui moyenne les deux du milieu et de depuisEditeur.ts:103 `nets[floor(n/2)]` sur netteteSujet) |
| saillance.ts:17 | COTE 64 ; l.147 : 0,6 | taille de la carte ; saillance « compacte » ajoutée aux visages |
| saillance.ts:161 | grille 16, échelle 0-9 | carte de chaleur gardée dans la mesure |
| mesuresClient.ts:17 | COTE 256 | résolution de toute mesure (donc seuil de netteté 40 calibré dessus) |
| mesuresClient.ts:18-20 | EN_VOL_MAX 4, PAQUET 20 | parallélisme et fréquence de pose de la lecture |
| mesuresClient.ts:154 | MESURE_DELAI_MS 15000 | au-delà, photo « sans mesure » |
| mesuresClient.ts:132-135 (l.114 : coefficients gris 0,299/0,587/0,114) | noirs < 8, blancs > 247 | écrêtage (A3) |
| mesuresClient.ts:136-140 | quantification >> 4, top 3 couleurs | `aplats` (A4) |
| depuisEditeur.ts:23-35 | bandes lignes < 5, >= 11, colonnes < 6, >= 10 ; poids 0,5 ; seuil 2/9 | zone « calme » pour poser un titre |
| selection.ts:123 | rapport >= 1,9 U, <= 0,55 H, < 0,9 P, < 1,15 C | classe de forme de chaque photo |
| selection.ts:107 | cadres 420x297, 210x297, 210x148,5, 105x148,5 mm ; `tropPetite` si aucun dpi >= 200 (l.148) | résolution suffisante pour imprimer |
| selection.ts:181-185 | corps = 3 x largeur, 7 x hauteur du visage | silhouette protégée sous un visage |
| moments.ts:16 ; l.40-45 | pause 120 min ; heures 5/11/14/18/22 | découpe en moments et nom du moment |
| lieux.ts:22-24 ; route lieux l.20-21 | 300 m, 50 km, 12 points ; 6 s ; catégories Geoapify ; limites 5 et 1 | lieux nommés proches |
| lireLesPhotos.ts:55-56, 61-64 | gpt-5.4 / gpt-5.1 ; 2,5 et 15 $ / 1,25 et 10 $ par million de jetons (lus le 13/11) | modèles et coût affiché |
| lireLesPhotos.ts:85-96 | 16 par planche, case 384 px, 1536 px, 1024 px, JPEG 0,82 | planches et images envoyées |
| lireLesPhotos.ts:640-642 | 40 candidates, 20 textes, 600 photos | plafonds de la dégradation |
| lireLesPhotos.ts:703-705, 272 | effort « low » (planche), « none » puis repli « minimal » (regard, route l.80-83) | profondeur de raisonnement |
| lireLesPhotos.ts:1133-1137 | 3 repères par chapitre, 6 colonnes, 320 px, 36 sans date | planche des lieux |
| route lecture-ia l.47, 51-52 | `maxDuration` 60, BUDGET 55 s, attentes 3 s puis 6 s (relance sur 429/5xx l.84) | délai et relances sur 429/5xx |
| lectureComplete.ts:48-50 | regard complémentaire 40, classement dès 2, 16 candidates (l.331) | périmètre du complément |
| lectureComplete.ts:41-46 ; lireLesPhotos.ts:81, 1264 | 0,2005 $ / 161 ; 0,0192 $ ; 0,0563 $ / 40 ; 0,2323 $ / 161 | estimations de coût (chiffres de banc) |

### 5. Tests

Harnais : `scripts/verif-atelier.ts`. Les 38 `verifier*` de `scripts/verif-mep-*.ts` sont tous importés et appelés dans `verif-atelier.ts` (chaque nom y apparaît 2 fois : import l.474-536 et appel). Exception : `verif-mep-compositeur-v2.ts` (`verifierCompositeurV2`) est appelé par `verif-mep-compositeur.ts:303`, donc indirectement. Pas de CI. `scripts/calibrer-lecture.ts` n'est dans aucun harnais.

| Module | Scripts qui l'importent / l'exercent (grep des symboles) |
|---|---|
| mesures.ts | verif-mep-editeur (dHash, distanceHash, lireMesures), lecture-ia, vague-1, verif-collectif, compositeur(-v2), lire-les-photos, magazine-az |
| saillance.ts | verif-mep-editeur (carteSaillance, zoneImportante, chaleurCompacte) |
| visagesTuiles.ts | verif-mep-analyse-v2 |
| tags.ts | verif-mep-editeur, lecture-ia, vague-1 |
| lectureIA.ts | lecture-ia, lire-les-photos, lecture-complete, compositeur, regles, socle, revue-da, magazine-az, vague-1 |
| lireLesPhotos.ts | lire-les-photos (gros du test), compositeur, magazine-az, lecture-complete, revue-da, verif-collectif |
| lectureComplete.ts | verif-mep-lecture-complete |
| moments.ts | verif-mep-editeur (nomDuMoment), signatures |
| faits.ts | verif-mep-editeur, signatures (texteDeFait, periodeDe) |
| reglages.ts | editeur, lecture-ia, regles, socle, trace, vague-1, recette, verif-collectif |
| lieux.ts | verif-mep-editeur (assembler, choixDeLieux, pointsValides), magazine-az |
| depuisEditeur.ts | analyse-v2, compositeur, couvertures-proposees, dossier-client, lecture-complete, magazine-az |
| compositeur/analyse.ts | verif-mep-analyse-v2 |
| detourage.ts | verif-mep-detourage |
| doublons.ts / etiquettes.ts | habillage / choix-gabarit, reglages-gabarit, editeur (hors étape) |

**Fonctions de l'étape sans aucune référence directe dans les harnais** (aucun `grep -w` dans `scripts/verif-*.ts`) : `netteteLocale` et `mesurerGris` (seul `calibrer-lecture.ts`, hors harnais), `boiteDeMasse`, `reduireGris`, `aVisageFlou`, `decoupage`, `lieuDepuisInverse`, `heriterPlanche`, `choisirReperes`, `lireReponsePlanche8`, `kMoyennes`, `paletteDuMagazine`, `secondesDe`, `pilesAvecIA`, `bandeCalme`. Plusieurs sont couvertes indirectement (lireMesures, versLectureIA, entreeDepuisEditeur) ; non vérifié ligne à ligne.
**Aucun test, par nature (navigateur, réseau)** : `mesuresClient.ts` (canvas, MediaPipe, IndexedDB), `lectureIAClient.ts`, `lireLesPhotosClient.ts`, `completerClient.ts`, `lieuxClient.ts`, `chargerCatalogue.ts` (la partie pure `photoMaqDeDossier` n'est pas citée dans les harnais lus, non vérifié) et les trois routes API (aucun appel réel OpenAI ni Geoapify : le harnais rejoue les corps et les relectures).
Sur la consigne « v3-garder » : `verif-mep-lire-les-photos.ts:264-282` prouve que `corpsPlanche6(img, "v3-garder")` et `corpsRegard(..., "v3-garder")` ne changent que texte et schéma, et que l'absence de paramètre reste la production à l'octet.

### 6. Écarts et risques

1. **Consigne « v3-garder » non branchée à la route.** `lireDemande` (`lireLesPhotos.ts:391-410`) refuse toute clé hors `cle, etape, image, numeros, indice, candidate` (`champ_inconnu`), et la route appelle `corpsPlanche6(dem.image)` et `corpsRegard(dem.image, dem.pourquoi, dem.indice)` sans consigne (`route.ts:118`). Donc `garder`, `defauts`, `recadrage_propose`, `role_narratif`, `lumiere`, `type_endroit`, `activite`, `meme_endroit_que`, `lieu_vu` (v7) ne sont produits par la route de production dans aucun cas. Le commentaire de `lireLesPhotos.ts:42-47` le dit (« seul le banc la passe ») et `depuisEditeur.ts:179` aussi. Le compositeur lit pourtant ces champs (`champsV7`) : ils restent absents et chaque règle prend son repli. Rien de cette consigne n'a été joué sur de vraies photos (précision des boîtes non mesurée, l.46-47).
2. **Consignes écrites mais sans appel de route** : `corpsPlanche5`, `corpsPlanche7`/`CONSIGNE_B7`, `corpsMotif`, `corpsRegardLieu`/`consigneRegardLieu` (CG-143) n'ont aucun appelant hors `index.ts`, scripts de banc (`scripts/lecture-motifs.ts`, `verif-mep-magazine-az.ts`) et harnais. La route n'a pas d'étape « lieu par le GPS et la vue ». `REGLAGES_LIEU_GPS_VUE` (`compositeur/types.ts:536`) est dit « jamais dans REGLAGES_EDITEUR avant le oui de Mathias ».
3. **Socle non branché (vérifié)** : `moteurs/contrats.ts` (219 lignes) est un fichier de types, importé seulement par `scripts/verif-mep-socle.ts` et `scripts/socle-import.ts` ; `regles/socle/` n'est importé par aucun module de `editeur/` ni `compositeur/` (seul `contrats.ts` y importe un type, `Priorite`). 204 identifiants `LEC-n` distincts et 151 `INFO-` dans `regles/socle/genere/` (grep), aucun appliqué. `src/lib/mise-en-page/CLAUDE.md:123` le dit aussi. Le contrat `SortieLecture` (fiches, ensembles, lieux, projet, lecturesIA) n'a pas d'implémentation : la sortie réelle est `Lecture` + `LectureIA`.
4. **Doc de route périmée** : `route.ts:11-12` dit que `MEP_LECTURE_IA_CLIENTS` est « posée nulle part » ; `lireLesPhotos.ts:367-369` et `docs/reference/ETAT-PRODUCTION.md:128` disent posée le 18/11 en Production et Preview (dossiers de particuliers ouverts, éditions fermées). Les photos de clients partent donc chez OpenAI en production pour les dossiers (non vérifié côté Vercel).
5. **Tout dépend du navigateur.** Mesure, visages, saillance, palette, lecture IA gardée : IndexedDB (`bj-mep-mesures` v5, lecture IA) et localStorage (lieux). Rien en base. En navigation privée ou après vidage, tout est recalculé (et la lecture IA repayée) ; `lectureIAClient.ts:5` : « sans IndexedDB, la lecture vaut pour la séance ». Deux machines donnent deux lectures. Le détecteur MediaPipe est servi depuis `/mediapipe/1.2.2` et `/modeles/blaze_face_short_range.tflite` ; s'il manque, aucun visage ni zone de visage.
6. **Dépendance à un modèle externe** : gpt-5.4 et gpt-5.1 (OpenAI Responses API, prix lus le 13/11), non déterministe (rejouer une planche peut changer les tags), refus d'effort « none » géré par repli « minimal » (`route.ts:80-83`). Une réponse hors contrat est payée quand même (`route.ts:123`).
7. **Trois médianes de netteté différentes** (mesures.ts:183 moyenne des deux centraux ; tags.ts:57 médiane haute ; depuisEditeur.ts:103 `nets[floor(n/2)]` sur `netteteSujet ?? nettete`). `lectureDePhoto` (tags.ts:105) recalcule un seuil de flou à son compte, avec la médiane haute : l'explication affichée peut différer d'un cheveu de la décision de `lireMesures`.
8. **Floues désactivées sous 12 mesures** (`mesures.ts:208, 270`) : un petit album n'a aucune floue, même sous le plancher absolu 40.
9. **Calibration non rejouée** : R72/R73/R93 calibrés sur 302 à 408 photos de bêta-test à 256 px ; `mesuresClient.ts` mesure à 256 px (COTE), mais `reglages.ts` (flou_absolu) parle d'une vignette de 256 px et la source est la vignette 320 px (`mesuresClient.ts:3`) : l'échelle effective dépend de la vignette disponible.
10. **Branche « texte abondant » de `estCapture` dormante** : `Mesure.texte` n'est posée par aucune mesure (`mesures.ts:41`). Une capture JPEG sans appareil ni PNG n'est pas reconnue.
11. **`empreinte` de la base jamais utilisée** : la route `photos` la renvoie, `photoMaqDeDossier` ne la reprend pas ; le dHash navigateur sert seul (`reglages.ts` (raison de `doublon_hamming`) note que le site utilise un pHash DCT plus strict). Pas de lien entre les deux.
12. **Complexité** : doublons R75 comparent toutes les paires (O(n²), `mesures.ts:240-246`, commentaire de `enMots` : 2 000 photos = 2 millions de comparaisons) ; au-delà de 600 photos, la lecture IA hérite par ressemblance, règle « non mesurée sur un vrai gros lot ».
13. **Données non persistées** : mesures, lecture IA, lieux ne vont pas dans la sauvegarde du magazine (le commentaire de `lectureIA.ts:19-22` : « elle ne touche JAMAIS au magazine ni à sa sauvegarde »). Les corrections de l'atelier (R194) vivent à part (`CorrectionsAtelier`) et priment.
14. **Hors périmètre d'étape présents dans la liste de départ** : `doublons.ts` (doublon voulu, habillage), `etiquettes.ts` (gabarits), `detourage.ts` (masque), `compositeur/analyse.ts` (affichage des corrections) ne lisent aucune photo ; `editeur/pretri.ts` n'existe pas.

---

## C. Sélection : le tri (moteur « Tri »)

Dépôt lu : `origin/main` (294d4a7a). Lecture seule. Chemins relatifs à `src/lib/mise-en-page/` sauf mention. Date de l'inventaire : 11/12/2026.

**Quelle version tourne dans l'éditeur.** L'écran compose avec `REGLAGES_EDITEUR` (`[id]/Composer.tsx:99`, importé ligne 13), qui vaut `REGLAGES_PROJET` (`compositeur/types.ts:533`). Chaîne : `REGLAGES_V2_DEFAUT` (types.ts:489) + `REGLAGES_REVUE_DA` (:485, passants, plancherNote, paireMinute…) + `REGLAGES_BANC_MOTEUR` (:500) + `REGLAGES_MOTEUR_A_Z` (:502, dossierClient, accords…) + `REGLAGES_MOTEUR_REFAIT` (:510, **notesJustes, coupesSures**, pasDePageVide, recit…) + couvertures variées, titre hors du détail, titre qui se déplace, `projet` (:521 à :532). Donc l'éditeur est en **v2.1 + v3 + moteur refait + projet** ; `lieuGpsEtVue` reste éteint (types.ts:536). La v1 n'est choisie que si `DonneesEditeur.version === 1` (depuisEditeur.ts:197 et :204), c'est-à-dire par le script de rejeu (`compositeur-rejeu.ts:315`, option `--version 1`). Le tri v1 (`entonnoir`, selection.ts:218) n'est appelé que quand `e.v2` est absent (index.ts:665).

### 1. Fichiers

| Chemin | Lignes | Rôle |
|---|---|---|
| compositeur/selection.ts | 254 | `charger` (PhotoCompo vers `Ph`, forme, dpi, nombre de personnes, corps), `score` (S-001) et `entonnoir` (tri v1, TÉMOIN). |
| compositeur/selectionV2.ts | 196 | `entonnoirV2` : cinq causes d'écart fermées, réserve motivée, séries, sans-date par ressemblance, ordre de sortie ; `belle`, `groupeDuLot`. |
| compositeur/notes.ts | 203 | `noterCinq` : cinq notes lisibles, crans par quarts du lot ; `brutes`/`brutesJustes` ; `distanceEmpreinte`, `cleHeros`. |
| compositeur/notesJustes.ts | 118 | Lot C (CG-94 à CG-101) : netteté du sujet, défauts non enlevables, flore, personnes du voyage, `appliquerNotesJustes`. |
| compositeur/densite.ts | 131 | `TABLE_DENSITE` et `nombreVoulu` : combien de photos par double et pourquoi (N-44 à N-50) ; `phraseDouble`. |
| compositeur/index.ts | 1074 | Orchestration : `appliquerCorrections` (:105), `tailleDeLaMachine` (:47), `fondreChapitresMinuscules` (:58), `retourSelection` (:197), `repriseDeLaReserve` (:267), `formeAvantFond`, construction de `selection.photos` (:832 à :850). |
| compositeur/depuisEditeur.ts | 206 | Transforme l'état de l'éditeur en `EntreeCompo` : écartées par la lecture locale (doublon S-020, floue S-023, rafale S-027), marques de l'atelier. |
| compositeur/trame.ts (partie tri) | 1983 | Consomme `cand` et `ordreDeSortie` : réserve « pas de place » (:1207 à :1239, :1340), repêchage de la dernière photo (:1007 à :1076). Hors périmètre sinon. |
| compositeur/reglagesCompositeur.ts | 399 | Seuils nommés (REGLES_COMPO :16, REGLES_V2 :152, REGLES_MAGAZINE_AZ :266). |
| compositeur/types.ts | 667 | Types d'entrée et de sortie, `ReglagesV2` (:284), jeux de réglages (:485 à :536). |
| editeur/mesures.ts | 344 | AMONT du tri : `lireMesures` (:201) fabrique floues (R73), piles (R74, R75, R140), similaires (R93). |
| editeur/reglages.ts | (46 réglages) | Seuils de ces mesures (flou, rafale, doublon). |
| editeur/tri.ts | 193 | Tri MANUEL de l'atelier : quatre marques (coup de cœur, gardée, réserve, écartée), trois étiquettes, vues, bilan. Pur. |
| editeur/lecons.ts | 219 | Leçons quand l'atelier contredit la machine (`leconsDuTri` :69, `leconsDeLaPose` :110, `leconsDuPreTri` :132), instantané, questions. |
| compositeur/releve.ts | 267 | `releverDifferences` (:134) et `leconsDesDifferences` (:256) : leçons `ecart_proposition`. |
| doublons.ts | 142 | **Pas du tri** : « habillage », la même photo voulue plusieurs fois sur une page (D1 à D3). Ne pas confondre avec les doublons de photos. |
| editeur/pretri.ts | absent | **ARCHIVÉ le 16/11** dans `archive/pretri-2026-11/` (pretri.ts, BoutonPreTri.tsx, verif-pretri.ts, README) ; `editeur/index.ts:72` le dit ; aucun import restant (grep). `leconsDuPreTri` garde son nom pour les leçons déjà en base. |

Le moteur « Tri » du socle (`regles/socle/`, 160 occurrences de `TRI-`) n'est référencé par aucun fichier de `compositeur/` (grep `TRI-` : 0). Voir section 6.

### 2. Entrées / sorties

**Entrée.** `EntreeCompo` (compositeur/types.ts:223) : `photos: readonly PhotoCompo[]` (:111), `fiche`, `piles: number` (nombre de piles de la lecture locale, indice « lot trié »), `marques` (coups de cœur, gardées, M-13), `corrections?: CorrectionsAtelier` (:540 : `tags`, `marques.{coeurs,gardees,ecartees,sorties}`, `reponses`), `v2?: ReglagesV2` (:284), `projet?: ProjetCompo` (:262), `lectureDouteuse`, `pagesCommandees`, `couverture`.
`PhotoCompo` porte pour le tri : `netteteRel` (netteté du sujet / médiane du lot, 1 si inconnue), `visages`, `zone`, `palette`, `empreinte`, `chaleur`, `moment`, `ecart: {raison, regle} | null` (déjà posé par `depuisEditeur`), `gardee`, `ia: IAPhoto | null` (intérêt, rôle `a_ecarter`, sujet, plan, personnes, force d'image, expression, yeux fermés, point d'accroche, et les champs « v7 » : `defauts`, `personnesVoyage`, `deDos`, `flore`, `roleNarratif`…), `netteteSujetMesuree`, `gps`, `ville`.
Construction côté éditeur : `entreeDepuisEditeur` (depuisEditeur.ts:94 à :206) à partir de `Lecture` (floues, piles, mesures : editeur/mesures.ts).

**Interne.** `Ph` (selection.ts:16) : `s` (note S-001), `regles`, `reserve: [raison, regle] | null`, `ecart: [raison, regle] | null`, `gardee`, `douteuse`, `oeuvre`, `ancre`, et `v2?: PhV2` (:42) avec `notes: CinqNotes`, `cause: CauseEcart`, `serie`, `placement`, `belle`, `seuleTrace`, `floue`, `sortie`, `coeur`, `plafonne`, `netSujet`, `zone21`, `recadrable`.

**Sortie du tri seul.** v1 : `{ cand: Ph[]; trie: boolean }` (selection.ts:218). v2 : `ResultatSelectionV2 = { cand, groupe, ordreDeSortie }` (selectionV2.ts:45). Causes d'écart fermées : `CAUSES_ECART = ["doublon_exact","floue_sans_sujet","inimprimable","hors_sujet","atelier"]` (types.ts:553). Notes : `Cran`, `NoteLisible {valeur, cran, phrase}`, `CinqNotes` (types.ts:547 à :549).

**Sortie finale visible.** `ResultatCompo.selection: Selection = { photos: PhotoChoisie[]; compte: Record<EtatPhoto, number> }` (types.ts:570), `EtatPhoto = "posee" | "couverture" | "reserve" | "ecartee"` (:562). `PhotoChoisie` (:565) : `id, etat, chapitre, raison` (mots d'atelier), `detail` (raison technique), `regles[]`, `note`, `place`, `notes`, `cause`, `placement`, `serie`. Écrite à index.ts:832 à :850 : ecart => `ecartee` ; dans le magazine => `posee` ; en couverture => `couverture` ; sinon `reserve` (raison `x.reserve`, ou « laissée par la composition » P-02, ou M-10). Le journal `ResultatCompo.decisions: Decision[]` (types.ts:560 : `quoi, ou, detail, regles[]`) garde chaque décision et sa règle. `ResultatCompo.doubles: PourquoiDouble[]` porte « N photos ici parce que… ».

**Consommé ensuite.** (a) Par la trame : `construireTrame({P, cand, v2:{ordreDeSortie, groupe,…}})` (index.ts:708 à :719) ; la trame fixe les « pas de place » (trame.ts:1207 à :1239) et le nombre de pages (`tailleDeLaMachine`, index.ts:673, appelée sur `cand.length`). (b) Par les passes sur le magazine posé : reprise de la réserve (CG-35), retour sélection (CG-27), forme avant fond (CG-115) qui réécrivent `reserve`/`tri` (index.ts:230, :296, :745, :792). (c) Par l'écran Analyse (`selection.photos`, `notes`) et le relevé de différences (leçons).

**Tri manuel (hors compositeur).** `Magazine.tri: TriMagazine` (editeur/tri.ts : `coupsDeCoeur`, `choisies`, `reserve`, `ecartees`, `visees`, `etiquettes`) ; `marquer` (:99), `bilanTri` (:177). Il alimente `ecarteesAtelier` et `marques` de l'entrée (Composer.tsx:122 : `new Set(t.ecartees)`).

### 3. Règles implémentées (IDs cités dans le code)

| ID | fichier#fonction | Déclencheur (seuil nommé) | Action | Repli |
|---|---|---|---|---|
| M-13 | selection.ts#charger :165, #entonnoir :225 ; selectionV2.ts :90 ; index.ts#appliquerCorrections :105 | photo `gardee` ou `coeur` | marque de l'atelier prime : jamais écartée ni en réserve par une mesure (sauf atelier) | marque absente : pas d'effet |
| S-001 | selection.ts#score :197 | toujours | note = intérêt IA + gens + lieu + netteté − défauts | sans IA, intérêt = `INTERET_SANS_IA` 0,6 |
| M-08 / S-008 / S-012 / S-022 / S-010 | selection.ts#score :203 à :212 | personnes ≥ 1 ; ≥ 3 ; lieu sûr ; image de messagerie (`MSG_PX_MAX` 2000, sans date) ; objet serré d'intérêt < 0,5 | bonus ou malus à la note | S-010 ne joue pas pour flore/animal sous `notesJustes` (CG-100) |
| M-09 | selection.ts#entonnoir :229 | note < `PLANCHER` 0,45 | réserve « note … sous le plancher » (v1) | aucun repli codé |
| S-017 | selection.ts#entonnoir :226 | `tropPetite` et grand côté < `TROP_PETITE_PX` 1500 | réserve « trop petite » | aucun repli codé |
| S-025 | selection.ts :227 ; selectionV2.ts :99 | rôle IA `a_ecarter` | réserve « l'IA la juge faible » (v2 : seulement si histoire faible, gens < bonne, pas seule trace) | sans lecture IA : règle muette |
| M-05, S-133 | selection.ts :230 | photo sans date et sans preuve visuelle du lieu (`douteuse`) | réserve (v1 seulement) | en v2 : N-43 la place par ressemblance |
| DA-6, S-034 | selection.ts :233 à :243 | deux photos à ≤ `MEME_SCENE_S` 300 s, même chapitre, sujet, format, plan | la plus faible en réserve ; deux gardées restent | aucun repli codé |
| M-09 (lot trié) | selection.ts :246 à :253 | rafales/total < `LOT_TRIE_RAFALES` 0,08 ET note médiane ≥ `LOT_TRIE_NOTE` 0,6 | journal « déjà trié, on garde presque tout » (indice, n'écarte rien) | lot vide : `trie` faux |
| N-41, D2 | selectionV2.ts#entonnoirV2 :66 à :77 | cause `atelier`, doublon exact S-020, floue S-023 sans visage ni zone, `min(l,h)` < 40 mm à `INIMPRIMABLE_DPI` 100, document `a_ecarter` | **seules** causes d'écart | floue avec visage ou zone : redevient vivante, réserve « à ton œil » ; rafale S-027 : jugée plus bas |
| S-013 | selectionV2.ts :77 | `sujetSpecial === "document"` | `oeuvre = true` : jamais en grand ni en couverture | aucun repli codé |
| N-40, V2-NOT-03, M-09 | selectionV2.ts :92 à :101 ; notes.ts#noterCinq :179 | technique « faible » (quart bas du lot, `CRAN_BAS` 0,25) ET ni histoire, ni gens, ni unicité « bonne » | réserve « faible » | cran absolu jamais ; lot vide : quarts 0,25 / 0,5 / 0,75 (notes.ts:35) |
| DA-12 | selectionV2.ts :93 | réglage `plancherNote` ET `s` < `PLANCHER_PAGE_SEULE` 0,35 | réserve « jamais une page à elle » | réglage éteint : non joué |
| N-42, D4, S-032 | selectionV2.ts :103 à :137 | photos prises à ≤ `SERIE_S` 120 s ; empreinte ≤ `QUASI_IDENTIQUE_BITS` 8 | l'élue reste, les autres en réserve « presque identique » ; ≥ 3 différentes : série typée (action ≤ `ACTION_S` 10 s + geste, photomaton, angles), toutes gardées | empreinte absente ou mal formée : distance 64 (notes.ts:25), donc jamais identique |
| N-43, D3 | selectionV2.ts :140 à :158 | photo sans date | placée par ressemblance (galerie ≤ `RESSEMBLANCE_GALERIE` 40, couleurs), « à vérifier », jamais en réserve | sans voisine datée : photo laissée telle quelle (`continue`) |
| DA-11 | selection.ts#charger :139 ; selectionV2.ts :84 | réglage `passants`, plan large, aucun visage, sujet ≠ personnes | nombre de personnes ramené à 0 | réglage éteint : non joué |
| V2-NOT-05 | selectionV2.ts :164 | dixième le plus fort en note image (`PART_TOP_IMAGE` 0,1) | ne sort jamais pour la taille | lot vide : seuil +infini |
| D1, M-16, N-47b | selectionV2.ts :169 ; trame.ts :1207 à :1222 | photos gardées > places à la densité visée | `ordreDeSortie` : gens en dernier, activité, unicité, histoire ; réserve « bonne photo, mais pas de place » | réglage densité « avant » : 2,9/double (`DENSITE_TAILLE`) |
| CG-41 | selectionV2.ts :172 | réglage `dossierClient` + activité écrite par le client montrée | sort après les autres | aucune activité : sans effet |
| CG-101 | selectionV2.ts :176 à :182 | réglage `notesJustes` | l'ordre de sortie met l'image d'abord (défaut non enlevable, puis cran d'image) | réglage éteint : ordre d'avant |
| N-40 (cinq notes) | notes.ts#brutes :48 | toujours (v2) | technique, histoire, image, gens, unicité de 0 à 1, phrase en mots | sans IA : intérêt 0,6 ; force d'image non lue : intérêt × 0,9 |
| CG-94 | notesJustes.ts#appliquerNotesJustes :76 | `notesJustes` + netteté du sujet mesurée | `net` = sujet / médiane des sujets ; floue si < `NOTES_FLOU_SUJET_REL` 0,2 | sans mesure : netteté de l'image gardée, dit au journal ; le repli « meilleur dixième » ne peut qu'élever (:92) |
| CG-95 à CG-98 | notes.ts#brutesJustes :113 | `notesJustes` | histoire sur des faits, image plafonnée, groupe entier exigeant des visages visibles | sans lecture v7 : repli sur `nbPers`, `plan`, phrases « repli » |
| CG-96 / CG-105 | notesJustes.ts :97 à :111 ; selectionV2.ts#belle :189 | défaut non enlevable lu ou sujet flou confirmé (`notesJustes` / `coupesSures`) | `plafonne` : jamais en grand, en couverture ni en ouverture | pas de champ `defauts` : « rien n'est inventé » (journal) |
| CG-99 / CG-100 | selection.ts#score :201 à :212 | `notesJustes` | bonus gens seulement pour les gens du voyage visibles ; S-010 épargne la flore | `personnesVoyage` absent : `nbPers` ; `flore` absent : motif lu dans `MOTIFS_FLORE` |
| N-44 à N-50, N-23, N-48, N-48b, N-47, N-46b | densite.ts#nombreVoulu :78 | par groupe de photos ; plafonds `PHOTOS_MAX_DOUBLE` 9, `PHOTOS_MAX_SERIE` 12, `PERSONNES_MAX_DOUBLE` 6, `DENSE_MIN` 6, `CHARGEE_MIN` 3, `DENSES_DE_SUITE` 2, `CHARGEES_DE_SUITE` 4 | nombre voulu, bornes, raisons citées | sans groupe médian : `Math.max(1, médiane)` (:102) |
| N-49, V2-NOT-04 | selectionV2.ts#belle :184 | image « forte », définition pleine page ≥ `BELLE_DPI_PLEINE` 200 ou double ≥ `BELLE_DPI_DOUBLE` 150 sans visage | belle photo : seule ou à deux | `plafonne`, `oeuvre`, `msg`, yeux fermés : jamais belle |
| N-61 | index.ts#fondreChapitresMinuscules :58 | chapitre < `CHAPITRE_PHOTOS_MIN` 4 photos gardées | fondu dans le voisin le plus proche | un seul chapitre : rien |
| N-62, N-48b, M-15 | index.ts#tailleDeLaMachine :47 | taille ni commandée ni choisie | pages ≈ 2 × photos ÷ densité visée, multiple de 4, entre `VENDABLE_MIN` 24 et `VENDABLE_MAX` 60 | densité plancher 0,5 (:48) |
| M-14 | index.ts :676 à :691 | `cand.length` < `PHOTOS_MIN` 3 | `ImpasseComposition` avec les causes comptées | jamais d'exception brute : `composerSur` (:509) |
| M-10 | index.ts :846 | photo nommée en couverture mais non posée | réserve « proposée en couverture, gardée hors de l'intérieur » | |
| CG-27 | index.ts#retourSelection :197 | `accords.retour` ET fautes dures de la double | une photo cédée à la voisine ou en réserve « utilisable ailleurs », gardé seulement si les fautes baissent | `RETOUR_ESSAIS_MAX` borne les essais |
| CG-35, CG-124 | index.ts#repriseDeLaReserve :267 | bande vide à la pose (`geometrie`) | meilleure photo de la réserve du même moment et chapitre, note ≥ `PLANCHER`, non écartée | plafond de densité du profil prime (CG-124) ; `REPRISE_ESSAIS_MAX` |
| CG-115 | index.ts#formeAvantFond | fond plein derrière une petite photo | reprise d'une photo de réserve, remplacement, ou double entière | `FORME_ESSAIS_MAX` 12 (reglagesCompositeur.ts:360) |
| DA-17, CG-82, CG-116, CG-128 | trame.ts :995 à :1076 | `derniere = "dernier_moment"` | repêche une « floue » lue forte (`DERNIERE_FORTE` 0,8), vide sa réserve | |
| R73, R74, R75, R93, R140 (amont) | editeur/mesures.ts#lireMesures :201 | floue (`FLOU_ABSOLU` 40, `FLOU_RELATIF` 0,2), rafale (2 s, 24 bits ; 60 s, 16 bits ; suite 30 s, 20 bits +4 si cadre tourné), doublon (8 bits), similaires (12 bits, 10 min) | piles, floues, similaires | `FLOU_MIN_MESURES` 12 : sous 12 mesures, aucune floue |
| G1, R73 à R76, IA | editeur/lecons.ts :69 à :145 | geste contraire (floue gardée, tête de pile écartée, autre de la pile gardée, renversement d'une marque proposée) | leçon typée (`TypeLecon`) gardée avec les réglages en vigueur | sans mesures (`lecture.mesurees` = 0) : aucune leçon (:70, :111) |
| M-30, ecart_proposition | compositeur/releve.ts#leconsDesDifferences :256 | l'atelier retouche la proposition | une leçon par différence, règle de la décision d'origine | |

### 4. Valeurs en dur (hors fichiers de réglages nommés)

1. selection.ts:107 · 420x297, 210x297, 210x148,5, 105x148,5 mm · cadres de référence du calcul de dpi (double, pleine, demi, quart).
2. selection.ts:123 · rapport 1,9 / 0,55 / 0,9 / 1,15 · classe la forme U (très large), H, P, C, L : commande presque toute la densité et la belle photo.
3. selection.ts:148 · 200 (trois fois) · `tropPetite` : copie littérale de `PLEINE_MIN_DPI` (reglagesCompositeur.ts:19, S-004) au lieu de la lire.
4. selection.ts:132 à :133 · `3` pour « groupe », `Math.min(3, visages)`, `Math.max(3, visages)` · nombre de personnes quand la lecture dit « groupe » ou qu'il n'y a pas d'IA.
5. selection.ts:184 à :185 · 3 × largeur, 7 × hauteur du visage · silhouette (corps) qui protège le recadrage.
6. selection.ts:203 à :211 · 0,10 / 0,05 / 0,04 / 0,03 / 0,04 × clamp / −0,12 / −0,08 et `interet < 0.5` · poids de la note S-001 (le plancher M-09 en dépend).
7. selectionV2.ts:132 · 0,12 (visage « grand ») et `ceil(n/2)` · bascule photomaton ou angles d'une série.
8. selectionV2.ts:130 · 3 · série à partir de trois photos différentes.
9. selectionV2.ts:151 · 30, 10, `gal / 50` plafonné à 40 · coût de ressemblance d'une photo sans date.
10. selectionV2.ts:35 · 3 · seules les trois premières couleurs d'une palette comptent ; selectionV2.ts:54 : groupe testé de 2 à 7, ≥ 3 photos.
11. selectionV2.ts:188 à :193 · 0,9 et 1,6 (rapports) · belle photo : verticale (≤ 0,9) ou large (≥ 1,6).
12. notes.ts:54 · 0,5 / 0,3 / 0,2 et −0,2 · poids de la note technique (netteté, définition, messagerie, floue).
13. notes.ts:57 à :73 · 0,6, 0,9, +0,08, +0,08, +0,05, +0,06, +0,03, +0,05, −0,2, −0,2, 0,95 · note histoire et image (la v2 d'avant `notesJustes`, encore active pour les réglages éteints).
14. notes.ts:78 à :83 · 0,35 + 0,1 × min(n,4) + min(0,2 ; 2 × visage), +0,15, +0,1, +0,05, −0,15 si visage < 0,04 · note « gens » (mêmes constantes reprises en :147 à :157 sous `notesJustes`).
15. notes.ts:91 · 0,25 + 0,75 × (d/32) et 1/√(1 + n/6) · note « unicité » ; 64 bits = distance par défaut (:25).
16. densite.ts:86 à :87 · 1,6 et 0,9 ; capacités 6, 8, 7 · capacité d'une double par formats (N-46) ; densite.ts:90 : 200 ppp, minimum 2 (N-46b).
17. index.ts:42 et trame.ts:1197 · ±0,25 · demi-cran de densité (sobre, stylisé) ; index.ts:48 à :49 : plancher 0,5 et pas de 4 pages.
18. trame.ts:1323 à :1324 · 0,25 · quart de photo dont la densité redescend quand le découpage ne tient pas.
19. notesJustes.ts:25 à :35 · listes fermées `MOTIFS_FLORE`, `DEFAUTS_BRAS`, `ROLES_FORTS`, `ROLES_MOMENT` · décident flore, bras, rôles du récit.
20. depuisEditeur.ts:23 et :36 · bande calme : 5 / 11 lignes, 6 / 10 colonnes, seuil 2/9 · alimente la note « image » (+0,03) via `calme`.

**Seuils de l'étape dans reglagesCompositeur.ts : 53.** 12 dans REGLES_COMPO (MSG_PX_MAX, PLANCHER, MEME_SCENE_S, TROP_PETITE_PX, LOT_TRIE_RAFALES, LOT_TRIE_NOTE, INTERET_SANS_IA, PHOTOS_MIN, PAGES_MIN, PAGES_MAX, DENSITE_TAILLE, DENSITE_TOUT), 31 dans REGLES_V2 (CRAN_*, NET_REFERENCE, DPI_REFERENCE, INIMPRIMABLE_DPI, VIGNETTE_MM, QUASI_IDENTIQUE_BITS, SIMILAIRE_BITS, SERIE_S, ACTION_S, ACTION_GARDE, PHOTOMATON_GARDE, RESSEMBLANCE_GALERIE, plafonds N-44 à N-47, PART_TOP_IMAGE, SENS_SCENE_MINUTES, BELLE_DPI_*, VENDABLE_*, CHAPITRE_PHOTOS_MIN, PLANCHER_PAGE_SEULE, GROUPE_COUPLE, COUPLE_PHOTOS_A_DEUX_MIN), 10 NOTES_* dans REGLES_MAGAZINE_AZ. **Aucun n'est marqué « HYPOTHÈSE »** : les deux seuls portant ce mot sont des seuils de pose (`AIRE_MIN_CM2` :117, `MARGE_PLI_VISAGE` :121). Les équivalents sont « réglage de départ », « RD » ou « à faire valider par Mathias » (les 10 NOTES_*, `COUPLE_PHOTOS_A_DEUX_MIN`, `PLANCHER_PAGE_SEULE`, `INIMPRIMABLE_DPI` « RD, à valider » :160, `SENS_SCENE_MINUTES`). Côté éditeur : 46 réglages dans editeur/reglages.ts (flou, rafale, doublon, similaire).

### 5. Tests

Le dépôt n'a ni framework ni CI. Harnais : `scripts/verif-atelier.ts` ; 38 fichiers `scripts/verif-mep-*.ts`, 37 importés directement (lignes 474 à 536) et appelés dans la chaîne (:7770 à :7775) ; `verif-mep-compositeur-v2.ts` est appelé par `verif-mep-compositeur.ts:20 et :303`. Aucun verif-mep concerné n'est orphelin.

| Module | verif-mep qui l'importe ou l'exerce |
|---|---|
| compositeur/selection.ts | verif-mep-compositeur-v2, verif-mep-analyse-v2, verif-mep-magazine-az, verif-mep-revue-da (import direct) ; verif-mep-compositeur (via `composer`) |
| compositeur/selectionV2.ts | verif-mep-compositeur-v2 (`entonnoirV2`, `belle`) |
| compositeur/notesJustes.ts | verif-mep-magazine-az (`netteteDuSujet`, import direct :538 ; CG-94, CG-96, CG-98 à CG-100 via `composer`) |
| compositeur/densite.ts | verif-mep-compositeur-v2 (`TABLE_DENSITE`, `nombreVoulu` via le barrel) |
| compositeur/index.ts | verif-mep-compositeur, -v2, -analyse-v2 (`tailleDeLaMachine`, `fondreChapitresMinuscules`), -accords (CG-27), -choix-gabarit (CG-35), -magazine-az (`sousLePlafond`, CG-115, CG-124), -revue-da, -dossier-client, -releve, -trace, -worker… |
| compositeur/depuisEditeur.ts | verif-mep-magazine-az (import direct), verif-mep-compositeur, -lecture-complete |
| editeur/tri.ts, editeur/mesures.ts | verif-mep-editeur (import `* as O`, lignes 1771 à 1779 pour les leçons), -derniere, -vague-1, -lecture-ia (`marquer`, `lireMesures`) |
| editeur/lecons.ts | verif-mep-editeur (via `etat.ts:119`, G1), verif-mep-analyse-v2, verif-mep-releve |
| doublons.ts | verif-mep-habillage (mais ce n'est pas le tri) |

**Modules SANS test direct** (couverts seulement par la sortie de `composer`) : `compositeur/notes.ts` (seuls `motsDesNotes` et `distanceEmpreinte` sont réexportés ; la validité des notes est testée à verif-mep-compositeur-v2.ts:79 à :82), `appliquerNotesJustes` et `appliquerCorrections` (aucun import nommé dans scripts/), `leconsDuTri`/`leconsDeLaPose` (testés par le geste, pas par appel direct). Règles citées dans le code et absentes de tout verif-mep : N-42, N-43, CG-101 (grep des identifiants). `editeur/pretri.ts` : son test `verif-pretri.ts` est dans `archive/pretri-2026-11/`, donc plus joué.

**`scripts/compositeur-rejeu.ts` (388 lignes).** Il lit le banc `design-explorations/tunnel-2026-11-17` (`banc`, `sorties/<projet>/passe-1/*.json`, `compo/passe-10/*/selection.json` et `mesures.json`, caches v1024 et v320, `compositeur/lieux-chapitres.json`) et **n'exécute pas le Python** : il rejoue le portage TypeScript sur les entrées du banc et compare ses comptes (posées, réserve, écartées, fautes) à la sortie Python déjà écrite (:333 à :348). Il écrit hors git, interdit d'écrire dans `sorties` du banc (:62). Options : `--matrice`, `--reglages`, `--reponses`, `--taille`, `--version 1|2`, `--preuve`, `--chaleur`. **Il ne peut pas tourner sans `design-explorations`** (premier argument obligatoire, :54 et :55 ; ce dossier est absent de la copie lue, présent dans `bellajour-prelaunch`). `verif-atelier.ts` et les verif-mep n'en dépendent pas (grep `design-explorations` : aucune occurrence dans verif-mep-compositeur*.ts ni verif-atelier.ts).

### 6. Écarts et risques

1. **Doc périmée.** `docs/moteur/INDEX.md` donne C28 et C29 « sur branche, PAS en prod, réglage allumé nulle part », alors que `REGLAGES_MOTEUR_A_Z` met `dossierClient: true` (types.ts:504) et que `REGLAGES_EDITEUR` en hérite. Aussi, `src/lib/mise-en-page/CLAUDE.md` (ligne 48) dit « `REGLAGES_EDITEUR` = `REGLAGES_MOTEUR_REFAIT` » puis enchaîne jusqu'à `REGLAGES_PROJET` : le fil est juste mais long.
2. **Table de densité sans N-49b.** `DEFINITION.md` décrit N-49b (belle photo en double dense, sens de la double) ; `TABLE_DENSITE` (densite.ts:19 à :31) ne l'a pas (le code vit en trame.ts, `SENS_SCENE_MINUTES` :376 à :387). La table « corrigeable ligne par ligne » est donc incomplète.
3. **Seuils déclarés mais non lus.** `SIMILAIRE_BITS` (reglagesCompositeur.ts:164) : aucune lecture dans `src/` (grep). `ACTION_GARDE` (:167) et `PHOTOMATON_GARDE` (:168) : lus seulement comme données du socle généré (`regles/socle/genere/parametres.ts`), jamais par `selectionV2.ts`, qui garde TOUTES les photos différentes d'une série (le texte de DEFINITION.md dit « garde trois » et « six poses au plus »). Écart doc/code à trancher.
4. **Constantes dupliquées.** `tropPetite` utilise `200` littéral (selection.ts:148) alors que `PLEINE_MIN_DPI` existe (réglé à 200) : changer le réglage ne change pas le tri. Même chose pour 1,6 et 0,9 (formes) répétés dans densite.ts et selectionV2.ts sans constante.
5. **Règles registrées, non branchées.** Le moteur « Tri » du socle (`regles/socle/genere/regles.ts`, 160 occurrences `TRI-`) n'est cité nulle part dans `compositeur/` ; `CLAUDE.md` du dossier dit « Rien n'y est câblé ». Les règles de l'étape sont donc doublées : registre `regles/definitionV2.ts` (N-40 à N-62, M-16 à M-34) et socle. Lien code, registre et socle : non vérifié règle par règle.
6. **Lecture v7 absente en production.** `lireLesPhotos.ts:46` : la consigne « v3-garder » (rôle narratif, personnes du voyage, défauts, flore, `garder`) n'est passée que par le banc. `depuisEditeur.ts` (commentaire 04/12) le dit aussi. Dans l'éditeur réel, CG-95 (rôles), CG-96 et CG-105 (défauts non enlevables), CG-98 à CG-100 (flore, gens du voyage) tournent donc sur leur REPLI ; seule `netteteSujetMesuree` (visage ou zone) est fournie. `notesJustes` est allumé mais ne mord pas comme au banc. Rien de cette consigne n'a été joué sur de vraies photos (lireLesPhotos.ts:46 à :47).
7. **v1 gardée comme témoin.** `entonnoir`, `score(x, false)`, `brutes` (hors `justes`) restent actifs tant qu'un réglage est éteint ; la v1 complète n'est atteinte que par `--version 1` du rejeu. Chaque règle nouvelle doit donc garder une branche « réglage absent = à l'octet » : coût de maintenance et risque de divergence, tenus par `REGLAGES_EDITEUR_AVANT` (types.ts:493) comme témoin du harnais.
8. **Dépendance au banc hors git.** La preuve de fidélité au Python repose sur `design-explorations/tunnel-2026-11-17` (non versionné, décision D4) : sans lui, le rejeu et les « mêmes magazines que le Python » ne se rejouent pas. Les tests de `verif-atelier.ts` ne comparent donc pas au Python ; seuls des invariants internes sont tenus.
9. **Pré-tri archivé mais nom vivant.** `leconsDuPreTri`, `EtatEditeur.pretri` et le type `pretri_renverse` gardent le vieux nom (documenté : editeur/lecons.ts:128 à :131, CLAUDE.md ligne 31). Piège de lecture, pas de défaut.
10. **« doublons.ts » trompeur.** Il porte l'habillage (même photo voulue plusieurs fois), pas la détection de doublons, qui est dans `editeur/mesures.ts` (piles) et `selectionV2.ts` (empreinte, N-42).
11. **Couplage tri / pose.** Le tri n'est pas un étage fermé : `trame.ts` (réserve « pas de place », repêchage de la dernière photo) et trois passes de `index.ts` (CG-27, CG-35, CG-115) réécrivent `reserve` après coup. Le statut final d'une photo n'est connu qu'après la pose.

---

## D. Narrative : le récit et l'assortiment

Dépôt lu : `origin/main` (294d4a7a). Tous les chemins ci-dessous sont relatifs à `src/lib/mise-en-page/` sauf mention. Aucun fichier du dépôt modifié.

**Lecture du statut « éditeur / banc »** : `REGLAGES_EDITEUR = REGLAGES_PROJET` (compositeur/types.ts:533), qui hérite de `REGLAGES_TITRE_SE_DEPLACE` > `HORS_DU_DETAIL` > `COUVERTURES_VARIEES` (:521) > `MOTEUR_REFAIT` (:510) > `MOTEUR_A_Z` (:502) > `BANC_MOTEUR` (:500) > `REVUE_DA` (:485) + `V2_DEFAUT` (:489). Donc dans l'éditeur, TOUT ce qui suit est allumé : `recit`, `titresJustes`, `titresVrais`, `rythme`, `gestesForts`, `pasDePageVide`, `couverturesDabord`, `doubleEntiere`, `heros`, `uneInfoUneFois`, `formeAvantFond`, `ordre:"temps"`, `derniere:"dernier_moment"`, `ouvertureDebut`, `lieuNouveau`, `paireMinute`, `motifs`, `passants`, `plancherNote`, `dossierClient`, `projet`, `uneFamilleEnsemble`, `unePoliceDeChapitre`, `densite:"serree"`, `lieux:"nouveaux"`, `recadrage:"normal"`, `place`. **Seule exception de mon périmètre : `lieuGpsEtVue` (CG-140 à CG-142), banc seulement** (`REGLAGES_LIEU_GPS_VUE`, types.ts:536). Le témoin `DonneesEditeur.version: 1` rejoue la v1 sans `v2` (index.ts:547 `e0.v2 ? … : e0`).

### 1. Fichiers

| Chemin | Lignes | Rôle |
|---|---|---|
| compositeur/fiche.ts | 272 | Fiche (cinq questions), `devinerFiche`, `profilDe`, `sobreDe`, `tailleACompose`, `autresTailles`, `lieuDuVoyage`, et `chapitrer` (chapitres sans voyage lu, N-32). |
| compositeur/recit.ts | 424 | Récit du séjour pur : trajets, nuits, base, classe des jours, forme, chapitres au temps ET au lieu, titres et choix (`lireLeRecit`, `titreAuTemps`). |
| compositeur/trame.ts | 1983 | Trame : page 1, dernière page, itinéraire, titres de chapitre, sélection par taille, ouvertures, sommet, découpage en doubles (recettes + DP), paires, couvertures, planches, textes, recadrage. |
| compositeur/densite.ts | 131 | `TABLE_DENSITE` et `nombreVoulu` (combien de photos par double), `phraseDouble` (« N photos ici parce que »). |
| compositeur/rythme.ts | 97 | CG-64 à CG-66 : familles de découpe, pic du chapitre, coût de rythme, passe de variété. |
| compositeur/gestes.ts | 219 | CG-67 à CG-70, CG-129 : gestes forts d'ouverture (nom au pli SG-12, deux pleines + tirage SG-13), police de chapitre. |
| compositeur/titres.ts | 318 | Noms de lieux propres, titre d'ouverture, titre de lieux d'une double, lieu retenu par GPS+vue, noms au pli, titres sur la photo. |
| compositeur/mots.ts | 60 | Mots d'atelier pour la place d'une photo et les raisons de réserve (`motPlace`, `motLaissee`). Affichage seulement. |
| compositeur/index.ts | 1074 | `composerUneFois` (:545) orchestre fiche, profil, récit, sélection, trame, pose ; porte `densiteVisee` (:40), `tailleDeLaMachine` (:47), `fondreChapitresMinuscules` (:58). |
| compositeur/projet.ts | 52 | CG-170 à CG-173 : valeurs dites du projet (densité, pages fortes, dernière page, niveau). |
| compositeur/depuisEditeur.ts | 206 | Convertit l'état de l'éditeur en `EntreeCompo` : tri par date, `moment`, voyage, lieux, GPS, ville. |
| editeur/moments.ts | 107 | Moments (pause `PAUSE_MOMENT_MIN`) et séjours par ville ; sa clé de moment alimente `PhotoCompo.moment` (depuisEditeur.ts:155). |
| compositeur/reglagesCompositeur.ts | (hors périmètre « valeurs en dur ») | Seuils nommés `REGLAGES_COMPO`, `REGLAGES_V2`, `REGLAGES_MAGAZINE_AZ`, et `PARAMETRES_PROFIL` (:392). |

Hors étape mais appelés : compositeur/selection.ts (`charger` :118, `entonnoir`), selectionV2.ts (`ordreDeSortie`), pose.ts (3688 lignes, consomme la Trame).

### 2. Entrées / sorties

**Entrées** (`EntreeCompo`, compositeur/types.ts:223) :
- `photos: readonly PhotoCompo[]` (types.ts:111 : `date` ISO local ou null, `dateEstimee`, `visages`, `zone`, `palette`, `gps`/`ville`/`decalage` posés par depuisEditeur.ts:188-192). Elles arrivent triées par date puis nom, sans date en dernier (depuisEditeur.ts, `.sort(...)` après :137), `ordre` = rang de dépôt (selection.ts:121).
- `voyage: Voyage | null` (types.ts:201 : pays, type, qui, profil, chapitres en ids) : lecture IA couche 7, venue de `lectureIA.source.voyage` (depuisEditeur.ts:117-125). `lieux: LieuxChapitres | null` (types.ts:210).
- `fiche: Fiche` (types.ts:170 : thème, personnes, ambiance, taille, lieux/étapes, préférées, occasion, titreClient, histoire, pays, profil, chapitres renommés). Priorité atelier > machine : `ficheEffective` (fiche.ts:168) après `devinerFiche` (fiche.ts:114).
- `v2: ReglagesV2` (types.ts:284), `projet: ProjetCompo` (types.ts:262), `corrections`, `couverture`, `pagesCommandees`, `marques`, `modeleCouverture`.

**Types internes** : `Chapitrage {chapitreDe, nom, fiche}` (fiche.ts:203) ; `PhotoRecit` (recit.ts:19) ; `Recit` (recit.ts:48, avec `ChapitreRecit` :47, `JourRecit` :43, `BaseRecit` :44, `FormeSejour` :40) ; `Contexte` (trame.ts:823, porte `recit`, `chapNom`, `chapFiche`, `tailleMachine`, `v2.{reglages,profil,groupe,ordreDeSortie,stylise}`) ; `Spec`/`Recette` (trame.ts:122/127, une recette = coût + idée + photos par côté + rôles) ; `CtxDensite` (densite.ts:33) ; `Voulu` (densite.ts:66).

**Sorties** : `ResultatTrame` (trame.ts:861) = `trame: Trame` (pose.ts:118, `planches: PlancheTrame[]` pose.ts:104, avec `idee`, `densite`, `chapitre`, `gauche/droite.photos: PhotoPlanche[]` pose.ts:99, rôles `pleine|double|heros|satellite|detail|vue_ensemble` pose.ts:98) + `chapitres: ChapitreCompo[]` (types.ts:575) + `doubles: PourquoiDouble[]` (types.ts:557) + `titres: ChoixDeTitreCompo[]` (types.ts:637) + `journal: Decision[]` + `place`/`lieu` (rôle de chaque photo) + `ajustement`/`tailleCorps`. Assemblé en `ResultatCompo` (types.ts:590) avec la pose.

**Consommation** : index.ts:713 `construireTrame(...)` puis `new Poseur(tr, ...)` (index.ts:732, `poserTrame`) ; la pose (pose.ts) choisit gabarit, recadrage et géométrie à partir des rôles et idées. Le journal/`doubles`/`titres` alimentent l'écran Analyse (analyse.ts) et le worker (worker.ts).

**Chaîne réelle** (index.ts:545-730) : `devinerFiche` > `ficheEffective` > `tailleACompose` > thème/couple (CG-37/38) > `profilDe` (:572) > `parametresDuProjet` (:574) > `sobreDe` (:582) > `chapitrer` (:585) > `charger` > si `v2.recit` et pas d'étapes saisies : `lireLeRecit` (:622) qui REMPLACE les chapitres (:625-646) > sélection (`entonnoirV2`) > `fondreChapitresMinuscules` (:667) > taille machine N-62 > `construireTrame` (:713).

### 3. Règles implémentées

Les IDs R-T-xx n'existent dans aucun fichier de l'étape (grep vide). Statut : E = allumé dans l'éditeur, B = banc seulement. Seuils nommés dans `REGLES_*` (reglagesCompositeur.ts), valeur entre parenthèses.

| ID | Fichier#fonction (ligne) | Déclencheur | Action | Repli |
|---|---|---|---|---|
| N-32 (E, toujours, même v1) | fiche.ts#chapitrer (:219) | Voyage non lu ou étapes saisies ; `CHAPITRES_MIN`1, `CHAPITRES_MAX`8, `JOURS_PAR_CHAPITRE`3 | Étapes = autant de chapitres coupés aux plus grands silences (`couperAuxSilences` :206) ; année = 1 chapitre par mois ; sinon 1 chapitre / 3 jours photographiés, nommés par leurs dates | Sans date : tranches égales, `Math.round(n/30)`, nom « Chapitre k » (:232-236). Photo sans date rejoint la voisine de dépôt (`rattacher` :261) |
| (priorité voyage) | fiche.ts#chapitrer (:225) | `voyage.chapitres` non vide et pas d'étapes | Chapitres et noms du voyage lu (couche 7) | Si la photo n'est pas rangée : voisine de dépôt |
| M-34, M-05 renommage | trame.ts (:1088) | `fiche.chapitres[c]` saisi | Le nom de l'atelier prime sur tout nom lu | aucun repli codé |
| N-61 (E) | index.ts#fondreChapitresMinuscules (:58) | Chapitre < `CHAPITRE_PHOTOS_MIN` (4) photos gardées, au moins 2 chapitres | Fondu dans le précédent (sinon suivant), qui garde son nom | Un seul chapitre : rien |
| N-48b (E) | index.ts#densiteVisee (:40) ; trame.ts (:1197) | Toujours en v2 | Densité visée = milieu de `PARAMETRES_PROFIL.moyenne`, -0,25 si sobre, +0,25 si stylisé | Profil par défaut `sejour_court` via `profilDe` |
| N-62 / M-15 (E) | index.ts#tailleDeLaMachine (:47) | Taille non choisie ni commandée | pages = 2 x photos / densité, au multiple de 4, bornes `VENDABLE_MIN` 24 et `VENDABLE_MAX` 60 | Taille commandée (D20) puis « tout garder » (fiche.ts#tailleACompose :139) |
| M-09 / M-14 | trame.ts#composer (:1277-1362) ; fiche.ts | Taille « tout » ou infaisable | « Tout garder » ; sinon taille faisable la plus proche (`PAGES_MIN`4 à `PAGES_MAX`120) et dite (`phraseAjustement` :816) | `ImpasseComposition` si aucune taille ne se découpe (:1355) |
| N-47b (E) | trame.ts (:1203-1229, :1322-1345) | `densite:"serree"` | La densité monte jusqu'au `plafond` du profil AVANT toute réserve ; si le découpage ne tient pas elle redescend de 0,25 jusqu'à `DENSITE_TAILLE` (2,9), puis 2 photos sortent par `ordreDeSortie` (60 essais au plus) | Réglage `densite:"avant"` = 2,9 constant |
| N-44 à N-46b, N-23, N-48, N-49 | densite.ts#nombreVoulu (:78) | Chaque groupe candidat | Plafond 9 (série 12), 6 avec personnes (`PERSONNES_MAX_DOUBLE`), cap par formats (6/8/7 en dur :87), min 2 si définition faible ; sommet = 1 ; belle photo = 1 ou 2 ; sinon `moyenne x sqrt(moment/médiane)` | Moment inconnu : taille du groupe (:91) |
| N-47 (E) | trame.ts#decouperV2 (:512) | `DENSES_DE_SUITE`2, `DENSE_MIN`6, `CHARGEES_DE_SUITE`4, `CHARGEE_MIN`3 | 3 doubles denses de suite interdites ; une 5e chargée coûte `PEN_SANS_RESPIRATION` ; dernier chapitre sans « récit » coûte `PEN_SANS_RECIT` | aucun repli codé |
| N-50, N-52, DA-18 (E) | trame.ts#pairesEtEntorses (:687) | Pancarte ou détail à `PAIRE_MINUTES` (60) min, même jour ; paire à `PAIRE_SECONDES` | Entorse de `ENTORSE_PLACES` (4) au plus ; la paire n'est pas coupée (`PEN_COUPE_PAIRE`, `PEN_PAIRE_PLI`) | Sans date : pas de paire (`Infinity`) |
| DA-19 (E) | trame.ts#groupesMotif (:492), `coupuresMotif` (:500) | Même motif (IA v6) le même jour, 2+ photos, <= `PHOTOS_MAX_DOUBLE` | Coupure interdite entre elles ; si impossible on lâche le groupe le plus large (:671) | Sans lecture IA : règle inerte |
| N-49b / M-32 | trame.ts#sensPourBelle (:379) | Belle photo dans une double dense | Admise si paire, série, même moment, même scène (`SENS_SCENE_MINUTES`) | null = jamais noyée |
| N-51 | trame.ts#echoOuContraste (:363) | Double à 2+ photos | Coût `PEN_NI_ECHO_NI_CONTRASTE` si ni écho ni contraste (`ECHO_DELTA_E`, `CONTRASTE_DELTA_E`) | null si palette absente |
| DA-2, DA-9, S-087 | trame.ts#decouper (:299), decouperV2 | Toujours | Jamais 3 doubles de suite sans fond perdu (`run2 > 2`) ; transitions `C_GG` 0,7, `C_DD` 0,9, `C_MM` 0,15 ; coupe d'un moment `C_COUPE_MOMENT` 0,35 | Mode `repli`, puis `repli-sans-DA2` (relâche DA-2) |
| N-36 (E) | trame.ts#recettesRepli (:189) | Chapitre qui ne se découpe pas avec les recettes du banc | 3 recettes générales (paysage seul, pleine + autres, seule) | Dernier recours : DA-2 relâchée, dite |
| M-08, M-29 | trame.ts (:149, :414-:422) | Personnes dans la double | Vignettes interdites : 3 à 4 photos au plus en face d'une pleine ; page <= 4 photos avec personnes | aucun repli codé |
| CG-78, CG-79, CG-80 (E) | trame.ts#sansPageVide (:459), `refusDoubleEntiere` (:443), decouperV2 (:513) | `pasDePageVide` | Photo seule face à page vide : double entière si tenue ; sinon coût `PEN_SEULE_SANS_REMEDE` (8) ; jamais 2 doubles d'une photo de suite (état transmis entre chapitres) ; réserve du même jour (CG-80/114 via `reserveDuJour` :1690) | Relâché en dernier recours (:679-681) |
| CG-64 (E) | rythme.ts#varierLesDoubles (:73) ; trame.ts (:1390-1413) | `rythme` ; `FENETRE_VARIETE` 4, `VARIETE_COUT_MAX` 3 | Même famille de découpe jamais 2 fois en 4 doubles ; mêmes photos, autre recette | Répétition gardée et dite |
| CG-65, CG-66 (E) | rythme.ts#coutDeRythme (:56), `picDuChapitre` (:49) | `PEN_DEUX_PHOTOS` 2, `BONUS_PIC_SEUL` 2,5, `PEN_AVANT_PIC` 1 | Pic du chapitre seul en grand ; double d'avant calme | Chapitre sans photo tenant une pleine : pas de pic |
| DA-1, DA-20 (E) | trame.ts#choisirOuverture (:1152) | `OUVERTURE_MIN` 0,55 ; `ouvertureDebut` ; `OUVERTURE_DEBUT_PART` 1/3 | Ouverture = plus forte verticale en pleine définition, parmi le premier jour (ou 1er tiers) ; sinon meilleure pleine du début ; sinon choix d'avant (« rupture », dit) | Sans date : tout le chapitre |
| S-053 / DA-9 / N-23 (E) | trame.ts#composer (:1277) | `SOMMET_DEBUT` 0,55 à `SOMMET_FIN` 0,85 | Sommet = plus belle très large (note image) dans la fenêtre, sinon dans tout le lot ; coût de position `SOMMET_VISE` | Pas de belle très large : aucun sommet |
| N-35 / S-055 page 1 | trame.ts (:900-911) | Toujours | Page 1 = meilleure pleine parmi les 3 premiers moments du 1er chapitre | Sans date : 12 premières candidates ; puis la 1re (:909-910) |
| S-055, DA-17, CG-82, CG-116 (E) | trame.ts (:988-1031) | `DERNIER_TIERS` 0,66 ; `derniere:"dernier_moment"` ; `DERNIERE_FORTE` 0,8 | Dernière page = photo la plus tardive du dernier jour dont la note >= 0,8 (IA forte repêchée) ; sinon gens ensemble ; verticale si l'horizontale en bandeau laisserait des bandes vides ; la photo écartée reste au corps (CG-82) | Sans date : 12 dernières ; sans photo forte : règle « gens » |
| CG-128, CG-40 (E) | trame.ts (:1031-1054) | Groupe > 2 ; couple | Dernière page = gens du voyage ensemble ; couple = les deux | Journal dit l'absence |
| CG-81 (E) | trame.ts (:980-987, :1121) | `couverturesDabord` | Couvertures choisies avant la dernière page et la taille, taille comptée sur le corps | Sinon ordre d'avant |
| M-05 | trame.ts (:1084-1122) | Titre de chapitre | Ordre : renommé atelier > étapes fiche > titre du récit (CG-87) > nom thématique > (road trip) nom lu `LIEU_LECTURES_MIN` 2 fois ou `LIEU_MOTS_PORTEURS` 2 > lieu IA prouvé (panneau/reconnu) | « Chapitre k » ou plage de dates (« repli : aucun lieu prouvé ») |
| CG-49, CG-51, M-39 (E) | trame.ts (:1444-1488), titres.ts#titreDOuverture (:73) | `titresVrais` | Titre d'ouverture = lieu lu propre ou ville GPS hors trajet ; jamais un titre d'ambiance | Titre vide (page sans titre), jamais inventé |
| CG-83 (GEO-01) (E) | recit.ts#estTrajet (:115) | `RECIT_R_TRAJET_KM` 100 de la médiane GPS ; type « avion/aéroport » ; autre décalage horaire | Photo de trajet : jamais un chapitre ni un titre de lieu | Sans GPS : lecture IA et décalage seulement |
| CG-84 (GEO-02, GEO-06) (E) | recit.ts#nuitsEtBases (:138) | Dernière photo après `RECIT_H_SOIR` 19, première avant `RECIT_H_MATIN` 9, `RECIT_H_BASCULE` 4 ; `RECIT_R_NUIT_KM` 3 ; `RECIT_NUITS_BASE` 2 | Nuit sûre/probable, base sûre/probable | Sans GPS : même vue lue par l'IA (`memeEndroitQue`) = base probable sans nom ; sinon nuit « inconnue » |
| CG-85 (GEO-03) (E) | recit.ts#classerJours (:198) | `RECIT_R_LOCAL_KM` 3 | Jour : base, excursion, étape, trajet, vide, inconnu | « inconnu » avec raison |
| CG-86 (GEO-04) (E) | recit.ts#formeDuSejour (:231), `chapitresDuRecit` (:357) | `RECIT_PART_ETOILE` 0,7 ; `RECIT_R_ZONE_KM` 10 ; `RECIT_PETITE_SORTIE` 6 ; petit lot 60 photos / 5 chapitres | Forme fixe/étoile/itinérance/mixte/inconnue ; chapitres seulement pour étoile et itinérance, bornés par `borner` (:289) | **Forme fixe, mixte ou inconnue : 0 chapitre du récit, repli index.ts:630 `chapitrer(photos, fiche, null)` (N-32, sans le voyage lu)** |
| CG-87, TI-06, TI-07, TI-12, GEO-05 (E) | recit.ts#titreDeChapitre (:317), `titreAuTemps` (:414) | `TITRE_PART_LIEU` 0,67 ; `TITRE_CHOIX_MAX` 4 | Titre = base nommée, sinon lieu majoritaire hors nature, sinon activité (2+ jours, moitié des photos), sinon date ; choix en plus : date, mélange, « Jour N », activité | Sans GPS : date seule ; « le soir / au matin » si toutes les photos sont tardives ou matinales |
| CG-88, TI-03 (E) | recit.ts#estNature (:103) ; trame.ts (:1482) | Photo d'ouverture montrant la nature et titre = commune | Titre = date de la photo (TI-07), commune gardée en choix | Type d'endroit absent : mots du motif ; sinon null (rien) |
| CG-89 à CG-93, TI-01, TI-05, TI-10, TI-11 (E) | trame.ts#titrerLaDouble (:1643), `premierChoixQuiTient` (:1453) | `titresJustes` ; doubles de <= 5 photos | Titre de double : nom lu, lieu majoritaire, « De A à B », date d'un jour fort (N-53, `JOUR_FORT_PART` 0,2) ; jamais deux fois le même titre, jamais sur photo seule ni 2 doubles de suite ; choix 2 à 4 | Pas de titre (journal dit pourquoi) |
| DA-15 (E) | trame.ts (:1623-1630, :1658) | `lieuNouveau` | La ville GPS qui change (hors villes de trajet : vues le seul 1er ou dernier jour) titre la double | Sans GPS : aucune |
| DA-16 (E) | trame.ts (:1845) | `ordre:"temps"` | La photo la plus tôt de la double est à gauche (sauf « seule » et ouverture) | Sans date : pas d'échange |
| CG-67 à CG-70, SG-12, SG-13 (E) | gestes.ts#gesteDOuverture (:113) ; trame.ts (:1493-1525) | `gestesForts` ; 1 par chapitre (`GESTES_PAR_CHAPITRE`) | Ouverture qui traverse la double, nom coupé au pli, ou deux pleines + tirage ; budget par chapitre | Ouverture classique, dite |
| CG-129 (E) | gestes.ts#unePoliceDeChapitre (:175) | `unePoliceDeChapitre` | Même police/graisse pour tous les titres d'ouverture | aucun repli codé |
| CG-114, CG-124 (E) | trame.ts#reserveDuJour (:1690, :1706) | `uneInfoUneFois` | Page ne portant qu'une date = page vide ; photo de la réserve du jour la complète si la densité reste sous le plafond du profil | Sinon la page de titre reste (dernier recours) |
| CG-37, CG-38, CG-39, CG-41 (E) | index.ts (:557-602) ; fiche.ts | `dossierClient` | Occasion en thème, couple fixe `profil="couple"`, 2 personnes attendues, activités écrites en indices | Absent : règle d'avant |
| CG-170 à CG-173 (E) | projet.ts#parametresDuProjet (:24), `reglagesDuProjet` (:37) | `projet` et valeurs dites | Densité du client remplace fourchette+plafond du profil (bornes 1 à 12, `DENSITE_PROJET_BORNES` :16) ; pages fortes, dernière page, niveau | Clé absente : machine décide ; densité illisible dite et ignorée |
| profil (M-01, PROFILS) | fiche.ts#profilDe (:171) | Toujours | `fiche.profil` saisi > thème (road_trip/ville/plage selon durée >= 10 j) > profil du voyage lu > durée (> 90 j année ; 1 à 3 j évènement ; >= 10 j long voyage) | `sejour_court` |
| M-06 | fiche.ts#sobreDe (:191) | Toujours | Sobre si ambiance saisie « sobre », sinon profil long_voyage_famille ou voyage « famille » | false |
| CG-140 à CG-142 (**B seulement**) | titres.ts#lieuRetenu (:314), index.ts (:589) | `lieuGpsEtVue` | Un nom de lieu ne sert que si GPS+vue concordent | Réglage éteint = règle d'avant |

Règles citées dans le code de l'étape mais d'autres étapes (sélection, couverture, couleur, pose) : S-004, S-013, S-017, CG-24, CG-29, CG-33, CG-36, CG-42 à CG-48, CG-52, CG-60 à CG-63, CG-96, CG-102 à CG-107, CG-120, CG-122, N-34, N-41, N-49, N-53, N-55, N-57, N-60, N-62, M-02, M-03, M-04, M-10, M-13, M-31, DA-3, DA-10, DA-11, DA-12, DA-21, OUV-N01, OUV-N02, SG-06 : non inventoriées ici.

### 4. Valeurs en dur (hors fichiers de réglages nommés)

| fichier:ligne | valeur | ce qu'elle décide |
|---|---|---|
| trame.ts:129-130 | `COUT_U` {1:0,7; 2:0,45; 3:0} ; `COUT_V` {1:0; 2:0,05; 3:0,45; 4:0,6} | Coût par nombre de bandes / de verticales d'une page (`pagesParForme`) |
| trame.ts:133-134, 417, 557 | ratios 1,6 (très large) et 0,9 (vertical) | Définit « très large » et « vertical » pour recettes et capacités, distincts de `charger` (1,9 / 0,55 / 1,15, selection.ts:123) |
| trame.ts:137 | -1,0 si n >= 6 | Bonus « dense » (DA-9, 20 à 30 % de doubles denses) |
| trame.ts:152, 159, 170 | 0,15 ; 0,1 ; 0,3 | Coûts de base des recettes denses |
| trame.ts:195, 200, 212, 217 | 0,9 ; 2,5 ; 0,8+0,1n ; 2,4+0,12n | Coûts des recettes de repli (N-36) |
| trame.ts:241 | 0,62 | Note minimale commune pour « deux pleines » |
| trame.ts:274, 413 | 4 à 8 photos ; 5 à 12 photos | Fenêtres des recettes denses et de la recette « dense » v2 |
| trame.ts:281 | 1,2 + 0,12n + 0,4 par msg + 1,0 | Coût de la recette libre (N-14, cher) |
| trame.ts:325 | `i + 8` | Une double porte au plus 8 photos au découpage banc |
| trame.ts:406, 408, 433 | 0,2 ; 0,1 ; 0,5+0,03n | Coûts belle photo seule, pano, dense v2 |
| trame.ts:564-565, 575, 1421 | 6 ; 3 ; 4 | Pénalités page vide, tout-le-cadre, page rigide |
| trame.ts:787 | `30 * max(0, |écart| - 0,05)` | Poids de la position du sommet dans la répartition |
| trame.ts:909, 911, 994 | 12 ; +0,12 si ciel calme haut ; +0,3 pleine, +0,05 groupe de 3 | Repli page 1, note page 1, note dernière page |
| trame.ts:1197, 1323 | 0,25 | Demi-cran sobre/stylisé ; pas de redescente de densité (aussi index.ts:42) |
| trame.ts:1209, 1231 | `- 3` | Décalage du nombre de photos visées (taille imposée) |
| trame.ts:1329, 1337 | 60 ; 2 | Essais de retrait au plus ; photos retirées par essai |
| trame.ts:920, fiche.ts:123 | k de 2 à 8, >= 3 photos | Taille du groupe lue sur les visages |
| trame.ts:1647-1664, 1809-1821, 1790 | `<= 5` ; `< 6` | Une double de plus de 5 photos ne reçoit pas de titre ; légende sous 6 photos |
| fiche.ts:119-120, 176-186, 233 | 90 j ; 1-2 j et 60 photos ; 10 j ; 1-3 j ; /30 | Thème « année », « évènement », profil par durée, nombre de chapitres sans date |
| recit.ts:385, 337, 310, 421 | suite >= 3 lieux ; 2 jours et moitié ; moitié nature ; h >= 17 / h < 10 | Itinérance, chapitre d'activité, lieu « nature », titre « le soir / au matin » |
| recit.ts:96, 99-100 ; titres.ts:29, 42-43 ; trame.ts:799, 802 | listes de mots (TYPES_NATURE, MOTS_NATURE, MOTS_TRAJET, ELEMENTS, RUES, PARTICULES, MOTS_GENERIQUES, MOTS_DE_PANNEAU) | Ce qui est « nature », « trajet », un lieu générique ou un mot de panneau ; multilingue FR/PT/EN/ES/IT |
| densite.ts:87 | 6 / 8 / 7 | Capacité d'une double : très larges seules, verticales seules, formats mêlés (N-46) |
| fiche.ts:13, 14 | TAILLES_PROPOSEES [24,32,40,48,60,80] ; LIEUX_MAX 12 | Tailles offertes, nombre d'étapes saisies |

**`PARAMETRES_PROFIL`** (reglagesCompositeur.ts:392, `ParametresProfil` :391 = moyenne [min,max], plafond, pleines, maxDouble, maxSerie, denses, source) :
long_voyage_famille moy [2,5 ; 3,2], plafond 4,5, pleines [0,25 ; 0,35], max 9/12, denses [0,2 ; 0,3] ; vacances_festives_jeunes [3 ; 5], 6, [0,1 ; 0,15], 12/16 ; couple [2 ; 3], 3,5, [0,4 ; 0,55], 9/9 ; evenement_un_jour [3 ; 4], 5, [0,2 ; 0,3], 9/12 ; annee_de_vie [2 ; 3], 4, [0,35 ; 0,5], 9/9 ; sejour_court [2,5 ; 3], 4, [0,3 ; 0,4], 9/9. **Lus** : `moyenne` (trame.ts:1197, index.ts:40), `plafond` (trame.ts:1213, :1297, :1711), `maxDouble` et `maxSerie` (trame.ts:1297, **bornés par `PHOTOS_MAX_DOUBLE` 9 et `PHOTOS_MAX_SERIE` 12, donc les 12 et 16 du profil festif ne jouent jamais**). **`pleines` et `denses` : aucune lecture dans src/ (grep `.pleines`/`.denses` vide hors socle généré)**, donc données mortes.

**`TABLE_DENSITE`** (densite.ts:19, 11 lignes de doc : N-44, N-45, N-46, N-46b, N-49, N-23, N-48, N-47, N-50, N-48b, N-47b) : texte de la table de décision, **texte seulement, jamais lu comme données** par le moteur (les mêmes valeurs sont codées dans `nombreVoulu` et `decouperV2`). Seul `verif-mep-compositeur-v2.ts` l'importe.

### 5. Tests

Harnais `scripts/verif-atelier.ts` : importe et chaîne `verifierMepCompositeur` (:512), `AnalyseV2` (:519), `RevueDa` (:520), `ChoixGabarit` (:521), `DossierClient` (:524), `MagazineAZ` (:525), `ReglagesProjet` (:531), `Signatures` (:506), `Regles`, `Socle` (:535-536). `verif-mep-compositeur-v2.ts` n'est pas appelé directement : `verifierCompositeurV2` l'est depuis verif-mep-compositeur.ts:303.

| Module | Scripts qui l'importent / l'exercent (preuve grep) |
|---|---|
| fiche.ts | verif-mep-choix-gabarit.ts, scripts/compositeur-rejeu.ts (import direct de `lieuDuVoyage`). `chapitrer`, `profilDe`, `devinerFiche`, `sobreDe` : **aucun import direct**, seulement via `composer()` end-to-end (verif-mep-compositeur.ts). Aucun test cité de N-32, N-35, N-36 par leur ID. |
| recit.ts | verif-mep-magazine-az.ts (`lireLeRecit` ; CG-83 à CG-87 :453-463, avec et sans GPS, GEO-06). `estTrajet`, `nuitsEtBases`, `classerJours`, `formeDuSejour`, `titreDeChapitre` : tests seulement via `lireLeRecit`. |
| trame.ts | verif-mep-analyse-v2.ts, choix-gabarit, compositeur-v2 (`pairesEtEntorses`, `sensPourBelle`), magazine-az (`sansPageVide`, `refusDoubleEntiere`), revue-da (`groupesMotif`). `construireTrame`, `decouperV2`, `decouper`, `echoOuContraste` : pas d'import direct, via `composer()`. |
| densite.ts | verif-mep-compositeur-v2.ts (`nombreVoulu`, `TABLE_DENSITE`). `phraseDouble` : aucun. |
| rythme.ts | verif-mep-magazine-az.ts (`varierLesDoubles`, `picDuChapitre`). |
| gestes.ts | verif-mep-magazine-az.ts (`gesteDOuverture`). |
| titres.ts | verif-mep-magazine-az.ts (`titreDeLieux`, `nomDeLieuPropre`, `titreDOuverture`, `lieuRetenu`). |
| mots.ts | verif-mep-compositeur.ts (`motPlace`, `motLaissee`). |
| index.ts (`fondreChapitresMinuscules`, `densiteVisee`, `tailleDeLaMachine`) | verif-mep-analyse-v2.ts. |
| projet.ts | verif-mep-reglages-projet.ts. |
| editeur/moments.ts | verif-mep-signatures.ts (`lieuCourt` seulement) ; `decoupage` : pas de test direct dans scripts/verif-mep-* (importé par scripts/projet-vers-banc.ts, non test). |

**Sans test direct** : `chapitrer`/N-32, `profilDe`, `sobreDe`, `devinerFiche`, `echoOuContraste`, `decouper` (banc), `phraseDouble`, `decoupage` (moments). Règles citées dans un `verif-mep-*` : CG-83 à CG-93, CG-64 à CG-68, CG-78, CG-80, CG-81, CG-114, CG-116, CG-122, CG-124, CG-128, DA-15 à DA-20, N-47 à N-49, N-52, N-61, N-62, CG-170. **Règles sans mention dans un verif-mep** (grep vide) : N-32, N-35, N-36, N-50, N-53, CG-79, CG-82. Pas de framework de test ni de CI : seul `verif-atelier.ts` (appel manuel).

### 6. Écarts et risques

**trame.ts (1983 lignes) mélange** au moins sept métiers dans un seul fichier : (a) recettes de forme et coûts du découpage (:60-300, :395-440), DP `decouper`/`decouperV2` ; (b) règles de rythme et de densité (:512-685) ; (c) sélection par taille et ordre de sortie (:1136-1260, :1322-1345) ; (d) choix narratifs (page 1, dernière page, ouvertures, sommet, itinéraire, :900-1135, :1137-1260) ; (e) couvertures (`choisirCouvertures` :925, M-10 :1368-1405) ; (f) titres de chapitre et de double (:1084-1122, :1444-1700) ; (g) construction des planches et textes (:1700-1900), recadrage et zones (:1180-1196, :1915-1948), gestes d'ouverture (:1493-1612). Tout vit dans la fermeture géante `construireTrame` (:884-1983, ~1100 lignes) avec ~25 `let` partagés : aucun de ces blocs n'est testable seul, d'où l'absence d'import direct de `construireTrame` dans les tests.

**Assortiment (« rôle héros/satellite »)** : décidé en trois endroits sans point unique : `rolesSatellites` (trame.ts:60), les recettes (`role: "pleine" | "double" | "heros" | "satellite"` dans chaque `Spec`) et la pose (pose.ts, hors étape). Les poids (1,0 / 0,6 / 0,5) sont codés dans chaque recette, pas nommés.

**Règles allumées seulement au banc** : CG-140 à CG-143 (`lieuGpsEtVue`). Tout le reste de l'étape est dans `REGLAGES_EDITEUR` (types.ts:510-533). Corollaire : les en-têtes de modules disent encore « allumé NULLE PART (seul `magazine-a-z.ts --v3` le joue) » dans recit.ts:3, rythme.ts:3 et gestes.ts:3 alors que `recit`, `rythme`, `gestesForts` sont dans `REGLAGES_MOTEUR_REFAIT` (types.ts:510) donc dans l'éditeur ; de même les commentaires des clés `couverturesVariees` et `titreHorsDuDetail` de `ReglagesV2` (types.ts:427, :448, :457) disent « PAS dans l'éditeur » alors que :521-533 les y inclut. **Documentation périmée, code juste** (CLAUDE.md de dossier ligne 48 est à jour et dit allumé le 04/12 et le 05/12).

**Écart récit / chapitres** (code vérifié) : avec `recit` allumé (cas de l'éditeur), dès que la forme est fixe, mixte ou inconnue le récit rend 0 chapitre et index.ts:630 recalcule `chapitrer(e.photos, fiche, null)` : **les chapitres du voyage lu (couche 7, IA) sont alors IGNORÉS**, remplacés par un découpage au temps (N-32), titrés par `titreAuTemps`. Les chapitres de l'IA ne servent donc que si `recit` est éteint ou si des étapes sont saisies (`!chap.fiche.size`, index.ts:619). Même un voyage fixe sans GPS passe par ce repli. À confirmer comme voulu (CLAUDE.md dit « repli au temps sans GPS », cohérent, mais le cas « fixe avec GPS » l'est moins).

**Dépendances au banc Python hors git** : trame.ts est un « portage fidèle de `decider.py` » (trame.ts:2) ; `COUT_U`/`COUT_V`, les coûts des recettes, `trans` C_GG/C_DD/C_MM viennent du banc. Le rejeu (`scripts/compositeur-rejeu.ts:7`) lit `design-explorations/tunnel-2026-11-17`, **absent de ce dépôt** : impossible de vérifier ici que le TS rend les mêmes magazines que Python. Les valeurs figées (décalages `- 3`, 0,62, 1,6/0,9) n'ont plus de source dans le dépôt que leur commentaire.

**Données mortes ou contradictoires** : `PARAMETRES_PROFIL.pleines` et `.denses` jamais lus ; `maxDouble` 12 et `maxSerie` 16 du profil festif neutralisés par `Math.min` avec 9 et 12 (trame.ts:1297, alors que TABLE_DENSITE N-44 dit « le profil festif monte le plafond » : texte de la ligne N-44, densite.ts:20) ; `PAIRE_DU_PROFIL` (fiche.ts:197) mappe six profils sur la même paire `T-13`. `devinerFiche` ne produit jamais le profil `couple`, qui n'existe que par fiche saisie ou CG-38 (index.ts:560-566). `chapitrer` ne lit `fiche.lieux` comme étapes que si `theme` est `road_trip` ou `undefined` (fiche.ts:224) : une étape saisie avec un thème « ville » est ignorée sans le dire.

**Doc vs code** : DEFINITION.md (tunnel) dit « 9 photos au plus, 12 en série » (OK avec `PHOTOS_MAX_DOUBLE`/`SERIE`), « jamais trois doubles denses d'affilée » (OK : `denses2 > 2`, `DENSES_DE_SUITE` = 2). `TABLE_DENSITE` et DEFINITION.md sont deux copies à synchroniser à la main (la seconde note N-46 « non recadrables », absent du texte de la table :22 ; non vérifié ligne à ligne).

**Non vérifié** : le corps de `titres.ts` au-delà des signatures (CG-140 à CG-142 :215-317), `analyse.ts` et `worker.ts` comme consommateurs du journal, le contenu exact de `GESTES_PAR_CHAPITRE` et des constantes `OUV_*` (nommées dans REGLAGES_MAGAZINE_AZ), et la forme de `selectionV2.ordreDeSortie`.

---

## E. Layout · géométrie : la mise en page et la revérification

Dépôt lu : `origin/main` (294d4a7a). Lecture seule. Les chemins sont relatifs à `src/lib/mise-en-page/` sauf mention. « Éditeur » = `REGLAGES_EDITEUR` (compositeur/types.ts:533, = `REGLAGES_PROJET`), utilisé par `app/admin/atelier/mise-en-page/[id]/Composer.tsx:99` (`{ ...REGLAGES_EDITEUR, lieux? }`). « Banc » = scripts (`magazine-a-z.ts`, `compositeur-rejeu.ts`, `banc-*.ts`) ou harnais.

Réglages de l'éditeur, relevés en exécutant `JSON.stringify(REGLAGES_EDITEUR)` : TOUTES les clés de `ReglagesV2` sont allumées sauf `lieuGpsEtVue` (types.ts:536, banc seul). Valeurs : `recadrage:"normal"`, `niveauGraphique:2`, `place`, `geometrie`, `coupesSures`, `pasDePageVide`, `doubleEntiere`, `heros`, `rythme`, `agrandirAvantFond`, `formeAvantFond`, `vignetteDure`, `bandesVraies`, `textesLisibles`, `uneInfoUneFois`, `accords:{table,pleinEcran,nuancier:"auto",retour}` (sans `fondClair`), `gout:["CG-16","CG-20","CG-21"]` (donc CG-17, CG-18, CG-19 éteintes dans l'éditeur, banc seul). La v1 (sans `v2`) reste rejouable (`depuisEditeur.ts:204`, `version: 1`).

### 1. Fichiers

| Chemin | Lignes | Rôle |
|---|---|---|
| compositeur/pose.ts | 3688 | `Poseur` : de la trame au magazine posé (voir mélange ci-dessous) |
| compositeur/choixGabarit.ts | 409 | `REGLES_CHOIX` CG-01 à CG-15 et `REGLES_GOUT` CG-16 à CG-21 (données), mesures pures (marges, contre-sens, sujet caché, texte sur zone calme, blanc mort) |
| compositeur/place.ts | 141 | CG-29 à CG-32 en géométrie pure (pied, paysage en détail, taille minimale, bandes vides) |
| compositeur/recadrageV2.ts | 441 | recadrage v2.1 : zone importante (chaleur), côtés protégés, bornes CG-28 (`REGLES_RECADRAGE` par mode) |
| compositeur/coupesSures.ts | 186 | CG-106 (R-C5) : relit chaque texte sur la photo vraiment dessous, le déplace sur le papier ou le retire |
| compositeur/geometrie.ts | 228 | CG-33 à CG-36 pures (perte de rapport, gouttière, alignements, blanc du pied, bandes résiduelles) |
| compositeur/controle.ts | 160 | `controler` : fautes dures et signaux sur le magazine posé (portage de `mesurer.ts`) |
| compositeur/trace.ts | 438 | la trace d'une analyse gardée en base (`traceDe`, `lireTrace`) : ne pose ni ne contrôle rien |
| compositeur/index.ts | 1074 | orchestration : `composerUneFois` (545), passes de retouche `retourSelection` (197), `deplacerLesVues` (464), `repriseDeLaReserve` (267), `formeAvantFond` (322), `apresLaPose` (913) |
| compositeur/reglagesCompositeur.ts | 399 | seuils nommés `REGLES_POSE`, `REGLES_PLACE`, `REGLES_GEOMETRIE`, `REGLES_V2` (hors périmètre de la section 4) |
| editeur/operations.ts | 745 | `noterGabarit` (82), `gabaritsClasses` (117), `partDansLePli` (54), `perteCadre` (73), le classement des gabarits |
| editeur/outils.ts | 212 | `BONUS_ORIGINE` (41), `AVANCE_*`, `MALUS_*`, `PENALITE_PLI` (74), `POIDS_GRANDE_COUPE` (72), `SEUIL_DPI` (76) |
| recadrage.ts | 160 | `Recadrage` (11), `cadrer` (114), `recadrageParContenu` (152) |
| geometrie.ts | 101 | A4 210 × 297, `MARGES` (23), `GRILLE` 6 × 6 (30), `FOND_PERDU` 3 (18) |
| types.ts | 129 | `Template` (83), `Cadre` (28), `Orientation`, `Aplat` |
| templates.ts | 62 | annexe : 4 doubles DP-01 à DP-04 |
| epingles.ts | 308 | gabarits « épingles » (Pinterest) en dur, `EPINGLES_RETIREES` (308) |
| grilles.ts | 177 | grilles de secours page 1 à 6, double 1 à 12 |
| genere.ts | 675 | grammaire de découpes (8 schémas `SchemaGenere`) : gabarits de PAGE générés, id `GG1-…` |
| genereDouble.ts | 132 | gabarits de DOUBLE générés = deux pages de `genere.ts`, id `GD1-…` |
| signatures.ts | 260 | 11 doubles signature SG-01 à SG-11, plus 2 hors proposition SG-12, SG-13 (229) |
| styles.ts | 411 | 33 doubles « style » (jamais proposées d'office, `MALUS_STYLE`) |
| typesGabarits.ts | 211 | `typeDeGabarit` (153) : la clé de disposition lue dans les cadres |
| reglagesGabarit.ts | 415 | réglages d'un gabarit encodés dans son id (`@R1.`) : miroir, fond par côté, textes |
| gabaritsAtelier.ts | 69 | gabarits enregistrés par l'atelier (table `mep_gabarits`, migration 20261103) |
| bibliotheque/ (hors liste, lu par pose.ts:43) | 804 | bibliothèque relevée (`ENTREES_BIBLIOTHEQUE` 496 entrées, 7 formes), concourt sous `niveauGraphique` |

**Ce qui est mélangé dans pose.ts** (vérifié par le plan des méthodes) : (a) choix du gabarit : `candidatsDe` 2426, `premierTour` 1148 (assignation hongroise `hongrois` 261, coûts `coutPaire` 944), règles CG-01..15 (`choixSurGabarit` 1045, `choixSurAffectation` 1075, `choixSurTrou` 1099, `violationsRelachables` 1108, `repetition` 1313) ; (b) recadrage et coût des visages : `evaluer` 771, `recadrerSansMemo` 876, `MemoPose` 394 ; (c) correctifs géométriques après choix : `calerLeHeros` 1913, `echangerPourLeSujet` 1830, `echangerPourLaPlace` 1989, `ajusterAuxPersonnes` 2339, `deformerCadre` 2213, `agrandirLesPetits` 2054, `remplirLesBandes` 2084, `blancDuPied` 2161 ; (d) TEXTES : `placerTexte` 1359, `encre` 655, `zoneCalme` 640, `cadreTexteAccepte` 1008, lisibilité 600 ; (e) COULEUR : fond M-07, CG-17/20/26, `fondsDesAccords` 1263, `agrandirPage` 2273 ; (f) COUVERTURES : `construireCouverture` 3150, `poserCouverture` 3321 ; (g) tri et table des noms (`poser` 3384 à 3677) ; (h) banc A/B : `variantesDePlanche` 2566. Les parties (d) à (f) sont du périmètre de l'autre agent.

**Catalogue de gabarits, comptes tirés du code en exécutant les modules** :
- annexe 4 (`TEMPLATES_ANNEXE`, templates.ts), épingles 57 (40 doubles, 17 pages ; 3 retirées de la proposition par `EPINGLES_RETIREES` : E-D8c, E-D14a, E-D14b, epingles.ts:308), signatures 11 (+ 2 hors proposition SG-12 et SG-13), styles 33. Dessinés posables : `TEMPLATES_DESSINES` = 105 (magazine.ts:162), dont 57 + 4 + 11 + 33.
- grilles 117 (22 page, 95 double ; `toutesLesGrilles`), 1 à 6 photos par page, 1 à 12 par double (grilles.ts:60-61).
- générés : 2062 découpes de page sans doublon (`decoupesDePage()`), non listés d'avance : sélection par nombre et orientations (ex. 101 pages pour 3 photos L,P,P) ; doubles générées calculées à la volée (112 candidates pour 4 photos de l'essai, `COTES_MAX` 8, `PAR_SCHEMA_MAX` 3, genereDouble.ts:29-31).
- enregistrés par l'atelier (`mep_gabarits`) : nombre non vérifié (en base). Bibliothèque relevée : 496 entrées (non listée dans la demande).
- Le classement final des candidats d'une double = dessinés, générés, grilles (`BONUS_ORIGINE`, outils.ts:41 : signature 0,3 ; annexe, épingle, atelier, style 0,2 ; généré 0,05 ; grille 0), plus MALUS_STYLE 2, MALUS_SIGNATURE_HORS 2, MALUS_VIDE 0,6, MALUS_RUPTURE 0,25 (outils.ts:20-67).

### 2. Entrées / sorties

- **Entrée du compositeur** : `EntreeCompo` (compositeur/types.ts:223), photos `PhotoCompo` (111), fiche, `v2?: ReglagesV2` (284), `corrections`, `projet`. `composerSur` (index.ts:509) ne jette jamais : rend `IssueCompo` (types.ts:660) ; `composer` (519), `composerAvecTrame` (525, rend aussi la trame).
- **Entrée de la pose** : `Trame` (pose.ts:118) : `photos: Record<string, PhotoTrame>` (70, fichier, l, h, visages, zone, corps, chaleur, proteges, zoneLue, garder, recadragePropose…), `planches: PlancheTrame[]` (104, type page1/double/pages/derniere, `photos: PhotoPlanche[]` avec rôle pleine/double/heros/satellite/detail/vue_ensemble, `gabarit` voulu, `fond`, `respiration`), `couvertures`, et les interrupteurs copiés des réglages : `choix {niveau, notes, gout}`, `recadrage {mode, toutLeCadre, air}`, `place`, `geometrie`, `coupesSures`, `heros`, `rythme`, `doubleEntiere`, `agrandirAvantFond`, `formeAvantFond`, `revue {vignetteDure, bandesVraies}`, `accords`. Ils sont posés par `trame.ts:1963-1978`.
- **Sortie de la pose** : `Resultat` (pose.ts:234) = `magazine: Magazine` (magazine.ts:132 ; `Planche` 77 ; `Disposition` 63 : `templateId`, `photos: Affectation[]` (52, `{photoId, recadrage}`), `textes`, `cadres?` quand le cadre est retouché), `photosTable`, `raisons`, `planches: PosePlanche[]` (213) → `PosePartie` (201 : gabarit, `photos: BilanPhoto[]`, `textes: BilanTexte[]`, `pages_imprimees`, `ecartes`, `choix`, `bande_pied`), `couvertures`, `ecarts`, `fondsAccord?`.
- **Cadres en mm** : `BilanPhoto.cadre {x,y,l,h,aire_rel}` en repère planche 420 × 297 (page droite : x ≥ 210). **Recadrage** : `Recadrage {zoom, dx, dy, quart?, miroir?, flou?}` (recadrage.ts:11), dx/dy en mm ; le bilan garde `coupe {haut,bas,gauche,droite,part}`, `zone_perdue`, `visages_*`, `personnes_coupees`, `dpi` (pose.ts:173-198).
- **Contrôle** : `controler(trame, pose, magazine): Controle` (controle.ts:28) ; `Controle = { fautes: Faute[]; signaux: Faute[] }` (types.ts:573), `Faute = { faute, ou, detail, regle }` (572). Les fautes dures sont dites à l'atelier, les signaux informent.
- **Sortie finale** : `ResultatCompo` (types.ts:590) : `jet: PremierJet` (rejoué par `lirePremierJet`, index.ts:~820), `controle`, `decisions: Decision[]`, `gabarits?: GabaritRetenu[]` (647, le retenu et deux écartés avec leur règle en mots simples), `doubles`, `zones`, `accords`.

**Chaîne des passes** (index.ts `composerUneFois`, lignes 545 à 900) : pose (`poserTrame`) → [CG-27 `retourSelection` si `niveauGraphique` et `accords.retour`] → [CG-36 `deplacerLesVues` si `geometrie`] → [CG-35 `repriseDeLaReserve` si `geometrie`] → [CG-115 `formeAvantFond` si réglage] → marques M-13 → `apresLaPose` (titres, CG-106, couleur, textes lisibles) → `controler`. `composerAvecTrame` (525) recompose une seconde fois sous CG-120 (`couvertureRetenueSeule`) et garde le moins fautif. Chaque passe reposé le magazine entier (`structuredClone` de la trame puis `poser`) et n'est gardée que si les fautes dures ne montent pas.

### 3. Règles implémentées

Comptes d'IDs distincts cités dans pose, choixGabarit, place, recadrageV2, coupesSures, geometrie, controle (grep) : CG 55 ; DA 10 ; M 9 ; MQ-N 6 ; N 8 ; P 14 ; P2 6 ; P3 5 ; P4 3 ; R-C (C1, C3, C4, C5) 4 ; S 2. Plus de 60 règles : tableau limité aux plus structurantes. Statut : « E » = allumée dans l'éditeur, « B » = banc seulement.

| ID | fichier#fonction | déclencheur (seuil nommé) | action | repli |
|---|---|---|---|---|
| CG-01 | choixGabarit.ts:67 ; pose.ts `infosG` (candidatsDe 2426) | `gabaritsClasses(portee, refs)` ne rend que `nbPhotos === n` | tout gabarit a autant de cadres que de photos | « jamais » : aucun repli ; si rien, `ecarts "aucun gabarit de l'éditeur ne convient"` et `poserPartie` rend `vides` (pose.ts:2738) : la planche n'a pas de disposition et le contrôle note « page vide » (M-07, controle.ts:146) |
| CG-02 (E) | pose.ts#choixSurAffectation:1075 + choixGabarit.ts#aContreSens:128 | perte de rapport > `PERTE_CONTRE_SENS_MAX` 0,35 ; plage de proportions du gabarit | forme écartée ; au premier tour `orienter` 1131 coûte `PEN_ORIENTE` 5 | relâchable par CG-13 |
| CG-03 (E) | pose.ts#choixSurGabarit:1045 | niveau graphique (`etiquettesDe`) > `niveauGraphique` (2 dans l'éditeur) | gabarit écarté ; l'ouverture voulue passe toujours (`partie.force`) | relâchable par CG-13 |
| CG-04 (E) | choixGabarit.ts#margesConstantes:90 ; pose.ts#choixSurTrou:1099 | marges/gouttières hors `TOLERANCE_MM` 0,6 ; trou blanc DA-5 | gabarit écarté | relâchable par CG-13 |
| CG-05 | pose.ts#evaluer:771 | visage ou personne coupé, au pli, sous texte/photo | coût `PEN_VISAGE_DUR` 100 | `ajusterAuxPersonnes` (M-31) ; sinon faute dure au contrôle |
| CG-06 | evaluer ; choixGabarit.ts `ZONE_ENTAMEE_MAX` 0,1 | zone importante entamée > 0,1 | `nDur` compte une faute (pose.ts:2822) | CG-28 (b) puis CG-13 |
| CG-07 (E) | choixGabarit.ts#sujetCache:146 ; controle.ts:78-80 | photo posée sur une case chaude (`CHALEUR_FROIDE_MAX` 3) ou sur zone/visage (`ZONE_CACHEE_MAX` 0,01) | faute dure « sujet caché » ; sans carte de chaleur seulement un signal | CG-15 essaie le miroir ; sinon aucun repli, faute dite |
| CG-08 (E) | pose.ts#choixSurAffectation:1075 | mieux notée sous `AIRE_PLUS_GRAND` 0,95 du plus grand cadre ; note ≥ `NOTE_PHOTO_FORTE` 0,8 sous `PART_PAGE_PHOTO_FORTE` 0,2 de page | forme écartée | relâchable par CG-13 |
| CG-09 | pose.ts:1178-1181 `premierTour` | rôles héros, pleine, double non tenus | raison + coût `PEN_HEROS`, `PEN_PLEINE` (pose.ts:951-954) | préférence ; CG-72 (E) les fait passer devant |
| CG-10, CG-11 (E) | pose.ts#repetition:1313 et choixSurGabarit | `FENETRE` 2, voisine, `MAX_FOIS` 6, `EMPLOIS_MAX_RECONNAISSABLE` 1, `PART_MAX_RECONNAISSABLES` 0,25 | forme écartée « voisine / répétition » | cède d'abord (pose.ts:2715-2735 puis `PEN_REPETITION_FORCEE` 1) ; la planche voisine ne cède jamais |
| CG-12 | pose.ts#poserPartie:2679 | entre admissibles, `s1` puis `rang` | `ouverts.sort` ; second tour : `TOP_K` 16 posés en entier, jusqu'à 96 | aucun repli codé |
| CG-13 (E) | pose.ts:2723-2740 et 2919-2934 | aucune forme admissible, ou toutes laissent une faute dure | CG-08, CG-04, CG-03, CG-02 cèdent ensemble, `PEN_REPETITION_FORCEE` × violations ; les 32 meilleures reposées | CG-01, CG-05, CG-06, CG-07 ne cèdent jamais |
| CG-14 (E) | choixGabarit.ts#texteSurZoneCalme:231 ; pose.ts:1530 | texte sur photo hors cases froides | glisse jusqu'à `GLISSEMENT_MAX_MM` 40 par pas de 2 | sinon texte non posé sur la photo (`ecarts`) |
| CG-15 (E) | pose.ts#miroirDe:1030, `essayerMiroir` | un gabarit laisse une faute dure | son miroir (`@R1.m`) est posé avant un autre gabarit, `PEN_MIROIR` 0,05 | aucun repli codé |
| CG-16 (E) | choixGabarit.ts#blancMort:286 ; pose.ts:2672, 2815 | page occupée < `OCCUPATION_MAX` 0,5, vide d'un tenant > `VIDE_MIN` 1/3 (1/4 sans texte) | 0,25 faute dure au départage (`POIDS_BLANC_MORT`) | hors respiration et page de titre |
| CG-17, CG-18, CG-19 (B) | pose.ts:2636, 1239, 3402 | seulement si dans `gout` | fond sur blanc mort ; hiérarchie photo forte ; ouverture voulue une fois sur deux | éteintes |
| CG-20, CG-21 (E) | pose.ts:3553, 1215 | `gout` | teinte profonde pour le fond M-07 ; page peu imprimée porte le texte (`PEN_PAGE_VIDE_SANS_TEXTE` 1) | aucun repli codé |
| CG-22, CG-23, CG-25, CG-26 (E) | pose.ts:1161, 1247, 1263 ; index.ts:127 | `accords.table` et `accords.nuancier` | emplacement par tags, mélange de niveaux, accord de couleur retenu, fond de la double | `fondsDesAccords` dit « pas de fond » |
| CG-27 (E) | index.ts#retourSelection:197 | double avec une faute de `FAUTES_RETOUR` (index.ts:183), hors page 1, dernière, ouverture | une photo part chez la voisine du chapitre ou en réserve ; gardé si les fautes dures baissent ; `RETOUR_ESSAIS_MAX` 6 | une double qui a cédé ne cède plus ; sans gain, rien ne change |
| CG-28 (E) | recadrageV2.ts:217-259 ; pose.ts#recadrerSansMemo:876, #echangerPourLeSujet:1830, #deformerCadre:2213 | retrait > `RETRAIT_MAX_SANS_SUJET` 0,34 (0,25 pour format ≥ `FORMAT_TRES_LARGE` 1,6) sans visage qui dise le sujet | (a) recadrage avec `PART_DU_HAUT` 0,2 ; (b) cadre agrandi (`CADRE_CROISSANCE_MAX` 0,5, `VOISIN_CEDE_MAX` 0,4) jamais rétréci ; (c) échange de cadres ; (d) autre forme | `POIDS_AVEUGLE_REPARABLE` 0,25 ; sans réparation, faute dure « recadrage sans sujet connu » (controle.ts:84) |
| CG-29 (E) | place.ts#enPied:26, #enPiedCoupe:34 ; pose.ts#echangerPourLaPlace:1989 | verticale (rapport ≤ `EN_PIED_RAPPORT_MAX` 0,8) avec personne dans un cadre couché qui la coupe | échange de cadre, sinon forme avec cadre vertical parmi tous les candidats (pose.ts:2935) | faute dure « personne en pied coupée » (controle.ts:87) |
| CG-30 (E) | place.ts#paysageEnDetail:54 ; pose.ts:2957 | paysage large dans un cadre détail (`AIRE_DETAIL` 0,45) | échange ou forme au cadre plus grand ; gardée si pas plus de fautes dures | signal « paysage en vignette » (controle.ts:92) |
| CG-31 (E) | place.ts#agrandirSansDeformer:89 ; pose.ts#agrandirLesPetits:2054 | cadre < `PART_MIN_CADRE` 0,1 de page | agrandi sans déformer dans la place libre, à une gouttière | signal « cadre sous la taille minimale » |
| CG-32 (E) | place.ts#bandesVides:114 ; pose.ts#remplirLesBandes:2084 | bande vide ≥ `BANDE_VIDE_MIN` 0,1 de page en haut ou en bas | les cadres du bord grandissent du même pas | jamais sur page de titre, respiration, page 1, dernière |
| CG-33 (E) | geometrie.ts:27-56 ; pose.ts#calerLeHeros:1913 | cadre du héros perd > `PERTE_SOUPLE` 0,25 de rapport | la gouttière se déplace (`deplacerGouttiere`), gain minimal `GAIN_MIN` 0,03 | signal « cadre trop étroit pour sa photo » au-delà de `PERTE_DURE` 0,45 |
| CG-34 (E) | geometrie.ts#bordsPresqueAlignes:108, #ancrer:146 | bords à ≥ `ALIGNE_MM` 0,6 et ≤ `PRESQUE_MM` 12 | le cadre plié se pose contre un bord plutôt qu'au centre | signal « bords presque alignés » |
| CG-35 (E) | geometrie.ts#bandePied:173, #recentrer:190 ; pose.ts#blancDuPied:2161 ; index.ts#repriseDeLaReserve:267 | bande ≥ `BANDE_PIED_MIN` 0,25 de la hauteur utile | le bloc se recentre (`RECENTRE_BAS_MM` 5), une photo couchée de la réserve (rapport 1,5 à 3) la comble, `REPRISE_ESSAIS_MAX` 3 | signal « bande vide du pied » |
| CG-36 (E) | geometrie.ts#bandesResiduelles:220 ; index.ts#deplacerLesVues:464 | cadre couché (rapport ≥ 1,8, < 12 % de page) sous une verticale (≥ 1,6) | la vue passe à la double voisine du chapitre | signal « vue en bande résiduelle » |
| CG-64 (E) | pose.ts#repetition:1315 | même famille de types dans `FENETRE_VARIETE` 4 | forme écartée, relâchable comme la répétition | |
| CG-71 (E) | pose.ts#poser:3447-3487 | planche « pages » à photos | posée aussi en double entière ; garde la meilleure : moins de fautes dures, puis moins de pages unies, puis note | deux pages comme avant |
| CG-72 (E) | pose.ts:2743-2753 | au moins une forme tient les rôles | les autres attendent, reviennent si toutes les tenantes laissent une faute dure | |
| CG-102 à CG-104 (E) | pose.ts#evaluer:837-851, recadrerSansMemo (recadrage proposé) ; controle.ts:68-70 | boîte « principal » visible < `COUPE_GARDER_PRINCIPAL` 0,98 ; demi-objet entre 0,1 et 0,9 ; défaut enlevable > `COUPE_DEFAUT_VISIBLE` 0,1 | coût de recadrage ; faute dure CG-102, signaux CG-103 et CG-104 | |
| CG-106 (E) | coupesSures.ts#textesSurLeSujet:81, appelé index.ts `apresLaPose` | texte sur boîte « principal », visage, ou > `COUPE_TEXTE_SECONDAIRE` 0,05, ou chaleur > `COUPE_TEXTE_CHALEUR_MAX` 4 | texte sur la page d'en face si vide, sinon place libre la plus proche (pas de 2,5 mm), à l'encre | sinon texte retiré (cadre vide jamais exporté, D2) |
| CG-108 (E) | pose.ts#agrandirPage:2273 | page peu imprimée (< `OCCUPATION_MIN` 0,4) avec photos | bloc agrandi homothétiquement, `AGRANDIR_DPI_MIN` 200, `AGRANDIR_GAIN_MIN` 1,05 | sinon fond M-07 |
| CG-115 (E) | index.ts#formeAvantFond:322 ; pose.ts:3524 | page à fond plein derrière une petite photo | (a) photo de la réserve, (b) remplacement par une pleine, (c) deux pages en double, (d) photo voisine ; `FORME_ESSAIS_MAX` | sinon fond « dernier recours », journal le dit |
| CG-121 | pose.ts#fautesDuPli:3681 | visage ou corps dans le pli | compté dans la mesure de CG-71 | |
| M-07 (E) | pose.ts:3517-3580 ; controle.ts:112-115 | page imprimée < `OCCUPATION_MIN` 0,4 sans texte écrit | fond de teinte (CG-20 profonde, ou rôle d'accord) | faute dure « page presque vide » ; sous le recadrage, < 0,3 même colorée |
| M-08 | controle.ts:73 ; pose.ts#nDur:2809-2818 | photo de personnes < `PERSONNES_COTE_MIN` 70 mm ou 10000 mm² | faute dure | |
| M-29, N-55, N-57, N-58 (E) | recadrageV2.ts#zoneV2:87, zoomMiseEnAvant:190 ; controle.ts:89-93 | cœur de zone entamé > `ZONE_AIR_PERDUE_MAX` 0,1 ; tout le cadre compte, > 10 % de largeur perdue ; sujet petit (`sujetPetit` 0,12) | faute dure ; zoom proposé jusqu'à `zoomMax` 1,25, gardé si ≥ 200 dpi | |
| M-31, N-60 (E) | recadrageV2.ts#cotesProteges:148 ; pose.ts#ajusterAuxPersonnes:2339 | personnes lues > visages trouvés, ou chaleur au bord sans lecture | côté jamais rogné ; si aucune forme ne garde la personne, cadre plié à la photo (centré, ancré, hors pli) | un peu de blanc, jamais une personne coupée ; sinon faute dure « personne coupée » |
| P-14, P-15, P3-00, DA-3 | pose.ts#evaluer ; controle.ts:60-66 | visage coupé ou hors cadre, visage dans la bande du pli (`MARGE_PLI_VISAGE` 15), corps (`MARGE_PLI_CORPS` 15) | coûts `W_*`, `PEN_VISAGE_DUR` ; fautes dures | P3-00 passe avant la répétition (pose.ts:2903) |
| P2-04 | controle.ts:60-61 | dpi < 150 dur, < 200 signal | faute | aucun repli codé |
| DA-5 | trouEnveloppe pose.ts:298 ; controle.ts:126-133 | trou blanc ≥ `TROU_H` 0,12 × `TROU_L` 0,25 | faute dure, coût `PEN_TROU_ENV` 8 | hors respiration et ouverture |
| DA-6, DA-7, P-19, M-10, D30 | controle.ts:136-154 | photo posée deux fois ; deux doubles voisines identiques ; cadre vide ; photo de couverture aussi dedans ; texte qui n'est pas un fait | fautes dures | |
| D-TAI-01 | controle.ts:36 | pages pas multiple de 4 | faute dure | |

### 4. Valeurs en dur (hors fichiers de réglages nommés)

| fichier:ligne | valeur | ce qu'elle décide |
|---|---|---|
| pose.ts:492, 529 | 205 et 215 | un cadre à cheval sur le pli (`croisePli`) : bande ±5 mm. Indépendant de `pli_mm` (5, HYPOTHÈSE R-25, editeur/reglages.ts:22, lue par operations.ts:60) et de `MARGE_PLI_VISAGE` (15, HYPOTHÈSE, reglagesCompositeur.ts:121) : trois notions du pli |
| pose.ts:374-377, controle.ts:99, 126 | 210, 297, 3, 15, 175, 267 | pages, coupes, zones utiles recopiées (marges 15 mm) au lieu de `geometrie.ts` |
| place.ts:19, 21 ; geometrie.ts (compositeur):19, 21 | 210, 297 ; `GOUTTIERE_TOLEREE` 6 ; `GOUTTIERE_MAX` 6 | taille de page dupliquée ; écart toléré entre cadres voisins (gouttière 5 mm + 1) |
| pose.ts:779 | y -50, h 400 | bande du pli pour visages (infinie en hauteur) |
| pose.ts:781, 785, 788 | 0,05 ; 0,3 ; 0,1 ; 0,3 | poids d'un visage par sa taille (plancher 0,3) ; coûts d'un visage au bord (0,1) et secondaire (0,3) |
| pose.ts:814, 816 | 0,5 → +10 ; 0,1 | moitié du sujet perdue = presque interdit ; zone > 10 % pénalisée sous la v2.1 |
| pose.ts:824 | 0,01 / 0,99 | un visage à moins de 1 % du bord de l'image ne compte pas pour une personne coupée |
| pose.ts:842 | `× 4 + 1` ; `2 × W_ZONE` | coût d'une boîte « principal » coupée ; d'un demi-objet |
| pose.ts:899 | 200 dpi ; `R2_ZOOM` 0,8 (pose.ts:24) | un resserrement N-58 n'est gardé qu'à 200 dpi |
| pose.ts:921, 925 | 21 ou 41 pas ; 0,002 | grille de recherche de recadrage ; poids de la distance au recadrage de départ |
| pose.ts:951, 954, 1178-1179 | 0,95 ; 0,9 | héros « dans le plus grand cadre » ; pleine « en pleine page » (partPage) |
| pose.ts:1228, 1236-1237 | 0,03 ; 0,15 ; plafond 2 escaliers | seuils d'avis « cadres de texte vides », « série inégale », « escalier » |
| pose.ts:2682 | 6 / 12 | photos au plus par page / double (grilles.ts:60-61 a les mêmes en constantes) |
| pose.ts:2879, 2911, 2927 | 96 ; 32 | poses en entier au plus par partie ; formes reprises par CG-13 |
| pose.ts:22, 26 | `PAGES_PAR_COTE_PLACE` 4 ; `PAGE_PRESQUE_VIDE_POSE` 0,3 | formes « deux pages » de CG-30 ; double de controle.ts:19 `PAGE_PRESQUE_VIDE` 0,3 (deux copies) |
| controle.ts:20, 22, 24 | 0,3 ; 0,1 ; 0,1 | page presque vide, cœur de zone, largeur perdue d'un « tout le cadre » |
| controle.ts:60-61, 91, 99 | 150 ; 200 ; 0,25 ; 1,9, 1,19, 0,45 | seuils dpi ; zone entamée signalée ; règle S-098 (21:9, v1 seulement) |
| recadrageV2.ts:25-47, 49-55, 217-259 | 0,85, 0,75, 0,65 (chaleur) ; 0,08, 0,05, 0,03 (air) ; zoomMax 1, 1,25, 1,6 ; 0,85, 0,6, 0,95 ; 1,45 ; 0,34, 0,25, 1,6, 0,08, 0,2, 0,5, 0,4, 0,25, 0,1, 0,05, 5, 0,3 | toute la mécanique du recadrage v2.1 : réglages « de départ » annotés « à faire valider » dans le code, hors `reglagesCompositeur.ts` |
| coupesSures.ts:137, 143 | 4 ; 3 ; 2,5 ; 210/420 | marges autour des photos et textes pour relocaliser un texte ; pas de recherche |
| operations.ts:60 via editeur/reglages.ts:22 | `pli_mm` 5 | bande de pli de `partDansLePli` : HYPOTHÈSE « à confirmer avec Cloudprinter » |
| geometrie.ts:23, 30 | marges 20/15/15/20 ; GRILLE 6 × 6, gouttière 5 | marge intérieure 20 mm (pas marquée hypothèse), grille de tous les gabarits |
| epingles.ts:51 | `BORD_POSE` 2,5 | retrait de pose des épingles |

Valeurs marquées HYPOTHÈSE dans le périmètre : `pli_mm` 5 (editeur/reglages.ts:22), `MARGE_PLI_VISAGE` 15 (reglagesCompositeur.ts:121), `AIRE_MIN_CM2` 35 (reglagesCompositeur.ts:117). Les seuils de `REGLES_PLACE` et `REGLES_GEOMETRIE` sont tous annotés « à faire valider par Mathias » dans reglagesCompositeur.ts:226-259.

### 5. Tests

Pas de framework ni CI. Le harnais est `scripts/verif-atelier.ts` (7778 lignes) : il importe chaque `verifierMep*` (lignes 474-536) et l'enchaîne (ligne 7770 `verifierMepEditeur`, 7775 le reste en chaîne de promesses : j'ai relevé `verifierMepChoixGabarit`, `verifierMepMagazineAZ`, `verifierMepCompositeur`, `verifierMepAnalyseV2`, `verifierMepSignatures`, `verifierMepStyles`, `verifierMepTypes`, `verifierMepReglagesGabarit`, etc. dans cette chaîne). `verif-mep-compositeur.ts:20` appelle `verifierCompositeurV2` (verif-mep-compositeur-v2.ts:59).

Imports directs (grep `from "…/module"` dans `scripts/verif-*.ts`) :
- pose.ts : verif-mep-magazine-az.ts, verif-mep-styles.ts (le reste passe par `composer`).
- choixGabarit.ts : verif-mep-choix-gabarit.ts, verif-mep-magazine-az.ts, verif-mep-reglages-gabarit.ts.
- place.ts, geometrie.ts (compositeur) : verif-mep-choix-gabarit.ts (lignes 35 et 38 pour les fonctions pures).
- recadrageV2.ts : verif-mep-choix-gabarit.ts, verif-mep-compositeur-v2.ts, verif-mep-analyse-v2.ts, verif-mep-magazine-az.ts.
- coupesSures.ts : verif-mep-magazine-az.ts seulement.
- trace.ts : verif-mep-trace.ts, verif-mep-choix-gabarit.ts.
- controle.ts : AUCUN import direct ; couvert indirectement (`r.controle.fautes`, verif-mep-compositeur.ts:114 et verif-mep-choix-gabarit, verif-mep-magazine-az).
- index.ts (`@/lib/mise-en-page/compositeur`) : 14 harnais dont compositeur, compositeur-v2, choix-gabarit, magazine-az, revue-da, accords, dossier-client, reglages-projet, releve, trace, worker.
- editeur/operations.ts : verif-atelier.ts:458 (`pagesDe`) et, via le barrel `@/lib/mise-en-page/editeur` (`O.`), verif-mep-editeur.ts:126, 735-743, 1826-1833 (`gabaritsClasses`, `partDansLePli`) et verif-mep-signatures.ts:244.
- editeur/outils.ts : verif-mep-recette.ts, verif-mep-signatures.ts, verif-mep-styles.ts.
- catalogue : templates.ts (verif-atelier, verif-mep-style), epingles.ts (verif-atelier, verif-mep-style, verif-mep-types, verif-mep-vague-1), grilles.ts (verif-atelier, generes, reglages-gabarit, types), genere.ts (generes, recette, reglages-gabarit, types), genereDouble.ts (verif-mep-recette seul), signatures.ts (magazine-az, signatures, styles), styles.ts (verif-mep-styles), typesGabarits.ts (verif-mep-types), reglagesGabarit.ts (choix-gabarit, reglages-gabarit), gabaritsAtelier.ts (verif-mep-editeur, verif-mep-style), recadrage.ts (verif-atelier, analyse-v2, choix-gabarit, compositeur-v2, habillage).
- Sans import direct de test : `controle.ts` (indirect seulement), `compositeur/index.ts` sous-passes `deplacerLesVues` et `repriseDeLaReserve` (non exportées : testées uniquement par leurs effets, non vérifié ligne à ligne), `trace.ts` partie `resultatDeTrace` (non vérifié).
- Scripts non-harnais, rejeux : `scripts/compositeur-rejeu.ts` (témoin v1/v2), `scripts/magazine-a-z.ts`, `scripts/banc-geometrie.ts`, `scripts/banc-place.ts`, `scripts/banc-recadrage.ts`, `scripts/banc-ab*.ts`.
- `scripts/etalon-idml.ts` (51 lignes) : étalon de l'export IDML intérieur, `EMPREINTE_IDML_INTERIEUR` = SHA-256 relevée le 12/11 sur 98b68bad ; importé par verif-mep-couverture, verif-mep-couvertures-proposees, verif-mep-derniere, empreintes-habillage. Il fixe l'octet de l'export, pas la pose : une pose qui changerait les `Disposition` n'y est pas vue. Il utilise le gabarit retiré E-D14a, toujours résolu par id.
- Je n'ai PAS lancé le harnais (lecture seule, pas de node_modules dans la copie) ; j'ai seulement exécuté des imports ponctuels pour compter le catalogue.

### 6. Écarts et risques

1. **Doc contre code, répétition CG-10** : le texte de `REGLES_CHOIX` (choixGabarit.ts:77) dit « quatre fois au plus par 48 pages » ; le code lit `REGLAGES_POSE.MAX_FOIS` = 6 (reglagesCompositeur.ts, « M-06 prime sur DA-7 ») dans `repetition` (pose.ts:1323) ; la raison affichée dit « 15 % des planches » alors que `PART_MAX` est 0,25. Trois chiffres pour une règle.
2. **Commentaire périmé** : reglagesCompositeur.ts (bloc `REGLES_GEOMETRIE`) dit « éteint partout (seul le banc le joue) » alors que `geometrie: true` est dans l'éditeur depuis le 04/12 (REGLAGES_MOTEUR_A_Z, types.ts:502-508).
3. **Le pli, trois définitions** : ±5 mm pour le cadre qui traverse (pose.ts:492), ±5 mm HYPOTHÈSE pour la note du gabarit (`pli_mm`), ±15 mm HYPOTHÈSE pour visages et corps. Aucune n'est confirmée par l'imprimeur (le commentaire de `pli_mm` le dit). Le recentrage et les marges (20 mm intérieure) en dépendent.
4. **Constantes dupliquées** : 210 × 297, marges 15 et zones utiles recopiées dans pose.ts, place.ts, geometrie.ts, controle.ts, coupesSures.ts au lieu d'importer `geometrie.ts` (`PAGE_L`, `MARGES`) ; `PAGE_PRESQUE_VIDE` existe en deux copies (controle.ts:20, pose.ts:26) ; `place.ts` recode `zoneUtile` (70) déjà présent dans `geometrie.ts:42`. Changer le format ou les marges demande de toucher une dizaine d'endroits.
5. **Seuils CG-28 et recadrage hors `reglagesCompositeur.ts`** : `recadrageV2.ts` porte ~20 constantes de décision (recadrageV2.ts:25-259), annotées « à faire valider » ; la règle du CLAUDE.md (seuils dans `reglagesCompositeur.ts`) n'y est pas tenue. Le harnais les importe pourtant (verif-mep-choix-gabarit.ts:31).
6. **Gros fichier et couplage** : pose.ts mélange géométrie, textes, couleur et couvertures (voir section 1) ; `candidatsDe` énumère des centaines de candidats et `construire` est rappelé jusqu'à 96 fois par partie : coût en temps (d'où `MemoPose` 394, le worker, `trouEnveloppe` mémoïsé 296-300 plafonné à 100000). Aucune mesure de temps relevée ici.
7. **Passes de retouche coûteuses** : CG-27, CG-35, CG-36, CG-115 reposent le magazine entier par essai (`REPRISE_ESSAIS_MAX` 3, `RETOUR_ESSAIS_MAX` 6, `FORME_ESSAIS_MAX`) : jusqu'à ~12 poses complètes en plus, et CG-120 en rejoue une seconde composition entière. Non chiffré.
8. **Repli « page vide »** : si aucun gabarit ne convient (`poserPartie` rend `vides`), la planche garde `disposition: null` ; seul le contrôle le signale (M-07 « page vide »). Pas d'essai de dernier gabarit libre à cet endroit (le « forme libre » de `candidatsDe` ne couvre que `partie.force`). CG-01 est « jamais » : cas réel rare mais possible (> 12 photos, déjà tronquées à `max` avec un écart).
9. **Règles du banc éteintes dans l'éditeur** : CG-17, CG-18, CG-19 et `lieuGpsEtVue` (CG-140 à CG-143). Elles ont du code et des tests (verif-mep-choix-gabarit) mais ne tournent qu'au banc ; ne pas les compter comme « en production ».
10. **Contrôle pas testé directement** : une régression de seuil dans `controle.ts` ne se voit que si un jeu composé en sort une faute ; pas de test unitaire par faute. Le contrôle compte aussi des fautes dures que la pose ne peut pas toujours éviter (le harnais exige zéro faute dure sur ses jeux seulement, verif-mep-compositeur.ts:114).
11. **Non vérifié** : le nombre de gabarits `mep_gabarits` en base ; le contenu exact de `placerTexte` et `construire` (1460-1829) au-delà des appels ; les durées d'exécution ; l'état d'exécution réel des harnais.

---

## F. Layout · habillage (moteur « Habillage »)

Inventaire en lecture seule. Dépôt lu : `origin/main` (294d4a7a). Chemins relatifs à `src/lib/mise-en-page/` sauf mention. Comptes obtenus en important les modules avec tsx (scratchpad `cnt4b*.ts`, `cmp4b.ts`), pas à la main.

### 0. Ce qui est allumé dans l'éditeur aujourd'hui

`REGLAGES_EDITEUR = REGLAGES_PROJET` (compositeur/types.ts:533), chaîne `REGLAGES_MOTEUR_REFAIT` (:510) puis `REGLAGES_COUVERTURES_VARIEES`, `REGLAGES_TITRE_HORS_DU_DETAIL`, `REGLAGES_TITRE_SE_DEPLACE`, `REGLAGES_PROJET`. Dump réel de la constante : `niveauGraphique: 2` et ces clés à `true` : couvertures, couverturesV3, couverturesLisibles, couverturesVariees, policeTitreTient, uneFamilleEnsemble, unePoliceDeChapitre, titreHorsDuDetail, titreSeDeplace, titresVrais, titresJustes, budgetCouleur, couleurUnique, typoProfil, textesLisibles, uneInfoUneFois, formeAvantFond, agrandirAvantFond, coupesSures, notesJustes, gestesForts, pasDePageVide, couverturesDabord, couvertureRetenueSeule, dossierClient, projet, plus `accords = { table, pleinEcran, nuancier: "auto", retour }` et `gout = ["CG-16","CG-20","CG-21"]`.

ÉTEINTS dans l'éditeur (au banc seulement) : `lieuGpsEtVue` (CG-140 à CG-142 ; `REGLAGES_LIEU_GPS_VUE`, types.ts:536, joué par `scripts/magazine-a-z.ts --lieu-gps-vue`), `accords.fondClair` (types.ts:480, absent d'`ACCORDS_TOUS`), `accords.type` (absent : déduit par `typeDuMagazine`).

Attention : les en-têtes de `compositeur/typo.ts:3`, `compositeur/budgetCouleur.ts:2` et `compositeur/couvertures.ts:2` disent encore « allumé NULLE PART » alors que `types.ts` les allume (voir §6).

### 1. Fichiers

| Chemin | Lignes | Rôle |
|---|---|---|
| compositeur/couvertures.ts | 893 | Mot-titre, 3 humeurs de couverture, habillage couleur, forme v3, lisibilité, dispositions variées (CG-42 à CG-145) |
| couverture.ts | 785 | Catalogue des gabarits de couverture CV-01 à CV-36, mesure du mot-titre, place du titre, table modèle client → gabarit |
| compositeur/accords.ts | 339 | Accords photos ↔ gabarits (C25) : TABLE_ACCORDS A-01..A-17, EMPLACEMENTS E-01..E-20, type de magazine, pleine page obligatoire (peu d'habillage : c'est du choix de gabarit) |
| accords.ts | 558 | Les 157 accords de couleur en données (`LIGNES`), notation E-01..E-10, rôles et inversion, `proposerAccords` (1re implémentation) |
| accordsCatalogue.ts | 169 | MÊME catalogue, généré (`CATALOGUE_ACCORDS`, 157 entrées) |
| accordsCouleurs.ts | 271 | Port de `derive.py` : signature du lot, note, instance, `proposerAccords` (2e implémentation, celle du compositeur) |
| nuancier.ts | 367 | Mesures de couleur (Lab, LCh, ΔE00, contraste), `proposerNuancier` (R-C-01 à R-C-10, repli sans accord) |
| compositeur/budgetCouleur.ts | 304 | Budget de couleur : F-OUV/F-SOM/F-RESP/F-VIDE et B-*, fond tiré de l'accord, fond contre ciel, reteinte des textes |
| couleursLibres.ts | 237 | Couleur libre = rôle ou hexa ; fond par côté, bande, pièces de fond |
| combos.ts | 267 | 4 combos (dominante, complémentaire, douce, contraste) : proposition d'écran |
| fondsRegles.ts | 318 | Avis de motif (CG-160 à CG-164), couleur coupée (CG-165, CG-166), réserve sous texte (CG-167) |
| motifsFond.ts | 161 | 13 motifs MF-01..MF-13 faits de rectangles et formes |
| formes.ts | 138 | Chemins de Bézier (ovale, demi-disque, losange, vague), découpe par rectangle |
| style.ts | 531 | Catalogue de 31 polices, 18 paires, rôles de couleur, mesure de chasse, titre ajusté, géant |
| styles.ts | 411 | 33 doubles style ST-01..ST-33 (fonds travaillés) |
| compositeur/typo.ts | 120 | CG-58 paire par profil et niveau, CG-59 corps minimal 9 pt |
| chassesPolices.ts | 45 | GÉNÉRÉ : chasses de 35 facettes (id-graisse), `PLAGES` de caractères |
| francais.ts | 123 | Typographie française automatique (espaces fines, guillemets, majuscules accentuées en liste fermée) |
| compositeur/titres.ts | 318 | Partie texte posé : nom au pli (CG-52), titre contrôlé sur la photo dessous (CG-91), lieu retenu par GPS et vue (CG-140 à CG-142) |
| compositeur/lisibilite.ts | 413 | CG-109 à CG-111 (zone calme, contraste, débordement, corps de titre de chapitre), CG-113/114 (information une fois) |
| dispositionsTexte.ts | 173 | 23 dispositions de texte DT-01..DT-23 en données, `dispositionsPour` |
| formeTexte.ts | 314 | Forme du texte (échelles, approche, casse, biais), bornes, alertes « Trop petit » / « Hors page » |
| editeur/lieuxTextes.ts | 136 | Lieu par défaut des titres et légendes non écrits, corps du géant, lieu de couverture |
| editeur/habillage.ts | 672 | Gestes : bord, rayon, ombre, flou, quart de tour, doublon, contour, `formerTexte`, `detourer`, `texteDerriereSujet` |
| editeur/couleurs.ts | 435 | Gestes : fond, bande, motif, coupe, couleur de texte, `propositionsApres` (3 propositions au plus) |
| editeur/stylage.ts | 28 | Geste `avecStyle` (poser/retirer la feuille de style) |
| detourage.ts | 435 | Masque PNG gris 8 bits, zones, pinceau, bord doux (pur) ; le calcul du masque est dans le navigateur |
| compositeur/index.ts (extraits) | 1074 | `accordsDeCouleur` :127, `styleDe` :154, `apresLaPose` :913, appelée :819 |

Catalogues fermés (comptés par import) :
- Accords de couleur : **157** (`CATALOGUE_ACCORDS`, accordsCatalogue.ts:11 ; `VARIANTES`, accords.ts:236 : aussi 157, hex identiques, 0 écart). Par niveau : sobre 38, éditorial 76, affirmé 43. Familles F01.. (accords.ts:40).
- Paires de polices : **18** (style.ts:162) : T-01, T-02, T-03, T-05, T-06, T-07, T-08, T-09, T-10, T-11, T-12, T-13, T-14, T-15, T-16, T-17, TW-1, TW-2. Polices : 31 familles (style.ts:55) ; chasses : 35 facettes (chassesPolices.ts).
- Gabarits de couverture CV-xx : **36** = 11 (couverture.ts:103) + 5 (:222, CV-12..16) + 5 (:266, CV-17..21) + 7 (:307, CV-22..28) + 8 (:359, CV-29..36 dérivés par `dosPlein`). Plus des ids dérivés sans table : `CV-nn~<hex>` (teinte du filet) et `CV-nn@<calage><cap>[w<largeur>]` (place du titre, CG-145) via `gabaritCouverture` (couverture.ts:405).
- Doubles style : **33** (ST-01..ST-33, styles.ts:186). Motifs : **13** (MF-01..MF-13, motifsFond.ts:40). Dispositions de texte : **23** (DT-01..DT-23, dispositionsTexte.ts:52).
- Table d'accords photos : 17 lignes A-01..A-17 (compositeur/accords.ts:130), 20 emplacements E-01..E-20 (:~190). Paire par profil : 6 profils × 3 niveaux (compositeur/typo.ts:36).

### 2. Entrées / sorties (types réels)

- Entrée du moteur : `EntreeCompo` (compositeur/types.ts:223), avec `v2?: ReglagesV2` (:249, def. :284), `photos: PhotoCompo[]` (:111, `palette`, `chaleur`, `visages`, `zone`, `ia`), `luminances`, `style?: StyleMagazine | null`, `modeleCouverture`. Sortie : `IssueCompo` (:660) → `ResultatCompo` (:590).
- Habillage après pose : `apresLaPose(e, pose, style, trame, journal): { phrasesCouverture: Map<Couverture,string[]>; titresChanges?: ChangeDeTitre[] }` (compositeur/index.ts:913). Il MUTE `pose.magazine` (planches, couverture, couvertures proposées) et écrit le journal `Decision[]` (une entrée par phrase, avec ses `regles`).
- Style : `StyleMagazine = { paire: string; couleurs: Couleurs }` (style.ts:204). `styleDe(e, paire, accord)` (index.ts:154) : style imposé s'il existe (`e.style !== undefined`), sinon nuancier de l'accord retenu, sinon `proposerNuancier`.
- Couleurs : `CouleursNuancier = Record<RoleCouleur,string>` (nuancier.ts:186), rôles `papier, encre, aplatClair, aplatSourd, accent, nuit` (:184). `CouleurLibre = RoleCouleur | "#rrggbb"` (couleursLibres.ts:29). Fond : `FondPlanche` (:72), `BandeFond` (:91), `PieceFond` (:185). Coupe : `CoupeFond` (fondsRegles.ts:166). Motif : `MotifPose` (motifsFond.ts:26).
- Accords : `Accord` (accordsCatalogue.ts:9), `CandidatAccord` (accordsCouleurs.ts:230), `RolesAccord` (:211), `Instance` (:212), `SignatureLot` (:75). `accordsDeCouleur(e, gout?)` → `{ candidats, retenu, raison? } | null` (index.ts:127). Variante 1 : `AccordPropose`, `RolesAccord` (accords.ts:485, :444).
- Couvertures : `Couverture = { templateId; photos: Affectation[]; textes: TexteCadre[]; pages?; dosMm? }` (couverture.ts:63), `GabaritCouverture` (:43), `MotTitre` (couvertures.ts:46), `HumeurCouverture` (:101), `ContexteCouvertures` (:111), `FamilleCouverture` (:657), `troisCouvertures(c): { props: (CouvertureTrame & {humeur})[]; phrases }` (:156).
- Budget : `CodeFond`, `CodeBlanc`, `DecisionCouleur` (budgetCouleur.ts:37 à 39), `budgetDeCouleur(m, trame, photos, niveau, accord, lesDeuxCotes, jamaisDerrierePetites)` (:192) → `{ planches, decisions, bilan }`.
- Texte : `TexteCadre` (magazine.ts:61), `FormeDuTexte` (formeTexte.ts:43), `PoliceTexte = { id; graisse }` (:62), `DispositionTexte` (dispositionsTexte.ts:28), `ContexteTexte` (:94), `Detourage = { masque: string; bord?: "doux" }` (detourage.ts:24), `LieuRetenu = { nom; raison; regles; gps }` (titres.ts:223), `PhotoLieuVu` (:219).
- Lisibilité : `textesLisibles(m, photoDe, chapitres): { planches; phrases }` (compositeur/lisibilite.ts:280), `jugerSurPhoto` (:154), `PhotoLisible` (:150).

### 3. Règles implémentées

IDs cités dans le code (grep). Interrupteur = clé de `ReglagesV2`. « Éditeur » = allumé dans `REGLAGES_EDITEUR` (voir §0).

| ID | fichier#fonction | Déclencheur (seuil nommé) | Action | Repli |
|---|---|---|---|---|
| CG-42 | couvertures.ts#motTitreDuClient :53 | `couvertures` (éditeur) | Mot-titre = titre client sans mots génériques (`GENERIQUES`) ni année ; année à part | Sinon lieu (région avant pays), sinon nom du projet, sinon mot vide (« aucun mot-titre ») |
| CG-43, CG-44 | couvertures.ts#troisCouvertures :156 | `couvertures` ; groupe, `pleinDef` | 3 humeurs (personnes + grille de 4 au dos, paysage en lumière + tirage, personne + coucher) ; une humeur sans photo est sautée | Humeur sautée + phrase ; moins de 3 propositions possible |
| CG-45 | couvertures.ts#bandeDuTitre :87, #habillerCouverture :308 | `COUV_CHALEUR_CALME_MAX` 3,5 ; `COUV_CONTRASTE_TITRE` 3 | Titre dans la bande la plus calme (haut ou pied) ; teinte de la photo si contraste ≥ 3:1 | Sans carte de chaleur : haut ; contraste insuffisant : blanc ; luminance inconnue : blanc non mesuré ; sur papier sans teinte lisible : encre |
| CG-46 | couvertures.ts#habillerCouverture | `COUV_TITRE_L_SOMBRE` 32, `COUV_TEINTE_C_MIN` 12, `COUV_FILET_FIN_L` 84 | Teinte du titre, filet du tirage = même teinte ; filet fin de grille = teinte claire | Photos grises : filet papier. Ne touche que CV-12..CV-21 |
| CG-47 | couvertures.ts#horsDuCorps :258 | `couvertures` | Photos de couverture (et même motif le même jour) hors du corps | `couvertureRetenueSeule` : seule la retenue sort du corps (CG-107) |
| CG-48 | index.ts#apresLaPose | `couvertures` | Une phrase « pourquoi » par décision de couverture | aucun repli codé |
| CG-60 à CG-63 | couvertures.ts#couvertureV3 :392, #encreProfonde :365, #lumiereDesPhotos :372 | `couverturesV3` + `couvertures` (éditeur) | Mot-titre en Gravitas One centré, année Lora au rapport `COUV_RAPPORT_TITRE_ANNEE` 2,7, encre `COUV_ENCRE_L` 24 / `COUV_ENCRE_C_MAX` 26, paysage éclairé (`COUV_ECLAIRE_BAS_MIN` 0,38) en pleine page, contre-jour (`COUV_CONTRE_JOUR_ECART` 0,02) en tirage | Forme v2 si le réglage est absent |
| CG-112 | couvertures.ts#couvertureLisible :499 | `couverturesLisibles` + v3 ; `COUV_TITRE_CORPS_MIN` 36, `COUV_TITRE_LIGNES_MAX` 3, `LISIBLE_CONTRASTE_GRAND` 3, `REGLAGES_POSE.COUV_ECART_MAX` 0,18, `COUPE_TEXTE_CHALEUR_MAX` 4 | Titre sur 2-3 lignes dans le cadre large (CV-22..28) ; sur photo seulement en zone calme et contrasté | Dans l'ordre : autre bande, papier (recadrages remis au neutre) ; sinon couverture inchangée + phrase « à reprendre par l'atelier » |
| CG-125 | couvertures.ts#couvertureVariee :866, #couvertureEnGabarit :715 | `couverturesVariees` (+ v3 + lisibles) ; `COUV_DERRIERE_CACHE_MAX` 0,4 | Jamais deux propositions dans la même disposition (8 familles) ; essais `ESSAIS_DISPOSITION` (CV-29/30, 33/34/31/32, 03/09, 35/36, 10) | Papier avec tirage d'abord ; si rien ne se lit : la couverture garde sa forme + phrase |
| CG-126 | couvertures.ts#policeDuMotTitre :630 | `policeTitreTient` ; corps ≥ `COUV_TITRE_CORPS_MIN` sur ≤ 2 lignes dans CV-22 | Capitale qui tient : Gravitas, sinon celle de la paire, sinon Archivo 900, Inter Tight 800, Anton | Aucune ne tient : Gravitas, CG-112 passe sur 3 lignes |
| CG-127, CG-128 | couvertures.ts#troisCouvertures, #groupeDuVoyage :135 | `uneFamilleEnsemble`, groupe > 2 | Jamais une personne seule pour un groupe ; 3e humeur « groupe et coucher » | Humeur sautée + phrase |
| CG-118 | couvertures.ts#troisCouvertures | `notesJustes` (`sansBras`) | Couverture active sans bras au premier plan si une autre proposition n'en montre pas | Ordre d'avant |
| CG-130, CG-131 | couvertures.ts#partPhotoDuDos :692, #couvertureLisible | `COUV_DOS_PHOTO_MIN` 0,25 ; `couverturesVariees` | 4e avec ≥ 25 % de photo ; titre ni sur un visage ni sur une boîte « à garder » | Forme à dos plein (CV-29..36) ; sinon raison dite |
| CG-144 | couvertures.ts#detailSousLeTitre :447 | `titreHorsDuDetail` ; `COUV_DETAIL_MIN` 3, `COUV_DETAIL_ECART` 2, `COUV_DETAIL_PART` 0,25 | Titre ne couvre aucune case qui se détache de la carte de chaleur | Autre place, autre bande, papier |
| CG-145 | couvertures.ts#placesAEssayer :467, couverture.ts#couvertureAvecPlace :439 | `titreSeDeplace` ; `COUV_PLACE_PAS` 8, `_PAS_MAX` 4, `_RETRAIT` 17, `_LARGEUR_MIN` 72 | Le titre cherche sa place sur la même photo (calage g/c/d, hauteur) avant de changer de bande | Autre bande, papier ; jamais corps < 36 pt |
| C22 (fiche) | couverture.ts#gabaritDuModele :756 | `modeleCouverture` du client | Gabarit en tête de la 1re proposition (table `GABARIT_DU_MODELE`, 9 modèles) | Modèle inconnu : ordre du banc `GABARITS_DU_BANC` = CV-01, CV-03, CV-04. Table « à confirmer par Mathias » |
| CG-25 | index.ts#accordsDeCouleur :127 | `niveauGraphique` + `accords.nuancier` (éditeur : "auto") | Candidats du catalogue (accordsCouleurs.ts#proposerAccords) ; le retenu fixe le nuancier (`nuancierDeLAccord`) | Aucun accord : `proposerNuancier` (R-C) ; sans photo à couleur : `COULEURS_ORIGINE` |
| CG-73 | index.ts#accordsDeCouleur, `NIVEAUX_PAR_AMBIANCE` | `couleurUnique` (éditeur) | Goût de la fiche = niveaux permis (sobre : sobre ; équilibre : sobre+éditorial ; stylisé : éditorial+affirmé), meilleure note parmi eux ; seules les photos gardées votent | Aucun candidat permis : le premier ; sans photos gardées : toutes les photos à palette |
| E-01..E-10 | accords.ts / accordsCouleurs.ts | Dans `REGLAGES_ACCORDS` (accords.ts:247) : `RAPPEL_DH` 15, `CALAGE_MAX` 12, `FAUX_AMI_*`, `HEURT_*`, `OPPOSEE_DH` 140, `SOMBRE_L` 35, `TEXTE_INVERSE` 7 | Note d'un accord vs signature du lot (rappel, opposée, faux ami, heurt, lumière, peau) ; E-06/E-07 : jamais proposé ; E-08 inversion des rôles ; E-10 lot de nuit → profond ≤ 22 | Calage ≤ 12° ; contrastes réparés par `reglerClarte` (accordsCouleurs.ts:54) ; `inversionTient` faux : à lire dans `Instance` |
| CG-53 | budgetCouleur.ts#budgetDeCouleur :192 | `budgetCouleur` + `niveauGraphique` ; `BLANC_NIVEAU_1/2/3` 0,9 / 0,8 / 0,7 | Part de pages blanches visée selon le niveau ; budget = floor((1−blanc)×pages) | `B-BUDGET` : page reste blanche |
| CG-54 | idem | `RESPIRATION_PHOTOS_MAX` 2, `CHARGEE_PHOTOS_MIN` 4 | Couleur seulement : ouverture (F-OUV), sommet (F-SOM), respiration (F-RESP) | `B-PLEINE` (photo ≥ 90 % de la page), `B-DENSE` |
| CG-55 | idem | `SIMPLES_APRES_FORTE` 2 (1 au niveau 3) | Après double forte, doubles simples blanches ; jamais deux fonds de suite | `B-FORTE`, `B-VOISIN` (le sommet passe toujours) |
| CG-56 | budgetCouleur.ts#fondDeLaDouble :77 | `FOND_CLAIR_L_MAX` 96, `BONUS_BLEU_BEIGE` 0,15 | Fond = clair du meilleur accord pour les photos de LA double (hors faux ami, hors heurt) | Aucun accord : pas de fond |
| CG-57, M-07 | idem | `PAGE_VIDE_OCCUPEE_MAX` 0,4 | Page presque vide : fond TOUJOURS (F-VIDE), hors budget | Fond posé par la pose gardé tel quel |
| CG-74, CG-75, CG-77 | budgetCouleur.ts#roleDeFond :120, #fondContreCiel :100, #reteinterTextes :138 | `couleurUnique` ; `PROFOND_UNE_SUR` 10, `FOND_CIEL_H_MIN/MAX` 185/295, `FOND_CIEL_C_MIN` 8, `FOND_CIEL_RANGS` 2 | Fonds = RÔLES de l'accord retenu ; clair écarté s'il touche un ciel ou ne se voit pas ; texte reteinté lisible (4,5:1 ; 3:1 titre) sur son fond définitif | Lieu de couleur : `B-CLAIR` (page blanche) ; page vide : le profond quand même (M-07 prime) ; sans style : rien |
| CG-58 | typo.ts#paireDuMagazine :45 | `typoProfil` (éditeur) | Paire selon profil et niveau (`PAIRE_PAR_PROFIL`) | Paire inconnue ou réglage absent : `PAIRE_DU_PROFIL` = T-13 pour tous les profils (compositeur/fiche.ts:197) |
| CG-59 | typo.ts#releverPetitsTextes :75 | `CORPS_INFO_MIN` 9 pt | Relève la taille de tout texte écrit sous 9 pt (jamais son cadre) | Sans style ou paire inconnue : rien ; texte vide jamais touché ; mot-titre exclu |
| CG-52, OUV-N01 | titres.ts#nomsAuPli :110 | `titresVrais` | Double pleine, lieu de 2 mots, ciel calme des 2 côtés : nom coupé par le pli (SG-12, `GABARIT_NOM_AU_PLI`) | Condition non tenue : titre normal |
| CG-49 à CG-51 | titres.ts#nomDeLieuPropre :55, #titreDOuverture :73 | `titresVrais` | Titre = lieu nommé montré ; élément annoncé (cascade, église...) seulement si la photo le montre ; jamais d'ambiance (M-39) | Ville de la photo d'ouverture, sinon rien ; saisi client prime |
| CG-88 à CG-93, TI-01..TI-07 | titres.ts#titreDeLieux :141, #titresSurLaPhoto :173 | `titresJustes` ; `TITRE_PART_LIEU` 0,67, `TITRE_MOTS_MAX` 2, `TITRE_CHOIX_MAX` 4 | Titre relu sur la photo VRAIMENT dessous ; jamais deux fois le même (CG-90) ; plusieurs lieux : date seule | Titre remplacé par la ville de la photo (si nouvelle et non nature), sinon son jour, sinon titre retiré |
| CG-140 à CG-142 | titres.ts#lieuRetenu :314, #lieuAvecGps :274, #lieuSansGps :302 | `lieuGpsEtVue` (BANC SEULEMENT) ; `RAYON_PRECIS_M`, `LIEU_VU_CONFIANCE_MIN` 0,6, `_SANS_GPS` 0,85, `LIEUX_PROCHES_MAX` 5 | Nom de lieu retenu seulement si 2 preuves s'accordent (GPS + vue) ; sans GPS, vue sans ambiguïté | Aucun nom (« un mot lu seul ne suffit jamais »), la date décide (TI-07). Réglage absent : `p.ia.lieuLu` tel quel |
| CG-106, R-C5 | coupesSures.ts#textesSurLeSujet :81 (appelé index.ts) | `coupesSures` ; `COUPE_TEXTE_SECONDAIRE` 0,05, `COUPE_TEXTE_CHALEUR_MAX` 4 | Texte écrit sur photo relu sur ce qui est vraiment dessous | Papier (page d'en face sans photo, sinon place libre la plus proche), sinon le texte est vidé (D2) |
| CG-109 | lisibilite.ts#textesLisibles :280, #jugerSurPhoto :154 | `textesLisibles` ; `LISIBLE_CALME_ECART` 0,12, `LISIBLE_CONTRASTE_TEXTE` 4,5, `_GRAND` 3 dès `LISIBLE_GRAND_PT` 18, `LISIBLE_PIRE_SIGMA` 1 | Zone calme (écart-type luminance) ET contraste mesuré sur les pixels sous les lettres (CG-117 : marge `LISIBLE_ENCRE_MARGE_MM` 2) | Autre couleur (papier, encre, nuit) ; sinon place calme d'une photo de la planche (pas `LISIBLE_PAS_MM` 2,5) ; sinon papier (R-C5) ; sans mesure de luminance : « non mesuré », jamais un refus |
| CG-110 | idem | débordement | Le cadre grandit dans la zone utile (largeur puis hauteur) | Il ne tient pas : texte envoyé au papier comme CG-109 |
| CG-111 | idem | `TITRE_CHAPITRE_CORPS_MIN` 40 | Titre d'ouverture imprimé ≥ 40 pt, cadre agrandi | Aucun cadre ne le tient : laissé tel quel + phrase |
| CG-113, CG-114 | lisibilite.ts#sansRedite :91, #memeInformation :67, #estUneDate :57 | `uneInfoUneFois` | Deux textes de même information sur une double : le titre reste, l'autre est vidé ; une page qui ne porte qu'une date n'est pas une page de texte | aucun repli codé |
| CG-129 | index.ts#apresLaPose (unePoliceDeChapitre) | `unePoliceDeChapitre` | Même police et graisse pour tous les titres d'ouverture | Avec gestes forts + v3 : capitale display du mot-titre |
| CG-68, CG-69 | index.ts#apresLaPose (policeDesGestes) | `gestesForts` + `couverturesV3` | Géants des gestes forts dans la capitale du mot-titre | aucun repli codé |
| CB-N01..N10 | budgetCouleur.ts | idem CG-53 à CG-57 | codes de fiche du coloriste ; codes de raison F-OUV, F-SOM, F-RESP, F-VIDE, B-DEFAUT, B-FORTE, B-VOISIN, B-BUDGET, B-PLEINE, B-DENSE, B-CLAIR | Phrase de raison pour chaque page |
| R-C-01..R-C-10, R-C-23/25/27/30 | nuancier.ts#proposerNuancier :288 | aucune clé : repli de `styleDe` quand aucun accord retenu | Aplats d'une couleur réelle de photo (jamais plus saturée), papier crème si lot chaud (ΔE00 ≥ 7), accent ≥ 3:1 | `COULEURS_ORIGINE` (terracotta d'origine, nuancier.ts:194) si aucune couleur franche ; accent gris 42/0/60 |
| CG-160 à CG-164 | fondsRegles.ts#avisMotif :135 | ÉDITEUR seulement (proposition d'écran, jamais appelée par le compositeur) ; `PART_PHOTO_MAX_MOTIF` 0,6, `MOTIF_UNE_PLANCHE_SUR` 4, `CHROMA_SOBRE` 30 | Avis : où, quel motif (fin sous texte ou accord sobre, sinon fort), ou refus | « avis », un motif glissé à la main se pose toujours |
| CG-165 à CG-167 | fondsRegles.ts#coupesPossibles :251, #rectCoupe :192, #reservesDuTexte :291 | `BANDE_MIN_MM` 25, `ECART_TEXTE_MM` 4, `ALIGNE_MM` 1, `RESERVE_MM` 3 | Couleur coupée sur une ligne de photo ; réserve unie sous un texte sur motif | Coupe que le gabarit ne permet plus : non dessinée |
| ST-01..ST-33 | styles.ts#TEMPLATES_STYLES :186 | JAMAIS posés par le compositeur : `horsCompositeur` (compositeur/pose.ts:67, filtre :469 et :2427) ; au tiroir de l'éditeur, `MALUS_STYLE` 2 (editeur/outils.ts:40, operations.ts:97) | Fonds travaillés faits de rectangles, formes et rôles du nuancier | n/a |
| DT-01..DT-23 | dispositionsTexte.ts#dispositionsPour :148 | ÉDITEUR seulement (FormeTexteBarre.tsx:54) ; `REGLAGES_DISPOSITIONS` (COURT 20, MOYEN 90, LISTE_MAX 16) | Dispositions proposées selon usage, longueur, fond, page, niveau ; exclut celles qui sortent de la page | Liste vide possible |
| D28, D29 (contrats) | formeTexte.ts:288-290, detourage.ts, editeur/habillage.ts | `ECHELLE_TEXTE_IDML`, `INTERLIGNE_TEXTE_IDML`, `CONTOUR_TEXTE_IDML`, `DETOURAGE_IDML` à `false` (voir CLAUDE.md) | N'exporte vers l'IDML que ce qu'Affinity relit fidèlement ; aucune reconnaissance de visage | L'export dit ce qu'il n'a pas porté |
| H1, H2, D1..D3 | editeur/habillage.ts#habillerPhotos :162, #doublerPhoto :301, #texteDerriereSujet :623 | gestes de l'éditeur | Bord, rayon, flou, doublon voulu ; texte derrière le sujet = fond entier + texte + sujet détouré (même groupe) | Refus : couverture, aucun cadre détouré sous le texte, trop de cadres (`issue(m, "rien")` ou `"pleine"`) |
| R147, R180, R181 | editeur/lieuxTextes.ts#lieuxParDefaut :35, #avecLieuxParDefaut :128 | à l'AFFICHAGE et à l'EXPORT, pas dans le compositeur | Titre = lieu le plus présent de la page ; légende k = lieu de la photo k s'il diffère du titre | Texte non écrit sans lieu : VIDÉ à l'export (le mot-repère « Titre » ne s'imprime jamais) |

Compte par préfixe (règles distinctes citées dans les 26 fichiers) : CG ≈ 62 ids (CG-42 à 145, 160 à 167 inclus), E 20 + 10 (deux séries homonymes, voir §6), A 17, ST 33, DT 23, CB-N 7, R-C 12, TI 5, F/B 11 codes de raison, MF 13 (motifs, sans règle).

### 4. Valeurs en dur (hors REGLAGES_* et reglagesCompositeur.ts)

| fichier:ligne | valeur | décide |
|---|---|---|
| compositeur/couvertures.ts:88 | rangs 0 à 5 et 11 à 16 de la carte 16 × 16 | « haut » = 5 rangs, « pied » = 5 rangs pour le titre de couverture |
| compositeur/couvertures.ts:90-91 | 10, 3 ; 0,32 ; 0,68 | Pénalité de bande touchée : visage 10, zone importante 3 ; bandes de 32 % et 68 % |
| couverture.ts:80 | `PART_MOT_TITRE_MIN` 0,6 | Part minimale du cadre que prend le mot-titre |
| couverture.ts:82 | `PART_SUJET_SOUS_TITRE` 0,15 | Part du sujet tolérée sous le titre |
| couverture.ts:426 | `ZONE_SURE_TITRE` 15 mm | Zone sûre du titre (massicot) |
| couverture.ts:435 | 40 mm, 4, 16,5, 10 | Largeur minimale d'un cadre de titre déplacé, marge au-dessus, hauteur de l'année |
| couverture.ts:550 | `INTERLIGNE_COUVERTURE` 1,2 | Interligne relu par Affinity (D28) |
| couverture.ts:502 | `CHASSE_INCONNUE` 1000 | Glyphe inconnu compté 1 em (Arial Bold de repli) |
| style.ts:111 | `REFERENCE_CORPS` 16 / 10 / 7 pt | Corps de référence titre, texte, légende (base de `corpsDe`, CG-59) |
| style.ts:345 | `AVANCE_FINE_EM` 0,2 | Largeur de l'espace fine |
| style.ts:371 | 1000 (1 em) | Chasse d'un caractère manquant à la police : compté large |
| style.ts:504 | `CORPS_MAX` 720, `PREMIERE_BASE` 0,92, `INTERLIGNE` 1,15 | Corps maximal d'un cadre géant (dans `REGLAGES_GEANT`, nommé mais hors fichiers de réglages listés) |
| compositeur/lisibilite.ts:168 | `RETRAIT_MM` 0,63 | Retrait interne d'un cadre de texte |
| compositeur/lisibilite.ts:229, :231 | 20 mm, pas 5 mm, +1,5 mm | Largeur de départ, pas d'élargissement et marge de hauteur de `cadreQuiTient` |
| compositeur/lisibilite.ts:295 | 0,25 pt | Tolérance sous les 40 pt d'un titre de chapitre |
| compositeur/lisibilite.ts:353, :357, :358 | −3, +2, +3 mm | Marges de la recherche d'une place calme (bord de photo, autre photo, autre texte) |
| compositeur/lisibilite.ts:359 | 0,2 | Pénalité de descente d'un titre dans la recherche de place |
| compositeur/lisibilite.ts:397 | 0,05 | Part de recouvrement d'une photo qui compte comme « sur la photo » |
| compositeur/budgetCouleur.ts:206, :216, :296 | 0,9 | Une page ≥ 90 % couverte est « pleine » (pas de fond, B-PLEINE) |
| compositeur/budgetCouleur.ts:40 | 210, 297 | Page A4 en dur (`PAGE_L`, `PAGE_H` redéfinis localement) |
| accords.ts:368, 372, 391, 400, 410, 413, 419 | `C < 10`, 0,8 / 0,7 (accent), 25° et 14° (gaussiennes), 1,6 (plafond du rappel), 0,35 et 0,3 (parts), 1,5 (familles F12, F09 de nuit) | Poids internes de la note d'un accord, hors `REGLAGES_ACCORDS` |
| nuancier.ts:304 | L 94, 93, 92, 91 ; C 9 ; h 80 | Candidats du papier crème (R-C-30) |
| nuancier.ts:322, :325 | L 35 à 72 ; essais ±4..24 ; 30 à 82 | Plage de clarté de l'aplat sourd et ses essais |
| nuancier.ts:277-280 | 0,55 ; 0,45 ; 0,8 | Seuils des noms d'accord « Eau », « Heure dorée », « Monochrome » (texte affiché) |
| nuancier.ts:173-178 | 60 / 45 / 45 / 38 | `chromaImprimable` : proxy FOGRA39 par plage de teinte (R-C-08, non mesuré) |
| nuancier.ts:353-358 | 50, 3, 20, 30, 42 | Accent : L ≤ 50, pas −3, plancher 20, C ≤ 30 sans candidat, gris de repli L 42 |
| motifsFond.ts:42 à 50 | pois 10 mm / pas 30, rayures 15 / 30, marinière 9 / 22, damier 35, quadrillage 1,2 / 30 | Géométrie de chaque motif |
| detourage.ts:34 | `COTE` 640 px | Grand côté du masque de détourage (dans `REGLAGES_DETOURAGE`, nommé hors listes) |

### 5. Tests

Pas de framework ni de CI. 38 fichiers `scripts/verif-mep-*.ts`, tous appelés par `scripts/verif-atelier.ts` (vérifié : magazine-az, accords, accords-catalogue, couleurs, fonds, motifs, palette, style, styles, forme-texte, habillage, detourage, couverture, couvertures-proposees, signatures y figurent).

| Module | Harnais qui l'importe |
|---|---|
| compositeur/couvertures.ts, budgetCouleur.ts, typo.ts, titres.ts, lisibilite.ts, coupesSures.ts | verif-mep-magazine-az (973 lignes, le seul : 257 occurrences de CG-4x à CG-1xx) |
| couverture.ts | apercu, couleurs, couverture, couvertures-proposees, derniere, forme-texte, habillage, magazine-az, recette, releve, style, types, vague-1 |
| compositeur/accords.ts | accords (TABLE_ACCORDS, coutTable, choisirPleinEcran) |
| accords.ts | accords-catalogue ; accordsCatalogue.ts et accordsCouleurs.ts : accords |
| nuancier.ts | accords-catalogue, couleurs, forme-texte, magazine-az, palette, reglages-gabarit, style, styles |
| combos.ts | accords-catalogue, couleurs, palette |
| couleursLibres.ts | couleurs, fonds, palette |
| fondsRegles.ts | fonds ; motifsFond.ts : fonds, motifs ; formes.ts : motifs, styles |
| style.ts | accords, couleurs, editeur, fonds, forme-texte, magazine-az, motifs, palette, recette, signatures, style, styles ; chassesPolices.ts et francais.ts : style |
| styles.ts | styles |
| dispositionsTexte.ts, formeTexte.ts | forme-texte |
| editeur/lieuxTextes.ts (`lieuxParDefaut`, `avecLieuxParDefaut`) | couverture, couvertures-proposees, editeur, lecture-ia, recette, signatures, style, vague-1 |
| editeur/habillage.ts, couleurs.ts, stylage.ts | Via l'index `@/lib/mise-en-page/editeur` : habillage (habillerPhotos), couleurs, palette (`propositionsApres`), editeur, fonds, motifs, signatures, reglages-gabarit ; aucun import direct du fichier |
| detourage.ts | detourage |

Modules sans test dédié :
- `texteDerriereSujet` : aucune référence par son nom dans scripts/verif-mep-*.ts ; seul `texteEtSujet` est testé (verif-mep-detourage.ts:209-251), le geste passe par l'opération `texteDerriere` de `plans.ts:444` (couverture par ce chemin, non vérifié ligne à ligne).
- `compositeur/typo.ts`, `lisibilite.ts`, `titres.ts` n'ont qu'un harnais composite (magazine-az) ; aucun fichier à eux.
- Pas de test d'équivalence entre les deux implémentations d'accords (voir §6) ; la parité avec le Python est testée par `scripts/couleurs-parite.ts` (hors verif-mep).

### 6. Écarts et risques

1. **Deux moteurs d'accords en parallèle.** `accords.ts` (VARIANTES + `proposerAccords`/`accordsNotes`) est utilisé par `combos.ts:35` (`combosDuCatalogue`) et `compositeur/budgetCouleur.ts:24` (`fondDeLaDouble`, via `accordsNotes`). `accordsCouleurs.ts` (+ `accordsCatalogue.ts`) est utilisé par `compositeur/index.ts:18` (accord retenu) et l'écran `Accords.tsx:4`. Données identiques (157, 0 écart d'hex, vérifié par script) mais notation écrite deux fois : le fond du budget (sans `couleurUnique`) et le nuancier du magazine peuvent venir d'accords classés différemment. Rien dans verif-mep ne compare leurs classements (non vérifié).
2. **IDs homonymes** : `E-01..E-10` = règles des accords de couleur (accords.ts, C26) ET `E-01..E-20` = emplacements de photo (compositeur/accords.ts:197, C25) ; `textesLisibles` = clé de `ReglagesV2` (types.ts), fonction compositeur/lisibilite.ts:280 ET fonction éditeur/couleurs.ts:358 (autre sens : couleurs de texte lisibles sur un fond). `REGLAGES_ACCORDS` existe dans deux fichiers (accords.ts:247 et compositeur/accords.ts:20).
3. **Palette reliée aux aplats seulement si `couleurUnique`.** Sans lui (banc ancien), `fondDeLaDouble` pose une teinte hexa, pas un rôle (budgetCouleur.ts:279) ; avec lui (éditeur), les fonds sont des rôles de l'accord retenu. `styleDe` : si un style est imposé (`e.style !== undefined`, index.ts:155), `accordsDeCouleur` n'est plus pris en compte pour le nuancier.
4. **Doubles style et motifs hors du compositeur automatique** : ST-01..33 filtrés par `horsCompositeur` (pose.ts:67) ; MF-01..13, `avisMotif`, `combos`, `couleursLibres`, `propositionsApres` n'ont aucun import dans `compositeur/` (grep). L'habillage de l'éditeur « manuel » n'est donc jamais produit par la proposition automatique.
5. **Règles au banc seulement** : CG-140 à CG-142 (`lieuGpsEtVue`). Le fond clair d'un accord sur page peu imprimée (`accords.fondClair`) est éteint volontairement (« il perd 10 fois sur 11 », compositeur/types.ts).
6. **Documentation périmée dans le code** : `compositeur/typo.ts:3`, `budgetCouleur.ts:2`, `couvertures.ts:2` disent « allumé NULLE PART » ; `types.ts:533` les allume dans l'éditeur (oui de Mathias du 04/12 et 05/12). Les en-têtes de CG-125..129 disent « au banc seulement » mais `REGLAGES_COUVERTURES_VARIEES` est dans la chaîne de `REGLAGES_EDITEUR`.
7. **Seuils « à confirmer par Mathias »** : quasi tous (`COUV_*`, `BLANC_NIVEAU_*`, `LISIBLE_*`, `CORPS_INFO_MIN`) sont des « réglages de départ » ; le proxy d'impression `chromaImprimable` (nuancier.ts:173) n'est pas mesuré (FOGRA39 non lu) ; `GABARIT_DU_MODELE` (couverture.ts:743) « lecture de l'atelier à confirmer » ; rien n'est « éprouvé à l'impression » (accords.ts, en-tête).
8. **Paire par profil** : sans `typoProfil`, tous les profils prennent T-13 (compositeur/fiche.ts:197) ; avec (éditeur) la table `PAIRE_PAR_PROFIL` est une « lecture de l'atelier à valider ». Le niveau lu vient de `v2.niveauGraphique`, que `projet` peut écraser (CG-173, hors périmètre).
9. **Gabarits hors catalogue** : les ids `CV-nn~hex` et `CV-nn@…` sont reconstruits à la volée (`gabaritCouverture` :405) et n'existent dans aucune table ; `familleDeCouverture` les rattache par regex (couvertures.ts:671). Un id mal formé donne `null` sans erreur.
10. **Repli de mesure** : glyphe absent d'une police compté 1 em (style.ts:371) et police inconnue → chasses d'Arial Bold (`largeurEm`, couverture.ts:509) : le corps du mot-titre peut être sous-estimé si la police réelle est plus large (le crénage n'est pas mesuré, `REMPLISSAGE` 0,96 garde la marge).
11. **IDML** : texte à échelle, interligne forcé, contour, détourage (`*_IDML` à false) ne partent pas ; la photo détourée part entière et le sujet du couple « texte derrière le sujet » ne part pas (CLAUDE.md). `texteDerriereSujet` n'a pas de test direct (voir §5).
12. **Ordre d'application** (apresLaPose, index.ts:913 à 1018) : couvertures, nom au pli (CG-52), titres sur la photo (CG-91), coupes sûres texte (CG-106), polices des gestes (CG-68), police de chapitre (CG-129), budget (CG-53 à 57), reteinte (CG-77), corps minimal (CG-59), information une fois (CG-113), textes lisibles (CG-109 à 111). Un texte reteinté par CG-77 peut être redéplacé par CG-109 ; ce dernier est la dernière passe, donc il gagne.
