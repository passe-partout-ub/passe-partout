/**
 * Résolution en ligne :
 * - PMID → DOI : NCBI E-utilities (esummary, par lots), puis elink prlinks s'il n'y a pas de DOI ;
 * - DOI → URL de l'éditeur : API de doi.org, puis Crossref, puis https://doi.org/<DOI> ;
 * - référence sans DOI : ECitMatch (PubMed), puis recherche bibliographique Crossref (3 candidats notés) ;
 * - notices pour l'export RIS : Crossref (DOI), sinon esummary (PMID).
 * Sont envoyés des identifiants d'articles, et le texte des références sans DOI collées par l'utilisateur
 * (aucun cookie, aucun référent).
 */
import { candidateFromCrossref, CONFIDENCE_ORDER, pubmedSearchUrl, scoreCandidate } from './bibliography.js';
import { doiUrl, encodeDoi, normalizeDoi } from './doi.js';
import { proxify } from './proxy.js';
import { recordFromCrossref, recordFromPubmed } from './ris.js';
import { isFreeUrl, pubmedUrl, toUrl } from './urls.js';

export const EUTILS = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
export const NCBI_TOOL = 'passe-partout';
const ESUMMARY_BATCH = 200;

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** File d'attente qui espace les appels d'au moins minIntervalMs (NCBI : 3 requêtes/s au maximum). */
export function createRateLimiter(minIntervalMs, { now = () => Date.now(), sleep = defaultSleep } = {}) {
  let chain = Promise.resolve();
  let last = -Infinity;
  return function schedule(task) {
    const run = chain.then(async () => {
      const wait = last + minIntervalMs - now();
      if (wait > 0) await sleep(wait);
      last = now();
      return task();
    });
    chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };
}

/** Limite le nombre d'appels simultanés. */
export function createConcurrencyLimit(max) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= max || !queue.length) return;
    active += 1;
    const { task, resolve, reject } = queue.shift();
    Promise.resolve()
      .then(task)
      .then(resolve, reject)
      .finally(() => {
        active -= 1;
        next();
      });
  };
  return (task) =>
    new Promise((resolve, reject) => {
      queue.push({ task, resolve, reject });
      next();
    });
}

function timeoutSignal(ms) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

function withTimeout(promise, ms, fallback) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function cleanTitle(value) {
  if (typeof value !== 'string') return null;
  const t = value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.$/, '');
  return t || null;
}

function needsProxy(url) {
  return !isFreeUrl(url);
}

/** Résumé PubMed (esummary) : identifiants, titre, revue, année, et de quoi faire une notice (auteurs, pages…). */
export function parsePubmedSummary(response, pmid) {
  const r = response?.data?.result?.[pmid];
  if (!r || r.error) return null;
  const ids = Array.isArray(r.articleids) ? r.articleids : [];
  let doi = normalizeDoi(ids.find((a) => a.idtype === 'doi')?.value ?? '');
  if (!doi) {
    const m = String(r.elocationid || '').match(/doi:\s*(10\.\S+)/i);
    if (m) doi = normalizeDoi(m[1]);
  }
  return {
    pmid,
    title: cleanTitle(r.title),
    doi,
    pmc: ids.find((a) => a.idtype === 'pmc')?.value ?? null,
    journal: r.source || null,
    year: String(r.pubdate || '').slice(0, 4) || null,
    fullJournal: r.fulljournalname || null,
    authors: (Array.isArray(r.authors) ? r.authors : []).map((a) => a?.name).filter(Boolean),
    volume: r.volume || null,
    issue: r.issue || null,
    pages: r.pages || null,
  };
}

export function createResolver(options = {}) {
  const {
    fetch: fetchFn = (...args) => globalThis.fetch(...args),
    tool = NCBI_TOOL,
    ncbiIntervalMs = 350,
    timeoutMs = 10000,
    titleTimeoutMs = 2500,
    concurrency = 6,
    crossrefIntervalMs = 600, // recherches bibliographiques : une à la fois, sans rafale
    ncbiRetryMs = 1500,
    now,
    sleep,
  } = options;

  const ncbiQueue = createRateLimiter(ncbiIntervalMs, { now, sleep });
  // NCBI accepte 3 requêtes par seconde et par adresse IP, que partagent parfois tous les postes d'un hôpital :
  // en cas de refus (HTTP 429), une seule nouvelle tentative, un peu plus tard.
  const ncbi = (task) =>
    ncbiQueue(task).catch(async (err) => {
      if (!/\bHTTP 429\b/.test(String(err?.message))) throw err;
      await (sleep ?? defaultSleep)(ncbiRetryMs);
      return ncbiQueue(task);
    });
  const limit = createConcurrencyLimit(concurrency);
  const summaries = new Map(); // pmid → Promise<résumé | null>
  const dois = new Map(); // doi → Promise<{url, via} | {notFound}>
  const titles = new Map(); // doi → Promise<titre | null>
  const resolutions = new Map(); // clé d'élément → Promise<résolution>
  const citMatches = new Map(); // clé d'une référence → Promise<PMID | null> (ECitMatch)
  const crossrefQueue = createRateLimiter(crossrefIntervalMs, { now, sleep });

  async function getJson(url, ms = timeoutMs) {
    const res = await fetchFn(url, { signal: timeoutSignal(ms), credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (res.status === 404) return { notFound: true };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { data: await res.json() };
  }

  async function getText(url, ms = timeoutMs) {
    const res = await fetchFn(url, { signal: timeoutSignal(ms), credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
  }

  // ---------- NCBI ----------

  function fetchSummaries(pmids) {
    for (let i = 0; i < pmids.length; i += ESUMMARY_BATCH) {
      const batch = pmids.slice(i, i + ESUMMARY_BATCH);
      const url = `${EUTILS}/esummary.fcgi?db=pubmed&retmode=json&tool=${tool}&id=${batch.join(',')}`;
      const request = ncbi(() => getJson(url));
      request.catch(() => batch.forEach((id) => summaries.delete(id)));
      for (const id of batch) {
        const one = request.then((response) => parsePubmedSummary(response, id));
        one.catch(() => {});
        summaries.set(id, one);
      }
    }
  }

  function summaryFor(pmid) {
    if (!summaries.has(pmid)) fetchSummaries([pmid]);
    return summaries.get(pmid);
  }

  async function prlink(pmid) {
    const url = `${EUTILS}/elink.fcgi?dbfrom=pubmed&cmd=prlinks&retmode=json&tool=${tool}&id=${pmid}`;
    const response = await ncbi(() => getJson(url));
    const objurls = response?.data?.linksets?.[0]?.idurllist?.[0]?.objurls ?? [];
    const found = objurls.map((o) => o?.url?.value).find((v) => typeof v === 'string' && toUrl(v));
    return found ?? null;
  }

  // ---------- DOI ----------

  async function resolveDoiUrl(doi) {
    try {
      const r = await limit(() => getJson(`https://doi.org/api/handles/${encodeDoi(doi)}?type=URL`));
      if (r.notFound || r.data?.responseCode === 100) return { notFound: true };
      const value = r.data?.values?.find((v) => v.type === 'URL')?.data?.value;
      if (typeof value === 'string' && toUrl(value)) return { url: value, via: 'doi.org' };
    } catch {
      // doi.org injoignable : on tente Crossref.
    }
    try {
      const r = await limit(() => getJson(`https://api.crossref.org/works/${encodeDoi(doi)}`));
      const message = r.data?.message;
      const value = message?.resource?.primary?.URL;
      if (typeof value === 'string' && toUrl(value)) {
        const title = cleanTitle(message?.title?.[0]);
        if (title && !titles.has(doi.toLowerCase())) titles.set(doi.toLowerCase(), Promise.resolve(title));
        return { url: value, via: 'crossref' };
      }
    } catch {
      // Crossref injoignable : dernier recours ci-dessous.
    }
    return { url: doiUrl(doi), via: 'fallback' };
  }

  function lookupDoi(doi) {
    const key = doi.toLowerCase();
    if (!dois.has(key)) {
      const p = resolveDoiUrl(doi);
      p.catch(() => dois.delete(key));
      dois.set(key, p);
    }
    return dois.get(key);
  }

  function titleFor(doi) {
    const key = doi.toLowerCase();
    if (!titles.has(key)) {
      const p = limit(() => getJson(`https://api.crossref.org/works/${encodeDoi(doi)}`, titleTimeoutMs * 2))
        .then((r) => cleanTitle(r.data?.message?.title?.[0]))
        .catch(() => null);
      titles.set(key, p);
    }
    return titles.get(key);
  }

  async function resolveDoi(doi, altDoi = null, knownTitle = null) {
    let used = doi;
    let titlePromise = knownTitle ? Promise.resolve(knownTitle) : titleFor(doi);
    let r = await lookupDoi(doi);
    if (r.notFound && altDoi) {
      const second = await lookupDoi(altDoi);
      if (!second.notFound) {
        r = second;
        used = altDoi;
        titlePromise = knownTitle ? Promise.resolve(knownTitle) : titleFor(altDoi);
      }
    }
    if (r.notFound) {
      return { status: 'notfound', url: doiUrl(doi), proxy: false, doi, title: knownTitle, message: 'Ce DOI est inconnu de doi.org.' };
    }
    const title = await withTimeout(titlePromise, titleTimeoutMs, null);
    return {
      status: r.via === 'fallback' ? 'fallback' : 'ok',
      url: r.url,
      proxy: needsProxy(r.url),
      doi: used,
      title,
      via: r.via,
      message: r.via === 'fallback' ? "Adresse de l'éditeur introuvable : passage par doi.org." : null,
    };
  }

  /** DOI d'une citation qui donne aussi un PMID (ou un PMCID) : ils sont conservés, et le PMID sert de secours. */
  async function resolveCitedDoi(item) {
    const r = await resolveDoi(item.doi, item.altDoi);
    if (!item.pmid && !item.pmc) return r;
    const known = { pmid: item.pmid ?? null, pmc: item.pmc ?? null };
    if (!item.pmid) return { ...r, ...known };
    // DOI inconnu (souvent coupé dans un PDF) : le PMID de la même référence retrouve l'article.
    if (r.status === 'notfound') {
      const viaPmid = await resolvePmid(item.pmid);
      return viaPmid.status === 'notfound' ? { ...r, ...known } : { ...viaPmid, pmc: viaPmid.pmc ?? known.pmc };
    }
    // Identifiants venus de lignes voisines : le PMID et le PMCID ne sont gardés que si PubMed confirme
    // qu'ils désignent le même article que le DOI.
    if (item.checkPmid) {
      const summary = await withTimeout(Promise.resolve(summaryFor(item.pmid)).catch(() => null), titleTimeoutMs, null);
      const same = !!summary?.doi && summary.doi.toLowerCase() === String(r.doi).toLowerCase();
      if (same) return { ...r, pmid: item.pmid, pmc: summary.pmc ?? known.pmc };
      const message = summary?.doi ? `Le PMID ${item.pmid}, collé sur la ligne voisine, désigne un autre article : collez-le seul pour l’ouvrir.` : r.message;
      return { ...r, pmid: null, pmc: null, message };
    }
    return { ...r, ...known };
  }

  async function resolvePmid(pmid) {
    let summary;
    try {
      summary = await summaryFor(pmid);
    } catch {
      return { status: 'error', url: pubmedUrl(pmid), proxy: false, pmid, message: "PubMed n'a pas répondu : ouverture de la page PubMed." };
    }
    if (!summary) {
      return { status: 'notfound', url: pubmedUrl(pmid), proxy: false, pmid, message: 'Ce PMID est inconnu de PubMed.' };
    }
    if (summary.doi) {
      const r = await resolveDoi(summary.doi, null, summary.title);
      if (r.status !== 'notfound') return { ...r, pmid, pmc: summary.pmc ?? null, journal: summary.journal, year: summary.year };
    }
    let link = null;
    try {
      link = await prlink(pmid);
    } catch {
      link = null;
    }
    if (link) {
      return { status: 'ok', url: link, proxy: needsProxy(link), pmid, pmc: summary.pmc ?? null, doi: summary.doi, title: summary.title, journal: summary.journal, year: summary.year, via: 'pubmed', message: null };
    }
    return {
      status: 'pubmed',
      url: pubmedUrl(pmid),
      proxy: false,
      pmid,
      pmc: summary.pmc ?? null,
      doi: summary.doi,
      title: summary.title,
      message: "Pas de lien vers l'éditeur : ouverture de la page PubMed.",
    };
  }

  async function resolveUncached(item) {
    switch (item.kind) {
      case 'url':
        return { status: 'ok', url: item.url, proxy: true, doi: item.doi ?? null };
      case 'proxied':
        return { status: 'proxied', url: item.url, proxy: false, cleanUrl: item.cleanUrl ?? null, doi: item.doi ?? null };
      case 'foreign':
        // Lien proxifié par un autre site, article d'origine introuvable : seulement après « Ouvrir quand même ».
        return { status: 'foreign', url: item.url, proxy: false, host: item.host, message: 'Article d’origine introuvable : rien n’est ouvert automatiquement.' };
      case 'free':
        return { status: 'free', url: item.url, proxy: false, pmc: item.pmc ?? null };
      case 'doi':
        return resolveCitedDoi(item);
      case 'pmid':
        return resolvePmid(item.pmid);
      case 'ref':
        return resolveRef(item);
      default:
        throw new Error(`Type inconnu : ${item.kind}`);
    }
  }

  function fallbackFor(item) {
    if (item.kind === 'doi') return { url: doiUrl(item.doi), proxy: true, doi: item.doi };
    if (item.kind === 'pmid') return { url: pubmedUrl(item.pmid), proxy: false, pmid: item.pmid };
    if (item.kind === 'ref') return { url: pubmedSearchUrl(item.citation), proxy: false, kind: 'ref', confidence: 'introuvable', candidates: [], index: 0 };
    return { url: item.url, proxy: item.kind === 'url' };
  }

  /** Résout un élément (résultat mis en cache). */
  function resolveItem(item) {
    if (!resolutions.has(item.key)) {
      const p = resolveUncached(item).catch((err) => ({
        status: 'error',
        ...fallbackFor(item),
        message: `Erreur : ${err?.message || err}`,
      }));
      p.then((res) => {
        if (res.status === 'error') resolutions.delete(item.key);
      });
      resolutions.set(item.key, p);
    }
    return resolutions.get(item.key);
  }

  /** Résout plusieurs éléments ; les PMID sont regroupés en une seule requête esummary. */
  function resolveItems(items) {
    // PMID à demander à PubMed en une seule requête : les PMID seuls, et ceux à vérifier (identifiants de lignes voisines).
    const wanted = (i) => i.kind === 'pmid' || (i.kind === 'doi' && i.checkPmid);
    const pending = [...new Set(items.filter((i) => wanted(i) && !resolutions.has(i.key) && !summaries.has(i.pmid)).map((i) => i.pmid))];
    if (pending.length) fetchSummaries(pending);
    const refs = items.filter((i) => i.kind === 'ref' && !resolutions.has(i.key) && !citMatches.has(i.key));
    if (refs.length) fetchCitMatches(refs);
    return items.map(resolveItem);
  }

  // ---------- Références sans identifiant : PubMed (ECitMatch), puis Crossref ----------

  /** Champs exigés par ECitMatch : revue, année, volume, première page (l'auteur aide). */
  function citMatchFields(c) {
    if (!c?.journal || !c.year || !c.volume || !c.firstPage) return null;
    const author = c.firstAuthor ? c.firstAuthor.family + ' ' + c.firstAuthor.initials : '';
    return [c.journal, c.year, c.volume, c.firstPage, author].map((v) => encodeURIComponent(String(v).replace(/\|/g, ' ')).replace(/%20/g, '+'));
  }

  /** Une seule requête ECitMatch pour plusieurs références (revue|année|volume|page|auteur|clé|, séparées par %0D). */
  function fetchCitMatches(items) {
    const usable = items.filter((i) => citMatchFields(i.citation));
    for (const item of items.filter((i) => !citMatchFields(i.citation))) citMatches.set(item.key, Promise.resolve(null));
    for (let start = 0; start < usable.length; start += 40) {
      const batch = usable.slice(start, start + 40);
      const bdata = batch.map((item, i) => citMatchFields(item.citation).join('|') + '|r' + i + '|').join('%0D');
      const url = EUTILS + '/ecitmatch.cgi?db=pubmed&retmode=xml&tool=' + tool + '&bdata=' + bdata;
      const request = ncbi(() => getText(url)).then((text) => {
        const found = new Map();
        for (const line of text.split(/\r?\n/)) {
          const parts = line.split('|');
          const key = parts[5]?.trim();
          const pmid = parts[6]?.trim();
          if (key && /^\d+$/.test(pmid ?? '')) found.set(key, pmid);
        }
        return found;
      });
      request.catch(() => batch.forEach((item) => citMatches.delete(item.key)));
      batch.forEach((item, i) => {
        const one = request.then((found) => found.get('r' + i) ?? null);
        one.catch(() => {});
        citMatches.set(item.key, one);
      });
    }
  }

  function citMatchFor(item) {
    if (!citMatches.has(item.key)) fetchCitMatches([item]);
    return citMatches.get(item.key);
  }

  /** Trois candidats Crossref (query.bibliographic), vérifiés champ par champ puis classés. */
  async function crossrefCandidates(citation) {
    const select = 'DOI,title,container-title,short-container-title,issued,published,volume,page,author,type';
    const url = 'https://api.crossref.org/works?query.bibliographic=' + encodeURIComponent(citation.text) + '&rows=3&select=' + select;
    const r = await crossrefQueue(() => getJson(url));
    const items = r.data?.message?.items ?? [];
    return items
      .map(candidateFromCrossref)
      .filter((c) => c.doi)
      .map((c) => ({ ...c, ...scoreCandidate(citation, c) }))
      .sort((a, b) => CONFIDENCE_ORDER[a.confidence] - CONFIDENCE_ORDER[b.confidence] || b.score - a.score);
  }

  async function resolveCandidate(item, candidates, index, via, rejected = index > 0) {
    const candidate = candidates[index];
    if (!candidate || candidate.confidence === 'introuvable') {
      return {
        status: 'notfound',
        kind: 'ref',
        confidence: 'introuvable',
        candidates,
        index,
        url: pubmedSearchUrl(item.citation),
        proxy: false,
        message: rejected ? 'Plus d’autre candidat : cherchez sur PubMed.' : 'Aucun article correspondant trouvé.',
      };
    }
    const r = await resolveDoi(candidate.doi, null, candidate.title);
    return { ...r, kind: 'ref', confidence: candidate.confidence, candidates, index, journal: candidate.journal, year: candidate.year, via };
  }

  async function resolveRef(item) {
    let pmid = null;
    try {
      pmid = await citMatchFor(item);
    } catch {
      pmid = null; // PubMed injoignable : on passe à Crossref
    }
    if (pmid) {
      const r = await resolvePmid(pmid);
      if (r.status !== 'notfound') {
        const candidate = { doi: r.doi, title: r.title, journal: r.journal, year: r.year, pmid, confidence: 'sûr', score: 5 };
        return { ...r, kind: 'ref', confidence: 'sûr', candidates: [candidate], index: 0, via: 'pubmed' };
      }
    }
    let candidates;
    try {
      candidates = await crossrefCandidates(item.citation);
    } catch {
      return { ...fallbackFor(item), status: 'error', message: 'Crossref n’a pas répondu : réessayez, ou cherchez sur PubMed.' };
    }
    return resolveCandidate(item, candidates, 0, 'crossref');
  }

  /** « Ce n'est pas ça » : candidat suivant (après un résultat PubMed, on demande des candidats à Crossref). */
  function nextCandidate(item, current) {
    const promise = (async () => {
      if (current?.via === 'pubmed') {
        const others = (await crossrefCandidates(item.citation)).filter((c) => c.doi?.toLowerCase() !== current.doi?.toLowerCase());
        return resolveCandidate(item, others, 0, 'crossref', true);
      }
      return resolveCandidate(item, current?.candidates ?? [], (current?.index ?? 0) + 1, 'crossref');
    })().catch(() => ({ ...fallbackFor(item), status: 'error', message: 'Crossref n’a pas répondu.' }));
    resolutions.set(item.key, promise);
    return promise;
  }

  // ---------- Métadonnées pour l'export (RIS) ----------

  /** Notice d'un article de l'historique : Crossref si un DOI est connu, sinon (ou à défaut) PubMed. */
  async function metadataFor(entry) {
    if (entry?.doi) {
      try {
        const r = await limit(() => getJson(`https://api.crossref.org/works/${encodeDoi(entry.doi)}`));
        if (r.data?.message) return recordFromCrossref(r.data.message);
      } catch {
        // Crossref injoignable : on tente PubMed.
      }
    }
    if (entry?.pmid) {
      try {
        const summary = await summaryFor(entry.pmid);
        if (summary) return recordFromPubmed(summary);
      } catch {
        // PubMed injoignable : notice minimale.
      }
    }
    return null;
  }

  /** Plusieurs articles : les PMID sans DOI sont demandés à PubMed en une seule requête. */
  function metadataForAll(entries) {
    const pmids = [...new Set(entries.filter((e) => !e.doi && e.pmid && !summaries.has(e.pmid)).map((e) => e.pmid))];
    if (pmids.length) fetchSummaries(pmids);
    return Promise.all(entries.map((e) => metadataFor(e).catch(() => null)));
  }

  return { resolveItem, resolveItems, summaryFor, lookupDoi, prlink, titleFor, nextCandidate, crossrefCandidates, metadataFor, metadataForAll };
}

/** Adresse à ouvrir : avec le proxy actif si nécessaire. */
export function targetUrl(resolution, proxy, proxies = proxy ? [proxy] : []) {
  if (!resolution.proxy || !proxy) return resolution.url;
  return proxify(resolution.url, proxy, proxies);
}

/**
 * Adresse à ouvrir pour un élément résolu, avec le proxy choisi (fenêtre et clic droit : même règle).
 * Un lien déjà proxifié par l'un des établissements de l'utilisateur s'ouvre tel quel ;
 * avec un autre de ses établissements, c'est son lien d'origine qui est rouvert.
 */
export function openUrl(item, resolution, proxy, primary, proxies = []) {
  if (item.kind === 'proxied') {
    const other = proxy && primary && proxy.id !== primary.id;
    return other && item.cleanUrl ? proxify(item.cleanUrl, proxy, proxies) : resolution.url;
  }
  return targetUrl(resolution, proxy, proxies);
}

/** Élément qui ne s'ouvre qu'après un clic sur « Ouvrir quand même » : identifiant inconnu, ou lien d'un autre site sans article retrouvé. */
export function needsExplicitOpen(resolution) {
  return !!resolution && (resolution.status === 'notfound' || resolution.status === 'foreign');
}

/** Un élément introuvable, ou le lien d'un autre site, n'est pas ouvert par « Tout ouvrir ». */
export function isOpenable(resolution) {
  // Références sans DOI : seules les « sûres » s'ouvrent avec « Tout ouvrir ».
  return !!resolution && !needsExplicitOpen(resolution) && (resolution.confidence == null || resolution.confidence === 'sûr');
}

/** Repère les doublons (même DOI, même PMID, même PMCID ou même adresse) une fois les éléments résolus. */
export function findDuplicates(entries) {
  const seen = new Set();
  const duplicates = new Set();
  for (const { key, res } of entries) {
    if (!res) continue;
    const ids = [res.doi && `doi:${res.doi.toLowerCase()}`, res.pmid && `pmid:${res.pmid}`, res.pmc && `pmc:${String(res.pmc).toUpperCase()}`, res.url && `url:${res.url}`].filter(Boolean);
    if (ids.some((id) => seen.has(id))) duplicates.add(key);
    else ids.forEach((id) => seen.add(id));
  }
  return duplicates;
}
