---
id: T-220
titre: Les freins du dépôt des participants refusaient un événement de 300 à 500 personnes derrière une même adresse
etat: en cours
domaine: collectif
gravite: serieux
autonomie: libre
ouvert: 2026-12-04
---
## Ce qui a été demandé
Un gros contrat d'entreprise arrive : plusieurs centaines de personnes scanneront un QR code pendant un
événement, souvent derrière la même adresse IP (le Wi-Fi du lieu). Vérifier puis corriger la tenue du
dépôt pour 300 à 500 personnes (session du 04/12/2026).

## Ce que j'ai vérifié
1. VRAI. `src/lib/collectif/freins.ts` (avant) : `presenter` 300 par minute et par (adresse, lien). La page
   fait deux présentations par personne (`Depot.tsx` : l'adresse seule après 700 ms de silence, puis
   prénom et nom), plus une ou deux si l'adresse est corrigée. 500 personnes dans la minute du scan =
   1 000 à 2 000 présentations : 700 à 1 700 refus « Trop d'essais ».
2. VRAI, et pire que dit. `album` 600 par minute : 500 téléphones qui relisent l'album toutes les 45 s
   (`SONDAGE_ALBUM_MS`) font 667 lectures par minute EN CONTINU, sans compter les deux lectures de
   l'ouverture (1 000 dans la minute du scan) ni la relecture de fin d'envoi. Le 429 d'un sondage est
   muet, celui de l'ouverture affiche une erreur.
3. ÉTABLI. Le frein est une `Map` par instance (`compte/garde.ts`) : plusieurs instances Vercel comptent
   chacune de leur côté, donc le seuil réel est au moins celui écrit, jamais moins. En production le site
   passe par Cloudflare en proxy (`curl -I https://www.bellajour.fr` le 04/12 : `server: cloudflare`,
   `cf-ray`) : l'adresse du client est `cf-connecting-ip` (celle du lieu), et le frein large (1 200 par
   minute) compte l'adresse d'un serveur de Cloudflare, que les téléphones d'un même lieu peuvent tous
   partager. Il aurait donc coupé lui aussi (1 000 lectures d'album + 1 000 présentations, par route).
4. MESURÉ le 04/12 à petite échelle (accord de Mathias ; `--durees --vraiment`, 20 personnes EN MÊME TEMPS,
   serveur local à Lisbonne contre la vraie base, édition de test e502365b créée puis supprimée, personnes
   restantes : 0). Médiane / 95 % en millisecondes : présentation de l'adresse 456 / 551 ; création
   (prénom et nom) 878 / 1 459 ; album 1 383 / 1 722 ; « Mes photos » 1 333 / 1 514 ; presign d'une photo
   404 / 674 ; sondage de l'album 213 / 305 ; `qui` 355 / 440. Aucun 429, aucune erreur. Tout est très loin
   d'une limite de durée : aucun `maxDuration` n'a été ajouté. ⚠️ Ces durées comptent l'aller-retour
   Lisbonne → base ; sur Vercel (Dublin) elles devraient être plus courtes, ce n'est pas mesuré. L'album
   est la route la plus lourde (1,4 s à 20 personnes) : c'est elle à surveiller à 500.
5. T-168 : voir sa fiche (ligne du 04/12). Côté participant, plus rien ne relit toutes les photos.

## Ce qui a été fait (branche `fix/depot-500-personnes-meme-adresse`)
- `freins.ts` : les seuils par minute se calculent (`PERSONNES_PAR_ADRESSE` 500 × `GESTES_PAR_PERSONNE` × 1,2) :
  presenter 2 400, album 3 600, supprimer 1 200, large 7 200. La clé ne change pas (adresse du client + lien).
- Pour ne pas rouvrir l'annuaire des adresses : `presenter` porte un second seuil par HEURE (6 000 par
  adresse et par lien, 12 000 par adresse de connexion). Avant, un script tenait 300 par minute sans fin
  (18 000 par heure ; 72 000 en forgeant son adresse) ; maintenant 6 000 et 12 000.
  `creerFrein(max, fenetreMs)` (`compte/garde.ts`) : la fenêtre se règle, une minute par défaut.
- Harnais (`verif-collectif.ts`) : les seuils recalculés, 500 personnes sans refus sur les trois routes,
  l'heure rejouée en avançant l'horloge, la fenêtre réglable, la route relue.
- Banc `scripts/banc-depot-evenement.ts` : MESURÉ le 04/12 sur le build servi en local contre une fausse
  base : 500 personnes, 6 000 demandes en 4,4 s, zéro 429 ; puis le refus tombe aux rangs 2 401, 3 601 et
  1 201 ; un autre lien, une autre adresse et « qui » passent pendant ce temps.

## Ce qui reste
- Les durées à 500 personnes (mesurées à 20 seulement, point 4) : monter `--personnes` par paliers, avec Mathias.
- La charge réelle sur Vercel et Supabase à 500 téléphones (instances, connexions à la base, R2) : non
  prouvée, aucun banc local ne la donne.
- Le harnais collectif a 29 contrôles en échec sur `main` (CSS de la charte V2, sans rapport), et il
  n'est pas dans le contrôle GitHub Actions : à reprendre à part.
