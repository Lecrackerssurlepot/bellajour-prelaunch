"use client";

import { useMemo, useState } from "react";
import { actionsPlanche, apercu, type Cible, type Geste } from "@/lib/mise-en-page/editeur";
import { ID_COUVERTURE } from "@/lib/mise-en-page/couverture";
import { ficheBibliotheque } from "@/lib/mise-en-page/bibliotheque";
import type { NiveauGraphique } from "@/lib/mise-en-page/etiquettes";
import { baseDeId } from "@/lib/mise-en-page/reglagesGabarit";
import { dispositionDe, estDerniere, templateParId, type Disposition, type Planche } from "@/lib/mise-en-page/magazine";
import { cls, pluriel, useEd } from "./contexte";
import { Ico } from "./icones";
import { DessinGab } from "./Gabarits";
import { ReglagesGabaritPanneau } from "./ReglagesGabarit";
import {
  FORMES, TONS, codeCourt, convientAuxPhotos, famillesPour, filtresChanges, filtresDeDepart, groupesBibliotheque, motFamille, motForme, motOrientation, motRolePhoto, motTon, nomCourtBib,
  type FiltresEcran, type GroupeBib,
} from "./modeleBibliotheque";

/**
 * Le panneau « Gabarits » (01/12/2026, fiche C23 §7) : la bibliothèque des épingles (496 gabarits) pour la page ou la double sélectionnée,
 * en vignettes filaires (nos dessins), filtrée par défaut sur ce qui va aux photos posées ; un clic pose le gabarit avec les photos
 * actuelles (annulable) ; dessous, la fiche courte et les réglages du gabarit posé (`ReglagesGabarit.tsx`). Il ENRICHIT le tiroir des
 * gabarits (R, V, pastilles), qui reste tel quel. Écran seulement : tout passe par les gestes `choisirGabarit` et `reglerGabarit`.
 */

export const CLE_GABARITS = "bj-mep-gabarits";
const PAS = 48;
const NIVEAUX: readonly NiveauGraphique[] = [1, 2, 3];

const NOM_COTE = { gauche: "Page gauche", droite: "Page droite", double: "Double page" } as const;

/** Un type de la liste : sa vignette (le gabarit de la tête ou, s'il est posé, celui qui est posé) et ses variantes. */
function Vignette({ g, pose, double, apercuSur, onChoisir, nbRapports }: {
  g: GroupeBib; pose: boolean; double: boolean; nbRapports: number;
  apercuSur: (id: string | null) => void; onChoisir: (id: string) => void;
}) {
  const t = templateParId(g.tete.id);
  void nbRapports;
  if (!t) return null;
  const n = g.membres.length;
  return (
    <button type="button" className={cls("ed-gb-v", pose && "ed-gb-v--pose", n > 1 && "ed-gab--pile")} aria-pressed={pose} title={`${nomCourtBib(g.tete)} · ${codeCourt(g.tete.id)}${n > 1 ? ` · ${pluriel(n - 1, "variante")}` : ""}`}
      onMouseEnter={pose ? undefined : () => apercuSur(g.tete.id)} onFocus={pose ? undefined : () => apercuSur(g.tete.id)} onBlur={() => apercuSur(null)}
      onClick={() => onChoisir(g.tete.id)}>
      <DessinGab t={t} l={double ? 104 : 52} />
      <span className="ed-gb-niv" aria-label={`Niveau ${g.tete.niveau}`}>{"•".repeat(g.tete.niveau)}</span>
      {n > 1 ? <b className="ed-gab-n" aria-hidden="true">{n}</b> : null}
    </button>
  );
}

function Fiche({ id, rapports, onChoisir, apercuSur }: { id: string; rapports: readonly number[]; onChoisir: (id: string) => void; apercuSur: (id: string | null) => void }) {
  const f = useMemo(() => ficheBibliotheque(id), [id]);
  if (!f) return null;
  return (
    <section className="ed-gb-fiche" aria-label="Fiche du gabarit">
      <div className="ed-gb-fiche-t">
        <b>{nomCourtBib(f)}</b>
        <code title={f.id}>{codeCourt(f.id)}</code>
        <span className={`ed-gb-n${f.niveau}`} title="Niveau graphique">Niveau {f.niveau}</span>
      </div>
      <ul className="ed-gb-tags" aria-label="Étiquettes">
        <li>{motFamille(f.famille)}</li>
        {f.ton.map((t) => <li key={t}>{motTon(t)}</li>)}
        {f.forme.map((x) => <li key={x}>{motForme(x)}</li>)}
        {f.reconnaissable ? <li>Reconnaissable</li> : null}
        {f.texteSurPhoto ? <li>Texte sur photo</li> : null}
        {f.vertical ? <li>Titre vertical</li> : null}
        {f.reproductible === "partiel" ? <li>Repris en partie</li> : null}
      </ul>
      <div className="ed-gb-besoins">
        <small>Photos</small>
        <ol>
          {f.photos.map((p, i) => (
            <li key={i}>{motOrientation(p.orientation)}{p.role ? ` · ${motRolePhoto(p.role).toLowerCase()}` : ""}{p.rapport ? <span> · {p.rapport[0].toLocaleString("fr-FR")} à {p.rapport[1].toLocaleString("fr-FR")}</span> : null}</li>
          ))}
        </ol>
      </div>
      {f.effetsRetires.length ? (
        <div className="ed-gb-retires">
          <small>Non repris</small>
          <ul>{f.effetsRetires.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      ) : null}
      {f.variantes.length > 1 ? (
        <div className="ed-gb-vars">
          <small>Variantes · {f.variantes.length}</small>
          <div>
            {f.variantes.map((v) => {
              const t = templateParId(v);
              if (!t) return null;
              const pose = baseDeId(id).replace(/\+f$/, "") === v;
              const ok = convientAuxPhotos(v, rapports);
              return (
                <button key={v} type="button" className={cls("ed-gb-v", "ed-gb-v--petit", pose && "ed-gb-v--pose", !ok && "ed-gb-v--non")} aria-pressed={pose}
                  title={ok ? `Variante ${codeCourt(v)}` : `Variante ${codeCourt(v)} · photos à contre-sens`}
                  onMouseEnter={pose ? undefined : () => apercuSur(v)} onBlur={() => apercuSur(null)} onClick={() => onChoisir(v)}>
                  <DessinGab t={t} l={t.portee === "double" ? 60 : 30} />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Corps({ pl, cible, d, rapports }: { pl: Planche; cible: Cible; d: Disposition | null; rapports: readonly number[] }) {
  const { etat, envoyer, majUi, lectureSeule } = useEd();
  const n = rapports.length;
  const depart = useMemo(() => filtresDeDepart(n), [n]);
  const [f, setF] = useState<FiltresEcran>(depart);
  const [montres, setMontres] = useState(PAS);
  const portee = cible === "double" ? "double" : "page";
  const groupes = useMemo(() => groupesBibliotheque(f, portee, rapports), [f, portee, rapports]);
  const pose = d ? baseDeId(d.templateId).replace(/\+f$/, "") : null;
  const posable = !!d && n > 0 && !lectureSeule;
  const modifie = filtresChanges(f, depart);
  const change = (p: Partial<FiltresEcran>) => { setF({ ...f, ...p }); setMontres(PAS); };

  const geste = (id: string): Geste => ({ type: "choisirGabarit", plancheId: pl.id, cible, templateId: id });
  const apercuSur = (id: string | null) => {
    if (!id || !posable) { majUi({ apercuGab: null }); return; }
    const x = apercu(etat, geste(id));
    majUi({ apercuGab: x.magazine !== etat.magazine ? x.magazine : null });
  };
  const choisir = (id: string) => { if (!posable) return; majUi({ apercuGab: null }); envoyer(geste(id)); };

  /* la vignette du type posé montre le gabarit posé ; il reste sous les yeux en tête de liste même hors des filtres */
  const idxPose = groupes.findIndex((g) => g.membres.some((m) => m.id === pose));
  const vus = groupes.slice(0, montres);
  const ficheId = pose && ficheBibliotheque(pose) ? pose : null;

  return (
    <div className="ed-gb-corps">
      <div className="ed-gb-liste" onMouseLeave={() => majUi({ apercuGab: null })}>
        <div className="ed-gb-filtres" role="group" aria-label="Filtres">
          <select aria-label="Famille" value={f.famille ?? ""} onChange={(e) => change({ famille: (e.target.value || null) as FiltresEcran["famille"] })}>
            <option value="">Famille</option>
            {famillesPour(portee).map((x) => <option key={x.f} value={x.f}>{x.mot}</option>)}
          </select>
          <select aria-label="Nombre de photos" value={f.nb ?? ""} onChange={(e) => change({ nb: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Photos</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((k) => <option key={k} value={k}>{pluriel(k, "photo")}</option>)}
          </select>
          <select aria-label="Ton" value={f.ton ?? ""} onChange={(e) => change({ ton: e.target.value || null })}>
            <option value="">Ton</option>
            {TONS.map((x) => <option key={x.t} value={x.t}>{x.mot}</option>)}
          </select>
          <select aria-label="Forme" value={f.forme ?? ""} onChange={(e) => change({ forme: e.target.value || null })}>
            <option value="">Forme</option>
            {FORMES.map((x) => <option key={x.f} value={x.f}>{x.mot}</option>)}
          </select>
          <span className="ed-seg" role="group" aria-label="Niveau graphique">
            {NIVEAUX.map((k) => (
              <button key={k} type="button" aria-pressed={f.niveaux.includes(k)} title={`Niveau ${k}`}
                onClick={() => change({ niveaux: f.niveaux.includes(k) ? f.niveaux.filter((x) => x !== k) : [...f.niveaux, k] })}>{k}</button>
            ))}
          </span>
          <button type="button" className="ed-bt" aria-pressed={f.surPhoto} onClick={() => change({ surPhoto: !f.surPhoto })}>Texte sur photo</button>
          <button type="button" className="ed-bt" aria-pressed={f.convient} title="Orientations et proportions de mes photos" onClick={() => change({ convient: !f.convient })}>Convient à mes photos</button>
          {modifie ? <button type="button" className="ed-bt" onClick={() => { setF(depart); setMontres(PAS); }}>Tout effacer</button> : null}
        </div>
        <div className="ed-gb-compte">{groupes.length ? `${pluriel(groupes.length, "type")} · ${pluriel(groupes.reduce((a, g) => a + g.membres.length, 0), "gabarit")}` : "Aucun gabarit"}{idxPose >= montres ? " · le posé est plus bas" : ""}</div>
        <div className={cls("ed-gb-grille", portee === "double" && "ed-gb-grille--double")} role="list">
          {vus.map((g) => <Vignette key={g.type} g={g} pose={idxPose >= 0 && groupes[idxPose] === g} double={portee === "double"} nbRapports={n} apercuSur={apercuSur} onChoisir={choisir} />)}
        </div>
        {groupes.length > montres ? <button type="button" className="ed-bt ed-gb-plus" onClick={() => setMontres(montres + PAS)}>Plus<b>{(groupes.length - montres).toLocaleString("fr-FR")}</b></button> : null}
      </div>
      <div className="ed-gb-fichecol">
        {ficheId ? <Fiche id={ficheId} rapports={rapports} onChoisir={choisir} apercuSur={apercuSur} /> : d ? (
          <section className="ed-gb-fiche"><div className="ed-gb-fiche-t"><b>{templateParId(d.templateId)?.nom ?? "Gabarit"}</b></div><small className="ed-gb-hors">Hors bibliothèque</small></section>
        ) : null}
      </div>
      <div className="ed-gb-regcol">
        {d ? <ReglagesGabaritPanneau pl={pl} cible={cible} d={d} /> : null}
      </div>
    </div>
  );
}

export function GabaritsBibliotheque() {
  const { etat, ui, majUi, lectureSeule } = useEd();
  const [coteChoisi, setCote] = useState<Cible | null>(null);
  const m = etat.magazine;
  const ip = m.planches.findIndex((p) => p.id === etat.plancheCourante);
  const pl = ip >= 0 && etat.plancheCourante !== ID_COUVERTURE ? m.planches[ip] : null;
  const act = pl ? actionsPlanche(etat, pl.id) : null;
  if (!pl || !act) return null;

  const cibles: Cible[] = pl.mode === "double" ? ["double"] : act.seule ? [act.seule] : ["gauche", "droite"];
  /* le côté choisi à la main ; sinon le premier qui porte des photos */
  const cible: Cible = coteChoisi && cibles.includes(coteChoisi) ? coteChoisi : cibles.find((c) => dispositionDe(pl, c)?.photos.some((a) => a.photoId)) ?? cibles[0];
  const d = dispositionDe(pl, cible);
  const ids = d ? d.photos.flatMap((a) => (a.photoId ? [a.photoId] : [])) : [];
  const rapports = ids.map((id) => { const p = etat.catalogue.get(id); return p && p.h > 0 && p.l > 0 ? p.l / p.h : 1; });
  const ouvert = ui.gabarits;
  const titre = ip === 0 ? "Page 1" : estDerniere(m, ip) ? "Dernière page" : `Double ${ip}`;
  const basculer = () => {
    const gabarits = !ouvert;
    /* un seul volet à la fois : deux ouverts écrasent la planche */
    majUi(gabarits ? { gabarits, pourquoi: false } : { gabarits });
    try { window.localStorage.setItem(CLE_GABARITS, gabarits ? "1" : "0"); if (gabarits) window.localStorage.setItem("bj-mep-pourquoi", "0"); } catch { /* stockage refusé */ }
  };

  return (
    <section className={cls("ed-pq", "ed-gbp", ouvert && "ed-pq--ouvert")} aria-label="Gabarits" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="ed-pq-tete" aria-expanded={ouvert} onClick={basculer} title="La bibliothèque de gabarits et leurs réglages">
        <span className={cls("ed-pq-chev", ouvert && "ed-pq-chev--ouvert")}>{Ico.bas}</span>
        <b>Gabarits</b>
        <span className="ed-pq-sous">{titre} · {NOM_COTE[cible]}{ids.length ? ` · ${pluriel(ids.length, "photo")}` : " · vide"}</span>
      </button>
      {ouvert ? (
        <div className="ed-gbp-corps">
          {cibles.length > 1 ? (
            <span className="ed-seg ed-gbp-cote" role="group" aria-label="Côté">
              {cibles.map((c) => {
                const nb = dispositionDe(pl, c)?.photos.filter((a) => a.photoId).length ?? 0;
                return <button key={c} type="button" aria-pressed={c === cible} onClick={() => setCote(c)}>{NOM_COTE[c]} · {nb}</button>;
              })}
            </span>
          ) : null}
          {!ids.length ? <p className="ed-pq-vide">{lectureSeule ? "Lecture seule" : "Rien posé ici"}</p> : <Corps key={`${pl.id}|${cible}|${ids.length}`} pl={pl} cible={cible} d={d} rapports={rapports} />}
        </div>
      ) : null}
    </section>
  );
}
