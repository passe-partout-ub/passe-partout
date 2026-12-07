/**
 * L'accès libre d'abord.
 * Un article en accès libre n'a pas besoin du proxy : y passer coûte une connexion inutile, et parfois une page
 * « site non autorisé » quand l'éditeur n'est pas dans le proxy. Trois sources :
 *   - le site lui-même est gratuit (PubMed Central, archives ouvertes, éditeurs entièrement en accès libre : urls.js) ;
 *   - PubMed signale une version libre dans PubMed Central (PMCID, hors embargo) ;
 *   - Unpaywall signale une version libre (seulement si l'adresse de contact de l'outil est renseignée).
 */
import { isProxiedUrl } from './proxy.js';
import { pmcUrl, toUrl } from './urls.js';
import { plural, t } from './i18n/index.js';

const VERSIONS = { publishedVersion: 'published', acceptedVersion: 'accepted', submittedVersion: 'submitted' };

function safeUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim())) return null;
  const u = toUrl(value);
  // Une adresse reçue d'un service extérieur ne s'ouvre que si elle ne passe par aucun proxy.
  return u && !isProxiedUrl(u) ? u : null;
}

/**
 * Réponse d'Unpaywall (GET /v2/<DOI>) → meilleure version libre, ou null :
 * { url, version: 'published' | 'accepted' | 'submitted', where: 'publisher' | 'repository', host }.
 * On préfère la page de l'article au PDF seul.
 */
export function parseUnpaywall(data) {
  const best = data?.is_oa === true ? data.best_oa_location : null;
  if (!best || typeof best !== 'object') return null;
  const u = [best.url_for_landing_page, best.url, best.url_for_pdf].map(safeUrl).find(Boolean);
  if (!u) return null;
  return {
    url: u.href,
    version: VERSIONS[best.version] ?? 'accepted',
    where: best.host_type === 'publisher' ? 'publisher' : 'repository',
    host: u.hostname.replace(/^www\./, ''),
  };
}

/**
 * Version libre dans PubMed Central d'après le résumé PubMed : rien tant que l'embargo court
 * (le PMCID existe déjà, mais le texte intégral n'y est pas encore lisible).
 */
export function freePmc(summary, nowMs = Date.now()) {
  if (!summary?.pmc) return { pmc: null };
  if (summary.pmcEmbargo && Date.parse(`${summary.pmcEmbargo}T00:00:00Z`) > nowMs) return { pmc: null, pmcEmbargo: summary.pmcEmbargo };
  return summary.pmcManuscript ? { pmc: summary.pmc, pmcManuscript: true } : { pmc: summary.pmc };
}

const NO_ACCESS = { openFree: null, extra: null };

/**
 * Que propose une ligne pour un article résolu ?
 *   - openFree : { url, host } quand la version PUBLIÉE est en accès libre : c'est elle que le bouton principal ouvre,
 *     sans proxy (« Via le proxy » reste proposé à côté) ;
 *   - extra : bouton secondaire d'accès libre, { kind: 'pmc' | 'oa', url, label, title } : le proxy reste le bouton
 *     principal, la version libre (PubMed Central de préférence, sinon un manuscrit déposé) est à côté.
 */
export function accessPlan(res) {
  if (!res || !res.url || ['notfound', 'foreign', 'error', 'proxied', 'free'].includes(res.status)) return NO_ACCESS;
  const oa = res.oa && safeUrl(res.oa.url) ? res.oa : null;
  if (res.proxy && oa?.version === 'published') return { openFree: { url: oa.url, host: oa.host }, extra: null };
  // PubMed Central : utile quand l'article passe par le proxy, ou quand PubMed ne donne aucun lien vers l'éditeur.
  if (res.pmc && (res.proxy || res.status === 'pubmed')) {
    return {
      openFree: null,
      extra: {
        kind: 'pmc',
        url: pmcUrl(res.pmc),
        label: t('access.accesLibrePmc'),
        title: res.pmcManuscript ? t('access.manuscritAccepteParLaRevue') : t('access.texteIntegralEnAccesLibre'),
      },
    };
  }
  if (res.proxy && oa) {
    const what = oa.version === 'submitted' ? t('access.prepublication') : t('access.manuscritAccepteParLaRevue2');
    return { openFree: null, extra: { kind: 'oa', url: oa.url, label: t('access.versionLibre'), title: t('access.enAccesLibreSur', { 0: what, 1: oa.host }) } };
  }
  return NO_ACCESS;
}

/** Vrai si le bouton principal ouvre l'article sans proxy parce qu'il est en accès libre (site gratuit, ou version publiée libre). */
export function opensFree(res) {
  if (!res) return false;
  if (accessPlan(res).openFree) return true;
  return res.proxy === false && (res.status === 'ok' || res.status === 'free');
}
