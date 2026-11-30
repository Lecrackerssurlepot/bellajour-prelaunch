# C12 · Mémoire : réglages, leçons, instantanés

**Règles** : R78 à R80, R89 (`docs/reference/REGLES-TRI.md`) · **Branche** : `feat/mise-en-page-couche1-mesures` sauf mention EN PROD

## Ce qu'elle fait
Les seuils sont des réglages nommés et datés, avec une version courte. Un geste de l'atelier contraire à une proposition devient une LEÇON, écrite sans rien demander, avec les réglages en vigueur. À l'export, l'INSTANTANÉ du magazine est figé (mesures, lecture, marques, planches, jamais de pixels) pour rejouer toute règle future. Au plus trois questions après un export.

## Réglages
tous ; version = `versionReglages()`. Valeurs, dates et raisons : `src/lib/mise-en-page/editeur/reglages.ts` (la seule source).

## La trace d'une analyse (30/11)
Chaque composition aboutie laisse une TRACE en base : pourquoi chaque photo est posée, en couverture, en réserve ou écartée.
Mathias : « j'aimerais qu'il m'explique comment il a fait pour sélectionner certaines photos, comment il a fait pour en enlever d'autres ».

- **Le format** : `compositeur/trace.ts` (`TraceAnalyse`, `FORMAT_TRACE`, version 1). Module pur. `traceDe(resultat, entree, options)` la
  fabrique ; `lireTrace(inconnu)` la relit, bornée (2,5 Mo, 3 000 photos, 5 000 décisions, textes de 400 caractères), sans jamais jeter.
- **Ce qu'elle porte** : la date ; `versionRegles()`, `versionReglages()`, l'empreinte des seuils du compositeur, le moteur (v1 ou v2) et
  les réglages v2 ; la fiche saisie, devinée et effective ; le nombre de corrections de l'atelier ; la taille demandée, composée, son
  origine, les pages commandées, l'ajustement ; le profil ; les chapitres. Pour CHAQUE photo du dossier : id, nom de fichier, état, raison
  en mots d'atelier, détail technique, règles citées, note S-001, cinq notes et leurs crans, cause, série (id, type, élue), chapitre, date,
  place (planche, côté, gabarit) quand elle est posée, et les tags connus (netteté, lumière, visages COMPTÉS, intérêt, rôle, plan, moment,
  ambiance, personnes). Puis le journal des décisions, le contrôle (fautes, signaux), la couverture posée et les couvertures proposées
  avec leur raison (`couverturesProposees` du résultat quand il existe, lu sans rien supposer de sa forme).
- **Ce qu'elle ne porte jamais** : un pixel, une vignette, une boîte de visage, une palette, une carte de chaleur, une empreinte d'image
  (D29 : on compte les visages, on ne reconnaît personne). Le validateur refuse une liste de boîtes à la place du compte.
- **Où elle vit** : `mep_instantanes`, SANS migration neuve. `cle` y est un texte sans contrainte ni unicité : la trace prend la clé
  `trace:` + la clé d'écran (`dossier:<token>`, `edition:<e>:<m>`, `libre:<id>`), ce qui la sépare des instantanés d'export. `version` vaut
  `trace-v1 <version des règles>` ; `mise_en_page_id` est retrouvé par la route depuis la clé. Une ligne par composition, jamais une mise
  à jour : l'historique permet de comparer deux versions des règles.
- **La route** `api/admin/atelier/mise-en-page/traces` : POST `{ cle, trace }` (garde admin, corps borné, trace relue, date plausible) ;
  GET `?cle=` rend la dernière trace et la liste datée des 50 précédentes, sans leur contenu. Sans la table : 503 en écriture, rien en lecture.
- **L'écran** : `[id]/Composer.tsx` envoie la trace après l'analyse, au passage à « Mise en page » d'une Analyse corrigée, après une
  autre taille et après M-10. Échec silencieux pour l'atelier, dit en console. Sur un poste sans proposition locale, `composerClient.ts`
  relit la dernière trace et remplit « Posées et laissées » ; cette proposition ne se prend jamais pour l'intérieur chargé
  (`EMPREINTE_BASE`) : rien ne se recompose seul, tout remplacement demande « Remplacer ».
- **La lecture** : `npx tsx --tsconfig tsconfig.json scripts/expliquer-composition.ts <id de mise en page | token | clé d'écran> [--toutes]`
  (LECTURE SEULE de la PROD) : par chapitre chaque photo, son état, sa raison, ses règles, ses notes ; puis les laissées ; puis les
  couvertures proposées ; puis le contrôle.
- **Test** : `scripts/verif-mep-trace.ts` (accroché à `verif-atelier.ts`).

## Code
`editeur/reglages.ts`, `editeur/lecons.ts`, `compositeur/trace.ts`, `[id]/leconsClient.ts`, `[id]/composerClient.ts`, routes `api/admin/atelier/mise-en-page/lecons` et `traces`, `scripts/lecons.ts`, `scripts/expliquer-composition.ts`, migration `supabase/migrations/20261110_mep_lecons.sql`

## Test
bloc du lot 2 « la mémoire » dans `verif-mep-editeur.ts`. Rejeu sur photos réelles : `npx tsx --tsconfig tsconfig.json scripts/calibrer-lecture.ts <dossier> <sortie>`.

## Leçons produites
`floue_gardee`, `pile_autre_gardee`, `pile_pas_un_doublon`, `tete_ecartee`, `pretri_renverse`, `reponse`, `ouverture`, `export`

## Limites connues
**Tables non créées au 10/11** : sans elles la route répond 503 et les leçons restent sur l'appareil (500 au plus). C'est la base de l'entraînement futur : sans migration, rien ne s'accumule.

## Historique
09/11 : créée. 10/11 : migration toujours à appliquer par Mathias. 12/11 : migration appliquée (tables `mep_lecons`, 2 lignes, et `mep_instantanes`, 0 ligne, vues en base) ; fusionnée dans `main` (lot A) ; le jalon et l'instantané partent aussi à l'export PDF (Canva), le jalon dit « export PDF » ou « export IDML ». 30/11 : la trace d'une analyse (pourquoi chaque photo est posée ou laissée) rangée dans `mep_instantanes` sous `trace:<clé d'écran>`, sans migration neuve ; `scripts/lecons.ts` ne compte plus les traces parmi les instantanés. Branche `feat/trois-couvertures`, non fusionnée.
