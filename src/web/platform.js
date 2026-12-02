/**
 * Adaptateur « version web » : window.open, localStorage, presse-papiers du navigateur.
 */
const SETTINGS_KEY = 'passe-partout.settings';
const HISTORY_KEY = 'passe-partout.history';

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage désactivé ou plein : l'outil fonctionne quand même, sans mémoire.
  }
}

/**
 * Lecture du presse-papiers sans clic : seulement si le navigateur sait demander l'autorisation
 * (Chrome, Edge). Ailleurs (Firefox), on ne lit rien : il suffit de coller avec Ctrl+V.
 */
async function clipboardReadable() {
  if (!navigator.clipboard?.readText || !navigator.permissions?.query) return false;
  try {
    const status = await navigator.permissions.query({ name: 'clipboard-read' });
    return status.state !== 'denied';
  } catch {
    return false;
  }
}

function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

export function createWebPlatform() {
  return {
    kind: 'web',
    version: document.querySelector('meta[name="version"]')?.content ?? '',
    privacyUrl: 'confidentialite.html',
    storageNote: 'Réglages et historique sont enregistrés dans ce navigateur, sur cet ordinateur uniquement.',
    historyBeforeOpen: false,
    closeAfterOpen: false,
    watchFocus: true,
    storage: {
      async getSettings() {
        return readJson(SETTINGS_KEY);
      },
      async saveSettings(settings) {
        writeJson(SETTINGS_KEY, settings);
      },
      async getHistory() {
        return readJson(HISTORY_KEY) ?? [];
      },
      async saveHistory(history) {
        writeJson(HISTORY_KEY, history);
      },
      onChanged(callback) {
        // Autre onglet ou fenêtre de la version web.
        window.addEventListener('storage', (event) => {
          if (event.key === SETTINGS_KEY) callback('settings', readJson(SETTINGS_KEY));
          if (event.key === HISTORY_KEY) callback('history', readJson(HISTORY_KEY));
        });
      },
    },
    clipboard: {
      async read() {
        if (!document.hasFocus() || !(await clipboardReadable())) return null;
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
          return legacyCopy(text);
        }
      },
    },
    /** Retourne false si Chrome a bloqué la fenêtre (pop-up). */
    open(url) {
      const win = window.open(url, '_blank');
      if (!win) return false;
      try {
        win.opener = null;
      } catch {
        // Sans importance.
      }
      return true;
    },
  };
}
