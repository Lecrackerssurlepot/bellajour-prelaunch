/**
 * LES TYPES ET LES COMBOS DE POLICES (06/12, `src/lib/mise-en-page/accordsTypo.ts`), lancé par `verif-atelier.ts` (se lance aussi seul).
 * Sans base, sans réseau. Le module n'est branché nulle part : on tient ses données et son choix.
 *   1. chaque facette du catalogue de `style.ts` est classée, une fois, dans le vocabulaire fermé, et son fichier existe ;
 *   2. chaque combo ne référence que des polices du catalogue, dans un rôle que leur classement permet ;
 *   3. `choisirCombo` est stable, rend quatre propositions différentes, et varie selon le type d'album ;
 *   4. l'ambiance : dite, tags, couleurs, défaut ;
 *   5. rien ne l'importe (aucun réglage allumé sans le oui de Mathias).
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  AMBIANCES, CATEGORIES, CLASSEMENT, COMBOS_TYPO, POLICES_CANVA_ABSENTES, ROLES_TYPO, TYPES_ALBUM, ambianceDe, choisirCombo, classementDe,
  facettesDuCatalogue, resoudreCombo, typeDuProfil, type ComboTypo,
} from "@/lib/mise-en-page/accordsTypo";
import { POLICES, nomFichierPolice, paireParId, policeParId } from "@/lib/mise-en-page/style";
import { PROFILS } from "@/lib/mise-en-page/compositeur/types";

type Rapporter = (nom: string, reussi: boolean) => void;

const RACINE = process.cwd();

function fichiersTs(dossier: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dossier)) {
    const p = join(dossier, n);
    if (statSync(p).isDirectory()) out.push(...fichiersTs(p));
    else if (/\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
}

export async function verifierMepAccordsTypo(ok: Rapporter, titre: (t: string) => void): Promise<void> {
  titre("Mise en page — types et combos de polices (accordsTypo.ts, 06/12, non branché)");

  /* ── 1. le classement ── */
  const facettes = facettesDuCatalogue();
  const cles = CLASSEMENT.map((x) => `${x.id}|${x.graisse}`);
  const manquantes = facettes.filter((f) => !classementDe(f.id, f.graisse)).map((f) => `${f.id} ${f.graisse}`);
  const horsCatalogue = CLASSEMENT.filter((x) => !policeParId(x.id)?.graisses[x.graisse]).map((x) => `${x.id} ${x.graisse}`);
  ok(`chaque facette du catalogue (${POLICES.length} familles, ${facettes.length} facettes) est classée, une seule fois, et rien hors du catalogue${manquantes.length || horsCatalogue.length ? ` — manquantes ${manquantes.join(", ")} ; hors ${horsCatalogue.join(", ")}` : ""}`,
    !manquantes.length && !horsCatalogue.length && new Set(cles).size === cles.length && CLASSEMENT.length === facettes.length);
  const voc = new Set<string>(CATEGORIES), roles = new Set<string>(ROLES_TYPO), amb = new Set<string>(AMBIANCES);
  const mal = CLASSEMENT.filter((x) => !x.categories.length || !x.roles.length || !x.ambiances.length || !x.pourquoi.trim()
    || x.categories.some((k) => !voc.has(k)) || x.roles.some((r) => !roles.has(r)) || x.ambiances.some((a) => !amb.has(a))
    || (x.aConfirmer ?? []).some((k) => !x.categories.includes(k)) || new Set(x.categories).size !== x.categories.length);
  ok(`chaque classement : au moins une catégorie du vocabulaire fermé, un rôle, une ambiance, sa raison ; « à confirmer » ⊂ ses catégories${mal.length ? ` — ${mal.map((x) => x.id).join(", ")}` : ""}`, !mal.length);
  const plusieurs = CLASSEMENT.filter((x) => x.categories.length >= 2).length;
  ok(`plusieurs catégories par police : ${plusieurs} facettes sur ${CLASSEMENT.length} en portent deux ou plus (au moins la moitié ; une seule = rien d'autre ne se justifie par la police)`,
    plusieurs * 2 >= CLASSEMENT.length);
  const vides = CATEGORIES.filter((k) => !CLASSEMENT.some((x) => x.categories.includes(k)));
  ok(`chaque catégorie de son Canva a au moins une police du catalogue${vides.length ? ` — vides : ${vides.join(", ")}` : ""}`, !vides.length);
  const sansFichier = facettes.filter((f) => !existsSync(join(RACINE, "public", "polices", nomFichierPolice(f.id, f.graisse))));
  ok(`chaque facette classée a son fichier servi dans public/polices (aucune police d'assets/typo)${sansFichier.length ? ` — ${sansFichier.map((f) => f.id).join(", ")}` : ""}`, !sansFichier.length);
  const familles = new Set(POLICES.map((x) => x.famille.toLowerCase()));
  ok("les polices de son Canva dites absentes le sont vraiment, et leur cousine proposée est au catalogue",
    POLICES_CANVA_ABSENTES.every((x) => !familles.has(x.nom.toLowerCase()) && (!x.proche || !!policeParId(x.proche))));

  /* ── 2. les combos ── */
  const ids = COMBOS_TYPO.map((k) => k.id);
  ok(`${COMBOS_TYPO.length} combos, ids TC-nn uniques`, new Set(ids).size === ids.length && ids.every((i) => /^TC-\d\d$/.test(i)));
  const fautesCombo: string[] = [];
  for (const k of COMBOS_TYPO) {
    const t = classementDe(k.titre.id, k.titre.graisse);
    if (!t || !t.roles.includes("titre")) fautesCombo.push(`${k.id} titre ${k.titre.id}`);
    if (k.paire && !paireParId(k.paire)) fautesCombo.push(`${k.id} paire ${k.paire}`);
    if (k.titre.capitales && t && (t.famille === "script" || t.famille === "manuscrite")) fautesCombo.push(`${k.id} script en capitales`);
    if (k.petites.length < 3) fautesCombo.push(`${k.id} moins de trois petites`);
    for (const r of ["sous-titre", "corps", "legende"] as const) if (!k.petites.some((x) => x.roles.includes(r))) fautesCombo.push(`${k.id} sans ${r}`);
    for (const x of k.petites) {
      const c = classementDe(x.id, x.graisse);
      if (!c) { fautesCombo.push(`${k.id} ${x.id} ${x.graisse} hors catalogue`); continue; }
      const horsRole = x.roles.filter((r) => !c.roles.includes(r));
      if (horsRole.length) fautesCombo.push(`${k.id} ${x.id} en ${horsRole.join("/")}`);
      if (!x.raison.trim() || x.note < 1 || x.note > 5) fautesCombo.push(`${k.id} ${x.id} note ou raison`);
    }
    if (Object.keys(k.affinites).some((a) => !(TYPES_ALBUM as readonly string[]).includes(a))) fautesCombo.push(`${k.id} type inconnu`);
  }
  ok(`chaque combo : un titre que son classement permet, des petites du catalogue dans des rôles permis, une note 1–5 et sa raison${fautesCombo.length ? ` — ${fautesCombo.slice(0, 6).join(" | ")}` : ""}`, !fautesCombo.length);
  const titresUniques = new Set(COMBOS_TYPO.map((k) => `${k.titre.id}|${k.titre.graisse}`));
  ok("une police display par combo, jamais deux combos sur le même titre", titresUniques.size === COMBOS_TYPO.length);
  const trop = COMBOS_TYPO.map(resoudreCombo).filter((r) => new Set([r.titre.id, r.sousTitre.id, r.corps.id, r.legende.id]).size > 3
    || (r.legende.id !== r.sousTitre.id && r.legende.id !== r.corps.id));
  ok(`un combo résolu : trois familles au plus, la légende dans la famille du sous-titre ou du corps${trop.length ? ` — ${trop.map((r) => r.combo).join(", ")}` : ""}`, !trop.length);
  const sansFait = TYPES_ALBUM.filter((t) => !COMBOS_TYPO.some((k: ComboTypo) => k.affinites[t] === 3));
  ok(`chaque type d'album a au moins un combo « fait pour » (3/3)${sansFait.length ? ` — ${sansFait.join(", ")}` : ""}`, !sansFait.length);

  /* ── 3. le choix ── */
  const stable = TYPES_ALBUM.every((t) => JSON.stringify(choisirCombo({ type: t })) === JSON.stringify(choisirCombo({ type: t })));
  ok("choisirCombo est déterministe (deux appels, le même choix à l'octet)", stable);
  const fautesChoix: string[] = [];
  for (const n of [1, 2, 3] as const) for (const a of AMBIANCES) for (const t of TYPES_ALBUM) {
    const c = choisirCombo({ type: t, niveau: n, ambiance: a });
    const tous = [c.choisi, ...c.alternatives];
    if (c.alternatives.length !== 3 || new Set(tous.map((x) => x.combo)).size !== 4) fautesChoix.push(`${t}/${a}/${n} pas quatre différents`);
    if ((COMBOS_TYPO.find((k) => k.id === c.choisi.combo)?.affinites[t] ?? 0) < 2) fautesChoix.push(`${t}/${a}/${n} choisi peu fait pour`);
    if (tous.some((x, i) => i > 0 && x.score > tous[0].score)) fautesChoix.push(`${t}/${a}/${n} alternative mieux notée`);
  }
  ok(`pour chaque type, ambiance et niveau : un choix fait pour le type (≥ 2/3) et trois alternatives différentes, jamais mieux notées${fautesChoix.length ? ` — ${fautesChoix.slice(0, 4).join(" | ")}` : ""}`, !fautesChoix.length);
  const choisis = new Set(TYPES_ALBUM.map((t) => choisirCombo({ type: t }).choisi.combo));
  ok(`le choix varie selon le type d'album : ${choisis.size} combos différents pour ${TYPES_ALBUM.length} types (au moins 7)`, choisis.size >= 7);
  const nbCat = (t: (typeof TYPES_ALBUM)[number]): number => {
    const c = choisirCombo({ type: t });
    return new Set([c.choisi, ...c.alternatives].map((x) => classementDe(x.titre.id, x.titre.graisse)?.categories[0])).size;
  };
  const peuVariees = TYPES_ALBUM.filter((t) => nbCat(t) < 3);
  ok(`« voir d'autres propositions » : au moins deux catégories de titre parmi les quatre pour chaque type, trois pour au moins huit types sur dix${peuVariees.length ? ` (deux seulement : ${peuVariees.join(", ")}, où l'affinité l'emporte sur la variété)` : ""}`,
    TYPES_ALBUM.every((t) => nbCat(t) >= 2) && peuVariees.length <= 2);
  const fete = choisirCombo({ type: "fete" }).choisi.combo, mariage = choisirCombo({ type: "mariage" }).choisi.combo, sport = choisirCombo({ type: "sport" }).choisi.combo;
  ok(`des types éloignés ne se choisissent pas le même combo (fête ${fete}, mariage ${mariage}, sport ${sport})`, new Set([fete, mariage, sport]).size === 3);

  /* ── 4. l'ambiance ── */
  ok("ambiance dite : elle prime sur les tags et les couleurs", ambianceDe({ type: "voyage", ambiance: "nuit", tags: ["plage"], couleurs: ["#ffd27a"] }).ambiance === "nuit");
  ok("ambiance des tags : « plage » ensoleillé, « Soirée » nuit (accents et casse ignorés)",
    ambianceDe({ type: "voyage", tags: ["plage", "mer"] }).ambiance === "ensoleille" && ambianceDe({ type: "fete", tags: ["Soirée"] }).ambiance === "nuit");
  ok("ambiance des couleurs : sombres = nuit, claires et chaudes = ensoleillé, claires et froides = neutre, rien = neutre par défaut",
    ambianceDe({ type: "fete", couleurs: ["#1a1414", "#3a0d12", "#222222"] }).ambiance === "nuit"
      && ambianceDe({ type: "plage", couleurs: ["#f6c56b", "#f2a65a", "#a7d3e8"] }).ambiance === "ensoleille"
      && ambianceDe({ type: "ville", couleurs: ["#b9c7d6", "#9fb4c8"] }).ambiance === "neutre"
      && ambianceDe({ type: "ville" }).source === "defaut");
  ok("l'ambiance change le choix : un voyage ensoleillé ne prend pas le même combo qu'un voyage de nuit",
    choisirCombo({ type: "voyage", ambiance: "ensoleille" }).choisi.combo !== choisirCombo({ type: "voyage", ambiance: "nuit" }).choisi.combo);
  ok("les six profils du compositeur ont leur type d'album", PROFILS.every((x) => (TYPES_ALBUM as readonly string[]).includes(typeDuProfil(x))));

  /* ── 5. non branché ── */
  const importeurs = fichiersTs(join(RACINE, "src")).filter((f) => !f.endsWith("accordsTypo.ts") && readFileSync(f, "utf8").includes("accordsTypo"));
  ok(`non branché : aucun fichier de src/ n'importe accordsTypo (ni compositeur, ni éditeur)${importeurs.length ? ` — ${importeurs.join(", ")}` : ""}`, !importeurs.length);
}

if (process.argv[1]?.endsWith("verif-mep-accords-typo.ts")) {
  let ko = 0;
  void verifierMepAccordsTypo((n, r) => { if (!r) ko++; console.log(`${r ? "ok  " : "KO  "} ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
