/**
 * Charger les octets d'une image du coffre pour la LIRE (mesure locale, planches de la lecture IA).
 *
 * 14/12/2026 (Madrid des doudous : 33 photos mesurées sur 100, bloqué) : la bibliothèque affiche les vignettes par des balises
 * <img> sans « crossOrigin ». Le navigateur garde alors en cache une réponse SANS en-tête d'autorisation entre origines ; le
 * `fetch` de la mesure, sur la même adresse, reçoit cette réponse du cache et la refuse en quelques millisecondes (« Failed to
 * fetch »). Seules les photos demandées par la mesure AVANT leur affichage passaient. Prouvé dans le navigateur le 14/12 : sur
 * cinq vignettes, le chargement par défaut échoue cinq fois, le même chargement hors cache réussit cinq fois.
 *
 * Donc : l'essai normal d'abord (le cache sert quand il est bon), puis UNE reprise hors cache. Rien d'autre ne change : mêmes
 * adresses, même image, mêmes mesures.
 */
export async function chargerOctets(url: string, signal?: AbortSignal): Promise<Blob | null> {
  const essai = async (cache?: RequestCache): Promise<Blob | null> => {
    try {
      const r = await fetch(url, { ...(signal ? { signal } : {}), ...(cache ? { cache } : {}) });
      return r.ok ? await r.blob() : null;
    } catch { return null; }
  };
  const b = await essai();
  if (b || signal?.aborted) return b;
  return essai("no-store");
}
