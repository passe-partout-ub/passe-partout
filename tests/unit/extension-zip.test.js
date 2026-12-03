/**
 * Le zip de l'extension envoyé au Chrome Web Store ne contient aucune trace de GoatCounter
 * (ni le nom, ni le module stats.js de la version web). Le build refuse d'ailleurs de le produire.
 * Ce test lit le vrai zip : lancez d'abord « node scripts/build.mjs » (la CI le fait avant les tests).
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { trackingTraces } from '../../scripts/lib/no-tracking.mjs';
import { createZip, readZip } from '../../scripts/lib/zip.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const zipPath = join(root, 'dist', `passe-partout-${version}.zip`);

test('lecture d’un zip : mêmes fichiers, mêmes contenus (compressés ou non)', () => {
  const files = [
    { name: 'manifest.json', data: Buffer.from('{"name":"Passe-Partout"}') },
    { name: 'core/long.js', data: Buffer.from('export const x = 1;\n'.repeat(200)) },
    { name: 'ui/accents.txt', data: Buffer.from('Références, établissement, à vérifier') },
  ];
  assert.deepEqual(
    readZip(createZip(files)).map((e) => ({ name: e.name, data: e.data.toString('utf8') })),
    files.map((f) => ({ name: f.name, data: f.data.toString('utf8') })),
  );
});

test('le contrôle repère une trace de GoatCounter, dans un nom ou dans un contenu', () => {
  const traces = trackingTraces([
    { name: 'popup.js', data: Buffer.from("fetch('https://passe-partout-ub.goatcounter.com/count?p=/')") },
    { name: 'stats.js', data: Buffer.from('export {};') },
    { name: 'background.js', data: Buffer.from('chrome.runtime.onInstalled') },
  ]);
  assert.deepEqual(traces.map((t) => t.name), ['popup.js', 'stats.js']);
});

test(`le zip du Store (passe-partout-${version}.zip) ne contient aucune trace de GoatCounter`, () => {
  assert.ok(existsSync(zipPath), `${zipPath} introuvable : lancez d'abord « node scripts/build.mjs ».`);
  const entries = readZip(readFileSync(zipPath));
  const names = entries.map((e) => e.name);
  assert.ok(names.includes('manifest.json'));
  assert.ok(names.includes('background.js'));
  assert.equal(JSON.parse(entries.find((e) => e.name === 'manifest.json').data.toString('utf8')).version, version);
  assert.deepEqual(trackingTraces(entries), []);
});
