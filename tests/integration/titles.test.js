/**
 * Tests d'intégration : recherche d'un article par son titre, contre les vraies API (PubMed esearch et esummary,
 * Crossref, doi.org). À lancer à part (connexion Internet nécessaire) :
 *   node --test --test-concurrency=1 "tests/integration/*.test.js"
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeInput, createResolver } from '../../src/core/index.js';
import { TITLES } from '../fixtures-titles.js';

const resolver = createResolver();
const find = async (text) => {
  const [item] = analyzeInput(text, {}).items;
  assert.equal(item?.citation?.byTitle, true, text);
  return { item, res: await resolver.resolveItem(item) };
};

test('titre seul : PubMed retrouve l’article, « sûr »', async () => {
  for (const { title, pmid, doi } of [TITLES.scilipoti, TITLES.amparore]) {
    const { res } = await find(title);
    assert.deepEqual([res.confidence, res.via, res.pmid, res.doi?.toLowerCase()], ['sûr', 'pubmed', pmid, doi.toLowerCase()], title);
    assert.match(res.url, /^https?:\/\//);
  }
});

test('titre avec la revue et l’année, ou avec les auteurs : « sûr »', async () => {
  const { title, doi } = TITLES.scilipoti;
  for (const text of [`${title} Eur Urol 2025`, `Scilipoti P, Moschini M. ${title}`, `Tu as lu « ${title} » dans Eur Urol ?`]) {
    const { res } = await find(text);
    assert.deepEqual([res.confidence, res.doi?.toLowerCase()], ['sûr', doi], text);
  }
});

test('article très commenté : c’est l’article qui est proposé, pas ses commentaires « Re: … »', async () => {
  const { title, pmid, doi } = TITLES.billAxelson;
  const { item, res } = await find(title);
  assert.deepEqual([res.confidence, res.pmid, res.doi], ['sûr', pmid, doi]);
  // « Ce n'est pas ça » : le candidat suivant est un commentaire, « à vérifier ».
  const next = await resolver.nextCandidate(item, res);
  assert.equal(next.confidence, 'à vérifier');
  assert.match(next.title, /^Re: /);
});

test('titre porté par plusieurs articles : « à vérifier » ; avec la revue et l’année, « sûr »', async () => {
  const { title, pmid, doi } = TITLES.epidemiology;
  const { res: alone } = await find(title);
  assert.equal(alone.confidence, 'à vérifier');
  assert.match(alone.message, /Plusieurs articles portent ce titre/);
  const { res: precise } = await find(`${title} Med Sci 2020`);
  assert.deepEqual([precise.confidence, precise.pmid, precise.doi], ['sûr', pmid, doi]);
});

test('texte qui n’est le titre d’aucun article : « introuvable »', async () => {
  const { res } = await find('Bonjour, rien à ouvrir ici.');
  assert.deepEqual([res.status, res.confidence], ['notfound', 'introuvable']);
});
