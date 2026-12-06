/**
 * Reconnaissance des pages « site non autorisé » (needhost d'EZproxy), en anglais et en français,
 * et pièges qui ne doivent jamais déclencher la bascule.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { detectNotAuthorized, isProxyAccessRequest } from '../../src/core/index.js';

const DIR = new URL('../fixtures/pages/', import.meta.url);

/** Ce que voit le script de l'extension : titre, texte visible, présence d'un champ de mot de passe. */
function pageFrom(html) {
  const title = (html.match(/<title>([^<]*)<\/title>/i) || [])[1] ?? '';
  const text = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|title)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ');
  return { title, text, hasPasswordField: /<input[^>]+type=["']?password/i.test(html) };
}

const files = readdirSync(DIR).filter((f) => f.endsWith('.html'));
const load = (f) => pageFrom(readFileSync(new URL(f, DIR), 'utf8'));

test('les exemples existent', () => {
  assert.ok(files.filter((f) => f.startsWith('en-')).length >= 3);
  assert.ok(files.filter((f) => f.startsWith('fr-')).length >= 2);
  assert.ok(files.filter((f) => f.startsWith('piege-')).length >= 3);
});

for (const f of files.filter((x) => x.startsWith('en-') || x.startsWith('fr-'))) {
  test(`reconnue comme « site non autorisé » : ${f}`, () => {
    const r = detectNotAuthorized(load(f));
    assert.equal(r.match, true, JSON.stringify(r));
  });
}

for (const f of files.filter((x) => x.startsWith('piege-'))) {
  test(`jamais de bascule : ${f}`, () => {
    assert.equal(detectNotAuthorized(load(f)).match, false);
  });
}

test('seules les demandes d’accès au proxy sont examinées', () => {
  assert.equal(isProxyAccessRequest('https://login.docelec.u-bordeaux.fr/login?qurl=ezp.2aHR0cHM6Ly93d3cuc2NpZW5jZWRpcmVjdC5jb20v'), true);
  assert.equal(isProxyAccessRequest('https://insb.bib.cnrs.fr/login?url=https://www.sciencedirect.com/'), true);
  assert.equal(isProxyAccessRequest('https://www-sciencedirect-com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126'), false);
  assert.equal(isProxyAccessRequest('https://docelec.u-bordeaux.fr/login'), false);
});
