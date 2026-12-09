/* Le bouton « Imprimer » du QR code d'invitation, retiré le 09/12/2026 (retour de Mathias : personne n'imprimera).
   Il vivait dans `src/app/edition/_composants/QrInviter.tsx` et imprimait la feuille A4 (`pageQrImprimable`, `imprimerPage`).
   Le bouton « Imprimer » de `FenetreQr` (LienContribution.tsx) était le même geste, avec les mêmes deux appels. */
export function BoutonImprimerQr({ lien, contexte }: { lien: LienPartage; contexte: ContexteMessage }) {
  return (
    <button
      type="button"
      className="ec-bouton ec-bouton--clair"
      onClick={() => imprimerPage(pageQrImprimable({ nom: lien.libelle, url: lien.url, consigne: "Scanner pour déposer ses photos.", details: detailsDuQr(lien, contexte) }))}
    >
      Imprimer
    </button>
  );
}
