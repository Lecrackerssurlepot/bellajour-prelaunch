/* Les pages que « Vos goûts » montre (01/12/2026) : des dessins en CSS, portés de la
   maquette validée du 24/11 (`DUELS`, `F`), pas des images.
   04/12 (D36, huit questions) : les huit questions ont chacune un dessin par réponse
   (`PagesDuel` : `dense`, `couleur`, `typo`, `rythme` de la maquette du 24/11 ; `PagesNouvelles` :
   `ton`, `mots`, `gens`, `chapitres`). Le mur et les duels `texte` / `recit` sont rangés dans
   archive/gouts-mur-2026-12/. Les titres d'exemple portent le nom de l'événement (`titre`).

   Une page est un bloc d'image et des lignes de texte schématiques. Les images sont des
   vignettes de l'édition elle-même (`photos`, déjà signées côté serveur) ; sans elles, des
   aplats neutres : jamais une image de la maquette, jamais celle d'un tiers.
   Rien ici ne s'adresse à un lecteur d'écran : chaque dessin est dans un bouton ou une
   figure qui porte son propre libellé (`aria-hidden`).
   Composant sans état, utilisable côté serveur comme côté client. */

import type { CleQuestion } from "@/lib/collectif/gouts";

/** Les questions qui ont un dessin de la maquette du 24/11 (deux réponses chacune). */
export const QUESTIONS_DESSINEES = ["dense", "couleur", "typo", "rythme"] as const;
export type CleDessinee = (typeof QUESTIONS_DESSINEES)[number];
export const estDessinee = (cle: CleQuestion): cle is CleDessinee => (QUESTIONS_DESSINEES as readonly string[]).includes(cle);

export type Photos = readonly string[];

/** Un bloc d'image : la vignette n°`n` de l'édition. Avec moins de six vignettes, un bloc que les vraies photos
 *  ne couvrent pas reste un aplat neutre (la même photo n'est jamais répétée) ; jamais une image d'un tiers. */
function Ph({ n, photos, style }: { n: number; photos: Photos; style?: React.CSSProperties }) {
  const k = n % 6;
  const src = photos[k];
  if (!src) return <i className={`ec-gt-ph ec-gt-ph--${k}`} style={style} />;
  return <img className="ec-gt-ph" src={src} alt="" loading="lazy" decoding="async" style={style} />;
}

/** Une ligne de texte schématique (largeur en %). */
const Li = ({ w }: { w?: number }) => <i className="ec-gt-li" style={w ? { width: `${w}%` } : undefined} />;

const Titre = ({ mod, children }: { mod?: boolean; children: React.ReactNode }) => <span className={mod ? "ec-gt-t ec-gt-t--mod" : "ec-gt-t"}>{children}</span>;

type Classe = string | undefined;
const Pg = ({ c, style, children }: { c?: Classe; style?: React.CSSProperties; children?: React.ReactNode }) => (
  <div className={c ? `ec-gt-pg ${c}` : "ec-gt-pg"} style={style}>
    {children}
  </div>
);

/** Une double page (ou une page seule). */
const Sp = ({ seule, children }: { seule?: boolean; children: React.ReactNode }) => (
  <div className={seule ? "ec-gt-sp ec-gt-sp--seule" : "ec-gt-sp"} aria-hidden="true">
    {children}
  </div>
);

/**
 * Les deux pages d'un duel : `option` 0 ou 1, comme les deux boutons de la maquette
 * (`DUELS[i][2]` et `[3]`). Même dessin, mêmes proportions.
 */
export function PagesDuel({ cle, option, photos, titre = "Le titre" }: { cle: CleDessinee; option: 0 | 1; photos: Photos; titre?: string }) {
  switch (cle) {
    case "dense":
      return option === 0 ? (
        <Sp>
          <Pg>
            <Ph n={0} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--large">
            <Ph n={3} photos={photos} />
          </Pg>
        </Sp>
      ) : (
        <Sp>
          <Pg c="ec-gt-pg--deux">
            <Ph n={0} photos={photos} />
            <Ph n={2} photos={photos} />
            <Ph n={4} photos={photos} />
            <Ph n={5} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--deux ec-gt-pg--haut">
            <Ph n={3} photos={photos} style={{ gridColumn: "span 2" }} />
            <Ph n={1} photos={photos} />
            <Ph n={4} photos={photos} />
          </Pg>
        </Sp>
      );
    case "couleur": {
      const c = option === 1 ? "ec-gt-pg--aplat" : undefined;
      return (
        <Sp>
          <Pg c={c}>
            <Ph n={3} photos={photos} />
          </Pg>
          <Pg c={c ? `${c} ec-gt-pg--image-titre` : "ec-gt-pg--image-titre"}>
            <Ph n={4} photos={photos} />
            <Titre>{titre}</Titre>
          </Pg>
        </Sp>
      );
    }
    case "typo":
      return (
        <Sp>
          <Pg c="ec-gt-pg--nu">
            <Ph n={1} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--nuit ec-gt-pg--centre">
            <Li w={30} />
            <Titre mod={option === 1}>{titre}</Titre>
          </Pg>
        </Sp>
      );
    case "rythme":
      return option === 0 ? (
        <Sp>
          <Pg>
            <Ph n={1} photos={photos} />
          </Pg>
          <Pg>
            <Ph n={5} photos={photos} />
          </Pg>
        </Sp>
      ) : (
        <Sp>
          <Pg c="ec-gt-pg--nu ec-gt-pg--pont">
            <Ph n={2} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--nu" />
        </Sp>
      );
  }
}

/** Les dessins des réponses de `ton`, `mots`, `gens`, `chapitres` (04/12). */
export function PagesNouvelles({ cle, option, photos, titre }: { cle: CleQuestion; option: number; photos: Photos; titre: string }) {
  const k = `${cle}:${option}`;
  switch (k) {
    case "ton:0":
      /* Institutionnel : sobre, photo cadrée dans des marges avec sa légende, titre en capitales fines. */
      return (
        <Sp>
          <Pg c="ec-gt-pg--cadre">
            <Ph n={0} photos={photos} />
            <Li w={60} />
          </Pg>
          <Pg c="ec-gt-pg--centre">
            <span className="ec-gt-t ec-gt-t--fin">{titre}</span>
            <i className="ec-gt-fil" />
            <Li w={70} />
            <Li w={55} />
          </Pg>
        </Sp>
      );
    case "ton:1":
      /* Festif : photo à fond perdu, grand titre posé sur l'image, une seconde photo inclinée. */
      return (
        <Sp>
          <Pg c="ec-gt-pg--nu">
            <Ph n={0} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--nu">
            <Ph n={1} photos={photos} />
            <span className="ec-gt-t ec-gt-sur-img">{titre}</span>
            <span className="ec-gt-incl">
              <Ph n={2} photos={photos} />
            </span>
          </Pg>
        </Sp>
      );
    case "mots:0":
      /* Presque pas de texte : des photos seules. */
      return (
        <Sp>
          <Pg>
            <Ph n={0} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--2l">
            <Ph n={1} photos={photos} />
            <Ph n={2} photos={photos} />
          </Pg>
        </Sp>
      );
    case "mots:1":
      /* Légendes : une ligne sous chaque photo. */
      return (
        <Sp>
          <Pg c="ec-gt-pg--leg2">
            <Ph n={0} photos={photos} />
            <Li w={60} />
            <Ph n={1} photos={photos} />
            <Li w={45} />
          </Pg>
          <Pg c="ec-gt-pg--leg2">
            <Ph n={2} photos={photos} />
            <Li w={55} />
            <Ph n={3} photos={photos} />
            <Li w={65} />
          </Pg>
        </Sp>
      );
    case "mots:2":
      /* Un vrai texte : une colonne de texte à côté d'une photo. */
      return (
        <Sp>
          <Pg>
            <Ph n={0} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--texte">
            <i className="ec-gt-barre" style={{ width: "55%" }} />
            {[100, 96, 100, 92, 100, 98, 100, 90, 100, 60].map((w, i) => (
              <Li key={i} w={w} />
            ))}
          </Pg>
        </Sp>
      );
    case "gens:0":
      /* Groupes partout : une grande photo de groupe sur chaque page. */
      return (
        <Sp>
          <Pg c="ec-gt-pg--legende">
            <Ph n={0} photos={photos} />
            <Li w={50} />
          </Pg>
          <Pg c="ec-gt-pg--legende">
            <Ph n={1} photos={photos} />
            <Li w={60} />
          </Pg>
        </Sp>
      );
    case "gens:1":
      /* Quelques-uns : un groupe parmi des photos plus petites. */
      return (
        <Sp>
          <Pg c="ec-gt-pg--grand-petits">
            <Ph n={0} photos={photos} style={{ gridColumn: "span 2" }} />
            <Ph n={1} photos={photos} />
            <Ph n={2} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--2x2">
            <Ph n={3} photos={photos} />
            <Ph n={4} photos={photos} />
            <Ph n={5} photos={photos} />
            <Ph n={1} photos={photos} />
          </Pg>
        </Sp>
      );
    case "gens:2":
      /* Fin du livre : une dernière page, la photo de groupe et « Merci ». */
      return (
        <Sp>
          <Pg>
            <Ph n={1} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--fin">
            <Ph n={0} photos={photos} />
            <Titre>Merci</Titre>
          </Pg>
        </Sp>
      );
    case "chapitres:0":
      /* Par moments : une page d'ouverture de chapitre face à une photo. */
      return (
        <Sp>
          <Pg c="ec-gt-pg--debut">
            <span className="ec-gt-t ec-gt-t--grand">Samedi soir</span>
            <i className="ec-gt-fil" />
          </Pg>
          <Pg c="ec-gt-pg--nu">
            <Ph n={0} photos={photos} />
          </Pg>
        </Sp>
      );
    default:
      /* Un seul fil : des pages de photos qui s'enchaînent, sans intitulé. */
      return (
        <Sp>
          <Pg c="ec-gt-pg--2l">
            <Ph n={0} photos={photos} />
            <Ph n={1} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--2l">
            <Ph n={2} photos={photos} />
            <Ph n={3} photos={photos} />
          </Pg>
        </Sp>
      );
  }
}

/** Le dessin d'une réponse, quelle que soit la question. `titre` : le nom de l'événement (« Le titre » à défaut). */
export function DessinReponse({ cle, option, photos, titre }: { cle: CleQuestion; option: number; photos: Photos; titre?: string }) {
  const t = titre?.trim() || "Le titre";
  if (estDessinee(cle) && (option === 0 || option === 1)) return <PagesDuel cle={cle} option={option} photos={photos} titre={t} />;
  return <PagesNouvelles cle={cle} option={option} photos={photos} titre={t} />;
}
