/**
 * La proposition de style vue par le CLIENT (lot 2, tranche 3, 01/12). Serveur
 * uniquement (service key), voisin de `donnees.ts` : le navigateur ne reçoit
 * que des textes, des couleurs et des URL SIGNÉES, jamais une clé du coffre,
 * ni un brouillon, ni le nom de l'atelier. La VERSION (un entier) est rendue
 * depuis la tranche 4 : c'est le verrou des gestes du client, que l'écran
 * renvoie à `POST /api/collectif/proposition-style`.
 *
 * RIEN tant que la proposition n'est pas publiée (`vueClient` rend `null`) : le
 * magazine dit seulement son état (`a_preparer` ou `brouillon`, que l'écran
 * lit tous deux « L'atelier prépare votre proposition »).
 *
 * ⚠️ Table absente (migration 20261202 non appliquée) = « pas de proposition »,
 * jamais une erreur. Une autre erreur de lecture LÈVE, comme le reste de
 * `donnees.ts` : on ne dit pas « l'atelier prépare » sur une lecture ratée.
 *
 * Une photo nommée qui n'est plus montrable (à la corbeille, « à ne pas
 * publier » depuis) disparaît de la vue ; un style supprimé laisse l'ambiance
 * sans palette ni typographies (`null`) : l'écran montre ce qui reste.
 */

import { makeSupabase } from "@/lib/supabase";
import { signerGet, signerLectureMoyenne, signerLectureVignette } from "@/lib/atelier/r2";
import {
  choixEffectif,
  estPubliee,
  etatProposition,
  ligneDocumentProposition,
  lireProposition,
  vueClient,
  type ChoixClient,
  type ChoixEffectif,
  type Densite,
  type EtatProposition,
  type LigneProposition,
} from "@/lib/collectif/propositionStyle";
import { lirePhotosNommees, lirePropositions, lireStyles, type PhotoLue, type StyleLu } from "@/lib/collectif/propositionStyleServeur";
import { lireTailles, srcSetDe } from "@/lib/collectif/styles";
import type { EditionLigne } from "@/lib/collectif/types";

export type AmbianceClient = {
  cle: string;
  nom: string;
  /** La palette du style nommé (quatre couleurs #rrggbb), `null` si le style ou la palette n'existe plus. */
  palette: { nom: string; couleurs: string[] } | null;
  /** Les deux noms et l'échantillon EN IMAGE (jamais une police servie). */
  typo: { titres: string; texte: string; echantillon: string | null; echantillonSrcSet: string | null } | null;
};

export type PhotoClient = {
  id: string;
  /** 320 px, adresse stable à l'heure. */
  vignette: string | null;
  /** ≈ 1 600 px (la couverture en volume) ; `null` sans version moyenne. */
  moyenne: string | null;
};

export type TempsClient = {
  cle: string;
  nom: string;
  repere: string;
  pages: number | null;
  densite: Densite;
  phrase: string;
  photos: PhotoClient[];
};

export type PropositionClient = {
  magazine_id: string;
  etat: "publiee" | "validee";
  publiee_le: string;
  titre: string;
  /** L'ambiance montrée en premier d'abord. */
  ambiances: AmbianceClient[];
  couvertures: PhotoClient[];
  deroule: TempsClient[];
  /** Le total du déroulé, `null` si un temps n'a pas ses pages. */
  pages: number | null;
  /** Le choix BRUT du client (relu contre le contenu publié). */
  choix: ChoixClient;
  /** Le verrou : à renvoyer avec chaque geste (`version`), relu après chaque réponse. */
  version: number;
  /** Ce que l'écran MONTRE : l'ambiance regardée, la couverture (choisie, sinon la première montrable), le titre. Validée : ce qui a été retenu. */
  effectif: ChoixEffectif;
  /** Validée : la date ; sinon `null`. */
  validee_le: string | null;
  /** Ce qui a été retenu, résolu pour l'écran (l'ambiance par son nom, la couverture en photo signée). Validée seulement. */
  retenu: { ambiance: AmbianceClient | null; /** 09/12 : l'ambiance dont viennent les lettres (celle des couleurs si le client n'a rien changé). */ typo: AmbianceClient | null; couverture: PhotoClient | null; titre: string } | null;
  /** La ligne de Documents, DÉRIVÉE (« À valider », « Validée · Océan ») : aucune ligne n'est écrite dans `collectif_documents`. */
  document: { titre: string; sous: string } | null;
};

export type MagazineProposition = {
  magazine_id: string;
  rang: number;
  nom: string;
  etat: EtatProposition;
  /** `null` tant que l'état n'est pas `publiee` ou `validee`. */
  proposition: PropositionClient | null;
};

export type PropositionsEdition = {
  /** Une proposition de l'édition est publiée (validée comprise) : les goûts sont FIGÉS (`goutsModifiables`). */
  publieeDansEdition: boolean;
  magazines: MagazineProposition[];
};

async function signer(f: (k: string) => Promise<string>, key: string | null | undefined): Promise<string | null> {
  if (!key) return null;
  try {
    return await f(key);
  } catch {
    return null;
  }
}

async function echantillon(s: StyleLu): Promise<{ url: string | null; srcSet: string | null }> {
  const url = await signer((k) => signerGet(k), s.typos.echantillon_key);
  const liste = url ? lireTailles(s.slug, s.typos.echantillon_key, s.typos.echantillon_tailles) : [];
  if (!liste.length) return { url, srcSet: null };
  const signees = await Promise.all(liste.map(async (t) => ({ largeur: t.largeur, url: await signer(signerLectureVignette, t.key) })));
  return { url, srcSet: srcSetDe(signees) };
}

/**
 * Pour l'édition : l'état DÉRIVÉ de chaque magazine, et, s'il est publié, ce
 * que le client a le droit de lire. Une lecture des propositions, une des
 * magazines ; les styles et les photos seulement s'il y a du publié.
 */
export async function chargerPropositionsStyle(edition: Pick<EditionLigne, "id">): Promise<PropositionsEdition> {
  const supabase = makeSupabase();
  const [props, mags] = await Promise.all([
    lirePropositions(supabase, edition.id),
    supabase.from("collectif_magazines").select("id, rang, nom").eq("edition_id", edition.id).order("rang", { ascending: true }).returns<{ id: string; rang: number; nom: string }[]>(),
  ]);
  if (props.statut === "erreur") throw new Error(`[collectif] propositions de style : ${props.message}`);
  if (mags.error) throw new Error(`[collectif] magazines des propositions : ${mags.error.code ?? "?"} ${mags.error.message}`);

  const parMagazine = new Map<string, LigneProposition>(props.valeur.map((l) => [l.magazine_id, l]));
  const vues = new Map(props.valeur.map((l) => [l.magazine_id, vueClient(l)]));
  const publiees = [...vues.values()].filter((v): v is NonNullable<typeof v> => v !== null);

  let styles = new Map<string, StyleLu>();
  let photos = new Map<string, PhotoLue>();
  if (publiees.length) {
    const ids = [...new Set(publiees.flatMap((v) => v.ambiances.flatMap((a) => [a.palette?.style_id, a.typo?.style_id]).filter((x): x is string => Boolean(x))))];
    const idsPhotos = [...new Set(publiees.flatMap((v) => [...v.couvertures, ...v.deroule.flatMap((t) => t.photos)]))];
    const [st, ph] = await Promise.all([lireStyles(supabase, ids), lirePhotosNommees(supabase, edition.id, idsPhotos)]);
    if (st.statut === "erreur") throw new Error(`[collectif] styles des propositions : ${st.message}`);
    if (ph.statut === "erreur") throw new Error(`[collectif] photos des propositions : ${ph.message}`);
    styles = new Map(st.valeur.map((s) => [s.id.toLowerCase(), s]));
    /* « À ne pas publier » depuis la publication : la photo ne se montre plus. */
    photos = new Map(ph.valeur.filter((p) => !p.signalee).map((p) => [p.id.toLowerCase(), p]));
  }

  const echantillons = new Map<string, { url: string | null; srcSet: string | null }>();
  await Promise.all([...styles.values()].map(async (s) => echantillons.set(s.id.toLowerCase(), await echantillon(s))));
  const signees = new Map<string, PhotoClient>();
  await Promise.all(
    [...photos.values()].map(async (p) =>
      signees.set(p.id.toLowerCase(), { id: p.id, vignette: await signer(signerLectureVignette, p.vignette_key), moyenne: await signer(signerLectureMoyenne, p.moyenne_key) })
    )
  );
  const photosDe = (ids: readonly string[]): PhotoClient[] => ids.flatMap((id) => signees.get(id) ?? []);

  const magazines: MagazineProposition[] = (mags.data ?? []).map((m) => {
    const l = parMagazine.get(m.id) ?? null;
    const etat = etatProposition(l);
    const v = vues.get(m.id) ?? null;
    if (!v || !l || !estPubliee(etat)) return { magazine_id: m.id, rang: m.rang, nom: m.nom, etat, proposition: null };
    const ambiances: AmbianceClient[] = v.ambiances.map((a) => {
      const sp = a.palette ? styles.get(a.palette.style_id) : undefined;
      const pal = a.palette ? sp?.palettes.find((p) => p.cle === a.palette?.cle) : undefined;
      const st = a.typo ? styles.get(a.typo.style_id) : undefined;
      const ech = st ? echantillons.get(st.id.toLowerCase()) : undefined;
      return {
        cle: a.cle,
        nom: a.nom,
        palette: pal ? { nom: pal.nom, couleurs: pal.couleurs } : null,
        typo: st && st.typos.titres ? { titres: st.typos.titres, texte: st.typos.texte, echantillon: ech?.url ?? null, echantillonSrcSet: ech?.srcSet ?? null } : null,
      };
    });
    /* Le choix effectif contre les couvertures VRAIMENT montrées (signées : ni corbeille, ni « à ne pas
       publier ») : la couverture par défaut est la première qui se voit, comme le serveur la figera. */
    const effectif =
      v.etat === "validee"
        ? v.effectif /* FIGÉ à la validation : on ne remplace pas la couverture validée par une autre. */
        : choixEffectif(lireProposition(l.contenu), v.choix, new Set(v.couvertures.filter((id) => signees.has(id))));
    const ambianceRetenue = ambiances.find((a) => a.cle === effectif.ambiance) ?? null;
    return {
      magazine_id: m.id,
      rang: m.rang,
      nom: m.nom,
      etat,
      proposition: {
        magazine_id: m.id,
        etat: v.etat,
        publiee_le: v.publiee_le,
        titre: v.titre,
        ambiances,
        couvertures: photosDe(v.couvertures),
        deroule: v.deroule.map((t) => ({ cle: t.cle, nom: t.nom, repere: t.repere, pages: t.pages, densite: t.densite, phrase: t.phrase, photos: photosDe(t.photos) })),
        pages: v.pages,
        choix: v.choix,
        version: v.version,
        effectif,
        validee_le: v.validee_le,
        retenu:
          v.etat === "validee"
            ? /* Une couverture validée devenue « à ne pas publier » depuis ne se montre plus : `null`, jamais une autre. */
              { ambiance: ambianceRetenue, typo: ambiances.find((a) => a.cle === effectif.typo) ?? ambianceRetenue, couverture: effectif.couverture ? (signees.get(effectif.couverture) ?? null) : null, titre: effectif.titre }
            : null,
        document: ligneDocumentProposition(v.etat, ambianceRetenue?.nom ?? null),
      },
    };
  });

  return { publieeDansEdition: magazines.some((m) => estPubliee(m.etat)), magazines };
}
