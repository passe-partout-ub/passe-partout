/**
 * Mode fantôme : tout passe par un seul adaptateur de stockage, qui n'écrit plus rien
 * sauf l'état du mode et les réglages (établissements choisis).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIVITY_KEYS, createStore, GHOST_KEY, KEPT_IN_GHOST } from '../../src/core/index.js';

/** Faux stockage (comme chrome.storage ou localStorage), avec la liste des écritures. */
function fakeBackend(initial = {}) {
  const data = new Map(Object.entries(initial));
  const writes = [];
  return {
    data,
    writes,
    get: async (key) => (data.has(key) ? data.get(key) : null),
    set: async (key, value) => {
      writes.push(key);
      data.set(key, value);
    },
    remove: async (key) => {
      writes.push(`-${key}`);
      data.delete(key);
    },
  };
}

const SETTINGS = { version: 2, chosen: true, proxies: [{ kind: 'establishment', id: 'u-bordeaux' }] };
const ENTRY = { at: '2026-12-03T09:00:00.000Z', title: 'Article', doi: '10.1111/bju.16637', url: 'https://doi.org/10.1111/bju.16637' };

test('mode normal : tout est enregistré', async () => {
  const backend = fakeBackend();
  const store = createStore(backend);
  assert.equal(await store.isGhost(), false);
  assert.equal(await store.set('history', [ENTRY]), true);
  assert.deepEqual(backend.data.get('history'), [ENTRY]);
  assert.deepEqual(await store.get('history'), [ENTRY]);
});

test('activation : l’historique existant est effacé définitivement, les réglages restent', async () => {
  const backend = fakeBackend({ settings: SETTINGS, history: [ENTRY], sites: [{ site: 'onlinelibrary.wiley.com', proxy: 'cnrs-insb', at: '2026-12-03T09:00:00.000Z' }] });
  const store = createStore(backend);
  await store.setGhost(true);
  assert.equal(backend.data.get(GHOST_KEY), true);
  assert.equal(backend.data.has('history'), false);
  // Les sites mémorisés disent ce que l'on lit : effacés eux aussi.
  assert.equal(backend.data.has('sites'), false);
  assert.deepEqual(backend.data.get('settings'), SETTINGS);
  // Le mode est enregistré AVANT l'effacement : aucune écriture ne peut se glisser entre les deux.
  assert.deepEqual(backend.writes, [GHOST_KEY, '-history', '-sites']);
});

test('mode fantôme : rien n’est écrit, sauf le mode et les réglages', async () => {
  const backend = fakeBackend({ settings: SETTINGS });
  const store = createStore(backend);
  await store.setGhost(true);
  backend.writes.length = 0;
  assert.equal(await store.set('history', [ENTRY]), false);
  assert.deepEqual(await store.get('history'), [ENTRY]); // en mémoire, le temps de la session
  // Une donnée future (dernier texte collé, titres, résultats…) est protégée d'office.
  for (const key of ['lastInput', 'titles', 'results', 'metadata']) {
    assert.equal(await store.set(key, 'quelque chose'), false, key);
    assert.equal(backend.data.has(key), false, key);
  }
  const next = { ...SETTINGS, proxies: [...SETTINGS.proxies, { kind: 'establishment', id: 'cnrs-insb' }] };
  assert.equal(await store.set('settings', next), true);
  assert.deepEqual(backend.writes, ['settings']);
  assert.deepEqual(KEPT_IN_GHOST, [GHOST_KEY, 'settings']);
  assert.ok(ACTIVITY_KEYS.includes('history'));
});

test('à la fermeture, ce qui était en mémoire disparaît', async () => {
  const backend = fakeBackend({ settings: SETTINGS });
  await createStore(backend).setGhost(true);
  const first = createStore(backend);
  await first.set('history', [ENTRY]);
  const reopened = createStore(backend); // nouvelle fenêtre : nouvelle mémoire
  assert.equal(await reopened.isGhost(), true);
  assert.equal(await reopened.get('history'), null);
});

test('désactivation : l’historique repart de zéro', async () => {
  const backend = fakeBackend({ settings: SETTINGS, history: [ENTRY] });
  const store = createStore(backend);
  await store.setGhost(true);
  await store.set('history', [ENTRY]);
  await store.setGhost(false);
  assert.equal(backend.data.has(GHOST_KEY), false);
  assert.equal(await store.get('history'), null);
  assert.equal(await store.set('history', [ENTRY]), true);
  assert.deepEqual(backend.data.get('history'), [ENTRY]);
});

test('le mode est partagé : activé dans la popup, respecté par le service worker', async () => {
  const backend = fakeBackend({ settings: SETTINGS });
  const popup = createStore(backend);
  const worker = createStore(backend);
  await popup.setGhost(true);
  assert.equal(await worker.set('history', [ENTRY]), false);
  assert.equal(backend.data.has('history'), false);
});
