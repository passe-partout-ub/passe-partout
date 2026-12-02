/**
 * Scripts : vérification des proxys (adresse appelée, classement) et liste lisible des établissements.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderHtml, renderMarkdown } from '../../scripts/liste-etablissements.mjs';
import { classify, probeUrl } from '../../scripts/verifier-proxys.mjs';
import { CATALOG, DATA } from '../catalog.js';

test('vérification : page de connexion appelée, sans le paramètre', () => {
  assert.equal(probeUrl(CATALOG.get('u-bordeaux')), 'https://docelec.u-bordeaux.fr/login');
  assert.equal(probeUrl(CATALOG.get('univ-lorraine')), 'https://login.bases-doc.univ-lorraine.fr/login');
  assert.equal(probeUrl(CATALOG.get('univ-tln')), 'http://ezproxy.univ-tln.fr:2048/login');
  // OpenAthens exige une adresse : on lui passe https://doi.org/, inoffensif.
  assert.equal(probeUrl(CATALOG.get('univ-antilles')), 'https://go.openathens.net/redirector/univ-antilles.fr?url=https%3A%2F%2Fdoi.org%2F');
});

test('vérification : « répond » ou « injoignable »', () => {
  for (const code of [200, 301, 302, 307, 401, 403, 400]) assert.equal(classify(code, null), 'répond', String(code));
  for (const code of [404, 500, 502, 503]) assert.equal(classify(code, null), 'injoignable', String(code));
  assert.equal(classify(null, 'adresse inconnue (DNS)'), 'injoignable');
  assert.equal(classify(null, 'délai dépassé'), 'injoignable');
  assert.equal(classify(null, null, 'chaîne de certificat incomplète'), 'répond');
});

test('liste lisible : README et page web', () => {
  const md = renderMarkdown(DATA);
  assert.match(md, /^<!-- etablissements:debut -->/);
  assert.match(md, /<!-- etablissements:fin -->$/);
  assert.match(md, /Universités avec faculté de médecine<\/strong> \(35\)/);
  assert.match(md, /\*\*UB\*\* — Université de Bordeaux \(Bordeaux\)/);
  assert.match(md, /\?etab=u-bordeaux\)/);
  const html = renderHtml(DATA, '1.1.0');
  assert.match(html, /Établissements pris en charge/);
  assert.match(html, /href="\.\/\?etab=u-bordeaux"/);
  assert.match(html, /Dev by Alex B/);
  assert.doesNotMatch(html, /style=/); // la CSP interdit les styles en ligne
});
