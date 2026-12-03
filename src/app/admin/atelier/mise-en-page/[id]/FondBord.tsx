"use client";

import { useState } from "react";
import { idsPlanche, type Cible } from "@/lib/mise-en-page/editeur";
import { hexDeCouleur } from "@/lib/mise-en-page/couleursLibres";
import { Nuances } from "./Nuances";
import { fondDeCote } from "./modeleBibliotheque";
import { FONDS_COTE, REGLAGES_GABARIT, reglagesVides, type FondCote, type ReglagesGabarit } from "@/lib/mise-en-page/reglagesGabarit";
import type { Planche } from "@/lib/mise-en-page/magazine";
import { cls, useEd } from "./contexte";

/**
 * Le fond d'une page, réglé SUR la page (01/12) : une petite commande sur son bord extérieur (le gauche pour la page gauche, le droit pour la
 * droite), aucun / couleur / inversé. Au survol de la planche (toujours là au toucher). Elle écrit par `reglerGabarit` : le fond vit dans l'id du
 * gabarit, comme le reste de ses réglages, et « Revenir à l'origine » l'efface ; si le gabarit ne se règle pas (page vide, page retouchée à la
 * main), elle retombe sur `colorerFond` (le geste de la palette de droite), sans « inversé » (le texte ne suit pas).
 */

const MOT: Record<FondCote, string> = { aucun: "Sans fond", couleur: "Fond couleur", inverse: "Fond inversé" };
const ICONE: Record<FondCote, React.ReactNode> = {
  aucun: <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1.5" /><path d="M3.5 12.5 12.5 3.5" /></svg>,
  couleur: <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1.5" fill="currentColor" opacity="0.45" stroke="currentColor" strokeWidth="1.5" /></svg>,
  inverse: <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1.5" fill="currentColor" stroke="currentColor" strokeWidth="1.5" /></svg>,
};

export function FondBord({ pl, cible, cote }: { pl: Planche; cible: Cible; cote: "gauche" | "droite" }) {
  const { etat, envoyer } = useEd();
  const f = fondDeCote(pl, cible, cote);
  /* lot 1 UX (03/12) : la couleur du fond se CHOISIT ici (avant, « Fond couleur » posait toujours la même ; il fallait glisser depuis la palette) */
  const [choix, setChoix] = useState(false);
  const actuelle = pl.fond?.[cote] ?? null;
  const sortes: readonly FondCote[] = f.reglable ? FONDS_COTE : ["aucun", "couleur"];

  const poser = (v: FondCote) => {
    if (v === f.valeur) return;
    if (f.reglable) {
      const n: ReglagesGabarit = f.recette(v);
      envoyer({ type: "reglerGabarit", plancheId: pl.id, cible, reglages: reglagesVides(n) ? null : n });
    } else {
      envoyer({ type: "colorerFond", plancheId: pl.id, cible: cote, couleur: v === "aucun" ? null : REGLAGES_GABARIT.ROLE_COULEUR_DEFAUT });
    }
  };

  return (
    <span className={cls("ed-fondbord", cote === "gauche" ? "ed-fondbord--g" : "ed-fondbord--d")} role="group" aria-label={`Fond de la page ${cote}`}
      onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      {sortes.map((v) => (
        <button key={v} type="button" aria-pressed={f.valeur === v} aria-label={MOT[v]} title={MOT[v]} onClick={() => poser(v)}>{ICONE[v]}</button>
      ))}
      {f.valeur !== "aucun" && actuelle ? (
        <button type="button" className="ed-fondbord-teinte" aria-expanded={choix} aria-label="Choisir la couleur du fond" title="Choisir la couleur"
          onClick={() => setChoix(!choix)}><i style={{ background: hexDeCouleur(actuelle, etat.magazine.style ?? null) }} /></button>
      ) : null}
      {choix && actuelle ? (
        <span className="ed-fondbord-choix">
          <Nuances compact valeur={actuelle} photos={idsPlanche(pl)} retirer="Sans fond"
            onChoix={(c) => { if (c) envoyer({ type: "colorerFond", plancheId: pl.id, cible: cote, couleur: c }); else { poser("aucun"); setChoix(false); } }} />
        </span>
      ) : null}
    </span>
  );
}
