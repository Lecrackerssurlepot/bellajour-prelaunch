"use client";

import { useEffect, useMemo, useState } from "react";
import { idsPlanche } from "@/lib/mise-en-page/editeur";
import { idsCouverture, ID_COUVERTURE } from "@/lib/mise-en-page/couverture";
import { estDerniere } from "@/lib/mise-en-page/magazine";
import { lireTrace, type TraceAnalyse } from "@/lib/mise-en-page/compositeur/trace";
import { ficheBibliotheque } from "@/lib/mise-en-page/bibliotheque";
import { templateParId } from "@/lib/mise-en-page/magazine";
import { cls, useEd } from "./contexte";
import { codeCourt, nomCourtBib } from "./modeleBibliotheque";
import { Ico } from "./icones";
import { vignetteDe } from "./images";
import { pourquoiDeLaDouble, type CartePhoto, type Laissee, type Ligne, type RegleVue } from "./modelePourquoi";

/**
 * Le volet « Pourquoi » (01/12) : sous la planche, repliable, en lecture seule. Pour la double sélectionnée : son rôle, pourquoi ces
 * photos sont ensemble, pourquoi ce gabarit, les fautes du contrôle ; pour chaque photo ce que la machine en a pensé ; en bas, les photos
 * du même moment posées ailleurs ou laissées. Tout vient de la TRACE de la dernière composition (`/api/admin/atelier/mise-en-page/traces`),
 * lue à l'ouverture du volet seulement. Sans trace, ou d'une autre version : il le dit en quelques mots et ne casse rien.
 * Les codes de règle restent en petit, ils ne mènent nulle part pour l'instant.
 */

export const CLE_POURQUOI = "bj-mep-pourquoi";
const ROUTE = "/api/admin/atelier/mise-en-page/traces";

type Lecture =
  | { etat: "attente" }
  | { etat: "aucune" }
  | { etat: "erreur" }
  | { etat: "illisible" }
  | { etat: "ok"; trace: TraceAnalyse };

/** Les libellés du registre, posés par le serveur sur la racine de l'écran ; lus une fois. */
let libellesLus: Record<string, string> | null = null;
const libelleDuRegistre = (code: string): string | null => {
  if (!libellesLus) {
    try { libellesLus = JSON.parse(document.querySelector<HTMLElement>(".mep-editeur")?.dataset.libellesRegles ?? "{}") as Record<string, string>; } catch { libellesLus = {}; }
  }
  return libellesLus[code] ?? null;
};
/** Le nom d'un gabarit pour les yeux : « Demi-page · 2 photos · 198d7e » (bibliothèque), son nom sinon. */
const nomGabarit = (id: string): string | null => { const f = ficheBibliotheque(id); return f ? `${nomCourtBib(f)} · ${codeCourt(f.id)}` : templateParId(id)?.nom ?? null; };

const versionReglesEcran = (): string => (typeof document !== "undefined" ? document.querySelector<HTMLElement>(".mep-editeur")?.dataset.versionRegles ?? "" : "");

function useTrace(cle: string | undefined, ouvert: boolean): Lecture {
  const [lu, setLu] = useState<{ cle: string; lecture: Lecture } | null>(null);
  useEffect(() => {
    if (!ouvert || !cle) return;
    const c = new AbortController();
    void (async () => {
      let lecture: Lecture;
      try {
        const r = await fetch(`${ROUTE}?cle=${encodeURIComponent(cle)}`, { credentials: "same-origin", signal: c.signal });
        if (!r.ok) lecture = { etat: "erreur" };
        else {
          const j = (await r.json().catch(() => null)) as { trace?: unknown; traces?: unknown[] } | null;
          if (!j) lecture = { etat: "erreur" };
          else if (!j.trace) lecture = (j.traces?.length ?? 0) > 0 ? { etat: "illisible" } : { etat: "aucune" };
          else { const t = lireTrace(j.trace); lecture = t.ok ? { etat: "ok", trace: t.trace } : { etat: "illisible" }; }
        }
      } catch { if (c.signal.aborted) return; lecture = { etat: "erreur" }; }
      setLu({ cle, lecture });
    })();
    return () => c.abort();
  }, [cle, ouvert]);
  return lu && lu.cle === cle ? lu.lecture : { etat: "attente" };
}

const MOTS_ETAT: Record<string, string> = { attente: "Lecture", aucune: "Pas de trace", erreur: "Trace illisible", illisible: "Trace illisible" };

function Regles({ liste }: { liste: RegleVue[] }) {
  if (!liste.length) return null;
  return (
    <span className="ed-pq-regles">
      {liste.map((r) => (
        <span key={r.code} className="ed-pq-regle" title={r.texte ? `${r.code} · ${r.texte}` : r.code}>{r.texte ? <>{r.texte} </> : null}<code>{r.code}</code></span>
      ))}
    </span>
  );
}

function Lignes({ liste }: { liste: Ligne[] }) {
  return <ul className="ed-pq-lignes">{liste.map((l, i) => <li key={i}><b>{l.mot}</b>{l.detail ? <span>{l.detail}</span> : null}</li>)}</ul>;
}

function Carte({ c }: { c: CartePhoto }) {
  const { adresses, majUi } = useEd();
  const src = vignetteDe(adresses.get(c.id));
  return (
    <article className={cls("ed-pq-carte", !c.dansLaTrace && "ed-pq-carte--hors")}>
      <button type="button" className="ed-pq-vign" onClick={() => majUi({ loupe: c.id })} aria-label={`Voir ${c.nom}`}>
        <img src={src ?? undefined} alt="" loading="lazy" draggable={false} />
      </button>
      <div className="ed-pq-nom" title={c.nom}>{c.nom}</div>
      {c.mot ? (
        <div className="ed-pq-note">
          <span className={cls("ed-pq-mot", `ed-pq-mot--${c.mot.cran}`)}>{c.mot.texte}</span>
          {c.porte.length ? <span className="ed-pq-porte">{c.porte.join(", ")}</span> : null}
        </div>
      ) : <div className="ed-pq-note"><span className="ed-pq-mot ed-pq-mot--hors">Hors trace</span></div>}
      {c.notes.length ? (
        <ul className="ed-pq-notes" aria-label="Notes">
          {c.notes.map((n) => <li key={n.nom} className={`ed-pq-n--${n.cran}`} title={`${n.nom} : ${n.cran}`}><span>{n.nom}</span><i aria-hidden="true" /></li>)}
        </ul>
      ) : null}
      {c.sujet || c.motif || c.ville || c.lu.length ? (
        <div className="ed-pq-lu">
          <small>Lu par l&apos;IA</small>
          {c.sujet ? <div className="ed-pq-sujet">{c.sujet}</div> : null}
          {c.motif ? <div>Motif : {c.motif}</div> : null}
          {c.ville ? <div>Ville : {c.ville}</div> : null}
          {c.lu.length ? c.lu.join(" · ") : null}
        </div>
      ) : null}
      {c.place || c.raison ? <div className="ed-pq-place">{c.raison ?? ""}{c.place ? <small>{c.place}</small> : null}</div> : null}
      {c.serie ? <div className="ed-pq-serie">{c.serie}</div> : null}
      <Regles liste={c.regles} />
    </article>
  );
}

function VoisineLaissee({ l }: { l: Laissee }) {
  const { adresses, envoyer, etat } = useEd();
  const src = vignetteDe(adresses.get(l.id));
  const cible = l.vers !== null ? etat.magazine.planches[l.vers]?.id : undefined;
  return (
    <li className="ed-pq-lai">
      <img src={src ?? undefined} alt="" loading="lazy" draggable={false} />
      <span className="ed-pq-lai-t">
        {cible ? <button type="button" className="ed-pq-lien" onClick={() => envoyer({ type: "naviguer", plancheId: cible })}>{l.etat}</button> : <b>{l.etat}</b>}
        <span>{l.raison}</span>
        <small>{l.nom} · {l.ecart}</small>
        <Regles liste={l.regles} />
      </span>
    </li>
  );
}

export function Pourquoi() {
  const { etat, ui, majUi, cleProjet, adresses } = useEd();
  const ouvert = ui.pourquoi;
  const lecture = useTrace(cleProjet, ouvert);
  const m = etat.magazine;
  const surCouverture = etat.plancheCourante === ID_COUVERTURE;
  const ip = m.planches.findIndex((p) => p.id === etat.plancheCourante);
  const planche = ip >= 0 ? m.planches[ip] : null;
  const ids = useMemo(() => (surCouverture ? idsCouverture(m.couverture) : planche ? idsPlanche(planche) : []), [surCouverture, m.couverture, planche]);
  const titre = surCouverture ? "Couverture" : ip === 0 ? "Page 1" : estDerniere(m, ip) ? "Dernière page" : `Double ${ip}`;
  const noms = useMemo(() => new Map([...etat.catalogue].map(([id, p]) => [id, p.nom] as const)), [etat.catalogue]);
  void adresses;

  const vue = useMemo(() => (lecture.etat === "ok" && ids.length
    ? pourquoiDeLaDouble({ trace: lecture.trace, planche: surCouverture ? -1 : ip, ids, noms, libelle: libelleDuRegistre, nomGabarit })
    : null), [lecture, ids, ip, surCouverture, noms]);

  const trace = lecture.etat === "ok" ? lecture.trace : null;
  const ici = versionReglesEcran();
  const regleAutre = !!trace && !!ici && !!trace.versionRegles && trace.versionRegles !== ici;
  const quand = trace ? new Date(trace.quand).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;

  const basculer = () => {
    const pourquoi = !ouvert;
    majUi(pourquoi ? { pourquoi, gabarits: false } : { pourquoi });
    try { window.localStorage.setItem(CLE_POURQUOI, pourquoi ? "1" : "0"); if (pourquoi) window.localStorage.setItem("bj-mep-gabarits", "0"); } catch { /* stockage refusé */ }
  };
  const resume = ouvert && vue?.role ? vue.role.mot : null;

  return (
    <section className={cls("ed-pq", ouvert && "ed-pq--ouvert")} aria-label="Pourquoi" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="ed-pq-tete" aria-expanded={ouvert} onClick={basculer} title="Pourquoi ces photos, sur cette double">
        <span className={cls("ed-pq-chev", ouvert && "ed-pq-chev--ouvert")}>{Ico.bas}</span>
        <b>Pourquoi</b>
        <span className="ed-pq-sous">{titre}{resume ? ` · ${resume}` : ""}{ids.length ? ` · ${ids.length} ${ids.length > 1 ? "photos" : "photo"}` : ""}</span>
        {ouvert && regleAutre ? <span className="ed-pq-etat" title={`Trace : règles ${trace?.versionRegles} · écran : ${ici}`}>Règles changées</span> : null}
        {ouvert && vue && vue.fraicheur === "retouchee" ? <span className="ed-pq-etat">Retouchée depuis</span> : null}
        {ouvert && vue && vue.fraicheur === "autre-version" ? <span className="ed-pq-etat">Double modifiée</span> : null}
        {ouvert && quand ? <span className="ed-pq-quand">Trace du {quand}</span> : null}
      </button>
      {ouvert ? (
        <div className="ed-pq-corps">
          {lecture.etat !== "ok" ? <p className="ed-pq-vide">{MOTS_ETAT[lecture.etat]}</p> : !ids.length ? <p className="ed-pq-vide">Rien posé ici</p> : vue ? (
            <>
              {vue.fraicheur !== "autre-version" ? (
                <div className="ed-pq-double">
                  {vue.role ? <div className="ed-pq-role"><b>{vue.role.mot}</b><span>{vue.role.sens}</span></div> : null}
                  {vue.chapitre ? <div className="ed-pq-chap">{vue.chapitre}</div> : null}
                  {vue.phrase ? <div className="ed-pq-phrase"><p>{vue.phrase}</p><Regles liste={vue.phraseRegles} /></div> : null}
                  {vue.ensemble.length ? <section><h3>Ensemble</h3><Lignes liste={vue.ensemble} /></section> : null}
                  {vue.gabarit.ids.length || vue.gabarit.lignes.length || vue.gabarit.raison ? (
                    <section>
                      <h3>Gabarit</h3>
                      {vue.gabarit.ids.length ? <Lignes liste={vue.gabarit.ids} /> : null}
                      {vue.gabarit.lignes.length ? <Lignes liste={vue.gabarit.lignes} /> : null}
                      {vue.classes.length ? <Lignes liste={vue.classes} /> : null}
                      {vue.gabarit.raison ? (
                        <div className="ed-pq-rg">
                          {vue.gabarit.raison.retenu ? <p><b>Retenu</b> {vue.gabarit.raison.retenu}{vue.gabarit.raison.niveau ? ` · niveau ${vue.gabarit.raison.niveau}` : ""}{vue.gabarit.raison.raison ? ` · ${vue.gabarit.raison.raison}` : ""}</p> : vue.gabarit.raison.raison ? <p>{vue.gabarit.raison.raison}</p> : null}
                          {(vue.gabarit.raison.ecartesVus ?? []).map((x, i) => <p key={`${x.gabarit}${i}`}><b>Écarté</b> {x.gabarit}{x.regle ? ` · ${x.regle}` : ""}{x.pourquoi ? ` · ${x.pourquoi}` : ""}</p>)}
                        </div>
                      ) : null}
                      <Regles liste={vue.gabarit.regles} />
                    </section>
                  ) : null}
                  {vue.fautes.length ? (
                    <section>
                      <h3>Contrôle</h3>
                      <ul className="ed-pq-fautes">
                        {vue.fautes.map((f, i) => <li key={i} className={cls(f.dur ? "ed-pq-faute" : "ed-pq-signal")}><b>{f.texte}</b><span>{f.detail}</span><Regles liste={[f.regle]} /></li>)}
                      </ul>
                    </section>
                  ) : null}
                </div>
              ) : null}
              <div className="ed-pq-photos">{vue.photos.map((c) => <Carte key={c.id} c={c} />)}</div>
              {vue.laissees.length ? (
                <div className="ed-pq-laissees">
                  <h3>Même moment, pas ici</h3>
                  <ul>{vue.laissees.map((l) => <VoisineLaissee key={l.id} l={l} />)}</ul>
                  {vue.plusLaissees ? <small>+ {vue.plusLaissees} autres</small> : null}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
