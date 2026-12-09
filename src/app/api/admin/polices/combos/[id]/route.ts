/** PATCH /api/admin/polices/combos/[id] : { nom?, niveaux?, note?, etat? }. Le code ne change jamais. */

import { NextResponse } from "next/server";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { estUuid, lireNiveaux } from "@/lib/polices/regles";
import { ERREUR_MIGRATION_POLICES, tablePolicesAbsente } from "@/lib/polices/serveur";
import { makeSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return NextResponse.json({ error: "non_authentifie" }, { status: 401 });
  const { id } = await params;
  if (!estUuid(id)) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  let c: Record<string, unknown>;
  try {
    c = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const patch: Record<string, unknown> = {};
  if ("nom" in c) {
    const nom = typeof c.nom === "string" ? c.nom.trim() : "";
    if (!nom || nom.length > 60) return NextResponse.json({ error: "nom_invalide" }, { status: 400 });
    patch.nom = nom;
  }
  if ("niveaux" in c) {
    const n = lireNiveaux(c.niveaux);
    if (!n) return NextResponse.json({ error: "niveaux_invalides" }, { status: 400 });
    patch.niveaux = n;
  }
  if ("note" in c) patch.note = typeof c.note === "string" && c.note.trim() ? c.note.trim().slice(0, 300) : null;
  if ("etat" in c) {
    if (c.etat !== "actif" && c.etat !== "archive") return NextResponse.json({ error: "etat_invalide" }, { status: 400 });
    patch.etat = c.etat;
  }
  if (Object.keys(patch).length === 0) return NextResponse.json({ error: "rien_a_changer" }, { status: 400 });
  const r = await makeSupabase().from("combos").update({ ...patch, maj_le: new Date().toISOString() }).eq("id", id).select("id, code, nom, niveaux, note, etat, cree_le").maybeSingle();
  if (r.error) {
    if (tablePolicesAbsente(r.error.code)) return NextResponse.json({ error: ERREUR_MIGRATION_POLICES }, { status: 503 });
    return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
  }
  if (!r.data) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  return NextResponse.json({ ok: true, combo: r.data });
}
