/**
 * Lien direct et partage (version web) : « ?url= », « ?text= », « ?title= » (en plus de « ?etab= »).
 * C'est aussi le format du partage Android (share_target en GET) et du raccourci iPhone.
 * Le texte partagé contient parfois le lien au milieu d'une phrase : tout est passé à l'analyse,
 * comme si on l'avait collé.
 *
 * « Copier un lien Passe-Partout » fabrique ces adresses : un lien vers la version web qui désigne un article
 * (« ?url= ») ou une liste (« ?text= »), sans établissement. Il s'ouvre via l'établissement de la personne qui le reçoit.
 */
import { normalizeDoi } from './doi.js';
import { PAGES_URL } from './project.js';
import { cleanProxiedUrl, isProxiedUrl } from './proxy.js';
import { pubmedUrl, stripTracking, toUrl } from './urls.js';

export const SHARE_PARAMS = ['url', 'text', 'title'];
/** Longueur maximale d'un lien Passe-Partout : au-delà, certaines messageries le coupent. */
export const SHARE_LINK_MAX = 1800;

/** Texte à analyser à partir des paramètres de l'adresse, ou null s'il n'y a rien. */
export function sharedInputFromParams(params) {
  const parts = SHARE_PARAMS.map((k) => params.get(k))
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean);
  const unique = parts.filter((v, i) => parts.indexOf(v) === i);
  return unique.length ? unique.join('\n') : null;
}

/** Même adresse sans les paramètres de partage (on garde ?etab=), pour ne pas rouvrir l'article au retour. */
export function withoutShareParams(href) {
  const u = new URL(href);
  for (const k of SHARE_PARAMS) u.searchParams.delete(k);
  return u.href;
}

/**
 * Valeur d'un paramètre d'adresse. Tout est encodé, sauf « / » et « : » (le lien reste lisible : « ?url=10.1111/bju.16637 »).
 * Les parenthèses et « ! ' * », qu'encodeURIComponent laisse tels quels, sont encodés aussi : les messageries coupent
 * volontiers un lien à une parenthèse.
 */
function encodeParam(value) {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%2F/g, '/')
    .replace(/%3A/g, ':');
}

/**
 * Ce qui désigne un article dans un lien Passe-Partout : { doi } , sinon { pmid }, sinon { url } (son lien d'origine),
 * ou null s'il n'y a rien à partager. Jamais un lien proxifié : il est ramené à son lien d'origine, ou refusé.
 * Jamais de paramètre de suivi. article : { doi, pmid, url } ; known : tous les proxys connus.
 */
export function shareTarget(article, known = []) {
  const doi = normalizeDoi(String(article?.doi ?? ''));
  if (doi) return { doi };
  const pmid = String(article?.pmid ?? '');
  if (/^[1-9]\d{0,8}$/.test(pmid)) return { pmid };
  let u = toUrl(article?.url ?? '');
  if (!u) return null;
  if (isProxiedUrl(u, known)) {
    u = cleanProxiedUrl(u, known);
    if (!u || isProxiedUrl(u, known)) return null;
  }
  return { url: stripTracking(u).href };
}

/**
 * Lien Passe-Partout vers un article : « <version web>?url=<DOI, sinon PMID, sinon lien d'origine> », sans établissement.
 * Rend null s'il n'y a rien à partager.
 */
export function shareLink(article, { base = PAGES_URL, known = [] } = {}) {
  const target = shareTarget(article, known);
  return target ? `${base}?url=${encodeParam(target.doi ?? target.pmid ?? target.url)}` : null;
}

/**
 * Un article dans une liste : une ligne par article, que rien ne peut recoller à la suivante ni regrouper avec elle
 * (voir parse.js) : « doi:<DOI> », l'adresse PubMed pour un PMID, sinon le lien d'origine.
 */
function listLine(target) {
  if (target.doi) return `doi:${target.doi}`;
  if (target.pmid) return pubmedUrl(target.pmid).replace(/\/$/, '');
  return target.url;
}

/**
 * Lien Passe-Partout vers une liste : « <version web>?text=<identifiants, un par ligne> », sans doublon.
 * Rend { url, count, skipped, fits, short } :
 *   url     : le lien, ou null s'il dépasse max caractères (ou s'il n'y a rien à partager) ;
 *   count   : nombre d'articles de la liste ; skipped : articles sans rien à partager, laissés de côté ;
 *   fits    : nombre d'articles, depuis le début, qui tiennent dans un lien ; short : le lien vers ceux-là.
 */
export function shareListLink(articles, { base = PAGES_URL, known = [], max = SHARE_LINK_MAX } = {}) {
  const lines = [];
  let skipped = 0;
  for (const article of articles) {
    const target = shareTarget(article, known);
    if (!target) skipped += 1;
    else if (!lines.includes(listLine(target))) lines.push(listLine(target));
  }
  const link = (count) => `${base}?text=${encodeParam(lines.slice(0, count).join('\n'))}`;
  let fits = lines.length;
  while (fits > 0 && link(fits).length > max) fits -= 1;
  return { url: lines.length && fits === lines.length ? link(fits) : null, count: lines.length, skipped, fits, short: fits ? link(fits) : null };
}
