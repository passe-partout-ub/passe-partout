/**
 * Outillage des tests de bout en bout : Chrome sans interface (scripts/lib/chrome.mjs, aucune dépendance),
 * la version web construite (docs/) servie en local, et un réseau entièrement simulé :
 *   - aucun nom de domaine extérieur n'est résolu : rien ne sort de l'ordinateur ;
 *   - les appels aux API reçoivent les réponses de tests/e2e/mocks.js ;
 *   - les onglets ouverts et les départs vers une autre page sont relevés (leur adresse), jamais suivis ;
 *   - chaque test a son propre contexte de navigation : stockage vierge, comme une première visite.
 *   - le presse-papiers de l'ordinateur n'est ni lu ni modifié : ce que la page copie est relevé dans window.__copied.
 * Les clics et la touche Entrée sont de vrais événements d'entrée : Chrome les traite comme ceux d'une personne.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launchChrome } from '../../scripts/lib/chrome.mjs';
import { startStaticServer } from '../../scripts/lib/static-server.mjs';
import { respond } from './mocks.js';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** Chemin de Chrome, ou null : sans Chrome, les tests de bout en bout sont sautés. */
export const CHROME = findChrome();
// Sur la machine d'intégration continue, Chrome doit être là : les tests ne sont jamais sautés en silence.
if (!CHROME && process.env.CI) throw new Error('Chrome introuvable : les tests de bout en bout ne peuvent pas tourner.');
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const PREFIX = 'passe-partout.';
/** Réglages enregistrés : établissements choisis, dans l'ordre. */
export const settingsFor = (...ids) => ({ version: 2, chosen: true, autoFallback: false, usedProxies: ids, declinedLinks: [], proxies: ids.map((id) => ({ kind: 'establishment', id })) });

/** Branche le réseau simulé sur une page : ce qui reste sur le site local passe, le reste reçoit une réponse de mocks.js. */
async function simulateNetwork(page, isLocal) {
  const external = [];
  await page.send('Fetch.enable', { patterns: [{ urlPattern: 'http://*' }, { urlPattern: 'https://*' }] });
  page.on('Fetch.requestPaused', (params) => {
    const { url } = params.request;
    if (isLocal(url)) {
      page.send('Fetch.continueRequest', { requestId: params.requestId }).catch(() => {});
      return;
    }
    external.push({ url, type: params.resourceType });
    const reply = respond(url, params.resourceType);
    page
      .send('Fetch.fulfillRequest', {
        requestId: params.requestId,
        responseCode: reply.status,
        responseHeaders: [
          { name: 'Content-Type', value: reply.type },
          { name: 'Access-Control-Allow-Origin', value: '*' },
        ],
        body: Buffer.from(reply.body).toString('base64'),
      })
      .catch(() => {});
  });
  return external;
}

/**
 * Langue du navigateur vue par une page (navigator.language, formats de date). Les tests la fixent : l'interface suit
 * la langue du navigateur, et celle de la machine qui lance les tests ne doit rien changer (français par défaut).
 */
async function setBrowserLanguage(page, lang) {
  const userAgent = await page.evaluate('navigator.userAgent');
  await page.send('Network.setUserAgentOverride', { userAgent, acceptLanguage: lang });
  await page.send('Emulation.setLocaleOverride', { locale: lang }).catch(() => {});
}

/** Presse-papiers simulé dans la page : vide à la lecture ; chaque copie s'ajoute à window.__copied. */
const FAKE_CLIPBOARD = `(() => {
  const copied = [];
  Object.defineProperty(window, '__copied', { value: copied });
  const fake = { writeText: async (text) => { copied.push(String(text)); }, readText: async () => '' };
  try { Object.defineProperty(navigator, 'clipboard', { value: fake, configurable: true }); } catch { /* sans importance */ }
})();`;

/** Gestes et lectures communs à une page de l'application (version web ou fenêtre de l'extension). */
function drive(page) {
  const evaluate = (expression) => page.evaluate(expression);
  // Un onglet ouvert par la page passe devant elle : on y revient avant chaque geste, comme le ferait une personne
  // (une page en arrière-plan ne se redessine pas).
  const front = () => page.send('Page.bringToFront').catch(() => {});
  /** Attend qu'une expression devienne vraie dans la page ; rend sa valeur. */
  async function wait(expression, { timeout = 10000, label = expression } = {}) {
    const deadline = Date.now() + timeout;
    for (;;) {
      const value = await evaluate(expression).catch(() => null);
      if (value) return value;
      if (Date.now() > deadline) throw new Error(`Délai dépassé en attendant : ${label}`);
      await sleep(40);
    }
  }
  /** Vrai clic de souris au centre de l'élément (sélecteur CSS). */
  async function click(selector) {
    await front();
    const box = await wait(
      `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el || !el.getClientRects().length || el.disabled) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`,
      { label: `élément cliquable ${selector}` },
    );
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  }
  /** Clic sur le premier bouton (ou lien, ou résumé) visible qui porte exactement ce texte, dans la zone donnée. */
  async function clickText(text, within = 'body') {
    const marker = `e2e-${Math.random().toString(36).slice(2)}`;
    await wait(
      `(() => { const el = [...document.querySelectorAll(${JSON.stringify(`${within} button, ${within} a, ${within} summary`)})].find((b) => b.textContent.trim() === ${JSON.stringify(text)} && b.getClientRects().length && !b.disabled); if (!el) return false; el.setAttribute('data-e2e', ${JSON.stringify(marker)}); return true; })()`,
      { label: `bouton « ${text} »` },
    );
    await click(`[data-e2e="${marker}"]`);
  }
  /** Colle un texte dans la zone de saisie (comme Ctrl+V). */
  async function paste(text) {
    await front();
    await wait(`!!document.querySelector('#input') && !document.querySelector('#main-ui').hidden`, { label: 'zone de saisie' });
    await evaluate(`(() => { const ta = document.querySelector('#input'); ta.focus(); ta.value = ${JSON.stringify(text)}; ta.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true })); })()`);
  }
  /** Vraie touche Entrée, la zone de saisie ayant le focus. */
  async function enter() {
    await front();
    await evaluate(`document.querySelector('#input').focus()`);
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
    await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
  }
  /** Lignes du résultat : étiquette, titre, statut, boutons. */
  const rows = () =>
    evaluate(`[...document.querySelectorAll('#result > ul.items > li')].map((li) => ({
      badge: li.querySelector('.badge')?.textContent ?? '',
      title: li.querySelector('.item-title')?.textContent ?? '',
      status: li.querySelector('.item-status')?.textContent ?? '',
      buttons: [...li.querySelectorAll('.item-actions > button, .item-actions > details > summary')].map((b) => b.textContent),
    }))`);
  /** Attend que toutes les lignes aient fini leur recherche. */
  const settled = (count) =>
    wait(`(() => { const rows = [...document.querySelectorAll('#result > ul.items > li')]; return rows.length === ${count} && rows.every((li) => !li.classList.contains('status-pending') && !/Recherche…/.test(li.querySelector('.item-status')?.textContent ?? '')); })()`, {
      label: `${count} ligne(s) prête(s)`,
    });
  const text = (selector) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); return el && !el.hidden && el.getClientRects().length ? el.innerText.replace(/\\s+/g, ' ').trim() : null; })()`);
  const visible = (selector) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); return !!el && !el.hidden && el.getClientRects().length > 0; })()`);
  return { evaluate, wait, click, clickText, paste, enter, rows, settled, text, visible, front };
}

/** Attend que le nombre d'onglets ouverts atteigne count (0 : on laisse un instant pour vérifier qu'aucun ne s'ouvre). */
async function waitTabs(opened, count, timeout = 10000) {
  if (count === 0) {
    await sleep(400);
    return opened();
  }
  const deadline = Date.now() + timeout;
  while (opened().length < count) {
    if (Date.now() > deadline) throw new Error(`Délai dépassé : ${opened().length} onglet(s) ouvert(s) sur ${count} attendu(s)`);
    await sleep(40);
  }
  await sleep(150); // un onglet de trop aurait le temps d'apparaître
  return opened();
}

/** Démarre le site local et Chrome. extensions : pour charger aussi l'extension non empaquetée (dist/extension). */
export async function startSuite({ extensions = false } = {}) {
  const server = await startStaticServer(join(ROOT, 'docs'), 0);
  const base = `http://localhost:${server.address().port}/`;
  const browser = await launchChrome({
    extensions,
    args: [
      // Un clic peut ouvrir plusieurs onglets (« Tout ouvrir »), comme après l'autorisation des pop-ups.
      '--disable-popup-blocking',
      // Langue du navigateur : français (menus et bulles de l'extension), quelle que soit la machine.
      '--lang=fr-FR',
      // Aucun nom de domaine extérieur n'est résolu : même sans réponse simulée, rien ne sort de l'ordinateur.
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
    ],
  });
  // Onglets ouverts par les pages (window.open, chrome.tabs.create) : on relève leur adresse.
  const tabs = new Map(); // targetId → { url, contextId, opener }
  await browser.send('Target.setDiscoverTargets', { discover: true });
  const note = ({ targetInfo: t }) => {
    if (t.type !== 'page') return;
    tabs.set(t.targetId, { url: t.url, contextId: t.browserContextId, opener: t.openerId ?? tabs.get(t.targetId)?.opener ?? null });
  };
  browser.on('Target.targetCreated', note);
  browser.on('Target.targetInfoChanged', note);
  const openedBy = (filter) => [...tabs.entries()].filter(([id, tab]) => filter(id, tab) && /^https?:/.test(tab.url)).map(([, tab]) => tab.url);

  /**
   * Ouvre la version web dans un contexte vierge.
   * settings, history, sites, ghost : ce qui est déjà enregistré dans le navigateur ; audience : faux pour désactiver la mesure ;
   * touch : écran tactile de téléphone ; lang : langue du navigateur (« fr-FR » par défaut).
   */
  async function app({ path = '', settings = null, history = null, sites = null, ghost = false, audience = true, width = 1000, height = 900, touch = false, ready = true, lang = 'fr-FR' } = {}) {
    const context = await browser.newContext();
    const page = await browser.newPage({ width, height, contextId: context.id });
    await setBrowserLanguage(page, lang);
    if (touch) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    }
    const external = await simulateNetwork(page, (url) => url.startsWith(base));
    await page.addInitScript(FAKE_CLIPBOARD);
    const stored = { settings, history, sites, ghost: ghost || null };
    const seed = Object.entries(stored)
      .filter(([, value]) => value != null)
      .map(([key, value]) => `localStorage.setItem(${JSON.stringify(PREFIX + key)}, ${JSON.stringify(JSON.stringify(value))});`);
    if (!audience) seed.push(`localStorage.setItem(${JSON.stringify(`${PREFIX}audience`)}, 'off');`);
    // Une seule fois, avant le premier chargement : un rechargement garde ce que l'application a enregistré.
    if (seed.length) await page.addInitScript(`if (!sessionStorage.getItem('e2e-seed')) { sessionStorage.setItem('e2e-seed', '1'); ${seed.join(' ')} }`);
    const errors = [];
    page.on('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text ?? 'erreur'));
    await page.goto(base + path);
    const helpers = drive(page);
    // ready : faux quand la page part aussitôt ailleurs (lien « ?url= ») ; il n'y a alors pas d'interface à attendre.
    if (ready) await helpers.wait(`!document.querySelector('#main-ui').hidden || !document.querySelector('#panel-choose').hidden`, { label: 'application affichée' });
    const opened = () => openedBy((id, tab) => tab.contextId === context.id && id !== page.targetId);
    return {
      ...helpers,
      page,
      base,
      /** Requêtes qui ont quitté le site local : [{ url, type }] (type « Document » : un départ de la page). */
      external,
      /** Adresses des onglets ouverts par cette page, à cet instant. */
      opened,
      /** Attend que la page ait ouvert ce nombre d'onglets, puis rend leurs adresses. */
      tabs: (count) => waitTabs(opened, count),
      /** Textes copiés par la page depuis son chargement (le presse-papiers de l'ordinateur n'est pas touché). */
      copied: () => helpers.evaluate('window.__copied'),
      /** Valeur enregistrée dans le navigateur (réglages, historique…). */
      stored: (key) => helpers.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(PREFIX + key)}) ?? 'null')`),
      errors,
      reload: () => page.goto(base + path),
      close: async () => {
        await page.close().catch(() => {});
        await context.dispose();
      },
    };
  }

  let extensionId = null; // l'extension n'est chargée qu'une fois par suite
  /**
   * Service worker de l'extension, prêt à l'emploi. Sa cible apparaît avant que Chrome y ait installé les API de
   * l'extension : on attend qu'elles répondent (sinon « chrome is not defined », selon la vitesse de la machine).
   */
  async function extensionWorker() {
    if (!extensionId) extensionId = await browser.loadExtension(join(ROOT, 'dist', 'extension'));
    for (let i = 0; i < 150; i += 1) {
      const target = (await browser.targets()).find((t) => t.type === 'service_worker' && t.url.includes(extensionId));
      const sw = target ? await browser.attach(target.targetId).catch(() => null) : null;
      if (sw && (await sw.evaluate(`typeof chrome === 'object' && !!chrome.storage && !!chrome.storage.session`).catch(() => false))) return { id: extensionId, sw };
      await sleep(100);
    }
    throw new Error('Le service worker de l’extension n’a pas démarré.');
  }

  /**
   * Charge l'extension construite et ouvre sa fenêtre (popup.html) dans un onglet.
   * pending : texte transmis par le clic droit (« Ouvrir la sélection ») à la petite fenêtre (path « popup.html?mode=window »).
   * keep : la fenêtre est rouverte comme le ferait un clic sur l'icône, sans vider ce que l'extension a enregistré.
   */
  async function extensionPopup({ settings, path = 'popup.html', pending = null, keep = false } = {}) {
    const { id, sw } = await extensionWorker();
    // On enregistre les réglages dans le service worker, comme après le choix de l'établissement.
    if (!keep) await sw.evaluate(`Promise.all([chrome.storage.local.clear(), chrome.storage.session.clear()]).then(() => true)`);
    if (settings) await sw.evaluate(`chrome.storage.sync.set({ settings: ${JSON.stringify(settings)} }).then(() => true)`);
    if (pending) await sw.evaluate(`chrome.storage.session.set({ pendingInput: ${JSON.stringify(pending)} }).then(() => true)`);
    const known = new Set(tabs.keys());
    const page = await browser.newPage({ width: 520, height: 700 });
    known.add(page.targetId);
    await setBrowserLanguage(page, 'fr-FR');
    const external = await simulateNetwork(page, (url) => url.startsWith('chrome-extension://'));
    await page.addInitScript(FAKE_CLIPBOARD);
    const errors = [];
    page.on('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text ?? 'erreur'));
    await page.goto(`chrome-extension://${id}/${path}`);
    const helpers = drive(page);
    await helpers.wait(`!!document.querySelector('#main-ui') && (!document.querySelector('#main-ui').hidden || !document.querySelector('#panel-choose').hidden)`, { label: 'fenêtre de l’extension affichée' });
    return {
      ...helpers,
      page,
      id,
      worker: sw,
      external,
      /** Adresses des onglets ouverts depuis la fenêtre de l'extension. */
      opened: () => openedBy((targetId) => !known.has(targetId)),
      tabs: (count) => waitTabs(() => openedBy((targetId) => !known.has(targetId)), count),
      errors,
      close: () => page.close().catch(() => {}),
    };
  }

  /**
   * Ouvre une page dans un onglet, puis la fenêtre de l'extension comme le ferait un clic sur son icône : Chrome lui
   * accorde alors l'accès à cet onglet (« activeTab »), et elle peut y lire les balises de la page.
   * url : adresse de la page (site local) ; settings, sites : ce que l'extension a déjà enregistré.
   * Rend la fenêtre (gestes et lectures habituels) et « tab », la page de l'onglet.
   */
  async function extensionAction({ settings, url, sites = null } = {}) {
    const { id, sw } = await extensionWorker();
    await sw.evaluate(`Promise.all([chrome.storage.local.clear(), chrome.storage.session.clear()]).then(() => true)`);
    if (settings) await sw.evaluate(`chrome.storage.sync.set({ settings: ${JSON.stringify(settings)} }).then(() => true)`);
    if (sites) await sw.evaluate(`chrome.storage.local.set({ sites: ${JSON.stringify(sites)} }).then(() => true)`);
    const known = new Set(tabs.keys());
    const tab = await browser.newPage({ width: 900, height: 700 });
    known.add(tab.targetId);
    const origin = new URL(url).origin;
    const tabExternal = await simulateNetwork(tab, (address) => address.startsWith(origin));
    await tab.goto(url);
    // Le « clic sur l'icône » vise la cible « onglet » de la page (et non la page elle-même).
    const { targetInfos } = await browser.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }] });
    const tabTarget = targetInfos.find((t) => t.type === 'tab' && t.url === url);
    if (!tabTarget) throw new Error(`Onglet introuvable : ${url}`);
    const before = new Set((await browser.targets()).map((t) => t.targetId));
    await browser.send('Extensions.triggerAction', { id, targetId: tabTarget.targetId });
    let target = null;
    for (let i = 0; i < 100 && !target; i += 1) {
      target = (await browser.targets()).find((t) => !before.has(t.targetId) && t.url.startsWith(`chrome-extension://${id}/popup.html`));
      if (!target) await sleep(50);
    }
    if (!target) throw new Error('La fenêtre de l’extension ne s’est pas ouverte.');
    known.add(target.targetId);
    const page = await browser.attach(target.targetId);
    // Réseau et presse-papiers simulés, puis rechargement : la fenêtre repart avec eux, toujours ouverte sur le même onglet.
    await page.send('Page.enable');
    await setBrowserLanguage(page, 'fr-FR');
    const external = await simulateNetwork(page, (address) => address.startsWith('chrome-extension://'));
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_CLIPBOARD });
    const errors = [];
    page.on('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text ?? 'erreur'));
    await page.send('Page.reload');
    const helpers = drive(page);
    await helpers.wait(`!!window.__copied && !!document.querySelector('#main-ui') && !document.querySelector('#main-ui').hidden`, { label: 'fenêtre de l’extension affichée' });
    return {
      ...helpers,
      page,
      /** La page de l'onglet sur lequel la fenêtre s'est ouverte, et ses requêtes vers l'extérieur. */
      tab,
      tabExternal,
      id,
      worker: sw,
      external,
      copied: () => helpers.evaluate('window.__copied'),
      opened: () => openedBy((targetId) => !known.has(targetId)),
      tabs: (count) => waitTabs(() => openedBy((targetId) => !known.has(targetId)), count),
      errors,
      close: async () => {
        await browser.send('Target.closeTarget', { targetId: page.targetId }).catch(() => {});
        await tab.close().catch(() => {});
      },
    };
  }

  async function close() {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }

  return { base, browser, app, extensionPopup, extensionAction, close };
}
