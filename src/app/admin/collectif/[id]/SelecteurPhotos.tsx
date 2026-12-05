"use client";

/* Choisir des photos de l'édition (proposition de style, lot 2 tranche 3, 01/12) : une fenêtre,
   une grille de vignettes, on touche pour retenir. Sert aux couvertures (trois au plus) et aux
   photos d'un temps du déroulé (six au plus).

   - Les photos viennent de `GET /api/admin/collectif/editions/[id]/mise-en-page/photos`, lue à
     l'OUVERTURE (jamais au montage de la fiche : une édition compte jusqu'à deux mille photos),
     par la carte qui garde la liste pour toutes les fenêtres suivantes.
   - Une photo « à ne pas publier » (`signalee`) est grisée : le serveur la refuse.
   - Les vignettes s'affichent par paquets (`PAQUET`) : un « Afficher la suite » plutôt que deux mille images.
   - Le portail dans `.eca-root`, comme `FenetreQrAtelier` : un panneau de verre emprisonnerait la fenêtre.
   - Échap ferme, le focus entre dans la fenêtre et revient où il était. Le choix s'applique à « Terminé »,
     fermer sans cela le laisse tel quel. */

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { PhotoEditionMep } from "@/app/admin/atelier/mise-en-page/typesPhotos";

export type PhotosEtat = { genre: "rien" } | { genre: "chargement" } | { genre: "ok"; photos: PhotoEditionMep[] } | { genre: "erreur"; texte: string };

const PAQUET = 120;
const rien = () => () => {};

export default function SelecteurPhotos({
  titre,
  max,
  choisies,
  photos,
  onRelire,
  onTermine,
  onFermer,
}: {
  titre: string;
  max: number;
  choisies: readonly string[];
  photos: PhotosEtat;
  onRelire: () => void;
  onTermine: (ids: string[]) => void;
  onFermer: () => void;
}) {
  const idTitre = useId();
  const client = useSyncExternalStore(rien, () => true, () => false);
  const fenetre = useRef<HTMLDivElement>(null);
  const [retenues, setRetenues] = useState<string[]>(() => [...choisies]);
  const [visibles, setVisibles] = useState(PAQUET);

  const fermer = useRef(onFermer);
  useEffect(() => {
    fermer.current = onFermer;
  });
  useEffect(() => {
    const avant = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    fenetre.current?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer.current();
    };
    window.addEventListener("keydown", touche);
    return () => {
      window.removeEventListener("keydown", touche);
      avant?.focus();
    };
  }, []);

  const pleine = retenues.length >= max;
  function basculer(id: string) {
    setRetenues((r) => (r.includes(id) ? r.filter((x) => x !== id) : r.length >= max ? r : [...r, id]));
  }

  const liste = photos.genre === "ok" ? photos.photos : [];

  const contenu = (
    <div className="eca-fen-voile" role="presentation" onClick={onFermer}>
      <div ref={fenetre} className="eca-fen eca-fen--large" role="dialog" aria-modal="true" aria-labelledby={idTitre} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="eca-fen-tete">
          <h2 className="eca-fen-titre" id={idTitre}>
            {titre}
          </h2>
          <button type="button" className="eca-fen-fermer" aria-label="Fermer" onClick={onFermer}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="eca-sous" aria-live="polite">
          {retenues.length} sur {max}
        </p>

        {photos.genre === "chargement" || photos.genre === "rien" ? <p className="eca-vide">Lecture des photos…</p> : null}
        {photos.genre === "erreur" ? (
          <p className="eca-message eca-message--erreur" role="alert">
            {photos.texte}{" "}
            <button type="button" className="eca-lien-texte" onClick={onRelire}>
              Réessayer
            </button>
          </p>
        ) : null}
        {photos.genre === "ok" && liste.length === 0 ? <p className="eca-vide">Aucune photo arrivée.</p> : null}

        {liste.length ? (
          <ul className="eca-ps-grille">
            {liste.slice(0, visibles).map((p, i) => {
              const prise = retenues.includes(p.id);
              const bloquee = p.signalee || (!prise && pleine);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    className={prise ? "eca-ps-photo eca-ps-photo--prise" : "eca-ps-photo"}
                    aria-pressed={prise}
                    disabled={bloquee}
                    title={p.signalee ? "À ne pas publier" : undefined}
                    aria-label={`Photo ${i + 1}${p.personne ? `, ${p.personne}` : ""}${p.signalee ? ", à ne pas publier" : ""}`}
                    onClick={() => basculer(p.id)}
                  >
                    {p.vignette ? <img src={p.vignette} alt="" loading="lazy" decoding="async" /> : <span className="eca-ps-sans">sans aperçu</span>}
                    {prise ? (
                      <span className="eca-ps-rang" aria-hidden="true">
                        {retenues.indexOf(p.id) + 1}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
        {liste.length > visibles ? (
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setVisibles((v) => v + PAQUET)}>
            Afficher la suite ({liste.length - visibles})
          </button>
        ) : null}

        <div className="eca-fen-gestes">
          <button type="button" className="adm-btn" onClick={() => onTermine(retenues)}>
            Terminé
          </button>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={onFermer}>
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
  const hote = client ? document.querySelector(".eca-root") : null;
  return hote ? createPortal(contenu, hote) : contenu;
}
