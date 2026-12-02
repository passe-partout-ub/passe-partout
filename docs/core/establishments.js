/**
 * Établissements (liste src/core/data/proxys-france.json) : tri, recherche, pastilles, liens d'issue.
 * Les données sont passées en paramètre : ce module ne lit aucun fichier.
 */
import { REPO_URL } from './project.js';

export const TYPE_LABELS = {
  university: 'Université',
  school: 'École',
  research: 'Organisme de recherche',
  library: 'Bibliothèque',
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
