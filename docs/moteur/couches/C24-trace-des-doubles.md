# C24 · La trace des doubles : pourquoi ces photos, pourquoi ce gabarit

Couche née le 01/12/2026 pour le volet « Pourquoi » de l'éditeur : « il ne faut pas que ce soit opaque ».
**Statut : sur branche, PAS en prod.** Champs FACULTATIFS de la trace `bj-trace-analyse` version 1 (une trace d'avant se relit toujours).

## LE format (un seul ; `compositeur/trace.ts`, relu par `lireTrace`, clé inconnue = refus)
À la racine :
```
doubles?: {
  planche: number,                 // index dans le magazine proposé (0 = page 1)
  pourquoi?: string,               // la phrase de la trame (PourquoiDouble.phrase, v2)
  regles?: string[],               // ses règles
  gabarits: {                      // une entrée par partie posée : une double, ou gauche + droite
    cote: "double" | "gauche" | "droite",
    retenu: string,                // l'id du gabarit
    raison: string,                // pourquoi lui, en mots simples
    niveau?: 1 | 2 | 3,            // sous le réglage niveauGraphique
    ecartes: { id: string, raison: string }[]   // les DEUX suivants, la règle en tête (« CG-10 · … »)
  }[]                              // deux au plus
}[]
classes?: { G: string, M: string, D: string }   // le sens des classes de forme citées au journal de la trame
```
Par photo (`photos[]`) : `sujet?` (lu par l'IA), `motif?` (DA-19), `ville?` (GPS) ; absents = pas lus, jamais devinés.

## Qui le lit
`lireRaisonGabarit(trace, planche)` (`[id]/modelePourquoi.ts`) : le retenu (deux pages jointes par « + »), la raison, les écartés
(« page gauche : … » quand il y en a deux). Null quand la trace n'a pas `doubles`.
Les libellés des règles citées : `libelleRegle(id)` (registre) ; null hors registre (P-…, R…, D1…), l'écran affiche alors le code nu.

## Tests
`scripts/verif-mep-choix-gabarit.ts` (écrite, relue, compatibilité, clé inconnue, volet Pourquoi, sujet/motif/ville).

## Historique
- 01/12/2026 : couche créée.
