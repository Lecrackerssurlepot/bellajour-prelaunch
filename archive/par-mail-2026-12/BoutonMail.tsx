/* Archivé le 09/12/2026 : le bouton « Par mail » (fenêtre Inviter, écran vide de Photos). Retiré à la demande de Mathias. */
import type { ContexteMessage, LienPartage } from "../../src/app/edition/_composants/LienContribution";
import { mailtoDuLien } from "../../src/app/edition/_composants/LienContribution";

export function BoutonMail({ lien, contexte }: { lien: LienPartage; contexte: ContexteMessage }) {
  return (
    <a className="ec-bouton ec-bouton--clair" href={mailtoDuLien(lien, contexte)}>
      Par mail
    </a>
  );
}
