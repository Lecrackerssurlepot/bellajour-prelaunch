"use client";

import { useCallback, useEffect, useState } from "react";
import { chargerCatalogue, type ResultatCatalogue, type SourceCatalogue } from "./chargerCatalogue";
import type { Projet } from "@/lib/mise-en-page/editeur";
import { cls, type Import } from "./contexte";
import EditeurMagazine from "./EditeurMagazine";
import { catalogueLibre, importerPhotos, liberer } from "./photosLocales";
import { cleLocale, type RattachementMep } from "./sauvegardeClient";

/**
 * L'éditeur d'un projet : il lit les photos (dossier d'un particulier ou édition), choisit le magazine (une
 * édition peut en porter plusieurs), puis ouvre `EditeurMagazine`. Une création libre lit ses photos importées
 * dans ce navigateur (`photosLocales.ts`) et en importe d'autres (bouton ou glisser des fichiers sur le panneau).
 */

export type CibleEditeur =
  | { type: "dossier"; token: string }
  | { type: "edition"; editionId: string }
  | { type: "libre"; id: string };

const RETOUR = { href: "/admin/atelier/mise-en-page", libelle: "Projets" };

export default function Editeur({ cible }: { cible: CibleEditeur }) {
  const [res, setRes] = useState<ResultatCatalogue | null>(null);
  const [essai, setEssai] = useState(0);
  const [rang, setRang] = useState(0);
  const [enCours, setEnCours] = useState<{ fait: number; total: number } | null>(null);
  const [bilan, setBilan] = useState<string | null>(null);
  const cleCible = cible.type === "dossier" ? cible.token : cible.type === "edition" ? cible.editionId : cible.id;

  useEffect(() => {
    if (cible.type === "libre") {
      let annule = false;
      void catalogueLibre(cible.id).then((r) => { if (!annule) setRes(r); });
      return () => { annule = true; liberer(); };
    }
    const c = new AbortController();
    const source: SourceCatalogue = cible.type === "dossier" ? { type: "dossier", token: cible.token } : { type: "edition", id: cible.editionId };
    void chargerCatalogue(source, c.signal).then((r) => { if (!c.signal.aborted) setRes(r); });
    return () => c.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cible.type, cleCible, essai]);

  const importer = useCallback((fichiers: File[]) => {
    if (cible.type !== "libre" || !fichiers.length) return;
    const id = cible.id;
    setBilan(null);
    void importerPhotos(id, fichiers, setEnCours).then(async (b) => {
      const r = await catalogueLibre(id);
      setRes(r);
      setEnCours(null);
      setBilan(b.refusees.length ? `${b.refusees.length} non lue${b.refusees.length > 1 ? "s" : ""} (HEIC ?)` : null);
    }, () => { setEnCours(null); setBilan("Import impossible"); });
  }, [cible]);

  const resultat = res;
  if (!resultat) {
    return (
      <div className="ed-racine ed-racine--attente" aria-busy="true" aria-live="polite">
        <span className="ed-sous">Chargement des photos</span>
      </div>
    );
  }
  if (!resultat.ok) {
    return (
      <div className="ed-racine ed-racine--attente">
        <div className="ed-erreur">
          <p>{resultat.message}</p>
          {resultat.raison === "reseau" || resultat.raison === "erreur" || resultat.raison === "lecture_incomplete" ? (
            <button type="button" className="adm-btn" onClick={() => { setRes(null); setEssai((n) => n + 1); }}>Réessayer</button>
          ) : null}
        </div>
      </div>
    );
  }

  const cat = resultat;
  const magazines = cat.magazines;
  /* Les deux drapeaux d'écran se lisent à part ; tout le reste de `cat.projet` EST le projet (jamais recopié champ par champ). */
  const { collecteOuverte, archive, ...infos } = cat.projet;
  let rattachement: RattachementMep;
  let source: SourceCatalogue;
  let projet: Projet;
  let suite: { href: string; mot: string };
  let cleId: string;
  if (cible.type === "dossier") {
    rattachement = { source: "particulier", numeroToken: cible.token };
    source = { type: "dossier", token: cible.token };
    projet = { ...infos, source: "particulier" };
    suite = { href: `/admin/atelier/${cible.token}`, mot: "Fichiers d'impression" };
    cleId = cible.token;
  } else if (cible.type === "edition") {
    const mag = magazines[Math.min(rang, magazines.length - 1)];
    if (!mag) {
      return <div className="ed-racine ed-racine--attente"><div className="ed-erreur"><p>Aucun magazine à composer.</p></div></div>;
    }
    rattachement = { source: "edition", editionId: cible.editionId, magazineId: mag.id };
    source = { type: "edition", id: cible.editionId, magazineId: mag.id };
    projet = { ...infos, source: "edition", nbPagesCible: null, finition: null };
    suite = { href: `/admin/collectif/${cible.editionId}`, mot: "Bon à tirer" };
    cleId = mag.id;
  } else {
    rattachement = { source: "libre" };
    source = { type: "dossier", token: "libre" };
    projet = { ...infos, source: "libre", nbPagesCible: null, finition: null };
    suite = { href: RETOUR.href, mot: "Mise en page" };
    cleId = cible.id;
  }
  const imp: Import | undefined = cible.type === "libre" ? { importer, enCours, bilan } : undefined;
  const cle = { cle: cleLocale(rattachement, cible.type === "libre" ? cible.id : undefined), rattachement, titre: projet.nom };
  const selecteur = magazines.length > 1 ? (
    <span className="ed-seg" role="group" aria-label="Magazine">
      {magazines.map((m, i) => (
        <button key={m.id} type="button" aria-pressed={i === rang} className={cls(i === rang && "ed-seg-actif")} onClick={() => setRang(i)}>{m.nom}</button>
      ))}
    </span>
  ) : null;

  return (
    <EditeurMagazine key={`${cible.type}:${cleId}`} catalogue={cat} source={source} cle={cle} projet={projet}
      archive={archive} collecteOuverte={collecteOuverte} retour={cible.type === "edition" ? { href: `/admin/collectif/${cible.editionId}`, libelle: "L\u2019édition" } : RETOUR} suite={suite} selecteur={selecteur} imp={imp} />
  );
}
