---
id: T-233
titre: Le dépôt est public : le passer en privé, avec gitleaks en pré-commit et en CI
etat: en pause
domaine: exploitation
gravite: serieux
autonomie: avis-requis
ouvert: 2026-12-12
---
## D'où ça vient
Passation « méthode et base du moteur de composition » des 11-12/12/2026 (`docs/moteur/METHODE.md`, D38).
En pause par décision : aucun développement du moteur avant la fin de la Phase 1.

## Ce que j'ai vérifié
État rapporté par la passation au 12/12, non revérifié par moi : dépôt public ; Secret Protection, Push protection et Dependabot activés ; 0 alerte GitHub ; gitleaks sur 1 434 commits : 17 détections, aucune clé de service, de fausses données de test dans `scripts/verif-collectif.ts` et `scripts/verif-atelier.ts`.

## Ce que je propose
Après T-235 : passer en privé (geste de Mathias sur GitHub), ajouter gitleaks en pré-commit et dans `verif.yml`, et écrire la règle au `CLAUDE.md` racine : les tests génèrent leurs tokens au lancement, jamais en dur.

## Ce qui a été fait
