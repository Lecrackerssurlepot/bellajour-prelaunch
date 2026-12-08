/**
 * LE registre des règles du tunnel (18/11, T-216, M-11) : une seule liste, lue par le code, contrôlée au harnais
 * (`scripts/verif-mep-regles.ts`), montrée dans l'atelier (`/admin/atelier/mise-en-page/regles`) et écrite en clair dans
 * `docs/moteur/tunnel/REGISTRE.md` (généré par `scripts/regles-doc.ts`).
 *
 * L'ordre : les retours de Mathias (qui priment), les interdits durs, les règles du banc, puis la matière des cahiers (reprise + retouches).
 * `versionRegles()` change dès qu'une règle change, comme `versionReglages()` pour les seuils : une décision du compositeur pourra
 * emporter la version du registre qui l'a prise.
 * Module pur.
 */

import { REPRISE } from "./reprise";
import { SURCHARGES } from "./surcharges";
import { INTERDITS_DURS, REGLES_DU_BANC, RETOURS_MATHIAS } from "./tunnel";
import { DECISIONS_V2, REGLES_DEFINITION_V2 } from "./definitionV2";
import { DECISIONS_SOCLE } from "./decisions1911";
import { RETOURS_21_11 } from "./retours2111";
import { REVUE_DA_01_12 } from "./revueDa0112";
import { CHOIX_GABARIT_01_12 } from "./choixGabarit0112";
import { ACCORDS_03_12 } from "./accords0312";
import { RECADRAGE_02_12 } from "./recadrage0212";
import { PLACE_02_12 } from "./place0212";
import { GEOMETRIE_02_12 } from "./geometrie0212";
import { DOSSIER_CLIENT_03_12 } from "./dossierClient0312";
import { MAGAZINE_AZ_03_12 } from "./magazineAZ0312";
import { FONDS_04_12 } from "./fonds0412";
import { PROJET_08_12 } from "./projet0812";
import { DOMAINES, STATUTS, type Domaine, type IdRegle, type Regle, type Statut } from "./types";

/** Une règle reprise, avec sa retouche. */
const retouchee = (r: Regle): Regle => {
  const s = SURCHARGES[r.id];
  return s ? { ...r, ...s, id: r.id } : r;
};

export const REGISTRE: readonly Regle[] = [...RETOURS_MATHIAS, ...DECISIONS_V2, ...DECISIONS_SOCLE, ...RETOURS_21_11, ...REVUE_DA_01_12, ...CHOIX_GABARIT_01_12, ...ACCORDS_03_12, ...RECADRAGE_02_12, ...PLACE_02_12, ...GEOMETRIE_02_12, ...DOSSIER_CLIENT_03_12, ...MAGAZINE_AZ_03_12, ...FONDS_04_12, ...PROJET_08_12, ...INTERDITS_DURS, ...REGLES_DU_BANC, ...REGLES_DEFINITION_V2, ...REPRISE.map(retouchee)];

const PAR_ID: ReadonlyMap<IdRegle, Regle> = new Map(REGISTRE.map((r) => [r.id, r]));

export const regleParId = (id: IdRegle): Regle | undefined => PAR_ID.get(id);

/** La longueur d'un libellé court (`libelleRegle`). */
export const LIBELLE_COURT_MAX = 70;
/** En dessous, la première proposition ne dit rien seule : l'énoncé entier (borné) la remplace. */
export const LIBELLE_COURT_MIN = 16;
/**
 * Le LIBELLÉ COURT d'une règle, tiré du registre : son énoncé coupé à la première ponctuation forte (deux-points, point-virgule, point),
 * borné à `LIBELLE_COURT_MAX` signes sur un mot entier. Null si le code n'est pas au registre (P-…, R… : d'autres cahiers) : rien n'est
 * inventé, l'appelant affiche le code nu.
 */
export function libelleRegle(id: IdRegle): string | null {
  const r = PAR_ID.get(id);
  if (!r) return null;
  const e = r.enonce.trim();
  const premiere = e.split(/\s*[:;]\s|\.\s|\.$/)[0].trim();
  /* un énoncé qui commence par un mot seul (« P1 : … », « Le cas courant : … ») se lit en entier */
  const coupe = premiere.length >= LIBELLE_COURT_MIN ? premiere : e.replace(/\.$/, "");
  if (coupe.length <= LIBELLE_COURT_MAX) return coupe;
  const mots = coupe.slice(0, LIBELLE_COURT_MAX - 1).replace(/\s+\S*$/, "");
  return `${mots}…`;
}
/** Les libellés courts d'une liste de codes, dans l'ordre, sans doublon : `[code, libellé ou null]`. */
export const libellesRegles = (ids: readonly IdRegle[]): [IdRegle, string | null][] => [...new Set(ids)].map((id) => [id, libelleRegle(id)]);

/** Une écriture stable d'une valeur (clés triées), pour l'empreinte. */
function stable(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(stable).join(",")}]`;
  if (x && typeof x === "object") {
    const o = x as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(x);
}

/** L'empreinte d'une liste de règles (FNV-1a, comme `versionReglages`) : `g` + 8 chiffres hexadécimaux. */
export function versionDe(regles: readonly Regle[]): string {
  const s = stable(regles);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return `g${h.toString(16).padStart(8, "0")}`;
}

/** La version du registre en vigueur. */
export const versionRegles = (): string => versionDe(REGISTRE);

/** Combien de règles par statut. */
export function comptesParStatut(regles: readonly Regle[] = REGISTRE): Record<Statut, number> {
  const c = Object.fromEntries(STATUTS.map((s) => [s, 0])) as Record<Statut, number>;
  for (const r of regles) c[r.statut]++;
  return c;
}

/** Combien de règles par domaine. */
export function comptesParDomaine(regles: readonly Regle[] = REGISTRE): Record<Domaine, number> {
  const c = Object.fromEntries(DOMAINES.map((d) => [d, 0])) as Record<Domaine, number>;
  for (const r of regles) c[r.domaine]++;
  return c;
}

/** Les règles d'un domaine, dans l'ordre du registre. */
export const reglesDuDomaine = (d: Domaine, regles: readonly Regle[] = REGISTRE): Regle[] => regles.filter((r) => r.domaine === d);
