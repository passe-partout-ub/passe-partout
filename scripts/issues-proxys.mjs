/**
 * Ouvre une issue GitHub pour chaque proxy injoignable deux semaines de suite.
 * Les serveurs de GitHub sont à l'étranger : un échec isolé ne prouve rien (certains proxys
 * filtrent les connexions venues de l'étranger, ou ont une panne passagère).
 *
 * Usage (dans .github/workflows/proxys.yml) :
 *   node scripts/issues-proxys.mjs <résultat de cette semaine.json> <résultat de la semaine précédente.json>
 * Utilise la commande « gh » (préinstallée sur les machines de GitHub Actions) et la variable GH_TOKEN.
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const LABEL = 'proxy injoignable';

/** Établissements injoignables cette semaine ET la précédente. */
export function failingTwice(current, previous) {
  if (!previous?.results) return [];
  const before = new Map(previous.results.map((r) => [r.id, r]));
  return current.results.filter((r) => r.status === 'injoignable' && before.get(r.id)?.status === 'injoignable').map((r) => ({ ...r, previous: before.get(r.id), previousDate: previous.date }));
}

export function issueTitle(r) {
  return `Proxy injoignable : ${r.name} (${r.id})`;
}

export function issueBody(r, currentDate) {
  return [
    `La vérification automatique n'a pas pu joindre le proxy de **${r.name}** (\`${r.id}\`) deux semaines de suite :`,
    '',
    `- ${r.previousDate} : ${r.previous?.detail ?? r.previous?.code ?? 'injoignable'}`,
    `- ${currentDate} : ${r.detail ?? r.code ?? 'injoignable'}`,
    '',
    `Adresse appelée : ${r.url}`,
    '',
    "Les machines de GitHub sont à l'étranger : certains proxys n'acceptent que les connexions venues de France ou du réseau de l'établissement.",
    "**À faire** : revérifier depuis la France avec `node scripts/verifier-proxys.mjs`, puis corriger l'adresse, passer `needsCheck` à `true`, ou retirer l'entrée (voir CONTRIBUTING.md).",
  ].join('\n');
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

async function main([currentFile, previousFile]) {
  const current = JSON.parse(await readFile(currentFile, 'utf8'));
  const previous = await readFile(previousFile, 'utf8')
    .then(JSON.parse)
    .catch(() => null);
  if (!previous) {
    console.log('Pas de résultat pour la semaine précédente : aucune issue (il faut deux semaines de suite).');
    return;
  }
  const failing = failingTwice(current, previous);
  console.log(`${failing.length} proxy(s) injoignable(s) deux semaines de suite.`);
  if (!failing.length) return;
  try {
    gh(['label', 'create', LABEL, '--color', 'B60205', '--description', 'Proxy injoignable deux semaines de suite']);
  } catch {
    // L'étiquette existe déjà.
  }
  const open = JSON.parse(gh(['issue', 'list', '--state', 'open', '--label', LABEL, '--limit', '200', '--json', 'title']));
  const openTitles = new Set(open.map((i) => i.title));
  for (const r of failing) {
    const title = issueTitle(r);
    if (openTitles.has(title)) {
      console.log(`= déjà ouverte : ${title}`);
      continue;
    }
    gh(['issue', 'create', '--title', title, '--label', LABEL, '--body', issueBody(r, current.date)]);
    console.log(`+ issue ouverte : ${title}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main(process.argv.slice(2));
