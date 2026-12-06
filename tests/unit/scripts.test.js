/**
 * Scripts : vérification des proxys (adresse appelée, classement) et liste lisible des établissements.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderHtml, renderMarkdown } from '../../scripts/liste-etablissements.mjs';
import { applyHttps, classify, HTTP_ONLY_NOTE, httpsState, probeUrl } from '../../scripts/verifier-proxys.mjs';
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

test('--https : la version https d’un proxy en http est-elle utilisable ?', () => {
  assert.equal(httpsState({ code: 302, error: null, tls: null }), 'valide');
  assert.equal(httpsState({ code: 200, error: null, tls: null }), 'valide');
  assert.equal(httpsState({ code: null, error: null, tls: 'chaîne de certificat incomplète' }), 'chaîne incomplète'); // Chrome tranche
  assert.equal(httpsState({ code: null, error: null, tls: 'certificat expiré' }), 'non');
  assert.equal(httpsState({ code: null, error: null, tls: 'certificat pour un autre nom' }), 'non');
  assert.equal(httpsState({ code: null, error: 'délai dépassé', tls: null }), 'non');
  assert.equal(httpsState({ code: 404, error: null, tls: null }), 'non');
  assert.equal(httpsState(null), 'non');
});

test('--https : certificat valide → le modèle passe en https', () => {
  const entry = { id: 'exemple', template: 'http://proxy.exemple.fr/login?url={url}', system: 'EZproxy', needsCheck: false, note: null, sources: [] };
  const next = applyHttps(entry, true);
  assert.equal(next.template, 'https://proxy.exemple.fr/login?url={url}');
  assert.equal('httpOnly' in next, false);
  assert.equal(next.note, null);
  assert.equal(entry.template, 'http://proxy.exemple.fr/login?url={url}'); // l'entrée d'origine n'est pas modifiée
});

test('--https : sinon « httpOnly: true » et la note, sans perdre une note existante', () => {
  const janus = 'Réservé aux membres des unités CNRS (connexion Janus).';
  const entry = { id: 'exemple', template: 'http://proxy.exemple.fr/login?url={url}', system: 'EZproxy', needsCheck: false, note: janus, sources: [] };
  const next = applyHttps(entry, false);
  assert.equal(next.template, entry.template);
  assert.equal(next.httpOnly, true);
  assert.equal(next.note, `${janus} ${HTTP_ONLY_NOTE}`);
  assert.deepEqual(Object.keys(next), ['id', 'template', 'system', 'needsCheck', 'httpOnly', 'note', 'sources']); // juste après needsCheck
  assert.deepEqual(applyHttps(next, false), next); // relancer le script ne change rien
  assert.equal(applyHttps({ ...entry, note: null }, false).note, HTTP_ONLY_NOTE);
  // Le jour où le proxy passe en https : la marque et sa note disparaissent, l'autre note reste.
  const later = applyHttps(next, true);
  assert.equal(later.template, 'https://proxy.exemple.fr/login?url={url}');
  assert.equal('httpOnly' in later, false);
  assert.equal(later.note, janus);
  // Un modèle déjà en https n'est jamais marqué.
  assert.equal('httpOnly' in applyHttps({ ...entry, template: 'https://proxy.exemple.fr/login?url={url}' }, false), false);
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
