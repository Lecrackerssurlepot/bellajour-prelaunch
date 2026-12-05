/**
 * La passe QUOTIDIENNE de rétention des particuliers (01/12/2026). Module À
 * EFFETS (Supabase, R2, service key) : serveur seulement. Modèle : la fin de
 * conservation des éditions (`collectif/retentionServeur.ts`).
 *
 * Appelée en `after()` par la relève (`/api/atelier/mails/relever`), APRÈS sa
 * réponse, aucun cron de plus. Elle tient deux promesses écrites :
 * 1. LIVRÉS (politique de confidentialité §7) : les photos téléversées
 *    effacées 90 jours après la livraison (`retentionLivres.ts` : la reprise,
 *    puis `effacerDossierLivre`, au plus `RETENTION_AUTO_MAX_LIVRES`) ; le
 *    fichier HD reste 10 ans. Sans la colonne `photos_supprimees_le`
 *    (migration 20261024), elle REFUSE et le dit dans le journal Vercel.
 * 2. ABANDONNÉS (CGV 4bis.2) : les dossiers jamais payés refermés 90 jours
 *    après, préavis M10 parti depuis 7 jours (`retentionAbandons.ts`, au plus
 *    `RETENTION_AUTO_MAX_ABANDONS`). Sans `anonymise_le`, elle REFUSE.
 *
 * ⚠️ COUPÉE PAR DÉFAUT : sans `ATELIER_RETENTION_AUTO` ouvert (même lecture
 * que `COLLECTIF_RETENTION_AUTO` : « 1 », « true », « oui »… ; absent, vide ou
 * incompris = coupé, l'incompris se crie), elle rend `null` SANS LIRE LA BASE.
 * L'ouvrir est un geste de Mathias, sur Vercel.
 *
 * Bornée par l'échéance de la relève (`ECHEANCE_RELEVE_MS`, sous `maxDuration`)
 * : vérifiée avant chaque dossier et avant chaque objet du coffre. Journalisée
 * (`par: "auto"`). NE LÈVE JAMAIS : chaque moitié a son propre filet, une
 * panne de l'une n'empêche pas l'autre et ne touche jamais la relève.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { lireInterrupteur } from "@/lib/collectif/interrupteur";
import {
  RETENTION_AUTO_MAX_ABANDONS,
  RETENTION_AUTO_MAX_LIVRES,
  verdictRetentionLivre,
} from "./retention";
import {
  COFFRE_LIVRE_REEL,
  effacerDossierLivre,
  lireDossiersLivres,
  lireLivraisons,
  reprendreLivres,
  type BilanRepriseLivre,
  type CoffreLivre,
} from "./retentionLivres";
import { COFFRE_ABANDONS_REEL, planAbandons, refermerDossier, type CoffreAbandons } from "./retentionAbandons";

/* ─────────────────────────────── l'interrupteur ─────────────────────────────── */

export const VAR_ATELIER_RETENTION_AUTO = "ATELIER_RETENTION_AUTO";

export function atelierRetentionAutoOuverte(env: Record<string, string | undefined> = process.env): boolean {
  const lu = lireInterrupteur(env[VAR_ATELIER_RETENTION_AUTO]);
  if (lu.incompris) {
    console.error(`[atelier/retention] ${VAR_ATELIER_RETENTION_AUTO}="${env[VAR_ATELIER_RETENTION_AUTO]}" n'est ni oui ni non : la rétention automatique reste coupée.`);
  }
  return lu.ouvert;
}

/* ─────────────────────────────── les deux moitiés ─────────────────────────────── */

export type BilanLivres =
  | { statut: "colonne_absente" }
  | { statut: "illisible" }
  | { statut: "fait"; reprise: BilanRepriseLivre | null; candidats: number; effaces: number; refuses: number; objets: number; restes: number };

export type BilanAbandons =
  | { statut: "colonne_absente" }
  | { statut: "illisible" }
  | { statut: "fait"; candidats: number; refermes: number; rates: number; objets: number };

async function passeLivres(supabase: SupabaseClient, jusqua: number, maintenant: Date, coffre: CoffreLivre): Promise<BilanLivres> {
  try {
    const lu = await lireDossiersLivres(supabase, null);
    if (!lu.ok) {
      console.error("[atelier/retention] livrés : lecture échouée", lu.code ?? "");
      return { statut: "illisible" };
    }
    if (!lu.colonnePosee) {
      console.warn("[atelier/retention] livrés : REFUS, la colonne numeros.photos_supprimees_le manque (migration 20261024_atelier_retention_livres.sql non appliquée) ; aucun dossier livré effacé");
      return { statut: "colonne_absente" };
    }
    const reprise = await reprendreLivres(supabase, jusqua, maintenant, coffre);
    const livraisons = await lireLivraisons(supabase, lu.dossiers.map((d) => d.id));
    if (!livraisons) return { statut: "illisible" };
    /* La plus ancienne livraison d'abord. Le verdict est refait par `effacerDossierLivre` sur une relecture. */
    const candidats = lu.dossiers
      .map((d) => ({ d, v: verdictRetentionLivre(d, livraisons.get(d.id), maintenant) }))
      .filter((x) => x.v.effacable)
      .sort((a, b) => (b.v.jours ?? 0) - (a.v.jours ?? 0))
      .slice(0, RETENTION_AUTO_MAX_LIVRES);
    const bilan = { statut: "fait" as const, reprise, candidats: candidats.length, effaces: 0, refuses: 0, objets: 0, restes: 0 };
    for (const c of candidats) {
      if (Date.now() >= jusqua) break;
      const r = await effacerDossierLivre(supabase, c.d.id, { maintenant, coffre, jusqua, par: "auto" });
      if (r.statut === "efface") {
        bilan.effaces++;
        bilan.objets += r.objets;
        bilan.restes += r.restes;
      } else if (r.statut !== "epargne") {
        bilan.refuses++;
        console.error("[atelier/retention] livrés : dossier non effacé", c.d.id, r.statut, "etape" in r ? r.etape : "", "code" in r ? (r.code ?? "") : "");
      }
    }
    return bilan;
  } catch (err) {
    console.error("[atelier/retention] livrés : exception", (err as Error)?.message);
    return { statut: "illisible" };
  }
}

async function passeAbandons(supabase: SupabaseClient, jusqua: number, maintenant: Date, coffre: CoffreAbandons): Promise<BilanAbandons> {
  try {
    if (Date.now() >= jusqua) return { statut: "fait", candidats: 0, refermes: 0, rates: 0, objets: 0 };
    const plan = await planAbandons(supabase, maintenant);
    if (!plan.colonnePosee) {
      console.warn("[atelier/retention] abandonnés : REFUS, la colonne numeros.anonymise_le manque (migration 20260901_atelier_retention.sql) ; aucun dossier refermé");
      return { statut: "colonne_absente" };
    }
    /* Le plus ancien d'abord. */
    const candidats = [...plan.aRefermer].sort((a, b) => b.jours - a.jours).slice(0, RETENTION_AUTO_MAX_ABANDONS);
    const bilan = { statut: "fait" as const, candidats: candidats.length, refermes: 0, rates: 0, objets: 0 };
    for (const x of candidats) {
      if (Date.now() >= jusqua) break;
      const r = await refermerDossier(supabase, x, { maintenant, par: "auto", coffre, jusqua });
      if (r.statut === "refermé") {
        bilan.refermes++;
        bilan.objets += r.effaces;
        for (const i of r.incidents) console.error("[atelier/retention] abandonnés : incident", x.d.id, i.quoi, i.code);
      } else {
        bilan.rates++;
        console.error("[atelier/retention] abandonnés : dossier non refermé", x.d.id, r.statut, r.statut === "coffre" ? r.echec : r.statut === "base" ? r.code : r.message);
      }
    }
    return bilan;
  } catch (err) {
    console.error("[atelier/retention] abandonnés : exception", (err as Error)?.message);
    return { statut: "illisible" };
  }
}

/* ─────────────────────────────── la passe ─────────────────────────────── */

export type BilanRetentionAtelier = { livres: BilanLivres; abandons: BilanAbandons };

/**
 * La passe quotidienne : les livrés, puis les abandonnés. `null` quand elle est
 * coupée (rien lu) ou sur une exception imprévue. Ne lève jamais.
 */
export async function retentionQuotidienneAtelier(
  supabase: SupabaseClient,
  jusqua: number,
  o: { maintenant?: Date; env?: Record<string, string | undefined>; coffreLivre?: CoffreLivre; coffreAbandons?: CoffreAbandons } = {},
): Promise<BilanRetentionAtelier | null> {
  try {
    if (!atelierRetentionAutoOuverte(o.env)) return null;
    const maintenant = o.maintenant ?? new Date();
    const livres = await passeLivres(supabase, jusqua, maintenant, o.coffreLivre ?? COFFRE_LIVRE_REEL);
    const abandons = await passeAbandons(supabase, jusqua, maintenant, o.coffreAbandons ?? COFFRE_ABANDONS_REEL);
    console.log("[atelier/retention]", JSON.stringify({ livres, abandons }));
    return { livres, abandons };
  } catch (err) {
    console.error("[atelier/retention] exception", (err as Error)?.message);
    return null;
  }
}
