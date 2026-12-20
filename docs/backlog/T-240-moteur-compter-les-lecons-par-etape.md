---
id: T-240
titre: Les gestes contraires de l'atelier sont notés, mais personne ne les compte par étape
etat: nouveau
domaine: atelier
gravite: serieux
autonomie: libre
ouvert: 2026-12-18
---
## D'où ça vient
Demande de Mathias du 18/12 : renforcer le processus du moteur sur les six points qui le séparent d'une équipe (`docs/moteur/METHODE.md` §6, D41).

## Ce que j'ai vérifié (18/12)
- L'éditeur note chaque geste contraire à la proposition (`src/lib/mise-en-page/editeur/lecons.ts`), et le relevé des différences rattache chaque retouche à la règle qui l'avait posée (`compositeur/releve.ts`, leçons `ecart_proposition`). Table `mep_lecons`, route `api/admin/atelier/mise-en-page/lecons`, script `scripts/lecons.ts`.
- Aucune leçon ne porte l'ÉTAPE du moteur (Lecture, Tri…) : elle porte une règle. Rien ne rend « tant de retouches sur le Tri ce mois-ci ».
- Les quatre chiffres de la page Notion de Mathias (score sur le corpus, modifications demandées par le client, temps par magazine, taux de l'aperçu à l'achat) ne sont relevés nulle part.
- Pas vérifié : combien de leçons sont en base aujourd'hui (lecture de la production non faite).

## Proposé
Rattacher chaque règle à son étape (`docs/ENGINE-RULES.md` donne déjà une étape par règle), puis un relevé par étape et par projet, lisible dans l'éditeur. Lecture seule : aucune décision du moteur ne change.

## Correction
Le 18/12, Claude avait dit à Mathias que « rien ne compte » les retouches de l'atelier. C'est faux : elles sont notées. Ce qui manque est le compte par étape et sa lecture régulière.
