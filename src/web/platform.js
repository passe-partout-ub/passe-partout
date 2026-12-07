/**
 * Adaptateur « version web » : window.open, localStorage, presse-papiers du navigateur.
 * Tout ce qui s'enregistre passe par l'adaptateur unique de core/storage.js, qui respecte le mode fantôme.
 */
import { createStore, GHOST_KEY, sharedInputFromParams, STORE_URL, withoutShareParams } from './core/index.js';
import { setChildren } from './ui/dom.js';
import { getLanguage, t } from './core/index.js';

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
        if (stats.browserRefuses) note.textContent = t('web.votreNavigateurDemandeDeNe');
        else note.textContent = stats.optedOut() ? t('web.desactiveePlusAucuneVisiteN') : '';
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
        h('h2', { class: 'about-title' }, t('web.mesureDAudience')),
        h('label', { class: 'radio', for: 'audience' }, checkbox, t('web.compterMesVisitesDeFacon')),
        h(
          'p',
          { class: 'muted small' },
          t('web.sansCookieNiIdentifiant', { service: 'GoatCounter' }),
          t('web.decochezPourNePlusRien'),
          h('a', { href: 'confidentialite.html#mesure-audience', target: '_blank', rel: 'noopener' }, t('web.enSavoirPlus')),
        ),
        note,
      );
    },
    version: document.querySelector('meta[name="version"]')?.content ?? '',
    /** Politique de confidentialité, dans la langue de l'interface. */
    get privacyUrl() {
      return getLanguage() === 'en' ? 'privacy.html' : 'confidentialite.html';
    },
    /** Langue fixée par un lien prêt à l'emploi : « ?lang=en » ou « ?lang=fr ». */
    langParam() {
      return new URLSearchParams(location.search).get('lang');
    },
    /** Redessine la fenêtre (changement de langue) ; le paramètre « ?lang= » ne doit plus l'emporter sur le choix fait. */
    reload() {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      location.replace(url.href);
    },
    /** Favori « Via ma fac » dans les Réglages : l'équivalent, sans extension, de « Rouvrir cette page via Passe-Partout ». */
    bookmarklet: true,
    /** « Installer l'extension » (Chrome Web Store) : sur ordinateur seulement, un téléphone n'installe pas d'extension. */
    storeUrl: window.matchMedia('(pointer: coarse)').matches ? null : STORE_URL,
    /** Lien « Info » : le PDF « Comment ça marche, en détail » ; sur téléphone, la même chose en page web. */
    infoUrl: window.matchMedia('(pointer: coarse)').matches ? 'info.html' : 'Passe-Partout-info.pdf',
    get storageNote() {
      return available ? t('web.votreEtablissementVosReglagesEt') : t('web.ceNavigateurNEnregistreRien');
    },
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
