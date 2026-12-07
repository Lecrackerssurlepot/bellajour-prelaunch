/* caseFin de <Grille> (Collecte.tsx), quand peu de photos et casePourInviter */
const casePourInviter = p.ecrire && p.ouverte && !albums && !filtree && !cocherActif && !prefereesActif;
caseFin={
  peu && casePourInviter ? (
    <button type="button" className="ec-ph-t ec-ph-t--inviter ec-ph-tel" onClick={() => { fermerAvis(); setInviter(true); }}>
      <span>Inviter</span>
      <span>QR code</span>
    </button>
  ) : null
}
