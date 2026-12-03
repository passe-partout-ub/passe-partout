/**
 * Mode fantôme : un seul point d'enregistrement, et l'ouverture en navigation privée de l'extension.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const scan = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? scan(full) : [full];
  });
const sources = (dir) => scan(join(root, dir)).filter((f) => f.endsWith('.js'));
const rel = (f) => relative(root, f).split('\\').join('/');

test('un seul point d’enregistrement : aucun fichier n’écrit directement dans chrome.storage', () => {
  for (const file of sources('src')) {
    const text = readFileSync(file, 'utf8');
    const direct = text.match(/storage\.(?:local|sync)\.(?:set|remove|clear)\(|settingsArea\.(?:set|remove)\(/g) ?? [];
    // Seule exception : l'adaptateur de l'extension. (chrome.storage.session reste en mémoire : jamais sur le disque.)
    if (rel(file) === 'src/extension/storage.js') continue;
    assert.deepEqual(direct, [], rel(file));
  }
});

test('un seul point d’enregistrement : l’historique et les réglages de la version web passent par l’adaptateur', () => {
  const platform = readFileSync(join(root, 'src/web/platform.js'), 'utf8');
  assert.match(platform, /createStore\(/);
  assert.doesNotMatch(platform, /writeJson\((?:SETTINGS_KEY|HISTORY_KEY)/);
  // Le code (sans les commentaires) de l'interface et de la logique commune ne touche jamais au stockage.
  const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const file of [...sources('src/ui'), ...sources('src/core')]) {
    assert.doesNotMatch(code(readFileSync(file, 'utf8')), /localStorage|chrome\.storage/, rel(file));
  }
});

// L'adaptateur de l'extension s'importe depuis le dossier construit (ses imports visent dist/extension/core).
const built = join(root, 'dist/extension/storage.js');

/** Faux « chrome » : fenêtres, onglets et autorisation en navigation privée. */
function fakeChrome({ allowed = false, incognitoWindow = false, blocked = false } = {}) {
  const calls = [];
  return {
    calls,
    storage: { local: {}, sync: {} },
    extension: { isAllowedIncognitoAccess: async () => allowed },
    windows: {
      getAll: async () => [{ id: 1, incognito: false }, ...(incognitoWindow ? [{ id: 2, incognito: true }] : [])],
      create: async (props) => {
        calls.push(['windows.create', props]);
        if (blocked) throw new Error('Incognito mode is disabled.');
        return { id: 3 };
      },
      update: async (id, props) => calls.push(['windows.update', id, props]),
    },
    tabs: { create: async (props) => calls.push(['tabs.create', props]) },
  };
}

test('extension : les articles s’ouvrent dans une fenêtre de navigation privée', async () => {
  assert.ok(existsSync(built), 'lancez d’abord « node scripts/build.mjs »');
  globalThis.chrome = fakeChrome();
  const { openPrivate } = await import(pathToFileURL(built).href);

  assert.equal(await openPrivate(['https://a.example/1', 'https://a.example/2']), 'private');
  assert.deepEqual(globalThis.chrome.calls, [['windows.create', { url: ['https://a.example/1', 'https://a.example/2'], incognito: true, focused: true }]]);

  // Autorisée en navigation privée : les onglets rejoignent la fenêtre privée déjà ouverte.
  globalThis.chrome = fakeChrome({ allowed: true, incognitoWindow: true });
  assert.equal(await openPrivate(['https://a.example/1']), 'private');
  assert.deepEqual(globalThis.chrome.calls[0], ['tabs.create', { windowId: 2, url: 'https://a.example/1', active: true }]);

  // Navigation privée interdite (règle de l'ordinateur) : on le signale, l'interface propose d'ouvrir normalement.
  globalThis.chrome = fakeChrome({ blocked: true });
  assert.equal(await openPrivate(['https://a.example/1']), 'private-blocked');
  delete globalThis.chrome;
});
