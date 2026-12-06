import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createRateLimiter,
  createResolver,
  findDuplicates,
  parseInput,
  targetUrl,
} from '../../src/core/index.js';
import { ARTICLES } from '../fixtures.js';
import { UB } from '../catalog.js';

const { eurUrolRecent, bjui, wju, jUrolNoDoi, eurUrolPrlink, bjuiPmc } = ARTICLES;

/** Faux fetch : chaque route associe un morceau d'URL à une réponse (ou une erreur réseau). */
function fakeFetch(routes) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    for (const [pattern, reply] of routes) {
      if (!url.includes(pattern)) continue;
      const r = typeof reply === 'function' ? reply(url) : reply;
      if (r instanceof Error) throw r;
      const status = r.status ?? 200;
      return { ok: status < 400, status, json: async () => r.body };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  fn.calls = calls;
  return fn;
}

// Réponses au format réel des API (forme observée sur NCBI, doi.org et Crossref).
const esummary = (docs) => ({
  body: {
    header: { type: 'esummary', version: '0.3' },
    result: Object.fromEntries([['uids', docs.map((d) => d.uid)], ...docs.map((d) => [d.uid, d])]),
  },
});
const summaryDoc = (pmid, { doi, title = 'Titre', source = 'J' } = {}) => ({
  uid: pmid,
  title: `${title}.`,
  source,
  pubdate: '2025',
  articleids: [{ idtype: 'pubmed', value: pmid }, ...(doi ? [{ idtype: 'doi', value: doi }] : [])],
  elocationid: doi ? `doi: ${doi}` : '',
});
const handle = (doi, url) => ({ body: { responseCode: 1, handle: doi, values: [{ index: 1, type: 'URL', data: { format: 'string', value: url } }] } });
const crossref = (url, title) => ({ body: { status: 'ok', message: { resource: { primary: { URL: url } }, title: [title] } } });
const elink = (pmid, urls) => ({
  body: { linksets: [{ dbfrom: 'pubmed', idurllist: [{ id: pmid, objurls: urls.map((u) => ({ url: { value: u } })) }] }] },
});

const quick = { ncbiIntervalMs: 0, titleTimeoutMs: 50 };

test('PMID → DOI → URL de l’éditeur, puis proxy', async () => {
  const fetch = fakeFetch([
    ['esummary.fcgi', esummary([summaryDoc(eurUrolRecent.pmid, { doi: eurUrolRecent.doi, title: eurUrolRecent.title })])],
    ['doi.org/api/handles/', handle(eurUrolRecent.doi, eurUrolRecent.publisherUrl)],
  ]);
  const resolver = createResolver({ fetch, ...quick });
  const [item] = parseInput(`PMID: ${eurUrolRecent.pmid}`).items;
  const res = await resolver.resolveItem(item);
  assert.equal(res.status, 'ok');
  assert.equal(res.doi, eurUrolRecent.doi);
  assert.equal(res.title, eurUrolRecent.title);
  assert.equal(res.url, eurUrolRecent.publisherUrl);
  assert.equal(targetUrl(res, UB), `https://docelec.u-bordeaux.fr/login?url=${eurUrolRecent.publisherUrl}`);
  assert.ok(fetch.calls[0].includes('tool=passe-partout'));
  assert.ok(fetch.calls[0].includes('retmode=json'));
});

test('plusieurs PMID : une seule requête esummary', async () => {
  const fetch = fakeFetch([
    ['esummary.fcgi', esummary([summaryDoc(bjui.pmid, { doi: bjui.doi }), summaryDoc(wju.pmid, { doi: wju.doi })])],
    [`handles/${bjui.doi}`, handle(bjui.doi, `https://onlinelibrary.wiley.com/doi/${bjui.doi}`)],
    [`handles/${wju.doi}`, handle(wju.doi, `https://link.springer.com/10.1007/s00345-024-05417-z`)],
  ]);
  const resolver = createResolver({ fetch, ...quick });
  const { items } = parseInput(`PMID: ${bjui.pmid}\nPMID: ${wju.pmid}`);
  const results = await Promise.all(resolver.resolveItems(items));
  assert.deepEqual(results.map((r) => r.doi), [bjui.doi, wju.doi]);
  const summaries = fetch.calls.filter((u) => u.includes('esummary'));
  assert.equal(summaries.length, 1);
  assert.ok(summaries[0].includes(`id=${bjui.pmid},${wju.pmid}`));
});

test('PMID sans DOI : lien éditeur via elink prlinks', async () => {
  const fetch = fakeFetch([
    ['esummary.fcgi', esummary([summaryDoc(eurUrolPrlink.pmid)])],
    ['elink.fcgi', elink(eurUrolPrlink.pmid, [eurUrolPrlink.prlink])],
  ]);
  const resolver = createResolver({ fetch, ...quick });
  const res = await resolver.resolveItem(parseInput(eurUrolPrlink.pmid).items[0]);
  assert.equal(res.status, 'ok');
  assert.equal(res.url, eurUrolPrlink.prlink);
  assert.equal(res.proxy, true);
  assert.ok(fetch.calls.some((u) => u.includes('cmd=prlinks')));
});

test('PMID sans DOI ni lien éditeur : page PubMed avec un message', async () => {
  const fetch = fakeFetch([
    ['esummary.fcgi', esummary([summaryDoc(jUrolNoDoi.pmid)])],
    ['elink.fcgi', elink(jUrolNoDoi.pmid, [])],
  ]);
  const resolver = createResolver({ fetch, ...quick });
  const res = await resolver.resolveItem(parseInput(jUrolNoDoi.pmid).items[0]);
  assert.equal(res.status, 'pubmed');
  assert.equal(res.url, `https://pubmed.ncbi.nlm.nih.gov/${jUrolNoDoi.pmid}/`);
  assert.equal(res.proxy, false);
  assert.match(res.message, /PubMed/);
});

test('PubMed injoignable : page PubMed, statut erreur', async () => {
  const fetch = fakeFetch([['esummary.fcgi', new Error('réseau coupé')]]);
  const resolver = createResolver({ fetch, ...quick });
  const res = await resolver.resolveItem(parseInput(`PMID: ${bjui.pmid}`).items[0]);
  assert.equal(res.status, 'error');
  assert.equal(res.url, `https://pubmed.ncbi.nlm.nih.gov/${bjui.pmid}/`);
});

test('doi.org injoignable : repli sur Crossref', async () => {
  const fetch = fakeFetch([
    ['doi.org/api/handles/', new Error('réseau coupé')],
    ['api.crossref.org/works/', crossref(`https://onlinelibrary.wiley.com/doi/${bjui.doi}`, 'Titre Crossref')],
  ]);
  const resolver = createResolver({ fetch, ...quick });
  const res = await resolver.resolveItem(parseInput(bjui.doi).items[0]);
  assert.equal(res.status, 'ok');
  assert.equal(res.via, 'crossref');
  assert.equal(res.url, `https://onlinelibrary.wiley.com/doi/${bjui.doi}`);
});

test('tout échoue : https://doi.org/<DOI> passé par le proxy', async () => {
  const fetch = fakeFetch([['', new Error('hors ligne')]]);
  const resolver = createResolver({ fetch, ...quick });
  const res = await resolver.resolveItem(parseInput(bjui.doi).items[0]);
  assert.equal(res.status, 'fallback');
  assert.equal(res.url, `https://doi.org/${bjui.doi}`);
  assert.equal(targetUrl(res, UB), `https://docelec.u-bordeaux.fr/login?url=https://doi.org/${bjui.doi}`);
});

test('DOI inconnu de doi.org : la version courte (avant recollage) est essayée', async () => {
  const fetch = fakeFetch([
    ['handles/10.1016/j.eururo.2024.12.002.Bladder', { status: 404, body: { responseCode: 100 } }],
    ['handles/10.1016/j.eururo.2024.12.002', handle('10.1016/j.eururo.2024.12.002', eurUrolRecent.publisherUrl)],
  ]);
  const resolver = createResolver({ fetch, ...quick });
  const [item] = parseInput('doi:10.1016/j.eururo.2024.12.002.\nBladder cancer costs').items;
  const res = await resolver.resolveItem(item);
  assert.equal(res.status, 'ok');
  assert.equal(res.doi, '10.1016/j.eururo.2024.12.002');
});

test('DOI inconnu : statut « introuvable », pas d’ouverture automatique via le proxy', async () => {
  const fetch = fakeFetch([['handles/', { status: 404, body: { responseCode: 100 } }]]);
  const resolver = createResolver({ fetch, ...quick });
  const res = await resolver.resolveItem(parseInput('10.1016/j.eururo').items[0]);
  assert.equal(res.status, 'notfound');
  assert.equal(res.proxy, false);
});

test('PMC, liens gratuits et liens déjà proxifiés : jamais de proxy ajouté', async () => {
  const resolver = createResolver({ fetch: fakeFetch([]), ...quick });
  const pmc = await resolver.resolveItem(parseInput(`https://pmc.ncbi.nlm.nih.gov/articles/${bjuiPmc.pmc}/`).items[0]);
  assert.equal(targetUrl(pmc, UB), `https://pmc.ncbi.nlm.nih.gov/articles/${bjuiPmc.pmc}/`);
  const proxied = `https://docelec.u-bordeaux.fr/login?url=https://onlinelibrary.wiley.com/doi/${bjui.doi}`;
  const res = await resolver.resolveItem(parseInput(proxied, { proxies: [UB], own: [UB] }).items[0]);
  assert.equal(targetUrl(res, UB, [UB]), proxied);
});

test('DOI menant à un site gratuit (Europe PMC) : sans proxy', async () => {
  const fetch = fakeFetch([['handles/', handle(bjuiPmc.doi, `https://europepmc.org/article/MED/${bjuiPmc.pmid}`)]]);
  const resolver = createResolver({ fetch, ...quick });
  const res = await resolver.resolveItem(parseInput(bjuiPmc.doi).items[0]);
  assert.equal(res.proxy, false);
});

test('limite NCBI : au moins 350 ms entre deux requêtes (3 par seconde au maximum)', async () => {
  let clock = 0;
  const limiter = createRateLimiter(350, { now: () => clock, sleep: async (ms) => { clock += ms; } });
  const stamps = [];
  await Promise.all([1, 2, 3, 4].map(() => limiter(async () => stamps.push(clock))));
  assert.deepEqual(stamps, [0, 350, 700, 1050]);
});

test('doublons repérés après résolution (même DOI par deux chemins)', () => {
  const dups = findDuplicates([
    { key: 'pmid:1', res: { doi: bjui.doi, url: 'https://a' } },
    { key: 'doi:x', res: { doi: bjui.doi.toUpperCase(), url: 'https://a' } },
    { key: 'url:y', res: { doi: null, url: 'https://b' } },
  ]);
  assert.deepEqual([...dups], ['doi:x']);
});
