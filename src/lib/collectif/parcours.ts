/**
 * Le parcours du responsable (09/12, demande de Mathias) : où il en est, d'un coup d'œil, avant
 * d'envoyer ou de relancer. Une suite de jalons datés, lus dans `collectif_evenements` : le
 * PREMIER de chaque sorte (le dernier pour le mail, renvoyé parfois). Module PUR.
 *
 * Ce qu'on ne sait pas, on ne l'invente pas : une simple visite n'écrit rien en base. « Entré
 * dans son espace » est donc la première fois que son appareil a été reconnu, c'est-à-dire sa
 * première action (déposer, répondre, régler), pas sa première lecture. Il n'y a pas de compte
 * du responsable : son lien suffit.
 */

export type EvenementParcours = { type: string; payload: Record<string, unknown> | null; created_at: string };
export type Jalon = { cle: string; libelle: string; quand: string | null; detail?: string };

/** Les sortes d'événements que le parcours lit (la requête ne charge qu'elles). */
export const TYPES_PARCOURS = [
  "edition_creee",
  "mail_envoye",
  "mail_echec",
  "appareil_reconnu",
  "invitation_modifiee",
  "gouts_donnes",
  "proposition_style_validee",
  "bat_valide",
] as const;

const estMailEspace = (e: EvenementParcours) => String(e.payload?.code ?? "").startsWith("ESPACE");

export function parcoursResponsable(evenements: EvenementParcours[], creeLe: string): Jalon[] {
  const tries = [...evenements].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const premier = (f: (e: EvenementParcours) => boolean) => tries.find(f)?.created_at ?? null;
  const mails = tries.filter((e) => (e.type === "mail_envoye" || e.type === "mail_echec") && estMailEspace(e));
  const dernierMail = mails.at(-1) ?? null;
  const envois = mails.filter((e) => e.type === "mail_envoye").length;
  return [
    { cle: "creee", libelle: "Édition créée", quand: premier((e) => e.type === "edition_creee") ?? creeLe },
    {
      cle: "mail",
      libelle: dernierMail?.type === "mail_echec" ? "Mail « Votre espace est prêt » NON parti" : "Mail « Votre espace est prêt » envoyé",
      quand: dernierMail?.created_at ?? null,
      detail: envois > 1 ? `${envois} envois` : undefined,
    },
    { cle: "entre", libelle: "Entré dans son espace (première action)", quand: premier((e) => e.type === "appareil_reconnu" && e.payload?.motif === "premier_appareil") },
    { cle: "invitation", libelle: "Message d'invitation retouché", quand: premier((e) => e.type === "invitation_modifiee") },
    { cle: "gouts", libelle: "Goûts donnés", quand: premier((e) => e.type === "gouts_donnes") },
    { cle: "style", libelle: "Style validé", quand: premier((e) => e.type === "proposition_style_validee") },
    { cle: "bat", libelle: "Bon à tirer validé", quand: premier((e) => e.type === "bat_valide") },
  ];
}
