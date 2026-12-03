/**
 * LA TYPO SELON LE MAGAZINE (03/12, lot 4 de « magazine de A à Z », CG-58, CG-59), sous le réglage `typoProfil` de `ReglagesV2`, allumé
 * NULLE PART (seul `scripts/magazine-a-z.ts` le joue). Avant : la paire T-13 pour tous les profils (`PAIRE_DU_PROFIL`).
 *
 * - CG-58 : la paire se choisit d'après le PROFIL et le NIVEAU GRAPHIQUE, parmi les dix-huit paires fermées de `style.ts` (aucune police
 *   hors du catalogue). La table est une LECTURE DE L'ATELIER (humeurs du typographe, `style.ts`), à faire valider par Mathias.
 * - CG-59 : aucun texte imprimé sous `CORPS_INFO_MIN` (TY-N01) : un corps réel plus petit est relevé (la taille du texte, jamais son cadre).
 *
 * Module pur : ni React, ni réseau, ni horloge.
 */

import { cadresTexteCouverture, gabaritCouverture, type Couverture } from "../couverture";
import { templateParId, type Disposition, type Magazine } from "../magazine";
import { REFERENCE_CORPS, corpsDe, paireParId, type NiveauNom, type StyleMagazine } from "../style";
import type { Profil } from "./types";
import { REGLAGES_MAGAZINE_AZ } from "./reglagesCompositeur";

type Trois = readonly [string, string, string];

/**
 * CG-58 : la paire par profil, au niveau 1 (sobre), 2 (décalé) et 3 (très stylé). Lecture des humeurs de `style.ts` :
 * - couple : TW-1 (calme, aéré, intime) ; T-17 (capitales larges et grasses pour les titres, un serif fin, Newsreader, pour les dates et les
 *   surtitres : ce que l'aperçu fait à la main montre) ; T-08 (Fraunces très gras, rétro, été) ;
 * - long voyage en famille, année de vie : T-15 (classique chaleureux), T-13 (nature, île, maison de famille), T-08 ;
 * - vacances festives : T-17, T-05 (pop, été, aplats), T-10 (bande de copains) ;
 * - un jour d'événement : T-16 (mariage, chic léger), T-01 (grand magazine), T-07 (affiche) ;
 * - séjour court : T-03 (voyage lumineux), T-01, T-09 (carte postale).
 */
export const PAIRE_PAR_PROFIL: Readonly<Record<Profil, Trois>> = {
  couple: ["TW-1", "T-17", "T-08"],
  long_voyage_famille: ["T-15", "T-13", "T-08"],
  annee_de_vie: ["T-15", "T-13", "T-08"],
  vacances_festives_jeunes: ["T-17", "T-05", "T-10"],
  evenement_un_jour: ["T-16", "T-01", "T-07"],
  sejour_court: ["T-03", "T-01", "T-09"],
};

const MOT_PROFIL: Readonly<Record<Profil, string>> = {
  couple: "un voyage à deux", long_voyage_famille: "un long voyage en famille", annee_de_vie: "une année de vie", vacances_festives_jeunes: "des vacances entre amis",
  evenement_un_jour: "un jour d'événement", sejour_court: "un séjour court",
};
const MOT_NIVEAU: Readonly<Record<1 | 2 | 3, string>> = { 1: "sobre", 2: "décalé", 3: "très stylé" };

/** CG-58 : la paire du magazine et la phrase qui dit pourquoi. Une paire inconnue (table retouchée à tort) rend la paire d'avant. */
export function paireDuMagazine(profil: Profil, niveau: 1 | 2 | 3 | undefined, avant: string): { paire: string; raison: string } {
  const n = niveau ?? 2;
  const id = PAIRE_PAR_PROFIL[profil]?.[n - 1];
  const p = id ? paireParId(id) : null;
  if (!p) return { paire: avant, raison: `paire ${avant} gardée : la table ne donne aucune paire connue pour ce profil` };
  const titre = p.niveaux.titre, texte = p.niveaux.texte;
  return {
    paire: p.id,
    raison: `paire ${p.id} (${p.nom}) : ${MOT_PROFIL[profil]}, niveau ${n} (${MOT_NIVEAU[n as 1 | 2 | 3]}) ; « ${p.humeur} »${titre.capitales ? ", titres en capitales" : ""}${titre.graisse >= 700 ? ` grasses (${titre.graisse})` : ""}, ${texte.police} pour les dates et les surtitres`,
  };
}

/** Les rôles des cadres de texte d'une disposition (cadres retouchés, sinon ceux du gabarit), dans l'ordre des textes. */
function rolesDesTextes(d: Disposition): NiveauNom[] {
  const cadres = d.cadres ?? templateParId(d.templateId)?.cadres ?? [];
  return cadres.filter((c) => c.role !== "photo").map((c) => (c.role === "titre" ? "titre" : c.role === "texte" ? "texte" : "legende"));
}

/** La taille qui donne au moins `min` pt de corps réel à ce niveau de cette paire (la règle de `corpsDe`, inversée), au demi-point. */
const tailleMin = (style: StyleMagazine, role: NiveauNom, min: number): number | null => {
  const p = paireParId(style.paire);
  if (!p) return null;
  return Math.ceil(((min * REFERENCE_CORPS[role]) / p.niveaux[role].corps) * 2) / 2;
};

/**
 * CG-59 : relève tout texte ÉCRIT dont le corps réel (sous le style) est sous `CORPS_INFO_MIN` : intérieur, couverture et couvertures
 * proposées. Rend le magazine (une copie : l'entrée n'est jamais modifiée) et une phrase par texte relevé. Sans style : rien (les corps
 * d'avant le style sont ceux du gabarit, hors de cette règle). Un texte vide n'est jamais touché (D2).
 */
export function releverPetitsTextes(m: Magazine, style: StyleMagazine | null): { magazine: Magazine; releves: string[] } {
  const min = REGLAGES_MAGAZINE_AZ.CORPS_INFO_MIN;
  const p = style ? paireParId(style.paire) : null;
  if (!style || !p) return { magazine: m, releves: [] };
  const releves: string[] = [];
  const relever = (contenu: string, taille: number, role: NiveauNom, ou: string): number => {
    if (!contenu.trim()) return taille;
    const corps = corpsDe(p.niveaux[role], role, taille);
    if (corps >= min - 1e-9) return taille;
    const t = tailleMin(style, role, min) ?? taille;
    releves.push(`« ${contenu.trim().slice(0, 40)} » (${ou}) : ${corps.toFixed(1)} pt relevés à ${corpsDe(p.niveaux[role], role, t).toFixed(1)} pt (CG-59)`);
    return t;
  };
  const disp = (d: Disposition | null, ou: string): Disposition | null => {
    if (!d) return d;
    const roles = rolesDesTextes(d);
    let change = false;
    const textes = d.textes.map((t, i) => { const n = relever(t.contenu, t.taille, roles[i] ?? "legende", ou); if (n === t.taille) return t; change = true; return { ...t, taille: n }; });
    return change ? { ...d, textes } : d;
  };
  const couv = (c: Couverture | undefined, ou: string): Couverture | undefined => {
    if (!c) return c;
    const g = gabaritCouverture(c.templateId);
    if (!g) return c;
    const cadres = cadresTexteCouverture(g);
    let change = false;
    const textes = c.textes.map((t, i) => {
      const cadre = cadres[i];
      if (!cadre || cadre.motTitre) return t; /* le mot-titre a son corps calculé, toujours grand */
      const n = relever(t.contenu, t.taille, cadre.role === "titre" ? "titre" : cadre.role === "texte" ? "texte" : "legende", ou);
      if (n === t.taille) return t;
      change = true;
      return { ...t, taille: n };
    });
    return change ? { ...c, textes } : c;
  };
  const planches = m.planches.map((pl, i) => {
    const ou = i === 0 ? "page 1" : i === m.planches.length - 1 && m.derniere ? "dernière page" : `double ${i}`;
    const double = disp(pl.double, ou), gauche = disp(pl.gauche, ou), droite = disp(pl.droite, ou);
    return double === pl.double && gauche === pl.gauche && droite === pl.droite ? pl : { ...pl, double, gauche, droite };
  });
  const out: Magazine = { ...m, planches };
  if (m.couverture) out.couverture = couv(m.couverture, "couverture");
  if (m.couverturesProposees) out.couverturesProposees = m.couverturesProposees.map((c, k) => couv(c, `couverture proposée ${k + 1}`)!);
  return { magazine: out, releves };
}
