import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directUrl, exhaustedNotice, nextProxy, planFallback, proxyChain, proxyForUrl, reopenWith } from '../../src/core/index.js';
import { KNOWN, proxyOf } from '../catalog.js';
import { SCIENCEDIRECT_URL } from '../fixtures.js';
import { t } from '../../src/core/index.js';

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

// ---------- A5 : bandeau « aucun établissement ne couvre ce site » ----------

test('fin de liste : texte neutre et lien d’origine pour « Ouvrir sans proxy »', () => {
  // Un seul établissement : c'est le bandeau que voit toute personne qui ouvre une revue absente du proxy.
  const one = planFallback({ pageUrl: NEEDHOST_UB, chain: [UB], known: KNOWN });
  assert.equal(one.exhausted, true);
  const notice = exhaustedNotice(one, { count: 1, known: KNOWN });
  assert.equal(notice.action, 'exhausted');
  assert.equal(notice.text, t('fallback.votreEtablissementNeCouvrePas'));
  assert.equal(notice.direct, 'https://www.sciencedirect.com/');
  assert.equal(notice.directLabel, t('fallback.ouvrirSansProxy'));
  assert.match(notice.note, /ouvrez-le sans proxy/);
  // Plusieurs établissements, tous essayés.
  const all = planFallback({ pageUrl: 'https://insb.bib.cnrs.fr/login?url=https://www.sciencedirect.com/', chain: [UB, INSB], known: KNOWN, tried: ['u-bordeaux'] });
  assert.equal(all.exhausted, true);
  const several = exhaustedNotice(all, { count: 2, known: KNOWN });
  assert.equal(several.text, t('fallback.aucunDeVosEtablissementsNe'));
  assert.equal(several.direct, 'https://www.sciencedirect.com/');
  // Neutre : le même texte pour tout le monde, sans nom d'établissement ni de catalogue.
  for (const n of [notice, several]) assert.doesNotMatch(`${n.text} ${n.note}`, /babord|bordeaux|\bUB\b/i);
});

test('« Ouvrir sans proxy » : http ou https uniquement, jamais un lien qui passe encore par un proxy', () => {
  assert.equal(directUrl('https://www.nature.com/articles/s41585-025-01043-5', KNOWN), 'https://www.nature.com/articles/s41585-025-01043-5');
  assert.equal(directUrl('http://www.revue-exemple.org/article/12', KNOWN), 'http://www.revue-exemple.org/article/12');
  for (const bad of ['javascript:alert(1)', 'data:text/html,<p>x</p>', 'ftp://exemple.org/a.pdf', 'file:///C:/a.html', 'www.nature.com/articles/x', '', null, undefined, 42]) {
    assert.equal(directUrl(bad, KNOWN), null, String(bad));
  }
  // Lien qui passe encore par un proxy (le sien, celui d'un autre établissement, ou une forme « login?url= » inconnue).
  assert.equal(directUrl('https://www-sciencedirect-com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126', KNOWN), null);
  assert.equal(directUrl('https://site-quelconque.example/login?url=pas-une-adresse', KNOWN), null);
  // Page du proxy dont l'article d'origine reste un lien proxifié par un hôte inconnu : pas de bouton, texte adapté.
  const plan = planFallback({ pageUrl: 'https://docelec.u-bordeaux.fr/login?url=https://site-quelconque.example/login?url=pas-une-adresse', chain: [UB], known: KNOWN });
  assert.equal(plan.exhausted, true);
  const notice = exhaustedNotice(plan, { count: 1, known: KNOWN });
  assert.deepEqual([notice.direct, notice.directLabel], [null, null]);
  assert.doesNotMatch(notice.note, /sans proxy/);
});
