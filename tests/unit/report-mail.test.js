/**
 * B4 — Signaler une erreur ou proposer un établissement sans compte GitHub : lien « mailto: » pré-rempli
 * (identifiant de l'établissement, version, navigateur), à l'adresse de contact de l'outil.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserLabel, CONTACT_EMAIL, proposeMailUrl, reportMailUrl } from '../../src/core/index.js';
import { CATALOG } from '../catalog.js';
import { t } from '../../src/core/index.js';

const MAIL = 'contact@passe-partout.example'; // adresse d'essai (domaine réservé aux exemples)
const UB = CATALOG.get('u-bordeaux');
const context = { email: MAIL, version: '1.4.0', app: 'extension', browser: 'Chrome 158 (Windows)' };
/** Décompose un lien mailto: en { to, subject, body }. */
function read(url) {
  const [, to, query] = url.match(/^mailto:([^?]+)\?(.*)$/);
  const params = new URLSearchParams(query);
  return { to, subject: params.get('subject'), body: params.get('body') };
}

test('signaler une erreur par e-mail : établissement, version et navigateur déjà remplis', () => {
  const mail = read(reportMailUrl(UB, context));
  assert.equal(mail.to, MAIL);
  assert.equal(mail.subject, 'Passe-Partout : erreur de proxy, Université de Bordeaux');
  assert.deepEqual(mail.body.split('\r\n'), [
    'Établissement : Université de Bordeaux (u-bordeaux)',
    'Passe-Partout : version 1.4.0 (extension)',
    'Navigateur : Chrome 158 (Windows)',
    '',
    t('etab.ceQuiNeMarchePas'),
    '',
  ]);
  // Le lien ne contient rien d'autre : ni historique, ni adresse d'article.
  assert.doesNotMatch(reportMailUrl(UB, context), /doi|pmid|docelec|history/i);
});

test('proposer un établissement par e-mail', () => {
  const mail = read(proposeMailUrl(' Université d’Exemple ', { ...context, app: t('app.laVersionWeb') }));
  assert.equal(mail.subject, 'Passe-Partout : proposer un établissement, Université d’Exemple');
  const lines = mail.body.split('\r\n');
  assert.equal(lines[0], 'Établissement : Université d’Exemple');
  assert.ok(lines.includes('Passe-Partout : version 1.4.0 (version web)'));
  assert.ok(lines.includes('Navigateur : Chrome 158 (Windows)'));
  // Nom pas encore saisi : le lien reste utilisable.
  assert.equal(read(proposeMailUrl('', context)).subject, 'Passe-Partout : proposer un établissement');
});

test('sans adresse de contact : pas de lien', () => {
  assert.equal(reportMailUrl(UB, { ...context, email: '' }), null);
  assert.equal(proposeMailUrl(t('app.universiteDExemple'), { ...context, email: '' }), null);
  // Une adresse mal formée ne fabrique pas de lien non plus.
  for (const email of ['contact', 'a@b', 'contact@exemple.org?cc=autre@exemple.org', 'a b@exemple.org']) assert.equal(reportMailUrl(UB, { ...context, email }), null, email);
  // Par défaut, l'adresse est celle du projet : tant qu'elle est vide, aucun lien.
  assert.equal(reportMailUrl(UB) === null, CONTACT_EMAIL === '');
});

test('caractères spéciaux : le sujet et le corps sont encodés', () => {
  const url = reportMailUrl({ id: 'univ-test', name: 'Université « A & B » ?' }, context);
  assert.doesNotMatch(url.slice(url.indexOf('?') + 1), /[ «»]/);
  assert.equal(read(url).subject, 'Passe-Partout : erreur de proxy, Université « A & B » ?');
});

test('navigateur en clair', () => {
  // Ce que fournit Chrome (navigator.userAgentData).
  assert.equal(browserLabel({ brands: [{ brand: 'Not;A=Brand', version: '99' }, { brand: 'Chromium', version: '158' }, { brand: 'Google Chrome', version: '158' }], platform: 'Windows' }), 'Chrome 158 (Windows)');
  assert.equal(browserLabel({ brands: [{ brand: 'Chromium', version: '158' }, { brand: 'Microsoft Edge', version: '158' }], platform: 'macOS' }), 'Microsoft Edge 158 (macOS)');
  assert.equal(browserLabel({ brands: [{ brand: 'Chromium', version: '158' }], platform: 'Linux' }), 'Chromium 158 (Linux)');
  // Sans userAgentData (Firefox, Safari) : lecture de la chaîne userAgent.
  assert.equal(browserLabel({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0' }), 'Firefox 140 (Windows)');
  assert.equal(browserLabel({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }), 'Safari 18 (iOS)');
  assert.equal(browserLabel({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0' }), 'Edge 158 (Windows)');
  assert.equal(browserLabel({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36' }), 'Chrome 158 (Android)');
  assert.equal(browserLabel({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36' }), 'Chrome 158 (macOS)');
  assert.equal(browserLabel({}), t('etab.navigateurInconnu'));
  assert.equal(browserLabel(), t('etab.navigateurInconnu'));
});
