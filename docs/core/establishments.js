/**
 * Établissements (liste src/core/data/proxys-france.json) : tri, recherche, pastilles, liens d'issue.
 * Les données sont passées en paramètre : ce module ne lit aucun fichier.
 */
import { CONTACT_EMAIL, REPO_URL } from './project.js';
import { plural, t } from './i18n/index.js';

/** Types d'établissement, dans la langue de l'interface (lus à chaque affichage). */
export const TYPE_LABELS = {
  get university() {
    return t('etab.universite');
  },
  get school() {
    return t('etab.ecole');
  },
  get research() {
    return t('etab.organismeDeRecherche');
  },
  get library() {
    return t('etab.bibliotheque');
  },
};
export const KNOWN_TYPES = Object.keys(TYPE_LABELS);
export const KNOWN_SYSTEMS = ['EZproxy', 'OpenAthens'];

const TYPE_RANK = { university: 2, school: 3, research: 4, library: 5 };
const STOP_WORDS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'et', 'en', 'a', 'au', 'aux', 'sur', 'pour', 'the', 'of']);

/** Texte sans accents ni majuscules, ponctuation remplacée par des espaces (pour la recherche). */
export function foldText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Ordre d'affichage : épinglé, universités avec faculté de médecine, autres universités, écoles, recherche, bibliothèques. */
export function rankOf(e) {
  if (e.pinned) return 0;
  if (e.type === 'university' && e.medicalSchool) return 1;
  return TYPE_RANK[e.type] ?? 9;
}

export function compareEstablishments(a, b) {
  return rankOf(a) - rankOf(b) || a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });
}

export function createCatalog(data) {
  const list = (Array.isArray(data?.establishments) ? data.establishments : []).slice().sort(compareEstablishments);
  const byId = new Map(list.map((e) => [e.id, e]));
  const defaultId = byId.has(data?.defaultEstablishment) ? data.defaultEstablishment : (list[0]?.id ?? null);
  return {
    version: data?.version ?? null,
    list,
    byId,
    defaultId,
    get: (id) => byId.get(id) ?? null,
  };
}

/** Recherche par nom, ville ou sigle, insensible aux accents et à la casse. Recherche vide : liste complète. */
export function searchEstablishments(catalog, query) {
  const q = foldText(query);
  if (!q) return catalog.list;
  const tokens = q.split(' ');
  const scored = [];
  for (const e of catalog.list) {
    const short = foldText(e.shortName);
    const name = foldText(e.name);
    const city = foldText(e.city);
    const haystack = ` ${short} ${name} ${city} ${foldText(e.id)} `;
    if (!tokens.every((t) => haystack.includes(t))) continue;
    let score = 3;
    if (short && short === q) score = 0;
    else if (name.startsWith(q) || city.startsWith(q) || (short && short.startsWith(q))) score = 1;
    else if (tokens.every((t) => haystack.includes(` ${t}`))) score = 2;
    scored.push({ e, score });
  }
  return scored.sort((a, b) => a.score - b.score || compareEstablishments(a.e, b.e)).map((s) => s.e);
}

/** Initiales d'un nom : « Université Paris Cité » → « UPC ». */
export function initialsFor(name) {
  const words = foldText(name)
    .split(' ')
    .filter((w) => w && !STOP_WORDS.has(w));
  return (
    words
      .slice(0, 3)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || '?'
  );
}

/** Couleur stable dérivée de l'identifiant, assez sombre pour un texte blanc lisible. */
export function colorFor(id) {
  let hash = 2166136261;
  for (const c of String(id)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
  return `hsl(${hash % 360} 50% 30%)`;
}

/** Pastille : sigle (ou initiales) sur un rond de couleur. Jamais de vrai logo sans accord écrit. */
export function badgeFor(entry) {
  const text = String(entry?.shortName ?? '').trim() || initialsFor(entry?.name ?? '');
  return { text, color: colorFor(entry?.id ?? text), logo: entry?.logo ?? null };
}

const enc = encodeURIComponent;

/** Issue GitHub pré-remplie « Signaler une erreur de proxy » pour un établissement. */
export function reportIssueUrl(e) {
  return `${REPO_URL}/issues/new?template=erreur-proxy.yml&title=${enc(`Erreur de proxy : ${e.name}`)}&etablissement=${enc(e.id)}`;
}

/** Issue GitHub pré-remplie « Proposer un établissement ». */
export function proposeIssueUrl(name = '') {
  return `${REPO_URL}/issues/new?template=proposer-etablissement.yml&title=${enc(`Proposer un établissement : ${name}`.trim())}`;
}

// ---------- Sans compte GitHub : un courriel pré-rempli, à l'adresse de contact de l'outil ----------

const PLATFORMS = [
  [/Windows/i, 'Windows'],
  [/Android/i, 'Android'],
  [/iPhone|iPad|iPod/i, 'iOS'],
  [/Mac OS X|Macintosh/i, 'macOS'],
  [/CrOS/i, 'ChromeOS'],
  [/Linux/i, 'Linux'],
];

/**
 * Navigateur en clair, pour un signalement : « Chrome 158 (Windows) ».
 * brands et platform : navigator.userAgentData, quand le navigateur le fournit ; sinon on lit userAgent.
 */
export function browserLabel({ brands = null, platform = '', userAgent = '' } = {}) {
  const ua = String(userAgent ?? '');
  const system = platform || PLATFORMS.find(([re]) => re.test(ua))?.[1] || '';
  const withSystem = (name) => (system ? `${name} (${system})` : name);
  const real = (Array.isArray(brands) ? brands : []).filter((b) => b?.brand && !/not.?a.?brand/i.test(b.brand));
  const brand = real.find((b) => !/^chromium$/i.test(b.brand)) ?? real[0];
  if (brand) return withSystem(`${brand.brand.replace(/^Google /, '')} ${brand.version}`);
  // L'ordre compte : Edge et Opera se présentent aussi comme Chrome, et Chrome comme Safari.
  const names = { Edg: 'Edge', OPR: 'Opera', Firefox: 'Firefox', Chrome: 'Chrome' };
  for (const [token, name] of Object.entries(names)) {
    const m = ua.match(new RegExp(`${token}/(\\d+)`));
    if (m) return withSystem(`${name} ${m[1]}`);
  }
  const safari = /Safari\//.test(ua) ? ua.match(/Version\/(\d+)/) : null;
  return withSystem(safari ? `Safari ${safari[1]}` : t('etab.navigateurInconnu'));
}

const isEmail = (value) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(String(value ?? ''));

function mailUrl(email, subject, lines) {
  if (!isEmail(email)) return null;
  // Retours à la ligne au format des courriels (CRLF).
  return `mailto:${email}?subject=${enc(subject)}&body=${enc(lines.join('\r\n'))}`;
}

/** Ce que tout signalement précise : la version de l'outil et le navigateur. */
function contextLines({ version = '', app = '', browser = '' } = {}) {
  return [t('etab.version', { version: version || t('etab.inconnue'), app: app ? ` (${app})` : '' }), t('etab.navigateur', { 0: browser || t('etab.inconnu') })];
}

/**
 * « Signaler une erreur » par courriel, sans compte GitHub : lien « mailto: » pré-rempli (établissement, version,
 * navigateur). Rend null tant que l'adresse de contact de l'outil n'est pas renseignée.
 * Rien n'est envoyé par Passe-Partout : le lien ouvre la messagerie de l'utilisateur, qui relit puis envoie.
 */
export function reportMailUrl(e, { email = CONTACT_EMAIL, ...context } = {}) {
  return mailUrl(email, t('etab.passePartoutErreurDeProxy', { 0: e.name }), [
    t('etab.etablissement', { 0: e.name, 1: e.id }),
    ...contextLines(context),
    '',
    t('etab.ceQuiNeMarchePas'),
    '',
  ]);
}

/** « Proposer un établissement » par courriel, sans compte GitHub. */
export function proposeMailUrl(name = '', { email = CONTACT_EMAIL, ...context } = {}) {
  const clean = String(name ?? '').trim();
  return mailUrl(email, t('etab.proposerSujet', { name: clean ? `, ${clean}` : '' }), [
    t('etab.etablissement2', { 0: clean }),
    t('etab.adresseDeSonProxySi'),
    t('etab.pageDeLaBibliothequeQui'),
    ...contextLines(context),
    '',
  ]);
}
