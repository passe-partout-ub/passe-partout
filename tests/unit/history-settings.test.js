import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  activeProxy,
  addToHistory,
  cleanLink,
  DEFAULT_PROXY,
  entryDetails,
  entryTitle,
  HISTORY_MAX,
  loginUrlFor,
  makeEntry,
  normalizeSettings,
  parseInput,
  reopenUrl,
  sanitizeHistory,
  suggestHostSuffix,
  validateProxy,
} from '../../src/core/index.js';
import { ARTICLES, SCIENCEDIRECT_URL } from '../fixtures.js';

const UB = DEFAULT_PROXY;
const { bjui, eurUrol } = ARTICLES;
const entry = (i) => ({ at: new Date(2026, 0, 1, 0, i).toISOString(), url: `https://example.org/${i}`, proxy: true, title: null, doi: null, pmid: null });

test('historique : 100 entrées au maximum, la plus récente en tête', () => {
  let history = [];
  for (let i = 0; i < HISTORY_MAX + 20; i += 1) history = addToHistory(history, entry(i));
  assert.equal(history.length, HISTORY_MAX);
  assert.equal(history[0].url, `https://example.org/${HISTORY_MAX + 19}`);
});

test('historique : rouvrir un article le remonte sans doublon', () => {
  const a = { ...entry(1), doi: bjui.doi };
  const b = { ...entry(2), doi: eurUrol.doi };
  const again = { ...entry(3), doi: bjui.doi.toUpperCase() };
  const history = addToHistory(addToHistory([a], b), again);
  assert.deepEqual(history.map((e) => e.doi), [bjui.doi.toUpperCase(), eurUrol.doi]);
});

test('historique : entrée d’un lien proxifié = lien d’origine, rouvert via le proxy actif', () => {
  const [item] = parseInput('https://www-sciencedirect-com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126', { proxies: [UB] }).items;
  const e = makeEntry(item, { status: 'proxied', url: item.url, proxy: false });
  assert.equal(e.url, SCIENCEDIRECT_URL);
  assert.equal(e.proxy, true);
  assert.equal(reopenUrl(e, UB), `https://docelec.u-bordeaux.fr/login?url=${SCIENCEDIRECT_URL}`);
});

test('historique : titre, détails et lien propre', () => {
  const withTitle = { ...entry(1), title: 'Un titre', doi: bjui.doi, pmid: bjui.pmid };
  assert.equal(entryTitle(withTitle), 'Un titre');
  assert.equal(entryDetails(withTitle), `DOI ${bjui.doi} · PMID ${bjui.pmid}`);
  assert.equal(cleanLink(withTitle), `https://doi.org/${bjui.doi}`);
  assert.equal(entryTitle({ ...entry(1), pmid: bjui.pmid }), `PMID ${bjui.pmid}`);
  assert.equal(entryTitle(entry(4)), 'example.org');
  assert.equal(cleanLink(entry(4)), 'https://example.org/4');
});

test('historique abîmé : entrées invalides écartées', () => {
  assert.deepEqual(sanitizeHistory(null), []);
  assert.equal(sanitizeHistory([entry(1), { foo: 1 }, null, 'x']).length, 1);
});

test('réglages : préréglage UB par défaut', () => {
  const s = normalizeSettings(undefined);
  assert.equal(s.proxies.length, 1);
  assert.equal(activeProxy(s).template, UB.template);
  assert.equal(normalizeSettings({ proxies: [{ name: '', template: 'x' }] }).proxies[0].id, 'ub');
});

test('réglages : proxy actif conservé, sinon le premier', () => {
  const other = { id: 'b', name: 'Autre', template: 'https://ezproxy.example.org/login?url={url}', hostSuffix: 'ezproxy.example.org' };
  assert.equal(activeProxy(normalizeSettings({ proxies: [UB, other], activeProxyId: 'b' })).id, 'b');
  assert.equal(activeProxy(normalizeSettings({ proxies: [UB, other], activeProxyId: 'zz' })).id, 'ub');
});

test('réglages : validation d’un proxy', () => {
  assert.deepEqual(validateProxy(UB), {});
  const errors = validateProxy({ name: '', template: 'docelec/login', hostSuffix: 'x', loginUrl: 'ftp://x' });
  assert.deepEqual(Object.keys(errors).sort(), ['hostSuffix', 'loginUrl', 'name', 'template']);
  assert.equal(suggestHostSuffix('https://login.ezproxy.example.org/login?url={url}'), 'ezproxy.example.org');
});

test('page de connexion du proxy', () => {
  assert.equal(loginUrlFor(UB), 'https://docelec.u-bordeaux.fr/login');
  assert.equal(loginUrlFor({ template: 'https://ezproxy.example.org/login?url={url}' }), 'https://ezproxy.example.org/login');
  assert.equal(loginUrlFor({ template: 'https://go.example.org/redirect?url={qurl}' }), null);
});
