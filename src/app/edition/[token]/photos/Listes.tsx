"use client";

/* La barre du haut de la page Photos, à l'ORDINATEUR (1er/12 : la colonne de gauche a disparu, la grille prend toute la largeur).
   Sur UNE rangée : « Toutes · Favoris · Par lien » à gauche ; à droite « Lien », « Personnes » (ou « Dossiers » dans « Mes photos ») et le zoom.
   « Lien » et « Personnes » ouvrent chacun un petit panneau ancré au bouton : ce sont EXACTEMENT les anciennes sections de la colonne
   (mêmes états, mêmes gestes, même règle de filtre : `filtres.ts`). Un filtre actif se voit : le compte sur le bouton, les pastilles retirables dessous.
   - LIEN (« Toutes » seulement) : les liens avec leur case, « Mes photos » et l'atelier ; « Nouveau lien » est un bouton de la ligne de chiffres ;
   - PERSONNES : la recherche, puis les personnes, PLUSIEURS possibles ; dans un lien ouvert, « Tout le monde » et les personnes de CE lien ;
   - DOSSIERS (dans « Mes photos ») : les dossiers du responsable, on y range un dossier en le glissant sur un autre ;
   - « Supprimées récemment » vit dans le « … » de l'en-tête ; ici, seulement la pastille qui permet d'en sortir quand on y est.
   Ce que chaque ligne veut dire pour la route : `filtres.ts`. Le téléphone n'a pas cette barre : la barre du bas et la feuille « Personnes ».
   La colonne d'avant (272 px, trois sections et son pied) est dans l'historique git de ce fichier (pas de copie dans archive/). */

import { useEffect, useId, useRef, useState } from "react";
import type { Arbre, Noeud } from "@/lib/collectif/dossiers";
import { avecCorbeille, avecLien, FILTRES_VIDES, initialesDe, liensDansLOrdre, nombre, personnesDeLaFeuille, pourChercher, sortirDeLaCorbeille, type Filtres } from "./filtres";
import { ICONES, Trace } from "./Grille";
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
  /** « Favoris » n'est proposé que s'il y a au moins un favori, ou si on est déjà dans cette vue. */
  voirFavoris: boolean;
  /** Choisir, ou défaire, une personne de « Toutes » (plusieurs possibles). */
  basculerPersonne: (cle: string) => void;
  /** Un lien de contribution ouvert : ses personnes (`null` ailleurs), celles qui sont cochées, et les gestes (les pastilles du téléphone, la même règle). */
  personnesDuLien: readonly PersonneDuLien[] | null;
  choisiesDuLien: ReadonlySet<string>;
  basculerDuLien: (cle: string) => void;
  toutLeMondeDuLien: () => void;
  dossiers: Glisser | null;
  /** Le bout de la rangée (le bouton de taille des vignettes), après « Lien » et « Personnes ». */
  fin?: React.ReactNode;
  /** Sous la rangée : les pastilles des filtres actifs. */
  dessous?: React.ReactNode;
};

type Volet = "lien" | "personnes";

/** Un bouton de la barre et son petit panneau : ancré dessous, il se ferme au clic dehors et à Échap (le focus revient au bouton), les fleches vont d'une ligne à l'autre. */
function Deroulant({ ouvert, basculer, fermer, libelle, compte, titre, children }: { ouvert: boolean; basculer: () => void; fermer: () => void; libelle: string; compte: number; titre: string; children: React.ReactNode }) {
  const id = useId();
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const clavier = useRef(false);
  useEffect(() => {
    if (!ouvert) return;
    if (clavier.current) {
      clavier.current = false;
      racine.current?.querySelector<HTMLElement>(".ec-ph-volet input, .ec-ph-volet button")?.focus();
    }
    const dehors = (e: PointerEvent) => {
      if (racine.current && e.target instanceof Node && !racine.current.contains(e.target)) fermer();
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      fermer();
      bouton.current?.focus();
    };
    document.addEventListener("pointerdown", dehors, true);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", dehors, true);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert, fermer]);
  const fleches = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const lignes = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("input, button"));
    const i = lignes.indexOf(document.activeElement as HTMLElement);
    const suite = e.key === "ArrowDown" ? Math.min(lignes.length - 1, i + 1) : Math.max(0, i - 1);
    if (lignes[suite]) {
      e.preventDefault();
      lignes[suite].focus();
    }
  };
  return (
    <div
      className="ec-ph-deroule"
      ref={racine}
      onBlur={(e) => {
        /* Safari ne donne pas le focus à un bouton cliqué : `relatedTarget` vide ne ferme rien, seul le clic dehors le fait. */
        if (ouvert && e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) fermer();
      }}
    >
      <button
        type="button"
        ref={bouton}
        className={compte || ouvert ? "ec-ph-pilule ec-ph-pilule--on" : "ec-ph-pilule"}
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        aria-controls={ouvert ? id : undefined}
        onClick={(e) => {
          clavier.current = e.detail === 0;
          basculer();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !ouvert) {
            e.preventDefault();
            clavier.current = true;
            basculer();
          }
        }}
      >
        {compte ? `${libelle} · ${compte}` : libelle}
      </button>
      {ouvert ? (
        <div className="ec-ph-volet" id={id} role="dialog" aria-label={titre} onKeyDown={fleches}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

function Case({ on }: { on: boolean }) {
  return <span className={on ? "ec-ph-case ec-ph-case--on" : "ec-ph-case"}>{on ? <Trace d={ICONES.coche} taille={12} epais={3} /> : null}</span>;
}

export default function Listes(l: Props) {
  const v = (vous: string, toi: string) => (l.tu ? toi : vous);
  const { f, arbre } = l;
  /* Tout geste des listes sort de la corbeille ; seule sa ligne y entre. */
  const changer = (nf: Filtres) => l.changer(sortirDeLaCorbeille(nf));
  const [cherche, setCherche] = useState("");
  const [tous, setTous] = useState<Record<string, boolean>>({});
  const [volet, setVolet] = useState<Volet | null>(null);
  const fermerVolet = () => setVolet(null);
  const liens = arbre ? liensDansLOrdre(arbre, l.ecrire) : [];
  const ouvert = liens.find((x) => x.cle === f.lien);
  const li = "ec-ph-li";
  const plafond = (cle: string, base: number) => (tous[cle] ? Infinity : base);
  const nomLien = (n: Noeud) => (n.cle === "vous" && !l.ecrire ? "Les dossiers du responsable" : n.nom);

  /* ── Lien ── */
  const liensVisibles = liens.slice(0, plafond("liens", 12));
  /* La liste des liens est TOUJOURS entière (planche 13, « ordi-lien ») : le lien ouvert y est coché, on en change d'un clic, on le décoche pour revenir. */
  /* Seulement en « Toutes », où elle sert de FILTRE : en « Par lien » la mosaïque montre déjà les mêmes liens (27/10). « Nouveau lien » est un bouton de l'en-tête. */
  const sectionLien =
    liens.length && f.mode !== "liens" ? (
      <section className="ec-ph-fl">
        <div className="ec-ph-fl-t">
          Lien {f.lien ? <small>1 coché</small> : null}
        </div>
        {liensVisibles.map((n) => (
          <button key={n.cle} type="button" className={f.lien === n.cle ? `${li} ec-ph-li--on` : li} aria-pressed={f.lien === n.cle} onClick={() => changer(avecLien(f, f.lien === n.cle ? null : n.cle))}>
            <Case on={f.lien === n.cle} />
            <span className="ec-ph-nom">{nomLien(n)}</span>
            <span className="ec-ph-n">{nombre(n.n)}</span>
          </button>
        ))}
        {liens.length > liensVisibles.length ? (
          <button type="button" className="ec-ph-li ec-ph-li--plus" onClick={() => setTous((t) => ({ ...t, liens: true }))}>
            Voir les {liens.length} liens
          </button>
        ) : null}
      </section>
    ) : null;

  /* ── Personnes, ou les dossiers de « Mes photos » ── */
  let sectionPersonne: React.ReactNode = null;
  let libelleSecond = "Personnes";
  let compteSecond = 0;
  if (ouvert?.cle === "vous" && arbre) {
    const g = l.dossiers;
    const recevoirHaut = g ? g.recevoir("vous", Boolean(g.glisse && arbre.vous.some((h) => h.enfants.some((x) => x.cle === g.glisse)))) : {};
    libelleSecond = "Dossiers";
    compteSecond = f.dossier ? 1 : 0;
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
      const base = dansUnLien ? 12 : 4;
      const premieres = cherche.trim() ? trouvees.slice(0, 60) : trouvees.slice(0, plafond("gens", base));
      /* Une personne choisie reste dans la liste, en tête, même hors des premières. */
      const cochee = (cle: string) => (dansUnLien ? l.choisiesDuLien.has(cle) : f.personnes.includes(cle));
      const choisies = gens.filter((x) => cochee(x.cle) && !premieres.some((p) => p.cle === x.cle));
      const visibles = [...choisies, ...premieres];
      const nbCochees = dansUnLien ? l.choisiesDuLien.size : f.personnes.length;
      compteSecond = nbCochees;
      sectionPersonne = (
        <section className="ec-ph-fl">
          <div className="ec-ph-fl-t">
            {dansUnLien && ouvert ? `Personnes · ${ouvert.nom}` : "Personnes"} {nbCochees && !dansUnLien ? <small>{nbCochees} {nbCochees > 1 ? "cochées" : "cochée"}</small> : null}
          </div>
          <label className="ec-ph-cherche">
            <Trace d={TRACES.chercher} taille={15} epais={1.8} />
            <input type="search" value={cherche} placeholder="Chercher une personne" aria-label="Chercher une personne" onChange={(e) => setCherche(e.target.value)} />
          </label>
          {dansUnLien && ouvert ? (
            <button type="button" className={!nbCochees ? `${li} ec-ph-li--on` : li} aria-pressed={!nbCochees} onClick={l.toutLeMondeDuLien}>
              <span className="ec-ph-ic">
                <Trace d={TRACES.groupe} taille={16} epais={1.7} />
              </span>
              <span className="ec-ph-nom">Tout le monde</span>
              <span className="ec-ph-n">{nombre(ouvert.n)}</span>
            </button>
          ) : null}
          {visibles.map((x) => (
            <button key={x.cle} type="button" className={cochee(x.cle) ? `${li} ec-ph-li--on` : li} aria-pressed={cochee(x.cle)} onClick={() => (dansUnLien ? l.basculerDuLien(x.cle) : l.basculerPersonne(x.cle))}>
              <span className="ec-ph-ini" aria-hidden="true">
                {initialesDe(x.nom)}
              </span>
              <span className="ec-ph-nom">{x.nom}</span>
              <span className="ec-ph-n">{nombre(x.n)}</span>
            </button>
          ))}
          {cherche.trim() && !trouvees.length ? <p className="ec-note ec-ph-fl-aide">Personne de ce nom.</p> : null}
          {!cherche.trim() && gens.length > visibles.length ? (
            <button type="button" className="ec-ph-li ec-ph-li--plus" onClick={() => setTous((t) => ({ ...t, gens: true }))}>
              Voir les {gens.length} personnes
            </button>
          ) : null}
        </section>
      );
    }
  }

  const titreSecond = ouvert && libelleSecond === "Personnes" && l.personnesDuLien !== null ? `Personnes · ${ouvert.nom}` : libelleSecond === "Dossiers" && ouvert ? `Dossiers · ${nomLien(ouvert)}` : libelleSecond;

  return (
    <>
      <div className="ec-ph-barre">
        <div className="ec-ph-seg" role="group" aria-label="Regarder">
          <button type="button" aria-pressed={f.mode === "tout" && !f.favoris} onClick={() => changer({ ...f, mode: "tout", lien: null, dossier: null, favoris: false })}>
            <Trace d={TRACES.tout} taille={15} epais={1.7} />
            Toutes
          </button>
          {/* Favoris (28/10) : le même choix qu'au téléphone, la même place que « Toutes » et « Par lien ». Seulement s'il y en a (30/11). */}
          {l.voirFavoris ? (
            <button type="button" aria-pressed={f.mode === "tout" && f.favoris && !f.personnes.length} onClick={() => changer({ ...FILTRES_VIDES, favoris: true })}>
              <Trace d={ICONES.coeur} taille={15} epais={1.7} />
              Favoris
            </button>
          ) : null}
          <button type="button" aria-pressed={f.mode === "liens"} onClick={() => changer({ ...f, mode: "liens", personnes: f.lien ? f.personnes : [], favoris: false })}>
            <Trace d={TRACES.lien} taille={15} epais={1.7} />
            Par lien
          </button>
        </div>
        <div className="ec-ph-barre-fin">
          {sectionLien ? (
            <Deroulant ouvert={volet === "lien"} basculer={() => setVolet(volet === "lien" ? null : "lien")} fermer={fermerVolet} libelle="Lien" compte={f.lien ? 1 : 0} titre="Choisir un lien">
              {sectionLien}
            </Deroulant>
          ) : null}
          {sectionPersonne ? (
            <Deroulant ouvert={volet === "personnes"} basculer={() => setVolet(volet === "personnes" ? null : "personnes")} fermer={fermerVolet} libelle={libelleSecond} compte={compteSecond} titre={titreSecond}>
              {sectionPersonne}
            </Deroulant>
          ) : null}
          {/* « Supprimées récemment » s'ouvre par le « … » de l'en-tête ; ici, la pastille pour en sortir (ses photos remplacent la grille). */}
          {l.voirCorbeille && f.corbeille ? (
            <button type="button" className="ec-ph-pilule ec-ph-pilule--on" aria-pressed={f.corbeille} onClick={() => l.changer(f.corbeille ? { ...f, corbeille: false } : avecCorbeille(f))}>
              Supprimées récemment
              {l.corbeille !== null && l.corbeille > 0 ? <span className="ec-ph-n">{nombre(l.corbeille)}</span> : null}
              <Trace d={TRACES.fermer} taille={12} epais={2.4} />
            </button>
          ) : null}
          {l.fin}
        </div>
      </div>
      {l.dessous}
    </>
  );
}
