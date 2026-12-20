---
description: Le cycle du moteur de composition, un temps à la fois (point, réfléchir, planifier, construire, essayer, consigner, parking).
argument-hint: "<point | reflechir | planifier | construire | essayer | consigner | parking> [étape ou texte]"
disable-model-invocation: true
---

Demande : **$ARGUMENTS** (le premier mot est le temps du cycle, le reste est l'étape ou le texte).

Avant tout : lis `docs/moteur/METHODE.md` (D38, D41), puis dans Notion la page « Developpement de l'algorithme » et ses bases
« Journal du moteur » et « Questions et manques du moteur ». Mathias n'est pas développeur : réponds en français, court, avec un
visuel pour ce qui se voit. Aucun chiffre sans sa source. Une conversation = un temps du cycle pour une étape.

Les sujets : ce qui entre (cadrage compris), lecture, tri, récit, assortiment, annonce des textes, mise en page, habillage,
revérification, ce qui sort. Si le temps ou l'étape manque ou n'est pas reconnu, demande-le en une ligne et ne fais rien d'autre.

## point
Ne change rien. Rends en cinq lignes : le sujet en cours et son temps du cycle ; ce qui attend une réponse de Mathias ; ce que tu
peux faire sans lui ; les conditions de fin non remplies de l'étape en cours ; ce que tu conseilles de faire aujourd'hui.

## reflechir <étape>
Le temps le plus complet. **Aucun code, rien d'écrit dans Notion avant la fin.**
1. Lis la fiche de l'étape si elle existe, son code, et les lignes de « Questions et manques » qui la touchent.
2. Ouvre par ce que le code fait aujourd'hui, chaque fait avec son fichier.
3. Déroule les neuf points de `METHODE.md` §3, un par un, avec tes questions au fur et à mesure. Contredis Mathias quand il se trompe.
4. Pose le « et si » de l'édition collective (des photos de beaucoup de personnes) à chaque décision.
5. Quand Mathias dit « on met au propre » : écris la page Notion de l'étape en mots simples, sous la page du moteur, et range chaque
   point resté ouvert dans « Questions et manques du moteur ». Mets à jour le haut de la page (aujourd'hui, où en est chaque sujet).

## planifier <étape>
En mode Plan. Aucun code avant le oui de Mathias. Le plan est celui de TOUTE la réflexion (la page Notion de l'étape et ses
questions tranchées). Il dit : chaque décision de l'étape et ce qui change ; l'ordre et les fichiers ; ce qui ne change pas ; les
tests sur l'échelle de `METHODE.md` §4, barreau par barreau ; les trois à cinq choses que Mathias regardera à l'essai ; ce qui peut
casser ; ce qu'on ne fait pas cette fois. Avant de le montrer, relis la réflexion point par point et liste ce que le plan ne couvre
pas, puis ce à quoi personne n'a pensé.

## construire <étape>
Le plan validé, rien d'autre. Une branche, jamais `main`, aucune fusion.
1. Mesure AVANT, sur chaque barreau disponible de l'échelle.
2. Code. Les seuils de l'étape vont dans un seul fichier nommé, chacun avec sa source.
3. `npx tsc --noEmit && npm run lint && npm run build`, puis `npx tsx --tsconfig tsconfig.json scripts/verif-atelier.ts`.
4. Le filet : `BJ_CORPUS=<dossier du corpus> npm run golden`. Jamais `-- --accepter` sans le oui de Mathias. Si le corpus manque sur
   ce poste, dis-le : le filet n'a pas tourné.
5. Mesure APRÈS, mêmes barreaux.
6. Le second regard : un agent séparé refait la mesure à partir des données et du code, sans recevoir ta conclusion.
7. Rends : avant et après avec les sources, l'avis du second regard, ce qui n'est pas prouvé, les barreaux non montés et pourquoi,
   puis l'adresse où Mathias essaie et les trois à cinq choses à regarder.

## essayer <étape>
Mathias colle ce qu'il a vu. Classe chaque retour : bug, règle qui manque, question de goût, hors de cette étape. Corrige ce qui
appartient à l'étape et remesure (retour au temps « construire »). Range le reste dans « Questions et manques du moteur ». Note son
verdict dans la ligne du journal. Redonne l'adresse.

## consigner <étape>
Seulement après un verdict « validé » de Mathias, dit dans la conversation. Fusionne s'il l'a dit. Puis : la ligne du journal
(quoi, pourquoi, avant, après, lien, verdict, second regard) ; la fiche de l'étape dans le dépôt, sur `docs/moteur/MODELE-ETAPE.md` ;
la page Notion de l'étape ; le graphe et les conditions de fin en haut de la page ; la décision passée à « tranchée » dans
`docs/DECISIONS.md`. Termine par les conditions de fin encore non remplies.

## parking <texte>
Ajoute une ligne dans « Questions et manques du moteur » avec le texte de Mathias. Dis quelles étapes elle touche et si elle bloque
quelque chose. Ne traite rien.

## Ce qui ne se négocie pas
Les interdits du `CLAUDE.md` racine. Le dépôt est public : aucune photo, aucun nom, aucun lien de client dans git, ni dans Notion
sans l'accord de Mathias. Ne rien effacer dans sa page Notion : on ajoute à côté.
