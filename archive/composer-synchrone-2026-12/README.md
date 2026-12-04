# La composition synchrone de l'éditeur (rangée le 04/12/2026)

Jusqu'au 04/12, `Composer.tsx` composait sur le fil principal du navigateur : `composerLocal` et `composerAvecEntree`
appelaient `composerSur` directement, et `composerAutres` composait d'office TOUTES les autres tailles (« Plus court »,
« Tout garder », « Commandé ») juste après la proposition. Sur un projet de 164 photos : environ 42 s de composition, puis
28 s pour les autres tailles, la page gelée environ 70 s.

Remplacé par :
- `src/app/admin/atelier/mise-en-page/[id]/compositeurClient.ts` : `composerEnFond` (le worker
  `public/workers/compositeur-<hash>.js`, repli sur le fil principal s'il ne vient pas), la mémoire de séance, `useCalcul` ;
- `src/lib/mise-en-page/compositeur/worker.ts` (empaqueté par `scripts/bundle-worker-compositeur.ts`, predev et prebuild) ;
- dans `Composer.tsx`, `taillesProposees` : les autres tailles sont PROPOSÉES sans être composées, chacune se compose au clic.

Pour revenir en arrière : recopier les trois fonctions de `composerSynchrone.ts` dans `Composer.tsx` et rappeler
`composerAutres(...)` à la place de `taillesProposees(...)` dans `lancer`.
