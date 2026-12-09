"use client";

/* La photo ouverte EN GRAND, côté participant (retours de Mathias du 09/12, simulation à 60).

   Toucher une photo de la grille l'ouvre ici, en plein écran, JAMAIS recadrée (`object-fit: contain`) :
   la vignette d'abord (déjà en cache), puis la version moyenne par-dessus dès qu'elle est arrivée
   (`grande`, ≈ 1 600 px, redessinée par le navigateur au dépôt : ni EXIF ni GPS ; l'original ne sort
   jamais par l'album, S6). Sans moyenne, la vignette reste seule.

   Supprimer se fait seulement ICI, comme sur l'iPhone : le bouton n'existe que pour une photo que la route
   dit `supprimable` (ce téléphone, cette personne, collecte ouverte). Le geste ouvre la feuille de
   confirmation d'`Album.tsx`, qui dit l'effet avant.

   Pourquoi pas `edition/_composants/Visionneuse.tsx` : c'est la visionneuse des DOCUMENTS de l'espace
   (devis, facture, PDF), avec « Télécharger » et « Ouvrir dans un onglet », posée par portail dans
   `.ec-contenu` et habillée par `espace.css`, que la page de dépôt ne charge pas. Ni `photos/Agrandir.tsx`,
   liée à la grille du responsable (favoris, personnes, filtres).

   Passer d'une photo à l'autre : balayer (le doigt), les flèches du clavier, ou les deux boutons à
   l'ordinateur. Échap, le geste « retour » et la croix ferment. */

import { useRef, useState } from "react";
import { useEchap } from "@/components/couche/useEchap";
import { useRetourFerme } from "@/components/couche/useRetourFerme";
import { useVerrouDefilement } from "@/components/couche/useVerrouDefilement";
import type { PhotoAlbum } from "./appels";
import { IcoCorbeille } from "./icones";

type Props = {
  photos: PhotoAlbum[];
  index: number;
  changer: (index: number) => void;
  fermer: () => void;
  /** Absent : rien ne se supprime d'ici (sans la migration, collecte close, pendant un envoi). */
  supprimer: ((photo: PhotoAlbum) => void) | null;
  /** La feuille de confirmation est ouverte au-dessus : Échap et « retour » sont à elle. */
  enPause: boolean;
};

/** Au-delà de ce glissement horizontal (px), le doigt change de photo. */
const SEUIL_BALAYAGE = 50;

export default function Regard({ photos, index, changer, fermer, supprimer, enPause }: Props) {
  const photo = photos[index] ?? null;
  const actif = Boolean(photo) && !enPause;
  useEchap(fermer, actif);
  useRetourFerme(fermer, Boolean(photo));
  useVerrouDefilement(Boolean(photo));
  /* La grande image est-elle arrivée ? (sinon la vignette reste visible dessous). */
  const [chargee, setChargee] = useState<string | null>(null);
  const depart = useRef<{ x: number; y: number } | null>(null);

  if (!photo) return null;
  const avant = index > 0 ? index - 1 : null;
  const apres = index < photos.length - 1 ? index + 1 : null;

  const clavier = (e: React.KeyboardEvent) => {
    if (enPause) return;
    if (e.key === "ArrowLeft" && avant !== null) changer(avant);
    if (e.key === "ArrowRight" && apres !== null) changer(apres);
  };

  return (
    <div className="ec-dp-vu" role="dialog" aria-modal="true" aria-label="Photo" tabIndex={-1} onKeyDown={clavier} ref={(n) => n?.focus()}>
      <div className="ec-dp-vu-haut">
        <button type="button" className="ec-dp-vu-rond" onClick={fermer} aria-label="Fermer">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {photo.prenom ? <span className="ec-dp-vu-qui">{photo.prenom}</span> : null}
      </div>

      <div
        className="ec-dp-vu-scene"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") depart.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const d = depart.current;
          depart.current = null;
          if (!d) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (Math.abs(dx) < SEUIL_BALAYAGE || Math.abs(dx) < Math.abs(dy)) return;
          if (dx < 0 && apres !== null) changer(apres);
          if (dx > 0 && avant !== null) changer(avant);
        }}
        onPointerCancel={() => {
          depart.current = null;
        }}
      >
        {photo.vignette ? <img key={`v-${photo.id}`} className="ec-dp-vu-img" src={photo.vignette} alt="" decoding="async" draggable={false} /> : <span className="ec-dp-vu-prep">En préparation</span>}
        {photo.grande ? (
          <img
            key={`g-${photo.id}`}
            className={`ec-dp-vu-img ec-dp-vu-img--grande${chargee === photo.id ? " on" : ""}`}
            src={photo.grande}
            alt=""
            decoding="async"
            draggable={false}
            onLoad={() => setChargee(photo.id)}
          />
        ) : null}
        {avant !== null ? (
          <button type="button" className="ec-dp-vu-fleche ec-dp-vu-fleche--avant" onClick={() => changer(avant)} aria-label="Photo précédente">
            ‹
          </button>
        ) : null}
        {apres !== null ? (
          <button type="button" className="ec-dp-vu-fleche ec-dp-vu-fleche--apres" onClick={() => changer(apres)} aria-label="Photo suivante">
            ›
          </button>
        ) : null}
      </div>

      <div className="ec-dp-vu-bas">
        {supprimer && photo.supprimable ? (
          <button type="button" className="ec-dp-vu-supprimer" onClick={() => supprimer(photo)}>
            <IcoCorbeille />
            Supprimer
          </button>
        ) : null}
      </div>
    </div>
  );
}
