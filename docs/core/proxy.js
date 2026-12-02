/**
 * Proxy EZproxy : ajouter le proxy devant une URL, reconnaître un lien déjà proxifié,
 * et retrouver le lien d'origine (« lien propre »).
 */
import { safeDecode } from './text.js';
import { stripTracking, toUrl, unwrapRedirects } from './urls.js';

export const DEFAULT_PROXY = Object.freeze({
  id: 'ub',
  name: 'Université de Bordeaux',
  template: 'https://docelec.u-bordeaux.fr/login?url={url}',
  hostSuffix: 'docelec.u-bordeaux.fr',
  loginUrl: 'https://docelec.u-bordeaux.fr/login',
});

const LOGIN_PATH = /\/login\/?$/i;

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

/** Vrai si l'URL passe déjà par un proxy (connu, ou forme générique « …/login?url= »). */
export function isProxiedUrl(u, proxies = []) {
  if (proxies.some((p) => p.hostSuffix && matchesSuffix(u.hostname, p.hostSuffix))) return true;
  if (LOGIN_PATH.test(u.pathname) && hasLoginParam(u)) return true;
  const bare = withoutScheme(u.href).toLowerCase();
  return proxies.some((p) => {
    const parts = templateParts(p.template);
    return !!parts && bare.startsWith(parts.prefix.toLowerCase());
  });
}

/** Ajoute le proxy devant l'URL. Un lien déjà proxifié est rendu tel quel : jamais de double proxy. */
export function proxify(url, proxy, proxies = [proxy]) {
  const u = toUrl(url);
  if (!u) return String(url);
  if (isProxiedUrl(u, proxies)) return u.href;
  return proxy.template.split('{qurl}').join(encodeURIComponent(u.href)).split('{url}').join(u.href);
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
  const host = u.hostname.toLowerCase();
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
  if (LOGIN_PATH.test(u.pathname) && hasLoginParam(u)) return fromLoginParams(u);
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

/** Motifs d'URL des pages proxifiées, pour n'afficher « Copier le lien sans proxy » que là. */
export function proxyUrlPatterns(proxies) {
  const patterns = new Set();
  for (const p of proxies) {
    const suffix = String(p.hostSuffix || '').toLowerCase().replace(/^\.+/, '');
    if (/^[a-z0-9.-]+$/.test(suffix) && suffix.includes('.')) patterns.add(`*://*.${suffix}/*`);
  }
  patterns.add('*://*/login?url=*');
  patterns.add('*://*/login?qurl=*');
  return [...patterns];
}
