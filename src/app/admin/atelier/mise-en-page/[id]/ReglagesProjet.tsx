"use client";

/* LES RÉGLAGES DU PROJET dans l'Analyse (08/12, lot 1, `src/lib/mise-en-page/projet/reglagesProjet.ts`) : ce que le moteur croit du
   projet, chaque valeur avec sa source, et combien de photos garder pour les trois pastilles du client. LECTURE SEULE : le compositeur
   ne lit pas encore ces valeurs (lot 2), aucun magazine ne change. */

import { Fragment } from "react";
import { MOT_PASTILLE, MOT_SOURCE, PASTILLES, type FicheProjet, type Source } from "@/lib/mise-en-page/projet/reglagesProjet";
import { cls } from "./contexte";

const nf = new Intl.NumberFormat("fr-FR");
const pc = (x: number): string => `${Math.round(x * 100)} %`;

function Mot({ etiquette, mot, source }: { etiquette: string; mot: string; source: Source }) {
  return (
    <li>
      <span className="ed-ana-mot ed-ana-mot--lu">
        <span className="ed-compo-l">{etiquette}</span><span>{mot}</span><span className="ed-ana-source">{MOT_SOURCE[source]}</span>
      </span>
    </li>
  );
}

export function ReglagesProjet({ f }: { f: FicheProjet }) {
  const c = f.calcul;
  const app = f.photographe;
  const motPhotographe = app.candidat ? `${app.candidat.appareil} · ${pc(app.partVisee)}` : app.appareilsConnus ? "Aucun appareil photo" : "Appareils inconnus";
  const lignes: { nom: string; v: (k: (typeof PASTILLES)[number]) => string }[] = f.variantes ? [
    { nom: "Riches", v: (k) => String(f.variantes![k].riches) },
    { nom: "Aérées", v: (k) => String(f.variantes![k].aerees) },
    { nom: "Folles", v: (k) => String(f.variantes![k].folles) },
    { nom: "Imprimées", v: (k) => nf.format(f.variantes![k].photosImprimees) },
    { nom: "À garder", v: (k) => nf.format(f.variantes![k].photosRetenues) },
  ] : [];
  const notes = [...(c?.notes ?? []), ...f.alertes];
  return (
    <section className="ed-ana-bloc" aria-label="Réglages du projet">
      <h4 className="ed-ana-h">Réglages du projet</h4>
      <p className="ed-compo-sous">Lecture seule pour l’instant</p>
      <ul className="ed-ana-ligne">
        <Mot etiquette="Pages" mot={f.pages.valeur === null ? "?" : String(f.pages.valeur)} source={f.pages.source} />
        <Mot etiquette="À garder" mot={c ? `${nf.format(c.photosRetenues)} sur ${nf.format(f.photos)}` : "?"} source={f.pastille.source} />
        <Mot etiquette="Pages folles" mot={c ? `${c.folles} · ${f.follesMax.valeur} max` : `${f.follesMax.valeur} max`} source={f.partFolles.source} />
        <Mot etiquette="Participants" mot={f.participants.valeur === null ? "?" : String(f.participants.valeur)} source={f.participants.source} />
        <Mot etiquette="Déposants" mot={f.deposants.plafond === null ? String(f.deposants.nombre) : `${f.deposants.nombre} · ${pc(f.deposants.plafond)} max`} source="photos" />
        <Mot etiquette="Photographe" mot={motPhotographe} source={app.candidat ? "photos" : "defaut"} />
      </ul>
      {f.variantes ? (
        <table className="ed-ana-reglages">
          <thead>
            <tr><th scope="col"><span className="ed-compo-sous">{f.variantes.comme_propose.doublesComposees} doubles</span></th>
              {PASTILLES.map((k) => <th key={k} scope="col" className={cls(k === f.pastille.valeur && "ed-ana-reglages--choisie")} aria-current={k === f.pastille.valeur ? "true" : undefined}>{MOT_PASTILLE[k]}</th>)}
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.nom}><th scope="row">{l.nom}</th>{PASTILLES.map((k) => <td key={k} className={cls(k === f.pastille.valeur && "ed-ana-reglages--choisie")}>{l.v(k)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {notes.length ? <p className="ed-compo-sous">{notes.map((n, i) => <Fragment key={n}>{i ? <br /> : null}{n}</Fragment>)}</p> : null}
    </section>
  );
}
