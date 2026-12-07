/**
 * B5 — Favori « Via ma fac » : une adresse « javascript: » qui rouvre la page en cours via le proxy principal.
 * Le code du favori est exécuté ici dans une fausse page (location, alert) : on vérifie où il envoie.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { bookmarkletCode, bookmarkletUrl } from '../../src/core/index.js';
import { KNOWN, proxyOf } from '../catalog.js';
import { SCIENCEDIRECT_URL } from '../fixtures.js';
import { t } from '../../src/core/index.js';

const UB = proxyOf('u-bordeaux');
const LORRAINE = proxyOf('univ-lorraine'); // modèle « login?qurl= » : l'adresse est encodée
const OPENATHENS = KNOWN.find((p) => p.system === 'OpenAthens');
const WILEY = 'https://bjui-journals.onlinelibrary.wiley.com/doi/10.1111/bju.16637';

/** Clique sur le favori, la page affichée étant pageUrl : rend la destination (ou null) et les messages. */
function click(proxy, pageUrl) {
  const url = bookmarkletUrl(proxy);
  assert.match(url, /^javascript:/);
  const u = new URL(pageUrl);
  const location = { href: u.href, hostname: u.hostname, protocol: u.protocol };
  const alerts = [];
  vm.runInNewContext(decodeURIComponent(url.slice('javascript:'.length)), { location, alert: (text) => alerts.push(text), encodeURIComponent });
  return { to: location.href === u.href ? null : location.href, alerts };
}

test('le favori rouvre la page en cours via le proxy principal', () => {
  assert.deepEqual(click(UB, WILEY), { to: `https://docelec.u-bordeaux.fr/login?url=${WILEY}`, alerts: [] });
  // Adresse avec paramètres : transmise telle quelle au modèle « {url} ».
  const withQuery = `${SCIENCEDIRECT_URL}?via%3Dihub#sec1`;
  assert.equal(click(UB, withQuery).to, `https://docelec.u-bordeaux.fr/login?url=${withQuery}`);
});

test('modèle « {qurl} » et redirecteur OpenAthens : l’adresse est encodée', () => {
  assert.match(LORRAINE.template, /\{qurl\}/);
  assert.equal(click(LORRAINE, WILEY).to, LORRAINE.template.replace('{qurl}', encodeURIComponent(WILEY)));
  assert.ok(OPENATHENS, 'un établissement OpenAthens dans la liste');
  const to = click(OPENATHENS, WILEY).to;
  assert.equal(to, OPENATHENS.template.replace('{qurl}', encodeURIComponent(WILEY)).replace('{url}', WILEY));
  assert.match(to, /^https:\/\/go\.openathens\.net\/redirector\//);
});

test('page qui passe déjà par l’établissement : rien ne change (pas de double proxy)', () => {
  const proxied = WILEY.replace('https://bjui-journals.onlinelibrary.wiley.com', 'https://bjui--journals-onlinelibrary-wiley-com.docelec.u-bordeaux.fr');
  assert.deepEqual(click(UB, proxied), { to: null, alerts: [t('bookmarklet.passePartoutCettePagePasse')] });
  assert.equal(click(UB, `https://docelec.u-bordeaux.fr/login?url=${WILEY}`).to, null);
  // Un site dont le nom se termine pareil, sans être un sous-domaine du proxy, n'est pas confondu.
  assert.equal(click(UB, 'https://fauxdocelec.u-bordeaux.fr.site-quelconque.example/a').to, 'https://docelec.u-bordeaux.fr/login?url=https://fauxdocelec.u-bordeaux.fr.site-quelconque.example/a');
});

test('page qui n’est pas une page web : rien ne change', () => {
  for (const page of ['chrome://newtab/', 'about:blank', 'file:///C:/Users/exemple/article.pdf']) {
    const result = click(UB, page);
    assert.equal(result.to, null, page);
    assert.deepEqual(result.alerts, [t('bookmarklet.passePartoutCettePageNe')], page);
  }
});

test('le code ne lit que l’adresse de la page et ne contacte que le proxy', () => {
  const code = bookmarkletCode(UB);
  assert.doesNotMatch(code, /fetch|XMLHttpRequest|cookie|localStorage|sessionStorage|document\.|innerHTML|eval\(|import\(/);
  assert.equal((code.match(/location\.href=/g) ?? []).length, 1);
  // Une seule adresse de destination possible : celle du modèle de l'établissement.
  assert.ok(code.includes(JSON.stringify('https://docelec.u-bordeaux.fr/login?url=')));
});

test('proxy personnalisé : un modèle farfelu ne peut pas modifier le code', () => {
  const odd = { template: 'https://proxy.exemple.fr/login?a="\';alert(1);//&url={url}', hostSuffix: 'proxy.exemple.fr' };
  const result = click(odd, WILEY);
  assert.deepEqual(result.alerts, []);
  assert.equal(result.to, `https://proxy.exemple.fr/login?a="';alert(1);//&url=${WILEY}`);
  // L'adresse du favori reste une adresse valide : ni espace, ni guillemet, ni dièse.
  assert.doesNotMatch(bookmarkletUrl(odd).slice('javascript:'.length), /[\s"#<>]/);
});

test('modèle inutilisable : pas de favori', () => {
  for (const template of ['', 'https://proxy.exemple.fr/login', 'ftp://proxy.exemple.fr/login?url={url}', 'javascript:alert(1)//{url}', null]) {
    assert.equal(bookmarkletUrl({ template, hostSuffix: 'proxy.exemple.fr' }), null, String(template));
  }
  assert.equal(bookmarkletUrl(null), null);
});

test('tous les établissements de la liste ont un favori qui mène à leur proxy', () => {
  for (const proxy of KNOWN) {
    const { to, alerts } = click(proxy, WILEY);
    assert.deepEqual(alerts, [], proxy.id);
    assert.equal(to, proxy.template.replace('{qurl}', encodeURIComponent(WILEY)).replace('{url}', WILEY), proxy.id);
  }
});
