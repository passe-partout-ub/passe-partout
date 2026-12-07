/**
 * Favori « Via ma fac » : une adresse « javascript: » à glisser dans la barre de favoris, qui rouvre la page en cours
 * via le proxy de l'établissement. C'est l'équivalent, sans extension, de « Rouvrir cette page via Passe-Partout »,
 * pour les ordinateurs où l'on ne peut rien installer.
 *
 * Le code du favori ne lit que l'adresse de la page et ne fait qu'une chose : aller à l'adresse du proxy, suivie de
 * cette adresse. Il n'envoie rien ailleurs, et ne touche ni au contenu de la page ni aux cookies.
 */
import { templateHost } from './proxy.js';
import { plural, t } from './i18n/index.js';

// Messages du favori, dans la langue de l'interface au moment où il est fabriqué.
const NOT_A_PAGE = () => t('bookmarklet.passePartoutCettePageNe');
const ALREADY = () => t('bookmarklet.passePartoutCettePagePasse');

/**
 * Code du favori pour un proxy { template, hostSuffix, extraHosts }, ou null si le modèle est inutilisable.
 * Les textes du modèle sont insérés comme des chaînes JSON : ils ne peuvent pas modifier le code.
 */
export function bookmarkletCode(proxy) {
  const m = String(proxy?.template ?? '').match(/^(https?:\/\/[^{}]+)\{(q?url)\}([^{}]*)$/i);
  if (!m) return null;
  const [, prefix, kind, suffix] = m;
  // Hôtes du proxy : sur l'une de ses pages, le favori ne fait rien (pas de double proxy).
  const hosts = [proxy.hostSuffix, templateHost(proxy.template), ...(proxy.extraHosts ?? [])]
    .filter(Boolean)
    .map((h) => String(h).toLowerCase().replace(/^\.+/, ''));
  const address = kind.toLowerCase() === 'qurl' ? 'encodeURIComponent(u)' : 'u';
  return [
    '(function(){',
    `var u=location.href,h=location.hostname.toLowerCase(),p=${JSON.stringify([...new Set(hosts)])},i;`,
    `if(!/^https?:$/.test(location.protocol)){alert(${JSON.stringify(NOT_A_PAGE())});return}`,
    `for(i=0;i<p.length;i++){if(h===p[i]||h.slice(-p[i].length-1)==="."+p[i]){alert(${JSON.stringify(ALREADY())});return}}`,
    `location.href=${JSON.stringify(prefix)}+${address}${suffix ? `+${JSON.stringify(suffix)}` : ''};`,
    '})();',
  ].join('');
}

/** Adresse « javascript: » du favori : à glisser dans la barre de favoris, ou à coller comme adresse d'un favori. */
export function bookmarkletUrl(proxy) {
  const code = bookmarkletCode(proxy);
  return code ? `javascript:${encodeURIComponent(code)}` : null;
}
