# Base de données

12 tables réelles (plus celles de l'Édition collective), RLS activée partout mais **contournée côté serveur par la service key**.
Chargé dès qu'on touche une migration ou le dossier supabase.

| Table | Rôle | Clé à connaître |
|---|---|---|
| `numeros` | le dossier d'une cliente, du questionnaire à la livraison | `token` unique = l'identité ; `etat` (9 valeurs) ; depuis 20260910 le prix GELÉ (`prix_centimes`, `livraison_centimes`, `livraison_niveau`, `pays_livraison`), depuis 20260916 le HT gelé `prix_ht_centimes` et `quantite` (1 à 10), depuis 20260911 `finition`, depuis 20260917 `origine` (chaud/froid, cockpit) ; `palier` est un bucket hérité, plus aucun prix n'en dépend, jamais de `drop` ; `20261024_atelier_retention_livres.sql` (T-203, **ÉCRITE le 20/10, PAS appliquée**) ajoute `photos_supprimees_le`, le marqueur « photos et fichier HD effacés » d'un dossier livré : lu en repli 42703 par `retentionLivres.ts` (script et passe quotidienne `ATELIER_RETENTION_AUTO`, qui REFUSENT d'agir sans lui) et par `select("*")` sur la fiche admin (patron d'`anonymise_le`) ; la requête de vérification est en tête du fichier |
| `waitlist` | inscrits, clients de la prévente, ambassadeurs | `email` unique, `ref_code` unique, `numero_fondateur` unique |
| `photos` | une ligne par photo déposée | `r2_key` unique, `vignette_key` ; depuis 20260921 (T-123, appliquée le 21/09 par Mathias, vérifiée en SQL) ce que la photo sait d'elle-même : `prise_le` (heure LOCALE sans fuseau, volontairement), `gps_lat/lon`, `appareil`, `largeur/hauteur`, `empreinte`, `luminance`, `lieu_ville/pays/code_pays`, et les deux marqueurs d'idempotence `metadonnees_le` / `lieu_le` |
| `mails_envoyes` | **le verrou anti-doublon** | unique (`numero_id`, `code`) |
| `pages_credits` | crédits de parrainage | `source` unique |
| `evenements` | journal append-only du dossier | `type` + `payload` jsonb |
| `notes` | carnet de l'éditeur | `qui` ; `genre` nullable depuis le 08/09 (5 valeurs, validées en TS, PAS de `check` en base) |
| `dossiers_vus` | qui a vu quoi | PK composite |
| `admin_last_seen` | singleton | PK `id boolean check(id=true)` |
| `invoice_jobs` | facturation Fatura (edge function `emit-invoices`, D22) | `stripe_payment_intent` unique ; statuts `pending` `emitting` `emitted` `error` `draft` `manual_review` `failed` `emitted_manual` ; `client`, `payload_log`, `response_log` = données perso, vidées par `anonymiser-dossiers.ts` ; écriture atelier SANS repli (un job sans série serait mal émis) |
| `weekly_metrics` | l'agrégat hebdo du cockpit (migration 20260917, **appliquée le 17/09**) | `semaine` AAAASS PK, réécrite entière par le job du lundi : idempotent |
| `cockpit_settings` | les hypothèses du cockpit | singleton `id = true`, `regle_le` null = jamais réglé |
| `mises_en_page` | la sauvegarde partagée de l'outil de mise en page interne (`20261027_mises_en_page.sql`, **ÉCRITE le 27/10, PAS appliquée**) : seule table écrite par l'outil | `source` particulier/edition/libre + contrainte de cohérence ; un seul enregistrement par `numero_id`, un seul par `magazine_id` (index uniques partiels, 23505 → 409) ; `version` = verrou optimiste ; aucun trigger, `modifie_le` posé par le code ; pas de suppression (`etat = 'archive'`) ; table neuve : sans elle, 503 `migration_mises_en_page_absente` (pas de repli) ; requêtes de vérification en tête du fichier |
| `mep_lectures` | la dernière Lecture d'un dossier (`20261216_mep_lectures.sql`, D8, **appliquée le 16/12/2026 via le MCP sur accord explicite de Mathias, vérifiée en SQL** : 6 colonnes, RLS sans politique, fermée à anon et authenticated, aller-retour prouvé sur Madrid) | une ligne par `numero_id`, part avec lui ; jsonb relu par `lireLectureIA` ; sans elle : `garde: false`, le navigateur suffit ; les deux effacements de rétention suppriment la ligne (`effacerLecture.ts`) |
| `mep_gabarits` | les gabarits enregistrés depuis l'éditeur de mise en page (`20261103_mep_gabarits.sql`, **ÉCRITE le 03/11, PAS appliquée**) | `portee` page/double, `cadres` jsonb relus par `gabaritValide`, `nb_photos` et `signature` calculés par la route ; pas de suppression (`etat = 'archive'`) ; sans elle : GET rend une liste vide, POST 503 `migration_mep_gabarits_absente` |
| `mep_lecons`, `mep_instantanes` | la mémoire de l'éditeur de mise en page (`20261110_mep_lecons.sql`, **ÉCRITE le 09/11, PAS appliquée** ; `20261117_mep_lecons_tag_corrige.sql`, appliquée le 17/11, ajoute le type `tag_corrige` à la contrainte, ÉCRITE le 17/11, PAS appliquée : sans elle la route dit ces leçons `perdues`) : un geste de l'atelier contraire à une proposition de la machine, les jalons ouverture / export, et l'instantané d'un magazine à l'export (mesures, jamais de pixels) | `cle` = la clé d'écran du projet, toujours là ; `mise_en_page_id` nullable ; `reglages` + `version` = les seuils en vigueur au moment du geste ; sans les tables : POST 503 `migration_mep_lecons_absente`, l'écran garde les leçons et réessaie ; lecture par `scripts/lecons.ts` |
| `collectif_*` (15 tables) | l'Édition collective, B2B (migration `20261013_collectif.sql`, **appliquée le 13/10 par Mathias, vérifiée en SQL** ; + `collectif_interlocuteurs` et `collectif_rendez_vous` par `20261015_collectif_rendez_vous.sql`, appliquée le 14/10, les rendez-vous D23 ; `20261016_collectif_envois.sql`, trois colonnes (versions des contenus, envoi cité), appliquée le 14/10, vérifiée en SQL ; `20261017_collectif_composition.sql` (le brief pièce par pièce, D24) et `20261018_collectif_liens_reponses.sql` (`retire_le` d'un lien, `reponse_a` d'un message, T-152) : des COLONNES, lecture repliée sans elles, écriture en 503 qui nomme le fichier ; `20261020_collectif_accord_participant.sql` (`collectif_photos.accord_version` / `accord_le`, T-184, **appliquée le 19/10 par Mathias, vérifiée en lecture**) : l'exception, l'insertion se REPLIE sans elles (le refus sans accord tient déjà) ; `20261021_collectif_demandes.sql` (T-191) : une CONTRAINTE relâchée, `collectif_contenus.type` devient la clé d'une demande, voir plus bas ; `20261022_collectif_resume_photos.sql` (T-168, T-170) : une VUE `collectif_photos_resume` (`security_invoker`, fermée à anon et authenticated), une table de cache `collectif_doublons` (RLS sans policy) et un index ; sans elles, la grille relit tout et les doublons se calculent à l'affichage (repli sur `PGRST205`), rien ne casse ; `20261023_collectif_personnes_corbeille.sql` (lot w1 des planches du 20/10, ÉCRITE le 20/10) : deux tables (`collectif_participants`, `collectif_participants_appareils`), `collectif_photos.participant_id` / `supprimee_le` / `supprimee_par`, `collectif_editions.ouverture_le`, la vue de résumé REDÉFINIE (hors corbeille, par personne, `participant_id` en 17e colonne), et depuis l'audit du 20/10 une vue NEUVE `collectif_photos_album` (les comptes de l'album d'un lien, sans repli de forme : `personnes: null` sans elle) ; lectures repliées (`lireHorsCorbeille`, ⚠️ un compte `head` filtré sur une colonne absente rend une erreur SANS code : comptes en GET `limit(0)`), écritures nouvelles en 503 `migration_personnes_absente` ; l'état d'application est dans ETAT-PRODUCTION.md ; `20261201_collectif_style_gouts.sql` (lot 2, **appliquée le 01/12, vérifiée en SQL**) : trois colonnes nullables sans défaut de `collectif_editions` (`style_ouvert_le` = le Style ouvert pour CETTE édition, `gouts` jsonb = « Vos goûts », null = rien dit, `gouts_maj_le` = verrou optimiste) ; la lecture n'a rien à replier (`select("*")`, clés absentes = fermé, rien dit), l'écriture n'a PAS de repli : 503 `migration_style_absente` ; requête de vérification en tête du fichier) ; `20261202_collectif_propositions_style.sql` (lot 2 tranche 3, **APPLIQUÉE le 01/12 avec l'accord de Mathias, vérifiée en SQL (14 colonnes, RLS, 0 ligne)**) : une table NEUVE `collectif_propositions_style`, UNE ligne par magazine (`unique (magazine_id)`, deux clés étrangères en cascade, `check (validee_le is null or publiee_le is not null)`, index par édition, RLS fermée) : `contenu` jsonb de l'atelier (relu par `lireProposition`), `choix` jsonb réservé au client (tranche 4), `version` = verrou optimiste, `maj_le` posé par le code ; l'état (à préparer, brouillon, publiée, validée) se DÉRIVE des dates, l'état de l'édition ne bouge pas ; sans elle : lecture = « pas de proposition » (PGRST205 qui nomme la table), écriture = 503 `migration_proposition_style_absente` ; requêtes de vérification en tête du fichier) | aucune clé étrangère vers `numeros` ; tokens uniques de 32 caractères ; aucun chiffre par défaut ; tour publié figé par trigger ; pas de repli (tout ou rien, `begin`/`commit`) : une table absente rend 503. Règles dans `src/lib/collectif/CLAUDE.md` |
| `cartes_cadeau`, `credits_mouvements`, `cartes_mails` | Noël 2026 (`20261116_noel_cartes_cadeau.sql`, **appliquée le 16/11 via le MCP sur accord explicite de Mathias, vérifiée en SQL** : 3 tables, RLS sans policy, index présents) : la carte vendue, le grand livre du crédit par adresse canonique (le solde = la somme, on n'efface ni ne modifie jamais), le verrou des mails GC1 à GC5 | `code` BJ-CADEAU-XXXXXX unique, `token` 32 caractères ; `livemode` sur chaque ligne (base de prévisualisation = production) ; un seul reliquat par carte, un seul débit par commande (index uniques partiels). Règles pures : `src/lib/atelier/carteCadeau.ts` |
| `visuels_rotations` + panier Storage public `visuels-site` | les visuels datés du site réglés dans l'admin (Site · Visuels) (`20261126_visuels_rotations.sql`, **appliquée le 26/11 via le MCP sur accord explicite de Mathias, vérifiée en SQL** : table, RLS sans policy, 3 contraintes, panier public 50 Mo, 5 types) | `emplacement` = clé de `MEDIA` (relue en TS, pas de check) ; `vide` = rien sur la période ; `valide` = en ligne ; sans table : le site montre les défauts du code, l'admin répond 503 `migration_visuels_absente` ; supprimer une ligne laisse le fichier dans le panier ; `20261127_visuels_mobile_defaut.sql` (**appliquée le 27/11 via le MCP sur accord explicite de Mathias, vérifiée en SQL** : 3 colonnes, contrainte `visuels_rotations_cadrage`, 0 ligne touchée) ajoute `fichier_mobile`, `cadrage` (check `NN% NN%`) et `defaut` : lecture en repli 42703 (`lireLignesVisuels`), écriture d'un de ces champs sans elle = 503 `migration_visuels_v2_absente`, jamais de champ perdu |
| `polices`, `combos` | la BIBLIOTHÈQUE DE POLICES de l'atelier (`20261209_polices_combos.sql`, **appliquée le 09/12 via le MCP sur accord explicite de Mathias, vérifiée en SQL** : 17 + 9 colonnes, RLS sans politique, fermées à anon et authenticated) : une facette (famille, graisse, italique) par ligne, ses octets dans R2 (`polices/<id>/<aléa>.<ttf\|otf>`), ce que le serveur a lu (`mesures` : noms, métriques, signes, chasses au format de `chassesPolices.ts`) et sa licence ; les combos `TC-xx` (titre, texte, légende) | `empreinte` sha256 unique (le même fichier n'entre qu'une fois) ; la licence COMPLÈTE (ofl, apache ou achetée + nom + preuve) fait l'usage client, sinon essai interne, DÉRIVÉ par le code (`usageDeLaPolice`, `src/lib/polices/regles.ts`), jamais par la base ; `code` des combos attribué par le code, jamais réutilisé ; pas de suppression (`etat = 'archive'`) ; sans les tables : la page le dit, les écritures 503 `migration_polices_absente` |

RPC : `assign_numero_fondateur(p_email)`, appelée par `/api/webhook`.

**Le schéma `auth` est entré dans le produit le 04/09** (comptes clientes) : `auth.users` est
géré par Supabase Auth, jamais par une migration à nous. On n'y touche que par l'API admin
(`auth.admin.createUser`, `generateLink` — `@/lib/compte/session`). Deux points d'accroche dans
le schéma public : `numeros.compte_id` (FK vers `auth.users`, `on delete set null`) et le miroir
`waitlist.credit_consomme_le` / `credit_code`. ⚠️ **`compte_id` n'est PAS la seule façon de voir
ses dossiers** : le rapprochement par `email_canonical` opère aussi, à condition que l'email du
compte soit confirmé. La règle vit dans `@/lib/compte/rattachement`, pas dans une requête.

⚠️ Les tables `contacts`, `referrals`, `points_log`, `influencers` **n'ont jamais existé**.
Si une doc ou un prototype les cite, c'est une invention à corriger.

## La règle d'or des migrations

**Mathias applique les migrations lui-même. Personne d'autre ne les roule.**
Je n'applique JAMAIS une migration en production sans son accord explicite dans la conversation.

Conséquence directe, et c'est la plus importante de ce fichier :
**tout code qui lit ou écrit une colonne fraîche DOIT prévoir le repli sur l'erreur « colonne
inconnue »** — un second select, ou un insert/update sans la colonne. Sinon, pendant la
fenêtre entre le déploiement du code et l'application de la migration, la fonctionnalité tombe.
Ce repli existe déjà dans `donnees.ts`, le webhook Cloudprinter et la route de transition.
⚠️ **Le code d'erreur n'est pas le même en lecture et en écriture** (prouvé en prod le
03/09/2026) : un SELECT d'une colonne inconnue rend `42703`, mais un INSERT/UPDATE qui la
nomme rend **`PGRST204`** (« Could not find the column in the schema cache »). Un repli
d'écriture borné à `42703` ne se déclenche jamais — attraper LES DEUX.
⚠️ **Et un compte `head: true` n'a PAS de code du tout** (mesuré le 20/10/2026 sur la vraie
base) : filtré sur une colonne inconnue, il rend 400 avec une erreur `{ message: "" }`, sans code
(un HEAD n'a pas de corps). Aucun repli ne peut le reconnaître. Un compte qui filtre sur une
colonne fraîche se fait en GET `select("id", { count: "exact" }).limit(0)` : même nombre exact,
aucune ligne, et le vrai `42703`.

⚠️ **Le repli a un revers, et il a déjà mordu** : il fait DISPARAÎTRE le champ du patch en silence.
Une colonne jamais migrée donne un code qui « marche » et une donnée qui n'est jamais enregistrée.
Après toute migration, vérifier que la donnée arrive vraiment — pas seulement que la page s'affiche.

⚠️ **Une CONTRAINTE ne se sonde pas comme une colonne** (T-191, `20261021_collectif_demandes.sql`,
qui relâche le `check` de `collectif_contenus.type`). PostgREST ne montre pas les `check` : aucun
`select` ne dit si la migration est passée. Le code ne nomme aucune colonne fraîche (rien à
replier) ; il SONDE par une insertion vouée à l'échec (`src/lib/collectif/sondeDemandes.ts`) :
une édition qui n'existe pas, donc 23514 si la contrainte est là (PostgreSQL vérifie les `check`
AVANT d'écrire la ligne), 23503 si elle est relâchée (la clé étrangère refuse, l'instruction est
annulée). Aucune ligne ne survit dans aucun cas. Une écriture réelle refusée en 23514 répond un vrai
503 `migration_demandes_absente`. Après l'avoir appliquée : la requête de vérification est en tête
du fichier (`pg_constraint`), puis un envoi sur une demande nouvelle doit arriver dans
`collectif_contenus` avec sa clé « d-… » comme `type`.

## État connu

**`20260917_cockpit.sql` (`weekly_metrics`, `cockpit_settings`, `numeros.origine`) a été appliquée le 17/09/2026
via le MCP Supabase sur accord explicite de Mathias**, après vérification en SQL que son premier passage
à la main n'avait rien créé (les trois objets absents, les colonnes témoins présentes). Les trois objets et
la ligne de réglages sont vérifiés ; le job a tourné et lu la base (aucune semaine complète à écrire ce jour-là).

**`20260914_atelier_archive.sql` (colonne `numeros.archive_le`, T-113) a été appliquée le 14/09/2026 sur
accord explicite de Mathias** (colonne, index et cache PostgREST vérifiés). Le repli 42703 reste en
place partout (`lireNumeros`, `/numero`, `/compte`, la santé, la relève) : dormant, comme les autres.

**`20260911_atelier_finition.sql` (colonne `numeros.finition`) et
`20260916_atelier_exemplaires_prix_ht.sql` (`prix_ht_centimes`, `quantite`) ont été appliquées le
16/09/2026 par Mathias**, quelques minutes APRÈS la fusion de la PR #145 (colonnes vérifiées en base
ensuite). Ce sont les migrations du dépôt dont le code d'ÉCRITURE ne se replie pas, et c'est
délibéré : un repli ferait imprimer une couverture brillante à un client qui a cliqué « mate », ou
un seul exemplaire à qui en a payé trois, en silence et sur un objet fabriqué. La route rend un 500
franc qui nomme la migration dans les logs. La LECTURE, elle, se replie partout.
⚠️ Le repli d'écriture de la transition retire désormais UNE colonne à la fois (celle que PostgREST
nomme dans son message), pas toutes les colonnes fraîches d'un coup : prouvé le 16/09, l'ancien
retrait en bloc faisait perdre le prix gelé pour une seule colonne absente.
`20260910_atelier_prix_gele.sql` **est appliquée** (les quatre colonnes sont en base, vérifié le
11/09 et le 15/09).

26 fichiers sur disque, 23 dans l'historique appliqué. **`20260908_notes_genre.sql` (colonne `notes.genre`, T-096) a été appliquée le 08/09/2026 sur accord explicite de Mathias**, et le revers a été CONTRÔLÉ, pas supposé : une note écrite par la vraie route porte bien `genre='page'` en base, l'écran l'étiquette, l'export la filtre. La note de vérification a été supprimée derrière. `20260901_atelier_retention.sql`
(colonne `numeros.anonymise_le`, T-076) a été **appliquée le 02/09/2026** (colonne présente, vérifiée).
Trois anciennes (`20260528_*`,
`20260704_notion_synced`) sont absentes de l'historique mais leurs colonnes existent : appliquées
hors CLI. Le détail à jour, avec ce qui manque, est dans `docs/reference/ETAT-PRODUCTION.md`.
