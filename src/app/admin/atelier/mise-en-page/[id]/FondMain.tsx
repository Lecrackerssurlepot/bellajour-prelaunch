"use client";

import { useEffect } from "react";
import { BANDE_FOND_MIN, type BandeFond, type BandesPlanche } from "@/lib/mise-en-page/couleursLibres";
import type { CoteSeul, Planche } from "@/lib/mise-en-page/magazine";
import { PAGE_H, PAGE_L, PLANCHE_L } from "@/lib/mise-en-page/geometrie";
import { pc, useEd } from "./contexte";

/**
 * 07/12 : le fond (couleur et motif) d'une page se prend À LA MAIN, comme un objet. Un clic dessus le sélectionne : un cadre, un
 * bouton « Retirer », et deux poignées (haut, bas) qu'on tire pour n'en garder qu'une bande, sur une page ou sur la double entière
 * (« à mi-hauteur sur les deux pages »). Pendant qu'on tire, la planche se redessine avec la bande provisoire ; le geste ne part qu'au
 * lâcher (une seule entrée d'historique). Les bords s'aimantent au milieu, aux tiers et aux bords des photos de la page.
 */

export type FondChoisi = { plancheId: string; cible: "gauche" | "droite" | "double" };
export type BandeProvisoire = { plancheId: string; bande: BandesPlanche };

/** La distance (mm) à laquelle un bord tiré s'accroche à une ligne. */
const AIMANT_MM = 3;

const habille = (pl: Planche, c: "gauche" | "droite") => !!(pl.fond?.[c] || pl.motif?.[c]);
const memeBande = (a?: BandeFond, b?: BandeFond) => (!a && !b) || (!!a && !!b && a.y0 === b.y0 && a.y1 === b.y1);

/**
 * Le fond sous un clic (mm, repère planche), ou `null` s'il n'y en a pas là. Une double habillée pareil des deux côtés (même
 * couleur, même motif, même bande) se prend d'un bloc.
 */
export function fondSousClic(pl: Planche, seule: CoteSeul | null, x: number, y: number): FondChoisi | null {
  const cote = seule ?? (x < PAGE_L ? "gauche" : "droite");
  if (!habille(pl, cote)) return null;
  const b = pl.bande?.[cote];
  if (b && (y < b.y0 || y > b.y1)) return null;
  if (seule) return { plancheId: pl.id, cible: seule };
  const autre = cote === "gauche" ? "droite" : "gauche";
  const pareil = habille(pl, autre) && (pl.fond?.gauche ?? null) === (pl.fond?.droite ?? null)
    && (pl.motif?.gauche?.id ?? null) === (pl.motif?.droite?.id ?? null) && memeBande(pl.bande?.gauche, pl.bande?.droite);
  return { plancheId: pl.id, cible: pareil ? "double" : cote };
}

export function FondMain({ pl, choisi, lignes, provisoire, choisir, tirer }: {
  pl: Planche;
  choisi: FondChoisi;
  /** les bords des photos de la page (mm), où un bord tiré s'accroche */
  lignes: number[];
  provisoire: BandeProvisoire | null;
  choisir: (f: FondChoisi | null) => void;
  tirer: (b: BandeProvisoire | null) => void;
}) {
  const { envoyer } = useEd();
  const cotes: ("gauche" | "droite")[] = choisi.cible === "double" ? ["gauche", "droite"] : [choisi.cible];

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") choisir(null); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [choisir]);

  const bandes = provisoire?.plancheId === pl.id ? provisoire.bande : pl.bande;
  const b = bandes?.[cotes[0]] ?? { y0: 0, y1: PAGE_H };
  const x0 = choisi.cible === "droite" ? PAGE_L : 0;
  const l = choisi.cible === "double" ? PLANCHE_L : PAGE_L;
  const cibles = [0, PAGE_H, PAGE_H / 2, PAGE_H / 3, (2 * PAGE_H) / 3, ...lignes];

  const tenir = (bord: "haut" | "bas") => (e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const planche = e.currentTarget.closest(".ed-planche");
    if (!planche) return;
    const r = planche.getBoundingClientRect();
    const depart = { ...b };
    let courant: BandeFond = depart;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const bouger = (ev: PointerEvent) => {
      let y = ((ev.clientY - r.top) / r.height) * PAGE_H;
      const proche = cibles.reduce((a, c) => (Math.abs(c - y) < Math.abs(a - y) ? c : a), cibles[0]);
      if (Math.abs(proche - y) <= AIMANT_MM) y = proche;
      courant = bord === "haut"
        ? { y0: Math.max(0, Math.min(y, depart.y1 - BANDE_FOND_MIN)), y1: depart.y1 }
        : { y0: depart.y0, y1: Math.min(PAGE_H, Math.max(y, depart.y0 + BANDE_FOND_MIN)) };
      const n: BandesPlanche = { ...(pl.bande ?? {}) };
      for (const c of cotes) n[c] = courant;
      tirer({ plancheId: pl.id, bande: n });
    };
    const lacher = () => {
      el.removeEventListener("pointermove", bouger);
      el.removeEventListener("pointerup", lacher);
      el.removeEventListener("pointercancel", lacher);
      tirer(null);
      if (courant === depart) return;
      const pleine = courant.y0 <= 0 && courant.y1 >= PAGE_H;
      envoyer({ type: "borderFond", plancheId: pl.id, cible: choisi.cible, bande: pleine ? null : courant });
    };
    el.addEventListener("pointermove", bouger);
    el.addEventListener("pointerup", lacher);
    el.addEventListener("pointercancel", lacher);
  };

  const retirer = (e: React.MouseEvent) => {
    e.stopPropagation();
    choisir(null);
    envoyer({ type: "retirerFond", plancheId: pl.id, cible: choisi.cible });
  };

  return (
    <div className="ed-fondmain" style={{ left: pc(x0, PLANCHE_L), width: pc(l, PLANCHE_L), top: pc(b.y0, PAGE_H), height: pc(b.y1 - b.y0, PAGE_H) }}
      onClick={(e) => e.stopPropagation()}>
      <span className="ed-fondmain-poignee ed-fondmain-poignee--haut" role="slider" aria-label="Haut du fond" aria-valuemin={0} aria-valuemax={PAGE_H} aria-valuenow={Math.round(b.y0)} onPointerDown={tenir("haut")}><i /></span>
      <span className="ed-fondmain-poignee ed-fondmain-poignee--bas" role="slider" aria-label="Bas du fond" aria-valuemin={0} aria-valuemax={PAGE_H} aria-valuenow={Math.round(b.y1)} onPointerDown={tenir("bas")}><i /></span>
      <button type="button" className="ed-bt ed-bt--action ed-fondmain-retirer" onClick={retirer}>Retirer le fond</button>
    </div>
  );
}
