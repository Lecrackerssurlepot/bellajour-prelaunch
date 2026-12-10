/**
 * Le lieu d'une photo PRISE SUR LE MOMENT (10/12, Mathias : « est-ce qu'on peut avoir le lieu ? »). L'appareil photo de l'iPhone,
 * ouvert depuis le choix des fichiers, efface le GPS ; on ne demande pas la position au téléphone (une autorisation de plus, et un
 * texte d'accord à changer). À la place : le lieu de la photo de la MÊME édition prise le MÊME jour au plus près dans le temps.
 * À une soirée, tout le monde est au même endroit, et les photos de la photothèque ont presque toutes leur GPS. Module PUR.
 */

/** Le nom que rend l'appareil photo ouvert depuis la page : `image.jpg` (iPhone), `<chiffres>.jpg` (Android). */
export const NOM_PRISE_DIRECTE = /^(image|\d{10,})\.(jpe?g|heic|heif)$/i;

/** Une photo sans GPS prise sur le moment : sa clé de fichier « fraîche » (`|0`) et le nom de l'appareil photo. */
export function estPriseSurLeMoment(p: { nom_origine: string | null; cle_fichier: string | null }): boolean {
  return Boolean(p.cle_fichier?.endsWith("|0")) && NOM_PRISE_DIRECTE.test(p.nom_origine ?? "");
}

type Datee = { prise_le: string };
type Source = Datee & { gps_lat: number; gps_lon: number };

const instant = (s: string) => Date.parse(`${s.slice(0, 19).replace(" ", "T")}Z`);

/** Pour chaque photo à situer, le GPS de la source du même jour la plus proche dans le temps ; aucune ce jour-là : rien. */
export function lieuxDuMoment<T extends Datee & { id: string }>(aSituer: readonly T[], sources: readonly Source[]): { id: string; gps_lat: number; gps_lon: number }[] {
  const parJour = new Map<string, Source[]>();
  for (const s of sources) {
    const jour = s.prise_le.slice(0, 10);
    const l = parJour.get(jour) ?? [];
    l.push(s);
    parJour.set(jour, l);
  }
  const rendu: { id: string; gps_lat: number; gps_lon: number }[] = [];
  for (const p of aSituer) {
    const t = instant(p.prise_le);
    if (!Number.isFinite(t)) continue;
    let meilleure: Source | null = null;
    let ecart = Infinity;
    for (const s of parJour.get(p.prise_le.slice(0, 10)) ?? []) {
      const e = Math.abs(instant(s.prise_le) - t);
      if (e < ecart) {
        ecart = e;
        meilleure = s;
      }
    }
    if (meilleure) rendu.push({ id: p.id, gps_lat: meilleure.gps_lat, gps_lon: meilleure.gps_lon });
  }
  return rendu;
}
