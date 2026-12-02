/**
 * Lien direct et partage (version web) : ?url=, ?text=, ?title= ; share_target du manifeste PWA.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseInput, sharedInputFromParams, withoutShareParams } from '../../src/core/index.js';
import { KNOWN } from '../catalog.js';
import { ARTICLES } from '../fixtures.js';

const { bjui, jUrol } = ARTICLES;
const params = (query) => new URLSearchParams(query);
const itemsOf = (text) => parseInput(text, { proxies: KNOWN }).items;

test('?url= encodé : un DOI, un lien, un PMID', () => {
  assert.equal(sharedInputFromParams(params(`url=${encodeURIComponent(bjui.doi)}`)), bjui.doi);
  const link = `https://pubmed.ncbi.nlm.nih.gov/${jUrol.pmid}/`;
  assert.equal(sharedInputFromParams(params(`etab=u-bordeaux&url=${encodeURIComponent(link)}`)), link);
  assert.deepEqual(itemsOf(sharedInputFromParams(params('url=PMID%3A%2039740108'))).map((i) => i.pmid), [jUrol.pmid]);
});

test('partage Android : titre, texte et lien (souvent en double) → un seul élément', () => {
  const link = `https://onlinelibrary.wiley.com/doi/${bjui.doi}`;
  const text = sharedInputFromParams(params(`title=${encodeURIComponent('Article BJUI')}&text=${encodeURIComponent(link)}&url=${encodeURIComponent(link)}`));
  assert.equal(itemsOf(text).length, 1);
});

test('lien au milieu d’une phrase (WhatsApp, mail)', () => {
  const sentence = `Regarde cet article https://doi.org/${bjui.doi} il est super !`;
  const text = sharedInputFromParams(params(`text=${encodeURIComponent(sentence)}`));
  assert.deepEqual(itemsOf(text).map((i) => i.doi), [bjui.doi]);
});

test('rien à partager', () => {
  assert.equal(sharedInputFromParams(params('')), null);
  assert.equal(sharedInputFromParams(params('etab=u-bordeaux')), null);
  assert.equal(sharedInputFromParams(params('url=&text=%20')), null);
});

test('l’adresse est nettoyée (on garde ?etab=) pour ne pas rouvrir l’article au retour', () => {
  assert.equal(
    withoutShareParams('https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux&url=10.1111%2Fbju.16637&title=x'),
    'https://passe-partout-ub.github.io/passe-partout/?etab=u-bordeaux',
  );
  assert.equal(withoutShareParams('https://passe-partout-ub.github.io/passe-partout/?text=abc'), 'https://passe-partout-ub.github.io/passe-partout/');
});

test('manifeste PWA : share_target en GET avec title, text et url', () => {
  const manifest = JSON.parse(readFileSync(new URL('../../src/web/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.share_target.method, 'GET');
  assert.equal(manifest.share_target.action, './');
  assert.deepEqual(manifest.share_target.params, { title: 'title', text: 'text', url: 'url' });
});
