# « Photos par personne » vide n'est plus un oubli (10/12/2026)

Mathias, 10/12 : l'atelier choisit soit un nombre, soit « Sans limite » ; un nombre fixé n'offre plus « Sans limite » au client.
« Sans limite » à l'atelier est le champ laissé vide (`plafond_participant_atelier` à `null`), et le formulaire oblige désormais à
choisir l'un ou l'autre. La ligne « À compléter » qui signalait ce champ vide comme facultatif-à-remplir n'a donc plus lieu d'être :
elle est ici (`aCompleter-par-personne.ts.txt`, retirée de `src/lib/collectif/aCompleter.ts`).
