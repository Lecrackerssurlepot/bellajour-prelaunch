---
id: T-224
titre: La lecture IA v7 n'est pas produite en production : le tri tourne surtout sur ses replis
etat: en pause
domaine: atelier
gravite: serieux
autonomie: avis-requis
ouvert: 2026-12-12
---
## D'où ça vient
Passation « méthode et base du moteur de composition » des 11-12/12/2026 (`docs/moteur/METHODE.md`, D38).
En pause par décision : aucun développement du moteur avant la fin de la Phase 1.

## Ce que j'ai vérifié
`docs/ENGINE-MAP.md` §4.1 : la route appelle `corpsPlanche6(dem.image)` sans consigne (`src/app/api/admin/atelier/mise-en-page/lecture-ia/route.ts:118`). Les champs « à garder », défauts, lumière, rôle narratif et `lieu_vu` ne viennent que du banc ; `notesJustes` et `coupesSures` tournent sur leur repli. Constat repris de la carte, non rejoué par moi le 12/12.

## Ce que je propose
Probablement le meilleur gain qualité / effort. Appartient à l'étape 1 Lecture (case 5 de la feuille de route). Coût d'IA à chiffrer avant : attend Mathias.

## Ce qui a été fait
