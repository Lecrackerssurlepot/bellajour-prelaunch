"use client";

import { useMemo, useState } from "react";
import type { Cible } from "@/lib/mise-en-page/editeur";
import { fondReleve, ficheBibliotheque } from "@/lib/mise-en-page/bibliotheque";
import {
  BORNES_REGLAGES, FONDS_COTE, baseDeId, reglagesDeId, reglagesVides, reglerGabaritAvecBilan, zonesTexte,
  type FondCote, type ReglagesGabarit,
} from "@/lib/mise-en-page/reglagesGabarit";
import type { Disposition, Planche } from "@/lib/mise-en-page/magazine";
import { templateParId } from "@/lib/mise-en-page/magazine";
import { cls, useEd } from "./contexte";
import { MOT_FOND, avecFond, avecMiroir, avecTexte, motZone, nonTenusEnMots } from "./modeleBibliotheque";

/**
 * Les réglages du gabarit posé (01/12/2026, fiche C23 §6) : miroir, fond par côté (une seule page peut le porter), puis pour chaque zone de
 * texte : présent, taille, devant ou derrière, décalage, vertical. Un réglage REMPLACE les précédents (geste `reglerGabarit`, annulable) ;
 * « Revenir à l'origine » les efface. Ce que le moteur n'a pas pu tenir se dit en quelques mots. Sans phrase d'explication.
 */

/** Un curseur qui n'écrit qu'au lâcher (une seule entrée d'annulation par geste). */
function Curseur({ nom, min, max, pas, valeur, unite, desactive, onValider }: {
  nom: string; min: number; max: number; pas: number; valeur: number; unite: string; desactive?: boolean; onValider: (v: number) => void;
}) {
  const [brouillon, setBrouillon] = useState<number | null>(null);
  const v = brouillon ?? valeur;
  const valider = () => {
    if (brouillon !== null && brouillon !== valeur) onValider(brouillon);
    setBrouillon(null);
  };
  return (
    <label className="ed-rg-cur">
      <span>{nom}</span>
      <input type="range" min={min} max={max} step={pas} value={v} disabled={desactive} aria-label={nom}
        onChange={(e) => setBrouillon(Number(e.target.value))} onPointerUp={valider} onKeyUp={valider} onBlur={valider} />
      <output>{v > 0 && min < 0 ? `+${v}` : v}{unite}</output>
    </label>
  );
}

function Duo<T extends string>({ nom, valeur, choix, mots, onChoisir, desactive }: { nom: string; valeur: T; choix: readonly T[]; mots: Record<T, string>; onChoisir: (v: T) => void; desactive?: boolean }) {
  return (
    <span className="ed-seg" role="group" aria-label={nom}>
      {choix.map((c) => <button key={c} type="button" disabled={desactive} aria-pressed={valeur === c} onClick={() => onChoisir(c)}>{mots[c]}</button>)}
    </span>
  );
}

export function ReglagesGabaritPanneau({ pl, cible, d }: { pl: Planche; cible: Cible; d: Disposition }) {
  const { envoyer, lectureSeule } = useEd();
  const base = baseDeId(d.templateId);
  const t = useMemo(() => templateParId(base), [base]);
  const r: ReglagesGabarit = useMemo(() => reglagesDeId(d.templateId) ?? {}, [d.templateId]);
  const zones = useMemo(() => (t ? zonesTexte(t) : []), [t]);
  const formes = useMemo(() => ficheBibliotheque(base)?.textes.map((z) => z.forme) ?? [], [base]);
  const bilan = useMemo(() => (t ? reglerGabaritAvecBilan(t, r, { fondCouleur: fondReleve(base) }).nonTenus : []), [t, r, base]);
  const nonTenus = useMemo(() => nonTenusEnMots(bilan), [bilan]);
  const vide = reglagesVides(r);

  if (d.cadres) {
    return (
      <section className="ed-rg" aria-label="Réglages du gabarit">
        <div className="ed-rg-tete"><b>Réglages</b></div>
        <p className="ed-rg-main">Retouchée à la main</p>
        {!lectureSeule ? <button type="button" className="ed-bt" onClick={() => envoyer({ type: "choisirGabarit", plancheId: pl.id, cible, templateId: base })}>Remettre le gabarit</button> : null}
      </section>
    );
  }
  if (!t) return null;

  const regler = (n: ReglagesGabarit | null) => envoyer({ type: "reglerGabarit", plancheId: pl.id, cible, reglages: n && !reglagesVides(n) ? n : null });
  const ro = lectureSeule;

  /* les côtés du fond : une page n'en a qu'un (la clé `droite`) ; une double, deux, nommés par ce qu'on voit (le miroir du M échange les repères) */
  const cotesFond: { cle: "gauche" | "droite"; mot: string }[] = t.portee === "page"
    ? [{ cle: "droite", mot: "Fond" }]
    : d.miroir ? [{ cle: "droite", mot: "Fond gauche" }, { cle: "gauche", mot: "Fond droite" }] : [{ cle: "gauche", mot: "Fond gauche" }, { cle: "droite", mot: "Fond droite" }];
  const fondDe = (cle: "gauche" | "droite"): FondCote => {
    const v = t.portee === "page" ? r.fond?.droite ?? r.fond?.gauche : r.fond?.[cle];
    if (v) return v;
    const visible = t.portee === "page" ? (cible === "gauche" ? "gauche" : "droite") : d.miroir ? (cle === "gauche" ? "droite" : "gauche") : cle;
    return pl.fond?.[visible] ? "couleur" : "aucun";
  };
  const horsZone = nonTenus.get(-1);

  return (
    <section className="ed-rg" aria-label="Réglages du gabarit">
      <div className="ed-rg-tete">
        <b>Réglages</b>
        <button type="button" className="ed-bt" disabled={ro || vide} onClick={() => regler(null)}>Revenir à l&apos;origine</button>
      </div>
      <div className="ed-rg-ligne">
        <span>Miroir</span>
        <button type="button" className="ed-bt" aria-pressed={!!r.miroir} disabled={ro} onClick={() => regler(avecMiroir(r, !r.miroir))}>{r.miroir ? "Oui" : "Non"}</button>
      </div>
      {cotesFond.map((c) => (
        <div key={c.cle} className="ed-rg-ligne">
          <span>{c.mot}</span>
          <Duo nom={c.mot} valeur={fondDe(c.cle)} choix={FONDS_COTE} mots={MOT_FOND} desactive={ro} onChoisir={(v) => regler(avecFond(r, c.cle, v))} />
        </div>
      ))}
      {horsZone?.map((x) => <p key={x.phrase} className="ed-rg-non" title={x.phrase}>{x.mot}</p>)}
      {zones.map((z) => {
        const rz = r.textes?.[z.zone] ?? {};
        const absent = rz.present === false;
        const vertical = rz.vertical ?? z.vertical;
        const peutVertical = z.role !== "texte" || z.vertical;
        const mots = nonTenus.get(z.zone);
        return (
          <fieldset key={z.zone} className={cls("ed-rg-zone", absent && "ed-rg-zone--off")}>
            <legend>
              {motZone(formes[z.zone] ?? null, z.role)}{z.surPhoto ? " · sur photo" : ""}
              {mots?.map((x) => <em key={x.phrase} className="ed-rg-non" title={x.phrase}>{x.mot}</em>)}
            </legend>
            <div className="ed-rg-ligne">
              <span>Présent</span>
              <button type="button" className="ed-bt" aria-pressed={!absent} disabled={ro} onClick={() => regler(avecTexte(r, z.zone, { present: absent }))}>{absent ? "Non" : "Oui"}</button>
              {peutVertical && !absent ? <>
                <span>Vertical</span>
                <button type="button" className="ed-bt" aria-pressed={vertical} disabled={ro} onClick={() => regler(avecTexte(r, z.zone, { vertical: !vertical }))}>{vertical ? "Oui" : "Non"}</button>
              </> : null}
              {z.surPhoto && !absent ? <Duo nom="Plan" valeur={rz.plan ?? "devant"} choix={BORNES_REGLAGES.plan} mots={{ devant: "Devant", derriere: "Derrière" }} desactive={ro} onChoisir={(v) => regler(avecTexte(r, z.zone, { plan: v }))} /> : null}
            </div>
            {!absent ? (
              <>
                <Curseur nom="Taille" min={z.taillePct.min} max={z.taillePct.max} pas={z.taillePct.pas} valeur={rz.taille ?? BORNES_REGLAGES.taille.neutre} unite=" %" desactive={ro}
                  onValider={(v) => regler(avecTexte(r, z.zone, { taille: v }))} />
                <Curseur nom="Décalage ↔" min={BORNES_REGLAGES.decalage.min} max={BORNES_REGLAGES.decalage.max} pas={BORNES_REGLAGES.decalage.pas} valeur={rz.decalage?.x ?? 0} unite=" mm" desactive={ro}
                  onValider={(v) => regler(avecTexte(r, z.zone, { decalage: { x: v, y: rz.decalage?.y ?? 0 } }))} />
                <Curseur nom="Décalage ↕" min={BORNES_REGLAGES.decalage.min} max={BORNES_REGLAGES.decalage.max} pas={BORNES_REGLAGES.decalage.pas} valeur={rz.decalage?.y ?? 0} unite=" mm" desactive={ro}
                  onValider={(v) => regler(avecTexte(r, z.zone, { decalage: { x: rz.decalage?.x ?? 0, y: v } }))} />
              </>
            ) : null}
          </fieldset>
        );
      })}
      {!zones.length ? <p className="ed-rg-main">Aucun texte</p> : null}
    </section>
  );
}
