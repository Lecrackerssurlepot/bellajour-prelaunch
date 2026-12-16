# Le bouton « Lire les photos » (planches et regard fin)

Retiré de l'éditeur le 16/12/2026 (D40). Il lisait les photos par planches de 16 vignettes (gpt-5.4), puis en regardait un quart en
grand (gpt-5.1). Pour un dossier de particulier, l'image « en grand » était la vignette de 320 px : il n'a pas d'image moyenne.

Remplacé par « Lire le projet » (Étapes, onglet Lecture) : une photo, un appel, l'original réduit à 1 024 px par le serveur. Justesse,
temps et prix comparés dans `docs/moteur/LECTURE.md`.

Les modules purs (`editeur/lireLesPhotos.ts`, `editeur/lectureComplete.ts`) et les étapes de la route restent en place : une ancienne
lecture se relit, se corrige et se compose toujours. Ne restaurer ce bouton que pour rejouer l'ancien banc.
