/**
 * Adaptateur « version web » : window.open, localStorage, presse-papiers du navigateur.
 * Tout ce qui s'enregistre passe par l'adaptateur unique de core/storage.js, qui respecte le mode fantôme.
 */
import { createStore, GHOST_KEY, sharedInputFromParams, STORE_URL, withoutShareParams } from './core/index.js';
import { setChildren } from './ui/dom.js';

const PREFIX = 'passe-partout.';
const SETTINGS_KEY = `${PREFIX}settings`;
const HISTORY_KEY = `${PREFIX}history`;
const SITES_KEY = `${PREFIX}sites`;
const GHOST_STORAGE_KEY = `${PREFIX}${GHOST_KEY}`;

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

/** Vrai si le navigateur accepte d'enregistrer des données (faux en mode très restreint). */
function storageWorks() {
  try {
    const key = 'passe-partout.test';
    localStorage.setItem(key, '1');
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** Appel de la mesure d'audience : jamais bloquant, quoi qu'il arrive. */
function safely(fn) {
  try {
    return fn();
  } catch {
    return false;
  }
}

export function createWebPlatform({ stats = null } = {}) {
  const available = storageWorks();
  const store = createStore({
    get: async (key) => readJson(PREFIX + key),
    set: async (key, value) => writeJson(PREFIX + key, value),
    async remove(key) {
      try {
        localStorage.removeItem(PREFIX + key);
      } catch {
        // Stockage indisponible : rien à effacer.
      }
    },
  });
  // Mode fantôme : aucune mesure d'audience, dès le chargement de la page.
  const ghostStored = () => readJson(GHOST_STORAGE_KEY) === true;
  safely(() => stats?.setGhost(ghostStored()));
  return {
    kind: 'web',
    /** Mesure d'audience anonyme (« article-ouvert ») ; absente de l'extension. */
    track(name) {
      safely(() => stats?.event(name));
    },
    /** Mesure d'audience : l'établissement principal (« etab/<id> »), une fois par visite. */
    trackEstablishment(id) {
      safely(() => stats?.establishment(id));
    },
    /** Rubrique « Mesure d'audience » des Réglages : le moyen de s'y opposer. */
    renderSettingsExtra(container, { h }) {
      if (!stats) {
        setChildren(container);
        return;
      }
      const note = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' });
      const explain = () => {
        if (stats.browserRefuses) note.textContent = 'Votre navigateur demande de ne pas être suivi : rien n’est compté, quel que soit ce réglage.';
        else note.textContent = stats.optedOut() ? 'Désactivée : plus aucune visite n’est comptée depuis ce navigateur.' : '';
      };
      const checkbox = h('input', {
        type: 'checkbox',
        id: 'audience',
        role: 'switch',
        checked: !stats.optedOut(),
        onchange: (event) => {
          stats.setEnabled(event.target.checked);
          explain();
        },
      });
      explain();
      setChildren(container,
        h('h2', { class: 'about-title' }, 'Mesure d’audience'),
        h('label', { class: 'radio', for: 'audience' }, checkbox, ' Compter mes visites, de façon anonyme'),
        h(
          'p',
          { class: 'muted small' },
          'Sans cookie ni identifiant (GoatCounter) : une visite, l’établissement principal et le nombre d’articles ouverts, jamais leurs adresses ni ce que vous collez. ',
          'Décochez pour ne plus rien envoyer depuis ce navigateur. ',
          h('a', { href: 'confidentialite.html#mesure-audience', target: '_blank', rel: 'noopener' }, 'En savoir plus'),
        ),
        note,
      );
    },
    version: document.querySelector('meta[name="version"]')?.content ?? '',
    privacyUrl: 'confidentialite.html',
    /** Favori « Via ma fac » dans les Réglages : l'équivalent, sans extension, de « Rouvrir cette page via Passe-Partout ». */
    bookmarklet: true,
    /** « Installer l'extension » (Chrome Web Store) : sur ordinateur seulement, un téléphone n'installe pas d'extension. */
    storeUrl: window.matchMedia('(pointer: coarse)').matches ? null : STORE_URL,
    /** Lien « Info » : le PDF « Comment ça marche, en détail » ; sur téléphone, la même chose en page web. */
    infoUrl: window.matchMedia('(pointer: coarse)').matches ? 'info.html' : 'Passe-Partout-info.pdf',
    storageNote: available
      ? 'Votre établissement, vos réglages et votre historique sont enregistrés dans ce navigateur, sur cet ordinateur uniquement.'
      : 'Ce navigateur n’enregistre rien : utilisez le lien prêt à l’emploi ci-dessus.',
    historyBeforeOpen: false,
    closeAfterOpen: false,
    watchFocus: true,
    /** Téléphone ou tablette (écran tactile) : un bouton par article, pas de « Tout ouvrir ». */
    mobile: window.matchMedia('(pointer: coarse)').matches,
    helpUrl: 'telephone.html',
    /** Lien direct ou partage : « ?url= », « ?text= », « ?title= » (texte à analyser, ou null). */
    sharedInput() {
      return sharedInputFromParams(new URLSearchParams(location.search));
    },
    /** Retire les paramètres de partage de l'adresse (le retour arrière ne rouvre pas l'article). */
    forgetShared() {
      history.replaceState(null, '', withoutShareParams(location.href));
    },
    /** Ouvre l'article dans cet onglet (une ouverture automatique de nouvel onglet serait bloquée). */
    navigate(url) {
      history.replaceState(null, '', withoutShareParams(location.href));
      location.assign(url);
    },
    /** Lien prêt à l'emploi : « ?etab=u-bordeaux » (ou plusieurs, séparés par des virgules). */
    etabParam() {
      return new URLSearchParams(location.search).get('etab');
    },
    storage: {
      available,
      getSettings: () => store.get('settings'),
      saveSettings: (settings) => store.set('settings', settings),
      async getHistory() {
        return (await store.get('history')) ?? [];
      },
      saveHistory: (history) => store.set('history', history),
      /** Mémoire par éditeur (site → établissement) : à part des réglages, jamais écrite en mode fantôme. */
      async getSites() {
        return (await store.get('sites')) ?? [];
      },
      saveSites: (sites) => store.set('sites', sites),
      isGhost: () => store.isGhost(),
      async setGhost(on) {
        const ghost = await store.setGhost(on);
        safely(() => stats?.setGhost(ghost));
        return ghost;
      },
      onChanged(callback) {
        // Autre onglet ou fenêtre de la version web.
        window.addEventListener('storage', (event) => {
          if (event.key === SETTINGS_KEY) callback('settings', readJson(SETTINGS_KEY));
          if (event.key === HISTORY_KEY) callback('history', readJson(HISTORY_KEY));
          if (event.key === SITES_KEY) callback('sites', readJson(SITES_KEY));
          if (event.key === GHOST_STORAGE_KEY || event.key === null) {
            safely(() => stats?.setGhost(ghostStored()));
            callback('ghost', ghostStored());
          }
        });
      },
    },
    /** Mode fantôme : la page ne peut pas imposer la navigation privée, elle la conseille. */
    privateWindows: false,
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
