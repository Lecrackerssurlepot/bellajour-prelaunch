/**
 * Envoie les aperçus des mails de la charte V2 À LA SEULE ADRESSE DE MATHIAS (02/12, sur sa demande).
 *
 *   node --env-file=.env.local scripts/mails-test-charte.mjs            # liste, n'envoie rien
 *   node --env-file=.env.local scripts/mails-test-charte.mjs --envoyer  # envoie
 *   ... --envoyer M0 M3                                                  # seulement ces codes
 *
 * Valeurs fictives (Camille, « Notre été à Séville »), images lues sur www.bellajour.fr.
 * N'utilise AUCUN gabarit Brevo : le HTML part tel quel, l'objet est préfixé « [Test V2] ».
 * Le destinataire est écrit en dur : ce script ne peut écrire à personne d'autre.
 * L'interrupteur ATELIER_MAILS_COUPES ne s'applique pas ici : l'envoi est voulu.
 */

import * as Atelier from "./mails-atelier.mjs";
import * as Noel from "./mails-noel.mjs";

const DESTINATAIRE = "mdurand085@gmail.com";
const EXPEDITEUR = { name: "Bellajour", email: "contact@bellajour.com" };

/* Le rendu « à la Brevo » des {% if %} et {{ params.X }} (copie de mails-apercus-charte.mjs, qui
   écrit des fichiers dès qu'on l'importe). */
function rendreBrevo(html, valeurs) {
  const morceaux = html.split(/(\{%\s*(?:if|elif)\s+params\.[A-Z_]+\s*%\}|\{%\s*else\s*%\}|\{%\s*endif\s*%\})/);
  let i = 0;
  function bloc() {
    let sortie = "";
    while (i < morceaux.length) {
      const m = morceaux[i];
      const si = m.match(/^\{%\s*if\s+params\.([A-Z_]+)\s*%\}$/);
      if (si) {
        i++;
        sortie += condition(si[1]);
        continue;
      }
      if (/^\{%\s*(elif|else|endif)/.test(m)) return sortie;
      sortie += m;
      i++;
    }
    return sortie;
  }
  function condition(cle) {
    let choisi = null;
    let vrai = Boolean(valeurs[cle]);
    for (;;) {
      const contenu = bloc();
      if (vrai && choisi === null) choisi = contenu;
      const fin = morceaux[i++] ?? "{% endif %}";
      if (/endif/.test(fin)) return choisi ?? "";
      const elif = fin.match(/elif\s+params\.([A-Z_]+)/);
      vrai = elif ? Boolean(valeurs[elif[1]]) : true;
    }
  }
  return bloc().replace(/\{\{\s*params\.([A-Z_]+)\s*\}\}/g, (_, k) => String(valeurs[k] ?? ""));
}

const mails = [];
for (const m of Atelier.MAILS) {
  mails.push({ code: m.code, nom: m.nom, sujet: rendreBrevo(m.sujet ?? m.nom, Atelier.EXEMPLE), html: rendreBrevo(Atelier.maquette(m), Atelier.EXEMPLE) });
}
for (const m of Noel.MAILS) {
  mails.push({ code: m.code, nom: m.nom, sujet: rendreBrevo(m.sujet ?? m.nom, Noel.EXEMPLE), html: rendreBrevo(Noel.maquette(m), Noel.EXEMPLE) });
}

const args = process.argv.slice(2);
const envoyer = args.includes("--envoyer");
const codes = args.filter((a) => !a.startsWith("--"));
const choisis = codes.length ? mails.filter((m) => codes.includes(m.code)) : mails;

for (const m of choisis) {
  if (/\{\{|\{%/.test(m.html + m.sujet)) throw new Error(`${m.code} : une variable n'est pas rendue`);
  if (/file:\/\//.test(m.html)) throw new Error(`${m.code} : une image locale`);
}

if (!envoyer) {
  for (const m of choisis) console.log(`${m.code.padEnd(5)} ${m.sujet}`);
  console.log(`${choisis.length} mails, rien envoyé (ajouter --envoyer).`);
  process.exit(0);
}

const cle = process.env.BREVO_API_KEY;
if (!cle) throw new Error("BREVO_API_KEY absente (lancer avec --env-file=.env.local)");

let ok = 0;
for (const m of choisis) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-key": cle },
    body: JSON.stringify({
      sender: EXPEDITEUR,
      to: [{ email: DESTINATAIRE }],
      subject: `[Test V2] ${m.code} · ${m.sujet}`,
      htmlContent: m.html,
      tags: ["test-charte-v2"],
    }),
  });
  if (res.ok) ok++;
  console.log(`${m.code.padEnd(5)} ${res.ok ? "envoyé" : `ÉCHEC ${res.status} ${await res.text()}`}`);
  await new Promise((r) => setTimeout(r, 400));
}
console.log(`${ok}/${choisis.length} envoyés à ${DESTINATAIRE}.`);
