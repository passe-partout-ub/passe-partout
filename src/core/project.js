/**
 * Informations sur le projet, affichées dans l'interface (signature, liens).
 */
export const AUTHOR = 'Alex B';
export const SIGNATURE = 'Dev by Alex B';
export const REPO_URL = 'https://github.com/passe-partout-ub/passe-partout';
export const PAGES_URL = 'https://passe-partout-ub.github.io/passe-partout/';
export const PRIVACY_URL = `${PAGES_URL}confidentialite.html`;
/** Page de l'extension sur le Chrome Web Store (publiée depuis le 4 décembre 2026). */
export const STORE_URL = 'https://chromewebstore.google.com/detail/kdicpjbhephpmpbnmnkkelglbidlmcjf';
/**
 * Adresse de contact de l'outil (pas celle de l'utilisateur). Quand elle est renseignée, elle accompagne
 * les appels à Crossref (paramètre « mailto »), qui accorde alors davantage d'appels simultanés.
 * Vide : les appels restent anonymes, un seul à la fois.
 */
export const CONTACT_EMAIL = '';
