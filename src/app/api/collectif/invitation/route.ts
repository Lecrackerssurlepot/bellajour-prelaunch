import { NextResponse } from "next/server";
import { creerPlafond } from "@/lib/compte/garde";
import { makeSupabase } from "@/lib/supabase";
import { accesPourEcrire, chargerAcces } from "@/lib/collectif/acces";
import { peut } from "@/lib/collectif/droits";
import { etatEffectif, invitationModifiable } from "@/lib/collectif/etats";
import { collectifOuvert } from "@/lib/collectif/interrupteur";
import { journaliser } from "@/lib/collectif/journal";
import { lireCorps, refusAcces, refusDroit } from "@/lib/collectif/reponses";
import { lireInvitation } from "@/lib/collectif/saisie";

/**
 * POST /api/collectif/invitation — le MESSAGE D'INVITATION de l'édition, réglé par le
 * responsable (06/12, D37). `{ token, texte }`, token dans le CORPS.
 *
 * Le même champ que les réglages de l'atelier (`invitation_texte`, aucune colonne nouvelle) :
 * il s'affiche sur la page de dépôt et remplace la seconde ligne du message qui part avec un
 * lien (`messagePartage`, partage.ts). Même règle de saisie que l'atelier (`lireInvitation`,
 * saisie.ts) : rogné, 1000 caractères, vide = `null` (la phrase d'office revient).
 *
 * Gardes, dans l'ordre : interrupteur, frein, corps, porte (token), saisie lue AVANT la prise
 * de place du premier appareil, `accesPourEcrire` puis `peut(modifier_invitation)` (l'équipe et
 * l'appareil inconnu : 403 `lecture_seule`), l'état effectif (`invitationModifiable` : 409
 * `fige` dès le bon à tirer). Rend `{ ok, texte }`, le texte ENREGISTRÉ relu en base : l'écran
 * l'affiche tel quel, sans `router.refresh()`. Journal sobre : `invitation_modifiee`, sans le
 * texte. AUCUN MAIL.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Un geste à la main (« Enregistrer ») : un frein serré suffit. */
const tropVite = creerPlafond(30);

export async function POST(request: Request) {
  if (!collectifOuvert()) return new NextResponse(null, { status: 404 });
  if (tropVite(request)) return NextResponse.json({ error: "trop_vite" }, { status: 429 });
  const corps = await lireCorps(request);
  if (!corps) return NextResponse.json({ error: "corps_illisible" }, { status: 400 });

  const porte = await chargerAcces(String(corps.token ?? ""), "espace");
  const refus = refusAcces(porte);
  if (refus || porte.statut !== "ok") return refus ?? new NextResponse(null, { status: 404 });
  /* Une saisie illisible ne prend pas la place du premier appareil. */
  const saisie = lireInvitation(corps.texte);
  if (!saisie.ok) return NextResponse.json({ error: "saisie", message: saisie.message }, { status: 422 });

  const acces = await accesPourEcrire(porte, "modifier_invitation");
  if (!peut(acces.role, "modifier_invitation")) return refusDroit();
  const { edition } = acces;
  if (!invitationModifiable(etatEffectif(edition.etat, edition.cloture_le, new Date()))) {
    return NextResponse.json({ error: "fige", message: "Le dépôt est terminé." }, { status: 409 });
  }

  const supabase = makeSupabase();
  const { data, error } = await supabase
    .from("collectif_editions")
    .update({ invitation_texte: saisie.valeur })
    .eq("id", edition.id)
    .select("invitation_texte")
    .maybeSingle<{ invitation_texte: string | null }>();
  if (error || !data) {
    console.error("[collectif] message d'invitation non écrit", error?.code, error?.message);
    return NextResponse.json({ error: "ecriture_impossible" }, { status: 500 });
  }
  const journal = await journaliser(
    supabase,
    { editionId: edition.id },
    "invitation_modifiee",
    { par: edition.responsable_nom ?? "le responsable", vide: data.invitation_texte === null },
    null
  );
  return NextResponse.json({ ok: true, texte: data.invitation_texte ?? "", journal });
}
