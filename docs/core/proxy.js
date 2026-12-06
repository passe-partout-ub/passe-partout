/**
 * Proxys (EZproxy et OpenAthens) : ajouter le proxy devant une URL, reconnaître un lien déjà proxifié,
 * retrouver le lien d'origine (« lien propre »).
 *
 * Un proxy est un objet { id, name, template, hostSuffix, extraHosts?, system?, loginUrl? } :
 * - template : modèle d'URL avec {url} (URL brute, forme EZproxy « login?url= », toujours en dernier)
 *   ou {qurl} (URL encodée : « login?qurl= », redirecteur OpenAthens) ;
 * - hostSuffix : suffixe des noms d'hôte proxifiés (« docelec.u-bordeaux.fr ») ;
 * - extraHosts : autres hôtes du proxy, par exemple un serveur de connexion hors du suffixe.
 */
import { safeDecode } from './text.js';
import { stripTracking, toUrl, unwrapRedirects } from './urls.js';

const LOGIN_PATH = /\/login\/?$/i;
const OPENATHENS_HOST = 'go.openathens.net';

export function matchesSuffix(hostname, suffix) {
  const h = hostname.toLowerCase();
  const s = String(suffix || '').toLowerCase().replace(/^\.+/, '');
  return !!s && (h === s || h.endsWith(`.${s}`));
}

function hasLoginParam(u) {
  return /(?:^|&)q?url=/i.test(u.search.slice(1));
}

function withoutScheme(text) {
  return text.replace(/^https?:\/\//i, '');
}

function templateParts(template) {
  const m = String(template || '').match(/^(.*?)\{(q?url)\}(.*)$/i);
  if (!m || !m[1]) return null;
  return { prefix: withoutScheme(m[1]), kind: m[2].toLowerCase() };
}

/** Hôte du modèle d'URL (« docelec.u-bordeaux.fr »), ou null. */
export function templateHost(template) {
  try {
    return new URL(String(template).replace(/\{q?url\}/g, 'x')).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isOpenAthensRedirect(u) {
  return u.hostname.toLowerCase() === OPENATHENS_HOST && /^\/redirector\//i.test(u.pathname) && u.searchParams.has('url');
}

/**
 * Vrai si l'URL appartient à ce proxy (hôte, hôte supplémentaire ou préfixe du modèle).
 * Le redirecteur OpenAthens est commun à tous ses clients : sur cet hôte, seul le préfixe du modèle
 * (« …/redirector/<domaine de l'établissement>?url= ») prouve l'appartenance.
 */
export function belongsToProxy(u, p) {
  const host = u.hostname.toLowerCase();
  if (p.hostSuffix && matchesSuffix(host, p.hostSuffix)) return true;
  if (host !== OPENATHENS_HOST && (p.extraHosts ?? []).some((h) => host === String(h).toLowerCase())) return true;
  const parts = templateParts(p.template);
  return !!parts && withoutScheme(u.href).toLowerCase().startsWith(parts.prefix.toLowerCase());
}

/** Proxy de la liste donnée auquel appartient l'URL, ou null. */
export function ownerOf(u, proxies = []) {
  return proxies.find((p) => belongsToProxy(u, p)) ?? null;
}

/**
 * Vrai si l'URL a la forme d'un lien proxifié : par un proxy connu, ou par une forme générique
 * (login?url=, redirecteur OpenAthens) sur n'importe quel hôte. Cela ne dit pas à qui est ce proxy :
 * seul ownerOf(url, proxys choisis) permet d'ouvrir un tel lien tel quel.
 */
export function isProxiedUrl(u, proxies = []) {
  if (LOGIN_PATH.test(u.pathname) && hasLoginParam(u)) return true;
  if (isOpenAthensRedirect(u)) return true;
  return proxies.some((p) => belongsToProxy(u, p));
}

/**
 * Fait passer l'URL par ce proxy, sans jamais de double proxy :
 * - un lien qui passe déjà par CE proxy est rendu tel quel ;
 * - un lien qui passe par un autre proxy (de la liste, ou une forme « login?url= » sur un hôte inconnu)
 *   est d'abord ramené à son lien d'origine. S'il est introuvable, le lien entier est confié à ce proxy,
 *   qui refuse les sites qu'il ne connaît pas.
 * Dans tous les cas, l'adresse rendue commence chez ce proxy : jamais chez un hôte tiers.
 */
export function proxify(url, proxy, proxies = [proxy]) {
  const u = toUrl(url);
  if (!u) return String(url);
  if (belongsToProxy(u, proxy)) return u.href;
  let target = u;
  if (isProxiedUrl(u, proxies)) {
    const original = unproxify(u, proxies);
    if (original && !isProxiedUrl(original, proxies)) target = original;
  }
  return proxy.template.split('{qurl}').join(encodeURIComponent(target.href)).split('{url}').join(target.href);
}

/** « www-sciencedirect-com » → « www.sciencedirect.com » ; « -- » correspond à un « - » d'origine. */
export function decodeHyphenHost(label) {
  return label.replace(/--/g, '\u0000').replace(/-/g, '.').replace(/\u0000/g, '-');
}

function base64ToText(value) {
  let b = value.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  while (b.length % 4) b += '=';
  const binary = atob(b);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Paramètre qurl : URL encodée, ou forme masquée d'EZproxy « ezp.2<base64> ». */
export function decodeQurl(value) {
  const m = value.match(/^ezp\.\d(.+)$/i);
  if (!m) return value;
  try {
    return base64ToText(m[1]);
  } catch {
    return value;
  }
}

function fromLoginParams(u) {
  const qurl = u.searchParams.get('qurl');
  if (qurl) return toUrl(decodeQurl(qurl));
  const m = u.href.match(/[?&]url=(.*)$/i);
  if (!m) return null;
  return toUrl(/^https?%3a/i.test(m[1]) ? safeDecode(m[1]) : m[1]);
}

function fromTemplatePrefix(u, proxies) {
  const bare = withoutScheme(u.href);
  for (const p of proxies) {
    const parts = templateParts(p.template);
    if (!parts || !bare.toLowerCase().startsWith(parts.prefix.toLowerCase())) continue;
    let rest = bare.slice(parts.prefix.length);
    if (parts.kind === 'qurl') rest = decodeQurl(safeDecode(rest.split('&')[0]));
    else if (/^https?%3a/i.test(rest)) rest = safeDecode(rest);
    return toUrl(rest);
  }
  return null;
}

function fromProxiedHostname(u, proxies) {
  const host = u.hostname.toLowerCase(); // le port éventuel (« :2048 ») n'en fait pas partie
  for (const p of proxies) {
    const suffix = String(p.hostSuffix || '').toLowerCase().replace(/^\.+/, '');
    if (!suffix || !host.endsWith(`.${suffix}`)) continue;
    const label = host.slice(0, -(suffix.length + 1));
    if (!label || label === 'login') return null;
    // Ancienne forme d'EZproxy : les points d'origine sont conservés (www.sciencedirect.com.docelec…).
    const original = label.includes('.') ? label : decodeHyphenHost(label);
    if (!original.includes('.')) return null;
    return toUrl(`${u.protocol}//${original}${u.pathname}${u.search}${u.hash}`);
  }
  return null;
}

function unproxifyOnce(u, proxies) {
  const viaTemplate = fromTemplatePrefix(u, proxies);
  if (viaTemplate) return viaTemplate;
  if (isOpenAthensRedirect(u)) return toUrl(u.searchParams.get('url'));
  if (LOGIN_PATH.test(u.pathname) && hasLoginParam(u)) return fromLoginParams(u);
  // Adressage par port (« ezproxy…:2050/… ») : seul le serveur sait à quel site correspond le port.
  return fromProxiedHostname(u, proxies);
}

/** Retrouve l'URL d'origine d'un lien proxifié, ou null si ce n'est pas possible. */
export function unproxify(input, proxies = []) {
  let current = toUrl(input);
  if (!current) return null;
  for (let i = 0; i < 4; i += 1) {
    const next = unproxifyOnce(current, proxies);
    if (!next) return i === 0 ? null : current;
    current = next;
    if (!isProxiedUrl(current, proxies)) return current;
  }
  return current;
}

/** Lien d'origine nettoyé (redirections et paramètres de suivi retirés), ou null. */
export function cleanProxiedUrl(input, proxies = []) {
  const original = unproxify(input, proxies);
  return original ? stripTracking(unwrapRedirects(original)) : null;
}

/** Page de connexion du proxy : celle indiquée, sinon « …/login » déduit du modèle (pas pour OpenAthens). */
export function proxyLoginUrl(proxy) {
  if (!proxy) return null;
  if (proxy.loginUrl) return proxy.loginUrl;
  if (proxy.system === 'OpenAthens') return null;
  const m = String(proxy.template || '').match(/^(https?:\/\/[^?#{}]*\/login)(?:[?#]|$)/i);
  return m ? m[1] : null;
}

/** Motifs d'URL des pages proxifiées, pour n'afficher « Copier le lien sans proxy » que là. */
export function proxyUrlPatterns(proxies) {
  const patterns = new Set();
  for (const p of proxies) {
    const suffix = String(p.hostSuffix || '').toLowerCase().replace(/^\.+/, '');
    if (/^[a-z0-9.-]+$/.test(suffix) && suffix.includes('.')) patterns.add(`*://*.${suffix}/*`);
    for (const h of p.extraHosts ?? []) if (/^[a-z0-9.-]+$/i.test(h)) patterns.add(`*://${String(h).toLowerCase()}/*`);
  }
  patterns.add('*://*/login?url=*');
  patterns.add('*://*/login?qurl=*');
  patterns.add(`*://${OPENATHENS_HOST}/redirector/*`);
  return [...patterns];
}

/**
 * Origines à demander (permissions facultatives) pour reconnaître la page « site non autorisé » d'EZproxy.
 * OpenAthens n'a pas de telle page : il n'est pas concerné.
 */
export function proxyPermissionOrigins(proxies) {
  const origins = new Set();
  for (const p of proxies) {
    if (p.system === 'OpenAthens') continue;
    const suffix = String(p.hostSuffix || '').toLowerCase().replace(/^\.+/, '');
    if (/^[a-z0-9.-]+$/.test(suffix) && suffix.includes('.')) origins.add(`*://*.${suffix}/*`);
    const host = templateHost(p.template);
    if (host && !(suffix && matchesSuffix(host, suffix))) origins.add(`*://${host}/*`);
    for (const h of p.extraHosts ?? []) if (/^[a-z0-9.-]+$/i.test(h) && !(suffix && matchesSuffix(h, suffix))) origins.add(`*://${String(h).toLowerCase()}/*`);
  }
  return [...origins].sort();
}
