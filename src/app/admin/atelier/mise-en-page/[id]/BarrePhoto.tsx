"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { COULEUR_BORD_DEFAUT, REGLAGES_HABILLAGE, cibleDetourage, idsPlanche, regleDuReglage, type CadrePhoto, type PorteeHabillage, type ReglageBord } from "@/lib/mise-en-page/editeur";
import { dispositionDe } from "@/lib/mise-en-page/magazine";
import { flouDe } from "@/lib/mise-en-page/recadrage";
import { useEd } from "./contexte";
import { useColonne } from "./colonne";
import { Nuances } from "./Nuances";
import { Deroule, FermerBande } from "./BandeDouble";
import { hexDeCouleur } from "@/lib/mise-en-page/couleursLibres";
import { Detoureur } from "./Detoureur";
import { useHd } from "./hd";
import { grandeDe } from "./images";

/**
 * Le réglage d'une photo (lots 2 et 3 de la refonte UX, 03/12) : il vit dans la BANDE du haut (`.ed-ctx-sel`, posée par
 * `EditeurMagazine`, 04/12 soir), dès qu'une photo est choisie. Plus de bouton « Habiller » ni de volet flottant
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

/* les petits dessins : un carré au trait de plus en plus épais ; un coin de plus en plus rond ; un rond de plus en plus doux */
const SVG = { viewBox: "0 0 20 20", width: 18, height: 18, fill: "none", stroke: "currentColor", "aria-hidden": true } as const;
const dessinBord = (i: number) => i === 0
  ? <svg {...SVG} strokeWidth={1.2} strokeDasharray="2 2"><rect x="3.5" y="3.5" width="13" height="13" /></svg>
  : <svg {...SVG} strokeWidth={[0, 1.2, 2.4, 4][i] ?? 4}><rect x="4" y="4" width="12" height="12" /></svg>;
const dessinCoin = (i: number) => <svg {...SVG} strokeWidth={1.8} strokeLinecap="round"><path d={["M4 16V4h12", "M4 16V8a4 4 0 0 1 4-4h8", "M4 16v-3a9 9 0 0 1 9-9h3"][i] ?? "M4 16V4h12"} /></svg>;
const dessinFlou = (i: number) => (
  <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true">
    <defs><radialGradient id={`ed-flou-${i}`}><stop offset={`${[100, 70, 45, 15][i] ?? 15}%`} stopColor="currentColor" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" /></radialGradient></defs>
    <circle cx="10" cy="10" r={i === 0 ? 6 : 8} fill={`url(#ed-flou-${i})`} />
  </svg>
);

const MOT_PORTEE: Record<PorteeHabillage, string> = {
  cadre: "Cette photo", page: "Cette page", planche: "La double", magazine: "Tout le magazine", superposees: "Photos superposées",
};


export function BarrePhoto({ f }: { f: CadrePhoto }) {
  const cible = useColonne();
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
  /* refonte UX (04/12 soir) : le réglage vit dans la BANDE du haut, en une ligne ; les gestes rares passent dans « ⋯ » */
  const corps = (
    <section className="ed-rp ed-bh" aria-label="Réglage de la photo" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <span className="ed-bh-quoi"><b>Photo</b>{photo ? <small title={photo.nom}>{photo.nom}</small> : null}</span>
      <span className="ed-bh-g ed-rp-styles" role="group" aria-label="Style">
        {STYLES.map((s) => (
          <button key={s.nom} type="button" aria-pressed={s.actif(f)} disabled={ro} onClick={() => habiller(s.reglage(f))}>
            <i className={`ed-rp-st ed-rp-st--${s.nom.toLowerCase()}`} aria-hidden="true" />{s.nom}
          </button>
        ))}
      </span>
      {/* 05/12 : bord, coins et flou en petits dessins (les mots prenaient la moitié de la bande) ; le mot reste au survol */}
      <span className="ed-bh-g ed-bh-ico" role="group" aria-label="Bord">
        <em>Bord</em>
        {H.CRANS_BORD_MM.map((mm, i) => (
          <button key={mm} type="button" aria-pressed={egalA(f.bord, mm)} disabled={ro} title={`Bord ${(MOT_BORD[i] ?? `${mm} mm`).toLowerCase()}`} aria-label={`Bord ${MOT_BORD[i] ?? `${mm} mm`}`}
            onClick={() => habiller({ bord: mm || null, ...(mm && !f.couleurBord ? { couleurBord: COULEUR_BORD_DEFAUT } : {}) })}>{dessinBord(i)}</button>
        ))}
        {f.bord ? (
          <Deroule id="bp-bord" titre="Couleur du bord" label={<i className="ed-bh-pastille" style={{ background: hexDeCouleur(f.couleurBord ?? COULEUR_BORD_DEFAUT, etat.magazine.style) }} aria-label="Couleur du bord" />}>
            <Nuances compact valeur={f.couleurBord} photos={pl ? idsPlanche(pl) : []} retirer="Papier" onChoix={(c) => habiller({ couleurBord: c })} />
          </Deroule>
        ) : null}
      </span>
      <span className="ed-bh-g ed-bh-ico" role="group" aria-label="Coins">
        <em>Coins</em>
        {H.CRANS_RAYON_MM.map((mm, i) => (
          <button key={mm} type="button" aria-pressed={egalA(f.rayon, mm)} disabled={ro} title={`Coins ${(MOT_COINS[i] ?? `${mm} mm`).toLowerCase()}`} aria-label={`Coins ${MOT_COINS[i] ?? `${mm} mm`}`}
            onClick={() => habiller({ rayon: mm || null })}>{dessinCoin(i)}</button>
        ))}
      </span>
      <span className="ed-bh-g ed-bh-ico" role="group" aria-label="Flou">
        <em>Flou</em>
        {H.CRANS_FLOU_MM.map((mm, i) => (
          <button key={mm} type="button" aria-pressed={egalA(flou, mm)} disabled={ro} title={`Flou ${(MOT_FLOU[i] ?? `${mm} mm`).toLowerCase()}`} aria-label={`Flou ${MOT_FLOU[i] ?? `${mm} mm`}`}
            onClick={() => envoyer({ type: "reglerImage", ref, action: "flou", flou: mm })}>{dessinFlou(i)}</button>
        ))}
      </span>
      <span className="ed-bh-g ed-hab-ligne" role="group" aria-label="Détourer">
        <button type="button" disabled={ro || !photo || !srcDetour} onClick={() => setDetourer(true)}>{det ? "Retoucher le détourage" : "Détourer"}</button>
        {det ? (
          <>
            <button type="button" disabled={ro} onClick={() => envoyer({ type: "detourer", ref: cibleD, detourage: null })}>Restaurer</button>
            <button type="button" aria-pressed={det.bord !== "doux"} disabled={ro} onClick={() => envoyer({ type: "bordDetourage", ref: cibleD, bord: "net" })}>Net</button>
            <button type="button" aria-pressed={det.bord === "doux"} disabled={ro} onClick={() => envoyer({ type: "bordDetourage", ref: cibleD, bord: "doux" })}>Doux</button>
          </>
        ) : null}
      </span>
      <span className="ed-bh-g">
        <Deroule id="bp-plus" titre="Tourner, retourner, doubler" label="⋯">
          <div className="ed-dr-liste ed-hab-ligne" role="group" aria-label="Image">
            <em>Image</em>
            <button type="button" disabled={ro} onClick={() => envoyer({ type: "reglerImage", ref, action: "pivoter" })}>Tourner</button>
            <button type="button" aria-pressed={f.recadrage.miroir === true} disabled={ro} onClick={() => envoyer({ type: "reglerImage", ref, action: "retourner" })}>Retourner</button>
          </div>
          {f.groupe || f.doublon ? null : (
            <div className="ed-dr-liste ed-hab-ligne" role="group" aria-label="Doubler">
              <em>Doubler</em>
              <button type="button" disabled={ro} onClick={() => envoyer({ type: "doublerPhoto", ref, mode: "fond" })}>Fond flouté</button>
              <button type="button" disabled={ro} onClick={() => envoyer({ type: "doublerPhoto", ref, mode: "fenetres", n: 2 })}>2 fenêtres</button>
              <button type="button" disabled={ro} onClick={() => envoyer({ type: "doublerPhoto", ref, mode: "fenetres", n: 3 })}>3 fenêtres</button>
            </div>
          )}
        </Deroule>
      </span>
      <span className="ed-esp" />
      <span className="ed-bh-g ed-rp-portee">
        <em>Appliquer à</em>
        <select value={portee} disabled={ro} onChange={(e) => choisirPortee(e.target.value as PorteeHabillage)}>
          {portees.map((p) => <option key={p} value={p}>{MOT_PORTEE[p]}</option>)}
        </select>
        {/* lot 4 UX (03/12) : « Toujours » = la RÈGLE des photos superposées, posée aussi sur celles qui le deviendront */}
        {portee === "superposees" || regle ? (
          <span className="ed-hab-ligne" role="group" aria-label="Règle">
            <button type="button" aria-pressed={!!regle} disabled={ro || (!regle && !regleNeuve)} title={regle ? "Retirer la règle" : regleNeuve ? "Les prochaines aussi" : "Choisir un bord d'abord"}
              onClick={() => envoyer({ type: "reglerRegle", regle: regle ? null : regleNeuve })}>{regle ? "Superposées · toujours" : "Toujours"}</button>
          </span>
        ) : null}
      </span>
      <FermerBande onFermer={() => envoyer({ type: "activerCadre", ref: null })} />
    </section>
  );
  return (
    <>
      {cible ? createPortal(corps, cible) : null}
      {detourer && photo && srcDetour ? <Detoureur cible={cibleD} photo={{ l: photo.l, h: photo.h }} src={srcDetour} initial={det} onFermer={() => setDetourer(false)} /> : null}
    </>
  );
}
