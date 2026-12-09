/* /edition/[token]/dossier — « Documents » (PRD §4.2, maquette Dossier). Le contenu vit dans `ContenuDocuments`, partagé
   avec « Parler à l'atelier » (ordinateur, 09/12). Cette page reste le chemin du téléphone, des liens et de `?envoyer=<clé>`. */

import { EnTeteEcran } from '../../_composants/Ecran'
import ContenuDocuments from './ContenuDocuments'
import './documents.css'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export default async function PageDocuments({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <section className="ec-ecran">
      <EnTeteEcran titre="Documents" sous="Tout ce qui est signé, facturé ou envoyé" />
      <ContenuDocuments token={token} />
    </section>
  )
}
