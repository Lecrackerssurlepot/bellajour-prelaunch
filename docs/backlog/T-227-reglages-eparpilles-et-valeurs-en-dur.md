---
id: T-227
titre: 41 objets REGLAGES_* dans 21 fichiers, des décisions en dur, des réglages jamais lus
etat: en pause
domaine: atelier
gravite: confort
autonomie: libre
ouvert: 2026-12-12
---
## D'où ça vient
Passation « méthode et base du moteur de composition » des 11-12/12/2026 (`docs/moteur/METHODE.md`, D38).
En pause par décision : aucun développement du moteur avant la fin de la Phase 1.

## Ce que j'ai vérifié
`docs/ENGINE-MAP.md` §4.5 à 4.7 : `reglagesCompositeur.ts` porte environ 285 seuils ; valeurs en dur dans `trame.ts`, `recadrageV2.ts` ; `SIMILAIRE_BITS`, `TABLE_DENSITE` et des champs de `PARAMETRES_PROFIL` ne sont lus nulle part ; `maxDouble` et `maxSerie` écrasés par un `Math.min` (`trame.ts:1297`).

## Ce que je propose
Se range étape par étape, à la porte 6 de chacune : les réglages d'une étape dans un seul fichier. Ne rien déplacer avant le corpus (T-234).

## Ce qui a été fait
