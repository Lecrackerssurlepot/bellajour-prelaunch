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
import { corpsModifierLien } from "@/lib/collectif/modifierLien";
import Fenetre from "./Fenetre";
import NombreParPersonne from "./NombreParPersonne";
import "./invitation.css";

type Invitation = {
  /** Le message enregistré, "" s'il n'y en a pas. */
  texte: string;
  peutModifier: boolean;
  /** Ouvre la feuille « Réglages » (rien si `peutModifier` est faux). */
  ouvrir: () => void;
  /** Ce que la feuille a besoin de savoir pour écrire l'aperçu, et le texte enregistré gardé en mémoire. */
  token: string;
  registre: Registre;
  evenement: string;
  cloture: string;
  garder: (texte: string) => void;
};

const Contexte = createContext<Invitation>({ texte: "", peutModifier: false, ouvrir: () => {}, token: "", registre: "entreprise_vous" as Registre, evenement: "", cloture: "", garder: () => {} });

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
  const valeur = useMemo<Invitation>(
    () => ({ texte, peutModifier, ouvrir: () => setOuvert(peutModifier), token, registre, evenement, cloture, garder: setTexte }),
    [texte, peutModifier, token, registre, evenement, cloture]
  );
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

/** Le lien que montre le QR, pour régler son nombre de photos depuis « Modifier » (10/12). */
export type LienDuQr = {
  id: string;
  nom: string;
  plafondNombre: number | null;
  sansPlafond: boolean;
  /** Le plus haut permis (`plafondLienMax`) et « Sans limite » laissé au client (`sansLimitePermise`). */
  max: number;
  sansLimitePossible: boolean;
};

/**
 * Sous le QR : « Modifier » (10/12, Mathias : « dans modifier le message, on pourrait mettre modifier et modifier aussi le réglage de
 * nombre de photos par participant »). Avec un `lien`, UNE fenêtre règle le message ET le nombre de photos par personne de ce lien ;
 * sans lien, la ligne d'avant, « Modifier le message ». Rien pour qui ne peut pas modifier.
 */
export function ModifierLeMessage({ lien, onModifie }: { lien?: LienDuQr | null; onModifie?: () => void }) {
  const inv = useInvitation();
  const [ouvert, setOuvert] = useState(false);
  if (!inv.peutModifier) return null;
  if (!lien) {
    return (
      <button type="button" className="ec-lien-discret ec-modifier-message" onClick={inv.ouvrir}>
        Modifier le message
      </button>
    );
  }
  return (
    <>
      <button type="button" className="ec-lien-discret ec-modifier-message" onClick={() => setOuvert(true)}>
        Modifier
      </button>
      {ouvert ? (
        <FenetreModifierInvitation
          lien={lien}
          onFermer={() => setOuvert(false)}
          onEnregistre={() => {
            setOuvert(false);
            onModifie?.();
          }}
        />
      ) : null}
    </>
  );
}

function FenetreModifierInvitation({ lien, onFermer, onEnregistre }: { lien: LienDuQr; onFermer: () => void; onEnregistre: () => void }) {
  const inv = useInvitation();
  const v = parler(inv.registre);
  const [brouillon, setBrouillon] = useState(inv.texte);
  const valeurInitiale = Math.min(Math.max(lien.plafondNombre ?? Math.min(30, lien.max), 1), lien.max);
  const [valeur, setValeur] = useState(valeurInitiale);
  const [sansLimite, setSansLimite] = useState(lien.sansPlafond);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const texteChange = brouillon.trim() !== inv.texte.trim();
  const nombreChange = sansLimite !== lien.sansPlafond || (!sansLimite && valeur !== lien.plafondNombre);
  const n = brouillon.trim().length;

  async function enregistrer() {
    setOccupe(true);
    setErreur(null);
    try {
      if (texteChange) {
        const rep = await fetch("/api/collectif/invitation", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token: inv.token, texte: brouillon }),
        });
        const json = (await rep.json().catch(() => ({}))) as { texte?: unknown; message?: unknown };
        if (!rep.ok || typeof json.texte !== "string") {
          setErreur(typeof json.message === "string" ? json.message : `Non enregistré (erreur ${rep.status}).`);
          return;
        }
        inv.garder(json.texte);
      }
      if (nombreChange) {
        const rep = await fetch("/api/collectif/provenances", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token: inv.token, ...corpsModifierLien(lien.id, lien.nom, valeur, sansLimite) }),
        });
        const json = (await rep.json().catch(() => ({}))) as { message?: unknown };
        if (!rep.ok) {
          setErreur(typeof json.message === "string" ? json.message : `Nombre non enregistré (erreur ${rep.status}).`);
          return;
        }
      }
      onEnregistre();
    } catch {
      setErreur("Pas de réseau.");
    } finally {
      setOccupe(false);
    }
  }

  return (
    <Fenetre titre="Modifier" onFermer={onFermer}>
      <div className="ec-reglage">
        <label className="ec-reglage-champ">
          <span className="ec-reglage-titre">Le message</span>
          <textarea
            className="ec-champ ec-zone-texte ec-reglage-zone"
            rows={3}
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
        <NombreParPersonne
          valeur={valeur}
          sansLimite={sansLimite}
          max={lien.max}
          sansLimitePossible={lien.sansLimitePossible}
          onChange={(x, sans) => {
            setValeur(x);
            setSansLimite(sans);
          }}
        />
        {erreur ? (
          <p className="ec-note ec-note--erreur" role="alert">
            {erreur}
          </p>
        ) : null}
        <button type="button" className="ec-bouton ec-bouton--plein" disabled={occupe || (!texteChange && !nombreChange)} onClick={() => void enregistrer()}>
          {occupe ? "Un instant…" : "Enregistrer"}
        </button>
      </div>
    </Fenetre>
  );
}
