/* La proposition de style, vue par le CLIENT (lot 2, tranche 3, 01/12) : deux pièces SANS geste.

   - `EncartAttente` : « L'atelier prépare votre proposition », tant que rien n'est publié (à préparer
     ou brouillon, le client ne fait pas la différence : `encartClient`).
   - `VueProposition` : ce que l'atelier a publié, en lecture SOBRE : le titre, l'ambiance montrée en
     premier (ses quatre pastilles, l'échantillon de ses typographies EN IMAGE), les couvertures
     candidates, le déroulé. Ni valider, ni note, ni « Autre style », ni livre en volume : l'écran
     complet est la tranche 4. Les mots viennent tous de `TEXTES_PROPOSITION`.

   Aucun hook, aucune interaction : le composant s'importe côté serveur comme côté client. Les quatre
   couleurs d'une palette viennent des DONNÉES (la palette d'un style) : elles se posent en style en
   ligne sur les pastilles, jamais écrites ici. Aucune police n'est servie. */

import { TEXTES_PROPOSITION, couleursDuTemps, encartClient } from "@/lib/collectif/propositionStyle";
import type { MagazineProposition, PhotoClient } from "../donneesProposition";
import "./proposition.css";

export function EncartAttente({ nom }: { nom?: string }) {
  const e = encartClient("brouillon");
  return (
    <section className="ec-pr ec-pr--attente" aria-label={nom ? `${e.titre}, ${nom}` : e.titre}>
      {nom ? <p className="ec-gt-eti">{nom}</p> : null}
      <h2 className="ec-pr-attente-titre">{e.titre}</h2>
      <p className="ec-gt-chapo">{e.texte}</p>
    </section>
  );
}

function Couverture({ photo, rang }: { photo: PhotoClient; rang: number }) {
  return photo.vignette ? <img className="ec-pr-couv" src={photo.vignette} alt={`Couverture ${rang}`} loading="lazy" decoding="async" /> : null;
}

export function VueProposition({ magazine, avecNom }: { magazine: MagazineProposition; avecNom: boolean }) {
  const p = magazine.proposition;
  if (!p) return null;
  /* L'ambiance que le client a retenue (tranche 4) si elle existe, sinon celle montrée en premier. */
  const ambiance = p.ambiances.find((a) => a.cle === p.choix.ambiance) ?? p.ambiances[0] ?? null;
  const couleurs = ambiance?.palette?.couleurs ?? [];
  const validee = p.etat === "validee";

  return (
    <section className="ec-pr" aria-label={`${TEXTES_PROPOSITION.etiquette}${avecNom ? `, ${magazine.nom}` : ""}`}>
      <div className="ec-pr-tete">
        <p className="ec-gt-eti">
          {TEXTES_PROPOSITION.etiquette}
          {avecNom ? ` · ${magazine.nom}` : ""}
        </p>
        <span className={validee ? "ec-pr-etat ec-pr-etat--ok" : "ec-pr-etat"}>{validee ? TEXTES_PROPOSITION.documentValidee : TEXTES_PROPOSITION.documentAValider}</span>
      </div>
      <h2 className="ec-gt-titre ec-pr-titre">{p.titre}</h2>

      <div className="ec-pr-haut">
        {ambiance ? (
          <div className="ec-pr-ambiance">
            <strong className="ec-pr-ambiance-nom">{ambiance.nom}</strong>
            {ambiance.palette ? (
              <span className="ec-pr-palette" role="img" aria-label={`Palette ${ambiance.palette.nom}`}>
                {ambiance.palette.couleurs.map((c, i) => (
                  <span key={i} style={{ background: c }} />
                ))}
              </span>
            ) : null}
            {ambiance.palette ? <span className="ec-note">{ambiance.palette.nom}</span> : null}
            {ambiance.typo ? (
              ambiance.typo.echantillon ? (
                <img
                  className="ec-pr-echantillon"
                  src={ambiance.typo.echantillon}
                  srcSet={ambiance.typo.echantillonSrcSet ?? undefined}
                  sizes={ambiance.typo.echantillonSrcSet ? "(max-width: 860px) 90vw, 360px" : undefined}
                  alt={`Typographies ${[ambiance.typo.titres, ambiance.typo.texte].filter(Boolean).join(" et ")}`}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span className="ec-pr-aa">
                  <b aria-hidden="true">Aa</b>
                  <span>{[ambiance.typo.titres, ambiance.typo.texte].filter(Boolean).join(" et ")}</span>
                </span>
              )
            ) : null}
          </div>
        ) : null}
        {p.couvertures.length ? (
          <ul className="ec-pr-couvs">
            {p.couvertures.map((c, i) => (
              <li key={c.id}>
                <Couverture photo={c} rang={i + 1} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="ec-pr-deroule">
        <p className="ec-gt-eti">
          {TEXTES_PROPOSITION.leDeroule} · {TEXTES_PROPOSITION.nTemps(p.deroule.length)}
          {p.pages !== null ? ` · ${p.pages} pages` : ""}
        </p>
        <ol className="ec-pr-temps">
          {p.deroule.map((t, i) => (
            <li key={t.cle} className="ec-pr-un">
              {couleurs.length ? (
                <span className="ec-pr-points" aria-hidden="true">
                  {couleursDuTemps(couleurs, i).map((c, k) => (
                    <span key={k} style={{ background: c }} />
                  ))}
                </span>
              ) : null}
              <span className="ec-pr-un-texte">
                <strong>{t.nom}</strong>
                <span className="ec-note">{[t.repere, TEXTES_PROPOSITION.ligneTemps(t.densite, t.pages)].filter(Boolean).join(" · ")}</span>
                {t.phrase ? <span className="ec-pr-phrase">{t.phrase}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
