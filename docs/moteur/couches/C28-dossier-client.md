# C28 : ce que le client a dit (le dossier de /composer dans la fiche)

**Statut** : sur branche (`feat/magazine-a-z`, 03/12), PAS en prod. Réglage `dossierClient` de `ReglagesV2`, **allumé dans l'éditeur le 04/12/2026, oui de Mathias** (`REGLAGES_EDITEUR` = `REGLAGES_MOTEUR_REFAIT`, branche `feat/refonte-moteur`, pas encore en prod) : l'éditeur passe le vrai `Projet.dossier`
(`entreeDepuisEditeur`) ; sans dossier, la fiche reste celle d'avant. Seuil de départ à faire valider par Mathias (`COUPLE_PHOTOS_A_DEUX_MIN`).

## Le constat
Le questionnaire de /composer enregistre `occasion`, `histoire`, `titre` dans `numeros` ; l'éditeur les charge (`Projet.dossier`) et
les affiche dans l'Analyse, mais rien ne les copiait dans la `Fiche` du compositeur : N-54 (`themeDeLOccasion`) lisait du vide,
l'histoire n'était lue par aucune règle, il n'existait pas de couple venu du client.

## Ce que la couche fait (`compositeur/dossierClient.ts`, règles CG-37 à CG-41)
- **CG-37** : `ficheAvecDossier` remplit la fiche (ce que l'atelier a saisi prime) ; `entreeDepuisEditeur` ne l'appelle que sous le
  réglage, `Composer.tsx` passe `Projet.dossier`. L'occasion se lit case par case (`casesDeLOccasion`, « · ») ; la case qui dit le
  thème est citée.
- **CG-38** : le couple écrit (« en amoureux », « à deux », « lune de miel »…) fixe le profil, même contre le thème ; sans ces mots,
  `coupleDevine` (jamais plus de deux personnes, deux sur trois photos au moins). L'atelier prime sur les deux.
- **CG-39** : deux personnes attendues, les passants (DA-11) appliqués.
- **CG-40** : la dernière page les montre à deux ; un selfie à deux vaut une photo de personnes.
- **CG-41** : randonnée, baignade, balade : les photos qui les MONTRENT (motif, sujet, lieu lu) sortent en dernier quand la place manque.
Chaque décision a sa phrase (« couple : vous avez écrit « en amoureux » »).

## Tests
`scripts/verif-mep-dossier-client.ts` (23 vérifications), dont le réglage absent = sortie identique à l'octet.

## Historique
- 03/12 : création.
