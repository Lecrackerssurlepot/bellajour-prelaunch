# Les modèles servis par l'éditeur de mise en page

Fichiers officiels de MediaPipe (Google), téléchargés tels quels depuis `storage.googleapis.com/mediapipe-models/`, servis depuis notre
origine et exécutés DANS LE NAVIGATEUR de l'atelier (wasm de `public/mediapipe/1.2.2/`) : aucune photo n'est envoyée nulle part.
Ils segmentent ou détectent ; aucun n'identifie une personne (D29). Le harnais (`scripts/verif-mep-detourage.ts`) relit la taille et
l'empreinte de `magic_touch.tflite` : un fichier remplacé doit changer cette fiche ET le harnais.

## magic_touch.tflite : le détourage (01/12/2026)

- Source exacte : https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite
- Téléchargé le 01/12/2026, non modifié.
- Taille : 6 227 884 octets.
- SHA-256 : `e24338a717c1b7ad8d159666677ef400babb7f33b8ad60c4d96db4ecf694cd25`
- MD5 : `3b1295f91561c13956cb422f714e2d07` (égal à l'ETag rendu par le stockage Google au téléchargement).
- Licence : Apache License 2.0, d'après la fiche officielle du modèle (« Model Card MagicTouch », 13/03/2023, V. Bazarevsky, B. Hahn,
  Google), https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MagicTouch.pdf
- Usage : `InteractiveSegmenterLegacy` de `@mediapipe/tasks-vision` 1.2.2 (Apache 2.0), dans `src/app/admin/atelier/mise-en-page/[id]/detourageClient.ts`.
  On montre un point, le modèle rend la confiance de l'objet qui s'y trouve (image ramenée à 512 × 512 par le modèle).
- Hors du champ prévu par la fiche du modèle, et donc à ne pas promettre : les personnes petites ou lointaines, la segmentation de
  personnes sans leur consentement, toute reconnaissance d'identité.

## blaze_face_short_range.tflite : les visages (lot 2, 09/11/2026)

- Taille : 229 746 octets. SHA-256 : `b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f`
- Utilisé par `[id]/mesuresClient.ts`. Détection seulement : on compte les visages, on ne les reconnaît jamais.
- À COMPLÉTER : son adresse exacte de téléchargement et sa fiche de licence n'ont pas été notées à l'arrivée du fichier (lot 2) ; cette
  entrée, écrite le 01/12/2026, ne relève que la taille et l'empreinte du fichier présent.
