"use client";

/* La couverture retenue, EN GRAND, sur la page Style : le livre 3D de la charte
   (brand/assets/3d/magazine), de face (angle nommé « face » d'angles.json), fermé,
   sans geste ni rotation (« Voir le dos ne va pas avec la DA »).

   Le repli est l'IMAGE À PLAT : elle est toujours dans le DOM, à la même place, avec son
   `alt`. Le 3D ne la remplace (à l'œil seulement : elle reste lisible pour les lecteurs
   d'écran) qu'une fois son premier rendu fait. Pas de WebGL, un chargement qui échoue,
   une photo qui ne sert pas de texture (CORS) : l'image à plat reste, sans rien dire.

   Three.js (import dynamique) ne se charge que lorsque ce panneau est AFFICHÉ. Panneau
   masqué (autre onglet, autre magazine) : le studio est libéré (renderer, textures,
   écouteurs), donc jamais plus d'un contexte WebGL. Changer de couverture met la
   texture à jour (`regler`), sans recréer la scène.

   Aucun titre n'est peint sur la couverture : aucun patron du site ne le fait, et les
   typographies d'un style sont « en image » (jamais servies). Le titre reste en texte à côté. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import angles from "../../../../../brand/assets/3d/magazine/angles.json";
import type { Studio } from "../../../../../brand/assets/3d/magazine/magazine.js";
import { FINITION_DEFAUT, dosMmPourPages } from "@/lib/atelier/impression";
import { PAGE_H, PAGE_L } from "@/lib/mise-en-page/geometrie";

const ANGLE = "face";
const FACE = angles.angles.face;
/* « De face, pour prendre le plus de place » (Mathias) : l'angle nommé « face » recule à
   2,9 hauteurs de page, ce qui laisse le livre à la moitié de sa boîte. On garde l'angle
   (rotation, hauteur de vue, champ) et on ne règle que le RECUL, par `poser` du modèle
   (comme le fait déjà l'accueil), pour que le livre occupe cette part de la boîte. */
const PART_DE_LA_BOITE = 0.9;

/** Le recul, en hauteurs de page, qui fait tenir le livre dans la boîte (calcul de cadrage du modèle). */
function reculPour(largeur: number, hauteur: number): number {
  if (!(largeur > 0) || !(hauteur > 0)) return FACE.camera.distance;
  const aspect = largeur / hauteur;
  const etroit = aspect < 1 ? 1 / aspect : 1;
  const vuParHauteur = 2 * Math.tan((FACE.camera.champ * Math.PI) / 360) * etroit;
  const hauteurVue = Math.max(1, PAGE_L / PAGE_H / aspect) / PART_DE_LA_BOITE;
  return Math.min(FACE.camera.distance, hauteurVue / vuParHauteur);
}

/* La même photo est déjà affichée à plat par une balise <img> SANS mode CORS : le cache du
   navigateur garde alors une réponse sans en-tête d'origine, et le modèle 3D, qui la redemande
   en `crossOrigin`, est refusé (mesuré le 01/12 : le livre retombait toujours sur l'image).
   On relit donc la photo en CORS en contournant le cache, et on donne au modèle une adresse
   `blob:` locale. Stockage sans CORS pour cette origine : la lecture échoue, l'image à plat reste. */
async function textureLocale(url: string): Promise<string> {
  const rep = await fetch(url, { mode: "cors", cache: "reload" });
  if (!rep.ok) throw new Error("photo");
  return URL.createObjectURL(await rep.blob());
}

type Etat = "attente" | "pret" | "secours";

export default function LivreProposition({
  src,
  alt,
  pages,
  actif,
  repli,
}: {
  /** La photo de couverture effective (version moyenne), ou null. */
  src: string | null;
  alt: string;
  /** Le total du déroulé, ou null : le modèle prend alors sa valeur par défaut. */
  pages: number | null;
  /** Le panneau est affiché (sinon le studio est libéré). */
  actif: boolean;
  /** Ce qu'on montre quand il n'y a pas de photo (l'aplat de la palette). */
  repli: ReactNode;
}) {
  const toile = useRef<HTMLDivElement>(null);
  const studio = useRef<Studio | null>(null);
  /* Les adresses `blob:` créées, à rendre au démontage. */
  const locales = useRef<string[]>([]);
  /* Ce que le livre montre déjà : on ne relit pas la photo pour rien. */
  const pose = useRef<{ src: string | null; pages: number | null }>({ src: null, pages: null });
  const [etat, setEtat] = useState<Etat>("attente");
  /* Lus au moment de créer le studio, sans relancer sa création. */
  const dernier = useRef({ src, pages });
  useEffect(() => {
    dernier.current = { src, pages };
  });
  const en3D = Boolean(src);

  useEffect(() => {
    const boite = toile.current;
    if (!boite || !actif || !en3D) return;
    let annule = false;
    let monte: Studio | null = null;
    void (async () => {
      try {
        const { creerStudio, webglDisponible } = await import("../../../../../brand/assets/3d/magazine/magazine.js");
        if (annule) return;
        if (!webglDisponible()) throw new Error("webgl");
        const { src: distante, pages: nb } = dernier.current;
        if (!distante) throw new Error("couverture");
        const couverture = await textureLocale(distante);
        locales.current.push(couverture);
        if (annule) return;
        const pagesModele = nb ?? undefined;
        monte = creerStudio(boite, {
          angles,
          angle: ANGLE,
          couverture,
          largeurMm: PAGE_L,
          hauteurMm: PAGE_H,
          ...(pagesModele ? { pages: pagesModele, dosMm: dosMmPourPages(pagesModele, FINITION_DEFAUT) } : {}),
          finition: FINITION_DEFAUT,
          fond: null,
          leger: window.matchMedia("(pointer: coarse)").matches,
          interactif: false,
          rotationAuto: false,
        });
        monte.canvas.setAttribute("aria-hidden", "true");
        monte.poser({
          couche: 0,
          ouverture: 0,
          rotation: FACE.rotation,
          elevation: FACE.camera.elevation,
          champ: FACE.camera.champ,
          distance: reculPour(boite.clientWidth, boite.clientHeight),
        });
        studio.current = monte;
        await monte.pret;
        pose.current = { src: distante, pages: nb };
        if (!annule) setEtat("pret");
      } catch {
        monte?.liberer();
        monte = null;
        studio.current = null;
        if (!annule) setEtat("secours");
      }
    })();
    return () => {
      annule = true;
      monte?.liberer();
      studio.current = null;
      for (const u of locales.current) URL.revokeObjectURL(u);
      locales.current = [];
      setEtat("attente");
    };
  }, [actif, en3D]);

  /* Une autre couverture (ou un autre nombre de pages) : la texture seule change. */
  useEffect(() => {
    if (etat !== "pret" || !src) return;
    const s = studio.current;
    if (!s) return;
    if (pose.current.src === src && pose.current.pages === pages) return;
    const pagesModele = pages ?? undefined;
    let annule = false;
    void (async () => {
      try {
        const couverture = await textureLocale(src);
        locales.current.push(couverture);
        if (annule || studio.current !== s) return;
        await s.regler({
          couverture,
          ...(pagesModele ? { pages: pagesModele, dosMm: dosMmPourPages(pagesModele, FINITION_DEFAUT) } : {}),
        });
        pose.current = { src, pages };
      } catch {
        if (!annule) setEtat("secours");
      }
    })();
    return () => {
      annule = true;
    };
  }, [src, pages, etat]);

  return (
    <div className={`ec-pr-couv-grande est-${etat}`}>
      {src ? <img src={src} alt={alt} decoding="async" /> : repli}
      <div className="ec-pr-livre" ref={toile} aria-hidden="true" />
    </div>
  );
}
