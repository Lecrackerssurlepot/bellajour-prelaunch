/**
 * Lire un fichier de police (octets → ce qu'il contient), sans réseau ni base.
 * Les chasses sont au FORMAT de `mise-en-page/chassesPolices.ts` (mêmes plages,
 * millièmes de cadratin, crénage non compris) : le jour où l'éditeur lit la
 * bibliothèque, `largeurEmPolice` n'a rien à convertir.
 */

import fontkit from "@pdf-lib/fontkit";
import { PLAGES } from "@/lib/mise-en-page/chassesPolices";
import { familleSansGraisse, formatDesOctets, SIGNES_VERIFIES, type FormatPolice } from "./regles";

export { SIGNES_VERIFIES } from "./regles";

export type MesuresPolice = {
  famille: string;
  sousFamille: string;
  postscript: string;
  graisse: number;
  italique: boolean;
  format: FormatPolice;
  upm: number;
  asc: number;
  desc: number;
  hauteurCapitale: number | null;
  glyphes: number;
  /** Les signes présents, par entrée de `SIGNES_VERIFIES` (les chiffres : tous ou non). */
  signes: Record<string, boolean>;
  petitesCapitales: boolean;
  chiffresElzeviriens: boolean;
  /** Chasses au format de chassesPolices.ts, dans l'ordre des PLAGES ; 0 = caractère absent. */
  chasses: number[];
  /** Le copyright du fichier (table name), pour la fiche ; jamais une preuve de licence. */
  droit: string | null;
  licenceDuFichier: string | null;
};

type Fk = {
  familyName?: string;
  subfamilyName?: string;
  postscriptName?: string;
  unitsPerEm: number;
  ascent: number;
  descent: number;
  capHeight?: number;
  numGlyphs: number;
  italicAngle?: number;
  availableFeatures?: string[];
  copyright?: string;
  "OS/2"?: { usWeightClass?: number; fsSelection?: { italic?: boolean } };
  name?: { records?: Record<string, Record<string, string> | undefined> };
  hasGlyphForCodePoint(c: number): boolean;
  glyphForCodePoint(c: number): { advanceWidth: number };
};

export type IssueAnalyse = { ok: true; mesures: MesuresPolice } | { ok: false; raison: string };

export function analyserPolice(octets: Uint8Array): IssueAnalyse {
  const format = formatDesOctets(octets);
  if (!format) return { ok: false, raison: "Ce n'est ni un TTF ni un OTF (WOFF et WOFF2 refusés : le PDF a besoin du fichier d'origine)." };
  let f: Fk;
  try {
    f = fontkit.create(Buffer.from(octets)) as unknown as Fk;
  } catch {
    return { ok: false, raison: "Le fichier ne se lit pas comme une police." };
  }
  if (!f.unitsPerEm || !f.familyName) return { ok: false, raison: "La police n'a pas de nom de famille lisible." };

  const os2 = f["OS/2"];
  const graisse = Math.min(1000, Math.max(100, Math.round(os2?.usWeightClass ?? 400)));
  const italique = Boolean(os2?.fsSelection?.italic) || Math.abs(f.italicAngle ?? 0) > 0.5 || /italic|oblique/i.test(f.subfamilyName ?? "");

  const a = (c: number) => f.hasGlyphForCodePoint(c);
  const signes: Record<string, boolean> = {};
  for (const s of SIGNES_VERIFIES) signes[s] = [...s].every((ch) => a(ch.codePointAt(0) ?? 0));

  const chasses: number[] = [];
  for (const [deb, fin] of PLAGES) {
    for (let c = deb; c <= fin; c++) chasses.push(a(c) ? Math.round((f.glyphForCodePoint(c).advanceWidth * 1000) / f.unitsPerEm) : 0);
  }
  const traits = f.availableFeatures ?? [];
  const nom = (cle: string): string | null => {
    const r = f.name?.records?.[cle];
    const v = r ? (r.en ?? Object.values(r)[0]) : undefined;
    return v?.trim() || null;
  };
  /* La famille TYPOGRAPHIQUE (nom 16) d'abord : « Inter Tight », pas « Inter Tight SemiBold » (nom 1 des fichiers statiques). */
  const famille = nom("preferredFamily") ?? familleSansGraisse(f.familyName, graisse);
  const sousFamille = nom("preferredSubfamily") ?? (f.subfamilyName ?? "").trim();
  const licenceDuFichier = nom("license") ?? nom("licenseURL");

  return {
    ok: true,
    mesures: {
      famille: famille.slice(0, 80),
      sousFamille,
      postscript: (f.postscriptName ?? "").trim(),
      graisse,
      italique,
      format,
      upm: f.unitsPerEm,
      asc: f.ascent,
      desc: f.descent,
      hauteurCapitale: f.capHeight ?? null,
      glyphes: f.numGlyphs,
      signes,
      petitesCapitales: traits.includes("smcp"),
      chiffresElzeviriens: traits.includes("onum"),
      chasses,
      droit: f.copyright ? f.copyright.trim().slice(0, 240) : null,
      licenceDuFichier: licenceDuFichier ? licenceDuFichier.trim().slice(0, 240) : null,
    },
  };
}
