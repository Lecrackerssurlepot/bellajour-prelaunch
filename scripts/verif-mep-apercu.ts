/**
 * L'APERÇU CLIENT DE L'ÉDITEUR (01/12/2026), lancé par `verif-atelier.ts`. Sans base, sans réseau.
 *   1. les plafonds miroirs (couvertures, doubles) égalent `MAX_PLANCHES` et `MAX_DOUBLES` d'`apercu.ts` ;
 *   2. le nombre de pages : la grille de la route (24 à 60, de 2 en 2), refus clair sinon ;
 *   3. les doubles pré-cochées (niveau le plus haut, 5 au plus, ordre du magazine) ; la couverture du client en premier, trois au plus ;
 *   4. ⚠️ LE GARDE-FOU : le seul corps que le lot sait fabriquer est la VÉRIFICATION (`verifier: true`) ; aucun fichier de l'éditeur
 *      n'appelle la route de transition sauf `envoyerApercu.ts`, par `corpsVerification` ; aucun `verifier: false` ; le vrai envoi
 *      (`publier_apercu` sans vérification, `corriger_apercu` réel) n'existe nulle part dans ces fichiers.
 */

import { readdirSync, readFileSync } from "node:fs";
import { MAX_DOUBLES, MAX_PLANCHES } from "@/lib/atelier/apercu";
import { PAGES_AUTORISEES } from "@/lib/atelier/grille";
import { GABARITS_COUVERTURE, GABARIT_DU_MODELE, couvertureNeuve } from "@/lib/mise-en-page/couverture";
import { nouveauMagazine } from "@/lib/mise-en-page/magazine";
import {
  MAX_COUVERTURES_APERCU, MAX_DOUBLES_APERCU, ROUTE_TRANSITION, adresseBrouillon, corpsVerification, couverturesDeLApercu, doublesPreCochees, estUneVerification,
  verdictPages, type DoubleAMontrer,
} from "../src/app/admin/atelier/mise-en-page/[id]/apercuPur";

type Ok = (nom: string, reussi: boolean) => void;

const RACINE = "src/app/admin/atelier/mise-en-page";
function fichiers(d: string): string[] {
  return readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fichiers(`${d}/${e.name}`) : /\.(ts|tsx)$/.test(e.name) ? [`${d}/${e.name}`] : []));
}
const sansCommentaires = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

export async function verifierMepApercu(ok: Ok, titre: (t: string) => void): Promise<void> {
  titre("Aperçu client de l'éditeur (01/12)");

  ok("aperçu : les plafonds miroirs égalent ceux d'apercu.ts", MAX_COUVERTURES_APERCU === MAX_PLANCHES && MAX_DOUBLES_APERCU === MAX_DOUBLES);
  ok("aperçu : la grille des pages est celle de la route (24 à 60, de 2 en 2)",
    [24, 26, 40, 60].every((n) => verdictPages(n).ok) && [22, 23, 25, 37, 62, 0, NaN].every((n) => !verdictPages(n).ok) && PAGES_AUTORISEES.length === 19);
  const refus = verdictPages(37);
  ok("aperçu : un nombre hors grille est refusé en clair", !refus.ok && /37 pages/.test(refus.message) && /hors grille/.test(refus.message));

  const d = (cle: string, niveau: 1 | 2 | 3): DoubleAMontrer => ({ cle, plancheId: cle, index: 1, libelle: cle, niveau });
  const sept = [d("a", 1), d("b", 3), d("c", 2), d("d", 3), d("e", 1), d("f", 2), d("g", 3)];
  const pre = doublesPreCochees(sept);
  ok("aperçu : cinq doubles pré-cochées, les plus graphiques, dans l'ordre du magazine", pre.join("") === "bcdfg");
  ok("aperçu : moins de cinq doubles, toutes cochées", doublesPreCochees(sept.slice(0, 3)).length === 3);

  const modele = Object.keys(GABARIT_DU_MODELE)[0];
  const gClient = GABARIT_DU_MODELE[modele];
  const autres = GABARITS_COUVERTURE.map((g) => g.id).filter((id) => id !== gClient);
  const base = nouveauMagazine("pl-test", "Essai", "2026-12-01T00:00:00.000Z");
  const m = { ...base, couverture: couvertureNeuve(autres[0]), couverturesProposees: [couvertureNeuve(gClient), couvertureNeuve(autres[1]), couvertureNeuve(autres[2])] };
  const liste = couverturesDeLApercu(m, modele, (c) => c.templateId);
  ok("aperçu : trois couvertures au plus, celle du client en premier", liste.length === 3 && liste[0].couverture.templateId === gClient && liste[0].duClient);
  const sansClient = couverturesDeLApercu(m, null, (c) => c.templateId);
  ok("aperçu : sans choix du client, l'active d'abord", sansClient[0].active && sansClient.length === 3);
  ok("aperçu : sans couverture posée, aucune", couverturesDeLApercu(base, null, () => "x").length === 0);

  /* ── le garde-fou ── */
  const c = corpsVerification("a".repeat(32), "publier_apercu", 36, ["p1", "p2", "p3", "p4"], ["d1", "d2", "d3", "d4", "d5", "d6"]);
  ok("aperçu : le corps fabriqué est une vérification, bornée", c.verifier === true && estUneVerification(c) && c.saisie.apercu_plats.length === 3 && c.saisie.apercu_doubles.length === 5);
  ok("aperçu : corriger_apercu n'est fabriqué qu'en vérification", corpsVerification("a".repeat(32), "corriger_apercu", 36, [], []).verifier === true);
  ok("aperçu : un corps sans `verifier: true` n'est pas une vérification",
    !estUneVerification({ ...c, verifier: false }) && !estUneVerification({ ...c, verifier: undefined }) && !estUneVerification({ ...c, verifier: "true" })
      && !estUneVerification({ token: "t", action: "publier_apercu", saisie: {} }) && !estUneVerification(null));
  ok("aperçu : aucune autre action ne passe", !estUneVerification({ ...c, action: "envoyer_impression" }) && !estUneVerification({ ...c, action: "publier_maquette" }));
  ok("aperçu : la page du brouillon", adresseBrouillon("t".repeat(32)) === `/numero/${"t".repeat(32)}?brouillon=1`);

  const lus = fichiers(RACINE).filter((f) => !/\.css$/.test(f)).map((f) => ({ f, s: sansCommentaires(readFileSync(f, "utf8")) }));
  const aLaRoute = lus.filter(({ s }) => /atelier\/transition(?!s)|ROUTE_TRANSITION/.test(s)).map((x) => x.f.replace(`${RACINE}/`, ""));
  ok(`aperçu : seuls apercuPur.ts et envoyerApercu.ts nomment la route de transition (${aLaRoute.join(", ")})`,
    aLaRoute.length === 2 && aLaRoute.every((f) => /\[id\]\/(apercuPur|envoyerApercu)\.ts$/.test(f)));
  const envoi = lus.find((x) => /envoyerApercu\.ts$/.test(x.f))?.s ?? "";
  const fetchsRoute = envoi.match(/fetch\(\s*ROUTE_TRANSITION/g) ?? [];
  ok("aperçu : envoyerApercu.ts n'appelle la route que depuis `verifierAvantEnvoi`, qui refuse tout corps non vérifié",
    fetchsRoute.length === 1 && /async function verifierAvantEnvoi[\s\S]*?estUneVerification\(corps\)[\s\S]*?fetch\(\s*ROUTE_TRANSITION/.test(envoi) && /corpsVerification\(/.test(envoi));
  const litterauxAction = lus.filter(({ s }) => /["'`](publier_apercu|corriger_apercu)["'`]/.test(s)).map((x) => x.f.replace(`${RACINE}/`, ""));
  ok(`aperçu : les deux actions n'existent que dans apercuPur.ts et envoyerApercu.ts (${litterauxAction.join(", ")})`,
    litterauxAction.every((f) => /\[id\]\/(apercuPur|envoyerApercu)\.ts$/.test(f)));
  ok("aperçu : aucun `verifier: false` ni `verifier` variable dans l'éditeur",
    lus.every(({ s }) => !/verifier\s*:\s*(false|!|[a-z_]+\s*[,}])/.test(s.replace(/verifier: true;?/g, ""))) && !/verifier\s*:\s*false/.test(envoi));
  ok("aperçu : la route est bien celle de la transition", ROUTE_TRANSITION === "/api/admin/atelier/transition");
}
