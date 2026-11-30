# C22 · Les couvertures proposées, et le modèle du client

Couche née le 30/11/2026, sur les mots de Mathias : « J'aimerais avoir 3 couvertures différentes sur lesquelles je peux travailler, avoir
les variantes. Quand on prend une photo en couverture, elle n'apparaît pas ailleurs dans la mise en page, mais seulement quand on l'aura
sélectionnée. Quand un particulier choisit une couverture qu'il a comme préférée, qu'on lui fasse déjà cette disposition-là, et qu'après on
puisse choisir les autres. »

**Statut : sur branche (`feat/trois-couvertures`), PAS en prod.** Les modules purs, la route et le harnais sont faits. L'écran ne l'est pas.

## Ce qu'elle fait
1. **La donnée.** `Magazine.couverturesProposees` (magazine.ts) : les AUTRES couvertures, jamais l'active, trois au plus
   (`PROPOSITIONS_COUVERTURE_MAX`), écrite seulement s'il y en a une. Une proposition n'a ni pages ni dos saisis : ils appartiennent au
   magazine, donc à l'active.
2. **Elles ne comptent nulle part tant qu'on ne les a pas choisies.** Ni l'usage des photos (`utilisations`, `idsMagazine`), ni M-10
   (contrôle du compositeur), ni l'export (IDML, PDF). Seule la couverture active compte.
3. **La lecture n'est jamais un refus.** `contenuValide` (sauvegarde.ts) n'exige qu'une liste. Une proposition qui ne se relit pas
   (gabarit inconnu, comptes faux, pages ou dos saisis, une photo deux fois, l'active elle-même, un doublon) est ÉCARTÉE par
   `couverturesProposeesDe`, la seule porte de lecture. `avecPropositionsLues` nettoie le magazine à l'ouverture (`creerEtat`,
   `prendreSaVersion`) et au premier jet.
4. **Trois gestes** (editeur/gestesCouverture.ts, une entrée d'historique chacun, annulables) :
   - `choisirCouvertureProposee { index }` : la proposition ÉCHANGE sa place avec l'active, qui part avec tout son travail (photos,
     recadrages, textes). Le dos et les pages saisis restent sur l'active. Choisir deux fois la même place rend le magazine d'origine.
     Sans active, la proposition le devient et quitte la liste.
   - `proposerCouvertures` : pour un magazine fait à la main. Photos de départ : celles de l'active, sinon les étiquetées « couverture »
     au tri (la première en 1re), sinon refus. Gabarits différents entre eux et de l'actif : le modèle du client d'abord, puis l'ordre du
     banc, puis le catalogue ; seulement ceux dont la 1re a autant de cadres photo que de photos de départ en 1re ; à égalité, ceux dont la
     4e tient juste ses photos. Le titre saisi suit (`choisirGabaritCouverture`). L'intérieur ne bouge jamais.
   - `retirerCouvertureProposee { index }`.
5. **Le compositeur.** La trame donne à chaque proposition sa liste de gabarits, la même tournée d'un cran (`gabaritsTournes`) : trois têtes
   différentes. Tant qu'aucune couverture n'est valide, chacune se pose sur la liste de la PREMIÈRE : sans modèle, la couverture du magazine
   est donc celle d'avant. Ensuite, les gabarits déjà pris passent à la fin. Une proposition qui retombe quand même sur un gabarit pris
   (ou qu'une règle dure retire) est reposée sur un gabarit NEUF avec moins de photos en 4e (`couvertureDifferente`, pose.ts), sans jamais
   assouplir une règle dure (visage coupé, cadre vide). La première valide est l'active, les autres valides vont dans
   `couverturesProposees`. `ResultatCompo.propositionsCouverture` dit pour chacune son type, son gabarit, sa raison et sa place
   (`active`, `proposee` avec son index, `retiree`).
6. **Le modèle du client.** `numeros.modele_couverture` (migration 20260915, appliquée) est lu par la route `photos` (repli 42703 en deux
   marches, dit au journal du serveur) et rendu en `modeleCouverture`. Il arrive au compositeur par `DonneesEditeur.modeleCouverture`
   et aux gestes par `Projet.dossier.modeleCouverture`. `GABARIT_DU_MODELE` (couverture.ts) :

   | Modèle | Gabarit |
   |---|---|
   | aussie, this-night | CV-08 « Le titre derrière la photo » |
   | mon-annee, thats-life | CV-07 « L'encadrée sur aplat » |
   | sicile | CV-11 « Le titre en motif » |
   | the-boys, cote-azur | CV-06 « Le passe-partout » |
   | lisbonne, aussie-ville | CV-01 « Le titre dans le ciel » |

   **Lecture de l'atelier, À CONFIRMER PAR MATHIAS.** Inconnu, « aucune » ou vide : rien ne change. La première proposition au gabarit du
   modèle reçoit autant de photos de 4e que ce gabarit a de cadres en 4e (CV-07 : aucune ; CV-06, CV-08, CV-11 : une), sinon un cadre vide
   la ferait retirer.

## Règles
C22 (citée dans le journal du compositeur et la raison de la proposition). Les règles dures de la couverture ne bougent pas : P3-03, P3-00,
P2-07 (4e en timbre), M-03, M-04, M-10. Pas encore entrée au registre des règles (`regles/`) : à faire avec le oui de Mathias sur la table.

## Réglages
`PROPOSITIONS_COUVERTURE_MAX` (3), `GABARITS_DU_BANC` (CV-01, CV-03, CV-04), `GABARIT_DU_MODELE` (couverture.ts), `QUATRIEME_DU_BANC` (2,
trame.ts : le banc donne deux photos à la 4e). Aucun seuil de lecture : pas de rejeu sur photos réelles à faire pour eux.

## Preuve
- Harnais : `scripts/verif-mep-couvertures-proposees.ts` (lancé par `verif-atelier.ts`) : table des modèles complète, lecture d'un vieux
  magazine, proposition invalide écartée sans refus, usage et export inchangés (IDML intérieur à l'octet de l'étalon, PDF identique),
  échange aller-retour, Annuler, retirer, proposer (modèle en tête, gabarits différents, titre qui suit), compositeur v1 et v2.1 (trois
  gabarits différents, « cote-azur » en CV-06 sans cadre vide, modèle inconnu = résultat identique au bit près, déterminisme), premier jet,
  route photos. Invariants de l'éditeur : P1 (la liste écrite se relit entière) et P2 (choisir ne perd aucune photo, retirer et proposer ne
  touchent pas l'active).
- Rejeu du banc (`scripts/compositeur-rejeu.ts`, projet du tunnel, v1, avant et après) : intérieur, tri, style et couverture active
  IDENTIQUES dans les quatre sorties ; une proposition de plus (CV-03) dans trois d'entre elles.

## Limites, dites
- Choisir une proposition ne retire PAS sa photo de l'intérieur : M-10 ne recompose que pour la première proposition. Une photo choisie
  ainsi peut être posée deux fois (le badge ×2 et le contrôle le disent). À trancher avec l'écran.
- Sur le banc, la trame ne fait souvent que deux propositions (une par chapitre, parmi les plus fortes) : « trois » est un maximum.
- La table modèle → gabarit n'a été vue par personne : ni les vignettes de `/composer`, ni les couvertures obtenues.
- Sens unique : un déploiement d'avant C22 refuse un magazine qui porte `couverturesProposees`. Déployer avant la première sauvegarde.

## Historique
- 30/11/2026 : couche créée sur `feat/trois-couvertures` (modules purs, route, harnais). Écran à faire.
