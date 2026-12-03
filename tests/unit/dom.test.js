/**
 * Affichage : jamais de « null » écrit à l'écran. replaceChildren convertit null en texte ;
 * tout passe donc par setChildren (src/ui/dom.js), qui ignore les éléments absents.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { setChildren } from '../../src/ui/dom.js';

const root = fileURLToPath(new URL('../../', import.meta.url));

test('setChildren ignore null, undefined et false, même dans des listes', () => {
  const node = { replaceChildren: (...args) => (node.args = args) };
  setChildren(node, 'a', null, false, ['b', [null, 'c']], undefined, 0);
  assert.deepEqual(node.args, ['a', 'b', 'c', 0]);
  setChildren(node);
  assert.deepEqual(node.args, []);
});

test('aucun appel direct à replaceChildren hors de dom.js', () => {
  const scan = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      return statSync(full).isDirectory() ? scan(full) : [full];
    });
  for (const file of scan(join(root, 'src')).filter((f) => f.endsWith('.js'))) {
    const rel = relative(root, file).split('\\').join('/');
    if (rel === 'src/ui/dom.js') continue;
    assert.doesNotMatch(readFileSync(file, 'utf8'), /\.replaceChildren\(/, rel);
  }
});
