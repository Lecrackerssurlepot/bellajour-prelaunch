---
id: T-236
titre: Le Tri ne lit pas tout ce que la Lecture donne, et ses densités sont plus serrées que les magazines de référence
etat: nouveau
domaine: atelier
gravite: serieux
autonomie: avis-requis
ouvert: 2026-12-16
---
## D'où ça vient
Demande de Mathias du 16/12 : regarder comment se fait le Tri, et ce que « aéré » ou « dense » veulent dire. Étude, aucun code.

## Ce que j'ai vérifié (dans le code, 16/12)
- Densités réglées : 3,4 / 4,4 / 5,2 photos par double (`projet/reglagesProjet.ts`). Les six magazines finis de référence (124 doubles, 358 photos)
  font 2,89 en moyenne, de 2,38 à 3,52. « Plus d'air » est donc plus serré que cinq d'entre eux.
- Sans réponse du client, le moteur prend la densité du profil (séjour court : 2,5 à 3), pas celle que l'écran affiche (4,4).
- Jamais lus par le moteur : `pagesPrevues`, les goûts ton / couleur / typo / mots, les participants, la fiche du projet de la Lecture.
- Rien ne borne la part d'un jour : 49 photos le premier jour de Madrid prennent l'essentiel des doubles ; la réserve n'a aucun quota par jour.
- Gabarits (doubles, hors grilles) : 11 à 4 photos, 10 à 6, 5 à 7, 4 à 8, 3 à 9, 4 à 10, 3 à 11, 3 à 12. Avec des gens (70 mm, 100 cm²) : 2 à 6 photos, 0 au-delà.

## Proposé, à décider par Mathias
Aéré 2,4, équilibré 3, dense 4,4 ; le dense n'a aucun précédent dans les magazines de référence : à voir en image avant.
