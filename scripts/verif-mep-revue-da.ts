/**
 * La revue du directeur artistique du 01/12 (DA-11 à DA-18), lancée par `verif-atelier.ts`. Sans base, sans réseau, sans photo : un lot
 * FABRIQUÉ sans visage mesuré, où seule la lecture compte les personnes : quatre jours, deux villes et une ville de trajet, des passants,
 * des photos faibles seules dans leur moment, des paires prises à la même minute. Ce qui est contrôlé :
 *   les réglages ABSENTS ou à leur valeur neutre ne changent rien (même magazine, mêmes états, à l'octet) ;
 *   chaque réglage, seul, produit son effet : passants (groupe de deux), plancher (aucune photo faible posée), vignette (aucune sous
 *   35 cm²), bandes (pas plus de cadres de texte vides), lieu nouveau (une ville du GPS en titre), temps (aucune double à rebours),
 *   dernier moment (la dernière page est du dernier jour), paire à la minute (journalisée) ;
 *   chaque règle est au registre, en hypothèse, avec la source de la revue.
 * 01/12 au soir (DA-19 à DA-21, et DA-17 complétée) : le motif (lecture v6, relu sans casser les lectures sans motif), même sujet même
 * double, l'ouverture prise au début de son chapitre, la dernière photo floue à la mesure mais forte à la lecture, posée en bandeau.
 */

import { composer, GABARIT_DERNIERE_BANDEAU, REGLAGES_REVUE_DA, REGLAGES_V2, REGLAGES_V2_DEFAUT, REGLAGES_POSE, type EntreeCompo, type IAPhoto, type PhotoCompo, type ReglagesV2, type ResultatCompo } from "@/lib/mise-en-page/compositeur";
import { coupuresMotif, groupesMotif } from "@/lib/mise-en-page/compositeur/trame";
import type { Ph } from "@/lib/mise-en-page/compositeur/selection";
import { lireLectureIA, lireReponseMotif, lireReponsePlanche7, normaliserMotif, SCHEMA_B7 } from "@/lib/mise-en-page/editeur";
import { estPassants } from "@/lib/mise-en-page/compositeur/selection";
import { cadresDe, type Disposition } from "@/lib/mise-en-page/magazine";
import { PAGE_L } from "@/lib/mise-en-page/geometrie";
import { regleParId } from "@/lib/mise-en-page/regles";

type Ok = (nom: string, reussi: boolean) => void;

function graine(n: number): () => number {
  let s = n >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const hex = (r: () => number) => Array.from({ length: 16 }, () => Math.floor(r() * 16).toString(16)).join("");
const JOURS = 4, PAR_JOUR = 14, SECONDES_PAIRE = 30, NOTE_FAIBLE = 0.12, PAIRE_A = 7;
const VILLES = ["Ville-Haute", "Ville-Haute", "Port-Bas", "Port-Bas"] as const;
const TRAJET = "Aerogare";
const DIMS = { L: [4032, 3024], P: [3024, 4032] } as const;

/** Le lot : quatre jours, une ville de trajet au premier et au dernier jour, deux voyageurs, des passants en plan large, une photo faible
 *  seule dans son moment chaque jour, une paire prise à la même minute chaque jour. */
function lotRevue(): PhotoCompo[] {
  const r = graine(12);
  const out: PhotoCompo[] = [];
  for (let j = 0; j < JOURS; j++) for (let k = 0; k < PAR_JOUR; k++) {
    const i = j * PAR_JOUR + k;
    const h = 8 + k;
    const passants = k % 5 === 3, duo = k % 4 === 1, faible = k === PAR_JOUR - 1;
    const pers = duo ? 2 : passants ? 6 : 0;
    const forme: keyof typeof DIMS = r() < 0.5 ? "P" : "L";
    const ia: IAPhoto = {
      interet: faible ? NOTE_FAIBLE : 0.55 + 0.4 * r(), role: "satellite", sujet: duo ? "personnes" : "paysage", plan: duo ? "moyen" : "large",
      personnes: pers >= 3 ? "groupe" : (String(pers) as "0" | "2"), momentJournee: "jour", ambiance: "calme", lieuLu: null, couverture: false, personnesNombre: pers,
      forceImage: faible ? NOTE_FAIBLE : 0.5 + 0.45 * r(), pose: duo ? "spontane" : null, pointAccroche: true,
    };
    const ville = (j === 0 && k < 2) || (j === JOURS - 1 && k >= PAR_JOUR - 3) ? TRAJET : VILLES[j];
    const [l, hh] = DIMS[forme];
    const paire = k === PAIRE_A || k === PAIRE_A + 1;
    const minute = paire ? 0 : Math.floor(r() * 50);
    const sec = k === PAIRE_A + 1 ? SECONDES_PAIRE : 0;
    const heure = k === PAIRE_A + 1 ? h - 1 : h;
    out.push({
      id: `d${i}`, nom: `D_${String(i).padStart(4, "0")}.JPG`, l, h: hh, ville,
      date: `2025-09-${String(1 + j).padStart(2, "0")}T${String(heure).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(sec).padStart(2, "0")}`,
      netteteRel: 0.8 + 0.4 * r(), visages: [],
      zone: { x: 0.25, y: 0.2, l: 0.5, h: 0.6 }, palette: ["#4a6fa5", "#d9c7a7", "#2b2b2b"], calme: "haut", moment: null, ecart: null, ia, chapitre: null,
      empreinte: hex(r), numeroGalerie: 2000 + i,
    });
  }
  out.sort((a, b) => (a.date! < b.date! ? -1 : 1));
  for (const p of out) p.moment = p.date!.slice(0, 13);
  return out;
}

const NEUTRES: ReglagesV2 = { ...REGLAGES_V2_DEFAUT, passants: false, plancherNote: false, vignetteDure: false, bandesVraies: false, lieuNouveau: false, ordre: "beaute", derniere: "gens", paireMinute: false, motifs: false, ouvertureDebut: false, derniereBandeau: false };
const entree = (photos: PhotoCompo[], v2: ReglagesV2): EntreeCompo => ({ photos, voyage: null, lieux: null, fiche: { theme: "road_trip" }, titre: "Essai", piles: 0, quand: "2026-12-01T00:00:00.000Z", v2 });
const empreinte = (r: ResultatCompo) => JSON.stringify({ m: r.jet.magazine, s: r.selection.photos.map((p) => [p.id, p.etat, p.raison]) });

type Mesure = { rebours: number; bandes: number; vignettes: number; villes: number; derniereJour: string | null; derniereDA17: boolean; groupe: string; paires: number; faiblesPosees: number };
function mesurer(r: ResultatCompo, photos: readonly PhotoCompo[]): Mesure {
  const parId = new Map(photos.map((p) => [p.id, p]));
  const villes = new Set(photos.map((p) => p.ville).filter((v): v is string => !!v));
  let rebours = 0, bandes = 0, vignettes = 0, nVilles = 0;
  const pls = r.jet.magazine.planches;
  for (const pl of pls) {
    const parts: [Disposition, "double" | "gauche" | "droite"][] = pl.mode === "double" ? (pl.double ? [[pl.double, "double"]] : []) : ([[pl.gauche, "gauche"], [pl.droite, "droite"]] as const).filter((x): x is [Disposition, "gauche" | "droite"] => !!x[0]);
    const g: string[] = [], dr: string[] = [];
    for (const [d, cible] of parts) {
      const cadres = cadresDe(d, cible);
      const ph = cadres.filter((c) => c.role === "photo"), tx = cadres.filter((c) => c.role !== "photo");
      ph.forEach((c, k) => {
        const id = d.photos[k]?.photoId;
        if (!id) return;
        (c.x + c.l / 2 < PAGE_L ? g : dr).push(parId.get(id)?.date ?? "");
        if ((c.l * c.h) / 100 < REGLAGES_POSE.AIRE_MIN_CM2) vignettes++;
      });
      tx.forEach((c, k) => {
        const t = d.textes[k]?.contenu.trim() ?? "";
        const surPhoto = ph.some((f) => Math.max(0, Math.min(c.x + c.l, f.x + f.l) - Math.max(c.x, f.x)) * Math.max(0, Math.min(c.y + c.h, f.y + f.h) - Math.max(c.y, f.y)) > c.l * c.h / 2);
        if (!t && !surPhoto) bandes++;
        if (t && villes.has(t)) nVilles++;
      });
    }
    const tg = g.filter(Boolean).sort()[0], td = dr.filter(Boolean).sort()[0];
    if (tg && td && td < tg) rebours++;
  }
  const der = pls[pls.length - 1]?.gauche?.photos[0]?.photoId;
  return {
    rebours, bandes, vignettes, villes: nVilles, derniereJour: der ? (parId.get(der)?.date ?? "").slice(0, 10) : null,
    derniereDA17: r.decisions.some((x) => x.quoi === "dernière page" && x.regles.includes("DA-17")),
    groupe: r.decisions.find((x) => x.ou === "groupe du projet")?.detail ?? "",
    paires: r.decisions.filter((x) => x.quoi === "paire" && x.regles.includes("DA-18")).length,
    faiblesPosees: r.selection.photos.filter((p) => p.etat === "posee" && p.note < REGLAGES_V2.PLANCHER_PAGE_SEULE).length,
  };
}

export async function verifierMepRevueDa(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("Revue du DA du 01/12 (DA-11 à DA-18) : chaque changement derrière son réglage, rien ne bouge par défaut");
  const ph = lotRevue();
  const avant = composer(entree(ph, REGLAGES_V2_DEFAUT));
  const neutre = composer(entree(ph, NEUTRES));
  ok("revue DA : réglages absents ou neutres, le magazine et la sélection sont identiques à l'octet", empreinte(avant) === empreinte(neutre));
  ok("revue DA : le lot d'essai se compose (au moins quatre doubles)", avant.jet.magazine.planches.length >= 4);
  const m0 = mesurer(avant, ph);
  const avec = (o: Partial<ReglagesV2>) => mesurer(composer(entree(ph, { ...REGLAGES_V2_DEFAUT, ...o })), ph);

  /* DA-11 */
  const passant = ph.find((p) => !p.visages.length && p.ia?.plan === "large" && (p.ia.personnesNombre ?? 0) > 0)!;
  ok("DA-11 : une photo en plan large, sans visage mesuré, sujet hors personnes, est lue comme des passants", estPassants({ visages: passant.visages, ia: passant.ia } as Parameters<typeof estPassants>[0]));
  const m11 = avec({ passants: REGLAGES_REVUE_DA.passants });
  ok(`DA-11 : les passants ne font plus le groupe (« ${m0.groupe} » → « ${m11.groupe} »)`, parseInt(m11.groupe, 10) < parseInt(m0.groupe, 10));
  /* DA-12 */
  const m12 = avec({ plancherNote: REGLAGES_REVUE_DA.plancherNote });
  ok(`DA-12 : aucune photo sous le plancher ${REGLAGES_V2.PLANCHER_PAGE_SEULE} n'est posée (${m0.faiblesPosees} → ${m12.faiblesPosees})`, m12.faiblesPosees === 0);
  /* DA-13 */
  const m13 = avec({ vignetteDure: REGLAGES_REVUE_DA.vignetteDure });
  ok(`DA-13 : aucune photo sous ${REGLAGES_POSE.AIRE_MIN_CM2} cm² (${m0.vignettes} → ${m13.vignettes})`, m13.vignettes === 0);
  /* DA-14 */
  const m14 = avec({ bandesVraies: REGLAGES_REVUE_DA.bandesVraies });
  ok(`DA-14 : pas plus de cadres de texte vides hors photo (${m0.bandes} → ${m14.bandes})`, m14.bandes <= m0.bandes);
  /* DA-15 */
  const m15 = avec({ lieuNouveau: REGLAGES_REVUE_DA.lieuNouveau });
  ok(`DA-15 : la ville du GPS qui change devient un titre (${m0.villes} → ${m15.villes})`, m15.villes > m0.villes);
  /* DA-16 */
  const m16 = avec({ ordre: REGLAGES_REVUE_DA.ordre });
  ok(`DA-16 : aucune double à rebours (${m0.rebours} → ${m16.rebours})`, m16.rebours === 0);
  /* DA-17 */
  const dernierJour = ph.map((p) => p.date!.slice(0, 10)).sort().pop();
  const m17 = avec({ derniere: REGLAGES_REVUE_DA.derniere });
  ok(`DA-17 : la dernière page est du dernier jour (${m0.derniereJour} → ${m17.derniereJour})`, m17.derniereJour === dernierJour && m17.derniereDA17 && !m0.derniereDA17);
  /* DA-18 */
  const m18 = avec({ paireMinute: REGLAGES_REVUE_DA.paireMinute });
  ok(`DA-18 : les paires à la minute sont reconnues et journalisées (${m0.paires} → ${m18.paires})`, m0.paires === 0 && m18.paires > 0);
  /* le registre */
  const ids = ["DA-11", "DA-12", "DA-13", "DA-14", "DA-15", "DA-16", "DA-17", "DA-18"] as const;
  ok("revue DA : les huit règles sont au registre, en hypothèse, avec la source de la revue et un contrôle", ids.every((id) => { const x = regleParId(id); return !!x && x.statut === "hypothese" && x.source.startsWith("revue DA du 01/12") && !!x.controle; }));

  /* ── 01/12 au soir : DA-19 à DA-21 ── */
  titre("Retours de Mathias du 01/12 au soir (DA-19 à DA-21, DA-17 complétée) : derrière leur réglage, rien ne bouge par défaut");
  /* DA-19 : le motif dans la lecture (v6) et dans la planche, sans casser les lectures d'avant */
  ok("DA-19 : le motif se normalise (minuscules, sans article ni ponctuation, jamais un mot vide en fin, « aucun » = absent)",
    normaliserMotif("Le Jardin  japonais.") === "jardin japonais" && normaliserMotif("chapelle en bord de mer") === "chapelle en bord" && normaliserMotif("aucun") === null && normaliserMotif("lemon tree") === "lemon tree" && normaliserMotif(3) === null);
  const L5 = { format: "bellajour-lecture-ia", version: 5, photos: { "A.JPG": { sujet: "lieu" } }, rafales: [], groupes: [], lecture: { modeles: [], dollars: 0, quand: "2026-12-01" } };
  const l6 = lireLectureIA({ ...L5, version: 6, photos: { "A.JPG": { sujet: "lieu", motif: "Jardin japonais" } } });
  ok("DA-19 : la lecture v6 porte le motif (normalisé) ; une v5 sans motif se lit toujours ; un motif dans une v5 ou vide est refusé",
    l6.ok && l6.lecture.photos["A.JPG"].motif === "jardin japonais" && lireLectureIA(L5).ok && !lireLectureIA({ ...L5, photos: { "A.JPG": { motif: "statue" } } }).ok
      && !lireLectureIA({ ...L5, version: 6, photos: { "A.JPG": { motif: "" } } }).ok);
  const p7 = lireReponsePlanche7({ photos: [{ numero: 1, role: "heros", sujet: "lieu", candidate: "aucune", interet: 0.7, texte_lisible: false, plan: "large", moment_journee: "jour", ambiance: "calme", personnes: "0", personnes_nombre: 0, sujet_special: "aucun", force_image: 0.6, pose: "sans_personne", geste: false, insolite: false, motif: "Azulejos" }] }, 1, 1);
  const pm = lireReponseMotif({ photos: [{ numero: 3, motif: "Statue" }, { numero: 4, motif: "aucun" }] }, 3, 2);
  ok("DA-19 : la planche B7 relit le motif (schéma strict, champ requis) ; le motif seul relit chaque numéro, « aucun » = absent, un numéro hors planche refusé",
    p7.ok && p7.valeur.photos[0].motif === "azulejos" && (SCHEMA_B7.properties.photos.items.required as readonly string[]).includes("motif")
      && pm.ok && pm.valeur.motifs.get(3) === "statue" && !pm.valeur.motifs.has(4) && !lireReponseMotif({ photos: [{ numero: 9, motif: "x" }] }, 3, 2).ok);
  const fauxPh = (motif: string | null, jour: string) => ({ date: `${jour}T10:00:00`, v2: { ia: motif ? { motif } : null } }) as unknown as Ph;
  const sq = [fauxPh("statue", "2025-09-01"), fauxPh(null, "2025-09-01"), fauxPh("statue", "2025-09-01"), fauxPh("statue", "2025-09-02"), fauxPh("jardin", "2025-09-02")];
  const gm = groupesMotif(sq), cm = coupuresMotif(sq.length, gm);
  ok("DA-19 : les coupures interdites tombent ENTRE deux photos du même motif le même jour (et pas d'un jour à l'autre, ni à la fin)",
    gm.length === 1 && cm[1] && cm[2] && !cm[3] && !cm[4] && !cm[5]);
  const MOTIF = "jardin japonais";
  const phM = ph.map((p) => ({ ...p, ia: p.ia ? { ...p.ia } : null }));
  const jourM = phM.filter((p) => p.date!.startsWith("2025-09-02"));
  const motivees = [jourM[4], jourM[5], jourM[7]].filter(Boolean);
  for (const p of motivees) p.ia!.motif = MOTIF;
  const doublesDe = (r: ResultatCompo) => {
    const ids = motivees.map((p) => p.id);
    const ou = new Set<number>();
    r.jet.magazine.planches.forEach((pl, i) => { for (const d of [pl.double, pl.gauche, pl.droite]) for (const a of d?.photos ?? []) if (a.photoId && ids.includes(a.photoId)) ou.add(i); });
    return ou.size;
  };
  const rM0 = composer(entree(phM, REGLAGES_V2_DEFAUT)), rM = composer(entree(phM, { ...REGLAGES_V2_DEFAUT, motifs: REGLAGES_REVUE_DA.motifs }));
  ok(`DA-19 : sans le réglage, le motif ne change rien (même magazine qu'un lot sans motif) ; avec, les ${motivees.length} photos du même motif sont sur UNE double (${doublesDe(rM0)} → ${doublesDe(rM)}), journalisé`,
    empreinte(rM0) === empreinte(avant) && doublesDe(rM) === 1 && rM.decisions.some((x) => x.quoi === "motif" && x.regles.includes("DA-19")));
  /* DA-20 : l'ouverture vient des premiers moments du chapitre */
  const ouvertures = (r: ResultatCompo) => r.decisions.filter((x) => x.quoi.startsWith("planche") && x.detail.startsWith("ouverture"));
  const jourDe = new Map(ph.map((p) => [p.nom, p.date!.slice(0, 10)]));
  const jourId = new Map(ph.map((p) => [p.id, p.date!.slice(0, 10)]));
  const premierJour = (r: ResultatCompo, chap: string) => r.selection.photos.filter((p) => `chapitre ${p.chapitre}` === chap).map((p) => jourId.get(p.id) ?? "9").sort()[0];
  const r20 = composer(entree(ph, { ...REGLAGES_V2_DEFAUT, ouvertureDebut: REGLAGES_REVUE_DA.ouvertureDebut }));
  const ouv20 = ouvertures(r20);
  ok(`DA-20 : chaque ouverture est prise au premier jour de son chapitre (${ouv20.length} ouvertures), la règle au journal`,
    ouv20.length > 0 && ouv20.every((x) => { const nom = /ouverture : (\S+) en/.exec(x.detail)?.[1] ?? ""; return x.regles.includes("DA-20") && (x.detail.includes("le temps est rompu") || jourDe.get(nom) === premierJour(r20, x.ou)); })
      && ouvertures(avant).every((x) => !x.regles.includes("DA-20")));
  /* DA-17 complétée, DA-21 : la dernière photo du voyage, mesurée floue, lue forte, horizontale */
  const fin: PhotoCompo = { ...ph[ph.length - 1], id: "fin", nom: "D_FIN.JPG", l: 4032, h: 3024, date: "2025-09-04T23:30:00", ville: "Aerogare",
    ecart: { raison: "floue", regle: "S-023" }, netteteRel: 0.1, ia: { ...ph[0].ia!, interet: 0.9, forceImage: 0.9, sujet: "paysage", plan: "large", personnes: "0", personnesNombre: 0, pose: null } };
  const phF = [...ph, fin];
  const derniereDe = (r: ResultatCompo) => { const pl = r.jet.magazine.planches[r.jet.magazine.planches.length - 1]; return { id: pl.gauche?.photos[0]?.photoId ?? null, gabarit: pl.gauche?.templateId ?? null }; };
  const f0 = composer(entree(phF, REGLAGES_V2_DEFAUT)), f17 = composer(entree(phF, { ...REGLAGES_V2_DEFAUT, derniere: REGLAGES_REVUE_DA.derniere })),
    f21 = composer(entree(phF, { ...REGLAGES_V2_DEFAUT, derniere: REGLAGES_REVUE_DA.derniere, derniereBandeau: REGLAGES_REVUE_DA.derniereBandeau }));
  const etat = (r: ResultatCompo) => r.selection.photos.find((p) => p.id === "fin")?.etat;
  ok(`DA-17 : la dernière photo du voyage, mesurée floue mais lue forte (intérêt et force ≥ ${REGLAGES_V2.DERNIERE_FORTE}), ferme le magazine (sans : ${etat(f0)} ; avec : ${derniereDe(f17).id === "fin" ? "dernière page" : derniereDe(f17).id})`,
    derniereDe(f0).id !== "fin" && etat(f0) === "reserve" && derniereDe(f17).id === "fin" && etat(f17) === "posee");
  ok(`DA-21 : horizontale, elle se pose en bandeau (${GABARIT_DERNIERE_BANDEAU}), journalisé ; sans le réglage, rien ne l'impose`,
    derniereDe(f21).gabarit === GABARIT_DERNIERE_BANDEAU && f21.decisions.some((x) => x.regles.includes("DA-21")) && !f17.decisions.some((x) => x.regles.includes("DA-21")));
  ok("revue DA du soir : les trois règles nouvelles sont au registre, en hypothèse, avec leur source et un contrôle ; DA-17 dit la photo floue lue forte",
    (["DA-19", "DA-20", "DA-21"] as const).every((id) => { const x = regleParId(id); return !!x && x.statut === "hypothese" && x.source.includes("01/12") && !!x.controle; })
      && !!regleParId("DA-17")?.alors.includes("floue"));
}
