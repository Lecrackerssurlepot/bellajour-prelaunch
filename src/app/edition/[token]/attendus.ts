/* Le nombre de contenus que l'atelier attend encore du client (pastille de « Documents » dans le menu).
   Une seule lecture légère : les TYPES déjà reçus, sans signer aucun fichier. Une demande est reçue dès
   qu'un envoi de son type existe (un envoi remplacé garde le même type). Une lecture ratée dit 0 : la
   pastille manque, jamais le layout. */

import { lireDemandes } from "@/lib/collectif/demandes";
import { makeSupabase } from "@/lib/supabase";

export async function compterAttendus(edition: { id: string; contenus_demandes: unknown }): Promise<number> {
  const demandes = lireDemandes(edition.contenus_demandes);
  if (!demandes.length) return 0;
  try {
    const { data, error } = await makeSupabase().from("collectif_contenus").select("type").eq("edition_id", edition.id).limit(500);
    if (error) return 0;
    const recus = new Set((data ?? []).map((l: { type: string }) => l.type));
    return demandes.filter((d) => !recus.has(d.cle)).length;
  } catch {
    return 0;
  }
}
