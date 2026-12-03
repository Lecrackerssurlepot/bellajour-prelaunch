/**
 * La forme d'un texte À L'ÉCRAN (02/12, formeTexte.ts) : le style de la boîte VIRTUELLE d'un texte déformé. Le texte se compose dans
 * l / sx × h / sy (le retrait de `.ed-txt` compris, mis à l'échelle avec lui, comme au PDF), aligné et calé par flex et text-align, puis la
 * boîte est mise à l'échelle depuis le coin haut gauche : elle remplit exactement le cadre. Pur (aucun React à l'exécution) : le harnais
 * le relit (`verif-mep-forme-texte.ts`).
 */

import type { CSSProperties } from "react";
import type { MiseDuTexte } from "@/lib/mise-en-page/formeTexte";

export function styleBoiteForme(mise: MiseDuTexte): CSSProperties {
  return {
    position: "absolute", left: 0, top: 0, width: `${100 / mise.sx}%`, height: `${100 / mise.sy}%`, boxSizing: "border-box", padding: "0 0.15cqw",
    transform: mise.sx !== 1 || mise.sy !== 1 ? `scale(${mise.sx}, ${mise.sy})` : undefined, transformOrigin: "0 0",
    display: "flex", flexDirection: "column", justifyContent: mise.calage === "milieu" ? "center" : mise.calage === "bas" ? "flex-end" : "flex-start",
    textAlign: mise.aligne === "centre" ? "center" : mise.aligne === "droite" ? "right" : "left", whiteSpace: "pre-wrap",
    lineHeight: mise.interligne, letterSpacing: mise.approche ? `${mise.approche}em` : undefined,
  };
}
