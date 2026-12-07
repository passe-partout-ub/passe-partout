/**
 * B1 — L'accès libre d'abord : sites gratuits, PubMed Central (hors embargo), Unpaywall.
 * Articles réels, relevés le 6 décembre 2026 : un article récent par éditeur (API Crossref) et son adresse chez
 * l'éditeur (API de doi.org) ; notices PubMed (esummary) ; une notice HAL et une notice Zenodo (leurs API).
 * Les réponses d'Unpaywall sont simulées, à la forme que documente Unpaywall (champs is_oa et best_oa_location) :
 * l'API exige l'adresse de contact de l'outil, pas encore renseignée.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  accessPlan,
  createResolver,
  FREE_HOSTS,
  freePmc,
  isFreeHost,
  isFreeUrl,
  makeEntry,
  opensFree,
  parseInput,
  parsePubmedSummary,
  parseUnpaywall,
  targetUrl,
} from '../../src/core/index.js';
import { KNOWN, UB } from '../catalog.js';
import { t } from '../../src/core/index.js';

// [éditeur ou archive, DOI, adresse de l'article]
const FREE_ARTICLES = [
  ['PLOS', '10.1371/journal.pone.0353181', 'https://dx.plos.org/10.1371/journal.pone.0353181'],
  ['SpringerOpen', '10.1186/s12301-025-00519-5', 'https://afju.springeropen.com/articles/10.1186/s12301-025-00519-5'],
  ['Frontiers', '10.3389/fmicb.2025.1691537', 'https://www.frontiersin.org/articles/10.3389/fmicb.2025.1691537/full'],
  ['MDPI', '10.3390/ma19030628', 'https://www.mdpi.com/1996-1944/19/3/628'],
  ['eLife', '10.7554/elife.99999.3', 'https://elifesciences.org/articles/99999'],
  ['PeerJ', '10.7717/peerj.18979', 'https://peerj.com/articles/18979'],
  ['Cureus', '10.7759/cureus.79191', 'https://www.cureus.com/articles/322625-pure-laparoscopic-versus-hand-assisted-nephrectomy-comparative-outcomes-in-living-kidney-donors'],
  ['JMIR', '10.2196/56737', 'https://www.jmir.org/2025/1/e56737'],
  ['Dove Medical Press', '10.2147/rru.s579811', 'https://www.dovepress.com/metastatic-primary-intratesticular-rhabdomyosarcoma-in-an-adolescent-w-peer-reviewed-fulltext-article-RRU'],
  ['F1000Research', '10.12688/f1000research.168208.1', 'https://f1000research.com/articles/15-253/v1'],
  ['BMJ Open', '10.1136/bmjopen-2024-095775', 'https://bmjopen.bmj.com/lookup/doi/10.1136/bmjopen-2024-095775'],
  // Ancienne adresse d'un article de BMC Urology : elle redirige vers link.springer.com, où l'article est libre.
  ['BMC (ancienne adresse)', '10.1186/s12894-026-02075-8', 'https://bmcurol.biomedcentral.com/articles/10.1186/s12894-026-02075-8'],
  ['HAL', '10.1016/j.purol.2019.08.273', 'https://hal.science/hal-03488952v1'],
  ['Zenodo', '10.5281/zenodo.7740752', 'https://zenodo.org/records/7740752'],
];
// L'adresse actuelle du même article de BMC Urology : link.springer.com héberge aussi des revues sur abonnement.
const BMC_UROLOGY = { doi: '10.1186/s12894-026-02075-8', url: 'https://link.springer.com/10.1186/s12894-026-02075-8' };

const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => '' });
const handle = (doi, url) => ({ responseCode: 1, handle: doi, values: [{ index: 1, type: 'URL', data: { format: 'string', value: url } }] });
const quick = { ncbiIntervalMs: 0, crossrefIntervalMs: 0, titleTimeoutMs: 60 };
const [doiItem] = [(doi) => parseInput(doi, { proxies: KNOWN, own: [UB] }).items[0]];

test('liste des sites gratuits : des domaines seuls, en minuscules, sans doublon', () => {
  assert.equal(new Set(FREE_HOSTS).size, FREE_HOSTS.length);
  for (const host of FREE_HOSTS) assert.match(host, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, host);
  // Jamais l'hôte d'un éditeur qui a aussi des revues sur abonnement.
  for (const host of ['link.springer.com', 'www.nature.com', 'onlinelibrary.wiley.com', 'www.sciencedirect.com', 'linkinghub.elsevier.com', 'www.bmj.com', 'bmj.com', 'journals.lww.com', 'academic.oup.com', 'www.tandfonline.com', 'doi.org']) {
    assert.equal(isFreeHost(host), false, host);
  }
  // Pas de confusion sur la fin du nom.
  for (const host of ['notplos.org', 'journals.plos.org.site-quelconque.example', 'mdpi.com.site-quelconque.example', 'fakebmjopen.bmj.com']) assert.equal(isFreeHost(host), false, host);
});

test('un article réel par site gratuit : reconnu, et ouvert sans proxy', async () => {
  for (const [label, doi, url] of FREE_ARTICLES) {
    assert.equal(isFreeUrl(url), true, label);
    // Lien collé : classé « gratuit ».
    const [pasted] = parseInput(url, { proxies: KNOWN, own: [UB] }).items;
    assert.equal(pasted.kind, 'free', label);
    // DOI collé : l'adresse de l'éditeur trouvée par doi.org s'ouvre sans proxy.
    const resolver = createResolver({ fetch: async (u) => (u.includes('/api/handles/') ? ok(handle(doi, url)) : { ok: false, status: 404, json: async () => ({}) }), ...quick });
    const res = await resolver.resolveItem(doiItem(doi));
    assert.deepEqual([res.status, res.proxy], ['ok', false], label);
    assert.equal(opensFree(res), true, label);
    assert.equal(targetUrl(res, UB, KNOWN), url, label);
  }
});

test('un lien vers un site gratuit garde son DOI (historique, export)', () => {
  const [, doi, url] = FREE_ARTICLES.find(([label]) => label === 'Frontiers');
  const [item] = parseInput(url, { proxies: KNOWN, own: [UB] }).items;
  assert.equal(item.kind, 'free');
  assert.equal(item.doi.toLowerCase(), doi);
  assert.equal(makeEntry(item, { status: 'free', url, proxy: false }).doi.toLowerCase(), doi);
});

test('BMC : l’article est maintenant sur link.springer.com, qui reste derrière le proxy', async () => {
  assert.equal(isFreeUrl(BMC_UROLOGY.url), false);
  const resolver = createResolver({ fetch: async (u) => (u.includes('/api/handles/') ? ok(handle(BMC_UROLOGY.doi, BMC_UROLOGY.url)) : { ok: false, status: 404, json: async () => ({}) }), ...quick, contactEmail: '' });
  const res = await resolver.resolveItem(doiItem(BMC_UROLOGY.doi));
  assert.equal(res.proxy, true);
  assert.equal(opensFree(res), false); // sans Unpaywall, rien ne dit qu'il est libre
  assert.equal(targetUrl(res, UB, KNOWN), `https://docelec.u-bordeaux.fr/login?url=${BMC_UROLOGY.url}`);
});

// ---------- PubMed Central ----------

// Notices réelles (esummary) : un manuscrit d'auteur sous embargo jusqu'au 20 février 2027, et un manuscrit déjà libre.
const EMBARGO = {
  uid: '41724391',
  title: 'Titre.',
  source: 'Urology',
  pubdate: '2026 May',
  articleids: [
    { idtype: 'pubmed', idtypen: 1, value: '41724391' },
    { idtype: 'mid', idtypen: 8, value: 'NIHMS2150474' },
    { idtype: 'pmc', idtypen: 8, value: 'PMC12977979' },
    { idtype: 'pmcid', idtypen: 5, value: 'pmc-id: PMC12977979;manuscript-id: NIHMS2150474;embargo-date: 2027/02/20;' },
    { idtype: 'doi', idtypen: 3, value: '10.1016/j.urology.2026.02.028' },
    { idtype: 'pii', idtypen: 4, value: 'S0090-4295(26)00141-X' },
  ],
};
const LIBRE = {
  uid: '36424894',
  title: 'Findings from an international survey of urology trainee experience with prostate biopsy.',
  source: 'BJU Int',
  pubdate: '2023 Jun',
  articleids: [
    { idtype: 'pubmed', idtypen: 1, value: '36424894' },
    { idtype: 'mid', idtypen: 8, value: 'NIHMS1853051' },
    { idtype: 'pmc', idtypen: 8, value: 'PMC10205912' },
    { idtype: 'pmcid', idtypen: 5, value: 'pmc-id: PMC10205912;manuscript-id: NIHMS1853051;' },
    { idtype: 'doi', idtypen: 3, value: '10.1111/bju.15935' },
  ],
};
const esummary = (...docs) => ({ result: Object.fromEntries([['uids', docs.map((d) => d.uid)], ...docs.map((d) => [d.uid, d])]) });
const DURING = Date.parse('2026-12-06T12:00:00Z');
const AFTER = Date.parse('2027-02-21T12:00:00Z');
const PUBLISHER = { [EMBARGO.uid]: 'https://linkinghub.elsevier.com/retrieve/pii/S009042952600141X', [LIBRE.uid]: 'https://bjui-journals.onlinelibrary.wiley.com/doi/10.1111/bju.15935' };
const pubmedFetch = async (u) => {
  if (u.includes('esummary.fcgi')) return ok(esummary(EMBARGO, LIBRE));
  if (u.includes('/api/handles/')) return ok(handle('x', u.includes('urology') ? PUBLISHER[EMBARGO.uid] : PUBLISHER[LIBRE.uid]));
  return { ok: false, status: 404, json: async () => ({}) };
};

test('résumé PubMed : PMCID, manuscrit d’auteur et date de fin d’embargo', () => {
  const embargo = parsePubmedSummary({ data: esummary(EMBARGO) }, EMBARGO.uid);
  assert.deepEqual([embargo.pmc, embargo.pmcEmbargo, embargo.pmcManuscript], ['PMC12977979', '2027-02-20', true]);
  const libre = parsePubmedSummary({ data: esummary(LIBRE) }, LIBRE.uid);
  assert.deepEqual([libre.pmc, libre.pmcEmbargo, libre.pmcManuscript], ['PMC10205912', null, true]);
  // Tant que l'embargo court, la version de PubMed Central n'est pas lisible : on ne la propose pas.
  assert.deepEqual(freePmc(embargo, DURING), { pmc: null, pmcEmbargo: '2027-02-20' });
  assert.deepEqual(freePmc(embargo, AFTER), { pmc: 'PMC12977979', pmcManuscript: true });
  assert.deepEqual(freePmc(libre, DURING), { pmc: 'PMC10205912', pmcManuscript: true });
  assert.deepEqual(freePmc({ pmc: null }), { pmc: null });
  assert.deepEqual(freePmc(null), { pmc: null });
});

test('PMID avec une version libre dans PubMed Central : bouton « Accès libre (PMC) », le proxy reste en premier', async () => {
  const resolver = createResolver({ fetch: pubmedFetch, ...quick, now: () => DURING });
  const [item] = parseInput(`PMID: ${LIBRE.uid}`, {}).items;
  const res = await resolver.resolveItem(item);
  assert.deepEqual([res.status, res.proxy, res.pmc, res.pmcManuscript], ['ok', true, 'PMC10205912', true]);
  const plan = accessPlan(res);
  assert.equal(plan.openFree, null);
  assert.deepEqual([plan.extra.kind, plan.extra.label, plan.extra.url], ['pmc', t('access.accesLibrePmc'), 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10205912/']);
  assert.match(plan.extra.title, /Manuscrit accepté par la revue/);
  assert.equal(opensFree(res), false);
  // L'historique garde le PMCID : le bouton y est proposé aussi.
  assert.equal(makeEntry(item, res).pmc, 'PMC10205912');
});

test('PMID sous embargo : pas de bouton tant que l’embargo court, puis le bouton', async () => {
  const [item] = parseInput(`PMID: ${EMBARGO.uid}`, {}).items;
  const during = await createResolver({ fetch: pubmedFetch, ...quick, now: () => DURING }).resolveItem(item);
  assert.deepEqual([during.status, during.pmc, during.pmcEmbargo], ['ok', null, '2027-02-20']);
  assert.deepEqual(accessPlan(during), { openFree: null, extra: null });
  assert.equal(makeEntry(item, during).pmc, null);
  const after = await createResolver({ fetch: pubmedFetch, ...quick, now: () => AFTER }).resolveItem(item);
  assert.equal(after.pmc, 'PMC12977979');
  assert.equal(accessPlan(after).extra.kind, 'pmc');
});

test('citation avec PMID : PubMed dit s’il existe une version libre, et respecte l’embargo', async () => {
  // Le texte collé annonce un PMCID, mais PubMed précise qu'il est sous embargo : pas de bouton.
  const cite = `Auteur A. Titre. Urology. 2026 May. doi: 10.1016/j.urology.2026.02.028. PMID: ${EMBARGO.uid}; PMCID: PMC12977979.`;
  const [item] = parseInput(cite, {}).items;
  assert.deepEqual([item.kind, item.pmid, item.pmc], ['doi', EMBARGO.uid, 'PMC12977979']);
  const res = await createResolver({ fetch: pubmedFetch, ...quick, now: () => DURING }).resolveItem(item);
  assert.deepEqual([res.doi, res.pmid, res.pmc], ['10.1016/j.urology.2026.02.028', EMBARGO.uid, null]);
  assert.equal(accessPlan(res).extra, null);
  // La citation ne donne que le DOI et le PMID : PubMed ajoute la version libre de PubMed Central.
  const [plain] = parseInput(`Brant A, et al. BJU Int. 2023 Jun;131(6):705-711. doi: 10.1111/bju.15935. PMID: ${LIBRE.uid}.`, {}).items;
  assert.equal(plain.pmc, undefined);
  const found = await createResolver({ fetch: pubmedFetch, ...quick, now: () => DURING }).resolveItem(plain);
  assert.equal(found.pmc, 'PMC10205912');
  assert.equal(accessPlan(found).extra.label, t('access.accesLibrePmc'));
});

// ---------- Ce que propose une ligne ----------

test('plan d’accès : version publiée libre → elle d’abord ; sinon le proxy, et la version libre à côté', () => {
  const base = { status: 'ok', url: BMC_UROLOGY.url, proxy: true, doi: BMC_UROLOGY.doi };
  const published = { url: 'https://link.springer.com/article/10.1186/s12894-026-02075-8', version: 'published', where: 'publisher', host: 'link.springer.com' };
  const accepted = { url: 'https://hal.science/hal-03488952v1', version: 'accepted', where: 'repository', host: 'hal.science' };
  // Rien de connu : comme avant.
  assert.deepEqual(accessPlan(base), { openFree: null, extra: null });
  // Version publiée en accès libre : bouton principal sans proxy, aucun bouton en plus (même avec un PMCID).
  assert.deepEqual(accessPlan({ ...base, oa: published, pmc: 'PMC10205912' }), { openFree: { url: published.url, host: 'link.springer.com' }, extra: null });
  assert.equal(opensFree({ ...base, oa: published }), true);
  // Manuscrit déposé dans une archive : le proxy d'abord, « Version libre » à côté.
  const plan = accessPlan({ ...base, oa: accepted });
  assert.equal(plan.openFree, null);
  assert.deepEqual([plan.extra.kind, plan.extra.label, plan.extra.url], ['oa', t('access.versionLibre'), accepted.url]);
  assert.match(plan.extra.title, /Manuscrit accepté par la revue, en accès libre sur hal\.science/);
  assert.match(accessPlan({ ...base, oa: { ...accepted, version: 'submitted' } }).extra.title, /^Prépublication/);
  // PubMed Central passe avant un manuscrit déposé ailleurs.
  assert.equal(accessPlan({ ...base, oa: accepted, pmc: 'PMC10205912' }).extra.kind, 'pmc');
  // Page PubMed faute de lien vers l'éditeur : PubMed Central donne le texte intégral.
  assert.equal(accessPlan({ status: 'pubmed', url: 'https://pubmed.ncbi.nlm.nih.gov/36424894/', proxy: false, pmc: 'PMC10205912' }).extra.kind, 'pmc');
  // Site déjà gratuit, lien proxifié, identifiant inconnu, lien d'un autre site : rien à ajouter.
  assert.deepEqual(accessPlan({ status: 'ok', url: 'https://peerj.com/articles/18979', proxy: false, pmc: 'PMC10205912' }), { openFree: null, extra: null });
  for (const status of ['free', 'proxied', 'notfound', 'foreign', 'error']) assert.deepEqual(accessPlan({ ...base, status, oa: published, pmc: 'PMC10205912' }), { openFree: null, extra: null }, status);
  assert.deepEqual(accessPlan(null), { openFree: null, extra: null });
  // Une adresse de version libre qui ne serait pas en http(s), ou qui passerait par un proxy, est ignorée.
  assert.deepEqual(accessPlan({ ...base, oa: { ...published, url: 'javascript:alert(1)' } }), { openFree: null, extra: null });
  assert.deepEqual(accessPlan({ ...base, oa: { ...published, url: 'https://site-quelconque.example/login?url=https://link.springer.com/' } }), { openFree: null, extra: null });
});

// ---------- Unpaywall (réponses simulées, à la forme documentée) ----------

const unpaywall = (doi, best) => ({ doi, is_oa: !!best, oa_status: best ? 'gold' : 'closed', best_oa_location: best });
const GOLD = unpaywall(BMC_UROLOGY.doi, {
  url: 'https://link.springer.com/content/pdf/10.1186/s12894-026-02075-8.pdf',
  url_for_landing_page: 'https://link.springer.com/article/10.1186/s12894-026-02075-8',
  url_for_pdf: 'https://link.springer.com/content/pdf/10.1186/s12894-026-02075-8.pdf',
  host_type: 'publisher',
  version: 'publishedVersion',
  license: 'cc-by-nc-nd',
});

test('Unpaywall : meilleure version libre, page de l’article plutôt que PDF seul', () => {
  assert.deepEqual(parseUnpaywall(GOLD), { url: 'https://link.springer.com/article/10.1186/s12894-026-02075-8', version: 'published', where: 'publisher', host: 'link.springer.com' });
  const green = parseUnpaywall(unpaywall('10.1016/j.purol.2019.08.273', { url: 'https://hal.science/hal-03488952v1/document', url_for_landing_page: null, url_for_pdf: 'https://hal.science/hal-03488952v1/document', host_type: 'repository', version: 'acceptedVersion' }));
  assert.deepEqual(green, { url: 'https://hal.science/hal-03488952v1/document', version: 'accepted', where: 'repository', host: 'hal.science' });
  // Pas d'accès libre, réponse vide ou inattendue.
  assert.equal(parseUnpaywall(unpaywall(BMC_UROLOGY.doi, null)), null);
  assert.equal(parseUnpaywall({ is_oa: true }), null);
  assert.equal(parseUnpaywall(null), null);
  assert.equal(parseUnpaywall({ is_oa: 'true', best_oa_location: GOLD.best_oa_location }), null);
  // Version inconnue : traitée comme un manuscrit (le proxy reste le bouton principal).
  assert.equal(parseUnpaywall(unpaywall('x', { ...GOLD.best_oa_location, version: null })).version, 'accepted');
  // Adresses refusées : autre chose que http(s), ou lien qui passe par un proxy.
  for (const url of ['javascript:alert(1)', 'data:text/html,x', 'ftp://exemple.org/a.pdf', 'https://site-quelconque.example/login?url=https://www.nature.com/', '']) {
    assert.equal(parseUnpaywall(unpaywall('x', { url, url_for_landing_page: url, url_for_pdf: null, host_type: 'publisher', version: 'publishedVersion' })), null, url);
  }
});

/** Faux réseau : doi.org, Crossref (titre) et Unpaywall, dont on règle le délai de réponse. */
function network({ unpaywallDelay = 0, unpaywallBody = GOLD, titleDelay = 0 } = {}) {
  const calls = [];
  const fn = (url, options = {}) => {
    calls.push(url);
    if (url.includes('/api/handles/')) return Promise.resolve(ok(handle(BMC_UROLOGY.doi, BMC_UROLOGY.url)));
    if (url.startsWith('https://api.crossref.org/')) return new Promise((resolve) => setTimeout(() => resolve(ok({ message: { title: ['Titre de l’article'] } })), titleDelay));
    if (url.startsWith('https://api.unpaywall.org/')) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => resolve(ok(unpaywallBody)), unpaywallDelay);
        options.signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new Error('délai dépassé'));
        });
      });
    }
    return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
  };
  fn.calls = calls;
  fn.unpaywall = () => calls.filter((u) => u.startsWith('https://api.unpaywall.org/'));
  return fn;
}
const MAIL = 'contact@passe-partout.example'; // adresse d'essai (domaine réservé aux exemples)
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('sans adresse de contact : Unpaywall n’est jamais appelé', async () => {
  const fetch = network();
  const res = await createResolver({ fetch, ...quick, contactEmail: '' }).resolveItem(doiItem(BMC_UROLOGY.doi));
  assert.equal(res.oa, undefined);
  assert.equal(res.oaPending, undefined);
  assert.deepEqual(fetch.unpaywall(), []);
});

test('avec adresse de contact : seul le DOI part vers Unpaywall ; version publiée libre → ouverte sans proxy', async () => {
  const fetch = network({ titleDelay: 30 });
  const item = doiItem(BMC_UROLOGY.doi);
  const res = await createResolver({ fetch, ...quick, contactEmail: MAIL }).resolveItem(item);
  assert.deepEqual(fetch.unpaywall(), [`https://api.unpaywall.org/v2/${BMC_UROLOGY.doi}?email=${encodeURIComponent(MAIL)}`]);
  assert.equal(res.oa.version, 'published');
  assert.equal(res.oaPending, undefined);
  assert.deepEqual(accessPlan(res).openFree, { url: 'https://link.springer.com/article/10.1186/s12894-026-02075-8', host: 'link.springer.com' });
  // Un site déjà gratuit n'est pas demandé à Unpaywall.
  const [, doi, url] = FREE_ARTICLES[0];
  const free = async (u) => (u.includes('/api/handles/') ? ok(handle(doi, url)) : { ok: false, status: 404, json: async () => ({}) });
  const calls = [];
  await createResolver({ fetch: (u, o) => (calls.push(u), free(u, o)), ...quick, contactEmail: MAIL }).resolveItem(doiItem(doi));
  assert.ok(!calls.some((u) => u.includes('unpaywall')));
});

test('Unpaywall ne retarde jamais l’ouverture : la réponse arrive après, et complète la ligne', async () => {
  const updates = [];
  const fetch = network({ unpaywallDelay: 150 });
  const resolver = createResolver({ fetch, ...quick, contactEmail: MAIL, onUpdate: (item, res) => updates.push(res) });
  const item = doiItem(BMC_UROLOGY.doi);
  const started = Date.now();
  const res = await resolver.resolveItem(item);
  assert.ok(Date.now() - started < 120, `résolution en ${Date.now() - started} ms`);
  assert.deepEqual([res.status, res.oa, res.oaPending], ['ok', undefined, true]);
  assert.equal(accessPlan(res).openFree, null); // ouvert tout de suite : via le proxy, comme avant
  await pause(220);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].oa.version, 'published');
  const again = await resolver.resolveItem(item);
  assert.equal('oaPending' in again, false);
  assert.ok(accessPlan(again).openFree);
  assert.equal(fetch.unpaywall().length, 1);
});

test('Unpaywall trop lent : abandon après le délai court, sans rien changer', async () => {
  const updates = [];
  const fetch = network({ unpaywallDelay: 5000 });
  const resolver = createResolver({ fetch, ...quick, contactEmail: MAIL, unpaywallTimeoutMs: 40, onUpdate: (item, res) => updates.push(res) });
  const item = doiItem(BMC_UROLOGY.doi);
  const res = await resolver.resolveItem(item);
  assert.equal(res.oaPending, true);
  await pause(120);
  assert.deepEqual(updates, []);
  const again = await resolver.resolveItem(item);
  assert.deepEqual([again.status, again.oa, 'oaPending' in again], ['ok', undefined, false]);
});

test('Unpaywall : pas d’accès libre, ou adresse douteuse → le proxy, comme avant', async () => {
  for (const body of [unpaywall(BMC_UROLOGY.doi, null), unpaywall(BMC_UROLOGY.doi, { ...GOLD.best_oa_location, url: 'javascript:alert(1)', url_for_landing_page: 'javascript:alert(1)', url_for_pdf: null })]) {
    const res = await createResolver({ fetch: network({ unpaywallBody: body, titleDelay: 30 }), ...quick, contactEmail: MAIL }).resolveItem(doiItem(BMC_UROLOGY.doi));
    assert.equal(res.oa, undefined);
    assert.deepEqual(accessPlan(res), { openFree: null, extra: null });
    assert.equal(targetUrl(res, UB, KNOWN), `https://docelec.u-bordeaux.fr/login?url=${BMC_UROLOGY.url}`);
  }
});
