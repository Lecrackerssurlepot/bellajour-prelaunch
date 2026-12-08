"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { couleursPosees, idsPlanche, libelleFond, libelleMotif, libelleTexte, nomCouleur, propositionsApres, type Geste, type PoseCouleur } from "@/lib/mise-en-page/editeur";
import { hexDeCouleur, type CouleurLibre } from "@/lib/mise-en-page/couleursLibres";
import { idsCouverture, ID_COUVERTURE } from "@/lib/mise-en-page/couverture";
import { ROLES_COULEUR, estHex, normaliserHex, type RoleCouleur } from "@/lib/mise-en-page/nuancier";
import { NOM_ROLE } from "@/lib/mise-en-page/style";
import { coteSeul, type Magazine } from "@/lib/mise-en-page/magazine";
import { cls, useEd } from "./contexte";
import { couleursDesPhotos, useCombos } from "./couleursEcran";
import { cibleCouleurSous, type CibleCouleur } from "./glisser";
import { MOTIFS_FOND, aplatsDuMotif, motifParId } from "@/lib/mise-en-page/motifsFond";
import { avisMotif, coupesPossibles, couleurDeCoupe, lirePage } from "@/lib/mise-en-page/fondsRegles";
import { PAGE_H, PAGE_L } from "@/lib/mise-en-page/geometrie";
import { formeCss, pc } from "./contexte";
import "./motifs.css";

/**
 * La PALETTE (T-209, second temps, 16/11) : les couleurs À CÔTÉ du magazine. On GLISSE une pastille : lâchée sur une page elle la
 * remplit en uni, lâchée sur un texte elle le colore ; la pastille barrée retire (le fond d'une page, la couleur d'un texte). Juste
 * après, la palette PROPOSE ce qui va avec (`propositionsApres`, pur) ; un clic sur une proposition l'applique. Un simple clic sur
 * une pastille ne fait rien. Le glisser est en événements pointeur, comme celui des photos ; Échap l'annule ; l'aperçu est la page
 * qui se remplit, le texte qui change. Sur la couverture : les textes seulement (elle n'a pas de fond libre). Écran seulement.
 * 04/12 : les MOTIFS de fond se glissent de même sur une page (jamais sur un texte) ; leur couleur suit l'accord (`poserMotif`).
 * 04/12 soir : les RÈGLES du fond (fondsRegles.ts) PROPOSENT sans imposer : le motif conseillé pour la planche (un clic le pose) ou
 * pourquoi pas ici ; les COUPES possibles sur le bord d'une photo (un clic la pose, dans la dernière couleur glissée).
 */

type Pipette = new () => { open: () => Promise<{ sRGBHex: string }> };
const pipette = (): Pipette | null => (typeof window !== "undefined" ? ((window as unknown as { EyeDropper?: Pipette }).EyeDropper ?? null) : null);

type Glisse = { couleur: CouleurLibre | null; x: number; y: number; texte: string | null };
type Suite = { pose: PoseCouleur; plancheId: string; avant: Magazine; apres: Magazine | null };

const BARRE = "Retirer";

export function Palette() {
  const { etat, gesteAvecAnnuler, ui, majUi, lectureSeule: ro } = useEd();
  const style = etat.magazine.style ?? null;
  const { combos, applique } = useCombos(etat);
  const surCouverture = etat.plancheCourante === ID_COUVERTURE;
  const planche = etat.magazine.planches.find((p) => p.id === etat.plancheCourante);
  const photos = surCouverture ? idsCouverture(etat.magazine.couverture) : planche ? idsPlanche(planche) : [];
  const roles: RoleCouleur[] = applique ? [...applique.roles, ...ROLES_COULEUR.filter((r) => !applique.roles.includes(r))] : [...ROLES_COULEUR];
  const depuisPhotos = couleursDesPhotos(etat, photos, 8);
  const [libres, setLibres] = useState<string[]>([]);
  const posees = couleursPosees(etat.magazine).filter((c): c is `#${string}` => estHex(c) && !depuisPhotos.includes(c) && !libres.includes(c)).slice(0, 6);
  const P = pipette();
  const avis = planche && !surCouverture ? avisMotif(etat.magazine, planche.id, style) : null;
  const coupes = planche && !surCouverture ? coupesPossibles(etat.magazine, planche.id) : [];
  /* la dernière couleur glissée sur une page : celle des coupes proposées (sinon le profond de l'accord) */
  const [derniere, setDerniere] = useState<CouleurLibre | null>(null);

  /* ─── le glisser ─── */
  const [glisse, setGlisse] = useState<Glisse | null>(null);
  const fin = useRef<(() => void) | null>(null);
  useEffect(() => () => fin.current?.(), []);
  const etatRef = useRef(etat);
  useEffect(() => { etatRef.current = etat; });

  /* ─── ce qui va avec, après une pose ─── */
  const [suite, setSuite] = useState<Suite | null>(null);
  if (suite) {
    if (suite.plancheId !== etat.plancheCourante) setSuite(null);
    else if (!suite.apres && etat.magazine !== suite.avant) setSuite({ ...suite, apres: etat.magazine });
    else if (suite.apres && etat.magazine !== suite.apres) setSuite(null);
  }
  const propositions = useMemo(() => (suite ? propositionsApres(etat.magazine, suite.pose, combos) : []), [suite, etat.magazine, combos]);

  const poser = (couleur: CouleurLibre | null, c: CibleCouleur) => {
    const ed = etatRef.current;
    if (c.type === "fond") {
      if (couleur) setDerniere(couleur);
      const g: Geste = { type: "colorerFond", plancheId: c.plancheId, cible: c.cote, couleur };
      gesteAvecAnnuler(g, libelleFond(couleur));
      setSuite(couleur ? { pose: { type: "fond", plancheId: c.plancheId, cote: c.cote, couleur }, plancheId: c.plancheId, avant: ed.magazine, apres: null } : null);
    } else {
      const g: Geste = { type: "colorerTexte", ref: c.ref, couleur };
      gesteAvecAnnuler(g, libelleTexte(couleur));
      setSuite(couleur ? { pose: { type: "texte", ref: c.ref, couleur }, plancheId: c.ref.plancheId, avant: ed.magazine, apres: null } : null);
    }
  };

  /* lot 1 UX (03/12) : un CLIC pose la couleur sur le texte choisi ; sans texte choisi, une bulle dit le geste (glisser sur une page).
     Avant, le clic ne faisait rien du tout, et on croyait la palette cassée. */
  const [astuce, setAstuce] = useState<{ x: number; y: number } | null>(null);
  const minAstuce = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (minAstuce.current) clearTimeout(minAstuce.current); }, []);
  const texteChoisi = useRef(ui.texteSel);
  useEffect(() => { texteChoisi.current = ui.texteSel; });
  const cliquer = (couleur: CouleurLibre | null, x: number, y: number) => {
    const t = texteChoisi.current;
    if (t && t.plancheId === etatRef.current.plancheCourante) {
      const ed = etatRef.current;
      gesteAvecAnnuler({ type: "colorerTexte", ref: t, couleur }, libelleTexte(couleur));
      setSuite(couleur ? { pose: { type: "texte", ref: t, couleur }, plancheId: t.plancheId, avant: ed.magazine, apres: null } : null);
      return;
    }
    setAstuce({ x, y });
    if (minAstuce.current) clearTimeout(minAstuce.current);
    minAstuce.current = setTimeout(() => setAstuce(null), 1800);
  };

  /** `motif` : un glisser de motif (son id, `null` pour le retirer) ; absent, un glisser de couleur. */
  const demarrer = (e: React.PointerEvent, couleur: CouleurLibre | null, motif?: string | null) => {
    const estMotif = motif !== undefined;
    const ed = etatRef.current;
    if (ro || e.button !== 0 || ed.recadrage) return;
    e.preventDefault();
    fin.current?.();
    const x0 = e.clientX, y0 = e.clientY;
    const hex = couleur ? hexDeCouleur(couleur, ed.magazine.style ?? null) : null;
    let actif = false;
    let cible: CibleCouleur | null = null;
    let cle: string | null = null;
    let apercu: HTMLElement | null = null;
    let teinte: HTMLElement | null = null;
    const effacer = () => {
      apercu?.remove(); apercu = null;
      if (teinte) { teinte.style.removeProperty("color"); teinte.classList.remove("ed-txt--cible"); teinte = null; }
    };
    const montrer = (c: CibleCouleur | null) => {
      effacer();
      if (!c) return;
      if (estMotif && c.type === "fond") {
        /* le motif tel qu'il sera posé, en aperçu sur la page (le retirer : la page hachurée) */
        const boite = document.createElement("div");
        boite.className = cls("ed-fond", "ed-fond--apercu", !motif && "ed-fond--retire");
        boite.setAttribute("aria-hidden", "true");
        boite.style.cssText = `left:${c.cote === "gauche" ? 0 : 50}%;top:0;width:50%;height:100%;`;
        c.planche.appendChild(boite);
        apercu = boite;
        if (motif) {
          for (const a of aplatsDuMotif({ id: motif, couleur: "aplatSourd" }, c.cote)) {
            const f = document.createElement("i");
            f.className = "ed-motif-apercu";
            const x0 = c.cote === "gauche" ? 0 : PAGE_L;
            f.style.cssText = `left:${pc(a.x - x0, PAGE_L)};top:${pc(a.y, PAGE_H)};width:${pc(a.l, PAGE_L)};height:${pc(a.h, PAGE_H)};`;
            const clip = formeCss(a).clipPath;
            if (clip) f.style.clipPath = clip;
            boite.appendChild(f);
          }
        }
        return;
      }
      if (c.type === "texte") {
        teinte = c.el;
        c.el.classList.add("ed-txt--cible");
        if (hex) c.el.style.setProperty("color", hex, "important");
        return;
      }
      /* la page qui va se remplir : le même objet que le fond réel (sous les aplats, les photos et les textes) */
      const a = document.createElement("div");
      a.className = cls("ed-fond", "ed-fond--apercu", !hex && "ed-fond--retire");
      a.setAttribute("aria-hidden", "true");
      a.style.cssText = `left:${c.cote === "gauche" ? 0 : 50}%;top:0;width:50%;height:100%;${hex ? `background:${hex};` : ""}`;
      c.planche.appendChild(a);
      apercu = a;
    };
    const mot = (c: CibleCouleur | null, surCouv: boolean): string | null => {
      if (estMotif) return c ? (motif ? `Motif · ${motifParId(motif)?.nom ?? motif}` : "Sans motif") : surCouv ? "Pages seulement" : null;
      if (!c) return surCouv ? "Textes seulement" : null;
      const nom = couleur ? nomCouleur(couleur) : null;
      if (c.type === "texte") return nom ? `Texte · ${nom}` : "Couleur du gabarit";
      return nom ? `Fond · ${nom}` : "Sans fond";
    };
    const bouger = (ev: PointerEvent) => {
      if (!actif) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; /* un clic n'est jamais un glisser */
        actif = true;
        document.body.style.cursor = "grabbing";
        setSuite(null);
      }
      const sous = cibleCouleurSous(ev.clientX, ev.clientY);
      const c = estMotif && sous?.type === "texte" ? null : sous;
      const k = c ? (c.type === "texte" ? `t${c.ref.plancheId}|${c.ref.cible}|${c.ref.index}` : `f${c.plancheId}|${c.cote}`) : null;
      if (k !== cle) { cle = k; cible = c; montrer(c); }
      const surCouv = !c && !!document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".ed-couv");
      setGlisse({ couleur, x: ev.clientX, y: ev.clientY, texte: mot(c, surCouv) });
    };
    const fermer = () => {
      window.removeEventListener("pointermove", bouger);
      window.removeEventListener("pointerup", lacher);
      window.removeEventListener("pointercancel", annuler);
      window.removeEventListener("keydown", touche, true);
      document.body.style.removeProperty("cursor");
      effacer();
      setGlisse(null);
      fin.current = null;
    };
    const lacher = (ev: PointerEvent) => {
      const c = cible;
      const etaitActif = actif;
      fermer();
      if (!etaitActif) { if (!estMotif) cliquer(couleur, ev.clientX, ev.clientY); return; }
      if (!c) return;
      if (estMotif) {
        if (c.type === "fond") gesteAvecAnnuler({ type: "motifFond", plancheId: c.plancheId, cible: c.cote, motif: motif ?? null }, libelleMotif(motif ?? null));
        return;
      }
      poser(couleur, c);
    };
    const annuler = () => fermer();
    const touche = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); fermer(); } };
    fin.current = fermer;
    window.addEventListener("pointermove", bouger);
    window.addEventListener("pointerup", lacher);
    window.addEventListener("pointercancel", annuler);
    window.addEventListener("keydown", touche, true);
  };

  /* ─── le choix libre : la roue du navigateur (la couleur rejoint la palette, on la glisse ensuite) ─── */
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (minuteur.current) clearTimeout(minuteur.current); }, []);
  const ajouter = (hex: string) => setLibres((l) => [hex, ...l.filter((x) => x !== hex)].slice(0, 6));
  const libre = (v: string) => {
    const hex = normaliserHex(v);
    if (!hex) return;
    setBrouillon(hex);
    if (minuteur.current) clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => { ajouter(hex); setBrouillon(null); }, 400);
  };
  const prendre = async () => {
    if (!P) return;
    try {
      const r = await new P().open();
      const hex = normaliserHex(r.sRGBHex);
      if (hex) ajouter(hex);
    } catch { /* Échap : rien */ }
  };

  const nomDe = (c: CouleurLibre): string => nomCouleur(c);
  const point = (c: CouleurLibre) => (
    <button key={c} type="button" className="ed-pal-pt" disabled={ro} style={{ background: hexDeCouleur(c, style) }} aria-label={`Glisser ${nomDe(c)}`}
      title={`${nomDe(c)} · clic : le texte choisi · glisser : une page ou un texte`} onPointerDown={(e) => demarrer(e, c)} onClick={(e) => e.preventDefault()} />
  );
  const libresVus = [...libres, ...posees];

  return (
    <aside className="ed-pal" aria-label="Palette" onPointerDown={(e) => e.stopPropagation()}>
      {propositions.length ? (
        <section className="ed-pal-prop" aria-label="Propositions">
          <b className="ed-pal-t">Propose</b>
          {propositions.map((p, i) => (
            <button key={`${p.cible}${i}`} type="button" className="ed-pal-p" disabled={ro} title={`${p.libelle} · ${p.nom} · ${p.raison}`} aria-label={`${p.libelle} : ${p.nom}`}
              onClick={() => {
                gesteAvecAnnuler(p.geste as Geste, p.geste.type === "colorerFond" ? libelleFond(p.couleur) : libelleTexte(p.couleur));
                /* un fond proposé pour un texte est un fond posé : ses propres propositions suivent (le texte des autres cadres de la page) ;
                   les autres propositions closent la suite (jamais d'aller-retour) */
                const g = p.geste;
                setSuite(p.cible === "fond" && g.type === "colorerFond"
                  ? { pose: { type: "fond", plancheId: g.plancheId, cote: g.cible, couleur: g.couleur }, plancheId: g.plancheId, avant: etat.magazine, apres: null }
                  : null);
              }}>
              <i style={{ background: hexDeCouleur(p.couleur, style) }} aria-hidden="true" />
              <span><small>{p.libelle}</small>{p.nom}</span>
            </button>
          ))}
        </section>
      ) : null}
      {/* lot 4 UX (03/12) : le nuancier est fait de RÔLES ; « Modifier » ouvre le panneau Style, où changer une couleur la change partout */}
      <span className="ed-pal-tt"><b className="ed-pal-t">{applique ? applique.nom : "Nuancier"}</b><button type="button" className="ed-lien" onClick={() => majUi({ style: true })}>Modifier</button></span>
      <span className="ed-pal-ligne">{roles.map((r) => (
        <button key={r} type="button" className="ed-pal-pt" disabled={ro} style={{ background: hexDeCouleur(r, style) }} aria-label={`Glisser ${NOM_ROLE[r]}`}
          title={`${NOM_ROLE[r]} · clic : le texte choisi · glisser : une page ou un texte`} onPointerDown={(e) => demarrer(e, r)} onClick={(e) => e.preventDefault()} />
      ))}</span>
      {depuisPhotos.length ? (
        <>
          <b className="ed-pal-t">Photos</b>
          <span className="ed-pal-ligne">{depuisPhotos.map((c) => point(c as CouleurLibre))}</span>
        </>
      ) : null}
      <b className="ed-pal-t">Libres</b>
      <span className="ed-pal-ligne">
        {libresVus.map((c) => point(c as CouleurLibre))}
        {P ? (
          <button type="button" className="ed-pal-outil" disabled={ro} title="Pipette" aria-label="Pipette" onClick={() => void prendre()}>
            <svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m13 3 4 4-2 2-4-4 2-2ZM11 5l-7 7v4h4l7-7" /></svg>
          </button>
        ) : null}
        <label className="ed-pal-outil ed-pal-libre" title="Couleur libre">
          <span style={{ background: brouillon ?? "#ffffff" }} aria-hidden="true" />
          <input type="color" value={brouillon ?? "#ffffff"} disabled={ro} aria-label="Couleur libre" onChange={(e) => libre(e.currentTarget.value)} />
        </label>
      </span>
      {/* 04/12 : les motifs de fond, à glisser sur une page comme une couleur */}
      <b className="ed-pal-t">Motifs</b>
      {avis ? (
        avis.ok ? (
          <button type="button" className="ed-pal-avis" disabled={ro} title={`${avis.raison} (${avis.regle})`}
            onClick={() => planche && gesteAvecAnnuler({ type: "motifFond", plancheId: planche.id, cible: avis.cote, motif: avis.motif }, libelleMotif(avis.motif))}>
            Poser · {motifParId(avis.motif)?.nom ?? avis.motif}<small>{avis.raison}</small>
          </button>
        ) : <small className="ed-pal-avis ed-pal-avis--non" title={avis.regle}>Pas ici · {avis.raison}</small>
      ) : null}
      <span className="ed-pal-motifs">
        {MOTIFS_FOND.map((mf) => (
          <button key={mf.id} type="button" className={cls("ed-pal-motif", avis?.ok && avis.motif === mf.id && "ed-pal-motif--conseil")} disabled={ro} aria-label={`Glisser le motif ${mf.nom}`} title={`${mf.nom} · glisser sur une page`}
            onPointerDown={(e) => demarrer(e, null, mf.id)} onClick={(e) => e.preventDefault()}>
            {aplatsDuMotif({ id: mf.id, couleur: "aplatSourd" }, "gauche").map((a, i) => (
              <i key={i} className="ed-aplat--aplatSourd" style={{ left: pc(a.x, PAGE_L), top: pc(a.y, PAGE_H), width: pc(a.l, PAGE_L), height: pc(a.h, PAGE_H), ...formeCss(a) }} />
            ))}
          </button>
        ))}
        <button type="button" className="ed-pal-motif ed-pal-motif--sans" disabled={ro} aria-label="Glisser pour retirer le motif" title="Glisser sur une page : sans motif"
          onPointerDown={(e) => demarrer(e, null, null)} onClick={(e) => e.preventDefault()} />
      </span>
      {/* 04/12 soir : la couleur coupée sur le bord d'une photo (CG-165, CG-166), proposée selon le gabarit de la planche */}
      {planche && !surCouverture && (coupes.length || planche.coupe) ? (
        <>
          <b className="ed-pal-t">Couper</b>
          <span className="ed-pal-motifs">
            {coupes.map((k) => {
              const couleur = derniere ?? couleurDeCoupe(planche, k.cote, style);
              const x0 = k.cote === "gauche" ? 0 : PAGE_L;
              const l = lirePage(planche, k.cote, coteSeul(etat.magazine, etat.magazine.planches.indexOf(planche)));
              return (
                <button key={`${k.cote}${k.photo}${k.ligne}${k.vers}`} type="button" className="ed-pal-motif ed-pal-coupe" disabled={ro} aria-label={`Couper : ${k.libelle}`} title={`${k.libelle} · page ${k.cote}`}
                  onClick={() => gesteAvecAnnuler({ type: "couperFond", plancheId: planche.id, cible: k.cote, coupe: { couleur, photo: k.photo, ligne: k.ligne, vers: k.vers } }, "Couleur coupée")}>
                  <i style={{ left: pc(k.rect.x - x0, PAGE_L), top: pc(k.rect.y, PAGE_H), width: pc(k.rect.l, PAGE_L), height: pc(k.rect.h, PAGE_H), background: hexDeCouleur(couleur, style) }} />
                  {l.photos.map((r, i) => (
                    <i key={i} className={cls("ed-pal-coupe-ph", i === k.photo && "ed-pal-coupe-ph--ref")} style={{ left: pc(r.x - x0, PAGE_L), top: pc(r.y, PAGE_H), width: pc(r.l, PAGE_L), height: pc(r.h, PAGE_H) }} />
                  ))}
                </button>
              );
            })}
            {planche.coupe ? (
              <button type="button" className="ed-pal-motif ed-pal-motif--sans" disabled={ro} aria-label="Retirer la coupe" title="Sans coupe"
                onClick={() => { for (const c of ["gauche", "droite"] as const) if (planche.coupe?.[c]) gesteAvecAnnuler({ type: "couperFond", plancheId: planche.id, cible: c, coupe: null }, "Coupe retirée"); }} />
            ) : null}
          </span>
        </>
      ) : null}
      <span className="ed-pal-ligne ed-pal-retire">
        <button type="button" className="ed-pal-pt ed-pal-pt--barre" disabled={ro} aria-label="Glisser pour retirer" title="Glisser sur une page : sans fond. Sur un texte : couleur du gabarit"
          onPointerDown={(e) => demarrer(e, null)} onClick={(e) => e.preventDefault()} />
        <small>{BARRE}</small>
      </span>
      {astuce ? <span className="ed-pal-bulle" role="status" style={{ left: astuce.x - 200, top: astuce.y + 14 }}>Choisir un texte, ou glisser sur une page</span> : null}
      {glisse && glisse.texte ? (
        <span className="ed-pal-bulle" style={{ left: glisse.x + 14, top: glisse.y + 14 }}>
          <i style={glisse.couleur ? { background: hexDeCouleur(glisse.couleur, style) } : undefined} aria-hidden="true" />{glisse.texte}
        </span>
      ) : null}
    </aside>
  );
}
