/**
 * LES DOSSIERS D'ESSAI — 02/12/2026.
 *
 * La base est COMMUNE au local, aux préversions et à la production. Le 01/12,
 * un paiement d'essai fait en local (mails coupés par `ATELIER_MAILS_COUPES`)
 * a laissé un M3 « en échec » : la relève de PRODUCTION l'a repris le
 * lendemain et un VRAI mail est parti. L'interrupteur coupait l'envoi local,
 * pas ce que la production en ferait ensuite.
 *
 * La règle : un dossier dont un envoi a été COUPÉ est un dossier d'essai. On
 * l'écrit une fois au journal (`dossier_essai`), et la production ne lui
 * écrit plus jamais d'elle-même : la relève le saute, le rattrapage de M4 ne
 * le voit pas, et l'effacement des abandons le referme sans préavis (comme un
 * archivé : il n'y a personne à prévenir).
 *
 * Pourquoi le journal et pas une colonne : aucune migration, et la trace dit
 * QUAND et POURQUOI le dossier est devenu un essai.
 *
 * ⚠️ Revers assumé : un VRAI dossier touché depuis une machine aux mails
 * coupés ne reçoit plus de relance automatique. Ça se voit dans son journal
 * (« dossier d'essai »), et c'est le sens prudent : mieux vaut un mail en
 * moins, visible, qu'un mail parti à une vraie personne pendant un test.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

/** Le type de la ligne de journal qui marque un dossier d'essai. */
export const EVT_DOSSIER_ESSAI = "dossier_essai";

/**
 * Les identifiants des dossiers d'essai. Lecture tolérante : une panne rend
 * un ensemble VIDE et le dit dans les logs (la relève continue comme avant).
 */
export async function lireIdsEssai(supabase: SupabaseClient): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("evenements")
    .select("numero_id")
    .eq("type", EVT_DOSSIER_ESSAI)
    .returns<Array<{ numero_id: string | null }>>();
  if (error) {
    console.error("[atelier/essai] lecture des dossiers d'essai échouée", error.code, error.message);
    return new Set();
  }
  return new Set((data ?? []).map((d) => d.numero_id).filter((id): id is string => Boolean(id)));
}
