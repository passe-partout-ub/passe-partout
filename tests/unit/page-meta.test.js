/**
 * C4 — Extension : lire ce que la page dit d'elle-même (balises « citation_… » destinées à Google Scholar).
 * pageArticle() transforme les balises lues en { doi, title, pdf, journal, year }. Jeux de balises réels :
 * tests/fixtures-page-tags.js.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cleanLink, makeEntry, PAGE_TAGS, pageArticle, parseInput, shareLink, PAGES_URL } from '../../src/core/index.js';
import { KNOWN, UB } from '../catalog.js';
import { PAGE_TAG_SETS } from '../fixtures-page-tags.js';

const { springer } = PAGE_TAG_SETS;
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const pdfOf = (pdf, page = springer.url) => pageArticle({ citation_pdf_url: pdf }, page, KNOWN).pdf;

test('les seules balises lues : DOI, titre, PDF, revue, date', () => {
  assert.deepEqual([...PAGE_TAGS], ['citation_doi', 'citation_title', 'citation_pdf_url', 'citation_journal_title', 'citation_publication_date']);
  assert.ok(Object.isFrozen(PAGE_TAGS));
});

test('jeux de balises réels : DOI, titre, PDF, revue et année', () => {
  for (const [publisher, set] of Object.entries(PAGE_TAG_SETS)) {
    assert.deepEqual(Object.keys(set.tags).sort(), [...PAGE_TAGS].filter((name) => name in set.tags).sort(), publisher);
    assert.deepEqual(pageArticle(set.tags, set.url, KNOWN), set.expected, publisher);
  }
});

test('page ouverte via le proxy : le PDF est rendu sans le proxy, qu’il ait été réécrit ou non', () => {
  const proxiedPage = 'https://link-springer-com.docelec.u-bordeaux.fr/article/10.1007/s00345-024-05417-z';
  // Le proxy n'a pas touché à la balise.
  assert.deepEqual(pageArticle(springer.tags, proxiedPage, KNOWN), springer.expected);
  // Le proxy a réécrit l'adresse du PDF.
  const rewritten = { ...springer.tags, citation_pdf_url: 'https://link-springer-com.docelec.u-bordeaux.fr/content/pdf/10.1007/s00345-024-05417-z.pdf' };
  assert.deepEqual(pageArticle(rewritten, proxiedPage, KNOWN), springer.expected);
  // Adresse relative : lue par rapport à la page.
  assert.equal(pdfOf('/content/pdf/10.1007/s00345-024-05417-z.pdf'), springer.expected.pdf);
  assert.equal(pdfOf('/content/pdf/10.1007/s00345-024-05417-z.pdf', proxiedPage), springer.expected.pdf);
  // « www. » en plus ou en moins : même site.
  assert.equal(pdfOf('https://www.link.springer.com/content/pdf/10.1007/s00345-024-05417-z.pdf'), 'https://www.link.springer.com/content/pdf/10.1007/s00345-024-05417-z.pdf');
});

test('garde-fou : un PDF sur un autre site, ou qui n’est pas une adresse http, est refusé', () => {
  for (const pdf of [
    'https://autre-site.example/10.1007/s00345-024-05417-z.pdf',
    '//autre-site.example/article.pdf',
    'https://link.springer.com.autre-site.example/content/pdf/article.pdf',
    'https://springer.com/content/pdf/article.pdf', // un autre hôte du même éditeur n'est pas « le même site »
    'javascript:alert(1)',
    'data:application/pdf;base64,JVBERi0=',
    'file:///C:/article.pdf',
    'ftp://link.springer.com/article.pdf',
    // Une adresse qui passe par un proxy, connu ou non, vers un autre site, ou vers une adresse introuvable.
    'https://docelec.u-bordeaux.fr/login?url=https://autre-site.example/article.pdf',
    'https://site-quelconque.example/login?url=https://autre-site.example/article.pdf',
    'https://site-quelconque.example/login?url=pas-une-adresse',
    '',
    '   ',
  ]) {
    assert.equal(pdfOf(pdf), null, pdf);
  }
  assert.equal(pageArticle({ citation_pdf_url: 42 }, springer.url, KNOWN).pdf, null);
  // Page dont on ne retrouve pas l'adresse d'origine : pas de PDF.
  assert.equal(pdfOf(springer.tags.citation_pdf_url, 'https://site-quelconque.example/login?url=pas-une-adresse'), null);
  assert.equal(pdfOf(springer.tags.citation_pdf_url, 'pas une adresse'), null);
  // Une adresse proxifiée qui mène bien au site de l'article est acceptée, et son proxy retiré : c'est toujours
  // l'adresse du site de l'article qui est rendue, jamais celle de l'hôte par lequel elle passait.
  assert.equal(pdfOf(`https://docelec.u-bordeaux.fr/login?url=${springer.expected.pdf}`), springer.expected.pdf);
  assert.equal(pdfOf(`https://site-quelconque.example/login?url=${springer.expected.pdf}`), springer.expected.pdf);
});

test('DOI, année, titre et revue : nettoyés ; ce que la page ne dit pas vaut null', () => {
  const article = (tags) => pageArticle(tags, springer.url, KNOWN);
  for (const doi of ['10.1007/s00345-024-05417-z', 'doi:10.1007/s00345-024-05417-z', 'https://doi.org/10.1007/s00345-024-05417-z', ' 10.1007/s00345-024-05417-z. ']) {
    assert.equal(article({ citation_doi: doi }).doi, '10.1007/s00345-024-05417-z', doi);
  }
  for (const doi of ['', 'n/a', '12345', 'https://link.springer.com/article/x']) assert.equal(article({ citation_doi: doi }).doi, null, doi);
  for (const [date, year] of [['2025/12', '2025'], ['2024/12/30', '2024'], ['2025', '2025'], ['2025-05-01', '2025'], ['May 2025', '2025'], ['12/2025', '2025'], ['', null], ['bientôt', null], ['20251', null]]) {
    assert.equal(article({ citation_publication_date: date }).year, year, date);
  }
  assert.equal(article({ citation_title: '  Identifying   optimal\n candidates ' }).title, 'Identifying optimal candidates');
  assert.equal(article({ citation_title: 'x'.repeat(900) }).title.length, 500);
  assert.equal(article({ citation_journal_title: ' World Journal\tof Urology ' }).journal, 'World Journal of Urology');
  const nothing = { doi: null, title: null, pdf: null, journal: null, year: null };
  assert.deepEqual(article({}), nothing);
  assert.deepEqual(article(null), nothing);
  assert.deepEqual(article({ citation_title: '', citation_doi: null, citation_author: 'Non lu' }), nothing);
});

test('page sans DOI dans son adresse : le DOI de la page sert à l’historique, au lien propre et au lien Passe-Partout', () => {
  // ScienceDirect : l'adresse ne contient pas le DOI ; ici, la forme de l'adresse seule est en jeu.
  const page = 'https://link.springer.com/article/sans-doi';
  const [found] = parseInput(page, { proxies: KNOWN, own: [UB] }).items;
  assert.deepEqual([found.kind, found.doi], ['url', null]);
  const meta = pageArticle(springer.tags, page, KNOWN);
  const item = { ...found, doi: meta.doi };
  const entry = makeEntry(item, { status: 'ok', url: item.url, proxy: true, doi: item.doi, title: meta.title });
  assert.deepEqual([entry.title, entry.doi, entry.url, entry.proxy], [springer.expected.title, springer.expected.doi, page, true]);
  assert.equal(cleanLink({ doi: item.doi, url: null }), 'https://doi.org/10.1007/s00345-024-05417-z');
  assert.equal(shareLink({ doi: item.doi, url: item.url }, { known: KNOWN }), `${PAGES_URL}?url=10.1007/s00345-024-05417-z`);
});

test('extension : la lecture passe par activeTab et scripting, ne lit que ces balises, et n’échoue jamais', () => {
  const manifest = JSON.parse(read('src/extension/manifest.json'));
  assert.ok(manifest.permissions.includes('activeTab') && manifest.permissions.includes('scripting'));
  // Aucun accès permanent aux sites : pas de « host_permissions », pas de script de contenu déclaré pour les éditeurs.
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
  const platform = read('src/extension/platform.js');
  assert.match(platform, /async pageTags\(tabId\) \{\s+try \{\s+const \[injection\] = await chrome\.scripting\.executeScript\(\{\s+target: \{ tabId \},\s+args: \[PAGE_TAGS\],/);
  assert.match(platform, /if \(names\.includes\(name\) && !\(name in found\)/);
  assert.match(platform, /\} catch \{\s+return null;/);
  // La version web n'a pas d'onglet à lire.
  assert.doesNotMatch(read('src/web/platform.js'), /pageTags/);
  // Ce qui est lu n'est envoyé nulle part : la fonction ne fait aucun appel.
  assert.doesNotMatch(read('src/core/pagemeta.js'), /fetch\(|XMLHttpRequest|sendBeacon/);
});

test('documentation : la politique de confidentialité nomme les cinq balises lues, et dit que rien d’autre ne l’est', () => {
  const privacy = read('src/web/confidentialite.html').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const tag of PAGE_TAGS) assert.ok(privacy.includes(tag), tag);
  assert.match(privacy, /Rien d'autre n'est lu : ni le texte de la page, ni ce que vous y saisissez/);
  assert.match(privacy, /Ces informations restent sur votre ordinateur/);
  assert.match(privacy, /activeTab : lire l'adresse de l'onglet affiché, et les balises de l'article qu'il affiche/);
  assert.match(read('src/web/info.html').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /Sur la page d'un article \(extension\)/);
  assert.match(read('README.md'), /\*\*sur la page d'un article\*\*, cliquez sur l'icône/);
});
