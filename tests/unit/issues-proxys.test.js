/**
 * Vérification hebdomadaire (GitHub Actions) : une issue seulement après deux semaines d'échec.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { failingTwice, issueBody, issueTitle } from '../../scripts/issues-proxys.mjs';

const week = (date, statuses) => ({
  date,
  results: Object.entries(statuses).map(([id, status]) => ({ id, name: `Établissement ${id}`, url: `https://${id}.example.org/login`, status, code: null, detail: status === 'injoignable' ? 'délai dépassé' : null })),
});

test('un échec isolé ne déclenche rien', () => {
  const previous = week('2026-12-07', { a: 'répond', b: 'répond' });
  const current = week('2026-12-14', { a: 'injoignable', b: 'répond' });
  assert.deepEqual(failingTwice(current, previous), []);
});

test('deux semaines de suite : une issue', () => {
  const previous = week('2026-12-07', { a: 'injoignable', b: 'injoignable', c: 'répond' });
  const current = week('2026-12-14', { a: 'injoignable', b: 'répond', c: 'injoignable' });
  const failing = failingTwice(current, previous);
  assert.deepEqual(failing.map((r) => r.id), ['a']);
  assert.equal(issueTitle(failing[0]), 'Proxy injoignable : Établissement a (a)');
  const body = issueBody(failing[0], current.date);
  assert.match(body, /2026-12-07/);
  assert.match(body, /2026-12-14/);
  assert.match(body, /depuis la France/);
});

test('pas de semaine précédente : rien', () => {
  assert.deepEqual(failingTwice(week('2026-12-14', { a: 'injoignable' }), null), []);
});
