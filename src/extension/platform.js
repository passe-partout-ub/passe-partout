/**
 * Adaptateur « extension Chrome » : chrome.tabs, chrome.storage, presse-papiers de la popup.
 * Réglages (dont l'établissement choisi) : chrome.storage.sync ; historique : chrome.storage.local.
 * storage.sync ne synchronise pas forcément entre appareils (Safari, Chrome sans synchronisation) :
 * l'outil fonctionne de la même façon dans tous les cas.
 */
import { PRIVACY_URL } from './core/index.js';

export function createExtensionPlatform() {
  const windowMode = new URLSearchParams(location.search).get('mode') === 'window';
  if (windowMode) document.body.classList.add('window-mode');
  let targetWindowId;

  return {
    kind: 'extension',
    version: chrome.runtime.getManifest().version,
    privacyUrl: PRIVACY_URL,
    storageNote: 'Vos établissements et réglages sont enregistrés dans Chrome (et suivent votre compte Chrome si la synchronisation est activée) ; l’historique reste sur cet ordinateur.',
    historyBeforeOpen: true, // la popup se ferme dès qu'un onglet s'ouvre au premier plan
    closeAfterOpen: true,
    watchFocus: false,
    storage: {
      async getSettings() {
        return (await chrome.storage.sync.get('settings')).settings ?? null;
      },
      saveSettings: (settings) => chrome.storage.sync.set({ settings }),
      async getHistory() {
        return (await chrome.storage.local.get('history')).history ?? [];
      },
      saveHistory: (history) => chrome.storage.local.set({ history }),
      onChanged(callback) {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area === 'sync' && changes.settings) callback('settings', changes.settings.newValue);
          if (area === 'local' && changes.history) callback('history', changes.history.newValue);
        });
      },
    },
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
    async open(url, { active = true } = {}) {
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
    },
    async currentTab() {
      if (windowMode) return null;
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      return tab ? { id: tab.id, url: tab.url ?? '', title: tab.title ?? '' } : null;
    },
    async updateTab(tabId, url) {
      await chrome.tabs.update(tabId, { url });
    },
    /** Texte transmis par le clic droit « Ouvrir la sélection » quand elle contient plusieurs éléments. */
    async pendingInput() {
      if (!windowMode) return null;
      const { pendingInput } = await chrome.storage.session.get('pendingInput');
      await chrome.storage.session.remove('pendingInput');
      if (!pendingInput) return null;
      targetWindowId = pendingInput.windowId ?? undefined;
      return pendingInput.text;
    },
    close() {
      window.close();
    },
  };
}
