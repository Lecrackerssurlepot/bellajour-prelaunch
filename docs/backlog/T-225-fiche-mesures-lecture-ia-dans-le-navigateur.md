---
id: T-225
titre: La fiche de l'atelier, les mesures et la lecture IA ne vivent que dans le navigateur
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
`docs/ENGINE-MAP.md` §4.2 : IndexedDB `bj-mep-composer`. Tout est perdu si l'atelier change de poste. `PROCESSUS.md` §8 ligne 12 prévoit la garde sur le serveur (M-30).

## Ce que je propose
Garder sur le serveur. Demande une migration : accord de Mathias. Appartient à l'étape 1 Lecture.

## Ce qui a été fait

## 16/12/2026
La lecture IA : table `mep_lectures` et route `lecture-gardee` écrites (D8, D40), migration 20261216 **pas appliquée**. Les deux
effacements (`retentionLivres.ts`, `retentionAbandons.ts`) suppriment la ligne depuis le 16/12 : il ne manque que l'accord de Mathias. Restent dans le navigateur : la fiche de l'atelier et les mesures.
