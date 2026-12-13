"use client";

import { useEffect, useRef, useState } from "react";
import {
  aCote, aCoteParJour, CLE_COUVERTURE_TETE, compteurs, emplacements, estTour, groupes as lesGroupes, marqueDe, motProposition, photosEnHesitation, planchesDesPhotos, triDe, quandPhoto, reperesBibliotheque, selectionMasquee, selectionOrdonnee, sousPiles, comptesTags, MOT_TAG, TAGS, tagsDeLecture,
  estTagIA, misesEnAvant, propositionRafale, tagsIA, MOT_CAPTURE, MOT_ROLE, MOT_TAG_IA, MOT_USAGE, TAGS_IA,
  type Filtres, type Marque, type MiseEnAvant, type PhotoMaq, type RafaleReliee, type SourceGlisser, type Tag, type TagIA, type TourTri,
} from "@/lib/mise-en-page/editeur";
import { ID_COUVERTURE } from "@/lib/mise-en-page/couverture";
import { CheminDeFer, Toast } from "./Bas";
import { cls, useEd } from "./contexte";
import { Ico } from "./icones";
import { BoutonPremierJet } from "./PremierJet";
import { BoutonLireLesPhotos, TagsLus } from "./LireLesPhotos";
import { BoutonComposer } from "./Composer";
import { BoutonEtapes } from "./Etapes";
import { grandeDe, precharger, vignetteDe } from "./images";
import Tri from "./Tri";
import { BoutonsTri, BullesTri, COEUR, CROIX, DEMI, ETIQUETTE_UI, ETINCELLE, ETOILE, JaugeTri, MARQUE_UI, OngletsTri, PaletteTri, VuesBarre } from "./TriBulles";
import { focusCourant, marquerTri, nouvelleDouble, ouvrirComparaison, poserTri } from "./triEcran";

/* Le panneau Photos : filtres, sélection collée en haut, grille VIRTUALISÉE (seules les rangées proches
   de l'écran existent), préchargement en avant dans le sens du défilement.
   C'est AUSSI l'écran de tri : agrandi en plein écran (G), la grille devient justifiée (chaque photo garde sa forme),
   le chemin de fer reste en bas, et la visionneuse (une photo, comparer) se pose par-dessus. Maquette du 31/10. */

const TYPES = { lien: "Liens d'équipe", responsable: "Le responsable", atelier: "Atelier" } as const;
const STATUTS = { toutes: "Toutes", libres: "Libres", utilisees: "Utilisées", planche: "Sur cette double page" } as const;
const ORIENT = { P: "Portrait", L: "Paysage", C: "Carré" } as const;
const TAILLES = { S: 52, M: 88, L: 136 } as const;
const HAUT_TITRE = 30;
const ECART = 4;

/* lot F : les mises en avant de la lecture IA, en un mot court sur la vignette (seulement celles-là) */
const MOT_MAV: Record<MiseEnAvant, string> = { couverture: "Couv.", pleine: "Pleine", double: "Double" };
const TAGS_MAV: readonly TagIA[] = ["ia_couverture", "ia_pleine", "ia_double"];
const motDeTag = (t: Tag | TagIA): string => (estTagIA(t) ? MOT_TAG_IA[t].mot : MOT_TAG[t].mot);

type Rangee = { type: "g"; lib: string; n: number; y: number; ids: string[]; cle: string } | { type: "r"; ids: string[]; y: number }
  /* plein écran : une rangée justifiée, chaque photo à sa largeur */
  | { type: "j"; items: { id: string; l: number }[]; y: number; h: number };

export default function Panneau() {
  const { etat } = useEd();
  if (!etat.panneau.ouvert) return <PanneauReplie />;
  return <PanneauOuvert />;
}

function PanneauReplie() {
  const { etat, envoyer } = useEd();
  const cible = etat.glisser?.survol?.type === "bibliotheque";
  return (
    <aside className={cls("ed-ph ed-ph--ferme", cible && "ed-ph--cible")} aria-label="Photos">
      <button type="button" className="ed-ico" aria-label="Ouvrir les photos (P)" title="Ouvrir les photos · P" onClick={() => envoyer({ type: "panneau", ouvert: true })}>{Ico.deplier}</button>
      <span className="ed-ph-vertical">Photos · {etat.catalogue.size.toLocaleString("fr-FR")}</span>
    </aside>
  );
}

function PanneauOuvert() {
  const c = useEd();
  const { etat, envoyer, ui, majUi, adresses, commencerAppui, clicSupprime, imp, lectureSeule: ro } = c;
  const grand = ui.grand;
  const choix = useRef<HTMLInputElement>(null);
  /* « ×n » cliqué : la liste de ses emplacements, posée sous le repère. */
  const [ou, setOu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [depose, setDepose] = useState(false);
  const f = etat.filtres;
  const largeur = etat.panneau.largeur;
  const cat = etat.catalogue;
  const groupes = lesGroupes(etat);
  const vis = groupes.flatMap((g) => g.ids);
  const sel = etat.selection.ids;
  const cpt = compteurs(etat);
  const rep = reperesBibliotheque(etat);
  const selSet = rep.selection;
  const triM = triDe(etat.magazine);
  /* « gardées » au sens large : un coup de cœur l'est aussi (Poser les prend en premier) */
  const choisies = new Set([...triM.choisies, ...triM.coupsDeCoeur]), ecartees = new Set(triM.ecartees);
  const coups = new Set(triM.coupsDeCoeur), reserve = new Set(triM.reserve);
  /* couche 1 (09/11) : la tête d'une pile porte « +n », une floue le dit ; une photo d'une pile ouverte dit pourquoi elle y est */
  const piles = new Map(etat.lecture.piles.map((x) => [x.tete, x]));
  const sousP = sousPiles(etat.lecture), ouvertes = new Set(etat.pilesOuvertes);
  /* au tour ③ seulement, les étiquettes d'usage se lisent sur la vignette (05/11) */
  const etqVignette = (id: string): string[] => (f.marque === "choisies" ? (["couverture", "double", "pleine"] as const).filter((k) => (triM.etiquettes?.[k] ?? []).includes(id)).map((k) => ETIQUETTE_UI[k].court) : []);
  /* la colonne « à côté » d'un tour (05/11) : ce que le tour a laissé de côté, d'où on le reglisse */
  const enTour = estTour(f.marque);
  const cote = aCote(etat);
  const hes = photosEnHesitation(etat.magazine);
  const planches = planchesDesPhotos(etat);
  const focus = focusCourant(etat, ui);
  const focusVu = grand || ui.zone === "photos";
  const grille = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState(0);
  const [hauteur, setHauteur] = useState(800);
  const [largGrille, setLargGrille] = useState(0);
  const sens = useRef({ dernier: 0, dir: 1 });
  const cibleBib = etat.glisser?.survol?.type === "bibliotheque" || depose;
  /* Création libre : des fichiers glissés depuis le Finder (le glisser interne passe par le pointeur, jamais par ici). */
  const fichiersDe = (e: React.DragEvent): boolean => Array.from(e.dataTransfer.types).includes("Files");
  const glisserFichiers = imp ? {
    onDragOver: (e: React.DragEvent) => { if (!fichiersDe(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setDepose(true); },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDepose(false); },
    onDrop: (e: React.DragEvent) => { if (!fichiersDe(e)) return; e.preventDefault(); setDepose(false); imp.importer(Array.from(e.dataTransfer.files)); },
  } : {};

  /* La hauteur visible de la grille, relue quand la fenêtre change. */
  useEffect(() => {
    const g = grille.current;
    if (!g) return;
    const mesure = () => { setHauteur(g.clientHeight || 800); setLargGrille(g.clientWidth); };
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(mesure) : null;
    ro?.observe(g);
    window.addEventListener("resize", mesure);
    return () => { ro?.disconnect(); window.removeEventListener("resize", mesure); };
  }, [grand]);

  /* La mise en rangées : affichage seulement (les groupes viennent du module pur). */
  const W = grand ? Math.max(200, (largGrille || 1200) - 28) : largeur - 16 - 10;
  const cible = TAILLES[f.taille] || 88;
  const cols = Math.max(2, Math.floor((W + ECART) / (cible + ECART)));
  const cell = Math.floor((W - (cols - 1) * ECART) / cols);
  const rangees: Rangee[] = [];
  let y = 0;
  /* T-211 : la couverture ouverte met ses candidates en tête, sous leur titre, même sans groupement */
  const avecTitres = f.groupe !== "aucun" || groupes.some((g) => g.tete);
  const T = ui.tailleGrand;
  for (const g of groupes) {
    if (avecTitres) { rangees.push({ type: "g", lib: g.libelle, n: g.ids.length, y, ids: g.ids, cle: g.cle }); y += HAUT_TITRE; }
    if (!grand) {
      for (let i = 0; i < g.ids.length; i += cols) { rangees.push({ type: "r", ids: g.ids.slice(i, i + cols), y }); y += cell + ECART; }
      continue;
    }
    /* rangées justifiées : on remplit jusqu'à la largeur, puis la rangée prend la hauteur qui la fait tenir pile */
    let lot: { id: string; ar: number }[] = [];
    let somme = 0;
    const fermer = (fin: boolean) => {
      const h = fin ? T : (W - ECART * (lot.length - 1)) / somme;
      rangees.push({ type: "j", y, h, items: lot.map((x) => ({ id: x.id, l: Math.floor(x.ar * h) })) });
      y += h + ECART; lot = []; somme = 0;
    };
    for (const id of g.ids) {
      const p = cat.get(id);
      const ar = p && p.l > 0 && p.h > 0 ? Math.min(4, Math.max(0.25, p.l / p.h)) : 1;
      lot.push({ id, ar }); somme += ar;
      if (somme * T + ECART * (lot.length - 1) >= W) fermer(false);
    }
    if (lot.length) fermer(true);
  }
  const hautDe = (r: Rangee): number => (r.type === "g" ? HAUT_TITRE : r.type === "j" ? r.h : cell);
  const total = y + 8;
  const deb = scroll - 400;
  const fin = scroll + hauteur + 400;
  const vues = rangees.filter((r) => r.y + hautDe(r) >= deb && r.y <= fin);
  const idsDe = (r: Rangee): string[] => (r.type === "g" ? [] : r.type === "j" ? r.items.map((x) => x.id) : r.ids);
  const titres = rangees.filter((r): r is Extract<Rangee, { type: "g" }> => r.type === "g");
  const gColle = [...titres].reverse().find((g) => g.y <= scroll);

  /* Préchargement : trois écrans en avant dans le sens du défilement. */
  useEffect(() => {
    const s = sens.current;
    if (scroll !== s.dernier) { s.dir = scroll > s.dernier ? 1 : -1; s.dernier = scroll; }
    const av = hauteur * 3;
    const a = s.dir > 0 ? fin : deb - av;
    const b = s.dir > 0 ? fin + av : deb;
    const rs = rangees.filter((r) => r.type !== "g" && r.y + hautDe(r) >= a && r.y <= b);
    if (s.dir < 0) rs.reverse();
    precharger(rs.flatMap(idsDe).map((id) => (grand ? grandeDe(adresses.get(id)) : vignetteDe(adresses.get(id)))), 1e9);
  });
  /* Puis, au repos, tout le reste en fond. */
  useEffect(() => {
    const t = setTimeout(() => precharger(vis.map((id) => vignetteDe(adresses.get(id))), 0), 600);
    return () => clearTimeout(t);
  });

  /* « Voir » : défiler jusqu'à la photo retirée. */
  const defiler = ui.defilerVers;
  useEffect(() => {
    const g = grille.current;
    if (!defiler || !g) return;
    const r = rangees.find((x) => idsDe(x).includes(defiler));
    if (r) g.scrollTop = Math.max(0, r.y - 40);
    majUi({ defilerVers: null });
  });

  /* Le focus du tri reste à l'écran (la grille est virtualisée : on défile d'après le calcul, pas d'après le DOM). */
  const focusDefile = useRef<string | null>(null);
  useEffect(() => {
    const g = grille.current;
    if (!g || !focus || !focusVu || focusDefile.current === focus) return;
    focusDefile.current = focus;
    const r = rangees.find((x) => idsDe(x).includes(focus));
    if (!r) return;
    const h = hautDe(r);
    if (r.y < g.scrollTop + 8) g.scrollTop = Math.max(0, r.y - 8);
    else if (r.y + h > g.scrollTop + g.clientHeight - 8) g.scrollTop = r.y + h - g.clientHeight + 8;
  });

  /* « Poser » sur un titre de groupe : ses photos GARDÉES encore libres (sinon toutes ses libres non écartées),
     en doubles pages neuves après la planche courante. Le pont direct entre le tri et la page. */
  const poserGroupe = (ids: string[], cle?: string) => {
    /* T-211 : les candidates de la couverture se glissent sur la couverture, une à une ; pas de doubles neuves pour elles */
    if (ro || cle === CLE_COUVERTURE_TETE) return null;
    /* lot F (R144) : un groupe de la lecture IA (duo, trio, combo) se pose ENTIER sur une double neuve, sauf ses écartées et ses posées */
    if (groupeIA(cle)) {
      const tout = ids.filter((id) => !rep.utilisations.get(id) && !ecartees.has(id));
      if (!tout.length) return null;
      return (
        <button type="button" className="ed-groupe-poser" title={`${tout.length} photo${tout.length > 1 ? "s" : ""} sur une double page neuve`}
          onClick={() => envoyer({ type: "creerDoubles", ids: tout })}>Poser</button>
      );
    }
    const nonPosees = ids.filter((id) => !rep.utilisations.get(id) && !ecartees.has(id));
    const gardees = nonPosees.filter((id) => choisies.has(id));
    const libres = gardees.length ? gardees : nonPosees;
    if (!libres.length) return null;
    const k = Math.ceil(libres.length / 12);
    return (
      <button type="button" className="ed-groupe-poser" title={`${libres.length} photo${libres.length > 1 ? "s" : ""} libre${libres.length > 1 ? "s" : ""} sur ${k > 1 ? `${k} doubles pages` : "une double page"}`}
        onClick={() => envoyer({ type: "creerDoubles", ids: libres })}>Poser</button>
    );
  };

  /* le titre d'une date : un clic sélectionne toutes ses photos (⇧ ou ⌘ : en plus), un second clic les retire */
  const groupeIA = (cle?: string): boolean => f.groupe === "ia" && !!cle && cle !== "~";
  const titreGroupe = (lib: string, n: number, ids: string[], cle?: string) => {
    const toutes = ids.length > 0 && ids.every((id) => selSet.has(id));
    /* lot F : le titre d'un groupe de la lecture IA se GLISSE (le groupe entier part sur la double visée) */
    const glissable = groupeIA(cle) && !ro;
    return (
      <button type="button" className={cls("ed-groupe-t", toutes && "ed-groupe-t--sel", glissable && "ed-groupe-t--ia")} aria-pressed={toutes}
        title={glissable ? `${lib} · glisser sur une double, ou Poser` : toutes ? "Retirer ce groupe de la sélection" : "Sélectionner ce groupe"}
        onPointerDown={glissable ? (e) => commencerAppui(e, { type: "bibliotheque", ids: ids.filter((id) => !ecartees.has(id)) }) : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (glissable && clicSupprime()) return;
          const dans = new Set(ids);
          const cur = selectionOrdonnee(etat);
          envoyer({ type: "selectionner", ids: toutes ? cur.filter((id) => !dans.has(id)) : e.shiftKey || e.metaKey || e.ctrlKey ? [...cur, ...ids.filter((id) => !selSet.has(id))] : ids });
        }}>
        <i aria-hidden="true" />{lib} <span>{n}</span>
      </button>
    );
  };

  const sourcePour = (id: string): SourceGlisser => (selSet.has(id) ? { type: "bibliotheque", ids: selectionOrdonnee(etat) } : { type: "bibliotheque", ids: [id] });
  const personnes = [...new Set([...cat.values()].map((p) => p.personne).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  const filtrer = (filtres: Partial<Filtres>) => envoyer({ type: "filtrer", filtres });
  const bascule = <K extends "personnes" | "types" | "orientations">(cle: K, v: Filtres[K][number]) => {
    const l = f[cle] as string[];
    filtrer({ [cle]: l.includes(v as string) ? l.filter((x) => x !== v) : [...l, v as string] } as Partial<Filtres>);
  };
  const actifs: [string, () => void][] = [];
  if (f.recherche) actifs.push([`« ${f.recherche} »`, () => envoyer({ type: "retirerFiltre", cle: "recherche" })]);
  if (f.statut !== "toutes") actifs.push([STATUTS[f.statut], () => envoyer({ type: "retirerFiltre", cle: "statut" })]);
  f.personnes.forEach((x) => actifs.push([x, () => bascule("personnes", x)]));
  f.types.forEach((x) => actifs.push([TYPES[x], () => bascule("types", x)]));
  if (f.coeur) actifs.push(["♥ Sélection", () => envoyer({ type: "retirerFiltre", cle: "coeur" })]);
  f.orientations.forEach((x) => actifs.push([ORIENT[x], () => bascule("orientations", x)]));
  if (f.montrerSignalees) actifs.push(["À ne pas publier", () => envoyer({ type: "retirerFiltre", cle: "montrerSignalees" })]);
  /* 10/11 : ce que la machine a vu, filtrable (un seul tag à la fois) */
  const tags = tagsDeLecture(cat, etat.lecture);
  const nTags = comptesTags(tags);
  if (f.lecture) actifs.push([motDeTag(f.lecture), () => envoyer({ type: "retirerFiltre", cle: "lecture" })]);
  /* lot F : la lecture IA (rôles, groupes, rafales, captures, lieux), et ses tags pour le filtre */
  const ia = etat.lectureIA;
  const tIA = tagsIA(ia);
  const nIA = new Map<TagIA, number>();
  for (const [id, l] of tIA) if (cat.has(id)) for (const t of l) nIA.set(t, (nIA.get(t) ?? 0) + 1);
  const rafaleIA = new Map<string, RafaleReliee>();
  for (const r of ia?.rafales ?? []) for (const id of r.photos) rafaleIA.set(id, r);
  const garderIA = new Set((ia?.rafales ?? []).flatMap((r) => r.garder));
  /* ce que la lecture IA dit de la photo, en lignes, pour le survol */
  const survolIA = (id: string): string => {
    const p = ia?.photos.get(id);
    const l: string[] = [];
    if (p?.role) l.push(`IA · ${MOT_ROLE[p.role.role]}${p.role.couverture ? `, couverture (${p.role.couverture})` : ""} : ${p.role.raison}`);
    if (p?.capture) l.push(`${MOT_CAPTURE[p.capture.type]}${p.capture.utile ? "" : " (inutile)"} : ${p.capture.dit}`);
    if (p?.lieu) l.push(`${p.lieu.nom}${p.lieu.statut === "sur" ? "" : " (à vérifier)"}`);
    const r = rafaleIA.get(id);
    if (r) l.push(`Rafale${garderIA.has(id) ? " : à garder" : ""} · ${r.pourquoi}`);
    return l.length ? `\n${l.join("\n")}` : "";
  };
  const menu = ui.menu;
  const ouvrirMenu = (id: string) => (e: React.MouseEvent) => { e.stopPropagation(); majUi({ menu: menu === id ? null : id }); };
  const photoDe = (id: string): PhotoMaq | undefined => cat.get(id);
  /* 09/11 : « Personne » et « Dépôt » ne servent qu'à une édition (plusieurs déposants) */
  const plusieursPersonnes = new Set([...cat.values()].map((x) => x.personne)).size > 1 || f.groupe === "personne" || f.groupe === "type";

  /* Une vignette : la même en bande étroite (carrée) et en plein écran (à sa forme). */
  const vignette = (id: string, l: number, h: number) => {
    const p = photoDe(id);
    if (!p) return null;
    const n = rep.utilisations.get(id) || 0;
    const nums = planches.get(id);
    const trainee = etat.glisser?.source.type === "bibliotheque" && etat.glisser.source.ids.includes(id);
    const src = grand && h > 140 ? grandeDe(adresses.get(id)) : vignetteDe(adresses.get(id));
    const sel1 = selSet.has(id);
    const ec = ecartees.has(id), cc = coups.has(id), re = reserve.has(id);
    /* lot F : ce que la lecture IA propose, seulement là où elle propose quelque chose (rien de répété sur toutes) */
    const pia = ia?.photos.get(id);
    /* sa propre étiquette (couverture, double, pleine) prime : le repère de la machine s'efface */
    const mav = !ec && !Object.values(triM.etiquettes).some((l) => l.includes(id)) ? misesEnAvant(pia) : [];
    const aGarder = garderIA.has(id) && !ec && !re && !choisies.has(id);
    const capIA = pia?.capture;
    /* une capture lue par la lecture IA ne porte que ce qu'elle raconte : « Capture », « Sombre » n'y disent rien de plus */
    const tagsVignette = capIA ? [] : (tags.get(id) ?? []).filter((t) => MOT_TAG[t].vignette && t !== "doublon" && t !== "rafale").slice(0, 2);
    const pile = piles.get(id);
    const rafIA = pile?.source === "ia" ? rafaleIA.get(id) : undefined;
    const aAccepter = rafIA && !ro ? propositionRafale(rafIA, (x) => marqueDe(etat.magazine, x)) : null;
    return (
      <button key={id} type="button" data-photo={id} style={{ width: l, height: h }} title={(p.l > 1 && p.h > 1 ? `${p.nom} · ${p.l} × ${p.h} px` : p.nom) + (etat.pretri[id] ? ` · ${motProposition(etat.pretri[id])} : ${etat.pretri[id].raison}` : "") + survolIA(id)}
        className={cls("ed-vg", sel1 && "ed-vg--sel", rep.surPlanche.has(id) && "ed-vg--ici", n > 0 && "ed-vg--posee", ec && "ed-vg--ecartee", re && "ed-vg--reserve", trainee && "ed-vg--trainee", etat.halo === id && "ed-vg--halo", focusVu && focus === id && "ed-vg--focus")}
        aria-pressed={sel1} aria-label={p.nom + (cc ? ", coup de cœur" : choisies.has(id) ? ", gardée" : re ? ", réserve" : ec ? ", écartée" : "") + (p.coeur ? ", cœur du client" : "") + (n ? ", posée" : "") + (p.signalee ? ", à ne pas publier" : "")}
        onPointerDown={(e) => commencerAppui(e, sourcePour(id))}
        onClick={(e) => {
          if (clicSupprime()) return;
          envoyer({ type: "cliquerPhoto", id, mode: e.shiftKey ? "plage" : (e.metaKey || e.ctrlKey) ? "ajout" : "simple" });
          majUi({ focus: id, zone: "photos" });
        }}
        onDoubleClick={() => { if (etat.selection.ids.length > 1) envoyer({ type: "viderSelection" }); majUi({ grand: true, vue: "une", focus: id, zone: "photos", loupeTri: false }); }}>
        {src ? <img src={src} alt="" decoding="async" draggable={false} /> : <span className="ed-indispo-mini">Indisponible</span>}
        <span className="ed-vg-cercle" role="checkbox" aria-checked={sel1}
          aria-label={(sel1 ? "Retirer de la sélection : " : "Ajouter à la sélection : ") + p.nom}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); e.preventDefault(); envoyer({ type: "cliquerPhoto", id, mode: "ajout" }); }} />
        {ro ? null : (
          <span className="ed-vg-gestes" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
            <span className="ed-vg-geste ed-vg-geste--k" role="button" tabIndex={-1} aria-label={`Garder : ${p.nom}`} title="Garder · P"
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); marquerTri(c, "choisie", id); }} dangerouslySetInnerHTML={{ __html: ETOILE }} />
            <span className="ed-vg-geste ed-vg-geste--x" role="button" tabIndex={-1} aria-label={`Écarter : ${p.nom}`} title="Écarter · X"
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); marquerTri(c, "ecartee", id); }} dangerouslySetInnerHTML={{ __html: CROIX }} />
          </span>
        )}
        <span className="ed-vg-rep ed-vg-rep--h">
          {cc ? <span className="ed-rep ed-rep--rond ed-rep--cc" title="Coup de cœur" dangerouslySetInnerHTML={{ __html: ETINCELLE }} />
            : choisies.has(id) ? <span className="ed-rep ed-rep--rond ed-rep--choisie" title="Gardée" dangerouslySetInnerHTML={{ __html: ETOILE }} />
            : re ? <span className="ed-rep ed-rep--rond ed-rep--reserve" title="Réserve" dangerouslySetInnerHTML={{ __html: DEMI }} /> : null}
          {p.coeur ? <span className="ed-rep ed-rep--rond ed-rep--coeur" title="Cœur du client" dangerouslySetInnerHTML={{ __html: COEUR }} /> : null}
          {p.signalee ? <span className="ed-rep ed-rep--drapeau" aria-hidden="true">!</span> : null}
          {etqVignette(id).map((t) => <span key={t} className="ed-rep ed-rep--etq">{t}</span>)}
          {mav.map((k) => <span key={k} className="ed-rep ed-rep--ia" title={`Proposée en ${MOT_ROLE[k].toLowerCase()} · ${pia?.role?.raison ?? ""}`}>{MOT_MAV[k]}</span>)}
          {aGarder ? <span className="ed-rep ed-rep--rond ed-rep--propose" title={`La machine la garderait : ${rafaleIA.get(id)?.pourquoi ?? ""}`} dangerouslySetInnerHTML={{ __html: ETOILE }} /> : null}
        </span>
        <span className="ed-vg-rep ed-vg-rep--b">
          {nums?.length ? (
            <span className="ed-rep ed-rep--posee" role="button" tabIndex={-1} title={n > 1 ? `Posée ${n} fois : voir où` : nums[0] === 0 ? "Sur la couverture" : `Sur la planche ${nums[0]}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation(); e.preventDefault();
                if (n > 1) { const b = e.currentTarget.getBoundingClientRect(); setOu(ou?.id === id ? null : { id, x: b.left, y: b.bottom + 4 }); }
                else envoyer({ type: "naviguer", plancheId: nums[0] === 0 ? ID_COUVERTURE : etat.magazine.planches[nums[0] - 1].id });
              }}>
              <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><rect x="1" y="2" width="4.5" height="8" rx=".8" /><rect x="6.5" y="2" width="4.5" height="8" rx=".8" /></svg>
              {nums[0] === 0 ? "C" : nums[0]}{n > 1 ? ` ×${n}` : ""}
            </span>
          ) : null}
          {ec ? <span className="ed-rep ed-rep--ecartee">Écartée</span> : null}
          {hes.ouvertes.has(id) ? <span className="ed-rep ed-rep--hes" title="Derrière une photo posée : on hésite">Hésitation</span>
            : hes.delaissees.has(id) ? <span className="ed-rep ed-rep--hes-v" title="Hésitation tranchée contre elle">Hésitée</span> : null}
          {p.autresMagazines.length ? <span className="ed-rep ed-rep--mag">Mag. {p.autresMagazines[0]}</span> : null}
          {p.nouvelle ? <span className="ed-rep ed-rep--neuve">Nouvelle</span> : null}
          {rep.bassesDef.has(id) ? <span className="ed-rep ed-rep--basse">Basse déf.</span> : null}
          {capIA ? (
            <span className={cls("ed-rep", "ed-rep--tag", "ed-rep--tag-capture", !capIA.utile && "ed-rep--inutile")} title={`${MOT_CAPTURE[capIA.type]}${capIA.utile ? "" : " · inutile"} : ${capIA.dit}`}>{MOT_CAPTURE[capIA.type]}</span>
          ) : null}
          {/* 17/11 (R193) : le rôle et le sujet lus par « Lire les photos », un clic les corrige (R194) */}
          <TagsLus id={id} p={pia} />
          {tagsVignette.map((t) => (

            <span key={t} className={cls("ed-rep", "ed-rep--tag", `ed-rep--tag-${t}`)} title={`${MOT_TAG[t].mot} · règle ${MOT_TAG[t].regle} · une remarque, jamais une exclusion`}>{MOT_TAG[t].mot}</span>
          ))}
          {pile && ouvertes.has(id) && aAccepter && (aAccepter.garder.length || aAccepter.ecarter.length) ? (
            <span className="ed-rep ed-rep--accepter" role="button" tabIndex={-1}
              title={`Garder ${aAccepter.garder.length}, écarter ${aAccepter.ecarter.length} · ${rafIA?.pourquoi ?? ""}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); envoyer({ type: "accepterRafale", tete: id }); }}>
              ✓ Accepter
            </span>
          ) : null}
          {piles.has(id) ? (
            <span className={cls("ed-rep ed-rep--pile", ouvertes.has(id) && "ed-rep--pile-ouverte")} role="button" tabIndex={-1}
              title={rafIA ? `Rafale : ${rafIA.photos.length} photos, la machine en garde ${rafIA.garder.length} (${MOT_USAGE[rafIA.usage]}) · ${rafIA.pourquoi} · ${ouvertes.has(id) ? "Refermer" : "Ouvrir"}`
                : `${piles.get(id)!.raison === "rafale" ? "Rafale" : "Doublons"} : ${piles.get(id)!.autres.length} autre${piles.get(id)!.autres.length > 1 ? "s" : ""}, la plus nette dessus. ${ouvertes.has(id) ? "Refermer" : "Ouvrir"}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); envoyer({ type: "basculerPile", tete: id }); }}>
              {ouvertes.has(id) ? "−" : "+"}{piles.get(id)!.autres.length}
            </span>
          ) : sousP.has(id) ? <span className="ed-rep ed-rep--sous">{piles.get(sousP.get(id)!)?.raison === "rafale" ? "Rafale" : "Doublon"}</span> : null}
        </span>
      </button>
    );
  };

  return (
    <aside className={cls("ed-ph", grand && "ed-ph--grand", cibleBib && "ed-ph--cible")} style={{ "--ph-l": `${largeur}px` } as React.CSSProperties} aria-label="Photos"
      onPointerDown={() => { if (ui.zone !== "photos") majUi({ zone: "photos" }); }}
      onClick={() => { if (menu && menu.startsWith("ph-")) majUi({ menu: null }); }} {...glisserFichiers}>
      <div className="ed-ph-tete">
        {grand ? (
          <button type="button" className="ed-sortir" title="Revenir à la mise en page · G" onClick={() => majUi({ grand: false, vue: "grille", loupeTri: false, bulle: null, doubles: false, doublesFlash: false })}>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4l-6 6 6 6" /></svg>Mise en page
          </button>
        ) : <h2>Photos</h2>}
        {grand ? <><span className="ed-sep" aria-hidden="true" /><OngletsTri /></> : null}
        <span className="ed-esp" />
        {/* refonte UX (04/12) : en tête, « + » (importer) et « ⋯ » ; premier jet, lecture, composition et taille des vignettes vivent dans « ⋯ ».
            Le menu reste MONTÉ (caché) : les feuilles qu'ouvrent ces boutons gardent leur état quand il se ferme. Le tri plein écran ne change pas. */}
        {imp ? (
          <>
            <input ref={choix} type="file" accept="image/*" multiple hidden
              onChange={(e) => { const l = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ""; imp.importer(l); }} />
            <button type="button" className={grand ? "ed-bt" : "ed-ico ed-ph-plus"} disabled={!!imp.enCours} title="Importer des photos" aria-label="Importer des photos" onClick={() => choix.current?.click()}>
              {imp.enCours ? `${imp.enCours.fait} / ${imp.enCours.total}` : grand ? "Importer" : "+"}
            </button>
          </>
        ) : null}
        {grand ? (
          <>
            {imp ? <BoutonPremierJet /> : null}
            <BoutonLireLesPhotos />
            <BoutonComposer />
            <BoutonEtapes />
            <PaletteTri /><JaugeTri />
          </>
        ) : (
          <span className="ed-ancre">
            <button type="button" className="ed-ico" aria-haspopup="menu" aria-expanded={menu === "ph-plus"} title="Premier jet, lecture, composition, taille" aria-label="Plus" onClick={ouvrirMenu("ph-plus")}>⋯</button>
            <div className="ed-menu ed-ph-menu" role="menu" aria-label="Photos" hidden={menu !== "ph-plus"} onClick={(e) => e.stopPropagation()}>
              {imp ? <BoutonPremierJet /> : null}
              <BoutonLireLesPhotos />
              <BoutonComposer />
            <BoutonEtapes />
              <span className="ed-menu-t">Vignettes</span>
              <span className="ed-seg" role="group" aria-label="Taille des vignettes">
                {(["S", "M", "L"] as const).map((t) => (
                  <button key={t} type="button" aria-pressed={f.taille === t} onClick={() => filtrer({ taille: t })}>{t}</button>
                ))}
              </span>
            </div>
          </span>
        )}
        <BoutonsTri />
        {grand ? null : <button type="button" className="ed-ico" aria-label="Replier les photos" title="Replier les photos · P" onClick={() => envoyer({ type: "panneau", ouvert: false })}>{Ico.replier}</button>}
      </div>
      {grand ? null : <VuesBarre />}
      {grand ? null : <div className="ed-ph-jauge"><JaugeTri /><span className="ed-ph-jauge-pied"><PaletteTri /></span></div>}
      <div className="ed-ph-outils" hidden={grand}>
        <label className="ed-recherche">{Ico.loupe}
          <input type="search" placeholder="Rechercher" aria-label="Rechercher une photo" value={f.recherche} onChange={(e) => filtrer({ recherche: e.currentTarget.value })} />
        </label>
        <span className="ed-ancre">
          <button type="button" className={cls("ed-filtre", actifs.length > 0 && "ed-filtre--actif")} aria-haspopup="menu" aria-expanded={menu === "ph-f"} onClick={ouvrirMenu("ph-f")}>
            Filtres{actifs.length ? ` · ${actifs.length}` : ""} {Ico.bas}
          </button>
          {menu === "ph-f" ? (
            <div className="ed-menu ed-menu--haut" role="menu" onClick={(e) => e.stopPropagation()}>
              <span className="ed-menu-t">Statut</span>
              {Object.entries(STATUTS).map(([v, l]) => (
                <button key={v} type="button" role="menuitemradio" aria-checked={f.statut === v} onClick={() => filtrer({ statut: v as Filtres["statut"] })}>{l}</button>
              ))}
              {personnes.length > 1 ? (
                <>
                  <hr /><span className="ed-menu-t">Personne</span>
                  {personnes.map((x) => <button key={x} type="button" role="menuitemcheckbox" aria-checked={f.personnes.includes(x)} onClick={() => bascule("personnes", x)}>{x}</button>)}
                </>
              ) : null}
              {[...cat.values()].some((p) => p.type !== "responsable") ? (
                <>
                  <hr /><span className="ed-menu-t">Dépôt</span>
                  {(Object.entries(TYPES) as [keyof typeof TYPES, string][]).map(([v, l]) => <button key={v} type="button" role="menuitemcheckbox" aria-checked={f.types.includes(v)} onClick={() => bascule("types", v)}>{l}</button>)}
                </>
              ) : null}
              {[...cat.values()].some((p) => p.coeur) ? (
                <>
                  <hr />
                  <button type="button" role="menuitemcheckbox" aria-checked={f.coeur} onClick={() => filtrer({ coeur: !f.coeur })}>♥ Sélection</button>
                </>
              ) : null}
              {etat.lecture.mesurees ? (
                <>
                  <hr /><span className="ed-menu-t">Ce que la machine a vu</span>
                  {TAGS.filter((t) => nTags[t] > 0).map((t) => (
                    <button key={t} type="button" role="menuitemradio" aria-checked={f.lecture === t} title={`Règle ${MOT_TAG[t].regle}`}
                      onClick={() => filtrer({ lecture: f.lecture === t ? "" : t })}>{MOT_TAG[t].mot} <span className="ed-menu-n">{nTags[t]}</span></button>
                  ))}
                  {TAGS.every((t) => !nTags[t]) ? <span className="ed-menu-vide">Rien de remarquable</span> : null}
                </>
              ) : null}
              {ia ? (
                <>
                  {TAGS_MAV.some((t) => nIA.get(t)) ? <><hr /><span className="ed-menu-t">Mises en avant</span></> : null}
                  {TAGS_IA.filter((t) => TAGS_MAV.includes(t) && nIA.get(t)).map((t) => (
                    <button key={t} type="button" role="menuitemradio" aria-checked={f.lecture === t} title={`Règle ${MOT_TAG_IA[t].regle}`}
                      onClick={() => filtrer({ lecture: f.lecture === t ? "" : t })}>{MOT_TAG_IA[t].mot} <span className="ed-menu-n">{nIA.get(t)}</span></button>
                  ))}
                  <hr /><span className="ed-menu-t">Lecture IA</span>
                  {TAGS_IA.filter((t) => !TAGS_MAV.includes(t) && nIA.get(t)).map((t) => (
                    <button key={t} type="button" role="menuitemradio" aria-checked={f.lecture === t} title={`Règle ${MOT_TAG_IA[t].regle}`}
                      onClick={() => filtrer({ lecture: f.lecture === t ? "" : t })}>{MOT_TAG_IA[t].mot} <span className="ed-menu-n">{nIA.get(t)}</span></button>
                  ))}
                </>
              ) : null}
              <hr /><span className="ed-menu-t">Orientation</span>
              {(Object.entries(ORIENT) as [keyof typeof ORIENT, string][]).map(([v, l]) => <button key={v} type="button" role="menuitemcheckbox" aria-checked={f.orientations.includes(v)} onClick={() => bascule("orientations", v)}>{l}</button>)}
              {[...cat.values()].some((p) => p.signalee) ? (
                <>
                  <hr />
                  <button type="button" role="menuitemcheckbox" aria-checked={f.montrerSignalees} onClick={() => filtrer({ montrerSignalees: !f.montrerSignalees })}>Montrer « à ne pas publier »</button>
                </>
              ) : null}
            </div>
          ) : null}
        </span>
        <span className="ed-ancre">
          <button type="button" className="ed-filtre" aria-haspopup="menu" aria-expanded={menu === "ph-t"} onClick={ouvrirMenu("ph-t")}>Ordre {Ico.bas}</button>
          {menu === "ph-t" ? (
            <div className="ed-menu" role="menu" onClick={(e) => e.stopPropagation()}>
              {([["date", "Date de prise"], ["nom", "Nom"], ["personne", "Personne"]] as const).map(([v, l]) => (
                <button key={v} type="button" role="menuitemradio" aria-checked={f.tri === v} onClick={() => { majUi({ menu: null }); filtrer({ tri: v }); }}>{l}</button>
              ))}
            </div>
          ) : null}
        </span>
        <span className="ed-ancre">
          <button type="button" className="ed-filtre" aria-haspopup="menu" aria-expanded={menu === "ph-g"} onClick={ouvrirMenu("ph-g")}>Grouper {Ico.bas}</button>
          {menu === "ph-g" ? (
            <div className="ed-menu ed-menu--droite" role="menu" onClick={(e) => e.stopPropagation()}>
              {([["jour", "Jour"], ["moment", "Moment"], ["lieu", "Lieu"], ...(ia?.groupes.length || f.groupe === "ia" ? [["ia", "Groupes"]] as const : []), ...(plusieursPersonnes ? [["personne", "Personne"], ["type", "Dépôt"]] as const : []), ["aucun", "Aucun"]] as const).map(([v, l]) => (
                <button key={v} type="button" role="menuitemradio" aria-checked={f.groupe === v} onClick={() => { majUi({ menu: null }); filtrer({ groupe: v }); }}>{l}</button>
              ))}
            </div>
          ) : null}
        </span>
      </div>
      {actifs.length ? (
        <div className="ed-ph-actifs">
          {actifs.map(([l, fn]) => (
            <button key={l} type="button" className="ed-filtre ed-filtre--actif" aria-label={`Retirer le filtre ${l}`} onClick={fn}>{l} <span aria-hidden="true">×</span></button>
          ))}
          <button type="button" className="ed-lien" onClick={() => envoyer({ type: "effacerFiltres" })}>Tout effacer</button>
        </div>
      ) : null}
      {sel.length ? <BandeSelection flottante={grand} /> : null}
      <div className={cls("ed-ph-corps", cote.length > 0 && "ed-ph-corps--cote")}>
      <div ref={grille} className={cls("ed-grille", sel.length > 0 && "ed-grille--sel", etat.glisser?.survol?.type === "tri" && etat.glisser.survol.zone === "jeu" && "ed-grille--cible")} tabIndex={-1} data-tri-zone={enTour ? "jeu" : undefined}
        onScroll={(e) => { setScroll(e.currentTarget.scrollTop); setOu(null); }}
        onClick={(e) => { if (!(e.target as HTMLElement).closest(".ed-vg") && sel.length && !clicSupprime()) envoyer({ type: "viderSelection" }); }}>
        {gColle ? <div className="ed-groupe ed-groupe--colle">{titreGroupe(gColle.lib, gColle.n, gColle.ids, gColle.cle)}{poserGroupe(gColle.ids, gColle.cle)}</div> : null}
        {!vis.length ? (
          <div className="ed-ph-vide">
            <span>{imp && !cpt.total ? "Glissez vos photos ici" : f.marque === "a_trier" && cpt.total ? "Tout est trié" : "Aucune photo"}</span>
            {imp && !cpt.total ? <button type="button" className="ed-bt" onClick={() => choix.current?.click()}>Importer</button> : null}
            {actifs.length ? <button type="button" className="ed-bt" onClick={() => envoyer({ type: "effacerFiltres" })}>Tout effacer</button> : null}
          </div>
        ) : null}
        <div className="ed-grille-haut" style={{ height: total }}>
          {vues.map((r) => r.type === "g" ? (
            <div key={`g${r.y}`} className="ed-groupe" style={{ top: r.y }}>{titreGroupe(r.lib, r.n, r.ids, r.cle)}{poserGroupe(r.ids, r.cle)}</div>
          ) : r.type === "j" ? (
            <div key={`j${r.y}`} className="ed-rangee ed-rangee--j" style={{ top: r.y, height: r.h }}>
              {r.items.map((x) => vignette(x.id, x.l, Math.round(r.h)))}
            </div>
          ) : (
            <div key={`r${r.y}`} className="ed-rangee" style={{ top: r.y, gridTemplateColumns: `repeat(${cols}, ${cell}px)` }}>
              {r.ids.map((id) => vignette(id, cell, cell))}
            </div>
          ))}
        </div>
      </div>
      {enTour ? <ACote ids={cote} grand={grand} sourcePour={sourcePour} /> : null}
      </div>
      {ou ? (
        <>
          <div className="ed-ou-fond" onClick={() => setOu(null)} />
          <div className="ed-menu ed-ou" role="menu" style={{ left: ou.x, top: ou.y }}>
            {emplacements(etat, ou.id).map((x) => (
              <button key={`${x.ref.plancheId}${x.ref.cible}${x.ref.index}`} type="button" role="menuitem"
                onClick={() => { setOu(null); envoyer({ type: "naviguer", plancheId: x.ref.plancheId }); envoyer({ type: "activerCadre", ref: x.ref }); }}>
                {x.numero === 0 ? "Couverture" : `Planche ${x.numero}`}<span>{x.numero === 0 ? x.pages : `p. ${x.pages}`}</span>
              </button>
            ))}
          </div>
        </>
      ) : null}
      {cibleBib ? <div className="ed-ph-retirer">{depose ? "Lâcher pour importer" : "Lâcher pour retirer"}</div> : null}
      {imp?.bilan ? <div className="ed-ph-bilan" role="status">{imp.bilan}</div> : null}
      {grand ? (
        <>
          {/* le tiroir des doubles : fermé pendant le tri, ouvert par D ou un instant après Poser / N */}
          <div className={cls("ed-ph-bas", (ui.doubles || ui.doublesFlash) && "ed-ph-bas--ouvert")}><CheminDeFer /></div>
          <div className={cls("ed-ph-toast", (ui.doubles || ui.doublesFlash) && "ed-ph-toast--haut")}><Toast /></div>
        </>
      ) : null}
      <Tri />
      <BullesTri />
      {grand ? null : (
        <div className="ed-poignee" role="separator" aria-orientation="vertical" aria-label="Largeur des photos" tabIndex={0}
          onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); envoyer({ type: "panneau", largeur: largeur + (e.key === "ArrowRight" ? 24 : -24) }); } }}
          onPointerDown={(e) => {
            e.preventDefault();
            const x0 = e.clientX, l0 = largeur;
            const mv = (ev: PointerEvent) => envoyer({ type: "panneau", largeur: Math.min(560, l0 + ev.clientX - x0) });
            const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
            window.addEventListener("pointermove", mv);
            window.addEventListener("pointerup", up);
          }} />
      )}
    </aside>
  );
}

/* La colonne « À côté » (05/11) : au tour ① les écartées, au ② la réserve aussi, au ③ tout ce qui n'est pas gardé.
   Chaque photo garde la couleur de sa marque ; on la reglisse dans la grille (ou ↩) pour la remettre en jeu, et on glisse
   une photo de la grille ici pour la mettre de côté. En plein écran une colonne à droite, en bande étroite une rangée en bas. */
const PHRASE_COTE: Record<TourTri, string> = { ecarter: "Les écartées", retenues: "Écartées et réserve", choisies: "Pas gardées" };
function ACote({ ids, grand, sourcePour }: { ids: string[]; grand: boolean; sourcePour: (id: string) => SourceGlisser }) {
  const c = useEd();
  const { etat, envoyer, adresses, commencerAppui, clicSupprime, lectureSeule: ro } = c;
  const tour = etat.filtres.marque;
  if (!estTour(tour)) return null;
  const sv = etat.glisser?.survol;
  const remettre = (id: string) => envoyer({ type: "deposer", source: { type: "bibliotheque", ids: [id] }, cible: { type: "tri", zone: "jeu" } });
  return (
    <section className={cls("ed-ac", grand ? "ed-ac--colonne" : "ed-ac--rangee", sv?.type === "tri" && sv.zone === "cote" && "ed-ac--cible")} data-tri-zone="cote" aria-label="À côté">
      <h3>À côté<b>{ids.length.toLocaleString("fr-FR")}</b><span>{PHRASE_COTE[tour]}</span></h3>
      {ids.length ? (
        <div className="ed-ac-grille">
          {(grand ? aCoteParJour(etat) : [{ cle: "", libelle: "", ids }]).flatMap((g) => [
            g.libelle ? <h4 key={`j-${g.cle}`} className="ed-ac-jour">{g.libelle}<b>{g.ids.length}</b></h4> : null,
            ...g.ids.map((id) => {
            const p = etat.catalogue.get(id);
            if (!p) return null;
            const mk = marqueDe(etat.magazine, id);
            const src = vignetteDe(adresses.get(id));
            const quand = quandPhoto(p);
            return (
              <span key={id} className={cls("ed-ac-v", mk && `ed-ac-v--${mk}`)} title={`${quand}\n${p.nom}`}
                onPointerDown={ro ? undefined : (e) => commencerAppui(e, sourcePour(id))}
                onDoubleClick={() => c.majUi({ grand: true, vue: "une", focus: id, zone: "photos", loupeTri: false })}>
                {src ? <img src={src} alt="" loading="lazy" decoding="async" draggable={false} /> : <i className="ed-indispo-mini">Indisponible</i>}
                {grand ? <span className="ed-ac-quand" aria-hidden="true">{quand}</span> : null}
                {ro ? null : (
                  <button type="button" className="ed-ac-remettre" aria-label={`Remettre en jeu : ${p.nom}`} title="Remettre en jeu"
                    onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); if (!clicSupprime()) remettre(id); }}>↩</button>
                )}
              </span>
            );
          })])}
        </div>
      ) : <p className="ed-ac-vide">Glisser ici pour mettre de côté</p>}
    </section>
  );
}

/* La bande de sélection, collée en haut du panneau : toujours à l'écran pendant le défilement et le glisser.
   Les photos que les filtres cachent y restent, marquées « masquée ». On glisse depuis elle : tout part. */
function BandeSelection({ flottante }: { flottante: boolean }) {
  const c = useEd();
  const { etat, envoyer, adresses, commencerAppui, lectureSeule } = c;
  const ids = selectionOrdonnee(etat);
  const masq = new Set(selectionMasquee(etat));
  const n = ids.length;
  const marque = (m: Marque, court?: boolean) => (
    <button type="button" className={`ed-sb ed-sb--${m}`} title={`${MARQUE_UI[m].verbe} · ${MARQUE_UI[m].touche}`} aria-label={MARQUE_UI[m].verbe} onClick={() => marquerTri(c, m)}>
      <span dangerouslySetInnerHTML={{ __html: MARQUE_UI[m].svg }} />{court ? null : MARQUE_UI[m].verbe}
    </button>
  );
  const gestes = lectureSeule ? null : (
    <>
      {marque("ecartee", !flottante)}{marque("reserve", !flottante)}{marque("choisie", !flottante)}{marque("coupDeCoeur", !flottante)}
      <span className="ed-sb-sep" aria-hidden="true" />
      {n >= 2 ? <button type="button" className="ed-sb" title="Comparer · C" onClick={() => ouvrirComparaison(c)}>Comparer</button> : null}
      <button type="button" className="ed-sb ed-sb--plein" title="Poser sur la double · Entrée" onClick={() => poserTri(c)}>Poser</button>
      <button type="button" className="ed-sb" title="Nouvelle double page · N" onClick={() => nouvelleDouble(c)}>{flottante ? "Nouvelle double" : "+ Double"}</button>
    </>
  );
  const fermer = (
    <button type="button" className="ed-sb-x" aria-label="Tout désélectionner" title="Tout désélectionner · Échap" onClick={() => envoyer({ type: "viderSelection" })} dangerouslySetInnerHTML={{ __html: CROIX }} />
  );
  /* plein écran : une barre flottante, en bas, de vrais boutons ; les photos sélectionnées se voient déjà dans la grille */
  if (flottante) {
    return (
      <div className="ed-sel-flot" role="region" aria-label="Sélection">
        <b>{n} sélectionnée{n > 1 ? "s" : ""}</b>
        {gestes}
        {fermer}
      </div>
    );
  }
  return (
    <div className="ed-sel" role="region" aria-label="Sélection">
      <div className="ed-sel-t">
        <b>{n} sélectionnée{n > 1 ? "s" : ""}</b>
        {masq.size ? <span>· {masq.size} masquée{masq.size > 1 ? "s" : ""}</span> : null}
        <span className="ed-esp" />
        {fermer}
      </div>
      {gestes ? <div className="ed-sel-gestes">{gestes}</div> : null}
      <div className="ed-sel-piste">
        {ids.map((id) => {
          const p = etat.catalogue.get(id);
          const m = masq.has(id);
          const src = vignetteDe(adresses.get(id));
          return (
            <span key={id} className={cls("ed-ps", m && "ed-ps--masquee")} title={(p ? p.nom : id) + (m ? " · masquée" : "")}
              onPointerDown={(e) => { if (!(e.target as HTMLElement).closest(".ed-ps-x")) commencerAppui(e, { type: "bibliotheque", ids: selectionOrdonnee(etat) }); }}>
              {src ? <img src={src} alt="" decoding="async" draggable={false} /> : null}
              {m ? <span className="ed-ps-m">masquée</span> : null}
              <button type="button" className="ed-ps-x" aria-label={`Retirer de la sélection : ${p ? p.nom : id}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); envoyer({ type: "cliquerPhoto", id, mode: "ajout" }); }}>×</button>
            </span>
          );
        })}
      </div>
    </div>
  );
}
