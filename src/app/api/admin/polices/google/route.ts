/**
 * POST /api/admin/polices/google : { nom, graisses: number[], italique: boolean, licence }.
 * Rapatrie les facettes demandées depuis Google Fonts (TrueType, fonts.gstatic.com
 * seulement) et les dépose comme un fichier envoyé à la main. Aucune donnée de
 * l'atelier ne part chez Google : le nom de la famille, rien d'autre.
 */

import { NextResponse } from "next/server";
import { prenomDe } from "@/lib/admin-auth";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { creerPlafond } from "@/lib/compte/garde";
import { adresseCssGoogle, facettesDuCss, lireLicence, MAX_OCTETS_POLICE, nomGoogleValide } from "@/lib/polices/regles";
import { deposerPolice, type PoliceVue } from "@/lib/polices/serveur";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const plafond = creerPlafond(20);

export async function POST(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return NextResponse.json({ error: "non_authentifie" }, { status: 401 });
  if (plafond(request)) return NextResponse.json({ error: "trop_de_demandes" }, { status: 429 });

  let c: Record<string, unknown>;
  try {
    c = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const nom = typeof c.nom === "string" ? c.nom : "";
  if (!nomGoogleValide(nom)) return NextResponse.json({ error: "nom_invalide" }, { status: 400 });
  const graisses = Array.isArray(c.graisses) ? [...new Set(c.graisses.map(Number))].filter((g) => Number.isInteger(g) && g >= 100 && g <= 900 && g % 100 === 0) : [];
  if (graisses.length === 0 || graisses.length > 9) return NextResponse.json({ error: "graisses_invalides" }, { status: 400 });
  const licence = lireLicence(c.licence ?? {});
  if (!licence) return NextResponse.json({ error: "licence_illisible" }, { status: 400 });

  const css = await fetch(adresseCssGoogle(nom, graisses, c.italique === true), { headers: { "User-Agent": "curl/8" } });
  if (css.status === 400) return NextResponse.json({ error: "famille_inconnue", message: `Google Fonts ne connaît pas « ${nom.trim()} ».` }, { status: 404 });
  if (!css.ok) return NextResponse.json({ error: "google_indisponible" }, { status: 502 });
  const facettes = facettesDuCss(await css.text());
  if (facettes.length === 0) return NextResponse.json({ error: "famille_inconnue", message: "Aucune facette TrueType rendue." }, { status: 404 });

  const deposees: PoliceVue[] = [];
  const refus: string[] = [];
  for (const f of facettes) {
    const r = await fetch(f.url);
    if (!r.ok) { refus.push(`${f.graisse}${f.italique ? " italique" : ""} : téléchargement impossible`); continue; }
    const octets = new Uint8Array(await r.arrayBuffer());
    if (octets.byteLength > MAX_OCTETS_POLICE) { refus.push(`${f.graisse} : trop lourde`); continue; }
    const d = await deposerPolice(octets, "google", licence, prenomDe(qui));
    if (!d.ok) {
      if (d.statut === 503) return NextResponse.json({ error: d.erreur }, { status: 503 });
      refus.push(`${f.graisse}${f.italique ? " italique" : ""} : ${d.message ?? d.erreur}`);
      continue;
    }
    deposees.push(d.police);
  }
  return NextResponse.json({ ok: true, polices: deposees, refus });
}
