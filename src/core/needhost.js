/**
 * Reconnaissance de la page « site non autorisé » d'EZproxy (fichier needhost.htm) : l'établissement
 * n'est pas abonné à ce site, ou son proxy ne le connaît pas. C'est le signal pour essayer le proxy suivant.
 *
 * Sources des formulations :
 * - texte par défaut d'EZproxy (documentation OCLC, « Default web pages ») ;
 * - pages needhost.htm personnalisées publiées par des bibliothèques sur GitHub ;
 * - formulations françaises courantes (à compléter avec de vraies captures : voir CONTRIBUTING.md).
 *
 * Garde-fous : on ne regarde que les pages du proxy (permissions limitées à ses hôtes), et jamais une page
 * qui contient un champ de mot de passe (page de connexion).
 */
import { foldText } from './establishments.js';

export const NOT_AUTHORIZED_PHRASES = [
  // Anglais
  'to be used in a starting point url',
  'must first authorize the hostname',
  'host needed',
  'has not been configured for access',
  'not been configured yet for access',
  'not configured for access',
  'unrecognized resource',
  'recognized by the remote access server',
  'url cannot be proxied',
  'url is not being proxied',
  'affiliation does not allow you to access this resource',
  // Français
  'site non autorise',
  'ressource non autorisee',
  'n est pas autorise a acceder',
  'hote non autorise',
  'n est pas configure',
  'n est pas configuree',
  'non configure pour',
  'ressource non configuree',
  'site non configure',
  'pas accessible via le proxy',
  'pas accessible par le proxy',
  'ne peut pas etre proxifie',
  'ressource non reconnue',
  'pas pris en charge par le proxy',
  'ne fait pas partie des ressources',
].map(foldText);

/**
 * page : { title, text, hasPasswordField }.
 * Retourne { match: true, phrase } si la page dit que le site n'est pas couvert, sinon { match: false, reason? }.
 */
export function detectNotAuthorized(page) {
  if (page?.hasPasswordField) return { match: false, reason: 'connexion' };
  const haystack = ` ${foldText(`${page?.title ?? ''} ${page?.text ?? ''}`).slice(0, 20000)} `;
  const phrase = NOT_AUTHORIZED_PHRASES.find((p) => haystack.includes(` ${p}`)); // au début d'un mot
  return phrase ? { match: true, phrase } : { match: false };
}

/** Vrai si l'URL est une demande d'accès au proxy (« …/login?url= » ou « ?qurl= ») : là où s'affiche la page needhost. */
export function isProxyAccessRequest(url) {
  try {
    const u = new URL(url);
    return /\/login\/?$/i.test(u.pathname) && /(?:^|&)q?url=/i.test(u.search.slice(1));
  } catch {
    return false;
  }
}
