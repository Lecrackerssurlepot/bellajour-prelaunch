"use client";

import { avecTexte, type ZoneDuTexte } from "./modeleBibliotheque";
import { BORNES_REGLAGES, reglagesVides, type ReglagesGabarit } from "@/lib/mise-en-page/reglagesGabarit";
import { aimanter, DEPLACEMENT, type Cible, type Guide, type Lignes } from "@/lib/mise-en-page/editeur";
import { PLANCHE_L, type Rect } from "@/lib/mise-en-page/geometrie";
import { cls, fermerTexteDom, useEd } from "./contexte";

/**
 * La barre du texte (01/12) : un texte sélectionné dans la scène se règle SUR PLACE, près de lui. Taille (− / +, un pas de 5 %), devant ou
 * derrière quand il recoupe une photo, vertical quand le gabarit le permet, masquer, et la poignée qui le tire (le décalage, borné à ±10 mm :
 * on tire, le texte suit, le réglage s'écrit au lâcher). Tout passe par `reglerGabarit` (annulable, une entrée) ; ce que le moteur n'a pas pu
 * tenir se dit en deux mots. Elle ne touche ni `placerCadre` (les photos) ni le contenu du texte : la saisie reste ouverte pendant qu'on règle.
 */

/** L'aimant s'accroche à 6 pixels d'écran, comme pour les photos. */
const AIMANT_PX = 6;

export function BarreTexte({ plancheId, cible, info, style, onDeplace, mode = "complet", aimant, onGuides }: {
  plancheId: string; cible: Cible; info: ZoneDuTexte; style?: React.CSSProperties;
  /** Refonte UX (04/12) : « poignee » ne garde que la poignée (sur la page), « colonne » les réglages sans poignée (dans la colonne). */
  mode?: "complet" | "poignee" | "colonne";
  /** Le décalage en cours de tirage, en mm À L'ÉCRAN (null : fini) : le texte lui-même se déplace dans la scène. */
  onDeplace: (mm: { x: number; y: number } | null) => void;
  /** 04/12 soir : l'aimant allumé, la place du texte à l'écran et les lignes où il s'accroche (⌘ tenu le coupe) ; null : éteint. */
  aimant?: { rect: Rect; lignes: Lignes } | null;
  /** Les lignes où le texte s'accroche pendant qu'on le tire (vide au lâcher). */
  onGuides?: (g: Guide[]) => void;
}) {
  const { envoyer, majUi, lectureSeule: ro } = useEd();
  const { zone: z, reglages: r, reglage: rz } = info;
  const taille = rz.taille ?? BORNES_REGLAGES.taille.neutre;
  const plan = rz.plan ?? "devant";
  const vertical = rz.vertical ?? z.vertical;
  const peutVertical = z.role !== "texte" || z.vertical;
  /* un réglage ferme la saisie (comme tout geste) : on y inscrit d'abord ce qui est tapé, sinon il serait perdu */
  const regler = (n: ReglagesGabarit) => {
    if (document.querySelector(".ed-txt--edit")) fermerTexteDom(envoyer);
    envoyer({ type: "reglerGabarit", plancheId, cible, reglages: reglagesVides(n) ? null : n });
  };
  const pas = (sens: 1 | -1) => regler(avecTexte(r, z.zone, { taille: Math.min(z.taillePct.max, Math.max(z.taillePct.min, taille + sens * z.taillePct.pas)) }));

  /* tirer : le décalage se lit dans le repère du gabarit (une page gauche, ou une double retournée, est en miroir) ; bornes à ±DECALAGE_MAX */
  const tirer = (e: React.PointerEvent<HTMLElement>) => {
    if (ro) return;
    e.preventDefault();
    e.stopPropagation();
    const planche = e.currentTarget.closest(".ed-planche");
    if (!planche) return;
    const mmParPx = PLANCHE_L / planche.getBoundingClientRect().width;
    const x0 = e.clientX, y0 = e.clientY;
    const base = rz.decalage ?? { x: 0, y: 0 };
    const { min, max, pas: p } = BORNES_REGLAGES.decalage;
    const borne = (v: number) => Math.min(max, Math.max(min, Math.round(v / p) * p));
    const sens = info.miroir ? -1 : 1;
    let fin = base;
    const mv = (ev: PointerEvent) => {
      /* le décalage À L'ÉCRAN ; l'aimant (04/12 soir) accroche les bords et le centre du texte aux pages, aux marges et aux autres cadres */
      let dx = (ev.clientX - x0) * mmParPx;
      let dy = (ev.clientY - y0) * mmParPx;
      let guides: Guide[] = [];
      if (aimant && !ev.metaKey) {
        const a = aimanter({ x: aimant.rect.x + dx, y: aimant.rect.y + dy, l: aimant.rect.l, h: aimant.rect.h }, DEPLACEMENT, aimant.lignes, AIMANT_PX * mmParPx);
        dx = a.rect.x - aimant.rect.x;
        dy = a.rect.y - aimant.rect.y;
        guides = a.guides;
      }
      fin = { x: borne(base.x + sens * dx), y: borne(base.y + dy) };
      onDeplace({ x: sens * (fin.x - base.x), y: fin.y - base.y });
      onGuides?.(guides);
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      onDeplace(null);
      onGuides?.([]);
      if (fin.x !== base.x || fin.y !== base.y) regler(avecTexte(r, z.zone, { decalage: fin }));
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /* le clic ne doit pas fermer la saisie du texte : on garde le focus où il est */
  const garder = (e: React.PointerEvent) => { e.stopPropagation(); if ((e.target as HTMLElement).tagName !== "INPUT") e.preventDefault(); };

  const poignee = (
    <span className="ed-txt-reg-main" role="button" tabIndex={-1} title="Tirer le texte" aria-label="Tirer le texte" onPointerDown={tirer}>
      <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 2v16M2 10h16M10 2l-2.5 2.5M10 2l2.5 2.5M10 18l-2.5-2.5M10 18l2.5-2.5M2 10l2.5-2.5M2 10l2.5 2.5M18 10l-2.5-2.5M18 10l2.5 2.5" /></svg>
    </span>
  );
  if (mode === "poignee") {
    return <div className="ed-txt-reg ed-txt-reg--poignee" style={style} role="toolbar" aria-label="Déplacer le texte" onPointerDown={garder} onClick={(e) => e.stopPropagation()}>{poignee}</div>;
  }
  const taille_ = (
    <span className="ed-txt-reg-taille" role="group" aria-label="Taille">
      <button type="button" aria-label="Plus petit" disabled={ro || taille <= z.taillePct.min} onClick={() => pas(-1)}>−</button>
      <output>{taille} %</output>
      <button type="button" aria-label="Plus grand" disabled={ro || taille >= z.taillePct.max} onClick={() => pas(1)}>+</button>
    </span>
  );
  const plan_ = z.surPhoto ? (
    <span className="ed-txt-reg-duo" role="group" aria-label="Plan">
      {BORNES_REGLAGES.plan.map((v) => (
        <button key={v} type="button" aria-pressed={plan === v} disabled={ro} onClick={() => regler(avecTexte(r, z.zone, { plan: v }))}>{v === "devant" ? "Devant" : "Derrière"}</button>
      ))}
    </span>
  ) : null;
  const vertical_ = peutVertical ? <button type="button" className={cls("ed-txt-reg-bt")} aria-pressed={vertical} disabled={ro} onClick={() => regler(avecTexte(r, z.zone, { vertical: !vertical }))}>Vertical</button> : null;
  const masquer = <button type="button" className="ed-txt-reg-bt" disabled={ro} onClick={() => { majUi({ texteSel: null }); regler(avecTexte(r, z.zone, { present: false })); }}>Masquer</button>;
  const nonTenus = info.nonTenus.map((x) => <em key={x.phrase} className="ed-txt-reg-non" title={x.phrase}>{x.mot}</em>);
  if (mode === "colonne") {
    return (
      <div className="ed-ct-reg" role="group" aria-label="Réglages du texte" onPointerDown={garder} onClick={(e) => e.stopPropagation()}>
        <span className="ed-ct-l"><em>Taille</em>{taille_}</span>
        {plan_ ? <span className="ed-ct-l"><em>Plan</em>{plan_}</span> : null}
        {vertical_ ? <span className="ed-ct-l">{vertical_}</span> : null}
        {nonTenus.length ? <span className="ed-ct-l">{nonTenus}</span> : null}
        <span className="ed-ct-fin">{masquer}</span>
      </div>
    );
  }
  return (
    <div className="ed-txt-reg" style={style} role="toolbar" aria-label="Réglages du texte" onPointerDown={garder} onClick={(e) => e.stopPropagation()}>
      {poignee}
      {taille_}
      {plan_}
      {vertical_}
      {masquer}
      {nonTenus}
    </div>
  );
}
