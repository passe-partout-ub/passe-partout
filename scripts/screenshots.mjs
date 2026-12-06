/**
 * Visuels du Chrome Web Store, générés avec Chrome en mode headless à partir de la vraie interface :
 *   store/capture-1-liste.png, capture-2-lien-propre.png, capture-3-historique.png (1280×800),
 *   store/vignette-440x280.png (petite vignette promotionnelle), store/icone-128.png.
 * Usage : node scripts/build.mjs && node scripts/screenshots.mjs   (connexion Internet nécessaire)
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome } from './lib/chrome.mjs';
import { startStaticServer } from './lib/static-server.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'store');
const PORT = 8091;
const BASE = `http://localhost:${PORT}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Articles réels (voir tests/fixtures.js).
const MIXED_LIST = [
  // Référence sans DOI (style Vancouver) : retrouvée dans PubMed, avec son niveau de confiance.
  '1. Nelson JB, Blum MD, Cook WA. Retroperitoneal pulmonary sequestration: a rare congenital anomaly in a 71-year-old man. J Urol. 1994;152(6 Pt 2):2341-3.',
  '2. The Financial Burden of Localized and Metastatic Bladder Cancer. Eur Urol. 2025. doi:10.1016/j.eururo.2024.12.002.',
  '3. TYTOCARE home telemonitoring device after radical cystectomy. BJU Int. 2025. https://doi.org/10.1111/bju.16637',
  '4. Optimal candidates for active surveillance in NMIBC. World J Urol. 2024. PMID: 39739061',
  '5. https://pubmed.ncbi.nlm.nih.gov/39740108/',
].join('\n');
const PROXIED = 'https://onlinelibrary-wiley-com.docelec.u-bordeaux.fr/doi/full/10.1111/bju.16637?utm_source=newsletter';
const HISTORY = [
  { title: 'A Contemporary Estimate of Vasectomy Failure in the United States: Analysis of US Claims Data', doi: '10.1097/JU.0000000000004405', pmid: '39740108' },
  { title: 'The Financial Burden of Localized and Metastatic Bladder Cancer', doi: '10.1016/j.eururo.2024.12.002', pmid: '39730299' },
  { title: 'TYTOCARE™ home telemonitoring device after radical cystectomy to optimise postoperative outcomes', doi: '10.1111/bju.16637', pmid: '39725555' },
  { title: 'Identifying optimal candidates for active surveillance in low-grade intermediate-risk non-muscle invasive bladder cancer', doi: '10.1007/s00345-024-05417-z', pmid: '39739061' },
  { title: 'Retroperitoneal Pulmonary Sequestration: A Rare Congenital Anomaly in a 71-Year-Old Man', doi: '10.1016/s0022-5347(17)31673-7', pmid: '7966738' },
].map((e, i) => ({ ...e, url: `https://doi.org/${e.doi}`, at: new Date(Date.UTC(2026, 11, 2, 15 - i * 2, 10)).toISOString(), proxy: true, label: e.doi }));

// Réglages de démonstration : UB puis CNRS INSB (et Lorraine pour la capture de priorité).
const est = (...ids) => ({ version: 2, chosen: true, autoFallback: true, usedProxies: ids, proxies: ids.map((id) => ({ kind: 'establishment', id })) });

const SHOTS = [
  {
    file: 'capture-1-liste.png',
    scheme: 'light',
    title: 'Toute une liste de références, en un clic',
    points: ['DOI, PMID, liens PubMed et liens d’éditeurs, même mélangés', 'Références sans DOI retrouvées, avec un niveau de confiance', '« Tout ouvrir » via le proxy de votre établissement, « Avec… » pour un autre'],
    setup: { settings: est('u-bordeaux', 'cnrs-insb'), input: MIXED_LIST },
  },
  {
    file: 'capture-2-choix.png',
    scheme: 'light',
    title: 'Plus de 100 établissements français',
    points: ['Recherche par nom, ville ou sigle', 'Choix enregistré une fois pour toutes', 'Votre établissement manque ? Ajoutez son proxy'],
    setup: { settings: null },
  },
  {
    file: 'capture-3-priorite.png',
    scheme: 'dark',
    title: 'Plusieurs établissements, dans votre ordre',
    points: ['Un article s’ouvre d’abord avec le premier', 'Site non couvert ? Bascule vers le suivant (extension)', 'Thème clair ou sombre, comme Windows'],
    setup: { settings: est('u-bordeaux', 'cnrs-insb', 'univ-lorraine'), tab: 'settings' },
  },
  {
    file: 'capture-4-lien-propre.png',
    scheme: 'dark',
    title: 'Un lien propre à partager',
    points: ['Les liens déjà proxifiés s’ouvrent tels quels : jamais de double proxy', 'Le lien d’origine et le lien DOI, prêts à copier', 'Pour tous les proxys de la liste'],
    setup: { settings: est('u-bordeaux'), input: PROXIED },
  },
  {
    file: 'capture-5-historique.png',
    scheme: 'light',
    title: 'Vos 100 derniers articles',
    points: ['Rouvrir, avec le même établissement ou un autre', 'Export RIS ou identifiants pour votre gestionnaire de références', 'Historique sur votre ordinateur, ou rien du tout en mode fantôme'],
    setup: { settings: est('u-bordeaux', 'cnrs-insb'), tab: 'history' },
  },
];

async function captureUi(chrome, { scheme, setup }) {
  const page = await chrome.newPage({ width: 470, height: 900, deviceScaleFactor: 2 });
  await page.setColorScheme(scheme);
  await page.goto(BASE);
  await page.evaluate(`localStorage.setItem('passe-partout.history', ${JSON.stringify(JSON.stringify(HISTORY))}); 1`);
  await page.evaluate(setup.settings ? `localStorage.setItem('passe-partout.settings', ${JSON.stringify(JSON.stringify(setup.settings))}); 1` : `localStorage.removeItem('passe-partout.settings'); 1`);
  await page.goto(BASE);
  await page.evaluate(`document.body.className = 'popup'; 1`);
  if (setup.input) {
    await page.evaluate(`(() => { const ta = document.getElementById('input'); ta.value = ${JSON.stringify(setup.input)}; ta.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true })); return 1; })()`);
    await sleep(6000);
  }
  if (setup.tab) await page.evaluate(`document.getElementById('tab-${setup.tab}').click(); 1`);
  // Éléments propres à la version web, absents de la popup de l'extension : bouton d'installation,
  // rubriques « Mesure d'audience » (l'extension n'en a aucune) et conseils de navigation privée de la version web.
  await page.evaluate(
    `['btn-install', 'store-link', 'about-store', 'settings-extra', 'ghost-settings'].forEach((id) => document.getElementById(id)?.style.setProperty('display', 'none', 'important'));
     document.getElementById('ghost-settings').previousElementSibling.style.setProperty('display', 'none', 'important');
     document.getElementById('input').style.height = '92px';
     document.activeElement?.blur(); 1`,
  );
  await sleep(400);
  const box = await page.evaluate(`(() => { const r = document.getElementById('app').getBoundingClientRect(); return { x: 0, y: 0, width: Math.ceil(r.width), height: Math.min(Math.ceil(r.height), 690) }; })()`);
  const png = await page.screenshot({ clip: { ...box, scale: 1 } });
  await page.close();
  return { png, width: box.width, height: box.height };
}

function composeHtml({ title, points, scheme }, ui) {
  const dark = scheme === 'dark';
  const icon = `data:image/png;base64,${ICON.toString('base64')}`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;width:1280px;height:800px;overflow:hidden;font-family:"Segoe UI",system-ui,sans-serif}
    body{background:${dark ? 'linear-gradient(135deg,#0f2540,#1d4e89)' : 'linear-gradient(135deg,#e9f0f9,#c9dbf0)'};display:flex;align-items:center;gap:56px;padding:0 72px;box-sizing:border-box;color:${dark ? '#fff' : '#10263f'}}
    .text{flex:1}
    .brand{display:flex;align-items:center;gap:12px;font-size:24px;font-weight:600;margin-bottom:28px}
    .brand img{width:44px;height:44px;border-radius:9px}
    h1{font-size:44px;line-height:1.15;margin:0 0 26px;font-weight:700}
    ul{margin:0;padding:0;list-style:none;font-size:21px;line-height:1.45}
    li{margin:0 0 14px;padding-left:30px;position:relative}
    li:before{content:"";position:absolute;left:4px;top:11px;width:10px;height:10px;border-radius:50%;background:${dark ? '#8ab4f8' : '#1d4e89'}}
    .note{margin-top:34px;font-size:15px;opacity:.75}
    .ui{width:${ui.width}px;border-radius:14px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,${dark ? '.55' : '.22'});flex:none;background:${dark ? '#16191d' : '#fff'}}
    .ui img{display:block;width:${ui.width}px}
  </style></head><body>
    <div class="text">
      <div class="brand"><img src="${icon}" alt="">Passe-Partout</div>
      <h1>${title}</h1>
      <ul>${points.map((p) => `<li>${p}</li>`).join('')}</ul>
      <div class="note">Outil non officiel, sans lien avec les établissements cités.</div>
    </div>
    <div class="ui"><img src="data:image/png;base64,${ui.png.toString('base64')}" alt=""></div>
  </body></html>`;
}

const PROMO_HTML = () => `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:440px;height:280px;overflow:hidden;font-family:"Segoe UI",system-ui,sans-serif}
  body{background:linear-gradient(135deg,#1b50ae,#123a80);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center}
  img{width:96px;height:96px;filter:drop-shadow(0 6px 14px rgba(0,0,0,.45))}
  .name{font-size:34px;font-weight:700}
  .tag{font-size:17px;opacity:.92;padding:0 24px}
</style></head><body>
  <img src="data:image/png;base64,${ICON_512.toString('base64')}" alt="">
  <div class="name">Passe-Partout</div>
  <div class="tag">Vos articles via le proxy de votre établissement</div>
</body></html>`;

const ICON = await readFile(join(root, 'assets', 'icons', 'icon-128.png'));
const ICON_512 = await readFile(join(root, 'assets', 'icons', 'icon-512.png'));

await mkdir(out, { recursive: true });
// Les anciennes captures (autres noms) sont retirées.
for (const f of (await import('node:fs')).readdirSync(out)) if (/^capture-.*.png$/.test(f)) (await import('node:fs')).rmSync(join(out, f));
const server = await startStaticServer(join(root, 'docs'), PORT);
const chrome = await launchChrome();
try {
  for (const shot of SHOTS) {
    const ui = await captureUi(chrome, shot);
    const page = await chrome.newPage({ width: 1280, height: 800 });
    await page.goto(`data:text/html;charset=utf-8,${encodeURIComponent(composeHtml(shot, { ...ui, width: Math.round(ui.width), png: ui.png }))}`);
    await writeFile(join(out, shot.file), await page.screenshot());
    await page.close();
    console.log(`✓ store/${shot.file}`);
  }

  const promo = await chrome.newPage({ width: 440, height: 280 });
  await promo.goto(`data:text/html;charset=utf-8,${encodeURIComponent(PROMO_HTML())}`);
  await writeFile(join(out, 'vignette-440x280.png'), await promo.screenshot());
  await promo.close();
  console.log('✓ store/vignette-440x280.png');

  // Icône du Store : 128×128, dessin de 96×96 centré (produite par scripts/icons.mjs).
  await writeFile(join(out, 'icone-128.png'), await readFile(join(root, 'assets', 'icons', 'store-128.png')));
  console.log('✓ store/icone-128.png');
} finally {
  await chrome.close();
  server.close();
}
