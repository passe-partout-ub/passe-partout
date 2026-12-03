/**
 * Mesure d'audience anonyme de la VERSION WEB uniquement (jamais dans l'extension), avec GoatCounter.
 *
 * - Pas de cookie, pas d'identifiant, pas de script tiers (count.js n'est pas chargé) :
 *   la page appelle directement https://<code>.goatcounter.com/count.
 * - Chemins fixes uniquement : « / » (une visite de la page), et deux événements :
 *   « etab/<id> » (l'établissement principal, une fois par visite ; « etab/perso » pour un proxy personnalisé)
 *   et « article-ouvert » (à chaque ouverture).
 *   Jamais de paramètre d'URL (?url=, ?etab=…), de lien d'article, de DOI, de PMID ni de texte collé.
 * - Rien n'est envoyé :
 *   - si le code du site est vide ;
 *   - si l'utilisateur a désactivé « Mesure d'audience » dans les Réglages (droit d'opposition) ;
 *   - si le navigateur demande de ne pas être suivi (Do Not Track, Global Privacy Control) ;
 *   - en mode fantôme (setGhost(true)), quand ce mode existera.
 * - Si un bloqueur de publicité empêche l'appel, l'outil fonctionne exactement pareil :
 *   l'appel n'est jamais attendu et ses erreurs sont ignorées.
 */

// Code du site GoatCounter : https://passe-partout-ub.goatcounter.com. Vide = désactivé.
// Si vous le changez, mettez aussi à jour la CSP de src/web/index.html (connect-src) : un test le vérifie.
export const GOATCOUNTER_CODE = 'passe-partout-ub';

/** Choix « Mesure d'audience » des Réglages, gardé dans ce navigateur : « off » = désactivée. */
export const OPT_OUT_KEY = 'passe-partout.audience';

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

function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // stockage interdit (certains navigateurs en navigation privée)
  }
}

export function createStats({ code = GOATCOUNTER_CODE, fetchFn, nav, win, storage } = {}) {
  const send = fetchFn ?? ((...args) => globalThis.fetch(...args));
  const store = storage === undefined ? browserStorage() : storage;
  const browserAllows = trackingAllowed(nav ?? globalThis.navigator ?? {}, win ?? globalThis.window ?? {});
  let ghost = false;
  let offNow = false; // si le choix ne peut pas être enregistré, il vaut au moins jusqu'à la fermeture de la page
  let etabSent = false;

  function optedOut() {
    if (offNow) return true;
    try {
      return store?.getItem(OPT_OUT_KEY) === 'off';
    } catch {
      return false;
    }
  }

  /** Relu à chaque appel : un changement dans les Réglages (ou dans un autre onglet) s'applique aussitôt. */
  const active = () => !!code && browserAllows && !ghost && !optedOut();

  function count(path, isEvent) {
    if (!active()) return false;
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
    /** Vrai si un appel partirait maintenant. */
    get enabled() {
      return active();
    },
    /** Le navigateur demande de ne pas être suivi (rien n'est compté, quel que soit le réglage). */
    browserRefuses: !browserAllows,
    page: () => count('/', false),
    event: (name) => count(name, true),
    /** Établissement principal : une seule fois par visite (chargement de la page). */
    establishment(id) {
      if (etabSent || !id) return false;
      const sent = count(`etab/${id}`, true);
      if (sent) etabSent = true;
      return sent;
    },
    optedOut,
    /** Interrupteur des Réglages : false = plus aucun appel depuis ce navigateur. */
    setEnabled(on) {
      offNow = !on;
      try {
        if (on) store?.removeItem(OPT_OUT_KEY);
        else store?.setItem(OPT_OUT_KEY, 'off');
        return true;
      } catch {
        return false;
      }
    },
    /** Mode fantôme (à venir) : tant qu'il est actif, aucun appel. */
    setGhost(on) {
      ghost = !!on;
    },
  };
}
