/**
 * A4 — Une citation copiée de PubMed (DOI + PMID, parfois PMCID) = un seul article.
 * Citations réelles, composées au format NLM (celui du bouton « Cite » de PubMed) à partir des champs
 * renvoyés par l'API esummary du NCBI le 6 décembre 2026 (PMID 39740108 et 36424894).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeInput, createResolver, findDuplicates, makeEntry, parseInput } from '../../src/core/index.js';
import { KNOWN, UB } from '../catalog.js';
import { ARTICLES } from '../fixtures.js';

const { jUrol, bjuiPmc, bjui, wju } = ARTICLES;

// J Urol : DOI + PMID.
const CITE_DOI_PMID =
  'Ha A, Zhang CA, Li S, Langroudi AP, Basran S, Scott M, Glover F, Del Giudice F, Eisenberg ML. A Contemporary Estimate of Vasectomy Failure in the United States: Analysis of US Claims Data. J Urol. 2025 May;213(5):638-647. doi: 10.1097/JU.0000000000004405. Epub 2024 Dec 31. PMID: 39740108.';
// BJU Int : DOI + PMID + PMCID.
const CITE_WITH_PMCID =
  'Brant A, Campi R, Carrion DM, Esperto F, Sze C, Johnson JP, Hu JC, Borregales LD; ICE‐OUT (International Collaboration on Experiences and Opinions of Urology Trainees) Collaborators. Findings from an international survey of urology trainee experience with prostate biopsy. BJU Int. 2023 Jun;131(6):705-711. doi: 10.1111/bju.15935. Epub 2022 Dec 13. PMID: 36424894; PMCID: PMC10205912.';
// Bloc d'identifiants de la page PubMed de cet article.
const BLOCK = 'PMID: 36424894 PMCID: PMC10205912 DOI: 10.1111/bju.15935';

const parse = (text) => parseInput(text, { proxies: KNOWN, own: [UB] }).items;
const ids = (item) => ({ kind: item.kind, doi: item.doi ?? null, pmid: item.pmid ?? null, pmc: item.pmc ?? null });

test('citation avec DOI + PMID : un seul élément, DOI en premier, PMID conservé', () => {
  const items = parse(CITE_DOI_PMID);
  assert.equal(items.length, 1);
  assert.deepEqual(ids(items[0]), { kind: 'doi', doi: jUrol.doi, pmid: jUrol.pmid, pmc: null });
  assert.equal(items[0].checkPmid, undefined); // même ligne : rien à vérifier
});

test('citation avec PMCID : un seul élément (plus de ligne « Gratuit » à part)', () => {
  const items = parse(CITE_WITH_PMCID);
  assert.equal(items.length, 1);
  assert.deepEqual(ids(items[0]), { kind: 'doi', doi: bjuiPmc.doi, pmid: bjuiPmc.pmid, pmc: bjuiPmc.pmc });
});

test('bloc « PMID: … PMCID: … DOI: … » de la page PubMed : un seul élément', () => {
  assert.deepEqual(parse(BLOCK).map(ids), [{ kind: 'doi', doi: bjuiPmc.doi, pmid: bjuiPmc.pmid, pmc: bjuiPmc.pmc }]);
  // Le même bloc sur trois lignes, et dans l'ordre de l'export « Abstract (text) » de PubMed.
  const lines = parse('PMID: 36424894\nPMCID: PMC10205912\nDOI: 10.1111/bju.15935');
  assert.deepEqual(lines.map(ids), [{ kind: 'doi', doi: bjuiPmc.doi, pmid: bjuiPmc.pmid, pmc: bjuiPmc.pmc }]);
  assert.equal(lines[0].checkPmid, true); // lignes voisines : le résolveur vérifiera
  const exported = parse('DOI: 10.1111/bju.15935\nPMCID: PMC10205912\nPMID: 36424894 [Indexed for MEDLINE]');
  assert.deepEqual(exported.map(ids), [{ kind: 'doi', doi: bjuiPmc.doi, pmid: bjuiPmc.pmid, pmc: bjuiPmc.pmc }]);
  // Sans DOI : le PMID porte le PMCID.
  assert.deepEqual(parse('PMID: 36424894; PMCID: PMC10205912').map(ids), [{ kind: 'pmid', doi: null, pmid: bjuiPmc.pmid, pmc: bjuiPmc.pmc }]);
});

test('liens PubMed, doi.org et PMC d’un même article sur une ligne : un seul élément', () => {
  const items = parse(`https://pubmed.ncbi.nlm.nih.gov/${bjuiPmc.pmid}/ https://doi.org/${bjuiPmc.doi} https://pmc.ncbi.nlm.nih.gov/articles/${bjuiPmc.pmc}/`);
  assert.deepEqual(items.map(ids), [{ kind: 'doi', doi: bjuiPmc.doi, pmid: bjuiPmc.pmid, pmc: bjuiPmc.pmc }]);
});

test('plusieurs articles : rien n’est regroupé', () => {
  // Une liste de PMID, un par ligne.
  assert.equal(parse(`PMID: ${jUrol.pmid}\nPMID: ${bjuiPmc.pmid}`).length, 2);
  // Deux PMID sur la même ligne.
  assert.equal(parse(`PMID: ${jUrol.pmid}; PMID: ${bjuiPmc.pmid}`).length, 2);
  // Une liste d'identifiants annoncés, de plus de trois lignes : chaque ligne est un article.
  assert.equal(parse(`PMID: ${jUrol.pmid}\nDOI: ${bjui.doi}\nPMID: ${bjuiPmc.pmid}\nDOI: ${wju.doi}`).length, 4);
  // Un DOI nu puis un PMID sur la ligne suivante : deux articles différents.
  assert.deepEqual(parse(`${bjui.doi}\nPMID: ${wju.pmid}`).map((i) => i.kind), ['doi', 'pmid']);
  // Deux DOI et un PMID sur la même ligne : on ne sait pas lequel va avec lequel.
  assert.equal(parse(`doi: ${bjui.doi} ; doi: ${wju.doi} ; PMID: ${wju.pmid}`).length, 3);
});

test('référence numérotée sur plusieurs lignes : ses identifiants ne font qu’un élément', () => {
  const text = `1. ${CITE_DOI_PMID.replace(' doi: ', '\ndoi: ').replace(' PMID: ', '\nPMID: ')}\n2. ${CITE_WITH_PMCID}`;
  const { items } = analyzeInput(text, { proxies: KNOWN, own: [UB] });
  assert.deepEqual(items.map(ids), [
    { kind: 'doi', doi: jUrol.doi, pmid: jUrol.pmid, pmc: null },
    { kind: 'doi', doi: bjuiPmc.doi, pmid: bjuiPmc.pmid, pmc: bjuiPmc.pmc },
  ]);
});

// ---------- Résolution ----------

const handle = (doi, url) => ({ responseCode: 1, handle: doi, values: [{ index: 1, type: 'URL', data: { format: 'string', value: url } }] });
const summaryOf = (pmid, doi, pmc = null) => ({
  result: { uids: [pmid], [pmid]: { uid: pmid, title: 'Titre.', source: 'BJU Int', pubdate: '2023 Jun', articleids: [{ idtype: 'pubmed', value: pmid }, { idtype: 'doi', value: doi }, ...(pmc ? [{ idtype: 'pmc', value: pmc }] : [])] } },
});
/** Faux fetch : routes = [[morceau d'adresse, corps JSON ou 404]]. */
function fakeFetch(routes) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    for (const [part, body] of routes) if (url.includes(part)) return body === 404 ? { ok: false, status: 404, json: async () => ({}) } : { ok: true, status: 200, json: async () => body };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  fn.calls = calls;
  return fn;
}
const quick = { ncbiIntervalMs: 0, titleTimeoutMs: 30 };
const WILEY = `https://bjui-journals.onlinelibrary.wiley.com/doi/${bjuiPmc.doi}`;

test('résolution : le PMID et le PMCID de la citation suivent l’article jusque dans l’historique', async () => {
  const fetch = fakeFetch([['doi.org/api/handles/', handle(bjuiPmc.doi, WILEY)]]);
  const [item] = parse(CITE_WITH_PMCID);
  const res = await createResolver({ fetch, ...quick }).resolveItem(item);
  assert.equal(res.url, WILEY);
  assert.deepEqual([res.doi, res.pmid, res.pmc], [bjuiPmc.doi, bjuiPmc.pmid, bjuiPmc.pmc]);
  // PubMed est interrogé une fois (existe-t-il une version libre dans PubMed Central ?) ; sans réponse, la citation fait foi.
  assert.equal(fetch.calls.filter((u) => u.includes('esummary')).length, 1);
  const entry = makeEntry(item, res);
  assert.deepEqual([entry.doi, entry.pmid, entry.pmc], [bjuiPmc.doi, bjuiPmc.pmid, bjuiPmc.pmc]);
});

test('résolution : DOI inconnu de doi.org, le PMID de la même référence retrouve l’article', async () => {
  const cut = CITE_WITH_PMCID.replace(bjuiPmc.doi, '10.1111/bju.159'); // DOI coupé, comme dans un PDF
  const fetch = fakeFetch([
    ['handles/10.1111/bju.15935', handle(bjuiPmc.doi, WILEY)],
    ['doi.org/api/handles/', { responseCode: 100 }],
    ['esummary.fcgi', summaryOf(bjuiPmc.pmid, bjuiPmc.doi, bjuiPmc.pmc)],
  ]);
  const [item] = parse(cut);
  assert.equal(item.doi, '10.1111/bju.159');
  const res = await createResolver({ fetch, ...quick }).resolveItem(item);
  assert.equal(res.status, 'ok');
  assert.equal(res.url, WILEY);
  assert.equal(res.doi, bjuiPmc.doi);
  assert.equal(res.pmc, bjuiPmc.pmc);
});

test('résolution : identifiants de lignes voisines qui ne vont pas ensemble → on le dit', async () => {
  // « PMID: … » puis « DOI: … » sur deux lignes, mais pour deux articles différents.
  const [item] = parse(`PMID: ${wju.pmid}\nDOI: ${bjuiPmc.doi}`);
  assert.equal(item.checkPmid, true);
  const fetch = fakeFetch([
    ['doi.org/api/handles/', handle(bjuiPmc.doi, WILEY)],
    ['esummary.fcgi', summaryOf(wju.pmid, wju.doi)],
  ]);
  const res = await createResolver({ fetch, ...quick }).resolveItem(item);
  assert.equal(res.doi, bjuiPmc.doi);
  assert.match(res.message, new RegExp(`Le PMID ${wju.pmid}.*désigne un autre article`));
  // Le PMID de l'autre article n'est attaché ni au résultat, ni à l'historique.
  assert.deepEqual([res.pmid, res.pmc], [null, null]);
  const entry = makeEntry(item, res);
  assert.deepEqual([entry.doi, entry.pmid, entry.pmc], [bjuiPmc.doi, null, null]);
  // PubMed ne répond pas : rien ne confirme le PMID, il n'est pas gardé (et aucun message).
  const silent = await createResolver({ fetch: fakeFetch([['doi.org/api/handles/', handle(bjuiPmc.doi, WILEY)]]), ...quick }).resolveItem(item);
  assert.deepEqual([silent.status, silent.doi, silent.pmid, silent.message], ['ok', bjuiPmc.doi, null, null]);
  assert.equal(makeEntry(item, silent).pmid, null);
  // Quand ils vont bien ensemble : aucun message.
  const [same] = parse(`PMID: ${bjuiPmc.pmid}\nDOI: ${bjuiPmc.doi}`);
  const ok = await createResolver({ fetch: fakeFetch([['doi.org/api/handles/', handle(bjuiPmc.doi, WILEY)], ['esummary.fcgi', summaryOf(bjuiPmc.pmid, bjuiPmc.doi, bjuiPmc.pmc)]]), ...quick }).resolveItem(same);
  assert.equal(ok.message, null);
  assert.deepEqual([ok.pmid, ok.pmc], [bjuiPmc.pmid, bjuiPmc.pmc]);
  assert.equal(makeEntry(same, ok).pmid, bjuiPmc.pmid);
});

test('doublons : le lien PMC d’un article déjà dans la liste n’est pas ouvert une seconde fois', async () => {
  const fetch = fakeFetch([
    ['doi.org/api/handles/', handle(bjuiPmc.doi, WILEY)],
    ['esummary.fcgi', summaryOf(bjuiPmc.pmid, bjuiPmc.doi, bjuiPmc.pmc)],
  ]);
  const resolver = createResolver({ fetch, ...quick });
  // Trois lignes séparées (donc trois éléments) pour le même article : PMID, lien PMC, DOI.
  const items = parse(`PMID: ${bjuiPmc.pmid}\n\nhttps://pmc.ncbi.nlm.nih.gov/articles/${bjuiPmc.pmc}/\n\n${bjuiPmc.doi}`);
  assert.equal(items.length, 3);
  const results = await Promise.all(resolver.resolveItems(items));
  const duplicates = findDuplicates(items.map((it, i) => ({ key: it.key, res: results[i] })));
  assert.deepEqual([...duplicates], [items[1].key, items[2].key]);
});
