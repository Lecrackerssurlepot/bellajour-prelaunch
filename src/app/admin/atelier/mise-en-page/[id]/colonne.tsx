"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

/**
 * La COLONNE du réglage (refonte UX, 03-04/12) : à droite de la planche, elle montre toujours ce qui est choisi. Une photo (`BarrePhoto`),
 * un texte (`ColonneTexte`, posé par la scène) viennent s'y loger par portail dans `.ed-col-sel` ; rien de choisi, la fiche du double
 * (`ColonneDouble`). Absente (confrontation, tri plein écran), rien ne s'affiche.
 */

const slot = () => document.querySelector<HTMLElement>(".mep-editeur .ed-col-sel");
const sAbonner = (fn: () => void) => { const o = new MutationObserver(fn); o.observe(document.body, { childList: true, subtree: true }); return () => o.disconnect(); };

/** La place du réglage dans la colonne, ou null. */
export const useColonne = (): HTMLElement | null => useSyncExternalStore(sAbonner, slot, () => null);

/** Pose ses enfants dans la colonne (rien si elle n'est pas là). Les événements remontent l'arbre React comme avant. */
export function DansColonne({ children }: { children: React.ReactNode }) {
  const cible = useColonne();
  return cible ? createPortal(children, cible) : null;
}
