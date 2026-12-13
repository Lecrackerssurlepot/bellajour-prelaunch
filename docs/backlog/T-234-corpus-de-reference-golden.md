---
id: T-234
titre: Il n'existe aucun corpus de référence : rien ne dit si un magazine entier a changé
etat: en pause
domaine: atelier
gravite: serieux
autonomie: libre
ouvert: 2026-12-12
---
## D'où ça vient
Passation « méthode et base du moteur de composition » des 11-12/12/2026 (`docs/moteur/METHODE.md`, D38).
En pause par décision : aucun développement du moteur avant la fin de la Phase 1.

## Ce que j'ai vérifié
Les 38 `verif-mep-*` testent des morceaux. `docs/ENGINE-MAP.md` §5 : `construireTrame`, `decouperV2`, `chapitrer` et d'autres fonctions qui décident n'ont aucun test direct.

## Ce que je propose
Case 3 de la feuille de route (`docs/moteur/METHODE.md` §5, avec le prompt prévu) : 15 à 20 projets réels, sortie figée en JSON, `npm run golden`, branché à la CI, écarts montrés à Mathias en image. À lancer en mode Plan, APRÈS la fin de la Phase 1. Ne modifie aucune règle.

## Ce qui a été fait
