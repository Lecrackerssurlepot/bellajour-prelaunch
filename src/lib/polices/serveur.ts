/**
 * La bibliothèque de polices, côté serveur : lecture et écriture des tables
 * `polices` et `combos` (migration 20261209_polices_combos.sql), et le dépôt
 * d'un fichier (analyse, R2, ligne). Jamais importé par le navigateur.
 */

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { ecrireObjet } from "@/lib/atelier/r2";
import { makeSupabase } from "@/lib/supabase";
import { analyserPolice, type MesuresPolice } from "./analyse";
import {
  clePolice,
  lireNiveaux,
  TYPE_MIME,
  usageDeLaPolice,
  usageDuCombo,
  type Licence,
  type NiveauxCombo,
  type TypeLicence,
  type Usage,
} from "./regles";

export const ERREUR_MIGRATION_POLICES = "migration_polices_absente";

/** Table neuve absente : PGRST205 (PostgREST) ou 42P01 (SQL). */
export function tablePolicesAbsente(code: string | undefined): boolean {
  return code === "PGRST205" || code === "42P01";
}

export type LignePolice = {
  id: string;
  famille: string;
  graisse: number;
  italique: boolean;
  format: "ttf" | "otf";
  fichier_cle: string;
  octets: number;
  empreinte: string;
  source: "depot" | "google";
  licence_type: TypeLicence | null;
  licence_nom: string | null;
  licence_preuve: string | null;
  mesures: MesuresPolice;
  etat: "actif" | "archive";
  cree_le: string;
  cree_par: string | null;
};

export type LigneCombo = {
  id: string;
  code: string;
  nom: string;
  niveaux: unknown;
  note: string | null;
  etat: "actif" | "archive";
  cree_le: string;
};

/** Ce que l'écran reçoit d'une police (les chasses restent au serveur : 230 nombres inutiles à l'écran). */
export type PoliceVue = Omit<LignePolice, "mesures" | "fichier_cle" | "empreinte"> & {
  mesures: Omit<MesuresPolice, "chasses">;
  usage: Usage;
};
export type ComboVue = Omit<LigneCombo, "niveaux"> & { niveaux: NiveauxCombo | null; usage: Usage };

export function licenceDe(l: Pick<LignePolice, "licence_type" | "licence_nom" | "licence_preuve">): Licence {
  return { type: l.licence_type, nom: l.licence_nom, preuve: l.licence_preuve };
}

export function vuePolice(l: LignePolice): PoliceVue {
  const { mesures, fichier_cle: _c, empreinte: _e, ...reste } = l;
  void _c;
  void _e;
  const { chasses: _ch, ...m } = mesures;
  void _ch;
  return { ...reste, mesures: m, usage: usageDeLaPolice(licenceDe(l)) };
}

const COLONNES_POLICE =
  "id, famille, graisse, italique, format, fichier_cle, octets, empreinte, source, licence_type, licence_nom, licence_preuve, mesures, etat, cree_le, cree_par";

export type LectureBibliotheque =
  | { ok: true; polices: PoliceVue[]; combos: ComboVue[] }
  | { ok: false; absente: boolean; code: string };

export async function lireBibliotheque(): Promise<LectureBibliotheque> {
  const sb = makeSupabase();
  const p = await sb.from("polices").select(COLONNES_POLICE).order("famille").order("italique").order("graisse");
  if (p.error) return { ok: false, absente: tablePolicesAbsente(p.error.code), code: p.error.code ?? "inconnu" };
  const c = await sb.from("combos").select("id, code, nom, niveaux, note, etat, cree_le").order("code");
  if (c.error) return { ok: false, absente: tablePolicesAbsente(c.error.code), code: c.error.code ?? "inconnu" };
  const polices = ((p.data ?? []) as unknown as LignePolice[]).map(vuePolice);
  const usages = new Map(polices.map((x) => [x.id, x.etat === "actif" ? x.usage : ("essai" as Usage)]));
  const combos = ((c.data ?? []) as unknown as LigneCombo[]).map((l) => {
    const niveaux = lireNiveaux(l.niveaux);
    return { ...l, niveaux, usage: niveaux ? usageDuCombo(niveaux, usages) : ("essai" as Usage) };
  });
  return { ok: true, polices, combos };
}

export async function lirePolice(id: string): Promise<{ ligne: LignePolice | null; code: string | null }> {
  const r = await makeSupabase().from("polices").select(COLONNES_POLICE).eq("id", id).maybeSingle();
  if (r.error) return { ligne: null, code: r.error.code ?? "inconnu" };
  return { ligne: (r.data as unknown as LignePolice | null) ?? null, code: null };
}

export type IssueDepot =
  | { ok: true; police: PoliceVue; deja: boolean }
  | { ok: false; statut: number; erreur: string; message?: string };

/**
 * Dépose un fichier : analyse, puis R2 (objet d'abord), puis la ligne. Un fichier
 * déjà présent (même empreinte) n'est pas redéposé : on rend la police existante.
 */
export async function deposerPolice(
  octets: Uint8Array,
  source: "depot" | "google",
  licence: Licence,
  par: string
): Promise<IssueDepot> {
  const a = analyserPolice(octets);
  if (!a.ok) return { ok: false, statut: 415, erreur: "fichier_illisible", message: a.raison };
  const empreinte = createHash("sha256").update(octets).digest("hex");
  const sb = makeSupabase();

  const deja = await sb.from("polices").select(COLONNES_POLICE).eq("empreinte", empreinte).maybeSingle();
  if (deja.error) {
    if (tablePolicesAbsente(deja.error.code)) return { ok: false, statut: 503, erreur: ERREUR_MIGRATION_POLICES };
    return { ok: false, statut: 500, erreur: "lecture_impossible" };
  }
  if (deja.data) return { ok: true, police: vuePolice(deja.data as unknown as LignePolice), deja: true };

  const id = randomUUID();
  const m = a.mesures;
  const cle = clePolice(id, randomBytes(6).toString("hex"), m.format);
  try {
    await ecrireObjet(cle, octets, TYPE_MIME[m.format], { cacheControl: "private, max-age=31536000, immutable" });
  } catch (e) {
    console.error("[polices] fichier non écrit", cle, (e as Error)?.message);
    return { ok: false, statut: 502, erreur: "ecriture_impossible" };
  }
  const ligne = {
    id,
    famille: m.famille,
    graisse: m.graisse,
    italique: m.italique,
    format: m.format,
    fichier_cle: cle,
    octets: octets.byteLength,
    empreinte,
    source,
    licence_type: licence.type,
    licence_nom: licence.nom,
    licence_preuve: licence.preuve,
    mesures: m,
    cree_par: par,
  };
  const ins = await sb.from("polices").insert(ligne).select(COLONNES_POLICE).single();
  if (ins.error) {
    if (tablePolicesAbsente(ins.error.code)) return { ok: false, statut: 503, erreur: ERREUR_MIGRATION_POLICES };
    if (ins.error.code === "23505") {
      const r = await sb.from("polices").select(COLONNES_POLICE).eq("empreinte", empreinte).maybeSingle();
      if (r.data) return { ok: true, police: vuePolice(r.data as unknown as LignePolice), deja: true };
    }
    console.error("[polices] ligne non écrite", ins.error.code, ins.error.message);
    return { ok: false, statut: 500, erreur: "ecriture_impossible" };
  }
  return { ok: true, police: vuePolice(ins.data as unknown as LignePolice), deja: false };
}
