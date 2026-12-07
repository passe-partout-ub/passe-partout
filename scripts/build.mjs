/**
 * Build de Passe-Partout (Node, sans dépendance) :
 *   - docs/            version web, publiée par GitHub Pages (branche main, dossier /docs) ;
 *   - dist/extension/  extension dépliée (pour « Charger l'extension non empaquetée ») ;
 *   - dist/passe-partout-<version>.zip  archive à envoyer au Chrome Web Store.
 * Usage : npm run build
 */
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyContactBlocks } from './lib/blocks.mjs';
import { trackingTraces } from './lib/no-tracking.mjs';
import { createZip, readZip } from './lib/zip.mjs';
import { CONTACT_EMAIL, createCatalog, DICTIONARIES, establishmentProxy, proxyPermissionOrigins, STORE_URL } from '../src/core/index.js';
import { renderHtml, updateReadme } from './liste-etablissements.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const icons = join(root, 'assets', 'icons');
const docs = join(root, 'docs');
const dist = join(root, 'dist');
const extDir = join(dist, 'extension');

const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const repoUrl = String(pkg.repository?.url ?? pkg.repository ?? '')
  .replace(/^git\+/, '')
  .replace(/\.git$/, '');

async function listFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full)));
    else out.push(full);
  }
  // Tri indépendant du système (séparateurs Windows ou Linux) : le build donne le même résultat partout.
  return out.sort((a, b) => (toPosix(a) < toPosix(b) ? -1 : toPosix(a) > toPosix(b) ? 1 : 0));
}

const toPosix = (p) => p.split(sep).join('/');

/**
 * Copie la logique commune et convertit la liste des établissements (JSON) en module JavaScript :
 * les navigateurs anciens (PC d'hôpital) et Safari n'importent pas tous un fichier JSON directement.
 */
async function copyCore(target) {
  await cp(join(src, 'core'), join(target, 'core'), { recursive: true });
  const json = join(target, 'core', 'data', 'proxys-france.json');
  const data = JSON.parse(await readFile(json, 'utf8'));
  await writeFile(join(target, 'core', 'data', 'proxys-france.js'), `// Généré par scripts/build.mjs à partir de src/core/data/proxys-france.json : ne pas modifier.
export default ${JSON.stringify(data)};
`);
  await rm(json);
  // Logos d'établissements (uniquement avec leur accord écrit) : assets/logos/<fichier>.
  const logos = join(root, 'assets', 'logos');
  if (await stat(logos).catch(() => null)) await cp(logos, join(target, 'logos'), { recursive: true });
}

async function copyIcons(target, names) {
  await mkdir(join(target, 'icons'), { recursive: true });
  for (const name of names) await cp(join(icons, name), join(target, 'icons', name));
}

async function replaceTokens(file, tokens) {
  let text = await readFile(file, 'utf8');
  for (const [token, value] of Object.entries(tokens)) text = text.split(token).join(value);
  await writeFile(file, text);
}

// ---------- Version web → docs/ ----------

// Le rapport de scripts/verifier-proxys.mjs vit dans docs/ : on le garde d'un build à l'autre.
const keptReport = await readFile(join(docs, 'etat-des-proxys.md'), 'utf8').catch(() => null);
await rm(docs, { recursive: true, force: true });
await mkdir(docs, { recursive: true });
await copyCore(docs);
await cp(join(src, 'ui'), join(docs, 'ui'), { recursive: true });
await cp(join(src, 'web'), docs, { recursive: true });
await copyIcons(docs, ['icon-16.png', 'icon-32.png', 'logo-64.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']);
await writeFile(join(docs, '.nojekyll'), '');
if (keptReport) await writeFile(join(docs, 'etat-des-proxys.md'), keptReport);

// Liste lisible des établissements : page web et README.
const establishmentsData = JSON.parse(await readFile(join(src, 'core', 'data', 'proxys-france.json'), 'utf8'));
await writeFile(join(docs, 'etablissements.html'), renderHtml(establishmentsData, version));
if (await updateReadme(establishmentsData)) console.log('✓ README : liste des établissements mise à jour');

if (!repoUrl) console.warn('⚠ package.json n’a pas de champ « repository » : le lien de contact de la page de confidentialité sera incomplet.');
// Rappel avant une livraison : les textes de la fiche du Store doivent être ceux de la version construite.
const storeSheet = await readFile(join(root, 'store', 'fiche-chrome-web-store.md'), 'utf8').catch(() => '');
const sheetVersion = storeSheet.match(/\*\*version (\d+\.\d+\.\d+)\*\*/)?.[1];
if (sheetVersion && sheetVersion !== version) console.warn(`ℹ La fiche du Store (store/fiche-chrome-web-store.md) est celle de la ${sheetVersion} : à mettre à jour avant d’envoyer la ${version}.`);
for (const page of ['index.html', 'confidentialite.html', 'privacy.html', 'telephone.html', 'info.html']) {
  await replaceTokens(join(docs, page), { '%VERSION%': version, '%REPO_URL%': repoUrl || 'https://github.com', '%STORE_URL%': STORE_URL, '%CONTACT_EMAIL%': CONTACT_EMAIL });
  // Passages qui ne valent que si l'adresse de contact de l'outil est renseignée (Unpaywall, signalement par e-mail).
  await writeFile(join(docs, page), applyContactBlocks(await readFile(join(docs, page), 'utf8'), !!CONTACT_EMAIL));
}

// Le service worker met en cache la liste des fichiers ; son nom de cache change à chaque contenu différent.
const webFiles = (await listFiles(docs)).filter((f) => !f.endsWith(`${sep}sw.js`) && !f.endsWith('.nojekyll') && !f.endsWith('.md'));
const hash = createHash('sha256');
for (const f of webFiles) hash.update(toPosix(relative(docs, f))).update(await readFile(f));
const buildId = `${version}-${hash.digest('hex').slice(0, 10)}`;
const assets = ['./', ...webFiles.map((f) => `./${toPosix(relative(docs, f))}`)];
await replaceTokens(join(docs, 'sw.js'), {
  "const VERSION = 'dev';": `const VERSION = '${buildId}';`,
  'const ASSETS = [];': `const ASSETS = ${JSON.stringify(assets, null, 2)};`,
});

// ---------- Extension → dist/extension et zip ----------

console.log(`✓ Version web : docs/ (${webFiles.length + 1} fichiers, cache ${buildId})`);
if (!(await stat(join(src, 'extension', 'manifest.json')).catch(() => null))) {
  console.log('… pas encore d’extension (src/extension) : rien d’autre à construire.');
  process.exit(0);
}

// On garde les zips des versions précédentes (dist/passe-partout-<version>.zip) : seul le dossier déplié est refait.
await rm(extDir, { recursive: true, force: true });
await mkdir(extDir, { recursive: true });
await copyCore(extDir);
await cp(join(src, 'ui'), join(extDir, 'ui'), { recursive: true });
await cp(join(src, 'extension'), extDir, { recursive: true });
await copyIcons(extDir, ['icon-16.png', 'icon-32.png', 'icon-48.png', 'icon-128.png', 'logo-64.png']);

const manifestPath = join(extDir, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
manifest.version = version;
// Permissions facultatives : uniquement les hôtes des proxys de la liste, demandées au moment du choix
// d'un établissement (bascule automatique). Rien n'est demandé à l'installation.
const catalogForManifest = createCatalog(JSON.parse(await readFile(join(src, 'core', 'data', 'proxys-france.json'), 'utf8')));
manifest.optional_host_permissions = proxyPermissionOrigins(catalogForManifest.list.map(establishmentProxy));
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
// Nom et description du manifeste dans les deux langues (« default_locale » : fr), tirés des dictionnaires de l'interface.
for (const [lang, dictionary] of Object.entries(DICTIONARIES)) {
  const dir = join(extDir, '_locales', lang);
  await mkdir(dir, { recursive: true });
  const messages = { extName: { message: dictionary['manifest.name'] }, extDescription: { message: dictionary['manifest.description'] } };
  await writeFile(join(dir, 'messages.json'), `${JSON.stringify(messages, null, 2)}\n`);
}
await replaceTokens(join(extDir, 'popup.html'), { '%VERSION%': version });

const extFiles = await listFiles(extDir);
const zip = createZip(await Promise.all(extFiles.map(async (f) => ({ name: toPosix(relative(extDir, f)), data: await readFile(f) }))));
// L'extension ne doit contenir aucune mesure d'audience : on relit le zip et on refuse toute trace de GoatCounter.
const traces = trackingTraces(readZip(zip));
if (traces.length) {
  console.error(`✗ Zip refusé : trace de mesure d'audience dans ${traces.map((t) => `${t.name} (« ${t.match} »)`).join(', ')}.`);
  process.exit(1);
}
const zipPath = join(dist, `passe-partout-${version}.zip`);
await writeFile(zipPath, zip);

const kb = (n) => `${(n / 1024).toFixed(1)} Ko`;
console.log(`✓ Extension   : dist/extension/ (${extFiles.length} fichiers)`);
console.log(`✓ Zip du Store : ${toPosix(relative(root, zipPath))} (${kb((await stat(zipPath)).size)})`);
