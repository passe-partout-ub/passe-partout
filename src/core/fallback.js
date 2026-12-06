/**
 * Plusieurs établissements : chaîne de proxys et passage au suivant.
 * Un article s'ouvre d'abord avec le premier proxy ; si le site n'est pas couvert, on essaie les suivants,
 * en un seul passage, sans jamais réessayer un proxy (ni un modèle identique partagé par plusieurs établissements).
 */
import { cleanProxiedUrl, isProxiedUrl, ownerOf, proxify } from './proxy.js';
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
  return u ? ownerOf(u, chain) : null;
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

/**
 * Lien d'origine que le bandeau peut proposer avec « Ouvrir sans proxy » : une adresse http ou https,
 * et jamais un lien qui passe encore par un proxy (il mènerait à la page de connexion d'un autre site).
 */
export function directUrl(article, known = []) {
  if (typeof article !== 'string' || !/^https?:\/\//i.test(article.trim())) return null;
  const u = toUrl(article);
  if (!u || !/^https?:$/.test(u.protocol) || isProxiedUrl(u, known)) return null;
  return u.href;
}

/**
 * Message affiché dans la page du proxy quand tous les établissements ont été essayés (plan « exhausted »).
 * Le texte est neutre : il ne nomme aucun établissement ni aucun catalogue. « direct » est le lien d'origine
 * pour le bouton « Ouvrir sans proxy », ou null s'il n'y en a pas de sûr.
 */
export function exhaustedNotice(plan, { count = 1, known = [] } = {}) {
  const direct = directUrl(plan?.article, known);
  return {
    action: 'exhausted',
    text: count > 1 ? 'Aucun de vos établissements ne couvre ce site.' : 'Votre établissement ne couvre pas ce site.',
    note: direct
      ? 'Si l’article est en accès libre, ouvrez-le sans proxy. Sinon, cherchez-le dans le catalogue de votre bibliothèque.'
      : 'Cherchez l’article dans le catalogue de votre bibliothèque.',
    direct,
    directLabel: direct ? 'Ouvrir sans proxy' : null,
  };
}

/** Rouvrir une page (proxifiée ou non) avec un proxy choisi : adresse d'origine nettoyée, puis ce proxy. */
export function reopenWith(pageUrl, proxy, known) {
  const u = toUrl(pageUrl);
  if (!u) return null;
  const original = cleanProxiedUrl(u, known) ?? u;
  return proxify(original.href, proxy, known);
}
