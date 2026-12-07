/**
 * Réponses simulées des API pour les tests de bout en bout : rien ne sort de l'ordinateur.
 * Mêmes articles réels que les tests unitaires (tests/fixtures.js, tests/fixtures-references.js).
 * Adresses des éditeurs : celles que renvoyait l'API de doi.org le 6 décembre 2026.
 * Formes des réponses : celles des API réelles (esearch, esummary, ECitMatch, elink, doi.org, Crossref).
 */
import { LONG_ARTICLES } from '../fixtures-long-list.js';
import { REFS } from '../fixtures-references.js';

const [NELSON, HA, CHEVALIER, AMPARORE, SCILIPOTI] = REFS;
const titleOf = (ref) => ref.text.split('. ')[1];

/** Articles connus des fausses API : PMID, DOI, titre, revue, année, adresse chez l'éditeur, PMCID éventuel. */
export const RECORDS = [
  { pmid: AMPARORE.pmid, doi: AMPARORE.doi, title: titleOf(AMPARORE), journal: 'BJU Int', year: '2025', url: 'https://bjui-journals.onlinelibrary.wiley.com/doi/10.1111/bju.16637' },
  { pmid: SCILIPOTI.pmid, doi: SCILIPOTI.doi, title: titleOf(SCILIPOTI), journal: 'Eur Urol', year: '2025', url: 'https://linkinghub.elsevier.com/retrieve/pii/S0302283824027441' },
  { pmid: '39739061', doi: '10.1007/s00345-024-05417-z', title: null, journal: 'World J Urol', year: '2024', url: 'https://link.springer.com/10.1007/s00345-024-05417-z' },
  { pmid: HA.pmid, doi: HA.doi, title: titleOf(HA), journal: 'J Urol', year: '2025', url: 'http://www.auajournals.org/doi/10.1097/JU.0000000000004405' },
  { pmid: NELSON.pmid, doi: NELSON.doi, title: titleOf(NELSON), journal: 'J Urol', year: '1994', url: 'http://www.jurology.com/doi/10.1016/S0022-5347%2817%2931673-7' },
  { pmid: CHEVALIER.pmid, doi: CHEVALIER.doi, title: titleOf(CHEVALIER), journal: 'Eur Urol', year: '2017', url: 'https://linkinghub.elsevier.com/retrieve/pii/S0302283816307126' },
  {
    pmid: '36424894',
    doi: '10.1111/bju.15935',
    title: 'Findings from an international survey of urology trainee experience with prostate biopsy',
    journal: 'BJU Int',
    year: '2023',
    url: 'https://bjui-journals.onlinelibrary.wiley.com/doi/10.1111/bju.15935',
    pmc: 'PMC10205912',
    manuscript: 'NIHMS1853051',
  },
];
const byPmid = new Map(RECORDS.map((r) => [r.pmid, r]));
const byDoi = new Map(RECORDS.map((r) => [r.doi.toLowerCase(), r]));

/**
 * Articles de plus pour une longue liste (« Tout ouvrir » par lots) : 17 articles réels de BJU International
 * (PMID et DOI relevés via esearch et esummary le 6 décembre 2026, voir TESTS.md).
 */
export const LONG_LIST = [
  ['40119550', '10.1111/bju.16696'],
  ['40047306', '10.1111/bju.16697'],
  ['40038779', '10.1111/bju.16691'],
  ['40047292', '10.1111/bju.16695'],
  ['40135788', '10.1111/bju.16714'],
  ['40052346', '10.1111/bju.16694'],
  ['40123518', '10.1111/bju.16713'],
  ['40094160', '10.1111/bju.16710'],
  ['40051024', '10.1111/bju.16677'],
  ['40130639', '10.1111/bju.16707'],
  ['40078036', '10.1111/bju.16701'],
  ['40071572', '10.1111/bju.16706'],
  ['40071535', '10.1111/bju.16708'],
  ['40070078', '10.1111/bju.16692'],
  ['40066829', '10.1111/bju.16704'],
  ['40051061', '10.1111/bju.16654'],
  ['39801376', '10.1111/bju.16636'],
];
// Et soixante autres articles réels de la même revue (tests/fixtures-long-list.js), pour un lien de liste trop long.
for (const [pmid, doi] of [...LONG_LIST, ...LONG_ARTICLES]) {
  const record = { pmid, doi, title: null, journal: 'BJU Int', year: '2025', url: `https://bjui-journals.onlinelibrary.wiley.com/doi/${doi}` };
  byPmid.set(pmid, record);
  byDoi.set(doi, record);
}

const json = (body, status = 200) => ({ status, type: 'application/json', body: JSON.stringify(body) });

function summaryDoc(record) {
  const ids = [{ idtype: 'pubmed', idtypen: 1, value: record.pmid }];
  if (record.pmc) ids.push({ idtype: 'pmc', idtypen: 8, value: record.pmc }, { idtype: 'pmcid', idtypen: 5, value: `pmc-id: ${record.pmc};${record.manuscript ? `manuscript-id: ${record.manuscript};` : ''}` });
  ids.push({ idtype: 'doi', idtypen: 3, value: record.doi });
  return { uid: record.pmid, title: record.title ? `${record.title}.` : '', source: record.journal, pubdate: record.year, articleids: ids };
}

function esummary(url) {
  const ids = (new URL(url).searchParams.get('id') ?? '').split(',').filter(Boolean);
  const result = { uids: ids };
  for (const id of ids) result[id] = byPmid.has(id) ? summaryDoc(byPmid.get(id)) : { uid: id, error: 'cannot get document summary' };
  return json({ header: { type: 'esummary', version: '0.3' }, result });
}

// Mots que PubMed ignore dans une recherche (extrait de sa liste).
const PUBMED_IGNORED = new Set(['a', 'an', 'and', 'by', 'for', 'in', 'of', 'on', 'the', 'to', 'with']);
const wordsOf = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * esearch (recherche par titre) : PMID des articles connus qui portent tous les mots cherchés, comme PubMed :
 * dans leur titre (field=title), ou dans leur titre, leur revue et leur année (tous les champs).
 */
function esearch(url) {
  const u = new URL(url);
  const words = wordsOf(u.searchParams.get('term')).filter((word) => !PUBMED_IGNORED.has(word));
  const inTitles = u.searchParams.get('field') === 'title';
  const found = RECORDS.filter((record) => {
    const text = new Set(wordsOf(inTitles ? record.title : `${record.title ?? ''} ${record.journal} ${record.year}`));
    return words.length > 0 && words.every((word) => text.has(word));
  });
  const idlist = found.map((record) => record.pmid);
  return json({ header: { type: 'esearch', version: '0.3' }, esearchresult: { count: String(idlist.length), retmax: String(idlist.length), retstart: '0', idlist } });
}

/** ECitMatch : une ligne par référence demandée (revue|année|volume|page|auteur|clé|PMID). */
function ecitmatch(url) {
  const bdata = decodeURIComponent(url.split('bdata=')[1] ?? '').replace(/\+/g, ' ');
  const lines = bdata
    .split('\r')
    .filter(Boolean)
    .map((row) => {
      const parts = row.split('|');
      const ref = REFS.find((r) => r.fields.volume === parts[2] && r.fields.firstPage === parts[3] && r.fields.year === parts[1]);
      return [...parts.slice(0, 6), ref ? ref.pmid : 'NOT_FOUND'].join('|');
    });
  return { status: 200, type: 'text/plain', body: `${lines.join('\n')}\n` };
}

function handle(url) {
  const doi = decodeURIComponent(new URL(url).pathname.replace('/api/handles/', ''));
  const record = byDoi.get(doi.toLowerCase());
  if (!record) return json({ responseCode: 100, handle: doi }, 404);
  return json({ responseCode: 1, handle: doi, values: [{ index: 1, type: 'URL', data: { format: 'string', value: record.url }, ttl: 86400 }] });
}

function crossref(url) {
  const u = new URL(url);
  if (u.pathname === '/works') return json({ status: 'ok', message: { items: [] } });
  const doi = decodeURIComponent(u.pathname.replace('/works/', ''));
  const record = byDoi.get(doi.toLowerCase());
  if (!record) return json({ status: 'error' }, 404);
  return json({ status: 'ok', message: { DOI: record.doi, title: record.title ? [record.title] : [], 'container-title': [record.journal], resource: { primary: { URL: record.url } } } });
}

/**
 * Réponse simulée pour une requête qui quitte le site local : { status, type, body }.
 * type de ressource « Document » : une page de remplacement (départ vers un proxy, un éditeur…).
 */
export function respond(url, resourceType) {
  const u = new URL(url);
  if (u.hostname === 'eutils.ncbi.nlm.nih.gov') {
    if (u.pathname.endsWith('/esearch.fcgi')) return esearch(url);
    if (u.pathname.endsWith('/esummary.fcgi')) return esummary(url);
    if (u.pathname.endsWith('/ecitmatch.cgi')) return ecitmatch(url);
    if (u.pathname.endsWith('/elink.fcgi')) return json({ linksets: [{ dbfrom: 'pubmed', idurllist: [{ id: u.searchParams.get('id'), objurls: [] }] }] });
  }
  if (u.hostname === 'doi.org' && u.pathname.startsWith('/api/handles/')) return handle(url);
  if (u.hostname === 'api.crossref.org') return crossref(url);
  if (u.hostname.endsWith('.goatcounter.com')) return { status: 200, type: 'image/gif', body: '' };
  if (resourceType === 'Document') return { status: 200, type: 'text/html; charset=utf-8', body: '<!doctype html><title>Page simulée</title><p>Page simulée (tests).</p>' };
  return { status: 404, type: 'text/plain', body: '' };
}
