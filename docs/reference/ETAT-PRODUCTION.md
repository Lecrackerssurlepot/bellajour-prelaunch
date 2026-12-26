# État du système — au 18/11/2026

**Ce fichier est le SEUL endroit où va un fait périssable.** Un `CLAUDE.md` ne contient que des
règles qui survivent ; tout ce qui porte une date, un identifiant ou une mesure vient ici.
C'est ce qui a pourri l'ancien `CLAUDE.md` : 38 % de son contenu était de l'état, mélangé aux
règles, sans moyen de savoir ce qui avait expiré.

Règle d'entretien : quiconque change l'état du système met ce fichier à jour dans le même geste.
Un fait sans date ne vaut rien — chaque ligne porte la sienne.

---

## 26/12/2026 — Cartes offertes illimitées : migration APPLIQUÉE, deux cartes créées

- Migration `20261226_cartes_illimitees.sql` appliquée le 26/12 via le MCP Supabase, sur accord
  explicite de Mathias. Vérifiée en SQL : colonne `cartes_cadeau.illimitee` (booléen, défaut false).
- Une carte illimitée paie TOUTE la commande d'un numéro (exemplaires et port), sans reste au compte
  (`valeurCarte`, carteCadeau.ts). Elle se crée avec `scripts/carte-offerte.ts` (écrit en PROD).
- Deux cartes créées le 26/12 par Mathias (famille), valables jusqu'au 26/12/2027 : à lire en
  base (`select destinataire_prenom, code from cartes_cadeau where illimitee`), jamais ici, car un
  code suffit à payer un numéro. Remise
  « imprimer » : aucun mail ne part ; Mathias transmet le lien `/carte/<token>` lui-même et
  reçoit GC7 quand une carte a servi.


## 09/12/2026 — La bibliothèque de polices (atelier de style, temps 2) : migration APPLIQUÉE, code sur branche

- `20261209_polices_combos.sql` appliquée le 09/12 via le MCP sur l'accord de Mathias (« valide les 2 »), vérifiée en SQL
  (polices 17 colonnes, combos 9, RLS sans politique).
- Contenu posé pendant la recette locale (vraies données, utiles) : Fraunces 400 et 700, Inter Tight 400 et 600 (Google
  Fonts, OFL, licence complète), et le combo **TC-01 « Charte du site »** (Fraunces 700, Inter Tight 400, légende en capitales).
- Page `/admin/atelier/polices` et routes `/api/admin/polices/*` : sur branche jusqu'à la fusion de leur PR.
- Pas encore lu par l'éditeur ni par le compositeur (temps 3, onglet Style).

## 01/12/2026 — Édition collective, lot 2 tranche 4 (le client lit, choisit, note, valide) : le SOCLE sur branche, AUCUNE migration

- Branche `feat/espace-responsable-lot-2` (worktree `bellajour-espace-lot1`), rien de committé ni poussé à cette date. Le socle
  seulement, **aucun écran** : règle pure (`lireGesteClient`, `appliquerChoix`, `choixEffectif`, `manquesPourValider`,
  `prochainAutreStyle`, `retenuPourAtelier`, `ligneDocumentProposition` dans `propositionStyle.ts`), route
  `POST /api/collectif/proposition-style` (couverture, titre, ambiance, note, « Autre style », valider), lecture du client
  enrichie (`version`, `effectif`, `retenu`, `document`), `retenu` dans le GET de la fiche, trois phrases du journal, harnais
  (31 épreuves de plus, « la proposition de style, côté client (tranche 4) »).
- **Aucune migration** : tout tient dans `choix`, `validee_le`, `validee_par` (20261202, appliquée le 01/12) et
  `collectif_messages`. Aucun mail. Aucune ligne n'est écrite dans `collectif_documents` (la ligne « Proposition de style » de
  Documents est dérivée de l'état : une ligne sans fichier s'y lirait « indisponible »).
- **Jamais essayée contre la vraie base** à cette date : rien n'a été écrit. À vérifier sur une édition d'ESSAI une fois l'écran
  branché (jamais celle d'Audencia) : après une couverture choisie, `choix` porte la photo et `version` monte ; après une note,
  une ligne `collectif_messages` « Proposition de style · <temps> : … » et `proposition_style_note` au journal ; après
  « Valider », `validee_le`, `validee_par` et `choix` figé, et `proposition_style_validee` au journal :
  `select version, choix, validee_le, validee_par from collectif_propositions_style where edition_id = '<essai>';`
- ⚠️ L'atelier connecté (cookie admin) qui ouvre le lien du client reçoit 403 `atelier_pas_client` sur tous ces gestes : pour
  essayer, une fenêtre privée sur le lien du responsable.

## 01/12/2026 — Édition collective, lot 2 tranche 3 (la proposition de style) : le SOCLE sur branche, migration APPLIQUÉE le 01/12 avec l'accord de Mathias, vérifiée en SQL (14 colonnes, RLS, 0 ligne)

- Branche `feat/espace-responsable-lot-2` (worktree `bellajour-espace-lot1`), rien de committé ni poussé à cette date. Le socle
  seulement : module pur `src/lib/collectif/propositionStyle.ts`, lectures serveur `propositionStyleServeur.ts`, droits
  `publier_proposition_style` (atelier) et `valider_proposition_style` (responsable, tranche 4, inutilisé), route
  `GET | POST /api/admin/collectif/editions/[id]/proposition-style` (enregistrer, publier, remettre en brouillon), lecture du
  client `src/app/edition/[token]/donneesProposition.ts`, gel des goûts (`POST /api/collectif/gouts` : 409 `gouts_figes`),
  phrases du journal, harnais (section « 01/12 : la proposition de style », 57 épreuves). **Aucun écran**, aucun mail.
- **`supabase/migrations/20261202_collectif_propositions_style.sql` : APPLIQUÉE le 01/12 avec l'accord de Mathias, vérifiée en SQL (14 colonnes, RLS, 0 ligne).** Une table neuve
  `collectif_propositions_style` (une ligne par magazine, RLS fermée), rien d'autre ne bouge. Sans elle : toute lecture dit
  « pas de proposition » (rien de publié, goûts modifiables), toute écriture répond 503 `migration_proposition_style_absente`.
  Après l'avoir appliquée : les requêtes de vérification sont en tête du fichier, puis un brouillon enregistré et publié sur une
  édition d'ESSAI doit arriver en base (version qui monte, `publiee_le` posé) avec ses lignes `proposition_style_*` au journal.
- La machine à états de l'édition ne bouge pas : l'état de la proposition est dérivé de ses dates. Un magazine qui porte une
  proposition ne se retire plus en réglages ; « Rouvrir la collecte » est refusé sous une proposition publiée ou validée.

## 01/12/2026 — Édition collective, lot 2 tranche 1 (le Style par édition, « Vos goûts ») : le SOCLE sur branche, migration APPLIQUÉE le 01/12 (vérifiée en SQL)

- Branche `feat/espace-responsable-lot-2` (worktree `bellajour-espace-lot1`), rien de committé ni poussé à cette date. Le socle
  seulement : migration, module pur `src/lib/collectif/gouts.ts`, droit `dire_gouts` (responsable seul), route
  `POST /api/collectif/gouts`, `{ style: "ouvrir" | "fermer" }` sur `PATCH /api/admin/collectif/editions/[id]`, phrases du
  journal, harnais (section « 01/12 : les goûts », 33 épreuves). **Aucun écran** : ni la page « Vos goûts », ni le bouton de la fiche.
- **`supabase/migrations/20261201_collectif_style_gouts.sql` : APPLIQUÉE le 01/12 avec l'accord de Mathias, vérifiée en SQL (trois colonnes nullables sans défaut, 0 édition sur 3 modifiée).** Trois colonnes nullables sans
  défaut sur `collectif_editions` (`style_ouvert_le`, `gouts`, `gouts_maj_le`) : aucune ligne ne change. Sans elle : le Style est
  fermé partout, les deux routes d'écriture répondent 503 `migration_style_absente` (aucun repli). Après l'avoir appliquée, la
  requête de vérification est en tête du fichier, puis une ouverture et une réponse sur une édition d'ESSAI doivent arriver en base.
- Ni `COLLECTIF_STYLES`, ni le mur, ni l'état des éditions ne bougent. Les visuels du mur de douze pages de la maquette sont des
  pages d'exemple : de vraies pages restent à fournir avant l'écran.

## 19/11/2026 — Le socle du moteur inscrit en données : sur branche, PAS en production, RIEN DE CÂBLÉ

- Branche `feat/socle-enregistre` (T-219, poussée, pas de PR) : le socle du 19/11 (sept moteurs, P0 à P7) en données dans
  `src/lib/mise-en-page/regles/socle/` (1 234 règles, 1 023 paramètres, 151 informations, 27 questions, profils, thèmes, conflits),
  contrats entre moteurs en types (`src/lib/mise-en-page/moteurs/contrats.ts`), harnais `verif-mep-socle.ts`, docs `docs/moteur/tunnel/socle/`.
- Les réponses de Mathias du 19/11 (M-35 à M-57) sont au registre et dans les données ; la question n° 8 reste ouverte.
- Le compositeur et l'éditeur n'en lisent rien (rejeu de fidélité identique). Le code bloque toujours sous 150 ppp (N-56) alors que M-44
  dit « pas de limite pour l'instant » : à câbler. Aucune migration, aucune écriture en base, aucun appel à OpenAI.

## 18/11/2026 au soir — la version 2 dans l'éditeur, la page Analyse, « Ce que j'ai changé » : sur branche, PAS en production

- Branche `feat/analyse-et-v2` (poussée, pas de PR), partie de `origin/feat/compositeur-v2` + `origin/main`. L'éditeur compose en v2.1
  (`REGLAGES_EDITEUR` : densité par les règles, recadrage « normal ») ; la v1 reste rejouable (`version: 1`, rejeu `--version 1`).
- Le bouton « Composer le magazine » devient « Analyse » : un plein écran à deux onglets (Analyse, Mise en page), C21, M-34.
- M-31 « jamais une personne coupée » (N-60) codée ; visages cherchés aussi EN TUILES dans le navigateur : la mesure locale change de
  version (`mesuresClient.ts` v5) : à la première ouverture après déploiement, toutes les photos sont REMESURÉES (une fois, en local).
- Lecture IA format v5 : regard complémentaire (expression, yeux, accroche, regard) et classement des couvertures demandés ; une lecture
  ancienne se complète sans tout repayer (`planComplement`). Trois étapes de plus sur la route `lecture-ia` (même garde). Aucun appel réel
  à OpenAI n'a été fait : les réponses ont été SIMULÉES à la recette.
- Leçons `ecart_proposition` (« Ce que j'ai changé ») : migration `supabase/migrations/20261119_mep_lecons_ecart_proposition.sql`
  ÉCRITE, PAS APPLIQUÉE. Sans elle la route range ces leçons sous `pretri_renverse` (préfixe `ecart_proposition · `) : rien ne bloque,
  elles comptent quand même par règle à l'écran « Règles ».
- La route `photos` lit en plus `occasion` et `histoire` du dossier (colonnes d'origine), pour pré-remplir l'Analyse. Lecture seule.
- 18/11 au soir (suite, recette réelle de Mathias : 58 appels réels, 0,26 $ payés pour 0,23 $ annoncés) : défaut bloquant corrigé sur la
  même branche : « la machine propose » proposait trop de pages ; désormais la densité visée du profil, entre 24 et 60 pages (N-62, N-61).
- Le rejeu sort aussi `magazine-editeur.pdf` par l'export PDF de l'éditeur (`pdf.ts`). Projet de test : 0 personne coupée (48 pages et
  « tout garder »), contre 1 visage coupé dans « tout garder » avant.

## 18/11/2026 au soir — correction de « Composer le magazine » sur un vrai dossier : sur branche, PAS en production

- Constat de Mathias EN PRODUCTION (PR #388 fusionnée), dossier de 164 photos ouvert depuis longtemps : « Composition impossible : aucune
  répartition des doubles (60) », 164 vignettes « À écarter », une question sur le nombre de pages. La lecture fausse est GARDÉE dans
  l'IndexedDB de son navigateur (clé du projet) : elle est maintenant vue « douteuse » et l'écran propose de la relire.
- Branche `fix/composer-dossier-reel` (poussée, pas de PR) : M-13 (jamais une case vide chez l'IA, arrêt avant de payer au-delà de 10 %
  d'images illisibles, lecture douteuse non utilisée, marques de l'atelier qui priment), M-14 (jamais d'impasse), M-15 (la machine propose
  la taille, le nombre commandé par défaut, les autres tailles après), et trois défauts de la recette du 18/11 (repères de la page 1,
  « View » en chapitre, raisons en identifiants). Aucune migration, aucune écriture en base, aucun appel à OpenAI.
- Non vérifié en production : le CORS d'un `fetch()` d'une vignette R2 encore valide (hypothèse écartée par le code, pas par une mesure).

## 18/11/2026 — « Composer le magazine » (l'éditeur qui compose) : sur branche, PAS en production

- Branche `feat/editeur-qui-compose` (T-217, poussée, pas de PR) : bouton « Composer le magazine » du panneau Photos (questions, analyse,
  proposition, « Posées et laissées »), compositeur porté du banc (`src/lib/mise-en-page/compositeur/`), lecture IA v3, étapes `voyage` et
  `lieux` de la route `lecture-ia` (même garde). Rejoué sur le projet de test du banc : mêmes magazines que le Python (passe 10).
- Aucun appel réel à OpenAI pour les étapes nouvelles (recette avec réponses simulées). Aucune migration, aucune écriture en base.

## 18/11/2026 — Registre des règles du tunnel : sur branche, PAS en production

- Branche `feat/tunnel-registre-des-regles` (T-216, poussée, pas de PR) : 314 règles en données (`src/lib/mise-en-page/regles/`),
  écran en lecture `/admin/atelier/mise-en-page/regles`, doc générée `docs/moteur/tunnel/REGISTRE.md`, harnais `verif-mep-regles.ts`.
  Le compositeur ne lit pas encore le registre (lot suivant). Six réglages de départ du banc ajoutés à `editeur/reglages.ts`
  (`definition_double_ppp` = 150 PROVISOIRE, à trancher par Mathias). Aucune migration, aucune écriture en base.

## 17/11/2026 — « Lire les photos » de l'éditeur : sur branche, PAS en production

- Branche `feat/mise-en-page-lire-les-photos` (T-215, poussée, pas de PR) : bouton « Lire les photos » de l'éditeur de mise en page,
  entonnoir A local, B gpt-5.4, C gpt-5.1, lecture IA version 2. **Création libre seulement** : les photos de clients attendent T-203
  (route en 403 `photos_clients_non_autorisees` ; `MEP_LECTURE_IA_CLIENTS` posée le 18/11 en Production et Preview : dossiers de particuliers ouverts à l'atelier, éditions toujours fermées, M-12). D31 validée le 17/11.
- `OPENAI_API_KEY` : présente dans `.env.local` (17/11) ; sur Vercel, non vérifiée. Sans elle, la route rend 503 `openai_absente`.
- Migration `20261117_mep_lecons_tag_corrige.sql` APPLIQUÉE le 17/11 (vérifiée en SQL). Avant elle : sans elle, les leçons `tag_corrige` sont refusées par la
  base et dites `perdues` (les autres leçons partent). Et `mep_lecons` elle-même (20261110) : voir `supabase/CLAUDE.md`.
- Pas encore prouvé : un passage réel sur de vraies photos (aucun appel à OpenAI n'a été fait depuis la branche ; tout est prouvé au
  harnais et dans le navigateur avec des réponses simulées).

---

## 26-27/10/2026 — Campagne « rude épreuve » : #316 et #317 en production


Onze agents ont éprouvé l'Édition collective et le tunnel B2C (5 éditions TEST-RE vivantes en même
temps, 360 photos en charge simultanée, 658 captures sur 7 tailles d'écran, 92 fenêtres ouvertes).
- **#316 EN PRODUCTION** : 32 bugs corrigés et contre-testés (envoi muet quand le coffre refuse,
  verrou des 10 essais du code tenu en parallèle, redirection ouverte du compte, fenêtres et clavier
  au téléphone, débordements de l'admin, hydratation #418 de /admin).
- **#317 EN PRODUCTION (fe4d1eb, 26/10)** : les choix de Mathias 1B, 2A, 3A, 5A, 6A, 7A, 8A et une passe
  « textes courts ». Migration `20261026_collectif_photos_moyenne.sql` APPLIQUÉE le 26/10 (MCP, accord
  de Mathias), colonne vérifiée en SQL. **Pas encore prouvé** : qu'une vraie photo envoyée depuis un
  navigateur remplit `moyenne_key` (requête dans l'en-tête de la migration).
- **9A** : charge rejouée sur une version d'essai Vercel : album p95 0,7 s, 0 erreur sur 1 411 requêtes,
  0 perte. La lenteur vue en local venait du banc.
- **`COLLECTIF_RETENTION_AUTO`** posée par Mathias le 27/10 (Production et Preview). Lecture à blanc du
  26/10 : aucune édition à effacer (Audencia pas livrée). Active à la première mise en ligne qui suit.
- Toutes les données TEST-RE purgées (base et coffre), données réelles comptées identiques avant/après.
- Tickets ouverts : T-204 à T-207. Non fait : le vrai Safari d'iPhone (pas de Xcode), la passe
  « textes courts » des écrans Parler à l'atelier, BAT et Style ; « N photos non arrivées » et « vous
  pouvez encore en envoyer N » se lisent mal ensemble.

---

## 21/10/2026 (après-midi) — La recette solo de Mathias traitée : quatre PR, planches téléphone à valider

Mathias a passé seul la plupart des 41 étapes de « 1. Tests seul » (Notion, B2B › Testing dev) sur
les éditions d'essai « Recette 1 » et « Recette 2 ». Chaque ❌ a été vérifié dans le journal de
« Recette 1 » (lecture seule) ; la colonne « Réponse de Claude » dit la cause et le geste à refaire.
- **#303 EN PRODUCTION (dépôt du participant)** : le dédoublonnage est À L'ÉCHELLE DE L'ÉDITION,
  corbeille comprise (clé = sel de l'appareil + nom + taille + date). Re-choisir des photos déjà
  envoyées par un autre lien ou mises à la corbeille ne partait pas, et le merci additionnait tout
  depuis l'ouverture de la page (« 8 photos reçues » sur un lien à 5). Maintenant : le merci du
  dernier envoi, les déjà-là dits par cas, une photo supprimée PAR SON AUTEUR restaurée quand il
  la choisit de nouveau (journal `photos_restaurees`, `par: "auteur"`), « Ce lien ne fonctionne
  plus » sur une page restée ouverte (relecture au retour sur l'onglet et toutes les 45 s). Sondé :
  la page servie porte les nouvelles phrases. La restauration n'est prouvée que sur fausse base.
- **#304 EN PRODUCTION (fin de collecte)** : « Terminer la collecte » aussi sur Photos ; la ligne
  d'état avec la vraie date ; bloc d'état et « Rouvrir la collecte » sur la fiche de l'atelier ;
  pastille dans la liste ; un seul « Modifier » (nom + plafond) pour un lien.
- **#305 EN PRODUCTION (temps réel)** : le sondage de la page Photos ne tournait pas tant qu'aucune
  photo n'était arrivée (`vuJusqua` nul). Sondé : `photos/etat` rend photos et personnes sans
  repère. Relecture au retour sur l'onglet (tableau de bord, documents, livraison, atelier) ; le
  tiroir du menu se referme.
- **#306 (chevauchements)** : relevé de 10 points en Chrome sans tête ; l'en-tête du téléphone
  s'étirait jusqu'à 366 px sur une page courte (la « barre trop grosse »).
- **« Retrouver mon espace » (étape 35)** : aucun mail parti ni tenté le 21/10 (ni verrou
  `collectif_mails`, ni Brevo) ; à refaire avec l'heure, les journaux Vercel ne gardent qu'une heure.
- **Brevo** : les mails partent du site en moins de 2 s et arrivent chez Gmail 10 à 26 minutes plus
  tard (11 h 13 → 11 h 39, 11 h 22 → 11 h 41, 11 h 34 → 11 h 44) ; l'abonnement payant est prévu.
- **Planches téléphone** publiées (https://claude.ai/artifact/4iqasM9k58MUdEy1ySZFse) : barre de
  52 px, filtres en barre du bas, liens en grandes cartes, partage aéré, plus de lien « pour tous »,
  mail allégé, création à quatre champs. 23 questions. Rien codé avant la réponse de Mathias.
- Le `node_modules` de la racine est en `pdfjs-dist` 5.7.284 (package.json : 6.4.299) : en local
  `verif-atelier` échoue sur trois épreuves pdfjs ; la CI (`npm ci`) passe.

## 20/10/2026 (soir) — Les mails des éditions OUVERTS ; les planches en production

- **`COLLECTIF_MAILS=1` en Production SEULEMENT** (id `F0IOl6vMYid9qUGW`), posée le 20/10 au soir
  sur l'accord de Mathias (« tu peux ouvrir les mails »), après sa relecture des huit mails
  (v2 : une mise en page, liens de l'équipe et des participants remplacés par « où les trouver
  dans l'espace », PR #297). Pas en Preview : elle lit la même base. Lue par le premier
  déploiement de production qui suit (celui de cette PR). Restent FERMÉS : `COLLECTIF_MAILS_RDV`
  (rendez-vous) et `COLLECTIF_CODE_APPAREIL` (code par appareil). Aucun mail ne part tout seul :
  « Votre espace est prêt » est un geste de l'atelier (deux temps), « Le lien a changé » suit une
  régénération, « Retrouver mon espace » une demande du responsable.
- **En production** : #294 (liste des personnes), #295 (page Photos : Supprimer, corbeille,
  personne), #296 (page des participants, `VERSION_ACCORD` = 2026-10-20), #297 (mails), #298
  (projets légaux, rien dans src/). **Migration 20261023 APPLIQUÉE par Mathias le 20/10 au soir**,
  vérifiée en SQL (tables, colonnes, deux vues, index, RLS ; 1 203 = 1 203 = 1 203) et par
  PostgREST. Sondé : le lien « Equipe 1 » d'Audencia montre l'adresse, sa phrase et la phrase de
  l'album ; les liens GÉNÉRAUX d'Audencia et de « Encore · Promo 26 » (édition de test de
  Mathias) disent « pas encore ouvert » (« Photos par personne » vide).
- **Confidentialité** : réponses de Mathias aux onze questions (toutes d'accord ; le fichier du
  magazine terminé gardé **10 ans**, jamais réutilisé sans l'accord du client). Projets dans
  `docs/produit/collectif/projets-legaux-20-10/` ; rien en ligne avant son accord texte par texte
  et la relecture juridique.
## 20/10/2026 (soir, 20 h) — Les effacements à 30 et 90 jours : écrits, rien lancé, rien en production

Branche `feat/effacements-30-et-90-jours` (aucun commit, aucun push à l'heure de cette ligne).
- **Éditions (T-159)** : 30 jours après « Marquer livrée » (décision de Mathias, Q4) ; passage
  quotidien après la relève écrit et **COUPÉ** : `COLLECTIF_RETENTION_AUTO` n'est posé ni sur Vercel
  ni dans `.env.local`. Lecture seule sur la vraie base : 11 éditions, 10 pas livrées, 1 livrée il y a
  7 jours, **aucune à effacer**. Jamais lancé avec `--vraiment`.
- **Particuliers (T-203)** : `scripts/retention-livres.ts` écrit, aucun automatisme. Lecture seule sur
  la vraie base : 5 dossiers `livree` (livrés il y a 2 à 22 jours), **aucun concerné** ; le premier
  le deviendrait vers le 27/12/2026. `numeros.photos_supprimees_le` n'existe pas : la migration
  `20261024_atelier_retention_livres.sql` est ÉCRITE, **pas appliquée** (sans elle, `--vraiment` refuse).
- Les comptes du dry-run des éditions ont lu `collectif_participants` et
  `collectif_participants_appareils` sans erreur (0 ligne pour l'édition livrée) : les tables de
  20261023 répondent en production (elle a été appliquée par Mathias le 20/10 au soir, voir plus haut).

## 20/10/2026 (fin d'après-midi) — Les planches d'Audencia : vague 1 en production, migration 20261023 à appliquer

Mathias a validé les planches du 20/10 (« Je valide », avec les seize recommandations) puis, sur
le texte légal, « Je valide les deux phrases » (les deux phrases de l'album de `accord.ts`,
version 2026-10-20 ; PAS l'ajout « supprimées 30 jours après la livraison », question 1 de la
page confidentialité, non répondue).
- **En production** (déploiements READY, sondés en LECTURE sur Audencia) :
  - #288 : la page de dépôt suit le clair / sombre du téléphone, « Ton nom » tient à 375 px,
    chiffres modernes (dépôt et admin des éditions) ;
  - #289 : le serveur des personnes, de la corbeille, de l'album et de l'ouverture (aucun écran) ;
  - #290 : la page Photos du responsable selon les planches 1 à 3 ;
  - #291 : le durcissement du #289 après l'audit de sécurité (S1 à S9, C1, C2, C4, C5) ;
  - #292 : l'atelier (corbeille, personnes, fusions à défaire, champ « Ouverture du dépôt »).
- **Sondé le 20/10 en lecture** (après #290) : dépôt Audencia 200 « Le dépôt n'est pas encore
  ouvert » (le lien général attend « Photos par personne ») ; page Photos par le lien d'équipe
  200, nouvelle feuille servie ; album 200 vide ; corbeille par l'équipe 403 ; faux lien 404.
- **La migration `20261023_collectif_personnes_corbeille.sql` n'est PAS appliquée.** Tout se
  replie sans elle (lectures rejouées, écritures 503 `migration_personnes_absente`). Ses deux
  vues ont été jouées en LECTURE sur la vraie base, colonnes neuves simulées : résumé 12 lignes,
  1 203 photos, 0 différence avec la vue en place ; album 12 lignes, 1 203, identifiants uniques.
- **Reste à fusionner (vague 2)** : la page des participants (planches 6 à 9 : adresse, album,
  « Mes photos », supprimer ses photos, pages d'état ; bascule de `VERSION_ACCORD`) et, sur la
  page Photos du responsable, Supprimer / Corbeille / la page d'une personne.
- **En attente de Mathias** : appliquer 20261023 ; les onze questions de confidentialité
  (https://claude.ai/artifact/EsUkbqGDqtTtX1rBDePYLA) ; la relecture des huit mails
  (https://claude.ai/artifact/1zmLpY3pL4gP8XYpi2KoiE) ; une NOUVELLE édition de test (pas
  Audencia), avec « Photos par personne » rempli.
- **Non tranché, consigné (C3)** : les noms restent au journal après la purge, et l'adresse d'un
  participant n'est jamais purgée : dépend de la politique de confidentialité.

## 20/10/2026 (soir) — Migration 20261022 appliquée et vérifiée (T-168, T-170)

- **Premier essai de Mathias : échec 42702** (« column reference "appareil" is ambiguous »),
  `collectif_photos` ayant déjà une colonne `appareil`. La transaction avait tout annulé
  (vérifié : ni vue, ni table, ni index). Corrigée (PR #285, colonne calculée `appareil_cle` ;
  harnais PR #286), le corps de la vue joué d'abord en lecture sur la vraie base.
- **Réappliquée par Mathias le 20/10, vérifiée vers 14 h 00 (Paris)** : vue `collectif_photos_resume`
  (`security_invoker`), table `collectif_doublons` (RLS), index `collectif_photos_arrivee_idx` ;
  anon et authenticated ne lisent ni l'une ni l'autre ; somme de la vue = 1 203 = les photos
  confirmées ; l'API (PostgREST) lit la vue sans erreur, donc **la grille et le tableau de bord
  passent par le résumé** (plus de relecture complète). `collectif_doublons` : 0 ligne, se
  remplit à la lecture des empreintes ou au premier affichage d'une grille.

## 20/10/2026 (après-midi) — Audencia : huit lots en production, la migration 20261022 (appliquée le soir)

- **En production le 20/10**, chaque lot vérifié (tsc, lint 0 erreur, build, les deux harnais)
  puis fusionné, déploiement final `7db582b` READY vers 12 h 19 (Paris) :
  - PR #276 (T-158, T-159) : projet de confidentialité B2B, script d'effacement en lecture seule ;
  - PR #273 (autre séance, T-164, T-166) : liens des mails par l'origine du site, frein de « Retrouver » ;
  - PR #277 (T-195, T-196, T-200, T-152) : **total vide = sans limite (D27)**, vérification avant
    Régénérer et page « Ce lien ne fonctionne plus », « Photos seulement », D26 (devis à signer) ;
  - PR #278 (T-163, T-162) : en-têtes de protection (vus sur la version d'essai Vercel), pdf.js
    6.4.299, sharp 0.35.5 ;
  - PR #279 (T-194, T-171, T-160) : rattrapage des photos au coffre, vignettes par le serveur,
    échecs au journal et bloc « Éditions » de la page Santé ;
  - PR #280 (T-193, T-201, T-197) : l'atelier par lien et par personne, création des liens par
    l'atelier, grand QR imprimable ;
  - PR #281 (T-176, T-172) : vignettes en cache, tailles des images de style ;
  - PR #282 (T-169, T-170, T-168) : messagerie à paliers, doublons rapides, grille par résumé.
- **Appliquée le soir (voir plus haut) : `supabase/migrations/20261022_collectif_resume_photos.sql`** (une
  vue, une table de cache, un index ; aucune donnée touchée). Sans elle, la grille relit tout et
  les doublons se calculent à l'affichage, comme avant : rien ne casse.
- **L'édition Audencia** (« 60 ans », au tu, clôture le 4/11, 0 photo) vérifiée en lecture sur
  bellajour.fr : l'espace du responsable et le lien d'équipe s'ouvrent ; le lien « Equipe 1 »
  (100 par personne) accepte les dépôts ; **le lien général dit « Le dépôt n'est pas encore
  ouvert »** tant que « Photos par personne » n'est pas réglé dans la fiche. Avant la PR #277,
  tout son dépôt (responsable compris) était fermé par le total vide.
- Jamais lancés pour écrire : `collectif-retention.ts` et `collectif-styles-vignettes.ts`.
- Maquettes du 20/10 (Photos du responsable, album du bateau, noms, corbeille, pages d'état) :
  https://claude.ai/artifact/3fvFwDb6HKzZx3bw5bQPpy, copie dans
  `docs/produit/collectif/maquettes/propositions-20-10/` ; rien codé, 16 questions posées.

## 20/10/2026 — Migration 20261021 appliquée (T-191), abonnements à la signature (T-202)

- **`20261021_collectif_demandes.sql` appliquée par Mathias le 20/10**, vérifiée en lecture vers
  11 h 16 (Paris) : `collectif_contenus_type_forme` en place, l'ancienne contrainte à cinq valeurs
  disparue. Les demandes sur mesure nouvelles fonctionnent.
- **Abonnements payants (Supabase, Vercel)** : Mathias les prend à la signature du premier
  contrat (T-202, en pause). D'ici là, pas de sauvegarde quotidienne de la base.

## 20/10/2026 — « Première édition » archivée, plus aucune édition active

- **Archivée le 20/10 à 9 h 09 (Paris), sur accord explicite de Mathias** (« Oui, archive
  « Première édition » »), par le geste « Archiver » de l'atelier (route du geste servie en local,
  deux temps, journal `geste` / `archiver` au nom de Mathias). C'était une édition d'essai créée
  le 17/10, au nom d'événement injurieux, et la seule encore active.
- Rien n'est effacé : 12 photos gardées, « Récupérer » sur la fiche la rouvre. Vérifié en
  production : ses trois liens (dépôt, responsable, équipe) répondent 404 sur www.bellajour.fr
  (bellajour.fr redirige d'abord vers www en 307).
- **La base B2B n'a plus AUCUNE édition active** : le premier vrai client se crée dans
  l'atelier (`/admin/collectif/nouvelle`).

## 19/10/2026, fin d'après-midi — L'accord des participants (T-184) : migration appliquée, PR #266 fusionnée

- **`20261020_collectif_accord_participant.sql` appliquée par Mathias le 19/10 vers 16 h 30 (Paris)**,
  vérifiée en lecture juste après : `accord_version` et `accord_le` lues par PostgREST sur
  `collectif_photos` (aucune photo n'a encore d'accord à ce moment-là).
- **PR #266 fusionnée APRÈS elle** : un participant sans accord est refusé (400
  `accord_requis`) ; la version du texte (`2026-10-17`) et l'heure du serveur s'écrivent avec
  chacune de ses photos. Le texte affiché n'a pas changé. Fusion le 19/10 à 16 h 36 (Paris),
  commit `1529310`, déploiement READY, CI verte.
- **Vérifié en production le 19/10** (bellajour.fr et www), par des requêtes qui ne PEUVENT rien
  écrire (le lot envoyé est invalide exprès) : sans accord, 400 `accord_requis` et aucun cookie ;
  version inconnue, 400 ; version `2026-10-17`, acceptée (puis le lot est refusé, comme prévu) ;
  la page de dépôt affiche le texte d'accord. 12 photos dans l'édition avant, 12 après.
- **Reste** : voir sur un premier vrai dépôt de participant que l'accord ARRIVE en base (requête
  dans la fiche T-184). Les photos déposées avant gardent un accord nul.
- Une seule édition active en base le 19/10 : « Première édition » (clôture le 24/10, 12 photos).
  Les essais de la PR n'y ont rien écrit (12 avant, 12 après).

## 19/10/2026, soir — Les retours UX de Mathias livrés, deux migrations à appliquer

- **En production le 19/10** (chaque lot vérifié, fusionné, déploiement READY) : les huit
  planches du matin (PR #258 à #263 : photos par personne et en direct, terminer la collecte
  (D25), fiche de l'atelier en cartes, messagerie de l'atelier, style en barre, création en six
  étapes et écran des trois liens), puis celles du soir (PR #267 : calendrier Bellajour, poubelle
  par magazine, chiffres en pastille, aperçu du message d'accueil ; PR #268 : demandes sur
  mesure).
- **`COLLECTIF_MAILS` reste FERMÉ** (Mathias : « n'ouvre rien sans moi ») : l'écran des liens
  dit « Mails coupés : copiez les liens ».
- **Deux migrations écrites, à appliquer par Mathias :**
  - `20261020_collectif_accord_participant.sql` (T-184) : l'accord du participant enregistré
    avec chaque photo. Son code est dans la **PR #266, NON fusionnée** : l'appliquer AVANT de
    fusionner.
  - `20261021_collectif_demandes.sql` (T-191) : relâche la contrainte de
    `collectif_contenus.type`. Son code est DÉJÀ en production (PR #268) et se replie : les cinq
    contenus d'origine marchent, un envoi sur une demande NOUVELLE répond 503
    `migration_demandes_absente` jusqu'à l'application. Vérification en tête du fichier.
- Non vus en vrai faute de données : une photo qui arrive écran ouvert, un message non lu, une
  collecte réellement terminée, la suppression d'un magazine vide en réglages.

## 19/10/2026 — Faille d'authentification de l'atelier corrigée (T-161), audit de sécurité

- **L'atelier s'ouvrait sans mot de passe** avec un cookie `bj_admin` au nom d'une propriété
  héritée (`constructor`, `__proto__`…), signé du texte public de cette propriété. Trouvé par
  l'audit de sécurité du 19/10, corrigé et fusionné le même jour (PR #249, déploiement `6983a28`
  READY). Vérifié en production : les cookies forgés reçoivent `307 → /admin/login`.
- **Traces** (lecture seule en base) : aucune écriture d'un auteur inconnu dans
  `collectif_evenements`, `notes`, `numeros.en_charge`, `evenements`. Une lecture de pages par
  un tiers, elle, ne laisse pas de trace au-delà d'une heure de journaux Vercel : non exclue.
- **`/admin` (prévente) se garde lui-même** (PR #250) : c'était la seule page de l'admin qui ne
  comptait que sur le middleware, que Next.js 16.2.3 permet de contourner (T-162).
- **Next.js 16.4.2 en production** depuis le 19/10 (PR #252, déploiement `8d81e27` READY) :
  l'avis critique et les contournements du middleware sont fermés. Vérifié sur bellajour.fr :
  pages publiques, compte, Retrouver, `/espace`, l'admin renvoie à la connexion, le faux cookie
  `constructor` aussi ; temps revenus à ≈ 0,1 s une fois le cache rempli. `eslint-config-next`
  reste en 16.2.3 (T-178). `npm audit --omit=dev` : restent pdfjs-dist, sharp, source-map-js.
- Toujours ouverts après l'audit : ces trois dépendances (T-162), les en-têtes de protection
  (T-163), et, avant d'ouvrir `COLLECTIF_MAILS`, l'origine des liens de mail (T-164) et le frein
  de « Retrouver » (T-166). Supabase plafonne bien les réponses à 1 000 lignes (« Max rows »,
  lu par Mathias le 19/10) : T-167 à faire avant la première vraie édition.
- **Le mur des styles** (T-157, fermé) : le 19/10 à 12 h 53, sur l'accord de Mathias, le style
  d'essai « Essai technique Claude » est retiré et « Grand air » (retiré par erreur à 10 h 29) est
  remis. Six styles publiés : Riviera, Nuit, Éditorial, Brut, Archive, Grand air.

## 17/10/2026 — L'Édition collective est EN LIGNE sur bellajour.fr

- **`COLLECTIF_OUVERT=1` en Production ET en Preview** depuis le 17/10 vers 12 h 30 (Paris),
  accord de Mathias (« Oui, ouvre-la »). C'est la même variable Vercel, étendue à la cible
  Production (id `AJXe7XAWD35egFoO`). Le premier déploiement qui la lit : `dpl_2mZRB3YnjL1Y8xpv65stoa8gADCW`
  (commit `19f607a`, PR #245), READY, alias www.bellajour.fr et bellajour.fr.
- **Vérifié en production le 17/10**, sur « Essai neuf (Claude) » avant son archivage :
  tableau de bord du responsable et espace de l'équipe 200 ; dépôt 200 avec le texte d'accord
  (plus de « [À FIXER] ») ; lien inconnu 404 ; `/espace` → `/edition/retrouver` (307) ;
  `/admin/collectif` sans cookie → `/admin/login` ; dépôt sans débordement à 390 px. Le CORS du
  coffre répond 204 à `https://www.bellajour.fr` et `https://bellajour.fr` (PUT, prévol), 403 à
  une autre origine.
- **Le texte d'accord du dépôt** (PR #245), choisi par Mathias le 17/10 (« version complète ») :
  « J'accepte que Bellajour utilise ces photos pour composer le magazine « … » de/d'…, et je
  confirme avoir le droit de les partager, y compris pour les personnes qu'on y voit. » Aucune
  durée de conservation n'y est promise : la politique de rétention reste à écrire.
- **Les 7 éditions de la base étaient des essais, toutes ARCHIVÉES le 17/10** par le geste
  « Archiver » de l'atelier (journal `collectif_evenements`, compte Mathias) : Essai technique,
  Essai livraison, Organisation d'essai, Essai révision, Essai neuf, SKEMA, BON. Leurs 21 liens
  répondent 404 en production. Rien n'est effacé : « Récupérer » sur la fiche les rouvre.
- **Toujours FERMÉ en production** (aucune variable sur Vercel) :
  - `COLLECTIF_MAILS` : aucun mail d'édition ne part. « Votre espace est prêt » répond « coupé »,
    et « Retrouver mon espace » dit « Ce service ouvre bientôt » et renvoie vers l'atelier.
    L'atelier envoie donc le lien du responsable lui-même.
  - `COLLECTIF_CODE_APPAREIL` : le lien du responsable donne tous ses droits sur n'importe quel
    appareil (le code par mail exige aussi `COLLECTIF_MAILS`).
- **Fusionné le 16/10, sans entrée ici jusqu'à aujourd'hui** : le code pour modifier sur un
  appareil nouveau (PR #240 puis #242 : lecture d'abord, code par mail valable 24 h, 10 essais,
  10 codes par heure ; migration `20261019_collectif_appareils.sql` appliquée par Mathias),
  « Retrouver mon espace » (PR #243) et l'espace avalé par SWC (PR #244).

## 15/10/2026 (soir) — Dublin, HEIC, mails des éditions ; le code par appareil attend sa migration

- **Les fonctions Vercel tournent à Dublin** (`vercel.json` `regions: ["dub1"]`, PR #237, en
  production depuis le 15/10 ; base Supabase en `eu-west-1`). Mesuré avant sur deux versions
  d'essai : tableau de bord d'une édition 1 190 → 361 ms, liste des photos 1 041 → 424 ms.
  Vérifié en production : `x-vercel-id: cdg1::dub1::…` sur les pages dynamiques.
- **HEIC** (PR #238) : aperçu et empreinte même envoyés depuis Chrome (libheif en WebAssembly,
  `public/heic/`). Rattrapage fait sur « Essai révision (Claude) » : 423 HEIC, 0 échec ;
  doublons : 20 copies en 15 groupes (une seule avant).
- **Mails des éditions** (PR #239) : circuit commun coupé par défaut ; `COLLECTIF_MAILS` n'existe
  pas sur Vercel, rien ne part. « Votre espace est prêt » : texte proposé, à valider par Mathias.
- **`COLLECTIF_OUVERT=1` posé sur les versions d'essai (Preview) SEULEMENT** le 15/10, avec
  l'accord de Mathias (T-155) ; la production reste fermée (aucune variable `COLLECTIF*` en
  Production). ⚠️ Une version d'essai lit et écrit la base de PRODUCTION, comme le local.
- **Code par appareil** (T-154, PR #240 en brouillon) : écrit et recetté sans migration ;
  **`supabase/migrations/20261019_collectif_appareils.sql` à appliquer par Mathias**, puis recette
  complète et fusion. Coupé par défaut (`COLLECTIF_CODE_APPAREIL` et `COLLECTIF_MAILS`).

## 15/10/2026 (fin d'après-midi) — PR #234 FUSIONNÉE : Porcelaine et l'atelier en cartes en production

- **PR #234 fusionnée dans `main` le 15/10 à 12 h 18 (Paris)**, commit `e4fb760` : les 19 commits
  de `feat/collectif-retours-ux-1` (T-151, T-152, Porcelaine et Charbon, la fiche d'une édition en
  cartes, le tableau de bord et les Photos repris contre les maquettes).
- **Visible en production** : la table de travail des particuliers en Porcelaine (CSS seul) et la
  barre commune en tête de chaque écran de l'atelier, sans le commutateur « Particuliers |
  Éditions ».
- **L'Édition collective reste FERMÉE en production** : aucune variable `COLLECTIF*` dans le
  projet Vercel (relevé du 15/10, toutes cibles confondues). `/edition`, `/depot` et
  `/admin/collectif` répondent 404.
- Migrations de la branche toutes appliquées avant la fusion : `20261016`, `20261017`, `20261018`.
- Choix de Mathias du 15/10 : l'éventail de l'encart Style montre TOUJOURS Lisbonne, Aussie et la
  Côte d'Azur (« garde ces trois-là »), plus les couvertures des styles du mur.

## 15/10/2026 (après-midi) — Porcelaine le jour, Charbon la nuit, l'atelier aussi : fusionné (PR #234)

- **Validé par Mathias le 15/10** sur les maquettes « direction visuelle »
  (https://claude.ai/artifact/QwBWzndAtne3hSmkWmQEr2) : Porcelaine pour le jour, Charbon pour la
  nuit. Codé sur `feat/collectif-retours-ux-1` : l'espace client (toutes ses pages), la page de
  dépôt des participants, la porte, et TOUT l'admin (`.adm-root` : table de travail des
  particuliers et sa fiche, éditions, messagerie, fiche d'édition, prévente, connexion). Rien en
  production.
- ⚠️ **À la fusion, la table de travail des PARTICULIERS change d'apparence en production**
  (blanc froid, cartes de verre, barre flottante) : CSS seulement, aucun comportement changé.
  Les pages publiques (/, /magazine, /composer, /numero, /merci, légales) n'ont pas bougé.
- Vérifié à l'écran le 15/10 (localhost:3000) : chaque écran du client de jour et de nuit à
  1440 × 900, sans défilement de page ni débord ; téléphone (390 px) pour le tableau de bord,
  les Photos, la conversation et la page de dépôt ; l'atelier (liste, fiche de démonstration,
  éditions, messagerie, fiche d'édition). Contrastes mesurés de nuit : texte 15,2 : 1, texte doux
  7,9 : 1, légendes 5,5 : 1.

## 15/10/2026 (fin de matinée) — Édition collective : une édition neuve, la page Photos sans colonne

- **Édition « Essai neuf (Claude) » créée le 15/10** par la route de l'atelier (mêmes réglages
  qu'« Essai révision » : 2 magazines, clôture le 30/10 à 18 h, 40 photos par personne, 1 000 au
  total, tirage 60, responsable « Camille Essai », recette-collectif@bellajour.fr), pour que
  Mathias voie l'espace d'un client neuf. Aucun mail (le B2B n'en envoie pas). Son lien se prend
  dans l'atelier, fiche de l'édition, « Les liens du client ».
- **La page Photos sans grande colonne** (rayons, vignettes, fil d'Ariane) : sur la branche,
  vérifiée à l'écran le 15/10. Pendant la vérification, le dossier « Essai renommé (Claude) »
  d'« Essai révision » est entré dans « Mes photos » puis en est ressorti (net : rien de changé,
  deux lignes de journal). Mathias avait lui-même rangé « Le photographe » dans « Mes photos ».

## 15/10/2026 (matin) — Édition collective : migrations 20261017 et 20261018 APPLIQUÉES

- **Appliquées par Mathias le 15/10/2026**, vérifiées en SQL (lecture seule) le même matin :
  `collectif_magazines.palette_style_id`, `typo_style_id` (clés vers `collectif_styles`, `on
  delete restrict`), `doubles_aimes` (jsonb, `'[]'` par défaut, non nul) ;
  `collectif_provenances.retire_le` ; `collectif_messages.reponse_a` (clé vers
  `collectif_messages`, `on delete set null`).
- **Rejoué après elles** (localhost:3000), données relues en base :
  - « Organisation d'essai », magazine 1 : palette Velours du style Nuit, typographies du style
    Brut, doubles pages Récit (Riviera) et Aérée (Nuit) : quatre styles mêlés ; son brief, vide
    avant, n'est pas validé ;
  - « Essai révision » : un lien « Essai suppression (Claude) » créé puis supprimé (`retire_le`
    posé, son dépôt répondait 200 avant, 404 après) ;
  - « Essai révision » : « Essai de réponse (Claude), à ignorer. » (le client répond à « J'ai pas
    de notif ») et « Essai de réponse de l'atelier (Claude), à ignorer. » (l'atelier répond au
    client) ; `reponse_a` posé sur les deux, la citation relue après rechargement des deux côtés.

## 14/10/2026 (fin de soirée) — Édition collective : photos en dossiers, documents, répondre, atelier unifié (T-152), sur branche

- **Code** sur `feat/collectif-retours-ux-1` (poussée ; commits f45405f, e9468d4, b1f595d). Rien
  en production (`COLLECTIF_OUVERT` absente de Vercel). La barre commune touche aussi la table de
  travail des particuliers (`/admin/atelier`) : sans l'interrupteur elle s'affiche SANS
  commutateur, ses écrans (Carnet… Démo) restent les mêmes.
- **Migration `20261018_collectif_liens_reponses.sql`** (`collectif_provenances.retire_le`,
  `collectif_messages.reponse_a`) : appliquée le 15/10, voir plus haut. Vérifié le 14/10 AVANT
  elle (« Essai révision ») : la page Photos et le fil se lisent ; « Supprimer le lien » et
  « Répondre » (client et atelier) répondent 503 en nommant le fichier, rien d'écrit, le texte
  tapé reste dans la zone. `20261017` (D24) attend toujours aussi.
- **Données d'essai touchées le 14/10** (« Essai révision (Claude) ») : le dossier « Essai renommé
  (Claude) » (12 photos de bruit) rangé dans « Mes photos », ressorti, renommé « Essai rangé
  (Claude) » puis rendu à son nom : il est désormais du type « organisateur » (il était « autre »),
  le journal garde les quatre gestes. Les messages du client de cette édition sont marqués lus
  (la messagerie de l'atelier y a été ouverte).
- `verif-collectif.ts` 563 vérifications, `verif-atelier.ts` vert, le 14/10.

## 14/10/2026 (soir) — Édition collective : les retours UX de Mathias (T-151), sur branche

- **Code** sur `feat/collectif-retours-ux-1` (poussée). Rien en production (`COLLECTIF_OUVERT`
  absente de Vercel : le B2B y répond 404).
- **Six styles de la maquette sur le mur, PUBLIÉS en base** (créés par les routes de l'atelier) :
  Riviera, Nuit, Éditorial, Brut, Archive, Grand air (slugs `riviera`, `nuit`, `editorial`,
  `brut`, `archive`, `grand-air`, ordre 1 à 6), chacun 3 palettes, un échantillon typo, 3
  couvertures, 5 doubles pages (54 images WebP au coffre). Les noms des palettes hors Riviera,
  les titres et les descriptions sont des textes de remplissage. « Essai technique Claude »
  reste premier (ordre 0) : à retirer du mur par Mathias.
- **Migration `20261016_collectif_envois.sql` APPLIQUÉE le 14/10/2026 par Mathias**, vérifiée en
  SQL (lecture seule) le même jour : `collectif_contenus.remplace_le`, `remplace_par` (clé vers
  `collectif_contenus`), `collectif_messages.contenu_id` (clé vers `collectif_contenus`), l'index
  `collectif_messages_contenu_idx`. AVANT elle (vérifié aussi le 14/10) : l'espace montrait tous
  les fichiers reçus ; « Remplacer » et « Citer un de vos envois » répondaient 503 en nommant le
  fichier, sans rien écrire (ni coffre, ni base).
- Rejoué APRÈS la migration (localhost:3000, « Essai technique (Claude) ») : « Remplacer » range
  l'ancien `logo-essai-couleur.png` (`remplace_le` posé, `remplace_par` = le nouveau), la puce
  garde « 4 fichiers » ; un message « Essai de citation (Claude), à ignorer. » cite
  `logo-essai-blanc.png` (`contenu_id` en base), relu après rechargement.
- **Données d'essai posées le 14/10** :
  - « Essai révision (Claude) » : 12 photos de bruit gris dans le dossier « Autre source · Essai
    renommé (Claude) » (envoi, reprise « déjà là », renommage) ;
  - « Essai technique (Claude) » : 4 logos (`logo-essai-*.png`), 3 réponses au mot du dirigeant
    (« Essai de réponse (Claude), à ignorer »), et un aller-retour « Tout sélectionner » /
    « Tout désélectionner » (présélection revenue à 0).
- Le 14/10 vers 13 h 28, Mathias a lui-même fait « Tout sélectionner » sur « Essai révision » :
  781 photos présélectionnées (les 32 qu'il avait choisies à la main sont dedans).
- **Le style « Tout, en vrac » (D24)** : code sur la même branche. **Migration
  `20261017_collectif_composition.sql` ÉCRITE, PAS APPLIQUÉE** (`collectif_magazines.palette_style_id`,
  `typo_style_id`, `doubles_aimes`). Vérifié le 14/10 AVANT elle (« Essai révision ») : le mur se
  lit (les briefs d'avant se lisent depuis `style_id`), et prendre une palette d'un autre style
  répond 503 en nommant le fichier, sans rien écrire.
- `verif-collectif.ts` 517 vérifications, `verif-atelier.ts` 1450, verts le 14/10.

## 14/10/2026 (après-midi) — Édition collective : les rendez-vous dans l'espace (D23, T-148), sur branche

- **Code** sur `feat/collectif-rendez-vous` (issue de `main` après la PR #229). Rien en production.
- **Migration `20261015_collectif_rendez_vous.sql` APPLIQUÉE le 14/10/2026 par Mathias**,
  vérifiée en SQL le même jour : les deux tables, `collectif_editions.interlocuteur_cle`, l'index
  unique `collectif_rendez_vous_creneau_unique` (rendez-vous pris), RLS activée sans policy,
  Mathias et Louis enregistrés SANS agenda ni lien Meet. Avant elle (vérifié aussi) : routes en
  503 qui nomment le fichier, espace sur le lien de la fiche.
- Rejoué après la migration (localhost:3000) : « Essai révision (Claude) » a **Mathias pour
  interlocuteur** (choisi sur la fiche, journal `interlocuteur_choisi`) ; l'espace dit « Un appel
  avec Mathias » et garde le lien de la fiche ; la route des créneaux répond 409
  `agenda_non_relie`.
- **`GOOGLE_AGENDA_COMPTE` absente** (ni Vercel, ni `.env.local`) : à poser par Mathias.
  **`COLLECTIF_MAILS_RDV` absente** : aucun mail de rendez-vous ne part.
- Expéditeur Brevo vérifié (lu le 14/10) : un seul, « Bellajour <contact@bellajour.com> ».

## 14/10/2026 — Édition collective : la révision du 13/10 (PRD §14, T-147), sur branche

- **PR #229 FUSIONNÉE dans `main` le 14/10/2026 à 11:47 (Paris) par Mathias** : elle porte les
  phases 2 à 6 ET la révision (`feat/collectif-revision-13-10`). **`COLLECTIF_OUVERT` est
  toujours absent de Vercel** (vérifié le 14/10 : 76 variables, aucune `COLLECTIF_*`) : tout le
  B2B répond 404 en production, rien ne change pour les visiteurs. L'ouvrir = poser la variable,
  puis redéployer (une variable n'entre en service qu'au déploiement suivant). Déploiement de
  production du commit de fusion `19305a2` : **succès** (Vercel, 14/10) ; contrôlé en ligne le
  même jour : `/`, `/magazine`, `/composer`, `/compte` répondent, `/edition/…` et `/depot/…`
  répondent 404.
- **Migration `20261014_collectif_revision.sql` APPLIQUÉE le 14/10/2026 par Mathias**, vérifiée
  en SQL (lecture seule) le même jour : `collectif_provenances.plafond_par_personne` (integer,
  contrainte `>= 1`), `collectif_messages.document_id` (uuid, clé vers `collectif_documents`,
  `on delete set null`), `piece_jointe_key`, `piece_jointe_nom`, l'index partiel
  `collectif_messages_document_idx`. Avant elle (vérifié aussi le 14/10) : lectures repliées,
  503 `migration_revision_absente` sur un lien plafonné, une citation, une pièce jointe.
- **Rejoué après la migration, le 14/10 sur localhost:3000** : un lien « Essai plafond (Claude) »
  à 5 photos par personne sur « Essai révision », puis un VRAI dépôt de 6 photos : 5 arrivées
  (R2, `collectif/033b0841-…/photos/`), la 6e refusée avec la phrase du plafond ; sur « Essai
  livraison », un message qui CITE la proposition « Vingt exemplaires de plus » et un message
  avec la pièce jointe `tour1.pdf` (R2, `collectif/<id>/messages/`), téléchargée identique à
  l'original. La fiche atelier montre « Document cité » et « Pièce jointe », liens signés.
- **Quatrième édition d'essai : « Essai révision (Claude) »** (id `033b0841-…`, deux magazines,
  collecte ouverte), créée le 14/10 pour la révision. Elle porte : le lien de contribution
  « Équipe Lyon » (sans limite), deux contenus reçus (un logo d'essai, le mot du dirigeant au
  questionnaire), le message « Bonjour, un message d'essai de la révision (Claude). », et le
  brief du **magazine 1 VALIDÉ** (style « Essai technique Claude », palette Essai, beaucoup de
  texte, trois doubles pages, une couverture aimée) ; le magazine 2 n'a pas de style, deux
  couvertures aimées. Aucun mail ne part (phase 7). À archiver quand Mathias l'aura regardée.
- « Essai révision » porte aussi deux liens créés par Mathias en recette (« OUI OUI », « OKAY »,
  sans limite).
- L'édition vierge « Organisation d'essai » n'a pas été touchée : elle reste à Mathias.
- `verif-collectif.ts` 426 vérifications, `verif-atelier.ts` 1450, verts le 14/10.

## 13/10/2026 (fin d'après-midi) — Édition collective : phases 2 à 6 sur UNE branche, testées en local avant fusion

- Décision de Mathias : ne plus fusionner phase par phase ; les phases 2 à 6 s'enchaînent sur
  `feat/collectif-phases-2-a-6`, testées sur `localhost:3006`, fusionnées quand il est satisfait.
  Rien ne change en production entre-temps (`COLLECTIF_OUVERT` absent de Vercel).
- **Phase 2 faite** (T-141) : espace client, tableau de bord, dossier, messagerie.
- **Phase 3 faite** (T-142) : la collecte. Le local de recette passe sur **localhost:3000** :
  c'est la seule origine locale que le CORS du coffre R2 accepte pour un envoi direct (OPTIONS
  testé le 13/10 : 3000 → 204, 3006 → 403).
- **Phase 4 faite** (T-143) : le mur des styles et le brief.
- **Phase 5 faite** (T-144) : le bon à tirer. ⚠️ L'édition d'essai a CHANGÉ D'ÉTAT pour la
  recette : collecte close (13/10, « Clore maintenant »), `nb_propositions_couverture` = 2,
  état « Bon à tirer ». Magazine 1 : tours 1 et 2 publiés (PDF synthétiques ; le tour 2 date
  d'avant le nouvel appariement et dit à tort « 2 nouvelles, 1 retirée »), 2 propositions de
  couverture, la proposition 2 choisie, deux notes envoyées dont une avec réponse ; **laissé
  ouvert** pour que Mathias essaie notes, couverture et validation lui-même. Magazine 2 : tours
  1 à 3 publiés, proposition 1 choisie, **BAT VALIDÉ** le 13/10. Fichiers sur R2 sous
  `collectif/dcf95f15-…/tours/`. Un tour publié est figé par la base : ces tours ne se
  suppriment pas, l'édition s'archive.
- **Phase 6 faite** (T-145) : parler à l'atelier, la livraison. **Seconde édition d'essai
  créée le 13/10 : « Essai livraison (Claude) »** (un magazine, tirage 40, adresse du
  responsable `recette-collectif@bellajour.fr`, aucun mail ne part), menée jusqu'à **« Livrée »**
  : un tour publié, une demande de modification, deux propositions complémentaires (des PDF
  d'essai) acceptées, BAT validé « sans préférence », impression, expédition Colissimo avec le
  numéro fictif `TESTCOLLECTIF01`, livrée. À archiver quand Mathias l'aura regardée.
- **Troisième édition d'essai, VIERGE, créée le 13/10 à la demande de Mathias** pour vivre le
  parcours client depuis le début : « Organisation d’essai » · « Séminaire d’essai », un
  magazine, collecte ouverte jusqu'au 27/10/2026 18:00 (Paris). Réglages d'ESSAI posés par
  Claude (modifiables dans la fiche, aucun n'est une décision) : 30 photos par participant,
  1 000 au total, présélection 40, 24 pages, tirage 50, 2 tours, 2 propositions de couverture,
  2 couvertures aimées ; contenus demandés : logo, programme, mot du dirigeant ; pas de lien de
  rendez-vous. Adresse du responsable `recette-collectif@bellajour.fr` (aucun mail ne part).
- ⚠️ **Le style « Essai technique Claude » est PUBLIÉ** (13/10) pour que le mur de la recette
  ne soit pas vide : il apparaîtra sur le mur de TOUTE édition tant qu'il l'est. Le retirer du
  mur (`/admin/collectif/styles`, « Retirer du mur ») dès que Mathias a publié un vrai style.
  L'édition d'essai a ses deux briefs validés et `couvertures_aimees_max` = 2.
- **Données d'essai de la collecte en production** : 11 photos sur R2 sous
  `collectif/dcf95f15-…/photos/` (8 « Camille Essai », 3 « Studio Essai »), une photo
  présélectionnée et signalée, deux liens de provenance (« Photographe essai », sans plafond),
  plafond client réglé à 8. Tout appartient à l'édition « Essai technique (Claude) ».
- **Données d'essai en production** : l'édition « Essai technique (Claude) » a été RÉCUPÉRÉE
  (désarchivée) pour la recette de l'espace client ; elle porte quatre messages d'essai et un
  « Devis d'essai » (PDF minuscule sur R2, `collectif/<id>/documents/`). Plafond client réglé à 8.

## 13/10/2026 (après-midi) — Édition collective, phase 1 : ouvrir une édition, les styles (T-140), sur branche

- **Code** sur `feat/collectif-phase-1` (PR à fusionner par Mathias) : liste, création, fiche et
  éditeur de styles sous `/admin/collectif`, 7 routes sous `/api/admin/collectif/*`. Toujours
  derrière `COLLECTIF_OUVERT`, toujours absent de Vercel : rien ne change en production.
- **Données d'essai écrites en PRODUCTION** pendant la recette locale (le local lit la base de
  production) : l'édition « Essai technique (Claude) » (`dcf95f15-…`, ARCHIVÉE, ses trois liens
  répondent 404) et le style « Essai technique Claude » (slug `essai-technique-claude`,
  BROUILLON, jamais publié), avec une image sur R2 sous `collectif/styles/essai-technique-claude/`.
  Aucun mail, aucune autre table touchée. À retirer si Mathias le demande.
- **Le local de recette** : `.claude/launch.json` « Next.js prod 3006 collectif »
  (`COLLECTIF_OUVERT=1`), après un `npm run build`. Connexion admin avec le mot de passe de
  `.env.local`.

## 13/10/2026 — l'Édition collective (B2B) : le socle, phase 0 (T-139), EN PRODUCTION

- **Code fusionné** par Mathias le 13/10 (PR #225, commit 31b1590), déploiement de production
  READY sur ce commit ; vérifié sur bellajour.fr : `/` et `/magazine` en 200, `/edition/<token>`
  et `/depot/<token>` en 404. PRD et maquettes versionnés dans le même lot (`docs/produit/PRD-edition-collective.md`,
  `docs/produit/collectif/maquettes/`).
- **Interrupteur `COLLECTIF_OUVERT`** : absent de Vercel à ce jour, donc TOUT le B2B répond 404
  en production (`/edition`, `/depot`, `/admin/collectif`, `/api/admin/collectif/sante`) et la
  table de travail n'affiche pas le lien « Éditions collectives ». Le B2C ne lit cette variable
  nulle part ailleurs.
- **Migration `20261013_collectif.sql` APPLIQUÉE le 13/10/2026 par Mathias** (SQL Editor,
  « Success. No rows returned »), puis **vérifiée en SQL en lecture seule** : 13 tables
  `collectif_*`, RLS activée sur les 13, 0 policy, les 2 triggers (`collectif_tours_fige`,
  `collectif_couvertures_figees`) et leurs 2 fonctions, les 8 contraintes témoins (dont la clé
  de couverture et le verrou des mails), 32 colonnes sur `collectif_photos`, **aucune clé
  étrangère vers `numeros`**. Lue aussi par l'API (PostgREST) avec `etatMigration` : 13
  présentes, 0 absente, 0 erreur. Tables vides.
- **Recette du 13/10** (build servi sur 3005 sans interrupteur, 3006 avec) : 404 réels sans
  l'interrupteur (`curl -I`), écran de migration absente avec `noindex` et `no-referrer` à 1440 et
  375 px, 503 sur l'API, lien admin présent ; `/`, `/magazine`, `/composer`, `/admin/atelier` en
  200 sur les deux. `verif-atelier.ts` 1450 vérifications, `verif-collectif.ts` 151, verts.
- **Prochaine étape** : phase 1 (T-140). Pour voir `/admin/collectif` (« La migration est
  passée »), poser `COLLECTIF_OUVERT=1` sur Vercel et redéployer.
- **Avant le premier vrai client B2B** (PRD §12.2) : plan payant Supabase (sauvegardes) et Vercel
  (Hobby est non commercial) ; le texte du consentement participant (légal).

## 14/10/2026 — facturation atelier EN PRODUCTION, en brouillon, chaînes FR et PT prouvées (T-075, D22)

- **Fusion du site le 12/10** (PR #224) : chaque paiement atelier livemode crée son job.
- **12/10 : premier brouillon FR2026 refusé** (422 « A série não corresponde ao tipo de documento »).
  Cause, lue en GET le 14/10 : l'émetteur envoyait l'`id` général de la série, InvoiceXpress attend
  `current_invoice_receipt_sequence_id` (FR2026 : 6559305 → 6559307 ; FAT2026 : 6316664 → 6316666).
- **Edge Function `emit-invoices` en version 6 le 14/10** (v3 et v4 déployées entre le 08 et le
  13/10 par une main inconnue, sans trace git ; v5 = correctif de série, v6 = liens `web.`).
- **Deux brouillons de test le 14/10, sur accord de Mathias, puis supprimés** : FR2026 11,00 €
  (9,17 + 1,83, IVA20, client livraison France) et FAT2026 52,00 € (2 ex., 42,28 + 9,72, IVA23,
  Consumidor Final). Totaux exacts, aucune série n'a avancé. Lignes de test supprimées en base.
- **Alerte mail testée le 12/10** : reçue sur `contact@bellajour.com` (ne jamais cliquer
  « Unsubscribe », Brevo bloquerait l'adresse).
- **Compte InvoiceXpress** : série par défaut FR2026 et taxe par défaut IVA20, VOULU par Mathias
  (marché surtout français). OSS2026 n'est enregistrée qu'en « PARCIAL ».
- **Secrets** : Vercel `ALERTE_FACTURATION_EMAIL`, `INVOICEXPRESS_ACCOUNT` ; Supabase
  `ALERTE_FACTURATION_EMAIL`, `BREVO_API_KEY`. `INVOICE_AUTO_FINALIZE` ABSENT : tout reste brouillon.
- **Jamais testé** : le passage d'un brouillon finalisé à `emitted` (il faudrait une vraie fatura).

---

## 07/10/2026 — la vente atelier entre en facturation (T-075, D22) : code prêt, déploiement en trois temps

- **Code** sur la branche `feat/facturation-atelier` : `traiterPaiementAtelier` crée un job
  `invoice_jobs` après chaque paiement réussi (livemode, payment intent présent), décidé par
  `src/lib/atelier/facturation.ts` ; Edge Function `emit-invoices` v2 paramétrique ; page
  `/admin/atelier/factures` ; alertes mail Brevo.
- **Ordre de mise en service imposé par Mathias** : (a) migration `20261007_invoice_jobs_atelier`
  appliquée et vérifiée, (b) Edge Function v2 déployée et version vérifiée, (c) seulement
  ensuite la fusion du site. La v1 (en ligne depuis juin, version 1) émet tout job `pending` à
  23 % en série par défaut : elle ne doit jamais voir un job atelier.
- **(a) FAIT le 08/10** sur accord explicite de Mathias : migration appliquée, vérifiée en SQL
  (16 jobs `acompte`/`emitted` intacts avec leurs logs ; 6 `emitted_manual` rattachés à leur
  dossier, FR2026/1 compris ; contraintes de statut et d'origine en place ; 0 job `pending`).
- **(b) FAIT le 08/10** sur accord explicite : Edge Function `emit-invoices` en **version 2**,
  `verify_jwt` conservé, code relu en ligne. Premier passage pg_cron à 08:25 UTC : HTTP 200,
  `autoFinalize: false`, rien à traiter. **(c) la fusion du site attend le feu vert de Mathias.**
- **État de la base au 07/10** : 16 jobs prévente `emitted` (dernier le 24/08), contrainte
  UNIQUE sur `stripe_payment_intent` déjà présente, pg_cron `emit-invoices-worker` actif toutes
  les 5 minutes, Edge Function `emit-invoices` en version 1. Les six ventes facturées à la main
  (FAT2026/19 à 23, FR2026/1) seront inscrites `emitted_manual` par la migration.
- **Secrets à poser** :
  - Vercel (Production et Preview) : `ALERTE_FACTURATION_EMAIL` (obligatoire, aucune valeur
    par défaut), `INVOICEXPRESS_ACCOUNT` (pour les liens de la page admin).
  - Supabase → Edge Functions → Secrets : `ALERTE_FACTURATION_EMAIL`, `BREVO_API_KEY`.
    `INVOICE_AUTO_FINALIZE` NE PAS poser tant que les brouillons n'ont pas été relus ;
    `TVA_FR_NUMERO` à poser le jour où le numéro français est attribué.
- **Pas encore fait** : la liste des séries et taxes InvoiceXpress (GET) n'a pas pu être lue,
  la clé n'existant que dans les secrets Supabase ; l'émetteur résout tout par NOM et part en
  `manual_review` si un nom manque. Le brouillon de test FR2026 attend l'accord de Mathias.

---

## 22/09/2026 — le lien Canva partagé est lu avant d'être publié (T-126, T-127) EN PRODUCTION

**L'incident** : Marjorie a reçu, via sa page `/numero`, le lien court `canva.link/ojxycg4p5x3uugb`
qui mène au design « Réferences » (le tableau d'inspiration de l'atelier), pas au sien
(« Marjorie », `canva.link/r1n5hr0gidmnqc0`). Le mail M5 ne porte pas le lien : la page le sert
depuis `numeros.canva_url`, et personne ne l'avait regardé. Corrigé par Mathias le 22/09 à 10:16 (voir plus bas).

**PR #201 fusionnée le 22/09, déploiement Vercel `0d45f0c` (dpl_2sGcZRzB2u4MgUvUJv2msFBmC8zH)
READY.** À « Publier la maquette » (dry-run ET clic direct de l'action rapide), la route suit le
lien court, lit la page publique `/view` du design chez Canva (deux requêtes, sans clé, 8 s de
délai) et rend le titre dans « Avant de confirmer » ; le rôle de la règle `EXTENSION` de la liste
d'accès décide : COMMENTER passe, EDITOR / VIEWER / NONE / design non partagé (303 vers la
connexion) / adresse sans extension / lien hors Canva sont refusés en 422 sous le champ. Canva
muet passe « non vérifié », en orange. Le titre entre au journal (`canva_titre`) et dans le récit.
⚠️ **Le chemin `/edit` ne dit pas le mode** : le bouton Partager l'écrit même en « peut
commenter ». Prouvé le 22/09 en dry-run sur le build local contre la vraie base : Marjorie →
« Réferences », Merisa → « MERISA - Madeira 2026 », design de travail de Jeanne (non partagé) →
refusé. **Prouvé en production le 22/09 à 10:16** : Mathias a recollé le lien Partager de « Marjorie »
et republié ; « Avant de confirmer » a dit « Ce lien ouvre « Marjorie », en commentaire pour qui
l'a. », et le journal porte `canva_titre: "Marjorie"`. Sa page sert le bon design depuis ;
l'auto-validation repart au 29/09. Mail d'excuse parti à 10:39 (hors système, journal
`mail_manuel`), **reçu deux fois** : Brevo indexe ses événements avec une minute de retard et
j'ai relancé sur un doute. Règle : un mail réel ne se rejoue jamais sur un doute.

## 21/09/2026 (soir, suite) — T-123 EN PRODUCTION

**PR #194 fusionnée par Mathias le 21/09, déploiement Vercel `5cfc8f2` READY, alias `bellajour.fr`
et `www.bellajour.fr` posés (vérifié par l'API Vercel).** La fiche de production lit désormais les
colonnes remplies par le rattrapage (résumé, « Par date », remarques, infobulles) et chaque lot
confirmé sera lu en tâche de fond (`after()`), les lieux au consentement. **Reste à prouver sur le
premier vrai dépôt** : une ligne `metadonnees_lues` au journal du dossier, peu après
`photos_confirmees`, et les colonnes remplies. Si elle manque, regarder les logs Vercel de
`/api/atelier/photos/complete` (le `after()` y écrit ses avertissements).

## 21/09/2026 (soir) — les photos disent quand et où (T-123) : base remplie, code sur branche

**La migration `20260921_atelier_photos_metadonnees.sql` est APPLIQUÉE par Mathias le 21/09**
(13 colonnes vérifiées en SQL par `information_schema.columns`, types conformes).
**`GEOAPIFY_API_KEY` est posée dans Vercel (Production et Preview, vérifié par l'API Vercel) et
dans `.env.local`.** Le rattrapage `scripts/metadonnees-rattrapage.ts` a tourné pour de vrai le
21/09 sur les 6 dossiers non anonymisés : 503 photos lues, 324 datées, 293 avec GPS, 106 appels
Geoapify. Deux dossiers ne savent presque rien d'eux-mêmes (Marjorie : 25 dates et 1 GPS sur 99 ;
Jeanne : 0 sur 100) : ce sont des exports (Snapchat, messageries) qui ont perdu leur EXIF, pas
une panne. Un « best of » sur trois ans coûte 32 appels (lieux éparpillés), un séjour 18 à 36.
**Le code, lui, est sur `feat/photos-metadonnees-lieux`, pas encore fusionné** : la fiche de
production ne montre encore rien de ces colonnes, et les dépôts futurs ne seront lus en tâche de
fond qu'après la fusion. ⚠️ Une variable Vercel ne prend effet qu'au déploiement suivant.
Sonde du 21/09 sur le coffre réel (lecture seule) : 56 JPEG datés et 52 géolocalisés sur 60,
250 ms par photo sur les premiers 512 Ko ; le rattrapage mesure 84 ms par photo à quatre de front.

## 21/09/2026 (matin) — PREMIÈRE COMMANDE CLOUDPRINTER RÉELLE, et la bascule en LIVE

**Cloudprinter est EN LIVE depuis le 21/09 à 08:40 UTC.** Jusque-là, `CLOUDPRINTER_API_KEY` en
Production Vercel était la clé SANDBOX (« My API interface », posée le 01/09). Découvert en
vérifiant le mode avant la première commande, sur demande de Mathias. Il a créé chez Cloudprinter
(Development, API interfaces) une interface « Bellajour production », mode Live, Core API 1.0, et
collé sa clé dans Vercel ; déploiement créé onze secondes après, prêt à 08:43 UTC. Le webhook
(Signals, « Bellajour Production », ex-« Bellajour preview ») pointait déjà vers
`www.bellajour.fr/api/cloudprinter/webhook` depuis le 01/09 : clé inchangée, rien à toucher.
⚠️ **La variable `CLOUDPRINTER_API_KEY` est PARTAGÉE Production + Preview** : la clé live s'applique
aussi aux previews. Aucun test de commande sur une preview tant qu'elle n'est pas scindée en deux
variables (Preview → clé sandbox « My API interface », toujours active chez Cloudprinter).

**Merisa (« Madeira 2026 », PT, 44 p., brillant, 1 ex.) : commandée le 21/09 à 08:54:06 UTC par
Mathias depuis la fiche.** Séquence prouvée au journal : `etat_change` validee → en_production,
`cloudprinter_commande` (référence = id du dossier, `magazine_pb_a4_p_fc`, `cp_ground`), souvenir
généré, puis **`cloudprinter_signal` CloudprinterOrderValidated reçu à 08:54:46** : le webhook live
fonctionne et Cloudprinter a validé la commande. Aucun mail parti (M6 déjà envoyé le 17/09, verrou).
Fichiers du coffre : `couverture-393c6d09.pdf` (2 p., 429,29 × 303, dos 3,29) et
`interieur-6a953fc3.pdf` (44 p., 216 × 303), identiques page à page au dépôt de 08:11 et à l'export
Canva du 19/09 15:21 ; une remarque de bord (page 28, coin, 2,5 mm) acceptée par Mathias.
**À suivre** : signaux ItemProduce / ItemShipped (M7 « en route » avec le numéro de colis) puis
ItemDeliveryCompleted (M7b). C'est la première fois que cette chaîne tourne en réel.

**Vu au passage, puis expliqué (T-122)** : `souvenir_genere` journalisé DEUX fois (08:54:15 et
08:54:31, deux clés R2 différentes, même taille 134 Mo) : la génération du PDF souvenir s'est lancée
deux fois. **Pas d'orphelin** : le premier objet (`38af31be`) est absent de R2, le second passage
l'a lu comme « ancienne clé » et supprimé ; les deux passages ont donc été séquentiels, le second
lancé après 08:54:15. Cause : aucun verrou sur la route, et la fiche, rechargée par le panneau
pendant la fusion, disait « pas encore généré » et invitait à cliquer. Correctif sur la branche
`fix/t122-souvenir-double-generation` (PR #190, fusionnée et EN PROD le 21/09) : verrou dans le journal (`souvenir_demarre` → `souvenir_genere`
/ `souvenir_echoue`, 409 `deja_en_cours`), carte qui dit « génération en cours », second refresh à la
fin de la fusion. Sans migration.

---

## 21/09/2026 — la fiche mesure le fond perdu de chaque page au dépôt (T-121, suite)

**EN PRODUCTION depuis le 21/09 (PR #187, déploiement vérifié : `/pdfjs/pdf.min.mjs` et son worker servis aux tailles exactes).** Après le PUT
d'un PDF d'impression, le navigateur de l'atelier rend chaque page à 100 dpi (pdf.js, servi depuis
`public/pdfjs/`) et la règle pure `bords.ts` dit, par page et par bord, si une photo touche la coupe
sans déborder de 3 mm dans le fond perdu (seuil 2,5 mm, papier = pixels ≥ 254, débord court retenu
seulement sur 2 mm de bord d'un seul tenant). L'écran affiche « Bords contrôlés sur 44 pages :
1 remarque » et la phrase qui dit la page, le bord, l'endroit et la cote. Mesuré sur le build local
avec les fichiers réels de Merisa : couverture 0,5 s, intérieur 44 pages 41,6 s.

**Merisa (« Madeira 2026 »)** : l'export Canva du 19/09 15:21 corrige la page 36 ; il n'a PAS
encore été déposé (dernier intérieur au coffre : 19/09 14:05 UTC). Reste une remarque sur cet
export : page 28, en bas, au milieu, une photo un peu inclinée dont le coin ne couvre pas le fond
perdu sur 2,3 mm de bord (à étirer dans Canva, ou à accepter). La commande Cloudprinter réelle
attend toujours l'accord explicite de Mathias.

**Les 18 et 19/09 (PR #182, #183, #185, #186, EN PROD)** : lien « Voir le PDF préparé » sous
chaque cadre ; intérieur de couverture vierge au dos + 3 mm ; réserve côté couture = le PROPRE bord
de la page étiré (décision de Mathias, jamais la page voisine) ; face reculée de 0,4 mm avant le
pli (les photos Canva débordent la coupe centrale de 0,2 mm, un filet sombre apparaissait).

---

## 18/09/2026 (soir) — la fiche recoupe elle-même les PDF d'impression (T-121)

**EN PRODUCTION depuis le 18/09 au soir (PR #181).** Né du premier dossier réel : l'atelier
produit naturellement un export Canva en doubles pages avec fond perdu et marge de traits, et une
couverture de 420 mm sans dos ; Cloudprinter attend 44 pages simples de 216 × 303 et une feuille
enveloppante de 429,29 × 303 (dos de 3,29 mm pour 44 pages). Le 18/09 la conversion a été faite à
la main ; elle est maintenant dans la fiche.

- **La règle** est pure, dans `src/lib/atelier/decoupe.ts` : nature d'une page d'export (finale,
  simple, double, inconnue) d'après sa TrimBox, plan du bloc (une double devient deux pages, la
  réserve côté couture est le PROPRE bord de la page étiré sur 3 mm, décision de Mathias du 19/09 après
  qu'il a lu les 3 mm de la voisine comme un défaut ; les deux règles donnent le même objet relié) et plan de la couverture (dos inséré
  au milieu en étirant le dernier millimètre de la quatrième, ou dos déjà dessiné, largeur =
  `largeurCouvertureMm`). Harnais : 40 cas sur les cotes réelles de l'export de Merisa.
- **L'assemblage** tourne DANS LE NAVIGATEUR de l'atelier (`preparerPdf.ts`, pdf-lib) au moment
  du dépôt, avant le coffre : mêmes objets, autres cadres, aucune image recompressée. Le fichier
  déposé prend le suffixe « - impression ». Éprouvé sous Node sur les fichiers de Merisa : 0,5 s
  pour 133 Mo, résultat identique au pixel près aux fichiers faits à la main.
- **La transition refuse un fichier faux** : `envoyer_impression` relit chaque PDF du coffre
  (`controlePdf.ts`, partagé avec l'écran de contrôle) et rend 422 sur un format hors specs, un
  mauvais compte de pages ou des tailles différentes, au dry-run comme au vrai clic. Jusque-là,
  le contrôle ne pouvait tourner qu'APRÈS la commande (il lit `impression_fichiers`, écrit par la
  transition) : le récap du dry-run porte désormais les mesures de chaque fichier.
- **Vu par Mathias sur bellajour.fr le 18/09 à 18 h 20** : les deux exports Canva bruts déposés, les deux
  phrases sous les cadres, le récap « Mesuré » ; les fichiers du coffre relus et rendus en images.
- **Lien « Voir le PDF préparé ↗ »** sous chaque cadre après le dépôt (lecture signée une heure,
  rendue par `presign`) : l'atelier ouvre ce que la fiche a fabriqué avant de commander.

## 18/09/2026 — M6 « part à l'impression » part à la commande, plus à la validation (T-120)

**EN PRODUCTION depuis le 18/09 (PR #177, déploiement vérifié : la page de Merisa dit « Validé. Nous préparons l'impression. » sur l'URL de déploiement).** Le premier dossier réel (Merisa,
« Madeira 2026 ») a reçu « votre numéro a quitté l'atelier pour l'imprimeur » le 17/09 à 19:52,
au clic « Tout est bon, imprimez », alors qu'aucune commande Cloudprinter n'existait (ni PDF, ni
référence). Décision de Mathias du 18/09 : le mail part quand le numéro part vraiment.

- **La règle** : `codesPour` (mails.ts) ne rend plus rien en `validee` et rend M6 en
  `en_production` (toujours chaîné sur M5). La route `/api/atelier/valider` garde son appel à la
  relève, qui ne trouve plus rien à envoyer ; l'auto-validation à J+7 non plus. L'écran de
  confirmation de « Envoyer à l'impression » annonce désormais M6 tout seul, puisqu'il est
  dérivé. Harnais : trois cas réécrits.
- **Le texte** : M6 dit « il est entre les mains de l'imprimeur » et le pied annonce le mail
  d'expédition (« dès que le colis est expédié ») au lieu de « dès qu'il part ». La page
  `/numero` en état `validee` dit « Validé. Nous préparons l'impression. » au lieu de « Parti à
  l'impression. » ; « Sous presse. » reste à `en_production`.
- **Merisa** : son M6 est déjà parti et le verrou de `mails_envoyes` (unique dossier + code)
  empêche un second envoi à la commande. Elle ne recevra donc rien de plus avant M7.
- **Effet assumé** : le client qui clique « imprimez » ne reçoit plus de mail dans la seconde ;
  sa page passe à « validé ». Le silence dure jusqu'à la commande, que l'atelier passe à la main.
- **Template Brevo 33 repoussé le 18/09** (`--pousser --seulement M6`, accord de Mathias).
- **Reste à prouver** : sur la première commande réelle, `mail_envoye` M6 juste après
  `etat_change` vers `en_production` dans le journal (pas pour Merisa : son M6 est déjà parti).

## 17/09/2026 (soir) — M0 part quinze minutes après l'écran 4, et seulement sans photo (T-116)

**EN PRODUCTION depuis le 18/09 à 10 h 19 (PR #162).** Décision de Mathias du 17/09 : Merisa
avait reçu « il attend vos photos » pendant qu'elle envoyait ses 92 photos.

- **Le mécanisme** : la relève ne sait pas différer de quinze minutes (D16), donc M0 est
  **programmé chez Brevo** (`scheduledAt`, +15 min) à la création du dossier, et **retiré de la
  file** (`DELETE /v3/smtp/email/{messageId}`) à la première photo confirmée ou au clic
  « Envoyer à l'atelier ». Brevo annonce un aléa de +5 min : M0 arrive entre 15 et 20 min.
  Journal : `mail_programme` (avec l'identifiant Brevo et l'heure), `mail_annule` (avec le
  verdict : retiré, trop tard, échec). Le verrou `mails_envoyes` est posé à la programmation et
  reste posé après annulation.
- **Le texte** : la fin de M0 dit « Vous pouvez les déposer maintenant pour votre composition, ou
  bien reprendre plus tard », et le pied perd « pour toute sa vie ». **Template 38 poussé le
  18/09 à 10 h 51**, sur accord de Mathias (`--pousser --seulement M0`, les autres intacts).
- **Non prouvé sur un cas réel** : que la programmation soit active sur le compte Brevo de
  Bellajour, et que Brevo réponde 404 (et pas autre chose) à l'annulation d'un message déjà
  parti. Le premier dossier réel après fusion le dira : chercher `mail_programme` puis
  `mail_annule` dans son journal. Le code garde le code HTTP brut dans la ligne.
- **Effet de bord assumé** : quelqu'un qui monte des photos sans cliquer « Envoyer » et ferme
  l'onglet n'a plus de M0 (annulé à la première photo) ; son premier mail est M2b le lendemain
  matin, qui dit la bonne chose (« vos photos sont arrivées, il reste le dernier geste »).


## 17/09/2026 — le cockpit de décision EN PRODUCTION, migration appliquée (T-115)

PR #160 fusionnée et déployée ; **migration `20260917_cockpit.sql` appliquée le 17/09 via le MCP Supabase
sur accord explicite de Mathias** (son passage à la main n'avait rien créé : vérifié en SQL avant, les trois
objets vérifiés après). Le job a tourné : une seule commande au journal (payée le 17/09 à 11 h 02), aucune
semaine complète, donc aucune ligne encore ; la première tombe le lundi 21/09 à 6 h UTC. Le verdict dit
« Observation, aucune semaine complète agrégée » et c'est exact. `scripts/cockpit-agreger.ts` relance le
job à la main et affiche ce qu'il a écrit. Reste à Mathias : régler les curseurs, poser l'origine du
dossier payé.

Le texte d'origine de cette entrée, écrit avant la migration : L'écran `/admin/atelier/cockpit` répond à « quand faut-il avoir lancé le
développement pour ne pas saturer l'atelier ? » à partir d'un agrégat hebdo (`weekly_metrics`) écrit
par un job du lundi (cron Vercel 6 h UTC, idempotent) et d'hypothèses réglées aux curseurs
(`cockpit_settings`). **Rien ne fonctionne tant que `20260917_cockpit.sql` n'est pas appliquée** :
l'écran le dit, les routes répondent 503, le job aussi. Aucune écriture ne se replie.

Trois choses que le brief laissait ouvertes, tranchées comme suit et à confirmer par Mathias :
- **chaud/froid** = bouton sur la fiche (`numeros.origine`), fondateur chaud d'office, inconnu
  compté à part et rendant le socle non fiable ;
- **la marge mesurée n'existe pas** : aucun coût d'impression par commande n'est enregistré (le
  devis journalisé ne porte que le port). Le cockpit retient `marge_defaut` et le dit ;
- **les défauts des curseurs** (10 froides/sem, 8 + 2 semaines, 10 000 €, 50 %, 20 €, 20/mois) sont
  des points de départ, signalés « jamais réglés » jusqu'au premier enregistrement.

Le prototype HTML cité par le brief n'a été trouvé nulle part : l'écran suit les formules du brief
et le style de `/metriques`. `/admin/atelier/demo/cockpit` le montre sur une série inventée.

## 17/09/2026 — l'ordre des photos est celui du client (T-114)

**Question de Mathias : « les photos qu'on reçoit sont-elles dans le bon ordre ? » Non, et c'est
corrigé.** Le navigateur posait un rang à chaque photo choisie mais ne l'envoyait pas ; le serveur
numérotait à l'arrivée des déclarations, c'est-à-dire dans l'ordre où la réduction FINISSAIT
(trois voies en parallèle, un HEIC jamais réduit passait devant). La fiche admin et le ZIP
(« 01- », « 02- ») trient sur ce rang : l'atelier voyait un ordre que le client n'avait jamais vu.
Depuis T-114 : le rang du choix part avec la déclaration et le serveur l'écrit tel quel
(`rang.ts`, pur, 19 cas au harnais) ; les ajouts d'une seconde session se rangent derrière le
coffre (la déclaration attend jusqu'à 3 s que `/api/atelier/numero` dise où il commence) ; le tri
lit `ordre`, puis `created_at`, puis `id`. **Aucune migration.** Reste connu : deux appareils
déposant en même temps peuvent produire deux rangs égaux, rangés alors par date d'arrivée.
Les dossiers déjà en base gardent leur rang d'avant : rien n'est renuméroté rétroactivement.

## 16/09/2026 (après-midi) — LE LANCEMENT : le mail C0 est parti aux treize fondateurs

**Envoyé le 16/09 à 15:19 (Paris)** par `scripts/inviter-fondateurs.ts --vraiment`, après un
test sur l'adresse de Mathias à 15:17 (« reçu, c'est bon »). **13 remis sur 13** (Brevo, aucun
rejet, Hotmail/Yahoo/Orange compris). Mathias (nº2) l'a reçu deux fois (test + campagne).
Le C0 a été refondu le matin même (PR #152, template Brevo 44 repoussé, borné à C0) : sujet
« L'atelier est en ligne », image d'en-tête (les magazines de l'accueil, champ facultatif `hero`
de la maquette, absent des quinze autres mails dont le HTML est identique à l'octet près), bouton
« Composer mon magazine », lien inchangé vers `/compte/bienvenue?e=` (sans expiration).

**État à 15:45** : ouverts par Merisa (nº5), Klervie (nº13) et Mathias ; Merisa a cliqué et demandé
son lien à 15:28 (C2 remis chez Hotmail à 15:29, pas encore ouvert). Aucune connexion ni dossier
de fondateur ce jour. Les dossiers de test de Mathias (« Test math 16/09 », « Test vendredi
LYON ») sont supprimés : **plus aucun dossier sous son adresse.** Le prochain point : le 17/09
au matin ; relance un par un (`--seulement <email>`) dans deux ou trois jours pour les non-ouverts,
sur accord de Mathias.

**Deux portes réparées le jour même (PR #153, en production à 15:33)**, trouvées sur le compte
de Mathias (journal auth : `422 same password` puis `403 token not found`) :
1. « Créer mon compte » sur une adresse déjà inscrite envoie désormais C2 au lieu de rien
   (`envoyerC1Inscription` → `compteExisteDeja` → `envoyerC2Reinitialisation`) ; réponse HTTP
   inchangée, anti-énumération conservée. Prouvé en local sur l'adresse de Mathias
   (`generate_link` signup 422 puis recovery 200, envoi coupé par `ATELIER_MAILS_COUPES`).
2. Retaper son mot de passe actuel sur `/compte/reinitialiser` affiche « C'est déjà votre mot de
   passe actuel, connectez-vous avec » (`meme_mot_de_passe`) au lieu d'« essayez-en un autre »,
   qui menait droit sur « lien déjà servi » (le lien est dépensé par `verifyOtp` avant `updateUser`).
   Non rejoué de bout en bout : il faudrait taper le mot de passe existant d'un vrai compte.

**Vérifié en base le 16/09** : les 12 comptes pré-créés le 07/09 portent l'empreinte d'un mot de
passe VIDE (Supabase hache la chaîne vide à la création sans mot de passe) : le cas « même mot
de passe » leur est impossible. Seuls Mathias (Google + mot de passe) et Merisa (connectée le
10/09) ont un vrai mot de passe. La page de bienvenue porte déjà « J'ai déjà mon mot de passe ».

`scripts/supprimer-dossiers.ts` accepte `--titre "…"` (PR #154) pour ne jeter qu'un dossier.

---

## 16/09/2026 — le modèle de prix v3 : grille HT, zones de port, exemplaires — EN PRODUCTION

**En production depuis le 16/09 (PR #145, fusionnée par Mathias ; PR #131 embarquée et fermée).**
Les deux migrations `20260911_atelier_finition.sql` et `20260916_atelier_exemplaires_prix_ht.sql`
ont été appliquées par Mathias le même jour, APRÈS la fusion (quelques minutes de fenêtre : les
colonnes vérifiées présentes en base ensuite). **Vérifié en production le 16/09** : `/livraison`
répond, `/magazine` affiche « Dès 24 € » et « Livraison offerte dès 50 € » ; sur le dossier de
test « Test vendredi LYON » (fondateur nº2, 36 p., prix gelé 39 €), 3 exemplaires par l'API
publique → la page affiche 39 + 27,30 + 19,50, « Vous économisez 31,20 € », port offert
fondateur, crédit −30 €, total 55,80 € ; **Mathias a ouvert la page Stripe LIVE et a vu les
trois lignes, sans payer** (« c'est tout bon pour le test Stripe »). Le dossier a été remis à
1 exemplaire et réarchivé. Klervie (41 €) et Marjorie (47 €) gardent leur prix gelé.

**Ce que la branche porte (tableur « Prix & Marge v3 » de Mathias du 15/09, validé par Louis) :**

| Ce qui change | Où |
|---|---|
| Grille HORS TAXES, 24 à 60 pages, dos carré seul (l'agrafé archivé) ; TTC = HT × TVA du pays arrondi à l'euro (24 p. : 24 € FR, 25 € PT, 24 € DE, 20 € US) ; la colonne France du tableur reproduite au centime par le harnais | `grille.ts`, `pays.ts` (`TAUX_TVA_PAYS`), `archive/grille-ttc-unique-2026-09/`, `archive/agrafe-2026-09/` |
| Le HT se gèle avec le TTC (`prix_ht_centimes`) ; le TTC se recalcule quand le client change de pays | `prix.ts` (`ttcPourPays`), `transitions.ts`, `/api/atelier/livraison` |
| Le pays REVIENT à l'écran 4 (retiré le 11/09 : le prix en dépend désormais) | `questionnaire.ts`, `Screen4Contact.tsx`, `/api/atelier/numero` |
| Zones de port TTC : A 5 € (FR DE ES NL PL BE AT CZ HU ; GB suspendu D21), B 13 € (IT IE SE DK RO LU PT FI GR US), C au devis du jour ; offerte dès 50 € de magazines ; le BRUT gelé, le seuil rejoué à la lecture ; plafond archivé | `livraison.ts` (`ZONES_PORT`, `FRANCO_CENTIMES`, `portClient`), `archive/livraison-plafond-2026-09/` |
| 1 à 10 exemplaires sur le bon de commande, 2e −30 %, suivants −50 % ; une ligne Stripe par rang ; `count` Cloudprinter | `exemplaires.ts`, `numeros.quantite`, `CasesEtCommande.tsx`, `checkout/route.ts`, `impression.ts` |
| États-Unis et Brésil ouverts (indicatifs +1, +55) ; **Royaume-Uni SUSPENDU (D21, 01/10)** ; CH, NO, US, BR à 0, douane au client ; territoires hors TVA UE non desservis (`estTerritoireHorsTvaUE`) | `pays.ts`, `impression.ts` |
| Papier intérieur **suit la finition depuis le 21/09** : `pageblock_130mcg` (gloss) sous une couverture brillante, `pageblock_130mcs` (silk) sous une mate — un mat français coûte 2,76 € HT de port de plus (9,22 au lieu de 6,46, re-devisé le 16/09), accepté par Mathias ; `SHIPPING_LEVEL = cp_ground` | `impression.ts` (`PAPIER_INTERIEUR_PAR_FINITION`) |
| CGV v4.0 FR/PT/EN (4.1 HT + TVA du pays, 4.3 OSS, 4bis.2 le fonctionnement complet de l'atelier, 4bis.10 exemplaires, 4bis.11 livraison, délais 10 jours = 3 ouvrés + 3 à 7, annexe dérivée) ; page `/livraison` (+ `/pt`, `/en`) ; remboursement v3.1 (remboursement Atelier port compris) ; mentions v1.1 (zone) | `src/app/legal/content/*`, `src/app/livraison/`, pieds de page, sitemap |
| Le repli d'écriture retire UNE colonne à la fois (celle que PostgREST nomme) ; les mails ont un repli intermédiaire sans les colonnes du 16/09 | `transition/route.ts`, `mails.ts` |

**Vérifié en local le 16/09** (dossier de test `test-prix-ht@example.com`, supprimé ensuite) :
écran 4 avec 32 pays, France présélectionnée ; publication 36 pages FR → 41 € TTC, 3400 HT,
zone A 5 €, devis gloss Colissimo 6,46 € HT ; bon de commande « plus que 9 € et la livraison est
offerte », total 46 € ; changement de pays → Portugal : 42 €, 13 €, total 55 € ; session Stripe
TEST créée à 55 € (`allowed_countries = [PT]`, « Livraison suivie, Portugal », métadonnées
`quantite`, `livraison_zone`), non payée ; `PATCH quantite=3` rend un 500 franc tant que la
migration manque, `quantite=11` un 400. tsc, lint (0 erreur), build verts ; harnais 1018 ok.
**Non vérifié** : le sélecteur d'exemplaires et les trois lignes Stripe sur une base migrée
(impossible avant la migration) ; les captures d'écran (le volet navigateur restait masqué).

**M3, M3b et M10 disent la livraison offerte (16/09, 11:11)** : « Offerte dès 50 € de magazines :
le deuxième exemplaire est à moins 30 %, les suivants à moins 50 % », seulement quand le port est
facturé. Templates 28, 31, 40 mis à jour par Mathias (`--pousser --seulement M3,M3b,M10`) ;
phrase relue dans Brevo par l'API ; les nombres sont LUS dans `livraison.ts` et `exemplaires.ts`
par `scripts/mails-atelier.mjs`, jamais recopiés.

**Le Royaume-Uni est SUSPENDU (D21, 01/10/2026)** : l'immatriculation TVA britannique est
obligatoire dès la première vente de moins de 135 £, sans seuil, donc encaisser 20 % en attendant
n'était pas tenable. D18 est close sans avoir servi — zéro vente britannique en base. La
destination n'apparaît plus nulle part, aucun prix ne se calcule pour elle, et les textes légaux
ne l'annoncent plus. Réactiver = retirer `GB` de `PAYS_SUSPENDUS`, après décision explicite
d'immatriculation.

**Les territoires hors zone TVA de l'UE ne sont plus desservis (01/10/2026)** : Canaries, Ceuta,
Melilla, DOM-COM, Åland, Helgoland, Büsingen, Livigno, Campione, Mont Athos. Le pays seul ne les
distingue pas, le contrôle se fait sur le CODE POSTAL de l'adresse Stripe, donc APRÈS le paiement :
annoncé avant, constaté après (journal, bandeau admin, refus avant l'imprimeur), remboursement
manuel. Monaco (98000) est explicitement exclu de la règle des 98.

**`automatic_tax` est COUPÉ chez Stripe (01/10/2026)** : la facture qui fait foi est la fatura
certifiée, pas le reçu Stripe. Le TTC encaissé n'a pas changé (Stripe calculait déjà 0 €), et
`tax_behavior: "inclusive"` reste pour que le défaut `exclusive` n'ajoute jamais de taxe par-dessus.
Le taux de la fatura se calcule sur le code postal (`tvaFacture.ts`), **non branché**, taux
régionaux portugais à confirmer par le comptable.

**Ce qui attend Mathias** : la confirmation comptable des taux Madère / Açores et des plages de
codes postaux ; l'architecture de facturation (T-075). Les `.docx` v4.0 sont faits (`scripts/legal-docx.ts`, 15 fichiers). Le relevé complet des
coûts de zone C, du pas de pagination et des délais Cloudprinter est dans
`docs/reference/SPECS-CLOUDPRINTER.md` (section du 16/09).

---

## 15/09/2026 (soir) — le client choisit son style de couverture

**En production sur bellajour.fr**, PR #143, vérifié sur le site réel et non en local.

| quoi | où | preuve |
|---|---|---|
| **Neuf modèles de couverture choisissables** à l'écran 3 du questionnaire, avec leur lettrage d'origine | `coverModels.ts`, `Screen3Titre.tsx`, `composer.css` | neuf visuels servis en 200 sur bellajour.fr, aucun cassé |
| Les cinq couvertures de l'accueil rejoignent la grille, servies depuis `accueil/` — **pas un pixel dupliqué** | `coverModels.ts` (`image` porte son dossier, `largeurs` par modèle) | un test interdit tout visuel ou identifiant en double |
| **« Aucune préférence » hors de la grille**, jamais masquée par un défilement | `.at-aucun` | vue sans défilement à 1440 et 375 px |
| Le rapport des aperçus passe de **2/3 au A4 réel** (1/1,414) | `composer.css` | mesuré 0,7072 à l'écran |
| Les modèles **en grand à droite** sur ordinateur (201 × 284 px, boîte qui défile seule), **rail au pouce** sur téléphone (150 px) | `composer.css` | la page ne bouge pas pendant qu'on parcourt la boîte |
| Le choix **remonte sur la fiche du dossier** : « Souhaite plutôt « Lisbonne » » ou « Aucune préférence — proposition libre » | `route.ts` (liste blanche), `donnees.ts`, `Fiche.tsx` | cookie admin forgé, quatre fiches de démonstration |
| Migration `20260915_composer_modele_couverture.sql` **appliquée par Mathias** | `numeros.modele_couverture` | colonne vérifiée : `text`, nullable |

⚠️ **Le « 26 » a changé d'adresse** (`modele-mon-annee-grand`), et c'est obligatoire : Mathias a
demandé la grande variante, donc le fichier change de CONTENU. Sous le même nom, `next.config.ts`
(`max-age=86400` sur tout `/images/`) aurait servi l'ancienne image pendant vingt-quatre heures.

⚠️ **Le titre vivant existe, et il est DÉBRANCHÉ.** Le titre du client s'écrivait en direct sur
chaque couverture, à la place, à la police et à la couleur relevées pixel à pixel en superposant
la version titrée et la plaque nue de chaque master. Trois dispositions, une règle de découpe
équilibrée, trois polices (Interlope OFL, Bodoni Moda, Archivo Black). Mathias l'a débranché le
15/09 : « le titre ne change pas, tu mets juste les visuels qu'on a avec les titres. » Tout est
dans `archive/titre-vivant-composer/` avec sa marche à suivre. `coverModels.ts` garde les mesures.

⚠️ **Rappel de licence** : `assets/typo/` ne peut pas être servi en webfont sans vérifier
`LICENCES.md` — sur 136 fichiers, **76 interdisent la redistribution**, et servir une police EST
une redistribution. Seules Interlope (OFL) et les polices Google Fonts ont été utilisées.

---

## 15/09/2026 : tous les visuels du site sont remplacés (PR #138 → #141)

**En production.** Quatre fusions : #138 le chantier, #139 le filet des couvertures sombres,
#140 deux adresses empoisonnées, #141 la vignette de partage.

**Ce qui a changé à l'écran.** Le header de l'accueil est une **photographie des magazines
imprimés**, en deux cadrages choisis sur l'orientation de la fenêtre (portrait sur téléphone,
paysage sur ordinateur) — il n'est plus un décor : `aria-hidden` est retiré et il porte un vrai
texte alternatif. La bande de la page 04 compte **six vraies couvertures Bellajour**. Le numéro de
la page 07 est la couverture « Rio », dépouillée de ses calques d'effet. Sur `/magazine`, le
masthead dit « LE MAGAZINE », le collage tient trois visuels **au format exact de leurs fichiers**
et la maquette de double page est devenue **une seule image** avec son pli central.

**Fabrication.** `scripts/images-v2.mjs` lit les masters de `design-explorations/visuels-v2/`
(hors git) et écrit `public/images/v2/` : **49 fichiers, 4,6 Mo servis pour 209 Mo de masters**.
Les noms sont parlants (`couverture-lisbonne-640.webp`, plus `a08-600.webp`). Il convertit le
HEIC par `sips` — **le script exige donc un Mac** dès qu'un master vient d'un iPhone.

**SEO et performance.** Plan de site avec `images:` sur les deux pages indexables. Vignette de
partage = **un fichier**, plus une route qui la fabriquait. Image produit du JSON-LD : 450 →
1600 px. Signature de la barre : 320 px servis pour **60 peints**, corrigée. Trois logos sans
`width`/`height` (décalage de mise en page) corrigés.
AVIF **mesuré à 17 % de gain et écarté** : il coûte un `<picture>` par image et un second endroit
où le miroir `preload`/`srcSet` peut se désynchroniser.

**Ménage.** 15 images dans `archive/images-v1/`, `opengraph-image.tsx` dans
`archive/opengraph-genere/`, chacun avec son README. **Playfair Display n'est plus chargée nulle
part.**

### Trois pièges rencontrés, et ce qu'ils coûtent à qui les ignore

1. **Un 404 sur `/images/` est mis en cache un jour.** `next.config.ts` pose
   `max-age=86400` sur tout `/images/:chemin*`, **y compris les réponses d'erreur**. Sonder une
   adresse d'image en production **avant** la bascule du déploiement la fige en 404 pour 24 h, et
   le déploiement suivant ne purge pas (relevé : `x-vercel-cache: HIT`, `age: 1502`). Deux images
   ont dû changer de nom (600 → 640, 1920 → 1792). **Pour savoir si un déploiement est passé, on
   interroge le HTML de la page, jamais l'adresse d'une image.**
2. **`sips` laisse une étiquette d'orientation périmée.** Il applique la rotation EXIF aux pixels
   mais recopie le tag ; `sharp.rotate()` l'applique une seconde fois. La vignette de partage est
   sortie **tête en bas**, sans un mot dans le journal. Les masters du header portaient
   `orientation = 1` et n'avaient rien montré : **l'absence de symptôme sur un fichier ne prouve
   rien pour le suivant.**
3. **Un `<picture>` casse les sélecteurs en enfant direct.** `.h-plein > img` ne trouvait plus
   l'image devenue petite-fille : elle perdait `object-fit` et s'affichait à sa taille naturelle,
   1920 px dans un cadre de 1440. **Rien ne débordait** — le cadre est en `overflow: hidden`.

### Ce qui reste, et qui attend Mathias

- **BJ-M07**, l'image produit du JSON-LD, est le **doublon exact** de la double page, pas la
  photographie de l'objet imprimé. Gardé en point le 15/09, volontairement non traité (T-085).
- **BJ-P02**, vignette propre à `/magazine` : non livrée, les deux pages partagent la même.
- **Les pages légales n'ont aucune vignette** (piège D6 : Next remplace `openGraph` au lieu de le
  fusionner). C'était déjà le cas avant, vérifié en production.

---

## 14/09/2026 : la table de travail se lit, et les dossiers de test se rangent (PR #132, #133)

- **Boîte du jour « Depuis hier »** et colonne **« Prochaine étape »** sur `/admin/atelier` (T-112,
  PR #132, en prod le 14/09) : ce qui est entré, et à qui est la balle. `urgence.ts` inchangé.
- **Archiver, récupérer, supprimer définitivement** un dossier depuis sa fiche (T-113, PR #133, en
  prod le 14/09). **Migration `20260914_atelier_archive.sql` APPLIQUÉE le 14/09** sur accord de
  Mathias, colonne et cache PostgREST vérifiés. Aucune suppression réelle exercée : premier usage
  réel à faire par Mathias sur un dossier de test.
- **PR #131 (références produit, pelliculage, CGV v3.2) et sa migration `20260911` : GELÉES**, redit
  par Mathias le 14/09. Ne pas appliquer la migration seule.

## 11/09/2026 — le premier vrai client est en ligne (PR #113 → #125)

**Klervie (fondatrice nº13) a reçu son aperçu à 13:38 et l'a ouvert à 13:39.** C'est le premier
parcours réel de bout en bout depuis l'ouverture de l'Atelier. Treize PR le même jour.

### Le dossier de Klervie, tel qu'il est parti
38 pages, 41 € (grille du 10/09), livraison posée à 0 € par Mathias (fondatrice, port offert,
CGV art. 5), France, M0 à 12:00, M1 à 12:14, M3 à 12:38. Mail remis en **2 secondes**, ouvert en
6, cliqué en 25.

### Ce que le test complet de Mathias a prouvé avant elle
42 pages → 44 €, **devis Cloudprinter réel** pour la France (11,06 € TTC gelé), les trois mails,
et la page Stripe ouverte. ⚠️ La session était `cs_live_` : le site encaisse pour de vrai, un
test mené jusqu'au bout débiterait une carte. Mathias s'est arrêté avant. Dossier supprimé après.

### Livré ce jour
| quoi | où | preuve |
|---|---|---|
| Aperçu client en PLANCHE (sections « Laquelle préférez-vous ? » et « Les doubles pages », cartes première A4 + planche entière, doubles en grille, loupe) | `Apercu.tsx`, `formatVisuel.ts`, `numero.css` | mesuré sur le dossier réel de Klervie à 375 et 1280 ; carrousel archivé |
| Choix de couverture CLAIR : bouton par carte, « Votre choix », « Sans préférence, je vous fais confiance », confirmation ; visible côté atelier (fiche datée, tag de liste, brief) | `Apercu.tsx`, `apercu.ts`, `donnees.ts`, `brief.ts` | harnais + DOM |
| Format du visuel détecté sur les dimensions réelles (seuil 1,15) : une couverture seule n'est plus découpée comme une planche | `formatVisuel.ts` | harnais, 6 cas |
| Zone de livraison EUROPE (UE 27 + CH, NO ; GB suspendu depuis D21), TVA par pays, indicatifs téléphoniques (l'Italie garde son zéro) | `pays.ts`, `livraison.ts`, `impression.ts` | devis réel Allemagne (DHL 6,10 € HT) |
| Le client choisit son pays sur sa page quand l'atelier ne le connaît pas ; le questionnaire ne le demande plus | `/api/atelier/livraison`, `Screen4Contact.tsx` | décision de Mathias : « le Stripe suffit » |
| Le panneau de publication garde son brouillon (local, par dossier) | `brouillonPanneau.ts` | harnais |
| Téléphone éditable dans la fiche admin | `/api/admin/atelier/telephone` | DOM |
| Un dossier disparu ne bloque plus le questionnaire ; le bouton Retour ne quitte plus le site ; chaque changement de page repart du haut | `Composer.tsx`, `draft.ts`, `HautDePage.tsx` | défauts reproduits AVANT correction, puis mesurés |
| Garde-fou des envois (`ATELIER_MAILS_COUPES`) dans les deux chemins | `src/lib/envois.ts` | coupé : aucun appel ; ouvert : l'appel part |
| « hors livraison » sous le prix d'appel de /magazine, offre publique bornée à 50 pages | `content.ts`, `grille.ts` | relevé Rosemood/Cewe/Photobox |

### Ce qui reste ouvert, et c'est court
- **T-106** : la politique de livraison (plafond, tarif fixe ou port compris). Le client paie le
  devis complet tant que rien n'est posé. Décision de Mathias avec Louis.
- **T-107** : le délai de remise des mails chez Brevo, INTERMITTENT. Caractérisé le 21/10 sur
  90 jours : médiane 1 s, 7,4 % au-delà d'une minute, seulement vers Gmail et Microsoft, par
  épisodes sur UNE IP partagée de Brevo (Gmail la freine). Mesure : `scripts/delais-brevo.ts`.
- Deux incidents du jour, tous deux réparés et documentés : un script de recette a envoyé un vrai
  M0 (T-108, fermé, garde-fou posé), et la suppression des dossiers de test du matin avait laissé
  un jeton mort dans le navigateur de Mathias (corrigé, PR #121).

---

## 10/09/2026 — la grille par nombre de pages (PR #99 → #103)

**Mathias a livré la grille finale** (tableur du 10/09, seule la colonne « Prix client TTC » entre
dans le dépôt ; coûts et marges restent chez lui) et trois décisions : la livraison est
**facturée en sus par devis Cloudprinter** (avec un plafond à poser), le prix est **gelé** sur le
dossier, et la page produit ne garde que l'accroche. Six PR le même jour, toutes en production.

| ce qui est branché | où | preuve |
|---|---|---|
| Un prix TTC par pagination exacte : 20 p. = 25 €, puis 24 → 60 p. par pas de 2, de 27 à 59 € | `src/lib/atelier/grille.ts` (source unique, tout en dérive) | harnais : forme de la table, bornes, reliure |
| Prix GELÉ à la publication de l'aperçu : `prix_centimes`, `livraison_centimes`, `livraison_niveau`, `pays_livraison` | migration `20260910_atelier_prix_gele.sql`, `centimesDuDossier` (prix.ts) | **migration APPLIQUÉE — vérifié en base le 11/09** (les quatre colonnes existent). Cette ligne a dit le contraire pendant une journée : le code marchait des deux côtés (42703 / PGRST204), donc rien ne le démentait à l'écran |
| Pays de livraison demandé à l'écran 4, exigé à la publication | `pays.ts`, `questionnaire.ts`, `Screen4Contact.tsx`, `PanneauAction.tsx` | vu à 375 px ; `pays_livraison_divergent` au journal si l'adresse Stripe diffère |
| Fondateur rattaché à la main (email différent de la prévente) | `/api/admin/atelier/fondateur-rattacher`, `numeroFondateurDuDossier` | harnais (le dernier rattachement gagne) ; jamais éprouvé contre Stripe |
| Livraison par devis `prices/lookup` à la publication, HT → TTC au taux du pays (règle commerciale, à valider), plafond `LIVRAISON_PLAFOND_CENTIMES = null`, niveau d'expédition gelé et repris par la commande | `livraison.ts`, `cloudprinter.ts` (`devisLivraison`), `transition/route.ts`, `impression.ts` | fixtures réelles `scripts/fixtures/cloudprinter-devis*.json` ; harnais |
| Stripe : `shipping_options` fixe au montant gelé, `allowed_countries = [pays]`, port à 0 « Livraison offerte, fondateur » quand le crédit s'applique, description « impression comprise » | `api/atelier/checkout/route.ts` | aucun paiement de test réel passé le 10/09 |
| Bon de commande à quatre lignes (numéro, impression comprise, livraison, crédit, à payer), mails M3/M3b/M10 avec `LIVRAISON`, `LIVRAISON_OFFERTE`, `TOTAL` | `CasesEtCommande.tsx`, `mails.ts`, `scripts/mails-atelier.mjs` | **templates Brevo NON POUSSÉS** : `verif-mails-brevo` signale l'écart tant que Mathias ne lance pas `--pousser` |
| CGV v3.2 FR/PT/EN : prix selon la pagination, livraison en sus, annexe dérivée de la grille, **couverture SOUPLE (l'art. 3.1 disait « rigide » depuis toujours), papier nommé, finition au choix** | `src/app/legal/content/cgv.ts` | annexe relue à l'écran sur `/cgv` le 11/09 ; `legal-source/*.docx` en retard de deux versions |
| Références d'impression arrêtées : intérieur `pageblock_130mcs`, couverture `cover_250mcs`, pelliculage **au choix du client** (`finish_gloss` / `cover_finish_matte`), sans supplément | `impression.ts` (`PAPIER_INTERIEUR`, `FINITION_OPTION`), `numeros.finition`, `CasesEtCommande.tsx` | relevé `products/info` + `prices/lookup` du 11/09 (`SPECS-CLOUDPRINTER.md`) ; harnais ; bon de commande relu à l'écran sur un dossier réel |
| Géométrie du dos calculée depuis le papier, et la largeur d'une couverture enveloppante enfin JUGÉE au contrôle PDF | `dosMmPourPages`, `largeurCouvertureMm`, `verdictTaillePage` (4ᵉ argument), `PanneauAction.tsx` | harnais : 24 p → 2,40 mm · 32 p → 2,87 · 50 p → 3,93, les valeurs de la doc Cloudprinter |
| Page produit : accroche « Dès 25 € » + phrase, les trois encarts archivés | `Kiosque.tsx`, `pdp.css`, `archive/pdp-trois-formats/` | 375 × 667 : bouton dans le premier écran ; 1280 : prix visible |

### Ce que le devis réel a appris (clé sandbox de `.env.local`)

- `cp_saver` (l'ancien `SHIPPING_LEVEL`) **n'est pas proposé** : FR/32 p. → `cp_ground` Colissimo
  9,216 € HT, `cp_fast` 9,756, `cp_limited` 12,936 ; BE/20 p. → `cp_ground` UPS 12,45 € HT seul.
  D'où le niveau gelé sur le dossier et repris tel quel par la commande.
- Le tableur estimait 5 € HT de port : le réel est deux fois plus. **Le plafond pèsera lourd.**
- La `vat` renvoyée n'est pas celle du pays (20 % FR, 0 BE) : le TTC client est une règle à nous.
- Les clés Production Vercel sont toujours celles du sandbox (01/09) : les devis aussi.

### Ce qui attend Mathias

1. ⚠️ **Appliquer `20260911_atelier_finition.sql` AVANT de déployer** (colonne `numeros.finition`).
   C'est la seule migration du dépôt dont l'ÉCRITURE ne se replie pas, et c'est voulu : un repli
   ferait imprimer brillant à qui a cliqué mat, en silence, sur un objet fabriqué. Sans elle, le
   choix de finition rend un 500 (les logs nomment la migration) ; tout le reste de la page
   fonctionne, et les dossiers partent en brillant comme avant. Après l'avoir passée, vérifier
   que la colonne se remplit VRAIMENT en cliquant « Mate » sur un dossier de test — le revers du
   repli a déjà mordu deux fois.
   (`20260910_atelier_prix_gele.sql` est appliquée : vérifié en base le 11/09.)
2. Le plafond de livraison (`LIVRAISON_PLAFOND_CENTIMES`, `src/lib/atelier/livraison.ts`).
3. La règle HT → TTC de la livraison (`TAUX_TTC_LIVRAISON`), avec le comptable.
4. Pousser M3, M3b, M10 vers Brevo ; retoucher M4 (non versionné) dans Brevo.
5. `legal-source/*.docx` v3.1 et la relecture PT.
6. Deux règles commerciales : le surplus du crédit de 30 € sur 20 à 28 pages (perdu aujourd'hui),
   et le port offert au fondateur seulement sur la commande qui consomme le crédit.
7. Les dossiers en `apercu_pret` publiés AVANT le 10/09 (M3 leur a dit « livraison comprise ») :
   les corriger via « Corriger l'aperçu » avec une livraison à 0, sinon leur checkout refuse.

---

## 08/09/2026 — la séance « on finit tout » (PR #83)

**Neuf tickets fermés, deux ouverts et fermés le jour même, zéro bloquant réel au backlog.**

### ⚠️ Une fuite de mails, ouverte du 01/09 au 08/09

Trouvée en vérifiant une image de mail, pas en la cherchant. Chaîne établie maillon par maillon :

    /ambassadeurs (200, formulaire vivant)
      -> POST /api/ambassadeur/register
      -> ajout a la liste Brevo 3   (BREVO_WAITLIST_LIST_ID = "3")
      -> declencheur de l'automation ACTIVE « Waitlist - Sequence W2 W3 »
      -> J+2 « presentez Bellajour a vos proches », J+4 « Ce que vous allez tenir »

Deux mails annonçant des **préventes closes depuis le 01/09**. Coupée en trois endroits
indépendants, chacun suffisant :

| verrou | état |
|---|---|
| automation Brevo | **en pause** le 08/09 à 08:34 (« Active 0 · En pause 1 », vérifié) |
| `/ambassadeurs` | **410**, page de vente archivée |
| `POST /api/ambassadeur/register` | **410 inconditionnel**, n'appelle plus ni Brevo ni la base |
| `POST /api/waitlist` | **410** quand `preventeFermee()` — elle envoyait W1 sans rien vérifier |

**La leçon, transposable :** fermer une caisse (`/api/checkout`) ne ferme pas les portes d'à
côté. Quand une offre se clôt, faire le tour de TOUTES les routes qui écrivent chez un
prestataire, pas seulement celle qui encaisse.

### Brevo — ce qu'on a appris en y allant

- L'API transactionnelle **ne modifie pas** les templates d'automation (`..._step_#N`) : le GET
  les trouve, le PUT rend `404 document_not_found`. Ils se pilotent dans l'interface.
- Le template **13** est un ORPHELIN : « Automatisations → Messages » ne connaît que #12
  (étape 3) et #14 (étape 5). Non branché, donc **il ne peut pas partir** — son image en 404
  ne sera vue par personne.
- **Deux images de `public/` sont vivantes dans des mails** : `instagram.png` (18 templates
  actifs) et `decor-album-email.jpg` (3). Elles n'apparaissent dans aucun `grep` du dépôt,
  parce que les templates les appellent par URL absolue. **Avant de déplacer une image de
  `public/`, interroger l'API Brevo.**
- Doublon sans gravité : **M10 existe en 39 ET 40**, tous deux actifs. C'est le **40** qui est
  câblé (`BREVO_TEMPLATE_M10_ID`).

### La migration des genres est APPLIQUÉE, et son revers est contrôlé

`20260908_notes_genre.sql` (colonne `notes.genre`) appliquée le **08/09 à 08:11 UTC**, sur
accord explicite de Mathias. Historique : `20260908081139`.

Le piège documenté du dépôt — le repli qui fait disparaître un champ en silence — a été
**vérifié, pas supposé** : une note écrite par la vraie route (`POST /api/admin/atelier/note`,
sous cookie admin réel) porte `genre='page'` en base, l'écran l'étiquette, le CSV la filtre et
le TXT la nomme. La note de vérification a été supprimée derrière : la table est revenue à
1 note, 0 avec genre.

### Vérifié servi par www.bellajour.fr

    /ambassadeurs                     410
    /ambassadeurs/espace              200   (les mails P3/A3 y menent)
    /ambassadeurs/charte              200   (engagement jusqu'au 31/12/2026)
    POST /api/ambassadeur/register    410
    POST /api/waitlist                410
    /images/instagram.png             200   (vivante dans 18 mails)
    /images/decor-album-email.jpg     200   (vivante dans 3 mails)
    /images/lancement/galerie/*.webp  404   (archivees, comme voulu)

### Le reste de la séance

`/admin/atelier/carnet` (toutes les notes, cherchables, exportables en txt et csv) et ses cinq
genres · le recadrage de la planche de couverture (deux faces réglables, sans migration, dans
le `jsonb` `apercu_urls.cadrages`) · 3,9 Mo d'images hors du déploiement (`public/` suivi par
git : 9,0 → 5,1 Mo) · le repli Android de `.at-nav` · `/compte/magazine` qui cessait d'ignorer
les cadrages · le rapprochement Stripe **prouvé détecteur** contre la vraie base.

⚠️ **`src/lib/pricing.ts` est orphelin en code** depuis l'archivage de `/ambassadeurs`, mais il
porte la grille sur laquelle quatorze fondateurs ont contracté. Laissé en place : c'est une
décision, pas du ménage.

---

## Ce qui tourne en production

| Brique | État | Depuis |
|---|---|---|
| Accueil (`/`) — couverture + sept pages du récit | en ligne | 28/08/2026 |
| Page produit (`/magazine`) | en ligne | 28/08/2026 |
| Questionnaire + dépôt (`/composer`) | en ligne, six champs exigés | 28/08/2026 |
| Page cliente (`/numero/<token>`) | en ligne | 21/08/2026 |
| Back-office (`/admin/atelier`) | en ligne | 25/08/2026 |
| Relève des mails | cron Vercel **quotidien** (7 h UTC, déclenché dans l'heure) ; relève **horaire** écrite mais **inerte** (T-097) | prouvée le 29/08/2026 à 07:20 |
| Cloudprinter | branché, **LIVE depuis le 21/09** (interface « Bellajour production » ; variable partagée avec Preview, à scinder) | recette 26/08 ; suivi vérifié sur la prod le 01/09 ; **première commande réelle le 21/09 (Merisa), signal OrderValidated reçu** |
| Stripe | branché | prévente depuis juin, atelier depuis le 24/08 |
| Prévente (`/preventes`, `/lancement`) | retirées, 307 vers `/` | 28/08/2026 |
| Rebonds Brevo (`/api/brevo/webhook`) | **actif**, webhook Brevo id 2158565 | prouvé le 29/08/2026 à 10:14 |
| PDF souvenir + mail M7b à la livraison | en ligne, chaîne complète vérifiée | 03/09/2026 (PR #39) |
| Compte cliente (`/compte`) | **EN LIGNE et ouvert au public**, parcours Google prouvé en production | 06/09/2026 |

Quatorze fondateurs ont des droits ouverts sous les CGV v2.5, maintenus en régime transitoire.

## 04/09 au soir — l'audit des mails, et l'accueil qui ne rejoue plus

**Les envois immédiats ne sont pas en retard, c'est mesuré.** Sur les 27 dernières lignes de
`mails_envoyes` comparées à `created_at` / `etat_maj_le` : M0 part 0,5 à 1,5 s après la création
du dossier, M1 en moins de 2 s, M3 en 0,6 s après la publication de l'aperçu. Tous ces envois
sont `await`és dans leur route.

**Le retard est celui du balayage, et il est structurel** (T-097) : le plan Vercel est **Hobby**
(vérifié le 04/09), donc une tâche planifiée par jour, déclenchée « dans l'heure qui suit ». M2
et M2b arrivent 12 à 31 h après l'inscription, M3b et M8 3 à 4 jours au lieu de 3, et
l'auto-validation dépasse d'un jour la date qu'annonce M5, une fois sur deux.
`.github/workflows/releve-mails.yml` ramène tout cela sous l'heure — **il ne fait rien tant que
`ATELIER_MAILS_SECRET` n'est pas posé dans les secrets du dépôt GitHub**, et ce geste-là fait
passer les relèves de 1 à 15 par jour sur de vraies clientes.

**Deux correctifs posés le même jour :**
- `maxDuration = 60` sur `/api/atelier/mails/relever` : le balayage envoie en série et n'avait
  aucune borne déclarée, donc le plafond de 10 s. Une coupure au milieu de la boucle est
  silencieuse — le résumé n'est journalisé qu'après elle.
- **M4 réparable** (T-098, `doitRattraperM4`) : un « paiement reçu » refusé par Brevo n'était
  jamais réessayé (`payee` hors du balayage), et comme M5 l'exige, le dossier PAYÉ se figeait
  pour toujours. La réparation exige la preuve de l'échec dans le journal.

**L'accueil** (T-099) : l'ouverture ne joue plus qu'une fois par onglet (`sessionStorage`, lu par
un script en ligne avant la première peinture), le défilement termine l'ouverture au lieu de la
subir, et les deux défilements pilotés rendent la main au premier geste. `/` reste **prérendue
statique**.

## ⚠️ L'incident du 04/09 — dix minutes de porte ouverte sur du vide

**Ce qui s'est passé.** La PR #52 a été fusionnée et déployée. La brique compte s'est retrouvée
en production avec `SUPABASE_ANON_KEY` posée (elle l'était déjà) mais **sans les templates
Brevo** — qui n'ont jamais été poussés, faute d'accord. Résultat, pour une vraie visiteuse :
l'icône de compte apparaissait dans la barre ; « Continuer avec Google » menait à une page
d'erreur JSON de Supabase (`provider is not enabled`, vérifié) ; et surtout **une inscription
aurait créé un compte dont le mail de confirmation ne serait jamais parti** — une personne
coincée avec un compte inutilisable, et une ligne orpheline dans `auth.users`.

**Pourquoi la règle du dépôt n'a pas suffi.** « Une variable absente ne fait pas d'erreur, elle
fait un silence » vaut pour un mail qui ne part pas. Elle ne vaut PAS pour une porte
d'inscription : là, le silence fabrique un dégât.

**Le correctif (`compteOuvert()`, `src/lib/compte/session.ts`).** En production, l'espace
n'existe pour personne tant que les trois variables ne sont pas posées : pas d'entrée dans la
barre, pas d'invitation sur `/numero`, `/compte/*` en 404, routes d'écriture en 404, et le
bouton Google renvoie à l'accueil au lieu de partir chez Supabase. Le jour où Mathias pose les
variables, **l'espace s'ouvre tout seul, sans redéploiement**. En développement, la clé anon
suffit — on veut pouvoir regarder l'espace sans configurer Brevo.
Second garde-fou, celui-ci dans les deux mondes : `envoyerC1Inscription` **ne crée aucun compte**
si `BREVO_TEMPLATE_C1_ID` est absente.

Vérifié en simulant les conditions exactes de la production : `statut → ouvert:false`,
`/compte` `/compte/connexion` `/compte/mot-de-passe-oublie` et `POST /api/compte/inscription`
tous en **404**, Google renvoyé à l'accueil, et `/numero` rendue **intacte** (visionneuse et
flèches présentes, aucune mention de compte). Cinq assertions au harnais couvrent la règle.

⚠️ **Poser les trois variables OUVRE la porte au public.** Activer le provider Google dans
Supabase AVANT, sinon « Continuer avec Google » mène à une erreur qu'on ne peut pas habiller.

## Le compte cliente — écrit le 04/09, en attente de mise en service

Supabase Auth en « identité seulement » : Google **et** email + mot de passe, avec mot de passe
oublié. Le compte **s'ajoute** au lien `/numero/<token>`, il ne le remplace jamais — une cliente
qui n'en veut pas ne voit rien changer, et le token reste l'unique identité des routes
`/api/atelier/*`. `/compte` range ses numéros en **deux onglets** (« Mes numéros » · « Ma
bibliothèque »), et la barre du site gagne un coin compte — voir les retouches ci-dessous, qui
disent l'état final.

**Retouches du 04/09 (après-midi), demandées par Mathias en regardant l'écran :**
- `/compte` passe à **DEUX ONGLETS** (« Mes numéros » · « Ma bibliothèque ») au lieu de trois
  sections empilées : chaque onglet est un moment, et ils n'ont rien à voir.
- **La bibliothèque est une étagère de couvertures** (grille de vignettes au format A4, titre et
  année en haut, geste en bas) — la vraie couverture publiée par l'atelier, pas un aplat.
- **Nouvelle page `/compte/magazine/<token>`**, dans l'ordre voulu : on REGARDE le magazine,
  puis on lit sa fiche, puis on télécharge le PDF **en bas**. ⚠️ Elle passe par
  `lireDossiersDuCompte` : un token collé d'ailleurs rend 404, contrairement à `/numero/<token>`
  qui reste la porte publique du lien.
- **Sa visionneuse EST le composant `Apercu` de la page de suivi, pas une seconde** (2e retour de
  Mathias, 04/09) : flèches, glissé, loupe, et le support magazine validé (fermé pour les
  couvertures, ouvert avec pli pour les doubles). Sa scène a une hauteur FIXE, donc **passer
  d'une A4 à une double page ne fait plus sauter la page** — prouvé : couverture → quatrième →
  double, scène à 440 px et bas de visionneuse immobile à 678 px. La page resserre `--viz-h`
  sous `.cpt--mag` (55 unités au lieu de 64) pour que **les points de feuilletage tiennent dans
  l'écran sans scroller** : ils tombaient 33 px trop bas sur 1280 × 800 ; il reste 66 px de marge
  là, et 112 px sur un téléphone de 375 × 780. ⚠️ Le resserrage vit dans `compte.css`, jamais
  dans `numero.css` — la page de suivi n'a pas ce problème et n'a pas à payer pour lui.
- ⚠️ **Les flèches de la visionneuse sont désormais visibles AU DOIGT AUSSI** (3e retour de
  Mathias, 04/09). Elles étaient réservées au pointeur fin ; au doigt il ne restait que le
  glissé, un geste qui ne s'annonce pas. **Ce changement touche `/numero`, qui est EN
  PRODUCTION** — c'est voulu, les deux pages partagent le composant. Sur téléphone le bouton
  garde ses 44 × 44 (plancher tactile du dépôt) mais perd sa pastille de verre : le chevron
  seul, sur une ombre portée, parce que deux pastilles mangeraient un tiers d'un magazine large
  de 300 px sur un écran de 375. Vérifié sur les deux pages, sans débordement.
- **La barre ne devine plus** : un seul numéro en cours → « Suivre mon numéro » y mène ;
  plusieurs → « Mes numéros » ouvre le compte. Et **sur mobile la barre ne porte que le compte**.
- **Le jeton du compte montre la photo Google** (ou l'initiale) une fois connectée.
- **`/numero` a un vrai retour** « ← Mon compte » dans son en-tête quand on est connectée ; la
  ligne de service « ce numéro est rattaché » a disparu avec sa raison d'être.

**Ce qui est PROUVÉ en local, contre la base de production (04/09) :**
- connexion par mot de passe → cookie de session **`HttpOnly`** (aucun client Supabase dans le
  navigateur, la clé anon reste serveur), `/api/compte/statut` répond le numéro en cours ;
- réinitialisation complète : lien `generateLink(recovery)` → nouveau mot de passe → l'ancien est
  refusé (401), le nouveau passe (200), **aucun cookie de session laissé derrière**, et rejouer
  le même lien est refusé (400) ;
- réponses **indistinctes** sur inscription et mot de passe oublié (adresse inconnue ou déjà
  prise : 200 dans les deux cas) ;
- `/compte` déconnectée redirige vers `/compte/connexion?suite=%2Fcompte` ;
- `/numero/<token>` inchangée sans compte ; connectée, son en-tête porte le retour « ← Mon
  compte » et le logo reste centré au pixel (mesuré : 500 sur un viewport de 1000) ;
- les deux onglets, l'étagère de couvertures (vraies images R2 chargées, vérifié par
  `naturalWidth`) et la page magazine, sur 1000 px comme sur 375 px, sans débordement ;
- barre mobile à 375 px : signature + jeton du compte + CTA, le raccourci de suivi masqué ;
- téléchargement du PDF depuis la bibliothèque : `/api/atelier/souvenir?token=…` → **302** vers R2 ;
- `tsc`, `lint`, `build` verts ; harnais à **577 assertions** (28 neuves sur le compte : qui voit
  quoi, le classement des trois piles, les numéros en cours, et `?suite=` qui ne peut pas sortir
  du site), toutes vertes.

⚠️ **Les deux migrations ne sont PAS appliquées** (`20260904_compte_id`,
`20260905_waitlist_credit_consomme`) : le code tourne quand même grâce aux replis `42703`/
`PGRST204`, mais **le rattachement explicite ne s'écrit pas** — le rapprochement par
`email_canonical` fait tout le travail en attendant. C'est exactement le revers documenté dans
`supabase/CLAUDE.md` : après la migration, vérifier que `numeros.compte_id` se remplit vraiment.

## ✅ Les comptes des fondateurs sont pré-créés — 07/09/2026

`scripts/creer-comptes-fondateurs.ts --vraiment`, sur accord explicite de Mathias.
**12 créés, 1 existant (le sien, né de sa connexion Google), 0 raté. AUCUN mail n'est parti**,
conformément à sa décision du 04/09 : chacun entrera par « mot de passe oublié » ou par Google.

`auth.users` porte donc **13 comptes**, tous avec email confirmé — c'est ce qui allume le
rapprochement par `email_canonical` (invariant nº2 : il exige un email prouvé). 12 ne se sont
jamais connectés, ce qui est normal.

⚠️ **Le socle parle de « quatorze fondateurs », la base en donne TREIZE** (`offer_type=founder`,
`status=confirmed`, `numero_fondateur` non nul). Les numéros vont de 2 à 15 avec deux trous : ni
nº1 ni nº10. Ce n'est peut-être pas une anomalie (place non confirmée, numérotation qui commence
à 2), mais l'écart est réel et n'a pas été tranché. Signalé à Mathias le 07/09.

✅ **La canonicalisation prouve son utilité tout de suite** : le compte de Klervie est créé sur
`klervie.bdn@gmail.com` (avec le point) alors que son dossier porte `klerviebdn@gmail.com`.
Gmail ignorant les points, `canonicalizeEmail` fait correspondre les deux — sans elle, elle
n'aurait pas retrouvé son numéro. Vérifié : Marjorie et Klervie voient bien leur dossier.

## ✅ L'ESPACE COMPTE EST OUVERT AU PUBLIC — 06/09/2026

Les deux variables `BREVO_TEMPLATE_C1_ID=42` et `C2_ID=43` sont posées sur Vercel (Preview ET
Production), les deux migrations sont appliquées, et le déploiement est passé. `compteOuvert()`
rend donc `true` : l'entrée de compte est réapparue dans la barre, à côté du CTA marketing qui
n'a pas bougé.

**Vérifié sur www.bellajour.fr, cache contourné :** `/api/compte/statut` répond `ouvert:true`,
`/compte/connexion` et `/compte/mot-de-passe-oublie` répondent 200, `/compte` redirige vers la
connexion, le bouton Google part avec le bon retour `https://www.bellajour.fr/compte/callback`
et Google accepte sans erreur. Le site public est intact (accueil, `/magazine`, `/composer`,
pages de numéro). **Et Mathias s'est connecté en production avec Google : il est arrivé sur son
espace.** Le circuit est donc complet, en vrai, sur le vrai domaine.

⚠️ **Ce qui est désormais VIVANT pour de vraies clientes** : créer un compte par mot de passe
envoie un VRAI mail C1, « mot de passe oublié » envoie un VRAI C2, et la connexion Google
fonctionne. Ce ne sont plus des essais.

**Les migrations sont appliquées ET la donnée arrive vraiment** (le revers du repli a été
contrôlé, pas supposé) : `rattacherParToken` rend `lie`, `numeros.compte_id` porte l'identifiant
du compte, l'événement `compte_rattache` est au journal, et un second passage ne duplique rien.
Les colonnes `waitlist.credit_consomme_le` / `credit_code` existent ; elles ne se rempliront
qu'au prochain paiement avec crédit fondateur, ce qui ne peut pas se prouver sans une commande.

**Ce qui reste, et c'est tout** : la pré-création silencieuse des comptes fondateurs
(`scripts/creer-comptes-fondateurs.ts`, dry-run d'abord, aucun mail ne part). `auth.users` porte
aujourd'hui **un seul compte**, celui de Mathias.

## ✅ Le parcours Google, PROUVÉ de bout en bout le 06/09

Mathias s'est connecté avec son compte Google depuis `localhost:3000/compte` et **il est arrivé
sur son espace, avec ses numéros**. C'est la dernière marche qui manquait, et la seule que je ne
pouvais pas franchir (elle demande de vrais identifiants). Ce qu'elle valide au passage :
l'`URL Configuration` de Supabase est correcte, le retour vers `/compte/callback` fonctionne, la
session s'ouvre, et le rapprochement par `email_canonical` montre bien ses dossiers.

`auth.users` porte donc **un compte réel** : `mdurand085@gmail.com`, via Google, confirmé, avec
photo et nom — ce n'est plus zéro, et c'est normal. Aucun événement `compte_rattache` n'a été
écrit : la migration `compte_id` n'étant pas passée, l'épinglage se tait (repli PGRST204) et
c'est le rapprochement par email qui fait tout le travail, comme prévu.

Le client OAuth est celui du projet Google Cloud **Bellajour** (`739999270303-…`), l'application
est **En production** et **Externe**, le Branding porte le logo et les trois URL de bellajour.fr.
⚠️ Le bandeau « votre application doit être validée » de Google est apparu **parce qu'un logo a
été chargé** : les scopes restent `email profile`, non sensibles, donc la connexion fonctionne
sans validation. Effet possible et purement cosmétique : un écran « application non validée ».

✅ **L'écran Google porte la marque (07/09).** Il annonçait « to continue to
lxkivqbcegursmxshmoc.supabase.co » ; il dit maintenant **« to continue to Bellajour »**, avec le
logo, et renvoie aux « Bellajour's Privacy Policy and Terms of Service ». Vérifié sur le vrai
parcours de production.

C'est la **validation de marque par Google** qui l'a débloqué — pas un domaine personnalisé, donc
**rien n'a été payé**. La doc Supabase le disait : « Branding and Verification show a logo and
name instead of the Supabase project ID in the consent screen ». Elle annonçait « quelques jours
ouvrés » ; elle est passée en moins d'une journée, sans doute parce que `bellajour.fr` portait
DÉJÀ un `google-site-verification` dans le DNS Cloudflare et que les scopes (`email profile`)
sont non sensibles. Le check-up du projet affiche « Votre application a été validée par Google ».

⚠️ **Deux avertissements restent au check-up, aucun ne touche les clientes :**
- **« Contacts du projet »** : le projet n'a qu'un propriétaire, le compte personnel de Mathias.
  Si ce compte devient inaccessible, la connexion Google de toutes les clientes dépend de lui.
  À corriger en ajoutant un second propriétaire (l'adresse pro, ou Louis).
- **« Validation du compte de facturation »** : aucun compte de facturation Cloud associé. Sans
  conséquence pour OAuth, qui est gratuit.

⚠️ **À faire aussi** : supprimer le client OAuth créé par erreur dans le projet Google Cloud
« Eventease », qui ne sert plus à rien.

**Historique du câblage (04/09), et ce qui reste.** Le provider EST activé côté Supabase et la
chaîne est prouvée : `/auth/v1/authorize?provider=google` redirige (302), la demande porte le
bon `client_id`, l'URL de rappel `…supabase.co/auth/v1/callback` et PKCE, et **Google accepte**
(écran de connexion en 200, ni `redirect_uri_mismatch` ni `invalid_client`). Le parcours depuis
notre bouton demande bien le retour vers `/compte/callback`.

Les trois points ouverts le 04/09 sont **réglés** : le client OAuth a été refait dans un projet
Google Cloud `Bellajour` propre (celui d'Eventease, créé par erreur, est à supprimer), et
l'application est passée en Production. Reste seulement l'**email d'assistance**, qui est
l'adresse personnelle de Mathias : il l'assume pour l'instant, et il se change plus tard sans
rien casser (il ne fait pas partie des identifiants OAuth).

⚠️ **Un piège rencontré, qui vaut pour la prochaine fois** : Supabase refuse un Client ID collé
avec son préfixe `https://` (« Invalid characters »). Un client ID n'est pas une URL.

**Les six gestes de mise en service, tous à faire par Mathias :**
1. Google Cloud → « ID client OAuth » (application web), URI de redirection autorisée
   `https://lxkivqbcegursmxshmoc.supabase.co/auth/v1/callback`.
2. Dashboard Supabase → Authentication → Providers → **Google** : coller l'ID et le secret.
3. Dashboard Supabase → Authentication → URL Configuration : Site URL `https://www.bellajour.fr`,
   et en Redirect URLs `https://www.bellajour.fr/compte/callback` + `http://localhost:3000/compte/callback`.
4. Vercel (Production **et** Preview) : `SUPABASE_ANON_KEY`, puis `BREVO_TEMPLATE_C1_ID` et
   `BREVO_TEMPLATE_C2_ID` une fois les templates poussés.
5. Appliquer les deux migrations.
6. Pousser les deux mails, **sur accord explicite** : `node scripts/mails-atelier.mjs --pousser
   --seulement C1` puis `--seulement C2` (jamais `--pousser` nu : il réécrit les quatorze).

Et, quand tout ci-dessus est en place, la pré-création silencieuse des comptes fondateurs :
`npx tsx --tsconfig tsconfig.json scripts/creer-comptes-fondateurs.ts` (dry-run) puis
`--vraiment`. **Aucun mail ne part** : chacun entre par « mot de passe oublié » ou par Google.

**Le crédit fondateur consommé devient visible** (même chantier) : le webhook écrit
`waitlist.credit_consomme_le` + `credit_code` au moment du paiement, en best-effort absolu, et la
fiche admin affiche « crédit consommé le … » à la place du bouton de frappe. ⚠️ `offer_type`
**ne bouge pas** : un fondateur dont le crédit est dépensé reste fondateur, pour la segmentation
des campagnes. La source de vérité reste le journal `evenements` ; ces colonnes sont un miroir.

✅ **Les deux comptes de test du 04/09 ont été supprimés** (`mdurand085+test@gmail.com` et
`mdurand085+demo@gmail.com`). Depuis le 06/09, `auth.users` porte **un seul compte, réel** :
celui de Mathias, créé par sa connexion Google de recette. Aucun événement `compte_rattache`
n'a jamais été écrit — la migration n'étant pas passée, les replis 42703/PGRST204 jouent à
chaque fois.

## Recette de bout en bout de l'Atelier — 01/09/2026 (après-midi)

Tunnel complet éprouvé, du questionnaire à l'expédition, avec un dossier « Test premier
septembre » (mdurand085@gmail.com, fondatrice nº2). Fait en LOCAL (clés Stripe **test**,
`sk_test_`) contre la vraie base de prod, paiement réel dans le Checkout Stripe hosted.

Ce qui est prouvé :
- **Mails M0 → M7** partis à chaque transition (M0 création · M1 dépôt · M3 lien de paiement ·
  M4 paiement · M5 maquette · M6 validation · M7 expédition). La chaîne tient de bout en bout.
- **Crédit fondatrice automatique** : `FONDATRICE-MATHIAS30` frappé et appliqué d'office au
  checkout (−30 €), consommé au paiement. Palier p40 (32 pages) → **10 € réellement payés**.
- **Garde InvoiceXpress prouvée** (sur le code de la branche `fix/atelier-invoice-jobs`, en
  local) : un paiement `livemode=false` n'insère AUCUNE ligne `invoice_jobs` → aucune fatura.
  ⚠️ Rappel : cette chaîne compta atelier n'est PAS encore déployée en prod (commit dad0730
  branché uniquement, « NE PAS DEPLOYER avant immatriculation TVA »).
- **Facture Stripe** : `invoice_creation` finalise la facture mais Stripe NE LIVRE PAS le mail
  en mode test (normal, pas un bug) — le lien `hosted_invoice_url` est rangé dans
  `numeros.facture_url`. En live, le mail partira.
- **Cloudprinter sandbox** : commande passée (`orders/add`) + signaux de retour reçus
  (`CloudprinterOrderValidated`, `ItemValidated`, `ItemShipped`).

⚠️ **Trou trouvé ET RÉGLÉ le 01/09 : les clés Cloudprinter manquaient en PRODUCTION sur Vercel.**
`CLOUDPRINTER_API_KEY` et `CLOUDPRINTER_WEBHOOK_KEY` n'existaient QU'EN PREVIEW. Conséquences en
prod : webhook fermé (les logs runtime criaient « CLOUDPRINTER_WEBHOOK_KEY absente », donc aucun
suivi ni M7) ET « Envoyer à l'impression » en mode manuel (`cloudprinterConfigure().pret=false`,
pas de commande auto). Le CODE était bon depuis toujours (prouvé par rejeu). Fix appliqué :
les deux variables ajoutées en **Production** (valeurs **sandbox**) + redéploiement.
**Vérifié bout en bout sur la prod réelle** : un `ItemShipped` rejoué → dossier `expediee`,
transporteur « DPD », `tracking_url`/`tracking_code` remplis.

**Téléphone en E.164 (PR #22 mergée et déployée le 01/09, commit `6d7a946`)** : le numéro part
chez Cloudprinter au format international (`+33…`), normalisé avec le pays de livraison Stripe
(`telephoneE164` dans `impression.ts`). Avant, il partait en national (« 0680009071 »).

**Ménage admin** : les 4 dossiers de test de mdurand085 supprimés (sauvegarde JSON hors dépôt).
Restent en base : Marjorie, Flore, **Klervie** (« MADRID », fondatrice nº13, demande réelle
arrivée le 01/09) et le dossier de test « Test premier septembre » (état `expediee`, gardé).

## Fusionné le 01/09/2026 (PR #16) — et ce qui dort dedans

Quatre choses sont entrées dans `main` ce jour-là. **Trois sur quatre ne font encore RIEN**, et
c'est le genre de silence que ce fichier existe pour empêcher.

| Quoi | État réel | Ce qui manque pour que ça vive |
|---|---|---|
| **Le crédit fondatrice s'applique tout seul** | actif dès le déploiement | rien — mais **jamais éprouvé contre l'API Stripe réelle** (T-021) |
| **La mesure d'audience** | branchée, **inerte** | le clic « Enable » de Web Analytics au tableau de bord Vercel (T-020) |
| **La rétention à 90 jours** | livrée, **inerte** | la migration `20260901`, le template M10 poussé, `BREVO_TEMPLATE_M10_ID` (T-076) |
| **Le dépôt se valide sans attendre la fin des transferts** | actif dès le déploiement | rien — à voir à l'œil sur un vrai dépôt de 80 photos en 4G |

**Le crédit fondatrice, en détail.** Il ne se tape plus : `/api/atelier/checkout` relit
`waitlist` lui-même et pose `discounts: [{ promotion_code }]` sur la session Stripe. La règle
vit dans `src/lib/atelier/fondatrice.ts`, unique pour les deux appelants (le checkout, et le
bouton admin gardé comme filet). ⚠️ `allow_promotion_codes` est RETIRÉ dans ce cas : Stripe
interdit les deux ensemble, les laisser ferait échouer le paiement. ⚠️ Au palier 30 €, le
crédit couvre TOUT le prix : la session se solde en `no_payment_required` et le dossier n'a
**aucun `payment_intent`** — plusieurs gardes ailleurs dans le code en dépendent.

**Le dépôt validable sans attendre, en détail.** Le bouton « Envoyer à l'atelier » ne demande
plus `enVol === 0` (`composer/depot/paliers.ts`). Le seuil de 40 reste compté sur les photos
**confirmées par le serveur**, jamais sur celles qui sont en vol. Le navigateur annonce au clic
combien il comptait en envoyer (`photos_attendues`, dans l'événement `consentements` — un
témoin, pas une promesse) : l'écart avec `nb_photos` est la seule trace qui dise à l'atelier
qu'un onglet s'est fermé en route. La fiche admin l'affiche, et ne conclut RIEN quand il est
absent (dossier antérieur au 01/09).

⚠️ **Le déploiement Vercel de cette fusion n'a pas été vérifié** par la passe documentaire du
01/09. La leçon du 30/08 tient : une fusion ne prouve pas un déploiement, et le cache de
bellajour.fr peut servir l'ancienne version plusieurs minutes.

## 🌙 Recette autonome du 03/09 au soir — dossier « Test soir »

Parcours complet rejoué en autonomie (accord de Mathias du 03/09 : « push absolument tous les
mails », uniquement sur mdurand085@gmail.com). Quatre dossiers de test créés par les vraies
routes de prod ; **14 mails partis, tous sur ces dossiers, aucun autre dossier touché**
(vérifié dans `mails_envoyes`).

**Prouvé de bout en bout** : questionnaire prod (dont `sous_titre`/`mot_quatrieme` écrits — la
migration du 03/09 marche par la route) · dépôt 45+1 photos (presign→PUT→complete) · M0, M1,
M9 (+MOT), M3, correction d'aperçu sans mail, paiement Stripe test 10 € (crédit fondateur
appliqué d'office −30 €, webhook local → `payee`, `facture_url` posée), M4, M5, retouches
(auto-validation suspendue) puis republication → M5 bis (verrou réouvert), validation cliente
→ M6, `envoyer_impression` en **mode manuel** (aucune commande Cloudprinter — non couverte par
l'accord), `ItemShipped` forgé → M7 + suivi Colissimo, PDF souvenir fabriqué,
`ItemDeliveryCompleted` → M7b, rejeu ignoré (idempotence), souvenir 302/404 vérifié SUR LA
PROD. `verif-mails-brevo` : aucun trou. `reconcilier-stripe` : paiement rapproché, zéro écart.
Recette technique verte (tsc, lint, build, harnais **734 assertions**).

**Reste à échéance, par le cron de 7 h UTC (tout part sur mdurand085)** : M2 (« Test soir 2 »,
vide, dû sam. 05/09) · M2b (« Test soir 3 », 10 photos sans consentement, dû sam. 05/09) ·
M3b (« Test soir 4 », `apercu_pret` non payé, dû 06/09 ; les deux `apercu_pret` du 02/09 sont
aussi des tests de Mathias) · M8 (« Test soir » livré, dû 06/09). Ou en une commande :
`node scripts/recette.mjs pousser "Test soir 2" M2 --sur=local` (etc.). M10 : levier ajouté à
`recette.mjs` (arbre de travail, NON commité) — cible « Test soir 2 », relancer `relever` une
seconde fois.

**Trouvailles** :
1. **Le template M10 EXISTE chez Brevo** (id 40, poussé le 02/09, actif) et
   `BREVO_TEMPLATE_M10_ID=40` est posée en local — la section « Mails Brevo » ci-dessous était
   en retard. Reste à confirmer la variable sur Vercel Production.
2. **Supprimer un dossier payé ressuscite le crédit fondateur** : la consommation vit dans les
   `evenements` du dossier payeur ; le ménage du 01/09 (dossiers de test supprimés en cascade)
   a effacé la trace, et le checkout de ce soir a re-frappé `FONDATEUR-MATHIAS30` (−30 €).
   Portée réelle : ménage de tests seulement, mais à savoir avant tout `nettoyer`.
3. **La reprise `?reprendre=` est aveugle aux photos serveur** tant que le navigateur n'envoie
   ou ne supprime rien (`nbServeur` ne s'apprend qu'au retour de `complete`/`supprimer`,
   `moteur.ts:325,722`) : sur un AUTRE appareil, une cliente au dépôt fait voit « 0 photo » et
   un bouton verrouillé. À transformer en ticket.
4. Le rate-limit de `POST /api/atelier/numero` a freiné la 3e création consécutive (429) —
   comportement voulu, constaté en vrai.

**Les 4 dossiers « Test soir\* » restent en base** pour porter les mails à échéance ; les
supprimer ensuite avec `recette.mjs nettoyer` (⚠️ trouvaille nº2 : la suppression de
« Test soir » payé ressusciterait ENCORE le crédit fondateur — le re-consommer ou l'assumer).

## Mails Brevo — identifiants réels

L'atelier compte **quatorze** codes de mail (`CodeMail`, `src/lib/atelier/mails.ts`) —
recomptés le 03/09 dans le code, M7b venant de s'ajouter :

| | |
|---|---|
| Treize avec un identifiant Brevo | M0=38 · M1=27 · M2=30 · M2b=37 · M3=28 · M3b=31 · M4=29 · M5=32 · M6=33 · M7=34 · **M7b=41** · M8=35 · M9=36 |
| **Un sans identifiant** | **M10** — le préavis de fermeture (T-076). Le template n'a **jamais été poussé** chez Brevo et `BREVO_TEMPLATE_M10_ID` n'existe nulle part. |

Prévente : F1=17 · S1=18 · P3=19 · A1=20 · A2=21 · A3=22 · Relance=23 · W1=5 · P1=10 · P2=11.

**Compte cliente : C1=42 · C2=43**, poussés chez Brevo le 04/09 sur accord de Mathias.
Vérifiés après création : expéditeur `Bellajour <contact@bellajour.com>`, sujets, lien
`{{ params.URL }}` présent, boutons « Activer mon compte » et « Choisir mon mot de passe ».
⚠️ **Les variables `BREVO_TEMPLATE_C1_ID` / `C2_ID` ne sont PAS sur Vercel, volontairement** :
les poser OUVRE l'espace compte au public (`compteOuvert()`), or le provider Google n'est pas
encore activé. Elles vivent dans le `.env.local` de Mathias — l'espace est donc ouvert en
développement seulement.

Le texte est versionné dans `scripts/mails-atelier.mjs`, pas dans l'interface Brevo.
`--pousser` réécrit les **douze** templates que porte le tableau `MAILS` du script
(M0, M2, M2b, M3, M3b, M5, M6, M7, **M7b**, M8, M9, **M10**) ; borner avec
`--seulement <CODE>`.
⚠️ **M1 et M4 ne sont PAS dans ce script** et ne sont donc jamais réécrits par `--pousser` :
leur maquette se met à jour par le simple déploiement des images qu'elle référence. C'est la
raison pour laquelle « les dix templates » et « les douze mails » ne se recoupaient pas — deux
comptes différents, aucun des deux n'étant le nombre de mails.

⚠️ **Ce que coûte l'absence de M10** : `scripts/anonymiser-dossiers.ts` exige que le préavis
soit parti depuis 7 jours avant de refermer quoi que ce soit. Sans la variable, aucun M10 ne
part, donc **rien ne s'anonymise du tout** — la rétention de 90 jours est livrée et inerte.

## Les rebonds — actifs, et prouvés de bout en bout (29/08/2026)

`BREVO_WEBHOOK_SECRET` est posé sur Vercel (Production) et le webhook Brevo existe :
**id 2158565**, type `transactional`, événements `hardBounce` / `blocked` / `invalid` / `spam`,
en-tête `x-bellajour-secret`.

**Recette réelle, pas simulée.** Un dossier créé sur `rebond-test@bellajour.com` — boîte
inexistante de notre propre domaine, donc aucun tiers impliqué et aucune adresse inventée chez
un fournisseur qui abîmerait la réputation d'expéditeur :

| | |
|---|---|
| 10:14:41 | dossier créé |
| 10:14:42 | M0 part |
| **10:14:56** | **`email_rebond` au journal**, motif SMTP complet (`550 5.1.1 … User doesn't exist`) |

Quatorze secondes. Dossier de test supprimé ensuite (1 mail, 3 événements, 1 numéro).

⚠️ **Brevo n'a AUCUN endpoint de test de webhook** (`POST /v3/webhooks/{id}/test` → 404). La
seule façon d'éprouver cette chaîne est de provoquer un vrai rebond.

⚠️ **Le branchement rend RÉELS deux défauts relevés en relecture** : T-036 (la graphie `invalid`
pourrait être ignorée en silence) et T-038 (la route rend 200 même si l'écriture au journal a
échoué, donc Brevo ne réessaie pas). T-038 était théorique tant que la route rendait 404 ; elle
ne l'est plus.

Le garde-fou de saisie (`suggestionEmail`, écran 4) est autonome : aucune variable, aucune
configuration. Vérifié en production le 29/08 — `flore@gmial.com` propose `flore@gmail.com`,
`m.durand@bellajour.com` est laissé tranquille.

## Migrations

**21 fichiers sur disque, 19 entrées dans l'historique appliqué** (mesuré le 03/09/2026 au
soir : `ls supabase/migrations/*.sql` et `supabase_migrations.schema_migrations`). L'écart de
deux vient des migrations passées par l'éditeur SQL du dashboard, qui n'écrit pas l'historique.
La correspondance fichier ↔ entrée n'a PAS été ré-auditée une par une ; ce qui suit l'a été,
colonne par colonne.

✅ **Les colonnes fraîches existent toutes en production** (vérifiées le 03/09 dans
`information_schema.columns`, pas déduites d'un ticket) :

| Colonne | Migration | État |
|---|---|---|
| `numeros.anonymise_le` | `atelier_retention` | ✅ appliquée le 02/09 |
| `photos.vignette_key` | `atelier_vignettes` | ✅ appliquée |
| `numeros.tracking_code` | `atelier_tracking_code` | ✅ appliquée le 30/08 |
| `numeros.souvenir_pdf_key` + `souvenir_pdf_octets` | `atelier_souvenir` | ✅ appliquée le 03/09 |
| `numeros.sous_titre` + `mot_quatrieme` | `composer_mots_couverture` | ✅ appliquée le 03/09, **écriture prouvée** (dossier de test créé par la route de prod, les deux colonnes remplies, dossier supprimé) |

Les deux avertissements qui vivaient ici — « `atelier_retention` N'EST PAS APPLIQUÉE » et
« rien n'atteste l'application d'`atelier_vignettes` » — **sont levés** : les colonnes sont là.

⚠️ **Le revers du repli 42703 reste vrai et vaut pour toute migration future** : un repli qui
se déclenche fait disparaître le champ en silence. Après CHAQUE migration, vérifier que la
donnée arrive vraiment, pas seulement que la page s'affiche. Pour `anonymise_le`, le contrôle
est que le dry-run d'`anonymiser-dossiers.ts` cesse d'écrire « la colonne n'existe pas encore ».

`atelier_tracking_code` : ✅ **preuve de bout en bout faite le 01/09** — un signal `ItemShipped`
rejoué sur la prod a rempli `tracking_url` + `tracking_code` (transporteur « DPD »), une fois
les clés Cloudprinter posées en Production. Reste à confirmer un jour avec un VRAI colis.

Trois anciennes (`20260528_g1_email_canonical`, `20260528_g3_pages_credits_unique_source`,
`20260704_notion_synced`) sont absentes de l'historique mais leurs colonnes existent : appliquées
hors CLI. Deux entrées de l'historique n'ont pas de fichier : `prevente_ambassador_system` (qui
crée `waitlist`, `pages_credits`, `invoice_jobs`) et `fondateur_assign_by_email_canonical`.

## Variables d'environnement

**48 sont réellement lues** par `src/` et `scripts/`, et **toutes les 48 sont documentées dans
`.env.example`** — rediffé le 01/09/2026, l'écart est nul dans les deux sens : aucune variable
lue n'y manque, aucune variable morte n'y traîne. Le trou de douze relevé par T-011 est bouché,
et T-011 est fermé. (Le code lit une 49e chose, `NODE_ENV`, qui n'est pas une variable à poser.)

**Une variable absente ne casse pas : elle fait un silence.**
`/admin/atelier/sante` est le seul écran qui montre un mail sans template.

À vérifier sur Vercel, Production ET Preview, avant le lancement :
`BREVO_TEMPLATE_M0_ID` (posée le 28/08), les douze autres templates de l'atelier
— dont **`BREVO_TEMPLATE_M7B_ID` = 41**, le magazine numérique, ✅ **posée en Production et
Preview le 03/09** (voir la section du 03/09) —
**`BREVO_TEMPLATE_M10_ID`** (celle-ci n'existe encore nulle part : il faut d'abord pousser le
template — sans elle, aucune rétention ne s'applique), `ADMIN_PASSWORD_MATHIAS`,
`ADMIN_PASSWORD_LOUIS`, `CRON_SECRET`, `ATELIER_MAILS_SECRET`, `CLOUDPRINTER_API_KEY` +
`CLOUDPRINTER_WEBHOOK_KEY` (**posées en Production le 01/09, valeurs SANDBOX — elles n'étaient
qu'en Preview jusque-là ; à basculer en LIVE au lancement**), les cinq `R2_*`, `PREVENTE_FERMEE`.
⚠️ `ADMIN_PASSWORD` (l'ancien mot de passe partagé) peut rester posée : depuis le 31/08 le code
l'ignore complètement (T-005). Elle n'ouvre plus rien.

## ✅ Le PDF souvenir et la livraison automatique — EN PRODUCTION depuis le 03/09/2026

PR #39, mergée et déployée le 03/09 à 12h46 UTC, puis **#41 et #42 le même jour** (voir
« Les deux correctifs » plus bas). Trois choses arrivent ensemble : le signal Cloudprinter
`ItemDeliveryCompleted` passe le dossier en « livrée » tout seul (le geste manuel
« Marquer livrée » reste en repli) ; un mail **M7b « votre magazine est arrivé »** part à ce
moment-là ; son bouton mène à `/numero/<token>`, où la cliente télécharge le **PDF
souvenir** — les PDF d'impression fusionnés en un fichier feuilletable (1re de couv + bloc +
4e découpées de la feuille enveloppante, rognées au format fini, CMJN gardé tel quel).

**Ce qui est PROUVÉ, sur la base de production (dossier de test « test PDF souvenir 03-09 ») :**
- fusion déclenchée par le bouton de la fiche admin : **34 pages, toutes au format fini
  210 × 297**, dos écarté, fond perdu rogné. Dos **mesuré** à 2,9 mm sur la feuille réelle
  (jamais calculé au grammage : T-028 n'est pas tranché) ;
- bascule automatique `expediee → livree` sur le signal, avec l'événement `etat_change`
  — obligatoire, `mesure.ts` en dépend pour les métriques de livraison ;
- **M7b réellement envoyé et reçu** (template Brevo **41**) ;
- téléchargement en production : `www.bellajour.fr/api/atelier/souvenir?token=…` → **302** ;
  token faux, token absent, dossier non livré → **404** indistinct ;
- rejeu du même signal : ignoré, aucun doublon.

`tsc` + `lint` + `build` verts, harnais à **549 assertions**, toutes vertes.

**Les trois gestes de mise en service sont FAITS :**
1. migration `20260903_atelier_souvenir.sql` (colonnes `souvenir_pdf_key` +
   `souvenir_pdf_octets`) **appliquée le 03/09**, colonnes vérifiées en base ;
2. template Brevo M7b poussé (id **41**) et `BREVO_TEMPLATE_M7B_ID=41` posée sur Vercel
   Preview + Production le 03/09 ;
3. ✅ **abonnement Cloudprinter au signal `ItemDeliveryCompleted` : VÉRIFIÉ le 03/09.**
   Webhook nº 5255, endpoint `www.bellajour.fr/api/cloudprinter/webhook`, les douze signaux
   cochés dont `ItemDeliveryCompleted`. Et la clé a été éprouvée de bout en bout : un signal
   réel posté sur la PRODUCTION a répondu `{"received":true,"ignored":true}` — donc la clé
   du dashboard et `CLOUDPRINTER_WEBHOOK_KEY` sur Vercel sont bien la même, et la garde
   d'idempotence a joué (le dossier était déjà livré). Si les deux clés avaient divergé, le
   webhook aurait répondu 404 **en silence** et aucune livraison n'aurait jamais basculé.

✅ **Le dossier de test « test PDF souvenir 03-09 » a été SUPPRIMÉ le 03/09**, recette close :
ses 3 objets R2 d'abord (souvenir + les 2 PDF d'impression, absence vérifiée après coup),
puis ses lignes (2 mails, 26 événements, le dossier). La base est revenue à ses 6 dossiers
réels — 4 en `photos_recues`, 2 en `apercu_pret`. **Aucun dossier n'est donc en état livrée
aujourd'hui** : la prochaine preuve de bout en bout viendra d'un vrai colis.

## Les deux correctifs du 03/09, après la mise en ligne

**PR #41 — le mail atterrissait sur un onglet blanc.** Le bouton pointait le fichier
directement : il téléchargeait bien, mais ne rendait AUCUNE page (`Content-Disposition:
attachment`). La cliente se retrouvait devant un onglet vide. Le bouton mène désormais à
`/numero/<token>`, ce que la doctrine disait déjà — « le mail fait le clic, la page fait le
spectacle ». Une assertion du harnais monte la garde sur la régression exacte : aucun lien
direct vers `/api/atelier/souvenir` dans le mail.

**PR #42 — l'état livrée répétait la vente.** Deux CTA pleins identiques l'un sous l'autre,
et le magazine offert perdait la vedette. La relance (« Et le prochain moment ? ») est passée
en pied de page, derrière un filet, avec un bouton cuivre cerné ; le téléchargement du
magazine est le seul geste plein de la page. Le **poids du fichier n'est plus montré à la
cliente** (décision de Mathias : contrainte technique à l'instant d'offrir un cadeau) — il
reste lisible côté atelier, sur la fiche. Et « Gardez ce lien » disparaît **à l'état livrée
seulement** : ailleurs, ce lien est la seule porte du dossier (ni compte ni mot de passe,
PRD §7.5) et une cliente qui perd son mail perdrait son numéro.

⚠️ **Ce qui n'est PAS fait, et c'est assumé** : aucune conversion CMJN → RVB, aucune
recompression. Le souvenir pèse le poids du fichier d'impression — plutôt 150 à 200 Mo qu'une
dizaine — et depuis la #42 ce poids n'est **plus annoncé à la cliente**, seulement à l'atelier.
Si un téléchargement interminable est signalé un jour, c'est là qu'il faut regarder. Une
version allégée demande le moteur de rendu de **T-078**.

## ⚠️ L'atelier n'est pas encore en fonctionnement (30/08/2026, tenu au 01/09)

Le tunnel est OUVERT au public et il crée de vrais dossiers, mais **l'atelier ne compose pas
encore**. Des clientes s'inscrivent en avance ; leurs numéros seront faits plus tard, et elles
sont prévenues à la main par mail.

**À lire avant de crier au dossier oublié.** Au 29/08, quatre dossiers sont en base, tous à
l'état `photos_recues`, trois avec leur dépôt terminé. Le plus ancien (Marjorie, 49 photos, 25/08)
attend depuis cinq jours alors que `DELAIS.photos_recues` promet « Couverture sous 48 h ».
**Ce n'est pas une défaillance** : c'est une inscription anticipée, et Mathias l'a prévenue
par mail — c'est Marjorie, « Notre histoire », 49 photos.
`/admin/atelier/sante` les comptera pourtant comme « oubliés », puisqu'il ne connaît que la
promesse. Le constat est juste selon sa règle, et faux selon la réalité.

**Au 01/09, la base porte six dossiers** (compte relevé par le dry-run de
`scripts/anonymiser-dossiers.ts` : cinq au dépôt terminé, un jamais terminé, aucun à refermer).

⚠️ **C'est ici, et nulle part ailleurs, que vit le constat nº4 de la page Santé.** T-024 est
fermé : la page ne crie plus sur une base vide. Ce qui reste — « oubliés » compte les
inscriptions anticipées — n'est pas un défaut de code, c'est cette période-ci. Le distinguer
demanderait un réglage « date d'ouverture » qui n'existe pas et que seul Mathias peut poser. Le
jour où l'atelier compose, le constat redevient vrai tout seul.

Deux conséquences à garder en tête tant que l'atelier n'a pas ouvert :
1. La page `/numero/<token>` annonce « Votre couverture arrive **sous 48 h** » **sans condition** —
   la même phrase après deux heures et après cinq jours. C'est le seul endroit où le site dit
   autre chose que ce que Mathias écrit à la main.
2. Rien ne part automatiquement pour contredire un mail manuel : `mails.ts` arrête toute relance
   dès que le dépôt est terminé (« Elle a fait ce qu'on lui demandait ; le trou est de notre
   côté »). C'est le bon comportement, et il tient pendant cette période.

À supprimer de ce fichier le jour où l'atelier compose vraiment.

## ✅ RÉSOLU le 31/08 — le correctif du compteur est déployé

L'épisode du 30/08 (aucun déploiement créé pour la fusion de la PR #11) s'est refermé avec
la fusion de la PR #13 : Vercel a déployé le nouveau `main` normalement, compteur compris.
Historique conservé ci-dessous pour mémoire du symptôme.

| | |
|---|---|
| `main` pointe sur | `86fb3e2` (fusion de la PR #11, le compteur) |
| Dernier déploiement de PRODUCTION | `5c170a72` — la PR #10, les titres |
| Déploiement pour `86fb3e2` | **aucun**, douze minutes après la fusion |

Ce n'est ni une file d'attente ni un échec de compilation : Vercel n'a créé **aucun**
déploiement pour cette fusion — pas de trace réussie, annulée ni en erreur. La fusion
précédente (PR #10) avait produit le sien en quelques minutes.

**Conséquence visible** : sur bellajour.fr, le compteur de la page 02 affiche encore `0`
sans JavaScript, alors que le correctif est dans `main`.

**Comment reprendre** : tableau de bord Vercel → Deployments → le déploiement de production
le plus récent → les trois points → **Redeploy**, en décochant « Use existing build cache ».
Cela reconstruit depuis l'état actuel de `main`, qui contient déjà le correctif.

⚠️ Ne PAS forcer avec un commit vide sur `main` : c'est un push sur `main`, interdit par le
socle, et le garde-fou le refuse. Un problème d'infrastructure ne justifie pas de contourner
la règle qui protège la production.

**À vérifier une fois redéployé** — la commande qui tranche, cache contourné :
```bash
curl -s -H "Cache-Control: no-cache" "https://www.bellajour.fr/?v=$(date +%s)" | grep -o 'data-compte="12480">[^<]*<'
```
Doit rendre `12 480`, pas `0`. ⚠️ Ne pas chercher `12` dans la ligne entière : `12480` est
déjà dans l'attribut, un test naïf conclut à la réussite quoi qu'il arrive.

## 🌙 Nuit autonome du 30/08 — fusionnée et DÉPLOYÉE le 31/08 à 07:32 UTC

PR #13 fusionnée par Mathias ; Vercel a déployé `473bf0c` en production dans la foulée
(vérifié : le compteur rend `12 480`, cache contourné). Le retard de déploiement de la
PR #11 est résolu du même coup — l'épisode « aucun déploiement créé » du 30/08 ne s'est
pas reproduit. ⚠️ Leçon au passage : le bouton **Redeploy** de Vercel reconstruit le MÊME
commit que la ligne choisie, il ne prend PAS le main courant — pour déployer main sans
nouvelle fusion, c'est « Create Deployment » (menu ⋯), pas Redeploy.

`--pousser` FAIT le 31/08 vers 07:50 UTC, sur feu vert explicite de Mathias : les 10
templates (mêmes IDs, aucune variable Vercel à changer) portent la maquette au logo
`logo-mail-fond.png` et l'encart CODE_SUIVI de M7. `verif-mails-brevo.ts` après coup :
« Aucun trou de variable ». Trois mails de test envoyés à Mathias (M0, M7 avec lien,
M7 numéro seul). M1 et M4, hors script, sont couverts par le PNG opaque déjà en ligne.

### Le détail de ce que portait la branche (mémo)

`chantier/nuit-autonome-30-08` porte 7 commits (recette VERTE : types, lint, build, harnais) :
logo mail opaque + M7 avec numéro de suivi · dashboard métriques complet (entonnoir, durées,
réactivité↔conversion, export CSV) · aperçu + contrôle des PDF d'impression sur la fiche ·
code fondatrice en un clic (T-021) · verrou multi-exemplaires (T-073) · 5 corrections de
performance mobile · 8 tickets neufs (T-072→T-079) · specs Cloudprinter relevées
(`SPECS-CLOUDPRINTER.md` : les produits font 210×297, les CGV disent 210×280 — T-077).

**Rien n'est actif tant que** : (1) la PR n'est pas fusionnée et déployée ; (2) pour les mails,
`node scripts/mails-atelier.mjs --pousser` n'est pas lancé avec l'accord de Mathias (M1/M4,
hors script, sont couverts par le simple déploiement du PNG opaque).

## Ce qui n'est pas mesuré — corrigé le 01/09/2026

Ce paragraphe disait deux choses fausses ; elles ont pourri sur place parce qu'elles n'ont pas
été relues quand le code a bougé. L'état réel :

**Le traceur d'audience EXISTE, et il ne compte encore rien.** `<Mesure />` est posé dans
`src/app/layout.tsx`, sur `@vercel/analytics`. Il rend `null` hors production et **reste inerte
tant que Web Analytics n'est pas activé dans le tableau de bord Vercel** — c'est un clic de
Mathias, pas un déploiement. Le filtre de fuite est en place et testé :
`src/lib/analytics/chemin.ts` masque tout segment porteur d'un jeton (`/numero/[token]`,
`?reprendre=`, `?token=`), ne laisse passer que les `utm_*`, exclut `/admin/**` en entier, et
n'envoie RIEN d'une URL qu'il n'a pas su lire. Voir T-020.
⚠️ Tant que le clic n'a pas eu lieu, **on ne sait toujours pas** combien de visiteuses arrivent
ni où elles partent : le résultat pratique est le même qu'avant, la cause est différente.

**Les rebonds Brevo SONT traités** depuis le 29/08 — voir la section « Les rebonds » plus haut,
dans ce même fichier, qui le dit et le prouve depuis toujours. Ce paragraphe la contredisait.
Le webhook (id 2158565) écrit `email_rebond` et `email_plainte` au journal, la page Santé les
montre depuis le 31/08 dans deux constats séparés (T-037).

**Ce qui manque vraiment, aujourd'hui :**
- aucune remontée d'erreur serveur autre que les logs Vercel (T-031) ;
- rien ne compare les paiements Stripe aux dossiers de la base (T-081) — le seul silence de la
  liste où l'argent est déjà encaissé ;
- personne ne serait prévenu si Google rejetait le site (T-071).

## Le piège de la mitigation Vercel

Vercel peut répondre **403** avec `x-vercel-mitigated: challenge` à tout client non-navigateur
sur un trafic qu'il juge robotique. Ce n'est pas un réglage, ça s'éteint seul. Un navigateur
passe ; Stripe et `scripts/recette.mjs` non. Test : `curl -X POST …/api/webhook` doit rendre
**400** (`missing_signature`) ; 403 = épisode en cours, attendre.
⚠️ **Ne pas couper le pare-feu** — « Attack Challenge Mode » est au niveau du PROJET et
découvrirait aussi bellajour.fr. Stripe réessaie trois jours, et l'événement se renvoie à la main.

## Avant la bascule en LIVE

Cinq tiers à faire passer en production, chacun avec son interrupteur et sa vérification :
`docs/reference/BASCULE-LANCEMENT.md`. Deux points se décident AVANT le jour J : l'immatriculation
facturation (T-075 : la fatura porte le taux, plus Stripe Tax) et les finitions Cloudprinter
(T-027). **Un mode test resté branché ne fait pas d'erreur, il fait un silence.**

## Trois dossiers sans M0 — vérifié le 07/09/2026, aucun défaut

Un audit de la base a montré que **trois dossiers sur douze n'ont jamais reçu M0**, l'accusé
de création. Le trou est réel dans les données, mais les trois cas s'expliquent, et aucun
n'est un défaut :

| Dossier | Créé | Pourquoi pas de M0 |
|---|---|---|
| `153bb6` | 25/08 | **Antérieur à M0** : le code qui l'envoie date du 28/08 (commit `1e4a6db`) |
| `1ad191` | 27/08 | Antérieur, même raison |
| `a9b0e0` | 02/09 | **Créé par un script**, pas par le parcours : son journal porte `source: test_code_fondateur`, et l'insertion directe ne passe jamais par l'envoi |

Deux choses à retenir pour la prochaine fois qu'on regardera ces chiffres :

1. **Le premier M0 réellement parti date du 01/09 12:00**, soit quatre jours après le
   déploiement du code. C'est la signature exacte du piège documenté dans
   `src/lib/atelier/CLAUDE.md` : sans `BREVO_TEMPLATE_M0_ID`, le mail est sauté **sans poser
   le verrou et sans erreur**, indéfiniment. La variable a été posée le 01/09 ; depuis, tous
   les dossiers issus du parcours ont leur M0 (vérifié : neuf sur neuf).
2. **Un dossier de test créé par script n'a pas la même chaîne de mails qu'un vrai dossier.**
   Le compter comme un trou fausse la lecture. Le journal le dit (`source`), il suffit de le
   lire avant de conclure.

Aucun correctif : il n'y a rien à corriger.

## Le poids des polices, mesuré en production le 07/09/2026

Après le déménagement de Cormorant hors du layout racine (T-064), mesure sur le site en ligne :

| Page | Polices préchargées | Poids |
|---|---|---|
| `/` (accueil) | 7 fichiers | **202 Ko** |
| `/cgv` (monde crème) | — | 156 Ko |

**202 Ko en priorité haute sur l'accueil, c'est beaucoup — et pourtant il n'y a rien à
retirer.** Vérifié face par face : les sept servent le PREMIER écran.

- Cormorant 600 **normal** — « Vos meilleurs moments méritent leur », le titre de couverture,
  seul élément du site en 600 (`ouverture.css:129`) ;
- Cormorant 600 **italique** — le mot « magazine ». Le `<em>` n'a qu'une règle de COULEUR
  (`.h-titre em`), il hérite donc de la famille et de la graisse du titre : l'italique 600 est
  bien peint, contrairement à ce qu'on pourrait croire en ne lisant que le CSS ;
- Cormorant 400 italique — l'amorce « Ce festival, cette soirée… » ;
- DM Sans (variable) — tout le corps.

Deux conséquences pratiques :

1. **Ne pas tenter `preload: false` sur `titreFort`** (la 600, déclarée dans `page.tsx`) : elle
   peint le titre du premier écran. Le retirer du préchargement échangerait 74 Ko contre un
   échange de police visible sur l'élément le plus visible du site.
2. Le seul gain possible serait un **choix de direction artistique** (une graisse en moins, un
   italique en moins), pas une optimisation technique. Ça ne se décide pas ici.

Rappel utile : toutes ces faces sont en `display: swap`. Elles ne bloquent pas le rendu — le
texte s'affiche en repli puis bascule. Les 202 Ko coûtent de la bande passante, pas un écran
blanc.

## 18/11/2026 — La page /partenaires et la connexion Google de chacun (D33, T-148), sur branche

- **Code** sur `feat/partenaires-rendez-vous`. Rien en production.
- **19/11 : formulaire de /partenaires complété (PR #394, en production)** : téléphone, début et fin de l'événement,
  nombre de participants, tout obligatoire sauf le message. **Migration `20261119_partenaires_evenement.sql` APPLIQUÉE
  le 19/11 via le MCP Supabase, sur accord explicite de Mathias** : `evenement_debut`, `evenement_fin` (date),
  `participants` (integer), contraintes vérifiées, l'API de la base les lit. Jamais encore vu sur un vrai rendez-vous.
  La routine cloud « Prépa call » est branchée (jeton et variables posés le 19/11) et a écrit dans Notion lors du test
  UQAT (pages ensuite mises à la corbeille).
- **Migration `20261118_partenaires_rendez_vous.sql` : APPLIQUÉE le 18/11 via le MCP Supabase, sur accord explicite de
  Mathias, vérifiée en SQL** (avant : aucune des trois colonnes, pas de table ; après : `google_refresh`, `google_email`,
  `google_connecte_le` sur `collectif_interlocuteurs`, `collectif_rdv_prospects` à 14 colonnes, RLS activée, zéro policy,
  index `…_creneau_unique` et `…_email_idx`, zéro ligne). Personne n'est connecté : la route des créneaux répond
  503 `agenda_non_relie`, comme prévu.
- **Variables absentes partout** : `GOOGLE_AGENDA_CLIENT_ID`, `GOOGLE_AGENDA_CLIENT_SECRET`. Aucun client OAuth n'existe
  chez Google. Personne n'est connecté : `/partenaires` montrerait la brochure et contact@bellajour.com.
- **Jamais essayé contre Google** : l'échange du code, la visio Meet, l'invitation au client.


## 16/12/2026 : la Lecture photo par photo, gardée sur le serveur

- **#478 et #479 en ligne** (D40). Bouton « Lire le projet » essayé en production sur Madrid : 31 s, 0,05 $, 99 fiches envoyées.
- **Migration `20261216_mep_lectures.sql` : APPLIQUÉE le 16/12 via le MCP Supabase, sur accord explicite de Mathias, vérifiée en SQL**
  (6 colonnes, RLS activée, zéro politique, fermée à anon et authenticated, cascade depuis `numeros`). Une ligne : Madrid, 100 fiches,
  relue par l'éditeur sans copie dans le navigateur.
- **#481 en ligne le 16/12 au soir** : la Lecture prouvée sur un deuxième projet, couleurs refaites. Bouton pressé en production sur l'Australie :
  162 photos lues (2 écartées à la main), 57 s, 0,07 $, toutes avec leurs couleurs, rangées dans `mep_lectures`.
