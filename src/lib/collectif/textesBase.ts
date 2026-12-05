/* Les phrases communes à l'écran du client et à la fiche de l'atelier quand la base n'a pas encore reçu une
   migration. Aucune dépendance : importable côté navigateur comme côté serveur.

   ⚠️ `edition/[token]/photos/Corbeille.tsx` en garde sa propre ligne littérale
   `export const BASE_PAS_A_JOUR = "Mise à jour en attente";` : le harnais (verif-collectif.ts) la relit dans ce
   fichier. Les deux textes doivent rester égaux ; tout le reste importe d'ici. */

/** La phrase sobre quand la base n'a pas encore la migration (jamais le nom du fichier SQL). */
export const BASE_PAS_A_JOUR = "Mise à jour en attente";
