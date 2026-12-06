/**
 * B2 — Bibliographies : découpage plus large, et rien de perdu en silence.
 * Mêmes références réelles que tests/fixtures-references.js, écrites dans trois autres styles :
 * numérotation « 1 Auteur » (BJU Int, Wiley, Lancet), liste non numérotée, style APA.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeInput, candidateFromCrossref, extractCitation, hasCitationShape, scoreCandidate, splitReferences } from '../../src/core/index.js';
import { KNOWN, UB } from '../catalog.js';
import { APA_STYLE, BJU_STYLE, CROSSREF_NELSON, REFS, STYLE_FIELDS } from '../fixtures-references.js';

const [NELSON, HA, CHEVALIER] = REFS;
const options = { proxies: KNOWN, own: [UB] };
const fields = (item) => {
  const c = item.citation;
  return { family: c.firstAuthor?.family, year: c.year, volume: c.volume, firstPage: c.firstPage };
};
const expected = STYLE_FIELDS.map(({ family, year, volume, firstPage }) => ({ family, year, volume, firstPage }));
/** Coupe chaque référence en lignes d'environ 70 caractères, entre deux mots, comme une copie de PDF. */
const wrap = (text, width = 70) => {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  return [...lines, line].join('\n');
};

// ---------- Numérotation « 1 Auteur » ----------

test('style BJU Int, Wiley, Lancet (« 1 Nelson JB, … », sans point) : chaque référence est gardée', () => {
  const { items, unrecognized } = analyzeInput(BJU_STYLE.join('\n'), options);
  assert.deepEqual(items.map((i) => [i.kind, i.n]), [['ref', 1], ['ref', 2], ['ref', 3]]);
  assert.deepEqual(items.map(fields), expected);
  assert.deepEqual(items.map((i) => i.citation.journal), ['J Urol', 'J Urol', 'Eur Urol']);
  assert.match(items[0].citation.title, /^Retroperitoneal pulmonary sequestration/);
  assert.deepEqual(unrecognized, []);
});

test('« 1 Auteur » : lignes coupées par un PDF, titre de rubrique, numérotation qui ne commence pas à 1', () => {
  const pdf = `References\n${BJU_STYLE.map((r) => wrap(r)).join('\n')}`;
  const { items, unrecognized } = analyzeInput(pdf, options);
  assert.deepEqual(items.map(fields), expected);
  assert.deepEqual(unrecognized, []);
  // Extrait d'une bibliographie : références 7 à 9.
  const middle = BJU_STYLE.map((r, i) => r.replace(/^\d+/, String(i + 7))).join('\n');
  assert.deepEqual(analyzeInput(middle, options).items.map((i) => i.n), [7, 8, 9]);
});

test('« 1 Auteur » : il faut au moins deux numéros qui se suivent', () => {
  // Un nombre seul en début de texte n'est pas une numérotation : la référence est lue quand même, sans son numéro.
  const one = analyzeInput(BJU_STYLE[1], options).items;
  assert.equal(one.length, 1);
  assert.deepEqual([one[0].kind, one[0].n, one[0].citation.firstAuthor.family], ['ref', null, 'Ha']);
  // Numéros qui ne se suivent pas (1 puis 3) : liste non numérotée, les deux références sont gardées.
  const gap = analyzeInput(`${BJU_STYLE[0]}\n${BJU_STYLE[2]}`, options).items;
  assert.deepEqual(gap.map((i) => i.citation.firstAuthor.family), ['Nelson', 'Chevalier']);
  // Une ligne de suite qui commence par un nombre ne coupe pas la référence en cours.
  const text = `1 Nelson JB, Blum MD, Cook WA. Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a\n71 Year-old man. J Urol 1994; 152: 2341–3\n${BJU_STYLE[1]}`;
  const { refs } = splitReferences(text);
  assert.deepEqual(refs.map((r) => r.n), [1, 2]);
  assert.match(refs[0].text, /71 Year-old man/);
});

// ---------- Liste non numérotée ----------

test('liste non numérotée, une référence par ligne : les trois références (et non une seule)', () => {
  const { items, unrecognized } = analyzeInput(REFS.slice(0, 3).map((r) => r.text).join('\n'), options);
  assert.deepEqual(items.map((i) => i.kind), ['ref', 'ref', 'ref']);
  assert.deepEqual(items.map(fields), expected);
  assert.deepEqual(items.map((i) => i.n), [null, null, null]);
  assert.deepEqual(unrecognized, []);
});

test('liste non numérotée : paragraphes séparés par une ligne vide, ou lignes coupées sans ligne vide', () => {
  const texts = REFS.slice(0, 3).map((r) => r.text);
  // Une ligne vide entre deux références d'une seule ligne.
  assert.deepEqual(analyzeInput(texts.join('\n\n'), options).items.map(fields), expected);
  // Références sur plusieurs lignes, séparées par des lignes vides.
  assert.deepEqual(analyzeInput(texts.map((t) => wrap(t)).join('\n\n'), options).items.map(fields), expected);
  // Références sur plusieurs lignes, sans ligne vide (copie d'un PDF) : chacune commence par ses auteurs.
  const pdf = analyzeInput(texts.map((t) => wrap(t)).join('\n'), options);
  assert.deepEqual(pdf.items.map(fields), expected);
  assert.deepEqual(pdf.unrecognized, []);
  // Une longue liste d'auteurs coupée (la ligne suivante commence par un auteur) reste une seule référence.
  const longAuthors = 'Ha A, Zhang CA, Li S, Langroudi AP, Basran S,\nScott M, Glover F, Del Giudice F, Eisenberg ML. A Contemporary Estimate of Vasectomy Failure in the United States: Analysis of US Claims Data. J Urol. 2025 May;213(5):638-647.';
  assert.deepEqual(analyzeInput(`${NELSON.text}\n${longAuthors}`, options).items.map(fields), [expected[0], expected[1]]);
});

test('liste non numérotée où une seule référence a un DOI : les autres ne sont plus perdues', () => {
  const text = [NELSON.text, `${HA.text} doi: ${HA.doi}`, CHEVALIER.text].join('\n');
  const { items } = analyzeInput(text, options);
  assert.deepEqual(items.map((i) => i.kind), ['ref', 'doi', 'ref']);
  assert.equal(items[1].doi, HA.doi);
});

// ---------- Année entre parenthèses : APA, Harvard, revues Springer ----------

test('style APA : auteur, année entre parenthèses, « Revue, volume(numéro), pages »', () => {
  APA_STYLE.forEach((text, i) => {
    const { items } = analyzeInput(text, options);
    assert.equal(items.length, 1, text);
    assert.equal(items[0].kind, 'ref');
    assert.deepEqual(fields(items[0]), expected[i], text);
  });
  const nelson = extractCitation(APA_STYLE[0]);
  assert.deepEqual(nelson.firstAuthor, { family: 'Nelson', initials: 'JB' });
  assert.equal(nelson.journal, 'The Journal of Urology');
  assert.equal(nelson.issue, '6 Pt 2');
  assert.equal(nelson.title, 'Retroperitoneal pulmonary sequestration: A rare congenital anomaly in a 71-year-old man');
  assert.equal(extractCitation(APA_STYLE[2]).journal, 'European Urology');
  // La liste entière, une référence par ligne.
  const list = analyzeInput(APA_STYLE.join('\n'), options);
  assert.deepEqual(list.items.map(fields), expected);
  assert.deepEqual(list.unrecognized, []);
});

test('style APA : le candidat de Crossref est reconnu « sûr » (revue en toutes lettres, pages complètes)', () => {
  const scored = scoreCandidate(extractCitation(APA_STYLE[0]), candidateFromCrossref(CROSSREF_NELSON[0]));
  assert.equal(scored.confidence, 'sûr');
  assert.deepEqual(scored.checks, { year: 1, firstPage: 1, volume: 1, author: 1, journal: 1 });
});

test('variantes : Harvard (« pp. ») et revues Springer (« J Urol 152:2341–2343 »)', () => {
  const harvard = extractCitation("Nelson, J.B., Blum, M.D. and Cook, W.A. (1994) 'Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man', The Journal of Urology, 152(6 Pt 2), pp. 2341–2343.");
  assert.deepEqual([harvard.firstAuthor.family, harvard.year, harvard.journal, harvard.volume, harvard.firstPage], ['Nelson', '1994', 'The Journal of Urology', '152', '2341']);
  assert.equal(harvard.title, 'Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man');
  const springer = extractCitation('Nelson JB, Blum MD, Cook WA (1994) Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man. J Urol 152:2341–2343');
  assert.deepEqual([springer.firstAuthor.family, springer.year, springer.journal, springer.volume, springer.firstPage], ['Nelson', '1994', 'J Urol', '152', '2341']);
  // Une année entre parenthèses plus loin dans une référence Vancouver ne trompe pas la lecture.
  const vancouver = extractCitation(`${NELSON.text} (réimpression de 1995)`);
  assert.deepEqual([vancouver.firstAuthor.family, vancouver.year, vancouver.journal], ['Nelson', '1994', 'J Urol']);
});

// ---------- Rien de perdu en silence ----------

test('bibliographie numérotée : une entrée qui n’est pas une référence est signalée', () => {
  const text = `Références\n1. ${NELSON.text}\n2. Voir aussi le site de l’association.\n3. ${HA.text}\n\nNotes de fin de chapitre`;
  const { items, unrecognized } = analyzeInput(text, options);
  assert.deepEqual(items.map((i) => i.n), [1, 3]);
  assert.deepEqual(unrecognized, ['Voir aussi le site de l’association.', 'Notes de fin de chapitre']);
});

test('liste non numérotée : une ligne non reconnue est signalée, pas perdue', () => {
  const text = [NELSON.text, 'Communication personnelle, non publiée', HA.text, CHEVALIER.text].join('\n');
  const { items, unrecognized } = analyzeInput(text, options);
  assert.equal(items.length, 3);
  assert.deepEqual(unrecognized, ['Communication personnelle, non publiée']);
});

test('ce qui n’est pas une bibliographie reste lu comme avant, sans ligne « non reconnue »', () => {
  // Un message avec un lien : seul le lien compte.
  const mail = analyzeInput('Bonjour Alex,\nRegarde cet article : https://doi.org/10.1111/bju.16637\nÀ lundi 2026 !', options);
  assert.deepEqual(mail.items.map((i) => i.kind), ['doi']);
  assert.deepEqual(mail.unrecognized, []);
  // Du texte courant avec des années n'est pas une liste de références : aucune ligne « non reconnue ».
  // Un seul paragraphe d'au moins quatre mots : la fenêtre propose seulement de le chercher comme un titre (rien n'est envoyé).
  for (const prose of ['En 2019, nous avons opéré 12 patients.\nEn 2020, nous en avons opéré 15.', 'Bonjour, rien à ouvrir ici.', 'Réunion du service le 3 mars 2026\nOrdre du jour : bilan 2025']) {
    assert.equal(splitReferences(prose), null, prose);
    const { items, unrecognized } = analyzeInput(prose, options);
    assert.deepEqual(unrecognized, [], prose);
    assert.deepEqual(items.map((i) => [i.kind, i.citation.byTitle, i.citation.firstAuthor]), [['ref', true, null]], prose);
  }
  // Deux paragraphes, ou moins de quatre mots : rien de reconnu.
  assert.deepEqual(analyzeInput('Bonjour à tous,\n\nVoici le compte rendu de la réunion du service.', options), { items: [], unrecognized: [] });
  assert.deepEqual(analyzeInput('Rien à ouvrir.', options), { items: [], unrecognized: [] });
  // Une liste numérotée sans aucune référence : rien de reconnu, et pas de liste de lignes.
  assert.deepEqual(analyzeInput('1. Acheter du pain\n2. Appeler le service', options), { items: [], unrecognized: [] });
  // Une liste de DOI ou de PMID, un par ligne, n'est pas une bibliographie.
  assert.deepEqual(analyzeInput('10.1111/bju.16637\n10.1016/j.eururo.2024.12.002', options).items.map((i) => i.kind), ['doi', 'doi']);
});

test('forme d’une citation : un auteur, une année, un titre ou une revue', () => {
  assert.equal(hasCitationShape(NELSON.text), true);
  assert.equal(hasCitationShape(APA_STYLE[1]), true);
  assert.equal(hasCitationShape(BJU_STYLE[2]), true);
  assert.equal(hasCitationShape('Communication personnelle, non publiée'), false);
  assert.equal(hasCitationShape('En 2019, nous avons opéré 12 patients.'), false);
  assert.equal(hasCitationShape('https://doi.org/10.1111/bju.16637'), false);
});

test('ligne d’identifiant sous une référence : elle reste avec sa référence, sans doublon', () => {
  const text = [`${NELSON.text}\ndoi: ${NELSON.doi}`, `${HA.text}\nPMID: ${HA.pmid}`, CHEVALIER.text].join('\n');
  const { items, unrecognized } = analyzeInput(text, options);
  assert.deepEqual(items.map((i) => i.kind), ['doi', 'pmid', 'ref']);
  assert.deepEqual(unrecognized, []);
});

test('liste APA copiée d’un PDF (lignes coupées, sans ligne vide) avec une ligne étrangère', () => {
  const pdf = `${APA_STYLE.map((t) => wrap(t, 80)).join('\n')}\nPage 12 sur 14`;
  const { items, unrecognized } = analyzeInput(pdf, options);
  assert.deepEqual(items.map(fields), expected);
  assert.deepEqual(unrecognized, ['Page 12 sur 14']);
  // La même liste, avec des lignes vides entre les références.
  const spaced = analyzeInput(APA_STYLE.map((t) => wrap(t, 80)).join('\n\n'), options);
  assert.deepEqual(spaced.items.map(fields), expected);
  assert.deepEqual(spaced.unrecognized, []);
});

test('liste Vancouver copiée d’un PDF avec une ligne étrangère au milieu', () => {
  const texts = REFS.slice(0, 3).map((r) => wrap(r.text, 75));
  const { items, unrecognized } = analyzeInput([texts[0], 'Tableau 2 : suite', texts[1], texts[2]].join('\n'), options);
  assert.deepEqual(items.map(fields), expected);
  assert.deepEqual(unrecognized, ['Tableau 2 : suite']);
});
