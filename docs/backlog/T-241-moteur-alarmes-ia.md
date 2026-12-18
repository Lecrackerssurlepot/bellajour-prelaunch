---
id: T-241
titre: Aucune alarme quand le crédit de l'IA s'épuise ou qu'une lecture échoue
etat: nouveau
domaine: atelier
gravite: serieux
autonomie: avis-requis
ouvert: 2026-12-18
---
## D'où ça vient
Demande de Mathias du 18/12 : renforcer le processus du moteur sur les six points qui le séparent d'une équipe (`docs/moteur/METHODE.md` §5, D41).

## Ce que j'ai vérifié (18/12)
- `src/app/api/admin/atelier/mise-en-page/lecture-ia/route.ts:97` : une réponse 429 du fournisseur devient `openai_sature`, que la cause soit une limite de débit ou un crédit épuisé. L'atelier lit « saturé » dans les deux cas.
- Aucun envoi d'alerte n'existe pour ce cas (recherche de `quota`, `credit` dans la route et dans `editeur/lectureComplete.ts` : rien).
- Note de Mathias dans Notion (16/12) : « l'API ne pas tomber en rade, comment le renflouer ».

## Proposé
1. Distinguer « crédit épuisé » de « trop de demandes » dans le message de l'atelier.
2. Prévenir Mathias quand une lecture échoue pour cette raison. Par quel canal : à décider (un mail réel demande son accord).
3. Écrire dans la fiche de la Lecture comment recharger le crédit, et qui le fait.

## Attend
Mathias : le canal de l'alerte, et qui recharge.
