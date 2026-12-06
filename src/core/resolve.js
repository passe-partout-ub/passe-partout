/**
 * Résolution en ligne :
 * - PMID → DOI : NCBI E-utilities (esummary, par lots), puis elink prlinks s'il n'y a pas de DOI ;
 * - DOI → URL de l'éditeur : API de doi.org, puis Crossref, puis https://doi.org/<DOI> ;
 * - référence sans DOI : ECitMatch (PubMed), puis recherche bibliographique Crossref (3 candidats notés) ;
 * - titre seul : recherche PubMed (esearch, dans les titres), puis Crossref, chaque candidat noté sur son titre ;
 * - notices pour l'export RIS : Crossref (DOI), sinon esummary (PMID) ;
 * - accès libre : PMCID du résumé PubMed (hors embargo), et Unpaywall si l'adresse de contact est renseignée.
 * Sont envoyés des identifiants d'articles, et le texte des références sans DOI et des titres que l'utilisateur
 * a demandé de chercher (aucun cookie, aucun référent). Les appels à Crossref portent l'adresse de contact de l'outil quand elle
 * est renseignée (CONTACT_EMAIL) : jamais une donnée de l'utilisateur.
 */
import { freePmc, parseUnpaywall } from './access.js';
import { candidateFromCrossref, CONFIDENCE_ORDER, pubmedSearchUrl, scoreCandidate } from './bibliography.js';
import { doiUrl, encodeDoi, normalizeDoi } from './doi.js';
import { CONTACT_EMAIL } from './project.js';
import { proxify } from './proxy.js';
import { recordFromCrossref, recordFromPubmed } from './ris.js';
import { candidateFromPubmed, pubmedTitleTerm, rankTitleCandidates, scoreTitleCandidate } from './title.js';
import { isFreeUrl, pubmedUrl, toUrl } from './urls.js';

export const EUTILS = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
export const NCBI_TOOL = 'passe-partout';
const ESUMMARY_BATCH = 200;
// Recherche par titre : résultats demandés à PubMed (les plus pertinents), et candidats gardés une fois notés.
// Les premiers résultats sont parfois des commentaires (« Re: … ») de l'article cherché : il en faut plus de trois.
const TITLE_PUBMED_RESULTS = 10;
const TITLE_PUBMED_KEPT = 3;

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

/**
 * Limites annoncées par Crossref (en-têtes X-Rate-Limit-Limit et X-Concurrency-Limit) :
 * accès anonyme, ou avec une adresse de contact (paramètre « mailto »).
 */
export const CROSSREF_LIMITS = {
  anonymous: { concurrency: 1, intervalMs: 200, searchIntervalMs: 1000 }, // 5 appels/s, un seul à la fois, 1 recherche/s
  polite: { concurrency: 3, intervalMs: 100, searchIntervalMs: 334 }, // 10 appels/s, 3 à la fois, 3 recherches/s
};

/**
 * Limiteur propre à Crossref : nombre d'appels simultanés, espacement entre deux départs,
 * espacement plus large entre deux recherches, et pause commune après un refus (HTTP 429).
 * schedule(task, { search }) ; schedule.pause(ms) retarde tous les départs suivants.
 */
export function createCrossrefLimiter({ concurrency = 1, intervalMs = 200, searchIntervalMs = 1000, now = () => Date.now(), sleep = defaultSleep } = {}) {
  const slots = createConcurrencyLimit(concurrency);
  let gate = Promise.resolve();
  let lastStart = -Infinity;
  let lastSearch = -Infinity;
  let pausedUntil = -Infinity;
  // Chacun attend son tour pour partir : les départs sont espacés, même quand plusieurs appels sont en cours.
  const turn = (search) => {
    const mine = gate.then(async () => {
      const at = Math.max(lastStart + intervalMs, search ? lastSearch + searchIntervalMs : -Infinity, pausedUntil);
      const wait = at - now();
      if (wait > 0) await sleep(wait);
      lastStart = now();
      if (search) lastSearch = lastStart;
    });
    gate = mine.then(
      () => undefined,
      () => undefined,
    );
    return mine;
  };
  const schedule = (task, { search = false } = {}) =>
    slots(async () => {
      await turn(search);
      return task();
    });
  schedule.pause = (ms) => {
    pausedUntil = Math.max(pausedUntil, now() + ms);
  };
  return schedule;
}

/** En-tête Retry-After (nombre de secondes, ou date HTTP) en millisecondes ; null s'il est absent ou illisible. */
export function retryAfterMs(value, nowMs = Date.now()) {
  if (value == null) return null;
  const text = String(value).trim();
  if (/^\d+(?:\.\d+)?$/.test(text)) return Math.round(Number(text) * 1000);
  const date = Date.parse(text);
  return Number.isNaN(date) ? null : Math.max(0, date - nowMs);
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
  // « pmc-id: PMC…;manuscript-id: NIHMS…;embargo-date: 2027/02/20; » : manuscrit d'auteur, et embargo éventuel.
  const pmcInfo = String(ids.find((a) => a.idtype === 'pmcid')?.value ?? '');
  const embargo = pmcInfo.match(/embargo-date:\s*(\d{4})\/(\d{2})\/(\d{2})/i);
  return {
    pmid,
    title: cleanTitle(r.title),
    doi,
    pmc: ids.find((a) => a.idtype === 'pmc')?.value ?? null,
    pmcEmbargo: embargo ? `${embargo[1]}-${embargo[2]}-${embargo[3]}` : null,
    pmcManuscript: /manuscript-id:/i.test(pmcInfo),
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
    concurrency = 6, // appels simultanés à doi.org
    contactEmail = CONTACT_EMAIL, // adresse de contact de l'outil, transmise à Crossref (« mailto »)
    ncbiRetryMs = 1500,
    crossrefRetryMs = 2000, // attente avant la nouvelle tentative quand Crossref refuse sans dire combien attendre
    crossrefRetryMaxMs = 10000, // au-delà, on n'attend pas : l'appel échoue comme avant
    unpaywallTimeoutMs = 1500, // Unpaywall : délai court, on fait sans au-delà
    onUpdate = null, // (élément, résolution) : un titre ou une version libre est arrivé après coup
    now,
    sleep,
  } = options;
  const nowMs = () => (now ?? Date.now)();
  const crossrefDefaults = contactEmail ? CROSSREF_LIMITS.polite : CROSSREF_LIMITS.anonymous;
  const {
    crossrefConcurrency = crossrefDefaults.concurrency,
    crossrefIntervalMs = crossrefDefaults.intervalMs,
    crossrefSearchIntervalMs = crossrefDefaults.searchIntervalMs,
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
  const doiLimit = createConcurrencyLimit(concurrency);
  const summaries = new Map(); // pmid → Promise<résumé | null>
  const dois = new Map(); // doi → Promise<{url, via} | {notFound}>
  const works = new Map(); // doi → Promise<notice Crossref | null>
  const titles = new Map(); // doi → Promise<titre | null>
  const resolutions = new Map(); // clé d'élément → Promise<résolution>
  const citMatches = new Map(); // clé d'une référence → Promise<PMID | null> (ECitMatch)
  const oas = new Map(); // doi → Promise<version libre | null> (Unpaywall)
  const unpaywallLimit = createConcurrencyLimit(4);
  const crossrefLimiter = createCrossrefLimiter({ concurrency: crossrefConcurrency, intervalMs: crossrefIntervalMs, searchIntervalMs: crossrefSearchIntervalMs, now, sleep });

  async function getJson(url, ms = timeoutMs) {
    const res = await fetchFn(url, { signal: timeoutSignal(ms), credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (res.status === 404) return { notFound: true };
    if (!res.ok) {
      const error = new Error(`HTTP ${res.status}`);
      error.status = res.status;
      error.retryAfter = res.headers?.get?.('retry-after') ?? null;
      throw error;
    }
    return { data: await res.json() };
  }

  // ---------- Crossref ----------

  /** Adresse d'un appel à Crossref, avec l'adresse de contact de l'outil quand elle est renseignée. */
  function crossrefUrl(path, query = '') {
    const params = [query, contactEmail ? `mailto=${encodeURIComponent(contactEmail)}` : ''].filter(Boolean).join('&');
    return `https://api.crossref.org/${path}${params ? `?${params}` : ''}`;
  }

  /**
   * Appel à Crossref, dans les limites qu'il annonce. Après un refus (HTTP 429), une seule nouvelle tentative,
   * après le délai demandé par l'en-tête Retry-After s'il est lisible ; tous les appels en attente patientent aussi.
   */
  async function crossref(url, { search = false } = {}) {
    const run = () => crossrefLimiter(() => getJson(url), { search });
    try {
      return await run();
    } catch (err) {
      if (err?.status !== 429) throw err;
      const wait = retryAfterMs(err.retryAfter, (now ?? Date.now)()) ?? crossrefRetryMs;
      if (wait > crossrefRetryMaxMs) throw err;
      crossrefLimiter.pause(wait);
      return run();
    }
  }

  /** Notice Crossref d'un DOI : une seule requête par DOI (adresse, titre, export RIS) ; null si Crossref ne le connaît pas. */
  function crossrefWork(doi) {
    const key = doi.toLowerCase();
    if (!works.has(key)) {
      const p = crossref(crossrefUrl(`works/${encodeDoi(doi)}`)).then((r) => r.data?.message ?? null);
      p.catch(() => works.delete(key));
      works.set(key, p);
    }
    return works.get(key);
  }

  // ---------- Unpaywall ----------

  /**
   * Version libre d'un article d'après Unpaywall, ou null. Rien n'est demandé tant que l'adresse de contact de l'outil
   * n'est pas renseignée (Unpaywall l'exige). Seul le DOI est envoyé. Délai court : au-delà, on fait sans.
   */
  function oaFor(doi) {
    if (!contactEmail) return Promise.resolve(null);
    const key = doi.toLowerCase();
    if (!oas.has(key)) {
      const url = `https://api.unpaywall.org/v2/${encodeDoi(doi)}?email=${encodeURIComponent(contactEmail)}`;
      const p = unpaywallLimit(() => getJson(url, unpaywallTimeoutMs)).then(
        (r) => parseUnpaywall(r.data),
        () => {
          oas.delete(key); // pas de réponse à temps : un prochain essai pourra réussir
          return null;
        },
      );
      oas.set(key, p);
    }
    return oas.get(key);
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
      const r = await doiLimit(() => getJson(`https://doi.org/api/handles/${encodeDoi(doi)}?type=URL`));
      if (r.notFound || r.data?.responseCode === 100) return { notFound: true };
      const value = r.data?.values?.find((v) => v.type === 'URL')?.data?.value;
      if (typeof value === 'string' && toUrl(value)) return { url: value, via: 'doi.org' };
    } catch {
      // doi.org injoignable : on tente Crossref.
    }
    try {
      const value = (await crossrefWork(doi))?.resource?.primary?.URL;
      if (typeof value === 'string' && toUrl(value)) return { url: value, via: 'crossref' };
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
      const p = crossrefWork(doi).then(
        (message) => cleanTitle(message?.title?.[0]),
        () => {
          titles.delete(key); // Crossref n'a pas répondu : un prochain essai pourra réussir
          return null;
        },
      );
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
    // Unpaywall n'est interrogé que si l'article passe par le proxy : un site gratuit n'en a pas besoin.
    const oaPromise = contactEmail && needsProxy(r.url) ? oaFor(used) : null;
    const title = await withTimeout(titlePromise, titleTimeoutMs, undefined);
    const result = {
      status: r.via === 'fallback' ? 'fallback' : 'ok',
      url: r.url,
      proxy: needsProxy(r.url),
      doi: used,
      title: title ?? null,
      via: r.via,
      message: r.via === 'fallback' ? "Adresse de l'éditeur introuvable : passage par doi.org." : null,
    };
    // Le titre n'est pas encore arrivé (Crossref n'accepte que peu d'appels à la fois) : il complétera le résultat.
    if (title === undefined) result.titlePending = true;
    // Version libre : prise si elle est déjà arrivée ; sinon elle complétera le résultat, sans jamais retarder l'ouverture.
    if (oaPromise) {
      const oa = await Promise.race([oaPromise, Promise.resolve(undefined)]);
      if (oa === undefined) result.oaPending = true;
      else if (oa) result.oa = oa;
    }
    return result;
  }

  /**
   * DOI d'une citation qui donne aussi un PMID (ou un PMCID) : ils sont conservés, et le PMID sert de secours.
   * Avec un PMID, PubMed est interrogé en parallèle : il dit s'il existe une version libre dans PubMed Central.
   */
  async function resolveCitedDoi(item) {
    const summaryPromise = item.pmid ? Promise.resolve(summaryFor(item.pmid)).catch(() => null) : null;
    const r = await resolveDoi(item.doi, item.altDoi);
    if (!item.pmid && !item.pmc) return r;
    const known = { pmid: item.pmid ?? null, pmc: item.pmc ?? null };
    if (!item.pmid) return { ...r, ...known };
    // DOI inconnu (souvent coupé dans un PDF) : le PMID de la même référence retrouve l'article.
    if (r.status === 'notfound') {
      const viaPmid = await resolvePmid(item.pmid);
      return viaPmid.status === 'notfound' ? { ...r, ...known } : { ...viaPmid, pmc: viaPmid.pmc ?? known.pmc };
    }
    const summary = await withTimeout(summaryPromise, titleTimeoutMs, null);
    const same = !!summary?.doi && summary.doi.toLowerCase() === String(r.doi).toLowerCase();
    // PubMed confirme que le PMID désigne le même article : c'est lui qui dit ce qui est libre dans PubMed Central.
    if (same) return { ...r, pmid: item.pmid, ...(summary.pmc ? freePmc(summary, nowMs()) : { pmc: known.pmc }) };
    // Identifiants venus de lignes voisines : le PMID et le PMCID ne sont gardés que si PubMed les confirme.
    if (item.checkPmid) {
      const message = summary?.doi ? `Le PMID ${item.pmid}, collé sur la ligne voisine, désigne un autre article : collez-le seul pour l’ouvrir.` : r.message;
      return { ...r, pmid: null, pmc: null, message };
    }
    // Même ligne, sans confirmation de PubMed (pas de réponse à temps) : on garde ce que dit la citation.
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
      if (r.status !== 'notfound') return { ...r, pmid, ...freePmc(summary, nowMs()), journal: summary.journal, year: summary.year };
    }
    let link = null;
    try {
      link = await prlink(pmid);
    } catch {
      link = null;
    }
    if (link) {
      return { status: 'ok', url: link, proxy: needsProxy(link), pmid, ...freePmc(summary, nowMs()), doi: summary.doi, title: summary.title, journal: summary.journal, year: summary.year, via: 'pubmed', message: null };
    }
    return {
      status: 'pubmed',
      url: pubmedUrl(pmid),
      proxy: false,
      pmid,
      ...freePmc(summary, nowMs()),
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
        return { status: 'free', url: item.url, proxy: false, pmc: item.pmc ?? null, doi: item.doi ?? null };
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
        else completeLater(item, p, res);
      });
      resolutions.set(item.key, p);
    }
    return resolutions.get(item.key);
  }

  /**
   * Ce qui arrive après le résultat (titre demandé à Crossref, version libre demandée à Unpaywall) le complète :
   * le résultat gardé en mémoire est mis à jour, et l'interface prévenue. L'ouverture n'attend jamais.
   */
  function completeLater(item, promise, res) {
    if (!res.titlePending && !res.oaPending) return;
    let current = promise;
    let value = res;
    const apply = (flag, patch) => {
      if (resolutions.get(item.key) !== current) return; // remplacé entre-temps (nouvelle recherche)
      const next = { ...value, ...patch };
      delete next[flag];
      value = next;
      current = Promise.resolve(next);
      resolutions.set(item.key, current);
      if (Object.keys(patch).length) onUpdate?.(item, next);
    };
    if (res.titlePending) titleFor(res.doi).then((title) => apply('titlePending', title ? { title } : {}));
    if (res.oaPending) oaFor(res.doi).then((oa) => apply('oaPending', oa ? { oa } : {}));
  }

  /** Résout plusieurs éléments ; les PMID sont regroupés en une seule requête esummary. */
  function resolveItems(items) {
    // PMID à demander à PubMed en une seule requête : les PMID seuls, et ceux des citations (version libre dans PubMed Central).
    const wanted = (i) => i.kind === 'pmid' || (i.kind === 'doi' && i.pmid);
    const pending = [...new Set(items.filter((i) => wanted(i) && !resolutions.has(i.key) && !summaries.has(i.pmid)).map((i) => i.pmid))];
    if (pending.length) fetchSummaries(pending);
    const refs = items.filter((i) => i.kind === 'ref' && !i.citation?.byTitle && !resolutions.has(i.key) && !citMatches.has(i.key));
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

  const byConfidence = (a, b) => CONFIDENCE_ORDER[a.confidence] - CONFIDENCE_ORDER[b.confidence] || b.score - a.score;

  /**
   * Trois candidats Crossref (query.bibliographic), notés puis classés. Référence : son texte entier est envoyé, et
   * chaque candidat est vérifié champ par champ. Titre : seul le passage cherché est envoyé, et c'est le titre qui est noté.
   */
  async function crossrefCandidates(citation) {
    const select = 'DOI,title,container-title,short-container-title,issued,published,volume,page,author,type';
    const text = citation.byTitle ? citation.query : citation.text;
    const url = crossrefUrl('works', 'query.bibliographic=' + encodeURIComponent(text) + '&rows=3&select=' + select);
    const r = await crossref(url, { search: true });
    const items = r.data?.message?.items ?? [];
    const score = citation.byTitle ? (c) => ({ ...scoreTitleCandidate(citation, c), via: 'crossref' }) : (c) => scoreCandidate(citation, c);
    return items
      .map(candidateFromCrossref)
      .filter((c) => c.doi)
      .map((c) => ({ ...c, title: cleanTitle(c.title) })) // les titres de Crossref portent parfois des balises (« <scp>…</scp> »)
      .map((c) => ({ ...c, ...score(c) }))
      .sort(byConfidence);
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
    if (item.citation?.byTitle) return resolveTitle(item);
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

  // ---------- Recherche par titre : PubMed (esearch), puis Crossref ----------

  /** PMID des articles les plus pertinents pour ces mots (10 au plus) : dans les titres (field), ou dans tous les champs. */
  async function pubmedSearch(term, field) {
    const url = `${EUTILS}/esearch.fcgi?db=pubmed&retmode=json&retmax=${TITLE_PUBMED_RESULTS}&sort=relevance${field ? `&field=${field}` : ''}&tool=${tool}&term=${encodeURIComponent(term)}`;
    const response = await ncbi(() => getJson(url));
    const ids = response?.data?.esearchresult?.idlist;
    return Array.isArray(ids) ? ids.filter((id) => /^\d{1,9}$/.test(id)) : [];
  }

  /**
   * Candidats PubMed pour un titre. La recherche se fait dans les titres ; si elle ne donne rien (le texte contient
   * aussi la revue, l'année ou un auteur), elle est refaite dans tous les champs. Les résumés sont demandés en une
   * seule requête, chaque article est noté sur son titre, et les trois meilleurs sont gardés.
   */
  async function pubmedTitleCandidates(search) {
    const term = pubmedTitleTerm(search.query);
    if (!term) return [];
    let ids = await pubmedSearch(term, 'title');
    if (!ids.length) ids = await pubmedSearch(term, null);
    const missing = ids.filter((id) => !summaries.has(id));
    if (missing.length) fetchSummaries(missing);
    const found = await Promise.all(ids.map((id) => summaryFor(id)));
    return found
      .filter(Boolean)
      .map(candidateFromPubmed)
      .map((c) => ({ ...c, ...scoreTitleCandidate(search, c), via: 'pubmed' }))
      .filter((c) => c.confidence !== 'introuvable')
      .sort(byConfidence)
      .slice(0, TITLE_PUBMED_KEPT);
  }

  /** Résultat d'une recherche par titre pour le candidat n° index (crossrefAsked : Crossref a déjà été interrogé). */
  async function titleResult(item, candidates, index, { crossrefAsked, rejected = false }) {
    const candidate = candidates[index];
    if (!candidate) {
      return {
        status: 'notfound',
        kind: 'ref',
        confidence: 'introuvable',
        candidates,
        index,
        crossrefAsked,
        url: pubmedSearchUrl(item.citation),
        proxy: false,
        message: rejected ? 'Plus d’autre candidat : cherchez sur PubMed.' : 'Aucun article ne porte ce titre, ni un titre proche.',
      };
    }
    // Un article de PubMed garde son PMID (et sa version libre dans PubMed Central) ; un article de Crossref passe par son DOI.
    const r = candidate.pmid ? await resolvePmid(candidate.pmid) : await resolveDoi(candidate.doi, null, candidate.title);
    const note = candidate.ambiguous ? 'Plusieurs articles portent ce titre : vérifiez la revue et l’année.' : null;
    return {
      ...r,
      kind: 'ref',
      confidence: candidate.confidence,
      candidates,
      index,
      crossrefAsked,
      title: r.title ?? candidate.title,
      journal: r.journal ?? candidate.journal,
      year: r.year ?? candidate.year,
      via: candidate.via,
      message: [note, r.message].filter(Boolean).join(' ') || null,
    };
  }

  /**
   * Recherche par titre : PubMed d'abord. Si un seul de ses articles porte ce titre, c'est lui, et rien n'est envoyé à
   * Crossref. Sinon Crossref est interrogé aussi, et les candidats des deux sont classés ensemble.
   */
  async function resolveTitle(item) {
    const search = item.citation;
    let fromPubmed = [];
    let pubmedDown = false;
    try {
      fromPubmed = await pubmedTitleCandidates(search);
    } catch {
      pubmedDown = true; // PubMed injoignable : on passe à Crossref
    }
    const first = rankTitleCandidates(fromPubmed);
    if (first[0]?.confidence === 'sûr') return titleResult(item, first, 0, { crossrefAsked: false });
    let fromCrossref = [];
    let crossrefDown = false;
    try {
      fromCrossref = await crossrefCandidates(search);
    } catch {
      crossrefDown = true;
    }
    const candidates = rankTitleCandidates([...fromPubmed, ...fromCrossref]);
    if (!candidates.length && crossrefDown) {
      const message = pubmedDown ? 'PubMed et Crossref n’ont pas répondu : réessayez dans un instant.' : 'Crossref n’a pas répondu : réessayez, ou cherchez sur PubMed.';
      return { ...fallbackFor(item), status: 'error', message };
    }
    return titleResult(item, candidates, 0, { crossrefAsked: !crossrefDown });
  }

  /** « Ce n'est pas ça » pour un titre : candidat suivant ; une fois ceux de PubMed écartés, Crossref est interrogé. */
  async function nextTitleCandidate(item, current) {
    const list = current?.candidates ?? [];
    const index = (current?.index ?? 0) + 1;
    if (list[index] || current?.crossrefAsked) return titleResult(item, list, index, { crossrefAsked: !!current?.crossrefAsked, rejected: true });
    const more = rankTitleCandidates(await crossrefCandidates(item.citation), { except: list });
    return titleResult(item, more, 0, { crossrefAsked: true, rejected: true });
  }

  /** « Ce n'est pas ça » : candidat suivant (après un résultat PubMed, on demande des candidats à Crossref). */
  function nextCandidate(item, current) {
    const promise = (async () => {
      if (item.citation?.byTitle) return nextTitleCandidate(item, current);
      if (current?.via === 'pubmed') {
        const others = (await crossrefCandidates(item.citation)).filter((c) => c.doi?.toLowerCase() !== current.doi?.toLowerCase());
        return resolveCandidate(item, others, 0, 'crossref', true);
      }
      return resolveCandidate(item, current?.candidates ?? [], (current?.index ?? 0) + 1, 'crossref');
    })().catch(() => ({ ...fallbackFor(item), status: 'error', message: 'Crossref n’a pas répondu.' }));
    resolutions.set(item.key, promise);
    promise.then((res) => {
      // Une erreur n'est pas gardée en mémoire : une nouvelle recherche pourra réussir.
      if (res.status === 'error') {
        if (resolutions.get(item.key) === promise) resolutions.delete(item.key);
      } else completeLater(item, promise, res);
    });
    return promise;
  }

  // ---------- Métadonnées pour l'export (RIS) ----------

  /** Notice d'un article de l'historique : Crossref si un DOI est connu, sinon (ou à défaut) PubMed. */
  async function metadataFor(entry) {
    if (entry?.doi) {
      try {
        const message = await crossrefWork(entry.doi);
        if (message) return recordFromCrossref(message);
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

  return { resolveItem, resolveItems, summaryFor, lookupDoi, prlink, titleFor, oaFor, nextCandidate, crossrefCandidates, metadataFor, metadataForAll };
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
