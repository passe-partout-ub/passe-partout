import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doiFromUrl, doiUrl, normalizeDoi } from '../../src/core/index.js';
import { ARTICLES, SCIENCEDIRECT_URL } from '../fixtures.js';

const { eurUrol, bjui, wju, jUrol, jUrolOld } = ARTICLES;

test('DOI nu et préfixes courants', () => {
  assert.equal(normalizeDoi(eurUrol.doi), eurUrol.doi);
  assert.equal(normalizeDoi(`doi:${eurUrol.doi}`), eurUrol.doi);
  assert.equal(normalizeDoi(`DOI: ${bjui.doi}`), bjui.doi);
  assert.equal(normalizeDoi(`https://doi.org/${wju.doi}`), wju.doi);
  assert.equal(normalizeDoi(`http://dx.doi.org/${jUrol.doi}`), jUrol.doi);
  assert.equal(normalizeDoi(`info:doi/${bjui.doi}`), bjui.doi);
});

test('DOI encodé en %2F', () => {
  assert.equal(normalizeDoi('10.1016%2Fj.eururo.2024.12.002'), eurUrol.doi);
  assert.equal(normalizeDoi('https://doi.org/10.1111%2Fbju.16637'), bjui.doi);
});

test('ponctuation finale retirée', () => {
  assert.equal(normalizeDoi(`${eurUrol.doi}.`), eurUrol.doi);
  assert.equal(normalizeDoi(`${bjui.doi},`), bjui.doi);
  assert.equal(normalizeDoi(`${bjui.doi};`), bjui.doi);
  assert.equal(normalizeDoi(`${bjui.doi}).`), bjui.doi);
  assert.equal(normalizeDoi(`${wju.doi}"`), wju.doi);
});

test('DOI à parenthèses (ancien Journal of Urology) : parenthèse appariée conservée', () => {
  assert.equal(normalizeDoi(jUrolOld.doi), jUrolOld.doi);
  assert.equal(normalizeDoi(`${jUrolOld.doi}.`), jUrolOld.doi);
  assert.equal(normalizeDoi(`${jUrolOld.doi})`), jUrolOld.doi);
  assert.equal(normalizeDoi(`${jUrolOld.doi}).`), jUrolOld.doi);
});

test('ce qui n’est pas un DOI', () => {
  assert.equal(normalizeDoi('10.1016'), null);
  assert.equal(normalizeDoi('10.12/abc'), null);
  assert.equal(normalizeDoi('bonjour'), null);
  assert.equal(normalizeDoi(''), null);
  assert.equal(normalizeDoi(undefined), null);
});

test('DOI trouvé dans une URL d’éditeur', () => {
  assert.equal(doiFromUrl(new URL(`https://onlinelibrary.wiley.com/doi/full/${bjui.doi}`)), bjui.doi);
  assert.equal(doiFromUrl(new URL(`https://onlinelibrary.wiley.com/doi/epdf/${bjui.doi}`)), bjui.doi);
  assert.equal(doiFromUrl(new URL(`https://onlinelibrary.wiley.com/doi/${bjui.doi}/full`)), bjui.doi);
  assert.equal(doiFromUrl(new URL(`https://link.springer.com/article/${wju.doi}`)), wju.doi);
  assert.equal(doiFromUrl(new URL(`https://link.springer.com/content/pdf/${wju.doi}.pdf`)), wju.doi);
  assert.equal(doiFromUrl(new URL(`https://www.auajournals.org/doi/${jUrol.doi}`)), jUrol.doi);
  assert.equal(doiFromUrl(new URL(`https://doi.org/${jUrolOld.doi}`)), jUrolOld.doi);
  assert.equal(doiFromUrl(new URL(`https://example.org/resolver?doi=${encodeURIComponent(bjui.doi)}`)), bjui.doi);
  assert.equal(doiFromUrl(new URL(SCIENCEDIRECT_URL)), null);
});

test('lien doi.org propre', () => {
  assert.equal(doiUrl(jUrolOld.doi), 'https://doi.org/10.1016/s0022-5347(17)31673-7');
  assert.equal(doiUrl(bjui.doi), 'https://doi.org/10.1111/bju.16637');
});
