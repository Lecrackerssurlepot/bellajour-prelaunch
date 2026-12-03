# C29 : magazine de A à Z (couvertures, titres vrais, budget de couleur, typo)

**Statut** : sur branche (`feat/magazine-a-z`, 03/12), PAS en prod. Quatre réglages de `ReglagesV2`, ALLUMÉS NULLE PART (seul
`scripts/magazine-a-z.ts` les joue) : `couvertures` (CG-42 à CG-48), `titresVrais` (CG-49 à CG-52), `budgetCouleur` (CG-53 à CG-57, avec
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

## Rejeu
`scripts/magazine-a-z.ts` sur Madère (lectures déjà payées, aucun appel d'IA) : sortie dans
`design-explorations/magazine-a-z-2026-12-03/v2/` (hors git), avec `COUVERTURES.jpg` (machine au-dessus, Mathias en dessous).

## Ce qui ne joue pas encore, ou mal
- CG-52 ne s'est pas déclenché sur Madère (aucune double pleine d'une seule photo) : prouvé au harnais seulement.
- Les visages ne sont pas mesurés sur le banc de Madère : CG-45 s'appuie sur le nombre de personnes lu et la zone importante.
- Deux chapitres dans la même ville portent le même titre (vrai, mais répété) ; le retirer laissait une page d'ouverture vide.

## Tests
`scripts/verif-mep-magazine-az.ts` (32 vérifications), branché dans `verif-atelier.ts`.

## Historique
- 03/12 : création.
