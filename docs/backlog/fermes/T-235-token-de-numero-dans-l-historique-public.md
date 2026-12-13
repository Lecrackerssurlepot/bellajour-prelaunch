---
id: T-235
titre: Un token de numéro est lisible dans l'historique d'un dépôt public
etat: refuse
domaine: donnees
gravite: confort
autonomie: avis-requis
ouvert: 2026-12-12
---
## D'où ça vient
Passation « méthode et base du moteur de composition » des 11-12/12/2026 (`docs/moteur/METHODE.md`, D38).
En pause par décision : aucun développement du moteur avant la fin de la Phase 1.

## Ce que j'ai vérifié
`TEST-LOT6-PAIEMENT.md`, ajouté par le commit 70779624 (23/08/2026) et retiré depuis, reste dans l'historique. Il contient une valeur de 32 caractères au format d'un token de numéro (ligne 83 du fichier à ce commit). Le token est l'identité du client : qui l'a ouvre `/numero/<token>`. **Vérifié le 13/12 par une lecture seule en production : ce token n'existe pas dans `numeros` (0 ligne).** Il n'ouvre aucun dossier.

## Ce que je propose
1. Une lecture seule en production : ce token existe-t-il dans `numeros` ? 2. S'il existe : le régénérer (écriture en production, accord explicite de Mathias). 3. Ensuite seulement T-233. Seul ticket de la passation à ne pas laisser attendre.

## Ce qui a été fait
Lecture seule du 13/12/2026 sur la base de production : `select count(*) from numeros where token = …` rend 0. Le défaut redouté n'existe pas : rien à régénérer. Le passage du dépôt en privé reste dans T-233.
