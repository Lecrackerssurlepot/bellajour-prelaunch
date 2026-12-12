---
id: T-223
titre: La carte du moteur et le CLAUDE.md racine disent « pas de CI » alors qu'elle existe
etat: en pause
domaine: exploitation
gravite: confort
autonomie: libre
ouvert: 2026-12-12
---
## D'où ça vient
Passation « méthode et base du moteur de composition » des 11-12/12/2026 (`docs/moteur/METHODE.md`, D38).
En pause par décision : aucun développement du moteur avant la fin de la Phase 1.

## Ce que j'ai vérifié
`docs/ENGINE-MAP.md` §5 : « Pas de framework de test ni de CI ». `CLAUDE.md` racine, section Stack : « ni ORM, ni framework de test, ni CI ». Or `.github/workflows/verif.yml` lance à chaque PR `npm run verif`, `verif:atelier` (qui exécute les 38 `verif-mep-*`) et `verif:collectif`. Vérifié le 12/12 sur `origin/main`.

## Ce que je propose
Corriger les deux phrases. Ce qui manque vraiment n'est pas une CI mais un corpus de référence (T-234).

## Ce qui a été fait
