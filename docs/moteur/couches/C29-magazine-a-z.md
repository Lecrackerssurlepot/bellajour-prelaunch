# C29 : magazine de A à Z (couvertures, titres vrais, budget de couleur, typo)

**Statut** : sur branche (`feat/magazine-a-z`, 03/12), PAS en prod. Quatre réglages de `ReglagesV2`, **allumé dans l'éditeur le 04/12/2026, oui de Mathias** (`REGLAGES_EDITEUR` = `REGLAGES_MOTEUR_REFAIT`, branche `feat/refonte-moteur`, pas encore en prod) : `couvertures` (CG-42 à CG-48), `titresVrais` (CG-49 à CG-52), `budgetCouleur` (CG-53 à CG-57, avec
`niveauGraphique`), `typoProfil` (CG-58, CG-59). Tous les seuils sont dans `REGLAGES_MAGAZINE_AZ` (`compositeur/reglagesCompositeur.ts`) :
réglages de départ, à faire valider par Mathias. Clé absente = sortie identique à l'octet (harnais).

## Le constat (03/12, premier magazine composé seul de bout en bout)
Couvertures faibles (le pays en mot-titre, petit, pas de personnes), noms bruts de points d'intérêt imprimés tels quels (un nom lu sur un
azulejo qui ne montre pas le lieu), titres de chapitre d'ambiance inventés (M-39), une seule paire de polices pour tous les profils, et
des fonds posés sans budget ni rythme. Référence visuelle : les trois couvertures faites à la main par Mathias le 02/12.

## Ce que la couche fait
- **Couvertures** (`compositeur/couvertures.ts`, gabarits d'aperçu `CV-12` à `CV-16` dans `couverture.ts`, HORS de `GABARITS_COUVERTURE`) :
  mot-titre tiré du titre du client, l'année à part dans la police du texte (CG-42) ; trois humeurs (personnes avec grille de quatre au
  dos, paysage en lumière avec un coucher en tirage, une personne au dos et un coucher devant), une photo de personnes peut venir de la
  réserve (CG-43) ; côté à fond perdu qui alterne (CG-44) ; titre dans la bande calme, jamais sur une personne, contraste mesuré sinon
  blanc (CG-45) ; couleur du titre et filet tirés de la photo, id teinté `CV-12~rrggbb` (`gabaritAvecFilet`, la couleur posée sur
  `couleurBord`, lue par le PDF et l'IDML) (CG-46) ; aucune photo de couverture ni sœur du même motif le même jour dans le corps (CG-47) ;
  une phrase par décision (CG-48).
- **Titres vrais** (`compositeur/titres.ts`, `trame.ts`) : un titre est un lieu que la double montre, le nom lu passe avant la ville
  (CG-49) ; un nom qui annonce un élément que la photo ne montre pas est refusé, les particules en bas de casse (CG-50) ; jamais un
  titre d'ambiance (CG-51) ; le nom coupé par le pli sur une double pleine au ciel calme (CG-52, gabarit `SG-12` hors proposition,
  `signatureHorsProposition`).
- **Budget de couleur** (`compositeur/budgetCouleur.ts`) : part de blanc par niveau (CG-53) ; couleur seulement au sommet, aux
  ouvertures, aux respirations (CG-54) ; rythme après une double forte, jamais deux fonds de suite (CG-55) ; fond = le clair du meilleur
  des 157 accords pour les photos de la double, bonus bleu et beige, un clair invisible sur le papier écarté (CG-56) ; une page
  presque vide garde TOUJOURS un fond, hors rythme et hors budget, et le fond posé par la pose est gardé (CG-57 : M-07 prime sur le
  « en dernier » du coloriste). Codes F-OUV, F-SOM, F-RESP, F-VIDE, B-DEFAUT, B-FORTE, B-VOISIN, B-BUDGET, B-PLEINE, B-DENSE, une phrase
  chacun. Les doubles style et motifs restent hors du compositeur.
- **Typo** (`compositeur/typo.ts`) : paire par profil et niveau parmi les 18 paires fermées (CG-58, table de l'atelier à valider) ;
  aucun texte écrit sous 9 pt (CG-59).

## v3 du 03/12 au soir (CG-60 à CG-70), le jugement de Mathias sur la v2
Trois réglages de plus, **allumé dans l'éditeur le 04/12/2026, oui de Mathias** (`REGLAGES_EDITEUR` = `REGLAGES_MOTEUR_REFAIT`, branche `feat/refonte-moteur`, pas encore en prod), seuils dans `REGLAGES_MAGAZINE_AZ`
(réglages de départ, à faire valider par Mathias). Chaque clé absente rend la v2 à l'octet (harnais, et rejeu Madère v2 identique).
- **`couverturesV3`** (`couvertures.ts`, `couverture.ts`) : gabarits CV-17 à CV-21 (titre centré sur la 1re, mesuré sur ses couvertures :
  48 % de la largeur, écart assumé avec la règle des 60 % du catalogue), mot-titre en Gravitas One (ajoutée au catalogue, OFL ; la plus
  proche à la planche `v3/TYPOS-TITRE.jpg`), année en Lora au corps / 2,7 (CG-60, CG-61) ; encre profonde L* 24, C* ≤ 26, teinte gardée
  (CG-62) ; lumière des photos : le paysage éclairé en pleine page, le contre-jour encadré (CG-63). Le PDF de couverture passe un texte à
  police par `objetTexteForme` (sans police ni forme : le chemin d'avant).
- **`rythme`** (`rythme.ts`, `trame.ts`, `pose.ts`) : variété (CG-64, à la trame par recette et à la pose par famille de types de pages dans
  une fenêtre de 4), deux photos banales coûtent (CG-65), le pic du chapitre seul et la double d'avant calme (CG-66).
- **`gestesForts`** (`gestes.ts`, signatures SG-12 et SG-13 hors proposition) : un geste par chapitre à l'ouverture, jamais le même deux
  ouvertures de suite (CG-67) ; la photo qui traverse la double avec le nom coupé par le pli, prise au besoin dans la première moitié du
  chapitre (CG-68, c'est ce qui fait enfin jouer CG-52) ; sinon deux pleines et un tirage (CG-69, SG-13) ; texte derrière le sujet non
  calculé hors navigateur : dit « à détourer dans l'éditeur » (CG-70).

## Rejeu
`scripts/magazine-a-z.ts` sur Madère (lectures déjà payées, aucun appel d'IA) : sortie dans
`design-explorations/magazine-a-z-2026-12-03/v2/` (hors git), avec `COUVERTURES.jpg` (machine au-dessus, Mathias en dessous).

## Ce qui ne joue pas encore, ou mal
- CG-52 ne s'est pas déclenché sur Madère en v2 (aucune double pleine d'une seule photo) ; en v3, CG-68 le fait jouer (São Vicente, Porto Moniz).
- v3 : SG-12 pose les deux mots chacun au corps qui remplit son cadre (un mot court sort plus grand) ; SG-13 peut poser le nom sur un
  sujet que la lecture ne voit pas (la statue de Monte) ; plus de variété fait des doubles d'une photo face à une page unie (5 pages
  presque vides, 2 en v2) ; les gabarits de bibliothèque de niveau 3 ne sont pas posés aux temps forts.
- Les visages ne sont pas mesurés sur le banc de Madère : CG-45 s'appuie sur le nombre de personnes lu et la zone importante.
- Deux chapitres dans la même ville portent le même titre (vrai, mais répété) ; le retirer laissait une page d'ouverture vide.

## Tests
`scripts/verif-mep-magazine-az.ts` (32 vérifications, plus 33 pour la v3), branché dans `verif-atelier.ts`.

## Historique
- 03/12 : création.
- 03/12 soir : v3 (CG-60 à CG-70), sortie `design-explorations/magazine-a-z-2026-12-03/v3/`.
- 04/12/2026 : tout (A à Z, v3, refonte lots A à D, `gout`, accords `ACCORDS_TOUS`, `niveauGraphique` 2, `dossierClient`, `geometrie`) allumé dans l'éditeur, oui de Mathias ; la définition vit dans `compositeur/types.ts` (`REGLAGES_MOTEUR_A_Z`, `REGLAGES_MOTEUR_REFAIT`, `REGLAGES_BANC_MOTEUR`, `ACCORDS_TOUS`, `GOUT_MOTEUR`), les bancs l'importent ; l'éditeur d'avant reste `REGLAGES_EDITEUR_AVANT` (témoin du harnais). Correctifs CG-116 (dernière page verticale plutôt qu'un bandeau à bandes vides), CG-117 (un texte se juge sous ses lettres, pas sous son cadre), CG-118 (couverture active sans bras au premier plan, lecture v7), CG-119 (une double pleine n'accueille pas une photo cédée), CG-120 (couverture retirée à la pose : recomposée une fois sans elle). Sans lecture v7 (cas de la prod), `notesJustes`, `coupesSures` et `titresJustes` jouent leurs replis (visages, chaleur, netteté du sujet de l'éditeur, mots du motif). Bancs `madere-editeur/`, `martinique-editeur/` (`magazine-a-z.ts --editeur`).
- 06/12/2026 : le lieu par le GPS ET la vue (CG-140 à CG-143, réglage `lieuGpsEtVue`, ALLUMÉ AU BANC SEULEMENT : `REGLAGES_LIEU_GPS_VUE`,
  `magazine-a-z.ts --lieu-gps-vue [--lieux-lus <fichier>]`). Un nom de lieu ne sert aux titres, légendes et noms au pli que si deux preuves
  s'accordent : avec GPS, un lieu connu proche (Geoapify, `lieuxProchesDepuisLieux`) ET la vue (lieu vu parmi les candidats, type
  d'endroit compatible, ou texte lu « ici ») ; sans GPS, une vue sans ambiguïté ; un mot lu seul jamais (`titres.ts` : `lieuAvecGps`,
  `lieuSansGps`, `texteQuiNommeIci`). La consigne C3L (`consigneRegardLieu`, `lireReponseRegardLieu`, champ `lieu_vu`) donne les candidats
  à l'IA ; elle n'est PAS branchée à la route. Rejeu Madère dans `design-explorations/lieu-gps-vue-2026-12-06/` (hors git).
