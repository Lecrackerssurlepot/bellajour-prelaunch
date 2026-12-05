"use client";

import { useEffect, useState } from "react";
import { cls, useEd } from "./contexte";
import { Palette } from "./Palette";
import { CLE_POURQUOI, Pourquoi } from "./Pourquoi";

/**
 * Le RAIL de droite (05/12, retour de Mathias sur la bande : « les couleurs, les motifs, à droite, accessibles pour glisser ») :
 * toujours ouvert à côté de la page, rien ne la recouvre. Deux onglets : Couleurs (la palette et les motifs, à glisser sur une page
 * ou un texte ; un clic colore le texte choisi) et Pourquoi (la trace de la page, qui était un grand volet sur le magazine).
 * Il se replie (la page reprend la largeur) ; l'onglet et le pli sont gardés sur ce Mac.
 */

const CLE_RAIL = "bj-mep-rail";
type Onglet = "couleurs" | "pourquoi";
type Memo = { onglet: Onglet; replie: boolean };

const lire = (): Memo => {
  try {
    const v = JSON.parse(window.localStorage.getItem(CLE_RAIL) ?? "{}") as Partial<Memo>;
    return { onglet: v.onglet === "pourquoi" ? "pourquoi" : "couleurs", replie: v.replie === true };
  } catch { return { onglet: "couleurs", replie: false }; }
};

export function Rail() {
  const { majUi, ui } = useEd();
  const [m, setM] = useState<Memo>(() => (typeof window === "undefined" ? { onglet: "couleurs", replie: false } : lire()));
  const voitPourquoi = m.onglet === "pourquoi" && !m.replie;
  useEffect(() => { if (voitPourquoi && !ui.pourquoi) majUi({ pourquoi: true }); }, [voitPourquoi, ui.pourquoi, majUi]);
  const changer = (n: Partial<Memo>) => {
    const x = { ...m, ...n };
    setM(x);
    if (x.onglet === "pourquoi" && !x.replie) { majUi({ pourquoi: true }); try { window.localStorage.setItem(CLE_POURQUOI, "1"); } catch { /* stockage refusé */ } }
    try { window.localStorage.setItem(CLE_RAIL, JSON.stringify(x)); } catch { /* stockage refusé : vaut pour la séance */ }
  };
  if (m.replie) {
    return (
      <aside className="ed-rail ed-rail--replie" aria-label="Couleurs">
        <button type="button" className="ed-rail-ouvrir" title="Ouvrir les couleurs" aria-label="Ouvrir les couleurs" onClick={() => changer({ replie: false })}>
          <i className="ed-bh-arc" aria-hidden="true" /><span>Couleurs</span>
        </button>
      </aside>
    );
  }
  return (
    <aside className="ed-rail" aria-label="Couleurs et pourquoi" onPointerDown={(e) => e.stopPropagation()}>
      <div className="ed-rail-tete" role="tablist">
        {(["couleurs", "pourquoi"] as const).map((o) => (
          <button key={o} type="button" role="tab" aria-selected={m.onglet === o} className={cls("ed-rail-onglet", m.onglet === o && "ed-rail-onglet--on")}
            onClick={() => changer({ onglet: o })}>{o === "couleurs" ? "Couleurs" : "Pourquoi"}</button>
        ))}
        <button type="button" className="ed-rail-replier" title="Replier" aria-label="Replier" onClick={() => changer({ replie: true })}>
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 2.5v11M3 4.5 6.5 8 3 11.5M6.5 8h4" /></svg>
        </button>
      </div>
      <div className="ed-rail-corps">{m.onglet === "couleurs" ? <Palette /> : <Pourquoi />}</div>
    </aside>
  );
}
