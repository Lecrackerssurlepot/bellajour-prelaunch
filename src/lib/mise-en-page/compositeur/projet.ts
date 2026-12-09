/**
 * LE PROJET PILOTE LE MOTEUR (08/12/2026, lot 2 des réglages du projet, CG-170 à CG-173, réglage `projet`).
 *
 * Le compositeur reçoit `EntreeCompo.projet` : les seules valeurs DITES du projet (par le client ou l'atelier). Ici, elles passent avant
 * le profil (la densité) et avant les réglages (pages fortes, dernière page, niveau graphique). Une clé absente ne touche à rien : la
 * machine décide avec ce qu'elle a, comme pour un particulier qui n'a rien dit. Chaque valeur appliquée laisse une décision qui cite sa
 * règle et dit que la valeur vient du projet.
 *
 * Module PUR : ni base, ni réseau, ni horloge.
 */

import { PARAMETRES_PROFIL, type ParametresProfil } from "./reglagesCompositeur";
import type { Decision, Profil, ProjetCompo, ReglagesV2 } from "./types";

/** Bornes de lecture d'une densité dite (photos par double) : au-delà, la valeur est refusée et la machine garde la sienne. */
export const DENSITE_PROJET_BORNES = { min: 1, max: 12 } as const;

const densiteLisible = (d: { moyenne: number; plafond: number }): boolean =>
  Number.isFinite(d.moyenne) && Number.isFinite(d.plafond)
  && d.moyenne >= DENSITE_PROJET_BORNES.min && d.plafond <= DENSITE_PROJET_BORNES.max && d.moyenne <= d.plafond;

/** CG-170 : les paramètres du profil, la densité dite du projet à la place de la fourchette et du plafond. Le reste du profil (part de
 *  pleines, maximum d'une double, d'une série) ne change pas. Une densité illisible est dite et ignorée. */
export function parametresDuProjet(profil: Profil, projet: ProjetCompo, journal: Decision[]): ParametresProfil {
  const base = PARAMETRES_PROFIL[profil];
  if (!projet.densite) return base;
  if (!densiteLisible(projet.densite)) {
    journal.push({ quoi: "projet", ou: "densité", detail: `densité du projet illisible (${projet.densite.moyenne} / ${projet.densite.plafond}) : celle du profil reste`, regles: ["CG-170"] });
    return base;
  }
  const { moyenne, plafond } = projet.densite;
  journal.push({ quoi: "projet", ou: "densité", detail: `${moyenne.toFixed(2)} photos par double visées, ${plafond} au plus : la densité du projet (le profil disait ${base.moyenne[0]} à ${base.moyenne[1]}, ${base.plafond} au plus)`, regles: ["CG-170", "N-48b"] });
  return { ...base, moyenne: [moyenne, moyenne], plafond, source: `projet (CG-170), au lieu de : ${base.source}` };
}

/** CG-171 à CG-173 : les réglages, les valeurs dites du projet posées par-dessus. Rend les mêmes réglages (le même objet) si rien n'est dit. */
export function reglagesDuProjet(v2: ReglagesV2, projet: ProjetCompo, journal: Decision[]): ReglagesV2 {
  let r = v2;
  if (projet.pagesFortes !== undefined && !!v2.gestesForts !== projet.pagesFortes) {
    r = { ...r, gestesForts: projet.pagesFortes };
    journal.push({ quoi: "projet", ou: "rythme", detail: projet.pagesFortes ? "contrasté : des pages fortes aux temps forts (le projet le demande)" : "régulier : aucune page forte (le projet le demande)", regles: ["CG-171", "CG-67"] });
  }
  if (projet.derniere && v2.derniere !== projet.derniere) {
    r = { ...r, derniere: projet.derniere };
    journal.push({ quoi: "projet", ou: "dernière page", detail: projet.derniere === "gens" ? "les gens ensemble (le projet le demande)" : "le dernier moment fort (le projet le demande)", regles: ["CG-172", "DA-17"] });
  }
  if (projet.niveauGraphique && v2.niveauGraphique !== projet.niveauGraphique) {
    r = { ...r, niveauGraphique: projet.niveauGraphique };
    journal.push({ quoi: "projet", ou: "niveau graphique", detail: `niveau ${projet.niveauGraphique} (${["sobre", "décalé", "très stylé"][projet.niveauGraphique - 1]}) : celui du projet`, regles: ["CG-173"] });
  }
  return r;
}
