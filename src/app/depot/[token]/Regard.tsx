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
   l'ordinateur. Échap, le geste « retour », la croix et (10/12) GLISSER VERS LE BAS ferment : la photo
   suit le doigt, le fond s'éclaircit, relâchée au-delà du seuil elle se ferme, sinon elle revient.

   Rapidité (10/12) : les versions moyennes des photos voisines (deux de chaque côté) se chargent dès
   qu'une photo est ouverte ; balayer montre alors la suivante sans attente. Les adresses sont stables
   une heure et gardées en cache par le navigateur (`signerLectureMoyenne`) : rien n'est chargé deux fois. */

import { useEn } from "./Langue";
import { useEffect, useRef, useState } from "react";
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
/** Au-delà de ce glissement vers le bas (px), la photo se ferme. */
const SEUIL_FERMER = 90;
/** Les voisines chargées d'avance, de chaque côté. */
const VOISINES = 2;

export default function Regard({ photos, index, changer, fermer, supprimer, enPause }: Props) {
  const en = useEn();
  const photo = photos[index] ?? null;
  const actif = Boolean(photo) && !enPause;
  useEchap(fermer, actif);
  useRetourFerme(fermer, Boolean(photo));
  useVerrouDefilement(Boolean(photo));
  /* La grande image est-elle arrivée ? (sinon la vignette reste visible dessous). */
  const [chargee, setChargee] = useState<string | null>(null);
  const depart = useRef<{ x: number; y: number; sens: "h" | "v" | null } | null>(null);
  /* Le glissement vers le bas en cours (px), `null` au repos. */
  const [tire, setTire] = useState<number | null>(null);

  /* Les voisines d'avance : un `Image()` suffit, le navigateur garde la réponse. */
  useEffect(() => {
    for (let d = -VOISINES; d <= VOISINES; d++) {
      const x = d === 0 ? null : photos[index + d];
      if (x?.grande) {
        const img = new Image();
        img.decoding = "async";
        img.src = x.grande;
      }
    }
  }, [photos, index]);

  if (!photo) return null;
  const avant = index > 0 ? index - 1 : null;
  const apres = index < photos.length - 1 ? index + 1 : null;

  const clavier = (e: React.KeyboardEvent) => {
    if (enPause) return;
    if (e.key === "ArrowLeft" && avant !== null) changer(avant);
    if (e.key === "ArrowRight" && apres !== null) changer(apres);
  };

  return (
    <div
      className="ec-dp-vu"
      role="dialog"
      aria-modal="true"
      aria-label="Photo"
      tabIndex={-1}
      onKeyDown={clavier}
      ref={(n) => n?.focus()}
      style={tire ? { backgroundColor: `color-mix(in srgb, var(--m-couleur-nuit-fond) ${Math.round(100 - Math.min(tire / 4, 60))}%, transparent)` } : undefined}
    >
      <div className="ec-dp-vu-haut">
        <button type="button" className="ec-dp-vu-rond" onClick={fermer} aria-label={en ? "Close" : "Fermer"}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {photo.prenom ? <span className="ec-dp-vu-qui">{photo.prenom}</span> : null}
      </div>

      <div
        className="ec-dp-vu-scene"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" && e.isPrimary) depart.current = { x: e.clientX, y: e.clientY, sens: null };
        }}
        onPointerMove={(e) => {
          const d = depart.current;
          if (!d || !e.isPrimary) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          /* Le sens se décide aux premiers 10 px, puis ne change plus. */
          if (!d.sens && Math.hypot(dx, dy) > 10) d.sens = Math.abs(dy) > Math.abs(dx) ? "v" : "h";
          if (d.sens === "v") setTire(Math.max(0, dy));
        }}
        onPointerUp={(e) => {
          const d = depart.current;
          depart.current = null;
          if (!d) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (d.sens === "v") {
            if (dy > SEUIL_FERMER) {
              fermer();
              return;
            }
            setTire(null);
            return;
          }
          if (Math.abs(dx) < SEUIL_BALAYAGE || Math.abs(dx) < Math.abs(dy)) return;
          if (dx < 0 && apres !== null) changer(apres);
          if (dx > 0 && avant !== null) changer(avant);
        }}
        onPointerCancel={() => {
          depart.current = null;
          setTire(null);
        }}
      >
        <div
          className={`ec-dp-vu-glisse${tire !== null ? " tire" : ""}`}
          style={tire ? { transform: `translateY(${tire}px) scale(${1 - Math.min(tire / 1500, 0.15)})` } : undefined}
        >
        {photo.vignette ? <img key={`v-${photo.id}`} className="ec-dp-vu-img" src={photo.vignette} alt="" decoding="async" draggable={false} /> : <span className="ec-dp-vu-prep">{en ? "Processing" : "En préparation"}</span>}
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
        </div>
        {avant !== null ? (
          <button type="button" className="ec-dp-vu-fleche ec-dp-vu-fleche--avant" onClick={() => changer(avant)} aria-label={en ? "Previous photo" : "Photo précédente"}>
            ‹
          </button>
        ) : null}
        {apres !== null ? (
          <button type="button" className="ec-dp-vu-fleche ec-dp-vu-fleche--apres" onClick={() => changer(apres)} aria-label={en ? "Next photo" : "Photo suivante"}>
            ›
          </button>
        ) : null}
      </div>

      <div className="ec-dp-vu-bas">
        {supprimer && photo.supprimable ? (
          <button type="button" className="ec-dp-vu-supprimer" onClick={() => supprimer(photo)}>
            <IcoCorbeille />
            {en ? "Delete" : "Supprimer"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
