/**
 * Génère les icônes PNG à partir des SVG de assets/ avec Chrome en mode headless.
 * Usage : npm run icons   (les PNG produits sont versionnés dans assets/icons/)
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome } from './lib/chrome.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets', 'icons');

const JOBS = [
  { svg: 'icon-16.svg', size: 16, file: 'icon-16.png' },
  { svg: 'icon.svg', size: 32, file: 'icon-32.png' },
  { svg: 'icon.svg', size: 48, file: 'icon-48.png' },
  { svg: 'icon.svg', size: 128, file: 'icon-128.png' },
  { svg: 'icon.svg', size: 192, file: 'icon-192.png' },
  { svg: 'icon.svg', size: 512, file: 'icon-512.png' },
  { svg: 'icon-maskable.svg', size: 512, file: 'icon-maskable-512.png' },
];

await mkdir(out, { recursive: true });
const chrome = await launchChrome();
try {
  for (const job of JOBS) {
    const svg = await readFile(join(root, 'assets', job.svg), 'utf8');
    const sized = svg.replace('<svg ', `<svg width="${job.size}" height="${job.size}" `);
    const html = `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${sized}</body></html>`;
    const page = await chrome.newPage({ width: job.size, height: job.size });
    await page.goto(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const png = await page.screenshot({ transparent: true });
    await writeFile(join(out, job.file), png);
    await page.close();
    console.log(`✓ ${job.file}`);
  }
} finally {
  await chrome.close();
}
