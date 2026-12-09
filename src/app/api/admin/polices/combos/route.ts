/**
 * POST /api/admin/polices/combos : { nom, niveaux, note? } → un combo TC-xx.
 * Le code est attribué ici (le plus grand + 1, jamais réutilisé) ; un conflit
 * (deux créations au même instant) se rejoue une fois.
 */

import { NextResponse } from "next/server";
import { prenomDe } from "@/lib/admin-auth";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { codeSuivant, lireNiveaux, ROLES } from "@/lib/polices/regles";
import { ERREUR_MIGRATION_POLICES, tablePolicesAbsente } from "@/lib/polices/serveur";
import { makeSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return NextResponse.json({ error: "non_authentifie" }, { status: 401 });
  let c: Record<string, unknown>;
  try {
    c = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const nom = typeof c.nom === "string" ? c.nom.trim() : "";
  if (!nom || nom.length > 60) return NextResponse.json({ error: "nom_invalide" }, { status: 400 });
  const niveaux = lireNiveaux(c.niveaux);
  if (!niveaux) return NextResponse.json({ error: "niveaux_invalides" }, { status: 400 });
  const note = typeof c.note === "string" && c.note.trim() ? c.note.trim().slice(0, 300) : null;

  const sb = makeSupabase();
  const ids = [...new Set(ROLES.map((r) => niveaux[r].police_id))];
  const p = await sb.from("polices").select("id").in("id", ids);
  if (p.error) {
    if (tablePolicesAbsente(p.error.code)) return NextResponse.json({ error: ERREUR_MIGRATION_POLICES }, { status: 503 });
    return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
  }
  if ((p.data ?? []).length !== ids.length) return NextResponse.json({ error: "police_inconnue" }, { status: 400 });

  for (let essai = 0; essai < 2; essai++) {
    const codes = await sb.from("combos").select("code");
    if (codes.error) {
      if (tablePolicesAbsente(codes.error.code)) return NextResponse.json({ error: ERREUR_MIGRATION_POLICES }, { status: 503 });
      return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
    }
    const code = codeSuivant((codes.data ?? []).map((x) => (x as { code: string }).code));
    const ins = await sb.from("combos").insert({ code, nom, niveaux, note, cree_par: prenomDe(qui) }).select("id, code, nom, niveaux, note, etat, cree_le").single();
    if (!ins.error) return NextResponse.json({ ok: true, combo: ins.data });
    if (ins.error.code !== "23505") return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
  }
  return NextResponse.json({ error: "conflit" }, { status: 409 });
}
