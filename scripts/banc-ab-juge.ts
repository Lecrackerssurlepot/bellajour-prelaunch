/**
 * BANC A/B (03/12/2026) : LE JUGE IA de vision. Consignes A (noter une double) et B (comparer deux doubles) du DA, reprises TELLES QUELLES
 * de `design-explorations/banc-ab-2026-12-03/CONSIGNE-JUGE-IA.md` (le texte entre les lignes `----`), sortie JSON stricte, trois exemples
 * de l'étalon joints (a-20, a-15, c-11, la consigne le demande). Le CODE calcule le score et le verdict (GRILLE-DE-GOUT.md, partie B).
 *
 * LA DÉPENSE est PLAFONNÉE : `depense.json` est relu AVANT chaque appel ; l'appel ne part pas si la dépense faite plus la plus chère vue
 * (× 1,5, au moins l'estimation de départ) dépasserait le plafond. Coût = jetons rendus par OpenAI × prix datés de `lireLesPhotos.ts`
 * (`PRIX_MODELES`, 13/11) ; les jetons mis en cache sont comptés au PLEIN tarif (on ne connaît pas leur prix daté : on surestime).
 * La clé est lue dans le fichier d'environnement, jamais affichée ni écrite. Aucun nom de personne, de fichier ni de variante n'est envoyé.
 */

import fs from "node:fs";
import sharp from "sharp";
import { PRIX_MODELES, lireEnveloppe, type ModeleLecture } from "@/lib/mise-en-page/editeur";

const URL_OPENAI = "https://api.openai.com/v1/responses";
export const CRITERES = ["hierarchie", "sujet", "blanc", "accord", "texte", "fond", "tenue", "sens", "envie", "sobriete", "fabrication"] as const;
export type Critere = (typeof CRITERES)[number];
export const POIDS: Record<Critere, number> = { hierarchie: 3, sujet: 3, blanc: 3, accord: 2, texte: 2, fond: 2, tenue: 2, sens: 1, envie: 3, sobriete: 2, fabrication: 1 };
export const ELIMINATOIRES: readonly Critere[] = ["sujet", "blanc", "texte", "fabrication"];
export type Notes = Record<Critere, number | null>;
export type NoteA = { notes: Notes; raisons: Record<Critere, string>; verdict: "garder" | "retoucher" | "refuser"; geste: string; idee_en_une_phrase: string };
export type NoteB = { gagnante: "X" | "Y" | "egalite"; ecart: "net" | "leger" | "nul"; critere_decisif: string; raison: string; faute_eliminatoire: { X: string | null; Y: string | null }; ce_que_y_fait_mieux: string; ce_que_x_fait_mieux: string };

/** GRILLE-DE-GOUT.md, partie B : le score sur 100 et le verdict, calculés par le code. */
export function score(n: Notes): number {
  let s = 0, p = 0;
  for (const c of CRITERES) { const v = n[c]; if (v === null || v === undefined) continue; s += v * POIDS[c]; p += 4 * POIDS[c]; }
  return p ? Math.round((100 * s) / p) : 0;
}
export function verdict(n: Notes): "garder" | "retoucher" | "refuser" {
  const sc = score(n);
  if (ELIMINATOIRES.some((c) => n[c] === 0) || sc < 50) return "refuser";
  if (ELIMINATOIRES.some((c) => n[c] === 1) || sc < 75) return "retoucher";
  return "garder";
}

/* ─────────────────────────── la dépense ─────────────────────────── */

export type Depense = { plafond: number; depense: number; plusCher: number; appels: { quand: string; objet: string; modele: string; entree: number; cache: number; sortie: number; raisonnement: number; dollars: number }[] };
export function lireDepense(f: string, plafond: number): Depense {
  if (!fs.existsSync(f)) return { plafond, depense: 0, plusCher: 0, appels: [] };
  const d = JSON.parse(fs.readFileSync(f, "utf8")) as Depense;
  return { ...d, plafond: Math.min(d.plafond, plafond) };
}

/* ─────────────────────────── les consignes ─────────────────────────── */

/** Le texte d'une consigne du DA (entre les deux lignes `----` qui suivent son titre), tel quel. */
export function consigne(fichier: string, titre: "Consigne A" | "Consigne B"): string {
  const t = fs.readFileSync(fichier, "utf8");
  const i = t.indexOf(`## ${titre}`);
  if (i < 0) throw new Error(`${titre} introuvable`);
  const a = t.indexOf("\n----\n", i), b = t.indexOf("\n----\n", a + 6);
  if (a < 0 || b < 0) throw new Error(`${titre} : lignes ---- introuvables`);
  return t.slice(a + 6, b).trim();
}

const NOTE = { type: ["integer", "null"], enum: [0, 1, 2, 3, 4, null] } as const;
export const SCHEMA_A = {
  type: "object", additionalProperties: false, required: ["notes", "raisons", "verdict", "geste", "idee_en_une_phrase"],
  properties: {
    notes: { type: "object", additionalProperties: false, required: [...CRITERES], properties: Object.fromEntries(CRITERES.map((c) => [c, NOTE])) },
    raisons: { type: "object", additionalProperties: false, required: [...CRITERES], properties: Object.fromEntries(CRITERES.map((c) => [c, { type: "string" }])) },
    verdict: { type: "string", enum: ["garder", "retoucher", "refuser"] }, geste: { type: "string" }, idee_en_une_phrase: { type: "string" },
  },
};
export const SCHEMA_B = {
  type: "object", additionalProperties: false, required: ["gagnante", "ecart", "critere_decisif", "raison", "faute_eliminatoire", "ce_que_y_fait_mieux", "ce_que_x_fait_mieux"],
  properties: {
    gagnante: { type: "string", enum: ["X", "Y", "egalite"] }, ecart: { type: "string", enum: ["net", "leger", "nul"] },
    critere_decisif: { type: "string", enum: ["faute", "hierarchie", "envie", "sobriete", "tenue", "autre"] }, raison: { type: "string" },
    faute_eliminatoire: { type: "object", additionalProperties: false, required: ["X", "Y"], properties: { X: { type: ["string", "null"] }, Y: { type: ["string", "null"] } } },
    ce_que_y_fait_mieux: { type: "string" }, ce_que_x_fait_mieux: { type: "string" },
  },
};

/** Une image en data URL JPEG, réduite à `largeur` px au plus (jamais agrandie). */
export async function enDataUrl(f: string, largeur: number): Promise<string> {
  const b = await sharp(f).resize({ width: largeur, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  return `data:image/jpeg;base64,${b.toString("base64")}`;
}

export type Exemple = { image: string; notes: Notes; verdict: string; raison: string };
type Contenu = { type: "input_text"; text: string } | { type: "input_image"; image_url: string; detail: "high" };

/** Le préfixe COMMUN de tous les appels A (consigne puis exemples) : identique d'un appel à l'autre, il peut être mis en cache chez OpenAI. */
export function prefixeA(texte: string, exemples: Exemple[]): Contenu[] {
  const c: Contenu[] = [{ type: "input_text", text: texte }, { type: "input_text", text: "Trois exemples notés par le directeur artistique, pour te caler :" }];
  exemples.forEach((e, k) => {
    c.push({ type: "input_text", text: `Exemple ${k + 1} :` }, { type: "input_image", image_url: e.image, detail: "high" });
    c.push({ type: "input_text", text: `Notes du directeur artistique pour l'exemple ${k + 1} : ${JSON.stringify(e.notes)} ; verdict : ${e.verdict} ; en un mot : ${e.raison}` });
  });
  c.push({ type: "input_text", text: "Voici maintenant la double page à noter :" });
  return c;
}

export class Juge {
  constructor(readonly fDepense: string, readonly plafond: number, readonly cle: string, readonly modele: ModeleLecture, readonly effort: "none" | "minimal" | "low", readonly estimation: number) {}

  private async appeler(objet: string, contenu: Contenu[], schema: object, nom: string): Promise<{ texte: string } | { arret: string } | { erreur: string }> {
    const d = lireDepense(this.fDepense, this.plafond);
    const prevu = Math.max(this.estimation, d.plusCher * 1.5);
    if (d.depense + prevu > d.plafond) return { arret: `plafond : ${d.depense.toFixed(4)} $ dépensés, ${prevu.toFixed(4)} $ prévus pour cet appel, plafond ${d.plafond.toFixed(2)} $` };
    const corps = { model: this.modele, reasoning: { effort: this.effort }, input: [{ role: "user", content: contenu }], text: { format: { type: "json_schema", name: nom, schema, strict: true } } };
    const rep = await fetch(URL_OPENAI, { method: "POST", headers: { Authorization: `Bearer ${this.cle}`, "Content-Type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout(180_000) });
    const json = (await rep.json()) as Record<string, unknown>;
    /* la dépense est comptée même sur une réponse refusée ou incomplète : les jetons sont payés */
    const u = (json.usage ?? {}) as { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number }; output_tokens_details?: { reasoning_tokens?: number } };
    const entree = u.input_tokens ?? 0, sortie = u.output_tokens ?? 0;
    const p = PRIX_MODELES[this.modele];
    const dollars = (entree / 1e6) * p.entree + (sortie / 1e6) * p.sortie;
    const d2 = lireDepense(this.fDepense, this.plafond);
    d2.depense = Math.round((d2.depense + dollars) * 1e6) / 1e6;
    d2.plusCher = Math.max(d2.plusCher, dollars);
    d2.appels.push({ quand: new Date().toISOString(), objet, modele: this.modele, entree, cache: u.input_tokens_details?.cached_tokens ?? 0, sortie, raisonnement: u.output_tokens_details?.reasoning_tokens ?? 0, dollars: Math.round(dollars * 1e6) / 1e6 });
    fs.writeFileSync(this.fDepense, JSON.stringify(d2, null, 1));
    if (!rep.ok) return { erreur: `HTTP ${rep.status} : ${JSON.stringify(json.error ?? json).slice(0, 300)}` };
    const env = lireEnveloppe(json);
    if (!env.ok) return { erreur: env.phrase };
    return { texte: env.valeur.texte };
  }

  /** Consigne A sur une image ; une seule relance si la réponse est invalide (consigne du DA). */
  async noter(objet: string, prefixe: Contenu[], image: string): Promise<NoteA | { arret: string } | { erreur: string }> {
    for (let essai = 0; essai < 2; essai++) {
      const r = await this.appeler(objet, [...prefixe, { type: "input_image", image_url: image, detail: "high" }], SCHEMA_A, "note_double");
      if ("arret" in r) return r;
      if ("erreur" in r) { if (essai) return r; continue; }
      const n = JSON.parse(r.texte) as NoteA;
      const vide = CRITERES.some((c) => n.notes[c] !== null && !n.raisons[c]?.trim());
      if (!vide) return n;
      if (essai) return { erreur: "une raison vide pour une note non nulle" };
    }
    return { erreur: "réponse invalide" };
  }

  /** Consigne B sur deux images, X puis Y. */
  async comparer(objet: string, texte: string, x: string, y: string): Promise<NoteB | { arret: string } | { erreur: string }> {
    const r = await this.appeler(objet, [{ type: "input_text", text: texte }, { type: "input_text", text: "Image X :" }, { type: "input_image", image_url: x, detail: "high" }, { type: "input_text", text: "Image Y :" }, { type: "input_image", image_url: y, detail: "high" }], SCHEMA_B, "comparaison");
    if ("arret" in r || "erreur" in r) return r;
    return JSON.parse(r.texte) as NoteB;
  }
}

/** La clé, lue dans le fichier d'environnement ; jamais affichée. */
export function cleOpenAI(f: string): string {
  const l = fs.readFileSync(f, "utf8").split(/\r?\n/).find((x) => /^\s*OPENAI_API_KEY\s*=/.test(x));
  const v = l?.replace(/^\s*OPENAI_API_KEY\s*=\s*/, "").trim().replace(/^["']|["']$/g, "") ?? "";
  if (!v) throw new Error("OPENAI_API_KEY absente du fichier d'environnement");
  return v;
}
