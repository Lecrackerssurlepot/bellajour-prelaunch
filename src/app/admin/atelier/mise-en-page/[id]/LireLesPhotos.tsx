"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { MOT_ROLE, MOT_SUJET, ROLES_PLANCHE, SUJETS_IA, corrigerTag, estRolePlanche, type Correction, type PhotoIA } from "@/lib/mise-en-page/editeur";
import { cls, useEd } from "./contexte";
import { garderLectureIA } from "./lectureIAClient";

/* ─── sur la vignette : le rôle et le sujet lus, un clic ouvre le petit choix qui les corrige (R193, R194) ─── */

const MENU_L = 280, MENU_H = 150;

export function TagsLus({ id, p }: { id: string; p: PhotoIA | undefined }) {
  const { etat, envoyer, cleProjet, lectureSeule: ro } = useEd();
  const [ouvert, setOuvert] = useState<{ x: number; y: number } | null>(null);
  if (!p?.role && !p?.sujet) return null;
  const role = p.role?.role;
  const montrerRole = estRolePlanche(role);
  const montrerSujet = !!p.sujet && p.sujet !== "autre";
  if (!montrerRole && !montrerSujet) return null;
  const corriger = (q: Correction) => {
    setOuvert(null);
    const src = etat.lectureIA?.source;
    if (!src) return;
    const r = corrigerTag(src, etat.catalogue, id, q);
    if (!r) return;
    envoyer({ type: "poserLectureIA", lecture: r.lecture });
    if (cleProjet) void garderLectureIA(cleProjet, r.lecture);
    if (r.lecon) envoyer({ type: "ajouterLecon", lecon: r.lecon });
  };
  const ouvrir = (e: React.MouseEvent) => {
    e.stopPropagation(); e.preventDefault();
    if (ro) return;
    /* le petit choix fait ≈ 270 × 150 px : il s'ouvre sous le tag, ou au-dessus s'il n'y a pas la place, sans sortir de l'écran */
    const b = e.currentTarget.getBoundingClientRect();
    const haut = b.bottom + 4 + MENU_H > window.innerHeight ? Math.max(4, b.top - 4 - MENU_H) : b.bottom + 4;
    setOuvert(ouvert ? null : { x: Math.max(4, Math.min(b.left, window.innerWidth - MENU_L - 4)), y: haut });
  };
  const corr = p.corrige;
  return (
    <>
      {montrerRole ? (
        <span className={cls("ed-rep ed-rep--lu", corr?.role && "ed-rep--corrige")} role="button" tabIndex={-1} title={corr?.role ? "Rôle corrigé" : "Rôle lu par l'IA · corriger"}
          onPointerDown={(e) => e.stopPropagation()} onClick={ouvrir}>{MOT_ROLE[role]}</span>
      ) : null}
      {montrerSujet && p.sujet ? (
        <span className={cls("ed-rep ed-rep--lu ed-rep--sujet", corr?.sujet && "ed-rep--corrige")} role="button" tabIndex={-1} title={corr?.sujet ? "Sujet corrigé" : "Sujet lu par l'IA · corriger"}
          onPointerDown={(e) => e.stopPropagation()} onClick={ouvrir}>{MOT_SUJET[p.sujet]}</span>
      ) : null}
      {/* en portail : la vignette coupe ce qui déborde, et le verre du panneau retient un `fixed` */}
      {ouvert && typeof document !== "undefined" ? createPortal(
        <span onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
          <span className="ed-ou-fond" onClick={() => setOuvert(null)} />
          <span className="ed-menu ed-tag-menu" role="menu" aria-label="Corriger" style={{ left: ouvert.x, top: ouvert.y }}>
            <span className="ed-tag-menu-t">Rôle</span>
            <span className="ed-tag-menu-l">
              {ROLES_PLANCHE.map((r) => (
                <button key={r} type="button" role="menuitemradio" aria-checked={role === r} onClick={() => corriger({ role: r })}>{MOT_ROLE[r]}</button>
              ))}
            </span>
            <span className="ed-tag-menu-t">Sujet</span>
            <span className="ed-tag-menu-l">
              {SUJETS_IA.map((s) => (
                <button key={s} type="button" role="menuitemradio" aria-checked={p.sujet === s} onClick={() => corriger({ sujet: s })}>{MOT_SUJET[s]}</button>
              ))}
            </span>
          </span>
        </span>,
        document.querySelector(".mep-editeur") ?? document.body,
      ) : null}

    </>
  );
}
