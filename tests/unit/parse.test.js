import assert from 'node:assert/strict';
import { test } from 'node:test';
import { joinBrokenLines, parseInput } from '../../src/core/index.js';
import { UB } from '../catalog.js';
import { ARTICLES, SCIENCEDIRECT_URL } from '../fixtures.js';

const PROXIES = [UB];
const { eurUrol, bjui, wju, jUrol, jUrolOld, bjuiPmc } = ARTICLES;

// L'UB est le proxy choisi par l'utilisateur : ses liens proxifiés sont « à lui ».
const parse = (text) => parseInput(text, { proxies: PROXIES, own: PROXIES }).items;
const summary = (text) => parse(text).map((i) => [i.kind, i.doi ?? i.pmid ?? i.url]);

test('un DOI seul, sous toutes ses formes', () => {
  for (const text of [bjui.doi, `doi:${bjui.doi}`, `DOI: ${bjui.doi}.`, `https://doi.org/${bjui.doi}`, `http://dx.doi.org/${bjui.doi}`, 'doi.org/10.1111%2Fbju.16637']) {
    assert.deepEqual(summary(text), [['doi', bjui.doi]], text);
  }
});

test('DOI encodé %2F dans du texte', () => {
  assert.deepEqual(summary('Voir 10.1016%2Fj.eururo.2024.12.002 pour le détail'), [['doi', eurUrol.doi]]);
});

test('DOI à parenthèses entre parenthèses', () => {
  assert.deepEqual(summary(`J Urol. 1994 (doi: ${jUrolOld.doi}).`), [['doi', jUrolOld.doi]]);
});

test('PMID : « PMID: … », nombre seul, liste de nombres', () => {
  assert.deepEqual(summary(`PMID: ${eurUrol.pmid}`), [['pmid', eurUrol.pmid]]);
  assert.deepEqual(summary(`PMID ${eurUrol.pmid}`), [['pmid', eurUrol.pmid]]);
  assert.deepEqual(summary(`  ${eurUrol.pmid}\n`), [['pmid', eurUrol.pmid]]);
  assert.deepEqual(summary(`${eurUrol.pmid}\n${bjui.pmid}`), [['pmid', eurUrol.pmid], ['pmid', bjui.pmid]]);
  // Un nombre perdu dans une phrase n'est pas un PMID.
  assert.deepEqual(summary(`Voir l'étude ${eurUrol.pmid} demain`), []);
});

test('liens PubMed', () => {
  assert.deepEqual(summary(`https://pubmed.ncbi.nlm.nih.gov/${jUrol.pmid}/`), [['pmid', jUrol.pmid]]);
  assert.deepEqual(summary(`https://www.ncbi.nlm.nih.gov/pubmed/${jUrol.pmid}`), [['pmid', jUrol.pmid]]);
  assert.deepEqual(summary(`pubmed.ncbi.nlm.nih.gov/${jUrol.pmid}`), [['pmid', jUrol.pmid]]);
});

test('PMC : gratuit, sans proxy', () => {
  const [item] = parse(`https://pmc.ncbi.nlm.nih.gov/articles/${bjuiPmc.pmc}/`);
  assert.equal(item.kind, 'free');
  assert.deepEqual(summary(`PMCID: ${bjuiPmc.pmc}`), [['free', `https://pmc.ncbi.nlm.nih.gov/articles/${bjuiPmc.pmc}/`]]);
  // Même article, deux écritures : un seul élément.
  assert.equal(parse(`PMCID: ${bjuiPmc.pmc} https://www.ncbi.nlm.nih.gov/pmc/articles/${bjuiPmc.pmc}/`).length, 1);
});

test('lien d’éditeur : à proxifier, DOI repéré', () => {
  const [item] = parse(`https://onlinelibrary.wiley.com/doi/full/${bjui.doi}?utm_source=x`);
  assert.equal(item.kind, 'url');
  assert.equal(item.url, `https://onlinelibrary.wiley.com/doi/full/${bjui.doi}`);
  assert.equal(item.doi, bjui.doi);
});

test('lien déjà proxifié : ouvert tel quel, lien propre calculé', () => {
  const proxied = 'https://www-sciencedirect-com.docelec.u-bordeaux.fr/science/article/pii/S0302283816307126?utm_source=x';
  const [item] = parse(proxied);
  assert.equal(item.kind, 'proxied');
  assert.equal(item.url, proxied);
  assert.equal(item.cleanUrl, SCIENCEDIRECT_URL);
  const [wiley] = parse(`https://docelec.u-bordeaux.fr/login?url=https://onlinelibrary.wiley.com/doi/${bjui.doi}`);
  assert.equal(wiley.kind, 'proxied');
  assert.equal(wiley.doi, bjui.doi);
});

test('redirection Google Scholar dans un texte', () => {
  const [item] = parse(`Lien : https://scholar.google.com/scholar_url?url=https://www.auajournals.org/doi/${jUrol.doi}&hl=fr&sa=X`);
  assert.equal(item.kind, 'url');
  assert.equal(item.url, `https://www.auajournals.org/doi/${jUrol.doi}`);
});

test('liste mélangée de 5 références', () => {
  const text = [
    '1. The Financial Burden of Localized and Metastatic Bladder Cancer. Eur Urol. 2025. doi:10.1016/j.eururo.2024.12.002.',
    `2. Home telemonitoring after radical cystectomy. BJU Int. 2025. https://doi.org/${bjui.doi}`,
    `3. Optimal candidates for active surveillance. World J Urol. 2024. PMID: ${wju.pmid}`,
    `4. Retroperitoneal pulmonary sequestration. J Urol. 1994. doi: ${jUrolOld.doi}.`,
    `5. https://pubmed.ncbi.nlm.nih.gov/${jUrol.pmid}/`,
  ].join('\n');
  assert.deepEqual(summary(text), [
    ['doi', eurUrol.doi],
    ['doi', bjui.doi],
    ['pmid', wju.pmid],
    ['doi', jUrolOld.doi],
    ['pmid', jUrol.pmid],
  ]);
  for (const item of parse(text)) assert.equal(item.altDoi ?? null, null);
});

test('doublons retirés', () => {
  assert.equal(parse(`${bjui.doi} et https://doi.org/${bjui.doi} et DOI:${bjui.doi.toUpperCase()}`).length, 1);
});

test('rien de reconnu', () => {
  assert.deepEqual(parse('Bonjour, rien à ouvrir ici.'), []);
  assert.deepEqual(parse(''), []);
  assert.deepEqual(parse('   '), []);
});

test('PDF : DOI coupé par un retour à la ligne', () => {
  const [a] = parse('doi: 10.1016/j.eururo.\n2024.12.002');
  assert.equal(a.doi, eurUrol.doi);
  assert.equal(a.altDoi, '10.1016/j.eururo');

  const [b] = parse(`https://doi.org/10.1007/s00345-024-\n05417-z`);
  assert.equal(b.doi, wju.doi);

  const [c] = parse('J Urol. 1994. doi: 10.1016/s0022-5347(\n17)31673-7.');
  assert.equal(c.doi, jUrolOld.doi);

  const [d] = parse('https://onlinelibrary.wiley.com/doi/full/10.1111/\nbju.16637');
  assert.equal(d.url, `https://onlinelibrary.wiley.com/doi/full/${bjui.doi}`);

  const [e] = parse(`https://www.auajournals.org/doi/\n${jUrol.doi}`);
  assert.equal(e.url, `https://www.auajournals.org/doi/${jUrol.doi}`);
});

test('PDF : on ne recolle pas le début de la référence suivante', () => {
  const cases = [
    `doi:${eurUrol.doi}.\n2. BJU Int. 2025. doi:${bjui.doi}.`,
    `doi:${eurUrol.doi}.\n[2] BJU Int. 2025. doi:${bjui.doi}.`,
    `doi:${eurUrol.doi}.\nMartin P, Durand C. BJU Int. doi:${bjui.doi}.`,
    `doi:${eurUrol.doi}.\nPMID: ${eurUrol.pmid}`,
    `doi:${eurUrol.doi}.\nEpub 2024 Dec 20.`,
  ];
  for (const text of cases) {
    const items = parse(text);
    assert.equal(items[0].doi, eurUrol.doi, text);
    assert.equal(items[0].altDoi, null, text);
  }
});

test('PDF : recollage douteux, la version courte reste en réserve', () => {
  const [item] = parse(`doi:${eurUrol.doi}.\nBladder cancer costs`);
  assert.equal(item.doi, `${eurUrol.doi}.Bladder`);
  assert.equal(item.altDoi, eurUrol.doi);
});

test('PDF : une ligne de texte ordinaire n’est jamais recollée', () => {
  assert.equal(joinBrokenLines('Introduction.\nMéthodes'), 'Introduction.\nMéthodes');
});
