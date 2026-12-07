/**
 * Extension : ce que la page d'un article dit d'elle-même.
 *
 * Les éditeurs posent dans leurs pages des balises <meta name="citation_…"> destinées à Google Scholar. À l'ouverture
 * de sa fenêtre, l'extension en lit cinq dans l'onglet actif (PAGE_TAGS), et rien d'autre. pageArticle() en tire
 * { doi, title, pdf, journal, year } : c'est la seule fonction qui interprète ce que la page a écrit.
 * Rien de ce qui est lu n'est envoyé où que ce soit.
 */
import { normalizeDoi } from './doi.js';
import { cleanProxiedUrl, isProxiedUrl } from './proxy.js';
import { siteOf } from './sites.js';
import { toUrl } from './urls.js';

/** Les seules balises lues dans la page. */
export const PAGE_TAGS = Object.freeze(['citation_doi', 'citation_title', 'citation_pdf_url', 'citation_journal_title', 'citation_publication_date']);

function clean(value, max) {
  const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  return text ? text.slice(0, max) : null;
}

/** La même adresse sans le proxy ; null si elle passe par un proxy dont on ne retrouve pas l'adresse d'origine. */
function withoutProxy(u, known) {
  if (!isProxiedUrl(u, known)) return u;
  const original = cleanProxiedUrl(u, known);
  return original && !isProxiedUrl(original, known) ? original : null;
}

const siteKey = (u) => siteOf(u) ?? u.hostname.toLowerCase();

/**
 * Adresse du PDF annoncée par la page (citation_pdf_url), sans le proxy, ou null. Garde-fou : une adresse http ou
 * https, sur le même site que l'article une fois le proxy retiré. Une page ne peut donc pas faire ouvrir, sous le
 * nom de « PDF », une adresse d'un autre site.
 */
function pdfAddress(value, pageUrl, known) {
  const page = toUrl(pageUrl);
  if (!page || typeof value !== 'string' || !value.trim()) return null;
  let pdf;
  try {
    pdf = new URL(value.trim(), page.href); // une adresse relative est lue par rapport à la page
  } catch {
    return null;
  }
  if (!/^https?:$/.test(pdf.protocol)) return null;
  const article = withoutProxy(page, known);
  const target = withoutProxy(pdf, known);
  if (!article || !target) return null;
  return siteKey(target) === siteKey(article) ? target.href : null;
}

/**
 * Balises lues dans la page → { doi, title, pdf, journal, year } (null pour ce que la page ne dit pas).
 * tags : { citation_doi: '…', citation_title: '…', … } ; pageUrl : adresse de l'onglet ; known : tous les proxys connus.
 */
export function pageArticle(tags, pageUrl, known = []) {
  const get = (name) => (tags && typeof tags[name] === 'string' ? tags[name] : '');
  const year = get('citation_publication_date').match(/\b(?:19|20)\d{2}\b/);
  return {
    doi: normalizeDoi(get('citation_doi')),
    title: clean(get('citation_title'), 500),
    pdf: pdfAddress(get('citation_pdf_url'), pageUrl, known),
    journal: clean(get('citation_journal_title'), 200),
    year: year ? year[0] : null,
  };
}
