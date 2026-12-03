/**
 * Vérifie que la page de connexion du proxy de chaque établissement répond.
 * Usage (depuis votre PC, connexion Internet nécessaire) : node scripts/verifier-proxys.mjs
 *
 * - Appelle la partie du modèle avant le paramètre (ex. https://docelec.u-bordeaux.fr/login),
 *   sans suivre les redirections, avec un délai court. Ne tente JAMAIS de se connecter.
 *   OpenAthens : le redirecteur exige une adresse ; on lui passe https://doi.org/ (inoffensif).
 * - « répond » : 200, 30x, 401, 403 (et autres codes 4xx : le serveur est là) ;
 *   « injoignable » : erreur DNS, refus, délai dépassé, 404, 5xx.
 *   Une erreur de certificat (chaîne incomplète, certificat expiré…) n'empêche pas le serveur de répondre :
 *   Chrome complète souvent la chaîne tout seul. Elle est classée « répond » et signalée à part.
 * - Pour les proxys en http, regarde aussi si https répond (information seulement : le schéma n'est pas modifié).
 * - Écrit le rapport docs/etat-des-proxys.md et le champ lastCheck { date, status, code } dans le JSON.
 *
 * Options (utilisées par GitHub Actions, voir .github/workflows/proxys.yml) :
 *   --json <fichier>  écrit aussi le résultat sous forme de données (pour comparer d'une semaine à l'autre) ;
 *   --sans-ecrire     ne modifie ni la liste ni le rapport.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataFile = join(root, 'src', 'core', 'data', 'proxys-france.json');
const reportFile = join(root, 'docs', 'etat-des-proxys.md');
const TIMEOUT_MS = 8000;
const CONCURRENCY = 4;
const HEADERS = { 'User-Agent': 'passe-partout-verifier (+https://github.com/passe-partout-ub/passe-partout)' };

/** Adresse à appeler : la page de connexion (avant le paramètre), ou le redirecteur OpenAthens avec une adresse inoffensive. */
export function probeUrl(entry) {
  if (entry.system === 'OpenAthens') return entry.template.replace('{qurl}', encodeURIComponent('https://doi.org/')).replace('{url}', 'https://doi.org/');
  return entry.template.split('?')[0].replace(/\{q?url\}.*$/, '');
}

const TLS_ERRORS = {
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'chaîne de certificat incomplète',
  UNABLE_TO_GET_ISSUER_CERT_LOCALLY: 'chaîne de certificat incomplète',
  SELF_SIGNED_CERT_IN_CHAIN: 'certificat auto-signé',
  DEPTH_ZERO_SELF_SIGNED_CERT: 'certificat auto-signé',
  CERT_HAS_EXPIRED: 'certificat expiré',
  ERR_TLS_CERT_ALTNAME_INVALID: 'certificat pour un autre nom',
};

/** Classe une réponse HTTP (ou une erreur réseau) en « répond » ou « injoignable ». */
export function classify(code, error, tls = null) {
  if (tls) return 'répond';
  if (error || code == null) return 'injoignable';
  if (code === 404 || code >= 500) return 'injoignable';
  return 'répond';
}

async function probe(url) {
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'manual', headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
    res.body?.cancel().catch(() => {});
    return { code: res.status, error: null, tls: null };
  } catch (error) {
    const cause = error?.cause?.code || error?.name || 'erreur';
    if (TLS_ERRORS[cause]) return { code: null, error: null, tls: TLS_ERRORS[cause] };
    const detail = { ENOTFOUND: 'adresse inconnue (DNS)', ECONNREFUSED: 'connexion refusée', TimeoutError: 'délai dépassé', ECONNRESET: 'connexion coupée' }[cause] ?? cause;
    return { code: null, error: detail, tls: null };
  }
}

async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < list.length) {
        const i = next++;
        out[i] = await fn(list[i], i);
      }
    }),
  );
  return out;
}

function escapeCell(text) {
  return String(text ?? '').replace(/\|/g, '\\|');
}

async function main(argv = process.argv.slice(2)) {
  const jsonIndex = argv.indexOf('--json');
  const jsonFile = jsonIndex >= 0 ? argv[jsonIndex + 1] : null;
  const readOnly = argv.includes('--sans-ecrire');
  const raw = await readFile(dataFile, 'utf8');
  const data = JSON.parse(raw);
  const date = new Date().toISOString().slice(0, 10);

  // Un même proxy peut servir plusieurs établissements (ex. Toulouse) : un seul appel par adresse.
  const urls = [...new Set(data.establishments.map(probeUrl))];
  console.log(`Vérification de ${urls.length} proxys (${data.establishments.length} établissements)…`);
  const results = new Map();
  await mapLimit(urls, CONCURRENCY, async (url) => {
    const r = await probe(url);
    let https = null;
    if (url.startsWith('http://')) {
      const s = await probe(url.replace(/^http:/, 'https:'));
      https = classify(s.code, s.error) === 'répond';
    }
    const status = classify(r.code, r.error, r.tls);
    results.set(url, { ...r, status, https });
    process.stdout.write(status === 'répond' ? '.' : 'x');
  });
  process.stdout.write('\n');

  const rows = [];
  for (const e of data.establishments) {
    const url = probeUrl(e);
    const r = results.get(url);
    e.lastCheck = { date, status: r.status, code: r.code };
    rows.push({ e, url, r });
  }
  if (jsonFile) {
    const results = rows.map(({ e, url, r }) => ({ id: e.id, name: e.name, url, status: r.status, code: r.code, detail: r.error ?? r.tls ?? null }));
    await writeFile(jsonFile, `${JSON.stringify({ date, results }, null, 2)}\n`);
  }
  if (readOnly) {
    const failing = rows.filter((x) => x.r.status === 'injoignable').length;
    console.log(`✓ ${rows.length - failing} répondent, ${failing} injoignables (lecture seule : rien n'est modifié).`);
    return;
  }
  await writeFile(dataFile, `${JSON.stringify(data, null, 2)}\n`);

  const ok = rows.filter((x) => x.r.status === 'répond').length;
  const bad = rows.filter((x) => x.r.status === 'injoignable');
  const httpsPossible = rows.filter((x) => x.r.https === true);
  const lines = [
    '# État des proxys',
    '',
    `Vérification du ${date} avec \`node scripts/verifier-proxys.mjs\` : ${ok} établissements répondent, ${bad.length} injoignables (sur ${rows.length}).`,
    '',
    'Le script appelle seulement la page de connexion de chaque proxy, sans suivre les redirections et sans jamais se connecter.',
    '« Répond » : 200, 30x, 401, 403 (ou un autre code 4xx) ; « injoignable » : erreur DNS, refus, délai dépassé, 404 ou 5xx.',
    'Un proxy injoignable peut n’être accessible que depuis le réseau de l’établissement : vérifiez avant de le retirer.',
    '',
  ];
  if (bad.length) {
    lines.push('## Injoignables', '', '| Établissement | Adresse appelée | Résultat |', '|---|---|---|');
    for (const { e, url, r } of bad) lines.push(`| ${escapeCell(e.name)} (\`${e.id}\`) | ${escapeCell(url)} | ${escapeCell(r.code ?? r.error)} |`);
    lines.push('');
  }
  const tlsIssues = rows.filter((x) => x.r.tls);
  if (tlsIssues.length) {
    lines.push(
      '## Certificats à vérifier',
      '',
      'Le serveur répond, mais Node.js refuse son certificat. Chrome complète en général une chaîne incomplète ; un certificat expiré, lui, affiche un avertissement.',
      '',
      '| Établissement | Adresse appelée | Détail |',
      '|---|---|---|',
    );
    for (const { e, url, r } of tlsIssues) lines.push(`| ${escapeCell(e.name)} (\`${e.id}\`) | ${escapeCell(url)} | ${escapeCell(r.tls)} |`);
    lines.push('');
  }
  if (httpsPossible.length) {
    lines.push('## Proxys en http qui répondent aussi en https', '', 'Information seulement : la liste garde le schéma indiqué. Passer en https éviterait les avertissements de Chrome.', '');
    for (const { e } of httpsPossible) lines.push(`- ${e.name} (\`${e.id}\`)`);
    lines.push('');
  }
  lines.push('## Tous les établissements', '', '| Établissement | Système | Statut | Code |', '|---|---|---|---|');
  for (const { e, r } of rows) lines.push(`| ${escapeCell(e.name)} | ${e.system} | ${r.status} | ${escapeCell(r.code ?? r.error ?? r.tls)} |`);
  lines.push('');
  await writeFile(reportFile, lines.join('\n'));
  console.log(`✓ ${ok} répondent, ${bad.length} injoignables. Rapport : docs/etat-des-proxys.md ; champ lastCheck mis à jour dans le JSON.`);
  console.log('Pensez à relancer node scripts/build.mjs pour reporter lastCheck dans l’extension et la version web.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
