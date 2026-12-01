"use client";

import { COULEUR_BORD_DEFAUT, REGLAGES_HABILLAGE, idsPlanche, type CadrePhoto, type ReglageBord } from "@/lib/mise-en-page/editeur";
import { flouDe } from "@/lib/mise-en-page/recadrage";
import { cls, useEd } from "./contexte";
import { Nuances } from "./Nuances";

/**
 * L'habillage d'une photo (01/12 soir), réglé SUR PLACE, sous la barre du cadre sélectionné (comme `BarreTexte` pour un texte) : le bord
 * (épaisseur, couleur, coins, ombre, et le même sur toute la double ou tout le magazine), l'image (tourner, miroir, flou), et la même
 * photo deux fois (fond flouté, fenêtres). Chaque bouton est UN geste annulable (habillage.ts) ; rien n'est calculé ici.
 */

const H = REGLAGES_HABILLAGE;
const MOT_BORD = ["Sans", "Fin", "Moyen", "Large"];
const MOT_COINS = ["Droits", "Doux", "Ronds"];
const MOT_FLOU = ["Net", "Léger", "Moyen", "Fort"];

export function BarrePhoto({ f }: { f: CadrePhoto }) {
  const { etat, envoyer, lectureSeule: ro } = useEd();
  const ref = f.ref;
  const habiller = (reglage: ReglageBord, portee: "cadre" | "planche" | "magazine" = "cadre") => envoyer({ type: "habillerPhotos", ref, portee, reglage });
  /* le bord de CE cadre, tel quel, pour l'étendre d'un geste */
  const actuel: ReglageBord = { bord: f.bord || null, couleurBord: f.couleurBord, rayon: f.rayon || null, ombre: f.ombre };
  const flou = flouDe(f.recadrage);
  const pl = etat.magazine.planches.find((p) => p.id === ref.plancheId);
  const egalA = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  return (
    <span className="ed-hab" role="group" aria-label="Habillage de la photo" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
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
        <button type="button" aria-pressed={f.recadrage.miroir === true} disabled={ro} onClick={() => envoyer({ type: "reglerImage", ref, action: "retourner" })}>Miroir</button>
      </span>
      <span className="ed-hab-ligne" role="group" aria-label="Flou">
        <em>Flou</em>
        {H.CRANS_FLOU_MM.map((mm, i) => (
          <button key={mm} type="button" aria-pressed={egalA(flou, mm)} disabled={ro} onClick={() => envoyer({ type: "reglerImage", ref, action: "flou", flou: mm })}>{MOT_FLOU[i] ?? `${mm} mm`}</button>
        ))}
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
}
