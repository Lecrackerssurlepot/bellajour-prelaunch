# Le volet « Habiller » flottant (01/12 au 03/12)

`BarrePhoto.tsx` tel qu'il était à la fin du lot 1 de la refonte UX (03/12) : un volet en position fixe, posé à côté de la double
et qui suivait le cadre, ouvert par le bouton « Habiller » de la barre du cadre.

Remplacé par le réglage de la photo DANS la colonne de droite (lots 2 et 3, 03/12) : plus de bouton « Habiller », le réglage
apparaît dès qu'une photo est choisie, avec des styles prêts et « Appliquer à ».

Pour le remettre : recopier ce fichier dans `src/app/admin/atelier/mise-en-page/[id]/`, et dans `Scene.tsx` (`BarreCadre`)
rétablir l'état `habiller`, le bouton « Habiller » et `{habiller && !indispo ? <BarrePhoto f={f} /> : null}`.
