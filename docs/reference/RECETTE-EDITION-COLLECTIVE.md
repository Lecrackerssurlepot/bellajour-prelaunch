# Recette de l'Édition collective

Liste complète à passer avant d'ouvrir une édition à un vrai client.
Première passe : 10/12/2026, avant Agicap (Noël du hub de Lisbonne, plus de 60 participants), sur `main` a9305f29.
Elle a été faite sur une édition jetable « TEST AGICAP », par un serveur local branché sur la vraie base, mails coupés.

**Colonne Qui** :
- A1 à A8 : agents (voir en bas) ;
- M : Mathias, sur un vrai téléphone.

**Colonne État** :
- ✅ : prouvé ;
- ❌ : défaut ;
- ⚠️ : marche, mais il y a une décision à prendre ;
- — : pas encore passé.

Les constats détaillés, avec leurs preuves, sont dans `design-explorations/recette-agicap-2026-12-10/` (hors git).

## Réglages de production lus le 10/12 (sans rien écrire)

| Réglage | État en prod |
|---|---|
| `COLLECTIF_OUVERT` | posé (Production + Preview) |
| `COLLECTIF_MAILS` | posé (Production) |
| `COLLECTIF_CODE_APPAREIL` | **posé (Production)** : le 1er appareil qui écrit garde la main, les autres reçoivent un code |
| `COLLECTIF_RETENTION_AUTO` | posé (Production + Preview) |
| `COLLECTIF_STYLES` | absent : le Style s'ouvre édition par édition (`style_ouvert_le`) |
| Migrations 20261024, 20261026, invitation | appliquées |

## A. Création et réglages (atelier)

| N° | Test | Ce qui doit se passer | Qui | État |
|---|---|---|---|---|
| A-1 | Créer une édition en 6 étapes | Organisation, événement, nom et mail du responsable obligatoires ; Entrée ne crée jamais ; « Magazine 1 » ajouté | A5 | ✅ 6 étapes, Entrée ne crée rien, Magazine 1 ajouté |
| A-2 | Date de clôture passée | Refusée à la création | A5 | ✅ 422 « date déjà passée », jours passés barrés |
| A-3 | Ouverture et clôture | Heures de Paris justes ; avant l'ouverture, le participant voit « pas encore ouvert » | A5 | ✅ 23 h 59 Paris juste ; « Pas encore ouvert… vendredi 11 décembre à 14 h 50 » |
| A-4 | Plafond par personne vide | Le lien général se ferme, et l'écran le dit avant le choix ; les liens de groupe restent ouverts | A5 | ✅ le dépôt dit avant le choix que le plafond n'est pas réglé ; liens de groupe ouverts |
| A-5 | Plafond par lien | Chaque lien de groupe porte son nombre ; atteint, le participant le voit | A4 | ✅ plafond 5 : « 3 photos refusées… nombre de photos prévu par personne » |
| A-6 | Pages, devis, interlocuteur | Enregistrés et relus sur la fiche | A5 | ⚠️ enregistré et relu ; interlocuteur non testé |
| A-7 | « À compléter » | Chaque manque renvoie à la bonne étape | A5 | ✅ chaque « Compléter » mène à la bonne étape |
| A-8 | Demandes sur mesure | Le client les voit dans « À faire » | A5 | ✅ 4 demandes ajoutées d'office, visibles dans « À envoyer » |
| A-9 | Style fermé puis ouvert pour cette édition | Le client voit « Bientôt », puis les goûts ; les autres éditions ne bougent pas | A5 | ✅ « Bientôt » puis 8 questions ; les autres éditions ne bougent pas |
| A-10 | Texte d'invitation | 280 caractères au plus ; figé à partir du BAT | A3 | ⚠️ partage coupé à 280 au mot, mais le champ accepte 1000 sans compteur |

## B. Espace du responsable : ordinateur 1440, tablette 768, téléphone 390 et 375

| N° | Test | Ce qui doit se passer | Qui | État |
|---|---|---|---|---|
| B-1 | Arrivée par le lien | Le tableau de bord s'ouvre, menu fermé, rien de coupé ni de débordant | A3 | ✅ menu fermé, aucun débordement aux 4 tailles |
| B-2 | Inviter au téléphone | Le partage natif s'ouvre directement ; le QR est à gauche du « ··· » ; ni « Imprimer » ni « Par mail » | A3 + M | ✅ partage natif direct, QR à gauche du « ··· », ni Imprimer ni Mail |
| B-3 | Inviter à l'ordinateur | Lien copié, QR affiché, message lisible | A3 | ✅ fenêtre QR + Copier le message + Nouveau lien |
| B-4 | Photos | Grille sur toute la largeur, filtres (Toutes, Liens, Personnes), Favoris à la hauteur du titre | A3 | ✅ grille pleine largeur, filtres, Favoris à la hauteur du titre |
| B-5 | Photo en grand | Jamais recadrée ; on passe d'une photo à l'autre ; on la supprime | A3 | ✅ jamais recadrée (contain, ratio juste), supprimer/restaurer OK |
| B-6 | Personnes | Les 60 noms, chacun avec son compte juste | A3 | ⚠️ comptes justes ; les inscrits SANS photo sont invisibles du responsable |
| B-7 | Créer, modifier, supprimer un lien de groupe | Le participant d'un lien supprimé voit « lien mort » | A3 | ✅ créer, renommer, supprimer ; lien mort clair |
| B-8 | Arrivées en direct | Une photo déposée ailleurs apparaît en 30 s au plus (Photos) ou 60 s (tableau de bord), sans recharger | A3 | ✅ photo visible en 24 s, tableau de bord en 28 s |
| B-9 | Parler à l'atelier | Envoyer, recevoir, non-lu sur le menu, pièce jointe, « / » | A3 | ✅ messages, « / », pièce jointe, non-lu en 28 s |
| B-10 | Documents | « À faire » en tête, le document s'ouvre | A3 | ⚠️ « À faire » en tête ; ouverture d'un document non testée |
| B-11 | Style : les huit questions de goût | Réponses gardées ; figées après une proposition publiée | A3 | ✅ « Vous le choisirez ici, bientôt » clair |
| B-12 | Style : la proposition | Changer d'ambiance, choisir une couverture, demander « Autre style », valider (définitif) | A3 | ✅ ambiance, couverture, Autre style, Valider (sous-titre en retard) |
| B-13 | Terminer la collecte | Deux choix (tout envoyer, ou choisir des favoris d'abord) ; les liens se ferment | A3 | ❌ le « ··· » du tableau de bord termine sans proposer « favoris d'abord » ; la page Photos, elle, propose les deux |
| B-14 | BAT | Double page, « Que changer ? », valider au dernier tour seulement | A3 | ✅ Valider seulement au dernier tour |
| B-15 | Deuxième appareil sur le lien du responsable | En lecture, avec « Recevoir un code » ; le code donne la main | A3 + M | ⚠️ écran clair ; code non prouvable en local (mails coupés) : à tester par Mathias |
| B-16 | Saisie au téléphone | Champs de 16 px (pas de zoom iPhone), clavier qui ne cache pas le bouton | A3 + M | ✅ champs 16 px au téléphone, gros boutons 44 px (quelques petits dans Atelier) |

## C. Dépôt des participants

| N° | Test | Ce qui doit se passer | Qui | État |
|---|---|---|---|---|
| C-1 | Première visite par `/l/<clé>` | Prénom et mail, accord sans le mot « IA », puis dépôt | A4 + A7 | ✅ accord sans « IA », dépôt OK |
| C-2 | Retour sur le même appareil | Reconnu, sans redemander le nom | A4 | ✅ reconnu au retour (Chrome) |
| C-3 | Même personne, autre appareil (même mail) | Comptée comme une seule personne ; photos déjà envoyées marquées « déjà là » | A4 | ✅ même mail, autre appareil : une personne, « déjà là » |
| C-4 | Lot de 50 photos et plus | Toutes arrivent ; barre de progression juste | A4 + M | ✅ 60 photos en 12 s sur iPhone |
| C-5 | Choisir deux fois les mêmes photos | « Déjà là », 0 doublon en base | A4 | ✅ « 60 photos étaient déjà dans l'album », 0 doublon |
| C-6 | Même photo par deux personnes | Mesuré : gardée deux fois (connu) ; les quasi-doublons sont visibles côté atelier | A4 | ⚠️ même photo par deux personnes = 2 lignes (connu), repérées comme doublons côté atelier |
| C-7 | HEIC sous Chrome ou Android | Vignette affichée, original gardé | A4 + M | ✅ HEIC sous Chrome : vignette OK |
| C-8 | Vidéo, Live Photo, fichier de plus de 50 Mo | Vidéo et gros fichier refusés avec une phrase ; Live Photo = la photo fixe | A4 + M | ⚠️ vidéo refusée avec phrase ; une image de 102 Mo est réduite à 12 Mo sans message |
| C-9 | Réseau coupé en plein envoi | Attend le réseau, reprend seul, sans perte ni doublon | A4 + M | ✅ « Connexion perdue. Reprise automatique. » 40/40 |
| C-10 | Page fermée en plein envoi | Au retour, « N photos non arrivées » → Reprendre ; sinon, rattrapage serveur | A4 | ⚠️ Reprendre marche ; photos de moins de 10 min : compteur doublé (lignes fantômes) |
| C-11 | Écran verrouillé en plein envoi (iPhone) | Reprend au déverrouillage | M | — à faire par Mathias sur iPhone |
| C-12 | Plafond atteint | Le reste du lot est refusé avec une phrase ; supprimer une photo libère la place | A4 | ✅ refus avec phrase ; supprimer libère la place |
| C-13 | « Tout l'album » | N'apparaît que quand quelqu'un d'autre a déposé sur le lien | A4 | ✅ « Tout l'album » seulement quand un autre a déposé |
| C-14 | Supprimer depuis la photo ouverte | Disparaît pour le participant et pour le responsable | A4 | ✅ disparaît des deux côtés |
| C-15 | Collecte pas encore ouverte, puis close | Le bon écran ; les envois déjà partis finissent quand même | A4 | ✅ pas encore ouvert / close : bons écrans ; envois partis finissent |
| C-16 | 60 personnes derrière une même IP (Wi-Fi de la soirée) | Aucun refus pour cause de frein ; temps de réponse mesuré | A2 + A4 | ✅ 70 présentations même IP : 0 refus (2,2 s) ; dépôts < 1 s |
| C-17 | Prénoms accentués, doubles noms, émojis | Gardés tels quels partout | A4 | ✅ « Zoé-Anaïs O'Brien 🎄 » gardé tel quel |

## D. Stockage et données (pour l'IA et les mails à venir)

| N° | Test | Ce qui doit se passer | Qui | État |
|---|---|---|---|---|
| D-1 | Une photo en base | `participant_id`, `deposant`, lien, accord et sa version, date de prise de vue, GPS si présent | A4 | ✅ participant, lien, accord, date, GPS, lieu : tout présent |
| D-2 | La même photo dans R2 | Original, vignette et version moyenne sous `collectif/<édition>/photos/<photo>/` | A4 | ✅ 63/63 originaux et vignettes dans R2 |
| D-3 | Plus de 1 000 photos | Comptes justes sur le tableau de bord, Photos et la fiche atelier (limite de lecture Supabase) | A4 | ✅ 1 173 photos : mêmes comptes partout |
| D-4 | Lot atelier | Fichiers renommés (rang, lien, personne, date) ; aucune collision malgré les `IMG_xxxx.JPG` | A4 | ✅ noms uniques « 116 - Sales - Zoe Roux - 12 dec 2026 - … » |
| D-5 | Liste des participants | Nom et mail de chacun récupérables, pour les mails d'envoi d'une version | A4 | ⚠️ nom + mail lisibles à l'atelier, mais aucun export |
| D-6 | Prêt pour la lecture IA | Ce que la lecture IA devra utiliser (id de la photo ou nom du lot, jamais le nom d'origine) | A2 | ⚠️ la lecture IA relie par nom d'origine : à passer sur l'id de la photo avant de l'utiliser en B2B |

## E. Atelier pendant la session

| N° | Test | Ce qui doit se passer | Qui | État |
|---|---|---|---|---|
| E-1 | Fiche : chaque onglet | Tout s'ouvre, chiffres justes, rien de cassé | A5 + A8 | ✅ 9 onglets, chiffres exacts à 1 197 photos |
| E-2 | Clore maintenant, puis Rouvrir | Le client voit l'état changer ; Rouvrir refusé après une proposition publiée ou un BAT publié | A5 | ✅ Clore / Rouvrir ; Rouvrir refusé après publication |
| E-3 | Reculer la date de clôture d'une édition close par le temps | Mesuré : rouvre-t-elle la collecte sans la règle de Rouvrir ? | A5 | ⚠️ reculer la date d'une édition close par la date la rouvre sans garde-fou |
| E-4 | Déposer et remplacer un document | Le client le voit, avec l'ancien remplacé | A5 | ⚠️ dépôt OK, mais pas de « remplacer » ; type « Devis signé » présélectionné |
| E-5 | Messagerie atelier | Répondre, non-lus des deux côtés | A5 | ✅ non-lus des deux côtés |
| E-6 | Ouvrir le Style et lire les goûts | Les réponses du client sont lisibles | A5 | ✅ goûts lus ; figés après publication |
| E-7 | Publier une proposition, puis une deuxième | Le client voit la nouvelle ; ses choix restent | A5 | ✅ 2e proposition, choix du client gardés |
| E-8 | Modifier une palette de la bibliothèque après publication | Mesuré : la proposition du client change-t-elle ? | A5 | ⚠️ la proposition relit la bibliothèque en direct : ne jamais modifier un style publié |
| E-9 | Mise en page : ouvrir l'édition dans l'éditeur | Photos et goûts chargés ; poser des pages, enregistrer, rouvrir : rien de perdu | A5 | ✅ éditeur : 6 pages posées, rechargé, rien perdu |
| E-10 | Mise en page sans BAT publié | Rien ne change chez le client | A5 | ✅ rien ne change chez le client |
| E-11 | BAT : publier le tour 1, notes du client, publier le tour 2 | Le tour 1 reste figé | A5 | ✅ tour 1 figé après le tour 2 |
| E-12 | « Vue du responsable » | Ne prend pas la place du responsable, ne marque rien « lu », refuse d'envoyer un message | A5 | ✅ ne prend pas la place, ne marque rien lu, message refusé |
| E-13 | « Vue du responsable » : ce qui écrit encore | Liste des gestes qui partent au nom du client (goûts, BAT, terminer, liens, photos) | A5 | ❌ la vue atelier peut encore valider le BAT, terminer, créer des liens… au nom du client |

## F. Une mise à jour ne casse pas la session en cours

| N° | Test | Ce qui doit se passer | Qui | État |
|---|---|---|---|---|
| F-1 | Ce qui est lu en direct au lieu d'être figé | Liste : questions de goût, styles, textes d'accord, menus, plafonds | A2 | ⚠️ règle écrite : goûts, styles, accord, moteur d'envoi à ne pas toucher |
| F-2 | Déploiement Vercel pendant un envoi | Les envois en cours finissent ; la page ne casse pas | A2 | ✅ un déploiement n'interrompt pas un envoi en cours |
| F-3 | Replis de migration (erreur 42703, colonne absente) | Aucun chemin qui perd une donnée en silence | A2 | ✅ migrations appliquées, accord enregistré sur 635/635 photos |
| F-4 | Règle « ce qu'on peut toucher pendant qu'une édition est ouverte » | Écrite, en une page | A2 | ✅ règle en 10 lignes livrée |

## G. Mails

| N° | Test | Ce qui doit se passer | Qui | État |
|---|---|---|---|---|
| G-1 | Aperçu de chaque mail collectif | Espace prêt, lien régénéré, nouveau lien, retrouver mon espace, code, rendez-vous : charte V2 | A5 | ✅ 6 mails en charte V2 |
| G-2 | Liens des mails | Toujours bellajour.fr, jamais vercel.app | A5 | ✅ liens https://www.bellajour.fr, jamais vercel.app |
| G-3 | Le lien du responsable | Ne part qu'au responsable | A5 | ✅ seul le responsable reçoit son lien |
| G-4 | Ce qui ne part pas | BAT publié, proposition publiée, message de l'atelier : aucun mail (décision) | A5 | ⚠️ aucun mail pour BAT, proposition, message de l'atelier |
| G-5 | Réception réelle | Un « espace prêt » à l'adresse de Mathias (sur son go) | M | — à faire par Mathias |

## H. Clarté et boutons inutiles (agents qui découvrent le produit)

| N° | Test | Ce qui doit se passer | Qui | État |
|---|---|---|---|---|
| H-1 | Responsable RH, pressé, au téléphone | Sait inviter, voir les photos et parler à l'atelier sans aide | A6 | ⚠️ clair pour voir les photos ; « quoi faire maintenant » absent de l'accueil |
| H-2 | Participant en soirée, Android, n'a jamais vu Bellajour | Dépose en moins d'une minute, comprend ce qu'il accepte | A7 | ✅ dépôt compris et fait en 9 s |
| H-3 | Quelqu'un de nouveau à l'atelier (Louis) | Crée une édition, suit la collecte, répond, ferme | A8 | ⚠️ création et suivi OK ; « publier le tour » peu visible |
| H-4 | Inventaire des boutons | Chaque bouton sert ; aucun qui ajoute une étape | A6 + A7 + A8 | ⚠️ doublons : QR = Inviter au bureau, deux « Terminer », « Partager avec mon équipe » |

## I. Vrai téléphone (Mathias)

Liste de gestes donnée à part : iPhone Safari (Photothèque de 50 photos, écran verrouillé, 4G, partage natif, QR scanné par
un autre téléphone, deuxième appareil sur le lien du responsable) et Android Chrome (HEIC, retour sur le lien).

## Les agents

| Agent | Rôle | Modèle |
|---|---|---|
| A1 | Vérifications automatiques (types, lint, build, deux harnais) | haiku |
| A2 | Stabilité, mises à jour, sécurité, charge | sonnet |
| A3 | Espace du responsable, 4 tailles | sonnet |
| A4 | Dépôt, stockage, données (scripts + SQL) | sonnet |
| A5 | Atelier, style, mise en page, BAT, mails | sonnet |
| A6 | Première fois : responsable RH | sonnet |
| A7 | Première fois : participant | haiku |
| A8 | Première fois : Louis à l'atelier | haiku |
