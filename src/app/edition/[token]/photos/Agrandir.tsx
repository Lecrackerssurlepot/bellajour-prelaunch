"use client";

/* Agrandir une photo (planche 7 du 22/10, « Photos, en plus simple »).

   - TÉLÉPHONE : plein écran. En haut, le retour (un rond, en haut à gauche, comme partout) et UNE ligne d'information,
     « Léa Martin · Bateau 1 · sam. 4 oct. », qui se touche pour voir toutes les photos de cette personne ; en bas, deux gestes,
     le CŒUR (favori ; toucher de nouveau le retire) et SUPPRIMER (la corbeille de 30 jours). On passe à la photo suivante en balayant,
     et toucher la photo masque les barres : les gestes qui existaient déjà. Plus de « Ma sélection », de « Ne pas publier », d'étoile
     en haut, de position « 3 sur 45 » ni de « Balayez pour passer » : les trois premiers étaient la même chose dite de trois façons.
   - ORDINATEUR : la visionneuse couvre la colonne de contenu, la photo au centre, les flèches de chaque côté, un panneau de verre à droite
     (qui, quel lien, quand, le fichier) et les deux mêmes gestes : le cœur et Supprimer.
   Comme les fenêtres, elle s'ouvre DANS `.ec-contenu`, par un portail : un panneau de verre (`backdrop-filter`) enfermerait ce qui est
   positionné dedans. La photo EN GRAND : la vignette (déjà en cache) tout de suite, puis la grande image par-dessus dès qu'elle est
   arrivée : la VERSION MOYENNE (≈ 1 600 px, quelques centaines de Ko, adresse stable gardée en cache, 5A du 26/10) quand la photo en a
   une, l'original sinon (photo d'avant, plus petite, ou migration 20261026 pas passée). L'original ne sert plus qu'au téléchargement
   et à l'impression. Le choix est fait par le serveur (`tuile`, grillePhotos.ts) : `grande` est déjà la bonne adresse.
   L'ancienne visionneuse (étoile, « Ne pas publier », doublon) est dans `archive/photos-simple-2026-10/Agrandir.tsx`.

   04/12 (planche « Regarder une photo »), TÉLÉPHONE seulement : le changement de photo n'est plus sec. La photo SUIT LE DOIGT, la voisine arrive à côté (une piste de
   trois photos, déplacée par `transform`), avec un retour élastique si le geste est trop court ; glisser vers le bas ferme en suivant le doigt ; pincer zoome,
   un double toucher zoome ou dézoome (photo zoomée, le doigt la déplace au lieu de changer de photo) ; une bande de vignettes en bas, dont la courante est
   plus large. Tout passe par les événements du pointeur (doigt et stylet : la souris garde ses flèches, son clavier et ses boutons), les `transform` sont posés
   à la main pendant le geste (aucun rendu par pixel), et `prefers-reduced-motion` coupe les glissements animés (la photo suit toujours le doigt). */

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useEchap } from "@/components/couche/useEchap";
import { useRetourFerme } from "@/components/couche/useRetourFerme";
import { useVerrouDefilement } from "@/components/couche/useVerrouDefilement";
import { DELAI_CORBEILLE_JOURS } from "@/lib/collectif/corbeille";
import { arriveeLongue, jourCourt, jourLong } from "./filtres";
import { ICONES, Trace, type Photo } from "./Grille";

const rien = () => () => {};

/** Le mouvement réduit demandé : les glissements animés deviennent immédiats (la photo suit toujours le doigt). */
const mouvementReduit = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const BORNE = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const ZOOM_MAX = 4;
const ZOOM_DOUBLE = 2.5;
/** L'écart entre deux photos de la piste (le même que dans `photos.css`). */
const ECART = 12;

type Zoom = { s: number; x: number; y: number };
type Geste = {
  pts: Map<number, { x: number; y: number }>;
  mode: "aucun" | "h" | "v" | "pan" | "pinch" | "fini";
  x0: number;
  y0: number;
  t0: number;
  z0: Zoom;
  d0: number;
  m0: { x: number; y: number };
  cible: EventTarget | null;
  bouge: boolean;
  tapT: number;
  tapX: number;
  tapY: number;
};

/** Poser un `transform` AVEC une transition, puis rendre la main (`fin`) à la fin de celle-ci ; sans mouvement, ou si la transition ne vient pas (onglet caché), tout de suite. */
function animer(el: HTMLElement | null, transform: string, fin?: () => void) {
  if (!el) {
    fin?.();
    return;
  }
  if (mouvementReduit()) {
    el.style.transition = "none";
    el.style.transform = transform;
    fin?.();
    return;
  }
  el.style.transition = "transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)";
  el.style.transform = transform;
  let fait = false;
  const fini = () => {
    if (fait) return;
    fait = true;
    el.removeEventListener("transitionend", surFin);
    window.clearTimeout(garde);
    fin?.();
  };
  const surFin = (e: TransitionEvent) => {
    if (e.target === el) fini();
  };
  const garde = window.setTimeout(fini, 340);
  el.addEventListener("transitionend", surFin);
}

/** Un cadre de photo : la vignette, et (la courante seulement) la grande image par-dessus dès qu'elle est arrivée. */
function Cadre({
  photo,
  courante,
  rapport,
  grandeArrivee,
  onRapport,
  onGrande,
}: {
  photo: Photo;
  courante: boolean;
  rapport: number | undefined;
  grandeArrivee: boolean;
  onRapport: (id: string, r: number) => void;
  onGrande: (id: string) => void;
}) {
  /* La grande image (moyenne, sinon original), seulement si elle n'est pas déjà la vignette (une photo sans vignette montre son original). */
  const grande = courante && photo.grande && photo.grande !== photo.vignette ? photo.grande : null;
  const unique = !photo.vignette && !courante ? photo.grande : null;
  return (
    <div className="ec-ag-cadre" style={{ "--ec-ag-r": String(rapport ?? 1.5) } as React.CSSProperties}>
      {photo.vignette ? (
        <img
          key={`v-${photo.id}`}
          className="ec-ag-img"
          src={photo.vignette}
          alt={grande || !courante ? "" : (photo.nom ?? "Photo")}
          decoding="async"
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth: l, naturalHeight: h } = e.currentTarget;
            if (l > 0 && h > 0 && !rapport) onRapport(photo.id, l / h);
          }}
        />
      ) : unique ? (
        <img
          key={`u-${photo.id}`}
          className="ec-ag-img"
          src={unique}
          alt=""
          decoding="async"
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth: l, naturalHeight: h } = e.currentTarget;
            if (l > 0 && h > 0 && !rapport) onRapport(photo.id, l / h);
          }}
        />
      ) : grande ? null : (
        <span className="ec-ag-sans">{photo.heic ? "HEIC · aperçu indisponible dans ce navigateur" : (photo.nom ?? "Photo")}</span>
      )}
      {grande ? (
        <img
          key={`g-${photo.id}`}
          className={grandeArrivee ? "ec-ag-img ec-ag-img--grande ec-ag-img--la" : "ec-ag-img ec-ag-img--grande"}
          src={grande}
          alt={photo.nom ?? "Photo"}
          decoding="async"
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth: l, naturalHeight: h } = e.currentTarget;
            if (l > 0 && h > 0) onRapport(photo.id, l / h);
            onGrande(photo.id);
          }}
        />
      ) : null}
    </div>
  );
}

type Props = {
  photo: Photo;
  /** Sa place dans la vue (1 pour la première) et le nombre de photos de la vue, s'il est connu. */
  position: number;
  total: number | null;
  /** Ce que la vue montre : « Bateau 1 », « Toutes les photos ». */
  contexte: string;
  qui: string;
  initiales: string;
  /** La photo vient de l'atelier : son rond est l'icône du site, pas des initiales (09/12). */
  deLAtelier?: boolean;
  lien: string | null;
  /** « Voir ses photos » : toutes les photos de cette personne dans la grille ; `null` quand ce n'est pas une personne (l'atelier). */
  voirSes: { libelle: string; faire: () => void } | null;
  ecrire: boolean;
  /** Les photos voisines de la vue (déjà chargées) : la piste du balayage les montre à côté de la courante. */
  precedente: Photo | null;
  suivante: Photo | null;
  /** La bande de vignettes (téléphone) : quelques photos autour de la courante, dans l'ordre de la vue, et le saut vers l'une d'elles. */
  bande: Photo[];
  onAller: (id: string) => void;
  onPrecedente: (() => void) | null;
  onSuivante: (() => void) | null;
  onFermer: () => void;
  /** Le cœur : pose, ou retire s'il est déjà posé. */
  onCoeur: () => void;
  /** Mettre à la corbeille (le responsable seul) : absent, le bouton ne s'affiche pas. */
  onSupprimer?: () => void;
  /** Un geste est en route : les boutons attendent. */
  occupe?: boolean;
};

export default function Agrandir(a: Props) {
  const client = useSyncExternalStore(rien, () => true, () => false);
  const boite = useRef<HTMLDivElement>(null);
  /* La piste (les trois photos côte à côte, qu'on déplace), la photo courante et son zoom, la bande de vignettes. */
  const piste = useRef<HTMLDivElement>(null);
  const zoomEl = useRef<HTMLDivElement>(null);
  const bande = useRef<HTMLDivElement>(null);
  const zoom = useRef<Zoom>({ s: 1, x: 0, y: 0 });
  const geste = useRef<Geste>({ pts: new Map(), mode: "fini", x0: 0, y0: 0, t0: 0, z0: { s: 1, x: 0, y: 0 }, d0: 1, m0: { x: 0, y: 0 }, cible: null, bouge: false, tapT: 0, tapX: 0, tapY: 0 });
  const [nu, setNu] = useState(false);
  /* Le rapport largeur / hauteur de chaque photo, lu à son chargement : le cadre prend la forme de la photo. */
  const [rapports, setRapports] = useState<Record<string, number>>({});
  /* Les grandes images arrivées (moyenne ou original) : elles couvrent leur vignette. */
  const [grandes, setGrandes] = useState<Record<string, boolean>>({});
  const fns = useRef(a);
  useRetourFerme(a.onFermer);
  useEchap(a.onFermer);
  /* Au téléphone, la page derrière ne défile pas sous le doigt pendant qu'on regarde une photo. */
  useVerrouDefilement();
  useEffect(() => {
    fns.current = a;
  });

  /* Le clavier : flèches et Échap ; le focus entre dans la visionneuse et revient où il était. */
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    boite.current?.focus({ preventScroll: true });
    function touche(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      if (e.key === "ArrowLeft") fns.current.onPrecedente?.();
      else if (e.key === "ArrowRight") fns.current.onSuivante?.();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", touche);
    return () => {
      window.removeEventListener("keydown", touche);
      avant?.focus?.({ preventScroll: true });
    };
  }, []);

  /* Les deux voisines se chargent d'avance : passer est immédiat. */
  const precedenteSrc = a.precedente ? (a.precedente.grande ?? a.precedente.vignette) : null;
  const suivanteSrc = a.suivante ? (a.suivante.grande ?? a.suivante.vignette) : null;
  useEffect(() => {
    for (const src of [precedenteSrc, suivanteSrc]) {
      if (!src) continue;
      const im = new Image();
      im.src = src;
    }
  }, [precedenteSrc, suivanteSrc]);

  /* Une autre photo est arrivée : la piste, le zoom et le fond reprennent leur place AVANT la peinture (la voisine devenue courante est déjà là, sans saut). */
  const idCourant = a.photo.id;
  useLayoutEffect(() => {
    const el = piste.current;
    if (el) {
      el.style.transition = "none";
      el.style.transform = "";
    }
    if (boite.current) boite.current.style.opacity = "";
    zoom.current = { s: 1, x: 0, y: 0 };
    const z = zoomEl.current;
    if (z) {
      z.style.transition = "none";
      z.style.transform = "";
    }
  }, [idCourant]);

  /* La bande : la vignette courante au centre. */
  useEffect(() => {
    const b = bande.current;
    const c = b?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!b || !c) return;
    b.scrollTo({ left: c.offsetLeft - (b.clientWidth - c.offsetWidth) / 2, behavior: mouvementReduit() ? "auto" : "smooth" });
  }, [idCourant]);

  /* ── Les gestes du téléphone (doigt et stylet seulement) ── */
  const largeur = () => piste.current?.parentElement?.clientWidth ?? window.innerWidth;
  const hauteur = () => piste.current?.parentElement?.clientHeight ?? window.innerHeight;
  /** Poser le zoom de la photo courante ; `libre` : pendant le pincement, sans borne de déplacement. */
  function poser(z: Zoom, libre = false) {
    const cadre = zoomEl.current?.firstElementChild as HTMLElement | null;
    let { x, y } = z;
    if (!libre && cadre) {
      const mx = Math.max(0, (cadre.offsetWidth * z.s - largeur()) / 2);
      const my = Math.max(0, (cadre.offsetHeight * z.s - hauteur()) / 2);
      x = BORNE(x, -mx, mx);
      y = BORNE(y, -my, my);
    }
    zoom.current = { s: z.s, x, y };
    const el = zoomEl.current;
    if (el) {
      el.style.transition = "none";
      el.style.transform = z.s === 1 && x === 0 && y === 0 ? "" : `translate3d(${x}px, ${y}px, 0) scale(${z.s})`;
    }
  }
  /** Revenir à un zoom, en glissant. */
  function zoomerVers(z: Zoom) {
    const cadre = zoomEl.current?.firstElementChild as HTMLElement | null;
    let { x, y } = z;
    if (cadre) {
      const mx = Math.max(0, (cadre.offsetWidth * z.s - largeur()) / 2);
      const my = Math.max(0, (cadre.offsetHeight * z.s - hauteur()) / 2);
      x = BORNE(x, -mx, mx);
      y = BORNE(y, -my, my);
    }
    zoom.current = { s: z.s, x, y };
    animer(zoomEl.current, z.s === 1 && x === 0 && y === 0 ? "" : `translate3d(${x}px, ${y}px, 0) scale(${z.s})`);
  }
  const dist = (p1: { x: number; y: number }, p2: { x: number; y: number }) => Math.hypot(p1.x - p2.x, p1.y - p2.y);

  function pointeurBas(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse") return;
    if (e.target instanceof Element && e.target.closest("button")) return;
    const s = geste.current;
    s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (s.pts.size === 1) {
      s.mode = "aucun";
      s.x0 = e.clientX;
      s.y0 = e.clientY;
      s.t0 = performance.now();
      s.z0 = { ...zoom.current };
      s.cible = e.target;
      s.bouge = false;
      if (piste.current) piste.current.style.transition = "none";
    } else if (s.pts.size === 2) {
      const [p1, p2] = [...s.pts.values()];
      s.mode = "pinch";
      s.d0 = Math.max(1, dist(p1, p2));
      s.m0 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      s.z0 = { ...zoom.current };
      s.bouge = true;
      /* Le glissement d'une photo commencé est abandonné : le pincement prend la main. */
      if (piste.current) piste.current.style.transform = "";
    }
  }
  function pointeurBouge(e: React.PointerEvent<HTMLDivElement>) {
    const s = geste.current;
    if (!s.pts.has(e.pointerId)) return;
    s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (s.mode === "pinch" && s.pts.size >= 2) {
      const [p1, p2] = [...s.pts.values()];
      const m = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      poser({ s: BORNE((s.z0.s * dist(p1, p2)) / s.d0, 0.8, ZOOM_MAX + 0.5), x: s.z0.x + (m.x - s.m0.x), y: s.z0.y + (m.y - s.m0.y) }, true);
      return;
    }
    if (s.pts.size !== 1) return;
    const dx = e.clientX - s.x0;
    const dy = e.clientY - s.y0;
    if (s.mode === "aucun") {
      if (Math.hypot(dx, dy) < 8) return;
      s.bouge = true;
      s.mode = zoom.current.s > 1.02 ? "pan" : Math.abs(dx) > Math.abs(dy) ? "h" : "v";
    }
    if (s.mode === "pan") {
      poser({ s: s.z0.s, x: s.z0.x + dx, y: s.z0.y + dy });
    } else if (s.mode === "h") {
      /* Pas de voisine de ce côté : la photo résiste (elle ne suit que le tiers du doigt). */
      const sansVoisine = (dx > 0 && !a.precedente) || (dx < 0 && !a.suivante);
      if (piste.current) piste.current.style.transform = `translate3d(${sansVoisine ? dx * 0.33 : dx}px, 0, 0)`;
    } else if (s.mode === "v") {
      const d = Math.max(0, dy);
      if (piste.current) piste.current.style.transform = `translate3d(0, ${d}px, 0) scale(${1 - Math.min(d, 400) / 2400})`;
      if (boite.current) boite.current.style.opacity = String(1 - Math.min(d, 400) / 800);
    }
  }
  function pointeurHaut(e: React.PointerEvent<HTMLDivElement>, annule = false) {
    const s = geste.current;
    if (!s.pts.has(e.pointerId)) return;
    const dx = e.clientX - s.x0;
    const dy = e.clientY - s.y0;
    s.pts.delete(e.pointerId);
    if (s.mode === "pinch") {
      if (s.pts.size < 2) {
        const reste = [...s.pts.values()][0];
        const z = zoom.current;
        zoomerVers(z.s < 1.08 ? { s: 1, x: 0, y: 0 } : { s: Math.min(z.s, ZOOM_MAX), x: z.x, y: z.y });
        if (reste) {
          s.x0 = reste.x;
          s.y0 = reste.y;
          s.z0 = { ...zoom.current };
          s.t0 = performance.now();
          s.mode = "aucun";
        } else s.mode = "fini";
      }
      return;
    }
    if (s.pts.size > 0) return;
    const duree = Math.max(1, performance.now() - s.t0);
    const mode = s.mode;
    s.mode = "fini";
    if (mode === "pan") {
      zoomerVers({ ...zoom.current });
      return;
    }
    if (mode === "h") {
      const L = largeur();
      const vite = Math.abs(dx) / duree > 0.4 && Math.abs(dx) > 40;
      const assez = Math.abs(dx) > L * 0.2 || vite;
      const versSuivante = dx < 0;
      const voisine = versSuivante ? a.suivante : a.precedente;
      const va = versSuivante ? a.onSuivante : a.onPrecedente;
      if (!annule && assez && voisine && va) {
        const avant = a.photo.id;
        animer(piste.current, `translate3d(${versSuivante ? -(L + ECART) : L + ECART}px, 0, 0)`, () => {
          fns.current[versSuivante ? "onSuivante" : "onPrecedente"]?.();
          /* Si la photo n'a pas changé (une panne), la piste revient. */
          window.setTimeout(() => {
            if (fns.current.photo.id === avant) animer(piste.current, "");
          }, 500);
        });
      } else {
        /* Retour élastique. Une photo qu'il faut d'abord aller chercher (la page suivante) est demandée une fois la piste revenue. */
        const chercher = !annule && assez && !voisine && va ? va : null;
        animer(piste.current, "", () => chercher?.());
      }
      return;
    }
    if (mode === "v") {
      const vite = dy / duree > 0.5 && dy > 50;
      if (!annule && (dy > 110 || vite)) {
        animer(piste.current, `translate3d(0, ${hauteur()}px, 0) scale(0.9)`, () => fns.current.onFermer());
        if (boite.current) {
          boite.current.style.transition = "opacity 260ms ease";
          boite.current.style.opacity = "0";
        }
      } else {
        animer(piste.current, "");
        if (boite.current) boite.current.style.opacity = "";
      }
      return;
    }
    /* Un toucher. Le fond noir, hors photo, referme (ou dézoome) ; la photo masque ou montre les commandes ; deux touchers rapprochés zooment ou dézooment. */
    if (annule || s.bouge) return;
    const cible = s.cible instanceof Element ? s.cible : null;
    if (!cible?.closest(".ec-ag-cadre, .ec-ag-fleche")) {
      if (zoom.current.s > 1.02) zoomerVers({ s: 1, x: 0, y: 0 });
      else a.onFermer();
      return;
    }
    const maintenant = performance.now();
    if (maintenant - s.tapT < 300 && Math.hypot(e.clientX - s.tapX, e.clientY - s.tapY) < 40) {
      s.tapT = 0;
      /* Le premier toucher avait basculé les commandes : on les remet comme elles étaient. */
      setNu((x) => !x);
      if (zoom.current.s > 1.02) zoomerVers({ s: 1, x: 0, y: 0 });
      else {
        const r = zoomEl.current?.getBoundingClientRect();
        if (r) zoomerVers({ s: ZOOM_DOUBLE, x: (r.left + r.width / 2 - e.clientX) * (ZOOM_DOUBLE - 1), y: (r.top + r.height / 2 - e.clientY) * (ZOOM_DOUBLE - 1) });
      }
    } else {
      s.tapT = maintenant;
      s.tapX = e.clientX;
      s.tapY = e.clientY;
      setNu((x) => !x);
    }
  }

  const p = a.photo;
  const datee = !p.jourCle.startsWith("~");
  const pos = a.total ? `${a.position} sur ${a.total.toLocaleString("fr-FR")}` : `${a.position}`;
  /* UNE ligne : qui, quel lien, quand (la photo sans date de prise de vue dit son jour d'arrivée). */
  const restant = [a.lien, jourCourt(p.jourCle)].filter(Boolean).join(" · ");

  const vue = (
    <div className={`ec-ag${nu ? " ec-ag--nu" : ""}`} role="dialog" aria-modal="true" aria-label={`Photo ${pos}, de ${a.qui}`} tabIndex={-1} ref={boite}>
      <div className="ec-ag-scene">
        <div className="ec-ag-haut">
          <span className="ec-ag-pos">
            <span className="ec-ag-pos-long">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <circle cx="9" cy="10" r="1.8" />
                <path d="m21 16-5-5-8 8" />
              </svg>
              {a.contexte} · photo {pos}
            </span>
          </span>
          <button type="button" className="ec-ag-rond ec-ag-fermer" aria-label="Fermer" onClick={a.onFermer}>
            <svg className="ec-ag-croix" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
            <svg className="ec-ag-retour" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 6-6 6 6 6" />
            </svg>
          </button>
          {/* Téléphone : UNE ligne d'information, qui mène aux photos de cette personne. */}
          <button type="button" className="ec-ag-info" onClick={a.voirSes?.faire} disabled={!a.voirSes} aria-label={a.voirSes ? a.voirSes.libelle : undefined}>
            <b>{a.qui}</b>
            <span>{restant ? ` · ${restant}` : ""}</span>
            {a.voirSes ? (
              <svg className="ec-ag-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            ) : null}
          </button>
        </div>

        <div className="ec-ag-photo" onPointerDown={pointeurBas} onPointerMove={pointeurBouge} onPointerUp={(e) => pointeurHaut(e)} onPointerCancel={(e) => pointeurHaut(e, true)}>
          {/* La piste : la précédente, la courante, la suivante, côte à côte. Au téléphone elle suit le doigt ; à l'ordinateur seule la courante existe (les enveloppes n'ont pas de boîte). */}
          <div className="ec-ag-piste" ref={piste}>
            {[
              { photo: a.precedente, pos: -1 },
              { photo: p, pos: 0 },
              { photo: a.suivante, pos: 1 },
            ].map(({ photo, pos: place }) =>
              photo ? (
                <div key={photo.id} className={place === 0 ? "ec-ag-vol ec-ag-vol--cour" : "ec-ag-vol"} style={{ "--ec-ag-pos": place } as React.CSSProperties} aria-hidden={place === 0 ? undefined : true}>
                  <div className="ec-ag-zoom" ref={place === 0 ? zoomEl : undefined}>
                    <Cadre
                      photo={photo}
                      courante={place === 0}
                      rapport={rapports[photo.id]}
                      grandeArrivee={Boolean(grandes[photo.id])}
                      onRapport={(id, r) => setRapports((x) => (x[id] === r ? x : { ...x, [id]: r }))}
                      onGrande={(id) => setGrandes((x) => ({ ...x, [id]: true }))}
                    />
                  </div>
                </div>
              ) : null
            )}
          </div>
          {a.onPrecedente ? (
            <button type="button" className="ec-ag-fleche ec-ag-fleche--g" aria-label="Photo précédente" onClick={a.onPrecedente}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m15 6-6 6 6 6" />
              </svg>
            </button>
          ) : null}
          {a.onSuivante ? (
            <button type="button" className="ec-ag-fleche ec-ag-fleche--d" aria-label="Photo suivante" onClick={a.onSuivante}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          ) : null}
        </div>
        <p className="ec-ag-clavier">
          <span className="ec-pour-souris">Flèches gauche et droite pour passer · Échap pour fermer</span>
        </p>
      </div>

      {/* Ordinateur : le panneau de verre. */}
      <aside className="ec-ag-cote" aria-label="Cette photo">
        <div className="ec-ag-bloc-q">
          <span className={a.deLAtelier ? "ec-ag-avatar ec-ag-avatar--atelier" : "ec-ag-avatar"} aria-hidden="true">
            {a.deLAtelier ? <img src="/apple-touch-icon.png" alt="" width="36" height="36" /> : a.initiales}
          </span>
          <span className="ec-ag-bloc-q-txt">
            <b>{a.qui}</b>
            {a.voirSes ? (
              <button type="button" className="ec-ph-lien" onClick={a.voirSes.faire}>
                {a.voirSes.libelle}
              </button>
            ) : null}
          </span>
        </div>
        <dl className="ec-ag-dl">
          {a.lien ? (
            <>
              <dt>Lien</dt>
              <dd>{a.lien}</dd>
            </>
          ) : null}
          <dt>Arrivée</dt>
          <dd>{arriveeLongue(p.arrivee)}</dd>
          {datee ? (
            <>
              <dt>Prise</dt>
              <dd>{jourLong(p.jourCle)}</dd>
            </>
          ) : null}
          {p.nom ? (
            <>
              <dt>Fichier</dt>
              <dd className="ec-ag-fichier">{p.nom}</dd>
            </>
          ) : null}
        </dl>
        {a.ecrire ? (
          <div className="ec-ag-gestes">
            <div className="ec-ag-geste">
              <button type="button" className={p.preselection ? "ec-bouton ec-bouton--clair ec-ag-large ec-ag-large--on" : "ec-bouton ec-bouton--clair ec-ag-large"} aria-pressed={p.preselection} disabled={a.occupe} onClick={a.onCoeur}>
                <Trace d={ICONES.coeur} taille={16} plein={p.preselection} epais={1.8} />
                Favori
              </button>
            </div>
            {a.onSupprimer ? (
              <div className="ec-ag-geste">
                <button type="button" className="ec-bouton ec-ag-large ec-ag-large--danger" disabled={a.occupe} onClick={a.onSupprimer}>
                  <Trace d={ICONES.corbeille} taille={16} epais={1.8} />
                  Supprimer
                </button>
                <small>Corbeille : {DELAI_CORBEILLE_JOURS} jours pour la récupérer.</small>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="ec-note">Lecture seule : le responsable choisit les photos.</p>
        )}
      </aside>

      {/* Téléphone : la bande de vignettes (les voisines déjà chargées), la courante plus large. */}
      <div className="ec-ag-bande" ref={bande} role="group" aria-label="Photos voisines">
        {a.bande.map((x) => (
          <button key={x.id} type="button" className={x.id === p.id ? "ec-ag-vign ec-ag-vign--cour" : "ec-ag-vign"} aria-current={x.id === p.id ? "true" : undefined} aria-label={x.id === p.id ? "Photo courante" : `Photo de ${x.qui}`} onClick={() => a.onAller(x.id)}>
            {x.vignette ? <img src={x.vignette} alt="" loading="lazy" decoding="async" draggable={false} /> : null}
          </button>
        ))}
      </div>

      {/* Téléphone : les deux gestes sous le pouce. */}
      {a.ecrire ? (
        <div className="ec-s-ag-bas">
          <div className="ec-s-bas" role="toolbar" aria-label="Agir sur cette photo">
            <button type="button" aria-pressed={p.preselection} className={p.preselection ? "ec-s-on" : undefined} disabled={a.occupe} onClick={a.onCoeur}>
              <Trace d={ICONES.coeur} taille={24} plein={p.preselection} epais={1.8} />
              Favori
            </button>
            {a.onSupprimer ? (
              <button type="button" className="ec-s-danger" disabled={a.occupe} onClick={a.onSupprimer}>
                <Trace d={ICONES.corbeille} taille={24} epais={1.8} />
                Supprimer
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
  const hote = client ? document.querySelector(".ec-contenu") : null;
  return hote ? createPortal(vue, hote) : vue;
}
