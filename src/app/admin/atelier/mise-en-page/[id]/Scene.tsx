"use client";

import { useEffect, useState } from "react";
import {
  actionsPlanche, aimanter, aplatsPlanche, lignesDeGrille, pagesPosees, apercuDepot, cadresPlanche, COTE_MIN, DEPLACEMENT, faitsDePage, fondsPlanche, reservesPlanche, lieuSur, lignesAimant, idsPlanche, LIBELLE, pageEntiere, REGLAGES_TEXTE_ECRAN, REPERE_GEANT, photosDe, rangCalque, reperesBibliotheque, resumeIssue,
  SEUIL_DPI, SEUIL_DPI_CONFORT, selectionOrdonnee, REGLAGES_HABILLAGE, type CadrePhoto, type CadrePlanche, type CadreTexte, type CibleDepot, type EtatEditeur, type Geste,
  type Guide, type Lignes, type SensCalque, type SourceGlisser,
} from "@/lib/mise-en-page/editeur";
import { coteSeul, dispositionDe, type Magazine, type Planche } from "@/lib/mise-en-page/magazine";
import { choixDeLieux } from "@/lib/mise-en-page/lieux";
import { cadrer, flouDe } from "@/lib/mise-en-page/recadrage";
import { classeRole, texteTypo } from "@/lib/mise-en-page/style";
import { cssDeCouleur, hexDeCouleur, piecesDuFond } from "@/lib/mise-en-page/couleursLibres";
import { piecesDeCoupe } from "@/lib/mise-en-page/fondsRegles";
import { aplatsMotifsPlanche } from "@/lib/mise-en-page/motifsFond";
import { luminance } from "@/lib/mise-en-page/nuancier";
import { OMBRE_DOUCE } from "@/lib/mise-en-page/signatures";
import { PAGE_H, PAGE_L, PLANCHE_L, type Rect } from "@/lib/mise-en-page/geometrie";
import { cls, fermerTexteDom, formeCss, memeRef, pc, type Ui, useEd } from "./contexte";
import { cibleSous, libelleApercu } from "./glisser";
import { grandeDe, precharger, vignetteDe } from "./images";
import { demanderHd, useHd } from "./hd";
import { useLieux } from "./lieuxClient";
import { Chaleur } from "./Chaleur";
import { Pastilles } from "./Gabarits";
import { FondBord } from "./FondBord";
import { FondMain, fondSousClic, type BandeProvisoire, type FondChoisi } from "./FondMain";
import { BarreTexte } from "./BarreTexte";
import { FormeTexteBarre, SEANCE_VIDE, type SeanceForme } from "./FormeTexteBarre";
import { styleBoiteForme } from "./formeEcran";
import { MOT_ALERTE_FORME, contenuForme } from "@/lib/mise-en-page/formeTexte";
import { BarrePhoto } from "./BarrePhoto";
import { useMasqueEcran } from "./detourageClient";
import { BoutonTexteSujet } from "./Detoureur";
import { zoneDuTexte } from "./modeleBibliotheque";
import { alertesSujet, type AlerteSujet } from "./modeleAlertes";
import { GrilleEcran } from "./GrilleArtiste";
import { Nuances } from "./Nuances";
import { DansColonne } from "./colonne";
import { Deroule, FermerBande } from "./BandeDouble";

/* La double page, en grand. Aucun calcul du magazine ici : on envoie des gestes, on dessine l'état rendu.
   Pendant un glisser, le module pur joue le dépôt à blanc (`glisser.apercu`) : on le montre en transparence. */

const NOM_COTE = { gauche: "page gauche", droite: "page droite", double: "double page" } as const;

type Apercu = { magazine: Magazine; genre: "echange" | "pose" | "gabarit" };

function apercuCourant(etat: EtatEditeur, ui: Ui): Apercu | null {
  const d = etat.glisser;
  const ss = ui.survolSel;
  if (d && d.survol && d.apercu && !d.apercu.refus) return { magazine: d.apercu.magazine, genre: d.survol.type === "cadre" ? "echange" : "pose" };
  if (ui.apercuGab) return { magazine: ui.apercuGab, genre: "gabarit" };
  if (ss && ss.apercu && !ss.apercu.refus) return { magazine: ss.apercu.magazine, genre: ss.cible.type === "cadre" ? "echange" : "pose" };
  return null;
}

export default function Scene() {
  const { etat, envoyer, adresses, ui, majUi, lectureSeule: ro, clicSupprime, flasher } = useEd();
  const m = etat.magazine;
  const idx = Math.max(0, m.planches.findIndex((p) => p.id === etat.plancheCourante));
  const pl = m.planches[idx];
  /* la première planche est une page droite seule, la dernière (lot E) une page gauche seule : en face de la couverture intérieure */
  const seule = coteSeul(m, idx);
  const [fondChoisi, setFondChoisi] = useState<FondChoisi | null>(null);
  const [bandeTiree, setBandeTiree] = useState<BandeProvisoire | null>(null);
  const d = etat.glisser;
  const ss = ui.survolSel;
  const ap = apercuCourant(etat, ui);
  const plA = ap ? ap.magazine.planches.find((x) => x.id === pl.id) ?? null : null;
  const montrerApercu = !!(plA && plA !== pl);
  const cibleCour: CibleDepot | null = d?.survol ?? ss?.cible ?? null;
  const refusIssue = d?.apercu?.refus ? d.apercu : ss?.apercu?.refus ? ss.apercu : null;
  const refus = !!refusIssue;
  const rep = reperesBibliotheque(etat);
  const sel = etat.selection.ids;
  const act = actionsPlanche(etat, pl.id);
  const glisseUnePhoto = !!d && d.source.type !== "planche";
  const zoneDouble = glisseUnePhoto && !!act?.zoneDouble;
  const cotes = pl.mode === "double" ? (["double"] as const) : seule ? ([seule] as const) : (["gauche", "droite"] as const);
  const estCibleCote = (c: string) => !!cibleCour && ((cibleCour.type === "page" && cibleCour.cote === c && cibleCour.plancheId === pl.id) || (cibleCour.type === "double" && c === "double" && cibleCour.plancheId === pl.id));
  /* lot 4 : pendant qu'on déplace ou redimensionne un cadre, il se dessine à sa place provisoire */
  const rt = ui.retouche;
  const frames = cadresPlanche(etat, pl.id).map((f) => {
    if (!rt || f.role !== "photo" || !memeRef(f.ref, rt.ref)) return f;
    const ph = f.photoId ? etat.catalogue.get(f.photoId) : null;
    return { ...f, x: rt.x, y: rt.y, l: rt.l, h: rt.h, cadrage: cadrer(ph ?? { l: 1, h: 1 }, { l: rt.l, h: rt.h }, f.recadrage) };
  });
  /* lot 4 : toute une page glissée → la bande « Inverser » au bord extérieur de l'autre page */
  const pe = d && d.source.type === "cadres" ? pageEntiere(m, d.source.refs) : null;
  const alertes = alertesSujet(frames, etat.lecture.mesures);
  const framesA = montrerApercu ? cadresPlanche({ ...etat, magazine: ap!.magazine }, pl.id) : null;
  const nouveaux = framesA ? framesA.filter((f) => f.role === "photo" && f.photoId && !frames.some((g) => g.role === "photo" && memeRef(g.ref, f.ref) && g.photoId === f.photoId)).map((f) => f.ref) : [];

  const survolSelection = (e: React.PointerEvent) => {
    if (d || ro || etat.recadrage) return;
    const arme = etat.echangeArme;
    if (!sel.length && !arme) { if (ss) majUi({ survolSel: null }); return; }
    if ((e.target as HTMLElement).closest("button")) return;
    const plArme = arme ? m.planches.find((x) => x.id === arme.plancheId) : null;
    const source: SourceGlisser = arme
      ? { type: "cadre", ref: arme, photoId: plArme ? photosDe(plArme).find((y) => memeRef(y.ref, arme))?.photoId ?? null : null }
      : { type: "bibliotheque", ids: selectionOrdonnee(etat) };
    let c = cibleSous(e.clientX, e.clientY, source, etat);
    if (c && !(c.type === "page" || c.type === "double" || c.type === "cadre")) c = null;
    if (arme && c && c.type !== "cadre") c = null;
    const cle = c ? JSON.stringify(c) : null;
    if (cle !== (ss?.cle ?? null)) majUi({ survolSel: c && cle ? { cle, cible: c, source, apercu: apercuDepot(etat, c, source) } : null });
  };
  const clicPlanche = (e: React.MouseEvent<HTMLDivElement>) => {
    if (clicSupprime() || ro) return;
    if ((e.target as HTMLElement).closest(".ed-pastille, .ed-rangee-gab, .ed-txt, .ed-cadre-barre, .ed-confirm, .ed-cs, .ed-fondmain, button")) return;
    if (ss && ss.apercu && !ss.apercu.refus) { majUi({ survolSel: null }); envoyer({ type: "cliquerCible", cible: ss.cible }); flasher(ss.cible); return; }
    const surCadre = !!(e.target as HTMLElement).closest("[data-cadre]");
    /* un clic qui ne fait que lâcher la photo active n'ouvre pas le fond */
    if (!surCadre && etat.cadreActif) { envoyer({ type: "activerCadre", ref: null }); setFondChoisi(null); return; }
    /* 07/12 : un clic sur le fond (couleur ou motif) hors de toute photo le prend en main */
    const r = e.currentTarget.getBoundingClientRect();
    const n = surCadre || d ? null : fondSousClic(pl, seule ?? null, ((e.clientX - r.left) / r.width) * PLANCHE_L, ((e.clientY - r.top) / r.height) * PAGE_H);
    /* un second clic au même endroit referme le cadre */
    setFondChoisi(n && fondChoisi && n.plancheId === fondChoisi.plancheId && n.cible === fondChoisi.cible ? null : n);
  };

  /* les planches voisines en grand : la navigation est immédiate */
  useEffect(() => {
    const vs = [m.planches[idx + 1], m.planches[idx - 1]].filter((x): x is Planche => !!x);
    precharger(vs.flatMap((x) => idsPlanche(x)).map((id) => grandeDe(adresses.get(id))), 1.5e9);
    /* 09/11 : la haute définition, tirée de l'original : la planche affichée d'abord, puis ses voisines */
    const hd = (ids: string[]) => ids.map((id) => ({ id, source: adresses.get(id)?.original }));
    demanderHd(hd(idsPlanche(m.planches[idx])), 2e9);
    demanderHd(hd(vs.flatMap((x) => idsPlanche(x))), 1e9);
  }, [m, idx, adresses]);

  const poserIci = (c: "gauche" | "droite" | "double"): CibleDepot => (c === "double" ? { type: "double", plancheId: pl.id } : { type: "page", plancheId: pl.id, cote: c });
  const survolBouton = (c: "gauche" | "droite" | "double") => () => {
    const source: SourceGlisser = { type: "bibliotheque", ids: selectionOrdonnee(etat) };
    const cb = poserIci(c);
    majUi({ survolSel: { cle: `bt${c}`, cible: cb, source, apercu: apercuDepot(etat, cb, source) } });
  };
  const bullePose = d && d.survol && d.apercu && !d.apercu.refus && ["page", "double", "cadre"].includes(d.survol.type) ? libelleApercu(d.source, d.survol, d.apercu) : null;
  const bulleSel = ss && ss.apercu && !ss.apercu.refus && !d ? libelleApercu(ss.source, ss.cible, ss.apercu) : null;
  const conf = etat.confirmation;
  /* 07/12 : le fond pris en main (FondMain), et sa bande provisoire pendant qu'on tire un bord */
  const fondPris = fondChoisi && fondChoisi.plancheId === pl.id && !ro && !d && !montrerApercu && !conf && !etat.recadrage ? fondChoisi : null;
  const plV: Planche = bandeTiree && bandeTiree.plancheId === pl.id ? { ...pl, bande: bandeTiree.bande } : pl;
  const fonds = plV === pl ? fondsPlanche(etat, pl.id) : [...piecesDuFond(plV.fond, seule ?? null, { perdu: false }, plV.bande), ...piecesDeCoupe(plV, seule ?? null, { perdu: false })];
  const photosPrises = fondPris ? frames.filter((f) => f.role === "photo" && (fondPris.cible === "double" || f.ref.cible === fondPris.cible || f.ref.cible === "double")) : [];
  const lignesPhotos = photosPrises.flatMap((f) => [f.y, f.y + f.h]);
  const colonnesPhotos = photosPrises.flatMap((f) => [f.x, f.x + f.l]);

  return (
    <div className="ed-scene" onPointerMove={survolSelection} onPointerLeave={() => { if (ss) majUi({ survolSel: null }); }}>
      <button type="button" className="ed-nav ed-nav--g" aria-label="Double page précédente" disabled={idx === 0} onClick={() => envoyer({ type: "naviguer", sens: -1 })}>‹</button>
      <button type="button" className="ed-nav ed-nav--d" aria-label="Double page suivante" disabled={idx >= m.planches.length - 1} onClick={() => envoyer({ type: "naviguer", sens: 1 })}>›</button>
      <div key={pl.id} className={cls("ed-planche", ui.dir === "d" && "ed-planche--d", ui.dir === "g" && "ed-planche--g")} aria-label={`Planche ${idx + 1}`} onClick={clicPlanche}>
        <div className="ed-feuille" />
        {/* 07/12 : tout ce qui est dessiné (fond, coupe, motif, réserves, aplats) s'arrête au bord de la page coupée : le fond perdu
            de 3 mm n'existe qu'à l'export, jamais à l'écran */}
        <div className="ed-rogne" aria-hidden="true">
        {/* lot G : le fond de couleur de la page ou de la double, sous tout le reste (le pli reste visible par-dessus) */}
        {fonds.map((f) => (
          <div key={`f${f.cote}${f.nature ?? ""}`} className="ed-fond" aria-hidden="true"
            style={{ left: pc(f.rect.x, PLANCHE_L), top: pc(f.rect.y, PAGE_H), width: pc(f.rect.l, PLANCHE_L), height: pc(f.rect.h, PAGE_H), background: cssDeCouleur(f.couleur) }} />
        ))}
        {/* 04/12 : le motif de fond, sur le fond de couleur, sous le gabarit */}
        {aplatsMotifsPlanche(plV.motif, seule ?? null, plV.bande).map((a, i) => (
          <div key={`m${i}`} className={cls("ed-aplat", "ed-motif", `ed-aplat--${a.teinte}`)} aria-hidden="true"
            style={{ left: pc(a.x, PLANCHE_L), top: pc(a.y, PAGE_H), width: pc(a.l, PLANCHE_L), height: pc(a.h, PAGE_H), ...formeCss(a) }} />
        ))}
        {/* 04/12 (CG-132) : la réserve unie sous un texte posé sur un motif */}
        {reservesPlanche(etat, pl.id).map((f, i) => (
          <div key={`r${i}`} className="ed-fond" aria-hidden="true"
            style={{ left: pc(f.rect.x, PLANCHE_L), top: pc(f.rect.y, PAGE_H), width: pc(f.rect.l, PLANCHE_L), height: pc(f.rect.h, PAGE_H), background: cssDeCouleur(f.couleur) }} />
        ))}
        </div>
        {seule ? <div className={cls("ed-couv-int", seule === "gauche" && "ed-couv-int--d")} aria-hidden="true">{seule === "gauche" ? "Couverture intérieure arrière" : "Couverture intérieure"}</div> : null}
        {cotes.map((c) => {
          const vide = !(c === "double" ? pl.double : pl[c]);
          return (
            <div key={c} className={cls("ed-cote", c === "gauche" ? "ed-cote--g" : c === "droite" ? "ed-cote--d" : "ed-cote--double", estCibleCote(c) && (refus ? "ed-cote--refus" : "ed-cote--cible"))} data-cote={`${pl.id}|${c}`}>
              {vide && !montrerApercu ? <div className="ed-cote-vide"><span>Glissez des photos ici</span></div> : null}
              {estCibleCote(c) && refus ? <div className="ed-bulle ed-bulle--refus" style={{ top: "45%" }}>{resumeIssue(refusIssue)}</div> : null}
            </div>
          );
        })}
        <div className="ed-rogne" aria-hidden="true">
        {aplatsPlanche(etat, pl.id).map((a, i) => (
          <div key={`a${i}`} className={cls("ed-aplat", `ed-aplat--${a.teinte}`)} aria-hidden="true"
            style={{ left: pc(a.x, PLANCHE_L), top: pc(a.y, PAGE_H), width: pc(a.l, PLANCHE_L), height: pc(a.h, PAGE_H), ...formeCss(a), ...(montrerApercu ? { opacity: 0 } : {}) }} />
        ))}
        </div>
        {frames.map((f) => (
          <CadreVue key={`${f.ref.cible}${f.ref.index}${f.role}`} f={f} pl={pl} rep={rep} sous={montrerApercu} cibleCour={cibleCour} refus={refus} alerte={alertes.get(`${f.ref.cible}|${f.ref.index}`)} />
        ))}
        {ui.grille ? <GrilleEcran largeur={PLANCHE_L} pages={pagesPosees(seule)} choix={ui.trame} /> : null}
        {framesA ? (
          <div className={cls("ed-fantome", ap!.genre !== "echange" && "ed-fantome--plein")} aria-hidden="true">
            {framesA.map((f) => (
              <CadreVue key={`${f.ref.cible}${f.ref.index}${f.role}`} f={f} pl={plA!} rep={rep} fantome nouv={f.role === "photo" && nouveaux.some((r) => memeRef(r, f.ref))} cibleCour={null} refus={false} />
            ))}
          </div>
        ) : null}
        {cibleCour && (cibleCour.type === "page" || cibleCour.type === "double") && cibleCour.plancheId === pl.id ? (
          <div className={cls("ed-anneau", refus && "ed-anneau--refus")} style={cibleCour.type === "double" ? { left: 0, width: "100%" } : cibleCour.cote === "gauche" ? { left: 0, width: "50%" } : { left: "50%", width: "50%" }} />
        ) : null}
        {zoneDouble ? <div className={cls("ed-zone-double", cibleCour?.type === "double" && "ed-zone-double--cible")}>Double page</div> : null}
        {pe && pe.plancheId === pl.id ? (
          <div className={cls("ed-zone-miroir", pe.cote === "gauche" ? "ed-zone-miroir--d" : "ed-zone-miroir--g", cibleCour?.type === "miroir" && "ed-zone-miroir--cible")} data-miroir={pl.id}>
            Inverser<br />miroir
          </div>
        ) : null}
        {/* 06/11 : la ligne où le cadre s'accroche, le temps du glisser */}
        {rt ? ui.guides.map((g, i) => (
          <i key={`g${i}`} className={cls("ed-guide", g.axe === "x" ? "ed-guide--v" : "ed-guide--h")} aria-hidden="true"
            style={g.axe === "x" ? { left: pc(g.pos, PLANCHE_L) } : { top: pc(g.pos, PAGE_H) }} />
        )) : null}
        {!montrerApercu ? <Selections frames={frames} /> : null}
        {!d && !ro && !(ss && ss.apercu) && act ? <Pastilles pl={pl} act={act} /> : null}
        {fondPris ? <FondMain pl={pl} seule={seule ?? null} choisi={fondPris} lignes={lignesPhotos} colonnes={colonnesPhotos} provisoire={bandeTiree} choisir={setFondChoisi} tirer={setBandeTiree} /> : null}
        {/* le fond de chaque page se règle sur son bord extérieur (aucun / couleur / inversé) */}
        {!d && !ro && !montrerApercu && !etat.recadrage && !conf
          ? (pl.mode === "double" ? (["gauche", "droite"] as const) : seule ? ([seule] as const) : (["gauche", "droite"] as const)).map((c) => (
            <FondBord key={`fb${c}`} pl={pl} cible={pl.mode === "double" ? "double" : c} cote={c} />
          )) : null}
        {bullePose ? <div className="ed-bulle">{bullePose}</div> : null}
        {bulleSel ? <div className="ed-bulle">{bulleSel}</div> : null}
        {sel.length && !d && !ro && !conf ? cotes.map((c) => (
          <button key={c} type="button" className="ed-bt ed-bt--action ed-poser" style={{ left: c === "gauche" ? "25%" : c === "droite" ? "75%" : "50%" }}
            onMouseEnter={survolBouton(c)} onFocus={survolBouton(c)} onMouseLeave={() => majUi({ survolSel: null })} onBlur={() => majUi({ survolSel: null })}
            onClick={(e) => { e.stopPropagation(); const cb = poserIci(c); majUi({ survolSel: null }); envoyer({ type: "poser", cible: cb }); flasher(cb); }}>Poser ici</button>
        )) : null}
        {conf ? (
          <div className="ed-confirm" role="alertdialog" aria-label="Photo à ne pas publier">
            <p><span className="ed-rep ed-rep--drapeau">!</span>{conf.total > 1 ? `${conf.nb} à ne pas publier sur ${conf.total}` : "À ne pas publier"}</p>
            <div>
              <button type="button" className="ed-bt ed-bt--action" onClick={() => envoyer({ type: "confirmer" })}>Poser quand même</button>
              <button type="button" className="ed-bt" onClick={() => envoyer({ type: "annulerConfirmation" })}>Annuler</button>
            </div>
          </div>
        ) : null}
      </div>
      {etat.recadrage ? <OutilsRecadrage /> : null}
    </div>
  );
}

/**
 * 07/12 : une photo s'arrête au bord de SA page (une page gauche au pli, une page droite au pli, une double aux bords de la planche),
 * jamais dans le fond perdu ni chez la voisine : la partie qui sort est rognée (`clip-path`), le cadre et son recadrage ne changent pas.
 * Un cadre tourné garde son dessin (le rognage suivrait sa rotation).
 */
function rognageALaPage(f: { x: number; y: number; l: number; h: number; rotation?: number; ref: { cible: string } }): React.CSSProperties {
  if (f.rotation || f.l <= 0 || f.h <= 0) return {};
  const x0 = f.ref.cible === "droite" ? PAGE_L : 0, x1 = f.ref.cible === "gauche" ? PAGE_L : PLANCHE_L;
  const g = Math.max(0, x0 - f.x), d = Math.max(0, f.x + f.l - x1), h = Math.max(0, -f.y), b = Math.max(0, f.y + f.h - PAGE_H);
  if (g < 0.01 && d < 0.01 && h < 0.01 && b < 0.01) return {};
  const p = (v: number, t: number) => `${((v / t) * 100).toFixed(3)}%`;
  return { clipPath: `inset(${p(h, f.h)} ${p(d, f.l)} ${p(b, f.h)} ${p(g, f.l)})` };
}

/** Une longueur en mm, à l'échelle de la planche (la planche est un conteneur `inline-size`). */
const mmEnCqw = (mm: number): string => `${(mm / PLANCHE_L) * 100}cqw`;

/* ─── un cadre de la planche ─── */
type Rep = ReturnType<typeof reperesBibliotheque>;

function CadreVue({ f, pl, rep, sous, fantome, nouv, cibleCour, refus, alerte }: {
  f: CadrePlanche; pl: Planche; rep: Rep; sous?: boolean; fantome?: boolean; nouv?: boolean; cibleCour: CibleDepot | null; refus: boolean; alerte?: AlerteSujet;
}) {
  const { etat, envoyer, envoyerAvec, adresses, ui, majUi, lectureSeule: ro, commencerAppui, clicSupprime } = useEd();
  const hd = useHd(f.role === "photo" ? f.photoId : null);
  /* détourage (01/12 nuit) : le masque posé (bord compris), en image à transparence, posé sur l'image en `mask-image` */
  const masqueUrl = useMasqueEcran(f.role === "photo" ? f.detourage : null);
  const st: React.CSSProperties = {
    left: pc(f.x, PLANCHE_L), top: pc(f.y, PAGE_H), width: pc(f.l, PLANCHE_L), height: pc(f.h, PAGE_H),
    ...(f.rotation ? { transform: `rotate(${f.rotation}deg)` } : {}), ...(sous ? { opacity: 0 } : {}),
    ...(f.role === "photo" ? rognageALaPage(f) : {}),
    ...(f.role === "photo" && f.rayon ? { borderRadius: mmEnCqw(f.rayon) } : {}),
    /* lot Signatures (R184) : l'ombre douce d'un tirage, les mêmes nombres que le PDF et l'IDML */
    ...(f.role === "photo" && f.ombre && !sous ? { boxShadow: `${mmEnCqw(OMBRE_DOUCE.dx)} ${mmEnCqw(OMBRE_DOUCE.dy)} ${mmEnCqw(OMBRE_DOUCE.flou)} rgba(0, 0, 0, ${OMBRE_DOUCE.opacite})` } : {}),
  };
  if (f.role !== "photo") return <TexteVue f={f} st={st} fantome={!!fantome} />;
  const ref = f.ref;
  const d = etat.glisser;
  const actif = !fantome && memeRef(etat.cadreActif, ref);
  const arme = !fantome && memeRef(etat.echangeArme, ref);
  const trainee = !fantome && !!d && d.source.type === "cadre" && memeRef(d.source.ref, ref);
  const cible = !!cibleCour && cibleCour.type === "cadre" && memeRef(cibleCour.ref, ref) && !refus;
  const fl = ui.flash;
  const flash = !fantome && !!fl && (fl.type === "cadre" ? memeRef(fl.ref, ref) : "plancheId" in fl && fl.plancheId === pl.id && ((fl.type === "page" && fl.cote === ref.cible) || fl.type === "double"));
  const eclair = !fantome && etat.eclair === pl.id;
  const recad = !fantome && !!etat.recadrage && memeRef(etat.recadrage.ref, ref);
  /* lot 3 : pendant qu'on glisse UNE photo de la bibliothèque, l'encart « Hésiter » la met derrière au lieu de remplacer */
  const encart = !fantome && !ro && !!d && d.source.type === "bibliotheque" && d.source.ids.length === 1 && d.source.ids[0] !== f.photoId;
  const encartCible = encart && !!cibleCour && cibleCour.type === "hesiter" && memeRef(cibleCour.ref, ref) && !refus;
  const hes = f.hesitation;
  const attrs = fantome ? {} : { "data-cadre": `${pl.id}|${ref.cible}|${ref.index}`, "data-cote": `${pl.id}|${ref.cible}` };
  if (!f.photoId) return <div className={cls("ed-cadre", fantome && nouv && "ed-cadre--nouv")} style={st} {...attrs} />;
  const multi = etat.cadresSel.length > 1;
  const dansSel = etat.cadresSel.some((r) => memeRef(r, ref));
  const clic = (e: React.MouseEvent) => {
    if (fantome || clicSupprime() || etat.selection.ids.length) return;
    e.stopPropagation();
    /* lot 4 : ⇧-clic ajoute le cadre à la sélection (ou l'en retire) */
    if (e.shiftKey && !etat.echangeArme) { envoyer({ type: "basculerCadre", ref }); return; }
    envoyer(etat.echangeArme ? { type: "cliquerCible", cible: { type: "cadre", ref } } : { type: "activerCadre", ref: actif && !multi ? null : ref });
  };
  const appui = fantome || ro ? undefined : (e: React.PointerEvent) => {
    if (etat.selection.ids.length || etat.echangeArme || (e.target as HTMLElement).closest(".ed-cadre-barre")) return;
    /* lot 4 : ⌥ + glisser déplace le cadre lui-même, à la souris */
    if (e.altKey && e.button === 0 && f.role === "photo") { debutRetouche(e, f, "m", majUi, envoyer, ui.aimant ? autresCadres(etat, f) : null, grilleAimant(etat, ui)); return; }
    if (e.shiftKey) return;
    commencerAppui(e, multi && dansSel ? { type: "cadres", refs: etat.cadresSel } : { type: "cadre", ref, photoId: f.photoId });
  };
  const src = hd ?? grandeDe(adresses.get(f.photoId));
  if (f.indisponible || !src) {
    return (
      <div className={cls("ed-cadre ed-cadre--indispo", actif && "ed-cadre--actif", cible && "ed-cadre--cible")} style={st} {...attrs} tabIndex={fantome ? -1 : 0} role={fantome ? undefined : "button"} aria-label="Photo indisponible"
        onClick={clic} onPointerDown={appui}>
        <span>Photo indisponible</span>
      </div>
    );
  }
  const k = f.cadrage;
  /* habillage (01/12 soir) : `cadrage` décrit l'image VUE ; tournée d'un quart impair, l'image droite a les côtés échangés et se pose au
     même centre, puis tourne et se retourne (CSS applique la transformation de droite à gauche : miroir, puis quart, comme
     `matriceOrientation`) ; le flou est la même gaussienne que l'export, en mm de la page */
  const q = f.recadrage.quart ?? 0;
  const lDroite = q % 2 ? k.h : k.l, hDroite = q % 2 ? k.l : k.h;
  const flou = flouDe(f.recadrage);
  const habille = q !== 0 || f.recadrage.miroir === true || flou > 0;
  /* détourage : le masque couvre l'image DROITE (celle que l'élément dessine avant sa rotation), il tourne et se retourne avec elle, et
     s'applique après le flou (l'ordre CSS : filtre, puis masque), comme le PDF (JPEG flouté, puis masque doux) */
  const masqueSt: React.CSSProperties = masqueUrl
    ? { maskImage: `url(${masqueUrl})`, WebkitMaskImage: `url(${masqueUrl})`, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat", maskMode: "alpha" }
    : {};
  const imgSt: React.CSSProperties = habille
    ? {
        left: pc(k.x + k.l / 2 - lDroite / 2, f.l), top: pc(k.y + k.h / 2 - hDroite / 2, f.h), width: pc(lDroite, f.l), height: pc(hDroite, f.h),
        ...(q || f.recadrage.miroir ? { transform: `${q ? `rotate(${q * 90}deg)` : ""}${f.recadrage.miroir ? " scaleX(-1)" : ""}`.trim() } : {}),
        ...(flou ? { filter: `blur(${mmEnCqw(flou)})` } : {}),
        ...masqueSt,
      }
    : { left: pc(k.x, f.l), top: pc(k.y, f.h), width: pc(k.l, f.l), height: pc(k.h, f.h), ...masqueSt };
  const n = rep.utilisations.get(f.photoId) || 0;
  const ph = etat.catalogue.get(f.photoId);
  const am = ph ? ph.autresMagazines : [];
  const reps: React.ReactNode[] = [];
  if (f.signalee) reps.push(<span key="s" className="ed-rep ed-rep--drapeau" title="À ne pas publier">!</span>);
  if (f.basseDef && f.dpi !== null) reps.push(<span key="b" className="ed-rep ed-rep--basse" title={`${Math.round(f.dpi)} dpi : trop faible pour l'impression`}>Basse déf.</span>);
  else if (f.dpi !== null && f.dpi < SEUIL_DPI_CONFORT) reps.push(<span key="b" className="ed-rep ed-rep--juste" title={`Sous ${SEUIL_DPI_CONFORT} dpi : imprimable, un peu moins fine`}>{Math.round(f.dpi)} dpi</span>);
  /* l'alerte « sujet » : une remarque, rien n'est bloqué (le contrôle du moteur, CG-07) */
  if (alerte && !fantome) reps.push(<span key="a" className="ed-rep ed-rep--sujet" title={alerte.pourquoi}>{alerte.mot}</span>);
  if (n > 1) reps.push(<span key="n" className="ed-rep">×{n}</span>);
  if (am.length) reps.push(<span key="m" className="ed-rep ed-rep--mag">Mag. {am[0]}</span>);
  if (recad) {
    return (
      <div className={cls("ed-cadre ed-cadre--recadrage", f.detourage && "ed-cadre--detoure")} style={st} {...attrs}
        onPointerDown={(e) => debutRecadrage(e, f, envoyerAvec)}
        ref={(el) => {
          if (!el) return;
          const roue = (ev: WheelEvent) => {
            ev.preventDefault();
            const sens = ev.deltaY > 0 ? 0.92 : 1.08;
            envoyerAvec((e) => {
              const c = e.recadrage ? cadresPlanche(e, e.recadrage.ref.plancheId).find((x): x is CadrePhoto => x.role === "photo" && memeRef(x.ref, e.recadrage!.ref)) : null;
              return c ? { type: "zoomerImage", zoom: c.recadrage.zoom * sens } : null;
            });
          };
          el.addEventListener("wheel", roue, { passive: false });
          return () => el.removeEventListener("wheel", roue);
        }}>
        <img className="ed-fantome-img" src={src} alt="" decoding="async" draggable={false} style={imgSt} />
        <div className="ed-cadre-clip"><img src={src} alt="" decoding="async" draggable={false} style={imgSt} /></div>
      </div>
    );
  }
  return (
    <div className={cls("ed-cadre", f.detourage && "ed-cadre--detoure", (actif || arme) && "ed-cadre--actif", (trainee || (!fantome && !!d && d.source.type === "cadres" && dansSel)) && "ed-cadre--trainee", cible && "ed-cadre--cible", (flash || eclair) && "ed-cadre--flash", fantome && nouv && "ed-cadre--nouv")}
      style={st} {...attrs}
      tabIndex={fantome ? -1 : 0} role={fantome ? undefined : "button"} aria-label={fantome ? undefined : `${f.nom ?? "Photo"}, ${NOM_COTE[ref.cible]}`}
      onPointerDown={appui} onClick={clic}
      onDoubleClick={fantome || ro ? undefined : (e) => { e.stopPropagation(); if (hes?.ouverte) majUi({ confronter: ref }); else envoyer({ type: "ouvrirRecadrage", ref }); }}
      onKeyDown={fantome ? undefined : (e) => {
        if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); envoyer({ type: "ouvrirRecadrage", ref }); }
        else if (e.key === " ") { e.preventDefault(); e.stopPropagation(); envoyer({ type: "activerCadre", ref }); }
      }}>
      <img src={src} alt="" decoding="async" draggable={false} style={imgSt} />
      {ui.lecture && !fantome ? <Chaleur m={etat.lecture.mesures?.[f.photoId]} style={imgSt} /> : null}
      {f.bord ? <span className="ed-bord" style={{ borderWidth: mmEnCqw(f.bord), borderRadius: f.rayon ? mmEnCqw(f.rayon) : undefined, ...(f.couleurBord ? { borderColor: cssDeCouleur(f.couleurBord) } : {}) }} aria-hidden="true" /> : null}
      {reps.length ? <span className="ed-cadre-reps">{reps}</span> : null}
      {hes && !fantome ? (
        <button type="button" className={cls("ed-hes", !hes.ouverte && "ed-hes--tranchee")} tabIndex={-1}
          title={hes.ouverte ? `Hésitation avec ${hes.nom} · double-clic pour comparer, T pour intervertir` : `Hésitation tranchée contre ${hes.nom}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); if (hes.ouverte) majUi({ confronter: ref }); else envoyer({ type: "activerCadre", ref }); }}>
          {vignetteDe(adresses.get(hes.photoId)) ? <img src={vignetteDe(adresses.get(hes.photoId)) ?? undefined} alt="" draggable={false} /> : null}
          <span>{hes.ouverte ? "2 photos" : "Tranchée"}</span>
        </button>
      ) : null}
      {encart ? <span className={cls("ed-hes-encart", encartCible && "ed-hes-encart--cible")} data-hesiter={`${pl.id}|${ref.cible}|${ref.index}`}>Hésiter</span> : null}
      {arme ? <span className="ed-bulle" style={{ top: 6 }}>Choisir l&apos;autre cadre</span> : null}
    </div>
  );
}

/* ─── lot 4 : le cadre actif (ou les cadres du ⇧-clic) par-dessus tous les calques : contour, poignées, barre ───
   Le cadre lui-même reste à son rang : on voit l'ordre des calques tel qu'il partira dans Affinity. */
const POIGNEES = ["no", "n", "ne", "e", "se", "s", "so", "o"] as const;
type Poignee = (typeof POIGNEES)[number] | "m";

function Selections({ frames }: { frames: CadrePlanche[] }) {
  const { etat, envoyer, majUi, ui, lectureSeule: ro } = useEd();
  if (etat.glisser || etat.recadrage) return null;
  const autres = (f: CadrePhoto) => (ui.aimant ? autresCadres(etat, f) : null);
  const grille = grilleAimant(etat, ui);
  const multi = etat.cadresSel.length > 1;
  const vues = frames.filter((f): f is CadrePhoto => f.role === "photo" && !!f.photoId
    && (memeRef(etat.cadreActif, f.ref) || (multi && etat.cadresSel.some((r) => memeRef(r, f.ref)))));
  return (
    <>
      {vues.map((f) => {
        const actif = memeRef(etat.cadreActif, f.ref);
        const arme = memeRef(etat.echangeArme, f.ref);
        const st: React.CSSProperties = { left: pc(f.x, PLANCHE_L), top: pc(f.y, PAGE_H), width: pc(f.l, PLANCHE_L), height: pc(f.h, PAGE_H) };
        return (
          <div key={`${f.ref.cible}${f.ref.index}`} className={cls("ed-cs", multi && "ed-cs--multi", ui.retouche && "ed-cs--retouche")} style={st}>
            {/* la boîte suit la rotation du cadre ; la barre, elle, reste droite */}
            <span className="ed-cs-boite" style={f.rotation ? { transform: `rotate(${f.rotation}deg)` } : undefined}>
            {actif && !multi && !arme && !ro && !f.indisponible ? (
              <>
                {POIGNEES.map((p) => (
                  <span key={p} className={`ed-poignee ed-poignee--${p}`} onPointerDown={(e) => debutRetouche(e, f, p, majUi, envoyer, autres(f), grille)} />
                ))}
                <span className="ed-poignee ed-poignee--m" title="Déplacer le cadre · ou ⌥ + glisser" onPointerDown={(e) => debutRetouche(e, f, "m", majUi, envoyer, autres(f), grille)}>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2v16M2 10h16M10 2l-2.5 2.5M10 2l2.5 2.5M10 18l-2.5-2.5M10 18l2.5-2.5M2 10l2.5-2.5M2 10l2.5 2.5M18 10l-2.5-2.5M18 10l-2.5 2.5" /></svg>
                </span>
              </>
            ) : null}
            </span>
            {actif && !arme && !ro && !ui.retouche ? (multi ? <BarreMulti n={etat.cadresSel.length} /> : <BarreCadre f={f} />) : null}
          </div>
        );
      })}
    </>
  );
}

function BarreCadre({ f }: { f: CadrePhoto }) {
  const { etat, envoyer, majUi, ui } = useEd();
  const refC = f.ref, hes = f.hesitation, indispo = f.indisponible;
  const rang = rangCalque(etat.magazine, refC);
  /* le menu « Position » appartient à CE cadre : il ne s'ouvre pas sur un autre */
  const cle = `${refC.plancheId}|${refC.cible}|${refC.index}`;
  const ouvert = ui.position === cle;
  const calque = (sens: SensCalque) => envoyer({ type: "calque", ref: refC, sens });
  return (
    <span className="ed-cadre-barre" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      {f.dpi !== null && !indispo ? (
        <span className={cls("ed-qualite", f.dpi < SEUIL_DPI ? "ed-qualite--basse" : f.dpi < SEUIL_DPI_CONFORT && "ed-qualite--juste")}
          title={`Résolution à l'impression, dans ce cadre et à ce zoom · ${SEUIL_DPI_CONFORT} dpi = pleine finesse`}>{Math.round(f.dpi)} dpi</span>
      ) : null}
      <button type="button" onClick={() => envoyer({ type: "armerEchange", ref: refC })}>Échanger</button>
      {indispo ? null : <button type="button" onClick={() => envoyer({ type: "ouvrirRecadrage", ref: refC })}>Recadrer</button>}
      {indispo ? null : <button type="button" title="Le cadre prend le format de la photo" onClick={() => envoyer({ type: "ajusterCadre", ref: refC })}>Ajuster</button>}
      {rang && rang.total > 1 ? (
        <span className="ed-pos">
          <button type="button" aria-expanded={ouvert} onClick={() => majUi({ position: ouvert ? null : cle })}>Position</button>
          {ouvert ? (
            <span className="ed-pos-menu" role="menu">
              <button type="button" role="menuitem" disabled={rang.rang === rang.total - 1} onClick={() => calque("devant")}>Devant<kbd>⌥⌘]</kbd></button>
              <button type="button" role="menuitem" disabled={rang.rang === rang.total - 1} onClick={() => calque("avancer")}>Avancer<kbd>⌘]</kbd></button>
              <button type="button" role="menuitem" disabled={rang.rang === 0} onClick={() => calque("reculer")}>Reculer<kbd>⌘[</kbd></button>
              <button type="button" role="menuitem" disabled={rang.rang === 0} onClick={() => calque("derriere")}>Derrière<kbd>⌥⌘[</kbd></button>
              <span className="ed-pos-rang">Calque {rang.rang + 1} sur {rang.total}</span>
            </span>
          ) : null}
        </span>
      ) : null}
      {hes?.ouverte ? <button type="button" title="Double-clic sur le cadre" onClick={() => majUi({ confronter: refC })}>Comparer</button> : null}
      {hes && !hes.ouverte ? <button type="button" title={`Hésiter de nouveau avec ${hes.nom}`} onClick={() => envoyer({ type: "hesiter", ref: refC, action: "rouvrir" })}>Hésiter encore</button> : null}
      <button type="button" onClick={() => envoyer({ type: "retirer", ref: refC })}>Retirer</button>
      {/* lots 2 et 3 UX (03/12) : le réglage de la photo vit dans la colonne de droite, dès qu'elle est choisie */}
      {indispo ? null : <BarrePhoto f={f} />}
    </span>
  );
}

/** Habillage (01/12 soir) : le contour du texte qu'on écrit (épaisseur, réserve), sa couleur celle du texte ou l'encre. Un geste chacun. */
const MOT_CONTOUR = ["Sans contour", "Fin", "Moyen", "Épais"];
function ContourTexteBarre({ f }: { f: CadreTexte }) {
  const { etat, envoyer, lectureSeule: ro } = useEd();
  const c = f.contour;
  /* la couleur du contour : celle du texte quand les lettres sont vides (en réserve), sinon la couleur qui CONTRASTE avec lui (vu à l'écran :
     un contour de la couleur du texte ne se voyait pas, il ne faisait que grossir les lettres) */
  const texte = f.teinte ?? (f.blanc ? "papier" : "encre");
  const contrastee = luminance(hexDeCouleur(texte, etat.magazine.style)) > 0.4 ? "encre" : "papier";
  /* comme la barre du texte : ce qui est tapé s'inscrit d'abord, sinon le geste le perdrait */
  const poser = (mm: number, reserve: boolean) => {
    const couleur = c?.couleur ?? (reserve ? texte : contrastee);
    if (document.querySelector(".ed-txt--edit")) fermerTexteDom(envoyer);
    envoyer({ type: "contourTexte", ref: f.ref, contour: mm > 0 ? { mm, couleur, ...(reserve ? { reserve: true as const } : {}) } : null });
  };
  return (
    <span className="ed-hab-ligne ed-hab-contour" role="group" aria-label="Contour du texte"
      /* comme le sélecteur de couleur (`Nuances`) : l'appui ne doit ni retirer la main au texte ni remonter à la planche, sinon la saisie se
         ferme sous le doigt, la barre disparaît et le clic n'arrive jamais (vu à l'écran : « Épais » ne faisait rien) */
      onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); }} onClick={(e) => e.stopPropagation()}>
      {REGLAGES_HABILLAGE.CRANS_CONTOUR_MM.map((mm, i) => (
        <button key={mm} type="button" disabled={ro} aria-pressed={(c?.mm ?? 0) === mm} onClick={() => poser(mm, !!c?.reserve)}>{MOT_CONTOUR[i] ?? `${mm} mm`}</button>
      ))}
      <button type="button" disabled={ro || !c} aria-pressed={!!c?.reserve} onClick={() => c && poser(c.mm, !c.reserve)}>En réserve</button>
    </span>
  );
}

function BarreMulti({ n }: { n: number }) {
  const { etat, envoyer } = useEd();
  return (
    <span className="ed-cadre-barre" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <span className="ed-cadre-barre-n">{n} photos</span>
      <button type="button" onClick={() => envoyer({ type: "retirerCadres", refs: etat.cadresSel })}>Retirer</button>
    </span>
  );
}

/** 06/11 : les autres cadres de la planche (photos et textes), où l'aimant peut accrocher celui qu'on bouge. */
function autresCadres(etat: EtatEditeur, f: CadrePhoto): Rect[] {
  return cadresPlanche(etat, f.ref.plancheId)
    .filter((g) => !(g.role === "photo" && memeRef(g.ref, f.ref)))
    .map((g) => ({ x: g.x, y: g.y, l: g.l, h: g.h }));
}

/** T-213 : la grille AFFICHÉE (trame ou artiste) prête ses lignes à l'aimant ; cachée, elle n'accroche rien. */
function grilleAimant(etat: EtatEditeur, ui: Ui): Lignes | null {
  if (!ui.grille) return null;
  const i = etat.magazine.planches.findIndex((p) => p.id === etat.plancheCourante);
  return i < 0 ? null : lignesDeGrille(pagesPosees(coteSeul(etat.magazine, i)), ui.trame);
}

/** L'aimant accroche à 6 pixels d'écran, quelle que soit la taille de la planche. */
const AIMANT_PX = 6;

/* Déplacer (m) ou redimensionner un cadre à la souris : le cadre se dessine à sa place provisoire (ui.retouche), une seule
   entrée d'historique au lâcher. Les coins gardent le format (⇧ pour le libérer), comme Canva. `autres` = l'aimant allumé
   (06/11) : bords et centre s'accrochent, ⌘ tenu le coupe le temps du geste ; `grille` (T-213) = les lignes de la grille affichée. */
function debutRetouche(e: React.PointerEvent, f: CadrePhoto, p: Poignee, majUi: (x: { retouche: CadreRetouche | null; position?: string | null; guides?: Guide[] }) => void, envoyer: (g: Geste) => void, autres: Rect[] | null, grille: Lignes | null) {
  e.stopPropagation();
  e.preventDefault();
  const planche = (e.currentTarget as HTMLElement).closest(".ed-planche");
  if (!planche) return;
  const mmParPx = PLANCHE_L / planche.getBoundingClientRect().width;
  const x0 = e.clientX, y0 = e.clientY;
  const r0 = { x: f.x, y: f.y, l: f.l, h: f.h };
  const format = r0.l / r0.h;
  let r = r0;
  const nord = p === "n" || p === "ne" || p === "no", ouest = p === "o" || p === "no" || p === "so";
  const est = p === "e" || p === "ne" || p === "se", sud = p === "s" || p === "se" || p === "so";
  const lignes = autres ? lignesAimant(autres, grille) : null;
  const bords = p === "m" ? DEPLACEMENT : { gauche: ouest, droite: est, haut: nord, bas: sud };
  const mv = (ev: PointerEvent) => {
    const dx = (ev.clientX - x0) * mmParPx, dy = (ev.clientY - y0) * mmParPx;
    if (p === "m") r = { ...r0, x: r0.x + dx, y: r0.y + dy };
    else {
      let l = r0.l + (est ? dx : ouest ? -dx : 0), h = r0.h + (sud ? dy : nord ? -dy : 0);
      if (p.length === 2 && !ev.shiftKey) h = l / format;
      l = Math.max(COTE_MIN, l); h = Math.max(COTE_MIN, h);
      r = { x: ouest ? r0.x + r0.l - l : r0.x, y: nord ? r0.y + r0.h - h : r0.y, l, h };
    }
    let guides: Guide[] = [];
    if (lignes && !ev.metaKey && !ev.ctrlKey) {
      const a = aimanter(r, bords, lignes, AIMANT_PX * mmParPx, p.length === 2 && p !== "m" && !ev.shiftKey);
      if (a.rect.l >= COTE_MIN && a.rect.h >= COTE_MIN) { r = a.rect; guides = a.guides; }
    }
    majUi({ retouche: { ref: f.ref, ...r }, guides });
  };
  const up = () => {
    window.removeEventListener("pointermove", mv);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    /* le clic qui suit le lâcher ne doit pas désélectionner le cadre */
    const avaler = (ev: MouseEvent) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener("click", avaler, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", avaler, { capture: true }), 0);
    majUi({ retouche: null, position: null, guides: [] });
    if (r !== r0) envoyer({ type: "placerCadre", ref: f.ref, ...r });
  };
  window.addEventListener("pointermove", mv);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
type CadreRetouche = NonNullable<ReturnType<typeof useEd>["ui"]["retouche"]>;

/* Glisser l'image dans son cadre : des millimètres, bornés par le module de recadrage. */
function debutRecadrage(e: React.PointerEvent, f: CadrePhoto, envoyerAvec: ReturnType<typeof useEd>["envoyerAvec"]) {
  e.stopPropagation();
  e.preventDefault();
  const box = e.currentTarget.getBoundingClientRect();
  const mmParPx = f.l / box.width;
  let x = e.clientX, y = e.clientY;
  const mv = (ev: PointerEvent) => {
    const ddx = (ev.clientX - x) * mmParPx, ddy = (ev.clientY - y) * mmParPx;
    x = ev.clientX; y = ev.clientY;
    envoyerAvec(() => ({ type: "deplacerImage", ddx, ddy }));
  };
  const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
  window.addEventListener("pointermove", mv);
  window.addEventListener("pointerup", up);
}

function OutilsRecadrage() {
  const { etat, envoyer } = useEd();
  const r = etat.recadrage;
  if (!r) return null;
  const c = cadresPlanche(etat, r.ref.plancheId).find((x): x is CadrePhoto => x.role === "photo" && memeRef(x.ref, r.ref));
  if (!c) return null;
  const dpi = c.dpi ? Math.round(c.dpi) : null;
  return (
    <div className="ed-recadre" onPointerDown={(e) => e.stopPropagation()}>
      <span>Zoom</span>
      <input type="range" min="1" max="8" step="0.05" value={c.recadrage.zoom} aria-label="Zoom" onChange={(e) => envoyer({ type: "zoomerImage", zoom: Number(e.currentTarget.value) })} />
      {dpi ? <span className={cls("ed-qualite", dpi < SEUIL_DPI ? "ed-qualite--basse" : dpi < SEUIL_DPI_CONFORT && "ed-qualite--juste")}>{dpi} dpi</span> : null}
      <button type="button" className="ed-bt" onClick={() => envoyer({ type: "recentrer" })}>Recentrer</button>
      <button type="button" className="ed-bt ed-bt--action" onClick={() => envoyer({ type: "fermerRecadrage" })}>OK</button>
    </div>
  );
}

/* ─── un cadre de texte ─── */
function TexteVue({ f, st: stBase, fantome }: { f: CadreTexte; st: React.CSSProperties; fantome: boolean }) {
  const { etat, envoyer, lectureSeule: ro, ui, majUi } = useEd();
  const refT = f.ref;
  /* la barre du texte : pendant qu'on le tire, le texte suit (mm à l'écran) ; le réglage s'écrit au lâcher */
  const [tire, setTire] = useState<{ x: number; y: number } | null>(null);
  /* 04/12 soir : l'aimant tient aussi les textes ; ses lignes, le temps du tirage */
  const [guidesT, setGuidesT] = useState<Guide[]>([]);
  /* 02/12 : la séance de la forme (volet ouvert, origine, disposition posée), gardée ici : elle survit à la fermeture de la saisie */
  const [seance, setSeance] = useState<SeanceForme>(SEANCE_VIDE);
  const st: React.CSSProperties = tire ? { ...stBase, left: `calc(${String(stBase.left)} + ${pc(tire.x, PLANCHE_L)})`, top: `calc(${String(stBase.top)} + ${pc(tire.y, PAGE_H)})` } : stBase;
  const libelle = f.vide || !f.contenu;
  /* lot C : sous un style, la police, la graisse, le corps (à l'échelle du gabarit), l'interlignage, les capitales, l'approche et la
     couleur viennent du style du magazine (variables CSS posées sur la racine) ; sans style, le rendu d'avant, mot pour mot. */
  const ts = f.style;
  /* finitions du 16/11 : le plancher de lisibilité (9 px) ne grossit un texte que tant qu'il garde ses lignes et tient dans son cadre
     (`f.grossir`, mesuré sur les chasses de sa police) ; avant, une légende de 7 pt dans un cadre de 4,5 mm était coupée au milieu des lettres */
  const corpsEcran = (corps: number): string => {
    const vrai = ((corps * 25.4) / 72 / PLANCHE_L) * 100;
    return `max(${vrai}cqw, min(${REGLAGES_TEXTE_ECRAN.PLANCHER_PX}px, ${vrai * f.grossir}cqw))`;
  };
  /* lot G : la couleur choisie pour ce texte prime sur celle du gabarit ; un rôle lit sa variable, un hexa est tel quel */
  const style: React.CSSProperties = ts
    ? {
        ...st, fontFamily: `var(${ts.police.variable}), var(--m-police-texte-famille)`, fontWeight: ts.graisse, lineHeight: ts.interligne,
        fontSize: corpsEcran(ts.corps), color: ts.role ? `var(--mep-r-${classeRole(ts.role)})` : ts.couleur,
        textTransform: ts.capitales ? "uppercase" : "none", ...(ts.approche ? { letterSpacing: `${ts.approche}em` } : {}),
      }
    : { ...st, fontSize: corpsEcran(f.taille), fontWeight: f.gras ? 600 : 400, ...(f.teinte ? { color: cssDeCouleur(f.teinte) } : f.blanc ? { color: "#fff" } : {}) };
  /* 02/12 : un texte DÉFORMÉ se compose dans sa boîte virtuelle (`styleBoiteForme`) : le cadre ne garde que sa place, sa rotation (biais
     compris) et sa police ; le texte affiché est celui qui s'écrit (`contenuForme` : casse, lettres empilées). Le retrait passe dans la boîte. */
  const mise = f.mise;
  if (mise) { style.padding = 0; style.textTransform = "none"; delete style.letterSpacing; delete style.lineHeight; }
  /* habillage (01/12 soir) : le contour, centré sur le dessin des lettres comme le trait du PDF ; en réserve, les lettres sont vides */
  if (f.contour) {
    style.WebkitTextStroke = `${mmEnCqw(f.contour.mm)} ${cssDeCouleur(f.contour.couleur)}`;
    if (f.contour.reserve) style.color = "transparent";
  }
  /* finitions du 16/11 : un cadre GÉANT vide (ni texte, ni fait) montre un repère discret, lisible sur toute photo, jamais « TITRE » en 200 pt */
  const repereGeant = f.geant && libelle && !f.parDefaut;
  const enEdition = !fantome && !!etat.texte && memeRef(etat.texte.ref, refT);
  /* 09/11 : en écrivant un titre ou une légende, les lieux de ses photos sont proposés, du plus précis au plus large */
  const pl = enEdition && f.role !== "texte" ? etat.magazine.planches.find((x) => x.id === refT.plancheId) : undefined;
  const dispo = pl ? dispositionDe(pl, refT.cible) : null;
  const lieux = useLieux(dispo ? dispo.photos.map((a) => (a.photoId ? etat.catalogue.get(a.photoId)?.gps : null)) : []);
  /* lot 3 (D7) : les faits calculés de la page (jour, moment, heure, nombre) suivent les lieux.
     Lot F (R147) : le lieu NOMMÉ par la lecture IA vient EN PREMIER quand il est sûr (« BMW Welt » avant « Munich ») ; un lieu
     « à vérifier » n'est jamais premier : il vient en dernier, et le dit au survol. */
  const lieuxIA = dispo ? dispo.photos.map((a) => (a.photoId ? etat.lectureIA?.photos.get(a.photoId) : undefined)) : [];
  const surs = lieuxIA.map((x) => lieuSur(x)).filter((x): x is string => !!x).map((valeur) => ({ valeur, sorte: "Lieu nommé" }));
  const aVerifier = lieuxIA.filter((x) => x?.lieu && !lieuSur(x)).map((x) => ({ valeur: x!.lieu!.nom, sorte: "Lieu à vérifier" }));
  const vus = new Set<string>();
  const choix = [...surs, ...choixDeLieux(lieux).slice(0, 5), ...(dispo ? faitsDePage(dispo.photos.map((a) => a.photoId), etat.catalogue) : [])]
    .filter((c) => { const k = c.valeur.toLocaleLowerCase("fr"); if (vus.has(k)) return false; vus.add(k); return true; }).slice(0, 9)
    .concat(aVerifier.filter((c) => { const k = c.valeur.toLocaleLowerCase("fr"); if (vus.has(k)) return false; vus.add(k); return true; }).slice(0, 2));
  /* la barre du texte sélectionné : près de lui, en saisie ou non (un réglage ferme la saisie, la sélection reste) */
  const choisi = !fantome && !ro && !!ui.texteSel && memeRef(ui.texteSel, refT);
  const plSel = choisi ? etat.magazine.planches.find((x) => x.id === refT.plancheId) : undefined;
  const infoReg = plSel ? zoneDuTexte(dispositionDe(plSel, refT.cible), refT.index, refT.cible) : null;
  /* 02/12 : la forme du texte sélectionné (dispositions, déformer), sous lui ; les pastilles de lisibilité, sur son coin */
  const barreForme = choisi ? <FormeTexteBarre f={f} seance={seance} setSeance={setSeance} /> : null;
  const alertes = f.alertes.length && !fantome ? (
    <span className="ed-txt-alertes" style={{ left: st.left, top: st.top }}>{f.alertes.map((a) => <em key={a}>{MOT_ALERTE_FORME[a]}</em>)}</span>
  ) : null;
  /* refonte UX (04/12) : sur la page, la seule poignée qui tire le texte ; tous ses réglages dans la COLONNE de droite */
  const aimantT = choisi && ui.aimant
    ? { rect: { x: f.x, y: f.y, l: f.l, h: f.h }, lignes: lignesAimant(cadresPlanche(etat, refT.plancheId).filter((g) => !(g.role !== "photo" && memeRef(g.ref, refT))).map((g) => ({ x: g.x, y: g.y, l: g.l, h: g.h })), grilleAimant(etat, ui)) }
    : null;
  const barre = infoReg ? (
    <>
      <BarreTexte plancheId={refT.plancheId} cible={refT.cible} info={infoReg} onDeplace={setTire} mode="poignee" aimant={aimantT} onGuides={setGuidesT}
        style={{ left: st.left, top: `max(-20px, calc(${String(st.top)} - 34px))` }} />
      {guidesT.map((g, i) => (
        <i key={`gt${i}`} className={cls("ed-guide", g.axe === "x" ? "ed-guide--v" : "ed-guide--h")} aria-hidden="true"
          style={g.axe === "x" ? { left: pc(g.pos, PLANCHE_L) } : { top: pc(g.pos, PAGE_H) }} />
      ))}
    </>
  ) : null;
  /* un texte posé à la main (hors zone du gabarit) n'a pas de réglages de gabarit : sa fiche garde couleur, contour, place et forme */
  const ipSel = plSel ? etat.magazine.planches.indexOf(plSel) : -1;
  const ouSel = `${ipSel === 0 ? "Page 1" : `Double ${ipSel}`} · ${refT.cible === "gauche" ? "page gauche" : refT.cible === "droite" ? "page droite" : "double page"}`;
  /* refonte UX (04/12 soir) : la fiche du texte vit dans la BANDE du haut, en une ligne (police, taille, couleur, contour, plan, forme) ;
     on écrit directement dans le texte. Un clic dans la bande garde la saisie ouverte (le focus reste dans le texte). */
  const garderSaisie = (e: React.PointerEvent) => { e.stopPropagation(); const t = (e.target as HTMLElement).tagName; if (t !== "INPUT" && t !== "SELECT" && t !== "TEXTAREA") e.preventDefault(); };
  const teinteCss = f.teinte ? cssDeCouleur(f.teinte) : f.blanc ? "#fff" : ts?.role ? `var(--mep-r-${classeRole(ts.role)})` : ts?.couleur ?? "currentColor";
  const panneau = choisi ? (
    <DansColonne>
      <section className="ed-rp ed-bh ed-ct" aria-label="Réglage du texte" onPointerDown={garderSaisie} onClick={(e) => e.stopPropagation()}>
        <span className="ed-bh-quoi"><b>{LIBELLE[f.role]}</b><small>{ouSel}</small></span>
        <span className="ed-bh-g">
          <button type="button" className="ed-bh-bt ed-bh-champ" title="Polices du magazine" onClick={() => majUi({ menu: null, style: true })}>
            <i className="ed-bh-aa" aria-hidden="true">Aa</i>{ts ? ts.police.famille : "Police"}
          </button>
        </span>
        {infoReg ? <BarreTexte plancheId={refT.plancheId} cible={refT.cible} info={infoReg} onDeplace={setTire} mode="colonne" /> : null}
        <span className="ed-bh-g">
          <Deroule id="txt-couleur" titre="Couleur du texte" label={<span className="ed-bh-a" aria-label="Couleur du texte">A<i style={{ background: teinteCss }} /></span>}>
            <Nuances compact valeur={f.teinte} photos={plSel ? idsPlanche(plSel) : []} retirer="Couleur du gabarit"
              onChoix={(c) => envoyer({ type: "colorerTexte", ref: refT, couleur: c })} />
          </Deroule>
        </span>
        <span className="ed-bh-g ed-bh-contour"><em>Contour</em><ContourTexteBarre f={f} /></span>
        <span className="ed-bh-g ed-bh-place ed-hab-ligne ed-hab-sujet"><BoutonTexteSujet refTexte={refT} /></span>
        <span className="ed-bh-g">
          <Deroule id="txt-forme" titre="Forme du texte" label="Forme">{barreForme}</Deroule>
        </span>
        <FermerBande onFermer={() => { if (document.querySelector(".ed-txt--edit")) fermerTexteDom(envoyer); majUi({ texteSel: null, menu: null }); }} />
      </section>
    </DansColonne>
  ) : null;
  if (enEdition) {
    const choisir = (v: string) => (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const n = document.querySelector(".ed-txt--edit");
      if (n) n.textContent = v;
      fermerTexteDom(envoyer);
    };
    return (
      <>
      {barre}
      {panneau}
      {alertes}
      {/* refonte UX (04/12) : sous le texte qu'on écrit, seulement les lieux proposés ; couleur, contour, place et forme sont dans la colonne */}
      <div className="ed-txt-outils" style={{ left: st.left, top: `calc(${String(st.top)} + ${String(st.height)})`, minWidth: st.width }}>
        {choix.length ? (
          <div className="ed-lieux" role="listbox" aria-label="Lieux proposés">
            {choix.map((c) => <button key={c.valeur} type="button" role="option" aria-selected={false} title={c.sorte} className={c.sorte === "Lieu à vérifier" ? "ed-lieux-averifier" : c.sorte === "Lieu nommé" ? "ed-lieux-ia" : undefined} onPointerDown={choisir(c.valeur)}>{c.valeur}</button>)}
          </div>
        ) : null}
      </div>
      <div key="saisie" className="ed-txt ed-txt--edit" style={style} contentEditable suppressContentEditableWarning role="textbox" aria-label={`Texte : ${LIBELLE[f.role]}`}
        ref={(n) => {
          if (n && !n.dataset.pret) {
            n.dataset.pret = "1";
            n.textContent = libelle ? f.parDefaut ?? "" : f.contenu;
            setTimeout(() => {
              if (!n.isConnected) return;
              n.focus();
              const s = window.getSelection();
              if (s) { s.selectAllChildren(n); s.collapseToEnd(); }
            }, 0);
          }
        }}
        onBlur={(e) => { if ((e.relatedTarget as HTMLElement | null)?.closest?.(".ed-nuances, .ed-tforme")) return; fermerTexteDom(envoyer); }}
        onKeyDown={(e) => { if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) { e.preventDefault(); e.currentTarget.blur(); } }} />
      </>
    );
  }
  const ouvrir = fantome || ro ? undefined : (e: React.MouseEvent) => { e.stopPropagation(); majUi({ texteSel: refT }); envoyer({ type: "ouvrirTexte", ref: refT }); };
  const clavier = fantome || ro ? undefined : (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); majUi({ texteSel: refT }); envoyer({ type: "ouvrirTexte", ref: refT }); } };
  if (repereGeant) {
    return (
      <>
      {barre}
      {panneau}
      <div className="ed-txt ed-txt--geant-vide" style={st} data-texte={fantome ? undefined : `${refT.plancheId}|${refT.cible}|${refT.index}`} role={fantome ? undefined : "button"} tabIndex={fantome || ro ? -1 : 0}
        aria-label={fantome ? undefined : `Modifier : ${REPERE_GEANT}`} onClick={ouvrir} onKeyDown={clavier}>
        <span>{REPERE_GEANT}</span>
      </div>
      </>
    );
  }
  const visible = libelle ? f.parDefaut ?? (f.contenu || LIBELLE[f.role]) : f.contenu;
  const ecrit = ts && !mise ? texteTypo(visible) : visible;
  return (
    <>
    {barre}
    {panneau}
    {alertes}
    <div key="vue" className={cls("ed-txt", libelle && !f.parDefaut && "ed-txt--libelle", libelle && f.parDefaut && "ed-txt--auto", !f.tient && "ed-txt--trop")} style={style} data-texte={fantome ? undefined : `${refT.plancheId}|${refT.cible}|${refT.index}`} role={fantome ? undefined : "button"} tabIndex={fantome || ro ? -1 : 0}
      aria-label={fantome ? undefined : `Modifier : ${libelle ? f.parDefaut ?? LIBELLE[f.role] : f.contenu}`} title={f.tient ? undefined : "Trop long pour son cadre"}
      onClick={ouvrir} onKeyDown={clavier}>
      {mise ? (
        <span className="ed-txt-f" style={styleBoiteForme(mise)}>
          {contenuForme(ts ? texteTypo(visible) : visible, f.forme, ts ? ts.capitales : false)}
        </span>
      ) : ecrit}
    </div>
    </>
  );
}

