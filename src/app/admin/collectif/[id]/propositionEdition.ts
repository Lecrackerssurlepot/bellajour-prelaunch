/* La proposition de style, côté fiche de l'atelier : ce que la carte manipule (lot 2, tranche 3, 01/12).

   PUR : aucune lecture, aucun réseau, aucun React. Les formes de la réponse de
   `GET /api/admin/collectif/editions/[id]/proposition-style`, et les petits gestes sur le
   brouillon (ajouter, retirer, monter, descendre), pour que la carte n'ait que de l'écran.
   Les RÈGLES (bornes, ce qui manque pour publier, l'état) restent dans
   `@/lib/collectif/propositionStyle` : rien n'est réécrit ici. */

import type { EtatEdition } from "@/lib/collectif/etats";
import {
  BORNES_PROPOSITION,
  type Ambiance,
  type ChoixClient,
  type ContenuProposition,
  type EtatProposition,
  type RetenuAtelier,
  type Temps,
} from "@/lib/collectif/propositionStyle";

/* ─────────────────────────── ce que la route rend ─────────────────────────── */

export type PaletteCatalogue = { cle: string; nom: string; couleurs: string[] };
export type StyleCatalogue = {
  id: string;
  nom: string;
  publie: boolean;
  palettes: PaletteCatalogue[];
  typos: { titres: string; texte: string; echantillon: string | null };
};

export type PropositionLue = {
  version: number;
  contenu: ContenuProposition;
  choix: ChoixClient;
  /** Tranche 4 : ce que le client a retenu (ambiance nommée, couverture, titre), le compteur, « validée par … le … » (`retenuPourAtelier`). */
  retenu: RetenuAtelier;
  publiee_le: string | null;
  publiee_par: string | null;
  validee_le: string | null;
  validee_par: string | null;
  maj_le: string;
  maj_par: string | null;
};

export type MagazineProposition = {
  magazine_id: string;
  rang: number;
  nom: string;
  etat: EtatProposition;
  proposition: PropositionLue | null;
  manques: string[];
  remarques: string[];
  /** Les références qui ne tiennent plus (une palette ou une photo disparue). */
  references: string[];
};

export type ReponseProposition = {
  ok: true;
  /** La table n'existe pas encore (migration 20261202 non appliquée) : la carte s'éteint. */
  absente: boolean;
  etatEdition: EtatEdition;
  momentDePublier: boolean;
  magazines: MagazineProposition[];
  catalogue?: StyleCatalogue[];
};

/* ─────────────────────────── les gestes sur le brouillon ─────────────────────────── */

/** Une copie profonde : le brouillon se modifie sans toucher à ce que la base a rendu. */
export function copie(c: ContenuProposition): ContenuProposition {
  return JSON.parse(JSON.stringify(c)) as ContenuProposition;
}

/** La première clé libre `prefixe` + rang (« a1 », « t3 »), au format que le serveur garde tel quel. */
export function cleLibre(prises: readonly string[], prefixe: string): string {
  for (let i = 1; ; i++) if (!prises.includes(`${prefixe}${i}`)) return `${prefixe}${i}`;
}

export function ajouterAmbiance(c: ContenuProposition): ContenuProposition {
  if (c.ambiances.length >= BORNES_PROPOSITION.ambiances) return c;
  const cle = cleLibre(
    c.ambiances.map((a) => a.cle),
    "a"
  );
  const ambiance: Ambiance = { cle, nom: "", palette: null, typo: null };
  return { ...c, ambiances: [...c.ambiances, ambiance], premiere: c.premiere ?? cle };
}

export function retirerAmbiance(c: ContenuProposition, cle: string): ContenuProposition {
  const ambiances = c.ambiances.filter((a) => a.cle !== cle);
  return { ...c, ambiances, premiere: ambiances.some((a) => a.cle === c.premiere) ? c.premiere : (ambiances[0]?.cle ?? null) };
}

export function ajouterTemps(c: ContenuProposition): ContenuProposition {
  if (c.deroule.length >= BORNES_PROPOSITION.temps) return c;
  const cle = cleLibre(
    c.deroule.map((t) => t.cle),
    "t"
  );
  const temps: Temps = { cle, nom: "", repere: "", pages: null, densite: "equilibree", phrase: "", photos: [] };
  return { ...c, deroule: [...c.deroule, temps] };
}

/** Déplacer un temps d'un cran (`delta` -1 = plus haut, +1 = plus bas) ; hors limites, rien ne bouge. */
export function deplacerTemps(c: ContenuProposition, cle: string, delta: -1 | 1): ContenuProposition {
  const i = c.deroule.findIndex((t) => t.cle === cle);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= c.deroule.length) return c;
  const liste = [...c.deroule];
  [liste[i], liste[j]] = [liste[j], liste[i]];
  return { ...c, deroule: liste };
}

export function retirerTemps(c: ContenuProposition, cle: string): ContenuProposition {
  return { ...c, deroule: c.deroule.filter((t) => t.cle !== cle) };
}

export function changerTemps(c: ContenuProposition, cle: string, patch: Partial<Temps>): ContenuProposition {
  return { ...c, deroule: c.deroule.map((t) => (t.cle === cle ? { ...t, ...patch } : t)) };
}

export function changerAmbiance(c: ContenuProposition, cle: string, patch: Partial<Ambiance>): ContenuProposition {
  return { ...c, ambiances: c.ambiances.map((a) => (a.cle === cle ? { ...a, ...patch } : a)) };
}

/** Ce que tape l'atelier dans « pages » : vide = pas encore dit (`null`), des chiffres = le nombre, le reste ne s'écrit pas (`undefined`). */
export function pagesDeSaisie(v: string): number | null | undefined {
  const t = v.trim();
  if (t === "") return null;
  return /^\d{1,3}$/.test(t) ? Number(t) : undefined;
}

/* ─────────────────────────── les erreurs, près des champs ─────────────────────────── */

export type ErreursPlacees = {
  titre: string[];
  couvertures: string[];
  /** Par rang (1, 2, 3) dans les ambiances. */
  ambiances: Record<number, string[]>;
  /** Par rang (1 à 8) dans le déroulé. */
  temps: Record<number, string[]>;
  /** Tout ce qui n'a pas de champ à nommer (une palette disparue, une photo retirée de l'édition). */
  autres: string[];
};

/**
 * Les phrases d'erreur de la route (« Le titre : 22 caractères au plus. », « Le temps 2 : un nombre de
 * pages… », « L'ambiance 1 : la palette n'est pas reconnue. ») rangées près du champ qu'elles nomment.
 * Ce que la phrase ne nomme pas reste en bas (`autres`) : rien ne se perd.
 */
export function placerErreurs(erreurs: readonly string[]): ErreursPlacees {
  const r: ErreursPlacees = { titre: [], couvertures: [], ambiances: {}, temps: {}, autres: [] };
  for (const e of erreurs) {
    const rang = /(\d+)/.exec(e)?.[1];
    if (/^Le titre\b/.test(e)) r.titre.push(e);
    else if (/^Les couvertures\b/.test(e)) r.couvertures.push(e);
    else if (rang && /^(Le nom de l'ambiance|L'ambiance) \d+/.test(e)) (r.ambiances[Number(rang)] ??= []).push(e);
    else if (rang && /^(Le temps|Le nom du temps|Le repère du temps|La phrase du temps) \d+/.test(e)) (r.temps[Number(rang)] ??= []).push(e);
    else r.autres.push(e);
  }
  return r;
}

export const AUCUNE_ERREUR: ErreursPlacees = { titre: [], couvertures: [], ambiances: {}, temps: {}, autres: [] };
