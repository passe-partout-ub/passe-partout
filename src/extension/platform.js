/**
 * Adaptateur « extension Chrome » : chrome.tabs, chrome.storage, presse-papiers de la popup.
 * Réglages (dont l'établissement choisi) : chrome.storage.sync ; historique : chrome.storage.local.
 * Tout passe par l'adaptateur unique (storage.js → core/storage.js), qui respecte le mode fantôme.
 * storage.sync ne synchronise pas forcément entre appareils (Safari, Chrome sans synchronisation) :
 * l'outil fonctionne de la même façon dans tous les cas.
 */
import { PAGE_TAGS, PRIVACY_URL, proxyPermissionOrigins } from './core/index.js';
import { createChromeStore, incognitoAllowed, openPrivate, settingsAreaName } from './storage.js';
import { setChildren } from './ui/dom.js';

/** Demande à Chrome l'accès aux pages d'erreur des proxys (bascule automatique). Vrai si accordé. */
async function requestOrigins(origins) {
  if (!origins.length) return false;
  try {
    if (await chrome.permissions.contains({ origins })) return true;
    return await chrome.permissions.request({ origins });
  } catch {
    return false;
  }
}

export function createExtensionPlatform() {
  const mode = new URLSearchParams(location.search).get('mode');
  const windowMode = mode === 'window'; // fenêtre ouverte par « Ouvrir la sélection »
  const welcomeMode = mode === 'welcome'; // onglet d'accueil ouvert à l'installation
  if (windowMode) document.body.classList.add('window-mode');
  if (welcomeMode) document.body.classList.add('welcome');
  let targetWindowId;
  const store = createChromeStore();

  async function openNormal(url, active) {
    const props = { url, active };
    if (targetWindowId != null) props.windowId = targetWindowId;
    try {
      await chrome.tabs.create(props);
    } catch (error) {
      if (props.windowId == null) throw error;
      delete props.windowId; // fenêtre d'origine fermée entre-temps
      await chrome.tabs.create(props);
    }
    return true;
  }

  return {
    kind: 'extension',
    version: chrome.runtime.getManifest().version,
    privacyUrl: PRIVACY_URL,
    helpUrl: PRIVACY_URL.replace('confidentialite.html', 'telephone.html'),
    infoUrl: PRIVACY_URL.replace('confidentialite.html', 'Passe-Partout-info.pdf'),
    storageNote: 'Vos établissements et réglages sont enregistrés dans Chrome (et suivent votre compte Chrome si la synchronisation est activée) ; l’historique reste sur cet ordinateur.',
    historyBeforeOpen: true, // la popup se ferme dès qu'un onglet s'ouvre au premier plan
    closeAfterOpen: !welcomeMode,
    afterChooseHint: welcomeMode
      ? 'Épinglez Passe-Partout : cliquez sur l’icône puzzle à droite de la barre d’adresse, puis sur l’épingle. Vous pouvez ensuite fermer cet onglet.'
      : null,
    watchFocus: false,
    storage: {
      getSettings: () => store.get('settings'),
      saveSettings: (settings) => store.set('settings', settings),
      async getHistory() {
        return (await store.get('history')) ?? [];
      },
      saveHistory: (history) => store.set('history', history),
      /** Mémoire par éditeur (site → établissement) : chrome.storage.local, jamais écrite en mode fantôme. */
      async getSites() {
        return (await store.get('sites')) ?? [];
      },
      saveSites: (sites) => store.set('sites', sites),
      isGhost: () => store.isGhost(),
      setGhost: (on) => store.setGhost(on),
      onChanged(callback) {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area === settingsAreaName && changes.settings) callback('settings', changes.settings.newValue);
          if (area === 'local' && changes.history) callback('history', changes.history.newValue);
          if (area === 'local' && changes.sites) callback('sites', changes.sites.newValue);
          if (area === 'local' && changes.ghost) callback('ghost', changes.ghost.newValue === true);
        });
      },
    },
    /** Mode fantôme : les articles s'ouvrent dans une fenêtre de navigation privée. */
    privateWindows: true,
    incognitoAllowed,
    /** Page de l'extension dans chrome://extensions (pour l'autoriser en navigation privée). */
    openExtensionSettings: () => chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` }),
    clipboard: {
      async read() {
        try {
          return await navigator.clipboard.readText();
        } catch {
          return null;
        }
      },
      async write(text) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch {
          return false;
        }
      },
    },
    /** Vrai si ouvert ; « private-blocked » si le mode fantôme ne peut pas ouvrir de fenêtre privée. */
    async open(url, { active = true, normal = false } = {}) {
      if (!normal && (await store.isGhost())) return openPrivate([url]);
      return openNormal(url, active);
    },
    /** Plusieurs articles : en mode fantôme, une seule fenêtre privée pour tous. */
    async openMany(urls, { active = false } = {}) {
      if (await store.isGhost()) {
        const result = await openPrivate(urls);
        return urls.map(() => result);
      }
      const results = [];
      for (const url of urls) results.push(await openNormal(url, active));
      return results;
    },
    async currentTab() {
      if (windowMode || welcomeMode) return null;
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      return tab ? { id: tab.id, url: tab.url ?? '', title: tab.title ?? '', incognito: !!tab.incognito } : null;
    },
    /**
     * Ce que la page dit d'elle-même : les balises « citation_… » que les éditeurs posent pour Google Scholar
     * (DOI, titre, PDF, revue, date), lues dans l'onglet actif grâce à « activeTab » et « scripting ». Rien d'autre
     * n'est lu, et rien n'est envoyé. Rend { nom: contenu }, ou null si Chrome refuse la lecture de cet onglet.
     */
    async pageTags(tabId) {
      try {
        const [injection] = await chrome.scripting.executeScript({
          target: { tabId },
          args: [PAGE_TAGS],
          func: (names) => {
            const found = {};
            for (const meta of document.querySelectorAll('meta[name]')) {
              const name = String(meta.getAttribute('name')).toLowerCase();
              if (names.includes(name) && !(name in found) && typeof meta.content === 'string') found[name] = meta.content.slice(0, 2000);
            }
            return found;
          },
        });
        return injection?.result ?? null;
      } catch {
        return null; // page de Chrome, boutique d'extensions, onglet sans accès : la fenêtre fonctionne comme avant
      }
    },
    /** Même onglet ; en mode fantôme, une fenêtre privée (sauf si l'onglet est déjà en navigation privée). */
    async updateTab(tabId, url) {
      if (await store.isGhost()) {
        const tab = await chrome.tabs.get(tabId).catch(() => null);
        if (!tab?.incognito) return openPrivate([url]);
      }
      await chrome.tabs.update(tabId, { url });
      return true;
    },
    /** Texte transmis par le clic droit « Ouvrir la sélection » quand elle contient plusieurs éléments. */
    async pendingInput() {
      if (!windowMode) return null;
      const { pendingInput } = await chrome.storage.session.get('pendingInput');
      await chrome.storage.session.remove('pendingInput');
      if (!pendingInput) return null;
      targetWindowId = pendingInput.windowId ?? undefined;
      // validated : texte choisi par l'utilisateur avec le clic droit (les références sans DOI sont cherchées aussitôt).
      return { text: pendingInput.text, validated: pendingInput.validated === true };
    },
    close() {
      window.close();
    },
    /**
     * Message à montrer à la prochaine ouverture de la fenêtre : elle se ferme dès qu'un article s'ouvre, avant
     * qu'on ait pu le lire (« C'est noté… Annuler »). Gardé en mémoire seulement (chrome.storage.session).
     */
    async deferNotice(notice) {
      await chrome.storage.session.set({ learnedNotice: notice });
    },
    async takeNotice() {
      const { learnedNotice } = await chrome.storage.session.get('learnedNotice');
      if (learnedNotice) await chrome.storage.session.remove('learnedNotice');
      return learnedNotice ?? null;
    },
    /** Après le choix d'un établissement : demander l'accès à ses pages d'erreur (bascule automatique). */
    async afterChoose(chain, settings) {
      if (settings?.autoFallback === false) return;
      await requestOrigins(proxyPermissionOrigins(chain));
    },
    /** Rubrique « Bascule automatique » des Réglages. */
    async renderSettingsExtra(container, { settings, chain, save, h }) {
      const origins = proxyPermissionOrigins(chain);
      const granted = origins.length ? await chrome.permissions.contains({ origins }) : false;
      const hasCustom = chain.some((p) => p.kind === 'custom');
      const checkbox = h('input', {
        type: 'checkbox',
        id: 'auto-fallback',
        checked: settings.autoFallback,
        onchange: async (event) => {
          const on = event.target.checked;
          if (on) await requestOrigins(origins);
          await save({ ...settings, autoFallback: on }, on ? 'Bascule automatique activée ✓' : 'Bascule automatique désactivée');
        },
      });
      let status = null;
      if (!origins.length) status = h('p', { class: 'muted small' }, 'Vos établissements ne permettent pas la bascule automatique (OpenAthens ou proxy personnalisé) : utilisez « Avec… ».');
      else if (granted) status = h('p', { class: 'small' }, '✓ Autorisation accordée par Chrome pour vos établissements.');
      else
        status = h(
          'p',
          { class: 'small' },
          'Chrome doit vous demander l’autorisation de lire les pages d’erreur des proxys de vos établissements. ',
          h('button', { type: 'button', class: 'small', onclick: async () => { await requestOrigins(origins); await save(settings); } }, 'Autoriser'),
        );
      setChildren(container,
        h('h2', { class: 'about-title' }, 'Bascule automatique'),
        h('label', { class: 'radio', for: 'auto-fallback' }, checkbox, ' Si un site n’est pas couvert, rouvrir l’article avec l’établissement suivant de la liste'),
        h('p', { class: 'muted small' }, 'Passe-Partout lit seulement la page d’erreur « site non autorisé » des proxys de vos établissements. Il ne bascule jamais sur une page de connexion, et fait un seul tour de la liste.'),
        settings.autoFallback ? status : null,
        hasCustom ? h('p', { class: 'muted small' }, 'Les proxys personnalisés ne basculent pas automatiquement : utilisez « Avec… ».') : null,
      );
    },
  };
}
