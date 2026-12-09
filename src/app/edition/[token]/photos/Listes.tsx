"use client";

/* La colonne de filtres de la page Photos, à l'ORDINATEUR (09/12, retour de Mathias après un test à 60 participants : la barre du haut se coupait et cachait « Par lien » et « Personnes »).
   Une colonne ÉTROITE à gauche (façon barre latérale d'Apple Photos), une liste VERTICALE, jamais une pastille qui défile : « Toutes les photos », la rubrique « Liens »
   (une ligne par lien : nom, nombre ; la ligne « Tous les liens », au même style que « Toutes les photos », ouvre la mosaïque « Par lien »), la rubrique « Personnes » (huit d'abord, « Voir les 60 » déplie ; la liste dépliée défile
   DANS la colonne), la pastille de sortie de la corbeille, les filtres actifs, et en bas la taille des photos. « Favoris » n'est plus ici : il est à droite du titre (`Collecte.tsx`).
   Mêmes états, mêmes gestes, même règle de filtre qu'avant (`filtres.ts`). Le téléphone n'a pas cette colonne : la barre du bas et la feuille « Personnes ».
   Une personne choisie met en valeur, dans « Liens », ceux où elle a déposé (son nombre de photos à droite), les autres s'effacent (`liensDeLaPersonne`).
   La barre d'avant (Toutes · Favoris · Par lien, « Lien » et « Personnes » déroulants) est dans `archive/photos-barre-ordi-2026-12/Listes.tsx`. */

import { useState } from "react";
import { clePersonne, type Arbre, type Noeud } from "@/lib/collectif/dossiers";
import { avecCorbeille, avecLien, FILTRES_VIDES, initialesDe, liensDansLOrdre, nombre, personnesDeLaFeuille, photosDe, pourChercher, sortirDeLaCorbeille, type Filtres } from "./filtres";
import { Trace } from "./Grille";
import type { PersonneDuLien } from "./Mosaique";

const TRACES = {
  tout: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  lien: "M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1",
  chercher: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  dossier: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  fermer: "M6 6l12 12M18 6 6 18",
  groupe: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3",
};

type Glisser = {
  glisser: (n: Noeud) => object;
  recevoir: (cle: string, accepte: boolean) => object;
  survol: string | null;
  glisse: string | null;
  nouveau: (() => void) | null;
};

type Props = {
  f: Filtres;
  changer: (f: Filtres) => void;
  arbre: Arbre | null;
  ecrire: boolean;
  tu: boolean;
  nomPersonne: (n: { cle: string; nom: string }) => string;
  /** « Supprimées récemment » : le nombre à la corbeille (`null` sans la migration) ; la ligne n'est montrée qu'au responsable. */
  corbeille: number | null;
  voirCorbeille: boolean;
  /** Le nombre de photos de l'édition, à droite de « Toutes les photos » (`null` tant qu'il n'est pas lu). */
  total: number | null;
  /** Choisir, ou défaire, une personne de « Toutes » (plusieurs possibles). */
  basculerPersonne: (cle: string) => void;
  /** Un lien de contribution ouvert : ses personnes (`null` ailleurs), celles qui sont cochées, et les gestes (les pastilles du téléphone, la même règle). */
  personnesDuLien: readonly PersonneDuLien[] | null;
  choisiesDuLien: ReadonlySet<string>;
  basculerDuLien: (cle: string) => void;
  toutLeMondeDuLien: () => void;
  dossiers: Glisser | null;
  /** Le pied de la colonne : le bouton de taille des vignettes. */
  fin?: React.ReactNode;
  /** Dans la colonne : les pastilles des filtres actifs. */
  dessous?: React.ReactNode;
};

export default function Listes(l: Props) {
  const v = (vous: string, toi: string) => (l.tu ? toi : vous);
  const { f, arbre } = l;
  /* Tout geste des listes sort de la corbeille ; seule sa ligne y entre. */
  const changer = (nf: Filtres) => l.changer(sortirDeLaCorbeille(nf));
  const [cherche, setCherche] = useState("");
  const [tous, setTous] = useState<Record<string, boolean>>({});
  const liens = arbre ? liensDansLOrdre(arbre, l.ecrire) : [];
  const ouvert = liens.find((x) => x.cle === f.lien);
  const li = "ec-ph-li";
  const plafond = (cle: string, base: number) => (tous[cle] ? Infinity : base);
  /* Au-delà de huit lignes, « Voir les N » ; dépliée, la liste s'allonge dans la colonne, qui défile seule (hauteur bornée à l'écran : `useHauteurColonne`). */
  const PLIEE = 8;
  const nomLien = (n: Noeud) => (n.cle === "vous" && !l.ecrire ? "Les dossiers du responsable" : n.nom);

  /* ── Lien ── */
  /* Une personne choisie (« Toutes les photos », aucun lien ouvert) : pour chaque lien, combien de photos elle y a déposées (0 : rien). `null` sans personne choisie.
     Tout est dans l'arbre : un lien porte une ligne par personne (`pers:<lien>:<nom comparé>`) ; un lien sans détail qui porte le nom de la personne, c'est elle seule. */
  const lesPersonnes = arbre && !f.lien ? f.personnes.filter((c) => c.startsWith("qui:") && c !== "qui:@responsable").map((c) => c.slice(4)) : [];
  const liensDeLaPersonne: Map<string, number> | null =
    lesPersonnes.length && arbre
      ? new Map(
          liens.map((n) => {
            if (n.cle === "vous" || n.cle === "atelier") return [n.cle, 0] as const;
            const nb = lesPersonnes.reduce((s, nom) => {
              const e = n.enfants.find((x) => x.cle.startsWith("pers:") && x.cle.endsWith(`:${nom}`));
              return s + (e ? e.n : n.enfants.length === 0 && clePersonne(n.nom) === nom ? n.n : 0);
            }, 0);
            return [n.cle, nb] as const;
          })
        )
      : null;
  /* La rubrique « Liens » : un titre simple, puis une ligne par lien, le lien ouvert (ou filtré) en actif. La ligne « Tous les liens » (au-dessus, au style de « Toutes les photos ») ouvre la mosaïque « Par lien ». « Nouveau lien » est un bouton de la ligne de chiffres. */
  const liensVisibles = liens.slice(0, plafond("liens", PLIEE));
  const sectionLien = liens.length ? (
    <section className="ec-ph-fl" aria-label="Liens">
      <div className="ec-ph-fl-t">Liens</div>
      <div>
        {liensVisibles.map((n) => {
          const chez = liensDeLaPersonne ? (liensDeLaPersonne.get(n.cle) ?? 0) : null;
          const classe = [li, f.lien === n.cle ? "ec-ph-li--on" : "", chez ? "ec-ph-li--chez" : "", chez === 0 ? "ec-ph-li--eteint" : ""].filter(Boolean).join(" ");
          return (
            <button key={n.cle} type="button" className={classe} aria-pressed={f.lien === n.cle} title={chez ? `${photosDe(chez)} ici` : undefined} onClick={() => changer(avecLien(f, f.lien === n.cle ? null : n.cle))}>
              <span className="ec-ph-nom">{nomLien(n)}</span>
              <span className="ec-ph-n">{nombre(chez ? chez : n.n)}</span>
            </button>
          );
        })}
      </div>
      {liens.length > liensVisibles.length ? (
        <button type="button" className="ec-ph-li ec-ph-li--plus" onClick={() => setTous((t) => ({ ...t, liens: true }))}>
          Voir les {liens.length}
        </button>
      ) : null}
    </section>
  ) : null;

  /* ── Personnes, ou les dossiers de « Mes photos » ── */
  let sectionPersonne: React.ReactNode = null;
  if (ouvert?.cle === "vous" && arbre) {
    const g = l.dossiers;
    const recevoirHaut = g ? g.recevoir("vous", Boolean(g.glisse && arbre.vous.some((h) => h.enfants.some((x) => x.cle === g.glisse)))) : {};
    sectionPersonne = (
      <section className="ec-ph-fl">
        <div className="ec-ph-fl-t">Dossiers · {nomLien(ouvert)}</div>
        <button
          type="button"
          className={`${li}${!f.dossier ? " ec-ph-li--on" : ""}${g?.survol === "vous" ? " ec-ph-li--cible" : ""}`}
          aria-pressed={!f.dossier}
          onClick={() => changer({ ...f, dossier: null })}
          {...recevoirHaut}
        >
          <span className="ec-ph-ic">
            <Trace d={TRACES.dossier} taille={16} epais={1.7} />
          </span>
          <span className="ec-ph-nom">{l.ecrire ? v("Tous vos dossiers", "Tous tes dossiers") : "Tous ses dossiers"}</span>
          <span className="ec-ph-n">{nombre(ouvert.n)}</span>
        </button>
        {arbre.vous.map((d) => (
          <div key={d.cle} className="ec-ph-branche">
            <button
              type="button"
              className={`${li}${f.dossier === d.cle ? " ec-ph-li--on" : ""}${g?.survol === d.cle ? " ec-ph-li--cible" : ""}`}
              aria-pressed={f.dossier === d.cle}
              onClick={() => changer({ ...f, dossier: d.cle })}
              {...(g ? g.glisser(d) : {})}
              {...(g ? g.recevoir(d.cle, d.accueille) : {})}
            >
              <span className="ec-ph-ic">
                <Trace d={TRACES.dossier} taille={16} epais={1.7} />
              </span>
              <span className="ec-ph-nom">{d.nom}</span>
              <span className="ec-ph-n">{nombre(d.n)}</span>
            </button>
            {d.enfants.map((e) => (
              <button
                key={e.cle}
                type="button"
                className={`${li} ec-ph-li--sous${f.dossier === e.cle ? " ec-ph-li--on" : ""}`}
                aria-pressed={f.dossier === e.cle}
                onClick={() => changer({ ...f, dossier: e.cle })}
                {...(g ? g.glisser(e) : {})}
              >
                <span className="ec-ph-nom">{e.nom}</span>
                <span className="ec-ph-n">{nombre(e.n)}</span>
              </button>
            ))}
          </div>
        ))}
        {g?.nouveau ? (
          <button type="button" className="ec-ph-li ec-ph-li--plus" onClick={g.nouveau}>
            + Nouveau dossier
          </button>
        ) : null}
        {l.ecrire && arbre.vous.length > 1 ? (
          <p className="ec-note ec-ph-fl-aide pour-souris">{v("Glissez un dossier pour le ranger.", "Glisse un dossier pour le ranger.")}</p>
        ) : null}
      </section>
    );
  } else if (arbre && ouvert?.cle !== "atelier") {
    /* Les personnes d'un lien ouvert (« Tout le monde » et une ligne par personne, comme les pastilles du téléphone), ou de toute l'édition. */
    const dansUnLien = Boolean(ouvert) && l.personnesDuLien !== null;
    const gens: { cle: string; nom: string; n: number }[] = dansUnLien ? (l.personnesDuLien ?? []).map((x) => ({ cle: x.cle, nom: x.nom, n: x.n })) : personnesDeLaFeuille(arbre).map((x) => ({ cle: x.cle, nom: l.nomPersonne(x), n: x.n }));
    if (gens.length >= 1 && !(ouvert && !dansUnLien)) {
      const trouvees = cherche.trim() ? gens.filter((x) => pourChercher(x.nom).includes(pourChercher(cherche))) : gens;
      /* 09/12 : toutes les personnes, dans leur propre défilement (`.ec-ph-gens`) ; plus de « Voir les N ». */
      const premieres = trouvees;
      /* Une personne choisie reste dans la liste, en tête, même hors des premières. */
      const cochee = (cle: string) => (dansUnLien ? l.choisiesDuLien.has(cle) : f.personnes.includes(cle));
      const choisies = gens.filter((x) => cochee(x.cle) && !premieres.some((p) => p.cle === x.cle));
      const visibles = [...choisies, ...premieres];
      const nbCochees = dansUnLien ? l.choisiesDuLien.size : f.personnes.length;
      sectionPersonne = (
        <section className="ec-ph-fl">
          <div className="ec-ph-fl-t">
            {dansUnLien && ouvert ? `Personnes · ${ouvert.nom}` : "Personnes"} {nbCochees && !dansUnLien ? <small>{nbCochees} {nbCochees > 1 ? "cochées" : "cochée"}</small> : null}
          </div>
          {gens.length > PLIEE ? (
            <label className="ec-ph-cherche">
              <Trace d={TRACES.chercher} taille={15} epais={1.8} />
              <input type="search" value={cherche} placeholder="Chercher" aria-label="Chercher une personne" onChange={(e) => setCherche(e.target.value)} />
            </label>
          ) : null}
          {dansUnLien && ouvert ? (
            <button type="button" className={!nbCochees ? `${li} ec-ph-li--on` : li} aria-pressed={!nbCochees} onClick={l.toutLeMondeDuLien}>
              <span className="ec-ph-ic">
                <Trace d={TRACES.groupe} taille={16} epais={1.7} />
              </span>
              <span className="ec-ph-nom">Tout le monde</span>
              <span className="ec-ph-n">{nombre(ouvert.n)}</span>
            </button>
          ) : null}
          <div className="ec-ph-gens">
          {visibles.map((x) => (
            <button key={x.cle} type="button" className={cochee(x.cle) ? `${li} ec-ph-li--on` : li} aria-pressed={cochee(x.cle)} onClick={() => (dansUnLien ? l.basculerDuLien(x.cle) : l.basculerPersonne(x.cle))}>
              <span className="ec-ph-ini" aria-hidden="true">
                {initialesDe(x.nom)}
              </span>
              <span className="ec-ph-nom">{x.nom}</span>
              <span className="ec-ph-n">{nombre(x.n)}</span>
            </button>
          ))}
          </div>
          {cherche.trim() && !trouvees.length ? <p className="ec-note ec-ph-fl-aide">Personne de ce nom.</p> : null}
          {!cherche.trim() && gens.length > visibles.length ? (
            <button type="button" className="ec-ph-li ec-ph-li--plus" onClick={() => setTous((t) => ({ ...t, gens: true }))}>
              Voir les {gens.length}
            </button>
          ) : null}
        </section>
      );
    }
  }

  const tousLiensActif = f.mode === "liens" && !f.lien && !f.corbeille;
  const toutesActif = f.mode === "tout" && !f.lien && !f.dossier && !f.favoris && !f.personnes.length && !f.corbeille;

  return (
    <div className="ec-ph-colonne">
      <button type="button" className={toutesActif ? `${li} ec-ph-li--grand ec-ph-li--on` : `${li} ec-ph-li--grand`} aria-pressed={toutesActif} onClick={() => l.changer({ ...FILTRES_VIDES })}>
        <span className="ec-ph-ic">
          <Trace d={TRACES.tout} taille={16} epais={1.7} />
        </span>
        <span className="ec-ph-nom">Toutes les photos</span>
        {l.total !== null ? <span className="ec-ph-n">{nombre(l.total)}</span> : null}
      </button>
      {liens.length ? (
        <button type="button" className={tousLiensActif ? `${li} ec-ph-li--grand ec-ph-li--on` : `${li} ec-ph-li--grand`} aria-pressed={tousLiensActif} onClick={() => changer({ ...f, mode: "liens", lien: null, dossier: null, personnes: [], favoris: false })}>
          <span className="ec-ph-ic">
            <Trace d={TRACES.lien} taille={16} epais={1.7} />
          </span>
          <span className="ec-ph-nom">Tous les liens</span>
          <span className="ec-ph-n">{nombre(liens.length)}</span>
        </button>
      ) : null}
      {sectionLien}
      {sectionPersonne}
      {/* « Supprimées récemment » s'ouvre par le « … » de l'en-tête ; ici, la pastille pour en sortir (ses photos remplacent la grille). */}
      {l.voirCorbeille && f.corbeille ? (
        <button type="button" className="ec-ph-pilule ec-ph-pilule--on" aria-pressed={f.corbeille} onClick={() => l.changer(f.corbeille ? { ...f, corbeille: false } : avecCorbeille(f))}>
          Supprimées récemment
          {l.corbeille !== null && l.corbeille > 0 ? <span className="ec-ph-n">{nombre(l.corbeille)}</span> : null}
          <Trace d={TRACES.fermer} taille={12} epais={2.4} />
        </button>
      ) : null}
      {l.dessous}
      {l.fin ? (
        <div className="ec-ph-colonne-pied">
          <span className="ec-ph-colonne-pied-texte">Taille des photos</span>
          {l.fin}
        </div>
      ) : null}
    </div>
  );
}
