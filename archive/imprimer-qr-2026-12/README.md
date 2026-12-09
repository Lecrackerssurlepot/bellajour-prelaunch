# Imprimer le QR code (retiré le 09/12/2026)

Retour de Mathias : personne n'imprimera le QR code. « Partager », « Par mail » et « Nouveau lien » suffisent.
Retirés : `BoutonImprimerQr` (QrInviter.tsx) et la ligne « Imprimer » de `FenetreQr` (LienContribution.tsx).
Restent en place, non appelés par l'espace : `lib/collectif/imprimer.ts` (`imprimerPage`) et `pageQrImprimable` (`lib/collectif/qr.ts`), pour un retour éventuel.
