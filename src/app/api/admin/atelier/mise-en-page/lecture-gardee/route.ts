/**
 * /api/admin/atelier/mise-en-page/lecture-gardee : la dernière Lecture d'un dossier, gardée sur le serveur (D8, 16/12/2026).
 *   GET ?cle=dossier:<token> : { ok, lecture | null, garde } ; `garde: false` = la table n'existe pas encore (migration 20261216).
 *   PUT { cle, lecture } : remplace la ligne du dossier. La lecture est RELUE par le module pur ; rien d'inconnu n'entre en base.
 * Dossiers de particuliers seulement. Sans la table : rien ne casse, l'écran garde la lecture dans le navigateur, comme avant.
 */

import { NextResponse } from "next/server";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { makeSupabase } from "@/lib/supabase";
import { TAILLE_MAX_LECTURE_IA, lireLectureIA } from "@/lib/mise-en-page/editeur/lectureIA";
import { estCleDossier } from "@/lib/mise-en-page/editeur/lireLesPhotos";
import { tableAbsente } from "@/lib/atelier/effacerLecture";
import { SANS_CACHE, lireCorpsBorne, refus, refusCorps } from "../magazines/commun";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Un dossier dont les photos sont effacées n'a plus de lecture : rien à rendre, et un vieux navigateur ne peut pas la remettre. */
async function dossier(cle: unknown): Promise<string | null> {
  if (typeof cle !== "string" || !estCleDossier(cle) || cle.length > 120) return null;
  const { data } = await makeSupabase().from("numeros").select("id, anonymise_le, photos_supprimees_le").eq("token", cle.slice("dossier:".length))
    .maybeSingle<{ id: string; anonymise_le: string | null; photos_supprimees_le: string | null }>();
  return data && !data.anonymise_le && !data.photos_supprimees_le ? data.id : null;
}

export async function GET(request: Request) {
  if (!(await quiEstConnecteRequete(request))) return refus(401, "non_authentifie");
  const id = await dossier(new URL(request.url).searchParams.get("cle"));
  if (!id) return refus(404, "introuvable");
  const { data, error } = await makeSupabase().from("mep_lectures").select("lecture").eq("numero_id", id).maybeSingle<{ lecture: unknown }>();
  if (error && tableAbsente(error.code)) return NextResponse.json({ ok: true, lecture: null, garde: false }, { headers: SANS_CACHE });
  if (error) return refus(500, "lecture_illisible");
  const l = data ? lireLectureIA(data.lecture) : null;
  return NextResponse.json({ ok: true, lecture: l?.ok ? l.lecture : null, garde: true }, { headers: SANS_CACHE });
}

export async function PUT(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return refus(401, "non_authentifie");
  const lu = await lireCorpsBorne(request, TAILLE_MAX_LECTURE_IA);
  if (!lu.ok) return refusCorps(lu.raison);
  const l = lireLectureIA(lu.corps.lecture);
  if (!l.ok || !l.lecture.fiches) return refus(400, l.ok ? "lecture_sans_fiches" : l.phrase);
  const id = await dossier(lu.corps.cle);
  if (!id) return refus(404, "introuvable");
  const { error } = await makeSupabase().from("mep_lectures").upsert({
    numero_id: id, lecture: l.lecture, photos: Object.keys(l.lecture.fiches.photos).length, dollars: l.lecture.lecture?.dollars ?? 0, maj_le: new Date().toISOString(), par: typeof qui === "string" ? qui : null,
  });
  if (error && tableAbsente(error.code)) return NextResponse.json({ ok: true, garde: false }, { headers: SANS_CACHE });
  if (error) return refus(500, "ecriture_impossible");
  return NextResponse.json({ ok: true, garde: true }, { headers: SANS_CACHE });
}
