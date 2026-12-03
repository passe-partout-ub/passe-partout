/**
 * PDF de la page Info, imprimé par Chrome à partir de docs/info.html (donc après « npm run build »).
 * Écrit src/web/Passe-Partout-info.pdf, qui est la source, et sa copie dans docs/.
 * À relancer après chaque modification de src/web/info.html ou src/web/info.css :
 *   npm run build && npm run info-pdf
 * Mise en page A4 et numéros de page : règles @media print de src/web/info.css.
 */
import { existsSync } from 'node:fs';
import { copyFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome } from './lib/chrome.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const page = join(root, 'docs', 'info.html');
const target = join(root, 'src', 'web', 'Passe-Partout-info.pdf');

if (!existsSync(page)) {
  console.error('docs/info.html introuvable : lancez d’abord « npm run build ».');
  process.exit(1);
}

const chrome = await launchChrome();
try {
  const tab = await chrome.newPage({ width: 900, height: 1200 });
  await tab.goto(pathToFileURL(page).href);
  await tab.evaluate('document.fonts.ready.then(() => true)');
  const { data } = await tab.send('Page.printToPDF', {
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: false,
    generateTaggedPDF: true,
    generateDocumentOutline: true,
  });
  await writeFile(target, Buffer.from(data, 'base64'));
  await copyFile(target, join(root, 'docs', 'Passe-Partout-info.pdf'));
  console.log('✓ PDF de la page Info : src/web/Passe-Partout-info.pdf (copié dans docs/)');
} finally {
  await chrome.close();
}
