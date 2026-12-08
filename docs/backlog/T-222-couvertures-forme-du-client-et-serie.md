---
id: T-222
titre: La couverture choisie par le client n'est pas reprise comme une forme à adapter, et un client ne peut pas « compléter sa série » avec la même disposition
etat: nouveau
domaine: produit
gravite: confort
autonomie: libre
ouvert: 2026-12-07
---
## Ce que Mathias a dit
« On a déjà fait pas mal de couvertures, on continuera à en faire, à faire des modifications pour que ça vienne s'enregistrer et que ça puisse être utilisable comme proposition, parce que c'est un type de couverture qui correspond bien à tel type d'album. Au niveau de l'algorithme, on va fonctionner comme ça. Donc déjà, il y a le choix du client qui vient s'incruster, on essaie de lui faire une mise en page similaire à celle de celle qu'il a choisie, donc c'est vraiment dans la forme. Après, si la photo doit être un peu plus petite, si il y a des bordures ou pas de bordures, si c'est pas la même couleur, la même typo qui est utilisée, ça c'est un autre point. »

« Et après, on viendra définir avec tous les autres magazines de couverture qu'on a, comment on construit cela. Qu'est-ce qui fait que on peut avoir une couverture plus ou moins artistique parce que c'est ce que veulent les participants, en sachant qu'une couverture peut être artistique alors que ne l'est pas le magazine. »

« Et on mettra aussi en place, mais ça sera à long terme, mais tu vas venir au moins l'enregistrer en proposition pour plus tard, que le client, par défaut, quand il aura fait plusieurs magazines, ou un seul d'ailleurs, il pourra refaire avec la même disposition parce que il peut aimer avoir, tu vois, un peu son même style de magazine à lui, ce qui est le cas notamment dans les albums photos, et donc il aura toujours la même disposition. Et donc, je sais pas, on mettra style, compléter votre série, ou tu vois, on fera un truc comme ça, mais ça on l'enregistre vraiment en tant qu'information. »

## Ce que j'ai vérifié

## Ce que je propose
Trois temps, dans cet ordre. Rien n'est codé avant que le premier soit tranché :
1. **La méthode (à appliquer dès maintenant aux couvertures).** Le modèle de couverture choisi par le client fixe la FORME (la disposition). La taille de la photo, les bordures, la couleur, la typo et la place de l'année sont des adaptations calculées par projet (voir T-221 pour la place du titre). Chaque couverture faite par l'atelier s'enregistre comme une disposition proposable, rattachée au type d'album qu'elle sert.
2. **Le niveau artistique (plus tard).** Définir, à partir de toutes les couvertures de Mathias, ce qui rend une couverture plus ou moins artistique, en sachant que ce niveau est indépendant de celui du magazine.
3. **« Compléter votre série » (long terme, information seulement).** Un client qui a déjà fait un magazine se voit proposer par défaut la même disposition de couverture pour le suivant, comme dans une collection d'albums. Le nom de l'offre reste à trouver.

## Décisions de Mathias
- **08/12, police du mot-titre : question CLOSE.** Pas de police unique à choisir entre Archivo Black, Inter Tight et Anton : « on en a plein, ça dépendra du projet ». La police du mot-titre viendra du combo typographique choisi pour le projet (`accordsTypo.ts`, `choisirCombo`, PR #437, pas encore fusionnée ni branchée). D'ici là, le moteur garde ce qu'il fait aujourd'hui (CG-126, `policeDuMotTitre`).
- **07/12 :** le titre se déplace sur la photo au lieu de cacher une zone chaude (T-221, CG-144 et CG-145, en production depuis la PR #439).

## Ce qui a été fait
