/**
 * La dernière retouche du magazine de chaque dossier (`mises_en_page.modifie_le`).
 *
 * Décision de Mathias, 01/01/2027 : « un magazine retouché depuis moins de
 * 90 jours garde son dossier ouvert, pour tous ». Composer dans l'éditeur
 * n'écrit rien sur `numeros` : sans cette lecture, la rétention a refermé un
 * dossier (31/12/2026) au lendemain d'une retouche.
 *
 * Deux appelants, une seule lecture, pour que le préavis M10 et l'effacement
 * ne divergent jamais : `lireJalons` (mails.ts) et `planAbandons`
 * (retentionAbandons.ts).
 *
 * ⚠️ LÈVE sur une panne : croire « aucune retouche » effacerait un magazine en
 * cours. Seule la table absente (migration 20261027) rend une map vide.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { tableAbsente } from "./effacerLecture";

export async function lireRetouchesMagazine(supabase: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const par = new Map<string, string>();
  if (!ids.length) return par;

  const { data, error } = await supabase
    .from("mises_en_page")
    .select("numero_id, modifie_le")
    .in("numero_id", ids)
    .order("modifie_le", { ascending: true })
    .returns<Array<{ numero_id: string; modifie_le: string }>>();
  if (error) {
    if (tableAbsente(error.code)) return par;
    throw new Error(`Lecture des retouches de magazine échouée : ${error.code} ${error.message}`);
  }

  /* Trié croissant, on écrase : la dernière vue est la plus récente. */
  for (const m of data ?? []) par.set(m.numero_id, m.modifie_le);
  return par;
}
