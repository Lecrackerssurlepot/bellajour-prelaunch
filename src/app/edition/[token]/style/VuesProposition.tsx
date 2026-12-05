"use client";

/* La page Style une fois la proposition PUBLIÉE (lot 2, tranche 4, 02/12) : trois vues, une à la fois.
   « La proposition » · « Le déroulé » · « Vos goûts » : la pastille segmentée de Photos (« Toutes · Favoris ·
   Par lien »), collée en haut du conteneur qui défile. Avant, tout tenait sur UNE longue page et « Valider »
   attendait tout en bas ; ici le bouton vit dans la barre du bas de la proposition (VueProposition.tsx), visible
   dans les trois vues.

   - La vue courante et le magazine regardé vivent dans l'URL (`?vue=deroule`, `?vue=gouts`, `?m=<rang>` ; la vue
     absente = la proposition), écrits par `history.replaceState` : un rechargement ou un lien arrive au bon endroit,
     et rien ne se recharge.
   - Les panneaux restent MONTÉS (le navigateur les masque) : changer de vue ne perd ni la file d'envoi ni un titre
     en cours de frappe. Le fondu est du CSS ; il tombe avec `prefers-reduced-motion`.
   - Un seul magazine : aucune rangée. Plusieurs : une pastille par magazine au-dessus de la barre des vues ; les
     goûts sont ceux de l'édition, la vue « Vos goûts » ne dépend pas du magazine.
   Les mots viennent de `TEXTES_PROPOSITION` et `TEXTES_GOUTS` ; « La proposition » et les libellés courts du
   téléphone n'y sont pas : ils sont posés ici. */

import { Fragment, useEffect, useRef, useState } from "react";
import { TEXTES_GOUTS } from "@/lib/collectif/gouts";
import { TEXTES_PROPOSITION } from "@/lib/collectif/propositionStyle";
import { ContexteVues, type VueCle } from "./VueProposition";

export type MagazinePublie = { rang: number; cle: string; libelle: string; noeud: React.ReactNode };

/** Les trois vues, dans l'ordre de la barre. `court` : le libellé du téléphone (`aria-label` = le long). */
const VUES: readonly { cle: VueCle; long: string; court: string }[] = [
  { cle: "proposition", long: "La proposition", court: "Proposition" },
  { cle: "deroule", long: TEXTES_PROPOSITION.leDeroule, court: "Déroulé" },
  { cle: "gouts", long: TEXTES_GOUTS.titre, court: "Goûts" },
];

export const lireVue = (v: string | undefined | null): VueCle => (VUES.some((x) => x.cle === v) ? (v as VueCle) : "proposition");

/** Écrit la vue et le magazine dans l'adresse, sans recharger ni empiler l'historique. */
function ecrireAdresse(vue: VueCle, rang: number, plusieurs: boolean) {
  const q = new URLSearchParams(window.location.search);
  if (vue === "proposition") q.delete("vue");
  else q.set("vue", vue);
  if (plusieurs) q.set("m", String(rang));
  else q.delete("m");
  const suite = q.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${suite ? `?${suite}` : ""}`);
}

export default function VuesProposition({
  magazines,
  rangInitial,
  vueInitiale,
  panneauGouts,
  attente,
}: {
  magazines: readonly MagazinePublie[];
  rangInitial: number;
  vueInitiale: VueCle;
  /** « Vos goûts » en lecture, construit par EcranGouts. */
  panneauGouts: React.ReactNode;
  /** « L'atelier prépare votre proposition » pour les magazines pas encore publiés (vue Proposition seulement). */
  attente: React.ReactNode;
}) {
  const [vue, setVue] = useState<VueCle>(vueInitiale);
  const [rang, setRang] = useState(rangInitial);
  const plusieurs = magazines.length > 1;
  const onglets = useRef<(HTMLButtonElement | null)[]>([]);
  const barre = useRef<HTMLDivElement>(null);
  const premier = useRef(true);

  /* Une autre vue ou un autre magazine : on repart du haut du contenu, sous la barre collée. Pas au premier rendu. */
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    const b = barre.current;
    const haut = b?.parentElement;
    if (!b || !haut) return;
    const arret = parseFloat(getComputedStyle(b).top) || 0;
    const defile = b.closest<HTMLElement>(".ec-gt-defile");
    const dedans = defile !== null && defile.scrollHeight > defile.clientHeight + 1 && getComputedStyle(defile).overflowY !== "visible";
    const delta = haut.getBoundingClientRect().top - ((dedans ? defile.getBoundingClientRect().top : 0) + arret);
    if (delta >= 0) return;
    if (dedans) defile.scrollTop += delta;
    else window.scrollBy(0, delta);
  }, [vue, rang]);

  function choisir(v: VueCle, r: number = rang) {
    setVue(v);
    setRang(r);
    ecrireAdresse(v, r, plusieurs);
  }

  function clavier(e: React.KeyboardEvent) {
    const i = VUES.findIndex((x) => x.cle === vue);
    let j = i;
    if (e.key === "ArrowRight") j = (i + 1) % VUES.length;
    else if (e.key === "ArrowLeft") j = (i + VUES.length - 1) % VUES.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = VUES.length - 1;
    else return;
    e.preventDefault();
    choisir(VUES[j].cle);
    onglets.current[j]?.focus();
  }

  return (
    <ContexteVues.Provider value={{ vue, rang }}>
      {plusieurs ? (
        <div className="ec-pr-mags" role="group" aria-label="Magazines">
          {magazines.map((m) => (
            <button key={m.cle} type="button" className={m.rang === rang ? "ec-pr-mag ec-pr-mag--on" : "ec-pr-mag"} aria-pressed={m.rang === rang} onClick={() => choisir(vue, m.rang)}>
              {m.libelle}
            </button>
          ))}
        </div>
      ) : null}

      <div className="ec-pr-haut" ref={barre}>
        <div className="ec-pr-seg" role="tablist" aria-label={TEXTES_PROPOSITION.etiquette} onKeyDown={clavier}>
          {VUES.map((v, i) => (
            <button
              key={v.cle}
              ref={(el) => {
                onglets.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`ec-pr-tab-${v.cle}`}
              aria-selected={vue === v.cle}
              aria-controls={v.cle === "gouts" ? "ec-pr-pan-gouts" : `ec-pr-pan-${v.cle}-${rang}`}
              aria-label={v.long}
              tabIndex={vue === v.cle ? 0 : -1}
              onClick={() => choisir(v.cle)}
            >
              <span className="ec-pr-seg-long" aria-hidden="true">
                {v.long}
              </span>
              <span className="ec-pr-seg-court" aria-hidden="true">
                {v.court}
              </span>
            </button>
          ))}
        </div>
      </div>

      {magazines.map((m) => (
        <Fragment key={m.cle}>{m.noeud}</Fragment>
      ))}

      <div className="ec-pr-panneau" id="ec-pr-pan-gouts" role="tabpanel" aria-labelledby="ec-pr-tab-gouts" hidden={vue !== "gouts"}>
        {panneauGouts}
      </div>

      {attente ? (
        <div className="ec-pr-attentes" hidden={vue !== "proposition"}>
          {attente}
        </div>
      ) : null}
    </ContexteVues.Provider>
  );
}
