/**
 * Réglages : liste de proxys modifiable et proxy actif.
 */
import { DEFAULT_PROXY } from './proxy.js';

export function defaultSettings() {
  return { version: 1, activeProxyId: DEFAULT_PROXY.id, proxies: [{ ...DEFAULT_PROXY }] };
}

export function newProxyId() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function isUsableProxy(p) {
  return (
    p &&
    typeof p === 'object' &&
    typeof p.name === 'string' &&
    p.name.trim() &&
    typeof p.template === 'string' &&
    /^https?:\/\//i.test(p.template.trim()) &&
    /\{q?url\}/.test(p.template)
  );
}

/** Relit des réglages stockés (ou absents) et garantit au moins un proxy valide. */
export function normalizeSettings(raw) {
  const ids = new Set();
  const proxies = (Array.isArray(raw?.proxies) ? raw.proxies : []).filter(isUsableProxy).map((p) => {
    let id = String(p.id || '') || newProxyId();
    while (ids.has(id)) id = newProxyId();
    ids.add(id);
    return {
      id,
      name: p.name.trim(),
      template: p.template.trim(),
      hostSuffix: String(p.hostSuffix || '').trim().toLowerCase(),
      loginUrl: String(p.loginUrl || '').trim(),
    };
  });
  if (!proxies.length) return defaultSettings();
  const activeProxyId = proxies.some((p) => p.id === raw?.activeProxyId) ? raw.activeProxyId : proxies[0].id;
  return { version: 1, activeProxyId, proxies };
}

export function activeProxy(settings) {
  return settings.proxies.find((p) => p.id === settings.activeProxyId) ?? settings.proxies[0];
}

/** Erreurs de saisie d'un proxy, par champ (objet vide si tout va bien). */
export function validateProxy(p) {
  const errors = {};
  if (!String(p.name || '').trim()) errors.name = 'Donnez un nom à ce proxy.';
  const template = String(p.template || '').trim();
  if (!/^https?:\/\//i.test(template) || !/\{q?url\}/.test(template)) {
    errors.template = 'Le modèle doit commencer par http:// ou https:// et contenir {url} ou {qurl}.';
  } else {
    try {
      new URL(template.replace(/\{q?url\}/g, 'https%3A%2F%2Fexample.org%2F'));
    } catch {
      errors.template = 'Ce modèle ne forme pas une adresse valide.';
    }
  }
  const suffix = String(p.hostSuffix || '').trim();
  if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(suffix)) {
    errors.hostSuffix = "Indiquez un nom d'hôte, par exemple docelec.u-bordeaux.fr.";
  }
  const login = String(p.loginUrl || '').trim();
  if (login && !/^https?:\/\/\S+$/i.test(login)) errors.loginUrl = 'La page de connexion doit commencer par http:// ou https://.';
  return errors;
}

/** Suffixe d'hôte proposé à partir du modèle : « https://login.ezproxy.x.fr/login?url={url} » → « ezproxy.x.fr ». */
export function suggestHostSuffix(template) {
  try {
    const u = new URL(String(template).replace(/\{q?url\}/g, ''));
    return u.hostname.replace(/^login\./, '');
  } catch {
    return '';
  }
}

/** Page de connexion du proxy : celle des réglages, sinon « …/login » déduit du modèle. */
export function loginUrlFor(proxy) {
  if (!proxy) return null;
  if (proxy.loginUrl) return proxy.loginUrl;
  const m = String(proxy.template || '').match(/^(https?:\/\/[^?#{}]*\/login)(?:[?#]|$)/i);
  return m ? m[1] : null;
}
