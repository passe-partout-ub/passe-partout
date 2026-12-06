/**
 * Export Zotero : identifiants (DOI, sinon PMID) et fichier RIS.
 * Métadonnées réelles de Crossref et PubMed (tests/fixtures-ris.js) : accents, auteurs multiples, balises dans les titres.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cleanText,
  createResolver,
  doiUrl,
  expandPages,
  parsePubmedSummary,
  pubmedAuthor,
  recordForEntry,
  recordFromCrossref,
  recordFromPubmed,
  risFilename,
  toRis,
  zoteroIdentifiers,
} from '../../src/core/index.js';
import { CROSSREF_WORKS, PUBMED_ESUMMARY } from '../fixtures-ris.js';

const BJU = CROSSREF_WORKS['10.1111/bju.16637'];
const NELSON_CR = CROSSREF_WORKS['10.1016/s0022-5347(17)31673-7'];
const nelsonPubmed = () => parsePubmedSummary({ data: PUBMED_ESUMMARY }, '7966738');

test('pages : « 2341-3 » → 2341 à 2343', () => {
  assert.deepEqual(expandPages('2341-3'), { start: '2341', end: '2343' });
  assert.deepEqual(expandPages('960-968'), { start: '960', end: '968' });
  assert.deepEqual(expandPages('S12-5'), { start: 'S12', end: 'S15' });
  assert.deepEqual(expandPages('e123'), { start: 'e123', end: null });
  assert.deepEqual(expandPages(null), { start: null, end: null });
});

test('texte propre : balises, entités, retours à la ligne', () => {
  assert.equal(cleanText(BJU.title[0]), 'TYTOCARE™ home telemonitoring device after radical cystectomy to optimise postoperative outcomes');
  assert.equal(cleanText('Bladder &amp; kidney: <i>in vivo</i> &#8211; &#x3b1;'), 'Bladder & kidney: in vivo – α');
});

test('auteurs PubMed : « Nelson JB » → « Nelson, J. B. »', () => {
  assert.equal(pubmedAuthor('Nelson JB'), 'Nelson, J. B.');
  assert.equal(pubmedAuthor('De Cillis S'), 'De Cillis, S.');
  assert.equal(pubmedAuthor('Quarà A'), 'Quarà, A.');
});

test('notice Crossref : 12 auteurs, accents, année du numéro imprimé', () => {
  const r = recordFromCrossref(BJU);
  assert.equal(r.type, 'JOUR');
  assert.equal(r.authors.length, 12);
  assert.equal(r.authors[0], 'Amparore, Daniele');
  assert.equal(r.authors[1], 'De Cillis, Sabrina');
  assert.ok(r.authors.includes('Quarà, Alberto'));
  assert.equal(r.title, 'TYTOCARE™ home telemonitoring device after radical cystectomy to optimise postoperative outcomes');
  assert.equal(r.journal, 'BJU International');
  assert.equal(r.year, '2025'); // en ligne en 2024, numéro de juin 2025
  assert.deepEqual([r.volume, r.issue, r.pages.start, r.pages.end, r.doi], ['135', '6', '960', '968', '10.1111/bju.16637']);
});

test('notice PubMed : auteurs, revue complète et abrégée, pages développées', () => {
  const r = recordFromPubmed(nelsonPubmed());
  assert.deepEqual(r.authors, ['Nelson, J. B.', 'Blum, M. D.', 'Cook, W. A.']);
  assert.equal(r.title, 'Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man');
  assert.equal(r.journal, 'The Journal of urology');
  assert.equal(r.journalAbbr, 'J Urol');
  assert.deepEqual([r.year, r.volume, r.issue, r.pages.start, r.pages.end], ['1994', '152', '6 Pt 2', '2341', '2343']);
  assert.equal(r.doi, '10.1016/s0022-5347(17)31673-7');
  assert.equal(r.pmid, '7966738');
});

test('fichier RIS : format exact, retours à la ligne Windows, lien sans proxy', () => {
  const entry = { doi: '10.1016/s0022-5347(17)31673-7', pmid: '7966738', url: 'https://linkinghub.elsevier.com/retrieve/pii/S0022534717316737', proxy: true };
  const ris = toRis([recordForEntry(entry, recordFromPubmed(nelsonPubmed()))]);
  const expected = [
    'TY  - JOUR',
    'AU  - Nelson, J. B.',
    'AU  - Blum, M. D.',
    'AU  - Cook, W. A.',
    'TI  - Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man',
    'T2  - The Journal of urology',
    'J2  - J Urol',
    'PY  - 1994',
    'VL  - 152',
    'IS  - 6 Pt 2',
    'SP  - 2341',
    'EP  - 2343',
    'DO  - 10.1016/s0022-5347(17)31673-7',
    `UR  - ${doiUrl('10.1016/s0022-5347(17)31673-7')}`,
    'ER  - ',
  ].join('\r\n');
  assert.equal(ris, `${expected}\r\n`);
  assert.ok(!ris.replace(/\r\n/g, '').includes('\n'), 'aucun retour à la ligne isolé');
});

test('fichier RIS : plusieurs notices, accents conservés, ordre des auteurs', () => {
  const ris = toRis([recordForEntry({ doi: BJU.DOI }, recordFromCrossref(BJU)), recordForEntry({ doi: NELSON_CR.DOI }, recordFromCrossref(NELSON_CR))]);
  const blocks = ris.split('\r\n\r\n');
  assert.equal(blocks.length, 2);
  const authors = blocks[0].split('\r\n').filter((l) => l.startsWith('AU  - '));
  assert.equal(authors.length, 12);
  assert.equal(authors[8], 'AU  - Quarà, Alberto');
  assert.ok(blocks[1].includes('AU  - Nelson, Joel B.\r\nAU  - Blum, Michael D.\r\nAU  - Cook, William A.'));
  for (const line of ris.split('\r\n').filter(Boolean)) assert.match(line, /^[A-Z][A-Z0-9]  - /);
});

test('PMID seul, DOI trouvé par PubMed : lien DOI', () => {
  const r = recordForEntry({ pmid: '7966738', url: 'https://pubmed.ncbi.nlm.nih.gov/7966738/' }, recordFromPubmed(nelsonPubmed()));
  assert.equal(r.url, doiUrl('10.1016/s0022-5347(17)31673-7'));
  assert.equal(recordForEntry({ pmid: '7966738', url: 'https://pubmed.ncbi.nlm.nih.gov/7966738/' }).url, 'https://pubmed.ncbi.nlm.nih.gov/7966738/');
});

test('sans identifiant : page web (ELEC) avec son lien', () => {
  const entry = { title: 'Recommandations AFU 2024', url: 'https://www.urofrance.org/recommandations/', doi: null, pmid: null };
  const ris = toRis([recordForEntry(entry)]);
  assert.equal(ris, 'TY  - ELEC\r\nTI  - Recommandations AFU 2024\r\nUR  - https://www.urofrance.org/recommandations/\r\nER  - \r\n');
});

test('métadonnées introuvables : notice minimale avec le DOI', () => {
  const ris = toRis([recordForEntry({ doi: '10.1111/bju.16637', title: 'TYTOCARE home telemonitoring', url: 'https://bjui-journals.onlinelibrary.wiley.com/doi/10.1111/bju.16637' })]);
  assert.ok(ris.startsWith('TY  - JOUR\r\nTI  - TYTOCARE home telemonitoring\r\nDO  - 10.1111/bju.16637\r\n'));
});

test('identifiants pour Zotero : DOI, sinon PMID, un par ligne, sans doublon', () => {
  const r = zoteroIdentifiers([
    { doi: '10.1111/bju.16637', pmid: '39725555' },
    { doi: null, pmid: '7966738' },
    { doi: null, pmid: null, url: 'https://www.urofrance.org/' },
    { doi: '10.1111/BJU.16637' },
  ]);
  assert.equal(r.text, '10.1111/bju.16637\n7966738');
  assert.equal(r.count, 2);
  assert.equal(r.skipped, 1);
});

test('nom du fichier', () => {
  assert.equal(risFilename(new Date(2026, 11, 3)), 'passe-partout-2026-12-03.ris');
});

/** Faux fetch : Crossref /works/{DOI} et esummary, avec la liste des appels. */
function fakeFetch({ crossrefDown = false } = {}) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    const ok = (body) => ({ ok: true, status: 200, json: async () => body });
    if (url.startsWith('https://api.crossref.org/works/')) {
      if (crossrefDown) throw new Error('réseau');
      const doi = decodeURIComponent(url.slice('https://api.crossref.org/works/'.length).split('?')[0]);
      const work = Object.values(CROSSREF_WORKS).find((w) => w.DOI.toLowerCase() === doi.toLowerCase());
      return work ? ok({ message: work }) : { ok: false, status: 404, json: async () => ({}) };
    }
    if (url.includes('esummary.fcgi')) return ok(PUBMED_ESUMMARY);
    return { ok: false, status: 404, json: async () => ({}) };
  };
  fn.calls = calls;
  return fn;
}

test('métadonnées : Crossref pour un DOI, PubMed (une requête) pour les PMID seuls', async () => {
  const fetch = fakeFetch();
  const resolver = createResolver({ fetch, ncbiIntervalMs: 0 });
  const [bju, nelson, none] = await resolver.metadataForAll([{ doi: '10.1111/bju.16637' }, { pmid: '7966738' }, { url: 'https://www.urofrance.org/' }]);
  assert.equal(bju.authors.length, 12);
  assert.deepEqual(nelson.authors, ['Nelson, J. B.', 'Blum, M. D.', 'Cook, W. A.']);
  assert.equal(none, null);
  assert.equal(fetch.calls.filter((u) => u.includes('esummary')).length, 1);
});

test('métadonnées : Crossref injoignable → PubMed', async () => {
  const resolver = createResolver({ fetch: fakeFetch({ crossrefDown: true }), ncbiIntervalMs: 0 });
  const r = await resolver.metadataFor({ doi: '10.1016/s0022-5347(17)31673-7', pmid: '7966738' });
  assert.equal(r.journalAbbr, 'J Urol');
  assert.equal(r.pmid, '7966738');
});
