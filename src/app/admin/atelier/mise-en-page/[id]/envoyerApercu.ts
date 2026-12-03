/**
 * L'APERÇU CLIENT, l'ENVOI (01/12/2026) : « Voir côté client ».
 *
 * Trois gestes, dans l'ordre : (1) chaque image part vers le coffre par une URL signée (le geste du panneau de l'atelier,
 * `PanneauAction.envoyerVisuel`) ; (2) la VÉRIFICATION de `publier_apercu` (ou `corriger_apercu` si le dossier est déjà publié) :
 * `verifier: true`, rien n'est écrit dans `numeros`, aucun mail ; elle dépose le brouillon que `/numero/<token>?brouillon=1` relit ;
 * (3) l'adresse de ce brouillon.
 *
 * ⚠️ C'est le SEUL fichier du lot qui appelle `/api/admin/atelier/transition`, et il ne le fait que par `corpsVerification`
 * (`verifier: true` figé par le type) ; `verifierAvantEnvoi` refuse tout autre corps. Le vrai envoi (mail M3) reste le clic du panneau.
 */

import { ROUTE_TRANSITION, corpsVerification, estUneVerification, adresseBrouillon, type ActionVerifiable } from "./apercuPur";

export type Televerse = { cle: string; key: string };
export type ResultatVoir =
  | { ok: true; adresse: string; action: ActionVerifiable; brouillon: boolean | null }
  | { ok: false; message: string };

const MESSAGES: Record<string, string> = {
  format_refuse: "Format refusé",
  taille_refusee: "Image trop lourde",
  introuvable: "Dossier introuvable",
  token_invalide: "Dossier invalide",
  non_authentifie: "Reconnexion nécessaire",
};

/** Une image vers le coffre : l'URL signée, puis le PUT direct (jamais par Vercel). Rend la clé du coffre, ou null et dit pourquoi. */
export async function televerserImage(token: string, slot: "plat" | "double", blob: Blob, nom: string): Promise<{ key: string } | { erreur: string }> {
  try {
    const r = await fetch("/api/admin/atelier/apercu/presign", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, slot, nom, type: blob.type || "image/jpeg", taille: blob.size }),
    });
    const data = (await r.json()) as { url?: string; key?: string; contentType?: string; error?: string };
    if (!r.ok || !data.url || !data.key) return { erreur: MESSAGES[data.error ?? ""] ?? "Envoi impossible" };
    /* ⚠️ pas de Content-Length à la main : le navigateur le calcule, il doit valoir la taille signée */
    const put = await fetch(data.url, { method: "PUT", headers: { "content-type": data.contentType ?? "image/jpeg" }, body: blob });
    if (!put.ok) return { erreur: "Le coffre a refusé l'image" };
    return { key: data.key };
  } catch {
    return { erreur: "Envoi interrompu" };
  }
}

async function verifierAvantEnvoi(corps: ReturnType<typeof corpsVerification>): Promise<Response> {
  /* dernier regard : sans `verifier: true`, rien ne part */
  if (!estUneVerification(corps)) throw new Error("Seule la vérification peut partir d'ici");
  return fetch(ROUTE_TRANSITION, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) });
}

type Reponse = { error?: string; erreurs?: { champ: string; message: string }[]; verification?: boolean; brouillon?: boolean };

/**
 * La vérification du dossier avec les images déjà au coffre. `publier_apercu` d'abord ; si le dossier est déjà publié (champ `etat`),
 * `corriger_apercu` en vérification. Dans les deux cas : `verifier: true`.
 */
export async function verifierCoteClient(token: string, nbPages: number, plats: readonly string[], doubles: readonly string[]): Promise<ResultatVoir> {
  try {
    for (const action of ["publier_apercu", "corriger_apercu"] as const) {
      const r = await verifierAvantEnvoi(corpsVerification(token, action, nbPages, plats, doubles));
      const data = (await r.json().catch(() => ({}))) as Reponse;
      if (r.status === 422 && data.erreurs?.some((e) => e.champ === "etat") && action === "publier_apercu") continue;
      if (r.status === 422 && data.erreurs?.length) return { ok: false, message: data.erreurs[0].message };
      if (!r.ok) return { ok: false, message: MESSAGES[data.error ?? ""] ?? "Vérification impossible" };
      if (data.verification !== true) return { ok: false, message: "Réponse inattendue" };
      return { ok: true, adresse: adresseBrouillon(token), action, brouillon: data.brouillon ?? null };
    }
    return { ok: false, message: "Dossier hors aperçu" };
  } catch {
    return { ok: false, message: "Vérification interrompue" };
  }
}
