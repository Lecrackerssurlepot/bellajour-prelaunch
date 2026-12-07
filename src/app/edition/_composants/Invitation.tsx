"use client";

/* Le message d'invitation de l'édition (06/12/2026, D37, demande de Mathias : « le thème va dépendre de qui il s'agit :
   plutôt formel, entre potes ou autre »).

   UN texte par édition, `invitation_texte` (aucune colonne nouvelle) : il s'affiche sur la page de dépôt et, écrit,
   remplace la seconde ligne du message qui part avec un lien (`messagePartage`, partage.ts). L'atelier le règle dans
   ses réglages ; le RESPONSABLE ici, par `POST /api/collectif/invitation`.

   - `InvitationFournisseur` (posé par la coquille) garde le texte EN MÉMOIRE : la valeur lue au layout, puis celle que
     la route rend après « Enregistrer ». Tout ce qui partage un lien (`CartePhotos`, `Collecte`) lit `useInvitation()`
     et met le texte dans son `ContexteMessage` : le partage suivant part avec le nouveau texte, sans recharger la page
     (le layout ne se re-rend pas en navigation, Next 16 : on ne compte pas sur `router.refresh()`).
   - La feuille « Réglages » (une `Fenetre`, portail dans `.ec-contenu`) : un seul réglage pour l'instant, le champ,
     un compteur discret, l'APERÇU du message tel qu'il part (les lignes de `messagePartage`, un lien d'exemple),
     « Enregistrer ». Elle s'ouvre du bloc du nom en bas du menu ou de « Modifier le message » dans une fenêtre
     d'invitation (elle s'empile alors au-dessus : Échap et « retour » ferment la plus haute).
   - `peutModifier` vient du layout : le lien du responsable sur un appareil reconnu (`peut(role, "modifier_invitation")`)
     et une édition dont le dépôt sert encore (`invitationModifiable`). Faux : ni bouton ni ligne, le texte sert quand
     même au partage. Hors du fournisseur (aucun écran aujourd'hui), le contexte par défaut ne modifie rien. */

import { createContext, useContext, useMemo, useState } from "react";
import { parler } from "@/lib/collectif/espace";
import { INVITATION_PARTAGE_MAX, messagePartage, NOMS_POUR_COMMENCER } from "@/lib/collectif/partage";
import { INVITATION_MAX } from "@/lib/collectif/saisie";
import type { Registre } from "@/lib/collectif/types";
import Fenetre from "./Fenetre";
import "./invitation.css";

type Invitation = {
  /** Le message enregistré, "" s'il n'y en a pas. */
  texte: string;
  peutModifier: boolean;
  /** Ouvre la feuille « Réglages » (rien si `peutModifier` est faux). */
  ouvrir: () => void;
};

const Contexte = createContext<Invitation>({ texte: "", peutModifier: false, ouvrir: () => {} });

/** Le message d'invitation en mémoire, et le geste qui ouvre son réglage. */
export function useInvitation(): Invitation {
  return useContext(Contexte);
}

/** Un lien d'exemple pour l'aperçu : la forme courte réelle (`/l/<clé>`), jamais un vrai lien. */
const LIEN_EXEMPLE = "https://www.bellajour.fr/l/…";

export function InvitationFournisseur({
  token,
  initial,
  peutModifier,
  registre,
  evenement,
  cloture,
  children,
}: {
  token: string;
  initial: string | null;
  peutModifier: boolean;
  registre: Registre;
  evenement: string;
  /** Le jour de clôture déjà écrit (« 13 décembre »), "" sans clôture. */
  cloture: string;
  children: React.ReactNode;
}) {
  const [texte, setTexte] = useState(initial ?? "");
  const [ouvert, setOuvert] = useState(false);
  const valeur = useMemo<Invitation>(() => ({ texte, peutModifier, ouvrir: () => setOuvert(peutModifier) }), [texte, peutModifier]);
  return (
    <Contexte.Provider value={valeur}>
      {children}
      {ouvert ? (
        <FenetreReglages
          token={token}
          texte={texte}
          registre={registre}
          evenement={evenement}
          cloture={cloture}
          onEnregistre={(t) => {
            setTexte(t);
            setOuvert(false);
          }}
          onFermer={() => setOuvert(false)}
        />
      ) : null}
    </Contexte.Provider>
  );
}

function FenetreReglages({
  token,
  texte,
  registre,
  evenement,
  cloture,
  onEnregistre,
  onFermer,
}: {
  token: string;
  texte: string;
  registre: Registre;
  evenement: string;
  cloture: string;
  onEnregistre: (texte: string) => void;
  onFermer: () => void;
}) {
  const v = parler(registre);
  const tu = registre === "ecole_tu";
  const [brouillon, setBrouillon] = useState(texte);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  /* L'aperçu : le message EXACT que `messagePartage` écrira pour un lien de groupe (« Équipe Lyon », un des noms d'exemple). */
  const apercu = messagePartage({
    groupe: NOMS_POUR_COMMENCER[1],
    organisation: "",
    evenement,
    url: LIEN_EXEMPLE,
    plafond: null,
    cloture,
    tu,
    invitation: brouillon,
  }).texte;
  const n = brouillon.trim().length;
  const change = brouillon.trim() !== texte.trim();

  async function enregistrer() {
    setOccupe(true);
    setErreur(null);
    try {
      const rep = await fetch("/api/collectif/invitation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, texte: brouillon }),
      });
      const json = (await rep.json().catch(() => ({}))) as { texte?: unknown; message?: unknown };
      if (!rep.ok || typeof json.texte !== "string") {
        setErreur(typeof json.message === "string" ? json.message : `Non enregistré (erreur ${rep.status}).`);
        return;
      }
      onEnregistre(json.texte);
    } catch {
      setErreur("Pas de réseau.");
    } finally {
      setOccupe(false);
    }
  }

  return (
    <Fenetre titre="Réglages" onFermer={onFermer}>
      <div className="ec-reglage">
        <label className="ec-reglage-champ">
          <span className="ec-reglage-titre">{"Message d'invitation"}</span>
          <textarea
            className="ec-champ ec-zone-texte ec-reglage-zone"
            rows={4}
            value={brouillon}
            maxLength={INVITATION_MAX}
            placeholder={v("Déposez vos photos ici.", "Dépose tes photos ici.")}
            onChange={(e) => setBrouillon(e.target.value)}
          />
        </label>
        <span className="ec-reglage-compte" aria-live="polite">
          {n > INVITATION_PARTAGE_MAX ? "Raccourci dans le partage · " : ""}
          {`${n} / ${INVITATION_MAX}`}
        </span>
        <div className="ec-reglage-apercu">
          <span className="ec-reglage-apercu-titre">Aperçu</span>
          <p className="ec-reglage-apercu-texte">{apercu}</p>
        </div>
        {erreur ? (
          <p className="ec-note ec-note--erreur" role="alert">
            {erreur}
          </p>
        ) : null}
        <button type="button" className="ec-bouton ec-bouton--plein" disabled={occupe || !change} onClick={() => void enregistrer()}>
          {occupe ? "Un instant…" : "Enregistrer"}
        </button>
      </div>
    </Fenetre>
  );
}

/** « Modifier le message » : une ligne discrète dans une fenêtre d'invitation ; rien pour qui ne peut pas le modifier. */
export function ModifierLeMessage() {
  const { peutModifier, ouvrir } = useInvitation();
  if (!peutModifier) return null;
  return (
    <button type="button" className="ec-lien-discret ec-modifier-message" onClick={ouvrir}>
      Modifier le message
    </button>
  );
}
