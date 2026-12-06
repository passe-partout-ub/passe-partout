/**
 * C1 — Chercher un article par son titre.
 * Titres réels (tests/fixtures-titles.js) ; les réponses de PubMed et de Crossref, relevées le 6 décembre 2026,
 * sont rejouées ici par un faux « fetch » : rien ne sort de l'ordinateur.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  analyzeInput,
  candidateFromCrossref,
  candidateFromPubmed,
  compareTitles,
  createResolver,
  isOpenable,
  parsePubmedSummary,
  pubmedTitleTerm,
  rankTitleCandidates,
  scoreTitleCandidate,
  titleItem,
  titleSearch,
  titleTokens,
} from '../../src/core/index.js';
import { KNOWN, UB } from '../catalog.js';
import { REFS } from '../fixtures-references.js';
import { CROSSREF_TITLE, PUBMED_ALL_FIELDS, PUBMED_TITLE, TITLES } from '../fixtures-titles.js';

const options = { proxies: KNOWN, own: [UB] };
const T = TITLES.scilipoti.title;
const NEJM = TITLES.billAxelson.title;
const EPI = TITLES.epidemiology.title;

/** Candidats PubMed d'une recherche du jeu d'essai, dans l'ordre rendu par PubMed. */
const pubmedCandidates = (term) => {
  const { idlist, summaries } = PUBMED_TITLE[term];
  return idlist.map((id) => candidateFromPubmed(parsePubmedSummary({ data: { result: summaries } }, id)));
};
const crossrefCandidates = (text) => CROSSREF_TITLE[text].map(candidateFromCrossref);
const score = (text, candidate) => scoreTitleCandidate(titleSearch(text), candidate);
const [SCILIPOTI] = pubmedCandidates('The Financial Burden of Localized Metastatic Bladder Cancer');

// ---------- Le texte ressemble-t-il à un titre ? ----------

test('un titre : une seule ligne ou un seul paragraphe, au moins quatre mots, pas d’adresse', () => {
  assert.deepEqual(titleSearch(T), { text: T, query: T, quoted: false });
  // Titre copié d'une diapositive : coupé sur deux lignes, précédé d'une puce ou d'un numéro.
  assert.equal(titleSearch('The Financial Burden of Localized and\nMetastatic Bladder Cancer').query, T);
  assert.equal(titleSearch(`• ${T}`).query, T);
  assert.equal(titleSearch(`3. ${T}.`).query, `${T}.`);
  // Trois mots : trop court.
  assert.equal(titleSearch('Metastatic Bladder Cancer'), null);
  assert.equal(titleSearch(''), null);
  // Deux paragraphes : ce n'est pas un titre.
  assert.equal(titleSearch(`${T}\n\n${NEJM}`), null);
  // Une adresse (lien, courriel, DOI) : ce n'est pas un titre.
  assert.equal(titleSearch(`${T} www.europeanurology.com`), null);
  assert.equal(titleSearch('Écrire au secrétariat du service : secretariat@service.example'), null);
  assert.equal(titleSearch(`${T} 10.1016/j.eururo.2024.12.002`), null);
  // Plus de 500 caractères : un paragraphe de texte, pas un titre.
  assert.equal(titleSearch(Array(12).fill(T).join(' ')), null);
  // Des nombres seuls ne font pas des mots.
  assert.equal(titleSearch('2019 2020 2021 2022 2023'), null);
});

test('passage entre guillemets : c’est lui qui est cherché', () => {
  for (const text of [`Tu as lu « ${T} » dans Eur Urol ?`, `Tu as lu "${T}" dans Eur Urol ?`, `Tu as lu “${T}” dans Eur Urol ?`, `« ${T} »`]) {
    assert.deepEqual(titleSearch(text), { text, query: T, quoted: true }, text);
  }
  // Guillemets français avec espaces insécables, comme les pose un traitement de texte.
  const typed = titleSearch(`« ${T} »`);
  assert.deepEqual([typed.query, typed.quoted], [T, true]);
  // Moins de quatre mots entre guillemets : c'est un mot du titre, tout le texte est cherché.
  const partial = 'Prise en charge du « watchful waiting » chez le sujet âgé';
  assert.deepEqual(titleSearch(partial), { text: partial, query: partial, quoted: false });
  // Deux passages : le plus long.
  assert.equal(titleSearch(`« ${T} » et « un autre passage plus court »`).query, T);
});

test('analyse d’un texte : un titre devient une référence à chercher par son titre', () => {
  const { items, unrecognized } = analyzeInput(T, options);
  assert.equal(items.length, 1);
  assert.deepEqual(unrecognized, []);
  const [item] = items;
  assert.deepEqual([item.kind, item.label, item.n, item.citation.byTitle, item.citation.title], ['ref', T, null, true, T]);
  assert.match(item.key, /^title:/);
  assert.deepEqual(item, titleItem(T));
  // « titre + revue + année », « auteur + titre », un titre dans une phrase : même chose.
  for (const text of [`${T} Eur Urol 2025`, `Scilipoti P, Moschini M. ${T}`, `Tu as lu « ${T} » ?`]) {
    assert.deepEqual(analyzeInput(text, options).items.map((i) => [i.kind, i.citation.byTitle]), [['ref', true]], text);
  }
  // La clé distingue le même texte avec et sans guillemets (ce qui est cherché n'est pas le même passage).
  assert.notEqual(titleItem(`Voir « ${T} » Eur Urol`).key, titleItem(`Voir ${T} Eur Urol`).key);
});

test('un lien, un identifiant ou une référence complète gardent leur circuit', () => {
  // Une référence complète (auteurs, année, revue) : recherche par ses champs, comme avant.
  for (const ref of REFS) {
    const [item] = analyzeInput(ref.text, options).items;
    assert.deepEqual([item.kind, item.citation.byTitle, item.citation.firstAuthor.family], ['ref', undefined, ref.fields.family]);
  }
  // Un titre suivi de son DOI ou de son PMID : l'identifiant suffit.
  assert.deepEqual(analyzeInput(`${T} doi:${TITLES.scilipoti.doi}`, options).items.map((i) => i.kind), ['doi']);
  assert.deepEqual(analyzeInput(`${T} PMID: ${TITLES.scilipoti.pmid}`, options).items.map((i) => i.kind), ['pmid']);
  // Une liste numérotée sans référence n'est pas un titre.
  assert.deepEqual(analyzeInput('1. Acheter du pain\n2. Appeler le service', options).items, []);
});

// ---------- Ce qui est envoyé à PubMed ----------

test('mots envoyés à PubMed : sans ponctuation, ni « and », « or », « not » (lus comme des opérateurs)', () => {
  assert.equal(pubmedTitleTerm(NEJM), 'Radical Prostatectomy Watchful Waiting in Prostate Cancer 29-Year Follow-up');
  assert.equal(pubmedTitleTerm(T), 'The Financial Burden of Localized Metastatic Bladder Cancer');
  assert.equal(pubmedTitleTerm('Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man.'), 'Retroperitoneal pulmonary sequestration a rare congenital anomaly in a 71-year-old man');
  assert.equal(pubmedTitleTerm('Bonjour, rien à ouvrir ici.'), 'Bonjour rien à ouvrir ici');
  assert.equal(pubmedTitleTerm('« Titre [entre crochets] (et parenthèses) » ? * NOT'), 'Titre entre crochets et parenthèses');
  // Les mots envoyés sont ceux des jeux d'essai.
  for (const term of Object.keys(PUBMED_TITLE)) assert.equal(pubmedTitleTerm(term), term);
});

// ---------- Ressemblance des titres ----------

test('mots d’un titre : sans casse, accents ni ponctuation ; lettres grecques en toutes lettres', () => {
  assert.deepEqual(titleTokens('TYTOCARE™ home-telemonitoring : Évaluation.'), ['tytocare', 'home', 'telemonitoring', 'evaluation']);
  assert.deepEqual(titleTokens('TGF-β1 and α-blockers'), ['tgf', 'beta', '1', 'and', 'alpha', 'blockers']);
  assert.deepEqual(titleTokens(null), []);
});

test('comparaison : identiques aux mots vides près ; un mot différent n’est jamais « le même titre »', () => {
  const same = (a, b) => compareTitles(titleTokens(a), titleTokens(b)).same;
  assert.equal(same(EPI, 'EPIDEMIOLOGY OF BLADDER CANCER.'), true);
  assert.equal(same(EPI, `The ${EPI}`), true);
  // Mots composés écrits autrement, lettre grecque ou nom de la lettre : mêmes lettres.
  assert.equal(same('Post-operative outcomes after radical cystectomy', 'Postoperative outcomes after radical cystectomy'), true);
  assert.equal(same('5α-reductase inhibitors and prostate cancer', '5alpha-reductase inhibitors and prostate cancer'), true);
  // Un seul mot change (phrases d'essai) : deux articles différents. Aucune tolérance aux lettres proches.
  assert.equal(same('Management of ureteral stricture disease in adults', 'Management of urethral stricture disease in adults'), false);
  assert.equal(same(EPI, 'Epidemiology of Kidney Cancer'), false);
  assert.equal(same(NEJM, `Re: ${NEJM}`), false);
  // Titre partiel : contenu mot pour mot dans le titre complet.
  const partial = compareTitles(titleTokens('home telemonitoring device after radical cystectomy'), titleTokens(TITLES.amparore.title));
  assert.deepEqual([partial.same, partial.contained], [false, true]);
  assert.ok(partial.similarity < 0.85 && partial.similarity > 0.4, String(partial.similarity));
});

test('note d’un candidat : « sûr » pour le même titre, seul ou entouré de la revue, de l’année ou des auteurs', () => {
  assert.deepEqual(score(T, SCILIPOTI), { score: 1, similarity: 1, checks: { title: 1 }, confidence: 'sûr' });
  assert.equal(score(T.toUpperCase(), SCILIPOTI).confidence, 'sûr');
  assert.equal(score(`${T}.`, SCILIPOTI).confidence, 'sûr');
  // Titre, revue et année : les mots en plus concordent avec l'article.
  const withJournal = score(`${T} Eur Urol 2025`, SCILIPOTI);
  assert.deepEqual([withJournal.confidence, withJournal.checks], ['sûr', { title: 1, year: 1, journal: 1 }]);
  assert.equal(score(`${T}. European Urology, mai 2025`, SCILIPOTI).confidence, 'sûr');
  assert.equal(score(`${T}. Eur Urol. 2025;87(5):536-550.`, SCILIPOTI).confidence, 'sûr');
  // Mis en ligne en décembre 2024, paru en 2025 : l'année précédente est admise.
  assert.deepEqual(score(`${T} Eur Urol 2024`, SCILIPOTI).checks, { title: 1, year: 0.5, journal: 1 });
  assert.equal(score(`${T} Eur Urol 2024`, SCILIPOTI).confidence, 'sûr');
  // Auteurs et titre.
  const withAuthors = score(`Scilipoti P, Moschini M. ${T}`, SCILIPOTI);
  assert.deepEqual([withAuthors.confidence, withAuthors.checks], ['sûr', { title: 1, author: 1 }]);
  assert.equal(score(`Scilipoti et al. ${T}. Eur Urol 2025`, SCILIPOTI).confidence, 'sûr');
  // Même article vu par Crossref (prénoms entiers) : « Pietro Scilipoti », « P. Scilipoti ».
  const [crossref] = crossrefCandidates(T);
  assert.equal(crossref.doi, TITLES.scilipoti.doi);
  assert.equal(score(`Pietro Scilipoti, Marco Moschini. ${T}`, crossref).confidence, 'sûr');
  assert.equal(score(`P. Scilipoti, M. Moschini. ${T}`, crossref).confidence, 'sûr');
});

test('note d’un candidat : « à vérifier » quand le texte dit autre chose, « introuvable » pour un autre article', () => {
  // Une autre revue et une autre année que celles de l'article : le titre est le bon, mais ce n'est plus « sûr ».
  assert.equal(score(`${T} J Urol 2019`, SCILIPOTI).confidence, 'à vérifier');
  // Un titre dans une phrase, sans guillemets : les mots autour ne s'expliquent pas.
  assert.equal(score(`Tu as lu ${T} dans Eur Urol ?`, SCILIPOTI).confidence, 'à vérifier');
  // Avec des guillemets, seul le passage est comparé ; une année contraire dans la phrase rend prudent.
  assert.equal(score(`Tu as lu « ${T} » dans Eur Urol ?`, SCILIPOTI).confidence, 'sûr');
  assert.deepEqual(score(`Lu en 2025 : « ${T} »`, SCILIPOTI).checks, { title: 1, year: 1 });
  const wrongYear = score(`Lu en 2019 : « ${T} »`, SCILIPOTI);
  assert.deepEqual([wrongYear.confidence, wrongYear.checks.year], ['à vérifier', 0]);
  // Titre incomplet.
  assert.equal(score('Financial Burden of Metastatic Bladder Cancer', SCILIPOTI).confidence, 'à vérifier');
  // Les autres articles proposés par Crossref pour ce titre n'ont rien à voir.
  const [, economic, chemotherapy] = crossrefCandidates(T);
  assert.equal(score(T, economic).confidence, 'introuvable');
  assert.equal(score(T, chemotherapy).confidence, 'introuvable');
  for (const candidate of crossrefCandidates('Bonjour, rien à ouvrir ici.')) assert.equal(score('Bonjour, rien à ouvrir ici.', candidate).confidence, 'introuvable');
  // Un candidat sans titre.
  assert.equal(score(T, { ...SCILIPOTI, title: null }).confidence, 'introuvable');
});

test('article très commenté : l’article est « sûr », ses commentaires « Re: … » sont « à vérifier »', () => {
  const candidates = pubmedCandidates('Radical Prostatectomy Watchful Waiting in Prostate Cancer 29-Year Follow-up');
  // PubMed rend d'abord les cinq commentaires : l'article est le sixième.
  assert.deepEqual(candidates.map((c) => c.pmid).indexOf(TITLES.billAxelson.pmid), 5);
  const ranked = rankTitleCandidates(candidates.map((c) => ({ ...c, ...score(NEJM, c) })));
  assert.deepEqual([ranked[0].pmid, ranked[0].doi, ranked[0].confidence], [TITLES.billAxelson.pmid, TITLES.billAxelson.doi, 'sûr']);
  assert.deepEqual(ranked.slice(1).map((c) => c.confidence), ['à vérifier', 'à vérifier', 'à vérifier', 'à vérifier', 'à vérifier']);
  assert.ok(ranked.slice(1).every((c) => /^Re: /.test(c.title)));
});

test('plusieurs articles du même titre : aucun n’est « sûr », sauf si la revue et l’année en désignent un', () => {
  const candidates = pubmedCandidates(EPI);
  const rank = (text) => rankTitleCandidates(candidates.map((c) => ({ ...c, ...score(text, c) })));
  // Le titre seul : deux articles le portent tel quel, un troisième avec « The » devant.
  const alone = rank(EPI);
  assert.deepEqual(alone.slice(0, 3).map((c) => [c.pmid, c.confidence, c.ambiguous]), [
    ['32183076', 'à vérifier', true],
    ['25836927', 'à vérifier', true],
    ['33958144', 'à vérifier', true],
  ]);
  assert.ok(alone.every((c) => c.confidence === 'à vérifier'));
  // Avec la revue et l'année, un seul reste « sûr ».
  const medSci = rank(`${EPI} Med Sci 2020`);
  assert.deepEqual([medSci[0].pmid, medSci[0].doi, medSci[0].confidence], [TITLES.epidemiology.pmid, TITLES.epidemiology.doi, 'sûr']);
  assert.equal(medSci.filter((c) => c.confidence === 'sûr').length, 1);
  const clinics = rank(`${EPI}. Hematol Oncol Clin North Am 2015`);
  assert.deepEqual([clinics[0].pmid, clinics[0].confidence], ['25836927', 'sûr']);
  assert.equal(clinics.filter((c) => c.confidence === 'sûr').length, 1);
});

test('classement : sans doublon (le premier est gardé), sans « introuvable », sans les articles déjà écartés', () => {
  const pubmed = { ...SCILIPOTI, ...score(T, SCILIPOTI), via: 'pubmed' };
  const crossref = crossrefCandidates(T).map((c) => ({ ...c, ...score(T, c), via: 'crossref' }));
  const ranked = rankTitleCandidates([pubmed, ...crossref]);
  assert.deepEqual(ranked.map((c) => [c.doi, c.via, c.confidence]), [[TITLES.scilipoti.doi, 'pubmed', 'sûr']]);
  assert.deepEqual(rankTitleCandidates(crossref, { except: [pubmed] }), []);
  // Même article sans DOI d'un côté : reconnu à son titre et à son année.
  const noDoi = { ...pubmed, doi: null };
  assert.equal(rankTitleCandidates([noDoi, { ...crossref[0], year: '2025' }]).length, 1);
});

test('auteurs d’un résumé PubMed : nom et initiales', () => {
  const [first] = pubmedCandidates('Radical Prostatectomy Watchful Waiting in Prostate Cancer 29-Year Follow-up').filter((c) => c.pmid === TITLES.billAxelson.pmid);
  assert.deepEqual(first.authors[0], { family: 'Bill-Axelson', initials: 'A' });
  assert.deepEqual(first.journals, ['N Engl J Med', 'The New England journal of medicine']);
  const hoogstraten = pubmedCandidates(EPI).find((c) => c.pmid === '36914746');
  assert.deepEqual(hoogstraten.authors[0], { family: 'van Hoogstraten', initials: 'LMC' });
});

// ---------- Recherche complète : PubMed d'abord, Crossref ensuite ----------

const quick = { ncbiIntervalMs: 0, crossrefIntervalMs: 0, crossrefSearchIntervalMs: 0, titleTimeoutMs: 20 };
const SUMMARIES = Object.assign({}, ...Object.values(PUBMED_TITLE).map((entry) => entry.summaries));

/**
 * Faux « fetch » qui rejoue les réponses relevées. pubmed : faux pour un PubMed en panne (HTTP 500), 'vide' pour un
 * PubMed qui ne connaît pas l'article ; crossref : faux pour un Crossref en panne.
 * L'adresse rendue par doi.org est simulée (hôte d'exemple).
 */
function api({ pubmed = true, crossref = true } = {}) {
  const calls = [];
  const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, text: async () => '' });
  const fetch = async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (u.hostname === 'eutils.ncbi.nlm.nih.gov') {
      if (!pubmed) return json({}, 500);
      if (u.pathname.endsWith('/esearch.fcgi')) {
        const term = u.searchParams.get('term');
        const inTitles = u.searchParams.get('field') === 'title';
        const idlist = pubmed === 'vide' ? [] : inTitles ? (PUBMED_TITLE[term]?.idlist ?? []) : (PUBMED_ALL_FIELDS[term] ?? []);
        return json({ esearchresult: { count: String(idlist.length), idlist } });
      }
      if (u.pathname.endsWith('/esummary.fcgi')) {
        const ids = u.searchParams.get('id').split(',');
        return json({ result: Object.assign({ uids: ids }, ...ids.map((id) => ({ [id]: SUMMARIES[id] ?? { uid: id, error: 'cannot get document summary' } }))) });
      }
      return json({ linksets: [] });
    }
    if (u.hostname === 'api.crossref.org' && u.pathname === '/works') {
      if (!crossref) return json({}, 500);
      return json({ message: { items: CROSSREF_TITLE[u.searchParams.get('query.bibliographic')] ?? [] } });
    }
    if (u.hostname === 'doi.org') {
      const doi = decodeURIComponent(u.pathname.replace('/api/handles/', ''));
      return json({ responseCode: 1, handle: doi, values: [{ type: 'URL', data: { value: `https://editeur.example/${doi}` } }] });
    }
    return json({}, 404);
  };
  const count = (part) => calls.filter((url) => url.includes(part)).length;
  return { fetch, calls, count };
}

const itemFor = (text) => analyzeInput(text, options).items[0];

test('titre seul : PubMed répond, résultat « sûr », rien n’est envoyé à Crossref', async () => {
  const { fetch, calls, count } = api();
  const resolver = createResolver({ fetch, ...quick });
  const item = itemFor(T);
  assert.deepEqual(calls, [], 'l’analyse du texte n’envoie rien');
  const res = await resolver.resolveItem(item);
  assert.deepEqual(
    [res.status, res.kind, res.confidence, res.via, res.doi, res.pmid, res.title, res.journal, res.year, res.proxy],
    ['ok', 'ref', 'sûr', 'pubmed', TITLES.scilipoti.doi, TITLES.scilipoti.pmid, T, 'Eur Urol', '2025', true],
  );
  assert.equal(res.url, `https://editeur.example/${TITLES.scilipoti.doi}`);
  assert.equal(isOpenable(res), true);
  // Une recherche dans les titres, triée par pertinence, puis un seul résumé.
  const [search] = calls.filter((url) => url.includes('esearch.fcgi'));
  const params = new URL(search).searchParams;
  assert.deepEqual(
    [params.get('db'), params.get('field'), params.get('sort'), params.get('retmax'), params.get('tool'), params.get('term')],
    ['pubmed', 'title', 'relevance', '10', 'passe-partout', 'The Financial Burden of Localized Metastatic Bladder Cancer'],
  );
  assert.deepEqual([count('esearch.fcgi'), count('esummary.fcgi'), count('api.crossref.org')], [1, 1, 0]);
  // Le résultat est gardé en mémoire : pas de nouvelle requête.
  await resolver.resolveItem(item);
  assert.equal(count('esearch.fcgi'), 1);
});

test('titre, revue et année : la recherche dans les titres ne rend rien, celle dans tous les champs rend l’article', async () => {
  for (const text of [`${T} Eur Urol 2025`, `Scilipoti P, Moschini M. ${T}`]) {
    const { fetch, calls, count } = api();
    const res = await createResolver({ fetch, ...quick }).resolveItem(itemFor(text));
    assert.deepEqual([res.confidence, res.via, res.doi], ['sûr', 'pubmed', TITLES.scilipoti.doi], text);
    const fields = calls.filter((url) => url.includes('esearch.fcgi')).map((url) => new URL(url).searchParams.get('field'));
    assert.deepEqual(fields, ['title', null]);
    assert.equal(count('api.crossref.org'), 0);
  }
});

test('passage entre guillemets : lui seul est envoyé', async () => {
  const { fetch, calls } = api();
  const res = await createResolver({ fetch, ...quick }).resolveItem(itemFor(`Tu as lu « ${T} » dans Eur Urol ?`));
  assert.deepEqual([res.confidence, res.doi], ['sûr', TITLES.scilipoti.doi]);
  const sent = calls.filter((url) => !url.includes('doi.org')).map((url) => decodeURIComponent(url));
  assert.ok(sent.length > 0 && sent.every((url) => !/Tu as lu|dans Eur Urol/.test(url)), sent.join('\n'));
});

test('article très commenté : l’article d’abord ; « Ce n’est pas ça » passe aux suivants, puis interroge Crossref', async () => {
  const { fetch, count } = api();
  const resolver = createResolver({ fetch, ...quick });
  const item = itemFor(NEJM);
  const first = await resolver.resolveItem(item);
  assert.deepEqual([first.confidence, first.pmid, first.doi, first.journal, first.year], ['sûr', TITLES.billAxelson.pmid, TITLES.billAxelson.doi, 'N Engl J Med', '2018']);
  // Trois candidats gardés sur les six de PubMed ; Crossref n'a pas été interrogé.
  assert.deepEqual(first.candidates.map((c) => c.pmid), [TITLES.billAxelson.pmid, '30826220', '31063072']);
  assert.equal(count('api.crossref.org'), 0);
  const seen = [];
  let current = first;
  for (let i = 0; i < 6 && current.status !== 'notfound'; i += 1) {
    current = await resolver.nextCandidate(item, current);
    seen.push([current.doi ?? null, current.confidence, current.via ?? null]);
  }
  assert.deepEqual(seen, [
    ['10.1016/j.eururo.2019.02.021', 'à vérifier', 'pubmed'],
    ['10.1097/JU.0000000000000323', 'à vérifier', 'pubmed'],
    // Crossref est alors interrogé : ses candidats déjà écartés ne reviennent pas.
    ['10.1016/j.eururo.2019.03.034', 'à vérifier', 'crossref'],
    ['10.1016/j.eururo.2020.04.017', 'à vérifier', 'crossref'],
    [null, 'introuvable', null],
  ]);
  assert.equal(current.message, 'Plus d’autre candidat : cherchez sur PubMed.');
  assert.match(current.url, /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\?term=/);
  assert.equal(count('query.bibliographic'), 1);
});

test('article absent de PubMed : Crossref, le bon candidat passe devant, son titre est nettoyé', async () => {
  // Pour « titre + revue + année », Crossref rend le bon article en deuxième.
  const text = `${T} Eur Urol 2025`;
  assert.equal(CROSSREF_TITLE[text][1].DOI, TITLES.scilipoti.doi);
  const first = api({ pubmed: 'vide' });
  const res = await createResolver({ fetch: first.fetch, ...quick }).resolveItem(itemFor(text));
  assert.deepEqual([res.confidence, res.via, res.doi, res.title, res.pmid ?? null], ['sûr', 'crossref', TITLES.scilipoti.doi, T, null]);
  assert.deepEqual([first.count('esearch.fcgi'), first.count('query.bibliographic')], [2, 1]);
  assert.equal(new URL(first.calls.find((url) => url.includes('query.bibliographic'))).searchParams.get('rows'), '3');
  // Titre rendu par Crossref avec des balises et un retour à la ligne : « <scp>TYTOCARE™</scp>\n home… ».
  assert.match(CROSSREF_TITLE[TITLES.amparore.title][0].title[0], /^<scp>TYTOCARE™<\/scp>\s+home/);
  const second = api({ pubmed: 'vide' });
  const tytocare = await createResolver({ fetch: second.fetch, ...quick }).resolveItem(itemFor(TITLES.amparore.title));
  assert.deepEqual([tytocare.confidence, tytocare.doi, tytocare.title], ['sûr', TITLES.amparore.doi, 'TYTOCARE™ home telemonitoring device after radical cystectomy to optimise postoperative outcomes']);
});

test('plusieurs articles du même titre : « à vérifier », avec un message', async () => {
  const { fetch, count } = api();
  const res = await createResolver({ fetch, ...quick }).resolveItem(itemFor(EPI));
  assert.deepEqual([res.status, res.confidence, res.pmid], ['ok', 'à vérifier', TITLES.epidemiology.pmid]);
  assert.match(res.message, /^Plusieurs articles portent ce titre : vérifiez la revue et l’année\./);
  assert.equal(isOpenable(res), false);
  // PubMed n'a rien de sûr : Crossref est interrogé aussi.
  assert.equal(count('query.bibliographic'), 1);
});

test('aucun article de ce titre : « introuvable », et la recherche sur PubMed reste proposée', async () => {
  const { fetch, count } = api();
  const res = await createResolver({ fetch, ...quick }).resolveItem(itemFor('Bonjour, rien à ouvrir ici.'));
  assert.deepEqual([res.status, res.confidence, res.message], ['notfound', 'introuvable', 'Aucun article ne porte ce titre, ni un titre proche.']);
  assert.equal(res.url, `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent('Bonjour, rien à ouvrir ici.')}`);
  assert.equal(isOpenable(res), false);
  assert.deepEqual([count('esearch.fcgi'), count('query.bibliographic')], [2, 1]);
});

test('pannes : PubMed seul en panne → Crossref ; les deux en panne → erreur, sans rien garder en mémoire', async () => {
  const pubmedDown = api({ pubmed: false });
  const viaCrossref = await createResolver({ fetch: pubmedDown.fetch, ...quick }).resolveItem(itemFor(T));
  assert.deepEqual([viaCrossref.confidence, viaCrossref.via, viaCrossref.doi], ['sûr', 'crossref', TITLES.scilipoti.doi]);

  const bothDown = api({ pubmed: false, crossref: false });
  const resolver = createResolver({ fetch: bothDown.fetch, ...quick });
  const item = itemFor(T);
  const failed = await resolver.resolveItem(item);
  assert.deepEqual([failed.status, failed.message], ['error', 'PubMed et Crossref n’ont pas répondu : réessayez dans un instant.']);
  assert.equal(isOpenable(failed), false);
  const before = bothDown.calls.length;
  await resolver.resolveItem(item);
  assert.ok(bothDown.calls.length > before, 'une erreur n’est pas gardée en mémoire : la recherche repart');

  const crossrefDown = api({ pubmed: 'vide', crossref: false });
  const noAnswer = await createResolver({ fetch: crossrefDown.fetch, ...quick }).resolveItem(itemFor(T));
  assert.deepEqual([noAnswer.status, noAnswer.message], ['error', 'Crossref n’a pas répondu : réessayez, ou cherchez sur PubMed.']);
});

// ---------- Documentation ----------

test('documentation : le titre saisi est envoyé au NCBI et à Crossref, seulement après validation', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const privacy = read('src/web/confidentialite.html');
  assert.match(privacy, /Recherche d'un article par son titre/);
  assert.match(privacy, /le titre saisi est envoyé pour retrouver l'article : à NCBI \(recherche de PubMed, eutils\.ncbi\.nlm\.nih\.gov ?\)/);
  assert.match(privacy, /à Crossref \( ?api\.crossref\.org ?, recherche bibliographique\) : le texte tel quel/);
  assert.match(privacy, /seul ce passage est envoyé/);
  assert.match(privacy, /Un titre présent dans le presse-papiers n'est jamais repris/);
  const info = read('src/web/info.html');
  assert.match(info, /Pour une référence sans DOI ou un titre, le texte est envoyé à PubMed et à Crossref, seulement après votre validation/);
  assert.match(info, /Recherche par titre/);
  const readme = read('README.md');
  assert.match(readme, /### Chercher un article par son titre/);
  assert.match(readme, /Rien n'est envoyé tant que vous n'avez pas cliqué sur « Chercher ce titre » ou appuyé sur Entrée/);
});
