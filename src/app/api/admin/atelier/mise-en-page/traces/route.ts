/**
 * /api/admin/atelier/mise-en-page/traces — la TRACE de chaque analyse (30/11/2026) : pourquoi la machine a posé, gardé en réserve ou
 * écarté chaque photo d'un dossier (`compositeur/trace.ts`).
 *
 * POST { cle, trace } : enregistre la trace d'une composition aboutie. Une ligne par composition (l'historique sert à comparer deux
 * versions des règles), jamais une mise à jour. GET ?cle=… : la dernière trace du projet, et la liste datée des précédentes (sans leur
 * contenu). `cle` est la clé d'écran du projet (`dossier:<token>`, `edition:<e>:<m>`, `libre:<id>`).
 *
 * Seule table écrite : `mep_instantanes` (migration 20261110, appliquée le 12/11), SANS migration neuve : `cle` y est un texte libre sans
 * contrainte ni unicité, `version` un texte libre, `contenu` un jsonb. La trace y vit sous `trace:` + la clé d'écran (`PREFIXE_CLE_TRACE`),
 * ce qui la sépare des instantanés d'export et sert l'index `mep_instantanes_cle_idx (cle, created_at desc)`. `mise_en_page_id` est
 * retrouvé au serveur depuis la clé quand la sauvegarde partagée existe (jamais cru du navigateur).
 * Aucun dossier, aucun mail, aucun état de magazine changé. La trace est relue (`lireTrace`), jamais crue du navigateur.
 * Sans la table : POST 503 `migration_mep_lecons_absente` (l'écran n'insiste pas, la composition n'en dépend pas), GET une trace nulle.
 */

import { NextResponse } from "next/server";
import { makeSupabase } from "@/lib/supabase";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { prenomDe } from "@/lib/admin-auth";
import { PREFIXE_CLE_TRACE, TRACE_OCTETS_MAX, cleEcranValide as cleTraceValide, lireTrace, versionColonneTrace } from "@/lib/mise-en-page/compositeur/trace";
import { SANS_CACHE, lireCorpsBorne, refus, refusCorps, tableMepAbsente } from "../magazines/commun";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ERREUR_TABLE_ABSENTE = "migration_mep_lecons_absente";
const MIGRATION = "supabase/migrations/20261110_mep_lecons.sql";
/** La trace (≤ 2,5 Mo) et l'enveloppe. */
const TAILLE_MAX = TRACE_OCTETS_MAX + 64 * 1024;
/** Les traces précédentes listées par le GET (dates seulement). */
const HISTORIQUE_MAX = 50;

/** La sauvegarde partagée du projet, quand elle existe (sinon null : la clé suffit). Jamais une exception. */
async function miseEnPageDe(sb: ReturnType<typeof makeSupabase>, cle: string): Promise<string | null> {
  try {
    if (cle.startsWith("dossier:")) {
      const { data: n } = await sb.from("numeros").select("id").eq("token", cle.slice("dossier:".length)).maybeSingle();
      if (!n?.id) return null;
      const { data } = await sb.from("mises_en_page").select("id").eq("numero_id", n.id).maybeSingle();
      return typeof data?.id === "string" ? data.id : null;
    }
    const e = /^edition:[0-9a-f-]{36}:([0-9a-f-]{36})$/i.exec(cle);
    if (e) {
      const { data } = await sb.from("mises_en_page").select("id").eq("magazine_id", e[1]).maybeSingle();
      return typeof data?.id === "string" ? data.id : null;
    }
  } catch { /* la clé suffit */ }
  return null;
}

export async function GET(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return refus(401, "non_authentifie");
  const cle = new URL(request.url).searchParams.get("cle");
  if (!cleTraceValide(cle)) return refus(400, "cle_invalide");
  try {
    const sb = makeSupabase();
    const { data, error } = await sb
      .from("mep_instantanes")
      .select("id, version, qui, created_at")
      .eq("cle", `${PREFIXE_CLE_TRACE}${cle}`)
      .order("created_at", { ascending: false })
      .limit(HISTORIQUE_MAX);
    if (error) {
      if (tableMepAbsente(error.code)) return NextResponse.json({ ok: true, trace: null, traces: [], migration: false }, { status: 200, headers: SANS_CACHE });
      console.error("[admin/mise-en-page/traces] lecture", error.code, error.message);
      return refus(500, "lecture_impossible");
    }
    const lignes = data ?? [];
    if (!lignes.length) return NextResponse.json({ ok: true, trace: null, traces: [], migration: true }, { status: 200, headers: SANS_CACHE });
    const { data: derniere, error: e2 } = await sb.from("mep_instantanes").select("contenu").eq("id", lignes[0].id).maybeSingle();
    if (e2) {
      console.error("[admin/mise-en-page/traces] lecture du contenu", e2.code, e2.message);
      return refus(500, "lecture_impossible");
    }
    const lu = lireTrace(derniere?.contenu);
    if (!lu.ok) console.warn(`[admin/mise-en-page/traces] trace ${lignes[0].id} illisible : ${lu.raison}`);
    return NextResponse.json({
      ok: true, migration: true,
      trace: lu.ok ? lu.trace : null,
      traces: lignes.map((l) => ({ id: l.id, version: l.version, qui: l.qui, quand: l.created_at })),
    }, { status: 200, headers: SANS_CACHE });
  } catch (err) {
    console.error("[admin/mise-en-page/traces] exception", (err as Error)?.message);
    return refus(500, "internal");
  }
}

export async function POST(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return refus(401, "non_authentifie");
  const lu = await lireCorpsBorne(request, TAILLE_MAX);
  if (!lu.ok) return refusCorps(lu.raison);
  const corps = lu.corps;
  if (!cleTraceValide(corps.cle)) return refus(400, "cle_invalide");
  const t = lireTrace(corps.trace);
  if (!t.ok) return refus(400, "trace_invalide", { raison: t.raison });
  /* la date de la trace est celle du navigateur : plausible (pas dans le futur de plus d'une minute, pas plus vieille qu'un jour) */
  const quand = Date.parse(t.trace.quand), maintenant = Date.now();
  if (quand > maintenant + 60_000 || quand < maintenant - 86_400_000) return refus(400, "trace_invalide", { raison: "quand" });
  try {
    const sb = makeSupabase();
    const miseEnPageId = await miseEnPageDe(sb, corps.cle);
    const { data, error } = await sb
      .from("mep_instantanes")
      .insert({ mise_en_page_id: miseEnPageId, cle: `${PREFIXE_CLE_TRACE}${corps.cle}`, version: versionColonneTrace(t.trace), contenu: t.trace, qui: prenomDe(qui) })
      .select("id, created_at")
      .single();
    if (error) {
      if (tableMepAbsente(error.code)) return refus(503, ERREUR_TABLE_ABSENTE, { message: `La table mep_instantanes n'existe pas : appliquer ${MIGRATION}.` });
      console.error("[admin/mise-en-page/traces] écriture", error.code, error.message);
      return refus(500, "ecriture_impossible");
    }
    return NextResponse.json({ ok: true, id: data?.id ?? null, quand: data?.created_at ?? null, miseEnPageId, photos: t.trace.photos.length }, { status: 200, headers: SANS_CACHE });
  } catch (err) {
    console.error("[admin/mise-en-page/traces] exception", (err as Error)?.message);
    return refus(500, "internal");
  }
}
