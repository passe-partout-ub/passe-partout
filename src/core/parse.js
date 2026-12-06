/**
 * Reconnaissance des entrées : liens, DOI, PMID, PMC — seuls ou mélangés dans un bloc de texte
 * (par exemple une liste de références copiée d'un article ou d'un PDF).
 */
import { doiFromUrl, isDoiHost, normalizeDoi } from './doi.js';
import { cleanProxiedUrl, isProxiedUrl, ownerOf } from './proxy.js';
import { trimTrailing } from './text.js';
import {
  isFreeHost,
  pmcFromUrl,
  pmcUrl,
  pmidFromUrl,
  shortUrl,
  stripTracking,
  toUrl,
  unwrapRedirects,
} from './urls.js';

/** Marqueur invisible posé là où deux lignes ont été recollées. */
export const JOIN_MARK = '';
const JOIN_MARK_RE = //g;

const DOI_START = /10\.\d{4,9}(?:\/|%2f)/i;
const URL_START = /(?:https?:\/\/|www\.|doi\.org\/)/i;
// Caractères après lesquels un PDF coupe volontiers un DOI ou une URL longue.
const DOI_BREAK_END = /[.\-/_(:;)]$/;
const URL_BREAK_END = /[.\-/_=&?#%(:+~]$/;

// Débuts de ligne qui annoncent autre chose que la suite d'un identifiant.
const NEW_ENTRY = [
  /^\[\d{1,4}\]/, // [12]
  /^\d{1,4}[.)]\s/, // 12. ou 12)
  /^(?:PMID|PMCID|PMC\d|doi\b|https?:|www\.)/i,
  /^[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'’-]+,?\s+[A-Z]{1,3}\b/, // « Martin P, … » (auteur)
  /^(?:Epub|Available|Accessed|Retrieved|Published|Erratum|Comment in|Free PMC)/i,
];

function shouldJoin(before, next) {
  if (!next || /^\s/.test(next)) return false;
  const token = before.match(/\S*$/)[0];
  if (!token) return false;
  const isUrl = URL_START.test(token);
  const isDoi = !isUrl && DOI_START.test(token);
  if (!isUrl && !isDoi) return false;
  if (!(isUrl ? URL_BREAK_END : DOI_BREAK_END).test(token)) return false;
  // « …/doi/ » + « 10.1111/… » : l'URL est clairement incomplète.
  if (token.endsWith('/') && /^10\.\d{4,9}\//.test(next)) return true;
  if (NEW_ENTRY.some((re) => re.test(next))) return false;
  // Pour une URL (que rien ne permet de vérifier ensuite), on ne recolle pas un mot qui commence une phrase.
  if (isUrl && token.endsWith('.') && /^[A-ZÀ-Þ][a-zà-ÿ]+\b/.test(next)) return false;
  return true;
}

/**
 * Recolle les DOI et URL coupés par un retour à la ligne (copier-coller depuis un PDF).
 * Heuristique prudente : on ne recolle que si la ligne se termine, au milieu d'un DOI ou d'une URL,
 * par un caractère de coupure (. - / _ …) et que la ligne suivante ne ressemble pas au début
 * d'une autre référence. Pour un DOI, la version courte est gardée en réserve (altDoi) :
 * si doi.org ne connaît pas la version recollée, c'est la courte qui est utilisée.
 */
export function joinBrokenLines(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let out = lines[0];
  for (let i = 1; i < lines.length; i += 1) {
    out += (shouldJoin(out, lines[i]) ? JOIN_MARK : '\n') + lines[i];
  }
  return out;
}

const SCAN = new RegExp(
  [
    String.raw`(?<url>(?:https?:\/\/|\bwww\.)[^\s"'<>]+)`,
    String.raw`(?<bare>\b(?:(?:pubmed|pmc)\.ncbi\.nlm\.nih\.gov|(?:www\.)?ncbi\.nlm\.nih\.gov|(?:dx\.)?doi\.org)\/[^\s"'<>]+)`,
    String.raw`(?<doi>(?<![A-Za-z0-9])10\.\d{4,9}(?:\/|%2[Ff])[^\s"']+)`,
    String.raw`(?<pmid>\bPMID\s*:?\s*(?<pmidNum>\d{1,9})(?!\d))`,
    String.raw`(?<pmc>\bPMC\d{4,9}\b)`,
  ].join('|'),
  'gi',
);

function doiItem(doi, altDoi = null) {
  if (!doi) return null;
  return { kind: 'doi', key: `doi:${doi.toLowerCase()}`, doi, altDoi: altDoi && altDoi !== doi ? altDoi : null, label: doi };
}

function pmidItem(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) return null;
  const pmid = String(n);
  return { kind: 'pmid', key: `pmid:${pmid}`, pmid, label: `PMID ${pmid}` };
}

function pmcItem(pmcid) {
  return { kind: 'free', key: `pmc:${pmcid}`, url: pmcUrl(pmcid), pmc: pmcid, label: pmcid };
}

/**
 * Classe une URL :
 * - proxied : déjà proxifiée par l'un des proxys de l'utilisateur (own) → ouverte telle quelle ; cleanUrl = lien d'origine ;
 * - foreign : proxifiée par un autre proxy (autre établissement, hôte inconnu) et lien d'origine introuvable
 *             → jamais ouverte automatiquement ;
 * - pmid    : page PubMed → on cherchera le texte intégral chez l'éditeur ;
 * - doi     : lien doi.org ;
 * - free    : PMC et autres sites gratuits → sans proxy ;
 * - url     : lien d'éditeur → on ajoute le proxy.
 * Un lien proxifié par un autre proxy dont on retrouve le lien d'origine est classé comme ce lien d'origine
 * (url, doi, pmid, free), avec « foreign » = { url, host } du lien reçu : il sera rouvert via le proxy de l'utilisateur.
 *
 * proxies : tous les proxys connus (pour reconnaître et nettoyer) ; own : ceux que l'utilisateur a choisis.
 */
export function classifyUrl(input, proxies = [], own = []) {
  let u = unwrapRedirects(input);
  if (isProxiedUrl(u, proxies)) {
    const clean = cleanProxiedUrl(u, proxies);
    if (ownerOf(u, own)) {
      return {
        kind: 'proxied',
        // Clé propre à ce classement : un résultat gardé en mémoire ne sert jamais à un lien classé autrement
        // (par exemple après le retrait d'un établissement dans les Réglages).
        key: `proxied:${u.href}`,
        url: u.href,
        cleanUrl: clean ? clean.href : null,
        doi: clean ? doiFromUrl(clean) : null,
        label: shortUrl(clean || u),
      };
    }
    // Ce lien passe par un proxy qui n'est pas à l'utilisateur : il ne s'ouvre jamais tel quel.
    const foreign = { url: u.href, host: u.hostname.toLowerCase() };
    if (clean && !isProxiedUrl(clean, proxies)) return { ...classifyUrl(clean, proxies, own), cleanUrl: clean.href, foreign };
    return { kind: 'foreign', key: `foreign:${u.href}`, url: u.href, host: foreign.host, cleanUrl: null, label: shortUrl(u) };
  }
  u = stripTracking(u);
  const pmid = pmidFromUrl(u);
  if (pmid) return pmidItem(pmid);
  const pmc = pmcFromUrl(u);
  if (pmc) return { kind: 'free', key: `pmc:${pmc}`, url: u.href, pmc, label: pmc };
  if (isDoiHost(u.hostname)) {
    const item = doiItem(doiFromUrl(u));
    if (item) return item;
  }
  if (isFreeHost(u.hostname)) return { kind: 'free', key: `url:${u.href}`, url: u.href, label: shortUrl(u) };
  return { kind: 'url', key: `url:${u.href}`, url: u.href, doi: doiFromUrl(u), label: shortUrl(u) };
}

function itemFromUrlText(raw, proxies, own) {
  const u = toUrl(trimTrailing(raw.replace(JOIN_MARK_RE, '')));
  if (!u) return null;
  const item = classifyUrl(u, proxies, own);
  if (item.kind === 'doi' && raw.includes(JOIN_MARK)) {
    const before = toUrl(trimTrailing(raw.split(JOIN_MARK)[0]));
    const alt = before && isDoiHost(before.hostname) ? doiFromUrl(before) : null;
    if (alt && alt !== item.doi) item.altDoi = alt;
  }
  return item;
}

function itemFromDoiText(raw) {
  const joined = normalizeDoi(raw.replace(JOIN_MARK_RE, ''));
  if (!raw.includes(JOIN_MARK)) return doiItem(joined);
  const short = normalizeDoi(raw.split(JOIN_MARK)[0]);
  return joined ? doiItem(joined, short) : doiItem(short);
}

/**
 * Analyse un texte et retourne les éléments reconnus, sans doublons, dans l'ordre du texte.
 * Un nombre seul n'est pris pour un PMID que si le texte ne contient que des nombres.
 * proxies : tous les proxys connus ; own : les proxys choisis par l'utilisateur (voir classifyUrl).
 */
export function parseInput(text, { proxies = [], own = [] } = {}) {
  if (typeof text !== 'string' || !text.trim()) return { items: [] };
  const items = [];
  const seen = new Set();
  const push = (item) => {
    if (!item || seen.has(item.key)) return;
    seen.add(item.key);
    items.push(item);
  };

  for (const m of joinBrokenLines(text).matchAll(SCAN)) {
    const g = m.groups;
    if (g.url || g.bare) push(itemFromUrlText(g.url || g.bare, proxies, own));
    else if (g.doi) push(itemFromDoiText(g.doi));
    else if (g.pmid) push(pmidItem(g.pmidNum));
    else if (g.pmc) push(pmcItem(g.pmc.toUpperCase()));
  }

  if (!items.length) {
    const t = text.trim();
    if (/^\d{1,9}(?:[\s,;]+\d{1,9})*$/.test(t)) for (const n of t.split(/[\s,;]+/)) push(pmidItem(n));
  }
  return { items };
}
