/**
 * La Lecture gardée d'un dossier (`mep_lectures`, D8) DÉCRIT les photos d'un client : elle suit leur sort (16/12/2026).
 * Appelée par les deux effacements, `retentionLivres.ts` (90 jours après la livraison) et `retentionAbandons.ts`, AVANT leur marqueur :
 * un refus arrête le dossier et le passage suivant reprend. Sans la table (migration 20261216), il n'y a rien à effacer.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

/** PostgreSQL et PostgREST ne disent pas « table inconnue » avec le même code. */
export const tableAbsente = (code: string | null | undefined): boolean => code === "42P01" || code === "PGRST205";

/** `null` : effacée, ou rien à effacer. Sinon l'erreur, à remonter. */
export async function effacerLectureGardee(supabase: SupabaseClient, numeroId: string): Promise<{ code: string; message: string } | null> {
  const { error } = await supabase.from("mep_lectures").delete().eq("numero_id", numeroId);
  return error && !tableAbsente(error.code) ? { code: error.code, message: error.message } : null;
}
