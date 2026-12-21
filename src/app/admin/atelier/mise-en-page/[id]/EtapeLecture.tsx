"use client";

/* L'ÉTAPE 1 À L'ÉCRAN (16/12/2026, D40) : le bouton « Lire le projet », l'entonnoir avec le temps et le prix de chaque étage, la fiche courte
   d'une photo (cinq blocs), les reprises et la fiche du projet. Tout vient des modules purs de `etapes/` ; rien n'est décidé ici. */

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { estReprise } from "@/lib/mise-en-page/etapes/reprises";
import { cleDeRoute, triDe, type EtatEditeur, type TempsEtage } from "@/lib/mise-en-page/editeur";
import { fichesDe, groupesDe } from "@/lib/mise-en-page/etapes/assembler";
import { ficheProjet, lieuxVus } from "@/lib/mise-en-page/etapes/ficheProjet";
import type { FichePhoto } from "@/lib/mise-en-page/etapes/fichePhoto";
import { cls, pluriel, useEd, type Adresse } from "./contexte";
import { vignetteDe } from "./images";
import { garderLectureIA } from "./lectureIAClient";
import { ETAGES_LECTURE, lireLeProjet, type Avance, type EtageLecture } from "./lireLeProjet";

const ETAGE: Readonly<Record<EtageLecture, { nom: string; role: string; outil: string }>> = {
  depot: { nom: "Dépôt", role: "Date, dimensions, GPS, ville", outil: "Fichier" },
  mesures: { nom: "Mesures", role: "Empreinte, couleurs, lumière", outil: "Poste" },
  fiches: { nom: "Fiches", role: "Sujet, personnes, lieu, flou", outil: "IA" },
  reprises: { nom: "Reprises", role: "La même photo refaite", outil: "Images, puis IA" },
  controle: { nom: "Contrôle", role: "Chaque photo a sa fiche", outil: "Calcul" },
  projet: { nom: "Projet", role: "Jours, lieux, récit", outil: "Calcul, puis IA" },
};
const duree = (ms: number): string => (ms < 1000 ? "< 1 s" : `${(ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: ms < 10000 ? 1 : 0 })} s`);
const prix = (d: number): string => (d === 0 ? "0" : d < 0.01 ? "< 0,01 $" : `${d.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`);

export function useLireLeProjet() {
  const { etat, envoyer, adresses, cleProjet, lectureSeule, rafraichirAdresses } = useEd();
  const etatRef = useRef<EtatEditeur>(etat);
  useEffect(() => { etatRef.current = etat; });
  const [avance, setAvance] = useState<Avance | null>(null);
  const [fin, setFin] = useState<string | null>(null);
  const arret = useRef<AbortController | null>(null);
  const lancer = async (tout: boolean) => {
    if (arret.current || !cleProjet) return;
    const ctrl = new AbortController();
    arret.current = ctrl;
    setFin(null);
    try {
      const e = etatRef.current;
      const table = rafraichirAdresses ? await rafraichirAdresses(false) : adresses;
      const r = await lireLeProjet({
        catalogue: e.catalogue, mesures: e.lecture.mesures, ecartees: new Set(triDe(e.magazine).ecartees), adresses: table, cle: cleDeRoute(cleProjet),
        deja: tout ? new Map() : fichesDe(e.lectureIA?.source ?? null, e.catalogue), dejaGroupes: tout ? [] : groupesDe(e.lectureIA?.source ?? null, e.catalogue), envoyer, signal: ctrl.signal, avance: setAvance,
      });
      if (r.ok) {
        envoyer({ type: "poserLectureIA", lecture: r.lecture });
        void garderLectureIA(cleProjet, r.lecture);
        setFin(r.sansFiche.length ? `${pluriel(r.sansFiche.length, "photo")} sans fiche` : "Lecture complète");
      } else setFin(r.phrase);
    } catch { setFin("Lecture interrompue"); } finally { arret.current = null; setAvance(null); }
  };
  useEffect(() => () => arret.current?.abort(), []);
  return { avance, fin, enCours: !!avance, lancer, arreter: () => arret.current?.abort(), bloque: lectureSeule || !cleProjet };
}
type Pilote = ReturnType<typeof useLireLeProjet>;

/** L'entonnoir : un étage par ligne, ce qu'il a fait, son temps et son prix réels. */
export function Entonnoir({ pilote }: { pilote: Pilote }) {
  const { etat } = useEd();
  const l = etat.lectureIA?.source ?? null;
  const temps: readonly TempsEtage[] = pilote.avance?.temps ?? l?.fiches?.temps ?? [];
  const fiches = useMemo(() => fichesDe(l, etat.catalogue), [l, etat.catalogue]);
  /* une photo écartée par l'atelier ne part jamais : elle ne manque pas */
  const ecartees = new Set(triDe(etat.magazine).ecartees), aLire = [...etat.catalogue.keys()].filter((id) => !ecartees.has(id));
  const lues = aLire.filter((id) => fiches.has(id)).length, complete = lues >= aLire.length;
  const a = pilote.avance;
  const total = temps.reduce((s, t) => ({ ms: s.ms + t.ms, d: s.d + t.dollars }), { ms: 0, d: 0 });
  return (
    <div className="ed-etp-colonne">
      <div className="ed-etp-lancer">
        {a ? <button type="button" className="ed-bt" onClick={pilote.arreter}>Arrêter</button>
          : <button type="button" className="ed-bt ed-bt--plein" disabled={pilote.bloque} onClick={() => { void pilote.lancer(complete); }}>{!fiches.size ? "Lire le projet" : !complete ? "Lire la suite" : "Relire tout"}</button>}
        <span role="status">{a ? `${ETAGE[a.etage].nom} ${a.fait} / ${a.total}` : pilote.fin ?? (fiches.size ? `${lues} / ${aLire.length} fiches` : pluriel(etat.catalogue.size, "photo"))}</span>
      </div>
      <ol className="ed-etp-entonnoir">
        {ETAGES_LECTURE.map((e, i) => {
          const t = temps.find((x) => x.etage === e), ici = a?.etage === e;
          return (
            <li key={e} className={cls("ed-etp-etage", !!t && "ed-etp-etage--fait", ici && "ed-etp-etage--ici")} style={{ marginInline: `${i * 2.2}%` }}>
              <span className="ed-etp-num">{i + 1}</span>
              <span className="ed-etp-etage-nom"><strong>{ETAGE[e].nom}</strong><small>{ETAGE[e].role}</small></span>
              <span className="ed-etp-etage-outil">{ETAGE[e].outil}</span>
              <span className="ed-etp-etage-mesure">{t ? `${duree(t.ms)}${t.dollars ? ` · ${prix(t.dollars)}` : ""}` : ici && a ? `${a.fait} / ${a.total}` : "à faire"}</span>
            </li>
          );
        })}
      </ol>
      {temps.length === ETAGES_LECTURE.length ? <p className="ed-compo-sous">Total {duree(total.ms)} · {prix(total.d)}</p> : null}
    </div>
  );
}

const MOT: Readonly<Record<string, string>> = {
  interieur_lieu: "intérieur", oeuvre: "œuvre", parc_jardin: "parc, jardin", monument_exterieur: "monument", musee_palais: "musée, palais", eglise: "église", rue_place: "rue, place", restaurant_bar: "restaurant, bar",
  terrasse_toit: "toit-terrasse", hebergement: "hébergement", gare_aeroport: "gare, aéroport", plage_mer: "plage, mer", foret_campagne: "forêt, campagne", ecran: "écran", dore: "lumière dorée", serre: "serré",
  leger: "léger", mise_au_point: "mise au point", bouge: "bougé", mouvement_du_sujet: "sujet en mouvement", passant_genant: "passant", contre_jour: "contre-jour", reflet_vitre: "reflet", horizon_penche: "horizon penché",
  sujet_coupe: "sujet coupé", surexpose: "surexposée", sous_expose: "sous-exposée", objet_parasite: "objet parasite", interieur: "intérieur", exterieur: "extérieur",
};
const m = (v: string): string => MOT[v] ?? v;
const SUJET_PLURIEL: Readonly<Record<string, string>> = { personnes: "personnes", monument: "monuments", paysage: "paysages", rue: "rues", interieur_lieu: "intérieurs", plat: "plats", animal: "animaux", oeuvre: "œuvres", objet: "objets", document: "documents" };
const VUE = { ensemble: "le sujet entier", partie: "une partie", detail: "un détail", interieur: "l'intérieur" } as const;

const pourcent = (p: number): string => (p < 0.01 ? "< 1 %" : `${Math.round(p * 100)} %`);
/** Des couleurs LUES, larges comme leur part ; un accent est cerclé. Aucune n'est proposée pour une page. */
function Couleurs({ l }: { l: readonly { hex: string; part: number; mot: string; accent?: boolean }[] }) {
  return <ul className="ed-etp-couleurs" aria-label="Couleurs lues">{l.map((c, i) => <li key={`${c.hex}-${i}`} className={cls(c.accent && "ed-etp-couleurs--accent")} style={{ background: c.hex, flexGrow: Math.max(6, Math.round(c.part * 100)) }} title={`${c.mot} · ${c.hex}`} aria-label={c.mot} />)}</ul>;
}

/** La fiche d'une photo : quatre blocs, seulement des FAITS. Les avis (intérêt, pleine page, couverture) n'y sont plus (décision C du 20/12) :
 *  ils restent dans « Détail technique », sous « Vers le Tri », comme des avis provisoires que le Tri remplacera. */
export function FicheCourte({ id, f, moment, reprise, scene }: { id: string; f: FichePhoto; moment: string | null; reprise: { type: string; n: number; meilleure: boolean } | null; scene: number | null }) {
  const { etat } = useEd();
  const p = etat.catalogue.get(id);
  if (!p) return null;
  const grand = Math.max(p.l, p.h), petit = Math.min(p.l, p.h);
  const blocs: [string, [string, string][]][] = [
    ["Identité", [["Prise le", p.date ? `${p.date.slice(8, 10)}/${p.date.slice(5, 7)} à ${p.date.slice(11, 16)}` : "sans date"], ["Lieu", [p.ville, p.pays].filter(Boolean).join(", ") || "inconnu"], ["Format", `${p.l >= p.h ? "paysage" : "portrait"} · ${petit} × ${grand} px`]]],
    ["Place dans l'histoire", /* D5 : un jour et des heures ; nommer le moment est le travail du Récit */ [["Moment", moment?.replace(/ · [^,]+, /, ", ") ?? "sans date"], ...(reprise ? [[reprise.type === "rafale" ? "Rafale" : "Reprise", `${reprise.n} photos${reprise.meilleure ? ", la meilleure" : ""}`] as [string, string]] : []), ...(scene ? [["Même scène", `${scene} photos, à placer ensemble`] as [string, string]] : [])]],
    ["Ce qu'on voit", [["Sujet", `${m(f.sujet)}${f.motif ? ` · ${f.motif}` : ""}`], ["Endroit", `${m(f.type_endroit)} · ${m(f.cadre)}`], ["Personnes", f.personnes_sujet !== "0" ? `${f.nb_personnes ?? (f.personnes_sujet === "groupe" ? "groupe" : f.personnes_sujet)}${f.visages_visibles !== undefined ? `, ${pluriel(f.visages_visibles, "visage")} visible${f.visages_visibles > 1 ? "s" : ""}` : ""}${f.de_dos ? ", de dos" : ""}` : f.corps_partiel ? "mains ou jambes" : f.foule === "foule" ? "foule au fond" : f.humains_visibles ? "passants" : "aucune"], ...(f.vue ? [["Montre", VUE[f.vue]] as [string, string]] : []), ["Plan", `${m(f.plan)} · ${f.lumiere === "interieur" ? "intérieur" : m(f.lumiere)}`], ...(f.lieu_visite ? [["Lieu visité", f.lieu_visite] as [string, string]] : []), ...(f.lieu_lu ? [["Écrit", f.lieu_lu] as [string, string]] : []), ...(f.decor ? [["Décor", f.decor === "marquant" ? "marquant" : f.decor === "ordinaire" ? "ordinaire" : "aucun"] as [string, string]] : []), ["Place du titre", f.zone_titre === "aucune" ? "aucune" : `en ${f.zone_titre}`]]],
    ["Qualité", [["Netteté", f.flou === "net" ? (f.fond_flou ? "nette, fond flou voulu" : "nette") : `flou ${m(f.flou)}${f.flou_cause !== "aucune" ? `, ${m(f.flou_cause)}` : ""}`], ...(f.defauts.length ? [["Défauts", f.defauts.map(m).join(", ")] as [string, string]] : []), ...(f.document ? [["Document", f.sensible ? "données personnelles" : "oui"] as [string, string]] : [])]],
  ];
  return (
    <div className="ed-etp-fiche5">
      <p>{f.description}</p>
      {f.couleurs?.length ? <Couleurs l={f.couleurs.map((c) => ({ hex: c.hex, part: c.part, mot: `${c.famille} · ${pourcent(c.part)}${c.accent ? " · accent" : ""}`, accent: c.accent }))} /> : null}
      {blocs.map(([t, l]) => (
        <section key={t} className="ed-etp-bloc"><h4>{t}</h4><dl className="ed-etp-dl">{l.map(([k, v]) => <div key={k} className="ed-etp-ligne"><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
      ))}
    </div>
  );
}

/** L'aperçu d'une photo avec le cadre de son sujet. */
export function ApercuSujet({ src, f }: { src: string; f: FichePhoto | undefined }) {
  return <span className="ed-etp-sujet"><img src={src} alt="" />{f && f.sujet_boite[2] * f.sujet_boite[3] < 0.95 ? <i style={{ left: `${f.sujet_boite[0] * 100}%`, top: `${f.sujet_boite[1] * 100}%`, width: `${f.sujet_boite[2] * 100}%`, height: `${f.sujet_boite[3] * 100}%` }} /> : null}</span>;
}

const jourLong = (j: string): string => new Date(`${j}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** La fiche du projet : les comptes calculés, le récit, les reprises en images. */
export function Projet({ adresses }: { adresses: ReadonlyMap<string, Adresse> }) {
  const { etat } = useEd();
  const l = etat.lectureIA?.source ?? null;
  const { fiche, groupes } = useMemo(() => { const g = groupesDe(l, etat.catalogue); return { groupes: g, fiche: ficheProjet(etat.catalogue, fichesDe(l, etat.catalogue), g, l?.fiches?.recit ?? null) }; }, [l, etat.catalogue]);
  const parLieu = useMemo(() => lieuxVus([...etat.catalogue.values()], fichesDe(l, etat.catalogue), l?.fiches?.recit?.lieux), [l, etat.catalogue]);
  if (!l?.fiches) return <p className="ed-compo-sous">Lisez d&apos;abord le projet.</p>;
  const client = etat.projet?.dossier, gamme = fiche.gamme, parts = fiche.parts, villes = [...new Set(fiche.jours.map((j) => j.ville).filter(Boolean))];
  const part = (n: number, mot: string): string => (n ? `${mot} ${pourcent(n / Math.max(1, parts.total))}` : "");
  const suite = (x: readonly string[]): string => x.filter(Boolean).join(" · ") || "aucun";
  const parPoids = (r: Readonly<Record<string, number>>, dit: (k: string) => string): string => suite(Object.entries(r).sort((a, b) => b[1] - a[1]).map(([k, n]) => part(n, dit(k))));
  const douces = Object.values(l.fiches.photos).filter((f) => f.flou === "leger").length;
  const lieux = fiche.sejours.filter((s) => s.type === "sejour" && s.lieu).map((s) => s.lieu!);
  return (
    <div className="ed-etp-colonne">
      {fiche.recit ? <p className="ed-etp-resume">{fiche.recit.resume}</p> : null}
      <dl className="ed-etp-dl ed-etp-dl--large">
        <dt>Durée</dt><dd>{pluriel(fiche.jours.length, "jour")} · {pluriel(fiche.photos, "photo")}</dd>
        <dt>Séjour</dt><dd>{[...new Set(lieux)].join(", ") || villes.join(", ") || (fiche.situees ? "inconnu" : "photos sans GPS")}</dd>
        {fiche.lieuxLus.length ? <><dt>Lieux lus</dt><dd>{fiche.lieuxLus.join(", ")}</dd></> : null}
        <dt>Gens du voyage</dt><dd>sur {pluriel(fiche.personnesSujet, "photo")}{fiche.groupe ? ` · au plus ${fiche.groupe} ensemble` : ""}</dd>
        <dt>À vérifier</dt><dd>{[fiche.documents.length ? pluriel(fiche.documents.length, "document") : "", fiche.sensibles.length ? `${fiche.sensibles.length} avec données personnelles` : "", fiche.flous.length ? `${pluriel(fiche.flous.length, "photo")} ratée${fiche.flous.length > 1 ? "s" : ""}` : "", douces ? `${pluriel(douces, "photo")} un peu floue${douces > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ") || "rien"}</dd>
        {gamme.couleurs.length ? <><dt>Couleurs</dt><dd><Couleurs l={gamme.couleurs.map((c) => ({ hex: c.hex, part: Math.max(0.04, c.part), mot: `${c.famille} · ${pluriel(c.photos, "photo")}` }))} /><small>{gamme.couleurs.map((c) => `${c.famille} ${c.photos}`).join(" · ")}</small></dd></> : null}
        {client?.occasion || client?.histoire ? <><dt>Le client a dit</dt><dd>{[client.occasion, client.histoire].filter(Boolean).join(" · ")}</dd></> : null}
      </dl>
      <h4>De quoi le projet est fait</h4>
      <dl className="ed-etp-dl ed-etp-dl--large">
        <dt>Sujets</dt><dd>{parPoids(parts.sujets, (k) => SUJET_PLURIEL[k] ?? k)}</dd>
        <dt>Avec des gens</dt><dd>{pourcent(parts.gens / Math.max(1, parts.total))}{parts.portraits !== null ? `, dont ${pluriel(parts.portraits, "portrait")}` : ""}</dd>
        {parts.vues ? <><dt>Montrent</dt><dd>{parPoids(parts.vues, (k) => VUE[k as keyof typeof VUE])}</dd></> : null}
        <dt>Lumière</dt><dd>{parPoids(parts.lumieres, m)}</dd>
        <dt>Format</dt><dd>{[parts.couchees ? `${parts.couchees} en largeur` : "", parts.debout ? `${parts.debout} en hauteur` : "", parts.carrees ? `${parts.carrees} carrées` : "", parts.petites ? `${pluriel(parts.petites, "photo")} trop petite${parts.petites > 1 ? "s" : ""} pour une pleine page` : ""].filter(Boolean).join(" · ")}</dd>
        <dt>Photos proches</dt><dd>{suite([parts.refaites.groupes ? `${parts.refaites.photos} refaites, en ${pluriel(parts.refaites.groupes, "groupe")}` : "", parts.memeScene.groupes ? `${parts.memeScene.photos} de la même scène, en ${pluriel(parts.memeScene.groupes, "groupe")}` : ""])}</dd>
        {parts.jourFort ? <><dt>Jour le plus photographié</dt><dd>{jourLong(parts.jourFort.jour)}, {pluriel(parts.jourFort.photos, "photo")}</dd></> : null}
        {parts.sansDate ? <><dt>Sans date</dt><dd>{pluriel(parts.sansDate, "photo")}, à replacer</dd></> : null}
      </dl>
      <table className="ed-etp-table"><thead><tr><th scope="col">Jour</th><th scope="col">Photos</th><th scope="col">Lieu</th><th scope="col">Récit</th></tr></thead>
        <tbody>{fiche.jours.map((j) => <tr key={j.jour}><th scope="row">{jourLong(j.jour)}</th><td>{j.photos}</td><td>{j.trajet ? "Trajet" : j.lieu ?? (j.ville || j.lieuxLus.slice(0, 2).join(", "))}</td><td>{j.recit}</td></tr>)}</tbody></table>
      {([["La même photo refaite", groupes.filter(estReprise)], ["La même scène, sous un autre angle", groupes.filter((g) => !estReprise(g))]] as const).map(([titre, liste]) => liste.length ? <Fragment key={titre}><h4>{titre}</h4><ul className="ed-etp-reprises">{liste.map((g) => (
        <li key={g.photos[0]}><span>{g.photos.map((id) => { const s = vignetteDe(adresses.get(id)); return s ? <img key={id} src={s} alt="" className={cls(id === g.meilleure && "ed-etp-meilleure")} /> : null; })}</span><small>{g.type === "rafale" ? "Rafale" : g.type === "prise_proche" ? "Prise proche" : "À placer ensemble"} · {g.raison}</small></li>
      ))}</ul></Fragment> : null)}
      {parLieu.length ? <><h4>Par lieu</h4><dl className="ed-etp-dl ed-etp-dl--large">{parLieu.map((x) => <Fragment key={x.nom}><dt>{x.nom}<small> · {[x.ville && x.ville !== x.nom ? x.ville : "", pluriel(x.photos, "photo"), x.doute ? `à vérifier : ${x.doute}` : ""].filter(Boolean).join(" · ")}</small></dt>
        <dd className="ed-etp-vues">{[...(["ensemble", "partie", "detail", "interieur"] as const).map((v) => ({ t: VUE[v] as string, ids: x.vues[v] })), { t: "non précisé", ids: x.sansVue }].map(({ t, ids }) => ids.length ? <span key={t} className="ed-etp-reprises-ligne">{ids.slice(0, 12).map((id) => { const s = vignetteDe(adresses.get(id)); return s ? <img key={id} src={s} alt="" /> : null; })}<small>{ids.length > 12 ? `+${ids.length - 12} · ` : ""}{t}</small></span> : null)}</dd></Fragment>)}</dl></> : null}
      {fiche.groupe !== null ? <><h4>Pour la couverture</h4><dl className="ed-etp-dl ed-etp-dl--large">
        {([[`Le plus de monde ensemble (${fiche.groupe}), avec un décor marquant`, fiche.toutLeMondeDecor], [`Le plus de monde ensemble (${fiche.groupe}), visages compris`, fiche.toutLeMonde], ["Un décor marquant", fiche.decorsMarquants], ["Fond flou voulu", fiche.fondsFlous]] as const).map(([t, ids]) => <Fragment key={t}><dt>{t}</dt><dd>{ids.length ? <span className="ed-etp-reprises-ligne">{ids.slice(0, 12).map((id) => { const s = vignetteDe(adresses.get(id)); return s ? <img key={id} src={s} alt="" /> : null; })}{ids.length > 12 ? <small>+{ids.length - 12}</small> : null}</span> : "aucune"}</dd></Fragment>)}
      </dl><p className="ed-compo-sous">Des faits, pas un choix : le Tri s&apos;en servira pour proposer les couvertures.</p></> : null}
      {fiche.recit?.manques.length ? <><h4>Ce qui manque</h4><ul className="ed-etp-liste">{fiche.recit.manques.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
      {fiche.recit?.hypotheses.length ? <><h4>À confirmer</h4><ul className="ed-etp-liste">{fiche.recit.hypotheses.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
    </div>
  );
}
