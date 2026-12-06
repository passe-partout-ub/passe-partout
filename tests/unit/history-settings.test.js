import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addCustomProxy,
  addEstablishment,
  addToHistory,
  chosenProxies,
  cleanLink,
  entryDetails,
  entryTitle,
  HISTORY_MAX,
  makeEntry,
  markProxyUsed,
  moveProxy,
  normalizeSettings,
  parseInput,
  placeProxy,
  proxyLoginUrl,
  removeProxy,
  reopenUrl,
  sanitizeHistory,
  settingsFromEtabParam,
  suggestHostSuffix,
  validateProxy,
} from '../../src/core/index.js';
import { CATALOG, UB } from '../catalog.js';
import { ARTICLES, SCIENCEDIRECT_URL } from '../fixtures.js';

const { bjui, eurUrol } = ARTICLES;
const entry = (i) => ({ at: new Date(2026, 0, 1, 0, i).toISOString(), url: `https://example.org/${i}`, proxy: true, title: null, doi: null, pmid: null });
const ids = (s) => s.proxies.map((p) => p.id);

// ---------- Historique ----------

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

test('historique : entrée d’un lien proxifié = lien d’origine, rouvert via le premier proxy', () => {
  const [item] = parseInput('https://www-sciencedirect-com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126', { proxies: [UB], own: [UB] }).items;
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
});

test('historique abîmé : entrées invalides écartées', () => {
  assert.deepEqual(sanitizeHistory(null), []);
  assert.equal(sanitizeHistory([entry(1), { foo: 1 }, null, 'x']).length, 1);
});

// ---------- Réglages ----------

test('réglages absents : UB présélectionnée, écran de choix à afficher', () => {
  const s = normalizeSettings(undefined, CATALOG);
  assert.equal(s.version, 2);
  assert.equal(s.chosen, false);
  assert.deepEqual(ids(s), ['u-bordeaux']);
  assert.equal(chosenProxies(s, CATALOG)[0].template, 'https://docelec.u-bordeaux.fr/login?url={url}');
});

test('réglages de la version 1 (préréglage UB) : convertis, sans revoir l’écran de choix', () => {
  const v1 = {
    version: 1,
    activeProxyId: 'ub',
    proxies: [{ id: 'ub', name: 'Université de Bordeaux', template: 'https://docelec.u-bordeaux.fr/login?url={url}', hostSuffix: 'docelec.u-bordeaux.fr', loginUrl: '' }],
  };
  const s = normalizeSettings(v1, CATALOG);
  assert.equal(s.chosen, true);
  assert.deepEqual(s.proxies, [{ kind: 'establishment', id: 'u-bordeaux' }]);
});

test('réglages de la version 1 avec un proxy personnalisé actif : il passe en premier', () => {
  const v1 = {
    version: 1,
    activeProxyId: 'p2',
    proxies: [
      { id: 'ub', name: 'UB', template: 'http://docelec.u-bordeaux.fr/login?url={url}', hostSuffix: 'docelec.u-bordeaux.fr' },
      { id: 'p2', name: 'Mon labo', template: 'https://proxy.example.org/login?url={url}', hostSuffix: 'proxy.example.org' },
    ],
  };
  const s = normalizeSettings(v1, CATALOG);
  assert.deepEqual(
    s.proxies.map((p) => `${p.kind}:${p.id}`),
    ['custom:p2', 'establishment:u-bordeaux'],
  );
});

test('réglages : établissements inconnus écartés, doublons retirés', () => {
  const s = normalizeSettings(
    { version: 2, chosen: true, proxies: [{ kind: 'establishment', id: 'inconnu' }, { kind: 'establishment', id: 'amu' }, { kind: 'establishment', id: 'amu' }] },
    CATALOG,
  );
  assert.deepEqual(ids(s), ['amu']);
});

test('lien prêt à l’emploi ?etab= : un ou plusieurs établissements, enregistrés', () => {
  assert.deepEqual(ids(settingsFromEtabParam('u-bordeaux', CATALOG, null)), ['u-bordeaux']);
  const two = settingsFromEtabParam('u-bordeaux, cnrs-insb,inconnu', CATALOG, null);
  assert.equal(two.chosen, true);
  assert.deepEqual(ids(two), ['u-bordeaux', 'cnrs-insb']);
  assert.equal(settingsFromEtabParam('inconnu', CATALOG, null), null);
  assert.equal(settingsFromEtabParam('', CATALOG, null), null);
});

test('ordre de priorité : ajouter, monter, descendre, glisser, retirer', () => {
  let s = normalizeSettings({ version: 2, chosen: true, proxies: [{ kind: 'establishment', id: 'u-bordeaux' }] }, CATALOG);
  s = addEstablishment(s, 'cnrs-insb');
  s = addEstablishment(s, 'amu');
  s = addEstablishment(s, 'amu');
  assert.deepEqual(ids(s), ['u-bordeaux', 'cnrs-insb', 'amu']);
  s = moveProxy(s, 'amu', -1);
  assert.deepEqual(ids(s), ['u-bordeaux', 'amu', 'cnrs-insb']);
  s = moveProxy(s, 'u-bordeaux', -1);
  assert.deepEqual(ids(s), ['u-bordeaux', 'amu', 'cnrs-insb']);
  s = placeProxy(s, 'cnrs-insb', 0);
  assert.deepEqual(ids(s), ['cnrs-insb', 'u-bordeaux', 'amu']);
  s = removeProxy(s, 'amu');
  s = removeProxy(s, 'u-bordeaux');
  assert.deepEqual(ids(s), ['cnrs-insb']);
  assert.deepEqual(ids(removeProxy(s, 'cnrs-insb')), ['cnrs-insb']); // jamais de liste vide
});

test('proxy personnalisé : ajouté en fin de liste, utilisable', () => {
  let s = normalizeSettings(undefined, CATALOG);
  s = addCustomProxy(s, { name: 'Mon labo', template: 'https://proxy.example.org/login?url={url}', hostSuffix: 'Proxy.Example.org' });
  const [, custom] = chosenProxies(s, CATALOG);
  assert.equal(custom.kind, 'custom');
  assert.equal(custom.hostSuffix, 'proxy.example.org');
  assert.equal(custom.loginUrl, 'https://proxy.example.org/login');
});

test('première utilisation d’un proxy : signalée une seule fois', () => {
  const s = normalizeSettings(undefined, CATALOG);
  const first = markProxyUsed(s, 'u-bordeaux');
  assert.equal(first.firstUse, true);
  assert.equal(markProxyUsed(first.settings, 'u-bordeaux').firstUse, false);
});

test('validation d’un proxy personnalisé', () => {
  assert.deepEqual(validateProxy({ name: 'X', template: 'https://ezproxy.example.org/login?url={url}', hostSuffix: 'ezproxy.example.org' }), {});
  const errors = validateProxy({ name: '', template: 'docelec/login', hostSuffix: 'x', loginUrl: 'ftp://x' });
  assert.deepEqual(Object.keys(errors).sort(), ['hostSuffix', 'loginUrl', 'name', 'template']);
  assert.ok(validateProxy({ name: 'X', template: 'https://e.org/login?url={url}&a=1', hostSuffix: 'e.org' }).template);
  assert.ok(validateProxy({ name: 'X', template: 'https://e.org/login?url={url}{qurl}', hostSuffix: 'e.org' }).template);
  assert.equal(suggestHostSuffix('https://login.ezproxy.example.org/login?url={url}'), 'ezproxy.example.org');
});

test('page de connexion du proxy', () => {
  assert.equal(proxyLoginUrl(UB), 'https://docelec.u-bordeaux.fr/login');
  assert.equal(proxyLoginUrl({ template: 'https://go.openathens.net/redirector/x.fr?url={qurl}', system: 'OpenAthens' }), null);
});
