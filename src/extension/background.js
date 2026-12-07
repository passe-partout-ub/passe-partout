/**
 * Service worker de l'extension.
 *   - Clic droit : ouvrir un lien, rouvrir la page (même onglet), ouvrir une sélection,
 *     « Rouvrir avec… » (autre établissement), « Copier le lien sans proxy ».
 *   - Bascule automatique : quand le proxy affiche « site non autorisé », l'article est rouvert
 *     avec l'établissement suivant de la liste (un seul passage), avec un message dans la page.
 * API WebExtensions standard (chrome.*), sans API propre à Chrome quand une autre existe.
 * Les chemins d'import sont ceux du dossier construit (dist/extension).
 */
import DATA from './core/data/proxys-france.js';
import {
  accessPlan,
  addToHistory,
  analyzeInput,
  chosenProxies,
  cleanProxiedUrl,
  createCatalog,
  createResolver,
  detectNotAuthorized,
  exhaustedNotice,
  forgetSite,
  isProxyAccessRequest,
  knownProxies,
  learnSite,
  makeEntry,
  markProxyUsed,
  normalizeSettings,
  openUrl,
  parseInput,
  planFallback,
  proxyChain,
  proxyPermissionOrigins,
  proxyUrlPatterns,
  rememberedProxy,
  sanitizeHistory,
  sanitizeSites,
  siteOf,
  toUrl,
  withTitle,
} from './core/index.js';
import { createChromeStore, openPrivate } from './storage.js';

const MENU = {
  openLink: 'pp-open-link',
  reopenPage: 'pp-reopen-page',
  openSelection: 'pp-open-selection',
  reopenWith: 'pp-reopen-with',
  cleanPage: 'pp-clean-page',
  cleanLink: 'pp-clean-link',
};
const WITH_PREFIX = 'pp-with:';
const CONTENT_SCRIPT_ID = 'pp-needhost';
const FALLBACK_TTL_MS = 10 * 60 * 1000;

const catalog = createCatalog(DATA);
// Tout ce qui s'enregistre passe par l'adaptateur unique, qui respecte le mode fantôme (storage.js).
const store = createChromeStore();
// Un titre arrivé après l'ouverture (Crossref n'accepte que peu d'appels à la fois) complète l'historique.
const resolver = createResolver({
  onUpdate: async (item, res) => {
    const history = sanitizeHistory(await store.get('history'));
    const next = withTitle(history, res.doi, res.title);
    if (next !== history) await store.set('history', next);
  },
});

async function loadState() {
  const settings = normalizeSettings(await store.get('settings'), catalog);
  // Mémoire par éditeur (site → établissement) : rien en mode fantôme.
  const sites = (await store.isGhost()) ? [] : sanitizeSites(await store.get('sites'));
  return { settings, chain: proxyChain(chosenProxies(settings, catalog)), known: knownProxies(settings, catalog), sites };
}

/**
 * Mémoire par éditeur : un article de cette adresse vient de s'ouvrir via cet établissement (bascule automatique,
 * ou « Rouvrir avec… »). Rend { site, proxyId, previous } si la table a changé, pour le dire, sinon null.
 */
async function learn(state, url, proxy) {
  if (state.chain.length < 2 || (await store.isGhost())) return null;
  const learned = learnSite(state.sites, url, proxy.id, state.chain[0].id);
  if (learned.sites !== state.sites) await store.set('sites', learned.sites);
  if (!learned.changed) return null;
  const previous = state.sites.find((s) => s.site === learned.site);
  return { site: learned.site, proxyId: proxy.id, previous: previous ? { proxy: previous.proxy, at: previous.at } : null };
}

const label = (p) => p.shortName || p.name;

/** Historique : en mode fantôme, l'adaptateur n'écrit rien. */
async function recordHistory(entries) {
  await store.set('history', addToHistory(sanitizeHistory(await store.get('history')), entries));
}

/** Note la première utilisation d'un établissement ; vrai s'il faut prévenir (nouvelle connexion). */
async function noteProxyUse(settings, proxy) {
  const { settings: next, firstUse } = markProxyUsed(settings, proxy.id);
  if (firstUse) await store.set('settings', next);
  return firstUse;
}

// ---------- Menus du clic droit ----------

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
  const { chain, known } = await loadState();
  await chrome.contextMenus.removeAll();
  await createMenu({ id: MENU.openLink, title: 'Ouvrir via Passe-Partout', contexts: ['link'] });
  await createMenu({ id: MENU.reopenPage, title: 'Rouvrir cette page via Passe-Partout', contexts: ['page'] });
  await createMenu({ id: MENU.openSelection, title: 'Ouvrir la sélection via Passe-Partout', contexts: ['selection'] });
  if (chain.length > 1) {
    await createMenu({ id: MENU.reopenWith, title: 'Rouvrir avec…', contexts: ['page', 'link'] });
    for (const p of chain) await createMenu({ id: `${WITH_PREFIX}${p.id}`, parentId: MENU.reopenWith, title: p.shortName ? `${p.shortName} — ${p.name}` : p.name, contexts: ['page', 'link'] });
  }
  // « Copier le lien sans proxy » n'apparaît que sur les pages et liens déjà proxifiés (tous les proxys connus).
  const patterns = proxyUrlPatterns(known);
  const fallback = patterns.filter((p) => !p.includes('?'));
  if (!(await createMenu({ id: MENU.cleanPage, title: 'Copier le lien sans proxy', contexts: ['page'], documentUrlPatterns: patterns }))) {
    await createMenu({ id: MENU.cleanPage, title: 'Copier le lien sans proxy', contexts: ['page'], documentUrlPatterns: fallback });
  }
  if (!(await createMenu({ id: MENU.cleanLink, title: 'Copier le lien sans proxy', contexts: ['link'], targetUrlPatterns: patterns }))) {
    await createMenu({ id: MENU.cleanLink, title: 'Copier le lien sans proxy', contexts: ['link'], targetUrlPatterns: fallback });
  }
}

// ---------- Script de détection « site non autorisé » ----------

/** Installe le script de détection sur les proxys choisis dont Chrome a accordé l'accès (permissions facultatives). */
async function syncContentScript() {
  if (!chrome.scripting?.registerContentScripts) return;
  const { settings, chain } = await loadState();
  const wanted = settings.autoFallback ? proxyPermissionOrigins(chain) : [];
  const granted = [];
  for (const origin of wanted) if (await chrome.permissions.contains({ origins: [origin] })) granted.push(origin);
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [CONTENT_SCRIPT_ID] });
  if (!granted.length) {
    if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [CONTENT_SCRIPT_ID] });
    return;
  }
  const script = { id: CONTENT_SCRIPT_ID, matches: granted, js: ['needhost-detect.js'], runAt: 'document_idle', persistAcrossSessions: true };
  if (existing.length) await chrome.scripting.updateContentScripts([script]);
  else await chrome.scripting.registerContentScripts([script]);
}

let queue = Promise.resolve();
function refresh() {
  queue = queue
    .then(buildMenus)
    .then(syncContentScript)
    .catch((error) => console.error('Passe-Partout', error));
  return queue;
}

chrome.runtime.onInstalled.addListener((details) => {
  refresh();
  if (details.reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?mode=welcome') });
});
chrome.runtime.onStartup.addListener(refresh);
chrome.storage.onChanged.addListener((changes) => {
  if (changes.settings) refresh();
});
chrome.permissions.onAdded?.addListener(refresh);
chrome.permissions.onRemoved?.addListener(refresh);

/** Page « site non autorisé » signalée par le script : faut-il rouvrir avec l'établissement suivant ? */
async function handlePageCheck(page, tab) {
  if (!isProxyAccessRequest(page.url)) return null;
  if (!detectNotAuthorized(page).match) return null;
  const loaded = await loadState();
  const { settings, chain, known } = loaded;
  if (!settings.autoFallback) return null;
  const first = planFallback({ pageUrl: page.url, chain, known });
  if (!first) return null;

  const key = `fallback:${tab.id}`;
  const { [key]: state } = await chrome.storage.session.get(key);
  const tried = state && state.article === first.article && Date.now() - state.at < FALLBACK_TTL_MS ? state.tried : [];
  const plan = planFallback({ pageUrl: page.url, chain, known, tried });
  if (plan.exhausted) {
    await chrome.storage.session.remove(key);
    // Aucun établissement ne couvre ce site : ce qui avait été retenu pour lui ne vaut plus.
    const site = siteOf(plan.article);
    const kept = site ? forgetSite(loaded.sites, site) : loaded.sites;
    if (kept !== loaded.sites && !(await store.isGhost())) await store.set('sites', kept);
    // Texte neutre, et le lien d'origine pour le bouton « Ouvrir sans proxy » (http ou https uniquement).
    return exhaustedNotice(plan, { count: chain.length, known });
  }
  await chrome.storage.session.set({ [key]: { article: plan.article, tried: [...new Set([...tried, plan.from.id])], at: Date.now() } });
  const firstUse = await noteProxyUse(settings, plan.to);
  // La bascule vient de passer à un autre établissement pour ce site : les prochains articles partiront d'abord vers lui.
  await learn(loaded, plan.article, plan.to);
  return {
    action: 'fallback',
    text: `Non couvert par ${label(plan.from)} → essai via ${label(plan.to)}`,
    note: firstUse ? `Première utilisation de ${label(plan.to)} : identifiez-vous avec vos identifiants de cet établissement.` : null,
    url: plan.url,
  };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'pp-page-check' || !sender.tab) return false;
  handlePageCheck(message.page, sender.tab).then(sendResponse, () => sendResponse(null));
  return true;
});

// ---------- Badge : petit retour visuel sur l'icône ----------

const badgeTimers = new Map();

async function flash(tab, text, title, ms = 3500) {
  const target = tab?.id != null ? { tabId: tab.id } : {};
  const error = text === '!' || text === '?';
  await chrome.action.setBadgeBackgroundColor({ ...target, color: error ? '#b3261e' : '#1b50ae' });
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

// ---------- Copie dans le presse-papiers ----------

/** Copie depuis le service worker si possible (Chrome 157+), sinon dans l'onglet avec « scripting » (activeTab). */
async function copyText(text, tab) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Essai suivant : dans l'onglet.
    }
  }
  if (tab?.id == null || !chrome.scripting?.executeScript) return false;
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [text],
      func: async (value) => {
        try {
          await navigator.clipboard.writeText(value);
          return true;
        } catch {
          const area = document.createElement('textarea');
          area.value = value;
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.documentElement.append(area);
          area.select();
          const ok = document.execCommand('copy');
          area.remove();
          return ok;
        }
      },
    });
    return !!result?.result;
  } catch {
    return false;
  }
}

// ---------- Actions ----------

/** chosen : établissement choisi dans « Rouvrir avec… » ; sinon le premier, et l'accès libre d'abord. */
async function openItem(item, tab, state, where, chosen = null) {
  await flash(tab, '…', 'Passe-Partout : recherche de l’article…', 0);
  const [res] = await Promise.all(resolver.resolveItems([item]));
  // Adresse de l'article chez l'éditeur : c'est son site qui compte pour la mémoire par éditeur.
  const articleUrl = item.kind === 'proxied' ? item.cleanUrl : res.url;
  // Sans choix explicite, l'établissement mémorisé pour ce site passe en premier (jamais pour un lien déjà proxifié).
  const remembered = chosen || item.kind === 'proxied' || !res.proxy ? null : rememberedProxy(articleUrl, state.sites, state.chain);
  const proxy = chosen ?? remembered ?? state.chain[0];
  // Lien d'un autre site dont l'article est introuvable : jamais ouvert d'ici. La fenêtre le montre, avec « Ouvrir quand même ».
  if (res.status === 'foreign') {
    return showInWindow(item.url, tab, `Passe-Partout : ce lien passe par ${item.host} et l’article d’origine est introuvable. Rien n’a été ouvert.`);
  }
  // L'accès libre d'abord, comme dans la fenêtre : la version publiée libre s'ouvre sans proxy.
  const free = chosen ? null : (accessPlan(res).openFree?.url ?? null);
  // Même règle que dans la fenêtre : seul un lien proxifié par l'un de vos établissements s'ouvre tel quel.
  const url = free ?? openUrl(item, res, proxy, state.chain[0], state.known);
  if (where === 'same' && url === tab?.url) {
    await flash(tab, '!', `Passe-Partout : ${res.message || 'rien à faire sur cette page.'}`);
    return;
  }
  const firstUse = !free && (res.proxy || item.kind === 'proxied') ? await noteProxyUse(state.settings, proxy) : false;
  await recordHistory([makeEntry(item, free ? { ...res, url: free, proxy: false } : res)]);
  if ((await store.isGhost()) && !tab?.incognito) {
    // Mode fantôme : fenêtre de navigation privée, rien dans l'historique de Chrome.
    if ((await openPrivate([url])) === 'private-blocked') return privateBlocked(url, tab);
  } else if (where === 'same' && tab?.id != null) await chrome.tabs.update(tab.id, { url });
  else {
    const position = tab?.id != null ? { index: tab.index + 1, openerTabId: tab.id, windowId: tab.windowId } : {};
    await chrome.tabs.create({ url, active: true, ...position });
  }
  // « Rouvrir avec… » : l'établissement choisi est retenu pour ce site. La fenêtre le dira, avec « Annuler ».
  const learned = chosen && !free && (res.proxy || item.kind === 'proxied') ? await learn(state, articleUrl, chosen) : null;
  if (learned) await chrome.storage.session.set({ learnedNotice: learned });
  if (firstUse) await flash(tab, '1', `Première utilisation de ${label(proxy)} : identifiez-vous avec vos identifiants de cet établissement.`, 8000);
  else if (learned) await flash(tab, '✓', `Passe-Partout : c’est noté, les articles de ${learned.site} s’ouvriront d’abord via ${label(chosen)}. Pour annuler, ouvrez la fenêtre Passe-Partout.`, 8000);
  else if (free) await flash(tab, '✓', 'Passe-Partout : article en accès libre, ouvert sans proxy.', 6000);
  else if (item.foreign) await flash(tab, '↻', `Passe-Partout : lien d’un autre établissement, rouvert via ${label(proxy)}.`, 6000);
  else clearBadge(tab);
}

/**
 * Ouvre la fenêtre Passe-Partout sur un texte (lien, sélection) : c'est elle qui propose la suite.
 * validated : le texte a été choisi par l'utilisateur (« Ouvrir la sélection ») ; ses références sans DOI
 * sont alors cherchées sans autre validation.
 */
async function showInWindow(text, tab, message, validated = false) {
  if (message) await flash(tab, '!', message, 8000);
  await chrome.storage.session.set({ pendingInput: { text, windowId: tab?.windowId ?? null, validated } });
  await chrome.windows.create({ url: chrome.runtime.getURL('popup.html?mode=window'), type: 'popup', width: 500, height: 680, focused: true });
}

/** Navigation privée interdite sur cet ordinateur : la fenêtre Passe-Partout propose d'ouvrir normalement. */
function privateBlocked(url, tab) {
  return showInWindow(url, tab, 'Passe-Partout : la navigation privée est bloquée sur cet ordinateur. La fenêtre Passe-Partout vous propose d’ouvrir l’article normalement.');
}

async function openFromUrl(text, tab, state, where, proxy) {
  const [item] = parseInput(text || '', { proxies: state.known, own: state.chain }).items;
  if (!item) return flash(tab, '?', 'Passe-Partout : rien de reconnu.');
  if (!proxy && where === 'same' && item.kind === 'proxied') return flash(tab, '✓', 'Passe-Partout : cette page passe déjà par le proxy.');
  if (item.kind === 'free') {
    if (where === 'same') return flash(tab, '✓', 'Passe-Partout : article en accès libre, pas besoin du proxy.');
  }
  return openItem(item, tab, state, where, proxy);
}

async function openSelection(text, tab, state) {
  const { items, unrecognized } = analyzeInput(text, { proxies: state.known, own: state.chain });
  if (!items.length) return flash(tab, '?', 'Passe-Partout : rien de reconnu dans la sélection.');
  // Un seul élément, et rien d'autre dans la sélection qui n'ait été reconnu : on l'ouvre directement.
  if (items.length === 1 && items[0].kind !== 'ref' && !unrecognized.length) return openItem(items[0], tab, state, 'new');
  // Plusieurs éléments, une référence sans DOI ou un titre à vérifier : on affiche la liste dans une petite fenêtre.
  // La sélection a été choisie et envoyée par l'utilisateur : la recherche de ses références, ou du titre, peut partir.
  await showInWindow(text, tab, null, true);
}

async function copyClean(text, tab, state) {
  const url = toUrl(text || '');
  const clean = url ? cleanProxiedUrl(url, state.known) : null;
  if (!clean) return flash(tab, '!', "Passe-Partout : impossible de retrouver le lien d'origine.");
  const ok = await copyText(clean.href, tab);
  return ok ? flash(tab, '✓', `Lien sans proxy copié : ${clean.href}`) : flash(tab, '!', 'Passe-Partout : la copie a échoué. Utilisez « Copier le lien propre » dans la fenêtre Passe-Partout.');
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  (async () => {
    const state = await loadState();
    const id = String(info.menuItemId);
    if (id.startsWith(WITH_PREFIX)) {
      const proxy = state.chain.find((p) => p.id === id.slice(WITH_PREFIX.length));
      if (!proxy) return undefined;
      return info.linkUrl ? openFromUrl(info.linkUrl, tab, state, 'new', proxy) : openFromUrl(info.pageUrl || tab?.url, tab, state, 'same', proxy);
    }
    switch (id) {
      case MENU.openLink:
        return openFromUrl(info.linkUrl, tab, state, 'new');
      case MENU.reopenPage:
        return openFromUrl(info.pageUrl || tab?.url, tab, state, 'same');
      case MENU.openSelection:
        return openSelection(info.selectionText || '', tab, state);
      case MENU.cleanPage:
        return copyClean(info.pageUrl || tab?.url, tab, state);
      case MENU.cleanLink:
        return copyClean(info.linkUrl, tab, state);
      default:
        return undefined;
    }
  })().catch((error) => {
    console.error(error);
    flash(tab, '!', `Passe-Partout : ${error?.message || 'erreur'}`);
  });
});
