/**
 * Mesure d'audience anonyme de la VERSION WEB uniquement (jamais dans l'extension), avec GoatCounter.
 *
 * - Pas de cookie, pas d'identifiant, pas de script tiers : la page appelle directement le compteur.
 * - Chemins fixes uniquement : « / » (une visite de la page), et deux événements :
 *   « article-ouvert » (à chaque ouverture) et « etab/<id> » (au choix d'un établissement de la liste).
 *   Jamais de paramètre d'URL (?url=, ?etab=…), de lien d'article, de DOI, de PMID ni de texte collé.
 * - Rien n'est compté si le code du site est vide, ou si le navigateur demande de ne pas être suivi
 *   (Do Not Track, Global Privacy Control).
 * - Si un bloqueur de publicité empêche l'appel, l'outil fonctionne exactement pareil :
 *   l'appel n'est jamais attendu et ses erreurs sont ignorées.
 */

// Code du site GoatCounter : « passe-partout-ub » pour https://passe-partout-ub.goatcounter.com. Vide = désactivé.
export const GOATCOUNTER_CODE = '';

// Seuls chemins autorisés. Tout le reste est refusé, quoi qu'on demande.
const SAFE_PATH = /^(?:\/|article-ouvert|etab\/[a-z0-9][a-z0-9-]*)$/;

/** Adresse d'appel du compteur, ou null si le code ou le chemin ne sont pas autorisés. */
export function countUrl(code, path, isEvent) {
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(String(code)) || !SAFE_PATH.test(String(path))) return null;
  const params = new URLSearchParams({ p: path });
  if (isEvent) params.set('e', 'true');
  params.set('rnd', Math.random().toString(36).slice(2, 8)); // évite une réponse en cache, ne désigne personne
  return `https://${code}.goatcounter.com/count?${params}`;
}

/** Faux si le navigateur demande de ne pas être suivi. */
export function trackingAllowed(nav = {}, win = {}) {
  return !(nav.doNotTrack === '1' || win.doNotTrack === '1' || nav.globalPrivacyControl === true);
}

export function createStats({ code = GOATCOUNTER_CODE, fetchFn, nav, win } = {}) {
  const send = fetchFn ?? ((...args) => globalThis.fetch(...args));
  const enabled = !!code && trackingAllowed(nav ?? globalThis.navigator ?? {}, win ?? globalThis.window ?? {});
  function count(path, isEvent) {
    if (!enabled) return false;
    try {
      const url = countUrl(code, path, isEvent);
      if (!url) return false;
      Promise.resolve(send(url, { method: 'GET', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true, cache: 'no-store' })).catch(() => {});
      return true;
    } catch {
      return false; // bloqueur, hors ligne… : sans importance
    }
  }
  return {
    enabled,
    page: () => count('/', false),
    event: (name) => count(name, true),
  };
}
