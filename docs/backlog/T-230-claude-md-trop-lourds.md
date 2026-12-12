---
id: T-230
titre: Les CLAUDE.md de dossier sont devenus des journaux datés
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
Mesuré le 12/12 sur `origin/main` : `src/lib/collectif/CLAUDE.md` 150 Ko (1 586 lignes), `src/lib/mise-en-page/CLAUDE.md` 54 Ko, `scripts/CLAUDE.md` 29 Ko, `src/lib/atelier/CLAUDE.md` 27 Ko. Contraire à la règle du `CLAUDE.md` racine (« tout fait périssable va dans ETAT-PRODUCTION »).

## Ce que je propose
Cible : moins de 200 lignes par fichier, que des règles vraies pour toute tâche du dossier ; l'historique part dans `docs/moteur/HISTORIQUE.md` (et un équivalent pour le collectif). Rien n'est supprimé, tout est déplacé.

## Ce qui a été fait
