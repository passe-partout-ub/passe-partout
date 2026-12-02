import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isFreeHost, pmcFromUrl, pmidFromUrl, stripTracking, toUrl, unwrapRedirects } from '../../src/core/index.js';
import { ARTICLES } from '../fixtures.js';

const { bjui, wju, jUrol, eurUrol, bjuiPmc } = ARTICLES;

test('lecture tolérante des URL', () => {
  assert.equal(toUrl('www.auajournals.org/doi/10.1097/JU.0000000000004405')?.href, 'https://www.auajournals.org/doi/10.1097/JU.0000000000004405');
  assert.equal(toUrl('pubmed.ncbi.nlm.nih.gov/39730299/')?.href, 'https://pubmed.ncbi.nlm.nih.gov/39730299/');
  assert.equal(toUrl('doi.org/10.1111/bju.16637')?.href, 'https://doi.org/10.1111/bju.16637');
  assert.equal(toUrl('bonjour'), null);
  assert.equal(toUrl('ftp://example.org/x'), null);
});

test('redirection Google (/url?url= et /url?q=)', () => {
  const google = new URL(
    'https://www.google.com/url?sa=t&source=web&rct=j&url=https%3A%2F%2Fonlinelibrary.wiley.com%2Fdoi%2F10.1111%2Fbju.16637&ved=2ahUKE&usg=AOvVaw',
  );
  assert.equal(unwrapRedirects(google).href, `https://onlinelibrary.wiley.com/doi/${bjui.doi}`);
  const googleFr = new URL(`https://www.google.fr/url?q=https://link.springer.com/article/${wju.doi}&sa=U&ved=0ah`);
  assert.equal(unwrapRedirects(googleFr).href, `https://link.springer.com/article/${wju.doi}`);
});

test('redirection Google Scholar (scholar_url?url=)', () => {
  const scholar = new URL(`https://scholar.google.com/scholar_url?url=https://www.auajournals.org/doi/${jUrol.doi}&hl=fr&sa=X&scisig=AFWwaeY`);
  assert.equal(unwrapRedirects(scholar).href, `https://www.auajournals.org/doi/${jUrol.doi}`);
});

test('lien Outlook « Safe Links »', () => {
  const safe = new URL(
    `https://eur01.safelinks.protection.outlook.com/?url=${encodeURIComponent(`https://onlinelibrary.wiley.com/doi/${bjui.doi}`)}&data=05%7C02&reserved=0`,
  );
  assert.equal(unwrapRedirects(safe).href, `https://onlinelibrary.wiley.com/doi/${bjui.doi}`);
});

test('une page Google ordinaire n’est pas une redirection', () => {
  const search = new URL('https://www.google.com/search?q=bju+16637');
  assert.equal(unwrapRedirects(search).href, search.href);
});

test('paramètres de suivi retirés, les autres gardés', () => {
  const u = new URL(`https://onlinelibrary.wiley.com/doi/${bjui.doi}?utm_source=twitter&utm_medium=social&af=R&fbclid=IwAR0`);
  assert.equal(stripTracking(u).href, `https://onlinelibrary.wiley.com/doi/${bjui.doi}?af=R`);
  const only = new URL(`https://link.springer.com/article/${wju.doi}?utm_campaign=x`);
  assert.equal(stripTracking(only).href, `https://link.springer.com/article/${wju.doi}`);
});

test('PMID dans un lien PubMed', () => {
  assert.equal(pmidFromUrl(new URL(`https://pubmed.ncbi.nlm.nih.gov/${eurUrol.pmid}/`)), eurUrol.pmid);
  assert.equal(pmidFromUrl(new URL(`https://www.ncbi.nlm.nih.gov/pubmed/${eurUrol.pmid}`)), eurUrol.pmid);
  assert.equal(pmidFromUrl(new URL('https://pubmed.ncbi.nlm.nih.gov/?term=prostate')), null);
});

test('liens PMC', () => {
  assert.equal(pmcFromUrl(new URL(`https://pmc.ncbi.nlm.nih.gov/articles/${bjuiPmc.pmc}/`)), bjuiPmc.pmc);
  assert.equal(pmcFromUrl(new URL(`https://www.ncbi.nlm.nih.gov/pmc/articles/${bjuiPmc.pmc}/`)), bjuiPmc.pmc);
  assert.equal(isFreeHost('pmc.ncbi.nlm.nih.gov'), true);
  assert.equal(isFreeHost('europepmc.org'), true);
  assert.equal(isFreeHost('onlinelibrary.wiley.com'), false);
});
