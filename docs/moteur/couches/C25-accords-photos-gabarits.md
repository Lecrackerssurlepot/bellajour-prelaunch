# C25 · Les accords photos ↔ gabarits : ce que les tags veulent, la pleine page, les couleurs, le retour

Couche née le 03/12/2026 sur l'ordre de l'algorithme donné par Mathias : 1. le tri ne supprime jamais une photo ; 2. la sélection
groupe par tags, couleurs et temps ; 3. la mise en page choisit le gabarit par format, intention, couleurs et type de magazine ;
4. quand la mise en page échoue, elle RETOUCHE la sélection.
**Statut : sur branche (`feat/apercu-vendeur`), PAS en prod. Tout est ÉTEINT par défaut** (`ReglagesV2.accords`, sous
`niveauGraphique`) : sans le réglage, le résultat est celui d'avant À L'OCTET (harnais). Règles CG-22 à CG-27, au registre en ombre
(`regles/accords0312.ts`). Les poids sont des réglages de départ (`REGLAGES_ACCORDS`), à trancher par `CHOIX-A-OU-B.pdf`.

## A. La table d'accords (CG-22, CG-23 ; `compositeur/accords.ts`)
- `TABLE_ACCORDS` (17 lignes, A-01 à A-17) : quand une part des photos de la double tient une condition DÉCLARATIVE sur leurs tags
  (liste de valeurs ou intervalle ; un tag absent ne tient jamais), le gabarit qui porte une des formes, un des tons ou un des niveaux
  préférés ne coûte rien, les autres coûtent `POIDS_LIGNE × part` au premier tour de la pose. Formes et tons : ceux de la bibliothèque
  relevée, sinon lus dans les étiquettes (`formesDe`, `tonsDe`).
- `EMPLACEMENTS` (20 lignes, E-01 à E-20) : où une photo veut aller (principale = plus grand cadre ; détail = sous `AIRE_DETAIL` du plus
  grand ; le côté selon son regard : une photo qui regarde à droite va à gauche, consigne de Mathias). Une photo posée contre coûte
  `POIDS_EMPLACEMENT`, dans la matrice de la méthode hongroise ET dans la note.
- Chaque ligne : une raison d'une phrase et une source (`DA` Rxx des hypothèses du 03/12, `banc` constat du tour 1, `Mathias`, `lecture`
  la définition du tag, ou `hypothese` que le banc A/B tranche).
- CG-23 : le TYPE (simple, créatif, fou ; choisi, sinon lu dans le curseur, sobre = simple) déplace le mélange par `MELANGE_NIVEAUX` ; il
  ne filtre rien, CG-03 reste le plafond.
- L'emploi des tags (`emploisDesTags`) : les 24 tags que le compositeur reçoit ont tous un emploi. Hors compositeur : `accroche` SANS
  EMPLOI, à retirer de la lecture (un mot proposé n'est pas un fait imprimable, D30) ; `capture` sert au tri (R141), avant la composition.
  Trois tags de la lecture entrent dans le compositeur pour la table : `texteLisible`, `candidate`, `selfie` (chargés par
  `depuisEditeur.ts` et `scripts/compositeur-banc.ts` quand ils existent).

## B. La pleine page obligatoire (CG-24 ; `choisirPleinEcran`, trame.ts)
Causes, dans cet ordre : coup de cœur ; tout le monde visible (personnes lues ≥ le groupe compté, 2 au moins) ; beau paysage (paysage
ou lieu, plan large, force et intérêt ≥ `PAYSAGE_FORT`) ; la meilleure du chapitre (note ≥ `MOMENT_NOTE_MIN`). Seulement une photo en
pleine définition (verticale, assez de pixels). Plafond : `PLEIN_ECRAN_PART` des photos gardées. Le découpage (`decouperV2`) paie
`PEN_PLEIN_ECRAN` par photo due que la recette ne pose ni en pleine page ni en double ; la phrase de la double dit si elle est tenue ou
non. Ces photos ne sont PAS protégées de la taille (au banc du voyage en famille, les protéger faisait passer les fautes de 10 à 15).

## C. Les couleurs (CG-25, CG-26 ; `accordsCouleurs.ts`, `accordsCatalogue.ts`)
- Le catalogue (111 accords nommés) entre en DONNÉES versionnées, générées par `scripts/couleurs-catalogue-vers-moteur.ts`.
- La méthode de dérivation (`derive.py`) est portée fonction pour fonction ; parité vérifiée sur les 7 lots de la conversation
  « couleurs » (`scripts/couleurs-parite.ts` : IDENTIQUE).
- `proposerAccords` : 3 à 5 candidats (un par niveau, puis les mieux notés), familles distinctes, profonds à ΔE00 > 10, chacun avec sa
  version inversée. Le magazine retient le premier (« auto ») ou l'id imposé ; son nuancier devient le style (sauf style imposé).
- Le fond par double (`fondsDesAccords`, pose.ts) : jamais clair (sauf `fondClair`, la question de goût laissée ouverte) ; le profond
  de l'accord sur la page la moins imprimée seulement si elle a du blanc (`FOND_PART_MAX`) ; inversé si la page porte un texte (le texte
  passe au clair de l'accord) ; jamais sur une double dense, jamais à côté d'un autre fond, une double sur `FOND_RYTHME` au plus. Le fond
  obligatoire de M-07 prend le profond de l'accord. Chaque double le dit (`ResultatCompo.accords.fonds`).

## D. Le retour sélection ← mise en page (CG-27 ; `retourSelection`, compositeur/index.ts)
Une double qui garde une faute que ses photos causent (page presque vide, sujet entamé, zone coupée, personne coupée, visage coupé, trou
blanc, personnes trop petites, sujet caché) cède UNE photo (citée par la faute, sinon la moins notée) à une voisine du même chapitre,
sinon à la réserve « utilisable ailleurs ». Chaque essai repose le magazine ENTIER ; gardé seulement si les fautes dures baissent. Une
double qui a cédé ne cède plus, une receveuse ne cède jamais ; `RETOUR_ESSAIS_MAX` poses au plus. Journal, phrase de la double et
`ResultatCompo.accords.retours`.

## Mesures au banc (03/12, gratuites, `scripts/banc-accords-mesures.ts`)
Bancs rejouables : Madère (couple, 21 doubles) et le long voyage en famille (29 doubles) ; aucun autre banc n'a ses entrées complètes.

| | fautes dures | blancs morts | niveau 2 / 3 | pleines (trame) | fonds | retours |
|---|---|---|---|---|---|---|
| Madère témoin | 1 | 3 | 19 % / 19 % | 18 | 0 | 0 |
| Madère A | 1 | 3 | 19 % / 19 % | 18 | 0 | 0 |
| Madère B | 1 | 3 | 19 % / 19 % | 18 (2 tenues, 2 manquées) | 0 | 0 |
| Madère C | 1 | 2 | 19 % / 29 % | 18 | 3 | 0 |
| Madère D | 0 | 4 | 19 % / 19 % | 18 | 0 | 1 |
| Famille témoin | 10 | 3 | 76 % / 14 % | 5 | 0 | 0 |
| Famille A | 10 | 3 | 72 % / 14 % | 5 | 0 | 0 |
| Famille B | 11 | 3 | 79 % / 7 % | 7 (3 tenues, 3 manquées) | 0 | 0 |
| Famille C | 10 | 3 | 76 % / 14 % | 5 | 1 | 0 |
| Famille D | 6 | 3 | 72 % / 17 % | 5 | 0 | 3 |

(Le niveau 3 de C monte parce qu'une page à fond se lit niveau 3 dans les étiquettes.)

## Le banc A/B à l'œil
`scripts/banc-ab-choix.ts` → `design-explorations/banc-ab-2026-12-03/CHOIX-A-OU-B.pdf` (30 paires, numérotées, sans note ni verdict, une
ligne en mots simples) et `choix-a-ou-b.json` (ce que A et B valent sur chaque règle et ligne de table). Réponses :
`scripts/banc-ab-reponses.ts "1A 2B 3A …"` → règles gagnantes, perdantes, table recalibrée PROPOSÉE (jamais appliquée).

## Tests
`scripts/verif-mep-accords.ts` (bloc « Mise en page » de `verif-atelier.ts`).

## Historique
- 03/12/2026 : création (A, B, C, D, banc A/B des accords).
