"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COULEUR_BORD_DEFAUT, REGLAGES_HABILLAGE, cibleDetourage, idsPlanche, type CadrePhoto, type ReglageBord } from "@/lib/mise-en-page/editeur";
import { dispositionDe } from "@/lib/mise-en-page/magazine";
import { flouDe } from "@/lib/mise-en-page/recadrage";
import { cls, useEd } from "./contexte";
import { Nuances } from "./Nuances";
import { Detoureur } from "./Detoureur";
import { useHd } from "./hd";
import { grandeDe } from "./images";

/**
 * L'habillage d'une photo (01/12 soir), réglé SUR PLACE, sous la barre du cadre sélectionné (comme `BarreTexte` pour un texte) : le bord
 * (épaisseur, couleur, coins, ombre, et le même sur toute la double ou tout le magazine), l'image (tourner, miroir, flou), et la même
 * photo deux fois (fond flouté, fenêtres). Chaque bouton est UN geste annulable (habillage.ts) ; rien n'est calculé ici.
 */

const H = REGLAGES_HABILLAGE;
const MOT_BORD = ["Sans", "Fin", "Moyen", "Large"];
const MOT_COINS = ["Droits", "Doux", "Ronds"];
const MOT_FLOU = ["Net", "Léger", "Moyen", "Fort"];

/**
 * Le volet est posé en FIXE, dans la racine de l'éditeur (portail) : la barre du cadre est transformée et la scène coupe ce qui dépasse.
 * Lot 1 UX (03/12) : il ne recouvre plus la double. Il se place à côté de la PLANCHE (à droite, sinon à gauche) quand il y a la place dans la
 * fenêtre ; sinon contre le bord droit de la fenêtre, sur la palette (le volet a ses propres couleurs), sous la barre de l'éditeur. Il défile
 * s'il est trop haut. Il SUIT le cadre : la position est relue à chaque image tant qu'il est ouvert (le cadre bouge pendant un glisser, sans
 * redimensionnement de la fenêtre).
 */
function usePose(ancre: React.RefObject<HTMLElement | null>, volet: React.RefObject<HTMLElement | null>) {
  const [pos, setPos] = useState<{ top: number; left: number; maxH: number } | null>(null);
  useLayoutEffect(() => {
    let fil = 0;
    const placer = () => {
      const cadre = (ancre.current?.closest(".ed-cs") ?? ancre.current?.closest(".ed-cadre-barre"))?.getBoundingClientRect();
      const planche = ancre.current?.closest(".ed-planche")?.getBoundingClientRect();
      const scene = ancre.current?.closest(".ed-scene")?.getBoundingClientRect();
      const v = volet.current;
      if (!cadre || !v) return;
      const l = v.offsetWidth, M = 8, E = 12;
      const hautMin = Math.max(M, scene?.top ?? M);
      const maxH = window.innerHeight - hautMin - M;
      const h = Math.min(v.scrollHeight, maxH);
      const haut = (y: number) => Math.min(Math.max(hautMin, y), window.innerHeight - M - h);
      let top: number, left: number;
      const bord = planche ?? cadre;
      if (bord.right + E + l <= window.innerWidth - M) { left = bord.right + E; top = haut(cadre.top); }
      else if (bord.left - E - l >= M) { left = bord.left - E - l; top = haut(cadre.top); }
      else { left = window.innerWidth - M - l; top = hautMin; }
      setPos((p) => (p && Math.abs(p.top - top) < 0.5 && Math.abs(p.left - left) < 0.5 && Math.abs(p.maxH - maxH) < 0.5 ? p : { top, left, maxH }));
    };
    const boucle = () => { placer(); fil = requestAnimationFrame(boucle); };
    boucle();
    return () => cancelAnimationFrame(fil);
  }, [ancre, volet]);
  return pos;
}

export function BarrePhoto({ f }: { f: CadrePhoto }) {
  const ancre = useRef<HTMLSpanElement>(null);
  const volet = useRef<HTMLSpanElement>(null);
  const pos = usePose(ancre, volet);
  const { etat, envoyer, adresses, lectureSeule: ro } = useEd();
  const ref = f.ref;
  /* détourage (01/12 nuit) : le geste vise le SUJET d'un couple quand on a choisi sa photo entière (habillage.ts, `cibleDetourage`) */
  const [detourer, setDetourer] = useState(false);
  const hd = useHd(f.photoId);
  const cibleD = cibleDetourage(etat.magazine, ref);
  const plD = etat.magazine.planches.find((p) => p.id === cibleD.plancheId);
  const det = (plD ? dispositionDe(plD, cibleD.cible) : null)?.photos[cibleD.index]?.detourage ?? null;
  const photo = f.photoId ? etat.catalogue.get(f.photoId) : undefined;
  const srcDetour = hd ?? grandeDe(f.photoId ? adresses.get(f.photoId) : undefined);
  const habiller = (reglage: ReglageBord, portee: "cadre" | "planche" | "magazine" = "cadre") => envoyer({ type: "habillerPhotos", ref, portee, reglage });
  /* le bord de CE cadre, tel quel, pour l'étendre d'un geste */
  const actuel: ReglageBord = { bord: f.bord || null, couleurBord: f.couleurBord, rayon: f.rayon || null, ombre: f.ombre };
  const flou = flouDe(f.recadrage);
  const pl = etat.magazine.planches.find((p) => p.id === ref.plancheId);
  const egalA = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  const racine = typeof document === "undefined" ? null : document.querySelector(".mep-editeur");
  const corps = (
    <span ref={volet} className="ed-hab" role="group" aria-label="Habillage de la photo" style={pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxH } : { visibility: "hidden" }}
      onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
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
        <button type="button" aria-pressed={f.ombre} disabled={ro} onClick={() => habiller({ ombre: !f.ombre })}>Ombre</button>
      </span>
      <span className="ed-hab-ligne" role="group" aria-label="Étendre le bord">
        <button type="button" disabled={ro} onClick={() => habiller(actuel, "planche")}>Sur toute la double</button>
        <button type="button" disabled={ro} onClick={() => habiller(actuel, "magazine")}>Sur tout le magazine</button>
      </span>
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
        <button type="button" disabled={ro || !photo || !srcDetour} onClick={() => setDetourer(true)}>{det ? "Retoucher le détourage" : "Détourer"}</button>
        {det ? (
          <>
            <button type="button" disabled={ro} onClick={() => envoyer({ type: "detourer", ref: cibleD, detourage: null })}>Restaurer</button>
            <button type="button" aria-pressed={det.bord !== "doux"} disabled={ro} onClick={() => envoyer({ type: "bordDetourage", ref: cibleD, bord: "net" })}>Net</button>
            <button type="button" aria-pressed={det.bord === "doux"} disabled={ro} onClick={() => envoyer({ type: "bordDetourage", ref: cibleD, bord: "doux" })}>Doux</button>
          </>
        ) : null}
      </span>
      {f.groupe || f.doublon ? null : (
        <span className={cls("ed-hab-ligne")} role="group" aria-label="Doubler">
          <em>Doubler</em>
          <button type="button" disabled={ro} onClick={() => envoyer({ type: "doublerPhoto", ref, mode: "fond" })}>Fond flouté</button>
          <button type="button" disabled={ro} onClick={() => envoyer({ type: "doublerPhoto", ref, mode: "fenetres", n: 2 })}>2 fenêtres</button>
          <button type="button" disabled={ro} onClick={() => envoyer({ type: "doublerPhoto", ref, mode: "fenetres", n: 3 })}>3 fenêtres</button>
        </span>
      )}
    </span>
  );
  return (
    <>
      <span ref={ancre} hidden />
      {racine ? createPortal(corps, racine) : null}
      {detourer && photo && srcDetour ? <Detoureur cible={cibleD} photo={{ l: photo.l, h: photo.h }} src={srcDetour} initial={det} onFermer={() => setDetourer(false)} /> : null}
    </>
  );
}
