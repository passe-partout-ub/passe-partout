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
  if (isFreeHost(u.hostname)) return { kind: 'free', key: `url:${u.href}`, url: u.href, doi: doiFromUrl(u), label: shortUrl(u) };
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

// Ligne faite d'un seul identifiant annoncé par son nom : « PMID: 123 », « PMCID: PMC123 », « DOI: 10.… »
// (éventuellement suivi d'une mention entre crochets, comme « [Indexed for MEDLINE] »).
const LABELLED_ID = /^\s*(PMID|PMCID|DOI)\s*:?\s*\S+(?:\s*\[[^\]]*\])?\s*[.;]?\s*$/i;

/**
 * Découpe un texte en « références » : chaque ligne en est une. Exception : deux ou trois lignes voisines faites
 * chacune d'un seul identifiant annoncé, tous de types différents, forment un bloc (les identifiants d'un même
 * article, tels que PubMed les affiche). Une suite plus longue est une liste : chaque ligne reste à part.
 */
function referenceUnits(text) {
  const lines = text.split('\n');
  const units = [];
  let i = 0;
  while (i < lines.length) {
    const types = [];
    let j = i;
    while (j < lines.length) {
      const m = lines[j].match(LABELLED_ID);
      if (!m) break;
      types.push(m[1].toUpperCase());
      j += 1;
    }
    const run = j - i;
    if (run >= 2 && run <= 3 && new Set(types).size === run) {
      units.push({ text: lines.slice(i, j).join('\n'), block: true });
      i = j;
    } else {
      // Ligne ordinaire, ou liste d'identifiants annoncés (toute la suite) : une référence par ligne.
      const end = Math.max(j, i + 1);
      for (; i < end; i += 1) units.push({ text: lines[i], block: false });
    }
  }
  return units;
}

/**
 * Dans une même référence, un DOI, un PMID et un PMCID désignent le même article : un seul élément,
 * DOI en premier ; le PMID et le PMCID sont conservés (historique, export, accès libre).
 * S'il y a plusieurs identifiants d'un même type, ce sont plusieurs articles : rien n'est regroupé.
 * crossLine : les identifiants venaient de lignes différentes ; le résolveur vérifiera qu'ils vont bien ensemble.
 */
function mergeIdentifiers(found, crossLine) {
  const dois = found.filter((i) => i.kind === 'doi');
  const pmids = found.filter((i) => i.kind === 'pmid');
  const pmcs = found.filter((i) => i.kind === 'free' && i.pmc);
  const main = dois[0] ?? pmids[0];
  if (!main || dois.length > 1 || pmids.length > 1 || pmcs.length > 1 || dois.length + pmids.length + pmcs.length < 2) return found;
  const merged = { ...main };
  if (pmids[0] && pmids[0] !== main) merged.pmid = pmids[0].pmid;
  if (pmcs[0]) merged.pmc = pmcs[0].pmc;
  if (crossLine && merged.kind === 'doi' && merged.pmid) merged.checkPmid = true;
  const absorbed = new Set([...dois, ...pmids, ...pmcs]);
  const out = [];
  let placed = false;
  for (const item of found) {
    if (!absorbed.has(item)) out.push(item);
    else if (!placed) {
      out.push(merged);
      placed = true;
    }
  }
  return out;
}

/**
 * Analyse un texte et retourne les éléments reconnus, sans doublons, dans l'ordre du texte.
 * Un nombre seul n'est pris pour un PMID que si le texte ne contient que des nombres.
 * proxies : tous les proxys connus ; own : les proxys choisis par l'utilisateur (voir classifyUrl) ;
 * oneReference : tout le texte est une seule référence (référence numérotée d'une bibliographie).
 */
export function parseInput(text, { proxies = [], own = [], oneReference = false } = {}) {
  if (typeof text !== 'string' || !text.trim()) return { items: [] };
  const items = [];
  const seen = new Set();
  const push = (item) => {
    if (!item || seen.has(item.key)) return;
    seen.add(item.key);
    items.push(item);
  };

  const joined = joinBrokenLines(text);
  for (const unit of oneReference ? [{ text: joined, block: false }] : referenceUnits(joined)) {
    const found = [];
    for (const m of unit.text.matchAll(SCAN)) {
      const g = m.groups;
      if (g.url || g.bare) found.push(itemFromUrlText(g.url || g.bare, proxies, own));
      else if (g.doi) found.push(itemFromDoiText(g.doi));
      else if (g.pmid) found.push(pmidItem(g.pmidNum));
      else if (g.pmc) found.push(pmcItem(g.pmc.toUpperCase()));
    }
    mergeIdentifiers(found.filter(Boolean), unit.block).forEach(push);
  }

  if (!items.length) {
    const t = text.trim();
    if (/^\d{1,9}(?:[\s,;]+\d{1,9})*$/.test(t)) for (const n of t.split(/[\s,;]+/)) push(pmidItem(n));
  }
  return { items };
}
