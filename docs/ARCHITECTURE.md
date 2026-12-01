# Bellajour : l'architecture

Le plan d'ensemble, à jour au 01/12/2026. À lire en premier, que l'on soit fondateur, graphiste ou
développeur. Chaque partie dit **ce que c'est**, **où ça vit**, et **qui peut y toucher**.
Le détail vit dans les fichiers cités ; ce document ne les recopie pas, il les relie.

Copie lisible dans Notion : page « Architecture » sous SITE INTERNET.

---

## 1. Le produit en une phrase

Le client dépose ses photos et son histoire, l'atelier compose un magazine, le client paie, valide
sa maquette, on imprime (Cloudprinter) et on livre. Deux familles de clients :

| Famille | Pour qui | Entrée | Espace |
|---|---|---|---|
| **Particuliers** (B2C) | une personne, un souvenir | `/composer` | `/numero/<lien>` et, s'il veut, `/compte` |
| **Édition collective** (B2B) | une école, une entreprise, un groupe | `/partenaires` puis l'atelier crée l'édition | `/edition/<lien>` (responsable), `/depot/<lien>` (participants) |
| **Carte cadeau** | celui qui offre | `/offrir` | `/carte/<lien>` |

Le lien (« token », 32 caractères) **est** l'identité : il suffit toujours. Le compte est un confort.

---

## 2. Les trois couches

```
 NAVIGATEUR            pages du site (Next.js)      →  ce que voit le client
     │
 SERVEUR (Vercel)      routes /api                   →  la seule porte vers les données
     │
 SERVICES              Supabase (base) · R2 (photos et PDF) · Stripe (paiement)
                       Brevo (mails) · Cloudprinter (impression) · InvoiceXpress (factures)
                       Geoapify (lieux) · OpenAI (lecture des photos, éditeur) · Google (connexion, agendas)
```

- **Le navigateur ne parle jamais directement à la base.** Tout passe par une route `/api`, qui
  vérifie le lien ou la connexion admin.
- **Une seule base Supabase pour la préversion et la production.** Un test, même en local, écrit
  dans la vraie base, et la production peut en renvoyer les mails : tester uniquement avec
  l'adresse de Mathias.
- Hébergement : Vercel (région Dublin). `main` = bellajour.fr ; chaque branche a sa préversion.

---

## 3. Les pages

### Site public
| Adresse | Rôle |
|---|---|
| `/` | L'accueil (le livre qui s'ouvre, la frise « une année », l'essai photos) |
| `/magazine` | La page produit : prix, finitions, FAQ |
| `/offrir` | Acheter une carte cadeau |
| `/partenaires` | Les groupes : brochure et prise de rendez-vous |
| `/cgv`, `/confidentialite`, `/mentions-legales`, `/livraison`, `/remboursement` | Le légal, aussi en `/en/…` et `/pt/…` |

### Le parcours du particulier
`/composer` (6 écrans de questions, puis le dépôt des photos) → `/numero/<lien>` (aperçu, commande,
paiement, maquette, « Tout est bon, imprimez », suivi, PDF souvenir) → `/compte` (facultatif :
connexion Google ou mot de passe, ses numéros).

### L'Édition collective
`/edition/<lien>` et ses pages (photos, style, dossier, atelier, BAT, livraison), `/depot/<lien>`,
`/l/<clé>` (adresse courte), `/edition/retrouver`. Fermée tant que `COLLECTIF_OUVERT` n'est pas posé.

### L'atelier (connexion admin, comptes Mathias et Louis)
| Adresse | Rôle |
|---|---|
| `/admin/atelier` | La table de travail : chaque dossier, trié par urgence |
| `/admin/atelier/<lien>` | La fiche d'un dossier : frise, gestes (publier l'aperçu, la maquette, envoyer à l'impression…), carnet |
| `/admin/atelier/mise-en-page` | **L'éditeur interne** (partie 7) |
| `/admin/atelier/site/visuels` | Changer les visuels du site sans code (partie 6) |
| `/admin/atelier/cockpit`, `metriques`, `factures`, `sante` | Pilotage, factures, mails en échec |
| `/admin/collectif` | Les éditions collectives, les styles, la messagerie, les agendas |
| `/brand` | La charte graphique en images (couleurs, typo, composants, magazine 3D) |

---

## 4. Le parcours d'un numéro (particulier)

Neuf états. Un geste fait passer de l'un à l'autre, et un mail part à chaque étape.
Source : `src/lib/atelier/transitions.ts` (les gestes) et `src/lib/atelier/mails.ts` (les mails).

| État | Comment on y arrive | Mail au client |
|---|---|---|
| Photos reçues | il termine `/composer` | M0, M1 (relances M2, M2b ; M10 avant fermeture à 90 j) |
| Photos insuffisantes | l'atelier le signale | M9 |
| Aperçu prêt | l'atelier publie couverture, pages, prix | M3 (relance M3b à J+3) |
| Payée | Stripe confirme le paiement | M4 |
| Maquette prête | l'atelier publie le lien Canva | M5 (M5c après corrections ; validée d'office à J+7) |
| Validée | le client clique « Tout est bon, imprimez » | — |
| En production | l'atelier envoie à l'impression (**vraie commande Cloudprinter**) | M6 |
| Expédiée | Cloudprinter prévient | M7 |
| Livrée | Cloudprinter prévient | M7b (PDF souvenir), M8 à J+3 |

**Prouvé de bout en bout le 01/12/2026** (paiement test Stripe, crédit fondateur, jusqu'à « Validée »).

**La carte cadeau** : `/offrir` → paiement Stripe → la carte et son code (`PRENOM-NOEL-1234`) →
mails GC1/GC2 selon la remise (à imprimer, par mail, programmée) → le code se déduit au paiement
d'un numéro ; le reste va au compte. Source : `src/lib/atelier/carteServeur.ts`.

**L'édition collective** : préparation → composition (à la date de clôture) → BAT → BAT validé →
impression → expédiée → livrée. Source : `src/lib/collectif/etats.ts`.

---

## 5. Les données

**Supabase (la base).** Les tables principales :
- `numeros` (un dossier), `photos`, `evenements` (le journal de tout ce qui arrive), `mails_envoyes`
  (empêche un mail de partir deux fois), `notes` (le carnet de l'atelier) ;
- `cartes_cadeau`, `cartes_mails`, `credits_mouvements` (le solde des comptes) ;
- `invoice_jobs` (les factures à émettre), `weekly_metrics` (le cockpit) ;
- `mises_en_page`, `mep_gabarits`, `mep_lecons` (l'éditeur interne) ;
- `visuels_rotations` (les visuels datés du site) ;
- `collectif_*` (une vingtaine de tables pour l'Édition collective, séparées des particuliers).

Migrations : `supabase/migrations/`. **Seul Mathias les applique**, jamais un agent.
Le détail des tables : `supabase/CLAUDE.md`.

**R2 (les fichiers).** Un seul coffre : `numeros/<id>/photos|apercu|impression|souvenir/…` et
`collectif/<id>/…`. Les photos ne transitent jamais par le serveur : le navigateur les envoie
directement au coffre avec une adresse signée.

---

## 6. La marque (pour Louis)

Tout ce qui est graphique part d'**un seul fichier** et se décline partout.

| Quoi | Où |
|---|---|
| Les valeurs (couleurs, typo, espacements, rayons, animations) | `brand/tokens.json` |
| Les règles écrites, fiches A à O | `brand/charte/` (commencer par `README.md`) |
| La charte en images | `/brand` sur le site (connexion admin) |
| Le logo (vectoriel) et le pack noir et blanc à donner | `brand/assets/logo/bellajour.svg`, `brand/assets/logo/pack/` |
| Le magazine 3D (mockups, rendus sous tous les angles) | `brand/assets/3d/magazine/` |
| Les visuels déjà produits | `brand/assets/visuels/` |
| La liste des visuels à fournir, emplacement par emplacement | `brand/VISUELS-A-FOURNIR.md` |
| Mails, brochures, réseaux sociaux | `brand/charte/N-declinaisons.md` |

**Changer une valeur** : on la change dans `tokens.json`, puis `node brand/scripts/build-tokens.mjs`
régénère le CSS du site, les valeurs des mails et la page `/brand`. Jamais une couleur en dur
(`brand/scripts/controle-charte.mjs` la refuse).

**Ajouter une police** : la fiche D explique la marche à suivre (un jeton, une ligne dans
`src/app/polices.ts`) ; vérifier d'abord la licence web (règle : servir une police est une
redistribution).

**Changer un visuel du site, sans code** : `/admin/atelier/site/visuels`, on dépose l'image sur
l'emplacement voulu, avec une date de début et de fin si besoin (Noël, été…). La liste des
emplacements : `src/content/media.ts`.

---

## 7. L'éditeur interne (mise en page)

`/admin/atelier/mise-en-page` : l'outil de l'atelier pour composer un magazine.

- **Ouvrir** les photos d'un dossier client, ou importer des photos libres.
- **Trier** en trois tours (écarter, choisir, finale), avec repères : floue, doublon, rafale,
  nombre de visages (jamais reconnus).
- **Mettre en page** : environ 2 000 gabarits de page, des doubles pages, 11 gabarits de
  couverture, cadres libres, grilles. Le recadrage est le même à l'écran, dans le PDF et dans
  l'export Affinity.
- **Style** : 18 accords de polices, nuancier tiré des photos.
- **Exporter** : IDML pour Affinity, PDF au format Canva, couverture à part.
- Sauvegarde automatique ; 200 gestes d'historique.

Code : `src/lib/mise-en-page/` ; registre du moteur : `docs/moteur/INDEX.md` ; limites connues :
`docs/moteur/HISTORIQUE.md`. Mode d'emploi pas à pas : `docs/EDITEUR-MODE-EMPLOI.md`.

---

## 8. Ce qui se déclenche tout seul

- **Chaque matin (7 h UTC)** : la relève (`/api/atelier/mails/relever`) envoie les relances et
  rappels dus (M2, M3b, M8, M10, cartes cadeau), valide d'office les maquettes à J+7, purge la
  corbeille des éditions.
- **Chaque lundi** : le cockpit agrège la semaine.
- **À chaque paiement** : Stripe appelle `/api/webhook`.
- **À chaque étape d'impression** : Cloudprinter appelle `/api/cloudprinter/webhook`.

---

## 9. Comment on travaille sur le code

- Jamais sur `main` : une branche, une PR, puis fusion ; Vercel publie `main` sur bellajour.fr.
- Avant de dire « fait » : `npx tsc --noEmit && npm run lint && npm run build`, puis
  `npm run verif:atelier` ; pour tout ce qui se voit, `npm run garde:ecran`.
- Un contrôle automatique (GitHub Actions, `.github/workflows/verif.yml`) repasse types, lint et
  harnais à chaque PR.
- Les gestes qui touchent de vraies personnes (mail réel, migration, commande Cloudprinter,
  facture, texte légal) attendent l'accord explicite de Mathias.

---

## 10. Où trouver le reste

| Je cherche… | Je lis |
|---|---|
| Ce qu'il reste à faire | `docs/backlog/INDEX.md` |
| L'état daté de la production | `docs/reference/ETAT-PRODUCTION.md` |
| Les décisions prises et pourquoi | `docs/DECISIONS.md` |
| Les garanties du parcours client | `docs/reference/PARCOURS-INVARIANTS.md` |
| La vision et l'ordre des chantiers | `docs/produit/VISION.md`, `ROADMAP.md` |
| Les règles d'un dossier de code | le `CLAUDE.md` de ce dossier |
| Comment la doc est rangée pour Claude | `docs/ARCHITECTURE-CONTEXTE.md` |
| Le code retiré | `archive/` (chaque dossier a son README) |
