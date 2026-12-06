/**
 * Bibliographies collées (article, PDF) : découpage en références, extraction des champs
 * (style Vancouver et variantes) et score de confiance d'un candidat trouvé par Crossref.
 *
 * Une référence qui contient déjà un DOI, un PMID ou une URL suit le circuit habituel (parseInput).
 * Les autres deviennent des éléments « ref » : recherche PubMed (ECitMatch) puis Crossref (resolve.js).
 */
import { foldText } from './establishments.js';
import { parseInput } from './parse.js';
import { shorten } from './text.js';

const NUMBERED = /^\s*(?:\[(\d{1,3})\]|(\d{1,3})[.)])\s+/;

/** Découpe un texte en références numérotées (« 1. », « [1] », « 1) »). Les lignes suivantes sont rattachées. */
export function splitBibliography(text) {
  const refs = [];
  let current = null;
  for (const line of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const m = line.match(NUMBERED);
    if (m) {
      current = { n: Number(m[1] ?? m[2]), text: line.slice(m[0].length) };
      refs.push(current);
    } else if (!line.trim()) {
      current = null; // une ligne vide termine la référence en cours
    } else if (current) {
      current.text += `\n${line}`;
    }
  }
  return refs.filter((r) => r.text.trim());
}

/** Recolle les lignes d'une référence : « uro-\nlogy » → « urology », « 2341-\n3 » → « 2341-3 ». */
export function joinReferenceLines(text) {
  return String(text ?? '')
    .replace(/-\s*\n\s*(?=[a-zà-ÿ])/g, '')
    .replace(/-\s*\n\s*(?=\d)/g, '-')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const AUTHOR = /^(.+?)\s+([A-Z]{1,4})$/u;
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

/**
 * Champs d'une référence : premier auteur, titre, revue, année, volume, numéro, première page.
 * « Nelson JB, Blum MD, Cook WA. Retroperitoneal pulmonary sequestration… J Urol. 1994;152(6 Pt 2):2341-3. »
 */
export function extractCitation(raw) {
  const text = joinReferenceLines(raw).replace(NUMBERED, '').trim();
  const out = { text, firstAuthor: null, title: null, journal: null, year: null, volume: null, issue: null, firstPage: null };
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

/** Candidat Crossref → forme simple { doi, title, journal, journals, year, volume, firstPage, family }. */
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
    family: w.author?.[0]?.family ?? null,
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

/**
 * Analyse un texte collé : comme parseInput, mais découpe aussi les bibliographies numérotées.
 * Les références sans DOI, PMID ni URL deviennent des éléments « ref ».
 */
export function analyzeInput(text, options = {}) {
  const refs = splitBibliography(text);
  const numbered = refs.length >= 2 || (refs.length === 1 && looksLikeCitation(extractCitation(refs[0].text)));
  if (numbered) {
    const items = [];
    const seen = new Set();
    const push = (item) => {
      if (!item || seen.has(item.key)) return;
      seen.add(item.key);
      items.push(item);
    };
    for (const ref of refs) {
      const found = parseInput(ref.text, { ...options, oneReference: true }).items;
      if (found.length) {
        found.forEach(push);
        continue;
      }
      const citation = extractCitation(ref.text);
      if (looksLikeCitation(citation)) push(refItem(ref.text, citation, ref.n));
    }
    return { items };
  }
  const base = parseInput(text, options);
  if (base.items.length) return base;
  const citation = extractCitation(text);
  return looksLikeCitation(citation) && citation.firstAuthor ? { items: [refItem(text, citation, null)] } : base;
}

/** Recherche PubMed d'une référence (bouton « Chercher sur PubMed »). */
export function pubmedSearchUrl(citation) {
  const query = citation.title || citation.text;
  return `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(query)}`;
}
