/**
 * Le registre des règles du tunnel (18/11, T-216). Comment ajouter une règle : `src/lib/mise-en-page/CLAUDE.md`, section « Le registre
 * des règles ».
 */

export * from "./types";
export { REGISTRE, regleParId, libelleRegle, libellesRegles, LIBELLE_COURT_MAX, versionDe, versionRegles, comptesParStatut, comptesParDomaine, reglesDuDomaine } from "./registre";
export { correctionsParRegle, type Corrections, type LeconComptee } from "./retours";
export { SURCHARGES, type Surcharge } from "./surcharges";
export { RETOURS_MATHIAS, INTERDITS_DURS, REGLES_DU_BANC } from "./tunnel";
export { DECISIONS_V2, REGLES_DEFINITION_V2 } from "./definitionV2";
export { DECISIONS_SOCLE } from "./decisions1911";
export { RETOURS_21_11 } from "./retours2111";
export { REVUE_DA_01_12 } from "./revueDa0112";
export { CHOIX_GABARIT_01_12, ORDRE_CHOIX_GABARIT, ORDRE_GOUT } from "./choixGabarit0112";
export { ACCORDS_03_12, ORDRE_ACCORDS } from "./accords0312";
export { RECADRAGE_02_12 } from "./recadrage0212";
export { PLACE_02_12 } from "./place0212";
export { GEOMETRIE_02_12 } from "./geometrie0212";
export { DOSSIER_CLIENT_03_12 } from "./dossierClient0312";
export { MAGAZINE_AZ_03_12 } from "./magazineAZ0312";
export { FONDS_04_12 } from "./fonds0412";
export { PROJET_08_12 } from "./projet0812";
