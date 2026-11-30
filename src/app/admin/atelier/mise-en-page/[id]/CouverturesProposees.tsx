"use client";

import { aplatsDeCouverture, cadresDeCouverture, couvertureDe, type CadrePhoto, type CadreCouvertureEcran } from "@/lib/mise-en-page/editeur";
import { proposerCouvertures } from "@/lib/mise-en-page/editeur/gestesCouverture";
import { contenuImprime, gabaritCouverture, idsCouverture, type Couverture } from "@/lib/mise-en-page/couverture";
import { PAGE_H, PAGE_L, largeurCouverture } from "@/lib/mise-en-page/geometrie";
import { couverturesProposeesDe } from "@/lib/mise-en-page/sauvegarde";
import { texteTypo } from "@/lib/mise-en-page/style";
import { COVER_MODELS } from "@/app/(atelier)/composer/coverModels";
import { cls, pc, useEd } from "./contexte";
import { grandeDe, vignetteDe } from "./images";
import { styleTexteCouv, useDosCouverture } from "./SceneCouverture";

/* C22 (30/11) : les trois couvertures. La rangée sous la couverture montre l'active (marquée) et les propositions, chacune DESSINÉE pour
   de vrai (la 1re : aplats, photos recadrées, titre : les mêmes calculs que la scène). Un clic = `choisirCouvertureProposee` (l'active et
   la proposition échangent leur place, tout leur travail est gardé). Sans proposition : une seule entrée, « 3 couvertures ». Les photos
   d'une proposition ne comptent nulle part tant qu'elle n'est pas choisie ; une fois choisie, M-10 (Composer.tsx) recompose l'intérieur
   sans elle, comme pour une photo posée à la main. */

const HAUTEUR = 56;

/** La 1re d'une couverture, en petit : les cadres et les aplats de la scène, rognés à la face. */
function Face({ c, active }: { c: Couverture; active: boolean }) {
  const { etat, adresses } = useEd();
  const dos = useDosCouverture();
  const d = dos.dos ?? 3;
  const W = largeurCouverture(d);
  const e = active ? etat : { ...etat, magazine: { ...etat.magazine, couverture: c } };
  const largeur = (HAUTEUR * PAGE_L) / PAGE_H;
  const echelle = largeur / PAGE_L;
  const premiere = (f: { x: number; l: number }) => f.x + f.l > PAGE_L + d;
  const cadres = cadresDeCouverture(e, d).filter((f) => f.face === "premiere");
  const aplats = aplatsDeCouverture(e, d).filter(premiere);
  return (
    <span className="ed-mc-face" style={{ width: largeur, height: HAUTEUR }} aria-hidden="true">
      <span className="ed-mc-toile" style={{ width: W * echelle, height: HAUTEUR, left: -(PAGE_L + d) * echelle }}>
        {aplats.map((a, i) => (
          <i key={`a${i}`} className={cls("ed-aplat", `ed-aplat--${a.teinte}`)} style={{ left: pc(a.x, W), top: pc(a.y, PAGE_H), width: pc(a.l, W), height: pc(a.h, PAGE_H) }} />
        ))}
        {cadres.map((f) => (f.role === "photo" ? <PhotoMini key={`p${f.ref.index}`} f={f} W={W} src={f.photoId ? vignetteDe(adresses.get(f.photoId)) ?? grandeDe(adresses.get(f.photoId)) : null} /> : <TexteMini key={`t${f.ref.index}`} f={f} W={W} />))}
      </span>
      <span className="ed-mc-voile" />
    </span>
  );

}

function PhotoMini({ f, W, src }: { f: CadreCouvertureEcran & CadrePhoto; W: number; src: string | null }) {
  const st: React.CSSProperties = {
    left: pc(f.x, W), top: pc(f.y, PAGE_H), width: pc(f.l, W), height: pc(f.h, PAGE_H),
    ...(f.rotation ? { transform: `rotate(${f.rotation}deg)` } : {}),
    ...(f.rayon ? { borderRadius: `${(f.rayon / W) * 100}cqw` } : {}),
  };
  const k = f.cadrage;
  return (
    <span className={cls("ed-mc-cadre", !f.photoId && "ed-mc-cadre--vide")} style={st}>
      {f.photoId && src ? <img src={src} alt="" decoding="async" draggable={false} style={{ left: pc(k.x, f.l), top: pc(k.y, f.h), width: pc(k.l, f.l), height: pc(k.h, f.h) }} /> : null}
      {f.bord ? <span className="ed-bord" style={{ borderWidth: `${(f.bord / W) * 100}cqw` }} /> : null}
    </span>
  );
}

function TexteMini({ f, W }: { f: CadreCouvertureEcran & { role: "titre" | "texte" | "legende"; repeter: number }; W: number }) {
  const vu = f.vide ? f.parDefaut ?? f.contenu : f.contenu;
  const txt = contenuImprime(vu, { repeter: f.repeter });
  return <span className="ed-mc-txt" style={styleTexteCouv(f, W, 0)}>{f.style ? texteTypo(txt) : txt}</span>;
}

/** Le nom du modèle choisi à la commande, ou null (aucun, « aucune », inconnu). */
function modeleDuClient(id: string | null | undefined): string | null {
  const m = id ? COVER_MODELS.find((x) => x.id === id.trim()) : undefined;
  return m ? m.nom : null;
}

export function CouverturesProposees() {
  const { etat, envoyer, gesteAvecAnnuler, lectureSeule: ro } = useEd();
  const active = couvertureDe(etat.magazine);
  const autres = couverturesProposeesDe(etat.magazine);
  const modele = modeleDuClient(etat.projet?.dossier?.modeleCouverture);
  const nomDe = (c: Couverture): string => gabaritCouverture(c.templateId)?.nom ?? "Couverture";

  const proposer = () => {
    /* le geste est refusé sans rien dire : on le dit ici, en peu de mots (même calcul que le geste, il ne change rien) */
    const is = proposerCouvertures(etat.magazine, etat.catalogue, { modele: etat.projet?.dossier?.modeleCouverture ?? null });
    if (is.refus) {
      envoyer({ type: "annoncer", texte: idsCouverture(etat.magazine.couverture).length || (etat.magazine.tri?.etiquettes?.couverture ?? []).length ? "Pas d'autre couverture" : "Posez d'abord une photo" });
      return;
    }
    gesteAvecAnnuler({ type: "proposerCouvertures" }, "3 couvertures proposées");
  };

  if (!autres.length && ro) return null;
  return (
    <div className="ed-mc" role="group" aria-label="Couvertures">
      {autres.length ? (
        <>
          <ul className="ed-mc-liste">
            <li className="ed-mc-item ed-mc-item--active">
              <span className="ed-mc-vignette" aria-current="true" aria-label={`Couverture active : ${nomDe(active)}`} title={`${nomDe(active)} · active`}>
                <Face c={active} active />
              </span>
            </li>
            {autres.map((c, i) => (
              <li key={`${c.templateId}-${i}`} className="ed-mc-item">
                <button type="button" className="ed-mc-vignette" disabled={ro} aria-label={`Choisir la couverture ${nomDe(c)}`} title={nomDe(c)}
                  onClick={() => gesteAvecAnnuler({ type: "choisirCouvertureProposee", index: i }, "Couverture changée")}
                  onKeyDown={(e) => { if ((e.key === "Delete" || e.key === "Backspace") && !ro) { e.preventDefault(); envoyer({ type: "retirerCouvertureProposee", index: i }); } }}>
                  <Face c={c} active={false} />
                </button>
                {ro ? null : <button type="button" className="ed-mc-x" aria-label={`Retirer la couverture ${nomDe(c)}`} onClick={() => envoyer({ type: "retirerCouvertureProposee", index: i })}>×</button>}
              </li>
            ))}
          </ul>
          <span className="ed-mc-nom">{nomDe(active)}</span>
        </>
      ) : (
        <button type="button" className="ed-bt" onClick={proposer}>3 couvertures</button>
      )}
      {modele ? <span className="ed-mc-modele">Choix du client : <b>{modele}</b></span> : null}
    </div>
  );
}
