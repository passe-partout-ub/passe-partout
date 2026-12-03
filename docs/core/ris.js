/**
 * Export de l'historique vers un gestionnaire de références (Zotero, EndNote, Mendeley…) :
 *   - les identifiants, un par ligne (DOI, sinon PMID), pour « Ajouter un document par son identifiant » ;
 *   - un fichier RIS, avec les métadonnées de Crossref ou de PubMed.
 * Le lien exporté est toujours le lien propre, sans proxy.
 */
import { doiUrl } from './doi.js';
import { cleanLink } from './history.js';

/** Identifiants pour Zotero : DOI, sinon PMID, un par ligne, sans doublon. */
export function zoteroIdentifiers(entries) {
  const ids = [];
  const seen = new Set();
  let skipped = 0;
  for (const entry of entries) {
    const id = entry.doi || entry.pmid;
    if (!id) {
      skipped += 1;
      continue;
    }
    const key = String(id).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    ids.push(id);
  }
  return { text: ids.join('\n'), count: ids.length, skipped };
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Texte propre : sans balises (<i>, <scp>…), entités décodées, espaces et retours à la ligne réduits. */
export function cleanText(value) {
  if (value == null) return '';
  return String(value)
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
        return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** « 2341-3 » → { start: '2341', end: '2343' } ; « S12-5 » → S12, S15 ; « e123 » → e123. */
export function expandPages(pages) {
  const [first, last] = cleanText(pages).split(/\s*[-–—]\s*/);
  const start = first || null;
  let end = last || null;
  const a = start?.match(/^([A-Za-z]*)(\d+)$/);
  const b = end?.match(/^([A-Za-z]*)(\d+)$/);
  if (a && b && (!b[1] || b[1] === a[1]) && b[2].length < a[2].length) {
    end = a[1] + a[2].slice(0, a[2].length - b[2].length) + b[2];
  }
  return { start, end };
}

const CROSSREF_TYPES = {
  'journal-article': 'JOUR',
  'book-chapter': 'CHAP',
  book: 'BOOK',
  monograph: 'BOOK',
  'edited-book': 'BOOK',
  'proceedings-article': 'CPAPER',
  dissertation: 'THES',
  report: 'RPRT',
  dataset: 'DATA',
  'posted-content': 'UNPB',
};

function yearOf(date) {
  const y = date?.['date-parts']?.[0]?.[0];
  return y ? String(y) : null;
}

/** Notice Crossref (api.crossref.org/works/{DOI}) → notice RIS. L'année est celle du numéro imprimé si elle existe. */
export function recordFromCrossref(work) {
  const journal = cleanText(work['container-title']?.[0]) || null;
  const abbr = cleanText(work['short-container-title']?.[0]) || null;
  return {
    type: CROSSREF_TYPES[work.type] ?? 'JOUR',
    authors: (work.author ?? [])
      .map((a) => (a.family ? (a.given ? `${a.family}, ${a.given}` : a.family) : a.name))
      .map(cleanText)
      .filter(Boolean),
    title: cleanText(work.title?.[0]) || null,
    journal,
    journalAbbr: abbr && abbr !== journal ? abbr : null,
    year: yearOf(work['published-print']) ?? yearOf(work.issued) ?? yearOf(work['published-online']),
    volume: cleanText(work.volume) || null,
    issue: cleanText(work.issue) || null,
    pages: expandPages(work.page),
    doi: work.DOI ?? null,
  };
}

/** Auteur PubMed « Nelson JB » → « Nelson, J. B. » ; un nom de groupe reste tel quel. */
export function pubmedAuthor(name) {
  const text = cleanText(name);
  const m = text.match(/^(.+?)\s+([A-Z]{1,4})$/u);
  return m ? `${m[1]}, ${m[2].split('').join('. ')}.` : text;
}

/** Résumé PubMed (esummary, tel que lu par le résolveur) → notice RIS. */
export function recordFromPubmed(summary) {
  return {
    type: 'JOUR',
    authors: (summary.authors ?? []).map(pubmedAuthor).filter(Boolean),
    title: cleanText(summary.title) || null,
    journal: cleanText(summary.fullJournal || summary.journal) || null,
    journalAbbr: summary.fullJournal && summary.journal !== summary.fullJournal ? cleanText(summary.journal) : null,
    year: summary.year || null,
    volume: cleanText(summary.volume) || null,
    issue: cleanText(summary.issue) || null,
    pages: expandPages(summary.pages),
    doi: summary.doi || null,
    pmid: summary.pmid || null,
  };
}

/**
 * Notice d'une entrée de l'historique : les métadonnées trouvées, sinon le minimum connu.
 * Sans DOI ni PMID : une page web (ELEC) avec son lien.
 */
export function recordForEntry(entry, meta = null) {
  const doi = entry.doi || meta?.doi || null;
  const url = (doi ? doiUrl(doi) : cleanLink(entry)) || null;
  if (meta) return { ...meta, doi, pmid: meta.pmid || entry.pmid || null, url };
  const title = cleanText(entry.title || entry.label) || null;
  if (entry.doi || entry.pmid) return { type: 'JOUR', authors: [], title, doi: entry.doi || null, pmid: entry.pmid || null, url };
  return { type: 'ELEC', authors: [], title: title || url, url };
}

/** Une ligne RIS : « TAG  - valeur ». Rien si la valeur est vide. */
function risLine(tag, value) {
  const text = cleanText(value);
  return text ? [`${tag}  - ${text}`] : [];
}

/** Fichier RIS (retours à la ligne Windows, comme le veut le format). */
export function toRis(records) {
  const blocks = records.map((r) =>
    [
      ...risLine('TY', r.type || 'JOUR'),
      ...(r.authors ?? []).flatMap((a) => risLine('AU', a)),
      ...risLine('TI', r.title),
      ...risLine('T2', r.journal),
      ...risLine('J2', r.journalAbbr),
      ...risLine('PY', r.year),
      ...risLine('VL', r.volume),
      ...risLine('IS', r.issue),
      ...risLine('SP', r.pages?.start),
      ...risLine('EP', r.pages?.end),
      ...risLine('DO', r.doi),
      ...risLine('UR', r.url),
      'ER  - ',
    ].join('\r\n'),
  );
  return blocks.length ? `${blocks.join('\r\n\r\n')}\r\n` : '';
}

/** Nom du fichier : passe-partout-2026-12-03.ris */
export function risFilename(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `passe-partout-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.ris`;
}
