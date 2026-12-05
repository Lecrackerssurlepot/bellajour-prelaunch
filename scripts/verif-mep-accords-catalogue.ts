/**
 * Le harnais des ACCORDS DU CATALOGUE (02/12, accords.ts), appelé par verif-atelier.ts.
 *   1. le catalogue : 157 variantes, ids stables et uniques, un clair (L ≥ 80), un profond (L ≤ 37), les trois niveaux calculés ;
 *   2. les rôles : contrastes tenus (texte 7:1 dans les deux sens, titre 3:1 sur le clair, le profond et le papier), l'inversion
 *      tient pour TOUTES les variantes, seule la clarté est réparée, les six rôles du nuancier sont des hexas lisibles ;
 *   3. le REJEU du banc Python sur trois lots réels (`fixtures/accords-rejeu.json` : palettes et clartés de Madère, du Japon et d'un lot
 *      de nuit, avec ce que `design-explorations/couleurs-2026-12-02/outils/derive.py` a rendu) : mêmes trois propositions, mêmes
 *      couleurs, mêmes variantes écartées (faux ami, heurt), mêmes trois sobres quand le goût est dit ;
 *   4. les règles : pur et déterministe, rien sans palette, jamais un faux ami ni un heurt, un lot de nuit = des profonds sombres,
 *      trois familles et trois profonds différents ; la pose (normale, inversée, papier) et la bordure ;
 *   5. les combos : les accords en tête au format des combos, six rôles, reconnus par `comboApplique`, sans changer les autres.
 * Sans base, sans réseau, sans écriture. Les palettes de la fixture sont des couleurs (aucune image, aucune identité).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  FAMILLES_ACCORDS, NIVEAUX_ACCORD, REGLAGES_ACCORDS, VARIANTES, accordsNotes, bordurePourPhoto, clarteDeGris, niveauDe, nuancierDeLAccord,
  poseDeLAccord, proposerAccords, rolesDeLAccord, signatureDuLot,
} from "@/lib/mise-en-page/accords";
import { COULEURS_ORIGINE, ROLES_COULEUR, contraste, deltaE00, estHex, lchDeHex } from "@/lib/mise-en-page/nuancier";
import { comboApplique, combosDuCatalogue, combosProposes, proposerCombos } from "@/lib/mise-en-page/combos";

type Rapporter = (nom: string, reussi: boolean) => void;
type Lot = {
  palettes: string[][]; clartes: number[]; lumiere: string; dominante: string;
  attendu: { id: string; niveau: string; roles: Record<string, string>; rot: number }[]; ecartees: string[]; sobres: string[];
};

export async function verifierMepAccordsCatalogue(ok: Rapporter, titre: (t: string) => void): Promise<void> {
  titre("— mise en page, accords du catalogue (02/12) : choisir des couleurs qui vont AVEC les photos —");
  const rejeu = JSON.parse(readFileSync(resolve(process.cwd(), "scripts/fixtures/accords-rejeu.json"), "utf8")) as Record<string, Lot>;

  /* 1. le catalogue */
  const ids = VARIANTES.map((v) => v.id);
  ok("accords : 157 variantes, ids `V001` à `V157` dans l'ordre, tous différents, treize familles nommées",
    VARIANTES.length === 157 && ids.every((id, i) => id === `V${String(i + 1).padStart(3, "0")}`) && new Set(ids).size === 157
      && Object.keys(FAMILLES_ACCORDS).length === 13 && VARIANTES.every((v) => v.famille in FAMILLES_ACCORDS));
  ok("accords : trois couleurs jamais répétées d'une variante à l'autre, des hexas, un nom lisible",
    new Set(VARIANTES.map((v) => `${v.clair.hex}${v.profond.hex}${v.accent.hex}`)).size === 157
      && VARIANTES.every((v) => estHex(v.clair.hex) && estHex(v.profond.hex) && estHex(v.accent.hex) && v.nom.includes(" et ") && !v.nom.includes("—")));
  ok("accords (E-01) : la clarté d'abord, un clair à L ≥ 80 et un profond à L ≤ 37 dans chaque variante",
    VARIANTES.every((v) => lchDeHex(v.clair.hex).L >= 80 && lchDeHex(v.profond.hex).L <= 37));
  const parNiveau = (n: string) => VARIANTES.filter((v) => v.niveau === n).length;
  ok("accords : le niveau est CALCULÉ (38 sobres, 76 éditoriaux, 43 affirmés), 121 variantes viennent des épingles ou des mots de Mathias",
    parNiveau("sobre") === 38 && parNiveau("éditorial") === 76 && parNiveau("affirmé") === 43 && VARIANTES.filter((v) => v.deMathias).length === 121
      && VARIANTES.every((v) => v.niveau === niveauDe(v.clair.hex, v.profond.hex, v.accent.hex)));
  ok("accords : un sobre a un clair neutre ou chaud et un profond tenu ; le zaffre et la pervenche sont affirmés",
    VARIANTES.filter((v) => v.niveau === "sobre").every((v) => lchDeHex(v.clair.hex).C <= 13 && lchDeHex(v.profond.hex).C <= 23 && lchDeHex(v.accent.hex).C <= 45)
      && VARIANTES.find((v) => v.id === "V037")?.niveau === "affirmé" && VARIANTES.find((v) => v.id === "V014")?.niveau === "sobre");

  const azur = VARIANTES.find((v) => v.id === "V112");
  ok("accords : la couverture « Côte d'Azur » de Mathias est au catalogue (V112, blanc cassé et bleu marine), ajoutée en FIN de liste : aucun id d'avant n'a bougé",
    azur?.clair.hex === "#fffef2" && azur.profond.hex === "#041861" && azur.deMathias && azur.famille === "F04" && VARIANTES[110].id === "V111" && VARIANTES[110].profond.nom === "noir" && VARIANTES[22].nom === "Crème, orage et camel");

  const prune = VARIANTES.find((v) => v.id === "V116"), derniere = VARIANTES[136], motifs = VARIANTES.slice(137);
  ok("accords : les onze épingles du 02/12 (V113 à V137, famille F13 comprise) puis les dix-huit épingles de motifs du 03/12 (V138 à V157) sont au catalogue, en FIN de liste : V112 n'a pas bougé",
    prune?.clair.hex === "#fff3e6" && prune.profond.hex === "#381932" && prune.famille === "F13" && prune.deMathias && derniere.id === "V137" && derniere.profond.nom === "olive brune"
      && VARIANTES[111].id === "V112" && VARIANTES.filter((v) => v.famille === "F13").length === 12
      && motifs.length === 20 && motifs[0].id === "V138" && motifs.every((v) => v.deMathias && /pin (3[3-9]|4\d|50)/.test(v.source)) && VARIANTES.find((v) => v.id === "V157")?.clair.hex === "#c6d8ea");

  /* 2. les rôles et l'inversion */
  const tous = VARIANTES.map((v) => ({ v, r: rolesDeLAccord({ clair: v.clair.hex, profond: v.profond.hex, accent: v.accent.hex }) }));
  ok("accords (E-08) : l'inversion tient pour les 157 variantes (texte 7:1 dans les deux sens, accent éclairci 3:1, profond L ≤ 34)",
    tous.every(({ r }) => r.inversionTient && r.contrastes.texteNormal >= REGLAGES_ACCORDS.TEXTE_INVERSE && r.contrastes.texteInverse >= REGLAGES_ACCORDS.TEXTE_INVERSE));
  ok("accords : l'accent se lit à 3:1 sur le clair, sur le profond et sur le papier ; l'encre à 9:1 au moins sur le papier, jamais 0/0/0",
    tous.every(({ r }) => contraste(r.roles.accentSurClair, r.roles.clair) >= 3 && contraste(r.roles.accentSurProfond, r.roles.profond) >= 3
      && contraste(r.roles.accentSurPapier, r.roles.papier) >= 3 && contraste(r.roles.encre, r.roles.papier) >= 9 && r.roles.encre !== "#000000"));
  ok("accords : la réparation ne touche que la CLARTÉ (teinte à 3° près, jamais plus saturé) ; 7 profonds assombris, le clair jamais",
    tous.every(({ v, r }) => r.roles.clair === v.clair.hex && lchDeHex(r.roles.profond).C <= lchDeHex(v.profond.hex).C + 0.5
      && (lchDeHex(v.profond.hex).C < 6 || Math.abs(lchDeHex(r.roles.profond).h - lchDeHex(v.profond.hex).h) <= 3))
      && tous.filter(({ v, r }) => deltaE00(r.roles.profond, v.profond.hex) > 2).length === 7);
  ok("accords : les six rôles du nuancier (aplat clair = le clair, aplat sourd = le profond, nuit = son noir teinté), tous des hexas, le texte papier se lit sur l'aplat sourd",
    tous.every(({ r }) => { const n = nuancierDeLAccord(r.roles); return ROLES_COULEUR.every((k) => estHex(n[k])) && n.aplatClair === r.roles.clair && n.aplatSourd === r.roles.profond
      && n.accent === r.roles.accentSurClair && lchDeHex(n.nuit).L < 14 && contraste(n.papier, n.aplatSourd) >= 7 && contraste(n.encre, n.aplatClair) >= 7 && contraste(n.accent, n.papier) >= 3; }));

  /* 3. le rejeu du banc sur trois lots réels */
  for (const [nom, lot] of Object.entries(rejeu)) {
    const sig = signatureDuLot(lot.palettes, lot.clartes);
    const p = proposerAccords(lot.palettes, lot.clartes);
    ok(`accords, rejeu « ${nom} » : la signature du banc (lumière ${lot.lumiere}, dominante ${lot.dominante}, ${lot.palettes.length} photos)`,
      sig.lumiere === lot.lumiere && sig.dominante === lot.dominante && sig.photos === lot.palettes.length);
    ok(`accords, rejeu « ${nom} » : les trois propositions du banc (${lot.attendu.map((a) => a.id).join(", ")}), une par niveau`,
      p.map((a) => a.id).join() === lot.attendu.map((a) => a.id).join() && p.map((a) => a.niveau).join() === lot.attendu.map((a) => a.niveau).join());
    ok(`accords, rejeu « ${nom} » : les mêmes couleurs que le banc, rôle par rôle (calage et réparation compris)`,
      p.length === lot.attendu.length && p.every((a, i) => Object.entries(lot.attendu[i].roles).every(([k, hex]) => a.roles[k as keyof typeof a.roles] === hex) && Math.round(a.rotation) === lot.attendu[i].rot));
    const { accords } = accordsNotes(lot.palettes, lot.clartes);
    ok(`accords, rejeu « ${nom} » : les mêmes variantes écartées (${lot.ecartees.length} faux amis ou heurts)`,
      accords.filter((a) => a.fauxAmi || a.heurt).map((a) => a.id).sort().join() === lot.ecartees.join());
    ok(`accords, rejeu « ${nom} » : avec le goût « sobre », trois sobres, les mêmes que le banc`,
      proposerAccords(lot.palettes, lot.clartes, "sobre").map((a) => a.id).join() === lot.sobres.join() && proposerAccords(lot.palettes, lot.clartes, "sobre").every((a) => a.niveau === "sobre"));
  }

  /* 4. les règles */
  const madere = rejeu.madere, nuit = rejeu.soiree, japon = rejeu.japon;
  const pm = proposerAccords(madere.palettes, madere.clartes);
  const copie = JSON.stringify(madere.palettes);
  ok("accords : purs et déterministes (deux appels identiques, les palettes reçues intactes), rien sans palette lisible",
    JSON.stringify(proposerAccords(madere.palettes, madere.clartes)) === JSON.stringify(pm) && JSON.stringify(madere.palettes) === copie
      && proposerAccords([]).length === 0 && proposerAccords([["pas", "un", "hexa"]]).length === 0);
  ok("accords (E-06, E-07) : aucune proposition n'est un faux ami ni un heurt ; trois familles et trois profonds vraiment différents",
    [madere, japon, nuit].every((l) => { const p = proposerAccords(l.palettes, l.clartes); return p.length === 3 && p.every((a) => !a.fauxAmi && !a.heurt)
      && new Set(p.map((a) => a.famille)).size === 3 && deltaE00(p[0].roles.profond, p[1].roles.profond) > 10 && deltaE00(p[1].roles.profond, p[2].roles.profond) > 10 && deltaE00(p[0].roles.profond, p[2].roles.profond) > 10; }));
  ok("accords (E-06) : sur le Japon, le rouge profond contre les torii est écarté ; sur Madère, le bleu minuit contre la mer aussi, le bleu nuit sourd reste",
    japon.ecartees.includes("V071") && madere.ecartees.includes("V065") && !madere.ecartees.includes("V023"));
  ok("accords (E-03) : le calage tourne la teinte de 12° au plus et ne change ni la clarté ni la saturation de la couleur qui rappelle",
    [...pm, ...proposerAccords(japon.palettes, japon.clartes)].every((a) => Math.abs(a.rotation) <= REGLAGES_ACCORDS.CALAGE_MAX
      && Math.abs(lchDeHex(a.calees.clair).L - lchDeHex(a.clair.hex).L) < 1.5 && Math.abs(lchDeHex(a.calees.profond).L - lchDeHex(a.profond.hex).L) < 1.5));
  ok("accords (E-10) : un lot de nuit ne reçoit que des profonds vraiment sombres (L ≤ 22) ; sans les clartés, la signature se rabat sur la palette",
    signatureDuLot(nuit.palettes, nuit.clartes).lumiere === "sombre" && proposerAccords(nuit.palettes, nuit.clartes).every((a) => lchDeHex(a.roles.profond).L <= REGLAGES_ACCORDS.SOMBRE_PROFOND_L)
      && proposerAccords(nuit.palettes).length === 3 && Math.abs(clarteDeGris(119) - 50) < 1 && clarteDeGris(0) === 0 && clarteDeGris(255) > 99.9);
  ok("accords : une raison de six mots au plus, sans tiret cadratin, et le goût rend trois propositions du même niveau",
    pm.every((a) => a.raison.length > 0 && a.raison.split(" ").length <= 6 && !a.raison.includes("—")) && NIVEAUX_ACCORD.every((n) => proposerAccords(madere.palettes, madere.clartes, n).every((a) => a.niveau === n)));
  const r0 = pm[0].roles, normale = poseDeLAccord(r0, "normale"), inversee = poseDeLAccord(r0, "inversee"), papier = poseDeLAccord(r0, "papier");
  ok("accords (E-08) : la pose inversée échange le fond et le texte de la pose normale ; chaque pose se lit (texte 7:1, titre 3:1)",
    inversee.fond === normale.texte && inversee.texte === normale.fond && papier.fond === r0.papier && papier.texte === r0.encre
      && [normale, inversee, papier].every((p) => contraste(p.texte, p.fond) >= 7 && contraste(p.titre, p.fond) >= 3));
  const bleue = ["#1b5aa8", "#87aed8", "#f5faf8", "#576433", "#282626"], grise = ["#9a9a9a", "#2b2b2b", "#e6e6e6", "#777777", "#444444"];
  ok("accords : la bordure rappelle un détail de la photo (une couleur de l'accord à 25° d'une couleur de la photo) ; sinon le papier sur fond sombre, rien sur fond clair",
    bordurePourPhoto(bleue, r0, "normale") === normale.texte && bordurePourPhoto(grise, r0, "inversee") === r0.papier && bordurePourPhoto(grise, r0, "normale") === null);

  /* 5. les combos de l'éditeur */
  const cat = combosDuCatalogue(madere.palettes, madere.clartes), photos = proposerCombos(madere.palettes, COULEURS_ORIGINE);
  const tousCombos = combosProposes(photos, [], cat);
  ok("accords : au format des combos (ids `cat-V…`, origine catalogue, niveau, six rôles, le clair, le profond et l'accent en tête)",
    cat.length === 3 && cat.map((c) => c.id).join() === pm.map((a) => `cat-${a.id}`).join() && cat.every((c, i) => c.origine === "catalogue" && c.niveau === pm[i].niveau && c.roles.length === 6
      && c.roles.slice(0, 3).join() === "aplatClair,aplatSourd,accent" && c.couleurs.aplatClair === pm[i].roles.clair && c.couleurs.aplatSourd === pm[i].roles.profond));
  ok("accords : proposés EN TÊTE, les combos des photos dessous, inchangés ; sans catalogue, `combosProposes` rend ce qu'il rendait",
    tousCombos.length === cat.length + photos.length && tousCombos.slice(0, 3).every((c) => c.origine === "catalogue") && tousCombos.slice(3).every((c, i) => c === photos[i])
      && JSON.stringify(combosProposes(photos, [])) === JSON.stringify(photos));
  ok("accords : `comboApplique` reconnaît l'accord que le nuancier porte (ses six rôles), et aucun sur le nuancier d'origine",
    comboApplique(tousCombos, cat[1].couleurs)?.id === cat[1].id && comboApplique(tousCombos, COULEURS_ORIGINE) === null);
}
