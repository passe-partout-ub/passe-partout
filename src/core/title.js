/**
 * Recherche d'un article par son titre.
 *
 * Un texte sans lien ni identifiant, qui tient en un seul paragraphe d'au moins quatre mots, peut être le titre
 * d'un article : il devient un élément « ref » (citation.byTitle), dont la recherche ne part qu'après une validation,
 * comme pour les références sans DOI. S'il contient un passage entre guillemets, c'est ce passage qui est cherché.
 *
 * Chaque article proposé par PubMed ou Crossref est noté sur la ressemblance de son titre avec le texte saisi, sans
 * casse, accents ni ponctuation. Les mots qui entourent le titre ne comptent pas quand ils concordent avec l'article :
 * année, revue, auteurs, volume, pages.
 */
import { foldText } from './establishments.js';
import { joinReferenceLines, shorten } from './text.js';

export const TITLE_MIN_WORDS = 4;
// Au-delà, le texte est un paragraphe (un résumé, un message), pas un titre : rien n'est proposé.
export const TITLE_MAX_CHARS = 500;
// Ressemblance des titres (de 0 à 1) : « sûr » à partir de 0,85 si seuls des mots vides diffèrent, « à vérifier » à partir de 0,6.
const SAME_ABOVE = 0.85;
const CHECK_ABOVE = 0.6;

const GREEK = {
  α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ζ: 'zeta', η: 'eta', θ: 'theta', ι: 'iota', κ: 'kappa', λ: 'lambda', μ: 'mu',
  ν: 'nu', ξ: 'xi', ο: 'omicron', π: 'pi', ρ: 'rho', σ: 'sigma', ς: 'sigma', τ: 'tau', υ: 'upsilon', φ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega',
  µ: 'mu', // signe « micro »
};

/** Mots d'un titre : sans casse, accents ni ponctuation ; les lettres grecques en toutes lettres (« β » → « beta »). */
export function titleTokens(value) {
  const text = String(value ?? '').replace(/[Ͱ-Ͽµ]/g, (letter) => ` ${GREEK[letter.toLowerCase()] ?? ''} `);
  return foldText(text).split(' ').filter(Boolean);
}

const wordCount = (text) => titleTokens(text).filter((token) => /[a-z]/.test(token)).length;

// Passages entre guillemets : « … », “…”, "…".
const QUOTED = [/«\s*([^«»]+?)\s*»/g, /“\s*([^“”]+?)\s*”/g, /"\s*([^"]+?)\s*"/g];
// « Pas d'adresse » : ni lien, ni adresse électronique, ni DOI.
const ADDRESS = /https?:\/\/|\bwww\.|[^\s@]+@[^\s@]+\.[a-z]{2,}|\b10\.\d{4,9}\//i;
// Numéro ou puce devant le titre (« 3. », « [3] », « • ») : il n'en fait pas partie.
const LEADING_MARK = /^\s*(?:\[\d{1,3}\]|\d{1,3}[.)]|[-–—•*·])\s+/;

/**
 * Le texte ressemble-t-il à un titre d'article ? Une seule ligne ou un seul paragraphe, au moins quatre mots, pas
 * d'adresse, 500 caractères au plus. Rend { text, query, quoted } ou null.
 *   text   : le texte, lignes recollées ;
 *   query  : ce qui sera cherché, c'est-à-dire le plus long passage entre guillemets d'au moins quatre mots, sinon tout le texte ;
 *   quoted : vrai si « query » est un passage entre guillemets.
 */
export function titleSearch(raw) {
  const paragraphs = String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length !== 1) return null;
  const text = joinReferenceLines(paragraphs[0]).replace(LEADING_MARK, '').trim();
  if (text.length > TITLE_MAX_CHARS || ADDRESS.test(text) || wordCount(text) < TITLE_MIN_WORDS) return null;
  const passages = QUOTED.flatMap((re) => [...text.matchAll(re)].map((m) => m[1].trim())).filter((p) => wordCount(p) >= TITLE_MIN_WORDS);
  const query = passages.sort((a, b) => b.length - a.length)[0] ?? text;
  return { text, query, quoted: query !== text };
}

/**
 * Élément « ref » pour un texte qui ressemble à un titre, ou null. Sa citation a la forme de celle d'une référence
 * sans DOI (bibliography.js), avec byTitle : c'est « title » (le passage cherché) qui est envoyé, et rien d'autre.
 */
export function titleItem(raw) {
  const search = titleSearch(raw);
  if (!search) return null;
  const key = `title:${search.quoted ? `${foldText(search.query)}|` : ''}${foldText(search.text)}`;
  return {
    kind: 'ref',
    key,
    n: null,
    citation: { ...search, byTitle: true, title: search.query, firstAuthor: null, journal: null, year: null, volume: null, issue: null, firstPage: null },
    label: shorten(search.query, 110),
  };
}

/**
 * Texte envoyé à PubMed (esearch) : les mots seuls. La ponctuation est retirée (deux-points, parenthèses, crochets et
 * guillemets ont un sens dans une requête PubMed), ainsi que « and », « or » et « not », que PubMed lit comme des
 * opérateurs même en minuscules : « Radical Prostatectomy or Watchful Waiting… » chercherait sinon l'un OU l'autre.
 */
export function pubmedTitleTerm(query) {
  return String(query ?? '')
    .normalize('NFC')
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{N}'-]+/gu, ' ')
    .split(' ')
    .filter((word) => /[\p{L}\p{N}]/u.test(word) && !/^(?:and|or|not)$/i.test(word))
    .join(' ');
}

const PUBMED_AUTHOR = /^(.+?)\s+(\p{Lu}{1,5})(?:\s+(?:Jr|Sr|2nd|3rd|4th|II|III|IV))?$/u;

/** Résumé PubMed (parsePubmedSummary) → candidat { pmid, doi, title, journal, journals, year, volume, issue, pages, authors }. */
export function candidateFromPubmed(summary) {
  return {
    pmid: summary.pmid,
    doi: summary.doi ?? null,
    title: summary.title ?? null,
    journal: summary.journal ?? null,
    journals: [summary.journal, summary.fullJournal].filter(Boolean),
    year: summary.year ?? null,
    volume: summary.volume ?? null,
    issue: summary.issue ?? null,
    pages: summary.pages ?? null,
    // « Nelson JB » → nom et initiales ; un nom de groupe (« EAU Guidelines Panel ») reste entier.
    authors: (summary.authors ?? []).map((name) => {
      const m = String(name).match(PUBMED_AUTHOR);
      return m ? { family: m[1], initials: m[2] } : { family: String(name) };
    }),
  };
}

// Mots vides : en plus ou en moins, ils ne changent pas un titre (« The Epidemiology of… » et « Epidemiology of… »).
const STOP_WORDS = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'for', 'to', 'le', 'la', 'les', 'l', 'un', 'une', 'de', 'des', 'du', 'd', 'et', 'en', 'au', 'aux']);
const MONTHS =
  'jan january janv janvier feb february fev fevr fevrier mar march mars apr april avr avril may mai jun june juin jul july juil juillet aug august aout sep sept september septembre oct october octobre nov november novembre dec december decembre';
// Mots qui accompagnent une référence sans rien dire de l'article.
const FILLER = new Set(`et al vol no pp ${MONTHS}`.split(' '));
const YEAR = /^(?:19|20)\d{2}$/;

function indexOfRun(long, short) {
  for (let start = 0; start + short.length <= long.length; start += 1) {
    let k = 0;
    while (k < short.length && long[start + k] === short[k]) k += 1;
    if (k === short.length) return start;
  }
  return -1;
}

/**
 * Compare deux suites de mots. Rend { similarity, same, contained } :
 *   similarity : 1 pour deux titres identiques, 0 pour deux titres sans rapport (distance d'édition, mot à mot) ;
 *   same       : identiques, à l'écriture des mots composés et à quelques mots vides près ;
 *   contained  : l'un des deux (au moins quatre mots) se retrouve tel quel dans l'autre.
 */
export function compareTitles(a, b) {
  // « post-operative » et « postoperative », « 5α » et « 5alpha » : mêmes lettres, découpées autrement.
  if (a.join('') === b.join('')) return { similarity: 1, same: true, contained: true };
  const stop = (word) => STOP_WORDS.has(word);
  const gap = (word) => (stop(word) ? 0.5 : 1);
  // any : tous les écarts sont permis. minor : seuls des mots vides sont ajoutés, retirés ou échangés (sinon Infinity).
  let any = [0];
  let minor = [0];
  for (let j = 1; j <= b.length; j += 1) {
    any[j] = any[j - 1] + gap(b[j - 1]);
    minor[j] = stop(b[j - 1]) ? minor[j - 1] + 0.5 : Infinity;
  }
  for (let i = 1; i <= a.length; i += 1) {
    const wordA = a[i - 1];
    const nextAny = [any[0] + gap(wordA)];
    const nextMinor = [stop(wordA) ? minor[0] + 0.5 : Infinity];
    for (let j = 1; j <= b.length; j += 1) {
      const wordB = b[j - 1];
      const equal = wordA === wordB;
      nextAny[j] = Math.min(any[j] + gap(wordA), nextAny[j - 1] + gap(wordB), any[j - 1] + (equal ? 0 : 1));
      nextMinor[j] = Math.min(
        stop(wordA) ? minor[j] + 0.5 : Infinity,
        stop(wordB) ? nextMinor[j - 1] + 0.5 : Infinity,
        equal ? minor[j - 1] : stop(wordA) && stop(wordB) ? minor[j - 1] + 1 : Infinity,
      );
    }
    any = nextAny;
    minor = nextMinor;
  }
  const longest = Math.max(a.length, b.length);
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return {
    similarity: Math.max(0, 1 - any[b.length] / longest),
    same: 1 - minor[b.length] / longest >= SAME_ABOVE,
    contained: short.length >= TITLE_MIN_WORDS && indexOfRun(long, short) >= 0,
  };
}

/** Ce que l'on sait d'un candidat hors de son titre : de quoi « expliquer » les mots qui entourent le titre dans le texte. */
function hintsOf(candidate) {
  const exact = new Set(FILLER);
  const year = Number.parseInt(candidate.year, 10);
  // Année de l'article, à un an près : mis en ligne en décembre, il paraît souvent l'année suivante.
  if (year) for (const y of [year - 1, year, year + 1]) exact.add(String(y));
  for (const value of [candidate.volume, candidate.issue, candidate.pages, candidate.firstPage]) for (const token of titleTokens(value)) exact.add(token);
  const families = [];
  for (const author of candidate.authors ?? []) {
    const family = titleTokens(author.family);
    const given = titleTokens(author.given);
    if (family.length) families.push(family.join(' '));
    for (const token of [...family, ...given]) exact.add(token);
    // Initiales : « JB » (PubMed) ou « Joel B. » (Crossref) → « j », « b » et « jb ».
    const initials = author.initials ? [...titleTokens(author.initials).join('')] : given.map((name) => name[0]);
    for (const letter of initials) exact.add(letter);
    if (initials.length) exact.add(initials.join(''));
  }
  const journalWords = [...new Set((candidate.journals?.length ? candidate.journals : [candidate.journal]).flatMap(titleTokens))].filter((word) => !STOP_WORDS.has(word));
  // « Eur Urol » : chaque mot abrégé est le début d'un mot du nom de la revue.
  const inJournal = (token) => journalWords.some((word) => word.startsWith(token));
  return { explains: (token) => exact.has(token) || inJournal(token), inJournal, families };
}

/**
 * Note un candidat pour une recherche par titre.
 * search : { query, text, quoted } (titleSearch) ; candidate : { title, year, journal(s), authors, volume, pages… }.
 * Rend { score, similarity, checks, confidence }, avec confidence = « sûr », « à vérifier » ou « introuvable » :
 *   - « sûr » : le titre est le même, et rien dans le texte ne dit le contraire ;
 *   - « à vérifier » : le titre ressemble (au moins 0,6), ou l'un des deux contient l'autre mot pour mot ;
 *   - « introuvable » : en dessous.
 */
export function scoreTitleCandidate(search, candidate) {
  const title = titleTokens(candidate?.title);
  const words = titleTokens(search?.query);
  if (!title.length || !words.length) return { score: 0, similarity: 0, checks: {}, confidence: 'introuvable' };
  const hints = hintsOf(candidate);
  // Sans guillemets, tout le texte a été cherché : au début et à la fin, des mots peuvent désigner l'auteur, la revue ou
  // l'année. Ils sont mis de côté s'ils concordent avec le candidat, et l'on garde le découpage le plus ressemblant.
  let maxHead = 0;
  let maxTail = 0;
  if (!search.quoted) {
    while (maxHead < words.length - 1 && hints.explains(words[maxHead])) maxHead += 1;
    while (maxTail < words.length - 1 && hints.explains(words[words.length - 1 - maxTail])) maxTail += 1;
  }
  let best = null;
  for (let head = 0; head <= maxHead; head += 1) {
    for (let tail = 0; tail <= maxTail && head + tail < words.length; tail += 1) {
      const match = compareTitles(words.slice(head, words.length - tail), title);
      if (!best || Number(match.same) > Number(best.same) || (match.same === best.same && match.similarity > best.similarity)) best = { ...match, head, tail };
    }
  }
  // Mots du texte hors du titre : ceux qui ont été mis de côté, ou tout ce qui entoure le passage entre guillemets.
  const around = search.quoted ? titleTokens(String(search.text ?? '').split(search.query).join(' ')) : [...words.slice(0, best.head), ...words.slice(words.length - best.tail)];
  const checks = { title: best.similarity };
  const years = around.filter((token) => YEAR.test(token)).map(Number);
  const year = Number.parseInt(candidate.year, 10);
  if (year && years.length) checks.year = years.includes(year) ? 1 : years.some((y) => Math.abs(y - year) === 1) ? 0.5 : 0;
  if (around.some((token) => token.length >= 3 && !STOP_WORDS.has(token) && !FILLER.has(token) && hints.inJournal(token))) checks.journal = 1;
  if (hints.families.some((family) => ` ${around.join(' ')} `.includes(` ${family} `))) checks.author = 1;
  // « Sûr » : le même titre, sauf si le texte donne une année qui n'est pas celle de l'article.
  const confidence = best.same && checks.year !== 0 ? 'sûr' : best.similarity >= CHECK_ABOVE || best.contained ? 'à vérifier' : 'introuvable';
  // L'année, la revue et l'auteur du texte départagent deux articles de même titre.
  const support = (checks.year ?? 0) + (checks.journal ?? 0) + (checks.author ?? 0);
  return { score: Math.max(best.similarity, best.contained ? CHECK_ABOVE : 0) + support * 0.02, similarity: best.similarity, checks, confidence };
}

const RANK = { sûr: 0, 'à vérifier': 1, introuvable: 2 };

/** Deux candidats désignent-ils le même article ? Même DOI ; ou, si l'un n'en a pas, même PMID ou même titre la même année. */
function sameArticle(a, b) {
  if (a.doi && b.doi) return String(a.doi).toLowerCase() === String(b.doi).toLowerCase();
  if (a.pmid && b.pmid) return a.pmid === b.pmid;
  return !!a.year && String(a.year) === String(b.year) && titleTokens(a.title).join(' ') === titleTokens(b.title).join(' ');
}

/**
 * Classe les candidats d'une recherche par titre : les plus sûrs et les plus ressemblants d'abord, sans doublon
 * (le premier de la liste est gardé) ni candidat « introuvable ». except : articles déjà écartés par l'utilisateur.
 * Si plusieurs articles différents portent le titre cherché et que rien dans le texte ne les départage (année, revue,
 * auteur), aucun n'est « sûr » : ils passent « à vérifier », avec ambiguous = vrai.
 */
export function rankTitleCandidates(candidates, { except = [] } = {}) {
  const list = [];
  for (const candidate of candidates) {
    if (!candidate || candidate.confidence === 'introuvable' || (!candidate.doi && !candidate.pmid)) continue;
    if ([...except, ...list].some((other) => sameArticle(candidate, other))) continue;
    list.push(candidate);
  }
  const order = (a, b) => RANK[a.confidence] - RANK[b.confidence] || b.score - a.score;
  list.sort(order);
  const sure = list.filter((c) => c.confidence === 'sûr');
  if (sure.length < 2) return list;
  const alone = sure[0].score > sure[1].score ? sure[0] : null;
  return list.map((c) => (c.confidence !== 'sûr' || c === alone ? c : { ...c, confidence: 'à vérifier', ambiguous: true })).sort(order);
}
