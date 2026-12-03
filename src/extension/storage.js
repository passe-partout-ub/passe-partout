/**
 * Stockage et navigation privée de l'extension, partagés par la popup et le service worker.
 *
 * Tout ce qui s'enregistre passe par l'adaptateur unique de core/storage.js (createStore), qui respecte
 * le mode fantôme : réglages dans chrome.storage.sync (repli sur local), tout le reste dans chrome.storage.local.
 * chrome.storage.session (texte d'une sélection, état de la bascule) reste en mémoire : jamais écrit sur le disque.
 */
import { createStore } from './core/index.js';

// storage.sync n'existe pas partout (ou ne synchronise pas) : repli sur storage.local.
export const settingsArea = chrome.storage.sync ?? chrome.storage.local;
export const settingsAreaName = chrome.storage.sync ? 'sync' : 'local';
const areaFor = (key) => (key === 'settings' ? settingsArea : chrome.storage.local);

export function createChromeStore() {
  return createStore({
    async get(key) {
      return (await areaFor(key).get(key))[key] ?? null;
    },
    set: (key, value) => areaFor(key).set({ [key]: value }),
    remove: (key) => areaFor(key).remove(key),
  });
}

/**
 * Mode fantôme : ouvre des adresses dans une fenêtre de navigation privée.
 * Retourne 'private', ou 'private-blocked' si la navigation privée est interdite (règle de l'ordinateur).
 * Si l'extension est autorisée en navigation privée, les onglets rejoignent la fenêtre privée déjà ouverte ;
 * sinon, Chrome en ouvre une nouvelle (toutes les fenêtres privées partagent la même connexion).
 */
export async function openPrivate(urls) {
  const list = urls.filter(Boolean);
  if (!list.length) return 'private';
  try {
    if (await chrome.extension.isAllowedIncognitoAccess()) {
      const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
      const existing = windows.find((w) => w.incognito);
      if (existing) {
        for (const [i, url] of list.entries()) await chrome.tabs.create({ windowId: existing.id, url, active: i === 0 });
        await chrome.windows.update(existing.id, { focused: true });
        return 'private';
      }
    }
    await chrome.windows.create({ url: list, incognito: true, focused: true });
    return 'private';
  } catch {
    return 'private-blocked';
  }
}

/** L'extension peut-elle agir en navigation privée (bascule automatique) ? */
export async function incognitoAllowed() {
  try {
    return await chrome.extension.isAllowedIncognitoAccess();
  } catch {
    return false;
  }
}
