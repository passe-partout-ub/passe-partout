/**
 * Références sans DOI : découpage d'une bibliographie, extraction des champs, score de confiance,
 * recherche PubMed (ECitMatch) puis Crossref. Exemples réels en urologie (voir tests/fixtures-references.js).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  analyzeInput,
  candidateFromCrossref,
  createResolver,
  extractCitation,
  isOpenable,
  journalMatches,
  joinReferenceLines,
  scoreCandidate,
  splitBibliography,
} from '../../src/core/index.js';
import { KNOWN } from '../catalog.js';
import { CROSSREF_NELSON, REFS } from '../fixtures-references.js';

const [NELSON, HA, CHEVALIER, AMPARORE, SCILIPOTI] = REFS;

test('découpage : « 1. », « [1] », « 1) », lignes coupées', () => {
  const cut = NELSON.text.lastIndexOf(' ', 60); // un PDF coupe entre deux mots
  const pdf = `References\n1. ${NELSON.text.slice(0, cut)}\n${NELSON.text.slice(cut + 1)}\n2. ${HA.text}\n\nNotes de fin`;
  const refs = splitBibliography(pdf);
  assert.deepEqual(refs.map((r) => r.n), [1, 2]);
  assert.equal(joinReferenceLines(refs[0].text), NELSON.text);
  assert.deepEqual(splitBibliography(`[1] ${HA.text}\n[2] ${CHEVALIER.text}`).map((r) => r.n), [1, 2]);
  assert.deepEqual(splitBibliography(`1) ${HA.text}\n2) ${CHEVALIER.text}`).map((r) => r.n), [1, 2]);
});

test('recollage des lignes : mot coupé, pages coupées', () => {
  assert.equal(joinReferenceLines('Retroperitoneal pulmonary seques-\ntration. J Urol. 1994;152(6 Pt 2):2341-\n3.'), 'Retroperitoneal pulmonary sequestration. J Urol. 1994;152(6 Pt 2):2341-3.');
});

test('extraction des champs (style Vancouver) sur des références réelles', () => {
  for (const ref of REFS) {
    const c = extractCitation(ref.text);
    assert.equal(c.firstAuthor?.family, ref.fields.family, ref.text);
    assert.equal(c.journal, ref.fields.journal, ref.text);
    assert.equal(c.year, ref.fields.year, ref.text);
    assert.equal(c.volume, ref.fields.volume, ref.text);
    assert.equal(c.issue, ref.fields.issue, ref.text);
    assert.equal(c.firstPage, ref.fields.firstPage, ref.text);
    assert.ok(c.title && c.title.length > 20, ref.text);
  }
  // Variante : revue abrégée avec des points, mois dans la date.
  const v = extractCitation('Chevalier MF, Bohner P. Immunoregulation of Dendritic Cell Subsets by Inhibitory Receptors in Urothelial Cancer. Eur. Urol. 2017 Jun;71(6):854-7.');
  assert.equal(v.journal, 'Eur Urol');
  assert.equal(v.firstPage, '854');
});

test('revue abrégée ou complète', () => {
  assert.equal(journalMatches('J Urol', 'The Journal of urology'), true);
  assert.equal(journalMatches('J Urol', 'Journal of Urology'), true);
  assert.equal(journalMatches('Eur Urol', 'European urology'), true);
  assert.equal(journalMatches('BJU Int', 'BJU international'), true);
  assert.equal(journalMatches('J Urol', 'Cardiovasc Surg Int'), false);
});

test('score de confiance : le bon candidat « sûr », les autres « introuvable »', () => {
  const c = extractCitation(NELSON.text);
  const [good, wrong1, wrong2] = CROSSREF_NELSON.map(candidateFromCrossref).map((cand) => ({ cand, ...scoreCandidate(c, cand) }));
  assert.equal(good.cand.doi, NELSON.doi);
  assert.equal(good.confidence, 'sûr');
  assert.deepEqual(good.checks, { year: 1, firstPage: 1, volume: 1, author: 1, journal: 1 });
  assert.equal(wrong1.confidence, 'introuvable');
  assert.equal(wrong2.confidence, 'introuvable');
  // Bon article, mais une référence incomplète ou imprécise : « à vérifier ».
  const partial = scoreCandidate({ ...c, volume: null, firstPage: null }, good.cand);
  assert.equal(partial.confidence, 'à vérifier');
});

test('bibliographie mélangée : identifiants → circuit habituel, le reste → références', () => {
  const text = [`1. ${NELSON.text}`, `2. ${HA.text} doi: ${HA.doi}`, `3. ${CHEVALIER.text}`, `4. Voir https://pubmed.ncbi.nlm.nih.gov/${SCILIPOTI.pmid}/`].join('\n');
  const { items } = analyzeInput(text, { proxies: KNOWN });
  assert.deepEqual(items.map((i) => i.kind), ['ref', 'doi', 'ref', 'pmid']);
  assert.equal(items[0].citation.firstAuthor.family, 'Nelson');
  assert.equal(items[1].doi, HA.doi);
});

test('référence seule, non numérotée', () => {
  const { items } = analyzeInput(AMPARORE.text, { proxies: KNOWN });
  assert.equal(items.length, 1);
  assert.equal(items[0].kind, 'ref');
  // C'est une référence (auteurs, année, revue), pas une recherche par titre.
  assert.equal(items[0].citation.byTitle, undefined);
  // Moins de quatre mots : rien de reconnu.
  assert.deepEqual(analyzeInput('Rien à ouvrir.', {}).items, []);
});

/** Faux fetch qui répond en JSON ou en texte (ECitMatch répond en texte). */
function fakeFetch(routes) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    for (const [pattern, reply] of routes) {
      if (!url.includes(pattern)) continue;
      const r = typeof reply === 'function' ? reply(url) : reply;
      if (r instanceof Error) throw r;
      const status = r.status ?? 200;
      return { ok: status < 400, status, json: async () => r.body, text: async () => r.text ?? '' };
    }
    return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
  };
  fn.calls = calls;
  return fn;
}

const quick = { ncbiIntervalMs: 0, crossrefIntervalMs: 0, crossrefSearchIntervalMs: 0, titleTimeoutMs: 20 };
const summary = (ref) => ({ body: { result: { uids: [ref.pmid], [ref.pmid]: { uid: ref.pmid, title: 'Titre.', source: ref.fields.journal, pubdate: ref.fields.year, articleids: [{ idtype: 'doi', value: ref.doi }] } } } });
const handle = (ref, url) => ({ body: { responseCode: 1, values: [{ type: 'URL', data: { value: url } }] } });

test('PubMed (ECitMatch) d’abord : une requête pour toutes les références, résultat « sûr »', async () => {
  const fetch = fakeFetch([
    ['ecitmatch.cgi', { text: `J Urol|1994|152|2341|Nelson JB|r0|${NELSON.pmid}\nEur Urol|2017|71|854|Chevalier MF|r1|${CHEVALIER.pmid}\n` }],
    [`id=${NELSON.pmid}`, summary(NELSON)],
    [`id=${CHEVALIER.pmid}`, summary(CHEVALIER)],
    ['handles/', (url) => handle(null, `https://exemple.org/${url.split('handles/')[1]}`)],
  ]);
  const resolver = createResolver({ fetch, ...quick });
  const { items } = analyzeInput(`1. ${NELSON.text}\n2. ${CHEVALIER.text}`, {});
  const results = await Promise.all(resolver.resolveItems(items));
  assert.deepEqual(results.map((r) => r.doi), [NELSON.doi, CHEVALIER.doi]);
  assert.deepEqual(results.map((r) => r.confidence), ['sûr', 'sûr']);
  const ecit = fetch.calls.filter((u) => u.includes('ecitmatch'));
  assert.equal(ecit.length, 1);
  assert.ok(ecit[0].includes('tool=passe-partout'));
  assert.ok(ecit[0].includes('J+Urol|1994|152|2341|Nelson+JB|r0|%0DEur+Urol|2017|71|854|Chevalier+MF|r1|'));
  assert.ok(!fetch.calls.some((u) => u.includes('query.bibliographic')));
});

test('à défaut, Crossref ; « Ce n’est pas ça » passe au candidat suivant', async () => {
  const fetch = fakeFetch([
    ['ecitmatch.cgi', { text: 'J Urol|1994|152|2341|Nelson JB|r0|NOT_FOUND\n' }],
    ['query.bibliographic', { body: { message: { items: CROSSREF_NELSON } } }],
    ['handles/', (url) => handle(null, `https://exemple.org/${url.split('handles/')[1]}`)],
  ]);
  const resolver = createResolver({ fetch, ...quick });
  const [item] = analyzeInput(`1. ${NELSON.text}\n2. ${HA.text}`, {}).items;
  const first = await resolver.resolveItem(item);
  assert.equal(first.confidence, 'sûr');
  assert.equal(first.doi, NELSON.doi);
  assert.equal(first.via, 'crossref');
  assert.equal(isOpenable(first), true);
  const query = fetch.calls.find((u) => u.includes('query.bibliographic'));
  assert.ok(query.includes('rows=3'));
  const second = await resolver.nextCandidate(item, first);
  assert.equal(second.status, 'notfound'); // les autres candidats ne correspondent pas
  assert.equal(second.confidence, 'introuvable');
  assert.equal(isOpenable(second), false);
  assert.match(second.url, /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\?term=/);
});

test('NCBI répond « trop de requêtes » (HTTP 429) : une nouvelle tentative', async () => {
  let ecit = 0;
  const fetch = fakeFetch([
    ['ecitmatch.cgi', () => (++ecit === 1 ? { status: 429 } : { text: `J Urol|1994|152|2341|Nelson JB|r0|${NELSON.pmid}\n` })],
    [`id=${NELSON.pmid}`, summary(NELSON)],
    ['handles/', (url) => handle(null, `https://exemple.org/${url.split('handles/')[1]}`)],
  ]);
  const waits = [];
  const resolver = createResolver({ fetch, ...quick, sleep: async (ms) => waits.push(ms) });
  const [item] = analyzeInput(`1. ${NELSON.text}\n2. ${HA.text}`, {}).items;
  const r = await resolver.resolveItem(item);
  assert.equal(ecit, 2);
  assert.ok(waits.includes(1500));
  assert.equal(r.pmid, NELSON.pmid);
  assert.equal(r.confidence, 'sûr');
});

test('« Tout ouvrir » n’ouvre que les références sûres', () => {
  assert.equal(isOpenable({ status: 'ok', confidence: 'sûr' }), true);
  assert.equal(isOpenable({ status: 'ok', confidence: 'à vérifier' }), false);
  assert.equal(isOpenable({ status: 'notfound', confidence: 'introuvable' }), false);
  assert.equal(isOpenable({ status: 'ok' }), true); // élément ordinaire (DOI, lien…)
});
