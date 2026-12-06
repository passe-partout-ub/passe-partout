/**
 * Historique des articles ouverts (100 au maximum, stocké localement).
 */
import { doiUrl } from './doi.js';
import { proxify } from './proxy.js';
import { hostOf } from './urls.js';

export const HISTORY_MAX = 100;

/** Entrée d'historique pour un élément ouvert. */
export function makeEntry(item, res, now = new Date()) {
  const proxied = item.kind === 'proxied';
  // Identifiants venus de lignes voisines : le PMID et le PMCID n'entrent dans l'historique que si la résolution les a confirmés.
  const cited = item.checkPmid ? {} : item;
  return {
    at: now.toISOString(),
    title: res?.title || null,
    doi: res?.doi || item.doi || null,
    pmid: res?.pmid || cited.pmid || null,
    pmc: res?.pmc || cited.pmc || null,
    // Pour un lien déjà proxifié, on garde le lien d'origine : « Rouvrir » repassera par le proxy actif.
    url: proxied ? item.cleanUrl || item.url : res.url,
    proxy: proxied ? !!item.cleanUrl : !!res.proxy,
    label: item.label || null,
  };
}

export function historyKey(entry) {
  if (entry.doi) return `doi:${entry.doi.toLowerCase()}`;
  if (entry.pmid) return `pmid:${entry.pmid}`;
  return `url:${entry.url}`;
}

/** Ajoute des entrées en tête, retire les doublons, garde les 100 plus récentes. */
export function addToHistory(history, entries) {
  const list = Array.isArray(entries) ? entries : [entries];
  const seen = new Set();
  const out = [];
  for (const entry of [...list, ...history]) {
    const key = historyKey(entry);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
  }
  return out.slice(0, HISTORY_MAX);
}

/** Titre arrivé après l'ouverture : complète les articles de l'historique qui portent ce DOI et n'ont pas encore de titre. */
export function withTitle(history, doi, title) {
  if (!doi || !title) return history;
  const key = String(doi).toLowerCase();
  let changed = false;
  const next = history.map((entry) => {
    if (entry.title || String(entry.doi ?? '').toLowerCase() !== key) return entry;
    changed = true;
    return { ...entry, title };
  });
  return changed ? next : history;
}

/** Relit un historique stocké en écartant les entrées abîmées. */
export function sanitizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((e) => e && typeof e === 'object' && typeof e.url === 'string' && typeof e.at === 'string')
    .slice(0, HISTORY_MAX);
}

export function entryTitle(entry) {
  if (entry.title) return entry.title;
  if (entry.doi) return `DOI ${entry.doi}`;
  if (entry.pmid) return `PMID ${entry.pmid}`;
  return hostOf(entry.url);
}

export function entryDetails(entry) {
  const parts = [];
  if (entry.title && entry.doi) parts.push(`DOI ${entry.doi}`);
  if (entry.pmid && (entry.title || entry.doi)) parts.push(`PMID ${entry.pmid}`);
  if (!entry.doi && !entry.pmid && entry.title) parts.push(hostOf(entry.url));
  return parts.join(' · ');
}

/** Lien propre à partager : https://doi.org/<DOI> si on le connaît, sinon le lien d'origine. */
export function cleanLink(entry) {
  return entry.doi ? doiUrl(entry.doi) : entry.url;
}

export function reopenUrl(entry, proxy, proxies = proxy ? [proxy] : []) {
  return entry.proxy && proxy ? proxify(entry.url, proxy, proxies) : entry.url;
}
