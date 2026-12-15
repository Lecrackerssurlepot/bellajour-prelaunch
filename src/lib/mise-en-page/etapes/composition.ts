/**
 * LA COMPOSITION DE RÉFÉRENCE DU FILET (15/12/2026, filet, lot 2 ; METHODE.md case 4, ticket T-234).
 *
 * Ce que le Tri et la mise en page rendent sur un projet figé, pour prouver qu'un déplacement de code « sans rien changer » ne change
 * aucun magazine. C'est le moteur de l'éditeur (`entreeDepuisEditeur`, `composerSur`, `REGLAGES_EDITEUR`) sur les entrées figées.
 *
 * CE N'EST PAS la proposition que l'atelier voit à l'écran : ici la fiche est vide, il n'y a ni luminances, ni marques, ni
 * corrections, ni réponses de l'atelier, ni dossier du client. Seuls le titre et le nombre de pages commandé viennent du projet. Ces
 * entrées-là ne sont pas figées (elles vivent dans l'écran « Composer ») : ce que le filet garde est le comportement du moteur à
 * entrées égales, pas un magazine livré.
 *
 * Module pur : aucun réseau, aucune base, aucun appel d'IA. Il ne change aucune décision du moteur.
 */

import { REGLAGES_EDITEUR, composerSur, entreeDepuisEditeur } from "../compositeur";
import type { DonneesLecture } from "./lecture";

/** La date donnée au moteur : fixe, pour que deux rejeux soient identiques. */
export const QUAND_REFERENCE = "2026-01-01T00:00:00.000Z";

export type ProjetFige = { titre: string; pagesCommandees: number | null };

export type CompositionReference =
  | { ok: false; phrase: string; cause: string }
  | {
    ok: true;
    pages: number; taille: "tout" | number; origineTaille: string; profil: unknown; sobre: boolean;
    chapitres: unknown; couverture: unknown; couvertureMagazine: unknown;
    /** Chaque photo : retenue, en réserve ou écartée, avec ses notes et la règle citée. */
    selection: unknown;
    /** Chaque double : son gabarit, ses photos, leur recadrage, ses textes. */
    planches: unknown;
    /** Le gabarit retenu par partie posée, et pourquoi. */
    gabarits: { planche: number; cote: string; retenu: string; raison: string }[];
    fautes: unknown; signaux: unknown;
  };

export function compositionDeReference(d: DonneesLecture, projet: ProjetFige): CompositionReference {
  const entree = entreeDepuisEditeur({
    catalogue: d.catalogue, lecture: d.lecture, lectureIA: d.lectureIA, ecarteesAtelier: d.ecarteesAtelier,
    fiche: {}, titre: projet.titre, quand: QUAND_REFERENCE, couverture: null, marques: { coeurs: [], gardees: [] },
    pagesCommandees: projet.pagesCommandees, reglages: REGLAGES_EDITEUR,
  });
  const issue = composerSur(entree);
  if (!issue.ok) return { ok: false, phrase: issue.phrase, cause: issue.cause };
  const r = issue.r;
  const m = r.jet.magazine;
  return {
    ok: true,
    pages: r.pages, taille: r.taille, origineTaille: r.origineTaille, profil: r.profil, sobre: r.sobre,
    chapitres: r.chapitres, couverture: r.couverture, couvertureMagazine: m.couverture ?? null,
    selection: r.selection, planches: m.planches,
    gabarits: (r.gabarits ?? []).map((g) => ({ planche: g.planche, cote: g.cote, retenu: g.retenu, raison: g.raison })),
    fautes: r.controle.fautes, signaux: r.controle.signaux,
  };
}
