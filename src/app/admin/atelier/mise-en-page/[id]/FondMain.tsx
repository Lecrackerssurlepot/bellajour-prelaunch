"use client";

import { useEffect, useState } from "react";
import { BANDE_FOND_MIN, bandesJointes, bordsDeBande, decouperBande, hexDeCouleur, type BandeFond, type BandesPlanche, type CouleurLibre } from "@/lib/mise-en-page/couleursLibres";
import { idsPlanche } from "@/lib/mise-en-page/editeur";
import type { CoteSeul, Planche } from "@/lib/mise-en-page/magazine";
import { PAGE_H, PAGE_L, PLANCHE_L } from "@/lib/mise-en-page/geometrie";
import { Nuances } from "./Nuances";
import { pc, useEd } from "./contexte";

/**
 * 07/12 : le fond (couleur et motif) d'une page se prend À LA MAIN, comme un objet. Un clic dessus le sélectionne : un cadre, un
 * bouton « Retirer », et des poignées qu'on tire pour n'en garder qu'une partie, sur une page ou sur la double entière (« à
 * mi-hauteur sur les deux pages »). 08/12 : quatre poignées (haut, bas, et les deux côtés), et la COULEUR du fond se choisit là,
 * sur le fond lui-même ; un clic sur le blanc d'une page sans fond ouvre le même cadre, pour lui en donner un. Pendant qu'on tire,
 * la planche se redessine avec la bande provisoire ; le geste ne part qu'au lâcher (une seule entrée d'historique). Les bords
 * s'aimantent au milieu, aux tiers, au pli et aux bords des photos.
 */

export type FondChoisi = { plancheId: string; cible: "gauche" | "droite" | "double" };
export type BandeProvisoire = { plancheId: string; bande: BandesPlanche };
type Bord = "haut" | "bas" | "gauche" | "droite";

/** La distance (mm) à laquelle un bord tiré s'accroche à une ligne. */
const AIMANT_MM = 3;

const habille = (pl: Planche, c: "gauche" | "droite") => !!(pl.fond?.[c] || pl.motif?.[c]);

/**
 * Le fond sous un clic (mm, repère planche). Une double habillée pareil des deux côtés (même couleur, même motif, une bande qui
 * passe le pli) se prend d'un bloc. 08/12 : une page SANS fond se prend aussi (pour lui en donner un) ; un clic à côté d'une bande
 * réglée ne prend rien.
 */
export function fondSousClic(pl: Planche, seule: CoteSeul | null, x: number, y: number): FondChoisi | null {
  const cote = seule ?? (x < PAGE_L ? "gauche" : "droite");
  if (!habille(pl, cote)) return { plancheId: pl.id, cible: seule ?? (pl.mode === "double" && !habille(pl, cote === "gauche" ? "droite" : "gauche") ? "double" : cote) };
  const b = bordsDeBande(pl.bande?.[cote]);
  const xp = cote === "droite" ? x - PAGE_L : x;
  if (y < b.y0 || y > b.y1 || xp < b.x0 || xp > b.x1) return null;
  if (seule) return { plancheId: pl.id, cible: seule };
  const autre = cote === "gauche" ? "droite" : "gauche";
  const pareil = habille(pl, autre) && (pl.fond?.gauche ?? null) === (pl.fond?.droite ?? null)
    && (pl.motif?.gauche?.id ?? null) === (pl.motif?.droite?.id ?? null) && bandesJointes(pl.bande?.gauche, pl.bande?.droite);
  return { plancheId: pl.id, cible: pareil ? "double" : cote };
}

/** Le cadre du fond choisi, en mm REPÈRE PLANCHE. */
function cadreDe(bandes: BandesPlanche | undefined, cible: FondChoisi["cible"]): { x0: number; x1: number; y0: number; y1: number } {
  if (cible === "double") {
    const g = bordsDeBande(bandes?.gauche), d = bordsDeBande(bandes?.droite);
    return { x0: g.x0, x1: PAGE_L + d.x1, y0: g.y0, y1: g.y1 };
  }
  const b = bordsDeBande(bandes?.[cible]);
  const o = cible === "droite" ? PAGE_L : 0;
  return { x0: o + b.x0, x1: o + b.x1, y0: b.y0, y1: b.y1 };
}

export function FondMain({ pl, seule, choisi, lignes, colonnes, provisoire, choisir, tirer }: {
  pl: Planche;
  seule: CoteSeul | null;
  choisi: FondChoisi;
  /** les bords des photos (mm, repère planche), où un bord tiré s'accroche : en hauteur, en largeur */
  lignes: number[];
  colonnes: number[];
  provisoire: BandeProvisoire | null;
  choisir: (f: FondChoisi | null) => void;
  tirer: (b: BandeProvisoire | null) => void;
}) {
  const { etat, envoyer } = useEd();
  const [teintes, setTeintes] = useState(false);
  const cotes: ("gauche" | "droite")[] = choisi.cible === "double" ? ["gauche", "droite"] : [choisi.cible];
  const vide = !cotes.some((c) => habille(pl, c));
  const couleur: CouleurLibre | null = pl.fond?.[cotes[0]] ?? null;

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") choisir(null); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [choisir]);

  const bandes = provisoire?.plancheId === pl.id ? provisoire.bande : pl.bande;
  const c = cadreDe(bandes, choisi.cible);
  const o = choisi.cible === "droite" ? PAGE_L : 0;
  /* les bords permis en largeur : la page, ou la planche (la double passe toujours le pli) */
  const xMin = o, xMax = choisi.cible === "double" ? PLANCHE_L : o + PAGE_L;
  const lignesY = [0, PAGE_H, PAGE_H / 2, PAGE_H / 3, (2 * PAGE_H) / 3, ...lignes];
  const pages = choisi.cible === "double" ? [0, PAGE_L] : [o];
  const lignesX = [...pages.flatMap((p) => [p, p + PAGE_L, p + PAGE_L / 2, p + PAGE_L / 3, p + (2 * PAGE_L) / 3]), ...colonnes];
  const aimanter = (v: number, ls: number[]) => { const p = ls.reduce((a, q) => (Math.abs(q - v) < Math.abs(a - v) ? q : a), ls[0]); return Math.abs(p - v) <= AIMANT_MM ? p : v; };

  /** Le cadre (repère planche) → le geste, dans le repère de la cible. */
  const versCible = (k: typeof c): BandeFond => (choisi.cible === "double" ? k : { y0: k.y0, y1: k.y1, x0: k.x0 - o, x1: k.x1 - o });

  const tenir = (bord: Bord) => (e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const planche = e.currentTarget.closest(".ed-planche");
    if (!planche) return;
    const r = planche.getBoundingClientRect();
    const depart = { ...c };
    let courant = depart;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const bouger = (ev: PointerEvent) => {
      const x = aimanter(((ev.clientX - r.left) / r.width) * PLANCHE_L, lignesX), y = aimanter(((ev.clientY - r.top) / r.height) * PAGE_H, lignesY);
      const k = { ...depart };
      if (bord === "haut") k.y0 = Math.max(0, Math.min(y, depart.y1 - BANDE_FOND_MIN));
      else if (bord === "bas") k.y1 = Math.min(PAGE_H, Math.max(y, depart.y0 + BANDE_FOND_MIN));
      else if (bord === "gauche") k.x0 = Math.max(xMin, Math.min(x, depart.x1 - BANDE_FOND_MIN, choisi.cible === "double" ? PAGE_L - BANDE_FOND_MIN : Infinity));
      else k.x1 = Math.min(xMax, Math.max(x, depart.x0 + BANDE_FOND_MIN, choisi.cible === "double" ? PAGE_L + BANDE_FOND_MIN : -Infinity));
      courant = k;
      const d = decouperBande(seule ?? choisi.cible, versCible(k));
      if (d === false) return;
      const n: BandesPlanche = { ...(pl.bande ?? {}) };
      for (const [cc, b] of Object.entries(d) as ["gauche" | "droite", BandeFond | null][]) { if (b) n[cc] = b; else delete n[cc]; }
      tirer({ plancheId: pl.id, bande: n });
    };
    const lacher = () => {
      el.removeEventListener("pointermove", bouger);
      el.removeEventListener("pointerup", lacher);
      el.removeEventListener("pointercancel", lacher);
      tirer(null);
      if (courant === depart) return;
      const pleine = courant.y0 <= 0 && courant.y1 >= PAGE_H && courant.x0 <= xMin && courant.x1 >= xMax;
      envoyer({ type: "borderFond", plancheId: pl.id, cible: seule ?? choisi.cible, bande: pleine ? null : versCible(courant) });
    };
    el.addEventListener("pointermove", bouger);
    el.addEventListener("pointerup", lacher);
    el.addEventListener("pointercancel", lacher);
  };

  const retirer = (e: React.MouseEvent) => {
    e.stopPropagation();
    choisir(null);
    envoyer({ type: "retirerFond", plancheId: pl.id, cible: seule ?? choisi.cible });
  };
  const colorer = (v: CouleurLibre | null) => {
    /* « Sans fond » n'ôte que la couleur : un motif posé reste (Retirer enlève tout) */
    if (!v) setTeintes(false);
    envoyer({ type: "colorerFond", plancheId: pl.id, cible: seule ?? choisi.cible, couleur: v });
  };

  const poignee = (b: Bord, mot: string, val: number, max: number) => (
    <span className={`ed-fondmain-poignee ed-fondmain-poignee--${b}`} role="slider" aria-label={mot} aria-valuemin={0} aria-valuemax={max}
      aria-valuenow={Math.round(val)} onPointerDown={tenir(b)}><i /></span>
  );

  return (
    <div className={`ed-fondmain${vide ? " ed-fondmain--vide" : ""}`} style={{ left: pc(c.x0, PLANCHE_L), width: pc(c.x1 - c.x0, PLANCHE_L), top: pc(c.y0, PAGE_H), height: pc(c.y1 - c.y0, PAGE_H) }}
      onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      {!vide ? <>
        {poignee("haut", "Haut du fond", c.y0, PAGE_H)}
        {poignee("bas", "Bas du fond", c.y1, PAGE_H)}
        {poignee("gauche", "Bord gauche du fond", c.x0, PLANCHE_L)}
        {poignee("droite", "Bord droit du fond", c.x1, PLANCHE_L)}
      </> : null}
      <span className="ed-fondmain-barre">
        <button type="button" className="ed-bt ed-bt--action ed-fondmain-teinte" aria-expanded={teintes} onClick={() => setTeintes(!teintes)}>
          {couleur ? <i style={{ background: hexDeCouleur(couleur, etat.magazine.style ?? null) }} /> : null}
          {couleur ? "Couleur" : vide ? "Mettre un fond" : "Couleur dessous"}
        </button>
        {!vide ? <button type="button" className="ed-bt ed-bt--action" onClick={retirer}>Retirer</button> : null}
      </span>
      {teintes ? (
        <span className="ed-fondmain-choix">
          <Nuances compact valeur={couleur} photos={idsPlanche(pl)} retirer="Sans fond" onChoix={colorer} />
        </span>
      ) : null}
    </div>
  );
}
