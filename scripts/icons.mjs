/**
 * Génère les icônes PNG avec Chrome en mode headless.
 *   - Clé (assets/icon-16.svg, assets/icon.svg) : 16 et 32 px, nettes dans la barre d'outils et l'onglet.
 *   - Logo (assets/logo-source.jpg) : 48, 64, 128, 192, 512 px, icône « maskable » et icône du Store.
 *     Le fond blanc autour du carré bleu est retiré : les coins deviennent transparents.
 * Usage : node scripts/icons.mjs   (les PNG produits sont versionnés dans assets/icons/)
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome } from './lib/chrome.mjs';
import { startStaticServer } from './lib/static-server.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'assets');
const out = join(assets, 'icons');
const PORT = 8092;
const ORIGIN = `http://localhost:${PORT}/`;

const KEY_JOBS = [
  { svg: 'icon-16.svg', size: 16, file: 'icon-16.png' },
  { svg: 'icon.svg', size: 32, file: 'icon-32.png' },
];

// margin : marge transparente autour du carré bleu, en fraction de la taille.
const LOGO_JOBS = [
  { size: 48, file: 'icon-48.png', margin: 0.03 },
  { size: 64, file: 'logo-64.png', margin: 0 },
  { size: 128, file: 'icon-128.png', margin: 0.03 },
  { size: 192, file: 'icon-192.png', margin: 0.03 },
  { size: 512, file: 'icon-512.png', margin: 0.03 },
  // Icône du Chrome Web Store : dessin de 96 px centré dans 128 px (recommandation Google).
  { size: 128, file: 'store-128.png', margin: 16 / 128 },
  // Icône « maskable » (PWA) : fond bleu plein, logo réduit dans la zone de sécurité centrale.
  { size: 512, file: 'icon-maskable-512.png', margin: 0.18, fill: true },
];

/** Mesure, dans la page, le carré bleu de l'image source : bords, rayon des coins, couleur. */
const MEASURE = `(async () => {
  const img = new Image();
  img.src = '/logo-source.jpg';
  await img.decode();
  const W = img.naturalWidth, H = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, W, H).data;
  const px = (x, y) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  const isBlue = ([r, , b]) => b > 120 && r < 110 && b - r > 60;
  const mid = Math.round(H * 0.35), col = Math.round(W * 0.75);
  let left = 0; while (left < W / 2 && !isBlue(px(left, mid))) left++;
  let right = W - 1; while (right > W / 2 && !isBlue(px(right, mid))) right--;
  let top = 0; while (top < H / 2 && !isBlue(px(col, top))) top++;
  const bottom = H - 1 - top;
  let radius = 0;
  for (const depth of [6, 20, 50, 120]) {
    const y = top + depth;
    let x = 0; while (x < W / 2 && !isBlue(px(x, y))) x++;
    let xr = W - 1; while (xr > W / 2 && !isBlue(px(xr, y))) xr--;
    for (const o of [x - left, right - xr]) {
      if (o > 0) radius = Math.max(radius, o + depth + Math.sqrt(2 * o * depth));
    }
  }
  let sum = [0, 0, 0], n = 0;
  for (let y = Math.round(H * 0.3); y < H * 0.3 + 20; y++) for (let x = Math.round(W * 0.85); x < W * 0.85 + 20; x++) {
    const p = px(x, y); sum = sum.map((s, i) => s + p[i]); n++;
  }
  const blue = '#' + sum.map((s) => Math.round(s / n).toString(16).padStart(2, '0')).join('');
  return { W, H, left, right, top, bottom, radius, blue };
})()`;

function logoHtml(m, { size, margin, fill }) {
  const inset = Math.round((m.right - m.left) * 0.012); // on coupe un peu à l'intérieur du bleu
  const side = m.right - m.left + 1 - 2 * inset;
  const box = Math.round(size * (1 - 2 * margin));
  const offset = (size - box) / 2;
  const k = box / side;
  const radius = Math.max(0, (m.radius * 1.08 - inset) * k);
  return `<style>html,body{margin:0;background:${fill ? m.blue : 'transparent'};width:${size}px;height:${size}px;overflow:hidden}
    .box{position:absolute;left:${offset}px;top:${offset}px;width:${box}px;height:${box}px;border-radius:${radius}px;overflow:hidden}
    .box img{position:absolute;left:${-(m.left + inset) * k}px;top:${-(m.top + inset) * k}px;width:${m.W * k}px;height:${m.H * k}px}</style>
    <div class="box"><img src="/logo-source.jpg" alt=""></div>`;
}

await mkdir(out, { recursive: true });
const server = await startStaticServer(assets, PORT);
const chrome = await launchChrome();
try {
  for (const job of KEY_JOBS) {
    const svg = (await readFile(join(assets, job.svg), 'utf8')).replace('<svg ', `<svg width="${job.size}" height="${job.size}" `);
    const html = `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${svg}</body></html>`;
    const page = await chrome.newPage({ width: job.size, height: job.size });
    await page.goto(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    await writeFile(join(out, job.file), await page.screenshot({ transparent: true }));
    await page.close();
    console.log(`✓ ${job.file} (clé)`);
  }

  const probe = await chrome.newPage({ width: 100, height: 100 });
  await probe.goto(ORIGIN);
  const m = await probe.evaluate(MEASURE);
  await probe.close();
  console.log(`  carré bleu : x ${m.left}–${m.right}, y ${m.top}–${m.bottom}, rayon ≈ ${Math.round(m.radius)} px, couleur ${m.blue}`);

  for (const job of LOGO_JOBS) {
    const page = await chrome.newPage({ width: job.size, height: job.size });
    await page.goto(ORIGIN);
    await page.evaluate(`(async () => { document.documentElement.innerHTML = ${JSON.stringify(logoHtml(m, job))}; await document.querySelector('img').decode(); return 1; })()`);
    await writeFile(join(out, job.file), await page.screenshot({ transparent: !job.fill }));
    await page.close();
    console.log(`✓ ${job.file} (logo)`);
  }
} finally {
  await chrome.close();
  server.close();
}
