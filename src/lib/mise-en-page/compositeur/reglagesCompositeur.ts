/**
 * Les SEUILS du compositeur (C20, 18/11/2026), au patron des réglages de l'éditeur (`editeur/reglages.ts`) : chaque seuil a une
 * valeur, la règle qui le porte, sa date et sa raison. Ce sont les réglages de départ du banc (decider.py et poser/pose.ts, passe 10
 * du 18/11), recopiés à l'identique : un seuil ne change pas sans un rejeu au banc (`scripts/compositeur-rejeu.ts`) et un oui de Mathias.
 * Le raccord au registre des règles (`regles/`) se fera par les identifiants cités ici. Module pur.
 */

export type ReglageCompo = { valeur: number; regle: string; depuis: string; raison: string };
type Table = Record<string, ReglageCompo>;
const r = (valeur: number, regle: string, raison: string, depuis = "2026-11-18"): ReglageCompo => ({ valeur, regle, depuis, raison });
const valeurs = <T extends Table>(t: T): { readonly [K in keyof T]: number } =>
  Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.valeur])) as { readonly [K in keyof T]: number };

/* ─────────────────────────── la sélection et la trame (decider.py) ─────────────────────────── */

export const REGLES_COMPO = {
  DENSITE_TAILLE: r(2.9, "D-TAI-01", "taille imposée : 2,9 photos par double (au lieu de 3,05) pour que les ouvertures et l'itinéraire tiennent (passe 7)"),
  MSG_PX_MAX: r(2000, "S-022", "une image reçue par messagerie (sans date, 2 000 px au plus) reste petite"),
  PANO_MIN: r(0.78, "S-109", "une 21:9 seule sur la double : forte (note ≥ 0,78) et en pleine définition"),
  PLEINE_MIN_DPI: r(200, "S-004", "une pleine page tient à 200 dpi"),
  DOUBLE_MIN_DPI: r(150, "S-105", "seuil provisoire de la campagne : 150 dpi en double"),
  BANDE_MIN_DPI: r(150, "S-098", "une 21:9 dans une bande de 173 mm de haut : 150 dpi"),
  DERNIER_TIERS: r(0.66, "S-055", "la dernière page vient du dernier tiers"),
  C_GG: r(0.7, "S-087", "deux grandes de suite"),
  C_DD: r(0.9, "S-087", "deux denses de suite"),
  C_MM: r(0.15, "S-087", "deux moyennes de suite"),
  C_COUPE_MOMENT: r(0.35, "S-069", "une double qui coupe un moment"),
  PLANCHER: r(0.45, "M-09", "sous cette note, une photo est FAIBLE et va en réserve"),
  DENSITE_TOUT: r(3.0, "M-09", "« tout garder » : la densité du milieu de la fourchette P1 ; ce sont les pages qui s'adaptent"),
  MEME_SCENE_S: r(300, "DA-6", "deux photos à moins de 5 min, même chapitre, sujet, format et plan : la même scène, la plus faible en réserve"),
  TROP_PETITE_PX: r(1500, "S-017", "sous 200 dpi même en quart de page ET sous 1 500 px de grand côté : trop petite"),
  OUVERTURE_MIN: r(0.55, "DA-1", "l'ouverture d'un chapitre : une verticale en pleine définition, note ≥ 0,55"),
  SOMMET_DEBUT: r(0.55, "DA-9", "le sommet est cherché entre 55 et 85 % du livre"),
  SOMMET_FIN: r(0.85, "DA-9", "le sommet est cherché entre 55 et 85 % du livre"),
  SOMMET_VISE: r(0.65, "S-053", "le sommet vers 65 % du livre"),
  ECART_REPARTITION: r(0.4, "D-TRA-04", "coût d'un chapitre qui s'écarte de sa part de doubles"),
  LOT_TRIE_RAFALES: r(0.08, "M-09", "lot déjà trié : moins de 8 % de rafales, doublons ou mêmes scènes"),
  LOT_TRIE_NOTE: r(0.6, "M-09", "lot déjà trié : note médiane d'au moins 0,6"),
  LEGENDE_MINUTES: r(45, "N-02", "un lieu lu légende une autre photo de la même double prise à ± 45 min"),
  /* généralisations du 18/11 (M-01), sans effet sur le projet de test : elles ne jouent que là où le banc n'avait pas de donnée */
  CHAPITRES_MIN: r(1, "N-32", "sans voyage lu : au moins un chapitre"),
  CHAPITRES_MAX: r(8, "N-32", "sans voyage lu : au plus 8 chapitres (consigne de la couche 7 : 4 à 8)"),
  JOURS_PAR_CHAPITRE: r(3, "N-32", "sans voyage lu : un chapitre pour trois jours photographiés, coupé aux plus grands silences"),
  PAGES_MAX: r(120, "D-TAI-01", "borne de la taille « tout garder »"),
  /* 18/11 soir (M-14, retour de Mathias sur un vrai dossier : « C'est un échec ! ») : jamais d'impasse. Ces seuils ne jouent QUE quand
     les règles du banc ne trouvent rien : le projet de test ne les rencontre jamais (le rejeu le prouve). */
  PAGES_MIN: r(4, "M-14", "le plus petit magazine : la page 1, une double, la dernière page"),
  PHOTOS_MIN: r(3, "M-14", "moins de 3 photos utilisables (page 1, une double, dernière page) : il n'y a pas de quoi composer, la feuille dit pourquoi"),
  DOUBLES_CHAPITRE_MAX: r(12, "D-TRA-04", "le banc découpe un chapitre en 12 doubles au plus"),
  DOUBLES_CHAPITRE_MAX_REPLI: r(30, "M-14", "en repli seulement (aucune taille ne se compose avec les recettes du banc) : un grand chapitre peut prendre jusqu'à 30 doubles, sinon un lot de 160 photos en 4 chapitres n'a AUCUNE taille possible"),
  /* E (recette du 18/11) : un bout de panneau (« View ») ne devient jamais un nom de chapitre */
  LIEU_MOTS_PORTEURS: r(2, "M-05", "un nom de lieu lu vaut un titre de chapitre s'il porte au moins deux mots porteurs (3 lettres, pas un mot de panneau générique)"),
  LIEU_LECTURES_MIN: r(2, "M-05", "un nom d'un seul mot porteur doit avoir été lu sur au moins deux photos du chapitre"),
  INTERET_SANS_IA: r(0.6, "N-33", "sans lecture IA, une photo part d'un intérêt neutre au-dessus du plancher : seules les faibles mesurées (floues, doublons, trop petites) vont en réserve (M-09)"),
} as const satisfies Table;
export const REGLAGES_COMPO = valeurs(REGLES_COMPO);

/** POIDS (decider.py) : le poids d'une photo dans sa double, par rôle. */
export const POIDS_ROLE: Readonly<Record<string, number>> = { pleine: 1.0, double: 1.0, heros: 1.0, vue_ensemble: 0.6, satellite: 0.4, detail: 0.3 };

/* ─────────────────────────── la pose (poser/pose.ts, REGLES-POSE.md) ─────────────────────────── */

export const REGLES_POSE = {
  W_POIDS: r(1.0, "P-04", "poids de l'écart entre la surface relative du cadre et le poids voulu (au carré)"),
  PEN_HEROS: r(2.0, "P-03", "le héros hors du plus grand cadre (à 5 % près)"),
  PEN_PLEINE: r(1.5, "P-06", "une pleine qui partage sa page ou ne couvre pas 90 % de sa page"),
  PEN_DOUBLE: r(4.0, "P-05", "une double dont le cadre ne traverse pas le pli"),
  PEN_PLI_NON_DEMANDE: r(2.0, "P-05", "une photo qui traverse le pli sans qu'on l'ait demandé"),
  W_ORDRE: r(0.08, "P-07", "l'ordre de lecture suit l'ordre de la trame"),
  PEN_PAGE_VIDE: r(8, "P2-03", "une page imprimée sur moins de 10 % coûte plus que tout autre défaut de pose"),
  PAGE_VIDE_PART: r(0.1, "P2-03", "part d'une page presque vide"),
  PAGE_MAIGRE_PART: r(0.4, "P4-02", "sous 40 % une page est maigre"),
  PEN_PAGE_MAIGRE: r(5, "P4-02", "coût maximal d'une page maigre"),
  TROU_PART: r(0.45, "P2-03", "une bande horizontale vide de plus de 45 % de la hauteur utile"),
  PEN_TROU: r(1.5, "P2-03", "coût d'un trou blanc horizontal"),
  PEN_MAIGRE_FACE_PLEINE: r(2, "P3-01", "page maigre en face d'une pleine"),
  FACE_MAIGRE_PART: r(0.35, "P3-01", "seuil de la page maigre en face d'une pleine"),
  MOT_LARGEUR_MIN: r(0.4, "P2-03", "un texte seul sur sa page fait au moins 40 % de la largeur"),
  PEN_MOT_PETIT: r(3, "P2-03", "un texte seul trop étroit"),
  MOT_GEANT_MOTS_MAX: r(6, "P2-03", "un texte de 6 mots au plus sur une page sans photo devient un mot géant"),
  MOT_GEANT_ENCRE_MIN: r(0.06, "P2-03", "un mot géant tient sa page à 6 % de surface d'encre"),
  PEN_DPI_150: r(100, "P2-04", "une photo posée sous 150 dpi coûte plus qu'un visage coupé"),
  PEN_DPI_200: r(0.3, "P2-04", "sous 200 dpi, un peu"),
  PERTE_MAX_LARGE: r(0.45, "S-098", "une 21:9 coupée de plus de 45 % est refusée"),
  PERSONNES_COTE_MIN: r(70, "M-08", "une photo de personnes : 70 mm au plus petit côté"),
  PERSONNES_AIRE_MIN: r(10000, "M-08", "une photo de personnes : 100 cm² au moins"),
  OCCUPATION_MIN: r(0.4, "M-07", "sous 40 % de page imprimée, une page sans texte reçoit un fond pris dans sa photo"),
  PEN_PAS_FOND_PERDU: r(3, "N-13", "une photo « fond perdu » posée dans une bande"),
  PEN_LARGE_COUPEE: r(60, "S-098", "coût dur d'une 21:9 trop coupée"),
  W_SERIE: r(2, "P2-06", "une série veut des cadres égaux et alignés"),
  PEN_ESCALIER: r(0.6, "P2-02", "deux cadres égaux sans bord commun"),
  LEGENDE_COLLEE_MM: r(12, "P2-05", "une légende liée est collée à sa photo"),
  LISIBLE_ECART_TITRE: r(0.15, "P3-02", "un titre se lit sur un fond d'écart-type sous 0,15"),
  LISIBLE_ECART_TEXTE: r(0.14, "P2-05", "un petit texte se lit sous 0,14"),
  LISIBLE_MILIEU: r(0.53, "P2-05", "sous cette luminance, papier ; au-dessus, encre"),
  LISIBLE_MARGE: r(0.12, "P2-05", "marge de lisibilité"),
  PEN_VISAGE_DUR: r(100, "P3-00", "un visage coupé est INTERDIT"),
  SECONDAIRE_TAILLE: r(0.5, "P3-00", "une personne secondaire : visage moins de la moitié du plus grand"),
  SECONDAIRE_BORD: r(0.15, "P3-00", "une personne secondaire : centre à moins de 15 % du bord"),
  FACE_PLEINE_MIN: r(0.45, "P3-01", "en face d'une pleine, l'autre page est imprimée à 45 % au moins"),
  PEN_FACE_PLEINE: r(3, "P3-01", "coût d'une page trop maigre en face d'une pleine"),
  W_CADRE_VIDE: r(2, "P3-01", "un cadre de texte du gabarit resté vide est du blanc qui coûte"),
  SILHOUETTE_LARGEUR: r(3, "P3-02", "la silhouette : la boîte du visage trois fois plus large"),
  SILHOUETTE_HAUTEUR: r(7, "P3-02", "la silhouette : sept fois plus haute vers le bas"),
  ZONE_SOUS_TITRE_MAX: r(0.1, "P3-02", "un titre sur une photo recouvre au plus 10 % de la zone importante"),
  COUV_BLANC_MAX: r(0.62, "P3-03", "titre de couverture blanc sur un fond de luminance 0,62 au plus"),
  COUV_ENCRE_MIN: r(0.5, "P3-03", "titre de couverture à l'encre sur 0,5 au moins"),
  COUV_ECART_MAX: r(0.18, "P3-03", "fond de titre de couverture : écart-type sous 0,18"),
  SERIE_PART_MIN: r(0.6, "P4-02", "une grille de série couvre 60 % de sa page"),
  SERIE_CENTRE_TOL: r(0.1, "P4-02", "une grille de série centrée en hauteur à 10 % près"),
  PEN_SERIE_PAGE: r(2, "P4-02", "coût d'une grille de série mal posée"),
  CORPS_MOT_GEANT: r(80, "P4-03", "un cadre de texte d'au moins 80 pt est un mot géant"),
  FORMES_PAGE: r(10, "P2-01", "les formes « deux pages » : les dix premiers gabarits de page de l'éditeur"),
  PEN_TEXTE_AJOUTE_VIDE: r(0.15, "P-09", "un cadre de texte ajouté dans une zone vide"),
  PEN_TEXTE_SUR_PHOTO: r(0.4, "P-12", "un texte posé sur une photo"),
  PEN_LEGENDE_SUR_SA_PHOTO: r(0.2, "P-10", "une légende posée sur sa photo"),
  AIRE_MIN_CM2: r(35, "P-04 bis", "HYPOTHÈSE : sous 35 cm² une photo est une vignette"),
  W_PETITE: r(1.0, "P-04 bis", "coût d'une vignette"),
  PEN_TEXTE_SANS_CADRE: r(2.5, "P-09", "un texte sans place"),
  ECART_LEGENDE_MAX: r(30, "P-10", "une légende liée est « près » de sa photo à 30 mm au plus"),
  MARGE_PLI_VISAGE: r(15, "P-15", "HYPOTHÈSE : bande interdite aux visages de chaque côté du pli"),
  MARGE_PLI_CORPS: r(15, "DA-3", "le corps entier hors de ± 15 mm du pli"),
  MAX_FOIS: r(6, "M-06", "M-06 prime sur DA-7 : une forme propre revient jusqu'à 6 fois par 48 pages"),
  TROU_H: r(0.12, "DA-5", "un trou blanc dans l'enveloppe des photos : 12 % de la hauteur"),
  TROU_L: r(0.25, "DA-5", "un trou blanc dans l'enveloppe des photos : 25 % de la largeur"),
  PEN_TROU_ENV: r(8, "DA-5", "coût d'un trou blanc dans l'enveloppe"),
  AIR_TETE: r(0.25, "P-14", "l'air au-dessus d'une tête"),
  AIR_COTE: r(0.1, "P-14", "l'air sur les côtés d'un visage"),
  PART_MAX: r(0.25, "N-11", "la page « trois bandes » jusqu'à 25 % des planches"),
  FENETRE: r(2, "N-11 bis", "seule la planche voisine est interdite"),
  PEN_REPETITION_FORCEE: r(1.0, "P-13 bis", "un gabarit repris malgré la répétition coûte un point"),
  PEN_SUR_APLAT: r(0.3, "P-17 bis", "une disposition retouchée posée sur un aplat"),
  APLAT_VISIBLE_MIN: r(0.2, "P-17 bis", "part de l'aplat qui doit rester visible"),
  TOP_K: r(16, "P-21", "les gabarits posés en entier au second tour"),
  W_VISAGE_COUPE: r(6, "P-14", "coût d'un visage coupé au recadrage"),
  W_VISAGE_HORS: r(3, "P-14", "coût d'un visage hors cadre"),
  W_VISAGE_PLI: r(6, "P-15", "coût d'un visage au pli"),
  W_VISAGE_TEXTE: r(6, "P-16", "coût d'un visage sous un texte ou une photo"),
  W_ZONE: r(1.0, "P-14", "coût de la zone importante perdue"),
  W_ZOOM: r(0.8, "P-14", "coût du zoom"),
  ZONE_SOUS_TEXTE_MAX: r(0.35, "P-12", "un texte sur une photo couvre au plus 35 % de la zone importante"),
  LUMA_TEXTE_CLAIR: r(0.6, "P-12", "luminance sous un texte au-dessus de laquelle il reste à l'encre"),
} as const satisfies Table;

/** Les valeurs seules, lues par la pose (même noms que `REGLAGES_POSE` du banc), plus les zooms essayés au recadrage (P-14). */
export const REGLAGES_POSE = { ...valeurs(REGLES_POSE), ZOOMS: [1, 1.1, 1.2, 1.35, 1.5] as readonly number[] } as const;

/* ─────────────────────────── la v2 (définition v2 du 18/11, décisions de Mathias D1 à D12) ─────────────────────────── */

/** Les seuils de la v2. Réglages de DÉPART (« RD » de la définition) sauf mention : chacun dit sa règle et sa raison ; un seuil ne change
 *  qu'avec un rejeu de la matrice (`scripts/compositeur-rejeu.ts --matrice`) et le oui de Mathias. */
export const REGLES_V2 = {
  /* les notes (V2-NOT-01, D5) */
  CRAN_BAS: r(0.25, "N-40", "cran « faible » : sous le premier quart DU LOT (l'IA note planche par planche, jamais un seuil absolu)"),
  CRAN_MILIEU: r(0.5, "N-40", "cran « correcte » : sous la médiane du lot"),
  CRAN_HAUT: r(0.75, "N-40", "cran « forte » : au-dessus du dernier quart du lot"),
  NET_REFERENCE: r(1.5, "N-40", "netteté du sujet : 1,5 fois la médiane du lot vaut la note technique pleine"),
  DPI_REFERENCE: r(300, "N-40", "300 ppp en pleine page : la part « définition » de la note technique est pleine"),
  /* l'écartement (V2-ECA-01, D2) */
  INIMPRIMABLE_DPI: r(100, "N-41", "inimprimable : sous 100 ppp même en vignette de 40 mm (RD, à valider)"),
  VIGNETTE_MM: r(40, "N-41", "la plus petite vignette posée : 40 mm de côté"),
  /* la réserve, les séries (V2-RAF-01, D4) */
  QUASI_IDENTIQUE_BITS: r(8, "N-42", "presque identiques : 8 bits d'empreinte sur 64 ou moins (la mesure de doublon de l'éditeur)"),
  SIMILAIRE_BITS: r(12, "N-42", "similaires : 12 bits ou moins ; au-delà, deux photos ne se ressemblent PAS, même prises à la même minute"),
  SERIE_S: r(120, "N-42", "une série : des photos prises à 2 minutes au plus l'une de l'autre"),
  ACTION_S: r(10, "N-42", "une série d'action : quelques secondes"),
  ACTION_GARDE: r(3, "N-42", "une action garde trois photos (début, sommet, fin)"),
  PHOTOMATON_GARDE: r(6, "N-42", "un photomaton garde six poses au plus"),
  /* sans date (V2-CHR-04, D3) */
  RESSEMBLANCE_GALERIE: r(40, "N-43", "deux numéros de galerie à 40 au plus : la photo sans date est arrivée avec sa voisine"),
  /* la densité (ajout de Mathias du 18/11 : les règles du nombre de photos par page) */
  PHOTOS_MAX_DOUBLE: r(9, "N-44", "D8 : 9 photos au plus sur une double"),
  PHOTOS_MAX_SERIE: r(12, "N-44", "D8 : 12 en série voulue (planche-contact, photomaton, journée en vrac)"),
  PERSONNES_MAX_DOUBLE: r(6, "N-45", "M-08 : avec des personnes, 6 photos au plus sur une double (chacune garde 70 mm et 100 cm²)"),
  DENSE_MIN: r(6, "N-47", "une double « dense » : 6 photos et plus"),
  CHARGEE_MIN: r(3, "N-47", "une double « chargée » : 3 photos et plus"),
  DENSES_DE_SUITE: r(2, "N-47", "jamais plus de deux doubles denses d'affilée (Notion Mai)"),
  CHARGEES_DE_SUITE: r(4, "N-47", "après quatre doubles chargées, une respiration à 1 ou 2 photos (S-051, Notion Mai)"),
  PEN_SANS_RESPIRATION: r(1.2, "N-47", "une cinquième double chargée de suite coûte (la respiration est voulue, pas forcée : forcée, elle posait des photos seules trop petites)"),
  PEN_PAGE_MAIGRE_V21: r(8, "M-07", "v2.1 : une ou deux photos dont aucune ne tient une page : la double serait presque vide ; elle coûte plus que tout sauf l'impossible"),
  PEN_SEULE_PETITE: r(2, "N-49", "une photo seule sur sa page sans la définition d'une pleine page : la page reste presque vide"),
  PART_TOP_IMAGE: r(0.1, "N-49", "V2-NOT-05 : la photo la plus forte du dixième du lot (note image) ne sort jamais pour la taille"),
  W_CIBLE: r(0.35, "N-48", "coût d'une double qui s'écarte du nombre voulu par la table (au carré, rapporté au nombre voulu)"),
  PEN_BELLE_NOYEE: r(3, "N-49", "une belle photo noyée dans une double de 3 photos et plus coûte plus qu'une coupure de moment"),
  PEN_SANS_RECIT: r(1.5, "N-47", "un chapitre sans aucune double de 3 photos et plus (la page récit)"),
  PEN_DETAIL_SEUL: r(4, "N-50", "un détail posé seul, ou une double faite de détails seuls (Notion Av #08)"),
  PEN_COUPE_PAIRE: r(1.2, "N-50", "une paire coupée entre deux doubles (pancarte + sujet, portrait + ambiance, large + détail)"),
  PEN_NI_ECHO_NI_CONTRASTE: r(0.25, "N-51", "les deux pages ne se répondent ni par la couleur ni par le contraste (Notion R-55)"),
  ECHO_DELTA_E: r(22, "N-51", "écho de couleur : écart Lab des couleurs dominantes de 22 au plus"),
  CONTRASTE_DELTA_E: r(48, "N-51", "contraste : écart Lab de 48 et plus, ou plans opposés"),
  PAIRE_MINUTES: r(60, "N-50", "une paire se forme à une heure au plus d'écart, dans la même journée"),
  SENS_SCENE_MINUTES: r(30, "N-49b", "M-32 : une belle photo entre dans une double dense quand la plupart des autres sont de la même scène, prises à 30 minutes d'elle au plus (réglage de départ)"),
  ENTORSE_PLACES: r(4, "N-52", "D7 : petite entorse : une photo bouge de 4 places au plus (une double), dans la même journée"),
  ENTORSES_STRICT: r(1, "N-52", "D7 : grandes entorses titrées, réglage strict"),
  ENTORSES_NORMAL: r(2, "N-52", "D7 : grandes entorses titrées, réglage normal"),
  ENTORSES_GENEREUX: r(3, "N-52", "D7 : grandes entorses titrées, réglage généreux"),
  ENTORSE_PHOTOS_MIN: r(4, "N-52", "une grande entorse rassemble au moins 4 photos assez différentes"),
  BELLE_DPI_PLEINE: r(200, "N-49", "D6 : une belle photo va en pleine page à 200 ppp"),
  BELLE_DPI_DOUBLE: r(150, "N-49", "D6 : 150 ppp acceptés en double pour un paysage sans visage (provisoire, Cloudprinter inconnu)"),
  JOUR_FORT_PART: r(0.2, "N-53", "un jour fort : dans les 20 % des jours les plus photographiés (S-068)"),
  /* 18/11 au soir (recette réelle de l'Analyse : 44 pages pour 50 photos, 128 pages pour 157) : la machine propose la taille qui TIENT la
     densité visée du profil, dans les tailles que le produit sait vendre */
  VENDABLE_MIN: r(24, "N-62", "le plus petit magazine vendu : la grille des prix (src/lib/atelier/grille.ts, PAGES_MIN), relue au harnais"),
  VENDABLE_MAX: r(60, "N-62", "le plus grand magazine vendu au public : la grille des prix (PAGES_MAX_PUBLIC), relue au harnais"),
  PEN_LIBRE_LARGE_MELEE: r(4, "N-59", "v2.1 : trois photos au plus en gabarit libre, dont une très large qui ne se recadre pas, laissent les pages presque vides (M-07 dure) : la recette coûte comme une page rigide"),
  CHAPITRE_PHOTOS_MIN: r(4, "N-61", "un chapitre de moins de 4 photos gardées ne coûte pas une ouverture : il se fond dans son voisin (réglage de départ)"),
  /* 01/12 : la revue du directeur artistique (DA-11 à DA-18), réglages de DÉPART, lus seulement quand leur réglage nommé est actif */
  /* 03/12 (CG-38) : ce que le client a dit, lu seulement sous le réglage `dossierClient` */
  COUPLE_PHOTOS_A_DEUX_MIN: r(3, "CG-38", "réglage de départ, à faire valider par Mathias : la machine devine un couple quand aucune photo ne montre plus de deux personnes et qu'au moins 3 en montrent deux (le seuil de M-04 : un groupe compté trois fois)", "2026-12-03"),
  GROUPE_COUPLE: r(2, "DA-11", "H-01 : le groupe d'un profil « couple » est de deux personnes, quel que soit le compte des passants", "2026-12-01"),
  PLANCHER_PAGE_SEULE: r(0.35, "DA-12", "H-02 : sous cette note (S-001), une photo ne prend jamais une page à elle, même seule trace de son moment (réglage de départ du DA)", "2026-12-01"),
  PEN_VIGNETTE_DURE: r(100, "DA-13", "H-17 : une photo sous 35 cm² coûte comme une forme dure (la même pénalité qu'un visage coupé)", "2026-12-01"),
  PEN_BANDE_VIDE: r(100, "DA-14", "H-04 : un cadre de texte hors photo laissé vide coûte comme une forme dure", "2026-12-01"),
  DERNIERE_FORTE: r(0.8, "DA-17", "H-11 : la dernière page prend la photo la plus tardive du dernier jour dont la note atteint 0,8", "2026-12-01"),
  PEN_PAIRE_PLI: r(1.2, "DA-18", "H-09 : une paire à la minute séparée par le pli (une page chacune) coûte autant qu'une paire coupée entre deux doubles (PEN_COUPE_PAIRE)", "2026-12-01"),
  PAIRE_SECONDES: r(60, "DA-18", "H-07, H-09 : deux photos prises à une minute au plus l'une de l'autre forment une paire (si elles ne sont pas presque identiques)", "2026-12-01"),
  /* 01/12 au soir : les retours de Mathias sur le rejeu d'un vrai voyage (DA-19 à DA-21), lus seulement quand leur réglage est actif */
  OUVERTURE_DEBUT_PART: r(1 / 3, "DA-20", "les premiers moments d'un chapitre d'UN seul jour : son premier tiers, dans l'ordre du temps (consigne du 01/12 ; à confirmer au rejeu)", "2026-12-01"),
} as const satisfies Table;
export const REGLAGES_V2 = valeurs(REGLES_V2);
/**
 * 02/12 soir : LA PLACE DES PHOTOS (CG-29 à CG-32), retours de Mathias sur le banc A/B (paires 4, 10, 13, 14, 23, 24, 29, 30). Lus
 * seulement sous le réglage `ReglagesV2.place` (allumé dans `REGLAGES_EDITEUR`, éteint ailleurs). TOUS à faire valider par Mathias :
 * ce sont des réglages de départ, calés sur ce que mesurent les paires, jamais sur un projet.
 */
export const REGLES_PLACE = {
  EN_PIED_RAPPORT_MAX: r(0.8, "CG-29", "à faire valider par Mathias : une photo dont la largeur fait au plus 0,8 de la hauteur est VERTICALE ; avec une personne lue (ou un visage), elle veut un cadre vertical (une 3:4 en est, une carrée non)", "2026-12-02"),
  TRES_LARGES_PAR_PAGE: r(2, "CG-29", "à faire valider par Mathias : à partir de deux photos très larges (`FORMAT_TRES_LARGE`) sur la même page, une verticale à personnes n'y a plus de cadre vertical (banc : 433 formes de page essayées, aucune ne garde les trois sans vignette ni coupe)", "2026-12-02"),
  PEN_PAGE_EN_PIED: r(4, "CG-29", "à faire valider par Mathias : ce que coûte au découpage une recette qui met, en face d'une PLEINE page, une verticale à personnes sur une page avec deux très larges (sans pleine en face, les autres recettes posaient les très larges en vignettes : la règle ne joue pas) (plus qu'une pleine page manquée, `PEN_PLEIN_ECRAN` 3 : une personne coupée est éliminatoire, une pleine page manquée ne l'est pas)", "2026-12-02"),
  PART_MIN_CADRE: r(0.1, "CG-31", "à faire valider par Mathias : aucun cadre photo sous 10 % de la page (62 cm², environ 70 × 89 mm) ; paire 4 : le petit cadre (7,4 %) est « un tout petit peu » trop petit, ceux de la paire 14 (29 à 35 %) lui vont", "2026-12-02"),
  BANDE_VIDE_MIN: r(0.1, "CG-32", "à faire valider par Mathias : une bande sans photo ni texte d'au moins 10 % de la hauteur de page (30 mm), en haut ou en bas du bloc, est de la place perdue (paires 14, 23, 24, 29, 30)", "2026-12-02"),
  PAS_CROISSANCE_MM: r(1, "CG-32", "le pas (mm) auquel un cadre grandit dans une bande vide ; un cadre ne grandit que si sa photo n'y perd ni visage, ni personne, ni sujet, ni plus que sa borne de recadrage", "2026-12-02"),
  POIDS_PLACE: r(0.5, "CG-30", "à faire valider par Mathias : au choix de la forme, un paysage en vignette (CG-30) ou un cadre trop petit (CG-31) pèse ce demi-point ; il départage deux formes sans faute dure de plus, et seulement si aucune page ne s'imprime moins", "2026-12-02"),
} as const satisfies Table;
export const REGLAGES_PLACE = valeurs(REGLES_PLACE);
/**
 * 02/12 nuit : LA GÉOMÉTRIE (CG-33 à CG-36), règles du maquettiste du 02/12 (MQ-N01 à MQ-N06, `design-explorations/regles-2026-12-02/`).
 * Lus seulement sous le réglage `ReglagesV2.geometrie` (avec `place` et le recadrage v2.1), éteint partout (seul le banc le joue).
 * TOUS des réglages de départ, à faire valider par Mathias : lus sur les paires du banc, jamais sur un projet.
 */
export const REGLES_GEOMETRIE = {
  PERTE_SOUPLE: r(0.25, "CG-33", "réglage de départ, à faire valider par Mathias : une photo perd au plus 25 % de son rapport dans son cadre (1 − petit rapport / grand rapport) sans que rien ne bouge ; au-delà, le cadre du héros se cale (MQ-N01)", "2026-12-02"),
  PERTE_DURE: r(0.45, "CG-33", "réglage de départ, à faire valider par Mathias : au-delà de 45 % de rapport perdu, le cadre est trop étroit pour sa photo (signal, et `POIDS_PLACE` au choix de la forme) (MQ-N01)", "2026-12-02"),
  BANDEAU_RAPPORT: r(2.2, "CG-33", "réglage de départ, à faire valider par Mathias : une photo de rapport 2,2 ou plus dans un cadre de 2,2 ou plus est un bandeau voulu, sa perte ne compte pas (MQ-N01)", "2026-12-02"),
  POIDS_PERTE: r(1, "CG-33", "réglage de départ, à faire valider par Mathias : au score d'une forme, chaque point de rapport perdu au-delà de `PERTE_SOUPLE` coûte autant (un recadrage de 20 % de trop : 0,2, le prix d'un quart de zoom)", "2026-12-02"),
  MODULE_MIN_MM: r(25, "CG-33", "réglage de départ, à faire valider par Mathias : quand la gouttière du héros se déplace, un cadre voisin garde au moins un module de la grille (25 mm, `GRILLE.moduleL`) de côté (MQ-N02)", "2026-12-02"),
  GAIN_MIN: r(0.03, "CG-33", "réglage de départ, à faire valider par Mathias : la gouttière ne bouge que si la perte du héros baisse d'au moins 3 points (MQ-N02)", "2026-12-02"),
  ALIGNE_MM: r(0.6, "CG-34", "réglage de départ, à faire valider par Mathias : deux bords homologues à 0,6 mm l'un de l'autre sont alignés (MQ-N04)", "2026-12-02"),
  PRESQUE_MM: r(12, "CG-34", "réglage de départ, à faire valider par Mathias : de 0,6 à 12 mm, deux bords homologues sont « presque alignés », une faute de l'œil ; au-delà, un décalage franc (MQ-N04)", "2026-12-02"),
  BANDE_PIED_MIN: r(0.25, "CG-35", "réglage de départ, à faire valider par Mathias : une bande vide d'au moins 25 % de la hauteur utile (67 mm) que CG-32 n'a pas fermée a un rôle : une photo de la réserve, sinon le bloc se recentre (MQ-N03)", "2026-12-02"),
  RECENTRE_BAS_MM: r(5, "CG-35", "réglage de départ, à faire valider par Mathias : un bloc recentré garde 5 mm de plus en bas qu'en haut (MEP-016 : la marge du bas est la plus grande ; le maquettiste écrivait l'inverse, MEP-016 est retenu)", "2026-12-02"),
  REPRISE_RAPPORT_MIN: r(1.5, "CG-35", "réglage de départ, à faire valider par Mathias : une photo reprise de la réserve pour une bande de pied est couchée, de rapport 1,5 au moins (MQ-N03)", "2026-12-02"),
  REPRISE_RAPPORT_MAX: r(3, "CG-35", "réglage de départ, à faire valider par Mathias : et de rapport 3 au plus (MQ-N03)", "2026-12-02"),
  REPRISE_ESSAIS_MAX: r(3, "CG-35", "réglage de départ, à faire valider par Mathias : au plus trois photos reprises par magazine (chaque essai repose le magazine entier)", "2026-12-02"),
  VERTICALE_RAPPORT: r(1.6, "CG-36", "réglage de départ, à faire valider par Mathias : un cadre une fois et six dixièmes plus haut que large est une grande verticale (MQ-N06)", "2026-12-02"),
  RESIDUELLE_RAPPORT: r(1.8, "CG-36", "réglage de départ, à faire valider par Mathias : sous une grande verticale, un cadre couché de rapport 1,8 ou plus (MQ-N06)", "2026-12-02"),
  RESIDUELLE_PART: r(0.12, "CG-36", "réglage de départ, à faire valider par Mathias : et de moins de 12 % de la page est une bande résiduelle (paire 13 : 82 × 39 mm, 5 %) (MQ-N06)", "2026-12-02"),
} as const satisfies Table;
export const REGLAGES_GEOMETRIE = valeurs(REGLES_GEOMETRIE);

/**
 * 03/12 : « MAGAZINE DE A À Z » (CG-42 à CG-59), lus seulement sous leur réglage de `ReglagesV2` (`couvertures`, `titresVrais`,
 * `budgetCouleur`, `typoProfil`), allumés NULLE PART (seul `scripts/magazine-a-z.ts` les joue). TOUS des réglages de départ, à faire
 * valider par Mathias : lus sur l'aperçu qu'il a fait à la main et sur les fiches du coloriste et du typographe, jamais sur un projet.
 */
export const REGLES_MAGAZINE_AZ = {
  /* lot 1 : les couvertures */
  COUV_CONTRASTE_TITRE: r(3, "CG-45", "réglage de départ, à faire valider par Mathias : le mot-titre de couverture se lit à 3:1 au moins sur ce qu'il recouvre (le seuil des grands textes) ; sinon la teinte de la photo cède au blanc", "2026-12-03"),
  COUV_TITRE_L_SOMBRE: r(32, "CG-46", "réglage de départ, à faire valider par Mathias : la teinte de la photo, posée en titre sur un fond clair (papier ou ciel), est ramenée à cette clarté (L*) en gardant sa teinte et sa saturation", "2026-12-03"),
  COUV_TEINTE_C_MIN: r(12, "CG-46", "réglage de départ, à faire valider par Mathias : une couleur de la palette ne compte comme TEINTE qu'à partir de cette saturation (C*) ; en dessous, c'est un gris", "2026-12-03"),
  COUV_FILET_FIN_L: r(84, "CG-46", "réglage de départ, à faire valider par Mathias : le filet fin d'une grille de dos prend la teinte claire de la photo, ramenée à cette clarté (L*)", "2026-12-03"),
  COUV_CHALEUR_CALME_MAX: r(3.5, "CG-45", "réglage de départ, à faire valider par Mathias : une bande de la carte de chaleur (0 à 9) est calme sous cette moyenne ; le titre va dans la plus calme des deux (haut, pied), jamais là où la lecture compte une personne", "2026-12-03"),
  COUV_GRILLE_SOEURS_POIDS: r(0.08, "CG-47", "réglage de départ, à faire valider par Mathias : au choix des photos d'une grille de dos, chaque photo du même motif le même jour (qui sortirait du corps avec elle) coûte autant de note", "2026-12-03"),
  /* lot 3 : le budget de couleur */
  BLANC_NIVEAU_1: r(0.9, "CG-53", "réglage de départ du coloriste (CB-N01), à faire valider par Mathias : part de pages blanches visée au niveau graphique 1", "2026-12-03"),
  BLANC_NIVEAU_2: r(0.8, "CG-53", "réglage de départ du coloriste (CB-N01), à faire valider par Mathias : part de pages blanches visée au niveau graphique 2", "2026-12-03"),
  BLANC_NIVEAU_3: r(0.7, "CG-53", "réglage de départ du coloriste (CB-N01), à faire valider par Mathias : part de pages blanches visée au niveau graphique 3", "2026-12-03"),
  SIMPLES_APRES_FORTE: r(2, "CG-55", "réglage de départ du coloriste (CB-N03), à faire valider par Mathias : après une double forte, autant de doubles simples et blanches (une seule au niveau 3)", "2026-12-03"),
  RESPIRATION_PHOTOS_MAX: r(2, "CG-54", "réglage de départ, à faire valider par Mathias : une respiration porte au plus deux photos, et vient après une double chargée", "2026-12-03"),
  CHARGEE_PHOTOS_MIN: r(4, "CG-54", "réglage de départ, à faire valider par Mathias : une double est chargée à partir de quatre photos", "2026-12-03"),
  PAGE_VIDE_OCCUPEE_MAX: r(0.4, "CG-57", "réglage de départ du coloriste (CB-N06), à faire valider par Mathias : une page occupée à moins de 40 % est presque vide", "2026-12-03"),
  FOND_CLAIR_L_MAX: r(96, "CG-56", "réglage de départ, à faire valider par Mathias : un clair d'accord plus lumineux que cette clarté (L*) ne se distingue pas du papier ; il n'est pas pris pour fond (constat du 03/12 : un fond #ffffff rendait une page vide)", "2026-12-03"),
  BONUS_BLEU_BEIGE: r(0.15, "CG-56", "réglage de départ, à faire valider par Mathias (son goût dit : le bleu avec le beige) : un accord au clair beige et au profond bleu gagne autant de note au choix du fond", "2026-12-03"),
  /* v3 (03/12 soir), lot A : les couvertures d'après le jugement de Mathias sur la v2 (réglage `couverturesV3`) */
  COUV_RAPPORT_TITRE_ANNEE: r(2.7, "CG-61", "réglage de départ, MESURÉ sur deux couvertures de Mathias (plat-7c11c43a, plat-976e136d) : capitales du titre 60 px, chiffres de l'année 22 à 23 px, même police ; à faire valider par Mathias (sa troisième, titre blanc sur un ciel chargé, est à 1,2)", "2026-12-03"),
  COUV_ENCRE_L: r(24, "CG-62", "réglage de départ, MESURÉ (pipette) sur ses titres bruns : #5b2d20, L* 24,3 ; la teinte de la photo, posée en titre sur un fond clair, est ramenée à cette clarté (une encre profonde, chocolat), sa teinte gardée ; à faire valider par Mathias", "2026-12-03"),
  COUV_ENCRE_C_MAX: r(26, "CG-62", "réglage de départ, MESURÉ sur le même brun (C* 26,5) : la saturation de l'encre est plafonnée là (la v2 gardait celle de la photo, 44 à 48 : un brun orangé, un vert vif) ; à faire valider par Mathias", "2026-12-03"),
  COUV_ECLAIRE_BAS_MIN: r(0.38, "CG-63", "réglage de départ, lu sur Madère (luminance moyenne des 60 % du bas, 0 à 1 : la montagne au soleil 0,45, les deux couchers à contre-jour 0,31 et 0,32) : un paysage dont le bas est au moins aussi clair est ÉCLAIRÉ par sa lumière et prend la pleine page ; en dessous, un contre-jour, qui va en tirage encadré sur le papier ; à faire valider par Mathias", "2026-12-03"),
  /* v3, lot B : des doubles variées et rythmées (réglage `rythme`) */
  COUV_CONTRE_JOUR_ECART: r(0.02, "CG-63", "réglage de départ : une photo est à contre-jour quand le haut (30 %) est plus clair que le bas (60 %) d'au moins autant ; une photo uniformément sombre n'est pas un contre-jour ; à faire valider par Mathias", "2026-12-03"),
  FENETRE_VARIETE: r(4, "CG-64", "réglage de départ (demande de Mathias du 03/12 : « souvent la même chose ») : jamais la même famille de découpe deux fois dans une fenêtre de quatre doubles (l'ouverture, refrain voulu, n'y compte pas) ; à faire valider par Mathias", "2026-12-03"),
  VARIETE_COUT_MAX: r(3, "CG-64", "réglage de départ : une famille qui se répète cède à une autre forme pour les MÊMES photos si celle-ci ne coûte pas plus que cela de plus au découpage (sinon la répétition reste, et la trace le dit) ; à faire valider par Mathias", "2026-12-03"),
  PEN_DEUX_PHOTOS: r(2, "CG-65", "réglage de départ (DA-N04 : dense pour le banal, large pour l'exceptionnel) : une double de deux photos sans paire ni pic de chapitre coûte autant au découpage (la v2 en posait 13 sur 21 ; essayé sur Madère sans les gestes : 0,6 et 1,5 ne changent rien, 3 en laisse 9, 5 en laisse 8, 8 en laisse 5 mais refait des répétitions ; avec les gestes forts, 2, 3 et 5 donnent le même étalement, 2 garde le plus de types distincts et aucun blanc mort) ; à faire valider par Mathias", "2026-12-03"),
  BONUS_PIC_SEUL: r(2.5, "CG-66", "réglage de départ (DA-N03, DA-N04) : le pic d'un chapitre (sa photo la mieux notée qui tient une pleine page ou la double) posé SEUL sur sa double gagne autant au découpage, le prix de la photo seule du banc (2,5) : la photo héros, en grand, la page d'en face en respiration ; à faire valider par Mathias", "2026-12-03"),
  PEN_AVANT_PIC: r(1, "CG-66", "réglage de départ (DA-N03) : la double juste avant le pic d'un chapitre qui porte plus de deux photos coûte autant (elle doit être calme) ; à faire valider par Mathias", "2026-12-03"),
  /* v3, lot C : les gestes forts (réglage `gestesForts`) */
  GESTES_PAR_CHAPITRE: r(1, "CG-67", "réglage de départ (DA-N07 au niveau 3, demande de Mathias : « pas de prise de risque ») : au plus un geste fort par chapitre, aux temps forts seulement ; à faire valider par Mathias", "2026-12-03"),
  OUV_PLI_RAPPORT_MIN: r(1.3, "CG-68", "réglage de départ : une photo d'ouverture traverse la double (OUV-N01) quand elle est couchée (rapport 1,3 au moins : un 4:3 en paysage) et tient la double à 150 dpi ; à faire valider par Mathias", "2026-12-03"),
  OUV_PLI_DPI_MIN: r(150, "CG-68", "réglage de départ : la photo qui traverse la double doit la tenir à 150 dpi au moins (le seuil de la « belle » en double, `dpiDouble150`) ; à faire valider par Mathias", "2026-12-03"),
  INCRUSTATION_SUITE_MIN: r(2, "CG-69", "réglage de départ : une ouverture ne prend deux photos de plus à son chapitre que s'il lui en reste au moins autant pour ses doubles ; à faire valider par Mathias", "2026-12-03"),
  INCRUSTATION_CHALEUR_MAX: r(1.5, "CG-69", "réglage de départ (OUV-N02) : la petite photo encadrée de blanc ne chevauche que le haut d'une pleine page dont la bande du haut est calme (moyenne de la carte de chaleur au plus) ; à faire valider par Mathias", "2026-12-03"),
  /* refonte lot A (03/12 nuit) : un seul plan de couleur (réglage `couleurUnique`) */
  PROFOND_UNE_SUR: r(10, "CG-74", "réglage de départ du coloriste (CB-N08), confirmé par Mathias le 03/12 : un fond PROFOND de l'accord sur une double sur dix au plus ; la page vide (M-07) passe d'abord, une ouverture prend le clair", "2026-12-03"),
  FOND_CIEL_H_MIN: r(185, "CG-75", "réglage de départ : la plage de teinte (h, LCh) du ciel et de la mer, celle que `noterAccord` lit déjà comme un ciel (CIEL_RAPPEL) ; à faire valider par Mathias", "2026-12-03"),
  FOND_CIEL_H_MAX: r(295, "CG-75", "réglage de départ : borne haute de la même plage du ciel et de la mer ; à faire valider par Mathias", "2026-12-03"),
  FOND_CIEL_C_MIN: r(8, "CG-75", "réglage de départ : une couleur de photo ne compte comme ciel ou mer qu'à partir de cette saturation (C*), le CHROMA_MIN des accords ; en dessous, un gris", "2026-12-03"),
  FOND_CIEL_RANGS: r(2, "CG-75", "réglage de départ : seules les deux couleurs les plus présentes de la palette d'une photo disent un ciel ou une mer LOURDS (une famille lourde, au sens du faux ami) ; à faire valider par Mathias", "2026-12-03"),
  /* refonte lot B (03/12 nuit) : pas de page vide (réglage `pasDePageVide`) */
  PEN_SEULE_SANS_REMEDE: r(8, "CG-78", "réglage de départ : une photo seule face à une page vide, quand elle ne tient pas la double, coûte autant au découpage (plus que toute autre recette de la table, 0 à 6) : le découpage la réunit d'abord à une voisine ; elle ne reste qu'en dernier recours (puis CG-80) ; à faire valider par Mathias", "2026-12-03"),
  /* le récit du séjour (réglage `recit`, GEO-01 à GEO-06 du directeur artistique, tous des réglages de départ, aucun fait mesuré) */
  RECIT_R_TRAJET_KM: r(100, "CG-83", "réglage de départ du DA (GEO-01) : une photo à plus de 100 km de la médiane du voyage est un trajet (aéroport, survol) ; à faire valider par Mathias", "2026-12-03"),
  RECIT_R_NUIT_KM: r(3, "CG-84", "réglage de départ du DA (GEO-02) : deux points de nuit à moins de 3 km sont la même nuit, la même base ; à faire valider par Mathias", "2026-12-03"),
  RECIT_H_SOIR: r(19, "CG-84", "réglage de départ du DA (GEO-02) : la dernière photo après 19 h dit où l'on dort ; à faire valider par Mathias", "2026-12-03"),
  RECIT_H_MATIN: r(9, "CG-84", "réglage de départ du DA (GEO-02) : la première photo avant 9 h dit où l'on a dormi ; à faire valider par Mathias", "2026-12-03"),
  RECIT_H_BASCULE: r(4, "CG-84", "réglage de départ du DA : une photo prise avant 4 h appartient à la veille (le jour de vie, pas de calendrier) ; à faire valider par Mathias", "2026-12-03"),
  RECIT_NUITS_BASE: r(2, "CG-84", "réglage de départ du DA (GEO-02) : un lieu de nuit qui revient au moins deux nuits est une base ; à faire valider par Mathias", "2026-12-03"),
  RECIT_R_LOCAL_KM: r(3, "CG-85", "réglage de départ du DA (GEO-03) : un jour dont toutes les photos restent à moins de 3 km de la base est « à la base » ; à faire valider par Mathias", "2026-12-03"),
  RECIT_PART_ETOILE: r(0.7, "CG-86", "réglage de départ du DA (GEO-04) : une base qui couvre 70 % des nuits (une sortie compte comme une nuit à la base) fait un séjour en étoile ; à faire valider par Mathias", "2026-12-03"),
  RECIT_R_ZONE_KM: r(10, "CG-86", "réglage de départ : deux jours de sortie qui se suivent, à moins de 10 km l'un de l'autre (le centre de leurs photos), sont la même sortie marquante (le même côté du pays) ; à faire valider par Mathias", "2026-12-03"),
  RECIT_PETITE_SORTIE: r(6, "CG-86", "réglage de départ du DA (§1.4 : une étape de moins de 6 photos se fond dans sa voisine) : une sortie de moins de 6 photos est petite ; les petites qui se suivent font un chapitre ; à faire valider par Mathias", "2026-12-03"),
  RECIT_PETIT_LOT_PHOTOS: r(60, "CG-86", "réglage de départ du DA (§1.4) : jusqu'à 60 photos, un lot est petit ; à faire valider par Mathias", "2026-12-03"),
  RECIT_CHAPITRES_PETIT_LOT: r(5, "CG-86", "réglage de départ du DA (§1.4 : 3 à 5 chapitres pour 40 à 60 photos) : un petit lot a 5 chapitres au plus ; à faire valider par Mathias", "2026-12-03"),
  /* des titres justes (réglage `titresJustes`, TI-01 à TI-12 du directeur artistique) */
  TITRE_PART_LIEU: r(0.67, "CG-89", "réglage de départ du DA (TI-06) : un lieu qui porte les deux tiers des photos d'une double (ou d'un chapitre) donne son nom seul ; à faire valider par Mathias", "2026-12-03"),
  TITRE_MOTS_MAX: r(2, "CG-89", "réglage de départ du DA (TI-06) : « De A à B » seulement si chaque nom a deux mots au plus ; à faire valider par Mathias", "2026-12-03"),
  TITRE_CHOIX_MAX: r(4, "CG-92", "réglage de départ du DA (CH-01) : jamais plus de quatre choix par titre, plus « aucun » ; à faire valider par Mathias", "2026-12-03"),
  /* refonte lot C (03/12 nuit) : des notes justes (réglage `notesJustes`, N1 à N8 de l'iconographe) ; tous des réglages de départ */
  NOTES_FLOU_SUJET_REL: r(0.2, "CG-94", "réglage de départ (le `flou_relatif` de l'éditeur, R73) : une photo n'est floue que si son SUJET passe sous 20 % de la médiane des sujets du lot ; un ciel lisse ne compte plus ; à faire valider par Mathias", "2026-12-03"),
  NOTES_DIXIEME_CASES: r(8, "CG-94", "réglage de départ de l'iconographe (N1) : sans boîte à garder, la netteté du sujet se lit sur le meilleur dixième des cases 8 × 8 de la vignette ; à faire valider par Mathias", "2026-12-03"),
  NOTES_INTERET_MAX: r(0.3, "CG-95", "réglage de départ de l'iconographe (N2) : l'intérêt lu par l'IA pèse 0,3 au plus dans la note « histoire », qui se bâtit sur des faits ; à faire valider par Mathias", "2026-12-03"),
  NOTES_HISTOIRE_BASE: r(0.3, "CG-95", "réglage de départ : la part neutre de la note « histoire » avant les faits (rôle, lieu lu, geste, seule trace, gens du voyage) ; à faire valider par Mathias", "2026-12-03"),
  NOTES_ROLE_FORT: r(0.2, "CG-95", "réglage de départ (IC-N14) : départ, arrivée, retour comptent 0,2 de plus dans le récit ; à faire valider par Mathias", "2026-12-03"),
  NOTES_ROLE_MOMENT: r(0.08, "CG-95", "réglage de départ : un repas, un hébergement, une activité, une visite, un trajet comptent 0,08 de plus ; à faire valider par Mathias", "2026-12-03"),
  NOTES_SEULE_TRACE: r(0.1, "CG-95", "réglage de départ : la seule photo d'un moment compte 0,1 de plus dans le récit ; à faire valider par Mathias", "2026-12-03"),
  NOTES_DEFAUT_IMAGE: r(0.2, "CG-96", "réglage de départ de l'iconographe (N3) : un défaut NON enlevable par recadrage retire 0,2 à la note « image » ; à faire valider par Mathias", "2026-12-03"),
  NOTES_IMAGE_SUR_TECHNIQUE: r(0.4, "CG-97", "réglage de départ de l'iconographe (N4) : la note « image » ne dépasse pas la note technique de plus de 0,4 ; à faire valider par Mathias", "2026-12-03"),
  NOTES_PERSONNE_MIN: r(0.08, "CG-98", "réglage de départ de l'iconographe (N5, REVUE §6) : sans visage mesuré, un corps sous 8 % de la hauteur est minuscule ; à faire valider par Mathias", "2026-12-03"),
  /* des coupes sûres (réglage `coupesSures`, R-C1 à R-C5) */
  COUPE_SAILLANCE_TOUT: r(0.8, "CG-102", "réglage de départ de l'iconographe (R-C1 : une saillance de 98 % de la largeur ne protège rien) : une zone de saillance qui couvre 80 % de la photo ou plus ne fait plus la zone à garder ; à faire valider par Mathias", "2026-12-03"),
  COUPE_GARDER_PRINCIPAL: r(0.98, "CG-102", "réglage de départ de l'iconographe (R-C1) : une boîte « principal » reste visible à 98 % au moins ; à faire valider par Mathias", "2026-12-03"),
  COUPE_DEMI_OBJET: r(0.9, "CG-103", "réglage de départ de l'iconographe (R-C2) : une boîte qui croise le bord du cadre est dedans à 90 % au moins ou dehors à 90 % au moins ; à faire valider par Mathias", "2026-12-03"),
  COUPE_DEFAUT_VISIBLE: r(0.1, "CG-104", "réglage de départ de l'iconographe (R-C3) : d'un défaut enlevable, 10 % au plus reste visible ; à faire valider par Mathias", "2026-12-03"),
  COUPE_TEXTE_SECONDAIRE: r(0.05, "CG-106", "réglage de départ de l'iconographe (R-C5) : un texte couvre 0 % des boîtes « principal » et des visages, 5 % au plus d'une boîte « secondaire » ; à faire valider par Mathias", "2026-12-03"),
  COUPE_TEXTE_CHALEUR_MAX: r(4, "CG-106", "réglage de départ (le `texte_chaleur_max` de l'éditeur, R159) : sans boîte lue, un texte ne se pose que là où la chaleur moyenne de la photo dessous est au plus 4 (sur 9) ; à faire valider par Mathias", "2026-12-03"),
  /* agrandir avant de colorer (réglage `agrandirAvantFond`, règle c du coloriste) */
  AGRANDIR_DPI_MIN: r(200, "CG-108", "la photo agrandie tient encore la définition d'une pleine page (S-004, 200 dpi) ; sinon elle ne grandit pas", "2026-12-03"),
  AGRANDIR_GAIN_MIN: r(1.05, "CG-108", "réglage de départ : un agrandissement de moins de 5 % ne vaut pas la retouche ; à faire valider par Mathias", "2026-12-03"),
  /* refonte lot D (03/12 nuit) : des textes lisibles (réglage `textesLisibles`), des couvertures lisibles (`couverturesLisibles`) */
  LISIBLE_CONTRASTE_TEXTE: r(4.5, "CG-109", "le seuil des textes courants (WCAG 2, AA) : un texte posé sur une photo ou un fond se lit à 4,5:1 au moins sur les pixels sous lui", "2026-12-03"),
  LISIBLE_CONTRASTE_GRAND: r(3, "CG-109", "le seuil des grands textes (WCAG 2, AA, 18 pt et plus) : 3:1 au moins", "2026-12-03"),
  LISIBLE_GRAND_PT: r(18, "CG-109", "un texte est GRAND à partir de 18 pt imprimés (la définition WCAG 2 des grands textes)", "2026-12-03"),
  LISIBLE_CALME_ECART: r(0.12, "CG-109", "réglage de départ, à faire valider par Mathias : sous un texte, la luminance de la photo (0 à 1) a un écart-type de 0,12 au plus (le `LISIBLE_MARGE` de P2-05) : au-delà, des nuages, des palmes ou de l'eau mêlent clair et sombre sous les lettres", "2026-12-03"),
  LISIBLE_PIRE_SIGMA: r(1, "CG-109", "réglage de départ, à faire valider par Mathias : le contraste se mesure contre la moyenne des pixels sous le texte décalée d'un écart-type vers la couleur du texte (le pire voisinage courant), jamais contre la seule moyenne", "2026-12-03"),
  LISIBLE_PAS_MM: r(2.5, "CG-109", "le pas de la recherche d'une place calme sur une photo de la planche (celui de `placerTexte`)", "2026-12-03"),
  TITRE_CHAPITRE_CORPS_MIN: r(40, "CG-111", "réglage de départ, à faire valider par Mathias : un titre de chapitre s'imprime à 40 pt au moins (le titre de l'ouverture gravitas de la v3 sort à 57,5 pt, un titre de gabarit à 30 pt se lit comme une légende sur une pleine double)", "2026-12-03"),
  COUV_TITRE_CORPS_MIN: r(36, "CG-112", "réglage de départ, à faire valider par Mathias : le mot-titre d'une couverture s'imprime à 36 pt au moins ; plus long, il passe sur deux ou trois lignes dans un cadre large (CV-22 à CV-28)", "2026-12-03"),
  COUV_TITRE_LIGNES_MAX: r(3, "CG-112", "réglage de départ, à faire valider par Mathias : un mot-titre de couverture tient en trois lignes au plus", "2026-12-03"),
  LISIBLE_ENCRE_MARGE_MM: r(2, "CG-117", "réglage de départ, à faire valider par Mathias (04/12, une date posée sur des palmes) : la zone calme et le contraste se mesurent sous les LETTRES, élargies de 2 mm de chaque côté (le blanc de lecture autour d'un mot), jamais sous tout le cadre dont la partie vide dilue ce qui est sous les lettres", "2026-12-04"),
  /* refonte lot D : une information une fois (réglage `uneInfoUneFois`), une forme avant un fond (`formeAvantFond`) */
  FORME_ESSAIS_MAX: r(12, "CG-115", "borne de calcul : douze poses entières au plus pour chercher une autre forme qu'un fond derrière une petite photo", "2026-12-03"),
  /* lot « couvertures » (04/12) : des dispositions variées (réglage `couverturesVariees`) */
  COUV_DERRIERE_CACHE_MAX: r(0.4, "CG-125", "réglage de départ, à faire valider par Mathias : un mot-titre « derrière la photo » (CV-08) n'est caché par elle que sur 40 % de la hauteur de ses lettres au plus, et sur une seule ligne ; au-delà, le mot ne se lit plus", "2026-12-04"),
  COUV_DOS_PHOTO_MIN: r(0.25, "CG-130", "réglage de départ, à faire valider par Mathias : la 4e d'une couverture proposée porte au moins 25 % de sa surface imprimée en photo (ses couvertures : grille de quatre, pleine page ou grand tirage ; jamais un aplat vide ni un timbre de 52 × 70 mm, 6 %)", "2026-12-04"),
  /* 06/12 : le titre de couverture hors du détail qui se détache (réglage `titreHorsDuDetail`, CG-144) */
  COUV_DETAIL_MIN: r(3, "CG-144", "réglage de départ, à faire valider par Mathias : une case de la carte de chaleur (16 × 16, 0 à 9) sous le mot-titre de couverture qui vaut 3 ou plus est un DÉTAIL (sur Madère, la statue du Cristo Rei vaut 3 et 4 dans un ciel à 0 et 1, et la moyenne sous le titre reste à 1 : la règle de la moyenne ne la voit pas)", "2026-12-06"),
  COUV_DETAIL_ECART: r(2, "CG-144", "réglage de départ, à faire valider par Mathias : le détail SE DÉTACHE quand sa case dépasse de 2 au moins la chaleur moyenne sous le titre (un ciel uniformément nuageux ne compte pas)", "2026-12-06"),
  COUV_DETAIL_PART: r(0.25, "CG-144", "réglage de départ, à faire valider par Mathias : une case ne compte que si le titre en couvre au moins le quart (un bord effleuré ne compte pas)", "2026-12-06"),
  /* 07/12 : le titre de couverture se déplace sur la photo (réglage `titreSeDeplace`, CG-145, T-221) */
  COUV_PLACE_PAS: r(8, "CG-145", "réglage de départ, à faire valider par Mathias : le titre cherche sa place sur la photo par pas de 8 mm vers le haut ou le bas depuis sa hauteur d'origine (la moitié de son cadre de 24 mm, au-dessus de la hauteur de l'année)", "2026-12-07"),
  COUV_PLACE_PAS_MAX: r(4, "CG-145", "réglage de départ, à faire valider par Mathias : quatre pas au plus de chaque côté (32 mm), sans jamais sortir de la zone sûre de 15 mm ; au-delà, le titre change de bande (CG-112), il ne glisse plus", "2026-12-07"),
  COUV_PLACE_RETRAIT: r(17, "CG-145", "réglage de départ, à faire valider par Mathias : quand aucune place ne tient à sa largeur (106 mm), le cadre du titre se resserre de 17 mm à la fois (106, 89, 72 mm), le corps suivant, jamais sous `COUV_TITRE_CORPS_MIN`", "2026-12-07"),
  COUV_PLACE_LARGEUR_MIN: r(72, "CG-145", "réglage de départ, à faire valider par Mathias : le cadre du titre ne descend pas sous 72 mm (un tiers de la page), un titre plus étroit ne fait plus une couverture", "2026-12-07"),
  /* 06/12 : le lieu par le GPS et la vue (réglage `lieuGpsEtVue`) */
  LIEUX_PROCHES_MAX: r(5, "CG-143", "demande de Mathias du 06/12 : une liste COURTE de lieux connus proches du GPS donnée à l'IA, cinq au plus (la route Geoapify en demande cinq à moins de 300 m)", "2026-12-06"),
  LIEU_VU_CONFIANCE_MIN: r(0.6, "CG-140", "réglage de départ, à faire valider par Mathias : avec GPS, le lieu VU par l'IA confirme un lieu connu proche s'il est donné à 0,6 de confiance au moins (le GPS est déjà une preuve)", "2026-12-06"),
  LIEU_VU_CONFIANCE_SANS_GPS: r(0.85, "CG-141", "réglage de départ, à faire valider par Mathias : sans GPS, la vue est la seule preuve ; un lieu ne passe qu'à 0,85 de confiance au moins (un monument reconnaissable sans doute)", "2026-12-06"),
  /* lot 4 : la typo */
  CORPS_INFO_MIN: r(9, "CG-59", "réglage de départ du typographe (TY-N01), à faire valider par Mathias : aucun texte imprimé sous 9 pt", "2026-12-03"),
} as const satisfies Table;
export const REGLAGES_MAGAZINE_AZ = valeurs(REGLES_MAGAZINE_AZ);

/* ─────────────────────────── la pose en faisceau (06/12, lots F1 à F3, réglages `faisceau` et `reparationLocale`) ─────────────────────────── */

export const REGLES_FAISCEAU = {
  K: r(6, "CG-132", "réglage de départ, à faire valider par Mathias : six formes essayées par planche (jusqu'à trois doubles entières et trois paires gauche × droite)", "2026-12-06"),
  B: r(4, "CG-132", "réglage de départ, à faire valider par Mathias : quatre suites de doubles gardées à chaque planche", "2026-12-06"),
  W_DUR: r(1000, "CG-133", "une faute dure pèse mille points : aucune somme de notes ne l'achète", "2026-12-06"),
  W_BLANC_MORT: r(250, "CG-133", "CG-16 : une page en blanc mort compte un quart de faute dure, comme à la pose", "2026-12-06"),
  W_UNIE: r(500, "CG-133", "réglage de départ, à faire valider par Mathias : une page que M-07 habillerait d'un fond (imprimée sous OCCUPATION_MIN, sans texte) pèse une demi-faute dure : plus que toute note (le glouton de CG-71 compte les pages unies avant la note ; au banc du 06/12, une note de 223 points séparait deux formes), moins qu'une faute", "2026-12-06"),
  W_PLACE: r(0.5, "CG-133", "CG-30, CG-31 : une photo mal placée pèse le `POIDS_PLACE` de la pose", "2026-12-06"),
  W_ROLE: r(1, "CG-133", "réglage de départ, à faire valider par Mathias : un rôle de la trame non tenu (CG-72) pèse un point", "2026-12-06"),
  W_VOISINE: r(1000, "CG-134", "N-11 bis : le même gabarit sur la planche voisine pèse une faute dure (hors série, N-17)", "2026-12-06"),
  W_FOND_VOISIN: r(2, "CG-135", "réglage de départ, à faire valider par Mathias : une page unie à côté d'une double qui en a déjà une, ou d'une ouverture (B-VOISIN), pèse deux points", "2026-12-06"),
  W_FOND_FORTE: r(1, "CG-135", "réglage de départ, à faire valider par Mathias : une page unie juste après une double forte (B-FORTE) pèse un point", "2026-12-06"),
  W_PROFOND_QUOTA: r(2, "CG-135", "réglage de départ, à faire valider par Mathias : chaque page unie au-delà du quota de profonds (CG-74, une double sur `PROFOND_UNE_SUR`) pèse deux points", "2026-12-06"),
  W_SEULE: r(2, "CG-136", "réglage de départ, à faire valider par Mathias : deux doubles d'une seule photo de suite (CG-78) pèsent deux points", "2026-12-06"),
  EVALUATIONS_MAX_POSE: r(3000, "CG-132", "borne de calcul, en appels à `construire` (jamais en millisecondes) : au-delà, dans une pose, le faisceau ne suit plus que la suite gloutonne", "2026-12-06"),
  K_FENETRE: r(10, "CG-137", "réglage de départ, à faire valider par Mathias : une fenêtre réparée essaie dix formes par planche", "2026-12-06"),
  MOUVEMENTS_MAX: r(24, "CG-138", "borne de calcul : vingt-quatre mouvements essayés au plus par la réparation locale", "2026-12-06"),
  EVALUATIONS_MAX_REPARATION: r(4000, "CG-138", "borne de calcul, en appels à `construire` : la réparation s'arrête au-delà", "2026-12-06"),
} as const satisfies Table;
export const REGLAGES_FAISCEAU_POSE = valeurs(REGLES_FAISCEAU);

/** DA-21 (01/12) : le gabarit d'une horizontale en dernière page : la grille de secours « Grille 1 · bandeau » (175 × 128,5 mm, rapport
 *  1,36 : une photo 4:3 n'y perd que 2 % de sa hauteur), du blanc autour. Un gabarit qui EXISTE (`grilles.ts`), aucun dessiné neuf. */
export const GABARIT_DERNIERE_BANDEAU = "G-P1-b";

/**
 * Les PARAMÈTRES PAR PROFIL (`PARAMETRES.csv` de la définition v2, portés en DONNÉES) : la densité moyenne visée, le plafond de densité
 * avant réserve (D1, neuf, NON MESURÉ), la part de pleines pages. Les règles ne changent pas d'un profil à l'autre ; seuls ces réglages
 * changent (M-01). Les fourchettes sont gardées telles qu'écrites ; « moyenne » est le milieu de la fourchette.
 */
export type ParametresProfil = { moyenne: [number, number]; plafond: number; pleines: [number, number]; maxDouble: number; maxSerie: number; denses: [number, number] | null; source: string };
export const PARAMETRES_PROFIL: Readonly<Record<"long_voyage_famille" | "vacances_festives_jeunes" | "couple" | "evenement_un_jour" | "annee_de_vie" | "sejour_court", ParametresProfil>> = {
  long_voyage_famille: { moyenne: [2.5, 3.2], plafond: 4.5, pleines: [0.25, 0.35], maxDouble: 9, maxSerie: 12, denses: [0.2, 0.3], source: "PROFILS (17/11), D1, D8" },
  vacances_festives_jeunes: { moyenne: [3, 5], plafond: 6, pleines: [0.1, 0.15], maxDouble: 12, maxSerie: 16, denses: null, source: "PROFILS (17/11), D1, D8" },
  couple: { moyenne: [2, 3], plafond: 3.5, pleines: [0.4, 0.55], maxDouble: 9, maxSerie: 9, denses: null, source: "PROFILS (17/11), D1" },
  evenement_un_jour: { moyenne: [3, 4], plafond: 5, pleines: [0.2, 0.3], maxDouble: 9, maxSerie: 12, denses: null, source: "PROFILS (17/11), D1, D8" },
  annee_de_vie: { moyenne: [2, 3], plafond: 4, pleines: [0.35, 0.5], maxDouble: 9, maxSerie: 9, denses: null, source: "PROFILS (17/11), D1" },
  sejour_court: { moyenne: [2.5, 3], plafond: 4, pleines: [0.3, 0.4], maxDouble: 9, maxSerie: 9, denses: null, source: "PROFILS (17/11), D1" },
};
