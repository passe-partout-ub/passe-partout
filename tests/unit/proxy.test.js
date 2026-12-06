import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cleanProxiedUrl,

  decodeHyphenHost,
  isProxiedUrl,
  proxify,
  proxyUrlPatterns,
  unproxify,
} from '../../src/core/index.js';
import { ARTICLES, SCIENCEDIRECT_URL } from '../fixtures.js';
import { UB } from '../catalog.js';

const PROXIES = [UB];
const { bjui, wju, jUrol } = ARTICLES;
const WILEY = `https://onlinelibrary.wiley.com/doi/${bjui.doi}`;

test('le préréglage UB est en https', () => {
  assert.equal(UB.template, 'https://docelec.u-bordeaux.fr/login?url={url}');
  assert.equal(UB.hostSuffix, 'docelec.u-bordeaux.fr');
});

test('ajoute le proxy devant un lien d’éditeur ({url} et {qurl})', () => {
  assert.equal(proxify(WILEY, UB), `https://docelec.u-bordeaux.fr/login?url=${WILEY}`);
  const q = { ...UB, template: 'https://docelec.u-bordeaux.fr/login?qurl={qurl}' };
  assert.equal(proxify(WILEY, q), 'https://docelec.u-bordeaux.fr/login?qurl=https%3A%2F%2Fonlinelibrary.wiley.com%2Fdoi%2F10.1111%2Fbju.16637');
});

test('jamais de double proxy', () => {
  const already = [
    `https://docelec.u-bordeaux.fr/login?url=${WILEY}`,
    `http://docelec.u-bordeaux.fr/login?url=${WILEY}`,
    'https://login.docelec.u-bordeaux.fr/login?qurl=ezp.2aHR0cHM6Ly93d3cuc2NpZW5jZWRpcmVjdC5jb20v',
    'https://www-sciencedirect-com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126',
    'https://www.sciencedirect.com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126',
  ];
  for (const url of already) {
    assert.equal(isProxiedUrl(new URL(url), PROXIES), true, url);
    assert.equal(proxify(url, UB, PROXIES), new URL(url).href, url);
  }
  assert.equal(isProxiedUrl(new URL(WILEY), PROXIES), false);
  // Lien proxifié par un autre site : reconnu, mais ramené à l'article, qui passe par CE proxy (pas de double proxy).
  const elsewhere = `https://proxy.example.org/login?url=${WILEY}`;
  assert.equal(isProxiedUrl(new URL(elsewhere), PROXIES), true);
  assert.equal(proxify(elsewhere, UB, PROXIES), `https://docelec.u-bordeaux.fr/login?url=${WILEY}`);
});

test('nom d’hôte proxifié : « - » vaut « . » et « -- » vaut « - »', () => {
  assert.equal(decodeHyphenHost('www-sciencedirect-com'), 'www.sciencedirect.com');
  assert.equal(decodeHyphenHost('www-thieme--connect-de'), 'www.thieme-connect.de');
  assert.equal(
    unproxify('https://www-sciencedirect-com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126', PROXIES)?.href,
    SCIENCEDIRECT_URL,
  );
  assert.equal(
    unproxify('https://www-thieme--connect-de.docelec.u-bordeaux.fr/products/ejournals/abstract', PROXIES)?.href,
    'https://www.thieme-connect.de/products/ejournals/abstract',
  );
});

test('ancienne forme d’EZproxy : points d’origine conservés', () => {
  assert.equal(unproxify(`https://onlinelibrary.wiley.com.docelec.u-bordeaux.fr/doi/${bjui.doi}`, PROXIES)?.href, WILEY);
});

test('formes login?url= et login?qurl=', () => {
  const withQuery = `https://www.auajournals.org/doi/${jUrol.doi}?af=R&role=tab`;
  assert.equal(unproxify(`https://docelec.u-bordeaux.fr/login?url=${withQuery}`, PROXIES)?.href, withQuery);
  assert.equal(unproxify(`https://docelec.u-bordeaux.fr/login?url=${encodeURIComponent(WILEY)}`, PROXIES)?.href, WILEY);
  const springer = `https://link.springer.com/article/${wju.doi}`;
  assert.equal(unproxify(`https://docelec.u-bordeaux.fr/login?qurl=${encodeURIComponent(springer)}`, PROXIES)?.href, springer);
  assert.equal(unproxify(`https://proxy.example.org/login?url=${WILEY}`, PROXIES)?.href, WILEY);
});

test('forme masquée qurl=ezp.2… (observée sur docelec)', () => {
  assert.equal(
    unproxify('https://login.docelec.u-bordeaux.fr/login?qurl=ezp.2aHR0cHM6Ly93d3cuc2NpZW5jZWRpcmVjdC5jb20v', PROXIES)?.href,
    'https://www.sciencedirect.com/',
  );
});

test('lien propre : suivi retiré, redirection Google retirée', () => {
  const proxied = `https://onlinelibrary-wiley-com.docelec.u-bordeaux.fr/doi/${bjui.doi}?utm_source=newsletter&af=R`;
  assert.equal(cleanProxiedUrl(proxied, PROXIES)?.href, `${WILEY}?af=R`);
});

test('ce qui ne peut pas être nettoyé', () => {
  assert.equal(unproxify(WILEY, PROXIES), null);
  assert.equal(unproxify('https://docelec.u-bordeaux.fr/login', PROXIES), null);
  assert.equal(unproxify('https://login.docelec.u-bordeaux.fr/menu', PROXIES), null);
});

test('motifs d’URL pour le menu « Copier le lien sans proxy »', () => {
  assert.deepEqual(proxyUrlPatterns(PROXIES), ['*://*.docelec.u-bordeaux.fr/*', '*://*/login?url=*', '*://*/login?qurl=*', '*://go.openathens.net/redirector/*']);
});
