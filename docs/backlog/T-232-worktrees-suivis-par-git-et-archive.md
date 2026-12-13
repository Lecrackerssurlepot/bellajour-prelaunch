---
id: T-232
titre: Trois dossiers .claude/worktrees sont suivis par git, et archive/ pèse 22 Mo
etat: en pause
domaine: exploitation
gravite: confort
autonomie: avis-requis
ouvert: 2026-12-12
---
## D'où ça vient
Passation « méthode et base du moteur de composition » des 11-12/12/2026 (`docs/moteur/METHODE.md`, D38).
En pause par décision : aucun développement du moteur avant la fin de la Phase 1.

## Ce que j'ai vérifié
`git ls-tree origin/main .claude/worktrees` rend trois entrées (determined-sinoussi, friendly-banach, unruffled-varahamihira), vérifié le 12/12. Le poids de `archive/` (22 Mo) vient de la passation, non remesuré.

## Ce que je propose
Retirer les trois entrées de l'index git et ajouter `.claude/worktrees/` au `.gitignore` (les dossiers restent sur le disque). Pour `archive/` : rien sans Mathias, la règle est d'archiver, jamais de supprimer.

## Ce qui a été fait
