/**
 * ÉTAPE 1, LA LECTURE : le pays du voyage, quand les photos n'ont pas de GPS (21/12/2026, demande de Mathias : « avant que l'IA se lance,
 * elle doit avoir les informations de localisation »). Module PUR.
 *
 * On ne garde que des NOMS DE PAYS trouvés dans ce que le client a écrit (titre, histoire). Le texte lui-même ne part jamais avec la photo :
 * il porte des prénoms. Aucun pays trouvé = rien n'est dit, jamais deviné.
 */

const plat = (s: string): string => ` ${s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}]+/gu, " ").trim()} `;

/** Des pays qui sont aussi des prénoms : les lire dans un texte de client ferait mentir la Lecture. */
const PRENOMS = new Set([" dominique ", " maurice "]);
/** Ce qu'on écrit plus souvent que le nom officiel. */
const USAGES: readonly (readonly [string, string])[] = [["Angleterre", "Royaume-Uni"], ["Écosse", "Royaume-Uni"], ["USA", "États-Unis"], ["Hollande", "Pays-Bas"]];
/** Des codes qui ne sont pas des pays. */
const HORS = new Set(["EU", "EZ", "UN", "QO", "XA", "XB", "ZZ"]);

let noms: readonly (readonly [string, string])[] | null = null;
function lesPays(): readonly (readonly [string, string])[] {
  if (noms) return noms;
  const dit = new Intl.DisplayNames(["fr"], { type: "region", fallback: "none" });
  const l: [string, string][] = USAGES.map(([u, p]) => [plat(u), p]);
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b), nom = HORS.has(code) ? undefined : dit.of(code);
    if (nom && !PRENOMS.has(plat(nom))) l.push([plat(nom), nom]);
  }
  /* le plus long d'abord : « Guinée équatoriale » avant « Guinée » */
  return (noms = l.sort((x, y) => y[0].length - x[0].length));
}

/** Les pays nommés, cinq au plus ; null si aucun. */
export function paysDuVoyage(...textes: readonly (string | null | undefined)[]): string | null {
  let t = textes.map((x) => plat(x ?? "")).join("|");
  const vus = new Set<string>();
  for (const [cle, nom] of lesPays()) if (t.includes(cle)) { vus.add(nom); t = t.split(cle).join(" | "); }
  return vus.size && vus.size <= 5 ? [...vus].sort((a, b) => a.localeCompare(b, "fr")).join(", ") : null;
}
