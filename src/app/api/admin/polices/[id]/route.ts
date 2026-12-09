/**
 * PATCH /api/admin/polices/[id] : { licence?, etat? }. La licence décide de l'usage
 * (client ou essai) ; archiver retire la police des choix sans rien effacer.
 */

import { NextResponse } from "next/server";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { estUuid, lireLicence } from "@/lib/polices/regles";
import { ERREUR_MIGRATION_POLICES, lirePolice, tablePolicesAbsente, vuePolice, type LignePolice } from "@/lib/polices/serveur";
import { makeSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return NextResponse.json({ error: "non_authentifie" }, { status: 401 });
  const { id } = await params;
  if (!estUuid(id)) return NextResponse.json({ error: "introuvable" }, { status: 404 });

  let corps: Record<string, unknown>;
  try {
    corps = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const patch: Record<string, unknown> = {};
  if ("licence" in corps) {
    const l = lireLicence(corps.licence);
    if (!l) return NextResponse.json({ error: "licence_illisible" }, { status: 400 });
    patch.licence_type = l.type;
    patch.licence_nom = l.nom;
    patch.licence_preuve = l.preuve;
  }
  if ("etat" in corps) {
    if (corps.etat !== "actif" && corps.etat !== "archive") return NextResponse.json({ error: "etat_invalide" }, { status: 400 });
    patch.etat = corps.etat;
  }
  if (Object.keys(patch).length === 0) return NextResponse.json({ error: "rien_a_changer" }, { status: 400 });

  const avant = await lirePolice(id);
  if (avant.code) {
    if (tablePolicesAbsente(avant.code)) return NextResponse.json({ error: ERREUR_MIGRATION_POLICES }, { status: 503 });
    return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
  }
  if (!avant.ligne) return NextResponse.json({ error: "introuvable" }, { status: 404 });

  const r = await makeSupabase()
    .from("polices")
    .update({ ...patch, maj_le: new Date().toISOString() })
    .eq("id", id)
    .select("id, famille, graisse, italique, format, fichier_cle, octets, empreinte, source, licence_type, licence_nom, licence_preuve, mesures, etat, cree_le, cree_par")
    .single();
  if (r.error) return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
  return NextResponse.json({ ok: true, police: vuePolice(r.data as unknown as LignePolice) });
}
