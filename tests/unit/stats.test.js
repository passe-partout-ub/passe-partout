/**
 * Mesure d'audience (version web uniquement) : chemins fixes, aucune donnée personnelle,
 * jamais bloquante, et absente de l'extension.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { countUrl, createStats, GOATCOUNTER_CODE, OPT_OUT_KEY, trackingAllowed } from '../../src/web/stats.js';

const root = fileURLToPath(new URL('../../', import.meta.url));

test('seuls les chemins fixes sont envoyés', () => {
  const visit = new URL(countUrl('passe-partout-ub', '/', false));
  assert.equal(visit.origin, 'https://passe-partout-ub.goatcounter.com');
  assert.equal(visit.pathname, '/count');
  assert.equal(visit.searchParams.get('p'), '/');
  assert.equal(visit.searchParams.get('e'), null);
  assert.deepEqual([...visit.searchParams.keys()].sort(), ['p', 'rnd']);
  assert.equal(new URL(countUrl('passe-partout-ub', 'article-ouvert', true)).searchParams.get('e'), 'true');
  assert.equal(new URL(countUrl('passe-partout-ub', 'etab/u-bordeaux', true)).searchParams.get('p'), 'etab/u-bordeaux');
});

test('jamais de paramètre d’URL, de lien, de DOI, de PMID ni de texte', () => {
  for (const bad of ['/?url=10.1111%2Fbju.16637', '/?etab=u-bordeaux', 'https://onlinelibrary.wiley.com/doi/10.1111/bju.16637', '10.1111/bju.16637', 'PMID: 39725555', 'etab/../x', 'etab/U-BORDEAUX?x=1', 'Texte collé']) {
    assert.equal(countUrl('passe-partout-ub', bad, true), null, bad);
  }
  assert.equal(countUrl('code invalide', '/', false), null);
});

/** Faux localStorage ; « broken » simule un stockage interdit. */
function fakeStorage({ broken = false } = {}) {
  const data = new Map();
  const guard = () => {
    if (broken) throw new Error('SecurityError');
  };
  return {
    data,
    getItem: (k) => (guard(), data.has(k) ? data.get(k) : null),
    setItem: (k, v) => (guard(), data.set(k, String(v))),
    removeItem: (k) => (guard(), data.delete(k)),
  };
}

const recorder = () => {
  const calls = [];
  const fetchFn = async (url, options) => calls.push({ url, options, p: new URL(url).searchParams.get('p') });
  return { calls, fetchFn };
};

test('code du site : passe-partout-ub, autorisé par la CSP de la page', () => {
  assert.equal(GOATCOUNTER_CODE, 'passe-partout-ub');
  const html = readFileSync(join(root, 'src/web/index.html'), 'utf8');
  const connect = html.match(/connect-src ([^;"]+)/)[1].split(/\s+/);
  assert.ok(connect.includes(new URL(countUrl(GOATCOUNTER_CODE, '/', false)).origin), connect.join(' '));
  assert.doesNotMatch(html, /count\.js/); // pas de script GoatCounter : appel direct
});

test('désactivée sans code, ou si le navigateur demande de ne pas être suivi', () => {
  assert.equal(createStats({ code: '', nav: {}, win: {}, storage: fakeStorage() }).enabled, false);
  assert.equal(trackingAllowed({ doNotTrack: '1' }, {}), false);
  assert.equal(trackingAllowed({ globalPrivacyControl: true }, {}), false);
  const dnt = createStats({ code: 'passe-partout-ub', nav: { doNotTrack: '1' }, win: {}, storage: fakeStorage() });
  assert.equal(dnt.enabled, false);
  assert.equal(dnt.browserRefuses, true);
});

test('interrupteur des Réglages : activé par défaut ; désactivé, plus aucun appel', () => {
  const storage = fakeStorage();
  const { calls, fetchFn } = recorder();
  const stats = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage, fetchFn });
  assert.equal(stats.enabled, true);
  assert.equal(stats.optedOut(), false);
  stats.setEnabled(false);
  assert.equal(storage.data.get(OPT_OUT_KEY), 'off');
  assert.equal(stats.page(), false);
  assert.equal(stats.event('article-ouvert'), false);
  assert.equal(stats.establishment('u-bordeaux'), false);
  assert.equal(calls.length, 0);
  // Choix gardé : une nouvelle visite (nouvelle page) ne compte rien non plus.
  assert.equal(createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage, fetchFn }).page(), false);
  stats.setEnabled(true);
  assert.equal(storage.data.has(OPT_OUT_KEY), false);
  assert.equal(stats.page(), true);
  assert.equal(calls.length, 1);
});

test('stockage interdit : le choix « désactivée » vaut quand même pour la page ouverte', () => {
  const { calls, fetchFn } = recorder();
  const stats = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage: fakeStorage({ broken: true }), fetchFn });
  assert.equal(stats.page(), true);
  stats.setEnabled(false);
  assert.equal(stats.page(), false);
  assert.equal(calls.length, 1);
});

test('établissement principal : une fois par visite', () => {
  const { calls, fetchFn } = recorder();
  const stats = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage: fakeStorage(), fetchFn });
  assert.equal(stats.establishment('u-bordeaux'), true);
  assert.equal(stats.establishment('u-bordeaux'), false);
  assert.equal(stats.establishment('cnrs-insb'), false);
  assert.deepEqual(calls.map((c) => c.p), ['etab/u-bordeaux']);
  assert.equal(new URL(calls[0].url).searchParams.get('e'), 'true');
  // Proxy personnalisé : « etab/perso », jamais son nom ni son adresse.
  const other = recorder();
  createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage: fakeStorage(), fetchFn: other.fetchFn }).establishment('perso');
  assert.deepEqual(other.calls.map((c) => c.p), ['etab/perso']);
  assert.equal(createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage: fakeStorage(), fetchFn }).establishment('Proxy de mon labo'), false);
});

test('mode fantôme : aucun appel tant qu’il est actif', () => {
  const { calls, fetchFn } = recorder();
  const stats = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage: fakeStorage(), fetchFn });
  stats.setGhost(true);
  assert.equal(stats.enabled, false);
  assert.equal(stats.page(), false);
  assert.equal(stats.event('article-ouvert'), false);
  assert.equal(stats.establishment('u-bordeaux'), false);
  stats.setGhost(false);
  assert.equal(stats.establishment('u-bordeaux'), true); // pas encore envoyé pendant le mode fantôme
  assert.equal(calls.length, 1);
});

test('envoi sans cookie ni référent ; un blocage ne gêne rien', async () => {
  const calls = [];
  const stats = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage: fakeStorage(), fetchFn: async (url, options) => calls.push({ url, options }) });
  assert.equal(stats.page(), true);
  assert.equal(stats.event('article-ouvert'), true);
  assert.equal(stats.event('https://exemple.org/article'), false);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].options.credentials, 'omit');
  assert.equal(calls[0].options.referrerPolicy, 'no-referrer');
  // Bloqueur de publicité : l'appel échoue (synchrone ou non), sans exception ni attente.
  const blocked = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage: fakeStorage(), fetchFn: () => Promise.reject(new TypeError('Failed to fetch')) });
  assert.doesNotThrow(() => blocked.event('article-ouvert'));
  const throwing = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, storage: fakeStorage(), fetchFn: () => { throw new Error('bloqué'); } });
  assert.doesNotThrow(() => throwing.page());
});

test('l’extension ne contient aucune mesure d’audience', () => {
  const scan = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      return statSync(full).isDirectory() ? scan(full) : [full];
    });
  // L'extension est construite à partir de src/extension, src/ui et src/core (voir scripts/build.mjs).
  for (const dir of ['src/extension', 'src/ui', 'src/core']) {
    for (const file of scan(join(root, dir))) {
      assert.doesNotMatch(readFileSync(file, 'utf8'), /goatcounter|stats\.js/i, file);
    }
  }
});
