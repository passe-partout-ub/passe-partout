/**
 * Mémoire par éditeur : une table « site → établissement ».
 *
 * Avec plusieurs établissements, un article part d'abord vers le premier. Quand un site s'ouvre via un autre
 * (la bascule automatique vient d'y passer, ou l'utilisateur l'a choisi avec « Avec… », « Rouvrir avec… » ou
 * « Essayer avec le proxy suivant »), on s'en souvient : les articles suivants de ce site partent d'abord vers lui.
 *
 * C'est une donnée d'activité : elle dit ce que l'on lit. Elle est enregistrée à part des réglages, sur
 * l'ordinateur seulement, jamais en mode fantôme, et effacée à son activation (storage.js, ACTIVITY_KEYS).
 * Forme enregistrée : [{ site, proxy, at }], du plus récent au plus ancien, 200 sites au plus.
 */
import { toUrl } from './urls.js';

/** Clé d'enregistrement de la table (voir ACTIVITY_KEYS). */
export const SITES_KEY = 'sites';
export const SITES_MAX = 200;

/**
 * Hôtes qui mènent au même site : l'adresse rendue par doi.org est parfois celle d'un hôte de redirection,
 * ou d'un sous-domaine propre à une revue. « *. » : tous les sous-domaines.
 */
export const SAME_SITE = [
  // Les DOI d'Elsevier passent par linkinghub, qui renvoie vers ScienceDirect.
  ['linkinghub.elsevier.com', 'sciencedirect.com'],
  // Wiley : un sous-domaine par société savante (bjui-journals.onlinelibrary.wiley.com…).
  ['*.onlinelibrary.wiley.com', 'onlinelibrary.wiley.com'],
];

// Hôtes qui ne désignent aucun éditeur : rien n'y est mémorisé.
const NOT_A_SITE = new Set(['doi.org', 'dx.doi.org']);

/** Site d'un article : l'hôte de son adresse, sans « www. », ramené à l'hôte principal de l'éditeur. Null si l'adresse n'en a pas. */
export function siteOf(url) {
  const u = toUrl(url);
  if (!u) return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  if (!host.includes('.') || NOT_A_SITE.has(host)) return null;
  for (const [from, to] of SAME_SITE) {
    if (from.startsWith('*.') ? host.endsWith(from.slice(1)) : host === from) return to;
  }
  return host;
}

/** Relit une table enregistrée en écartant ce qui est abîmé (un site n'y figure qu'une fois). */
export function sanitizeSites(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of raw) {
    if (!entry || typeof entry.site !== 'string' || typeof entry.proxy !== 'string' || !entry.site || !entry.proxy || seen.has(entry.site)) continue;
    seen.add(entry.site);
    out.push({ site: entry.site, proxy: entry.proxy, at: typeof entry.at === 'string' ? entry.at : null });
  }
  return out.slice(0, SITES_MAX);
}

/** Établissement mémorisé pour le site de cette adresse, s'il est toujours dans la liste (chain) ; sinon null. */
export function rememberedProxy(url, sites, chain) {
  const site = siteOf(url);
  const entry = site ? sites.find((s) => s.site === site) : null;
  return entry ? (chain.find((p) => p.id === entry.proxy) ?? null) : null;
}

/** Oublie un site. Rend la même table si elle ne le connaissait pas. */
export function forgetSite(sites, site) {
  return sites.some((s) => s.site === site) ? sites.filter((s) => s.site !== site) : sites;
}

/**
 * Un article de cette adresse vient de s'ouvrir via cet établissement : on s'en souvient pour son site.
 * Si c'est l'établissement utilisé en premier (primaryId), il n'y a rien à retenir : le site est oublié.
 * Rend { sites, site, changed } ; sites est la même table quand rien ne change. Le site retenu passe en tête ;
 * au-delà de 200 sites, les plus anciens sortent.
 */
export function learnSite(sites, url, proxyId, primaryId, now = new Date()) {
  const site = siteOf(url);
  if (!site || !proxyId) return { sites, site: null, changed: false };
  if (proxyId === primaryId) {
    const next = forgetSite(sites, site);
    return { sites: next, site, changed: next !== sites };
  }
  if (sites[0]?.site === site && sites[0].proxy === proxyId) return { sites, site, changed: false };
  const known = sites.find((s) => s.site === site);
  const next = [{ site, proxy: proxyId, at: now.toISOString() }, ...sites.filter((s) => s.site !== site)].slice(0, SITES_MAX);
  return { sites: next, site, changed: known?.proxy !== proxyId };
}

/** Retirer un établissement efface ses lignes : ne restent que les sites dont l'établissement est dans la liste (ids). */
export function pruneSites(sites, proxyIds) {
  const kept = new Set(proxyIds);
  return sites.every((s) => kept.has(s.proxy)) ? sites : sites.filter((s) => kept.has(s.proxy));
}
