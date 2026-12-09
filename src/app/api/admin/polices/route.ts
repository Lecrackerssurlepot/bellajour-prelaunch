/**
 * GET  /api/admin/polices : la bibliothèque (polices et combos).
 * POST /api/admin/polices?licence=<json> : dépose un fichier de police (corps = les
 *      octets TTF ou OTF). Passe par le serveur, pas en PUT signé : le CORS de R2
 *      n'accepte pas tous les postes de l'atelier, et une police tient sous 4 Mo.
 * Migration : 20261209_polices_combos.sql (sans elle : 503 migration_polices_absente).
 */

import { NextResponse } from "next/server";
import { prenomDe } from "@/lib/admin-auth";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { creerPlafond } from "@/lib/compte/garde";
import { lireLicence, MAX_OCTETS_POLICE } from "@/lib/polices/regles";
import { deposerPolice, ERREUR_MIGRATION_POLICES, lireBibliotheque } from "@/lib/polices/serveur";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const plafond = creerPlafond(60);

export async function GET(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return NextResponse.json({ error: "non_authentifie" }, { status: 401 });
  const b = await lireBibliotheque();
  if (!b.ok) {
    if (b.absente) return NextResponse.json({ error: ERREUR_MIGRATION_POLICES }, { status: 503 });
    return NextResponse.json({ error: "lecture_impossible" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, polices: b.polices, combos: b.combos });
}

export async function POST(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return NextResponse.json({ error: "non_authentifie" }, { status: 401 });
  if (plafond(request)) return NextResponse.json({ error: "trop_de_demandes" }, { status: 429 });

  let licenceBrute: unknown = {};
  const q = new URL(request.url).searchParams.get("licence");
  if (q) {
    try {
      licenceBrute = JSON.parse(q);
    } catch {
      return NextResponse.json({ error: "licence_illisible" }, { status: 400 });
    }
  }
  const licence = lireLicence(licenceBrute);
  if (!licence) return NextResponse.json({ error: "licence_illisible" }, { status: 400 });

  const annonce = Number(request.headers.get("content-length") ?? "0");
  if (annonce > MAX_OCTETS_POLICE) return NextResponse.json({ error: "trop_lourde" }, { status: 413 });
  const octets = new Uint8Array(await request.arrayBuffer());
  if (octets.byteLength === 0) return NextResponse.json({ error: "vide" }, { status: 400 });
  if (octets.byteLength > MAX_OCTETS_POLICE) return NextResponse.json({ error: "trop_lourde" }, { status: 413 });

  const r = await deposerPolice(octets, "depot", licence, prenomDe(qui));
  if (!r.ok) return NextResponse.json({ error: r.erreur, message: r.message }, { status: r.statut });
  return NextResponse.json({ ok: true, police: r.police, deja: r.deja });
}
