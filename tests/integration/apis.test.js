/**
 * Tests d'intégration : interrogent vraiment NCBI, doi.org et Crossref.
 * À lancer à part (connexion Internet nécessaire) : npm run test:integration
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createResolver, encodeDoi, parseInput, targetUrl } from '../../src/core/index.js';
import { UB } from '../catalog.js';
import { ARTICLES } from '../fixtures.js';

const resolver = createResolver();
const { eurUrol, eurUrolRecent, bjui, wju, jUrol, jUrolOld, jUrolNoDoi, eurUrolPrlink } = ARTICLES;

test('NCBI esummary : PMID → DOI et titre (European Urology)', async () => {
  const s = await resolver.summaryFor(eurUrol.pmid);
  assert.equal(s.doi, eurUrol.doi);
  assert.match(s.title, /Financial Burden of Localized and Metastatic Bladder Cancer/);
});

test('NCBI esummary par lots : 5 PMID, une requête', async () => {
  const pmids = [bjui, wju, jUrol, jUrolOld, eurUrolRecent].map((a) => a.pmid);
  const items = parseInput(pmids.join('\n')).items;
  assert.equal(items.length, 5);
  const results = await Promise.all(resolver.resolveItems(items));
  assert.deepEqual(
    results.map((r) => r.doi?.toLowerCase()),
    [bjui, wju, jUrol, jUrolOld, eurUrolRecent].map((a) => a.doi.toLowerCase()),
  );
  for (const r of results) assert.equal(r.status, 'ok', r.doi);
});

test('NCBI elink prlinks : lien éditeur d’un article de 2016', async () => {
  assert.equal(await resolver.prlink(eurUrolPrlink.pmid), eurUrolPrlink.prlink);
});

test('PMID sans DOI ni lien éditeur (J Urol 2001) : page PubMed', async () => {
  const res = await resolver.resolveItem(parseInput(jUrolNoDoi.pmid).items[0]);
  assert.equal(res.status, 'pubmed');
  assert.equal(res.url, `https://pubmed.ncbi.nlm.nih.gov/${jUrolNoDoi.pmid}/`);
});

test('doi.org : DOI Elsevier récent → linkinghub', async () => {
  const r = await resolver.lookupDoi(eurUrolRecent.doi);
  assert.equal(r.via, 'doi.org');
  assert.equal(r.url, eurUrolRecent.publisherUrl);
});

test('doi.org : DOI Wiley (BJU International)', async () => {
  const r = await resolver.lookupDoi(bjui.doi);
  assert.equal(r.via, 'doi.org');
  assert.match(r.url, /wiley\.com/);
});

test('doi.org : DOI Wolters Kluwer (Journal of Urology)', async () => {
  const r = await resolver.lookupDoi(jUrol.doi);
  assert.equal(r.via, 'doi.org');
  assert.match(r.url, /auajournals\.org|lww\.com/);
});

test('doi.org : ancien DOI du Journal of Urology, à parenthèses', async () => {
  const r = await resolver.lookupDoi(jUrolOld.doi);
  assert.equal(r.via, 'doi.org');
  assert.match(r.url, /^https?:\/\//);
});

test('Crossref : DOI Springer (World Journal of Urology)', async () => {
  const res = await fetch(`https://api.crossref.org/works/${encodeDoi(wju.doi)}`);
  assert.equal(res.ok, true);
  const { message } = await res.json();
  assert.equal(message.DOI.toLowerCase(), wju.doi.toLowerCase());
  assert.match(message.resource.primary.URL, /springer/);
  assert.equal(await resolver.titleFor(wju.doi), message.title[0].replace(/\s+/g, ' ').trim().replace(/\.$/, ''));
});

test('doi.org : un DOI tronqué est signalé inconnu', async () => {
  const r = await resolver.lookupDoi('10.1016/j.eururo');
  assert.equal(r.notFound, true);
});

test('PDF : DOI recollé validé par doi.org, sinon version courte', async () => {
  const [joined] = parseInput('doi: 10.1016/j.eururo.\n2024.12.002').items;
  assert.equal((await resolver.resolveItem(joined)).doi, eurUrol.doi);
  const [doubtful] = parseInput(`doi:${eurUrol.doi}.\nBladder cancer costs`).items;
  const res = await resolver.resolveItem(doubtful);
  assert.equal(res.status, 'ok');
  assert.equal(res.doi, eurUrol.doi);
});

test('de bout en bout : lien PubMed → URL éditeur via le proxy UB', async () => {
  const [item] = parseInput(`https://pubmed.ncbi.nlm.nih.gov/${eurUrolRecent.pmid}/`).items;
  const res = await resolver.resolveItem(item);
  assert.equal(targetUrl(res, UB), `https://docelec.u-bordeaux.fr/login?url=${eurUrolRecent.publisherUrl}`);
  assert.match(res.title, /NeuroSAFE PROOF/);
});
