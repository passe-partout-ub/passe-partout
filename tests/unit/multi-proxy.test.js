/**
 * Règles de transformation pour plusieurs proxys de la liste (formes {url}, {qurl}, OpenAthens, ports).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanProxiedUrl, isProxiedUrl, parseInput, proxify, proxyPermissionOrigins, unproxify } from '../../src/core/index.js';
import { KNOWN, proxyOf } from '../catalog.js';
import { ARTICLES, SCIENCEDIRECT_URL } from '../fixtures.js';

const WILEY = `https://onlinelibrary.wiley.com/doi/${ARTICLES.bjui.doi}`;
const ENC = encodeURIComponent(WILEY);

test('Lorraine : modèle {qurl} (URL encodée)', () => {
  const ul = proxyOf('univ-lorraine');
  const url = proxify(WILEY, ul, KNOWN);
  assert.equal(url, `https://login.bases-doc.univ-lorraine.fr/login?qurl=${ENC}`);
  assert.equal(unproxify(url, KNOWN)?.href, WILEY);
  assert.equal(proxify(url, ul, KNOWN), url); // jamais de double proxy
});

test('Antilles : redirecteur OpenAthens ({qurl})', () => {
  const ua = proxyOf('univ-antilles');
  const url = proxify(WILEY, ua, KNOWN);
  assert.equal(url, `https://go.openathens.net/redirector/univ-antilles.fr?url=${ENC}`);
  assert.equal(isProxiedUrl(new URL(url), KNOWN), true);
  assert.equal(cleanProxiedUrl(url, KNOWN)?.href, WILEY);
  // Redirecteur OpenAthens d'un autre établissement, absent de la liste : reconnu aussi.
  assert.equal(cleanProxiedUrl(`https://go.openathens.net/redirector/example.ac.uk?url=${ENC}`, [])?.href, WILEY);
});

test('Toulon : proxy http avec port (:2048)', () => {
  const tln = proxyOf('univ-tln');
  assert.equal(proxify(WILEY, tln, KNOWN), `http://ezproxy.univ-tln.fr:2048/login?url=${WILEY}`);
  assert.equal(unproxify(`http://ezproxy.univ-tln.fr:2048/login?url=${WILEY}`, KNOWN)?.href, WILEY);
  // Ancienne forme d'EZproxy avec port : points d'origine conservés.
  assert.equal(
    cleanProxiedUrl('http://www.sciencedirect.com.ezproxy.univ-tln.fr:2048/science/article/pii/S0302283816307126', KNOWN)?.href,
    SCIENCEDIRECT_URL.replace('https:', 'http:'),
  );
  // Adressage par port : reconnu comme proxifié, mais impossible à nettoyer (ouvert tel quel par un usager de Toulon seulement).
  const byPort = new URL('http://ezproxy.univ-tln.fr:2051/science/article/pii/S0302283816307126');
  assert.equal(isProxiedUrl(byPort, KNOWN), true);
  assert.equal(unproxify(byPort, KNOWN), null);
});

test('nettoyage par nom d’hôte pour plusieurs proxys de la liste', () => {
  const cases = [
    ['https://www-sciencedirect-com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126', SCIENCEDIRECT_URL],
    ['https://onlinelibrary-wiley-com.lama.univ-amu.fr/doi/10.1111/bju.16637', WILEY],
    ['https://onlinelibrary-wiley-com.gorgone.univ-toulouse.fr/doi/10.1111/bju.16637', WILEY],
    ['https://onlinelibrary-wiley-com.bases-doc.univ-lorraine.fr/doi/10.1111/bju.16637', WILEY],
    ['http://onlinelibrary.wiley.com.insb.bib.cnrs.fr/doi/10.1111/bju.16637', WILEY.replace('https:', 'http:')],
  ];
  for (const [proxied, clean] of cases) {
    assert.equal(isProxiedUrl(new URL(proxied), KNOWN), true, proxied);
    assert.equal(cleanProxiedUrl(proxied, KNOWN)?.href, clean, proxied);
  }
});

test('lien proxifié par un établissement que l’utilisateur n’a pas choisi : rouvert via le sien', () => {
  const proxied = 'https://onlinelibrary-wiley-com.gorgone.univ-toulouse.fr/doi/10.1111/bju.16637';
  const ub = proxyOf('u-bordeaux');
  const [item] = parseInput(proxied, { proxies: KNOWN, own: [ub] }).items;
  assert.equal(item.kind, 'url');
  assert.equal(item.url, WILEY);
  assert.equal(item.cleanUrl, WILEY);
  assert.equal(item.foreign.host, 'onlinelibrary-wiley-com.gorgone.univ-toulouse.fr');
  assert.equal(proxify(proxied, ub, KNOWN), `https://docelec.u-bordeaux.fr/login?url=${WILEY}`);
  // Les onze établissements toulousains partagent ce proxy : pour chacun d'eux, le lien est « à lui ».
  const [mine] = parseInput(proxied, { proxies: KNOWN, own: [proxyOf('ut-capitole')] }).items;
  assert.equal(mine.kind, 'proxied');
  assert.equal(mine.url, proxied);
});

test('Sciences Po Grenoble : serveur de connexion hors du suffixe des liens proxifiés', () => {
  const iep = proxyOf('scpo-grenoble');
  assert.deepEqual(iep.extraHosts, ['iepnomade.grenet.fr']);
  assert.equal(isProxiedUrl(new URL('http://iepnomade.grenet.fr/menu'), KNOWN), true);
  assert.equal(cleanProxiedUrl('https://onlinelibrary-wiley-com.iepnomade-2.grenet.fr/doi/10.1111/bju.16637', KNOWN)?.href, WILEY);
});

test('Bourgogne Europe : nouveau proxy (proxy-bu2.ube.fr, vérifié le 3 décembre 2026)', () => {
  const ube = proxyOf('ube');
  assert.deepEqual(ube.extraHosts, []);
  assert.equal(proxify(WILEY, ube, KNOWN), `https://proxy-bu2.ube.fr/login?url=${WILEY}`);
  assert.equal(cleanProxiedUrl('https://onlinelibrary-wiley-com.proxy-bu2.ube.fr/doi/10.1111/bju.16637', KNOWN)?.href, WILEY);
});

test('origines à demander pour la bascule automatique', () => {
  assert.deepEqual(proxyPermissionOrigins([proxyOf('u-bordeaux')]), ['*://*.docelec.u-bordeaux.fr/*']);
  assert.deepEqual(proxyPermissionOrigins([proxyOf('ube')]), ['*://*.proxy-bu2.ube.fr/*']);
  assert.deepEqual(proxyPermissionOrigins([proxyOf('scpo-grenoble')]), ['*://*.iepnomade-2.grenet.fr/*', '*://iepnomade.grenet.fr/*']);
  assert.deepEqual(proxyPermissionOrigins([proxyOf('univ-antilles')]), []); // OpenAthens : pas de page « non autorisé »
  const all = proxyPermissionOrigins(KNOWN);
  assert.ok(all.length > 50 && all.every((o) => /^\*:\/\/[a-z0-9.*-]+\/\*$/.test(o)));
});
