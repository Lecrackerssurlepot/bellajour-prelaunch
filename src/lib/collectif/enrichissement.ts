/**
 * Ce que les photos d'une édition savent d'elles-mêmes : date, appareil,
 * dimensions, empreinte, lieu. Module À EFFETS : serveur uniquement.
 *
 * Le VOISIN de `enrichirPhotos` / `geocoderNumero` (atelier/enrichissement.ts),
 * qui écrivent dans `photos` (clé étrangère vers `numeros`) et ne peuvent
 * donc pas servir ici. Le CŒUR, lui, est importé tel quel : `lireDepuisCoffre`
 * (la tête de l'objet, sa vignette, sharp, exifr) ne connaît aucune table, et
 * `planGeocodage` / `geocoderInverse` non plus. Rien du B2C ne change.
 *
 * Appelé en `after()` par la confirmation d'un lot : ne lève jamais.
 * Les remarques (sombre, claire, doublon) restent des REMARQUES.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { lireDepuisCoffre } from "@/lib/atelier/enrichissement";
import { geocoderInverse } from "@/lib/atelier/geocodage";
import { planGeocodage } from "@/lib/atelier/lieux";
import { recalculerDoublons } from "./doublonsStockes";
import { journaliser } from "./journal";
import { enPaquets, lireToutesLesLignes } from "./lignes";
import { estPriseSurLeMoment, lieuxDuMoment } from "./lieuDuMoment";

/** Le facteur limitant est la latence R2 (même réglage que l'atelier). */
const CONCURRENCE = 4;

type Ligne = { id: string; r2_key: string; taille: number | null; vignette_key: string | null };

export type BilanCollectif = { traitees: number; datees: number; geolocalisees: number; ratees: number; lieux: number };

export async function enrichirCollectif(
  supabase: SupabaseClient,
  editionId: string,
  ids?: readonly string[]
): Promise<BilanCollectif> {
  const bilan: BilanCollectif = { traitees: 0, datees: 0, geolocalisees: 0, ratees: 0, lieux: 0 };
  try {
    let q = supabase
      .from("collectif_photos")
      .select("id, r2_key, taille, vignette_key")
      .eq("edition_id", editionId)
      .not("confirmee_le", "is", null)
      .is("metadonnees_le", null)
      .limit(500);
    if (ids?.length) q = q.in("id", [...ids]);
    const { data, error } = await q.returns<Ligne[]>();
    if (error) {
      console.error("[collectif] lecture des photos à enrichir échouée", error.code, error.message);
      return bilan;
    }
    const lignes = data ?? [];
    const maintenant = new Date();
    let curseur = 0;

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCE, lignes.length) }, async () => {
        for (;;) {
          const i = curseur++;
          if (i >= lignes.length) return;
          const l = lignes[i];
          try {
            const lu = await lireDepuisCoffre(l, maintenant);
            const { error: e } = await supabase
              .from("collectif_photos")
              .update({
                largeur: lu.largeur,
                hauteur: lu.hauteur,
                /* Sans date dans la photo, l'heure d'une prise sur le moment (écrite au dépôt, 10/12) reste. */
                ...(lu.priseLe ? { prise_le: lu.priseLe } : {}),
                appareil: lu.appareil,
                gps_lat: lu.gpsLat,
                gps_lon: lu.gpsLon,
                empreinte: lu.empreinte,
                luminance: lu.luminance,
                metadonnees_le: maintenant.toISOString(),
              })
              .eq("id", l.id);
            if (e) {
              bilan.ratees++;
              continue;
            }
            bilan.traitees++;
            if (lu.priseLe) bilan.datees++;
            if (lu.gpsLat !== null) bilan.geolocalisees++;
          } catch (err) {
            console.error(`[collectif] métadonnées de ${l.id} illisibles : ${(err as Error)?.message}`);
            bilan.ratees++;
          }
        }
      })
    );

    /* Les doublons (T-170) : les empreintes de ce lot sont écrites, le repérage se refait
       ICI, en tâche de fond, et se range ; la grille et la fiche ne font plus que le lire.
       Avant les lieux (Geoapify peut être lent) : la grille l'a plus tôt. */
    const doublons = bilan.traitees ? await recalculerDoublons(supabase, editionId) : null;

    /* Le lieu des photos prises sur le moment (10/12) : avant le géocodage, qui leur donne aussitôt un nom de lieu. Chaque passage
       reprend TOUTES celles de l'édition encore sans GPS : une photo prise avant la première photo géolocalisée du jour trouve son lieu
       au lot suivant. */
    await situerLesPrisesDuMoment(supabase, editionId);

    /* Les lieux : un appel Geoapify par LIEU, jamais par photo (planGeocodage).
       T-167 : toutes les photos à situer, par tranches de 1 000 (le plafond de l'API ;
       l'ancien `.limit(2000)` n'en rendait de toute façon que 1 000). Une lecture
       ratée laisse les lieux pour le passage suivant, comme avant. */
    type Geo = { id: string; gps_lat: number; gps_lon: number };
    const { data: geo } = await lireToutesLesLignes<Geo>(
      () =>
        supabase
          .from("collectif_photos")
          .select("id, gps_lat, gps_lon")
          .eq("edition_id", editionId)
          .not("gps_lat", "is", null)
          .is("lieu_le", null)
          .returns<Geo[]>(),
      { colonne: "created_at", croissant: true },
      "photos à situer"
    );
    const demandes = planGeocodage((geo ?? []).map((p) => ({ id: p.id, gpsLat: p.gps_lat, gpsLon: p.gps_lon })));
    for (const d of demandes) {
      const r = await geocoderInverse(d.lat, d.lon);
      if (!r.ok) {
        if (r.raison === "sans_cle") break;
        continue;
      }
      if (r.lieu) bilan.lieux++;
      /* Un lieu peut réunir toute une édition (une école, un seul endroit) : ses ids
         partent par paquets de `PAQUET_IN`, sinon l'URL du filtre `in` dépasse la
         limite de l'API (100 uuid font 3,9 Ko, 2 000 en feraient 78). */
      for (const paquet of enPaquets(d.ids)) {
        await supabase
          .from("collectif_photos")
          .update({
            lieu_ville: r.lieu?.ville ?? null,
            lieu_pays: r.lieu?.pays ?? null,
            lieu_code_pays: r.lieu?.codePays ?? null,
            lieu_le: new Date().toISOString(),
          })
          .in("id", paquet);
      }
    }

    if (bilan.traitees || bilan.lieux) {
      /* `doublons` : les copies repérées par le calcul rangé de ce passage (absent s'il n'a pas tourné ici). */
      const repere = doublons ? { doublons: doublons.groupes.reduce((n, g) => n + g.doublons.length, 0), doublons_complet: doublons.complet } : {};
      await journaliser(supabase, { editionId }, "metadonnees_lues", { ...bilan, ...repere }, null);
    }
  } catch (err) {
    console.error("[collectif] enrichissement : exception", (err as Error)?.message);
  }
  return bilan;
}

/** Le GPS des photos prises sur le moment, emprunté à la photo du même jour la plus proche (`lieuxDuMoment`). Ne lève jamais. */
async function situerLesPrisesDuMoment(supabase: SupabaseClient, editionId: string): Promise<void> {
  try {
    type Candidate = { id: string; prise_le: string; nom_origine: string | null; cle_fichier: string | null };
    const { data, error } = await supabase
      .from("collectif_photos")
      .select("id, prise_le, nom_origine, cle_fichier")
      .eq("edition_id", editionId)
      .is("gps_lat", null)
      .not("prise_le", "is", null)
      .like("cle_fichier", "%|0")
      .limit(1000)
      .returns<Candidate[]>();
    if (error) return;
    const aSituer = (data ?? []).filter(estPriseSurLeMoment);
    if (!aSituer.length) return;
    const jours = aSituer.map((p) => p.prise_le.slice(0, 10)).sort();
    const lendemain = new Date(Date.parse(`${jours[jours.length - 1]}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    type Source = { prise_le: string; gps_lat: number; gps_lon: number };
    const { data: sources } = await lireToutesLesLignes<Source>(
      () =>
        supabase
          .from("collectif_photos")
          .select("prise_le, gps_lat, gps_lon")
          .eq("edition_id", editionId)
          .not("gps_lat", "is", null)
          .gte("prise_le", jours[0])
          .lt("prise_le", lendemain)
          .returns<Source[]>(),
      { colonne: "created_at", croissant: true },
      "sources du lieu du moment"
    );
    const parLieu = new Map<string, { gps_lat: number; gps_lon: number; ids: string[] }>();
    for (const l of lieuxDuMoment(aSituer, sources ?? [])) {
      const cle = `${l.gps_lat},${l.gps_lon}`;
      const g = parLieu.get(cle) ?? { gps_lat: l.gps_lat, gps_lon: l.gps_lon, ids: [] };
      g.ids.push(l.id);
      parLieu.set(cle, g);
    }
    for (const g of parLieu.values()) {
      for (const paquet of enPaquets(g.ids)) {
        await supabase.from("collectif_photos").update({ gps_lat: g.gps_lat, gps_lon: g.gps_lon }).in("id", paquet).is("gps_lat", null);
      }
    }
  } catch (err) {
    console.error(`[collectif] lieu des photos du moment non situé : ${(err as Error)?.message}`);
  }
}
