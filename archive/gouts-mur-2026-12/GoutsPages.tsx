/* Les pages que « Vos goûts » montre (01/12/2026) : des dessins en CSS, portés de la
   maquette validée du 24/11 (`DUELS`, `F`), pas des images.

   Une page est un bloc d'image et des lignes de texte schématiques. Les images sont des
   vignettes de l'édition elle-même (`photos`, déjà signées côté serveur) ; sans elles, des
   aplats neutres : jamais une image de la maquette, jamais celle d'un tiers.
   Rien ici ne s'adresse à un lecteur d'écran : chaque dessin est dans un bouton ou une
   figure qui porte son propre libellé (`aria-hidden`).
   Composant sans état, utilisable côté serveur comme côté client. */

import type { ClePageMur, CleDuel } from "@/lib/collectif/gouts";

export type Photos = readonly string[];

/** Un bloc d'image : la vignette n°`n` de l'édition (on boucle), sinon un aplat neutre. */
function Ph({ n, photos, style }: { n: number; photos: Photos; style?: React.CSSProperties }) {
  if (photos.length === 0) return <i className={`ec-gt-ph ec-gt-ph--${n % 6}`} style={style} />;
  return <img className="ec-gt-ph" src={photos[n % photos.length]} alt="" loading="lazy" decoding="async" style={style} />;
}

const Ligne = ({ l }: { l?: number }) => <span className="ec-gt-li" style={l ? { width: `${l}%` } : undefined} />;
const Titre = ({ mod, children }: { mod?: boolean; children: React.ReactNode }) => <span className={mod ? "ec-gt-t ec-gt-t--mod" : "ec-gt-t"}>{children}</span>;
const Barre = ({ l }: { l?: number }) => <span className="ec-gt-barre" style={l ? { width: `${l}%` } : undefined} />;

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
export function PagesDuel({ cle, option, photos }: { cle: CleDuel; option: 0 | 1; photos: Photos }) {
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
    case "texte":
      return (
        <Sp>
          <Pg c="ec-gt-pg--nu">
            <Ph n={0} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--bas">
            <Titre>La côte</Titre>
            {option === 1 ? (
              <>
                <Ligne />
                <Ligne />
                <Ligne l={80} />
                <Ligne />
                <Ligne l={55} />
              </>
            ) : null}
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
            <Titre>La côte</Titre>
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
            <span className="ec-gt-em">Jour 8</span>
            <Titre mod={option === 1}>Le dernier soir</Titre>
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
    case "recit":
      return option === 0 ? (
        <Sp>
          <Pg c="ec-gt-pg--em-legende">
            <span className="ec-gt-em">Jour 4</span>
            <Ph n={2} photos={photos} />
            <Ligne l={70} />
          </Pg>
          <Pg c="ec-gt-pg--image-titre">
            <Ph n={0} photos={photos} />
            <Ligne l={50} />
          </Pg>
        </Sp>
      ) : (
        <Sp>
          <Pg c="ec-gt-pg--nu">
            <Ph n={2} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--nu">
            <Ph n={0} photos={photos} />
          </Pg>
        </Sp>
      );
  }
}

/**
 * Une page du MUR : les huit pages « d'exemple » de la maquette (`F`), dessinées sans
 * ses textes (des barres à la place des mots), puis les quatre secondes pages de duels
 * (`d0`, `d2`, `d4`, `d5`), que l'appelant dessine avec `PagesDuel`.
 */
export function PageExemple({ cle, photos }: { cle: Exclude<ClePageMur, "d0" | "d2" | "d4" | "d5">; photos: Photos }) {
  switch (cle) {
    case "couv":
      return (
        <Sp seule>
          <Pg c="ec-gt-pg--nu ec-gt-pg--couv">
            <Ph n={0} photos={photos} />
            <div className="ec-gt-voile">
              <Ligne l={36} />
              <Barre l={70} />
            </div>
          </Pg>
        </Sp>
      );
    case "ouv":
      return (
        <Sp>
          <Pg c="ec-gt-pg--nu">
            <Ph n={1} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--sourd ec-gt-pg--bas">
            <Ligne l={30} />
            <Barre l={60} />
            <Ligne />
            <Ligne l={85} />
          </Pg>
        </Sp>
      );
    case "bris":
      return (
        <Sp>
          <Pg c="ec-gt-pg--haut-titre">
            <Ligne l={30} />
            <Barre l={65} />
            <Ph n={2} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--legende">
            <Ph n={3} photos={photos} />
            <Ligne l={60} />
          </Pg>
        </Sp>
      );
    case "cote":
      return (
        <Sp>
          <Pg c="ec-gt-pg--nu ec-gt-pg--pont">
            <Ph n={4} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--nu ec-gt-pg--sur">
            <Barre l={70} />
          </Pg>
        </Sp>
      );
    case "cote2":
      return (
        <Sp>
          <Pg c="ec-gt-pg--legende">
            <Ph n={5} photos={photos} />
            <Ligne l={55} />
          </Pg>
          <Pg c="ec-gt-pg--nu">
            <Ph n={0} photos={photos} />
          </Pg>
        </Sp>
      );
    case "renc":
      return (
        <Sp>
          <Pg c="ec-gt-pg--haut-titre">
            <Ligne l={35} />
            <Barre l={60} />
            <Ph n={1} photos={photos} />
          </Pg>
          <Pg>
            <Ph n={2} photos={photos} />
          </Pg>
        </Sp>
      );
    case "soir":
      return (
        <Sp>
          <Pg c="ec-gt-pg--nuit">
            <Ph n={3} photos={photos} />
          </Pg>
          <Pg c="ec-gt-pg--nuit ec-gt-pg--legende">
            <Ph n={4} photos={photos} />
            <Ligne l={30} />
            <Barre l={60} />
          </Pg>
        </Sp>
      );
    case "dos":
      return (
        <Sp seule>
          <Pg c="ec-gt-pg--sourd ec-gt-pg--bas">
            <div className="ec-gt-vig">
              <Ph n={5} photos={photos} />
            </div>
            <Ligne />
            <Ligne l={70} />
            <Ligne l={40} />
          </Pg>
        </Sp>
      );
  }
}

/** Le dessin d'une page du mur, quelle qu'elle soit : un exemple, ou la seconde page d'un duel. */
export function PageDuMur({ cle, duel, photos }: { cle: ClePageMur; duel: CleDuel | null; photos: Photos }) {
  if (duel) return <PagesDuel cle={duel} option={1} photos={photos} />;
  return <PageExemple cle={cle as Exclude<ClePageMur, "d0" | "d2" | "d4" | "d5">} photos={photos} />;
}
