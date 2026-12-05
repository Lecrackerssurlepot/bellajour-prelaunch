"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { cheminDeFer, idsPlanche } from "@/lib/mise-en-page/editeur";
import { ID_COUVERTURE, idsCouverture } from "@/lib/mise-en-page/couverture";
import { estDerniere } from "@/lib/mise-en-page/magazine";
import { paireParId } from "@/lib/mise-en-page/style";
import { cls, pluriel, useEd } from "./contexte";

/**
 * La BANDE du haut (refonte UX, 04/12 soir, maquettes « ux-editeur-bande ») : sous la barre, sur toute la largeur, elle change selon ce
 * qu'on a cliqué. Une photo (`BarrePhoto`) ou un texte (la scène) s'y posent par portail dans `.ed-ctx-sel` ; rien de choisi, c'est la
 * double (`BandeDouble`) : où l'on est, les polices. Les couleurs, les motifs et le pourquoi vivent dans le RAIL de droite (`Rail`,
 * 05/12 : « à droite, accessibles pour glisser ») ; les gabarits sous la page (`GabaritsBibliotheque`).
 */

/** Un bouton de la bande qui ouvre un PETIT panneau juste dessous. 05/12 : le panneau part par portail dans `.ed-racine` (il passait
 *  sous la page et les gabarits, la bande faisant contexte d'empilement) ; un seul ouvert à la fois (`ui.menu`), refermé par un clic
 *  ailleurs (le gestionnaire global garde `.ed-ancre` et `.ed-dr-pop`). */
export function Deroule({ id, label, titre, children, droite }: {
  id: string; label: React.ReactNode; titre: string; children: React.ReactNode; droite?: boolean;
}) {
  const { ui, majUi } = useEd();
  const ouvert = ui.menu === id;
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number }>({ top: 0, left: 0 });
  const [racine, setRacine] = useState<Element | null>(null);
  return (
    <span className="ed-ancre ed-dr">
      <button type="button" className={cls("ed-bh-bt", ouvert && "ed-bh-bt--on")} aria-expanded={ouvert} aria-haspopup="dialog" title={titre}
        onClick={(e) => {
          if (ouvert) { majUi({ menu: null }); return; }
          const r = e.currentTarget.getBoundingClientRect();
          setRacine(e.currentTarget.closest(".ed-racine"));
          setPos(droite ? { top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) } : { top: r.bottom + 8, left: Math.max(8, Math.min(r.left - 8, window.innerWidth - 300)) });
          majUi({ menu: id });
        }}>{label}</button>
      {ouvert && racine ? createPortal(
        <div className="ed-dr-pop" style={pos} role="dialog" aria-label={titre} onPointerDown={(e) => e.stopPropagation()}>{children}</div>, racine) : null}
    </span>
  );
}

/** Ferme la bande : ce qui est choisi ne l'est plus (Échap fait pareil). */
export function FermerBande({ onFermer }: { onFermer: () => void }) {
  return (
    <span className="ed-bh-fin">
      <button type="button" className="ed-bh-fermer" title="Fermer · Échap" aria-label="Fermer" onClick={onFermer}>
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" /></svg>
      </button>
    </span>
  );
}

/** Rien de choisi : la double et ses polices. */
export function BandeDouble() {
  const { etat, majUi } = useEd();
  const m = etat.magazine;
  const surCouv = etat.plancheCourante === ID_COUVERTURE;
  const ip = m.planches.findIndex((p) => p.id === etat.plancheCourante);
  const pl = ip >= 0 ? m.planches[ip] : null;
  const v = ip >= 0 ? cheminDeFer(etat)[ip] : null;
  const titre = surCouv ? "Couverture" : ip === 0 ? "Page 1" : pl && estDerniere(m, ip) ? "Dernière page" : `Double ${ip}`;
  const n = surCouv ? idsCouverture(m.couverture).length : pl ? idsPlanche(pl).length : 0;
  const pages = v ? (String(v.pages).includes("-") ? `Pages ${String(v.pages).replace("-", " et ")}` : `Page ${v.pages}`) : null;
  const paire = m.style ? paireParId(m.style.paire) : null;
  return (
    <section className="ed-bh" aria-label={titre}>
      <span className="ed-bh-quoi"><b>{titre}</b><small>{[pages, pluriel(n, "photo")].filter(Boolean).join(" · ")}</small></span>
      <span className="ed-bh-g">
        <em>Polices</em>
        <button type="button" className="ed-bh-bt ed-bh-champ" title="Polices et couleurs du magazine" onClick={() => majUi({ menu: null, style: true })}>
          <i className="ed-bh-aa" aria-hidden="true">Aa</i>{paire ? paire.nom : "Celles du gabarit"}
        </button>
      </span>
      <span className="ed-bh-g ed-bh-astuce"><small>Choisir une photo ou un texte pour le régler</small></span>
    </section>
  );
}
