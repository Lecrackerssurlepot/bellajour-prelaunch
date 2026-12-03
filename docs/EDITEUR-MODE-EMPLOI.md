# L'éditeur interne : mode d'emploi

Pour Louis, et pour quiconque compose un magazine à l'atelier. À jour au 01/12/2026.
Adresse : **bellajour.fr/admin/atelier/mise-en-page** (connexion admin).
Le fonctionnement interne est décrit dans `docs/ARCHITECTURE.md` (partie 7) et `src/lib/mise-en-page/CLAUDE.md`.

---

## 1. Ouvrir un projet

- **Un dossier client** : la liste montre chaque dossier avec ses photos. Un clic l'ouvre.
- **Une création libre** : on importe ses propres photos, sans client.
- Tout s'enregistre seul. `⌘ Z` annule (200 gestes).
- Le bouton « Raccourcis » affiche la liste des touches à tout moment.

## 2. Trier les photos

Trois tours : écarter, choisir, finale. On voit une photo à la fois, ou la grille (`Espace`).

| Touche | Geste |
|---|---|
| `X` | Écarter |
| `P` | Garder |
| `F` | Coup de cœur |
| `R` | Réserve |
| `0` | Retirer la marque |
| `1` `2` `3` | Destinée à la couverture, à une double page, à une pleine page |
| `U` | Prochaine photo à trier |
| `C` | Comparer la sélection |
| `Z` | Loupe 100 % |
| `← →` | Photo suivante ou précédente |
| `+ −` | Taille de la grille |
| `⇧` ou `⌘` + clic | Sélectionner plusieurs photos |

Les repères sur les vignettes : floue, doublon, rafale, nombre de visages (jamais reconnus),
« Cœur du client », « À ne pas publier », « Basse déf. ».

## 3. Mettre en page

- `D` : voir les doubles pages. `N` : nouvelle double page.
- **Poser une photo** : la glisser sur un cadre, ou la sélectionner puis `Entrée`.
  Avec `⌥` tenu, elle se pose **librement** là où on lâche.
- **Changer de gabarit** : le panneau « Gabarits compatibles » propose ceux qui vont avec le
  nombre et l'orientation des photos de la double. Un clic remplace la mise en page.
- **Grille** : `O` affiche la grille de construction ; « Aimant » colle les cadres à la grille.

### Sur un cadre photo (cliquer dessus)

| Bouton | Ce qu'il fait |
|---|---|
| **Échanger** | puis clic sur un autre cadre : les deux photos changent de place |
| **Recadrer** (ou `Entrée`, ou double-clic sur un cadre pas encore sélectionné) | on glisse l'image dans le cadre ; la molette zoome ; `Échap` valide |
| **Ajuster** | le cadre prend le format de la photo |
| **Position** | devant `⌥⌘]`, avancer `⌘]`, reculer `⌘[`, derrière `⌥⌘[` |
| Déplacer le cadre | glisser sa poignée, ou `⌥` + glisser |
| Retirer | glisser la photo hors de la page |
| Miroir | `M` : la double page en symétrie |

Le chiffre en **dpi** sur le cadre dit la finesse à l'impression, à ce zoom :
en rouge, trop faible ; en orange, imprimable mais moins fine.

### Les textes
Clic sur un texte pour l'écrire. `Entrée` ou `Échap` pour sortir. La couleur se choisit dans le
nuancier ou à la pipette.

## 4. La couverture

Onglet « Couverture » : quatrième, dos, première. On choisit un gabarit parmi les 11, on pose la
photo, on écrit le titre. Le dos se calcule d'après le nombre de pages ; on peut forcer sa
largeur à la main. Une alerte prévient si le titre recouvre le sujet de la photo.

## 5. Le style

Panneau « Style » : la paire de polices (18 accords) et le nuancier tiré des photos du magazine.
« Garder cette page comme gabarit » enregistre une page réussie pour tous les projets.

## 6. Exporter

Bouton « Exporter » :
- **Affinity (IDML)** : le fichier `magazine.idml`, un dossier `Links/` avec les originaux des
  seules photos posées, et la liste des photos utilisées ou non. Dans Chrome, on choisit un
  dossier et tout y est écrit ; ailleurs, un zip se télécharge (le décompresser à l'endroit choisi).
- **PDF** au format des magazines Canva (216 × 303 mm la page, 426 × 303 mm la double).
- La couverture à part.

Une photo devenue illisible ne bloque pas l'export : elle est listée, son cadre reste vide.

---

## Ce qui ne marche pas encore (à savoir avant de s'en plaindre)

- **Polices dans Affinity** : elles doivent être installées sur le Mac, sinon Affinity les remplace.
- **La pipette** ne marche que dans Chrome et Edge.
- **Les gabarits générés** n'ont pas de zone de texte ; ceux dessinés à la main, si.
- **Les cadres de couverture** sont fixes : on change de gabarit, on ne les redessine pas.
- **« Garder cette page comme gabarit »** n'a jamais été essayé en vrai : à tester une fois.
- **Double-clic au centre d'un cadre déjà sélectionné** : il attrape la poignée de déplacement et
  n'ouvre pas le recadrage. Utiliser le bouton « Recadrer » (constaté le 01/12).

Vérifié le 01/12 sur un dossier de test : poser, échanger, recadrer, enregistrement automatique,
tout est relu après rechargement.

Un défaut constaté se signale à Mathias avec : le dossier, la double page, ce qu'on a fait,
ce qu'on attendait. Il devient un ticket.
