"use client";

import { cheminDeFer, idsPlanche } from "@/lib/mise-en-page/editeur";
import { ID_COUVERTURE, idsCouverture } from "@/lib/mise-en-page/couverture";
import { estDerniere } from "@/lib/mise-en-page/magazine";
import { paireParId } from "@/lib/mise-en-page/style";
import { pluriel, useEd } from "./contexte";
import { GabaritsBibliotheque } from "./GabaritsBibliotheque";
import { Pourquoi } from "./Pourquoi";

/**
 * La fiche du DOUBLE (refonte UX, 04/12) : en tête de la colonne quand rien n'est choisi. Où l'on est (« Double 4 · pages 8 et 9 ·
 * 4 photos »), le gabarit, les polices du magazine, le pourquoi. Gabarits et Pourquoi sont les volets d'avant, montés ici au lieu de
 * sous la planche : mêmes gestes, rien de retiré. Les couleurs suivent juste dessous (la palette).
 */
export function ColonneDouble() {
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
    <section className="ed-cd" aria-label={titre} onPointerDown={(e) => e.stopPropagation()}>
      <header className="ed-cd-t">
        <b>{titre}</b>
        <span>{[pages, pluriel(n, "photo")].filter(Boolean).join(" · ")}</span>
      </header>
      <GabaritsBibliotheque />
      <div className="ed-cd-l">
        <em>Polices</em>
        <span className="ed-cd-pol">{paire ? <><i className="ed-cd-aa" aria-hidden="true">Aa</i>{paire.nom}</> : "Celles du gabarit"}</span>
        <button type="button" className="ed-lien" onClick={() => majUi({ style: true })}>Changer</button>
      </div>
      <Pourquoi />
    </section>
  );
}
