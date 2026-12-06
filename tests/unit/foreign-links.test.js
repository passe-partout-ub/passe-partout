/**
 * Sécurité (A1) : un lien proxifié ne s'ouvre « tel quel » que s'il passe par l'un des proxys
 * choisis par l'utilisateur. Sinon, son lien d'origine est rouvert via le proxy de l'utilisateur ;
 * si ce lien d'origine est introuvable, rien ne s'ouvre automatiquement.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  analyzeInput,
  chosenProxies,
  createResolver,
  isOpenable,
  knownProxies,
  makeEntry,
  needsExplicitOpen,
  normalizeSettings,
  openUrl,
  parseInput,
  proxify,
  proxyChain,
  reopenWith,
  sharedInputFromParams,
  targetUrl,
} from '../../src/core/index.js';
import { CATALOG, KNOWN, proxyOf, UB } from '../catalog.js';
import { ARTICLES, SCIENCEDIRECT_URL as SD } from '../fixtures.js';

const INSB = proxyOf('cnrs-insb');
const ANTILLES = proxyOf('univ-antilles');
const TOULON = proxyOf('univ-tln');
const VIA_UB = `https://docelec.u-bordeaux.fr/login?url=${SD}`;

// Les deux exemples du constat.
const UNKNOWN_HOST = `https://site-quelconque.example/login?url=${SD}`;
const LILLE = SD.replace('https://www.sciencedirect.com', 'https://www-sciencedirect-com.ressources-electroniques.univ-lille.fr');

const resolver = createResolver({ fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), ncbiIntervalMs: 0, titleTimeoutMs: 20 });
const parse = (text, own = [UB], proxies = KNOWN) => parseInput(text, { proxies, own }).items;
/** Adresse qui s'ouvrirait (Entrée, « Ouvrir », lien ?url=, clic droit), avec le proxy principal. */
async function opened(text, own = [UB], proxies = KNOWN) {
  const [item] = parse(text, own, proxies);
  const res = await resolver.resolveItem(item);
  return { item, res, url: openUrl(item, res, own[0], own[0], proxies) };
}

test('redirection ouverte : « /login?url= » sur un hôte inconnu n’est jamais ouvert tel quel', async () => {
  const { item, res, url } = await opened(UNKNOWN_HOST);
  assert.equal(item.kind, 'url');
  assert.equal(item.url, SD);
  assert.equal(item.cleanUrl, SD); // le bloc « Lien propre à partager » reste affiché
  assert.deepEqual(item.foreign, { url: UNKNOWN_HOST, host: 'site-quelconque.example' });
  assert.equal(url, VIA_UB);
  assert.equal(isOpenable(res), true); // il s'ouvre, mais chez le proxy de l'utilisateur
  // Même lien reçu dans une adresse « ?etab=u-bordeaux&url=… » (encodé) : même résultat.
  const shared = sharedInputFromParams(new URLSearchParams(`etab=u-bordeaux&url=${encodeURIComponent(UNKNOWN_HOST)}`));
  assert.equal((await opened(shared)).url, VIA_UB);
});

test('lien d’un collègue (proxy de Lille), avec l’UB seule : rouvert via l’UB', async () => {
  const { item, url } = await opened(LILLE);
  assert.equal(item.kind, 'url');
  assert.equal(item.foreign.host, 'www-sciencedirect-com.ressources-electroniques.univ-lille.fr');
  assert.equal(item.cleanUrl, SD);
  assert.equal(url, VIA_UB);
  // Historique : c'est l'article d'origine qui est gardé, pas le lien de Lille.
  assert.equal(makeEntry(item, { status: 'ok', url: item.url, proxy: true }).url, SD);
});

test('lien proxifié par un proxy de la chaîne : ouvert tel quel', async () => {
  const own = `https://www-sciencedirect-com.docelec.u-bordeaux.fr${new URL(SD).pathname}`;
  const first = await opened(own);
  assert.equal(first.item.kind, 'proxied');
  assert.equal(first.item.foreign, undefined);
  assert.equal(first.url, own);
  // Second établissement de la liste (UB puis INSB) : son lien reste ouvert tel quel.
  const viaInsb = `https://insb.bib.cnrs.fr/login?url=${SD}`;
  const second = await opened(viaInsb, [UB, INSB]);
  assert.equal(second.item.kind, 'proxied');
  assert.equal(second.url, viaInsb);
  // Sans l'INSB dans la liste, le même lien est celui d'un autre établissement.
  const alone = await opened(viaInsb, [UB]);
  assert.equal(alone.item.kind, 'url');
  assert.equal(alone.url, VIA_UB);
});

test('« Avec… » un autre de ses établissements : le lien d’origine passe par celui-là', async () => {
  const own = `https://www-sciencedirect-com.docelec.u-bordeaux.fr${new URL(SD).pathname}`;
  const [item] = parse(own, [UB, INSB]);
  const res = await resolver.resolveItem(item);
  assert.equal(openUrl(item, res, INSB, UB, KNOWN), `https://insb.bib.cnrs.fr/login?url=${SD}`);
  assert.equal(openUrl(item, res, UB, UB, KNOWN), own);
});

test('proxy personnalisé : ses liens sont « à moi » ; sans lui, ce sont ceux d’un autre site', async () => {
  const custom = { kind: 'custom', id: 'perso-labo', name: 'Proxy du labo', template: 'https://ezproxy.labo-exemple.fr/login?url={url}', hostSuffix: 'ezproxy.labo-exemple.fr', loginUrl: '' };
  const settings = normalizeSettings({ version: 2, chosen: true, proxies: [{ kind: 'establishment', id: 'u-bordeaux' }, custom] }, CATALOG);
  const chain = proxyChain(chosenProxies(settings, CATALOG));
  const known = knownProxies(settings, CATALOG);
  const link = `https://www-sciencedirect-com.ezproxy.labo-exemple.fr${new URL(SD).pathname}`;
  const mine = await opened(link, chain, known);
  assert.equal(mine.item.kind, 'proxied');
  assert.equal(mine.url, link);
  // Le même lien chez quelqu'un qui n'a pas ce proxy : hôte inconnu, article introuvable par son seul nom d'hôte.
  const [other] = parse(link);
  assert.equal(other.kind, 'url'); // ni proxifié ni reconnu : un simple lien, qui passera par l'UB
  assert.equal(new URL(openUrl(other, await resolver.resolveItem(other), UB, UB, KNOWN)).hostname, 'docelec.u-bordeaux.fr');
  // Sa forme « login?url= » est reconnue : l'article est rouvert via l'UB.
  assert.equal((await opened(`https://ezproxy.labo-exemple.fr/login?url=${SD}`)).url, VIA_UB);
});

test('redirecteur OpenAthens : celui d’un autre établissement n’est pas « à moi »', async () => {
  const enc = encodeURIComponent(SD);
  const antilles = `https://go.openathens.net/redirector/univ-antilles.fr?url=${enc}`;
  const other = `https://go.openathens.net/redirector/autre-etablissement.example?url=${enc}`;
  // Avec l'UB seule : les deux sont rouverts via l'UB.
  assert.equal((await opened(antilles)).url, VIA_UB);
  assert.equal((await opened(other)).url, VIA_UB);
  // Avec les Antilles : son propre redirecteur s'ouvre tel quel…
  const mine = await opened(antilles, [ANTILLES]);
  assert.equal(mine.item.kind, 'proxied');
  assert.equal(mine.url, antilles);
  // … mais pas celui d'un autre établissement, bien qu'il soit sur le même hôte.
  const foreign = await opened(other, [ANTILLES]);
  assert.equal(foreign.item.kind, 'url');
  assert.equal(foreign.item.foreign.host, 'go.openathens.net');
  assert.equal(foreign.url, antilles);
});

test('lien d’origine introuvable : aucune ouverture automatique, seulement « Ouvrir quand même »', async () => {
  const cases = [
    'https://site-quelconque.example/login?url=pas-une-adresse',
    'https://site-quelconque.example/login?qurl=ezp.2AAAA', // forme masquée d'EZproxy, illisible
    'http://ezproxy.univ-tln.fr:2051/science/article/pii/S0302283816307126', // adressage par port d'un autre établissement
  ];
  for (const link of cases) {
    const { item, res, url } = await opened(link);
    assert.equal(item.kind, 'foreign', link);
    assert.equal(item.host, new URL(link).hostname, link);
    assert.equal(res.status, 'foreign', link);
    assert.equal(isOpenable(res), false, link); // ni « Tout ouvrir »…
    assert.equal(needsExplicitOpen(res), true, link); // … ni Entrée, ni lien ?url=, ni partage
    assert.equal(url, link, link); // « Ouvrir quand même » : le lien tel qu'il a été collé
  }
  // Le même lien par port, chez un usager de Toulon : c'est son proxy, il s'ouvre tel quel.
  assert.equal((await opened(cases[2], [TOULON])).item.kind, 'proxied');
});

test('établissement retiré des Réglages : son ancien lien n’hérite pas du résultat gardé en mémoire', async () => {
  const link = 'http://ezproxy.univ-tln.fr:2051/science/article/pii/S0302283816307126';
  const [mine] = parse(link, [TOULON]);
  assert.equal((await resolver.resolveItem(mine)).status, 'proxied');
  // Même fenêtre, même résolveur, mais Toulon n'est plus dans la liste.
  const [after] = parse(link, [UB]);
  assert.notEqual(after.key, mine.key);
  const res = await resolver.resolveItem(after);
  assert.equal(res.status, 'foreign');
  assert.equal(isOpenable(res), false);
});

test('liens emboîtés : on remonte jusqu’à l’article', async () => {
  const nested = `https://site-quelconque.example/login?url=${LILLE}`;
  assert.equal((await opened(nested)).url, VIA_UB);
  const throughMine = `https://site-quelconque.example/login?url=https://docelec.u-bordeaux.fr/login?url=${SD}`;
  assert.equal((await opened(throughMine)).url, VIA_UB);
});

test('proxify : l’adresse rendue commence toujours chez le proxy demandé', () => {
  const links = [UNKNOWN_HOST, LILLE, `https://go.openathens.net/redirector/autre-etablissement.example?url=${encodeURIComponent(SD)}`, 'https://site-quelconque.example/login?url=pas-une-adresse', 'http://ezproxy.univ-tln.fr:2051/x'];
  for (const link of links) {
    assert.equal(new URL(proxify(link, UB, KNOWN)).hostname, 'docelec.u-bordeaux.fr', link);
    assert.equal(new URL(reopenWith(link, UB, KNOWN)).hostname, 'docelec.u-bordeaux.fr', link);
  }
  assert.equal(proxify(UNKNOWN_HOST, UB, KNOWN), VIA_UB);
  assert.equal(proxify(LILLE, UB, KNOWN), VIA_UB);
  // Un lien déjà chez ce proxy : tel quel (jamais de double proxy).
  assert.equal(proxify(VIA_UB, UB, KNOWN), VIA_UB);
});

test('adresse d’éditeur qui a la forme d’un lien proxifié : elle passe quand même par le proxy', async () => {
  // doi.org renvoie une adresse « /login?url= » sur un hôte inconnu : elle n'est pas ouverte telle quelle.
  const { doi } = ARTICLES.bjui;
  const fetch = async (url) =>
    url.includes('doi.org/api/handles/')
      ? { ok: true, status: 200, json: async () => ({ responseCode: 1, handle: doi, values: [{ index: 1, type: 'URL', data: { format: 'string', value: UNKNOWN_HOST } }] }) }
      : { ok: false, status: 404, json: async () => ({}) };
  const r = createResolver({ fetch, ncbiIntervalMs: 0, titleTimeoutMs: 20 });
  const res = await r.resolveItem(parseInput(doi).items[0]);
  assert.equal(res.url, UNKNOWN_HOST);
  assert.equal(targetUrl(res, UB, KNOWN), VIA_UB);
});

test('dans une liste : le lien d’un autre établissement et l’article lui-même ne font qu’un', () => {
  const { items } = analyzeInput(`${LILLE}\n${SD}`, { proxies: KNOWN, own: [UB] });
  assert.equal(items.length, 1);
  assert.equal(items[0].url, SD);
});

test('sans proxy choisi indiqué, aucun lien proxifié n’est « à moi » (réglage par défaut prudent)', () => {
  const [item] = parseInput(VIA_UB, { proxies: KNOWN }).items;
  assert.equal(item.kind, 'url');
  assert.equal(item.foreign.host, 'docelec.u-bordeaux.fr');
});
