"use client";

/* La hauteur de la colonne de filtres de la page Photos, à l'ordinateur (09/12, retour de Mathias : « on ne peut pas descendre jusqu'au bout de la liste »).
   La colonne est collante (`position: sticky`) dans la colonne de contenu, qui défile. Sa hauteur maximale ne peut pas être un nombre fixe : tant qu'elle n'est pas
   collée, son bord haut est sous l'en-tête de la page, et une hauteur « de la fenêtre entière » pousse son pied SOUS le bord visible (les dernières lignes sont
   inatteignables : la colonne défile bien, mais son fond est hors de l'écran). On mesure donc : place visible = bas de la zone qui défile moins le haut actuel de
   la colonne. Elle grandit à mesure que la page défile, jusqu'à la valeur de la feuille de style une fois collée (`--ec-ph-col-h`). Aucune mesure sur téléphone (la
   colonne est masquée : un rectangle vide). */

import { useEffect, type RefObject } from "react";

/** La marge laissée sous la colonne : le même souffle qu'au-dessus d'elle (`--m-espace-4`, 16 px). */
const MARGE_BAS = 16;
/** Jamais plus basse : une colonne de quelques lignes reste lisible même tout en bas de page. */
const HAUTEUR_MIN = 240;

function zoneQuiDefile(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if (y === "auto" || y === "scroll") return p;
  }
  return null;
}

export function useHauteurColonne(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const zone = zoneQuiDefile(el);
    let trame = 0;
    let derniere = "";
    const mesurer = () => {
      trame = 0;
      const r = el.getBoundingClientRect();
      if (r.width === 0) {
        derniere = "";
        el.style.removeProperty("--ec-ph-col-h");
        return;
      }
      const bas = zone ? zone.getBoundingClientRect().bottom : window.innerHeight;
      const place = Math.floor(bas - r.top - MARGE_BAS);
      const valeur = `${Math.max(HAUTEUR_MIN, place)}px`;
      /* N'écrire que si la place a changé : une écriture à chaque image du défilement relance la mise en page (défilement saccadé, 09/12). */
      if (valeur !== derniere) {
        derniere = valeur;
        el.style.setProperty("--ec-ph-col-h", valeur);
      }
    };
    const demander = () => {
      if (!trame) trame = requestAnimationFrame(mesurer);
    };
    mesurer();
    const cible: HTMLElement | Window = zone ?? window;
    cible.addEventListener("scroll", demander, { passive: true });
    window.addEventListener("resize", demander);
    return () => {
      cible.removeEventListener("scroll", demander);
      window.removeEventListener("resize", demander);
      if (trame) cancelAnimationFrame(trame);
      el.style.removeProperty("--ec-ph-col-h");
    };
  }, [ref]);
}
