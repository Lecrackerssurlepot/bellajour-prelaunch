# C26 : les accords du catalogue (des couleurs qui vont AVEC les photos)

**Statut** : sur branche (`feat/mise-en-page-accords-catalogue`, 02/12), PAS en prod. Règles E-01 à E-10 (ci-dessous).
Recherche d'origine, planches et critique du DA : `design-explorations/couleurs-2026-12-02/` (hors git).

## Ce qu'elle fait
- **Tient** un catalogue FERMÉ de 157 accords (`VARIANTES`, ids stables `V001` à `V157`) : un clair, un profond, un accent. 121 viennent
  des 50 épingles « Couleurs » de Mathias ou de ses mots (« beige et marron », « bleu foncé et marron »), les autres des accords A-xx
  de `couleur.md` ou des relations E-04 et E-05.
- **Choisit** d'après les palettes des photos (C09) trois accords : un sobre, un éditorial, un affirmé (ou trois du niveau que le
  client a dit, quand le questionnaire existera). La couleur d'accompagnement n'a pas besoin d'être dans les photos.
- **Cale** l'accord retenu : la teinte qui rappelle les photos tourne de 12° au plus ; clarté et saturation ne bougent pas.
- **Rend** les rôles (clair, profond, papier, encre, l'accent réglé pour chaque fond), la version INVERSÉE (fond profond, texte clair)
  et la bordure d'une photo (la couleur de l'accord qui rappelle un détail de CETTE photo).
- À l'écran : les trois accords sont proposés EN TÊTE des combos du panneau Style, sous « Accords » ; un clic pose leurs six rôles,
  « Annuler » les défait. Les combos tirés des photos (C15) restent dessous, sous « Des photos ». Rien n'est posé d'office.

## Les dix règles
- **E-01 La clarté d'abord.** Un clair (L ≥ 80) et un profond (L ≤ 37) ; le contraste vient de la clarté, jamais de la teinte.
- **E-02 Trois couleurs.** Un clair, un profond, un accent ; le papier et l'encre s'en déduisent.
- **E-03 Une couleur rappelle, l'autre accompagne.** Une des trois est à 15° au plus d'une teinte des photos après calage.
- **E-04 L'accompagnante est à l'opposé, ramenée à la terre.** Bleu avec brun, cuir, ocre ; vert avec terracotta, brique, bordeaux ;
  jaune beurre avec prune, aubergine, bleu nuit. L'un des deux pôles est sombre ou pâle, jamais deux moyens saturés.
- **E-05 Ton sur ton.** Même teinte, clartés très éloignées (beige et marron).
- **E-06 Jamais « presque la couleur des photos ».** Une surface à 45° au plus d'une famille lourde (18 %), à clarté proche (< 25) ;
  à moins de 15°, seulement si la saturation est proche aussi (< 20). Une variante dans ce cas n'est jamais proposée.
- **E-07 Une seule couleur vive, pas contre une couleur vive des photos** (35° à 110°), sauf si elle EST une couleur des photos.
- **E-08 L'inversion est un droit.** Tout accord existe en normal et en inversé : texte 7:1, accent éclairci 3:1, profond L ≤ 34.
- **E-09 Le ton moyen est un accent,** jamais un fond de texte (titre, filet, bordure, dos).
- **E-10 Lot de nuit : inversé seulement.** 40 % de photos à clarté < 35 : profond à L ≤ 22.

## Où
- `src/lib/mise-en-page/accords.ts` : le catalogue (`CLAIRS`, `PROFONDS`, `ACCENTS`, `FAMILLES_ACCORDS`, `VARIANTES`), `niveauDe`,
  `signatureDuLot`, `noterVariante`, `rolesDeLAccord`, `nuancierDeLAccord`, `accordsNotes`, `proposerAccords(palettes, clartes?, gout?)`,
  `poseDeLAccord`, `bordurePourPhoto`, `clarteDeGris`, `REGLAGES_ACCORDS`.
- `src/lib/mise-en-page/combos.ts` : `combosDuCatalogue` (les accords au format `Combo`, ids `cat-V…`, origine `catalogue`, `niveau`),
  `combosProposes(photos, lecture, catalogue)`.
- Écran : `[id]/couleursEcran.ts` (les clartés des photos, lues dans `Mesure.lumi.moyenne`), `[id]/StylePanneau.tsx`.
- Rien dans la sauvegarde ni dans les exports : un accord appliqué n'est que six couleurs dans `style.couleurs`.

## Les rôles posés sur le nuancier
`papier`, `encre` : ceux de l'accord. `aplatClair` = le clair. `aplatSourd` = le PROFOND (le fond de la version inversée : le texte
papier s'y lit à 7:1). `accent` = l'accent réglé sur le clair (il se lit aussi sur le papier). `nuit` = le noir teinté du profond.
L'accent éclairci pour le fond sombre n'est pas un rôle (six rôles seulement) : il est rendu par `rolesDeLAccord`, à poser en couleur libre.

## Les réglages (de départ, `REGLAGES_ACCORDS`)
Tous À CONFIRMER : aucun ne vient d'une mesure d'atelier. Rappel 15°, calage 12°, ciel et mer présumés comptés moitié (C-04 de
`regles-couleurs.md`, gardé et adouci), faux ami 45° / 18 % / clarté 25 / saturation 20, heurt 35° à 110°, opposée 140°, lot de nuit
40 % sous L 35, texte inversé 7:1 (à éprouver à l'impression), profonds distincts ΔE00 10, poids de la note.

## Ce qu'elle ne sait pas faire
- **Lot très mêlé** (quatre familles de 16 à 19 %) : les propositions sortent mais tiennent mal à l'œil (essai Norvège, retiré).
- Les palettes ne disent pas OÙ est la couleur : un ciel et une veste bleue sont indiscernables.
- Beaucoup de notes ex æquo : entre elles, c'est l'ordre du catalogue qui tranche. Les poids attendent des choix réels de Mathias.
- Aucun profil d'impression n'est lu : jaune beurre, bleu poudre et pervenche sont à éprouver avant tout usage client.
- La pose par page (`poseDeLAccord`, `bordurePourPhoto`) est calculée mais pas encore proposée à l'écran, ni le goût du client lu.
- Le dos de la couverture (dans l'accent ou de la couleur du fond) n'est pas tranché : la tolérance de calage de l'imprimeur manque.

## Les tests
`scripts/verif-mep-accords-catalogue.ts` (36 vérifications ; nommé `verif-mep-accords.ts` sur sa branche, renommé à la fusion du 03/12), dont le REJEU du banc Python sur trois lots réels
(`scripts/fixtures/accords-rejeu.json`, palettes et clartés de Madère, du Japon et d'un lot de nuit) : mêmes propositions, mêmes
couleurs rôle par rôle, mêmes variantes écartées.

## Historique
- 02/12 : V112 ajoutée (la couverture « Côte d'Azur » de Mathias, BJ-A09 : blanc cassé `#fffef2`, bleu marine `#041861` mesurés sur son fichier). Règle d'ajout : toujours en fin de liste, puis régénérer la fixture du rejeu.
- 02/12 : portage du banc (`design-explorations/couleurs-2026-12-02/outils/derive.py`), branché dans les combos du panneau Style.
  Critique du DA du 01/12 intégrée (E-06 élargi, profonds distincts).
- 02/12 (soir) : V113 à V137 ajoutées, d'après les onze épingles que Mathias a ajoutées au tableau « Couleurs » (prune, mûre, obsidienne, nuit violette, cacaos, rouge vif ; hex écrits sur l'épingle ou mesurés sur l'image). Une treizième famille, F13 « Prunes et roses pâles ». Fixture du rejeu régénérée (`outils/rejeu.py` du banc) : l'affirmé de Madère passe de V112 à V128, celui du Japon de V055 à V130, le troisième sobre de Madère de V108 à V117 ; le lot de nuit ne bouge pas.
- 03/12 : V138 à V157 ajoutées, d'après les dix-huit épingles de MOTIFS (écossais, damiers, rayures, pois…) que Mathias a mises en tête du tableau « Couleurs » : leurs couleurs seulement (griotte, sang de bœuf, ciel d'été, matcha vif, vieux rose, kaki, bleu-gris, rose vif) ; les motifs eux-mêmes sont des doubles style (C27). Les propositions des trois lots du rejeu ne bougent pas.
