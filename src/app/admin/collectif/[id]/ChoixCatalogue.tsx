"use client";

/* Un choix dans le catalogue des styles (proposition de style, lot 2 tranche 3, 01/12) : une
   palette (ses quatre pastilles) ou des typographies (leur échantillon EN IMAGE). Un bouton dit le
   choix courant ; il déroule la liste, on touche l'option, la liste se referme.
   Les quatre couleurs viennent des DONNÉES (les palettes des styles) : elles se posent en style en
   ligne sur les pastilles, comme `FicheStyle` et la fiche des briefs. Aucune police n'est servie. */

import { useId, useState } from "react";

export type OptionCatalogue = { cle: string; libelle: string; sous: string; visuel: React.ReactNode };

export function Pastilles({ couleurs }: { couleurs: readonly string[] }) {
  return (
    <span className="eca-cc-pastilles" aria-hidden="true">
      {couleurs.map((c, i) => (
        <span key={i} style={{ background: c }} />
      ))}
    </span>
  );
}

export function Echantillon({ url, noms }: { url: string | null; noms: string }) {
  return url ? (
    <img className="eca-cc-echantillon" src={url} alt="" loading="lazy" decoding="async" />
  ) : (
    <span className="eca-cc-aa" aria-hidden="true">
      Aa
      <span>{noms}</span>
    </span>
  );
}

export default function ChoixCatalogue({
  etiquette,
  options,
  valeur,
  onChoisir,
  invalide = false,
}: {
  /** Ce que le bouton nomme pour un lecteur d'écran (« Palette de l'ambiance 1 »). */
  etiquette: string;
  options: readonly OptionCatalogue[];
  valeur: string | null;
  onChoisir: (cle: string) => void;
  invalide?: boolean;
}) {
  const liste = useId();
  const [ouvert, setOuvert] = useState(false);
  const courant = valeur === null ? null : (options.find((o) => o.cle === valeur) ?? null);

  return (
    <div className="eca-cc">
      <button
        type="button"
        className={invalide ? "eca-cc-bouton eca-cc-bouton--invalide" : "eca-cc-bouton"}
        aria-expanded={ouvert}
        aria-controls={liste}
        aria-label={`${etiquette} : ${courant ? courant.libelle : valeur ? "introuvable" : "à choisir"}`}
        onClick={() => setOuvert((o) => !o)}
      >
        {courant ? (
          <>
            {courant.visuel}
            <span className="eca-cc-texte">
              <strong>{courant.libelle}</strong>
              <span className="eca-sous">{courant.sous}</span>
            </span>
          </>
        ) : (
          <span className="eca-cc-texte eca-cc-texte--vide">{valeur ? "Plus dans le catalogue" : "À choisir"}</span>
        )}
        <svg className="eca-cc-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={ouvert ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
        </svg>
      </button>
      {ouvert ? (
        <ul className="eca-cc-liste" id={liste}>
          {options.length === 0 ? <li className="eca-vide">Le catalogue est vide.</li> : null}
          {options.map((o) => (
            <li key={o.cle}>
              <button
                type="button"
                className="eca-cc-option"
                aria-pressed={o.cle === valeur}
                onClick={() => {
                  onChoisir(o.cle);
                  setOuvert(false);
                }}
              >
                {o.visuel}
                <span className="eca-cc-texte">
                  <strong>{o.libelle}</strong>
                  <span className="eca-sous">{o.sous}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
