---
id: T-234
titre: Il n'existe aucun corpus de référence : rien ne dit si un magazine entier a changé
etat: en cours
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
- 14/12/2026, lot 1 : décision de Mathias, le corpus vit HORS GIT sur son poste (`design-explorations/corpus-moteur/`), parce que le dépôt est public. Bouton « Figer » dans la vue Étapes (`etapes/entrees.ts`) : il écrit les entrées du moteur (catalogue, mesures, lecture IA, photos écartées) et le rapport de Lecture attendu, sans image ni adresse, et prouve l'aller-retour à l'écriture. `npm run golden` (`scripts/golden.ts`) rejoue chaque fichier et liste ce qui a bougé ; il ne rejoue aujourd'hui que l'étape 1. Conséquence assumée : la CI ne peut pas lancer le corpus, il se lance à la main avant chaque PR du moteur.
- Reste : figer Madrid puis d'autres projets ; rejouer les étapes suivantes ; l'écart montré en image ; le garde-fou des étapes (lui ira en CI).
- 15/12/2026, lot 2 : le filet rejoue aussi la COMPOSITION DE RÉFÉRENCE (`etapes/composition.ts`) : le Tri et la mise en page du moteur de l'éditeur (`REGLAGES_EDITEUR`) sur les entrées figées, date fixe, déterministe (Madrid : 4 s). Il compare pages, sélection (avec notes et règle citée), doubles (gabarit, photos, recadrage), gabarit retenu et raison, couverture, fautes et signaux. `npm run golden -- --accepter` pose ou remplace cette référence, sur l'ordre de Mathias seulement. Limite dite : fiche vide, ni luminances, ni marques, ni corrections, ni dossier du client ; ce n'est pas la proposition de l'écran « Composer ». Le fichier figé porte maintenant le titre et le nombre de pages commandé.
