/**
 * LA BIBLIOTHÈQUE DE POLICES (09/12, `src/lib/polices/`), lancé par `verif-atelier.ts` (se lance aussi seul).
 * Sans base, sans réseau. Contrôle : la licence décide de l'usage (client ou essai), la relecture d'une licence et des niveaux
 * d'un combo, les codes TC-xx, le format lu dans les octets (jamais le nom), la réponse CSS de Google Fonts, et que la mesure
 * d'un fichier déposé donne EXACTEMENT les chasses du catalogue du code (chassesPolices.ts) : l'éditeur pourra les lire sans
 * conversion. Enfin, que l'écran n'emporte pas fontkit (le module d'analyse reste au serveur) et que la migration a sa forme.
 */

import { readFileSync } from "node:fs";
import { CHASSES_POLICES } from "@/lib/mise-en-page/chassesPolices";
import { analyserPolice } from "@/lib/polices/analyse";
import {
  adresseCssGoogle,
  ceQuiManque,
  codeSuivant,
  facettesDuCss,
  familleSansGraisse,
  formatDesOctets,
  lireLicence,
  lireNiveaux,
  nomGoogleValide,
  signesManquants,
  usageDeLaPolice,
  usageDuCombo,
} from "@/lib/polices/regles";

type Ok = (nom: string, cond: boolean) => void;

export async function verifierPolices(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("— la bibliothèque de polices (09/12, atelier de style, temps 2) —");

  /* la licence */
  ok("licence : OFL + nom + preuve = pour le client", usageDeLaPolice({ type: "ofl", nom: "SIL OFL 1.1", preuve: "https://x" }) === "client");
  ok("licence : achetée sans preuve = essai", usageDeLaPolice({ type: "achetee", nom: "Licence desktop", preuve: null }) === "essai");
  ok("licence : « autre » = essai même complète", usageDeLaPolice({ type: "autre", nom: "x", preuve: "y" }) === "essai");
  ok("licence : rien de saisi = essai, et l'écran dit les trois manques", usageDeLaPolice({ type: null, nom: null, preuve: null }) === "essai" && ceQuiManque({ type: null, nom: null, preuve: null }).length === 3);
  ok("licence : un type inconnu est refusé", lireLicence({ type: "piratee" }) === null);
  ok("licence : des blancs = rien", JSON.stringify(lireLicence({ type: "ofl", nom: "  ", preuve: "" })) === JSON.stringify({ type: "ofl", nom: null, preuve: null }));

  /* les combos */
  const u = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const niv = { titre: { police_id: u(1), corps: 16 }, texte: { police_id: u(2), corps: 10 }, legende: { police_id: u(2), corps: 7, capitales: true } };
  const n = lireNiveaux(niv);
  ok("combo : trois niveaux relus, interligne 1,2 et approche 0 par défaut", n !== null && n.titre.interligne === 1.2 && n.legende.capitales && n.texte.approche === 0);
  ok("combo : un rôle manquant = refus", lireNiveaux({ titre: niv.titre, texte: niv.texte }) === null);
  ok("combo : un corps hors bornes = refus", lireNiveaux({ ...niv, titre: { police_id: u(1), corps: 300 } }) === null);
  ok("combo : une police qui n'est pas un uuid = refus", lireNiveaux({ ...niv, texte: { police_id: "inter", corps: 10 } }) === null);
  ok("combo : codes TC-01 puis le plus grand + 1, jamais réutilisé", codeSuivant([]) === "TC-01" && codeSuivant(["TC-01", "TC-07", "TC-03"]) === "TC-08");
  ok("combo : client seulement si ses trois polices le sont", n !== null && usageDuCombo(n, new Map([[u(1), "client"], [u(2), "essai"]])) === "essai" && usageDuCombo(n, new Map([[u(1), "client"], [u(2), "client"]])) === "client");

  /* le format, lu dans les octets */
  const ttf = new Uint8Array(readFileSync("public/polices/eb-garamond-400.ttf"));
  ok("format : un TTF du catalogue est reconnu", formatDesOctets(ttf) === "ttf");
  ok("format : OTTO = OTF, wOFF = refus", formatDesOctets(new TextEncoder().encode("OTTO00000000")) === "otf" && formatDesOctets(new TextEncoder().encode("wOFF00000000")) === null);

  /* l'analyse : les chasses du code, à l'identique */
  let memes = 0;
  const cles = ["eb-garamond-400", "archivo-900", "anton-400", "inter-tight-800"];
  for (const c of cles) {
    const a = analyserPolice(new Uint8Array(readFileSync(`public/polices/${c}.ttf`)));
    if (a.ok && JSON.stringify(a.mesures.chasses) === JSON.stringify(CHASSES_POLICES[c])) memes++;
  }
  ok(`analyse : les chasses mesurées au dépôt = celles du catalogue (${memes} sur ${cles.length})`, memes === cles.length);
  const g = analyserPolice(ttf);
  ok("analyse : famille, graisse et signes du français lus", g.ok && g.mesures.famille === "EB Garamond" && g.mesures.graisse === 400 && !g.mesures.italique && signesManquants(g.mesures).length === 0);
  ok("famille : le mot de la graisse retiré seulement s'il correspond", familleSansGraisse("Inter Tight ExtraBold", 800) === "Inter Tight" && familleSansGraisse("Inter Tight ExtraBold", 400) === "Inter Tight ExtraBold" && familleSansGraisse("EB Garamond", 400) === "EB Garamond");
  const semi = analyserPolice(new Uint8Array(readFileSync("public/polices/inter-tight-800.ttf")));
  ok("analyse : la famille typographique, jamais « Inter Tight ExtraBold » (nom 16 avant le nom 1)", semi.ok && semi.mesures.famille === "Inter Tight" && semi.mesures.graisse === 800);
  ok("analyse : un fichier qui n'est pas une police est refusé", !analyserPolice(new Uint8Array(64)).ok);

  /* Google Fonts */
  ok("google : nom valide, rien d'autre", nomGoogleValide("Fraunces") && nomGoogleValide("EB Garamond") && !nomGoogleValide("x;y") && !nomGoogleValide("../a"));
  ok("google : l'adresse demande les graisses voulues, droit puis italique", adresseCssGoogle("EB Garamond", [700, 400], true).endsWith("EB+Garamond:ital,wght@0,400;0,700;1,400;1,700"));
  const css = `@font-face { font-family: 'X'; font-style: italic; font-weight: 400; src: url(https://fonts.gstatic.com/s/x/a.ttf) format('truetype'); }
@font-face { font-family: 'X'; font-style: normal; font-weight: 700; src: url(https://fonts.gstatic.com/s/x/b.ttf) format('truetype'); }
@font-face { font-family: 'X'; font-style: normal; font-weight: 700; src: url(https://fonts.gstatic.com/s/x/b2.ttf) format('truetype'); }
@font-face { font-family: 'X'; font-style: normal; font-weight: 400; src: url(https://ailleurs.example/c.ttf) format('truetype'); }`;
  const f = facettesDuCss(css);
  ok("google : facettes lues, doublon écarté, hôte étranger refusé, rangées droit puis italique", f.length === 2 && f[0].graisse === 700 && !f[0].italique && f[1].italique);

  /* l'écran n'emporte pas fontkit */
  const ecran = readFileSync("src/app/admin/atelier/polices/Polices.tsx", "utf8");
  ok("écran : aucun import du module d'analyse (fontkit reste au serveur)", !/polices\/analyse/.test(ecran) && !/from "@\/lib\/polices\/serveur"/.test(ecran.replace(/import type[^;]+;/g, "")));

  /* la migration */
  const sql = readFileSync("supabase/migrations/20261209_polices_combos.sql", "utf8");
  ok("migration : deux tables, RLS sans politique, fermées à anon et authenticated", /create table if not exists public\.polices/.test(sql) && /create table if not exists public\.combos/.test(sql) && (sql.match(/enable row level security/g) ?? []).length === 2 && !/create policy/i.test(sql) && (sql.match(/revoke all/g) ?? []).length === 2);
}

if (process.argv[1]?.endsWith("verif-polices.ts")) {
  let ko = 0;
  void verifierPolices((n, c) => { if (!c) ko++; console.log(`  ${c ? "ok" : "KO"}  ${n}`); }, (t) => console.log(`\n${t}`)).then(() => { console.log(ko ? `\n${ko} ECHEC(S)` : "\nTOUT PASSE"); process.exit(ko ? 1 : 0); });
}
