"use client";

import { useState } from "react";
import { cheminDeFer, idsPlanche } from "@/lib/mise-en-page/editeur";
import { ID_COUVERTURE, idsCouverture } from "@/lib/mise-en-page/couverture";
import { estDerniere } from "@/lib/mise-en-page/magazine";
import { paireParId } from "@/lib/mise-en-page/style";
import { cls, pluriel, useEd } from "./contexte";
import { CLE_POURQUOI, Pourquoi } from "./Pourquoi";
import { Palette } from "./Palette";

/**
 * La BANDE du haut (refonte UX, 04/12 soir, maquettes « ux-editeur-bande ») : sous la barre, sur toute la largeur, elle change selon ce
 * qu'on a cliqué. Une photo (`BarrePhoto`) ou un texte (la scène) s'y posent par portail dans `.ed-ctx-sel` ; rien de choisi, c'est la
 * double (`BandeDouble`) : où l'on est, les polices, le pourquoi. Le nuancier (la palette d'avant, à glisser) est toujours au bout.
 * La colonne de droite n'existe plus : la page prend la place. Les gabarits sont sous la page (`GabaritsBibliotheque`).
 */

/** Un bouton de la bande qui ouvre son panneau juste dessous. Panneau FIXE (la bande défile en largeur et couperait un panneau absolu) ;
 *  un seul ouvert à la fois (`ui.menu`), refermé par un clic ailleurs (le gestionnaire global garde `.ed-ancre`). */
export function Deroule({ id, label, titre, children, droite, large, onOuvrir }: {
  id: string; label: React.ReactNode; titre: string; children: React.ReactNode; droite?: boolean; large?: boolean; onOuvrir?: () => void;
}) {
  const { ui, majUi } = useEd();
  const ouvert = ui.menu === id;
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number }>({ top: 0, left: 0 });
  return (
    <span className="ed-ancre ed-dr">
      <button type="button" className={cls("ed-bh-bt", ouvert && "ed-bh-bt--on")} aria-expanded={ouvert} aria-haspopup="dialog" title={titre}
        onClick={(e) => {
          if (ouvert) { majUi({ menu: null }); return; }
          const r = e.currentTarget.getBoundingClientRect();
          setPos(droite ? { top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) } : { top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - (large ? 520 : 320))) });
          onOuvrir?.();
          majUi({ menu: id });
        }}>{label}</button>
      {ouvert ? <div className={cls("ed-dr-pop", large && "ed-dr-pop--large")} style={pos} role="dialog" aria-label={titre}>{children}</div> : null}
    </span>
  );
}

/** Rien de choisi : la double, ses polices, son pourquoi. */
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
      <span className="ed-bh-g">
        <Deroule id="bh-pourquoi" titre="Pourquoi cette page" large label={<>Pourquoi cette page</>}
          onOuvrir={() => { majUi({ pourquoi: true }); try { window.localStorage.setItem(CLE_POURQUOI, "1"); } catch { /* stockage refusé */ } }}>
          <Pourquoi />
        </Deroule>
      </span>
    </section>
  );
}

/** Toujours au bout de la bande : le nuancier du magazine (cliquer : le texte choisi ; glisser : une page ou un texte). */
export function BandeNuancier() {
  return (
    <span className="ed-bh-fin">
      <Deroule id="bh-nuancier" titre="Nuancier" droite label={<><i className="ed-bh-arc" aria-hidden="true" />Couleurs</>}>
        <Palette />
      </Deroule>
    </span>
  );
}
