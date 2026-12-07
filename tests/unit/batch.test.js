/**
 * A6 — « Tout ouvrir » par lots : 15 onglets au maximum par clic, puis « Ouvrir les 15 suivants ».
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { batchConfirmLabel, batchLabel, OPEN_BATCH, planBatch } from '../../src/core/index.js';
import { LONG_ARTICLES } from '../fixtures-long-list.js';
import { t } from '../../src/core/index.js';

// Clés d'éléments, comme les fabrique l'analyse : « pmid:<PMID> », pour des articles réels.
const keys = (n) => LONG_ARTICLES.slice(0, n).map(([pmid]) => `pmid:${pmid}`);

test('le lot fait 15 onglets au maximum', () => {
  assert.equal(OPEN_BATCH, 15);
});

test('petite liste : tout s’ouvre en un clic, comme avant', () => {
  const plan = planBatch(keys(5));
  assert.deepEqual(plan, { batch: keys(5), total: 5, done: 0, left: 0, restart: false });
  assert.equal(batchLabel(plan), 'Tout ouvrir (5)');
  assert.equal(batchConfirmLabel(planBatch(keys(12))), 'Oui, ouvrir 12 onglets');
  // Exactement 15 : encore un seul lot.
  assert.equal(planBatch(keys(15)).left, 0);
});

test('bibliographie de 60 références : quatre clics de 15 onglets, jamais plus', () => {
  const all = keys(60);
  const opened = new Set();
  const labels = [];
  const sizes = [];
  for (let click = 0; click < 4; click += 1) {
    const plan = planBatch(all, opened);
    labels.push(batchLabel(plan));
    sizes.push(plan.batch.length);
    assert.deepEqual(plan.batch, all.slice(click * 15, click * 15 + 15)); // dans l'ordre de la liste, sans répétition
    assert.equal(plan.done, click * 15);
    plan.batch.forEach((key) => opened.add(key));
  }
  assert.deepEqual(sizes, [15, 15, 15, 15]);
  assert.deepEqual(labels, ['Tout ouvrir (60)', 'Ouvrir les 15 suivants', 'Ouvrir les 15 suivants', 'Ouvrir les 15 derniers']);
  assert.equal(batchConfirmLabel(planBatch(all)), 'Oui, ouvrir les 15 premiers');
  assert.equal(opened.size, 60);
});

test('17 articles : 15, puis « Ouvrir les 2 derniers »', () => {
  const all = keys(17);
  const first = planBatch(all);
  assert.deepEqual([first.batch.length, first.left], [15, 2]);
  const second = planBatch(all, new Set(first.batch));
  assert.deepEqual(second.batch, all.slice(15));
  assert.equal(batchLabel(second), 'Ouvrir les 2 derniers');
  assert.equal(batchLabel(planBatch(keys(16), new Set(keys(15)))), t('batch.ouvrirLeDernier'));
});

test('un article déjà ouvert à la main n’est pas rouvert par le lot', () => {
  const all = keys(20);
  const opened = new Set([all[0], all[7]]);
  const plan = planBatch(all, opened);
  assert.equal(plan.batch.length, 15);
  assert.ok(!plan.batch.includes(all[0]) && !plan.batch.includes(all[7]));
  assert.deepEqual([plan.done, plan.left], [2, 3]);
  assert.equal(batchLabel(plan), 'Ouvrir les 15 suivants');
  // Une clé ouverte qui n'est pas (ou plus) dans la liste ne compte pas.
  assert.equal(planBatch(keys(3), new Set(['doi:10.1111/bju.16637'])).done, 0);
});

test('tout est ouvert : « Tout rouvrir » repart du début, toujours par lots', () => {
  const all = keys(17);
  const plan = planBatch(all, new Set(all));
  assert.equal(plan.restart, true);
  assert.equal(batchLabel(plan), 'Tout rouvrir (17)');
  assert.deepEqual(plan.batch, all.slice(0, 15));
  assert.equal(batchConfirmLabel(plan), 'Oui, ouvrir les 15 premiers');
});

test('liste vide : rien à ouvrir', () => {
  const plan = planBatch([]);
  assert.deepEqual(plan, { batch: [], total: 0, done: 0, left: 0, restart: false });
  assert.equal(batchLabel(plan), 'Tout ouvrir (0)');
});
