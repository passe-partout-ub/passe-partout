/**
 * Réglages (version 2) : établissements choisis et proxys personnalisés, dans l'ordre de priorité.
 *
 * {
 *   version: 2,
 *   chosen: true,                       // l'écran « Choisissez votre établissement » a été validé
 *   proxies: [                          // ordre = priorité : un article s'ouvre d'abord avec le premier
 *     { kind: 'establishment', id: 'u-bordeaux' },
 *     { kind: 'custom', id, name, template, hostSuffix, loginUrl },
 *   ],
 *   usedProxies: ['u-bordeaux'],        // pour prévenir à la première utilisation d'un proxy
 *   autoFallback: true,                 // extension : bascule automatique si le site n'est pas couvert
 *   declinedLinks: ['amu'],             // liens « ?etab= » pour lesquels l'utilisateur a choisi de garder ses réglages
 * }
 */
import { proxyLoginUrl, templateHost, matchesSuffix } from './proxy.js';
import { LANGUAGES, t } from './i18n/index.js';

export const SETTINGS_VERSION = 2;

export function newProxyId() {
  return `perso-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function defaultSettings(catalog) {
  return {
    version: SETTINGS_VERSION,
    chosen: false,
    proxies: catalog.defaultId ? [{ kind: 'establishment', id: catalog.defaultId }] : [],
    usedProxies: [],
    autoFallback: true,
    declinedLinks: [],
  };
}

const MAX_DECLINED_LINKS = 20;

function isUsableCustom(p) {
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

function sameTemplate(a, b) {
  const clean = (t) => String(t || '').trim().replace(/^https?:\/\//i, '').toLowerCase();
  return clean(a) === clean(b);
}

/** Réglages de la version 1 (un seul proxy actif + liste) → version 2. */
function migrateV1(raw, catalog) {
  const list = Array.isArray(raw.proxies) ? raw.proxies.filter(isUsableCustom) : [];
  list.sort((a, b) => (b.id === raw.activeProxyId) - (a.id === raw.activeProxyId));
  const proxies = list.map((p) => {
    const match = catalog.list.find((e) => sameTemplate(e.template, p.template));
    if (match) return { kind: 'establishment', id: match.id };
    return { kind: 'custom', id: p.id, name: p.name, template: p.template, hostSuffix: p.hostSuffix, loginUrl: p.loginUrl };
  });
  return { version: SETTINGS_VERSION, chosen: proxies.length > 0, proxies, usedProxies: [], autoFallback: true };
}

/** Relit des réglages stockés (ou absents, ou anciens) et garantit un résultat utilisable. */
export function normalizeSettings(raw, catalog) {
  let input = raw;
  if (input && typeof input === 'object' && input.version !== SETTINGS_VERSION && Array.isArray(input.proxies) && !input.proxies.some((p) => p?.kind)) {
    input = migrateV1(input, catalog);
  }
  const base = defaultSettings(catalog);
  if (!input || typeof input !== 'object') return base;

  const seen = new Set();
  const proxies = [];
  for (const p of Array.isArray(input.proxies) ? input.proxies : []) {
    if (p?.kind === 'establishment' && catalog.byId.has(p.id) && !seen.has(p.id)) {
      seen.add(p.id);
      proxies.push({ kind: 'establishment', id: p.id });
    } else if (p?.kind === 'custom' && isUsableCustom(p)) {
      let id = String(p.id || '') || newProxyId();
      while (seen.has(id) || catalog.byId.has(id)) id = newProxyId();
      seen.add(id);
      proxies.push({
        kind: 'custom',
        id,
        name: p.name.trim(),
        template: p.template.trim(),
        hostSuffix: String(p.hostSuffix || '').trim().toLowerCase(),
        loginUrl: String(p.loginUrl || '').trim(),
      });
    }
  }
  if (!proxies.length) return base;
  return {
    version: SETTINGS_VERSION,
    chosen: input.chosen === true,
    proxies,
    usedProxies: Array.isArray(input.usedProxies) ? input.usedProxies.filter((x) => typeof x === 'string') : [],
    autoFallback: input.autoFallback !== false,
    declinedLinks: Array.isArray(input.declinedLinks) ? input.declinedLinks.filter((x) => typeof x === 'string').slice(-MAX_DECLINED_LINKS) : [],
    // Langue choisie dans les Réglages ; absente tant que l'on suit celle du navigateur.
    ...(LANGUAGES.includes(input.language) ? { language: input.language } : {}),
  };
}

/** Objet « proxy » utilisable par proxy.js, à partir d'une entrée de la liste des établissements. */
export function establishmentProxy(e) {
  if (!e) return null;
  const suffix = e.proxiedHostSuffix ?? null;
  const host = templateHost(e.template);
  const extraHosts = host && !(suffix && matchesSuffix(host, suffix)) ? [host] : [];
  const proxy = {
    kind: 'establishment',
    id: e.id,
    name: e.name,
    shortName: e.shortName ?? null,
    city: e.city ?? null,
    template: e.template,
    hostSuffix: suffix,
    extraHosts,
    system: e.system,
    needsCheck: !!e.needsCheck,
    note: e.note ?? null,
    logo: e.logo ?? null,
  };
  proxy.loginUrl = proxyLoginUrl(proxy);
  return proxy;
}

function customProxy(p) {
  const proxy = { ...p, kind: 'custom', shortName: null, extraHosts: [], system: 'EZproxy' };
  proxy.loginUrl = proxyLoginUrl(proxy);
  return proxy;
}

/** Proxys choisis par l'utilisateur, dans l'ordre de priorité. */
export function chosenProxies(settings, catalog) {
  return settings.proxies
    .map((p) => (p.kind === 'establishment' ? establishmentProxy(catalog.get(p.id)) : customProxy(p)))
    .filter(Boolean);
}

/** Tous les proxys connus (toute la liste + proxys personnalisés) : pour reconnaître et nettoyer les liens. */
export function knownProxies(settings, catalog) {
  const custom = settings.proxies.filter((p) => p.kind === 'custom').map(customProxy);
  return [...catalog.list.map(establishmentProxy), ...custom];
}

/** Établissements connus d'un paramètre « ?etab=a,b », sans doublon, dans l'ordre du lien. */
export function etabIds(param, catalog) {
  return String(param || '')
    .split(',')
    .map((s) => s.trim())
    .filter((id, i, all) => id && catalog.byId.has(id) && all.indexOf(id) === i);
}

/** Lien prêt à l'emploi « ?etab=u-bordeaux » (ou « ?etab=u-bordeaux,cnrs-insb ») : réglages correspondants, ou null. */
export function settingsFromEtabParam(param, catalog, previous) {
  const ids = etabIds(param, catalog);
  if (!ids.length) return null;
  const base = previous ? normalizeSettings(previous, catalog) : defaultSettings(catalog);
  return replaceWithLink(base, ids);
}

/** Un lien se reconnaît à ses établissements, quel que soit leur ordre. */
const linkKey = (ids) => [...ids].sort().join(',');

/**
 * Lien prêt à l'emploi « ?etab=… » face aux réglages enregistrés. Il ne remplace jamais des réglages existants :
 * - { action: 'use', settings } : aucun réglage enregistré (premier lancement, PC qui efface tout) → ceux du lien ;
 * - { action: 'none' } : lien sans établissement connu, établissements déjà tous présents (rien ne change,
 *   ordre compris), ou lien pour lequel l'utilisateur a déjà choisi de garder ses réglages ;
 * - { action: 'ask', ids, missing } : réglages différents → rien n'est écrasé, l'interface propose
 *   « Ajouter », « Remplacer mes réglages » ou « Garder mes réglages ».
 */
export function planEtabParam(param, catalog, stored) {
  const ids = etabIds(param, catalog);
  if (!ids.length) return { action: 'none' };
  const current = stored && typeof stored === 'object' ? normalizeSettings(stored, catalog) : null;
  if (!current?.chosen) return { action: 'use', settings: settingsFromEtabParam(param, catalog, stored ?? null) };
  const have = new Set(current.proxies.filter((p) => p.kind === 'establishment').map((p) => p.id));
  const missing = ids.filter((id) => !have.has(id));
  if (!missing.length || current.declinedLinks.includes(linkKey(ids))) return { action: 'none' };
  return { action: 'ask', ids, missing };
}

/** « Ajouter » : les établissements du lien qui manquent, après ceux de l'utilisateur. */
export function addFromLink(settings, ids) {
  return ids.reduce((s, id) => addEstablishment(s, id), settings);
}

/** « Remplacer mes réglages » : les établissements du lien, puis les proxys personnalisés (un lien ne peut pas les recréer). */
export function replaceWithLink(settings, ids) {
  const custom = settings.proxies.filter((p) => p.kind === 'custom');
  return { ...settings, chosen: true, proxies: [...ids.map((id) => ({ kind: 'establishment', id })), ...custom] };
}

/** « Garder mes réglages » : on s'en souvient, pour ne pas reposer la question à chaque visite de ce lien. */
export function declineLink(settings, ids) {
  const key = linkKey(ids);
  const declined = settings.declinedLinks ?? [];
  if (declined.includes(key)) return settings;
  return { ...settings, declinedLinks: [...declined, key].slice(-MAX_DECLINED_LINKS) };
}

export function withProxies(settings, proxies) {
  return { ...settings, proxies };
}

export function addEstablishment(settings, id) {
  if (settings.proxies.some((p) => p.kind === 'establishment' && p.id === id)) return settings;
  return withProxies(settings, [...settings.proxies, { kind: 'establishment', id }]);
}

export function addCustomProxy(settings, proxy) {
  const custom = { kind: 'custom', id: newProxyId(), name: proxy.name.trim(), template: proxy.template.trim(), hostSuffix: proxy.hostSuffix.trim().toLowerCase(), loginUrl: String(proxy.loginUrl || '').trim() };
  return withProxies(settings, [...settings.proxies, custom]);
}

export function removeProxy(settings, id) {
  if (settings.proxies.length <= 1) return settings;
  return withProxies(
    settings,
    settings.proxies.filter((p) => p.id !== id),
  );
}

/** Déplace un proxy dans l'ordre de priorité (delta = -1 : monter, +1 : descendre). */
export function moveProxy(settings, id, delta) {
  const list = [...settings.proxies];
  const from = list.findIndex((p) => p.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= list.length) return settings;
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  return withProxies(settings, list);
}

/** Place un proxy à une position donnée (glisser-déposer). */
export function placeProxy(settings, id, index) {
  const list = settings.proxies.filter((p) => p.id !== id);
  const item = settings.proxies.find((p) => p.id === id);
  if (!item) return settings;
  list.splice(Math.max(0, Math.min(index, list.length)), 0, item);
  return withProxies(settings, list);
}

/** Note qu'un proxy a servi ; firstUse indique s'il fallait prévenir (nouvelle connexion à faire). */
export function markProxyUsed(settings, id) {
  if (settings.usedProxies.includes(id)) return { settings, firstUse: false };
  return { settings: { ...settings, usedProxies: [...settings.usedProxies, id] }, firstUse: true };
}

/** Erreurs de saisie d'un proxy personnalisé, par champ (objet vide si tout va bien). */
export function validateProxy(p) {
  const errors = {};
  if (!String(p.name || '').trim()) errors.name = t('proxyForm.donnezUnNomACe');
  const template = String(p.template || '').trim();
  const count = (template.match(/\{url\}/g) || []).length + (template.match(/\{qurl\}/g) || []).length;
  if (!/^https?:\/\//i.test(template) || count !== 1) {
    errors.template = t('proxyForm.leModeleDoitCommencerPar');
  } else if (/\{url\}./.test(template)) {
    errors.template = t('proxyForm.doitEtreALaFin');
  } else {
    try {
      new URL(template.replace(/\{q?url\}/g, 'https%3A%2F%2Fexample.org%2F'));
    } catch {
      errors.template = t('proxyForm.ceModeleNeFormePas');
    }
  }
  const suffix = String(p.hostSuffix || '').trim();
  if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(suffix)) {
    errors.hostSuffix = t('proxyForm.indiquezUnNomDHote');
  }
  const login = String(p.loginUrl || '').trim();
  if (login && !/^https?:\/\/\S+$/i.test(login)) errors.loginUrl = t('proxyForm.laPageDeConnexionDoit');
  return errors;
}

/** Suffixe d'hôte proposé à partir du modèle : « https://login.ezproxy.x.fr/login?url={url} » → « ezproxy.x.fr ». */
export function suggestHostSuffix(template) {
  const host = templateHost(template);
  return host ? host.replace(/^login\./, '') : '';
}
