"use client";

import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { COULEUR_BORD_DEFAUT, REGLAGES_HABILLAGE, cibleDetourage, idsPlanche, regleDuReglage, type CadrePhoto, type PorteeHabillage, type ReglageBord } from "@/lib/mise-en-page/editeur";
import { dispositionDe } from "@/lib/mise-en-page/magazine";
import { flouDe } from "@/lib/mise-en-page/recadrage";
import { useEd } from "./contexte";
import { Nuances } from "./Nuances";
import { Detoureur } from "./Detoureur";
import { useHd } from "./hd";
import { grandeDe } from "./images";

/**
 * Le réglage d'une photo (lots 2 et 3 de la refonte UX, 03/12) : il vit dans la COLONNE de droite (`.ed-col-sel`, posée par
 * `EditeurMagazine`), au-dessus de la palette, dès qu'une photo est choisie. Plus de bouton « Habiller » ni de volet flottant
 * (archive/habiller-volet-2026-12/). En tête, cinq styles prêts ; puis le bord, les coins, l'image, le fond, la photo doublée.
 * « Appliquer à » dit où va le bord (cette photo, la page, la double, tout le magazine, les photos superposées) : choisir une portée
 * y pose d'un geste le bord de cette photo, et les réglages suivants y vont aussi. Chaque bouton est UN geste annulable (habillage.ts).
 * Lot 4 (03/12) : « Toujours » fait du bord de cette photo la RÈGLE des photos superposées (`reglerRegle`) : posée partout, et sur
 * celles qui le deviendront ; un second clic la retire (les bords posés restent).
 */

const H = REGLAGES_HABILLAGE;
const MOT_BORD = ["Sans", "Fin", "Moyen", "Large"];
const MOT_COINS = ["Droits", "Doux", "Ronds"];
const MOT_FLOU = ["Net", "Léger", "Moyen", "Fort"];

/** Les styles prêts : des crans existants, rien d'inventé (le filet = le bord fin à l'encre, le cadre = le bord large au papier). */
type Style = { nom: string; reglage: (f: CadrePhoto) => ReglageBord; actif: (f: CadrePhoto) => boolean };
const egalA = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const STYLES: Style[] = [
  { nom: "Nue", reglage: () => ({ bord: null, rayon: null, ombre: false }), actif: (f) => !f.bord && !f.rayon && !f.ombre },
  { nom: "Filet", reglage: () => ({ bord: H.CRANS_BORD_MM[1], couleurBord: "encre" }), actif: (f) => egalA(f.bord, H.CRANS_BORD_MM[1]) && f.couleurBord === "encre" },
  { nom: "Cadre", reglage: () => ({ bord: H.CRANS_BORD_MM[3], couleurBord: COULEUR_BORD_DEFAUT }), actif: (f) => egalA(f.bord, H.CRANS_BORD_MM[3]) && f.couleurBord === COULEUR_BORD_DEFAUT },
  { nom: "Arrondi", reglage: (f) => ({ rayon: egalA(f.rayon, H.CRANS_RAYON_MM[2]) ? null : H.CRANS_RAYON_MM[2] }), actif: (f) => egalA(f.rayon, H.CRANS_RAYON_MM[2]) },
  { nom: "Ombre", reglage: (f) => ({ ombre: !f.ombre }), actif: (f) => f.ombre },
];

const MOT_PORTEE: Record<PorteeHabillage, string> = {
  cadre: "Cette photo", page: "Cette page", planche: "La double", magazine: "Tout le magazine", superposees: "Photos superposées",
};

/** La place du réglage dans la colonne ; absente (confrontation, tri plein écran), rien ne s'affiche. */
const slot = () => document.querySelector<HTMLElement>(".mep-editeur .ed-col-sel");
const sAbonner = (fn: () => void) => { const o = new MutationObserver(fn); o.observe(document.body, { childList: true, subtree: true }); return () => o.disconnect(); };

export function BarrePhoto({ f }: { f: CadrePhoto }) {
  const cible = useSyncExternalStore(sAbonner, slot, () => null);
  const { etat, envoyer, adresses, lectureSeule: ro } = useEd();
  const ref = f.ref;
  const [portee, setPortee] = useState<PorteeHabillage>("cadre");
  /* détourage (01/12 nuit) : le geste vise le SUJET d'un couple quand on a choisi sa photo entière (habillage.ts, `cibleDetourage`) */
  const [detourer, setDetourer] = useState(false);
  const hd = useHd(f.photoId);
  const cibleD = cibleDetourage(etat.magazine, ref);
  const plD = etat.magazine.planches.find((p) => p.id === cibleD.plancheId);
  const det = (plD ? dispositionDe(plD, cibleD.cible) : null)?.photos[cibleD.index]?.detourage ?? null;
  const photo = f.photoId ? etat.catalogue.get(f.photoId) : undefined;
  const srcDetour = hd ?? grandeDe(f.photoId ? adresses.get(f.photoId) : undefined);
  const habiller = (reglage: ReglageBord, p: PorteeHabillage = portee) => envoyer({ type: "habillerPhotos", ref, portee: p, reglage });
  /* le bord de CE cadre, tel quel, pour l'étendre d'un geste */
  const actuel: ReglageBord = { bord: f.bord || null, couleurBord: f.couleurBord, rayon: f.rayon || null, ombre: f.ombre };
  const flou = flouDe(f.recadrage);
  const pl = etat.magazine.planches.find((p) => p.id === ref.plancheId);
  /* sur une double d'un seul tenant, « la page » est la double : une seule entrée */
  const portees: PorteeHabillage[] = ref.cible === "double" ? ["cadre", "planche", "magazine", "superposees"] : ["cadre", "page", "planche", "magazine", "superposees"];
  const regle = etat.magazine.regles?.superposees ?? null;
  const regleNeuve = regleDuReglage(actuel);
  const choisirPortee = (p: PorteeHabillage) => { setPortee(p); if (p !== "cadre") habiller(actuel, p); };
  const corps = (
    <section className="ed-rp" aria-label="Réglage de la photo" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <b className="ed-rp-t">Photo</b>
      <div className="ed-rp-styles" role="group" aria-label="Style">
        {STYLES.map((s) => (
          <button key={s.nom} type="button" aria-pressed={s.actif(f)} disabled={ro} onClick={() => habiller(s.reglage(f))}>
            <i className={`ed-rp-st ed-rp-st--${s.nom.toLowerCase()}`} aria-hidden="true" />{s.nom}
          </button>
        ))}
      </div>
      <div className="ed-rp-sec">
        <span className="ed-hab-ligne" role="group" aria-label="Bord">
          <em>Bord</em>
          {H.CRANS_BORD_MM.map((mm, i) => (
            <button key={mm} type="button" aria-pressed={egalA(f.bord, mm)} disabled={ro}
              onClick={() => habiller({ bord: mm || null, ...(mm && !f.couleurBord ? { couleurBord: COULEUR_BORD_DEFAUT } : {}) })}>{MOT_BORD[i] ?? `${mm} mm`}</button>
          ))}
        </span>
        {f.bord ? (
          <span className="ed-hab-ligne ed-hab-nuances">
            <Nuances compact valeur={f.couleurBord} photos={pl ? idsPlanche(pl) : []} retirer="Papier" onChoix={(c) => habiller({ couleurBord: c })} />
          </span>
        ) : null}
        <span className="ed-hab-ligne" role="group" aria-label="Coins">
          <em>Coins</em>
          {H.CRANS_RAYON_MM.map((mm, i) => (
            <button key={mm} type="button" aria-pressed={egalA(f.rayon, mm)} disabled={ro} onClick={() => habiller({ rayon: mm || null })}>{MOT_COINS[i] ?? `${mm} mm`}</button>
          ))}
        </span>
        <label className="ed-rp-portee">
          <span>Appliquer à</span>
          <select value={portee} disabled={ro} onChange={(e) => choisirPortee(e.target.value as PorteeHabillage)}>
            {portees.map((p) => <option key={p} value={p}>{MOT_PORTEE[p]}</option>)}
          </select>
        </label>
        {/* lot 4 UX (03/12) : « Toujours » = la RÈGLE des photos superposées, posée aussi sur celles qui le deviendront */}
        {portee === "superposees" || regle ? (
          <span className="ed-hab-ligne" role="group" aria-label="Règle">
            <em>Règle</em>
            <button type="button" aria-pressed={!!regle} disabled={ro || (!regle && !regleNeuve)} title={regle ? "Retirer la règle" : regleNeuve ? "Les prochaines aussi" : "Choisir un bord d'abord"}
              onClick={() => envoyer({ type: "reglerRegle", regle: regle ? null : regleNeuve })}>{regle ? "Superposées · toujours" : "Toujours"}</button>
          </span>
        ) : null}
      </div>
      <div className="ed-rp-sec">
        <span className="ed-hab-ligne" role="group" aria-label="Image">
          <em>Image</em>
          <button type="button" disabled={ro} onClick={() => envoyer({ type: "reglerImage", ref, action: "pivoter" })}>Tourner</button>
          <button type="button" aria-pressed={f.recadrage.miroir === true} disabled={ro} onClick={() => envoyer({ type: "reglerImage", ref, action: "retourner" })}>Retourner</button>
        </span>
        <span className="ed-hab-ligne" role="group" aria-label="Flou">
          <em>Flou</em>
          {H.CRANS_FLOU_MM.map((mm, i) => (
            <button key={mm} type="button" aria-pressed={egalA(flou, mm)} disabled={ro} onClick={() => envoyer({ type: "reglerImage", ref, action: "flou", flou: mm })}>{MOT_FLOU[i] ?? `${mm} mm`}</button>
          ))}
        </span>
        <span className="ed-hab-ligne" role="group" aria-label="Détourer">
          <em>Fond</em>
          <button type="button" disabled={ro || !photo || !srcDetour} onClick={() => setDetourer(true)}>{det ? "Retoucher" : "Détourer"}</button>
          {det ? (
            <>
              <button type="button" disabled={ro} onClick={() => envoyer({ type: "detourer", ref: cibleD, detourage: null })}>Restaurer</button>
              <button type="button" aria-pressed={det.bord !== "doux"} disabled={ro} onClick={() => envoyer({ type: "bordDetourage", ref: cibleD, bord: "net" })}>Net</button>
              <button type="button" aria-pressed={det.bord === "doux"} disabled={ro} onClick={() => envoyer({ type: "bordDetourage", ref: cibleD, bord: "doux" })}>Doux</button>
            </>
          ) : null}
        </span>
        {f.groupe || f.doublon ? null : (
          <span className="ed-hab-ligne" role="group" aria-label="Doubler">
            <em>Doubler</em>
            <button type="button" disabled={ro} onClick={() => envoyer({ type: "doublerPhoto", ref, mode: "fond" })}>Fond flouté</button>
            <button type="button" disabled={ro} onClick={() => envoyer({ type: "doublerPhoto", ref, mode: "fenetres", n: 2 })}>2 fenêtres</button>
            <button type="button" disabled={ro} onClick={() => envoyer({ type: "doublerPhoto", ref, mode: "fenetres", n: 3 })}>3 fenêtres</button>
          </span>
        )}
      </div>
    </section>
  );
  return (
    <>
      {cible ? createPortal(corps, cible) : null}
      {detourer && photo && srcDetour ? <Detoureur cible={cibleD} photo={{ l: photo.l, h: photo.h }} src={srcDetour} initial={det} onFermer={() => setDetourer(false)} /> : null}
    </>
  );
}
