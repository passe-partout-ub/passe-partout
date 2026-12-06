import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextProxy, planFallback, proxyChain, proxyForUrl, reopenWith } from '../../src/core/index.js';
import { KNOWN, proxyOf } from '../catalog.js';
import { SCIENCEDIRECT_URL } from '../fixtures.js';

const UB = proxyOf('u-bordeaux');
const INSB = proxyOf('cnrs-insb');
const UL = proxyOf('univ-lorraine');

// Page « site non autorisé » telle que l'affiche EZproxy après la connexion (forme qurl=ezp.2…).
const NEEDHOST_UB = 'https://login.docelec.u-bordeaux.fr/login?qurl=ezp.2aHR0cHM6Ly93d3cuc2NpZW5jZWRpcmVjdC5jb20v';

test('chaîne de proxys : ordre conservé, modèles identiques fusionnés', () => {
  const toulouse = KNOWN.filter((p) => p.template === 'https://gorgone.univ-toulouse.fr/login?url={url}');
  assert.ok(toulouse.length >= 2);
  const chain = proxyChain([UB, ...toulouse, INSB]);
  assert.deepEqual(
    chain.map((p) => p.id),
    [UB.id, toulouse[0].id, INSB.id],
  );
});

test('identification du proxy d’une page', () => {
  const chain = [UB, INSB];
  assert.equal(proxyForUrl(NEEDHOST_UB, chain)?.id, 'u-bordeaux');
  assert.equal(proxyForUrl('https://insb.bib.cnrs.fr/login?url=https://example.org/', chain)?.id, 'cnrs-insb');
  assert.equal(proxyForUrl('https://www.sciencedirect.com/', chain), null);
});

test('passage au proxy suivant : UB → CNRS INSB → Lorraine, puis fin', () => {
  const chain = [UB, INSB, UL];
  const first = planFallback({ pageUrl: NEEDHOST_UB, chain, known: KNOWN });
  assert.equal(first.from.id, 'u-bordeaux');
  assert.equal(first.to.id, 'cnrs-insb');
  assert.equal(first.article, 'https://www.sciencedirect.com/');
  assert.equal(first.url, 'https://insb.bib.cnrs.fr/login?url=https://www.sciencedirect.com/');

  const second = planFallback({ pageUrl: first.url, chain, known: KNOWN, tried: ['u-bordeaux'] });
  assert.equal(second.to.id, 'univ-lorraine');
  assert.equal(second.url, `https://login.bases-doc.univ-lorraine.fr/login?qurl=${encodeURIComponent('https://www.sciencedirect.com/')}`);

  const third = planFallback({ pageUrl: second.url, chain, known: KNOWN, tried: ['u-bordeaux', 'cnrs-insb'] });
  assert.equal(third.exhausted, true);
});

test('un seul passage : un proxy déjà essayé n’est jamais repris', () => {
  const chain = [UB, INSB];
  assert.equal(nextProxy(chain, ['u-bordeaux', 'cnrs-insb']), null);
  // Démarré avec le 2e (« Rouvrir avec… »), la bascule revient au 1er, puis s'arrête.
  const plan = planFallback({ pageUrl: 'https://insb.bib.cnrs.fr/login?url=https://www.sciencedirect.com/', chain, known: KNOWN });
  assert.equal(plan.to.id, 'u-bordeaux');
});

test('page sans rapport avec la chaîne : aucune bascule', () => {
  assert.equal(planFallback({ pageUrl: 'https://www.sciencedirect.com/', chain: [UB, INSB], known: KNOWN }), null);
});

test('Rouvrir avec… : lien d’origine nettoyé, puis le proxy choisi', () => {
  const proxied = 'https://www-sciencedirect-com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126?utm_source=x';
  assert.equal(reopenWith(proxied, INSB, KNOWN), `https://insb.bib.cnrs.fr/login?url=${SCIENCEDIRECT_URL}`);
  assert.equal(reopenWith(SCIENCEDIRECT_URL, UB, KNOWN), `https://docelec.u-bordeaux.fr/login?url=${SCIENCEDIRECT_URL}`);
});
