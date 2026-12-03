/**
 * L'APERÇU CLIENT, la partie PURE (01/12/2026) : quelles couvertures, quelles doubles, combien de pages, et le corps de la
 * seule requête que ce lot peut envoyer au dossier : la VÉRIFICATION (`verifier: true`).
 *
 * ⚠️ GARDE-FOU. Le vrai envoi (`publier_apercu` sans `verifier`, qui envoie le mail M3 à un vrai client) et `corriger_apercu` réel
 * (qui écrit `numeros`) restent le clic humain du panneau de l'atelier. Ce module ne sait fabriquer qu'UN corps : `corpsVerification`,
 * dont le type fixe `verifier: true`. Le harnais (`verif-mep-apercu.ts`) lit les sources et refuse tout autre appel à la route.
 *
 * Module pur : ni React, ni réseau.
 */

import { couvertureDe } from "@/lib/mise-en-page/editeur/outils";
import { aDerniere, templateParId, type Magazine } from "@/lib/mise-en-page/magazine";
import type { Couverture } from "@/lib/mise-en-page/couverture";
import { gabaritDuModele } from "@/lib/mise-en-page/couverture";
import { couverturesProposeesDe } from "@/lib/mise-en-page/sauvegarde";
import { etiquettesDe, type NiveauGraphique } from "@/lib/mise-en-page/etiquettes";
import { PAGES_AUTORISEES, PAGES_MAX, PAGES_MIN, PAS_PAGES } from "@/lib/atelier/grille";

/** Miroirs de `MAX_PLANCHES` et `MAX_DOUBLES` (`src/lib/atelier/apercu.ts` tire R2 : on ne l'importe pas côté navigateur). Le harnais les compare. */
export const MAX_COUVERTURES_APERCU = 3;
export const MAX_DOUBLES_APERCU = 5;
/** La route et ses deux seules actions d'aperçu. */
export const ROUTE_TRANSITION = "/api/admin/atelier/transition";
export type ActionVerifiable = "publier_apercu" | "corriger_apercu";

/** Largeur de l'image rendue : de quoi servir 1600 px nets. */
export const LARGEUR_IMAGE_PX = 2400;
/** Définition des photos découpées pour l'aperçu (le PDF d'impression en prend 300) : 2400 px sur 426 mm font 143 dpi. */
export const DPI_APERCU = 170;
export const QUALITE_JPEG_APERCU = 0.9;

/* ───────────── les couvertures ───────────── */

export type CouvertureAMontrer = { cle: string; couverture: Couverture; active: boolean; duClient: boolean; nom: string };

/**
 * L'active puis les proposées, trois au plus, la couverture du CLIENT en premier (le gabarit du modèle qu'il a choisi à la commande),
 * sinon l'active. Ordre stable. Sans couverture posée, aucune.
 */
export function couverturesDeLApercu(m: Magazine, modeleClient: string | null | undefined, nomDe: (c: Couverture) => string): CouvertureAMontrer[] {
  if (!m.couverture) return [];
  const gabaritClient = gabaritDuModele(modeleClient);
  const toutes = [couvertureDe(m), ...couverturesProposeesDe(m)].slice(0, MAX_COUVERTURES_APERCU).map((couverture, i): CouvertureAMontrer => ({
    cle: `c${i}`, couverture, active: i === 0, duClient: !!gabaritClient && couverture.templateId === gabaritClient, nom: nomDe(couverture),
  }));
  const client = toutes.find((x) => x.duClient);
  return client ? [client, ...toutes.filter((x) => x !== client)] : toutes;
}

/* ───────────── les doubles ───────────── */

export type DoubleAMontrer = { cle: string; plancheId: string; index: number; libelle: string; niveau: NiveauGraphique };

/** Les planches qui montrent deux pages : ni la page seule du début, ni la dernière page seule. */
function estDouble(m: Magazine, i: number): boolean {
  if (i === 0) return false;
  if (aDerniere(m) && i === m.planches.length - 1) return false;
  return true;
}

const niveauDe = (id: string | undefined): NiveauGraphique => {
  const t = id ? templateParId(id) : null;
  return t ? etiquettesDe(t).niveau : 1;
};

/** Les doubles qu'on peut montrer : posées avec au moins une photo, dans l'ordre du magazine, avec leur niveau graphique. */
export function doublesDeLApercu(m: Magazine): DoubleAMontrer[] {
  const sortie: DoubleAMontrer[] = [];
  m.planches.forEach((p, i) => {
    if (!estDouble(m, i)) return;
    const dispo = p.mode === "double" ? [p.double] : [p.gauche, p.droite];
    const posee = dispo.some((d) => !!d && d.photos.some((a) => !!a.photoId));
    if (!posee) return;
    const niveau = Math.max(...dispo.map((d) => niveauDe(d?.templateId))) as NiveauGraphique;
    sortie.push({ cle: p.id, plancheId: p.id, index: i, libelle: `p. ${2 * i} et ${2 * i + 1}`, niveau });
  });
  return sortie;
}

/** Les doubles pré-cochées : celles de plus haut niveau graphique, `MAX_DOUBLES_APERCU` au plus, rendues dans l'ordre du magazine. */
export function doublesPreCochees(doubles: readonly DoubleAMontrer[]): string[] {
  const rangees = doubles.map((d, rang) => ({ d, rang })).sort((a, b) => b.d.niveau - a.d.niveau || a.rang - b.rang).slice(0, MAX_DOUBLES_APERCU);
  return rangees.sort((a, b) => a.rang - b.rang).map((x) => x.d.cle);
}

/* ───────────── le nombre de pages ───────────── */

export type VerdictPages = { ok: true; pages: number } | { ok: false; pages: number; message: string };

/** Le nombre de pages de l'éditeur, dans la grille (24 à 60, de deux en deux) ou refusé en clair. */
export function verdictPages(pages: number): VerdictPages {
  if (Number.isInteger(pages) && PAGES_AUTORISEES.includes(pages)) return { ok: true, pages };
  return { ok: false, pages, message: `${pages} pages : hors grille (${PAGES_MIN} à ${PAGES_MAX}, de ${PAS_PAGES} en ${PAS_PAGES})` };
}

/* ───────────── la vérification, et rien d'autre ───────────── */

export type CorpsVerification = {
  token: string;
  action: ActionVerifiable;
  saisie: { nb_pages: number; apercu_plats: string[]; apercu_doubles: string[] };
  /** Le type le fixe : `true`, jamais une variable. */
  verifier: true;
};

/** LE seul corps que ce lot envoie à la route de transition. */
export function corpsVerification(token: string, action: ActionVerifiable, nbPages: number, plats: readonly string[], doubles: readonly string[]): CorpsVerification {
  return {
    token, action,
    saisie: { nb_pages: nbPages, apercu_plats: plats.slice(0, MAX_COUVERTURES_APERCU), apercu_doubles: doubles.slice(0, MAX_DOUBLES_APERCU) },
    verifier: true,
  };
}

/** Un corps est-il une vérification d'aperçu (et seulement cela) ? Sert au harnais et au dernier regard avant l'envoi. */
export function estUneVerification(corps: unknown): boolean {
  if (!corps || typeof corps !== "object") return false;
  const c = corps as Record<string, unknown>;
  return c.verifier === true && (c.action === "publier_apercu" || c.action === "corriger_apercu");
}

/** L'adresse de la page du client en mode brouillon (lue avec le cookie de l'atelier, sans rien publier). */
export const adresseBrouillon = (token: string): string => `/numero/${token}?brouillon=1`;

/** Le nom d'un fichier de l'aperçu, pour l'archive téléchargée. */
export const nomFichierApercu = (genre: "couverture" | "double", rang: number): string => `${genre}-${rang + 1}.jpg`;
