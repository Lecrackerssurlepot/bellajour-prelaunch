/**
 * La bibliothèque de polices : les règles PURES (ni réseau, ni base, ni horloge).
 *
 * Une police déposée ne sert AU CLIENT que si sa licence est complète : un type
 * reconnu (OFL, Apache, achetée), le nom de la licence et une preuve (adresse de
 * la licence, facture, référence d'achat). Sinon elle ne sert qu'en essai, dans
 * l'atelier. Un combo hérite de sa police la plus faible.
 *
 * Migration : supabase/migrations/20261209_polices_combos.sql.
 */

export const LICENCES = ["ofl", "apache", "achetee", "autre"] as const;
export type TypeLicence = (typeof LICENCES)[number];

export const MOT_LICENCE: Record<TypeLicence, string> = {
  ofl: "OFL (libre)",
  apache: "Apache (libre)",
  achetee: "Achetée",
  autre: "Autre",
};

/** Les licences qui permettent de servir la police au client, si nom et preuve sont là. */
export const LICENCES_CLIENT: readonly TypeLicence[] = ["ofl", "apache", "achetee"];

export type Usage = "client" | "essai";

export type Licence = { type: TypeLicence | null; nom: string | null; preuve: string | null };

export function usageDeLaPolice(l: Licence): Usage {
  if (!l.type || !LICENCES_CLIENT.includes(l.type)) return "essai";
  if (!l.nom?.trim() || !l.preuve?.trim()) return "essai";
  return "client";
}

/** Ce qui manque pour passer en usage client, en mots courts (vide = rien). */
export function ceQuiManque(l: Licence): string[] {
  const m: string[] = [];
  if (!l.type) m.push("le type de licence");
  else if (!LICENCES_CLIENT.includes(l.type)) m.push("une licence qui permet l'usage client");
  if (!l.nom?.trim()) m.push("le nom de la licence");
  if (!l.preuve?.trim()) m.push("la preuve");
  return m;
}

/** Relit une licence envoyée par l'écran : champs inconnus ignorés, textes bornés. Null = refus. */
export function lireLicence(v: unknown): Licence | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const type = o.type === null || o.type === undefined || o.type === "" ? null : o.type;
  if (type !== null && !LICENCES.includes(type as TypeLicence)) return null;
  const texte = (x: unknown, max: number): string | null | false => {
    if (x === null || x === undefined) return null;
    if (typeof x !== "string") return false;
    const t = x.trim();
    if (t.length > max) return false;
    return t || null;
  };
  const nom = texte(o.nom, 120);
  const preuve = texte(o.preuve, 500);
  if (nom === false || preuve === false) return null;
  return { type: type as TypeLicence | null, nom, preuve };
}

/* ─────────────────────────── les fichiers ─────────────────────────── */

export const FORMATS = ["ttf", "otf"] as const;
export type FormatPolice = (typeof FORMATS)[number];
export const TYPE_MIME: Record<FormatPolice, string> = { ttf: "font/ttf", otf: "font/otf" };

/** Sous la limite de corps d'une fonction Vercel (4,5 Mo), avec de la marge. */
export const MAX_OCTETS_POLICE = 4 * 1024 * 1024;

/** Le format lu dans les premiers octets (jamais dans le nom) : TrueType ou OpenType CFF. Null = refus (WOFF, WOFF2, autre). */
export function formatDesOctets(o: Uint8Array): FormatPolice | null {
  if (o.length < 12) return null;
  const tag = String.fromCharCode(o[0], o[1], o[2], o[3]);
  if (tag === "OTTO") return "otf";
  if (tag === "true" || (o[0] === 0 && o[1] === 1 && o[2] === 0 && o[3] === 0)) return "ttf";
  return null;
}

/** La clé R2 d'un fichier de police : un dossier par police, un nom aléatoire, jamais écrasé. */
export function clePolice(id: string, alea: string, format: FormatPolice): string {
  return `polices/${id}/${alea}.${format}`;
}

/* ─────────────────────────── Google Fonts ─────────────────────────── */

/** Un nom de famille Google Fonts acceptable : lettres, chiffres, espaces. */
export function nomGoogleValide(nom: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9 ]{0,59}$/.test(nom.trim());
}

/** L'adresse CSS des facettes demandées (Google ne rend que celles qui existent ; une variable est rendue en instances fixes). */
export function adresseCssGoogle(nom: string, graisses: readonly number[], italique: boolean): string {
  const axes: string[] = [];
  for (const i of italique ? [0, 1] : [0]) for (const g of [...graisses].sort((x, y) => x - y)) axes.push(`${i},${g}`);
  return `https://fonts.googleapis.com/css2?family=${nom.trim().replace(/ +/g, "+")}:ital,wght@${axes.join(";")}`;
}

export type FacetteGoogle = { graisse: number; italique: boolean; url: string };

/**
 * Les facettes d'une réponse CSS de Google Fonts (servie en TrueType quand le client
 * ne dit pas connaître le WOFF2). Seules les adresses de fonts.gstatic.com sont gardées ;
 * une facette en double (sous-ensembles) ne compte qu'une fois.
 */
export function facettesDuCss(css: string): FacetteGoogle[] {
  const vues = new Set<string>();
  const out: FacetteGoogle[] = [];
  for (const bloc of css.split("@font-face").slice(1)) {
    const style = /font-style:\s*(normal|italic)/.exec(bloc)?.[1];
    const poids = Number(/font-weight:\s*(\d{3})/.exec(bloc)?.[1]);
    const url = /url\((https:\/\/fonts\.gstatic\.com\/[^)\s]+)\)\s*format\('truetype'\)/.exec(bloc)?.[1];
    if (!style || !Number.isFinite(poids) || !url) continue;
    const cle = `${poids}-${style}`;
    if (vues.has(cle)) continue;
    vues.add(cle);
    out.push({ graisse: poids, italique: style === "italic", url });
  }
  return out.sort((a, b) => Number(a.italique) - Number(b.italique) || a.graisse - b.graisse);
}

export function preuveGoogle(nom: string): string {
  return `https://fonts.google.com/specimen/${nom.trim().replace(/ +/g, "+")}/license`;
}

/* ─────────────────────────── les combos ─────────────────────────── */

export const ROLES = ["titre", "texte", "legende"] as const;
export type Role = (typeof ROLES)[number];
export const MOT_ROLE: Record<Role, string> = { titre: "Titre", texte: "Texte", legende: "Légende" };

/** Les corps de référence du catalogue (style.ts : 16 / 10 / 7 pt), repris tels quels. */
export const CORPS_REFERENCE: Record<Role, number> = { titre: 16, texte: 10, legende: 7 };
export const BORNES_CORPS = { min: 6, max: 120 };

export type NiveauCombo = {
  police_id: string;
  corps: number;
  interligne: number;
  capitales: boolean;
  approche: number;
};
export type NiveauxCombo = Record<Role, NiveauCombo>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const estUuid = (s: unknown): s is string => typeof s === "string" && UUID.test(s);

/** Relit les trois niveaux d'un combo (jamais crus). Null = refus. */
export function lireNiveaux(v: unknown): NiveauxCombo | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const out: Partial<NiveauxCombo> = {};
  for (const r of ROLES) {
    const n = o[r] as Record<string, unknown> | undefined;
    if (!n || typeof n !== "object") return null;
    if (!estUuid(n.police_id)) return null;
    const corps = Number(n.corps);
    const interligne = n.interligne === undefined ? 1.2 : Number(n.interligne);
    const approche = n.approche === undefined ? 0 : Number(n.approche);
    if (!Number.isFinite(corps) || corps < BORNES_CORPS.min || corps > BORNES_CORPS.max) return null;
    if (!Number.isFinite(interligne) || interligne < 0.8 || interligne > 2) return null;
    if (!Number.isFinite(approche) || approche < -100 || approche > 400) return null;
    out[r] = { police_id: n.police_id, corps, interligne, capitales: n.capitales === true, approche };
  }
  return out as NiveauxCombo;
}

/** Le code suivant (`TC-01`, `TC-02`…) : jamais réutilisé, même archivé. */
export function codeSuivant(existants: readonly string[]): string {
  let max = 0;
  for (const c of existants) {
    const m = /^TC-(\d{2,3})$/.exec(c);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `TC-${String(max + 1).padStart(2, "0")}`;
}

/** Un combo sert au client seulement si ses trois polices y servent. */
export function usageDuCombo(n: NiveauxCombo, usages: ReadonlyMap<string, Usage>): Usage {
  return ROLES.every((r) => usages.get(n[r].police_id) === "client") ? "client" : "essai";
}

/* ─────────────────────────── les signes ─────────────────────────── */

/** Les signes que l'atelier vérifie avant de poser une police sur un texte français. */
export const SIGNES_VERIFIES = ["Œ", "œ", "É", "À", "Ç", "ê", "«", "»", "’", "…", "€", "0123456789"] as const;

/** Les signes qui manquent, pour le dire à l'écran (vide = tout est là). */
export function signesManquants(m: { signes: Record<string, boolean> }): string[] {
  return Object.entries(m.signes).filter(([, v]) => !v).map(([k]) => (k === "0123456789" ? "chiffres" : k));
}

/* ─────────────────────────── la famille ─────────────────────────── */

const MOTS_DE_GRAISSE: Record<number, readonly string[]> = {
  100: ["Thin", "Hairline"], 200: ["ExtraLight", "Extra Light", "UltraLight"], 300: ["Light"], 500: ["Medium"],
  600: ["SemiBold", "Semi Bold", "DemiBold"], 700: ["Bold"], 800: ["ExtraBold", "Extra Bold", "UltraBold"], 900: ["Black", "Heavy"],
};

/**
 * La famille d'un fichier sans nom typographique (nom 16, que les sous-ensembles retirent) : le nom 1 privé du mot de SA
 * graisse (« Inter Tight ExtraBold » à 800 = « Inter Tight »). Un mot qui ne correspond pas à la graisse lue reste.
 */
export function familleSansGraisse(nom: string, graisse: number): string {
  const n = nom.trim();
  for (const mot of MOTS_DE_GRAISSE[Math.round(graisse / 100) * 100] ?? []) {
    if (n.toLowerCase().endsWith(` ${mot.toLowerCase()}`)) return n.slice(0, -mot.length - 1).trim();
  }
  return n;
}
