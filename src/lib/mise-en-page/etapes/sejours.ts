/**
 * ÉTAPE 1, LA LECTURE : LES SÉJOURS ET LES TRAJETS (16/12/2026, D40). Module PUR.
 * La position réelle, plus le nom de la ville : un lieu où l'on reste = un séjour ; une photo prise en passant = un trajet.
 * Madrid, 19/12 : deux photos à 349 et 885 km du séjour, à 741 km/h l'une de l'autre : l'avion du retour, pas deux séjours.
 */

import type { Catalogue, PhotoMaq } from "../editeur/types";
import { comparerChrono } from "../magazine";

/** Au-delà de cette distance du centre d'un séjour, on est ailleurs. */
export const SEJOUR_KM = 30;
/** Un arrêt compte comme un séjour à partir de 5 photos OU de 3 heures sur place. En dessous : un passage. */
export const SEJOUR_MIN_PHOTOS = 5;
export const SEJOUR_MIN_HEURES = 3;
/** Plus vite que cela entre deux photos : en avion ou en train rapide. */
export const VITESSE_TRAJET_KMH = 200;

const minutesDe = (d: string | null): number | null => { const t = d ? Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(d) ? d : `${d}Z`) : NaN; return Number.isFinite(t) ? t / 60000 : null; };
export function kmEntre(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lon - a.lon) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type Sejour = { type: "sejour" | "trajet"; lieu: string | null; photos: string[]; debut: string; fin: string; vitesse: number | null };

/** Les séjours et les trajets, dans l'ordre du temps. Une photo sans GPS suit sa voisine la plus proche dans le temps. */
export function sejoursGPS(cat: Catalogue): Sejour[] {
  const l = [...cat.values()].filter((p) => minutesDe(p.date) !== null).sort(comparerChrono);
  const avec = l.filter((p): p is PhotoMaq & { gps: { lat: number; lon: number } } => !!p.gps && Number.isFinite(p.gps.lat) && Number.isFinite(p.gps.lon));
  if (!avec.length) return [];
  type Groupe = { ids: PhotoMaq[]; lat: number; lon: number };
  const groupes: Groupe[] = [];
  for (const p of avec) {
    const g = groupes[groupes.length - 1];
    if (g && kmEntre(g, p.gps) <= SEJOUR_KM) { g.ids.push(p); g.lat += (p.gps.lat - g.lat) / g.ids.length; g.lon += (p.gps.lon - g.lon) / g.ids.length; }
    else groupes.push({ ids: [p], lat: p.gps.lat, lon: p.gps.lon });
  }
  const de = new Map<string, Groupe>();
  for (const g of groupes) for (const p of g.ids) de.set(p.id, g);
  for (const p of l) if (!de.has(p.id)) {
    const t = minutesDe(p.date)!;
    const v = avec.reduce((m, x) => (Math.abs(minutesDe(x.date)! - t) < Math.abs(minutesDe(m.date)! - t) ? x : m));
    de.set(p.id, de.get(v.id)!);
  }
  const brut = groupes.map((g, i): Sejour => {
    const ph = l.filter((p) => de.get(p.id) === g);
    const h = (minutesDe(g.ids[g.ids.length - 1].date)! - minutesDe(g.ids[0].date)!) / 60;
    const prec = groupes[i - 1];
    const dt = prec ? Math.max(1 / 60, (minutesDe(g.ids[0].date)! - minutesDe(prec.ids[prec.ids.length - 1].date)!) / 60) : null;
    const villes = new Map<string, number>();
    for (const p of g.ids) { const v = p.ville?.trim() || p.pays?.trim(); if (v) villes.set(v, (villes.get(v) ?? 0) + 1); }
    return {
      type: g.ids.length >= SEJOUR_MIN_PHOTOS || h >= SEJOUR_MIN_HEURES ? "sejour" : "trajet", lieu: [...villes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
      photos: ph.map((p) => p.id), debut: ph[0].date!, fin: ph[ph.length - 1].date!, vitesse: prec && dt ? Math.round(kmEntre(prec, g) / dt) : null,
    };
  });
  /* les passages qui se suivent font un seul trajet */
  const out: Sejour[] = [];
  for (const s of brut) {
    const d = out[out.length - 1];
    if (d && d.type === "trajet" && s.type === "trajet") out[out.length - 1] = { ...d, photos: [...d.photos, ...s.photos], fin: s.fin, vitesse: Math.max(d.vitesse ?? 0, s.vitesse ?? 0) || null };
    else out.push(s);
  }
  /* un album fait d'un seul passage reste un séjour : il n'y a pas de trajet sans lieu où l'on va */
  return out.some((s) => s.type === "sejour") ? out : out.map((s) => ({ ...s, type: "sejour" as const }));
}
