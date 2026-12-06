/**
 * URL : lecture tolérante, redirections Google, paramètres de suivi, PubMed et PMC.
 */
import { safeDecode, shorten } from './text.js';

const BARE_HOSTS = /^(?:(?:pubmed|pmc)\.ncbi\.nlm\.nih\.gov|(?:www\.)?ncbi\.nlm\.nih\.gov|(?:dx\.|www\.)?doi\.org)\//i;
const NCBI_HOST = /^(?:www\.)?ncbi\.nlm\.nih\.gov$/i;

/**
 * Sites gratuits : on les ouvre sans proxy (le proxy afficherait « site non autorisé »).
 * - archives ouvertes et serveurs de prépublications ;
 * - éditeurs dont toutes les revues sont en accès libre. Liste courte : un hôte n'y entre que si tout ce qu'il
 *   publie est libre (jamais l'hôte d'un éditeur qui a aussi des revues sur abonnement). Chaque hôte est vérifié
 *   sur un article réel dans tests/unit/open-access.test.js.
 */
export const FREE_HOSTS = [
  // PubMed, PubMed Central, Europe PMC
  'ncbi.nlm.nih.gov',
  'europepmc.org',
  // Prépublications et archives ouvertes
  'arxiv.org',
  'biorxiv.org',
  'medrxiv.org',
  'hal.science',
  'zenodo.org',
  // Éditeurs entièrement en accès libre
  'plos.org',
  'biomedcentral.com',
  'springeropen.com',
  'frontiersin.org',
  'mdpi.com',
  'elifesciences.org',
  'peerj.com',
  'cureus.com',
  'jmir.org',
  'dovepress.com',
  'f1000research.com',
  'bmjopen.bmj.com',
];

const TRACKING_PARAMS = [
  /^utm_/i,
  /^(?:fbclid|gclid|gclsrc|dclid|gbraid|wbraid|msclkid|yclid|twclid|igshid|mc_cid|mc_eid|_hsenc|_hsmi|mkt_tok|dgcid|oly_enc_id|oly_anon_id|vero_id|vero_conv|_ga|_gl|ref_src|sc_cid)$/i,
];

/** Lit une URL écrite à la main : ajoute https:// devant « www.… » et quelques hôtes connus. */
export function toUrl(value) {
  if (value instanceof URL) return value;
  if (typeof value !== 'string') return null;
  let s = value.trim();
  if (!s) return null;
  if (/^www\./i.test(s) || BARE_HOSTS.test(s)) s = `https://${s}`;
  if (!/^https?:\/\//i.test(s)) return null;
  try {
    const u = new URL(s);
    return u.hostname ? u : null;
  } catch {
    return null;
  }
}

function isGoogleHost(hostname) {
  return /(^|\.)google\.[a-z]{2,3}(?:\.[a-z]{2})?$/i.test(hostname);
}

/** Extrait la vraie cible des liens de redirection (Google, Google Scholar, Outlook Safe Links). */
export function unwrapRedirects(input) {
  let current = input;
  for (let i = 0; i < 5; i += 1) {
    const host = current.hostname.toLowerCase();
    let target = null;
    if (isGoogleHost(host) && current.pathname === '/url') {
      target = current.searchParams.get('url') || current.searchParams.get('q');
    } else if (/^scholar\.google\./.test(host) && current.pathname === '/scholar_url') {
      target = current.searchParams.get('url');
    } else if (host.endsWith('.safelinks.protection.outlook.com')) {
      target = current.searchParams.get('url');
    }
    const next = target ? toUrl(target) : null;
    if (!next) break;
    current = next;
  }
  return current;
}

/** Retire les paramètres de suivi (utm_*, fbclid…) sans toucher au reste de l'adresse. */
export function stripTracking(input) {
  if (!input.search) return input;
  const kept = input.search
    .slice(1)
    .split('&')
    .filter((part) => {
      if (!part) return false;
      const key = safeDecode(part.split('=')[0]);
      return !TRACKING_PARAMS.some((re) => re.test(key));
    });
  const out = new URL(input.href);
  out.search = kept.length ? `?${kept.join('&')}` : '';
  return out;
}

export function pmidFromUrl(u) {
  const host = u.hostname.toLowerCase();
  let m;
  if (host === 'pubmed.ncbi.nlm.nih.gov' && (m = u.pathname.match(/^\/(\d{1,9})\/?$/))) return String(Number(m[1]));
  if (NCBI_HOST.test(host) && (m = u.pathname.match(/^\/pubmed\/(\d{1,9})\/?$/i))) return String(Number(m[1]));
  return null;
}

export function pmcFromUrl(u) {
  const host = u.hostname.toLowerCase();
  let m;
  if (host === 'pmc.ncbi.nlm.nih.gov' && (m = u.pathname.match(/^\/articles\/(PMC\d+)/i))) return m[1].toUpperCase();
  if (NCBI_HOST.test(host) && (m = u.pathname.match(/^\/pmc\/articles\/(PMC\d+)/i))) return m[1].toUpperCase();
  return null;
}

export function isFreeHost(hostname) {
  const h = hostname.toLowerCase();
  return FREE_HOSTS.some((free) => h === free || h.endsWith(`.${free}`));
}

export function isFreeUrl(value) {
  const u = toUrl(value);
  return !!u && isFreeHost(u.hostname);
}

export const pubmedUrl = (pmid) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
export const pmcUrl = (pmcid) => `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/`;

export function hostOf(value) {
  const u = toUrl(value);
  return u ? u.hostname.replace(/^www\./, '') : String(value);
}

/** Libellé court d'une URL : « onlinelibrary.wiley.com/doi/10.1111/… ». */
export function shortUrl(u, max = 72) {
  const rest = safeDecode(u.pathname + u.search);
  return shorten(u.hostname.replace(/^www\./, '') + (rest === '/' ? '' : rest), max);
}
