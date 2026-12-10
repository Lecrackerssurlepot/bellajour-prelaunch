"use client";

/* « Photos par personne » d'un lien (10/12, Mathias : « là, c'est que 10, 30, 50, mais ça pourrait être 20 ou autrement ») :
   un nombre LIBRE au − / +, de 1 au plus haut permis (`max`, le plafond de l'atelier ou 100), et les raccourcis 10, 20, 30, 50.
   « Sans limite » ne s'affiche que si l'atelier l'a laissé au client (`sansLimitePossible`, `sansLimitePermise` côté serveur)
   ou si le lien l'est déjà (il le reste). Utilisé par la création d'un lien, sa modification et « Modifier » sous le QR. */

import { RACCOURCIS_LIEN } from "@/lib/collectif/plafonds";

export default function NombreParPersonne(p: {
  valeur: number;
  sansLimite: boolean;
  max: number;
  sansLimitePossible: boolean;
  onChange: (valeur: number, sansLimite: boolean) => void;
}) {
  const borne = (n: number) => Math.min(Math.max(1, Math.round(n)), p.max);
  const n = borne(p.valeur);
  return (
    <div className="ec-lien-plafond">
      <div className="ec-lien-plafond-tete">
        <span className="ec-texte">Photos par personne</span>
        <strong className="ec-lien-valeur">{p.sansLimite ? "Sans limite" : `${n} photo${n > 1 ? "s" : ""}`}</strong>
      </div>
      <div className="ec-nombre-pas" role="group" aria-label="Photos par personne">
        <button type="button" aria-label="Une photo de moins" disabled={!p.sansLimite && n <= 1} onClick={() => p.onChange(p.sansLimite ? p.max : borne(n - 1), false)}>
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          aria-label="Nombre de photos par personne"
          value={p.sansLimite ? "" : String(n)}
          placeholder="∞"
          onChange={(e) => {
            const c = e.target.value.replace(/\D/g, "").slice(0, 4);
            if (c) p.onChange(borne(Number(c)), false);
          }}
        />
        <button type="button" aria-label="Une photo de plus" disabled={!p.sansLimite && n >= p.max} onClick={() => p.onChange(p.sansLimite ? p.max : borne(n + 1), false)}>
          +
        </button>
      </div>
      <div className="ec-puces">
        {RACCOURCIS_LIEN.filter((r) => r <= p.max).map((r) => (
          <button key={r} type="button" className="ec-onglet" aria-pressed={!p.sansLimite && n === r} onClick={() => p.onChange(r, false)}>
            {r}
          </button>
        ))}
        {p.sansLimitePossible || p.sansLimite ? (
          <button type="button" className="ec-onglet" aria-pressed={p.sansLimite} onClick={() => p.onChange(n, true)}>
            Sans limite
          </button>
        ) : null}
      </div>
      {!p.sansLimitePossible ? <span className="ec-note">{`Jusqu'à ${p.max}, le maximum de l'atelier.`}</span> : null}
    </div>
  );
}
