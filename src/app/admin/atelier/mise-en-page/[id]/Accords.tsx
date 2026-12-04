"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { CATALOGUE_ACCORDS, candidatDuCatalogue, nuancierDeLAccord, proposerAccords, type NiveauAccord, type PhotoCouleur } from "@/lib/mise-en-page/accordsCouleurs";
import { ROLES_COULEUR, type CouleursNuancier } from "@/lib/mise-en-page/nuancier";
import { cls } from "./contexte";

/**
 * Lot 4 de la refonte UX (03/12) : TOUS les accords du catalogue (fiche C25) dans le panneau Style, plus les accords À SOI.
 * - « Suggérés » : les meilleurs pour ces photos (`proposerAccords`, le calcul du moteur, jamais refait ici) ; « Sobre », « Éditorial »,
 *   « Affirmé » : tout le catalogue par niveau ; une recherche par nom ou par famille (« bleu », « terre »…).
 * - Un clic pose l'accord calé sur les photos (`candidatDuCatalogue` puis `nuancierDeLAccord`) : les six rôles du nuancier changent, donc
 *   tout le magazine d'un coup, en un geste annulable.
 * - « Mes accords » : le nuancier courant ENREGISTRÉ sous un nom, gardé sur ce Mac (mémoire locale `bj-mep-accords-perso`) : rien n'est
 *   écrit en base (une table partagée attend l'accord de Mathias).
 */

type AccordPerso = { id: string; nom: string; couleurs: CouleursNuancier };
type Onglet = "suggeres" | NiveauAccord | "miens";
const ONGLETS: { o: Onglet; mot: string }[] = [
  { o: "suggeres", mot: "Suggérés" }, { o: "sobre", mot: "Sobre" }, { o: "éditorial", mot: "Éditorial" }, { o: "affirmé", mot: "Affirmé" }, { o: "miens", mot: "Les miens" },
];
const CLE = "bj-mep-accords-perso";
const SUGGERES = 6;

/* la mémoire locale, lue par un magasin externe (jamais de setState d'hydratation) */
const auditeurs = new Set<() => void>();
let instantane: string | null = null;
const lire = (): string | null => {
  try { return window.localStorage.getItem(CLE); } catch { return null; }
};
const abonner = (fn: () => void) => { auditeurs.add(fn); return () => { auditeurs.delete(fn); }; };
const instant = (): string | null => { if (instantane === null) instantane = lire() ?? "[]"; return instantane; };
function ecrire(liste: AccordPerso[]) {
  instantane = JSON.stringify(liste);
  try { window.localStorage.setItem(CLE, instantane); } catch { /* mémoire indisponible : la liste vit le temps de la page */ }
  auditeurs.forEach((f) => f());
}
const estHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/.test(v);
function relire(brut: string | null): AccordPerso[] {
  try {
    const v: unknown = JSON.parse(brut ?? "[]");
    if (!Array.isArray(v)) return [];
    return v.filter((a): a is AccordPerso => !!a && typeof a === "object" && typeof (a as AccordPerso).id === "string" && typeof (a as AccordPerso).nom === "string"
      && !!(a as AccordPerso).couleurs && ROLES_COULEUR.every((r) => estHex((a as AccordPerso).couleurs[r])));
  } catch { return []; }
}

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const memes = (a: CouleursNuancier, b: CouleursNuancier) => ROLES_COULEUR.every((r) => a[r] === b[r]);

export function Accords({ palettes, couleurs, ro, onPoser }: { palettes: string[][]; couleurs: CouleursNuancier; ro: boolean; onPoser: (c: CouleursNuancier) => void }) {
  const [onglet, setOnglet] = useState<Onglet>("suggeres");
  const [cherche, setCherche] = useState("");
  const [nom, setNom] = useState("");
  const brut = useSyncExternalStore(abonner, instant, () => "[]");
  const miens = useMemo(() => relire(brut), [brut]);
  const photos: PhotoCouleur[] = useMemo(() => palettes.map((p) => ({ palette: p })), [palettes]);
  const suggeres = useMemo(() => (photos.length ? proposerAccords(photos, null, SUGGERES).candidats.map((c) => c.id) : []), [photos]);

  const q = sansAccents(cherche.trim());
  const liste = useMemo(() => {
    const base = onglet === "suggeres" && !q ? suggeres.flatMap((id) => CATALOGUE_ACCORDS.filter((a) => a.id === id))
      : onglet === "miens" ? [] : CATALOGUE_ACCORDS.filter((a) => onglet === "suggeres" || a.niveau === onglet);
    return q ? base.filter((a) => sansAccents(`${a.nom} ${a.familleNom}`).includes(q)) : base;
  }, [onglet, q, suggeres]);

  const poserCatalogue = (id: string) => {
    const c = candidatDuCatalogue(id, photos);
    if (c && !ro) onPoser(nuancierDeLAccord(c));
  };
  const enregistrer = () => {
    const n = nom.trim() || `Mon accord ${miens.length + 1}`;
    ecrire([{ id: `perso-${Date.now().toString(36)}`, nom: n, couleurs: { ...couleurs } }, ...miens]);
    setNom("");
    setOnglet("miens");
  };
  const oublier = (id: string) => ecrire(miens.filter((a) => a.id !== id));
  const dejaGarde = miens.some((a) => memes(a.couleurs, couleurs));

  return (
    <div className="ed-acc" role="group" aria-label="Accords">
      <div className="ed-acc-t"><b>Accords</b><small>{CATALOGUE_ACCORDS.length}</small></div>
      <div className="ed-acc-onglets" role="tablist">
        {ONGLETS.map(({ o, mot }) => (
          <button key={o} type="button" role="tab" aria-selected={onglet === o} onClick={() => setOnglet(o)}>{mot}{o === "miens" && miens.length ? ` · ${miens.length}` : ""}</button>
        ))}
      </div>
      {onglet === "miens" ? (
        <>
          <div className="ed-acc-garder">
            <input type="text" value={nom} maxLength={40} placeholder="Nom" aria-label="Nom de l'accord" disabled={ro} onChange={(e) => setNom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !dejaGarde && !ro) enregistrer(); }} />
            <button type="button" className="ed-bt" disabled={ro || dejaGarde} title={dejaGarde ? "Déjà gardé" : "Garder ces six couleurs"} onClick={enregistrer}>{dejaGarde ? "Gardé" : "Garder"}</button>
          </div>
          <div className="ed-acc-liste">
            {miens.length ? miens.map((a) => (
              <div key={a.id} className={cls("ed-acc-l", memes(a.couleurs, couleurs) && "ed-acc-l--pose")}>
                <button type="button" className="ed-acc-ligne" disabled={ro} aria-pressed={memes(a.couleurs, couleurs)} onClick={() => onPoser({ ...a.couleurs })}>
                  <span className="ed-sty-mini" aria-hidden="true">{ROLES_COULEUR.map((r) => <i key={r} style={{ background: a.couleurs[r] }} />)}</span>
                  <span className="ed-acc-nom">{a.nom}</span>
                </button>
                <button type="button" className="ed-acc-x" aria-label={`Oublier ${a.nom}`} onClick={() => oublier(a.id)}>×</button>
              </div>
            )) : <p className="ed-sty-vide">Aucun. Garder le nuancier du moment.</p>}
          </div>
          <p className="ed-acc-note">Gardés sur ce Mac.</p>
        </>
      ) : (
        <>
          <input type="search" className="ed-acc-cherche" value={cherche} placeholder="bleu, beige, terre…" aria-label="Chercher un accord" onChange={(e) => setCherche(e.target.value)} />
          <div className="ed-acc-liste">
            {liste.length ? liste.map((a) => (
              <button key={a.id} type="button" className="ed-acc-ligne" disabled={ro} title={`${a.familleNom} · ${a.id}`} onClick={() => poserCatalogue(a.id)}>
                <span className="ed-acc-tri" aria-hidden="true"><i style={{ background: a.clair.hex }} /><i style={{ background: a.profond.hex }} /><i style={{ background: a.accent.hex }} /></span>
                <span className="ed-acc-nom">{a.nom}</span>
                <small>{a.niveau}</small>
              </button>
            )) : <p className="ed-sty-vide">{onglet === "suggeres" && !photos.length ? "Photos pas encore lues." : "Aucun accord."}</p>}
          </div>
        </>
      )}
    </div>
  );
}
