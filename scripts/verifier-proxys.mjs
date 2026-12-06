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
 * - Pour les proxys en http, regarde aussi si https répond.
 * - Écrit le rapport docs/etat-des-proxys.md et le champ lastCheck { date, status, code } dans le JSON.
 *
 * Options :
 *   --https           réécrit en https, dans le JSON, les modèles en http dont la version https répond avec un
 *                     certificat valide ; les autres reçoivent « httpOnly: true » et une note pour l'utilisateur.
 *                     Un certificat que Node.js refuse pour une chaîne incomplète est soumis à Chrome, qui tranche.
 *   --json <fichier>  écrit aussi le résultat sous forme de données (pour comparer d'une semaine à l'autre) ;
 *   --sans-ecrire     ne modifie ni la liste ni le rapport (utilisé par GitHub Actions, voir .github/workflows/proxys.yml).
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

/** Note affichée sous le nom d'un établissement dont le proxy n'existe qu'en http. */
export const HTTP_ONLY_NOTE = 'Ce proxy n’existe qu’en http : Chrome affiche un avertissement, choisissez « Continuer vers le site ».';

/** Adresse à appeler : la page de connexion (avant le paramètre), ou le redirecteur OpenAthens avec une adresse inoffensive. */
export function probeUrl(entry) {
  if (entry.system === 'OpenAthens') return entry.template.replace('{qurl}', encodeURIComponent('https://doi.org/')).replace('{url}', 'https://doi.org/');
  return entry.template.split('?')[0].replace(/\{q?url\}.*$/, '');
}

const CHAIN_INCOMPLETE = 'chaîne de certificat incomplète';
const TLS_ERRORS = {
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: CHAIN_INCOMPLETE,
  UNABLE_TO_GET_ISSUER_CERT_LOCALLY: CHAIN_INCOMPLETE,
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

/**
 * La version https d'un proxy en http est-elle utilisable ?
 * - 'valide'            : elle répond, avec un certificat que Node.js accepte ;
 * - 'chaîne incomplète' : elle répond, mais il manque un certificat intermédiaire (Chrome sait souvent le retrouver) ;
 * - 'non'               : elle ne répond pas, ou son certificat est refusé pour une autre raison.
 */
export function httpsState(probeResult) {
  if (!probeResult) return 'non';
  if (probeResult.tls) return probeResult.tls === CHAIN_INCOMPLETE ? 'chaîne incomplète' : 'non';
  return classify(probeResult.code, probeResult.error) === 'répond' ? 'valide' : 'non';
}

function withoutHttpNote(note) {
  const rest = String(note ?? '').replace(HTTP_ONLY_NOTE, '').replace(/\s{2,}/g, ' ').trim();
  return rest || null;
}

function withHttpNote(note) {
  const rest = withoutHttpNote(note);
  return rest ? `${rest} ${HTTP_ONLY_NOTE}` : HTTP_ONLY_NOTE;
}

/** Recopie une entrée en plaçant (ou en retirant) « httpOnly » juste après « needsCheck », sans changer l'ordre des autres champs. */
function withHttpOnly(entry, httpOnly) {
  const out = {};
  for (const [key, value] of Object.entries(entry)) {
    if (key === 'httpOnly') continue;
    out[key] = value;
    if (key === 'needsCheck' && httpOnly) out.httpOnly = true;
  }
  if (httpOnly && !('httpOnly' in out)) out.httpOnly = true;
  return out;
}

/**
 * Passe une entrée en https si c'est possible (httpsOk), sinon la marque « httpOnly » avec la note pour l'utilisateur.
 * Une entrée déjà en https perd la marque et la note. Retourne une nouvelle entrée ; l'original n'est pas modifié.
 */
export function applyHttps(entry, httpsOk) {
  const isHttp = /^http:\/\//i.test(entry.template);
  if (isHttp && !httpsOk) return withHttpOnly({ ...entry, note: withHttpNote(entry.note) }, true);
  const template = isHttp ? entry.template.replace(/^http:/i, 'https:') : entry.template;
  return withHttpOnly({ ...entry, template, note: withoutHttpNote(entry.note) }, false);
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

/** Deux essais avant de conclure qu'une adresse ne répond pas (un délai dépassé isolé ne doit pas marquer un proxy). */
async function probeTwice(url) {
  const first = await probe(url);
  return first.error ? probe(url) : first;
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

/**
 * Chaîne de certificat incomplète : Node.js refuse, Chrome complète souvent. On demande à Chrome lui-même.
 * Retourne Map(adresse → true si Chrome charge la page sans erreur de certificat). Sans Chrome : toutes à false.
 */
async function chromeAccepts(urls) {
  const verdicts = new Map(urls.map((url) => [url, false]));
  if (!urls.length) return verdicts;
  let chrome;
  try {
    const { launchChrome } = await import('./lib/chrome.mjs');
    chrome = await launchChrome();
  } catch (error) {
    console.warn(`⚠ Chrome introuvable (${error.message}) : les certificats à chaîne incomplète restent en http.`);
    return verdicts;
  }
  try {
    for (const url of urls) {
      const page = await chrome.newPage({ width: 800, height: 600 });
      try {
        const result = await Promise.race([page.send('Page.navigate', { url }), new Promise((resolve) => setTimeout(() => resolve({ errorText: 'délai dépassé' }), 20000))]);
        verdicts.set(url, !result.errorText);
        console.log(`  Chrome, ${url} : ${result.errorText ? `refusé (${result.errorText})` : 'certificat accepté'}`);
      } finally {
        await page.close().catch(() => {});
      }
    }
  } finally {
    await chrome.close();
  }
  return verdicts;
}

function escapeCell(text) {
  return String(text ?? '').replace(/\|/g, '\\|');
}

async function main(argv = process.argv.slice(2)) {
  const jsonIndex = argv.indexOf('--json');
  const jsonFile = jsonIndex >= 0 ? argv[jsonIndex + 1] : null;
  const readOnly = argv.includes('--sans-ecrire');
  const rewriteHttps = argv.includes('--https') && !readOnly;
  const raw = await readFile(dataFile, 'utf8');
  const data = JSON.parse(raw);
  const date = new Date().toISOString().slice(0, 10);

  // Un même proxy peut servir plusieurs établissements (ex. Toulouse) : un seul appel par adresse.
  const urls = [...new Set(data.establishments.map(probeUrl))];
  console.log(`Vérification de ${urls.length} proxys (${data.establishments.length} établissements)…`);
  const results = new Map();
  await mapLimit(urls, CONCURRENCY, async (url) => {
    const r = await probe(url);
    const secure = url.startsWith('http://') ? await probeTwice(url.replace(/^http:/, 'https:')) : null;
    const status = classify(r.code, r.error, r.tls);
    results.set(url, { ...r, status, secure, https: httpsState(secure) });
    process.stdout.write(status === 'répond' ? '.' : 'x');
  });
  process.stdout.write('\n');

  // --https : les modèles en http dont la version https est valide (pour Node.js, ou à défaut pour Chrome) sont réécrits.
  const rewritten = [];
  if (rewriteHttps) {
    const doubtful = [...results].filter(([, r]) => r.https === 'chaîne incomplète').map(([url]) => url.replace(/^http:/, 'https:'));
    const verdicts = await chromeAccepts(doubtful);
    data.establishments = data.establishments.map((e) => {
      const url = probeUrl(e);
      const r = results.get(url);
      const httpsOk = r.https === 'valide' || (r.https === 'chaîne incomplète' && verdicts.get(url.replace(/^http:/, 'https:')) === true);
      const next = applyHttps(e, httpsOk);
      if (next.template !== e.template) {
        rewritten.push(next);
        // L'adresse retenue est désormais la version https : c'est son résultat qui compte.
        results.set(probeUrl(next), { ...r.secure, status: 'répond', secure: null, https: 'non', viaChrome: r.https !== 'valide' });
      }
      return next;
    });
    if (rewritten.length) data.version = date;
  }

  const rows = [];
  for (const e of data.establishments) {
    const url = probeUrl(e);
    const r = results.get(url);
    e.lastCheck = { date, status: r.status, code: r.code };
    rows.push({ e, url, r });
  }
  if (jsonFile) {
    const list = rows.map(({ e, url, r }) => ({ id: e.id, name: e.name, url, status: r.status, code: r.code, detail: r.error ?? r.tls ?? null }));
    await writeFile(jsonFile, `${JSON.stringify({ date, results: list }, null, 2)}\n`);
  }
  if (readOnly) {
    const failing = rows.filter((x) => x.r.status === 'injoignable').length;
    console.log(`✓ ${rows.length - failing} répondent, ${failing} injoignables (lecture seule : rien n'est modifié).`);
    return;
  }
  await writeFile(dataFile, `${JSON.stringify(data, null, 2)}\n`);

  const ok = rows.filter((x) => x.r.status === 'répond').length;
  const bad = rows.filter((x) => x.r.status === 'injoignable');
  const stillHttp = rows.filter((x) => x.e.template.startsWith('http://'));
  const httpsPossible = stillHttp.filter((x) => x.r.https === 'valide');
  const lines = [
    '# État des proxys',
    '',
    `Vérification du ${date} avec \`node scripts/verifier-proxys.mjs${rewriteHttps ? ' --https' : ''}\` : ${ok} établissements répondent, ${bad.length} injoignables (sur ${rows.length}).`,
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
  if (rewritten.length) {
    lines.push('## Passés en https lors de cette vérification', '', 'La version https répond avec un certificat valide : le modèle a été réécrit dans la liste.', '');
    for (const e of rewritten) lines.push(`- ${e.name} (\`${e.id}\`)${results.get(probeUrl(e)).viaChrome ? ' — certificat accepté par Chrome (chaîne incomplète pour Node.js)' : ''}`);
    lines.push('');
  }
  if (stillHttp.length) {
    lines.push(
      '## Proxys restés en http',
      '',
      'Chrome essaie d’abord https et affiche un avertissement pleine page quand un site n’existe qu’en http.',
      'Ces établissements portent `httpOnly: true` et une note pour l’utilisateur.',
      '',
      '| Établissement | Version https |',
      '|---|---|',
    );
    for (const { e, r } of stillHttp) {
      const why = r.https === 'valide' ? 'répond : relancez le script avec `--https` pour la retenir' : r.https === 'chaîne incomplète' ? 'certificat refusé (chaîne incomplète)' : (r.secure?.tls ?? r.secure?.error ?? `code ${r.secure?.code ?? '?'}`);
      lines.push(`| ${escapeCell(e.name)} (\`${e.id}\`) | ${escapeCell(why)} |`);
    }
    lines.push('');
  }
  lines.push('## Tous les établissements', '', '| Établissement | Système | Statut | Code |', '|---|---|---|---|');
  for (const { e, r } of rows) lines.push(`| ${escapeCell(e.name)} | ${e.system} | ${r.status} | ${escapeCell(r.code ?? r.error ?? r.tls)} |`);
  lines.push('');
  await writeFile(reportFile, lines.join('\n'));
  console.log(`✓ ${ok} répondent, ${bad.length} injoignables. Rapport : docs/etat-des-proxys.md ; champ lastCheck mis à jour dans le JSON.`);
  if (rewriteHttps) console.log(`✓ ${rewritten.length} modèle(s) passé(s) en https ; ${stillHttp.length} établissement(s) restent en http (httpOnly).`);
  else if (httpsPossible.length) console.log(`ℹ ${httpsPossible.length} proxy(s) en http répondent aussi en https : relancez avec --https pour les réécrire.`);
  console.log('Pensez à relancer node scripts/build.mjs pour reporter les changements dans l’extension et la version web.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
