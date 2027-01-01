# Décisions

Une ligne par décision qui coûterait cher à redécouvrir. Ce qu'on a tranché, la date,
et la conséquence à respecter ensuite. Ce n'est pas un journal des changements :
si l'information est déjà dans le code ou dans l'historique git, elle n'a rien à faire ici.

Format : `D<n> (JJ/MM/AAAA) — la décision. **Conséquence :** ce qu'il faut faire ou vérifier après.`

---

D1 (27/08/2026) — Un skill utilisateur nommé `design` masquait le skill natif Claude Design ;
renommé en `claudekit-design` (dossier, frontmatter, chemins de scripts).
**Conséquence :** aucun skill utilisateur ne porte le nom d'une commande native.
À vérifier avant tout ajout de skill.

D2 (27/08/2026) — La bibliothèque typographique des numéros vit dans `assets/typo`, jamais
dans `public/` : le dépôt est PUBLIC, et committer une police, c'est la redistribuer.
60 polices en OFL ou Apache sont versionnées ; 76 dont la licence l'interdit, ou qui n'en
portent aucune, sont exclues par `assets/typo/.gitignore` et ne vivent que sur le disque.
**Conséquence :** avant d'ajouter une police, vérifier qu'un fichier de licence l'accompagne
ET qu'il autorise la redistribution. Sans ça, l'ajouter au `.gitignore`. Audit dans
`assets/typo/LICENCES.md`. Deux polices posent en plus un problème d'usage commercial
(Firty, non commercial ; Willing Race, dérivée d'un logo NBC) : à ne pas poser sur un
numéro vendu.

D3 (27/08/2026) — La page d'accueil est refondue : une couverture qui se pose puis
s'ouvre en plein écran, suivie du récit de marque en sept pages plein écran. Livrée
sur la branche `accueil-univers`, PAS sur `main` : remplacer l'accueil d'un site qui
vend, avec quatorze fondateurs aux droits ouverts, demande que la preview Vercel soit
vue avant la production.
**Conséquence :** `.at-accueil` scope entièrement les deux feuilles de style et porte
les états `pret`/`plein` — le retirer dépeint la page. Les composants S1Hero,
S2Collection, S3Method et S4Final restent sur le disque hors routage : leur contenu
part vers la page produit, ne pas les nettoyer.

D4 (27/08/2026) — Le prototype de référence (`design-explorations/`) et la
bibliothèque typographique (`assets/typo/`) ne sont TOUJOURS PAS versionnés. Ils
portent la direction artistique, le wording verrouillé et les 60 polices libres.
Un `git clean` les efface sans avertissement.
**TRANCHÉ le 28/08/2026 : on ne les versionne pas.** Décision de Mathias, prise en
connaissance du risque, après qu'il lui a été présenté deux fois.
**Conséquence :** ne PAS reposer la question. Ces dossiers restent hors git et donc sans
sauvegarde : un `git clean`, un disque perdu ou un changement de machine les efface. Voir
D8 pour la règle qui protège du reste (`git add -A` interdit à la racine). Si le sujet
revient un jour, la proposition qui était sur la table était de versionner les 5 Mo de
sources de `design-explorations/` sans les 52 Mo d'exports, que `artboards/scripts/`
sait refabriquer.

D5 (27/08/2026) — L'accueil est fusionné dans `main` SANS que la barre de tête ait été
vue sur un Android réel : aucun appareil sous la main, et l'émulation ne reproduit pas
le défaut (le coût est une rastérisation sur le GPU du téléphone, pas sur celui du Mac).
Le repli anti-jank n'est donc PAS posé : `.at-nav` reste en `backdrop-filter: blur(20px)`
sur un `position: fixed`, la construction exacte diagnostiquée sur `/preventes/prix` en
juin (commit 246d8e5), avec un flou plus lourd de 2 px. La règle de CLAUDE.md ne dit pas
« risque » mais « jank garanti ». Risque accepté en connaissance de cause. Ceci lève la
réserve de D3, sans la satisfaire.
**Conséquence :** la correction est écrite d'avance, il n'y a qu'à la poser — le patron
`.pv-nav--flat` (détection UA scopée à la page, fond quasi-opaque, blur retiré sur
Android SEUL, desktop et Safari iOS pixel-identiques), déjà en place à trois endroits.
À poser dès qu'un Android passe à portée, ou au premier signalement d'une barre qui
accroche au défilement. ⚠️ Web Analytics n'est pas activé sur le projet : on n'a
aujourd'hui AUCUN moyen de voir un décrochage Android. Une visiteuse qui subit le jank
ne le signale pas, elle part. L'activer est le préalable pour que cette décision soit
surveillable autrement qu'au hasard d'un prêt de téléphone.

D6 (27/08/2026) — Audit d'optimisation du site, mené sur la branche `optim/audit-27-08`
et PAS sur `main` : les correctifs de performance touchent le footer de huit pages qui
vendent et la barre de la prévente. Le poids du premier chargement de l'accueil passe de
1719 Ko à environ 670 Ko, mesuré en production avant, calculé après.
**Conséquence :** trois pièges découverts ne doivent JAMAIS être « réparés » par le geste
intuitif.
1. `--bj-nav-h` est référencé onze fois et défini nulle part. Le définir ferait descendre
   les treize `<main>` du site de 76 px d'un coup, en plus de la compensation que chaque
   page pose déjà. Le token vivant s'appelle `--bj-topbar-h`. Une variable fantôme dont
   la définition casse la page est pire qu'une variable fantôme.
2. `/lancement` porte encore le squelette d'une deuxième page d'accueil complète, en
   `noindex`. Son commentaire disait « retirer robots au moment de la mise en ligne » ;
   la consigne est périmée et désamorcée sur place. Suivre l'ancienne donnerait deux
   accueils concurrents, dont le faux vend « l'album d'exception ».
3. Un bloc `openGraph` posé sur une page REMPLACE celui du layout racine, Next ne fusionne
   pas en profondeur. Un bloc partiel efface l'image de partage. C'est ce qui privait
   l'accueil d'aperçu sur Instagram, premier canal d'acquisition.
⚠️ Arbitrage assumé, facile à défaire : `preload: false` sur Cormorant 500/600
(`layout.tsx`) retire 75 Ko du chargement de TOUTES les pages, au prix d'un échange de
police au premier affichage de /preventes, /ambassadeurs, /admin, /legal, /merci,
/inviter et /lancement — les seules qui peignent vraiment ces faces. Si l'effet déplaît,
retirer la ligne suffit.
⚠️ Des erreurs `react-hooks` subsistent, et `reactCompiler` est ACTIF dans
`next.config.ts`. Elles ne cassent rien aujourd'hui, mais ce sont les règles sur lesquelles
le compilateur décide de mémoïser : le genre de bug qui n'apparaît qu'en production.
⚠️ **CORRIGÉ le 28/08 : « dix-huit composants routés » était faux.** Trente-deux des
cinquante-cinq problèmes vivaient dans sept fichiers que RIEN n'importait — l'ancienne
landing de prévente — dont la TOTALITÉ des `react-hooks/refs`, `exhaustive-deps` et
`immutability`. Aucun compilateur ne les voyait passer. Ces fichiers sont désormais dans
`archive/landing-waitlist/` (voir D12). Restent 23 problèmes en code servi : 19
`set-state-in-effect`, 1 `purity`, 3 variables mortes.

D7 (27/08/2026) — La grille de photos de `/admin/atelier/[token]` sert les ORIGINAUX R2
(plafond 5200 px, plusieurs Mo pièce) dans des vignettes de 84 px. À l'ouverture d'une
fiche c'est de l'ordre de 35 à 45 Mo, et 250 à 350 Mo une fois la grille dépliée, décodés
sur le thread principal. C'est l'écran que l'atelier laisse ouvert toute la journée.
**Conséquence :** CORRIGÉ le 28/08/2026, par le chemin qui était annoncé ici. Le worker
produisait déjà une vignette de 320 px (`reduire.worker.js`) ; elle dormait dans IndexedDB
et ne quittait jamais le navigateur. Elle part désormais sur R2 en second objet, à côté de
l'original (`cleVignetteR2`, `numeros/<id>/photos/<photoId>/vignette.jpg`), et `donnees.ts`
la signe à côté. La grille sert ~20 Ko par case au lieu de plusieurs Mo.
Six points à ne pas défaire :
1. **La vignette part AVANT que la photo compte comme envoyée**, dans la foulée du PUT de
   l'original et sur le même `item.xhr`. Lâchée en tâche de fond, elle courrait contre la
   confirmation : `/complete` ferait son HEAD, ne trouverait rien, et l'objet arriverait
   une seconde plus tard — payé au stockage, lu par personne.
2. **Cette voie ne peut pas échouer.** Succès, refus, réseau coupé, chien de garde : toutes
   les issues mènent à `envoyee`, et aucune ne passe par `echecEnvoi()`, qui renverrait
   l'original tout entier. Perdre une photo pour un fichier de 20 Ko serait absurde.
3. **`vignette_key` est écrite par `/complete` après un HEAD**, jamais sur la déclaration du
   navigateur. Même règle que `taille` : seule la mesure fait foi. Une colonne remplie sur
   une promesse produit des cases vides, ce qui est pire que l'original lourd.
4. **Les deux lectures ont leur repli 42703** (`lirePhotos`, `marquerArrivee`). Sans eux,
   pendant la fenêtre entre le déploiement et la migration, une fiche n'afficherait AUCUNE
   photo et un dépôt en cours ne se confirmerait jamais — pas « sans vignettes », bloqué.
5. **La vignette est toujours `.jpg`**, quel que soit le format d'origine : ce n'est pas une
   copie du fichier déposé, c'est un canvas ré-encodé. Dériver son extension du MIME
   d'origine annoncerait un `.heic` contenant du JPEG.
6. **Le dépliage par tranches de douze RESTE.** Les dossiers antérieurs n'ont pas de
   vignette tant que `scripts/vignettes-rattrapage.ts` n'est pas passé, et un HEIC que le
   navigateur n'a pas su décoder n'en aura jamais — la fiche retombe alors sur l'original,
   exactement comme avant.
Rattrapage des dossiers existants : `npx tsx --tsconfig tsconfig.json
scripts/vignettes-rattrapage.ts` (`--essai` pour compter sans écrire). Idempotent, ne se
lance pas tout seul : une relève quotidienne qui télécharge des originaux serait une
facture de sortie R2 récurrente pour un travail qui, par nature, se termine.
⚠️ Le script verse `.env.local` dans `process.env` avant tout appel à `r2.ts`. Sans ce
geste il annonce ses photos puis s'arrête sur « R2_ENDPOINT manquant » : `r2.ts` est écrit
pour Next, qui charge le fichier tout seul — un script lancé par tsx n'a pas ce service.
**MESURÉ le 28/08 sur la base de production**, migration appliquée et rattrapage passé :
49 photos confirmées, **66,2 Mo d'originaux contre 0,62 Mo de vignettes — 107 fois plus
léger**. Aucune photo indécodable. Seconde exécution : « rien à rattraper », l'idempotence
tient.

D8 (27/08/2026) — INCIDENT, et il change le contexte de D4. Pendant l'audit, des
`git add -A` ont fait entrer dans les commits de la branche les quatre dossiers
volontairement non versionnés : `design-explorations/`, `assets/typo/`,
`legal-source/` et `bellajour_layout_template.schema/`. La branche a été poussée sur
GitHub, qui est PUBLIC. Elle a depuis été supprimée du dépôt distant et le travail
rejoué sur une branche propre ; `main` n'a jamais été touchée.
Ce qui a tenu : le `.gitignore` de D2. Les 76 polices non redistribuables ont bien
été écartées, seules les 60 libres sont montées. Aucune violation de licence.
Ce qui est passé : les explorations de direction artistique, les sources légales
`.docx` et le schéma de gabarits.
**Conséquence :** deux règles pour la suite. (1) Ne JAMAIS faire `git add -A` à la
racine de ce dépôt tant que D4 n'est pas tranchée — nommer les chemins, ou passer
par `git add -p`. (2) Ces dossiers sont désormais SUIVIS par un commit qui a existé
publiquement : si D4 conclut à ne pas les publier, en tenir compte, une suppression
de branche ne réécrit pas ce qui a pu être cloné.
⚠️ Corollaire du même incident : un `git reset --hard` a effacé
`design-explorations/` du disque, parce que le commit accidentel l'avait rendu
suivi. Restauré et recompté (123 fichiers, 958 polices). C'est exactement le
scénario contre lequel D4 met en garde, et il s'est produit PARCE QUE les dossiers
avaient été commités par erreur. Un dossier non versionné est plus sûr qu'un
dossier versionné à moitié.

D9 (28/08/2026) — Le footer crème (`src/app/sections/Footer.tsx`, servi par `/preventes`,
`/preventes/prix`, `/merci`, les trois pages ambassadeurs et `/lancement`) a VOCATION À
DISPARAÎTRE. Décision de Mathias. C'est pourquoi le lien TikTok n'y a pas été posé alors
qu'il l'a été dans le footer sombre de l'accueil.
**Conséquence :** ne rien y investir. Les correctifs de tokens du 27/08 qui le remettent
d'aplomb restent utiles tant qu'il est servi, mais toute nouvelle fonctionnalité va dans
`(atelier)/components/Footer.tsx` uniquement. Le jour où les pages qu'il sert seront
retirées ou refondues, il part avec elles — ainsi que le composant partagé
`components/InstagramLink.tsx`, dont il est le dernier appelant routé (les trois autres
sont hors routage, sauf `/inviter`).

D10 (28/08/2026) — Le récit de l'univers garde le DÉFILEMENT NATIF. Le problème posé
était réel : qui descendait vite déclenchait sept secondes de chorégraphie et traversait
des écrans à moitié écrits. Trois pistes ont été pesées, deux écartées.
- **Forcer le clic, supprimer le défilement** : écarté. C'est la famille de bugs que ce
  dépôt connaît déjà — `globals.css` porte un `overflow-anchor:none` posé À CAUSE du
  défilement piloté de la prévente, qu'il a fallu réactiver sur `/preventes/prix` parce
  que la barre d'URL de Chrome/Android faisait sauter le contenu. S'y ajoute la casse du
  clavier, de Page suivante, de la recherche dans la page et des lecteurs d'écran — sur
  un trafic majoritairement tactile, le pire terrain possible.
- **N'ouvrir le défilement qu'une fois tout chargé** : écarté. Ne traite pas la cause. Le
  problème n'est pas le chargement, c'est une chorégraphie qui démarre sans son lecteur.
- **RETENU : la révélation s'adapte au rythme du lecteur.** Le séquenceur mesure la
  vitesse de défilement ; au-delà du seuil, la page pose `.vite`, ses retards tombent à
  zéro et son fondu se réduit à `--dur`. Elle est donc DÉJÀ COMPOSÉE quand elle passe.
  En dessous, la chorégraphie complète, inchangée.
**Conséquences, dans l'ordre où elles se casseraient :**
1. ⚠️ **Le drapeau `data-pilote` sur `<html>` n'est pas un détail.** Les DEUX boutons qui
   tournent les pages défilent eux-mêmes, à plus de 1600 px/s au moment où la page
   suivante franchit le seuil de l'observateur. Sans lui, un clic supprime la
   chorégraphie qu'il demande. Il vit sur le document parce que les deux boutons sont
   dans des composants DIFFÉRENTS (`Ouverture.tsx` et `Univers.tsx`) : aucun ne peut lire
   l'état local de l'autre. Les deux le posent, le retirent, et le nettoient au démontage.
2. ⚠️ **La vitesse est LISSÉE, et le seuil de 900 px/s n'est tenable que grâce à ça.** Le
   défilement arrive par à-coups : sur une mesure brute, un seul cran de molette suffirait
   à franchir 900 en pleine lecture calme. Ne pas retirer le lissage sans remonter le seuil.
3. ⚠️ **Le `!important` sur `transition-duration` est délibéré.** Plusieurs pages
   surchargent la transition de leurs propres éléments avec la MÊME spécificité et plus
   loin dans le fichier (`.sl2-scene .v[data-t].vu`) : elles gagnaient à l'ancienneté. Une
   valeur unique couvre toutes les propriétés déclarées, y compris celles qu'une page
   ajouterait demain.
4. Le fondu n'est pas supprimé, seulement raccourci : un texte qui surgit d'un coup fait
   un à-coup plus violent que le vide qu'on corrige.
5. La décision se prend à l'entrée et ne se rejoue pas : une page traversée vite reste
   composée si l'on y revient. On ne redéroule pas une séquence sous les yeux de
   quelqu'un qui remonte.

D11 (28/08/2026) — Vérifier une mise en production sur `bellajour.fr` juste après un push
peut montrer L'ANCIENNE VERSION pendant plusieurs minutes, sans que rien ne soit cassé :
le cache de périphérie de Vercel sert une copie (`x-vercel-cache: HIT`, `age` de plusieurs
centaines de secondes) qui référence les anciens fichiers. Ce n'est PAS Cloudflare, qui
répond `cf-cache-status: DYNAMIC` sur cette page.
**Conséquence :** le juge de paix est l'URL de déploiement Vercel
(`bellajour-prelaunch-git-main-….vercel.app`), qui contourne ce cache. Et un test
d'attente doit chercher un marqueur qui n'existe QUE dans la nouvelle version — chercher
une chaîne présente des deux côtés fait croire au succès immédiat. Les deux erreurs ont
été commises le 28/08.

D12 (28/08/2026) — Les sept fichiers de l'ancienne landing de prévente que plus rien
n'importait (`Hero`, `Anxiete`, `BrandIntro`, `Solution` et ses trois visuels, `Album`,
`FinalWaitlist`, `FAQ`, `StickyVText`, `StickyJoinCTA`) sont ARCHIVÉS, pas supprimés :
`archive/landing-waitlist/`, hors du périmètre d'ESLint et de `tsconfig`. Décision de
Mathias : « les supprimer, ce n'est plus jamais les retrouver ».
Ils portaient 32 des 55 problèmes ESLint du dépôt pour un gain nul — aucun bundle ne les
contient. Le lint ne parle désormais que du code qui tourne.
**Conséquence :** un fichier archivé s'ouvre, se lit, et revient par un `git mv`. Mais il
ne suit plus rien : ni les corrections de tokens du 27/08, ni les règles React. Le
ramener, c'est reprendre le travail où il s'est arrêté.
⚠️ `sections/Footer.tsx` n'est PAS parti : sept pages le servent encore (D9).
⚠️ `S1Hero`, `S2Collection`, `S3Method`, `S4Final` non plus : ils portent le texte de la
future page produit (voir CLAUDE.md), ils ne sont pas orphelins par accident.

D13 (28/08/2026) — `/preventes`, `/preventes/prix` et `/lancement` sont RETIRÉES de la
ligne. Décision de Mathias : « /preventes c'est du passé, on ne l'utilisera plus. »
Trois **307 temporaires vers `/`** dans `next.config.ts`, et le code dans
`archive/preventes/` et `archive/lancement/` (chacun son README).
**Pourquoi 307 et non 308 :** une permanente se grave dans le cache des navigateurs pour
des mois. Le jour où l'on voudrait rouvrir l'une de ces URL, les visiteurs déjà passés
continueraient d'être renvoyés sur `/` sans qu'aucun déploiement n'y puisse rien. Trois
lignes se retirent en dix secondes ; une 308 ne se retire pas du navigateur d'autrui.
**Pourquoi une redirection et non un 410 :** les mails déjà partis (W6, P1, P2) pointent
sur /preventes, et 14 fondateurs peuvent rouvrir un vieux message n'importe quand. C'est
l'argument que `lib/prevente.ts` oppose depuis le début au 404.
**Conséquence — trois choses vivaient dans `preventes/` et servaient AILLEURS.** Sorties
avant l'archivage, sans quoi `/ambassadeurs` et `/merci` seraient tombées avec :
- `pricing.ts` → `src/lib/pricing.ts` (le calculateur ambassadeur s'en sert) ;
- `navbar.css` → `src/app/components/navbar.css` (`AmbassadeurNav` et `/merci`) ;
- `Navbar.tsx` → RÉÉCRIT en `src/app/merci/Navbar.tsx`. Pas recopié : celui de la
  prévente observe `#s1` pour devenir solide et fait défiler vers `#s4`, dont aucun
  n'existe sur /merci. L'observateur ne s'armait jamais, la barre restait transparente
  au-dessus d'un fond crème, et « Participer aux préventes » menait à rien.
Le logo de `AmbassadeurNav` pointe désormais `/` tout court (il préservait le `?ref` vers
la racine de la prévente ; un code de parrainage de prévente n'a rien à dire à l'Atelier).
Les liens de `/merci` aussi.
⚠️ **Le drapeau `PREVENTE_FERMEE` reste indispensable.** Il ferme `/api/checkout` et
bascule `/api/offer-state` — deux routes qui n'ont PAS bougé. Vérifié en production le
28/08 : `offerMode: "closed"`, 100 fondateurs sur 100.
⚠️ **Ne pas confondre retirer les pages et effacer la prévente du produit.** Les CGV v3.0
maintiennent 14 fondateurs en régime transitoire. `/api/webhook` (les remboursements),
`/merci`, `/inviter`, les pages légales, les crédits de parrainage et `lib/prevente.ts`
sont intacts. Ce qui est archivé, ce sont les pages de VENTE, pas le contrat.


D14 (28/08/2026) — **Le questionnaire n'a plus de question facultative.** Déclenché par un
dossier réel : le 27/08, une cliente venue de l'extérieur a rempli l'occasion et l'histoire,
puis est arrivée dans l'atelier **sans titre et sans une seule photo**. Rien n'avait échoué.
Les écrans 1, 2 et 3 laissaient passer un champ vide, l'écran 3 proposait même explicitement
« Je ne sais pas encore, choisissez pour moi », et `POST /api/atelier/numero` n'exigeait que
le prénom et l'email. Un dossier incomplet n'était pas un accident : c'était le comportement
normal.
**Ce qui est exigé désormais** — occasion, histoire (20 caractères), titre, prénom, email,
téléphone. Les six, des deux côtés.
**Une seule source : `src/lib/atelier/questionnaire.ts`**, module PUR, lu par le
questionnaire ET par la route. Deux copies de la règle auraient divergé au premier
ajustement, et la divergence se serait vue au pire endroit : un écran qui dit « c'est bon »
suivi d'un serveur qui répond « non ».
**Pourquoi le serveur revérifie tout.** Un navigateur ne garantit rien : un brouillon
localStorage d'une version antérieure (créé quand l'occasion et le titre étaient
facultatifs), un onglet resté ouvert pendant un déploiement, un appel direct. La route
renvoie `{ error: "champ_manquant", champ }` et le questionnaire repose la cliente sur
l'écran concerné — un « réessayez » devant un formulaire qui a l'air complet ne se répare
pas tout seul.
**Pourquoi 20 caractères pour l'histoire, et pas plus.** Le seuil est calé sur un dossier
RÉEL : la cliente du 25/08 a écrit « On doit ressentir les 9 ans d'amour » (35 caractères).
C'est court, et c'est un vrai brief. Un seuil à 60 l'aurait renvoyée à son clavier pour rien.
**Le téléphone n'est plus facultatif** (décision de Mathias, avec l'explication à l'écran).
Cloudprinter l'EXIGE dans l'adresse de commande : sans lui, on envoyait le numéro de
l'atelier à sa place (repli `TELEPHONE_CONTACT`, impression.ts) et le transporteur appelait
donc Bellajour le jour où il ne trouvait pas la porte. Il est stocké NORMALISÉ
(« 0769710686 » depuis « 07 69 71 06 86 ») : c'est la forme que Cloudprinter attend, et la
normaliser au moment de la commande obligerait à refaire le même travail des deux côtés.
Une phrase à l'écran dit à quoi il sert — un champ obligatoire dont on tait la raison se lit
comme un fichier qu'on constitue.
⚠️ **Cela ne répare PAS la cause des photos manquantes.** Les six champs sont remplis avant
l'écran 5 ; l'abandon, lui, a lieu APRÈS. Ce qui manque est ailleurs et reste à faire : rien
ne part au moment de la création du dossier (elle donne son email et reçoit le silence), et
M2 arrive entre 24 h et 46 h plus tard selon l'heure d'inscription, parce que le seuil est à
24 h et que la relève passe une fois par jour à 7 h UTC.

D15 (28/08/2026) — **Elle croyait avoir fini.** Suite de D14, et c'est la partie qui
coûtait le plus. Le dossier du 27/08 n'était pas seulement incomplet côté atelier : la
cliente n'avait aucune raison de se douter qu'il manquait quelque chose. Trois causes,
trois correctifs.
**1. L'écran 4 se refermait sur lui-même.** « Où vous envoyons-nous votre couverture ? /
Vous la recevez sous 48 h. Gratuitement, sans engagement. » — on donne ses coordonnées, on
reçoit sa couverture. Rien n'annonçait le dépôt. La promesse reste, mais une phrase
annonce l'étape suivante et le bouton la NOMME : « Passer à mes photos », plus
« Continuer », qui sur un dernier écran de coordonnées se lit comme « valider ma demande ».
**2. M0, l'accusé, part maintenant à la création du dossier.** Avant, le premier mail du
parcours était M1, qui exige un dépôt TERMINÉ : une cliente qui s'arrêtait à l'écran 5
donnait son adresse et recevait le silence, jusqu'à M2 le lendemain (voire le
surlendemain).
Il **ne remercie pas, il dit ce qui manque** : un accusé « nous avons bien reçu votre
demande » confirmerait le malentendu au lieu de le lever. Il porte aussi le lien permanent
du numéro — avant lui, le token ne vivait que dans le localStorage de son appareil, et un
onglet fermé rendait le dossier injoignable.
**Template Brevo 38**, poussé et vérifié le 28/08 (`node scripts/mails-atelier.mjs
--pousser --seulement M0` — le drapeau `--seulement` est né ici : `--pousser` seul
réécrit les dix templates, dont neuf qui n'avaient rien demandé). `BREVO_TEMPLATE_M0_ID`
est posé en local ; **tant qu'il ne l'est pas sur Vercel, M0 ne part pas en production**
et la page santé l'annonce.
**Ses bornes, tenues par verif-atelier :** la relève ne le rattrape que si le dossier a
MOINS de 24 h (au-delà, M2 dit la même chose en mieux) ; jamais deux fois (verrou
`mails_envoyes`) ; jamais à un dépôt terminé ; jamais rétroactivement aux dossiers
antérieurs au branchement. Best-effort strict : une création de dossier ne doit jamais
échouer sur un mail.
**3. L'admin affichait « Photos reçues » avec zéro photo.** C'est l'état de NAISSANCE d'un
dossier (`photos_recues`), posé à la fin de l'écran 4, bien avant le dépôt — et c'est ce
qui a fait lire un dossier ouvert comme une demande complète. La ligne porte désormais le
tag « dépôt non terminé » à côté du titre, avec deux libellés distincts au survol (aucune
photo / photos là mais jamais envoyées). Le libellé de l'état n'a PAS bougé : changer la
valeur de l'enum demanderait une migration pour un problème d'affichage.
⚠️ **Ce qui reste ouvert et n'est PAS traité ici** — M2 arrive encore entre 24 h et 46 h
selon l'heure d'inscription ; une seule relance part à vie (`sante.ts` exclut volontairement
le dépôt non terminé des « oubliés », correction du 25/08 qu'il ne faut pas défaire à la
légère) ; aucun rebond Brevo n'est traité, donc une adresse mal tapée tue le dossier en
silence.

D16 (29/08/2026) — **Le seuil de relance du dépôt passe de 24 h à 12 h.**
`DELAI_RELANCE_DEPOT`, dans mails.ts, nommé plutôt que laissé en `JOUR` : c'est un
réglage produit, pas une unité de temps.
**Pourquoi.** Le seuil n'est PAS le délai réel. La relève ne passe qu'une fois par jour
(7 h UTC, et Vercel déclenche dans l'heure qui suit) : le mail part au premier balayage
POSTÉRIEUR au seuil. À 24 h, le « J+1 » annoncé valait donc entre 24 h et 46 h selon
l'heure d'inscription. Cas mesuré, et c'est le dossier qui a lancé tout ce chantier :
ouvert le 27/08 à 10 h 24 UTC, il n'avait que 20,6 h au balayage du 28/08 à 7 h — rien
n'est parti ; sa relance n'est tombée que le 29/08 à 7 h 20, quarante-cinq heures plus
tard. Deux jours de silence pour quelqu'un qui venait de laisser son adresse.
À 12 h, toute inscription d'avant ~19 h est relancée le lendemain matin, et le pire cas
retombe à ~31 h.
**Pourquoi pas plus bas.** En dessous, ce n'est plus le seuil qui borne mais le passage
quotidien de la relève : on gagnerait zéro minute. Et le plancher est humain — quelqu'un
qui commence son dépôt le soir doit pouvoir le finir le lendemain sans avoir été relancé
entre-temps.
⚠️ **LE FILET DE M0 A DÛ SUIVRE, ET C'EST LE VRAI PIÈGE DE CE CHANGEMENT.** Le bloc qui
rattrape un M0 raté se termine par un `break`. Sa borne était `JOUR` : la laisser là
pendant que M2 descendait à 12 h aurait créé une fenêtre de douze heures où un dossier
partait avec M0 et **n'atteignait jamais la relance** — un mail d'accusé à la place
d'une relance, sans rien dans les logs pour le dire. Les deux bornes lisent désormais la
MÊME constante et ne peuvent bouger qu'ensemble. Cinq assertions le verrouillent
(« aucun trou entre l'accusé et la relance »), dont une qui rejoue le dossier réel du
27/08.

D17 (29/08/2026) — **Les rebonds Brevo sont écoutés, et la faute de frappe attrapée
avant.** `sendBrevoEmail` ne savait qu'une chose : Brevo a ACCEPTÉ le mail. Le verrou de
`mails_envoyes` l'enregistrait comme « envoyé », alors que le verdict réel (arrivé,
rebondi, bloqué) tombe quelques secondes plus tard et que personne ne l'écoutait.
Conséquence d'une adresse mal tapée : M0 rebondit, la cliente ne reçoit jamais son lien,
ne dépose rien, M2 rebondit à son tour, et comme une seule relance part à vie, le dossier
meurt. Dans l'atelier, il ressemblait à une cliente qui prend son temps. **C'était le seul
point du parcours qui échouait sans laisser de trace nulle part.**
**Deux couches, et l'ordre compte.** Le garde-fou de saisie évite ; le webhook rattrape.
Aucun des deux ne suffit seul : un garde-fou ne connaît pas les domaines d'entreprise
morts, et un webhook n'arrive qu'après.
**La règle vit dans un module PUR** (`rebond.ts`) : `hard_bounce`, `blocked`,
`invalid_email` → adresse morte ; `spam` → elle a REÇU (deux phrases différentes dans le
journal, sinon on appelle une cliente pour lui dire qu'on n'arrive pas à la joindre) ;
`soft_bounce` et `deferred` → ignorés, ils sont temporaires et Brevo réessaie.
**Le secret reste dans un en-tête.** Brevo ne signe pas ses webhooks, mais il accepte des
en-têtes personnalisés (vérifié dans leur documentation avant d'écrire la route) : la
règle du projet tient, aucun secret dans l'URL.
**Le webhook ne décide RIEN** — aucun changement d'état, aucun mail. Selon le dossier, la
bonne suite est un coup de téléphone, une adresse corrigée à la main, ou rien. Une machine
qui trancherait se tromperait, et en silence.
**Aucune migration** : `evenements` porte le signal, comme `remboursement`. La liste le lit
dans la MÊME requête que les remboursements — deux allers-retours pour une poignée de
lignes auraient coûté la même latence deux fois à chaque ouverture de la table de travail.
⚠️ **Damerau et pas Levenshtein**, et ce n'est pas de l'académisme : l'inversion de deux
lettres voisines est la faute de frappe la plus fréquente, et Levenshtein la compte pour
DEUX opérations. Avec un plafond à 1, le garde-fou ratait `gmial.com` — le cas nº1 qu'il
était censé attraper. Mesuré, corrigé, verrouillé par assertion.
⚠️ **Le plafond reste à UN caractère.** À deux, on se met à « corriger » des domaines
parfaitement réels (`free.fr` vers `live.fr`), et une suggestion fausse est pire que pas
de suggestion : elle invite la cliente à casser une adresse qui marchait.
**Éprouvé en local** : les cinq portes du webhook (sans secret 404, mauvais secret 404,
`delivered` ignoré sans toucher la base, adresse inconnue 204, corps illisible 400), le
chemin réel (1 dossier journalisé) et son REJEU (0, idempotence par `message-id`). La
fausse alerte de test a été retirée du journal — l'adresse de Flore fonctionne, son M2 a
été remis le 29/08 à 08:20.

**Remplacée par D21 (01/10/2026).**

D18 (16/09/2026) — **Le Royaume-Uni reste à 20 % de TVA dans le prix, mise de côté puis
reversée après immatriculation britannique.** Décision de Mathias, à valider par le comptable
avant la première commande britannique.

Le contexte. Depuis le 15/09, le prix d'un magazine est HT × TVA du pays de livraison
(`TAUX_TVA_PAYS`, pays.ts). Le Royaume-Uni est hors Union, donc hors du guichet unique OSS ;
le 11/09 il était à 0 avec la douane au client, le tableur du 15/09 l'a mis à 20 % (« la TVA du
pays »). La question du 16/09 : ces 20 % sont-ils une TVA, alors que Bellajour n'a pas de
numéro de TVA britannique ?

Ce qui a été établi. Depuis le 1er janvier 2021, pour un colis de moins de 135 £ vendu à un
particulier au Royaume-Uni, c'est le VENDEUR étranger qui facture la TVA britannique à la vente,
et l'obligation de s'immatriculer là-bas commence à la première vente, sans seuil. Un magazine
Bellajour est toujours sous 135 £. Prélever 20 % à la commande est donc le comportement attendu
par leur règle ; ce qui manque est l'immatriculation, qui se demande en ligne, prend des semaines
et peut être datée au jour de la première vente.

Ce qui est tranché.
1. Le site garde `GB: 20` : un Britannique paie le même TTC qu'un Français. Aucun changement de code.
2. Les 20 % encaissés sur une commande britannique sont isolés en comptabilité comme « TVA UK
   collectée, non versée » (ligne à créer par le comptable), jamais lus comme de la marge.
3. Dès la PREMIÈRE commande britannique réelle, Mathias lance l'immatriculation auprès de
   l'administration britannique ; à l'obtention du numéro, tout ce qui a été mis de côté est
   déclaré et versé. Une inscription tardive et volontaire se régularise ; la pénalité
   éventuelle est à chiffrer par le comptable.

Le risque qui reste, et il n'est pas fiscal. Tant que le numéro britannique n'est pas sur la
déclaration en douane, le transporteur peut réclamer la TVA d'importation au client à sa porte :
il aurait payé deux fois. La déclaration est remplie par Cloudprinter : il faut leur demander
comment ils traitent les envois vers le Royaume-Uni (droits payés à l'avance ou non, où porter
le numéro). La page de commande prévient déjà, avant le paiement, qu'un colis hors Union peut
supporter des frais à l'arrivée (`HORS_UE`, CasesEtCommande.tsx), et les CGV v4.0 le disent
(art. 4.3 et 10.4).

**Conséquence :** ne pas repasser GB à 0 sans rouvrir cette décision. Deux gestes hors code
attendent : la ligne comptable séparée, et l'immatriculation à la première commande.

D19 (21/09/2026) — **Le papier intérieur suit la finition choisie par le client : brillant
(gloss, `pageblock_130mcg`) sous une couverture brillante, satiné (silk, `pageblock_130mcs`)
sous une couverture mate.** Décision de Mathias.

Le contexte. Le 15/09, le papier intérieur avait été fixé au gloss pour tout le monde, parce
qu'en France le silk part d'une autre usine et coûte 9,22 € HT de port au lieu de 6,46 (relevé du
11/09, re-devisé le 16/09). Mais la page produit promettait « couché satiné » et les CGV disaient
« couché brillant » : deux textes, deux papiers, et un seul objet imprimé (Merisa, 21/09, gloss).

Ce qui est tranché. Le client ne choisit qu'un mot, brillant ou mat, et ce mot décide de tout
l'objet : le pelliculage de la couverture ET le papier des pages. Une commande mate française
coûte donc 2,76 € HT de port de plus, à notre charge (le port facturé au client est fixe par
zone) ; le cockpit le verra. Le dos se calcule avec le bulk du papier réel (gloss 0,80, silk
0,90), et tout ce qui juge ou découpe une couverture reçoit la finition avec la pagination.

**Conséquence :** `papierInterieurPour(finition)` est le seul chemin vers la référence du papier
intérieur ; la page produit et le bon de commande le disent au client. Les CGV (annexe « Papier »,
FR/PT/EN) disent encore « couché brillant » pour tous : texte légal, à corriger avec l'accord
explicite de Mathias.

D20 (25/09/2026) — **On imprime plus de pages que facturé quand la composition l'exige, à nos
frais ; jamais moins.** Décision de Mathias.

Le contexte. Le dossier d'Eloïse a été chiffré à 48 pages à la publication de l'aperçu, puis
composé en 50 : l'atelier pose le nombre de doubles pages que l'histoire demande, et il le
découvre en composant, pas en devisant. Le prix, lui, est gelé depuis le 10/09 et avait déjà été
encaissé. Aucune double page n'était supprimable sans défaire une maquette que la cliente venait
de valider.

Ce qui est tranché. La pagination de fabrication n'est plus celle de la facture. Un surplus de
pages part à l'impression sans que rien ne soit redemandé au client, et l'écart est pour nous :
« le client ne peut pas se plaindre s'il y a plus de pages que ce qui a été annoncé ». Le sens
inverse reste interdit : on ne livre jamais un objet plus mince que celui qu'on a vendu. La règle
est donc ASYMÉTRIQUE, et c'est voulu.

Ce qui en découle dans le code. `numeros.nb_pages` ne dit plus que ce qui a été FACTURÉ et ne
bouge plus après le gel du prix ; la pagination IMPRIMÉE se lit dans le PDF du bloc et pilote le
dos, la largeur de la couverture, la référence produit et `total_pages`. Un manque refuse la
commande, un surplus la laisse passer en l'écrivant au journal (`pagination_surplus`) et en
l'affichant au panneau avant le clic.

**Conséquence :** ne jamais « réparer » un écart en corrigeant `nb_pages` à la main — ce serait
regeler le prix d'un dossier encaissé. Et ne jamais rendre la règle symétrique « par propreté » :
le sens compte plus que la symétrie. Le surplus est une dépense réelle, que le cockpit pourra
chiffrer à partir du journal.

D21 (01/10/2026) — **Les ventes vers le Royaume-Uni sont suspendues : la destination est
retirée du site.** Décision de Mathias, sur avis du conseil compta.

Le contexte. D18 avait tranché l'inverse quinze jours plus tôt : garder les 20 % dans le prix,
les isoler en comptabilité comme « TVA UK collectée, non versée », et lancer l'immatriculation
britannique à la première commande réelle. Cette décision supposait qu'on pouvait encaisser
d'abord et régulariser ensuite.

Ce qui a été établi. On ne peut pas. Pour un bien de moins de 135 £ vendu à un particulier du
Royaume-Uni, l'immatriculation TVA britannique est obligatoire **dès la première vente, sans
seuil** : il n'existe aucune fenêtre pendant laquelle encaisser 20 % serait régulier. Garder
cette taxe sans numéro, c'est collecter ce qu'on n'a pas le droit de collecter, et exposer le
client à une seconde TVA réclamée à la frontière sur le même colis.

Ce qui est tranché. La destination sort de la zone de livraison. Le Royaume-Uni n'apparaît plus
dans aucun menu, aucun prix ne se calcule pour lui, et les CGV, la page Livraison et les mentions
légales ne l'annoncent plus. D18 est close **sans avoir jamais servi** : zéro vente britannique
constatée en base le 01/10/2026, donc rien à rembourser et rien à régulariser.

Ce qui en découle dans le code. `PAYS_CONNUS` énumère les trente-deux pays que le code connaît,
`PAYS_SUSPENDUS` en retire le Royaume-Uni, et `PAYS_LIVRAISON` est ce qui reste. Le pays garde
son libellé, son taux de 20 %, son indicatif et sa zone de port : tout est conservé mais
inatteignable, parce que le chiffrage passe sans exception par `normaliserPays`. Le harnais
prouve l'étanchéité sur les six chemins, et pas seulement l'absence de l'option dans le menu.

**Conséquence :** réactiver le Royaume-Uni = retirer son code de `PAYS_SUSPENDUS`, une ligne.
Mais **pas sans une décision explicite d'immatriculation TVA britannique**, dont le coût et le
volume restent à évaluer. Et ne pas rouvrir D18 : son raisonnement était juste, sa prémisse
— « on peut encaisser avant de s'immatriculer » — était fausse.

D22 (07/10/2026) — **La fatura atelier s'émet seule sur deux cas, et sur eux seulement : le
Portugal continental (FAT2026, IVA23) et la France métropolitaine (FR2026, IVA20).** Tout le
reste s'arrête en contrôle manuel. Décision de Mathias.

Le contexte. Depuis la fermeture de la prévente (24/08), aucune vente atelier n'entrait dans
`invoice_jobs` : six ventes ont été facturées à la main (FAT2026/19 à 23, FR2026/1). L'ancien
émetteur facturait tout à 23 % portugais, en série par défaut, ce que le comptable a jugé faux
le 01/09.

Ce qui est tranché.
- **Une vente livrée en France se facture à 20 % sur la série FR2026, quel que soit le pays de
  l'usine** : la société s'immatricule à la TVA en France. Le pays d'usine n'est plus une donnée
  de facturation, on ne l'ajoute pas.
- **Une vente livrée au Portugal continental se facture à 23 % sur FAT2026**, client
  « Consumidor Final », comme avant.
- **Madère et Açores passent en contrôle manuel** : les taux de 22 % et 16 % et la coupure des
  codes postaux à 9500 ne sont pas confirmés par le comptable (`TAUX_REGIONAUX_CONFIRMES` reste
  à `false`).
- **Tout autre pays, et tout client qui saisit un numéro de TVA, passent en contrôle manuel** :
  leur régime n'est pas tranché, ces cas sont rares, on les traite à la main.
- La base est le montant RÉELLEMENT encaissé (`amount_received`), crédit fondateur et port
  offert déduits, jamais le prix de grille. HT = TTC ÷ (1 + taux).
- Mise en service en BROUILLON (`INVOICE_AUTO_FINALIZE` absent) : chaque fatura est relue et
  finalisée à la main dans InvoiceXpress jusqu'à ce que Mathias pose ce secret à `true`.
- La nota de crédito d'un remboursement reste manuelle ; une alerte mail la signale.

**Conséquence :** la table vit dans `src/lib/atelier/facturation.ts` (`REGLES_FACTURE`) et
nulle part ailleurs ; l'Edge Function `emit-invoices` n'en connaît que ce que le job lui écrit.
Ajouter un pays = une ligne dans cette table ET la taxe dans `TAXE_PAR_TAUX` de l'émetteur,
après décision du comptable. Ne pas « simplifier » en émettant au taux normal du pays : c'est
précisément le défaut qu'on a corrigé.

D23 (14/10/2026) — **Les rendez-vous de l'Édition collective se prennent DANS l'espace client,
sur les disponibilités du responsable du projet.** Décision de Mathias, qui remplace la ligne
« Pas de moteur de créneaux » du PRD §0.5.

Ce qui est tranché.
- L'espace affiche les prochains créneaux LIBRES ; il n'emmène pas sur Google Agenda.
- Les créneaux viennent de l'agenda de la personne responsable du projet, Mathias ou Louis,
  choisie dans la fiche atelier.
- **Rien du contenu de l'agenda ne se montre** : seulement libre ou pas libre.
- Le rendez-vous pris s'affiche dans l'espace, un mail de confirmation part avec le lien, et le
  client peut le déplacer.
- Le plus simple qui tienne ces quatre points : pas d'outil de plus si on peut l'éviter.

**Conséquence :** T-148. Les règles des créneaux (jours, heures, durée, délais) et le texte du
mail ne se devinent pas : ils attendent Mathias. Le mot du dirigeant, lui, reste comme il est
pour l'instant (PRD §12.14).

D24 (14/10/2026) — **Le brief d'un magazine se compose pièce par pièce, de n'importe quel
style.** Proposition de Mathias (retours du 14/10, point 4), maquettes « Tout, en vrac »,
« Typographies » et « Modifier une partie » validées le 14/10. Elle REMPLACE la règle du 08/10
(« tout l'intérieur suit le style choisi ; seule la couverture peut venir d'un autre »).

Ce qui est tranché.
- Chaque pièce dit d'où elle vient : la palette, les typographies, chaque double page aimée et
  chaque couverture aimée peuvent venir de styles différents. L'atelier harmonise l'ensemble et
  le montre au bon à tirer.
- « Voir tout le style » montre un style en entier ; on peut le prendre en entier (palette,
  typographies, doubles pages) ou en partie.
- Une catégorie (les typographies par exemple) met d'abord le choix du client, puis ce qui vient
  des styles qu'il a déjà pris ailleurs, puis le reste.
- Modifier une partie ouvre seulement cette partie, le choix en haut, avec un retour facile.

Ce que je décide seul, faute de mot de Mathias (réversible) :
- Un brief se valide avec une palette, des typographies, la place du texte et au moins une
  double page ; les couvertures restent facultatives. Cinq doubles pages au plus, tous styles
  confondus (le nombre de types).
- Prendre un style en entier remplace la palette, les typographies et les doubles pages ; il
  garde les couvertures aimées et la place du texte.

**Conséquence :** migration `20261017_collectif_composition.sql` (la palette, les typographies
et les doubles pages disent leur style), T-151.

D25 (19/10/2026) — **Le responsable d'une édition peut terminer la collecte lui-même, et cela
ferme les liens des participants.** Retours du 19/10 (planche 4, T-182), validés par Mathias
(« prends tes recommandations »).

Ce qui est tranché.
- « Terminer la collecte » est un geste du RESPONSABLE (jamais de l'équipe en lecture), confirmé
  en deux temps. Il a le même effet que « Clore maintenant » de l'atelier : la date de clôture
  devient maintenant, les liens des participants disent que la collecte est terminée, l'atelier
  commence.
- Rouvrir reste un geste de l'ATELIER, possible tant qu'aucun tour n'est publié (règle du 13/10).
- L'atelier voit la sélection du client (filtre sur la fiche, dossier à part dans le lot).

**Conséquence :** la matrice des droits du PRD §2 gagne une ligne (le responsable termine la
collecte) ; aucune migration.

D26 (20/10/2026) — **Accepter une proposition complémentaire n'engage pas le client : c'est le
devis signé qui engage.** Décision de Mathias du 20/10, qui ferme la question 4 de T-152
(« L'acceptation d'une proposition fait-elle foi ? »).

Ce qui est tranché.
- « Accepter » dit à l'atelier que le client est d'accord pour la suite. L'acceptation reste
  tracée (journal `proposition_acceptee`, message dans le fil, « Acceptée le … » sur le
  document) mais elle ne paie rien, ne signe rien et n'engage personne.
- La carte de la proposition le dit au client avant, pendant et après : accepter ne l'engage
  pas, il recevra ensuite le devis à signer, et c'est le devis signé qui engage.
- Côté atelier, une proposition acceptée devient un geste à faire : « À faire : envoyer le devis
  à signer », dans la vue d'ensemble et dans les documents de la fiche.

Ce que je décide seul, faute de mot de Mathias (réversible) :
- Le geste sort de la liste dès qu'un document de type « Devis signé » est déposé APRÈS la
  proposition (le devis du départ, plus ancien, ne compte pas). Aucune colonne, aucune date
  estimée.

**Conséquence :** T-152 ; aucune migration (`devisAEnvoyer`, livraison.ts).

D27 (20/10/2026) — **« Photos au total » laissé vide veut dire « pas de limite pour toute
l'édition ».** Décision de Mathias du 20/10 (T-195) : « on ne sait pas forcément combien il y
aura ». Elle remplace, pour le total SEULEMENT, la règle du 13/10 « un plafond non réglé ferme
le dépôt ».

Ce qui est tranché.
- Le total reste facultatif à la création et en réglages. Vide, il ne ferme plus rien : seuls
  les plafonds par personne et par lien s'appliquent. Le formulaire le dit sous la case
  (« Laisser vide : pas de limite pour toute l'édition »).
- Le plafond PAR PERSONNE garde la règle d'avant : sans lui, le lien général des participants
  (et tout lien qui n'a ni son propre nombre ni « sans limite ») reste fermé. La page de dépôt
  le dit d'emblée, avant le choix des photos ; la fiche de l'atelier l'affiche en alerte.
- Aucun chiffre n'est pour autant inventé : vide reste `null` en base.

**Conséquence :** `placeRestante` (plafonds.ts) ne rend plus `plafond_non_regle` pour un total
vide ; aucune migration.


D28 (29/10/2026) — **La mise en page interne n'utilise que ce qu'Affinity relit fidèlement.**
Décision de Mathias du 29/10 : « on ne fera que ce qui peut être fidèle ». Les essais du jour
(un IDML par élément, ouvert dans Affinity et contrôlé valeur par valeur) sont dans le
catalogue https://claude.ai/artifact/JfVv2Rxb6jKp7GJLUDhUxr et les fichiers dans
`~/Desktop/Bellajour/test-idml/essais-capacites/` (générateur dans `generateur/`).

Ce qui est tranché.
- Autorisé (verdict FIDÈLE) : fonds RVB/CMJN, teintes, opacité, mode de fusion, ombre portée ;
  contour (épaisseur, couleur, alignement, tirets sur mesure, points ronds) ; coins par coin ;
  ellipse ; ligne à flèches ; rotation ; photo dans un ovale, un rectangle arrondi, avec
  contour ; cadre texte avec fond, contour, marges, alignement vertical, colonnes ; cadres
  chaînés (même entre planches) ; texte dans une forme (`TextFrame` à géométrie d'ovale ou de
  polygone) ; habillage boîte, contour, saut d'objet ; styles de paragraphe et de caractère
  nommés avec héritage ; approche, capitales, petites capitales, exposant, souligné, barré,
  couleur ; lettrine ; espaces et retraits ; puces ; césure ; alignements ; tabulations ;
  gabarits de page (`MasterSpread`) et folio automatique ; calques ; groupes ; fond perdu ;
  profil FOGRA39 ; dégradés AVEC leur géométrie (`GradientFill*`) ; texte sur une courbe AVEC
  `EndBracket` en points.
- Exclu : interlignage (toujours relu en auto 120 %), pointillés `$ID/Dotted`, tirets
  standard, trait double, polygone réglable (arrive en courbe), filets de paragraphe colorés,
  crénage, variables de texte hors folio, texte sur un cercle, notes de bas de page, texte dans
  un `Oval` de type texte.
- Toute nouvelle capacité passe d'abord par un essai Affinity ; sans verdict FIDÈLE, elle
  n'entre pas.

**Conséquence :** à corriger dans `idml.ts` : `ItemLayer` sur chaque objet, `AppliedLanguage`
français sur le texte, `CMYKProfile` FOGRA39 sur le document.

**D28, suite (12/11/2026, lot C : la feuille de style) : l'essai Affinity.**
Trois IDML produits par `construireIdml` sous un style (T-05 avec un papier crème et des aplats, T-14 à deux familles, T-01 sur une double
à texte), ouverts un par un dans Affinity par le SDK (`Application.documents.load`), relus par `getGlyphAtts`, `getParagraphAtts` et
`brushFillDescriptor`, puis refermés (fichiers dans `~/Desktop/Bellajour/test-idml/lot-c/`, supprimés après l'essai). Les polices Google ne
sont pas installées sur ce Mac (Archivo, IBM Plex, Jost absentes des 247 familles d'Affinity) : c'est le cas voulu, « on fait comme si on les avait ».

Verdict FIDÈLE (entre dans l'export) :
- **Polices nommées** : famille, nom PostScript exact et graisse arrivent tels qu'écrits dans `Fonts.xml`, même quand la police est absente
  (`Archivo-Black` 900, `IBMPlexSansCond-SemiBold` 600, `IBMPlexMono-Regular`, `BodoniModa-Regular`, `HankenGrotesk-Regular`). Affinity garde
  l'identité demandée dans le fichier ; à l'écran il substitue tant que la police n'est pas installée (rendu vu : Helvetica).
- **Styles de paragraphe nommés** Titre, Texte, Légende, appliqués à chaque texte (`styleName`), avec héritage du style normal.
- **Corps** relus au point près (60, 16, 11, 8, 7), **capitales** (`CapsType.AllCaps`, `Capitalization="AllCaps"`) et **approche**
  (`characterSpacing` 0,08, soit `Tracking="80"`).
- **Nuances nommées RVB** et couleur de texte par plage : l'aplat « noir » devient la nuance Nuit (22, 32, 44), le texte blanc sur photo la
  nuance Papier (248, 236, 221), l'encre du style de paragraphe (29, 36, 44) ; la page teintée est un rectangle Papier sous tout.
- **Typographie** : U+202F, U+00A0, U+2019 et U+2013 arrivent intacts.
- **Interlignage** : toujours EXCLU, mais sans dommage. Rien n'est écrit (`Leading` absent) et Affinity relit `leadingType = RelativeToHeight`,
  `relativeLeading = 1,2` : les trois niveaux sont donc à 120 % (`INTERLIGNE_STYLE`), ce qui est aussi le bas de la fourchette de R-112.
  L'écran, le PDF et Affinity montrent le même interligne ; un interlignage serré (capitales empilées) attend toujours un autre essai.

Ce que l'essai ne dit pas : la LISTE des nuances nommées n'est pas lisible par le SDK (seules leurs valeurs le sont, et elles sont justes) ;
une police absente est substituée à l'ouverture, jamais prévenue par Affinity : la feuille d'export le dit (« installer … sur ce Mac »).
**Conséquence :** `idml.ts` écrit, sous un style, `Fonts.xml`, `Graphic.xml` (six nuances par rôle) et `Styles.xml` (trois styles) ; sans style
l'export est inchangé au bit près (empreinte au harnais). Le PDF embarque les polices (pdf-lib et `@pdf-lib/fontkit`) et n'a pas cette limite.
**Même essai sur la couverture (12/11/2026, après la fusion du lot B) : FIDÈLE.** `construireIdmlCouverture` sous le style T-05 (papier crème
`#f8ecdd`), rouvert dans Affinity : le mot-titre « Martinique » relu en `Archivo` / `Archivo-Black` 900, 67,5 pt, `AllCaps`, style de
paragraphe Titre ; la légende en `Archivo-Regular` 11 pt, approche 0,08, style Légende ; le texte blanc devient la nuance Papier (248, 236, 221),
l'aplat de dos la nuance Aplat sourd (122, 143, 166), le rectangle « Papier » couvre la page avec son fond perdu (-3 à 426,8 × 303 mm).
Le corps 67,5 pt est celui calculé sur les chasses d'Archivo Black (au moins 60 % de la 1re), pas sur celles d'Arial Bold.
**Essai du 12/11/2026 (lot B, la couverture à plat) — verdict FIDÈLE.** `construireIdmlCouverture` : un document
d'UNE page non vis-à-vis (`FacingPages="false"`, `PagesPerDocument="1"`) de 420 + dos mm, fond perdu de 3 mm sur les
quatre bords, deux colonnes de marge dont la gouttière (30 + dos) encadre le dos. Ouvert dans Affinity sur de vraies
photos (Martinique, dos 2,66 mm = 32 pages en brillant), fichiers `~/Desktop/Bellajour/test-idml/couverture-lot-b/`
(générateur `scripts/idml-essai-couverture.ts`, valeurs attendues dans `attendu-CV-xx.json`), contrôlé valeur par valeur :
- page relue à 422,66 × 297 mm, calque au fond perdu −3 / 428,66 × 303 mm : la cote de Cloudprinter (426 + dos × 303) ;
- dos : un aplat de 2,66 mm exactement à x = 210 ; photo pleine de la 4e à −3 (213 × 303), de la 1re à 212,66 (213 × 303),
  mot-titre à 227,66 : chaque cadre au centième de mm près, la 1re décalée du dos et rien d'autre ;
- 0 image étirée sur 6 (le rapport du cadre de l'image placée = celui des pixels, 1 500 × 2 000 ou 2 000 × 1 500) ;
- textes : « MARTINIQUE » en Arial Bold au corps calculé (77 pt, une ligne, aucun débordement), la ligne à 11 pt, le
  texte blanc sur photo, le noir sur la bande blanche (CV-05) ; le titre en motif (CV-11, C-01) en CINQ lignes, interligne
  auto relu comme prévu ; l'ordre des calques tenu (la photo passe devant le titre répété).
Ce qui entre donc dans l'export : le document non vis-à-vis de largeur variable, les colonnes de marge comme repères des
plis, les sauts de ligne d'un texte répété. Les trois gabarits essayés (CV-01, CV-05, CV-11) couvrent les objets de tous
les autres (photos pleines et à bord blanc, aplats de face et de dos, textes blanc et noir, plusieurs mots-titres).
**D28, suite (13/11/2026, lot E : la dernière page seule) : essai Affinity FAIT LE 16/11, verdict FIDÈLE (plus bas).** Nouveauté d'export : un spread d'UNE page GAUCHE
(`PageCount="1" BindingLocation="1"`, page décalée de −595,2756 pt, numéro pair) en fin de document, jamais écrit avant. Prouvé jusqu'ici : XML bien formé
(xmllint), 4 pages / 4 pages au `Section`, les spreads d'avant identiques à l'octet, l'ancien format identique à l'octet (harnais). PAS prouvé : la relecture par
Affinity (nombre de pages, position du dernier spread, cadres à gauche du pli). Le générateur est prêt, `scripts/idml-essai-derniere.ts <dossier de JPEG> <sortie>`
(Affinity ne lit que le Bureau : sortie `~/Desktop/Bellajour/test-idml/derniere-lot-e`, valeurs attendues dans `attendu.json`) ; l'agent du lot n'avait pas le
droit d'écrire sur le Bureau. À faire AVANT de compter la dernière page comme relue fidèlement ; sans verdict FIDÈLE, l'export de l'intérieur d'un magazine à
dernière page n'est pas garanti dans Affinity (le PDF pour Canva, lui, est lu par pdf-lib : 216 × 303 mm vérifié).
**D28, suite (14/11/2026, lot G : les couleurs libres) : essai Affinity FAIT LE 16/11, verdict FIDÈLE (plus bas).** Nouveautés d'export : un rectangle « Fond », « Fond gauche » ou
« Fond droite » par page ou double colorée (après le papier, sous les aplats du gabarit, `ContentType="Unassigned"`, sans contour, sur le calque : la forme
des aplats déjà relus) ; des nuances RVB NOMMÉES de plus dans Graphic.xml (`Color/Libre-rrggbb`, « Ocre #ca7749 » ; sans style, les rôles posés `Color/Accent`…
à leur valeur d'origine) ; un `FillColor` sur la plage d'un texte vers ces nuances. Prouvé jusqu'ici (harnais) : aucune nuance orpheline, le fond d'une double
unie en UN rectangle, l'IDML sans couleur libre identique à l'octet. PAS prouvé : la relecture par Affinity (nuances nommées et leurs valeurs, fond sous les
photos, couleur des textes). Le générateur est prêt : `scripts/idml-essai-couleurs.ts <dossier de JPEG> <sortie>` (trois IDML : sous style, sans style,
couverture ; valeurs attendues dans `attendu.json`). La sortie se choisit en argument (Affinity ne lit bien que le Bureau) ; l'agent du lot n'écrit pas sur
le Bureau. À faire AVANT de compter fonds et couleurs de texte comme relus fidèlement ; le PDF pour Canva, lui, est relu au harnais (couleurs des fonds et
des textes dans le flux de la page).
**Essais du 16/11/2026 (lots E et G) — verdict FIDÈLE.** Mathias a autorisé l'écriture des fichiers d'essai sur le Bureau. Générés depuis main (dea74261)
sur les douze photos de l'essai du lot B (`~/Desktop/Bellajour/test-idml/couverture-lot-b/Links`), ouverts un par un dans Affinity par le SDK
(`Document.loadAsync`), relus nœud par nœud (`getSpreadBaseBox`, `brushFillDescriptor.fill.colour.rgba8`, `story.getGlyphAtts(0)`), refermés.
- **Lot E** (`test-idml/derniere-lot-e/magazine.idml`) : 4 pages, 3 spreads ; le dernier spread porte UNE page (`pageCount` 1, `firstPageIndex` 3, page 4,
  210 × 297), à gauche du pli : les deux photos à x = 15 (côté tranche), le texte « Fin » à 135 / 104, 55 × 84, chaque cadre au centième de mm des valeurs
  d'`attendu.json` (15/15 85 × 128,5 ; 15/148,5 85 × 128,5) ; 0 image étirée sur 6 (rapport du cadre de l'image = celui des pixels, 1 500 × 2 000 ou
  2 000 × 1 500) ; rendu du spread vu. La dernière page seule entre donc dans l'export comme relue fidèlement.
- **Lot G, sous style** (`test-idml/couleurs-lot-g/magazine-style.idml`, paire T-03) : 6 pages ; « Fond droite » de la page 1 à 0 / −3, 213 × 303 en
  157 126 100 (hexa libre #9d7e64) ; « Fond » de la double en UN rectangle −3 / −3, 426 × 303 en 110 86 37 (aplat sourd) ; « Fond gauche » de la planche
  suivante en 237 218 191 (aplat clair) ; celui de la dernière page en 35 31 32 (nuit) ; chaque fond SOUS la photo et le texte (premier enfant du calque).
  Textes : « Madère » 255 255 255 (papier), « Funchal » 61 111 146 (accent), « Le marché » 31 58 92 (hexa libre #1f3a5c), « Fin » 255 255 255.
- **Lot G, sans style** (`magazine-sans-style.idml`) : les mêmes fonds aux valeurs d'ORIGINE des rôles (aplat sourd 188 151 125, aplat clair
  235 218 206, nuit 35 31 32, l'hexa 157 126 100 inchangé) ; « Funchal » à l'accent d'origine 133 96 69 ; les autres textes comme sous style.
- **Lot G, couverture** (`couverture.idml`, CV-01, dos 3 mm) : une page ; le dos, aplat de 3 mm à x = 210, en 110 86 37 ; le mot-titre « MADÈRE »
  à l'encre 35 31 32 (aucun `FillColor` sur la plage : l'encre du style Titre) au corps calculé 104 pt ; « Juin 2026 » en 31 58 92 (hexa libre).
Toutes les valeurs sont celles d'`attendu.json`, sans écart. Ce que l'essai ne dit pas : le NOM des nuances (« Ocre #9d7e64 ») n'est pas lisible par le
SDK, seules leurs valeurs le sont. Pendant l'essai, Affinity a perdu une fois la liaison du SDK au chargement du deuxième fichier (délai dépassé) ; le
document était pourtant ouvert et complet à la reprise : c'est le délai du SDK, pas le fichier.
**Conséquence :** fonds de page libres, couleurs de texte libres et dernière page seule sont relus fidèlement ; rien à changer dans `idml.ts`.

**D28, suite (16/11/2026, lot Signatures : l'ombre douce des tirages) : essai Affinity FAIT LE 16/11, verdict FIDÈLE (fin du paragraphe).** Nouveauté d'export : sur un cadre photo
qui porte `ombre`, l'élément `<TransparencySetting><DropShadowSetting Mode="Drop" BlendMode="Multiply" Opacity="35" Size="14.1732" XOffset="0"
YOffset="5.6693" EffectColor="Color/Black"/></TransparencySetting>`, copié attribut pour attribut de l'essai du 29/10 « photo avec ombre portée
(cadre) » (verdict FIDÈLE) et placé comme lui (après la géométrie, avant `FrameFittingOption`) ; seules les valeurs sont les nôtres. Prouvé
(harnais) : l'élément exact, cinq tirages sur cinq, rien sans ombre (IDML d'avant à l'octet), XML bien formé. PAS prouvé : la relecture de
l'ombre sur un cadre qui porte AUSSI un contour intérieur et une rotation (le cas des tirages), ni le corps des titres géants au-delà de
77 pt. Générateur prêt : `scripts/idml-essai-signatures.ts <dossier de JPEG> <sortie>` (deux IDML et `attendu.json`) ; l'agent du lot
n'écrit pas sur le Bureau. Le PDF pour Canva n'est pas concerné (douze couches en produit, au harnais).
**Essai du 16/11/2026, avant la fusion du lot — verdict FIDÈLE.** Généré sur la branche du lot (`test-idml/signatures`, photos de l'essai
du lot B), ouvert dans Affinity par le SDK, relu nœud par nœud. Sous style (T-01) : 8 pages ; les cinq tirages de SG-09 portent chacun un
`OuterShadowLayerEffect` actif, mode Produit (Multiply), opacité 0,35, flou 118,11 px à 600 ppp = 5 mm (14,17 pt), décalage 47,24 px = 2 mm, angle
π/2 (vers le bas), noir ; rotations relues −1,8°, 5°, −6°, −7°, 6° ; contours 11,34 pt (4 mm) et 9,92 pt (3,5 mm) ; aucune image étirée (échelle
X = échelle Y, cisaillement nul : la rotation est portée par le cadre, l'image garde la sienne à 0) ; l'ombre passe sous le tirage et au-dessus
du fond (rendu du spread vu). SG-01 : « 12 » en Bodoni Moda à 506,5 pt (le corps d'`attendu.json`), une ligne ; SG-03 : la date et l'heure, puis
l'heure sous chaque vignette, en Hanken Grotesk 7 et 6 pt. Sans style : les mêmes cinq ombres, le géant en Arial à 430,5 pt (le corps attendu).
**Conséquence :** l'ombre douce, sur un cadre tourné à contour intérieur, et le géant au-delà de 77 pt entrent dans l'export comme relus fidèlement.

D32 (17/11/2026, plan approuvé par Mathias) — **Le tunnel : à l'ouverture d'un projet, l'analyse se lance seule et rend un magazine proposé.**
Sept couches d'analyse (quatre sans IA, trois avec), des règles par profil de projet, un compositeur, un contrôle, une boucle. Tout vit dans
`docs/moteur/tunnel/` ; les règles y sont GÉNÉRALES, jamais écrites pour un projet (M-01). Bornes posées par Mathias : 1 € au plus pour l'analyse d'un
gros projet ; **10 $ d'API au plus pour toute la campagne de tests** ; accord d'envoi à OpenAI limité aux albums de test (le projet Australie et le
dossier « Magazine Clients Atelier »), les vrais dossiers en production restent fermés jusqu'à T-203 ; polices prises dans une banque, téléchargées
après vérification de la licence ; filtres à trois portées (photo, double, magazine), l'outil à la main existe toujours.
**Conséquence :** banc hors git `design-explorations/tunnel-2026-11-17/` ; intégration par lots (compositeur, lancement automatique, parcours, filtres, apprentissage).

D31 (17/11/2026, **VALIDÉE par Mathias le 17/11** : « Je valide D31 ») — **« Lire les photos » est un ENTONNOIR à deux modèles, et l'IA ne trie rien :
elle pose des tags, l'atelier trie.** Plan validé par Mathias le 17/11 ; la décision écrite ici attend son « Je valide D31 ».
A (local, gratuit) : la lecture de l'éditeur écarte d'abord floues, autres photos d'une pile (seule la tête part), captures, sombres,
brûlées, trop petites et photos écartées par l'atelier. B : des planches de 16 vignettes numérotées lues par **gpt-5.4** (rôle, sujet,
candidature, intérêt, texte lisible ; aucune description, le petit format fait inventer). C : le regard fin d'une photo à la fois par
**gpt-5.1** (couverture, lieu lisible en entier, plat, moment, idée, recadrage), sur les candidates les plus intéressantes, au plus un
quart des photos lues en B, plus les photos à texte lisible. Pourquoi ces deux modèles : le **banc de stabilité du 17/11**
(`design-explorations/essai-ia-2026-11-17/stabilite.py`, deux passes sur les 57 photos du dossier « Test 2 » de Mathias) : gpt-5.4
garde le même rôle sur 48/57 photos, le même sujet sur 52/57 et la même candidature sur 53/57, contre 39, 38 et 40 pour gpt-5.4-nano ;
la planche doit être STABLE, sinon l'atelier corrige deux fois la même photo. Coût mesuré le même jour : B ≈ 0,061 $ pour 57 photos,
C ≈ 0,034 $ pour 17 photos regardées (prix des pages officielles lues le 13/11). L'occasion déclarée n'est qu'un indice, jamais repris
si la photo ne le montre pas ; D29 tient (aucune identité, ni dans les consignes ni dans les schémas). **Les photos de clients
attendent T-203** : la politique de confidentialité doit le dire et Mathias doit l'accorder ; d'ici là, création libre seulement.
**Conséquence :** `editeur/lireLesPhotos.ts`, route `/api/admin/atelier/mise-en-page/lecture-ia` (403 hors création libre sauf
`MEP_LECTURE_IA_CLIENTS=1`, posée nulle part), lecture IA version 2, leçon `tag_corrige` ; règles R188 à R196 ; fiche C14. Changer de
modèle = rejouer le banc de stabilité et l'essai de coût, puis une nouvelle date ici.

D30 (16/11/2026) — **Le goût entre dans l'éditeur par des doubles SIGNATURE
, et leurs textes ne viennent que des faits.** Proposé par le lot
Signatures (T-214), **validé par Mathias le 17/11/2026** (« Je valide D30 »). Une signature est une double de la vitrine du 14/11 redite en cadres, avec un nom
court tiré de la vitrine ; elle ne porte que ce qui est fidèle à l'export (D28) : ni détourage, ni noir et blanc, ni écriture manuscrite, ni
aplat dans le gabarit (le fond est proposé, puis libre). Ses textes par défaut sont des FAITS (date et heure EXIF, lieu sûr, période du
dossier), jamais inventés ; ce qui n'a pas de source reste vide et ne s'imprime pas (D2). Elle passe devant quand elle convient aux photos,
jamais en retirant un autre gabarit.
**Conséquence :** `signatures.ts`, `Cadre.fait`, `Cadre.geant`, `Cadre.ombre`, `Template.fond` ; règles R180 à R185 ; fiche C19.

D29 (14/11/2026) — **Pas de reconnaissance de visages : on compte les visages, on ne les reconnaît jamais.** Décision de
Mathias, pour maintenant et pour plus tard. La machine peut dire combien de visages une photo porte, la taille du plus grand,
si c'est un selfie ; elle ne dit jamais qui est qui, qui revient d'une photo à l'autre, et ne calcule ni n'enregistre aucune
empreinte de visage ni aucun regroupement par personne. Seuls des services sans biométrie seront branchés : OpenAI pour les
rôles, les rafales, les captures et les lieux ; le GPS et Geoapify. AWS Rekognition (le « casting » simulé de la démo du 13/11)
est écarté. Le type de projet (solo, couple, bande) vient de ce que le client déclare ou d'un comptage de visages.
**Conséquence :** la lecture IA (`docs/moteur/LECTURE-IA.md`, `editeur/lectureIA.ts`) n'admet aucune clé d'identité (le
validateur refuse toute clé inconnue, le harnais le vérifie) ; rien de `casting/` de la démo n'entre dans l'éditeur ; aucune
couche ne doit réintroduire des « personnes principales » sans une nouvelle décision. La détection de visages de l'éditeur
(MediaPipe, C04) reste une détection : des boîtes, jamais une identité.

D33 (18/11/2026) — **Une page `/partenaires` montre la brochure et laisse prendre rendez-vous, sur les agendas Google de
Mathias ET de Louis, chacun connecté par son propre compte.** Demande de Mathias : « limiter les aller-retours en B2B ».
Elle complète D23 (les rendez-vous de l'espace client) et tranche sa question restée ouverte, la connexion.

Ce qui est tranché.
- La page montre « Bellajour · Brochure Écoles » (cinq pages, en images) et la prise de rendez-vous. Rien d'autre.
- **Vous deux libres** : un créneau ne se montre que si toutes les personnes de l'atelier qui prennent des rendez-vous
  (`actif`) sont libres ; l'appel se fait à deux. Pour un appel à un seul, décocher l'autre dans « Les agendas ».
- **La connexion Google de chacun (OAuth)**, à la place du compte de service : l'événement est posé au nom de la personne,
  avec une visio Meet neuve, et c'est Google qui invite le client. Aucun mail ne part de chez nous pour un rendez-vous
  pris ainsi. Le compte de service reste lu pour une personne pas encore connectée.
- Dans l'espace client, **le titre de l'événement dit l'étape du projet** (« Bellajour · Audencia voile · Bon à tirer »),
  par le nom que le client lit dans son espace.
- Les créneaux restent ceux de D23 (lundi-vendredi, 10 h à 18 h, 30 minutes). Aucune autre règle n'a été inventée.

**Conséquence :** migration `20261118_partenaires_rendez_vous.sql`, deux variables (`GOOGLE_AGENDA_CLIENT_ID`,
`GOOGLE_AGENDA_CLIENT_SECRET`), le pas-à-pas sur `/admin/collectif/agendas`. Les règles sont dans
`src/lib/collectif/CLAUDE.md`. Reste ouvert : un délai minimum avant un appel pris par un inconnu (aujourd'hui aucun,
comme D23), et la durée annoncée (la brochure dit « 15 minutes », le créneau en fait 30).

D34 (19/11/2026, plan approuvé par Mathias le 19/11) — **Le moteur de magazines a un SOCLE : sept moteurs qui se suivent sans jamais revenir
sur le précédent (Lecture, Tri, Récit, Assortiment, Mise en page, Habillage, Revérification) et une échelle de priorité P0 à P7** (interdit
absolu, fabrication, vérité, récit, assortiment, mise en page, style, préférence) : une règle d'un niveau ne force jamais la violation d'un
niveau au-dessus, et toute règle de P3 à P7 dit son repli. Écrit hors git le 19/11 (`design-explorations/tunnel-2026-11-17/socle/`),
il est inscrit dans le dépôt en DONNÉES (`src/lib/mise-en-page/regles/socle/`), avec ses contrôles (`scripts/verif-mep-socle.ts`) et ses
documents (`docs/moteur/tunnel/socle/`). Demande de Mathias : « Tu peux juste enregistrer toutes les infos ? On verra la partie UX plus tard ! »
Ses réponses du 19/11 y sont portées (M-35 à M-57) ; ce qu'elles laissent ouvert est « à préciser », jamais inventé.
**Rien n'est câblé** : le compositeur et l'éditeur composent comme avant ; les paramètres du socle ne remplacent pas encore
`editeur/reglages.ts` ni `compositeur/reglagesCompositeur.ts`. Le câblage se fera moteur par moteur, chaque fois rejoué au banc.
(Le numéro D33 demandé était déjà pris par la page `/partenaires`.)
**Conséquence :** une règle, un paramètre, une information ou une question du moteur s'ajoute d'abord au socle (README du tunnel,
section « Le socle »), passe le harnais, puis seulement entre dans le code.

**D28, suite (03/12/2026, doubles style : les FORMES d'aplat) : essai Affinity FAIT LE 03/12, verdict FIDÈLE.** Nouveauté d'export : un aplat
peut porter un `chemin` (formes.ts : nœuds de Bézier en fractions de sa boîte). Il s'écrit en `<Polygon>` (mêmes attributs que le
`<Rectangle>` d'aplat : `ItemLayer`, `FillColor`, `StrokeWeight="0"`, `ItemTransform` identité) dont la `PathGeometry` porte une
`PathPointType` par nœud, `LeftDirection` = poignée d'entrée, `RightDirection` = poignée de sortie (l'ancre quand il n'y en a pas). Un aplat
SANS chemin s'écrit comme avant : l'étalon de l'IDML intérieur tient à l'octet. Essai : `test-idml/formes-2026-12-03/magazine.idml` (sur le
Bureau, 9 spreads : damier de contrôle ST-05, pois, demi-cercles, vagues, losanges, diagonales, diagonales et demi-cercles en miroir), ouvert
par le SDK Affinity : 26 / 16 / 6 / 22 / 17 formes, toutes lues en courbes, la couleur du rôle exacte, chaque ancre ET chaque poignée relue
au centième de mm de l'attendu (le pois : poignées à 3,31 mm pour 6 mm de rayon, soit 0,5523), les bandes coupées au pli et au fond
perdu, les miroirs sur la page droite ; rendu regardé spread par spread. PDF (Canva) : `drawSvgPath` de pdf-lib, hors D28. Écran :
`clip-path: polygon()` échantillonné (12 points par courbe).
**Conséquence :** les motifs à formes des épingles « Couleurs » (pois, demi-cercles, vagues, losanges, diagonales) entrent dans l'export
(ST-29 à ST-33). Les zébrures (pin 38) restent dehors : un motif organique, pas une règle géométrique.

D35 (04/12/2026, oui de Mathias le 04/12 sur les planches `madere-lotD` et `martinique-lotD`) — **L'éditeur en ligne compose avec le moteur
refait : `REGLAGES_EDITEUR` = `REGLAGES_MOTEUR_REFAIT`** (A à Z, v3, refonte lots A à D, goût CG-16/CG-20/CG-21, tous les accords,
niveau graphique 2, dossier client, géométrie). Mot de Mathias : « Oui, allume-les ». Ce qu'il a vu sur la planche, l'éditeur le fait.
**Conséquence :** la définition vit dans `src/lib/mise-en-page/compositeur/types.ts` ; les bancs (`magazine-a-z.ts`,
`banc-accords-mesures.ts`) l'importent, jamais une copie (test d'empreinte au harnais). L'éditeur d'avant reste `REGLAGES_EDITEUR_AVANT`,
témoin à l'octet. Sans lecture v7 (la route de prod ne la demande pas), `notesJustes`, `coupesSures` et `titresJustes` jouent leurs
replis. Dans l'éditeur, le plafond de densité du profil prime (CG-124). La composition est plus lente que l'éditeur d'avant, sur le fil
principal du navigateur (aucun Web Worker) : après les mémoires du 04/12, en Node, Madère 2,2 s, Martinique 5,9 s, un lot de 164 photos
à 60 pages environ 42 s (1,9 s avant), plus les autres tailles composées à la suite : à mettre dans un Worker avant la mise en ligne.

D36 (04/12/2026, oui de Mathias le 04/12) — **« Vos goûts » : huit questions nouvelles, le mur retiré, les réponses transmises à
l'éditeur de mise en page.** Les huit questions de l'Édition collective sont REMPLACÉES : `ton` (Institutionnel / Festif), `dense`
(Aérée / Dense), `couleur` (Papier clair / Aplats), `rythme` (Régulier / Contrasté), `typo` (Classique / Contemporain), `mots` (Presque
pas / Légendes / Un vrai texte), `gens` (Groupes partout / Quelques-uns / Fin du livre), `chapitres` (Par moments / Un seul fil), chacune
avec « Passer ». Le mur de douze pages, les duels `texte` et `recit` et la question « Quelle place pour le texte ? » quittent le parcours
(code rangé dans `archive/gouts-mur-2026-12/`). Aucune migration : la forme du jsonb `collectif_editions.gouts` reste, les clés `dense`,
`couleur`, `typo`, `rythme` gardent leur sens, l'ancien `texte` devient `mots`, le reste d'une ligne d'avant est ignoré. Les réponses
arrivent dans l'Analyse de l'éditeur (`/admin/atelier/mise-en-page/edition-<id>`) : un encart « Goûts du client », et les réglages de
FICHE qu'elles proposent (`theme`, `ambiance`) posés seulement par « Appliquer les goûts », jamais sur une saisie de l'atelier. Les
réglages du MOTEUR qu'elles évoquent (`densite`, `rythme`, `gestesForts`, `derniere`) sont affichés, pas appliqués, tant que l'éditeur
compose avec `REGLAGES_EDITEUR` (D35) sans réglage par l'atelier : les rendre réglables est une décision à part, après un passage au banc.
Le détail est dans `src/lib/collectif/CLAUDE.md`.

D37 (06/12/2026, demande de Mathias le 06/12 : « le thème va dépendre de qui il s'agit : plutôt formel, entre potes ou autre ») —
**UN message d'invitation par édition, réglable par le responsable ET par l'atelier, sans colonne nouvelle.** `collectif_editions.
invitation_texte` (1000 caractères) devient LE message d'invitation : il s'affiche sur la page de dépôt (inchangé, seulement s'il est écrit)
ET, écrit, il remplace la seconde ligne du message qui part avec un lien (`messagePartage`, partage.ts) ; le titre « événement · groupe »,
la ligne vide et le lien seul restent. Vide : l'ancien message au mot près. Dans le partage seulement, il tient sur une ligne et se coupe
à 280 caractères au mot entier, avec « … » (`INVITATION_PARTAGE_MAX`, ce qu'un aperçu WhatsApp ou SMS montre sans « Lire la suite ») ;
la page de dépôt garde le texte entier. Le responsable le règle dans « Réglages » (le bloc de son nom en bas du menu) ou par « Modifier le
message » dans une fenêtre d'invitation ; droit `modifier_invitation` (responsable et atelier, jamais l'équipe ni le participant), route
`POST /api/collectif/invitation`, même saisie que l'atelier (`lireInvitation`), modifiable en préparation et en composition seulement
(`invitationModifiable` : figé dès le bon à tirer). L'atelier le règle dans ses réglages, sous le libellé « Message d'invitation ».
**Pas tranché :** le réglage « dans la conversation » (un geste du menu « + » de « Parler à l'atelier ») n'est pas codé.

D38 (12/12/2026, proposée ; **TRANCHÉE le 13/12/2026**, oui de Mathias dans la conversation et dans la page Notion « Phase 1 : valider les 8 étapes ») : **Le moteur de
composition se construit par phases, en huit étapes, et on n'y déroge pas.**
*Contexte.* Le moteur a grandi règle par règle ; Mathias ne savait plus où on en était. La structure cible existe sur papier
(`src/lib/mise-en-page/moteurs/contrats.ts`, `docs/moteur/tunnel/socle/PROCESSUS.md`) mais le compositeur qui tourne ne la suit pas
(`docs/ENGINE-MAP.md` §2).
*Décision.* (1) Huit étapes : Lecture, Tri, Récit, Assortiment, Annonce des textes, Mise en page, Habillage, Revérification.
(2) Phase 1 : les valider dans Notion, aucun code. (3) Ensuite, étape par étape, les huit portes de `docs/moteur/METHODE.md`
(cadrage, base, avis, décision, filet, code, test, clôture). (4) Aucun développement du moteur avant la fin de la Phase 1.
(5) Tout ce qui change une décision du moteur passe par les portes de son étape ; ajouter une étape = modifier `ORDRE_MOTEURS` + une décision.
*Proposé par Claude, à valider avec la Phase 1.* Papier puis code étape par étape (pas tout le papier d'abord) ; le corpus de référence
avant le premier code ; la soupape (une panne se répare tout de suite si elle ne change aucune décision du moteur) ; les écarts relus
par Mathias en image, pas en JSON ; un contrôle automatique des étapes à chaque PR.
*Conséquences.* La feuille de route de `METHODE.md` est la seule liste à suivre. Les constats de la passation sont en tickets
`en pause` (T-223 à T-234).
*Tranché le 13/12/2026 (Phase 1 close).* Les 8 étapes sont gardées telles quelles ; le questionnaire est une entrée, pas une étape.
**A :** regrouper, trier, raconter : le découpage par dates et lieux appartient à la Lecture et précède le Tri, le Récit vient après
(c'est déjà l'ordre du code, vérifié dans `compositeur/index.ts`, `fiche.ts` et `selectionV2.ts`). **B :** les passes de reprise
deviennent la boucle bornée de `PROCESSUS.md` §7.4 (l'aval demande, l'amont décide ; 3 essais par faute, 5 tours). **Convention 1 :**
une règle appartient à l'étape qui décide, la Revérification recontrôle sans posséder. **Convention 2 :** le Tri dit ce qu'une photo
supporte, l'Assortiment ce qu'elle mérite, la Mise en page donne les millimètres ; `TriPhoto.tailleMeritee` sortira donc du Tri.
« Une enseigne n'est jamais un titre » appartient à l'Annonce des textes. La couverture suit la boucle B. **Ajouté à la feuille de
route, case 4 : la traversée** (le résultat d'un vrai magazine rangé dans les huit paquets des contrats, sans changer aucune décision),
qui est la preuve que la base tient ; elle n'est pas faite. Les ajustements proposés par Claude le 12/12 (étape par étape, corpus avant
le premier code, soupape, écarts relus en image, garde-fou) sont entrés dans la feuille de route approuvée par Mathias.
**Pas tranché :** rien de la Phase 1. **Suite :** case 3, le corpus de référence (T-234), en mode Plan d'abord.
*Amendé le 13/12/2026 (oui de Mathias) :* les cases 3 et 4 de la feuille de route sont inversées. La traversée (la base sur l'éditeur, sur un
vrai projet, étape par étape) passe AVANT le corpus de référence : elle ne change aucune décision du moteur. Le corpus et le garde-fou
restent obligatoires avant de modifier la première règle (case 5).

D39 (14/12/2026, **TRANCHÉE**, réponses de Mathias dans la conversation, cochées sur la page « Le moteur, étape par étape ») : **Les frontières
de la Lecture (étape 1), porte 4.**
*Contexte.* La Lecture a été relue ligne par ligne sur le projet pilote « Madrid des doudous » (100 photos, lues dans la base et dans le
rapport de l'écran « Étapes » du 14/12). Onze questions de frontière, chacune avec son fait et sa source dans le code.
*Décision.* **D1 :** tout ce qui LIT est lancé depuis la Lecture ; « Composer » ne lit plus rien (aujourd'hui le voyage, les lieux et le
complément ne partent que de `Composer.tsx`). **D2 :** la Lecture SIGNALE (doublon, floue, rafale) ; seul le Tri écrit « écart »
(aujourd'hui `compositeur/depuisEditeur.ts` pose S-020, S-023, S-027 avant le Tri). **D5 :** la Lecture rend des moments SANS NOM (jour,
heure de début, heure de fin) ; le Récit nomme. **D7 :** toutes les étiquettes de la Lecture partent au Tri (capture, sombre, brûlée,
visage flou, similaire comprises) ; ce que le Tri en fait sera une règle du Tri. **D8 :** le résultat de la Lecture est gardé sur le
serveur (une table, donc une migration : préparée, montrée, appliquée seulement sur l'accord explicite de Mathias, T-225).
**D6 :** une photo sans lieu prend le lieu de la photo la plus proche dans le temps : règle PROPOSÉE, tirée d'un seul cas (Madrid,
19/12 à 8 h 32), à prouver sur le corpus avant d'être écrite.
**D3 (tranchée le 14/12 au vu des 13 photos retenues de Madrid) :** l'IA lit TOUT, sauf les photos écartées à la main par l'atelier et
les captures d'écran ; floues, sombres, brûlées et photos sous une pile sont lues. Preuve : la lecture du 14/12 avait contourné le filtre
(mesure en panne) ; sur les 12 photos que le filtre aurait retenues, 4 ont un intérêt de 0,70 ou plus, une floue est pressentie pour une
pleine page, et dans 3 piles sur 6 l'IA préfère la photo du dessous à la tête (rapport `etape-1-lecture` du 14/12 à 10 h 47). Coût sur
Madrid : 7 planches au lieu de 6. Réserve : un seul projet. C'est un changement de comportement (`entonnoirA`), codé après le filet.
*À décider sur preuve.*
**D4** (la pause entre deux moments) : Mathias donne ses coupes des quatre jours ; elles deviennent le corrigé du corpus ; la valeur de
2 heures ne change pas d'ici là, elle est seulement rangée avec les autres seuils (nom, date, raison). **D9** (occasion et histoire du
client données à l'IA) : un essai côte à côte sur Madrid d'abord. **D11** (la consigne « v3-garder » du 03/12) : un essai À PART sur
Madrid pour mesurer sa précision ; payant, lancé sur le oui de Mathias au vu du coût.
*Constaté.* **D10** : Mathias voulait valider d'abord les stations sans IA ; une lecture par IA de Madrid a été faite le 14/12 à 10 h 04
(99 photos, 34 regards fins, 0,27 $) alors que la mesure locale était bloquée à 33 photos sur 100 (panne réparée le 14/12, PR #473) :
cette lecture a donc contourné le filtre et sera à refaire une fois la mesure complète, sur décision de Mathias.
*Conséquences, dans l'ordre de la méthode.* Aucune de ces décisions ne se code avant le filet (case 4 de `docs/moteur/METHODE.md` :
corpus de référence et garde-fou) : D1, D2, D5 et D7 sont des déplacements « sans rien changer », prouvés identiques par le filet.
*Pas tranché :* D4, D9, D11 (voir ci-dessus).
*Constaté le 14/12, à instruire :* le détecteur de visages de la mesure locale compte 1 visage sur les 100 photos de Madrid, quand l'IA voit des
personnes sur 41 ; cause inconnue.

D40 (16/12/2026, **TRANCHÉE** le 22/12/2026 : « Oui, validé », dans la conversation ; plan approuvé le 16/12) : **La Lecture lit photo par photo, en grand, une seule fois.**
*Contexte.* La Lecture se trompait (portrait net marqué flou, fausses rafales, un visage sur 41 photos de gens) et lançait jusqu'à six sortes d'appels
à l'IA. Trouvé en la démontant : pour un dossier de particulier, l'image envoyée « en grand » était la vignette de 320 px.
*Décision.* Une photo = un appel, sur l'original réduit à 1 024 px par le serveur, avec une consigne unique ; une valeur fausse est bornée, jamais
une réponse jetée. Trois notions séparées : doublon, rafale, prise proche. Séjours et trajets par le GPS. Comptes du projet calculés, récit par l'IA.
Modèle `gpt-6-luna`, choisi sur banc. D1, D2, D3, D5, D7 et D11 de D39 sont codées par là ; D8 aussi (migration 20261216, appliquée le 16/12).
*Conséquences.* Les passes d'avant restent pour les lectures anciennes ; leur bouton est archivé. Une ancienne lecture n'est jamais refaite sans
« Relire tout ». La chaîne, les preuves et ce qui n'est pas prouvé : `docs/moteur/LECTURE.md`.
*Second regard (20/12/2026, condition 3 de `METHODE.md` §5).* Un agent séparé a refait les notes depuis les sorties gardées du banc et les
vérités, sans les chiffres annoncés : les notes de Madrid et de l'Australie (97,7 % du premier coup) sont confirmées ; deux affirmations
sont corrigées dans la fiche (la stabilité entre deux passages, le temps de l'Australie en production) ; les comparaisons de modèles et de
tailles, refaites au mot près, ne départagent plus rien de net. D40 reste PROPOSÉE : elle attend l'essai de Mathias et son oui.
*L'essai de Mathias (20/12/2026) et ses trois réponses, données dans la conversation.* **A** : trois notions, rafale (la même photo, même
cadrage), même scène (même lieu, même moment, autre angle : à placer ensemble, jamais « n'en garder qu'une » ; le Tri ne choisit que s'il doit
resserrer), différente. **B** : l'interdit de nommer un lieu non écrit est levé ; la Lecture nomme le lieu visité précis (GPS, image, détails),
« on ne prend pas énormément de risques ». **C** : les avis (intérêt, pleine page, couverture) sortent de la Lecture ; elle décrit, le Tri et
l'Habillage jugeront ; « place pour un titre » reste, c'est un fait de l'image. Codé le 20/12 (`reprises.ts`, `fichePhoto.ts`, `ficheProjet.ts`,
`assembler.ts`, écran Étapes) ; les avis restent rendus par le même appel, rangés à part, tant que le Tri n'existe pas. D40 reste PROPOSÉE.
*Validée (22/12/2026).* Après les ajouts du 21/12 (vue du sujet, pays du voyage, photos par lieu, de quoi le projet est fait, lieux réunis
et vérifiés, PR #489 et #491) et une revérification indépendante des chiffres de l'écran sur l'Australie en production (26 sur 26 justes),
Mathias : « Oui, validé, et nous reviendrons dessus que s'il y a nécessité » ; un défaut de la Lecture se verra dans les étapes d'après et la
rouvrira alors. Restent ouverts, hors de cette décision : ses corrigés (T-238), le filet (sa référence n'est pas réécrite), un projet avec de
vraies photos ratées. Le Tri lit la fiche de la Lecture directement, pas le pont `photoIADeFiche` (format v7).

D41 (17/12/2026, **TRANCHÉE** : « la structure me va », puis « on renforce le processus sur tous ces points » le 18/12, dans la conversation) :
**Le moteur se travaille par un seul cycle, et chaque information vit à un seul endroit.**
*Contexte.* Trois marches à suivre se superposaient (la boucle en 6 points, les huit portes, la séance) ; la feuille de route était
recopiée dans Notion et dans le dépôt, et les deux ne disaient plus la même chose ; rien ne disait quand une étape est finie.
*Décision.* (1) Six temps : réfléchir, planifier, construire et mesurer, essayer, mettre en ligne, consigner. Réfléchir est une
conversation par sujet, AVANT toute mise au propre dans Notion, et c'est le temps le plus complet ; planifier est le plan de toute cette
réflexion ; l'essai s'adapte à l'étape. (2) Le dépôt dit comment ça marche, Notion dit où on en est et ce qui s'est passé.
(3) Les 8 étapes de D38 restent ; **le cadrage (genre, style, densité) est une entrée, pas une étape**, fixée une fois après la Lecture.
(4) On construit au niveau de la décision, entre l'étape et la règle. (5) Sept conditions de fin, les mêmes pour les huit étapes.
(6) Renfort du 18/12 : corrigés de Mathias sur les projets de référence, filet sauvegardé, leçons de l'atelier comptées par étape,
second regard avant chaque essai, alarmes, réglages rangés.
*Conséquences.* `docs/moteur/METHODE.md` est réécrit, l'ancien est dans `docs/moteur/archive/`. Les huit portes de D38 deviennent les
six temps. Tickets T-238 à T-241. Le second regard s'applique dès maintenant ; les autres renforts attendent leur ticket.
*Pas tranché :* le nombre de projets et de corrigés exigé par étape ; le lieu de la copie de secours du corpus ; le canal des alarmes.


D42 (01/01/2027, **TRANCHÉE** par Mathias : « un magazine retouché depuis moins de 90 jours garde son dossier ouvert, pour tous ») :
**Retoucher le magazine dans l'éditeur compte comme une activité du dossier.**
*Contexte.* Le 31/12/2026, la rétention automatique a refermé le dossier Australie et effacé ses 164 photos, au lendemain d'une retouche :
l'éditeur n'écrit que dans `mises_en_page`, que la règle ne lisait pas. Photos remises le 01/01/2027 depuis les originaux du disque.
*Décision.* `mises_en_page.modifie_le` rejoint les dates de la dernière activité (`retention.ts`), pour l'effacement et pour le préavis M10.
Une lecture en panne ne referme rien et n'annonce rien.
*Pas tranché :* les CGV (4bis.2) comptent 90 jours « à compter du dépôt », la politique de confidentialité « le dépôt ou la dernière
activité » ; un préavis M10 déjà parti ne repart pas si le dossier se prolonge.
