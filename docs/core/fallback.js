/**
 * Plusieurs établissements : chaîne de proxys et passage au suivant.
 * Un article s'ouvre d'abord avec le premier proxy ; si le site n'est pas couvert, on essaie les suivants,
 * en un seul passage, sans jamais réessayer un proxy (ni un modèle identique partagé par plusieurs établissements).
 */
import { belongsToProxy, cleanProxiedUrl, proxify } from './proxy.js';
import { toUrl } from './urls.js';

function templateKey(template) {
  return String(template || '').replace(/^https?:\/\//i, '').toLowerCase();
}

/** Proxys dans l'ordre de priorité, sans doublon de modèle (ex. 11 établissements toulousains, un seul proxy). */
export function proxyChain(proxies) {
  const seen = new Set();
  return proxies.filter((p) => {
    const key = templateKey(p.template);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Proxy de la chaîne auquel appartient une URL proxifiée, ou null. */
export function proxyForUrl(url, chain) {
  const u = toUrl(url);
  return u ? (chain.find((p) => belongsToProxy(u, p)) ?? null) : null;
}

/** Premier proxy de la chaîne qui n'a pas encore été essayé, ou null. */
export function nextProxy(chain, tried = []) {
  const done = new Set(tried);
  return chain.find((p) => !done.has(p.id)) ?? null;
}

/**
 * Que faire quand une page proxifiée dit « site non autorisé » ?
 * - { article, from, to, url } : rouvrir l'article avec le proxy suivant ;
 * - { article, from, exhausted: true } : tous les proxys ont été essayés ;
 * - null : page qui n'appartient à aucun proxy de la chaîne, ou article introuvable.
 */
export function planFallback({ pageUrl, chain, known, tried = [] }) {
  const from = proxyForUrl(pageUrl, chain);
  if (!from) return null;
  const article = cleanProxiedUrl(pageUrl, known);
  if (!article) return null;
  const to = nextProxy(chain, [...tried, from.id]);
  if (!to) return { article: article.href, from, exhausted: true };
  return { article: article.href, from, to, url: proxify(article.href, to, known) };
}

/** Rouvrir une page (proxifiée ou non) avec un proxy choisi : adresse d'origine nettoyée, puis ce proxy. */
export function reopenWith(pageUrl, proxy, known) {
  const u = toUrl(pageUrl);
  if (!u) return null;
  const original = cleanProxiedUrl(u, known) ?? u;
  return proxify(original.href, proxy, known);
}
