/**
 * Service worker de l'extension : menus du clic droit.
 *   - lien      → « Ouvrir via Passe-Partout »
 *   - page      → « Rouvrir cette page via Passe-Partout » (même onglet)
 *   - sélection → « Ouvrir la sélection via Passe-Partout »
 *   - page ou lien proxifié → « Copier le lien sans proxy »
 * Les chemins d'import sont ceux du dossier construit (dist/extension).
 */
import {
  activeProxy,
  addToHistory,
  cleanProxiedUrl,
  createResolver,
  makeEntry,
  normalizeSettings,
  parseInput,
  proxyUrlPatterns,
  sanitizeHistory,
  targetUrl,
  toUrl,
} from './core/index.js';

const MENU = {
  openLink: 'pp-open-link',
  reopenPage: 'pp-reopen-page',
  openSelection: 'pp-open-selection',
  cleanPage: 'pp-clean-page',
  cleanLink: 'pp-clean-link',
};

const resolver = createResolver();

async function loadSettings() {
  const { settings } = await chrome.storage.sync.get('settings');
  return normalizeSettings(settings);
}

async function recordHistory(entries) {
  const { history } = await chrome.storage.local.get('history');
  await chrome.storage.local.set({ history: addToHistory(sanitizeHistory(history), entries) });
}

// ---------- Menus ----------

function createMenu(props) {
  return new Promise((resolve) => {
    try {
      chrome.contextMenus.create(props, () => {
        if (chrome.runtime.lastError) console.warn('Menu', props.id, chrome.runtime.lastError.message);
        resolve(!chrome.runtime.lastError);
      });
    } catch (error) {
      console.warn('Menu', props.id, error);
      resolve(false);
    }
  });
}

async function buildMenus() {
  const settings = await loadSettings();
  await chrome.contextMenus.removeAll();
  await createMenu({ id: MENU.openLink, title: 'Ouvrir via Passe-Partout', contexts: ['link'] });
  await createMenu({ id: MENU.reopenPage, title: 'Rouvrir cette page via Passe-Partout', contexts: ['page'] });
  await createMenu({ id: MENU.openSelection, title: 'Ouvrir la sélection via Passe-Partout', contexts: ['selection'] });
  // « Copier le lien sans proxy » n'apparaît que sur les pages et liens déjà proxifiés.
  const patterns = proxyUrlPatterns(settings.proxies);
  const fallback = patterns.filter((p) => !p.includes('?'));
  if (!(await createMenu({ id: MENU.cleanPage, title: 'Copier le lien sans proxy', contexts: ['page'], documentUrlPatterns: patterns }))) {
    await createMenu({ id: MENU.cleanPage, title: 'Copier le lien sans proxy', contexts: ['page'], documentUrlPatterns: fallback });
  }
  if (!(await createMenu({ id: MENU.cleanLink, title: 'Copier le lien sans proxy', contexts: ['link'], targetUrlPatterns: patterns }))) {
    await createMenu({ id: MENU.cleanLink, title: 'Copier le lien sans proxy', contexts: ['link'], targetUrlPatterns: fallback });
  }
}

let menuQueue = Promise.resolve();
function rebuildMenus() {
  menuQueue = menuQueue.then(buildMenus).catch((error) => console.error('Menus', error));
  return menuQueue;
}

chrome.runtime.onInstalled.addListener(rebuildMenus);
chrome.runtime.onStartup.addListener(rebuildMenus);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.settings) rebuildMenus();
});

// ---------- Badge : petit retour visuel sur l'icône ----------

const badgeTimers = new Map();

async function flash(tab, text, title, ms = 3500) {
  const target = tab?.id != null ? { tabId: tab.id } : {};
  const error = text === '!' || text === '?';
  await chrome.action.setBadgeBackgroundColor({ ...target, color: error ? '#b3261e' : '#1d4e89' });
  await chrome.action.setBadgeText({ ...target, text });
  await chrome.action.setTitle({ ...target, title });
  clearTimeout(badgeTimers.get(tab?.id));
  if (ms) badgeTimers.set(tab?.id, setTimeout(() => clearBadge(tab), ms));
}

function clearBadge(tab) {
  const target = tab?.id != null ? { tabId: tab.id } : {};
  chrome.action.setBadgeText({ ...target, text: '' }).catch(() => {});
  chrome.action.setTitle({ ...target, title: 'Passe-Partout' }).catch(() => {});
}

// ---------- Copie dans le presse-papiers (document « offscreen ») ----------

let creatingOffscreen = null;

async function ensureOffscreen() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (contexts.length) return;
  creatingOffscreen ??= chrome.offscreen
    .createDocument({ url: 'offscreen.html', reasons: ['CLIPBOARD'], justification: 'Copier le lien sans proxy dans le presse-papiers.' })
    .finally(() => {
      creatingOffscreen = null;
    });
  await creatingOffscreen;
}

async function copyText(text) {
  // Chrome 157 et suivants : copie directe depuis le service worker.
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Sinon, document offscreen ci-dessous.
    }
  }
  await ensureOffscreen();
  return chrome.runtime.sendMessage({ target: 'offscreen', type: 'copy', text });
}

// ---------- Actions ----------

async function openItem(item, tab, settings, where) {
  await flash(tab, '…', 'Passe-Partout : recherche de l’article…', 0);
  const [res] = await Promise.all(resolver.resolveItems([item]));
  const url = targetUrl(res, activeProxy(settings), settings.proxies);
  if (where === 'same' && url === tab?.url) {
    await flash(tab, '!', `Passe-Partout : ${res.message || 'rien à faire sur cette page.'}`);
    return;
  }
  await recordHistory([makeEntry(item, res)]);
  if (where === 'same' && tab?.id != null) {
    await chrome.tabs.update(tab.id, { url });
  } else {
    const position = tab?.id != null ? { index: tab.index + 1, openerTabId: tab.id, windowId: tab.windowId } : {};
    await chrome.tabs.create({ url, active: true, ...position });
  }
  clearBadge(tab);
}

async function openFromUrl(text, tab, settings, where) {
  const [item] = parseInput(text || '', { proxies: settings.proxies }).items;
  if (!item) return flash(tab, '?', 'Passe-Partout : rien de reconnu.');
  if (where === 'same' && item.kind === 'proxied') return flash(tab, '✓', 'Passe-Partout : cette page passe déjà par le proxy.');
  if (where === 'same' && item.kind === 'free') return flash(tab, '✓', 'Passe-Partout : article en accès libre, pas besoin du proxy.');
  return openItem(item, tab, settings, where);
}

async function openSelection(text, tab, settings) {
  const { items } = parseInput(text, { proxies: settings.proxies });
  if (!items.length) return flash(tab, '?', 'Passe-Partout : rien de reconnu dans la sélection.');
  if (items.length === 1) return openItem(items[0], tab, settings, 'new');
  // Plusieurs éléments : on affiche la liste dans une petite fenêtre, avec « Tout ouvrir ».
  await chrome.storage.session.set({ pendingInput: { text, windowId: tab?.windowId ?? null } });
  await chrome.windows.create({ url: chrome.runtime.getURL('popup.html?mode=window'), type: 'popup', width: 500, height: 640, focused: true });
}

async function copyClean(text, tab, settings) {
  const url = toUrl(text || '');
  const clean = url ? cleanProxiedUrl(url, settings.proxies) : null;
  if (!clean) return flash(tab, '!', "Passe-Partout : impossible de retrouver le lien d'origine.");
  const ok = await copyText(clean.href);
  return ok ? flash(tab, '✓', `Lien sans proxy copié : ${clean.href}`) : flash(tab, '!', 'Passe-Partout : la copie a échoué.');
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  (async () => {
    const settings = await loadSettings();
    switch (info.menuItemId) {
      case MENU.openLink:
        return openFromUrl(info.linkUrl, tab, settings, 'new');
      case MENU.reopenPage:
        return openFromUrl(info.pageUrl || tab?.url, tab, settings, 'same');
      case MENU.openSelection:
        return openSelection(info.selectionText || '', tab, settings);
      case MENU.cleanPage:
        return copyClean(info.pageUrl || tab?.url, tab, settings);
      case MENU.cleanLink:
        return copyClean(info.linkUrl, tab, settings);
      default:
        return undefined;
    }
  })().catch((error) => {
    console.error(error);
    flash(tab, '!', `Passe-Partout : ${error?.message || 'erreur'}`);
  });
});
