"use client";

/* LES RÉGLAGES DU PROJET dans l'Analyse (08/12, `src/lib/mise-en-page/projet/reglagesProjet.ts`) : ce que le moteur croit du projet,
   chaque valeur avec sa source, et combien de photos garder pour les trois pastilles du client (lot 1). Lot 2 : l'atelier CHOISIT la
   pastille, le rythme, la dernière page et le niveau (« Auto » rend la main au client, sinon à la machine). Le compositeur ne les lit
   que sous le réglage `projet`, éteint dans l'éditeur jusqu'au oui de Mathias : d'ici là, rien ne change au magazine composé. */

import { Fragment } from "react";
import {
  DERNIERES, MOT_DERNIERE, MOT_NIVEAU, MOT_PASTILLE, MOT_RYTHME, MOT_SOURCE, NIVEAUX, PASTILLES, RYTHMES,
  type FicheProjet, type SaisieProjet, type Source,
} from "@/lib/mise-en-page/projet/reglagesProjet";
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

/** Un choix de l'atelier : « Auto » (rien de choisi : le client, sinon la machine), puis les valeurs ; la source dit qui décide. */
function Choix<T extends string | number>({ nom, options, mots, valeur, source, choisi, choisir, ro }: {
  nom: string; options: readonly T[]; mots: Readonly<Record<T, string>>; valeur: T | null; source: Source; choisi: boolean;
  choisir: (v: T | undefined) => void; ro: boolean;
}) {
  return (
    <div className="ed-compo-champ">
      <span className="ed-compo-l">{nom} · <span className="ed-ana-source">{valeur === null ? "machine" : MOT_SOURCE[source]}</span></span>
      <span className="ed-compo-choix">
        <button type="button" disabled={ro} aria-pressed={!choisi} onClick={() => choisir(undefined)}>Auto</button>
        {options.map((o) => (
          /* la valeur qui joue sans choix de l'atelier (client, ou « Comme proposé ») : en pointillé, comme une valeur devinée */
          <button key={String(o)} type="button" disabled={ro} aria-pressed={valeur === o} onClick={() => choisir(o)}
            className={cls(!choisi && "ed-compo-devine")}>{mots[o]}</button>
        ))}
      </span>
    </div>
  );
}

export function ReglagesProjet({ f, saisie, choisir, ro }: { f: FicheProjet; saisie: SaisieProjet; choisir: (s: SaisieProjet) => void; ro: boolean }) {
  const poser = <K extends keyof SaisieProjet>(k: K, v: SaisieProjet[K] | undefined) => {
    const s = { ...saisie };
    if (v === undefined) delete s[k]; else s[k] = v;
    choisir(s);
  };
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
      <p className="ed-compo-sous">Pas encore lu par le moteur</p>
      <ul className="ed-ana-ligne">
        <Mot etiquette="Pages" mot={f.pages.valeur === null ? "?" : String(f.pages.valeur)} source={f.pages.source} />
        <Mot etiquette="À garder" mot={c ? `${nf.format(c.photosRetenues)} sur ${nf.format(f.photos)}` : "?"} source={f.pastille.source} />
        <Mot etiquette="Pages folles" mot={c ? `${c.folles} · ${f.follesMax.valeur} max` : `${f.follesMax.valeur} max`} source={f.partFolles.source} />
        <Mot etiquette="Participants" mot={f.participants.valeur === null ? "?" : String(f.participants.valeur)} source={f.participants.source} />
        <Mot etiquette="Déposants" mot={f.deposants.plafond === null ? String(f.deposants.nombre) : `${f.deposants.nombre} · ${pc(f.deposants.plafond)} max`} source="photos" />
        <Mot etiquette="Photographe" mot={motPhotographe} source={app.candidat ? "photos" : "defaut"} />
      </ul>
      <Choix nom="Photos" options={PASTILLES} mots={MOT_PASTILLE} valeur={f.pastille.valeur} source={f.pastille.source} choisi={!!saisie.pastille} choisir={(v) => poser("pastille", v)} ro={ro} />
      <Choix nom="Rythme" options={RYTHMES} mots={MOT_RYTHME} valeur={f.rythme.valeur} source={f.rythme.source} choisi={!!saisie.rythme} choisir={(v) => poser("rythme", v)} ro={ro} />
      <Choix nom="Dernière page" options={DERNIERES} mots={MOT_DERNIERE} valeur={f.derniere.valeur} source={f.derniere.source} choisi={!!saisie.derniere} choisir={(v) => poser("derniere", v)} ro={ro} />
      <Choix nom="Niveau" options={NIVEAUX} mots={MOT_NIVEAU} valeur={f.niveau.valeur} source={f.niveau.source} choisi={!!saisie.niveau} choisir={(v) => poser("niveau", v)} ro={ro} />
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
