/**
 * Bibliographies collées (article, PDF) : découpage en références, extraction des champs
 * (style Vancouver et variantes) et score de confiance d'un candidat trouvé par Crossref.
 *
 * Une référence qui contient déjà un DOI, un PMID ou une URL suit le circuit habituel (parseInput).
 * Les autres deviennent des éléments « ref » : recherche PubMed (ECitMatch) puis Crossref (resolve.js).
 * Un texte où rien n'est reconnu, mais qui ressemble à un titre, devient lui aussi un élément « ref » (title.js).
 */
import { foldText } from './establishments.js';
import { parseInput } from './parse.js';
import { joinReferenceLines, shorten } from './text.js';
import { titleItem } from './title.js';

const NUMBERED = /^\s*(?:\[(\d{1,3})\]|(\d{1,3})[.)])\s+/;
// « 1 Nelson JB, … » : numéro sans point ni crochet (BJU Int, Wiley, Lancet), suivi d'une majuscule.
const BARE_NUMBER = /^\s*(\d{1,3})\s+(?=\p{Lu})/u;
// Titres de rubrique : ni référence, ni ligne « non reconnue ».
const HEADING = /^\s*(?:r[ée]f[ée]rences?(?:\s+bibliographiques)?|bibliograph(?:ie|y)|literature cited|works cited|sources)\s*:?\s*$/i;

const linesOf = (text) => String(text ?? '').replace(/\r\n?/g, '\n').split('\n');

/**
 * Numérotation « 1. », « [1] », « 1) ». Les lignes suivantes sont rattachées à la référence en cours ;
 * une ligne vide la termine. stray : les passages hors numérotation (sauf les titres de rubrique).
 */
function splitMarked(lines) {
  const refs = [];
  const stray = [];
  let current = null;
  let loose = null;
  for (const line of lines) {
    const m = line.match(NUMBERED);
    if (m) {
      current = { n: Number(m[1] ?? m[2]), text: line.slice(m[0].length) };
      refs.push(current);
      loose = null;
    } else if (!line.trim()) {
      current = null; // une ligne vide termine la référence en cours
      loose = null;
    } else if (current) {
      current.text += `\n${line}`;
    } else if (loose) {
      loose.text += `\n${line}`;
    } else {
      loose = { text: line };
      stray.push(loose);
    }
  }
  return { refs: refs.filter((r) => r.text.trim()), stray: stray.map((s) => s.text).filter((t) => !HEADING.test(t)) };
}

/** Découpe un texte en références numérotées (« 1. », « [1] », « 1) »). Les lignes suivantes sont rattachées. */
export function splitBibliography(text) {
  return splitMarked(linesOf(text)).refs;
}

/**
 * Numérotation « 1 Auteur », sans point : acceptée seulement si au moins deux débuts de ligne portent des numéros
 * qui se suivent (n, puis n + 1…). Un nombre en début de ligne qui ne suit pas le précédent fait partie du texte.
 */
function splitBareNumbers(lines) {
  const starts = [];
  lines.forEach((line, i) => {
    const m = line.match(BARE_NUMBER);
    if (m) starts.push({ i, n: Number(m[1]), skip: m[0].length });
  });
  let best = [];
  for (let s = 0; s < starts.length && starts.length - s > best.length; s += 1) {
    const chain = [starts[s]];
    for (let k = s + 1; k < starts.length; k += 1) if (starts[k].n === chain[chain.length - 1].n + 1) chain.push(starts[k]);
    if (chain.length > best.length) best = chain;
  }
  if (best.length < 2) return null;
  const refs = [];
  const stray = [];
  const before = lines.slice(0, best[0].i).join('\n').split(/\n\s*\n/).map((t) => t.trim()).filter((t) => t && !HEADING.test(t));
  stray.push(...before);
  best.forEach((start, index) => {
    const end = index + 1 < best.length ? best[index + 1].i : lines.length;
    const body = [lines[start.i].slice(start.skip), ...lines.slice(start.i + 1, end)];
    // Une ligne vide termine la référence ; ce qui suit, jusqu'à la prochaine, est hors numérotation.
    const blank = body.findIndex((line) => !line.trim());
    refs.push({ n: start.n, text: (blank < 0 ? body : body.slice(0, blank)).join('\n') });
    if (blank >= 0) stray.push(...body.slice(blank).join('\n').split(/\n\s*\n/).map((t) => t.trim()).filter((t) => t && !HEADING.test(t)));
  });
  return { refs: refs.filter((r) => r.text.trim()), stray };
}

// Début d'une liste d'auteurs : « Nelson JB, » (Vancouver) ou « Nelson, J. B., » (APA), avec particule éventuelle.
const AUTHOR_START = /^\s*(?:(?:van|von|de|del|della|di|da|du|le|la|el|al|ter|ten|den|der|dos|das)\s+){0,3}\p{Lu}[\p{L}'’-]+(?:\s+\p{Lu}[\p{L}'’-]+){0,2}(?:\s+\p{Lu}{1,4}\b[,.\s]|,\s*(?:\p{Lu}\.\s*-?\s*){1,4})/u;
const HAS_YEAR = /\b(?:19|20)\d{2}[a-z]?\b/;

// Une référence complète a son année et se termine par des pages (« 2341-3. », « 75–94 », « e56737 »).
const ENDS_WITH_PAGES = /(?:\d\s*[-–—]\s*\d+|\b[A-Za-z]{0,2}\d+)\s*[.;]?\s*$/;
const isComplete = (text) => HAS_YEAR.test(text) && ENDS_WITH_PAGES.test(text.trim());
// Ligne faite d'un identifiant (« doi: … », « PMID: … », lien) : elle complète la référence qui précède.
const ID_LINE = /^\s*(?:doi\b|PMID\b|PMCID\b|PMC\d|https?:\/\/|www\.)/i;

/**
 * Liste non numérotée, sans ligne vide, dont les références occupent plusieurs lignes (copie d'un PDF).
 * Une nouvelle référence commence à une ligne d'auteurs, quand la précédente a déjà son année ; une ligne qui ne
 * commence pas par des auteurs continue la référence en cours, sauf si celle-ci est déjà complète.
 */
function groupByAuthorStart(lines) {
  const units = [];
  let current = null; // { text, authored } : authored = la première ligne commence par des auteurs
  for (const line of lines) {
    const authored = AUTHOR_START.test(line);
    const startsNew = !current || (authored ? HAS_YEAR.test(current.text) || !current.authored : isComplete(current.text));
    if (startsNew) {
      if (current) units.push(current.text);
      current = { text: line, authored };
    } else current.text += `\n${line}`;
  }
  if (current) units.push(current.text);
  return units;
}

/**
 * Liste non numérotée : une référence par paragraphe, par ligne, ou par bloc commençant par des auteurs,
 * dès que deux unités au moins ont la forme d'une citation (auteur, année, titre ou revue).
 */
function splitUnnumbered(lines, isCitation) {
  const text = lines.join('\n');
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !HEADING.test(p));
  const enough = (units) => units.filter(isCitation).length >= 2;
  // Références sur plusieurs lignes, séparées par des lignes vides.
  if (paragraphs.length >= 2 && paragraphs.some((p) => p.includes('\n')) && enough(paragraphs)) return paragraphs;
  // Une ligne par unité ; une ligne d'identifiant (« doi: … ») reste avec la référence qui la précède.
  const single = [];
  for (const line of lines.map((l) => l.trim()).filter((l) => l && !HEADING.test(l))) {
    if (single.length && ID_LINE.test(line)) single[single.length - 1] += `\n${line}`;
    else single.push(line);
  }
  const grouped = groupByAuthorStart(single);
  // Deux découpages possibles : une unité par ligne, ou par bloc d'auteurs. On garde celui qui laisse le moins
  // de texte hors des références (à égalité : une référence par ligne).
  const lost = (units) => units.length - units.filter(isCitation).length;
  const [best] = [single, grouped].filter(enough).sort((a, b) => lost(a) - lost(b));
  return best ?? null;
}

const AUTHOR =/^(.+?)\s+([A-Z]{1,4})$/u;
const YEAR_VOLUME_PAGE =
  /\b((?:19|20)\d{2})(?:\s+(?:[A-Z][a-z]{2}(?:[-/][A-Z][a-z]{2})?)(?:\s+\d{1,2})?)?\s*[;,]\s*(\d{1,4})\s*(?:\(([^)]{1,20})\))?\s*:\s*([A-Za-z]{0,2}\d+[A-Za-z]?)/;

/** Premier auteur d'une liste Vancouver : « Nelson JB, Blum MD… » → { family: 'Nelson', initials: 'JB' }. */
export function firstAuthorOf(authors) {
  const first = String(authors ?? '')
    .split(',')[0]
    .replace(/\bet al\b\.?/i, '')
    .trim();
  const m = first.match(AUTHOR);
  return m && /\p{L}/u.test(m[1]) ? { family: m[1].trim(), initials: m[2] } : null;
}

// Année entre parenthèses après les auteurs : styles APA et Harvard (« Babjuk, M., … (2022). Titre. Revue, 81(1), 75–94. »),
// et style des revues Springer (« Nelson JB, Blum MD (1994) Titre. J Urol 152:2341–2343 »).
const YEAR_IN_PARENS = /^(?<authors>[^()]{3,600}?)\s*\((?<year>(?:19|20)\d{2})[a-z]?(?:,\s*[^)]{0,30})?\)[.,:]?\s+(?<rest>\S.*)$/su;
// « Titre. Revue, 81(1), 75–94 » (APA), « …, 152(6), pp. 2341–2343 » (Harvard).
const TAIL_APA = /^(?<title>.+?)(?:[.?!]['’"”»]?,?|['’"”»],)\s+(?<journal>[^.?!]{2,120}?),\s*(?:vol\.\s*)?(?<volume>\d{1,4})\s*(?:\((?<issue>[^)]{1,20})\))?\s*[,:]\s*(?:pp?\.\s*)?(?<page>[A-Za-z]{0,2}\d+[A-Za-z]?)/su;
// « Titre. J Urol 152(6):2341–2343 » (revues Springer).
const TAIL_SPRINGER = /^(?<title>.+?)[.?!]\s+(?<journal>[^.?!,]{2,120}?)\s+(?<volume>\d{1,4})\s*(?:\((?<issue>[^)]{1,20})\))?\s*:\s*(?<page>[A-Za-z]{0,2}\d+[A-Za-z]?)/su;
const APA_AUTHOR = /^(?<family>[^,]{2,60}),\s*(?<initials>(?:\p{Lu}\.[\s-]*){1,5})/u;

function emptyCitation(text) {
  return { text, firstAuthor: null, title: null, journal: null, year: null, volume: null, issue: null, firstPage: null };
}

/** Styles où l'année suit les auteurs, entre parenthèses. Rend null si le texte n'a pas cette forme. */
function extractYearInParens(text) {
  const head = text.match(YEAR_IN_PARENS);
  if (!head) return null;
  const { authors, year, rest } = head.groups;
  const apa = authors.match(APA_AUTHOR);
  const firstAuthor = apa ? { family: apa.groups.family.trim(), initials: apa.groups.initials.replace(/[^\p{Lu}]/gu, '') } : firstAuthorOf(authors);
  if (!firstAuthor) return null;
  const out = { ...emptyCitation(text), firstAuthor, year };
  const tail = rest.match(TAIL_APA) ?? rest.match(TAIL_SPRINGER);
  const clean = (value) => value.trim().replace(/^['‘"“«\s]+|['’"”»\s.,;:]+$/g, '');
  if (tail) {
    out.title = clean(tail.groups.title);
    out.journal = clean(tail.groups.journal);
    out.volume = tail.groups.volume;
    out.issue = tail.groups.issue?.trim() || null;
    out.firstPage = tail.groups.page;
  } else {
    // Livre, chapitre, rapport : au moins le titre (première phrase).
    out.title = clean(rest.split(/[.?!]\s+(?=[\p{Lu}0-9«"“'(])/u)[0]) || null;
  }
  return out;
}

/**
 * Champs d'une référence : premier auteur, titre, revue, année, volume, numéro, première page.
 * « Nelson JB, Blum MD, Cook WA. Retroperitoneal pulmonary sequestration… J Urol. 1994;152(6 Pt 2):2341-3. »
 * Styles lus : Vancouver et ses variantes (« J Urol 1994; 152: 2341–3 »), APA, Harvard, revues Springer.
 */
export function extractCitation(raw) {
  // Un numéro resté devant (« 12. », « [12] », « 12 Auteur ») ne fait pas partie de la référence.
  const text = joinReferenceLines(raw).replace(NUMBERED, '').replace(/^\d{1,3}\s+(?=\p{Lu}[\p{L}'’-]+,?\s+\p{Lu})/u, '').trim();
  const parens = extractYearInParens(text);
  if (parens) return parens;
  const out = emptyCitation(text);
  let before = text;
  const m = text.match(YEAR_VOLUME_PAGE);
  if (m) {
    [, out.year, out.volume, out.issue, out.firstPage] = m;
    out.issue = out.issue?.trim() || null;
    before = text.slice(0, m.index);
  } else {
    const y = text.match(/\b(?:19|20)\d{2}\b/);
    if (y) {
      out.year = y[0];
      before = text.slice(0, y.index);
    }
  }
  // Segments séparés par « . » : auteurs, titre, revue (dans cet ordre en Vancouver).
  const segments = before
    .split(/\.\s+(?=[A-ZÀ-Ý0-9«"“'(])/)
    .map((s) => s.trim().replace(/[\s.;,:]+$/, ''))
    .filter(Boolean);
  // Revue abrégée avec des points (« J. Urol. ») : on regroupe les segments très courts de la fin.
  while (segments.length > 2 && /^[A-Z][\p{L}]{0,5}$/u.test(segments[segments.length - 2]) && segments[segments.length - 1].length <= 30) {
    const last = segments.pop();
    segments[segments.length - 1] = `${segments[segments.length - 1]} ${last}`;
  }
  const author = segments.length ? firstAuthorOf(segments[0]) : null;
  if (author) {
    out.firstAuthor = author;
    segments.shift();
  }
  if (segments.length >= 2) {
    out.journal = segments.pop();
    out.title = segments.join('. ');
  } else if (segments.length === 1) {
    // Un seul segment : une revue est courte, un titre est long.
    if (m && segments[0].split(' ').length <= 6) out.journal = segments[0];
    else out.title = segments[0];
  }
  return out;
}

/** Une référence est-elle exploitable sans identifiant (assez de champs pour chercher) ? */
export function looksLikeCitation(c) {
  return !!(c && c.year && (c.title || (c.journal && (c.volume || c.firstPage))));
}

const JOURNAL_STOP = new Set(['the', 'of', 'and', 'de', 'la', 'le', 'et', 'des', 'du', 'for', 'in']);

/** « J Urol » correspond-il à « The Journal of Urology » ? (chaque mot abrégé = début d'un mot complet, dans l'ordre) */
export function journalMatches(abbr, full) {
  const a = foldText(abbr).split(' ').filter((w) => w && !JOURNAL_STOP.has(w));
  const f = foldText(full).split(' ').filter((w) => w && !JOURNAL_STOP.has(w));
  if (!a.length || !f.length) return false;
  if (a.join(' ') === f.join(' ')) return true;
  let j = 0;
  for (const word of a) {
    while (j < f.length && !f[j].startsWith(word)) j += 1;
    if (j === f.length) return false;
    j += 1;
  }
  return true;
}

function firstPageOf(pages) {
  return String(pages ?? '').split(/[-–—]/)[0].trim();
}

/** Candidat Crossref → forme simple { doi, title, journal, journals, year, volume, firstPage, pages, family, authors }. */
export function candidateFromCrossref(w) {
  const journals = [...(w['short-container-title'] ?? []), ...(w['container-title'] ?? [])].filter(Boolean);
  return {
    doi: w.DOI ?? null,
    title: (w.title ?? [])[0] ?? null,
    journal: (w['container-title'] ?? [])[0] ?? journals[0] ?? null,
    journals,
    year: String(w.issued?.['date-parts']?.[0]?.[0] ?? w.published?.['date-parts']?.[0]?.[0] ?? ''),
    volume: w.volume ?? null,
    firstPage: firstPageOf(w.page),
    pages: w.page ?? null,
    family: w.author?.[0]?.family ?? null,
    // Tous les auteurs (recherche par titre : « auteur + titre »).
    authors: (Array.isArray(w.author) ? w.author : []).filter((a) => a?.family).map((a) => ({ family: a.family, given: a.given ?? null })),
  };
}

/**
 * Compare un candidat aux champs extraits : année, première page, volume, premier auteur, revue.
 * Retourne { score, checks, confidence } avec confidence = « sûr », « à vérifier » ou « introuvable ».
 */
export function scoreCandidate(citation, candidate) {
  const checks = {};
  if (citation.year && candidate.year) {
    const diff = Math.abs(Number(citation.year) - Number(candidate.year));
    checks.year = diff === 0 ? 1 : diff === 1 ? 0.5 : 0; // publication en ligne l'année précédente
  }
  if (citation.firstPage && candidate.firstPage) checks.firstPage = foldText(citation.firstPage) === foldText(candidate.firstPage) ? 1 : 0;
  if (citation.volume && candidate.volume) checks.volume = String(citation.volume).trim() === String(candidate.volume).trim() ? 1 : 0;
  if (citation.firstAuthor?.family && candidate.family) checks.author = foldText(citation.firstAuthor.family) === foldText(candidate.family) ? 1 : 0;
  if (citation.journal && candidate.journals?.length) checks.journal = candidate.journals.some((j) => journalMatches(citation.journal, j)) ? 1 : 0;
  const score = Object.values(checks).reduce((a, b) => a + b, 0);
  const confidence = score >= 4 ? 'sûr' : score >= 2.5 ? 'à vérifier' : 'introuvable';
  return { score, checks, confidence };
}

export const CONFIDENCE_ORDER = { sûr: 0, 'à vérifier': 1, introuvable: 2 };

function refItem(text, citation, n) {
  const key = `ref:${foldText(citation.text).slice(0, 160)}`;
  return { kind: 'ref', key, n: n ?? null, citation, label: shorten(citation.title || citation.text, 110) };
}

/** Forme d'une citation, sans compter sur un identifiant : un auteur, une année, et un titre ou une revue. */
export function hasCitationShape(text) {
  const c = extractCitation(text);
  return !!(c.firstAuthor && c.year && (c.title || c.journal));
}

/**
 * Découpe une bibliographie en références, ou rend null si le texte n'en est pas une :
 *   - numérotée « 1. », « [1] », « 1) » ;
 *   - numérotée « 1 Auteur » (au moins deux numéros qui se suivent) ;
 *   - non numérotée : une référence par ligne, par paragraphe ou par bloc d'auteurs (au moins deux citations).
 * Rend { refs: [{ n, text }], stray: [texte hors des références], numbered }.
 */
export function splitReferences(text) {
  const lines = linesOf(text);
  const marked = splitMarked(lines);
  if (marked.refs.length >= 2 || (marked.refs.length === 1 && looksLikeCitation(extractCitation(marked.refs[0].text)))) return { ...marked, numbered: true };
  const bare = splitBareNumbers(lines);
  if (bare && bare.refs.filter((r) => hasCitationShape(r.text)).length >= 2) return { ...bare, numbered: true };
  const units = splitUnnumbered(lines, hasCitationShape);
  return units ? { refs: units.map((unit) => ({ n: null, text: unit })), stray: [], numbered: false } : null;
}

/**
 * Analyse un texte collé : comme parseInput, mais découpe aussi les bibliographies (numérotées ou non).
 * Les références sans DOI, PMID ni URL deviennent des éléments « ref ».
 * Rien n'est perdu en silence : dans une bibliographie, les passages qui ne sont ni un identifiant ni une citation
 * sont rendus dans « unrecognized » (texte d'une ligne chacun), pour être affichés.
 * Quand rien n'est reconnu et que le texte ressemble à un titre (un seul paragraphe d'au moins quatre mots, sans
 * adresse), il devient un élément « ref » à chercher par son titre (citation.byTitle), après validation lui aussi.
 */
export function analyzeInput(text, options = {}) {
  const split = splitReferences(text);
  if (split) {
    const items = [];
    const unrecognized = [];
    const seen = new Set();
    const push = (item) => {
      if (!item || seen.has(item.key)) return;
      seen.add(item.key);
      items.push(item);
    };
    for (const ref of split.refs) {
      const found = parseInput(ref.text, { ...options, oneReference: true }).items;
      if (found.length) {
        found.forEach(push);
        continue;
      }
      const citation = extractCitation(ref.text);
      // Liste numérotée : une année et un titre suffisent. Liste non numérotée : il faut aussi un auteur.
      if (split.numbered ? looksLikeCitation(citation) : hasCitationShape(ref.text)) push(refItem(ref.text, citation, ref.n));
      else unrecognized.push(joinReferenceLines(ref.text));
    }
    for (const stray of split.stray) {
      const found = parseInput(stray, options).items;
      if (found.length) found.forEach(push);
      else unrecognized.push(joinReferenceLines(stray));
    }
    return { items, unrecognized: items.length ? unrecognized : [] };
  }
  const base = parseInput(text, options);
  if (base.items.length) return { ...base, unrecognized: [] };
  const citation = extractCitation(text);
  if (looksLikeCitation(citation) && citation.firstAuthor) return { items: [refItem(text, citation, null)], unrecognized: [] };
  const title = titleItem(text);
  return { ...base, items: title ? [title] : [], unrecognized: [] };
}

/** Recherche PubMed d'une référence (bouton « Chercher sur PubMed »). */
export function pubmedSearchUrl(citation) {
  const query = citation.title || citation.text;
  return `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(query)}`;
}
