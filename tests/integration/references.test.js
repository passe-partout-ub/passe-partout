/**
 * Tests d'intégration : références sans DOI, contre les vraies API (PubMed ECitMatch, Crossref).
 * À lancer à part (connexion Internet nécessaire) : npm run test:integration
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeInput, createResolver, extractCitation } from '../../src/core/index.js';
import { REFS } from '../fixtures-references.js';

const resolver = createResolver();

test('ECitMatch : cinq références d’urologie → les bons PMID et DOI, en une requête', async () => {
  const text = REFS.map((r, i) => `${i + 1}. ${r.text}`).join('\n');
  const { items } = analyzeInput(text, {});
  assert.equal(items.length, REFS.length);
  const results = await Promise.all(resolver.resolveItems(items));
  results.forEach((r, i) => {
    assert.equal(r.pmid, REFS[i].pmid, REFS[i].text);
    assert.equal(r.doi?.toLowerCase(), REFS[i].doi.toLowerCase(), REFS[i].text);
    assert.equal(r.confidence, 'sûr');
    assert.equal(r.via, 'pubmed');
  });
});

test('Crossref (query.bibliographic) : Nelson et al. 1994 → « sûr », bon DOI en tête', async () => {
  const [NELSON] = REFS;
  const candidates = await resolver.crossrefCandidates(extractCitation(NELSON.text));
  assert.ok(candidates.length >= 1);
  assert.equal(candidates[0].doi.toLowerCase(), NELSON.doi.toLowerCase());
  assert.equal(candidates[0].confidence, 'sûr');
});

test('autres styles (BJU Int, APA) : PubMed retrouve les mêmes articles', async () => {
  const { APA_STYLE, BJU_STYLE, STYLE_FIELDS } = await import('../fixtures-references.js');
  for (const [name, text] of [['BJU Int', BJU_STYLE.join('\n')], ['APA', APA_STYLE.join('\n')]]) {
    const { items, unrecognized } = analyzeInput(text, {});
    assert.equal(items.length, 3, name);
    assert.deepEqual(unrecognized, [], name);
    const results = await Promise.all(createResolver().resolveItems(items));
    results.forEach((r, i) => {
      assert.equal(r.pmid, STYLE_FIELDS[i].pmid, `${name} : ${items[i].label}`);
      assert.equal(r.confidence, 'sûr', `${name} : ${items[i].label}`);
    });
  }
});
