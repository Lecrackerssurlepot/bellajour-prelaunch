/**
 * GET /api/admin/atelier/mise-en-page/photos?token=<32 car.> — les photos
 * d'un dossier pour l'outil de mise en page.
 *
 * LECTURE SEULE (brief mise en page §3) : aucune écriture en base, aucun
 * journal, aucun mail, aucun état. R2 est lu par des URL signées, jamais
 * modifié. Même défense en profondeur que toute route /api/admin/* : le
 * middleware vérifie le cookie HMAC, la route re-vérifie.
 *
 * Les photos viennent de `lirePhotos()` (donnees.ts) : son ordre (`ordre`,
 * puis l'arrivée, puis l'id), son filtre (photos confirmées seulement) et
 * ses replis 42703 sont ceux de la fiche. Une signature qui échoue rend
 * `null`, jamais une réponse en erreur. Rien n'est journalisé du token ni
 * des URL signées.
 */

import { NextResponse } from "next/server";
import { makeSupabase } from "@/lib/supabase";
import { quiEstConnecteRequete } from "@/lib/admin-session";
import { isValidNumeroToken } from "@/lib/atelier/token";
import { normaliserFinition } from "@/lib/atelier/impression";
import { signerGet, signerLectureVignette, APERCU_TTL_SECONDS } from "@/lib/atelier/r2";
import { lirePhotos } from "@/app/admin/atelier/donnees";
import type { PhotoDossierMep, ReponsePhotosMep } from "@/app/admin/atelier/mise-en-page/typesPhotos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SANS_CACHE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const qui = await quiEstConnecteRequete(request);
  if (!qui) return NextResponse.json({ error: "non_authentifie" }, { status: 401, headers: SANS_CACHE });

  const token = (new URL(request.url).searchParams.get("token") ?? "").trim();
  if (!isValidNumeroToken(token)) {
    return NextResponse.json({ error: "token_invalide" }, { status: 400, headers: SANS_CACHE });
  }

  try {
    const supabase = makeSupabase();
    /* La finition (migration 20260911) se lit avec le reste du dossier, mais SANS jamais le faire tomber : une colonne
       absente rend 42703, on relit alors sans elle (même repli que `lireNumeros`, donnees.ts) et la finition reste inconnue. */
    type LigneNumero = { id: string; titre: string | null; prenom: string | null; etat: string; nb_pages: number | null; finition?: string | null; occasion?: string | null; histoire?: string | null; modele_couverture?: string | null };
    const lireNumero = (colonnes: string) =>
      supabase.from("numeros").select(colonnes).eq("token", token).maybeSingle<LigneNumero>();
    /* 18/11 : l'occasion et l'histoire (colonnes d'origine, 20260821) pré-remplissent la page Analyse ; lecture seule.
       C22 (30/11) : le modèle de couverture préféré (migration 20260915, appliquée le 15/09 selon ETAT-PRODUCTION) met son gabarit en tête
       de la première couverture proposée. Repli 42703 en deux marches : sans lui d'abord (la finition reste lue), puis sans la finition.
       Le repli EFFACE le modèle en silence : il le dit dans les journaux du serveur, jamais au client. */
    const COLONNES = "id, titre, prenom, etat, nb_pages, occasion, histoire";
    const complet = await lireNumero(`${COLONNES}, finition, modele_couverture`);
    let numero: LigneNumero | null = complet.data;
    if (complet.error?.code === "42703") {
      console.warn("[admin/mise-en-page] repli 42703 : numeros.modele_couverture illisible, le modèle de couverture reste inconnu");
      const sansModele = await lireNumero(`${COLONNES}, finition`);
      numero = sansModele.error?.code === "42703" ? (await lireNumero(COLONNES)).data : sansModele.data;
    }

    if (!numero) return NextResponse.json({ error: "introuvable" }, { status: 404, headers: SANS_CACHE });

    const { data: rangees } = await lirePhotos(supabase, numero.id);

    const photos: PhotoDossierMep[] = await Promise.all(
      (rangees ?? []).map(async (p) => ({
        id: p.id,
        nom: p.nom_origine,
        taille: p.taille,
        l: p.largeur ?? null,
        h: p.hauteur ?? null,
        priseLe: p.prise_le ?? null,
        appareil: p.appareil ?? null,
        lieuVille: p.lieu_ville ?? null,
        lieuPays: p.lieu_pays ?? null,
        gpsLat: p.gps_lat ?? null,
        gpsLon: p.gps_lon ?? null,
        empreinte: p.empreinte ?? null,
        url: await signerGet(p.r2_key, APERCU_TTL_SECONDS).catch(() => null),
        urlVignette: p.vignette_key ? await signerLectureVignette(p.vignette_key).catch(() => null) : null,
      })),
    );

    /* C22 : `modeleCouverture` (le modèle tel qu'écrit à la commande, ou null) s'ajoute à la réponse ; le type de l'écran
       (`ReponsePhotosMep`, typesPhotos.ts) le recevra avec l'écran qui s'en sert. */
    const corps: ReponsePhotosMep & { modeleCouverture: string | null } = {
      ok: true,
      token,
      titre: numero.titre,
      prenom: numero.prenom,
      etat: numero.etat,
      /* Le nombre de pages PAYÉ (gelé, D20) ; null s'il n'est pas connu. */
      nbPages: numero.nb_pages ?? null,
      occasion: numero.occasion ?? null,
      histoire: numero.histoire ?? null,
      modeleCouverture: typeof numero.modele_couverture === "string" && numero.modele_couverture.trim() ? numero.modele_couverture.trim() : null,
      /* Le pelliculage du dossier : `normaliserFinition` rend null pour « jamais choisi », une valeur inconnue ou une
         colonne absente (jamais le défaut brillant : le dos d'une couverture ne se devine pas). Lecture seule. */
      finition: normaliserFinition(numero.finition),
      ttl: APERCU_TTL_SECONDS,
      photos,
    };
    return NextResponse.json(corps, { status: 200, headers: SANS_CACHE });
  } catch (err) {
    console.error("[admin/mise-en-page] exception", (err as Error)?.message);
    return NextResponse.json({ error: "internal" }, { status: 500, headers: SANS_CACHE });
  }
}
