/**
 * Adaptateur « extension Chrome » : chrome.tabs, chrome.storage, presse-papiers de la popup.
 * Réglages (dont l'établissement choisi) : chrome.storage.sync ; historique : chrome.storage.local.
 * storage.sync ne synchronise pas forcément entre appareils (Safari, Chrome sans synchronisation) :
 * l'outil fonctionne de la même façon dans tous les cas.
 */
import { PRIVACY_URL, proxyPermissionOrigins } from './core/index.js';

// storage.sync n'existe pas partout (ou ne synchronise pas) : repli sur storage.local.
const settingsArea = chrome.storage.sync ?? chrome.storage.local;
const settingsAreaName = chrome.storage.sync ? 'sync' : 'local';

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
      async getSettings() {
        return (await settingsArea.get('settings')).settings ?? null;
      },
      saveSettings: (settings) => settingsArea.set({ settings }),
      async getHistory() {
        return (await chrome.storage.local.get('history')).history ?? [];
      },
      saveHistory: (history) => chrome.storage.local.set({ history }),
      onChanged(callback) {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area === settingsAreaName && changes.settings) callback('settings', changes.settings.newValue);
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
      if (windowMode || welcomeMode) return null;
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
      container.replaceChildren(
        h('h2', { class: 'about-title' }, 'Bascule automatique'),
        h('label', { class: 'radio', for: 'auto-fallback' }, checkbox, ' Si un site n’est pas couvert, rouvrir l’article avec l’établissement suivant de la liste'),
        h('p', { class: 'muted small' }, 'Passe-Partout lit seulement la page d’erreur « site non autorisé » des proxys de vos établissements. Il ne bascule jamais sur une page de connexion, et fait un seul tour de la liste.'),
        settings.autoFallback ? status : null,
        hasCustom ? h('p', { class: 'muted small' }, 'Les proxys personnalisés ne basculent pas automatiquement : utilisez « Avec… ».') : null,
      );
    },
  };
}
