"use client";

/* LA VUE « ÉTAPES » (13/12/2026, D38, case 3 de docs/moteur/METHODE.md) : pour le projet ouvert, ce que chaque étape du moteur a fait, une
   étape par onglet. Premier onglet : la Lecture. Outil interne de travail : il MONTRE, il ne décide rien et ne lance rien (ni mesure, ni IA).
   Tout ce qui s'affiche vient du module pur `etapes/lecture.ts`, qui appelle les fonctions du moteur telles qu'elles sont. Une information
   absente s'écrit « non mesuré » ou « pas lu », jamais un nombre. Une étape sans onglet le dit : « pas encore séparée ». */

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { MOT_RAISON_A, MOT_TAG, triDe } from "@/lib/mise-en-page/editeur";
import {
  ETAPES, FILTRES_AVANT, FILTRES_FICHES, MOT_FILTRE, NOM_OUTIL, exportDuRapport, filtrerTraitements, rapportDeLecture,
  type FiltreLecture, type InfoPhoto, type Outil, type RapportLecture, type TraitementPhoto,
} from "@/lib/mise-en-page/etapes/lecture";
import { titreImprimable } from "@/lib/mise-en-page/compositeur/fiche";
import { exportDesEntrees, figerEntrees } from "@/lib/mise-en-page/etapes/entrees";
import type { NomMoteur } from "@/lib/mise-en-page/moteurs/contrats";
import { cls, pluriel, useEd, type Adresse } from "./contexte";
import { vignetteDe } from "./images";
import { groupesDe, fichesDe } from "@/lib/mise-en-page/etapes/assembler";
import { estReprise } from "@/lib/mise-en-page/etapes/reprises";
import { ApercuSujet, Entonnoir, FicheCourte, Projet, useLireLeProjet } from "./EtapeLecture";

type Partie = "entonnoir" | "projet" | "outils" | "photos" | "lot" | "tri" | "manques" | "reglages";
const MOT_PARTIE: Readonly<Record<Partie, string>> = { entonnoir: "Entonnoir", projet: "Projet", outils: "Outils", photos: "Photos", lot: "Le lot", tri: "Vers le Tri", manques: "Manques", reglages: "Seuils" };
const PARTIES: readonly Partie[] = ["entonnoir", "photos", "projet", "tri", "outils", "lot", "manques", "reglages"];
/** Lecture photo par photo : l'entonnoir dit les outils, « Projet » dit le lot, et les écarts sont au Tri (D2). */
const PARTIES_FICHES: readonly Partie[] = ["entonnoir", "photos", "projet", "manques", "reglages"];
/** Où l'écran s'ouvre (facultatif) : une partie de la Lecture, une photo déjà choisie. Sert aussi aux captures de recette. */
export type DepartEtapes = { partie?: Partie; photo?: string; etape?: NomMoteur };
const ABSENT: Readonly<Record<Outil, string>> = {
  base: "inconnu", cartes: "inconnu", mesure: "non mesuré", groupes: "non calculé", ia_planche: "pas lu", ia_regard: "pas lu", ia_complement: "pas lu", ia_voyage: "pas lu", ia_lieux: "pas lu", atelier: "non", ia_fiche: "pas lu", ia_reprises: "non calculé", ia_projet: "pas lu",
};

export function BoutonEtapes() {
  const { etat } = useEd();
  const [ouvert, setOuvert] = useState(false);
  const vide = etat.catalogue.size === 0;
  return (
    <>
      <button type="button" className="ed-bt" disabled={vide} title={vide ? "Importez d'abord vos photos" : "Ce que chaque étape a fait"} onClick={() => setOuvert(true)}>
        Étapes
      </button>
      {ouvert && typeof document !== "undefined" ? createPortal(<FeuilleEtapes fermer={() => setOuvert(false)} />, document.querySelector(".mep-editeur") ?? document.body) : null}
    </>
  );
}

export function FeuilleEtapes({ fermer, depart }: { fermer: () => void; depart?: DepartEtapes }) {
  const { etat, adresses } = useEd();
  const [etape, setEtape] = useState<NomMoteur>(depart?.etape ?? "lecture");
  const rapport = useMemo(
    () => rapportDeLecture({ catalogue: etat.catalogue, lecture: etat.lecture, lectureIA: etat.lectureIA, ecarteesAtelier: new Set(triDe(etat.magazine).ecartees) }),
    [etat.catalogue, etat.lecture, etat.lectureIA, etat.magazine],
  );
  const titre = etat.magazine.titre || "Sans titre";
  const telecharger = () => {
    const quand = new Date().toISOString();
    const url = URL.createObjectURL(new Blob([exportDuRapport(rapport, titre, quand)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `etape-1-lecture-${quand.slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
  };
  /* Filet, lot 1 (14/12) : les entrées du moteur figées pour le corpus de référence. Le fichier reste sur le poste (dépôt public). */
  const [fige, setFige] = useState<string | null>(null);
  const figer = () => {
    const quand = new Date().toISOString();
    const e = figerEntrees({ catalogue: etat.catalogue, lecture: etat.lecture, lectureIA: etat.lectureIA, ecarteesAtelier: new Set(triDe(etat.magazine).ecartees) }, titre, quand,
      { titre: titreImprimable(etat.projet?.nom), pagesCommandees: etat.projet?.nbPagesCible ?? null });
    const url = URL.createObjectURL(new Blob([exportDesEntrees(e)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `entrees-moteur-${quand.slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
    setFige(e.allerRetour ? "Figé, relecture identique" : "Figé, relecture différente");
  };
  const courante = ETAPES.find((e) => e.cle === etape)!;
  return (
    <div className="ed-compo-fond" onPointerDown={(e) => { if (e.target === e.currentTarget) fermer(); }}>
      <section className="ed-compo ed-etp" role="dialog" aria-modal="true" aria-label="Étapes du moteur">
        <header className="ed-compo-tete">
          <h3>Étapes · {titre}</h3>
          <span className="ed-etp-actions">
            {courante.visible ? <button type="button" className="ed-bt" onClick={telecharger}>Télécharger</button> : null}
            {courante.visible ? <button type="button" className="ed-bt" title="Les entrées du moteur, pour le corpus de référence. Sans image." onClick={figer}>{fige ?? "Figer"}</button> : null}
            <button type="button" className="ed-bt" onClick={fermer}>Fermer</button>
          </span>
        </header>
        <nav className="ed-etp-onglets" aria-label="Les huit étapes">
          {ETAPES.map((e) => (
            <button key={e.cle} type="button" className={cls("ed-etp-onglet", !e.visible && "ed-etp-onglet--avenir")} aria-pressed={e.cle === etape} onClick={() => setEtape(e.cle)}>
              <span className="ed-etp-num">{e.numero}</span>{e.nom}
            </button>
          ))}
        </nav>
        {courante.visible ? <OngletLecture r={rapport} adresses={adresses} depart={depart} /> : (
          <div className="ed-etp-vide">
            <p><strong>{courante.numero} · {courante.nom}</strong></p>
            <p className="ed-compo-sous">Pas encore séparée.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function OngletLecture({ r, adresses, depart }: { r: RapportLecture; adresses: ReadonlyMap<string, Adresse>; depart?: DepartEtapes }) {
  const [partie, setPartie] = useState<Partie>(depart?.partie ?? "entonnoir");
  const pilote = useLireLeProjet();
  const parties = r.parFiches ? PARTIES_FICHES : PARTIES;
  if (!parties.includes(partie)) setPartie("entonnoir");
  return (
    <>
      <div className="ed-etp-barre">
        <span className="ed-seg" role="group" aria-label="Parties de la Lecture">
          {parties.map((p) => <button key={p} type="button" aria-pressed={p === partie} onClick={() => setPartie(p)}>{MOT_PARTIE[p]}</button>)}
        </span>
        <span className="ed-compo-sous">{pluriel(r.photos, "photo")} · réglages {r.versionReglages}</span>
      </div>
      {partie === "entonnoir" ? <Entonnoir pilote={pilote} /> : partie === "projet" ? <Projet adresses={adresses} /> : partie === "outils" ? <Outils r={r} /> : partie === "photos" ? <Photos r={r} adresses={adresses} depart={depart?.photo} /> : partie === "lot" ? <Lot r={r} />
        : partie === "tri" ? <VersLeTri r={r} /> : partie === "manques" ? <Manques r={r} /> : <Seuils r={r} />}
    </>
  );
}

function Outils({ r }: { r: RapportLecture }) {
  return (
    <table className="ed-etp-table">
      <thead><tr><th scope="col">Outil</th><th scope="col">État</th><th scope="col">Photos</th><th scope="col">Ce qu&apos;il a rendu</th></tr></thead>
      <tbody>
        {r.outils.map((o) => (
          <tr key={o.outil} className={o.fait ? undefined : "ed-etp-ligne--non"}>
            <th scope="row">{o.nom}</th>
            <td>{o.fait ? "Fait" : "Pas fait"}</td>
            <td>{o.photos === null ? "" : `${o.photos} / ${o.sur}`}</td>
            <td>{o.detail}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Photos({ r, adresses, depart }: { r: RapportLecture; adresses: ReadonlyMap<string, Adresse>; depart?: string }) {
  const [filtre, setFiltre] = useState<FiltreLecture>("toutes");
  const [choisie, setChoisie] = useState<string | null>(depart ?? null);
  const liste = useMemo(() => filtrerTraitements(r.traitements, filtre), [r.traitements, filtre]);
  const t = r.traitements.find((x) => x.id === choisie) ?? null;
  return (
    <div className="ed-etp-deux">
      <div className="ed-etp-gauche">
        <div className="ed-etp-filtres">
          {(r.parFiches ? FILTRES_FICHES : FILTRES_AVANT).map((f) => {
            const n = filtrerTraitements(r.traitements, f).length;
            return <button key={f} type="button" className="ed-etp-filtre" aria-pressed={f === filtre} disabled={!n && f !== "toutes"} onClick={() => setFiltre(f)}>{MOT_FILTRE[f]} · {n}</button>;
          })}
        </div>
        <ul className="ed-ana-grille">
          {liste.map((x) => {
            const src = vignetteDe(adresses.get(x.id));
            return (
              <li key={x.id}>
                <button type="button" className={cls("ed-ana-vig", x.id === choisie && "ed-ana-vig--choisie", !r.parFiches && !!x.versTri?.ecart && "ed-ana-vig--ecartee", !r.parFiches && !x.versTri?.ecart && x.ia.retenue !== null && "ed-ana-vig--reserve")}
                  title={x.nom} aria-label={x.nom} aria-pressed={x.id === choisie} onClick={() => setChoisie(x.id)}>
                  {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {t ? <Fiche t={t} src={vignetteDe(adresses.get(t.id))} /> : <aside className="ed-ana-fiche ed-ana-fiche--vide"><p className="ed-compo-sous">Choisissez une photo</p></aside>}
    </div>
  );
}

const ORDRE_OUTILS: readonly Outil[] = ["base", "cartes", "mesure", "ia_fiche", "ia_planche", "ia_regard", "ia_complement", "atelier"];

function Fiche({ t, src }: { t: TraitementPhoto; src: string | null }) {
  const { etat } = useEd();
  const l = etat.lectureIA?.source ?? null;
  const f = useMemo(() => fichesDe(l, etat.catalogue), [l, etat.catalogue]).get(t.id);
  const gs = useMemo(() => groupesDe(l, etat.catalogue), [l, etat.catalogue]).filter((x) => x.photos.includes(t.id));
  const g = gs.find(estReprise), sc = gs.find((x) => !estReprise(x));
  const parOutil = (o: Outil): InfoPhoto[] => t.infos.filter((i) => i.outil === o);
  return (
    <aside className="ed-ana-fiche">
      <div className="ed-ana-fiche-tete"><strong>{t.nom}</strong></div>
      {src ? (f ? <ApercuSujet src={src} f={f} /> : <img className="ed-etp-apercu" src={src} alt="" />) : null}
      {f ? <FicheCourte id={t.id} f={f} moment={t.moment} reprise={g ? { type: g.type, n: g.photos.length, meilleure: g.meilleure === t.id } : null} scene={sc ? sc.photos.length : null} /> : null}
      <details className="ed-etp-detail" open={!f}><summary>Détail technique</summary>
      <section className="ed-etp-bloc">
        <h4>Traitement</h4>
        <dl className="ed-etp-dl">
          <dt>Mesure locale</dt><dd>{t.mesuree ? "faite" : "non mesurée"}</dd>
          <dt>Étiquettes</dt><dd>{t.tags.length ? t.tags.map((g) => `${MOT_TAG[g].mot} (${MOT_TAG[g].regle})`).join(", ") : "aucune"}</dd>
          <dt>Pile</dt><dd>{t.pile ? `${t.pile.place === "tete" ? "tête" : "dessous"} · ${t.pile.raison} · ${t.pile.taille} photos · ${t.pile.source === "ia" ? "vue par l'IA" : "mesurée"}` : "aucune"}</dd>
          {f ? null : <><dt>Avant l&apos;IA</dt><dd>{t.ia.retenue ? `retenue : ${MOT_RAISON_A[t.ia.retenue]}` : "envoyable"}</dd></>}
          <dt>Lecture par IA</dt><dd>{t.ia.lue ? (t.ia.regard ? "lue, avec regard fin" : "lue") : "pas lue"}</dd>
          <dt>Moment</dt><dd>{t.moment ?? "sans date"}</dd>
          <dt>Séjour</dt><dd>{t.sejour ?? "inconnu"}</dd>
        </dl>
      </section>
      {ORDRE_OUTILS.map((o) => {
        const infos = parOutil(o);
        return infos.length ? (
          <section key={o} className="ed-etp-bloc">
            <h4>{NOM_OUTIL[o]}</h4>
            <dl className="ed-etp-dl">
              {infos.map((i) => (
                <FragmentInfo key={i.cle} libelle={i.libelle} valeur={i.valeur} absent={ABSENT[o]} />
              ))}
            </dl>
          </section>
        ) : null;
      })}
      <section className="ed-etp-bloc">
        <h4>Ce que le Tri reçoit</h4>
        {t.versTri ? (
          <dl className="ed-etp-dl">
            {t.versTri.ecart ? <FragmentInfo libelle="Écart déjà posé" valeur={`${t.versTri.ecart.raison} (${t.versTri.ecart.regle})`} absent="" fort /> : null}
            {Object.entries(t.versTri).filter(([k]) => k !== "ecart" && k !== "id" && k !== "nom").map(([k, v]) => <FragmentInfo key={k} libelle={k} valeur={dire(v)} absent="absent" />)}
          </dl>
        ) : <p className="ed-compo-sous">Rien : le pont ne la transmet pas.</p>}
      </section>
      </details>
    </aside>
  );
}

function FragmentInfo({ libelle, valeur, absent, fort }: { libelle: string; valeur: string | null; absent: string; fort?: boolean }) {
  return (
    <>
      <dt>{libelle}</dt>
      <dd className={cls(valeur === null && "ed-etp-absent", fort && "ed-etp-fort")}>{valeur ?? absent}</dd>
    </>
  );
}

/** Dit une valeur du pont telle qu'elle est : un tableau par son compte, un objet par ses champs, rien n'est interprété. */
function dire(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "boolean") return v ? "oui" : "non";
  if (typeof v === "number") return v.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
  if (typeof v === "string") return v.length > 80 ? `${v.slice(0, 16)}… (${v.length} signes)` : v || null;
  if (Array.isArray(v)) return v.length && v.every((x) => typeof x === "string") && v.length <= 6 ? v.join(" ") : `${v.length} élément(s)`;
  const champs = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== null && x !== undefined && typeof x !== "object");
  return champs.length ? champs.map(([k, x]) => `${k} : ${typeof x === "number" ? x.toLocaleString("fr-FR", { maximumFractionDigits: 3 }) : String(x)}`).join(" · ") : "présent";
}

function Lot({ r }: { r: RapportLecture }) {
  const l = r.lot;
  return (
    <div className="ed-etp-colonne">
      <dl className="ed-etp-dl ed-etp-dl--large">
        <dt>Floues</dt><dd>{l.floues}</dd>
        <dt>Piles de rafale</dt><dd>{l.piles.rafale}</dd>
        <dt>Piles de doublons</dt><dd>{l.piles.doublon}</dd>
        <dt>Piles vues par l&apos;IA</dt><dd>{l.piles.parIA}</dd>
        <dt>Photos sous une pile</dt><dd>{l.piles.sous}</dd>
        <dt>Groupes de similaires</dt><dd className={l.similaires === null ? "ed-etp-absent" : undefined}>{l.similaires ?? "non calculé"}</dd>
        <dt>Moments</dt><dd>{l.moments}</dd>
        <dt>Séjours</dt><dd>{l.sejours}</dd>
        <dt>Palette du magazine</dt>
        <dd className={l.palette ? undefined : "ed-etp-absent"}>
          {l.palette ? <span className="ed-etp-palette">{l.palette.map((c) => <span key={c} style={{ background: c }} title={c} />)}</span> : "non mesurée"}
        </dd>
      </dl>
      <h4>Lecture par IA</h4>
      {l.ia ? (
        <dl className="ed-etp-dl ed-etp-dl--large">
          <dt>Version de la lecture</dt><dd>{l.ia.version}</dd>
          <dt>Modèles</dt><dd className={l.ia.modeles.length ? undefined : "ed-etp-absent"}>{l.ia.modeles.join(", ") || "inconnus"}</dd>
          <dt>Coût</dt><dd className={l.ia.dollars === null ? "ed-etp-absent" : undefined}>{l.ia.dollars === null ? "inconnu" : `${l.ia.dollars.toLocaleString("fr-FR", { maximumFractionDigits: 4 })} $`}</dd>
          <dt>Faite le</dt><dd className={l.ia.quand ? undefined : "ed-etp-absent"}>{l.ia.quand ?? "inconnu"}</dd>
          <dt>Chapitres proposés</dt><dd className={l.ia.chapitres === null ? "ed-etp-absent" : undefined}>{l.ia.chapitres ?? "pas demandé"}</dd>
          <dt>Lieux de chapitre</dt><dd className={l.ia.lieux === null ? "ed-etp-absent" : undefined}>{l.ia.lieux ?? "pas demandé"}</dd>
          <dt>Noms lus sur les photos</dt><dd className={l.ia.nomsLus === null ? "ed-etp-absent" : undefined}>{l.ia.nomsLus ?? "pas demandé"}</dd>
        </dl>
      ) : <p className="ed-compo-sous">Aucune lecture par IA sur ce poste.</p>}
    </div>
  );
}

function VersLeTri({ r }: { r: RapportLecture }) {
  return (
    <div className="ed-etp-colonne">
      <p>{pluriel(r.versTri.photos, "photo")} transmise{r.versTri.photos > 1 ? "s" : ""} au Tri, chacune avec sa fiche (onglet Photos).</p>
      <p className="ed-compo-sous">L&apos;intérêt sur 10, « pleine page » et « couverture » ne sont pas des faits de la Lecture : ce sont des avis de l&apos;IA, donnés en un coup d&apos;œil par le même appel que la fiche. La composition s&apos;en sert en attendant le Tri, qui les remplacera. On les voit photo par photo dans « Détail technique ».</p>
      <h4>Écarts déjà posés avant le Tri</h4>
      {r.versTri.ecarts.length ? (
        <table className="ed-etp-table">
          <thead><tr><th scope="col">Règle</th><th scope="col">Raison</th><th scope="col">Photos</th></tr></thead>
          <tbody>{r.versTri.ecarts.map((e) => <tr key={e.regle}><th scope="row">{e.regle}</th><td>{e.raison}</td><td>{e.photos}</td></tr>)}</tbody>
        </table>
      ) : <p className="ed-compo-sous">Aucun.</p>}
    </div>
  );
}

function Manques({ r }: { r: RapportLecture }) {
  return r.manques.length ? (
    <table className="ed-etp-table">
      <thead><tr><th scope="col">Ce qui manque</th><th scope="col">Photos</th><th scope="col">Outil</th></tr></thead>
      <tbody>{r.manques.map((m) => <tr key={m.libelle}><th scope="row">{m.libelle}</th><td>{m.photos} / {m.sur}</td><td>{NOM_OUTIL[m.outil]}</td></tr>)}</tbody>
    </table>
  ) : <p className="ed-compo-sous">Rien ne manque.</p>;
}

function Seuils({ r }: { r: RapportLecture }) {
  return (
    <table className="ed-etp-table">
      <thead><tr><th scope="col">Seuil</th><th scope="col">Valeur</th><th scope="col">Règle</th><th scope="col">Depuis</th><th scope="col">Raison</th></tr></thead>
      <tbody>{r.reglages.map((x) => <tr key={x.nom}><th scope="row">{x.nom}</th><td>{x.valeur.toLocaleString("fr-FR")}</td><td>{x.regle}</td><td>{x.depuis}</td><td>{x.raison}</td></tr>)}</tbody>
    </table>
  );
}
