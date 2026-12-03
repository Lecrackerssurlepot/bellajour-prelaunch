"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  REGLAGES_DETOURAGE, detourage, dimsMasque, encoderMasque, lireMasque, masqueDeSeance, masqueUtile,
  type BordDetourage, type Detourage, type PasDetourage,
} from "@/lib/mise-en-page/detourage";
import { texteEtSujet, type RefCadre } from "@/lib/mise-en-page/editeur";
import { cls, fermerTexteDom, useEd } from "./contexte";
import { imageAAnalyser, segmenteur, segmenterAuPoint } from "./detourageClient";

/**
 * Le DÉTOURAGE à l'écran (01/12 nuit). La photo en grand, on clique le sujet : le modèle (dans le navigateur, detourageClient.ts) rend
 * ce qui s'y trouve, le reste s'assombrit. Plusieurs clics ajoutent ; en « Effacer ici » (ou ⌥-clic), un clic retire la zone montrée
 * là où elle l'emporte (`composerZones`). Un geste GLISSÉ est un pinceau : il efface (ou rend, en « Garder ici ») à la main ce que le
 * modèle ne sépare pas. Tout se compose dans `masqueDeSeance` (pur). « Annuler » revient d'un pas. Rien n'est écrit avant « Valider » :
 * un seul geste annulable (`detourer`, habillage.ts).
 */

type Mode = "ajouter" | "retirer";
type Pt = { x: number; y: number };
type Marque = { pas: PasDetourage; point: Pt | null; mode: Mode };

export function Detoureur({ cible, photo, src, initial, onFermer }: {
  /** Le cadre qui recevra le masque (le sujet d'un couple, sinon le cadre choisi). */
  cible: RefCadre;
  /** Les mesures de la photo DROITE (catalogue) : le masque en prend le format. */
  photo: { l: number; h: number };
  /** L'image à afficher et à analyser (la HD de la scène, sinon la grande vignette). */
  src: string;
  initial: Detourage | null;
  onFermer: () => void;
}) {
  const { envoyer } = useEd();
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [etat, setEtat] = useState<"charge" | "pret" | "calcul" | "erreur">("charge");
  const [base] = useState(() => (initial ? lireMasque(initial.masque) : null));
  const [marques, setMarques] = useState<Marque[]>([]);
  const [mode, setMode] = useState<Mode>("ajouter");
  const [bord, setBord] = useState<BordDetourage>(initial?.bord === "doux" ? "doux" : "net");
  const [message, setMessage] = useState<string | null>(null);
  const [trait, setTrait] = useState<Pt[] | null>(null);
  const voile = useRef<HTMLCanvasElement>(null);
  const geste = useRef<{ debut: Pt; pts: Pt[]; mode: Mode; trait: boolean } | null>(null);
  const dims = useMemo(() => dimsMasque(photo), [photo]);
  const courant = useMemo(() => masqueDeSeance(dims, marques.map((m) => m.pas), base), [dims, marques, base]);

  /* l'image et le modèle, ensemble ; rien n'est envoyé : l'image vient de l'écran, le modèle de notre origine */
  useEffect(() => {
    let vivant = true;
    let im: ImageBitmap | null = null;
    void (async () => {
      const [i, s] = await Promise.all([imageAAnalyser(src), segmenteur()]);
      im = i;
      if (!vivant) { i?.close(); return; }
      if (!i || !s) { setEtat("erreur"); return; }
      setImage(i);
      setEtat("pret");
    })();
    return () => { vivant = false; im?.close(); };
  }, [src]);

  /* le voile : sombre là où le masque efface, clair sur le sujet */
  useEffect(() => {
    const cv = voile.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    if (!courant) { ctx.clearRect(0, 0, cv.width, cv.height); return; }
    cv.width = courant.l; cv.height = courant.h;
    const im = ctx.createImageData(courant.l, courant.h);
    for (let i = 0; i < courant.px.length; i++) { im.data[i * 4] = 12; im.data[i * 4 + 1] = 12; im.data[i * 4 + 2] = 16; im.data[i * 4 + 3] = Math.round((255 - courant.px[i]) * 0.72); }
    ctx.putImageData(im, 0, 0);
  }, [courant]);

  const fraction = (e: React.PointerEvent<HTMLDivElement>): Pt | null => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  const cliquer = async (p: Pt, m: Mode) => {
    if (!image) return;
    if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return;
    setEtat("calcul");
    setMessage(null);
    const zone = await segmenterAuPoint(image, p.x, p.y, photo);
    setEtat("pret");
    if (!zone) { setMessage("Le calcul a échoué"); return; }
    setMarques((ms) => [...ms, { pas: { type: "zone", zone: { zone, mode: m } }, point: p, mode: m }]);
  };

  const baisser = (e: React.PointerEvent<HTMLDivElement>) => {
    if (etat !== "pret" || e.button !== 0) return;
    const p = fraction(e);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    geste.current = { debut: p, pts: [p], mode: e.altKey ? "retirer" : mode, trait: false };
  };
  const bouger = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = geste.current;
    if (!g) return;
    const p = fraction(e);
    if (!p) return;
    g.pts.push(p);
    if (!g.trait && Math.hypot(p.x - g.debut.x, (p.y - g.debut.y) / (photo.l / Math.max(1, photo.h))) > REGLAGES_DETOURAGE.TRAIT_MIN) g.trait = true;
    if (g.trait) setTrait([...g.pts]);
  };
  const lever = () => {
    const g = geste.current;
    geste.current = null;
    setTrait(null);
    if (!g) return;
    if (!g.trait) { void cliquer(g.debut, g.mode); return; }
    setMarques((ms) => [...ms, { pas: { type: "trait", trait: g.pts, valeur: g.mode === "retirer" ? 0 : 255 }, point: null, mode: g.mode }]);
  };

  const annuler = () => setMarques((ms) => ms.slice(0, -1));

  const valider = () => {
    if (!courant || !masqueUtile(courant)) { setMessage("Rien n'est détouré"); return; }
    envoyer({ type: "detourer", ref: cible, detourage: detourage(encoderMasque(courant), bord) });
    onFermer();
  };

  const racine = typeof document === "undefined" ? null : document.querySelector(".mep-editeur");
  const format = photo.l > 0 && photo.h > 0 ? photo.l / photo.h : 1;
  /* le trait montré : en unités de l'image (1000 de large), au diamètre du pinceau (`peindre` : fraction du GRAND côté) */
  const vbH = 1000 / format;
  const epaisseur = REGLAGES_DETOURAGE.PINCEAU * 2 * Math.max(1000, vbH);
  const corps = (
    <div className="ed-detour" role="dialog" aria-label="Détourer la photo" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") onFermer(); }}>
      <div className="ed-detour-scene">
        <div className={cls("ed-detour-photo", etat === "calcul" && "ed-detour-photo--calcul", mode === "retirer" && "ed-detour-photo--retirer")}
          style={{ "--format": String(format) } as React.CSSProperties}
          onPointerDown={baisser} onPointerMove={bouger} onPointerUp={lever} onPointerCancel={() => { geste.current = null; setTrait(null); }}>
          <img src={src} alt="" draggable={false} />
          <canvas ref={voile} aria-hidden="true" />
          {trait ? (
            <svg className={cls("ed-detour-trait", mode === "retirer" && "ed-detour-trait--retirer")} viewBox={`0 0 1000 ${vbH}`} preserveAspectRatio="none" aria-hidden="true">
              <polyline points={trait.map((p) => `${p.x * 1000},${p.y * vbH}`).join(" ")} strokeWidth={epaisseur} />
            </svg>
          ) : null}
          {marques.map((m, i) => (m.point ? (
            <span key={i} className={cls("ed-detour-point", m.mode === "retirer" && "ed-detour-point--retirer")} style={{ left: `${m.point.x * 100}%`, top: `${m.point.y * 100}%` }} aria-hidden="true">
              {m.mode === "retirer" ? "−" : "+"}
            </span>
          ) : null))}
        </div>
      </div>
      <div className="ed-detour-barre ed-hab-ligne" role="toolbar" aria-label="Détourage">
        <span className="ed-detour-dit" aria-live="polite">
          {etat === "charge" ? "Chargement du modèle" : etat === "erreur" ? "Détourage indisponible ici" : etat === "calcul" ? "Calcul" : message ?? (courant ? "Cliquez ou peignez" : "Cliquez le sujet")}
        </span>
        <button type="button" aria-pressed={mode === "ajouter"} onClick={() => setMode("ajouter")}>Garder ici</button>
        <button type="button" aria-pressed={mode === "retirer"} title="Ou ⌥-clic" onClick={() => setMode("retirer")}>Effacer ici</button>
        <button type="button" disabled={!marques.length} onClick={annuler}>Annuler</button>
        <button type="button" aria-pressed={bord === "net"} onClick={() => setBord("net")}>Bord net</button>
        <button type="button" aria-pressed={bord === "doux"} onClick={() => setBord("doux")}>Bord doux</button>
        <button type="button" className="ed-detour-ok" disabled={!courant || etat !== "pret"} onClick={valider}>Valider le détourage</button>
        <button type="button" onClick={onFermer}>Fermer</button>
      </div>
    </div>
  );
  return racine ? createPortal(corps, racine) : null;
}

/** « Texte derrière le sujet » (et son retour « Texte devant le sujet ») : seulement quand le texte recoupe une photo détourée. */
export function BoutonTexteSujet({ refTexte, className }: { refTexte: RefCadre; className?: string }) {
  const { etat, envoyer, lectureSeule: ro } = useEd();
  const sens = texteEtSujet(etat.magazine, refTexte);
  if (!sens) return null;
  return (
    <button type="button" className={className} disabled={ro}
      onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); }}
      onClick={(e) => {
        e.stopPropagation();
        if (document.querySelector(".ed-txt--edit")) fermerTexteDom(envoyer);
        envoyer({ type: "texteDerriere", ref: refTexte });
      }}>
      {sens === "derriere" ? "Texte derrière le sujet" : "Texte devant le sujet"}
    </button>
  );
}
