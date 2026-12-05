/* Rangé le 04/12/2026 depuis src/app/admin/atelier/mise-en-page/[id]/Composer.tsx (tête 512fffdf) : la composition SYNCHRONE de
   l'éditeur, sur le fil principal. Voir README.md. Ne compile pas seul (types et `entreeLocale` restés dans Composer.tsx). */

function composerLocal(e: EtatEditeur, fiche: Fiche, luminances: ReadonlyMap<string, Luminance> | undefined, couverture: { premiere: string[]; quatrieme: string[] } | null,
  marques: { coeurs: string[]; gardees: string[] }, x: Extra = {}): IssueCompo {
  return composerSur(entreeLocale(e, fiche, luminances, couverture, marques, x));
}

/** La même composition, avec l'entrée qui l'a produite (la trace de l'analyse en a besoin). */
function composerAvecEntree(e: EtatEditeur, fiche: Fiche, luminances: ReadonlyMap<string, Luminance> | undefined, couverture: { premiere: string[]; quatrieme: string[] } | null,
  marques: { coeurs: string[]; gardees: string[] }, x: Extra = {}): { issue: IssueCompo; entree: EntreeCompo } {
  const entree = entreeLocale(e, fiche, luminances, couverture, marques, x);
  return { issue: composerSur(entree), entree };
}

/** M-15 : les autres tailles, COMPOSÉES (leurs chiffres sont ceux d'un vrai magazine, jamais une estimation). */
function composerAutres(e: EtatEditeur, fiche: Fiche, r: ResultatCompo, lums: ReadonlyMap<string, Luminance> | undefined, marques: { coeurs: string[]; gardees: string[] }, ex: Extra = {}): AutreTaille[] {
  const out: AutreTaille[] = [];
  for (const a of autresTailles(r.pages, r.origineTaille, e.projet?.nbPagesCible ?? null)) {
    const x = composerLocal(e, { ...fiche, taille: a.taille }, lums, null, marques, ex);
    if (x.ok && x.r.pages !== r.pages && !out.some((o) => o.pages === x.r.pages)) out.push({ mot: a.mot, taille: a.taille, pages: x.r.pages, posees: x.r.selection.compte.posee });
  }
  return out;
}
