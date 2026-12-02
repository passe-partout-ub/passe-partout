/**
 * Reconnaissance et normalisation des DOI.
 */
import { safeDecode, trimTrailing } from './text.js';

const DOI_STRICT = /^10\.\d{4,9}\/\S+$/;
const DOI_HOSTS = new Set(['doi.org', 'dx.doi.org', 'www.doi.org']);

// Segments ajoutés par les éditeurs après le DOI dans leurs URL (…/10.1111/bju.16637/full).
const PUBLISHER_SUFFIX =
  /\/(?:full|abstract|pdf|epdf|pdfdirect|pdfft|fulltext|summary|references|figures|tables|suppl|supplementary|metrics|citedby)\/?$/i;

/**
 * Transforme « doi:10… », « https://doi.org/10… », « 10.1016%2F… », etc. en DOI nu.
 * Retourne null si la chaîne n'est pas un DOI.
 */
export function normalizeDoi(raw) {
  if (typeof raw !== 'string') return null;
  let s = raw.trim();
  s = s.replace(/^(?:https?:\/\/)?(?:dx\.|www\.)?doi\.org\//i, '');
  s = s.replace(/^(?:info:doi\/|doi\s*:?\s*)/i, '');
  if (/%[0-9a-f]{2}/i.test(s)) s = safeDecode(s);
  s = trimTrailing(s.trim());
  return DOI_STRICT.test(s) ? s : null;
}

export function isDoiHost(hostname) {
  return DOI_HOSTS.has(hostname.toLowerCase());
}

/** Encode un DOI pour un chemin d'URL, en gardant les « / » et les parenthèses lisibles. */
export function encodeDoi(doi) {
  return doi.split('/').map(encodeURIComponent).join('/');
}

/** Lien DOI « propre », à partager. */
export function doiUrl(doi) {
  return `https://doi.org/${encodeDoi(doi)}`;
}

/** Cherche un DOI dans une URL (doi.org, paramètre ?doi=, ou chemin d'une page d'éditeur). */
export function doiFromUrl(u) {
  if (!(u instanceof URL)) return null;
  if (isDoiHost(u.hostname)) return normalizeDoi(safeDecode(u.pathname.slice(1)));

  for (const key of ['doi', 'DOI', 'rft_id', 'id']) {
    const value = u.searchParams.get(key);
    if (value && /10\.\d{4,9}\//.test(value)) {
      const doi = normalizeDoi(value);
      if (doi) return doi;
    }
  }

  const match = safeDecode(u.pathname).match(/10\.\d{4,9}\/[^?#\s]+/);
  if (!match) return null;
  let doi = match[0];
  for (let i = 0; i < 3 && PUBLISHER_SUFFIX.test(doi); i += 1) doi = doi.replace(PUBLISHER_SUFFIX, '');
  doi = doi.replace(/\.pdf$/i, '').replace(/\/+$/, '');
  return normalizeDoi(doi);
}
