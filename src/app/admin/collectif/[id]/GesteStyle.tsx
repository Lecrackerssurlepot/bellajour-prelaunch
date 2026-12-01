"use client";

/* « Ouvrir le Style » / « Fermer le Style » pour CETTE édition (lot 2, 01/12/2026).

   Posé dans le menu « Gestes » de la fiche, avec les gestes d'état, et le même patron : un premier
   clic arme (une phrase dit ce qui va se passer), un second écrit (« Confirmer »). Ce n'est pas une
   transition d'état (`gestes.ts` n'en sait rien) : l'état de l'édition ne bouge pas, seul
   `style_ouvert_le` est posé ou vidé, par `PATCH /api/admin/collectif/editions/[id]` `{ style }`.
   L'état courant se lit : « Style ouvert le … » ou « Style fermé ».

   Avant la migration 20261201 la colonne n'existe pas : le bouton reste visible, et le serveur
   répond 503 `migration_style_absente`, que l'écran dit en trois mots. */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formaterJourParis } from "@/lib/collectif/dates";

const MIGRATION_ABSENTE = "migration_style_absente";

export default function GesteStyle({ id, ouvertLe }: { id: string; ouvertLe: string | null | undefined }) {
  const router = useRouter();
  const ouvert = Boolean(ouvertLe) && formaterJourParis(ouvertLe) !== "";
  const [arme, setArme] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function ecrire() {
    setEnvoi(true);
    setErreur(null);
    try {
      const rep = await fetch(`/api/admin/collectif/editions/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ style: ouvert ? "fermer" : "ouvrir" }),
      });
      const json = (await rep.json().catch(() => ({}))) as { error?: string };
      if (!rep.ok) {
        setErreur(rep.status === 503 && json.error === MIGRATION_ABSENTE ? "Mise à jour en attente : rien n'a changé." : `Refusé (erreur ${rep.status}). Rien n'a changé.`);
        return;
      }
      setArme(false);
      router.refresh();
    } catch {
      setErreur("Le réseau n'a pas répondu. Rien n'a changé.");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="eca-geste-style">
      <p className="eca-sous eca-geste-style-etat">{ouvert ? `Style ouvert le ${formaterJourParis(ouvertLe)}` : "Style fermé"}</p>
      <div className="eca-gestes">
        <button
          type="button"
          className={arme ? "adm-btn" : "adm-btn adm-btn--ghost"}
          aria-pressed={arme}
          onClick={() => {
            setArme(!arme);
            setErreur(null);
          }}
        >
          {ouvert ? "Fermer le Style" : "Ouvrir le Style"}
        </button>
      </div>
      {arme ? (
        <div className="eca-confirm eca-confirm--geste">
          <p>{ouvert ? "Le client revoit la vitrine. Ses goûts restent gardés." : "Le client voit « Vos goûts » dans sa page Style."}</p>
          <div className="eca-barre">
            <button type="button" className="adm-btn" disabled={envoi} onClick={ecrire}>
              {envoi ? "En cours…" : "Confirmer"}
            </button>
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setArme(false)}>
              Annuler
            </button>
          </div>
        </div>
      ) : null}
      {erreur ? (
        <p className="eca-message eca-message--erreur eca-message--geste" role="alert">
          {erreur}
        </p>
      ) : null}
    </div>
  );
}
