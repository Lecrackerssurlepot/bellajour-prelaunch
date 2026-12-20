---
id: T-239
titre: Le filet du moteur vit sur un seul Mac, sans copie de secours, et se lance à la main
etat: nouveau
domaine: atelier
gravite: serieux
autonomie: avis-requis
ouvert: 2026-12-18
---
## D'où ça vient
Demande de Mathias du 18/12 : renforcer le processus du moteur sur les six points qui le séparent d'une équipe (`docs/moteur/METHODE.md` §6, D41).

## Ce que j'ai vérifié (18/12)
- `npm run golden` lit `design-explorations/corpus-moteur`, hors git (D4) ; `.github/workflows/verif.yml` ne le lance pas, et ne le peut pas : le corpus contient des photos de clients et le dépôt est public.
- Le corpus et le banc de la Lecture (`banc-lecture-2026-12-16`, 102 fichiers) n'existent que sur le Mac de Mathias. Au 16/12, son disque était plein à 98 %.

## Proposé
1. Une copie de secours du corpus. Où : à décider par Mathias (un disque à lui, ou un espace privé). Ce sont des photos de clients : pas de service tiers sans son accord.
2. Un lancement qui ne s'oublie pas : un crochet local avant l'envoi d'une branche qui touche `src/lib/mise-en-page/`, qui lance le filet si le corpus est là et le dit s'il manque.
3. La part du filet qui ne contient aucune photo (les décisions figées, en texte) pourrait vivre dans un dépôt privé et tourner au contrôle de chaque PR : à étudier, cela touche T-233.

## Attend
Mathias : où va la copie de secours.
