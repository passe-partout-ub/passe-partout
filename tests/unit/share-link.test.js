/**
 * C2 — « Copier un lien Passe-Partout » : un lien vers la version web, sans établissement, qui s'ouvre via celui de la
 * personne qui le reçoit. Articles réels (tests/fixtures.js) ; le DOI à caractères spéciaux est celui d'un article de
 * The Prostate (1999), vérifié via Crossref et doi.org le 7 décembre 2026.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeInput, makeEntry, PAGES_URL, SHARE_LINK_MAX, sharedInputFromParams, shareLink, shareListLink, shareTarget } from '../../src/core/index.js';
import { KNOWN, UB } from '../catalog.js';
import { ARTICLES, SCIENCEDIRECT_URL } from '../fixtures.js';
import { LONG_ARTICLES } from '../fixtures-long-list.js';

const { bjui, jUrolOld, jUrolNoDoi, bjuiPmc } = ARTICLES;
// Labrie et al., The Prostate 1999;40:132-134 : parenthèses, chevrons, deux-points, point-virgule.
const SICI = '10.1002/(sici)1097-0045(19990701)40:2<132::aid-pros10>3.3.co;2-0';
const options = { proxies: KNOWN, own: [UB] };
const keysOf = (text) => analyzeInput(text, options).items.map((item) => item.key);
/** Ce que la version web lira en ouvrant ce lien : le texte donné à l'analyse. */
const received = (link) => sharedInputFromParams(new URL(link).searchParams);

test('un article : son DOI, sinon son PMID, sinon son lien d’origine', () => {
  assert.deepEqual(shareTarget({ doi: bjui.doi, pmid: bjui.pmid, url: SCIENCEDIRECT_URL }), { doi: bjui.doi });
  assert.deepEqual(shareTarget({ doi: null, pmid: jUrolNoDoi.pmid, url: `https://pubmed.ncbi.nlm.nih.gov/${jUrolNoDoi.pmid}/` }), { pmid: jUrolNoDoi.pmid });
  assert.deepEqual(shareTarget({ url: SCIENCEDIRECT_URL }), { url: SCIENCEDIRECT_URL });
  assert.equal(shareTarget({}), null);
  assert.equal(shareTarget(null), null);
  assert.equal(shareTarget({ url: 'javascript:alert(1)' }), null);
  assert.equal(shareTarget({ pmid: 'abc', url: 'pas une adresse' }), null);
});

test('lien vers un article : adresse de la version web, « ?url= », sans établissement', () => {
  assert.equal(PAGES_URL, 'https://passe-partout-ub.github.io/passe-partout/');
  assert.equal(shareLink({ doi: bjui.doi, pmid: bjui.pmid }), `${PAGES_URL}?url=10.1111/bju.16637`);
  assert.equal(shareLink({ pmid: jUrolNoDoi.pmid }), `${PAGES_URL}?url=${jUrolNoDoi.pmid}`);
  assert.equal(shareLink({ url: SCIENCEDIRECT_URL }), `${PAGES_URL}?url=${SCIENCEDIRECT_URL}`);
  assert.equal(shareLink({}), null);
  for (const link of [shareLink({ doi: bjui.doi }), shareLink({ pmid: jUrolNoDoi.pmid }), shareLink({ url: SCIENCEDIRECT_URL })]) {
    assert.deepEqual([...new URL(link).searchParams.keys()], ['url'], link);
    assert.doesNotMatch(link, /etab=/);
  }
});

test('DOI à parenthèses et à caractères spéciaux : encodés, et relus tels quels', () => {
  const old = shareLink({ doi: jUrolOld.doi });
  assert.equal(old, `${PAGES_URL}?url=10.1016/s0022-5347%2817%2931673-7`);
  assert.equal(received(old), jUrolOld.doi);
  const sici = shareLink({ doi: SICI });
  assert.equal(sici, `${PAGES_URL}?url=10.1002/%28sici%291097-0045%2819990701%2940:2%3C132::aid-pros10%3E3.3.co%3B2-0`);
  assert.equal(received(sici), SICI);
  // Aucun caractère qu'une messagerie couperait ou qu'un navigateur réécrirait.
  for (const link of [old, sici]) assert.match(link.slice(PAGES_URL.length), /^\?url=[A-Za-z0-9._~%:/-]+$/);
  // Un lien d'origine avec ses propres paramètres : ils restent ceux de l'article.
  const withQuery = 'https://www.example.org/article?id=12&lang=fr#resume';
  const link = shareLink({ url: withQuery });
  assert.equal(link, `${PAGES_URL}?url=https://www.example.org/article%3Fid%3D12%26lang%3Dfr%23resume`);
  assert.equal(received(link), withQuery);
});

test('jamais de lien proxifié ni de paramètre de suivi', () => {
  // Lien proxifié par l'établissement de l'utilisateur, ou par un autre : c'est le lien d'origine qui part.
  const ub = SCIENCEDIRECT_URL.replace('https://www.sciencedirect.com', 'https://www-sciencedirect-com.docelec.u-bordeaux.fr');
  const lille = SCIENCEDIRECT_URL.replace('https://www.sciencedirect.com', 'https://www-sciencedirect-com.ressources-electroniques.univ-lille.fr');
  const login = `https://docelec.u-bordeaux.fr/login?url=${SCIENCEDIRECT_URL}`;
  for (const url of [ub, lille, login]) {
    assert.equal(shareLink({ url }, { known: KNOWN }), `${PAGES_URL}?url=${SCIENCEDIRECT_URL}`, url);
  }
  // Lien proxifié dont l'article d'origine est introuvable : rien à partager.
  assert.equal(shareLink({ url: 'https://site-quelconque.example/login?url=pas-une-adresse' }, { known: KNOWN }), null);
  assert.equal(shareLink({ url: 'https://docelec.u-bordeaux.fr/login' }, { known: KNOWN }), null);
  // Paramètres de suivi retirés, les autres gardés.
  assert.equal(shareLink({ url: `${SCIENCEDIRECT_URL}?utm_source=mail&via%3Dihub=1&fbclid=abc` }), `${PAGES_URL}?url=${SCIENCEDIRECT_URL}%3Fvia%253Dihub%3D1`);
  // Aucun nom de proxy dans les liens fabriqués à partir d'un historique (le lien d'origine y est gardé).
  const [proxied] = analyzeInput(ub, options).items;
  const entry = makeEntry(proxied, { status: 'proxied', url: proxied.url, proxy: false });
  assert.doesNotMatch(shareLink(entry, { known: KNOWN }), /docelec|login/);
  assert.equal(received(shareLink(entry, { known: KNOWN })), SCIENCEDIRECT_URL);
});

test('aller-retour : le lien d’un article redonne le même élément', () => {
  const cases = [bjui.doi, jUrolOld.doi, SICI, `PMID: ${jUrolNoDoi.pmid}`, SCIENCEDIRECT_URL, `https://pmc.ncbi.nlm.nih.gov/articles/${bjuiPmc.pmc}/`];
  for (const text of cases) {
    const [item] = analyzeInput(text, options).items;
    const link = shareLink({ doi: item.doi, pmid: item.pmid, url: item.url }, { known: KNOWN });
    assert.deepEqual(keysOf(received(link)), [item.key], text);
  }
});

test('aller-retour : le lien d’une liste redonne les mêmes éléments, dans l’ordre', () => {
  // DOI à parenthèses, DOI à caractères spéciaux, PMID sans DOI, lien d'éditeur, lien PubMed Central : un article par ligne.
  const text = [jUrolOld.doi, `PMID: ${jUrolNoDoi.pmid}`, bjui.doi, SICI, SCIENCEDIRECT_URL, `https://pmc.ncbi.nlm.nih.gov/articles/${bjuiPmc.pmc}/`].join('\n');
  const { items } = analyzeInput(text, options);
  assert.deepEqual(items.map((i) => i.kind), ['doi', 'pmid', 'doi', 'doi', 'url', 'free']);
  const plan = shareListLink(items.map((item) => ({ doi: item.doi, pmid: item.pmid, url: item.url })), { known: KNOWN });
  assert.deepEqual([plan.count, plan.skipped, plan.fits], [6, 0, 6]);
  assert.ok(plan.url.startsWith(`${PAGES_URL}?text=doi:10.1016/s0022-5347%2817%2931673-7%0Ahttps://pubmed.ncbi.nlm.nih.gov/${jUrolNoDoi.pmid}%0Adoi:10.1111/bju.16637%0A`), plan.url);
  assert.deepEqual([...new URL(plan.url).searchParams.keys()], ['text']);
  assert.equal(received(plan.url).split('\n').length, 6);
  assert.deepEqual(keysOf(received(plan.url)), items.map((item) => item.key));
  // Deux DOI voisins, ou un DOI et un PMID voisins, restent deux articles (ni recollés, ni regroupés).
  const pair = shareListLink([{ doi: bjui.doi }, { pmid: jUrolNoDoi.pmid }, { doi: jUrolOld.doi }]);
  assert.deepEqual(keysOf(received(pair.url)), [`doi:${bjui.doi}`, `pmid:${jUrolNoDoi.pmid}`, `doi:${jUrolOld.doi}`]);
});

test('liste : sans doublon, et les articles sans rien à partager sont comptés à part', () => {
  const plan = shareListLink([{ doi: bjui.doi }, { doi: bjui.doi, pmid: bjui.pmid }, {}, { url: 'https://site-quelconque.example/login?url=pas-une-adresse' }], { known: KNOWN });
  assert.deepEqual([plan.count, plan.skipped, plan.fits], [1, 2, 1]);
  assert.equal(plan.url, `${PAGES_URL}?text=doi:10.1111/bju.16637`);
  assert.deepEqual(shareListLink([{}, {}]), { url: null, count: 0, skipped: 2, fits: 0, short: null });
});

test('plafond : 1 800 caractères ; au-delà, pas de lien, et le nombre d’articles qui tiennent', () => {
  assert.equal(SHARE_LINK_MAX, 1800);
  const articles = LONG_ARTICLES.map(([pmid, doi]) => ({ pmid, doi }));
  // Soixante articles de BJU International : le lien tient.
  const sixty = shareListLink(articles);
  assert.equal(sixty.count, 60);
  assert.ok(sixty.url && sixty.url.length <= SHARE_LINK_MAX, String(sixty.url?.length));
  assert.equal(keysOf(received(sixty.url)).length, 60);
  // Les mêmes, désignés par leur adresse PubMed (comme des articles sans DOI) : trop long.
  const long = shareListLink(articles.map(({ pmid }) => ({ pmid })));
  assert.equal(long.url, null);
  assert.equal(long.count, 60);
  assert.ok(long.fits > 0 && long.fits < 60, String(long.fits));
  // Le lien court contient les premiers articles, et pas un de plus.
  assert.ok(long.short.length <= SHARE_LINK_MAX);
  assert.deepEqual(keysOf(received(long.short)), LONG_ARTICLES.slice(0, long.fits).map(([pmid]) => `pmid:${pmid}`));
  assert.ok(shareListLink(articles.slice(0, long.fits + 1).map(({ pmid }) => ({ pmid }))).url === null);
  // Plafond réglable (tests) : un seul article ne tient pas dans dix caractères.
  assert.deepEqual(shareListLink([{ doi: bjui.doi }], { max: 10 }), { url: null, count: 1, skipped: 0, fits: 0, short: null });
});

test('documentation : le lien est fabriqué sur l’ordinateur, sans établissement ni lien proxifié', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const privacy = read('src/web/confidentialite.html');
  assert.match(privacy, /« Copier un lien Passe-Partout » et « Copier un lien vers cette liste » fabriquent un tel lien sur votre ordinateur/);
  assert.match(privacy, /jamais votre établissement, ni un lien proxifié, ni un paramètre de suivi/);
  assert.match(read('src/web/info.html'), /Copier un lien Passe-Partout/);
  assert.match(read('README.md'), /### Envoyer un article à un collègue/);
  // Rien de nouveau dans la mesure d'audience : toujours les trois mêmes chemins.
  const stats = readFileSync(new URL('../../src/web/stats.js', import.meta.url), 'utf8');
  assert.ok(stats.includes('const SAFE_PATH = /^(?:\\/|article-ouvert|etab\\/[a-z0-9][a-z0-9-]*)$/;'));
  assert.doesNotMatch(readFileSync(new URL('../../src/core/share.js', import.meta.url), 'utf8'), /goatcounter|stats\.js|\.track\(/i);
});
