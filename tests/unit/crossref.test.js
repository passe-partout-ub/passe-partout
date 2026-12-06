/**
 * A8 — Crossref : adresse de contact (« mailto »), limiteur propre, nouvelle tentative après un refus (HTTP 429).
 * Limites annoncées par Crossref : sans adresse, 5 appels par seconde, un seul à la fois, 1 recherche par seconde ;
 * avec une adresse, 10 par seconde, 3 à la fois, 3 recherches par seconde.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeInput, CONTACT_EMAIL, createCrossrefLimiter, createResolver, CROSSREF_LIMITS, makeEntry, parseInput, retryAfterMs, withTitle } from '../../src/core/index.js';
import { ARTICLES } from '../fixtures.js';
import { LONG_ARTICLES } from '../fixtures-long-list.js';
import { REFS } from '../fixtures-references.js';

const { bjui, bjuiPmc, wju } = ARTICLES;
const MAIL = 'contact@passe-partout.example'; // adresse d'essai (domaine réservé aux exemples)
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('l’adresse de contact est une constante du projet (vide tant qu’elle n’est pas fournie)', () => {
  assert.equal(typeof CONTACT_EMAIL, 'string');
  assert.ok(CONTACT_EMAIL === '' || /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(CONTACT_EMAIL));
  // Jamais une adresse personnelle.
  assert.doesNotMatch(CONTACT_EMAIL, /gmail|hotmail|outlook|yahoo|icloud|orange|free\.fr/i);
});

test('limites de Crossref : anonyme et avec adresse de contact', () => {
  assert.deepEqual(CROSSREF_LIMITS.anonymous, { concurrency: 1, intervalMs: 200, searchIntervalMs: 1000 });
  assert.deepEqual(CROSSREF_LIMITS.polite, { concurrency: 3, intervalMs: 100, searchIntervalMs: 334 });
});

/** Lance n appels dans un limiteur, avec une horloge simulée ; rend les heures de départ et le maximum d'appels simultanés. */
async function runLimiter(limits, n, { search = false } = {}) {
  let clock = 0;
  const limiter = createCrossrefLimiter({ ...limits, now: () => clock, sleep: async (ms) => { clock += ms; } });
  const starts = [];
  let active = 0;
  let peak = 0;
  await Promise.all(
    Array.from({ length: n }, () =>
      limiter(
        async () => {
          starts.push(clock);
          active += 1;
          peak = Math.max(peak, active);
          await pause(4);
          active -= 1;
        },
        { search },
      ),
    ),
  );
  const gaps = starts.slice(1).map((t, i) => t - starts[i]);
  return { peak, gaps };
}

test('sans adresse de contact : un seul appel à la fois, 5 par seconde au plus', async () => {
  const { peak, gaps } = await runLimiter(CROSSREF_LIMITS.anonymous, 8);
  assert.equal(peak, 1);
  assert.ok(gaps.every((g) => g >= 200), JSON.stringify(gaps));
});

test('avec adresse de contact : 3 appels à la fois, 10 par seconde au plus', async () => {
  const { peak, gaps } = await runLimiter(CROSSREF_LIMITS.polite, 12);
  assert.equal(peak, 3);
  assert.ok(gaps.every((g) => g >= 100), JSON.stringify(gaps));
});

test('recherches : espacées d’au moins 1 s sans adresse, 3 par seconde avec', async () => {
  const anonymous = await runLimiter(CROSSREF_LIMITS.anonymous, 4, { search: true });
  assert.ok(anonymous.gaps.every((g) => g >= 1000), JSON.stringify(anonymous.gaps));
  const polite = await runLimiter(CROSSREF_LIMITS.polite, 4, { search: true });
  assert.ok(polite.gaps.every((g) => g >= 334), JSON.stringify(polite.gaps));
});

test('pause demandée par Crossref : aucun départ avant la fin du délai', async () => {
  let clock = 0;
  const limiter = createCrossrefLimiter({ ...CROSSREF_LIMITS.anonymous, now: () => clock, sleep: async (ms) => { clock += ms; } });
  await limiter(async () => {});
  limiter.pause(3000);
  let startedAt = null;
  await limiter(async () => {
    startedAt = clock;
  });
  assert.ok(startedAt >= 3000, String(startedAt));
});

test('Retry-After : secondes ou date HTTP', () => {
  assert.equal(retryAfterMs('3'), 3000);
  assert.equal(retryAfterMs(' 0 '), 0);
  assert.equal(retryAfterMs('1.5'), 1500);
  const nowMs = Date.parse('Sun, 06 Dec 2026 10:00:00 GMT');
  assert.equal(retryAfterMs('Sun, 06 Dec 2026 10:00:05 GMT', nowMs), 5000);
  assert.equal(retryAfterMs('Sun, 06 Dec 2026 09:00:00 GMT', nowMs), 0); // date déjà passée
  assert.equal(retryAfterMs(null), null);
  assert.equal(retryAfterMs(undefined), null);
  assert.equal(retryAfterMs('bientôt'), null);
});

// ---------- Résolveur ----------

const handle = (doi) => ({ responseCode: 1, handle: doi, values: [{ index: 1, type: 'URL', data: { format: 'string', value: `https://exemple.org/${doi}` } }] });
const work = (doi, title = `Titre de ${doi}`) => ({ status: 'ok', message: { DOI: doi, title: [title], 'container-title': ['BJU International'], author: [{ family: 'Brant', given: 'Aaron' }], issued: { 'date-parts': [[2023]] }, resource: { primary: { URL: `https://exemple.org/${doi}` } } } });
const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => '' });
const refused = (retryAfter = null) => ({ ok: false, status: 429, headers: { get: (name) => (name.toLowerCase() === 'retry-after' ? retryAfter : null) }, json: async () => ({}) });

/**
 * Faux Crossref et faux doi.org. crossref(url, numéro de l'appel) rend la réponse de Crossref ;
 * le nombre d'appels simultanés à Crossref est mesuré.
 */
function fakeFetch(crossref = (url) => ok(work(decodeURIComponent(url.split('/works/')[1].split('?')[0]))), { delay = 3 } = {}) {
  const calls = [];
  const state = { active: 0, peak: 0, crossref: 0 };
  const fn = async (url) => {
    calls.push(url);
    if (url.startsWith('https://doi.org/api/handles/')) return ok(handle(decodeURIComponent(url.split('/handles/')[1].split('?')[0])));
    if (url.startsWith('https://api.crossref.org/')) {
      state.crossref += 1;
      const n = state.crossref;
      state.active += 1;
      state.peak = Math.max(state.peak, state.active);
      await pause(delay);
      state.active -= 1;
      return crossref(url, n);
    }
    return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
  };
  fn.calls = calls;
  fn.state = state;
  fn.crossrefCalls = () => calls.filter((u) => u.startsWith('https://api.crossref.org/'));
  return fn;
}
// Pas d'attente réelle dans les tests : les délais demandés sont notés.
const quick = (waits = []) => ({ ncbiIntervalMs: 0, crossrefIntervalMs: 0, crossrefSearchIntervalMs: 0, titleTimeoutMs: 400, sleep: async (ms) => waits.push(ms) });
const doiItem = (doi) => parseInput(doi, {}).items[0];
// Trente DOI réels (tests/fixtures-long-list.js) : l'essai du brief, 30 appels d'affilée.
const thirty = LONG_ARTICLES.slice(0, 30).map(([, doi]) => doi);

test('sans adresse de contact : aucun « mailto », et jamais deux appels à Crossref en même temps', async () => {
  const fetch = fakeFetch();
  // Un seul appel à la fois : les 30 titres arrivent l'un après l'autre (délai d'attente allongé pour les avoir tous).
  const resolver = createResolver({ fetch, ...quick(), titleTimeoutMs: 5000, contactEmail: '' });
  const results = await Promise.all(resolver.resolveItems(thirty.map(doiItem)));
  assert.equal(results.filter((r) => r.title).length, 30);
  assert.equal(fetch.crossrefCalls().length, 30);
  assert.equal(fetch.state.peak, 1); // l'essai du brief : 30 appels à 6 de front donnaient un refus
  assert.ok(!fetch.calls.some((u) => u.includes('mailto')));
});

test('avec adresse de contact : « mailto » sur tous les appels à Crossref, et sur eux seuls ; 3 appels à la fois', async () => {
  const fetch = fakeFetch((url) => (url.includes('query.bibliographic') ? ok({ message: { items: [] } }) : ok(work(decodeURIComponent(url.split('/works/')[1].split('?')[0])))));
  const resolver = createResolver({ fetch, ...quick(), titleTimeoutMs: 5000, contactEmail: MAIL });
  await Promise.all(resolver.resolveItems(thirty.map(doiItem)));
  await resolver.metadataFor({ doi: bjui.doi });
  const [ref] = analyzeInput(`1. ${REFS[0].text}\n2. ${REFS[1].text}`, {}).items;
  await resolver.crossrefCandidates(ref.citation);
  const crossref = fetch.crossrefCalls();
  assert.equal(crossref.length, 32);
  assert.ok(crossref.every((u) => u.endsWith(`mailto=${encodeURIComponent(MAIL)}`)), crossref.find((u) => !u.includes('mailto')));
  assert.ok(crossref.some((u) => u.includes(`/works/${thirty[0]}?mailto=`) || u.includes(`/works/${encodeURIComponent(thirty[0])}?mailto=`)));
  assert.ok(crossref.some((u) => u.includes('query.bibliographic=') && u.includes('&rows=3&') && u.includes('&mailto=')));
  assert.ok(!fetch.calls.some((u) => !u.startsWith('https://api.crossref.org/') && u.includes('mailto')));
  assert.equal(fetch.state.peak, 3);
});

test('refus de Crossref (HTTP 429) : une nouvelle tentative, après le délai de Retry-After', async () => {
  const waits = [];
  const fetch = fakeFetch((url, n) => (n === 1 ? refused('3') : ok(work(bjui.doi, 'Titre retrouvé'))));
  const resolver = createResolver({ fetch, ...quick(waits) });
  const res = await resolver.resolveItem(doiItem(bjui.doi));
  assert.equal(res.title, 'Titre retrouvé');
  assert.equal(fetch.crossrefCalls().length, 2);
  assert.ok(waits.some((ms) => ms > 2900 && ms <= 3000), JSON.stringify(waits)); // 3 secondes demandées
});

test('refus sans Retry-After lisible (cas du navigateur) : nouvelle tentative après 2 secondes', async () => {
  const waits = [];
  const fetch = fakeFetch((url, n) => (n === 1 ? { ok: false, status: 429, json: async () => ({}) } : ok(work(bjui.doi))));
  const resolver = createResolver({ fetch, ...quick(waits) });
  const res = await resolver.resolveItem(doiItem(bjui.doi));
  assert.ok(res.title);
  assert.ok(waits.some((ms) => ms > 1900 && ms <= 2000), JSON.stringify(waits));
});

test('une seule nouvelle tentative, et aucune si Crossref demande d’attendre trop longtemps', async () => {
  // Deux refus de suite : on s'arrête là, l'article s'ouvre quand même (sans titre).
  const twice = fakeFetch(() => refused('1'));
  const res = await createResolver({ fetch: twice, ...quick() }).resolveItem(doiItem(bjui.doi));
  assert.equal(twice.crossrefCalls().length, 2);
  assert.deepEqual([res.status, res.title], ['ok', null]);
  // Retry-After de deux minutes : pas de nouvelle tentative.
  const long = fakeFetch(() => refused('120'));
  const waits = [];
  const res2 = await createResolver({ fetch: long, ...quick(waits) }).resolveItem(doiItem(wju.doi));
  assert.equal(long.crossrefCalls().length, 1);
  assert.deepEqual([res2.status, res2.title], ['ok', null]);
  assert.ok(!waits.some((ms) => ms > 10000));
});

test('export RIS : la notice est complète malgré un refus (le défaut constaté)', async () => {
  const fetch = fakeFetch((url, n) => (n === 1 ? refused('1') : ok(work(bjuiPmc.doi, 'Findings from an international survey'))));
  const resolver = createResolver({ fetch, ...quick() });
  const record = await resolver.metadataFor({ doi: bjuiPmc.doi });
  assert.equal(record.title, 'Findings from an international survey');
  assert.equal(record.authors.length, 1);
  assert.equal(fetch.crossrefCalls().length, 2);
});

test('recherche bibliographique : nouvelle tentative après un refus', async () => {
  const fetch = fakeFetch((url, n) => (n === 1 ? refused('1') : ok({ message: { items: [] } })));
  const resolver = createResolver({ fetch, ...quick() });
  const [ref] = analyzeInput(`1. ${REFS[0].text}\n2. ${REFS[1].text}`, {}).items;
  assert.deepEqual(await resolver.crossrefCandidates(ref.citation), []);
  assert.equal(fetch.crossrefCalls().length, 2);
});

test('une seule requête Crossref par DOI : le titre et la notice de l’export viennent du même appel', async () => {
  const fetch = fakeFetch();
  const resolver = createResolver({ fetch, ...quick() });
  const res = await resolver.resolveItem(doiItem(bjui.doi));
  const record = await resolver.metadataFor({ doi: bjui.doi.toUpperCase() });
  assert.equal(res.title, record.title);
  assert.equal(fetch.crossrefCalls().length, 1);
});

test('titre arrivé après le délai d’attente : la ligne s’affiche sans lui, puis il la complète', async () => {
  const updates = [];
  const fetch = fakeFetch(undefined, { delay: 60 });
  const resolver = createResolver({ fetch, ncbiIntervalMs: 0, crossrefIntervalMs: 0, titleTimeoutMs: 10, onUpdate: (item, res) => updates.push([item.key, res.title]) });
  const item = doiItem(bjui.doi);
  const first = await resolver.resolveItem(item);
  assert.deepEqual([first.status, first.title, first.titlePending], ['ok', null, true]);
  // Ouvert tout de suite : l'historique n'a pas encore le titre.
  let history = [makeEntry(item, first)];
  assert.equal(history[0].title, null);
  await pause(120);
  assert.deepEqual(updates, [[item.key, `Titre de ${bjui.doi}`]]);
  const again = await resolver.resolveItem(item);
  assert.equal(again.title, `Titre de ${bjui.doi}`);
  assert.equal('titlePending' in again, false);
  // L'historique est complété, sans toucher aux autres articles.
  const other = { at: '2026-12-06T10:00:00.000Z', title: null, doi: wju.doi, url: 'https://exemple.org/x', proxy: true };
  history = withTitle([...history, other], bjui.doi.toUpperCase(), again.title);
  assert.deepEqual(history.map((e) => e.title), [`Titre de ${bjui.doi}`, null]);
});

test('historique : withTitle ne change rien s’il n’y a rien à compléter', () => {
  const history = [{ at: '2026-12-06T10:00:00.000Z', title: 'Déjà là', doi: bjui.doi, url: 'https://exemple.org/a', proxy: true }];
  assert.equal(withTitle(history, bjui.doi, 'Autre titre'), history);
  assert.equal(withTitle(history, wju.doi, 'Titre'), history);
  assert.equal(withTitle(history, null, 'Titre'), history);
  assert.equal(withTitle(history, bjui.doi, null), history);
});
