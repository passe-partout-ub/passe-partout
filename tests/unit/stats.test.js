/**
 * Mesure d'audience (version web uniquement) : chemins fixes, aucune donnée personnelle,
 * jamais bloquante, et absente de l'extension.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { countUrl, createStats, GOATCOUNTER_CODE, trackingAllowed } from '../../src/web/stats.js';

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

test('désactivée sans code, ou si le navigateur demande de ne pas être suivi', () => {
  assert.equal(GOATCOUNTER_CODE === '' || /^[a-z0-9-]+$/.test(GOATCOUNTER_CODE), true);
  assert.equal(createStats({ code: '', nav: {}, win: {} }).enabled, false);
  assert.equal(trackingAllowed({ doNotTrack: '1' }, {}), false);
  assert.equal(trackingAllowed({ globalPrivacyControl: true }, {}), false);
  assert.equal(createStats({ code: 'passe-partout-ub', nav: { doNotTrack: '1' }, win: {} }).enabled, false);
});

test('envoi sans cookie ni référent ; un blocage ne gêne rien', async () => {
  const calls = [];
  const stats = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, fetchFn: async (url, options) => calls.push({ url, options }) });
  assert.equal(stats.page(), true);
  assert.equal(stats.event('article-ouvert'), true);
  assert.equal(stats.event('https://exemple.org/article'), false);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].options.credentials, 'omit');
  assert.equal(calls[0].options.referrerPolicy, 'no-referrer');
  // Bloqueur de publicité : l'appel échoue (synchrone ou non), sans exception ni attente.
  const blocked = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, fetchFn: () => Promise.reject(new TypeError('Failed to fetch')) });
  assert.doesNotThrow(() => blocked.event('article-ouvert'));
  const throwing = createStats({ code: 'passe-partout-ub', nav: {}, win: {}, fetchFn: () => { throw new Error('bloqué'); } });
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
