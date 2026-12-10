"use client";

/* Inviter par QR code, au téléphone (planches du 04/12/2026, « 1 · Tableau de bord » et « 2 · Photos »).

   Une seule pièce pour les deux écrans : le tableau de bord (carte Photos sans photo, fenêtre « Inviter ») et la page
   Photos (écran vide, case « Inviter · QR code »). Elle montre le QR du lien de groupe le plus récent ; s'il n'en existe
   aucun, UN seul geste « Créer le QR code » écrit un lien par la route existante (`/api/collectif/provenances`), au nom de
   l'événement, avec le nombre de photos par défaut de la fenêtre de création (30, ou le plus haut permis). Jamais de
   création au simple affichage : rien ne part sans un toucher. La route reste seule juge du nom (un nom réservé est
   refusé, et sa phrase s'affiche ici telle quelle). */

import { useState } from "react";
import { partagerSurLeTelephone } from "@/lib/collectif/photosSimples";
import { copierLeMessage, donneesDePartage, useTelephonePartageur, type ContexteMessage, type LienPartage } from "./LienContribution";
import QrCode from "./QrCode";
import "./qr-inviter.css";

/** Le lien à montrer (le plus récent s'il existe, sinon celui qu'on vient de créer) et le geste qui en crée un. */
export function useQrDuLien(o: { token: string; max: number; evenement: string; existant: LienPartage | null; onCree?: () => void }) {
  const [cree, setCree] = useState<LienPartage | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const lien = o.existant ?? cree;

  async function creer() {
    if (occupe || lien) return;
    setOccupe(true);
    setErreur(null);
    const nom = o.evenement.trim().slice(0, 80) || "Les participants";
    try {
      const rep = await fetch("/api/collectif/provenances", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: o.token, libelle: nom, plafond: Math.min(30, o.max) }),
      });
      const json = (await rep.json().catch(() => ({}))) as { chemin?: string; libelle?: string; plafond?: string; message?: string };
      if (!rep.ok || !json.chemin) {
        setErreur(json.message ?? `Lien non créé (erreur ${rep.status}).`);
        return;
      }
      setCree({ libelle: json.libelle ?? nom, url: `${window.location.origin}${json.chemin}`, plafond: json.plafond ?? "", recues: 0 });
      o.onCree?.();
    } catch {
      setErreur("Pas de réseau. Aucun lien créé.");
    } finally {
      setOccupe(false);
    }
  }
  return { lien, creer, occupe, erreur };
}

export type QrDuLien = ReturnType<typeof useQrDuLien>;

/** « Partager » : au téléphone, la feuille de l'iPhone d'un toucher (si elle ne s'ouvre pas, le message est copié). À l'ordinateur (09/12, retour de Mathias),
    le bouton principal est « Copier le message » : le texte écrit pour ce groupe, adresse comprise, puis « Copié ». */
export function BoutonPartager({ lien, contexte, clair }: { lien: LienPartage; contexte: ContexteMessage; clair?: boolean }) {
  const [copie, setCopie] = useState<"" | "ok" | "non">("");
  const telephone = useTelephonePartageur();
  async function copier() {
    const ok = await copierLeMessage(lien, contexte);
    setCopie(ok ? "ok" : "non");
    if (ok) setTimeout(() => setCopie(""), 2000);
  }
  async function partager() {
    if (!telephone) {
      await copier();
      return;
    }
    const issue = await partagerSurLeTelephone(typeof navigator === "undefined" ? undefined : navigator, true, donneesDePartage(lien, contexte));
    if (issue === "repli") await copier();
  }
  const libelle = telephone ? "Partager" : "Copier le message";
  return (
    <button type="button" className={clair ? "ec-bouton ec-bouton--clair" : "ec-bouton"} onClick={() => void partager()}>
      {copie === "ok" ? (telephone ? "Message copié" : "Copié") : copie === "non" ? "Copie impossible" : libelle}
    </button>
  );
}

/** Le QR du lien, ou, sans lien, le seul geste « Créer le QR code » dans un cadre de la même taille (rien ne saute à l'écran). */
export function CadreQr({ qr, taille = 188, onAgrandir }: { qr: QrDuLien; taille?: number; /** Le QR touché s'ouvre en grand (10/12). */ onAgrandir?: () => void }) {
  return (
    <div className="ec-qri">
      {qr.lien && onAgrandir ? (
        <button type="button" className="ec-qri-code ec-qri-code--bouton" onClick={onAgrandir} aria-label={`Agrandir le QR code du lien « ${qr.lien.libelle} »`}>
          <QrCode texte={qr.lien.url} taille={taille} etiquette={`QR code du lien « ${qr.lien.libelle} »`} />
        </button>
      ) : qr.lien ? (
        <div className="ec-qri-code">
          <QrCode texte={qr.lien.url} taille={taille} etiquette={`QR code du lien « ${qr.lien.libelle} »`} />
        </div>
      ) : (
        <div className="ec-qri-vide" style={{ width: taille, height: taille }}>
          <button type="button" className="ec-bouton" disabled={qr.occupe} onClick={() => void qr.creer()}>
            {qr.occupe ? "Un instant…" : "Créer le QR code"}
          </button>
        </div>
      )}
      {qr.erreur ? (
        <p className="ec-note ec-note--erreur" role="alert">
          {qr.erreur}
        </p>
      ) : null}
    </div>
  );
}
