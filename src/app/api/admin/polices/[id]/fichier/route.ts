/**
 * GET /api/admin/polices/[id]/fichier : les octets de la police, servis depuis R2 par
 * le site lui-même (même origine : la CSP `font-src 'self'` les accepte, aucun lien
 * R2 signé ne circule). Atelier seulement ; une police archivée se sert encore
 * (un essai ancien doit se relire).
 */

import { NextResponse } from "next/server";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { lireObjet } from "@/lib/atelier/r2";
import { estUuid, TYPE_MIME } from "@/lib/polices/regles";
import { lirePolice } from "@/lib/polices/serveur";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return new NextResponse(null, { status: 401 });
  const { id } = await params;
  if (!estUuid(id)) return new NextResponse(null, { status: 404 });
  const { ligne } = await lirePolice(id);
  if (!ligne) return new NextResponse(null, { status: 404 });
  try {
    const octets = await lireObjet(ligne.fichier_cle);
    return new NextResponse(Buffer.from(octets), {
      headers: {
        "Content-Type": TYPE_MIME[ligne.format],
        "Content-Length": String(octets.byteLength),
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (e) {
    console.error("[polices] fichier illisible", ligne.fichier_cle, (e as Error)?.message);
    return new NextResponse(null, { status: 502 });
  }
}
