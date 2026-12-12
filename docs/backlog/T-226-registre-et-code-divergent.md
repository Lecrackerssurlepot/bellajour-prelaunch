---
id: T-226
titre: Le registre des règles et le code divergent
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
`docs/ENGINE-MAP.md` §4.9 : 46 règles citées et contrôlées dans le code ne sont pas `codee` ; 34 identifiants cités dans le code sont absents du registre ; collisions C-01 / C-001 ; E-01 à E-10 désigne deux choses.

## Ce que je propose
À traiter avec « trop de sources de vérité » (T-231) : si le code fait foi et que `ENGINE-RULES.md` est généré, la divergence disparaît d'elle-même.

## Ce qui a été fait
