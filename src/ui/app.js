/**
 * Interface commune de Passe-Partout : la même pour la popup de l'extension et la version web.
 * Toute la logique vient de core/ ; ce fichier gère l'affichage, le clavier et les clics.
 * Ce qui dépend de la plateforme (ouvrir un onglet, stocker, presse-papiers) passe par
 * l'objet « platform » fourni par src/extension/platform.js ou src/web/platform.js.
 */
import DATA from '../core/data/proxys-france.js';
import {
  accessPlan,
  addCustomProxy,
  addEstablishment,
  addFromLink,
  addToHistory,
  analyzeInput,
  batchConfirmLabel,
  batchLabel,
  bookmarkletUrl,
  browserLabel,
  chosenProxies,
  cleanLink,
  createCatalog,
  createResolver,
  declineLink,
  doiUrl,
  entryDetails,
  entryTitle,
  findDuplicates,
  foldText,
  historyKey,
  isFreeUrl,
  isOpenable,
  knownProxies,
  learnSite,
  makeEntry,
  markProxyUsed,
  moveProxy,
  needsExplicitOpen,
  nextProxy,
  normalizeSettings,
  OPEN_BATCH,
  opensFree,
  openUrl,
  pageArticle,
  PAGES_URL,
  parseInput,
  placeProxy,
  planBatch,
  planEtabParam,
  pmcUrl,
  proposeIssueUrl,
  proposeMailUrl,
  proxify,
  proxyChain,
  proxyForUrl,
  pruneSites,
  pubmedSearchUrl,
  recordForEntry,
  rememberedProxy,
  removeProxy,
  replaceWithLink,
  reopenWith,
  REPO_URL,
  reportIssueUrl,
  reportMailUrl,
  risFilename,
  sanitizeHistory,
  sanitizeSites,
  SHARE_LINK_MAX,
  shareLink,
  shareListLink,
  shorten,
  SIGNATURE,
  suggestHostSuffix,
  toRis,
  TYPE_LABELS,
  validateProxy,
  withProxies,
  withTitle,
  zoteroIdentifiers,
} from '../core/index.js';
import { badge } from './badge.js';
import { h, setChildren } from './dom.js';
import { createPicker } from './picker.js';
import { getLanguage, locale, noteText, pickLanguage, plural, setLanguage, t } from '../core/index.js';

const CONFIRM_ABOVE = 10;
// Bibliographie : nombre de lignes non reconnues affichées (le reste est compté).
const UNRECOGNIZED_MAX = 8;
// Mode fantôme de l'extension : la navigation privée est interdite sur l'ordinateur.
const PRIVATE_BLOCKED = 'private-blocked';
const TABS = ['open', 'history', 'settings'];

// Tables de textes : des accesseurs, lus à chaque affichage, pour suivre la langue de l'interface.
const KIND_LABELS = {
  doi: 'DOI',
  pmid: 'PMID',
  get url() {
    return t('app.lien');
  },
  get proxied() {
    return t('app.proxifie');
  },
  get foreign() {
    return t('app.proxifie');
  },
  get free() {
    return t('app.gratuit');
  },
  get ref() {
    return t('app.ref');
  },
};
// Références sans DOI et recherches par titre : niveau de confiance du rapprochement avec un article
// (hint : pour une référence ; titleHint : pour un titre).
const CONFIDENCE = {
  get sûr() {
    return { label: t('app.sur'), cls: 'conf-sure', hint: t('app.anneePagesVolumePremierAuteur'), titleHint: t('app.leTitreTrouveEstLe') };
  },
  get 'à vérifier'() {
    return {
      label: t('app.aVerifier'),
      cls: 'conf-check',
      hint: t('app.unePartieSeulementConcordeComparez'),
      titleHint: t('app.leTitreTrouveRessembleAu'),
    };
  },
  get introuvable() {
    return { label: t('app.introuvable'), cls: 'conf-none', hint: t('app.aucunArticleNeCorrespondA'), titleHint: t('app.aucunArticleNePorteCe') };
  },
};
/** Libellé d'un statut, dans la langue de l'interface. */
function statusLabel(status) {
  switch (status) {
    case 'pending':
      return t('app.recherche');
    case 'waiting':
      return t('app.rechercheNonLancee');
    case 'ok':
      return t('app.pret');
    case 'fallback':
      return t('app.viaDoiOrg');
    case 'free':
      return t('app.accesLibreSansProxy');
    case 'proxied':
      return t('app.dejaProxifieOuvertTelQuel');
    case 'foreign':
      return t('app.lienDUnAutreSite');
    case 'pubmed':
      return t('app.pagePubmed');
    case 'notfound':
      return t('app.introuvable');
    case 'error':
      return t('app.erreur');
    case 'duplicate':
      return t('app.doublonDejaDansLaListe');
    case 'opened':
      return t('app.ouvert');
    default:
      return status;
  }
}

/** Texte du dictionnaire, prêt à être placé dans le gabarit HTML. */
const x = (key) => t(key).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Gabarit de la fenêtre, dans la langue de l'interface : seuls des textes du dictionnaire y sont insérés,
// jamais une donnée de l'utilisateur.
const template = () => `
<header class="topbar">
  <div class="brand">
    <img src="icons/logo-64.png" width="28" height="28" alt="">
    <h1>Passe-Partout</h1>
  </div>
  <div class="topbar-end">
    <button type="button" class="ghost-badge" id="ghost-badge" title="${x('tpl.ghostTitle')}" hidden>${x('tpl.ghost')}</button>
    <a id="info-link" class="info-link" title="${x('tpl.infoTitle')}" hidden>${x('tpl.info')}</a>
    <div class="chip-wrap">
      <button type="button" class="chip" id="primary-chip" aria-haspopup="menu" aria-expanded="false" hidden></button>
      <div class="menu-list chip-menu" id="primary-menu" role="menu" aria-label="${x('tpl.primaryMenu')}" hidden></div>
    </div>
  </div>
</header>

<section id="panel-choose" aria-labelledby="choose-title" hidden>
  <h2 id="choose-title">${x('tpl.chooseTitle')}</h2>
  <p class="muted small">${x('tpl.chooseIntro')}</p>
  <div id="choose-picker"></div>
  <div class="row"><button type="button" class="primary" id="btn-choose"></button></div>
  <details class="sub" id="choose-custom">
    <summary>${x('tpl.notInList')}</summary>
    <div id="choose-custom-body"></div>
  </details>
  <p class="muted small">${x('tpl.chooseNote')}</p>
</section>

<div id="main-ui" hidden>
  <div id="link-banner" class="notice notice-info link-banner" role="region" aria-label="${x('tpl.linkBanner')}" hidden></div>
  <div class="tabs" role="tablist" aria-label="${x('tpl.sections')}">
    <button type="button" role="tab" id="tab-open" aria-controls="panel-open" aria-selected="true">${x('tpl.tabOpen')}</button>
    <button type="button" role="tab" id="tab-history" aria-controls="panel-history" aria-selected="false" tabindex="-1">${x('tpl.tabHistory')}</button>
    <button type="button" role="tab" id="tab-settings" aria-controls="panel-settings" aria-selected="false" tabindex="-1">${x('tpl.tabSettings')}</button>
  </div>

  <section id="panel-open" role="tabpanel" aria-labelledby="tab-open">
    <label for="input" class="sr-only">${x('tpl.inputLabel')}</label>
    <textarea id="input" rows="3" spellcheck="false" autocomplete="off" enterkeyhint="go"
      placeholder="${x('tpl.placeholder')}"></textarea>
    <p class="hint">${x('tpl.hint')}</p>
    <div class="page-actions" id="page-actions" hidden></div>
    <div id="result"></div>
    <div id="notice" class="notice" role="status" aria-live="polite" hidden></div>
    <div class="login-line" id="login-line" hidden></div>
  </section>

  <section id="panel-history" role="tabpanel" aria-labelledby="tab-history" hidden>
    <div class="panel-head">
      <h2>${x('tpl.tabHistory')}</h2>
      <button type="button" id="btn-clear-history" class="small danger">${x('app.effacerLHistorique')}</button>
    </div>
    <p class="muted small">${x('tpl.historyNote')}</p>
    <div class="export-bar" id="export-bar" hidden>
      <label class="check"><input type="checkbox" id="select-all"> ${x('tpl.selectAll')}</label>
      <span class="muted small" id="selection-count" aria-live="polite"></span>
      <div class="export-actions">
        <button type="button" class="small" id="btn-copy-ids" title="${x('tpl.copyIdsTitle')}">${x('tpl.copyIds')}</button>
        <button type="button" class="small" id="btn-export-ris" title="${x('tpl.exportRisTitle')}">${x('app.exporterEnRis')}</button>
        <button type="button" class="small" id="btn-share-list" title="${x('app.lienAEnvoyerAUn')}">${x('app.copierUnLienVersCette')}</button>
      </div>
    </div>
    <div id="export-status" class="notice" role="status" aria-live="polite" hidden></div>
    <ol id="history-list" class="items history"></ol>
  </section>

  <section id="panel-settings" role="tabpanel" aria-labelledby="tab-settings" hidden>
    <h2>${x('tpl.myEstablishments')}</h2>
    <p class="muted small">${x('tpl.priorityNote')}</p>
    <ol id="prio-list" class="items prio"></ol>
    <p id="settings-status" class="notice" role="status" aria-live="polite" hidden></p>
    <details class="sub" id="add-establishment">
      <summary>${x('tpl.addEstablishment')}</summary>
      <div id="add-picker"></div>
      <div class="row"><button type="button" class="primary" id="btn-add-establishment">${x('app.ajouter')}</button></div>
    </details>
    <details class="sub" id="add-custom">
      <summary>${x('tpl.notInList')}</summary>
      <div id="custom-body"></div>
    </details>
    <div id="sites-settings"></div>
    <div id="bookmarklet-settings"></div>
    <h2 class="about-title">${x('tpl.ghost')}</h2>
    <div id="ghost-settings"></div>
    <div id="settings-extra"></div>
    <div id="language-settings"></div>
    <h2 class="about-title">${x('tpl.about')}</h2>
    <div id="about" class="small"></div>
  </section>
</div>

<footer class="disclaimer">
  <span>${x('tpl.unofficial')}</span>
  <span class="footer-links">
    <span class="signature">Dev by Alex B</span>
    <a id="repo-link" target="_blank" rel="noopener">GitHub</a>
    <span id="version"></span>
    <a id="privacy-link" target="_blank" rel="noopener" hidden>${x('tpl.privacy')}</a>
    <a id="store-link" target="_blank" rel="noopener" hidden>${x('tpl.installExtension')}</a>
    <button type="button" id="btn-install" class="linklike" hidden>${x('tpl.installApp')}</button>
  </span>
</footer>`;

export async function start(platform) {
  // La langue se règle avant de dessiner la fenêtre : paramètre « ?lang= » d'un lien, sinon choix enregistré dans les
  // Réglages, sinon langue du navigateur (français si elle commence par « fr », anglais sinon).
  const stored = await Promise.resolve(platform.storage.getSettings()).catch(() => null);
  setLanguage(pickLanguage({ param: platform.langParam?.(), saved: stored?.language, browser: navigator.language }));
  document.documentElement.lang = getLanguage();
  const app = createApp(platform);
  await app.init();
  return app;
}

function createApp(platform) {
  const root = document.getElementById('app');
  root.innerHTML = template();
  const $ = (id) => root.querySelector(`#${id}`);
  const ui = {
    input: $('input'),
    result: $('result'),
    notice: $('notice'),
    pageActions: $('page-actions'),
    loginLine: $('login-line'),
    chip: $('primary-chip'),
    historyList: $('history-list'),
    btnClearHistory: $('btn-clear-history'),
    exportBar: $('export-bar'),
    selectAll: $('select-all'),
    selectionCount: $('selection-count'),
    btnCopyIds: $('btn-copy-ids'),
    btnExportRis: $('btn-export-ris'),
    btnShareList: $('btn-share-list'),
    exportStatus: $('export-status'),
    prioList: $('prio-list'),
    settingsStatus: $('settings-status'),
  };

  const catalog = createCatalog(DATA);
  // Un titre (Crossref n'accepte que peu d'appels à la fois) ou une version libre (Unpaywall) peut arriver après
  // l'affichage de la ligne : elle est alors complétée (onLateTitle), sans que l'ouverture ait attendu.
  const resolver = createResolver({ onUpdate: onLateTitle });
  const results = new Map(); // clé d'élément → résolution reçue
  const opened = new Set(); // clés ouvertes pendant cette session
  // Références sans DOI et titres dont la recherche a été demandée. Leur texte n'est envoyé à PubMed et à Crossref
  // qu'après une validation : Entrée, « Chercher les N références », « Chercher », « Chercher ce titre », ou la
  // commande du clic droit.
  const searched = new Set();
  let settings = normalizeSettings(null, catalog);
  let chain = []; // proxys choisis, dans l'ordre de priorité, sans doublon
  let known = []; // tous les proxys connus : pour reconnaître et nettoyer les liens
  let history = [];
  let sites = []; // mémoire par éditeur : [{ site, proxy, at }] (core/sites.js) ; toujours vide en mode fantôme
  const selected = new Set(); // historique : clés des articles cochés (export Zotero)
  let ghost = false; // mode fantôme : rien n'est enregistré (voir core/storage.js)
  let ghostConfirm = false;
  let items = [];
  let unrecognized = []; // bibliographie : lignes qui ne sont ni un identifiant ni une référence
  let dirty = false; // vrai si l'utilisateur a modifié la zone de saisie
  let lastText = null;
  let updateTimer = null;
  let renderQueued = false;
  let confirmOpenAll = false;
  let clearArmed = false;
  let clearTimer = null;
  let choosePicker = null;
  let pendingShared = null; // contenu partagé reçu avant le choix de l'établissement
  let addPicker = null;

  /** Ce qu'un signalement par courriel précise : version, extension ou version web, navigateur. */
  const reportContext = () => ({
    version: platform.version ?? '',
    app: platform.kind === 'extension' ? t('app.lExtension') : t('app.laVersionWeb'),
    browser: browserLabel({ brands: navigator.userAgentData?.brands, platform: navigator.userAgentData?.platform, userAgent: navigator.userAgent }),
  });

  const primary = () => chain[0];
  const resOf = (item) => results.get(item.key) ?? null;
  const proxyLabel = (p) => (p.shortName ? `${p.shortName} — ${p.name}` : p.name);
  const shortLabel = (p) => p.shortName || p.name;

  function recompute() {
    chain = proxyChain(chosenProxies(settings, catalog));
    known = knownProxies(settings, catalog);
  }

  /** Adresse à ouvrir pour un élément : premier proxy, ou un proxy choisi (« Avec… »). */
  function urlFor(item, res, proxy = primary()) {
    return openUrl(item, res, proxy, primary(), known);
  }

  // ---------- Mémoire par éditeur : l'établissement qui a servi pour un site passe en premier ----------

  /** Adresse de l'article d'une ligne chez l'éditeur (pour un DOI ou un PMID : celle qui a été trouvée). */
  const articleUrlOf = (item, res) => (item.kind === 'proxied' ? item.cleanUrl : res?.url) ?? null;

  /** Établissement mémorisé pour le site de cet article, s'il n'est pas déjà le premier de la liste ; sinon null. */
  function memoFor(item, res) {
    if (!res?.proxy || item.kind === 'proxied') return null;
    const p = rememberedProxy(articleUrlOf(item, res), sites, chain);
    return p && p !== primary() ? p : null;
  }

  async function saveSites(next) {
    if (next === sites) return;
    sites = next;
    await platform.storage.saveSites?.(sites);
    if (!$('panel-settings').hidden) renderSites();
  }

  /**
   * L'utilisateur vient de choisir un établissement pour un article (« Avec… », « Rouvrir avec… », « Essayer avec le
   * proxy suivant ») : on s'en souvient pour son site. Rend { site, proxyId, previous } si quelque chose a changé
   * (de quoi le dire, et l'annuler), sinon null. Rien en mode fantôme, ni avec un seul établissement.
   */
  async function learnChoice(url, proxy) {
    if (ghost || chain.length < 2 || !url) return null;
    const learned = learnSite(sites, url, proxy.id, primary().id);
    const before = learned.site ? sites.find((s) => s.site === learned.site) : null;
    await saveSites(learned.sites);
    return learned.changed ? { site: learned.site, proxyId: proxy.id, previous: before ? { proxy: before.proxy, at: before.at } : null } : null;
  }

  function undoChoice(note) {
    const rest = sites.filter((s) => s.site !== note.site);
    return saveSites(note.previous ? [{ site: note.site, proxy: note.previous.proxy, at: note.previous.at }, ...rest] : rest);
  }

  /** « C'est noté : les articles de nature.com s'ouvriront d'abord via INSB. Annuler » (say : où l'afficher). */
  function showLearned(note, say = showNotice, firstUses = []) {
    const p = chain.find((x) => x.id === note.proxyId);
    if (!p) return;
    const undo = h(
      'button',
      {
        type: 'button',
        class: 'linklike',
        'data-focus-id': 'undo-site',
        onclick: async () => {
          await undoChoice(note);
          const back = note.previous ? chain.find((x) => x.id === note.previous.proxy) : null;
          say(back ? t('app.annuleLesArticlesDeS', { 0: note.site, 1: shortLabel(back) }) : t('app.annuleRienNEstRetenu', { 0: note.site }), 'info');
          render();
        },
      },
      t('app.annuler'),
    );
    say(
      h(
        'div',
        {},
        h('p', {}, t(p === primary() ? 'app.noteDeNouveau' : 'app.note', { site: note.site, via: shortLabel(p) }), undo),
        firstUses.length ? h('p', {}, firstUseText(firstUses)) : null,
      ),
      'info',
    );
  }

  /** Analyse d'un texte : « known » pour reconnaître les liens proxifiés, « chain » pour savoir lesquels sont à l'utilisateur. */
  const analyze = (text) => analyzeInput(text, { proxies: known, own: chain });

  // ---------- Saisie et analyse ----------

  /** Référence sans DOI, ou titre, qui attend encore la validation de l'utilisateur pour être cherché. */
  const awaitsSearch = (item) => item.kind === 'ref' && !searched.has(item.key) && !results.has(item.key);

  /** Lance la recherche des références en attente (toutes celles de la liste, par défaut). */
  function searchRefs(list = items.filter(awaitsSearch)) {
    resolveAll(list);
    render();
  }

  function resolveAll(list) {
    // Toute résolution demandée pour une référence sans DOI vaut validation.
    for (const item of list) if (item.kind === 'ref') searched.add(item.key);
    return resolver.resolveItems(list).map((promise, i) =>
      promise.then((res) => {
        results.set(list[i].key, res);
        queueRender();
        return res;
      }),
    );
  }

  /** Titre ou version libre reçus après coup : la ligne est complétée, et l'historique aussi si l'article a déjà été ouvert. */
  function onLateTitle(item, res) {
    results.set(item.key, res);
    queueRender();
    const next = withTitle(history, res.doi, res.title);
    if (next !== history) saveHistory(next);
  }

  function update() {
    clearTimeout(updateTimer);
    const text = ui.input.value;
    if (text === lastText) return;
    lastText = text;
    confirmOpenAll = false;
    clearNotice();
    const analysis = text.trim() ? analyze(text) : { items: [], unrecognized: [] };
    items = analysis.items;
    unrecognized = analysis.unrecognized ?? [];
    // La recherche démarre tout de suite pour les liens et les identifiants : quand on appuie sur Entrée, l'adresse est
    // souvent déjà prête. Une référence sans DOI attend, elle, une validation : son texte n'est pas envoyé au collage.
    resolveAll(items.filter((it) => !awaitsSearch(it) && (!results.has(it.key) || results.get(it.key).status === 'error')));
    render();
  }

  function autosize() {
    ui.input.style.height = 'auto';
    ui.input.style.height = `${Math.min(ui.input.scrollHeight + 2, 200)}px`;
  }

  function setInput(text, select) {
    ui.input.value = text;
    dirty = false;
    autosize();
    update();
    if (select) {
      ui.input.focus();
      ui.input.select();
    }
  }

  /** Pré-remplit avec le presse-papiers s'il contient quelque chose de reconnaissable. */
  async function refreshFromClipboard() {
    if (dirty && ui.input.value.trim()) return;
    const text = await platform.clipboard.read();
    if (!text || !text.trim() || text === ui.input.value) return;
    if (dirty && ui.input.value.trim()) return;
    // Seulement des liens et identifiants : une référence sans DOI ou un titre (texte libre) n'est jamais repris
    // du presse-papiers, ni envoyé à PubMed ou Crossref sans que l'utilisateur l'ait collé lui-même.
    const found = analyze(text).items;
    if (!found.length || found.some((it) => it.kind === 'ref')) return;
    setInput(text, !$('main-ui').hidden);
  }

  function onKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    update();
    if (!items.length) {
      showNotice(ui.input.value.trim() ? t('app.rienDeReconnuDansCe') : t('app.collezDAbordUnLien'), 'warn');
      return;
    }
    if (items.length === 1) {
      openItems(items, { single: true, fromEnter: true });
      return;
    }
    // Entrée valide aussi la recherche des références sans DOI de la liste.
    if (items.some(awaitsSearch)) searchRefs();
    root.querySelector('[data-focus-id="open-all"], [data-focus-id="confirm-open-all"]')?.focus();
  }

  // ---------- Affichage du résultat ----------

  function queueRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      render();
    });
  }

  function refocus(focusId) {
    if (focusId) root.querySelector(`[data-focus-id="${CSS.escape(focusId)}"]`)?.focus();
  }

  function render() {
    const focusId = document.activeElement?.dataset?.focusId;
    setChildren(ui.result, ...renderResult());
    refocus(focusId);
  }

  function renderResult() {
    if (!items.length) {
      if (!ui.input.value.trim()) return [];
      return [h('p', { class: 'empty' }, t('app.rienDeReconnuCollezUn'))];
    }
    const duplicates = findDuplicates(items.map((it) => ({ key: it.key, res: resOf(it) })));
    return [...(items.length === 1 ? renderSingle(items[0]) : renderList(duplicates)), unrecognizedBox()];
  }

  /** Bibliographie : ce qui n'a pas été reconnu est montré, jamais perdu en silence. */
  function unrecognizedBox() {
    const n = unrecognized.length;
    if (!n) return null;
    const shown = unrecognized.slice(0, UNRECOGNIZED_MAX);
    return h(
      'section',
      { class: 'unrecognized', 'aria-label': t('app.lignesNonReconnues') },
      h('h2', {}, plural('app.lignesHorsListe', n)),
      h('p', { class: 'muted small' }, t('app.niLienNiDoiNi')),
      h(
        'ul',
        { class: 'items' },
        shown.map((line, i) =>
          h(
            'li',
            { class: 'item item-unknown' },
            h('span', { class: 'badge kind-unknown', 'aria-hidden': 'true' }, '?'),
            h('div', { class: 'item-main' }, h('div', { class: 'item-sub', title: line }, shorten(line, 150))),
            h(
              'div',
              { class: 'item-actions' },
              h('button', { type: 'button', class: 'small ghost', 'data-focus-id': `unknown:${i}`, title: t('app.rechercherCeTexteSurPubmed'), onclick: () => openSearch(pubmedSearchUrl({ text: line })) }, t('app.chercherSurPubmed')),
            ),
          ),
        ),
      ),
      n > shown.length ? h('p', { class: 'muted small' }, plural('app.autresLignes', n - shown.length)) : null,
    );
  }

  function statusOf(item, duplicates) {
    if (opened.has(item.key)) return 'opened';
    if (duplicates?.has(item.key)) return 'duplicate';
    if (awaitsSearch(item)) return 'waiting';
    return resOf(item)?.status ?? 'pending';
  }

  /** Menu « Avec… » : ouvrir avec un autre établissement de la liste. */
  function withMenu(label, focusId, onPick) {
    if (chain.length < 2) return null;
    return h(
      'details',
      { class: 'menu' },
      h('summary', { class: 'menu-button', 'aria-label': label, title: label, 'data-focus-id': focusId }, t('app.avec')),
      h(
        'div',
        { class: 'menu-list', role: 'menu' },
        chain.map((p) =>
          h(
            'button',
            {
              type: 'button',
              role: 'menuitem',
              onclick: (event) => {
                event.currentTarget.closest('details').open = false;
                onPick(p);
              },
            },
            badge(p, 'sm'),
            proxyLabel(p),
          ),
        ),
      ),
    );
  }

  function canChooseProxy(item, res) {
    return item.kind === 'proxied' ? !!item.cleanUrl : !!res?.proxy;
  }

  /** Message quand une référence, ou un titre, ne peut pas s'ouvrir directement (Entrée, partage). */
  function refWarning(item, res) {
    const byTitle = !!item.citation?.byTitle;
    if (res?.status === 'error') return res.message;
    // Plusieurs articles portent le titre cherché : c'est la revue et l'année qu'il faut regarder.
    if (res?.candidates?.[res.index]?.ambiguous) {
      return t('app.plusieursArticlesPortentCeTitre');
    }
    if (res?.confidence === 'à vérifier') {
      return byTitle
        ? t('app.titreAVerifierComparezLe')
        : t('app.referenceAVerifierComparezLe');
    }
    return byTitle ? t('app.aucunArticleTrouvePourCe') : t('app.aucunArticleTrouvePourCette');
  }

  function searchPubmed(item) {
    return openSearch(pubmedSearchUrl(item.citation));
  }

  /** Ouvre une recherche PubMed (clic de l'utilisateur) : sans proxy, dans un nouvel onglet. */
  async function openSearch(url) {
    const ok = await platform.open(url, { active: true });
    if (ok === PRIVATE_BLOCKED) showPrivateBlocked([{ url, title: t('app.recherchePubmed') }]);
    else if (!ok) showBlocked([{ url, title: t('app.recherchePubmed') }]);
  }

  /** « Ce n'est pas ça » : on passe au candidat suivant. */
  async function rejectCandidate(item) {
    const current = resOf(item);
    results.delete(item.key);
    opened.delete(item.key);
    render();
    refocus(`pubmed:${item.key}`);
    const next = await resolver.nextCandidate(item, current);
    results.set(item.key, next);
    render();
    refocus(next.status === 'notfound' ? `pubmed:${item.key}` : `open:${item.key}`);
  }

  /**
   * L'accès libre d'abord : boutons ajoutés à une ligne.
   * - version publiée libre : « Ouvrir » l'ouvre sans proxy, et « Via le proxy » reste proposé ;
   * - sinon : « Accès libre (PMC) » ou « Version libre », à côté du bouton principal qui passe par le proxy.
   */
  function accessButtons(item, res) {
    const plan = accessPlan(res);
    const buttons = [];
    if (plan.openFree) {
      buttons.push(
        h(
          'button',
          { type: 'button', class: 'small ghost', 'data-focus-id': `proxy:${item.key}`, title: t('app.ouvrirQuandMemeViaLe'), onclick: () => openItems([item], { single: true, forceProxy: true }) },
          t('app.viaLeProxy'),
        ),
      );
    }
    if (plan.extra) {
      buttons.push(
        h('button', { type: 'button', class: 'small ghost', 'data-focus-id': `free:${item.key}`, title: plan.extra.title, onclick: () => openItems([item], { single: true, extra: true }) }, plan.extra.label),
      );
    }
    return buttons;
  }

  /** Statut affiché : un article résolu qui s'ouvre sans proxy parce qu'il est libre est annoncé « Accès libre ». */
  const shownStatus = (status, res) => ((status === 'ok' || status === 'fallback') && opensFree(res) ? 'free' : status);

  function refRow(item, status, { single = false } = {}) {
    const res = resOf(item);
    const byTitle = !!item.citation.byTitle; // recherche par titre : les mêmes boutons, d'autres mots
    const found = !!res && res.status !== 'notfound' && res.status !== 'error';
    const conf = res && res.status !== 'error' ? CONFIDENCE[res.confidence] : null;
    const title = found && res.title ? res.title : item.label;
    const where = found ? [res.journal, res.year].filter(Boolean).join(' · ') : '';
    const via = found ? t('app.trouveVia', { 0: res.via === 'pubmed' ? 'PubMed' : 'Crossref' }) : null;
    const waiting = status === 'waiting';
    const memo = found && !opensFree(res) ? memoFor(item, res) : null;
    const statusText = !res
      ? statusLabel(waiting ? 'waiting' : 'pending')
      : [status === 'opened' || status === 'duplicate' ? statusLabel(status) : null, via, memo ? memoText(memo) : null, status === 'opened' ? null : res.message].filter(Boolean).join(' — ');
    const actions = [];
    if (found && status !== 'duplicate') {
      const sure = res.confidence === 'sûr';
      actions.push(
        h('button', { type: 'button', class: single && sure ? 'primary' : 'small', 'data-focus-id': `open:${item.key}`, onclick: () => openItems([item], { single: true }) }, t('app.ouvrir')),
      );
      if (canChooseProxy(item, res)) actions.push(withMenu(t('app.ouvrirAvecUnAutreEtablissement'), `with:${item.key}`, (p) => openItems([item], { single: true, proxy: p })));
      actions.push(...accessButtons(item, res));
    }
    if (found) {
      actions.push(
        h('button', { type: 'button', class: 'small ghost', 'data-focus-id': `next:${item.key}`, title: t('app.proposerUnAutreArticle'), onclick: () => rejectCandidate(item) }, t('app.ceNEstPasCa')),
      );
      if (status !== 'duplicate') actions.push(shareButton(articleOf(item, res), `share:${item.key}`));
    }
    if (waiting) {
      actions.push(
        h(
          'button',
          {
            type: 'button',
            class: single ? 'primary' : 'small',
            'data-focus-id': `search:${item.key}`,
            title: byTitle ? t('app.chercherCetArticleCeTitre') : t('app.chercherCetArticleLeTexte'),
            onclick: () => searchRefs([item]),
          },
          byTitle ? t('app.chercherCeTitre') : single ? t('app.chercherCetteReference') : t('app.chercher'),
        ),
      );
    }
    actions.push(
      h(
        'button',
        { type: 'button', class: found || waiting ? 'small ghost' : single ? 'primary' : 'small', 'data-focus-id': `pubmed:${item.key}`, title: byTitle ? t('app.rechercherCeTitreSurPubmed') : t('app.rechercherCetteReferenceSurPubmed'), onclick: () => searchPubmed(item) },
        t('app.chercherSurPubmed'),
      ),
    );
    return h(
      'li',
      { class: `item item-ref status-${res || waiting ? status : 'pending'}` },
      h('span', { class: 'badge kind-ref', title: byTitle ? t('app.rechercheParTitre') : t('app.referenceSansDoi') }, byTitle ? t('app.titre') : item.n ? t('app.ref2', { 0: item.n }) : t('app.ref')),
      h(
        'div',
        { class: 'item-main' },
        h('div', { class: 'item-title', title }, title),
        where ? h('div', { class: 'item-sub' }, where) : null,
        found && res.title && foldText(res.title) !== foldText(item.citation.title || item.citation.text)
          ? h('div', { class: 'item-sub', title: item.citation.text }, t(byTitle ? 'app.votreTexte' : 'app.votreReference', { label: item.label }))
          : null,
        h('div', { class: 'item-status' }, conf ? h('span', { class: `conf ${conf.cls}`, title: byTitle ? conf.titleHint : conf.hint }, conf.label) : null, statusText),
      ),
      h('div', { class: 'item-actions' }, actions),
    );
  }

  /** Établissement mémorisé pour le site de l'article : la ligne le dit. */
  const memoText = (p) => t('app.viaMemorisePourCeSite', { 0: shortLabel(p) });

  /** Lien proxifié par un autre établissement, dont l'article a été retrouvé : il passe par le proxy de l'utilisateur. */
  function foreignLabel(status, via = primary()) {
    const lead = t('app.lienDUnAutreEtablissement');
    if (status === 'ok' || status === 'fallback') return t('app.rouvertVia', { lead, via: shortLabel(via) });
    if (status === 'free') return t('app.accesLibreOuvertSansProxy', { 0: lead });
    if (status === 'pubmed') return t('app.pagePubmed2', { 0: lead });
    if (status === 'pending') return t('app.recherche2', { 0: lead });
    return `${lead} — ${statusLabel(status)}`;
  }

  /** Lien d'un autre site dont l'article est introuvable : rien ne s'ouvre sans « Ouvrir quand même ». */
  function foreignWarning(item) {
    return t('app.ceLienPasseParEt', { 0: item.host });
  }

  function itemRow(item, status, { single = false } = {}) {
    if (item.kind === 'ref') return refRow(item, status, { single });
    const res = resOf(item);
    const unknown = res?.status === 'foreign'; // lien d'un autre site, article d'origine introuvable
    const title = unknown ? t('app.lienQuiPassePar', { 0: item.host }) : res?.title || item.label;
    const shown = shownStatus(status, res);
    const memo = opensFree(res) ? null : memoFor(item, res);
    const foreign = item.foreign && status !== 'opened' && status !== 'duplicate';
    const label = foreign ? foreignLabel(shown, memo ?? primary()) : statusLabel(shown);
    const statusText = [label, memo && !foreign ? memoText(memo) : null, status === 'opened' ? null : res?.message].filter(Boolean).join(' — ');
    const actions = [];
    if (status !== 'duplicate') {
      actions.push(
        h(
          'button',
          { type: 'button', class: single && !unknown ? 'primary' : 'small', 'data-focus-id': `open:${item.key}`, onclick: () => openItems([item], { single: true }) },
          needsExplicitOpen(res) ? t('app.ouvrirQuandMeme') : t('app.ouvrir'),
        ),
      );
      if (canChooseProxy(item, res)) {
        actions.push(withMenu(t('app.ouvrirAvecUnAutreEtablissement'), `with:${item.key}`, (p) => openItems([item], { single: true, proxy: p })));
      }
      actions.push(...accessButtons(item, res));
    }
    // « Sans proxy » : inutile quand le bouton principal ouvre déjà la version libre.
    if (single && res?.proxy && !accessPlan(res).openFree) {
      actions.push(
        h(
          'button',
          {
            type: 'button',
            class: 'ghost',
            'data-focus-id': `direct:${item.key}`,
            title: t('app.ouvrirLAdresseDeL'),
            onclick: () => openItems([item], { single: true, direct: true }),
          },
          t('app.sansProxy'),
        ),
      );
    }
    if (status !== 'duplicate') actions.push(shareButton(articleOf(item, res), `share:${item.key}`));
    return h(
      'li',
      { class: `item status-${shown}` },
      h('span', { class: `badge kind-${item.kind}` }, KIND_LABELS[item.kind] ?? item.kind),
      h(
        'div',
        { class: 'item-main' },
        h('div', { class: 'item-title', title }, title),
        (res?.title || unknown) && title !== item.label ? h('div', { class: 'item-sub' }, item.label) : null,
        h('div', { class: 'item-status' }, statusText),
      ),
      h('div', { class: 'item-actions' }, actions),
    );
  }

  function renderSingle(item) {
    const nodes = [h('ul', { class: 'items single' }, itemRow(item, statusOf(item), { single: true }))];
    // Lien proxifié (le vôtre, ou celui d'un autre établissement) : le lien propre à partager.
    if (item.kind === 'proxied' || item.foreign) nodes.push(cleanLinkBox(item));
    // Texte qui ressemble à un titre : on dit ce qui sera envoyé, et à qui, avant toute recherche.
    if (item.citation?.byTitle && awaitsSearch(item)) {
      nodes.push(
        h(
          'p',
          { class: 'tip' },
          item.citation.quoted
            ? t('app.niLienNiDoiNi2')
            : t('app.niLienNiDoiNi3'),
        ),
      );
    }
    return nodes;
  }

  function cleanLinkBox(item) {
    const lines = [];
    if (item.cleanUrl) lines.push(linkLine(t('app.lienDOrigine'), item.cleanUrl));
    if (item.doi) lines.push(linkLine(t('app.lienDoi'), doiUrl(item.doi)));
    return h(
      'section',
      { class: 'clean-box', 'aria-label': t('app.lienPropreAPartager') },
      h('h2', {}, t('app.lienPropreAPartager')),
      lines.length ? lines : h('p', { class: 'muted' }, t('app.impossibleDeRetrouverLeLien')),
    );
  }

  function linkLine(label, url) {
    return h('div', { class: 'clean-line' }, h('span', { class: 'clean-label' }, label), h('code', { class: 'clean-url' }, url), copyButton(t('app.copier'), () => url, `copy:${url}`));
  }

  function renderList(duplicates) {
    // Ce que « Tout ouvrir » peut ouvrir : ni doublon, ni introuvable, ni référence à vérifier. Au plus 15 onglets par clic.
    const openable = items.filter((it) => {
      const res = resOf(it);
      return !duplicates.has(it.key) && (res ? isOpenable(res) : it.kind !== 'ref');
    });
    const plan = planBatch(openable.map((it) => it.key), opened);
    const n = plan.total;
    const progress = plan.done ? plural('app.dejaOuverts', plan.done) : '';
    const head = h('div', { class: 'list-head' }, h('span', { class: 'count' }, t('app.elementsReconnus', { 0: items.length, 1: progress })));
    const batchTip = n > OPEN_BATCH ? h('p', { class: 'tip' }, t('app.lesArticlesSOuvrentPar', { 0: OPEN_BATCH })) : null;
    const refTip = items.some((it) => it.kind === 'ref') ? h('p', { class: 'tip' }, t('app.toutOuvrirNOuvreQue')) : null;
    // Références sans DOI pas encore cherchées : un bouton lance la recherche (rien n'est envoyé avant).
    const waiting = items.filter(awaitsSearch).length;
    const searchButton = waiting
      ? h('button', { type: 'button', class: 'primary', 'data-focus-id': 'search-refs', onclick: () => searchRefs() }, waiting > 1 ? t('app.chercherLesReferences', { 0: waiting }) : t('app.chercherLaReference'))
      : null;
    const searchTip = waiting
      ? h('p', { class: 'tip' }, plural('app.referencesSansIdentifiant', waiting))
      : null;
    // Un lien vers toute la liste, à envoyer à un collègue : proposé dès qu'un article a un identifiant.
    const shareList = items.some((it) => shareLink(articleOf(it, resOf(it)), { known }))
      ? h(
          'p',
          { class: 'list-share' },
          h('button', { type: 'button', class: 'small ghost', 'data-focus-id': 'share-list', title: t('app.lienAEnvoyerAUn'), onclick: copyListLink }, t('app.copierUnLienVersCette')),
        )
      : null;
    if (platform.mobile) {
      // Un téléphone n'ouvre qu'un onglet à la fois : un bouton « Ouvrir » par article.
      if (searchButton) head.append(searchButton);
      return [
        head,
        h('ul', { class: 'items' }, items.map((it) => itemRow(it, statusOf(it, duplicates)))),
        shareList,
        searchTip,
        h('p', { class: 'tip' }, t('app.touchezOuvrirSurChaqueArticle')),
      ];
    }
    if (confirmOpenAll) {
      head.append(
        h(
          'div',
          { class: 'confirm' },
          h('button', { type: 'button', class: 'primary', 'data-focus-id': 'confirm-open-all', onclick: () => openAll(true) }, batchConfirmLabel(plan)),
          h(
            'button',
            {
              type: 'button',
              class: 'ghost',
              onclick: () => {
                confirmOpenAll = false;
                render();
                ui.input.focus();
              },
            },
            t('app.annuler'),
          ),
        ),
      );
    } else {
      if (searchButton) head.append(searchButton);
      head.append(h('button', { type: 'button', class: waiting ? '' : 'primary', 'data-focus-id': 'open-all', disabled: n === 0, onclick: () => openAll(false) }, batchLabel(plan)));
    }
    return [
      head,
      h('ul', { class: 'items' }, items.map((it) => itemRow(it, statusOf(it, duplicates)))),
      shareList,
      batchTip,
      searchTip,
      refTip,
      h('p', { class: 'tip' }, t('app.astuceConnectezVousDAbord')),
    ];
  }

  function copyButton(label, getText, focusId, cls = 'small ghost') {
    const button = h(
      'button',
      {
        type: 'button',
        class: cls,
        'data-focus-id': focusId,
        onclick: async () => {
          const ok = await platform.clipboard.write(getText());
          flashButton(button, ok ? t('app.copie') : t('app.copieImpossible'));
        },
      },
      label,
    );
    return button;
  }

  // ---------- Lien Passe-Partout : à envoyer à un collègue, il s'ouvre via son établissement à lui ----------

  const SHARE_DONE = t('app.lienCopieIlSOuvrira');
  const COPY_FAILED = t('app.copieImpossibleVotreNavigateurA');
  const SHARE_MAX = SHARE_LINK_MAX.toLocaleString(locale());

  /** Ce qui désigne l'article d'une ligne : son DOI, son PMID, sinon son lien d'origine (jamais le lien proxifié). */
  function articleOf(item, res) {
    // Référence sans DOI, ou titre : seulement l'article trouvé.
    if (item.kind === 'ref') return res && res.status !== 'notfound' && res.status !== 'error' ? { doi: res.doi, pmid: res.pmid } : {};
    const url = item.kind === 'proxied' ? item.cleanUrl : item.kind === 'foreign' ? null : item.url;
    return { doi: res?.doi ?? item.doi, pmid: res ? res.pmid : item.checkPmid ? null : item.pmid, url };
  }

  /** Copie un lien Passe-Partout, puis le dit (say : showNotice, ou exportStatus dans l'historique). */
  async function copyShareLink(link, say = showNotice, more = null) {
    const ok = await platform.clipboard.write(link);
    if (!ok) say(COPY_FAILED, 'warn');
    else say(more ? h('div', {}, h('p', {}, SHARE_DONE), h('p', {}, more)) : SHARE_DONE, 'ok');
    return ok;
  }

  /** Bouton « Copier un lien Passe-Partout » d'un article ({ doi, pmid, url }), ou null s'il n'y a rien à partager. */
  function shareButton(article, focusId, { say = showNotice, cls = 'small ghost' } = {}) {
    const link = shareLink(article, { known });
    if (!link) return null;
    return h(
      'button',
      { type: 'button', class: cls, 'data-focus-id': focusId, title: t('app.lienAEnvoyerAUn2'), onclick: () => copyShareLink(link, say) },
      t('app.copierUnLienPassePartout'),
    );
  }

  /** « Copier un lien vers cette liste » : les articles de la liste qui ont un identifiant. Trop long : on le dit. */
  async function copyListLink() {
    const plan = shareListLink(items.map((it) => articleOf(it, resOf(it))), { known });
    const left = plan.skipped ? plural('app.elementsHorsDuLien', plan.skipped) : null;
    if (plan.url) {
      await copyShareLink(plan.url, showNotice, left);
      return;
    }
    if (!plan.fits) return;
    showNotice(
      h(
        'div',
        {},
        h('p', {}, h('strong', {}, t('app.listeTropLonguePourUn')), t('app.unLienNeDepassePas', { 0: SHARE_MAX, 1: plan.fits, 2: plan.count })),
        h(
          'p',
          {},
          h(
            'button',
            { type: 'button', class: 'small', 'data-focus-id': 'share-list-short', onclick: () => copyShareLink(plan.short, showNotice, t('app.leLienContientLesPremiers', { 0: plan.fits })) },
            t('app.copierUnLienVersLes', { 0: plan.fits }),
          ),
        ),
      ),
      'warn',
    );
    refocus('share-list-short');
  }

  function flashButton(button, text) {
    const original = button.dataset.label ?? button.textContent;
    button.dataset.label = original;
    button.textContent = text;
    setTimeout(() => {
      button.textContent = original;
    }, 1600);
  }

  function showNotice(content, tone = 'info') {
    setChildren(ui.notice, typeof content === 'string' ? h('p', {}, content) : content);
    ui.notice.className = `notice notice-${tone}`;
    ui.notice.hidden = false;
  }

  function clearNotice() {
    ui.notice.hidden = true;
    setChildren(ui.notice);
  }

  /** Chrome bloque les fenêtres ouvertes sans clic direct : on explique comment l'autoriser. */
  function showBlocked(jobs) {
    const origin = location.origin;
    const many = jobs.length > 1;
    const box = h(
      'div',
      {},
      h('p', {}, h('strong', {}, many ? t('app.chromeABloqueOnglets', { 0: jobs.length }) : t('app.chromeABloqueLOuverture'))),
      h('p', {}, many ? t('app.ouvrezLesUnParUn') : t('app.cliquezCiDessousPourL')),
      h(
        'ul',
        { class: 'blocked-links' },
        jobs.map((job) => h('li', {}, h('a', { href: job.url, target: '_blank', rel: 'noopener noreferrer', onclick: () => afterManualOpen(job) }, job.title))),
      ),
      h(
        'details',
        { open: many },
        h('summary', {}, t('app.autoriserLesPopUpsPour')),
        h(
          'ol',
          {},
          h('li', {}, t('app.cliquezSurLIconeDe')),
          h('li', {}, t('app.choisissezToujoursAutoriserLesPop', { 0: origin })),
          h('li', {}, t('app.cliquezANouveauSurTout')),
        ),
        h('p', { class: 'muted' }, t('app.autreMethodeCollezChromeSettings', { 0: origin })),
      ),
    );
    showNotice(box, 'warn');
  }

  /** Mode fantôme (extension) : la navigation privée est interdite sur cet ordinateur. On propose d'ouvrir normalement. */
  function showPrivateBlocked(jobs) {
    const many = jobs.length > 1;
    const button = h(
      'button',
      {
        type: 'button',
        class: 'primary',
        'data-focus-id': 'open-normally',
        onclick: async () => {
          for (const job of jobs) await platform.open(job.url, { active: !many, normal: true });
          jobs.forEach((job) => job.item && opened.add(job.item.key));
          clearNotice();
          render();
          if (platform.closeAfterOpen) platform.close();
        },
      },
      many ? t('app.ouvrirLesArticlesNormalement', { 0: jobs.length }) : t('app.ouvrirNormalement'),
    );
    showNotice(
      h(
        'div',
        {},
        h('p', {}, h('strong', {}, t('app.laNavigationPriveeEstBloquee'))),
        h('p', {}, t('app.leModeFantomeNePeut')),
        h('p', {}, button),
      ),
      'warn',
    );
    refocus('open-normally');
  }

  function afterManualOpen(job) {
    platform.track?.('article-ouvert');
    if (job.item) opened.add(job.item.key);
    const entry = job.entry ?? (job.item ? makeEntry(job.item, job.res) : null);
    if (entry) saveHistory(addToHistory(history, [entry]));
    queueRender();
  }

  // ---------- Ouverture ----------

  /**
   * Ouvre des éléments. Par défaut, l'accès libre d'abord : la version publiée libre s'ouvre sans proxy.
   * proxy : établissement choisi (« Avec… ») ; forceProxy : « Via le proxy » ; direct : « Sans proxy » ;
   * extra : la version libre proposée à côté (PubMed Central, manuscrit déposé).
   */
  async function openItems(list, { single = false, direct = false, fromEnter = false, proxy = null, forceProxy = false, extra = false } = {}) {
    clearNotice();
    const waiting = list.some(awaitsSearch);
    const pending = resolveAll(list);
    // Entrée sur une référence ou un titre en attente : la ligne passe à « Recherche… » pendant que PubMed répond.
    if (waiting) render();
    const resolutions = await Promise.all(pending);
    if (fromEnter && list[0]?.kind === 'ref' && resolutions[0]?.confidence !== 'sûr') {
      showNotice(refWarning(list[0], resolutions[0]), 'warn');
      return;
    }
    if (fromEnter && resolutions[0]?.status === 'foreign') {
      showNotice(foreignWarning(list[0]), 'warn');
      return;
    }
    if (fromEnter && resolutions[0]?.status === 'notfound') {
      showNotice(t('app.verifiezLeOuCliquezSur', { 0: resolutions[0].message }), 'warn');
      return;
    }
    const jobs = [];
    const seen = new Set();
    list.forEach((item, i) => {
      const res = resolutions[i];
      // Établissement : celui qui a été choisi (« Avec… »), sinon celui mémorisé pour le site, sinon le premier.
      const via = proxy ?? memoFor(item, res) ?? primary();
      const plan = accessPlan(res);
      const free = extra ? plan.extra?.url : !direct && !proxy && !forceProxy ? plan.openFree?.url : null;
      if (extra && !free) return;
      const url = free ?? (direct ? (item.kind === 'proxied' ? item.cleanUrl || res.url : res.url) : urlFor(item, res, via));
      if (!url || seen.has(url)) return;
      seen.add(url);
      const usesProxy = !free && !direct && canChooseProxy(item, res) && (item.kind !== 'proxied' || via !== primary());
      // Version publiée ouverte en accès libre : l'historique garde cette adresse, qui se rouvre sans proxy.
      // chosen : un établissement choisi à la main sera retenu pour le site de l'article, une fois celui-ci ouvert.
      const chosen = usesProxy && proxy ? { url: articleUrlOf(item, res), proxy } : null;
      jobs.push({ item, res: free && !extra ? { ...res, url: free, proxy: false } : res, url, title: res.title || item.label, viaProxy: usesProxy ? via : null, chosen });
    });
    await runJobs(jobs, { single });
  }

  async function runJobs(jobs, { single }) {
    if (!jobs.length) return;
    const firstUses = await noteProxyUse(jobs.map((j) => j.viaProxy).filter(Boolean));
    if (platform.historyBeforeOpen) await saveHistory(addToHistory(history, jobs.map((j) => makeEntry(j.item, j.res))));
    const done = [];
    const blocked = [];
    const privateBlocked = [];
    // Plusieurs articles : la plateforme peut les ouvrir d'un coup (une seule fenêtre privée en mode fantôme).
    const results = [];
    if (platform.openMany && jobs.length > 1) results.push(...(await platform.openMany(jobs.map((j) => j.url), { active: single })));
    else for (const job of jobs) results.push(await platform.open(job.url, { active: single }));
    jobs.forEach((job, i) => {
      if (results[i] === PRIVATE_BLOCKED) privateBlocked.push(job);
      else (results[i] ? done : blocked).push(job);
    });
    if (!platform.historyBeforeOpen && done.length) await saveHistory(addToHistory(history, done.map((j) => makeEntry(j.item, j.res))));
    done.forEach((job) => opened.add(job.item.key));
    done.forEach(() => platform.track?.('article-ouvert'));
    if (done.length) dirty = false;
    let learned = null;
    for (const job of done) if (job.chosen) learned = (await learnChoice(job.chosen.url, job.chosen.proxy)) ?? learned;
    // La fenêtre de l'extension se ferme dès que l'article s'ouvre : le message attendra sa prochaine ouverture.
    if (learned && platform.deferNotice) await platform.deferNotice(learned);
    render();
    if (privateBlocked.length) showPrivateBlocked(privateBlocked);
    else if (blocked.length) showBlocked(blocked);
    else if (learned && !platform.deferNotice) showLearned(learned, showNotice, firstUses);
    else if (firstUses.length) showFirstUse(firstUses);
    else if (single && platform.closeAfterOpen) platform.close();
  }

  /** Note la première utilisation d'un proxy (une nouvelle connexion sera demandée). */
  async function noteProxyUse(proxies) {
    const firsts = [];
    let next = settings;
    for (const p of new Set(proxies)) {
      const r = markProxyUsed(next, p.id);
      next = r.settings;
      if (r.firstUse) firsts.push(p);
    }
    if (next !== settings) {
      settings = next;
      await platform.storage.saveSettings(settings);
    }
    return firsts;
  }

  const firstUseText = (proxies) =>
    t('app.premiereOuvertureViaChaqueEtablissement', { 0: proxies.map(shortLabel).join(', ') });

  function showFirstUse(proxies) {
    showNotice(firstUseText(proxies), 'info');
  }

  async function openAll(confirmed) {
    // Les références sans DOI pas encore cherchées restent en attente : « Tout ouvrir » n'envoie pas leur texte.
    const ready = items.filter((it) => !awaitsSearch(it));
    const resolutions = await Promise.all(resolveAll(ready));
    const duplicates = findDuplicates(ready.map((it, i) => ({ key: it.key, res: resolutions[i] })));
    const list = ready.filter((it, i) => !duplicates.has(it.key) && isOpenable(resolutions[i]));
    // Par lots : au plus 15 onglets par clic, en sautant ce qui est déjà ouvert.
    const plan = planBatch(list.map((it) => it.key), opened);
    // Confirmation au premier clic seulement : les lots suivants sont annoncés par le bouton lui-même.
    const firstClick = plan.done === 0 || plan.restart;
    if (firstClick && plan.batch.length > CONFIRM_ABOVE && !confirmed) {
      confirmOpenAll = true;
      render();
      refocus('confirm-open-all');
      return;
    }
    confirmOpenAll = false;
    // Tout avait déjà été ouvert (« Tout rouvrir ») : on repart du début.
    if (plan.restart) list.forEach((it) => opened.delete(it.key));
    const batch = new Set(plan.batch);
    await openItems(list.filter((it) => batch.has(it.key)), { single: false });
    refocus('open-all');
  }

  async function openLogin(proxy) {
    const url = proxy.loginUrl;
    if (!url) return;
    await noteProxyUse([proxy]);
    const ok = await platform.open(url, { active: true });
    if (ok === PRIVATE_BLOCKED) showPrivateBlocked([{ url, title: t('app.pageDeConnexion', { 0: proxy.name }) }]);
    else if (!ok) showBlocked([{ url, title: t('app.pageDeConnexion', { 0: proxy.name }) }]);
    else if (platform.closeAfterOpen) platform.close();
  }

  // ---------- Lien direct et partage (version web) ----------

  async function handleShared(text) {
    pendingShared = null;
    setInput(text, false);
    // Plusieurs éléments, ou une ligne non reconnue à côté : la liste s'affiche, rien ne s'ouvre tout seul.
    if (items.length !== 1 || unrecognized.length) {
      platform.forgetShared?.();
      if (!items.length) showNotice(t('app.rienDeReconnuDansLe'), 'warn');
      return;
    }
    const [item] = items;
    if (awaitsSearch(item)) {
      // Référence sans DOI, ou titre, reçus par un lien ou un partage : le texte ne part qu'après validation.
      platform.forgetShared?.();
      showNotice(
        item.citation.byTitle
          ? t('app.niLienNiDoiNi4')
          : t('app.referenceSansDoiPourRetrouver'),
        'info',
      );
      return;
    }
    showNotice(t('app.ouvertureDeLArticle'), 'info');
    const [res] = await Promise.all(resolveAll([item]));
    if (item.kind === 'ref' && res.confidence !== 'sûr') {
      platform.forgetShared?.();
      render();
      showNotice(refWarning(item, res), 'warn');
      return;
    }
    if (res.status === 'foreign') {
      // Lien reçu (?url=, partage) qui passe par un autre site, sans article retrouvé : aucun départ automatique.
      platform.forgetShared?.();
      render();
      showNotice(foreignWarning(item), 'warn');
      return;
    }
    if (res.status === 'notfound') {
      platform.forgetShared?.();
      showNotice(t('app.verifiezLeOuTouchezOuvrir', { 0: res.message }), 'warn');
      return;
    }
    // L'accès libre d'abord, ici aussi : la version publiée libre s'ouvre sans proxy.
    const free = accessPlan(res).openFree?.url ?? null;
    // Le site est connu : l'établissement mémorisé passe en premier.
    const via = memoFor(item, res) ?? primary();
    await noteProxyUse(res.proxy && !free ? [via] : []);
    await saveHistory(addToHistory(history, [makeEntry(item, free ? { ...res, url: free, proxy: false } : res)]));
    opened.add(item.key);
    render();
    platform.track?.('article-ouvert');
    platform.navigate(free ?? urlFor(item, res, via));
  }

  // ---------- Page actuelle (extension uniquement) ----------

  /**
   * La fenêtre s'ouvre sur une page web : elle lit ce que la page dit d'elle-même (cinq balises « citation_… », voir
   * core/pagemeta.js), affiche le titre de l'article et propose « Page actuelle via le proxy », « PDF »,
   * « Copier le lien propre » et « Copier un lien Passe-Partout ». Sans ces balises, ou si Chrome refuse la lecture
   * de l'onglet, seule l'adresse de la page compte, comme avant.
   */
  async function initPageActions() {
    setChildren(ui.pageActions);
    ui.pageActions.hidden = true;
    if (!platform.currentTab) return;
    const tab = await platform.currentTab();
    if (!tab?.url || !/^https?:/i.test(tab.url)) return;
    const [found] = parseInput(tab.url, { proxies: known, own: chain }).items;
    if (!found || found.kind === 'foreign') return;
    const tags = (await platform.pageTags?.(tab.id)) ?? null;
    const meta = tags ? pageArticle(tags, tab.url, known) : { doi: null, title: null, pdf: null, journal: null, year: null };
    // Le DOI donné par la page complète ce que dit son adresse (ScienceDirect, par exemple, n'y met pas de DOI).
    const item = found.doi || !meta.doi ? found : { ...found, doi: meta.doi };
    const proxied = item.kind === 'proxied';
    const free = item.kind === 'free';
    /** Résolution complétée par ce que la page a dit : l'historique garde le titre et le DOI. */
    const complete = (res) => ({ ...res, doi: res.doi ?? item.doi ?? null, title: res.title ?? meta.title ?? null });
    const buttons = [];

    if (proxied && item.cleanUrl) {
      const current = proxyForUrl(tab.url, chain);
      const next = nextProxy(chain, current ? chain.slice(0, chain.indexOf(current) + 1).map((p) => p.id) : []);
      if (next && next !== current) {
        buttons.push(
          h(
            'button',
            {
              type: 'button',
              title: t('app.lEditeurDemandeDePayer'),
              onclick: async () => {
                await noteProxyUse([next]);
                const url = reopenWith(tab.url, next, known);
                if ((await platform.updateTab(tab.id, url)) === PRIVATE_BLOCKED) {
                  showPrivateBlocked([{ url, title: tab.title }]);
                  return;
                }
                // L'établissement essayé est retenu pour ce site ; la fenêtre le dira à sa prochaine ouverture.
                const learned = await learnChoice(item.cleanUrl, next);
                if (learned) await platform.deferNotice?.(learned);
                platform.close();
              },
            },
            t('app.essayerAvecLeProxySuivant', { 0: shortLabel(next) }),
          ),
        );
      }
    } else if (!proxied && !free) {
      const current = h('button', { type: 'button' }, t('app.pageActuelleViaLeProxy'));
      current.addEventListener('click', async () => {
        current.disabled = true;
        current.textContent = t('app.recherche');
        const res = complete((await Promise.all(resolveAll([item])))[0]);
        const via = memoFor(item, res) ?? primary();
        await noteProxyUse(res.proxy ? [via] : []);
        await saveHistory(addToHistory(history, [makeEntry(item, res)]));
        const url = urlFor(item, res, via);
        if ((await platform.updateTab(tab.id, url)) === PRIVATE_BLOCKED) {
          current.textContent = t('app.pageActuelleViaLeProxy');
          current.disabled = false;
          showPrivateBlocked([{ url, title: res.title || tab.title }]);
        } else platform.close();
      });
      buttons.push(current);
    }

    if (meta.pdf) {
      // Le PDF annoncé par la page (même site que l'article) : via le proxy de la page si elle est déjà proxifiée
      // par l'un de vos établissements, sinon via celui mémorisé pour ce site, ou le premier. Sans proxy s'il est libre.
      const pdf = h('button', { type: 'button', title: t('app.ouvrirLePdfDeCet') }, 'PDF');
      pdf.addEventListener('click', async () => {
        const direct = isFreeUrl(meta.pdf);
        const via = proxyForUrl(tab.url, chain) ?? rememberedProxy(meta.pdf, sites, chain) ?? primary();
        const url = direct ? meta.pdf : proxify(meta.pdf, via, known);
        if (!direct) await noteProxyUse([via]);
        // L'historique garde l'article (son adresse sans le proxy, son titre, son DOI), pas l'adresse du PDF.
        await saveHistory(addToHistory(history, [makeEntry(item, complete({ status: 'ok', url: item.url ?? tab.url, proxy: !direct && !free }))]));
        if ((await platform.open(url, { active: true })) === PRIVATE_BLOCKED) showPrivateBlocked([{ url, title: meta.title || tab.title }]);
        else platform.close();
      });
      buttons.push(pdf);
    }

    // Lien propre : le lien doi.org quand le DOI est connu ; sinon le lien d'origine d'une page proxifiée.
    const cleanUrl = proxied || item.foreign ? item.cleanUrl : null;
    if (item.doi || cleanUrl) {
      const copy = h('button', { type: 'button' }, t('app.copierLeLienPropre'));
      copy.addEventListener('click', async () => flashButton(copy, (await platform.clipboard.write(cleanLink({ doi: item.doi, url: cleanUrl }))) ? t('app.lienPropreCopie') : t('app.copieImpossible')));
      buttons.push(copy);
    }
    // Lien Passe-Partout vers l'article : son DOI s'il est connu, sinon l'adresse de la page sans le proxy.
    buttons.push(shareButton(articleOf(item, null), 'share-page', { cls: null }));

    const shown = buttons.filter(Boolean);
    if (!shown.length && !meta.title) return;
    const where = [meta.journal, meta.year].filter(Boolean).join(' · ');
    setChildren(
      ui.pageActions,
      meta.title ? h('div', { class: 'page-title' }, h('strong', { title: meta.title }, meta.title), where ? h('span', { class: 'muted small' }, where) : null) : null,
      ...shown,
    );
    ui.pageActions.hidden = false;
  }

  // ---------- Historique ----------

  async function saveHistory(next) {
    history = next;
    await platform.storage.saveHistory(history);
    if (!$('panel-history').hidden) renderHistory();
  }

  function formatDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(locale(), { dateStyle: 'short', timeStyle: 'short' }).format(d);
  }

  function renderHistory() {
    const focusId = document.activeElement?.dataset?.focusId;
    if (ghost) {
      ui.btnClearHistory.disabled = true;
      ui.exportBar.hidden = true;
      setChildren(ui.historyList,
        h('li', { class: 'empty ghost-empty' }, h('strong', {}, t('app.modeFantomeRienNEst')), t('app.desactivezLeDansLesReglages')),
      );
      return;
    }
    ui.btnClearHistory.disabled = history.length === 0;
    const keys = new Set(history.map(historyKey));
    for (const key of [...selected]) if (!keys.has(key)) selected.delete(key);
    ui.exportBar.hidden = history.length === 0;
    updateExportBar();
    if (!history.length) {
      setChildren(ui.historyList, h('li', { class: 'empty' }, t('app.aucunArticleOuvertPourL')));
      return;
    }
    setChildren(ui.historyList,
      ...history.map((entry, i) => {
        const title = entryTitle(entry);
        const meta = [formatDate(entry.at), entryDetails(entry)].filter(Boolean).join(' · ');
        const key = historyKey(entry);
        return h(
          'li',
          { class: 'item history-item' },
          h('input', {
            type: 'checkbox',
            class: 'pick',
            'aria-label': t('app.selectionner', { 0: title }),
            'data-focus-id': `pick:${i}`,
            checked: selected.has(key),
            onchange: (event) => {
              if (event.currentTarget.checked) selected.add(key);
              else selected.delete(key);
              updateExportBar();
            },
          }),
          h('div', { class: 'item-main' }, h('div', { class: 'item-title', title }, title), h('div', { class: 'item-sub' }, meta)),
          h(
            'div',
            { class: 'item-actions' },
            h('button', { type: 'button', class: 'small', 'data-focus-id': `reopen:${i}`, onclick: () => reopen(entry) }, t('app.rouvrir')),
            entry.proxy ? withMenu(t('app.rouvrirAvecUnAutreEtablissement'), `rewith:${i}`, (p) => reopen(entry, p)) : null,
            entry.pmc && entry.proxy
              ? h(
                  'button',
                  { type: 'button', class: 'small ghost', 'data-focus-id': `history-pmc:${i}`, title: t('app.texteIntegralEnAccesLibre'), onclick: () => reopen(entry, null, pmcUrl(entry.pmc)) },
                  t('app.accesLibrePmc'),
                )
              : null,
            copyButton(t('app.copierLeLienPropre'), () => cleanLink(entry), `history-copy:${i}`),
            shareButton(entry, `history-share:${i}`, { say: exportStatus }),
          ),
        );
      }),
    );
    refocus(focusId);
  }

  // ---------- Export vers Zotero (identifiants, fichier RIS) ----------

  const selectedEntries = () => history.filter((entry) => selected.has(historyKey(entry)));

  function updateExportBar() {
    const n = selectedEntries().length;
    ui.selectAll.checked = n > 0 && n === history.length;
    ui.selectAll.indeterminate = n > 0 && n < history.length;
    ui.selectionCount.textContent = n ? plural('app.selectionnes', n) : t('app.cochezLesArticlesAExporter');
    ui.btnCopyIds.disabled = n === 0;
    ui.btnExportRis.disabled = n === 0;
    ui.btnShareList.disabled = n === 0;
  }

  function onSelectAll() {
    if (ui.selectAll.checked) history.forEach((entry) => selected.add(historyKey(entry)));
    else selected.clear();
    renderHistory();
  }

  function exportStatus(content, tone = 'info') {
    setChildren(ui.exportStatus, typeof content === 'string' ? h('p', {}, content) : content);
    ui.exportStatus.className = `notice notice-${tone}`;
    ui.exportStatus.hidden = false;
  }

  async function copyIdentifiers() {
    const { text, count, skipped } = zoteroIdentifiers(selectedEntries());
    if (!count) {
      exportStatus(t('app.aucunDoiNiPmidDans'), 'warn');
      return;
    }
    const ok = await platform.clipboard.write(text);
    if (!ok) {
      exportStatus(t('app.copieImpossibleVotreNavigateurA'), 'warn');
      return;
    }
    exportStatus(
      h(
        'div',
        {},
        h('p', {}, h('strong', {}, plural('app.identifiantsCopies', count)), t('app.dansZoteroCliquezSurLa')),
        skipped ? h('p', {}, plural('app.articlesSansIdentifiant', skipped)) : null,
      ),
      'ok',
    );
  }

  /** Historique : lien vers les articles cochés. Trop long : on le dit, et on propose de réduire la sélection. */
  async function copySelectionLink() {
    const entries = selectedEntries();
    const plan = shareListLink(entries, { known });
    const left = plan.skipped ? plural('app.articlesHorsDuLien', plan.skipped) : null;
    if (plan.url) {
      await copyShareLink(plan.url, exportStatus, left);
      return;
    }
    if (!plan.fits) {
      exportStatus(t('app.aucunDesArticlesCochesN'), 'warn');
      return;
    }
    const keepFirst = async () => {
      // On garde, dans l'ordre de l'historique, les articles cochés qui tiennent dans un lien.
      let kept = [];
      for (const entry of entries) {
        if (!shareListLink([...kept, entry], { known }).url) break;
        kept = [...kept, entry];
      }
      selected.clear();
      for (const entry of kept) selected.add(historyKey(entry));
      renderHistory();
      await copyShareLink(shareListLink(kept, { known }).url, exportStatus, t('app.laSelectionAEteReduite', { 0: kept.length }));
    };
    exportStatus(
      h(
        'div',
        {},
        h('p', {}, h('strong', {}, t('app.selectionTropLonguePourUn')), t('app.unLienNeDepassePas2', { 0: SHARE_MAX, 1: plan.fits, 2: plan.count })),
        h('p', {}, h('button', { type: 'button', class: 'small', 'data-focus-id': 'share-keep-first', onclick: keepFirst }, t('app.garderLesPremiersEtCopier', { 0: plan.fits }))),
      ),
      'warn',
    );
    refocus('share-keep-first');
  }

  /** Enregistre un fichier texte (lien de téléchargement temporaire). */
  function downloadText(filename, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
    const link = h('a', { href: url, download: filename, hidden: true });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function exportRis() {
    const entries = selectedEntries();
    if (!entries.length) return;
    const button = ui.btnExportRis;
    button.disabled = true;
    button.textContent = t('app.preparation');
    exportStatus(t('app.rechercheDesNoticesDansCrossref', { 0: entries.length }), 'info');
    try {
      const metas = await resolver.metadataForAll(entries);
      const records = entries.map((entry, i) => recordForEntry(entry, metas[i]));
      const filename = risFilename();
      // BOM UTF-8 : les accents s'affichent correctement dans tous les logiciels.
      downloadText(filename, `\uFEFF${toRis(records)}`, 'application/x-research-info-systems');
      const missing = metas.filter((m, i) => !m && (entries[i].doi || entries[i].pmid)).length;
      exportStatus(
        h(
          'div',
          {},
          h('p', {}, h('strong', {}, plural('app.fichierEnregistre', entries.length, { file: filename })), t('app.dansZoteroFichierImporterPuis')),
          missing ? h('p', {}, plural('app.noticesIncompletes', missing)) : null,
        ),
        'ok',
      );
    } catch (err) {
      exportStatus(t('app.exportImpossible', { 0: err?.message || err }), 'warn');
    } finally {
      button.textContent = t('app.exporterEnRis');
      updateExportBar();
    }
  }

  /**
   * Rouvre un article de l'historique : via le proxy (celui choisi avec « Avec… », sinon celui mémorisé pour son site,
   * sinon le premier), ou à l'adresse libre donnée (PubMed Central).
   */
  async function reopen(entry, chosen = null, freeUrl = null) {
    const proxy = chosen ?? rememberedProxy(entry.url, sites, chain) ?? primary();
    const url = freeUrl ?? (entry.proxy && proxy ? proxify(entry.url, proxy, known) : entry.url);
    const updated = { ...entry, at: new Date().toISOString() };
    const firstUses = entry.proxy && !freeUrl ? await noteProxyUse([proxy]) : [];
    if (platform.historyBeforeOpen) await saveHistory(addToHistory(history, [updated]));
    const ok = await platform.open(url, { active: true });
    if (ok === PRIVATE_BLOCKED) {
      selectTab('open');
      showPrivateBlocked([{ url, title: entryTitle(entry) }]);
      return;
    }
    if (!ok) {
      selectTab('open');
      showBlocked([{ url, title: entryTitle(entry), entry: updated }]);
      return;
    }
    platform.track?.('article-ouvert');
    if (!platform.historyBeforeOpen) await saveHistory(addToHistory(history, [updated]));
    // « Rouvrir avec… » : l'établissement choisi est retenu pour le site de l'article.
    const learned = chosen && entry.proxy && !freeUrl ? await learnChoice(entry.url, chosen) : null;
    if (learned && platform.deferNotice) await platform.deferNotice(learned);
    if (learned && !platform.deferNotice) showLearned(learned, exportStatus, firstUses);
    else if (firstUses.length) {
      selectTab('open');
      showFirstUse(firstUses);
    } else if (platform.closeAfterOpen) platform.close();
  }

  function resetClearButton() {
    clearArmed = false;
    clearTimeout(clearTimer);
    ui.btnClearHistory.textContent = t('app.effacerLHistorique');
    ui.btnClearHistory.classList.remove('armed');
  }

  async function onClearHistory() {
    if (!clearArmed) {
      clearArmed = true;
      ui.btnClearHistory.textContent = t('app.confirmerToutEffacer');
      ui.btnClearHistory.classList.add('armed');
      clearTimer = setTimeout(resetClearButton, 5000);
      return;
    }
    resetClearButton();
    selected.clear();
    ui.exportStatus.hidden = true;
    await saveHistory([]);
    renderHistory();
  }

  // ---------- Établissements : choix et réglages ----------

  async function saveSettings(next, message) {
    settings = normalizeSettings(next, catalog);
    recompute();
    await platform.storage.saveSettings(settings);
    // Retirer un établissement efface ce qui avait été retenu pour lui.
    await saveSites(pruneSites(sites, settings.proxies.map((p) => p.id)));
    applySettings();
    if (message) settingsStatus(message, 'ok');
  }

  function settingsStatus(text, tone) {
    ui.settingsStatus.textContent = text;
    ui.settingsStatus.className = `notice notice-${tone}`;
    ui.settingsStatus.hidden = false;
  }

  /** Formulaire « proxy personnalisé » (nom, modèle, suffixe d'hôte, page de connexion). */
  function customForm(idPrefix, submitLabel, onSubmit) {
    const values = { name: '', template: '', hostSuffix: '', loginUrl: '' };
    const form = h('form', { class: 'custom-form', novalidate: true });
    const field = (name, label, errors, attrs = {}) => {
      const id = `${idPrefix}-${name}`;
      return h(
        'div',
        { class: 'field' },
        h('label', { for: id }, label),
        h('input', {
          id,
          type: 'text',
          value: values[name],
          spellcheck: 'false',
          autocomplete: 'off',
          'aria-invalid': errors[name] ? 'true' : null,
          'aria-describedby': errors[name] ? `${id}-error` : null,
          ...attrs,
          oninput: (event) => {
            values[name] = event.target.value;
            if (name === 'name') refreshProposal();
          },
        }),
        errors[name] ? h('p', { class: 'field-error', id: `${id}-error` }, errors[name]) : null,
      );
    };
    // « Proposer cet établissement » : sur GitHub, ou par courriel (sans compte) quand l'adresse de contact existe.
    const proposeGithub = h('a', { target: '_blank', rel: 'noopener', class: 'small' }, t('app.proposerCetEtablissementPourLa'));
    const proposeMail = h('a', { class: 'small' }, t('app.ouParEMail'));
    const refreshProposal = () => {
      proposeGithub.href = proposeIssueUrl(values.name);
      const mail = proposeMailUrl(values.name, reportContext());
      proposeMail.hidden = !mail;
      if (mail) proposeMail.href = mail;
    };
    const draw = (errors = {}) => {
      refreshProposal();
      setChildren(form,
        field('name', t('app.nom'), errors, { placeholder: t('app.universiteDExemple') }),
        field('template', t('app.modeleDUrl'), errors, { placeholder: 'https://ezproxy.univ-exemple.fr/login?url={url}' }),
        h('p', { class: 'help' }, t('app.adresseBruteDeLArticle')),
        field('hostSuffix', t('app.suffixeDHote'), errors, { placeholder: 'ezproxy.univ-exemple.fr' }),
        field('loginUrl', t('app.pageDeConnexionFacultatif'), errors, { placeholder: 'https://ezproxy.univ-exemple.fr/login' }),
        h(
          'div',
          { class: 'row' },
          h('button', { type: 'submit', class: 'primary' }, submitLabel),
          proposeGithub,
          proposeMail,
        ),
      );
    };
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      for (const k of Object.keys(values)) values[k] = values[k].trim();
      if (!values.hostSuffix) values.hostSuffix = suggestHostSuffix(values.template);
      const errors = validateProxy(values);
      if (Object.keys(errors).length) {
        draw(errors);
        form.querySelector('[aria-invalid="true"]')?.focus();
        return;
      }
      onSubmit({ ...values });
    });
    draw();
    return form;
  }

  function showChooser() {
    $('main-ui').hidden = true;
    ui.chip.hidden = true;
    closePrimaryMenu();
    $('panel-choose').hidden = false;
    if (!choosePicker) {
      choosePicker = createPicker({
        catalog,
        initialId: settings.proxies.find((p) => p.kind === 'establishment')?.id ?? catalog.defaultId,
        idPrefix: 'choose',
        onChange: (e) => {
          const button = $('btn-choose');
          button.disabled = !e;
          button.textContent = e ? t('app.valider', { name: `${e.shortName ? `${e.shortName} — ` : ''}${e.name}` }) : t('app.choisissezUnEtablissement');
        },
        onActivate: (e) => chooseEstablishment(e),
      });
      setChildren($('choose-picker'), choosePicker.element);
      $('btn-choose').addEventListener('click', () => chooseEstablishment(choosePicker.selected()));
      setChildren($('choose-custom-body'),
        customForm('choose-custom', t('app.utiliserCeProxy'), (values) => finishChoice(addCustomProxy(withProxies(settings, []), values))),
      );
    }
    choosePicker.focus();
  }

  function chooseEstablishment(e) {
    if (!e) return;
    const custom = settings.chosen ? settings.proxies.filter((p) => p.kind === 'custom') : [];
    finishChoice(withProxies(settings, [{ kind: 'establishment', id: e.id }, ...custom]));
  }

  /** Mesure d'audience (version web) : l'établissement principal, une fois par visite. Rien pour l'extension. */
  function reportEstablishment() {
    const p = primary();
    if (!settings.chosen || !p || !platform.trackEstablishment) return;
    // Un proxy personnalisé n'a pas d'identifiant public : on ne transmet rien de son nom ni de son adresse.
    platform.trackEstablishment(p.kind === 'establishment' ? p.id : 'perso');
  }

  async function finishChoice(next) {
    await saveSettings({ ...next, chosen: true });
    showMain();
    reportEstablishment();
    await platform.afterChoose?.(chain, settings);
    const p = primary();
    const lines = [h('p', {}, t('app.cEstEnregistreVosArticles', { 0: proxyLabel(p) }))];
    if (platform.storage.available === false) {
      const link = `${PAGES_URL}?etab=${encodeURIComponent(settings.proxies.filter((x) => x.kind === 'establishment').map((x) => x.id).join(','))}`;
      lines.push(h('p', {}, t('app.ceNavigateurNEnregistrePas'), h('a', { href: link }, link)));
    }
    if (platform.afterChooseHint) lines.push(h('p', {}, platform.afterChooseHint));
    showNotice(h('div', {}, lines), 'ok');
    if (pendingShared) await handleShared(pendingShared);
  }

  function showMain() {
    $('panel-choose').hidden = true;
    $('main-ui').hidden = false;
    ui.chip.hidden = false;
    ui.input.focus();
  }

  // ---------- Sélecteur d'établissement (pastille du haut) ----------

  const primaryMenu = () => $('primary-menu');

  function closePrimaryMenu({ focusChip = false } = {}) {
    if (primaryMenu().hidden) return;
    primaryMenu().hidden = true;
    ui.chip.setAttribute('aria-expanded', 'false');
    if (focusChip) ui.chip.focus();
  }

  /** Un seul établissement : la pastille mène aux Réglages. Plusieurs : elle ouvre le sélecteur. */
  function onChipClick() {
    if (chain.length < 2) {
      selectTab('settings');
      return;
    }
    if (!primaryMenu().hidden) {
      closePrimaryMenu();
      return;
    }
    const items = chain.map((p, i) =>
      h(
        'button',
        {
          type: 'button',
          role: 'menuitemradio',
          'aria-checked': String(i === 0),
          onclick: () => choosePrimary(p),
        },
        badge(p, 'sm'),
        h('span', { class: 'chip-menu-name' }, proxyLabel(p)),
        i === 0 ? h('span', { class: 'chip-menu-check', 'aria-hidden': 'true' }, '✓') : null,
      ),
    );
    items.push(
      h(
        'button',
        {
          type: 'button',
          role: 'menuitem',
          class: 'chip-menu-manage',
          onclick: () => {
            closePrimaryMenu();
            selectTab('settings');
          },
        },
        t('app.gererMesEtablissements'),
      ),
    );
    setChildren(primaryMenu(), h('p', { class: 'chip-menu-title' }, t('app.ouvrirDAbordVia')), ...items);
    primaryMenu().hidden = false;
    ui.chip.setAttribute('aria-expanded', 'true');
    primaryMenu().querySelector('[aria-checked="true"]')?.focus();
  }

  /** Clavier dans le sélecteur : flèches, Début, Fin, Échap. */
  function onPrimaryMenuKey(event) {
    const buttons = [...primaryMenu().querySelectorAll('button')];
    const i = buttons.indexOf(document.activeElement);
    const go = (j) => {
      event.preventDefault();
      buttons[(j + buttons.length) % buttons.length]?.focus();
    };
    if (event.key === 'ArrowDown') go(i + 1);
    else if (event.key === 'ArrowUp') go(i - 1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(buttons.length - 1);
    else if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      closePrimaryMenu({ focusChip: event.key === 'Escape' });
    }
  }

  /** L'établissement choisi passe en tête de la liste (le même ordre que dans les Réglages). */
  async function choosePrimary(p) {
    closePrimaryMenu({ focusChip: true });
    if (p === primary()) return;
    await saveSettings(placeProxy(settings, p.id, 0));
    showNotice(t('app.vosArticlesSOuvrentMaintenant', { 0: proxyLabel(p) }), 'info');
  }

  function applySettings() {
    const p = primary();
    closePrimaryMenu();
    setChildren(ui.chip, badge(p, 'sm'), h('span', {}, shortLabel(p)), chain.length > 1 ? h('span', { class: 'chip-caret', 'aria-hidden': 'true' }, '▾') : null);
    ui.chip.title = chain.length > 1 ? t('app.vosArticlesSOuvrentD', { 0: p.name }) : t('app.vosArticlesSOuvrentVia', { 0: p.name });
    if (chain.length > 1) ui.chip.setAttribute('aria-haspopup', 'menu');
    else ui.chip.removeAttribute('aria-haspopup');
    renderLoginLine();
    lastText = null;
    update();
    if (!$('panel-settings').hidden) renderSettings();
  }

  function renderLoginLine() {
    const withLogin = chain.filter((p) => p.loginUrl);
    ui.loginLine.hidden = !withLogin.length;
    setChildren(ui.loginLine,
      h('span', {}, t('app.seConnecter')),
      ...withLogin.map((p) => h('button', { type: 'button', class: 'login-button', title: t('app.pageDeConnexion', { 0: p.name }), onclick: () => openLogin(p) }, badge(p, 'sm'), shortLabel(p))),
      h('span', { class: 'muted' }, t('app.vousSaisissezVosIdentifiantsSur')),
    );
  }

  function prioRow(p, index, count) {
    const entry = p.kind === 'establishment' ? catalog.get(p.id) : null;
    const sub = [p.kind === 'custom' ? t('app.proxyPersonnalise') : [p.city, TYPE_LABELS[entry?.type]].filter(Boolean).join(' · '), index === 0 ? t('app.utiliseEnPremier') : null].filter(Boolean).join(' · ');
    const li = h(
      'li',
      { class: 'item prio-item', draggable: 'true', 'data-id': p.id },
      h('span', { class: 'drag', title: t('app.faireGlisserPourChangerL'), 'aria-hidden': 'true' }, '⋮⋮'),
      badge(p),
      h(
        'div',
        { class: 'item-main' },
        h('div', { class: 'item-title' }, p.name, p.needsCheck ? h('span', { class: 'tag tag-warn' }, t('app.aVerifier2')) : null),
        h('div', { class: 'item-sub' }, sub),
        p.note ? h('div', { class: 'picker-note' }, noteText(p.note)) : null,
        h(
          'div',
          { class: 'prio-links' },
          h('button', { type: 'button', class: 'linklike small', disabled: count <= 1, onclick: () => saveSettings(removeProxy(settings, p.id), t('app.retire', { 0: shortLabel(p) })) }, t('app.retirer')),
          entry ? h('a', { href: reportIssueUrl(entry), target: '_blank', rel: 'noopener', class: 'small' }, t('app.signalerUneErreur')) : null,
          // Sans compte GitHub : un courriel pré-rempli, quand l'adresse de contact de l'outil est renseignée.
          entry && reportMailUrl(entry) ? h('a', { href: reportMailUrl(entry, reportContext()), class: 'small', title: t('app.signalerCetteErreurParE') }, t('app.ouParEMail')) : null,
        ),
      ),
      h(
        'div',
        { class: 'prio-arrows' },
        h('button', { type: 'button', class: 'small icon', 'aria-label': t('app.monter', { 0: p.name }), 'data-focus-id': `up:${p.id}`, disabled: index === 0, onclick: () => move(p.id, -1, `up:${p.id}`) }, '↑'),
        h('button', { type: 'button', class: 'small icon', 'aria-label': t('app.descendre', { 0: p.name }), 'data-focus-id': `down:${p.id}`, disabled: index === count - 1, onclick: () => move(p.id, 1, `down:${p.id}`) }, '↓'),
      ),
    );
    li.addEventListener('dragstart', (event) => {
      event.dataTransfer.setData('text/plain', p.id);
      event.dataTransfer.effectAllowed = 'move';
      li.classList.add('dragging');
    });
    li.addEventListener('dragend', () => li.classList.remove('dragging'));
    li.addEventListener('dragover', (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      li.classList.add('drop-target');
    });
    li.addEventListener('dragleave', () => li.classList.remove('drop-target'));
    li.addEventListener('drop', (event) => {
      event.preventDefault();
      li.classList.remove('drop-target');
      const id = event.dataTransfer.getData('text/plain');
      if (id && id !== p.id) saveSettings(placeProxy(settings, id, index), t('app.ordreEnregistre'));
    });
    return li;
  }

  async function move(id, delta, focusId) {
    await saveSettings(moveProxy(settings, id, delta), t('app.ordreEnregistre'));
    refocus(focusId);
    if (document.activeElement?.disabled || !root.contains(document.activeElement)) refocus(focusId.replace(/^up:|^down:/, delta < 0 ? 'down:' : 'up:'));
  }

  // ---------- Lien prêt à l'emploi « ?etab= » différent des réglages : rien n'est écrasé, on propose ----------

  function showLinkBanner(link) {
    const box = $('link-banner');
    const names = (ids) =>
      ids
        .map((id) => catalog.get(id))
        .filter(Boolean)
        .map((e) => e.shortName || e.name)
        .join(', ');
    const choice = (label, cls, next, message) =>
      h(
        'button',
        {
          type: 'button',
          class: cls,
          onclick: async () => {
            box.hidden = true;
            setChildren(box);
            await saveSettings(next());
            if (message) showNotice(message, 'info');
            ui.input.focus();
          },
        },
        label,
      );
    setChildren(
      box,
      h('p', {}, h('strong', {}, t('app.ceLienEstReglePour', { 0: names(link.ids) })), t('app.vosReglagesNOntPas', { 0: shortLabel(primary()) })),
      h(
        'p',
        { class: 'link-banner-actions' },
        choice(t('app.ajouter'), 'small primary', () => addFromLink(settings, link.missing), plural('app.ajoutesAVosEtablissements', link.missing.length, { names: names(link.missing) })),
        choice(t('app.remplacerMesReglages'), 'small', () => replaceWithLink(settings, link.ids), t('app.vosReglagesSontRemplacesVos', { 0: names(link.ids) })),
        choice(t('app.garderMesReglages'), 'small ghost', () => declineLink(settings, link.ids), null),
      ),
    );
    box.hidden = false;
  }

  // ---------- Mode fantôme ----------

  function renderGhostBadge() {
    $('ghost-badge').hidden = !ghost;
    document.body.classList.toggle('ghost-mode', ghost);
  }

  /** Activation (après confirmation) ou désactivation. L'adaptateur de stockage fait le reste. */
  async function setGhost(on) {
    ghostConfirm = false;
    ghost = await platform.storage.setGhost(on);
    history = []; // effacé à l'activation ; repart de zéro à la désactivation
    sites = []; // les sites mémorisés aussi
    selected.clear();
    ui.exportStatus.hidden = true;
    renderGhostBadge();
    renderGhostSettings();
    renderSites();
    if (!$('panel-history').hidden) renderHistory();
    settingsStatus(
      ghost ? t('app.modeFantomeActiveLHistorique') : t('app.modeFantomeDesactiveLHistorique'),
      'ok',
    );
    refocus('ghost-mode');
  }

  function readyLink() {
    const ids = settings.proxies.filter((p) => p.kind === 'establishment').map((p) => p.id);
    return ids.length ? `${PAGES_URL}?etab=${ids.join(',')}` : null;
  }

  function renderGhostSettings() {
    const checkbox = h('input', {
      type: 'checkbox',
      id: 'ghost-mode',
      role: 'switch',
      'data-focus-id': 'ghost-mode',
      checked: ghost,
      onchange: (event) => {
        if (!event.target.checked) {
          setGhost(false);
          return;
        }
        event.target.checked = false; // pas avant la confirmation
        ghostConfirm = true;
        renderGhostSettings();
        refocus('ghost-confirm');
      },
    });
    const nodes = [
      h('label', { class: 'radio', for: 'ghost-mode' }, checkbox, t('app.neRienEnregistrerNiHistorique')),
      h('p', { class: 'muted small' }, t('app.seulsLEtatDuMode')),
    ];
    if (ghostConfirm) {
      nodes.push(
        h(
          'div',
          { class: 'notice notice-warn ghost-confirm', role: 'alertdialog', 'aria-label': t('app.confirmerLeModeFantome') },
          h('p', {}, h('strong', {}, t('app.lHistoriqueEtLesSites')), t('app.activerLeModeFantome')),
          h(
            'p',
            { class: 'row' },
            h('button', { type: 'button', class: 'danger', 'data-focus-id': 'ghost-confirm', onclick: () => setGhost(true) }, t('app.activerEtEffacerLHistorique')),
            h(
              'button',
              {
                type: 'button',
                class: 'ghost',
                onclick: () => {
                  ghostConfirm = false;
                  renderGhostSettings();
                  refocus('ghost-mode');
                },
              },
              t('app.annuler'),
            ),
          ),
        ),
      );
    }
    if (platform.privateWindows) {
      // Extension : fenêtre de navigation privée ; la bascule automatique n'y marche que si l'extension y est autorisée.
      const status = h('p', { class: 'small' });
      nodes.push(
        h('p', { class: 'muted small' }, t('app.lesArticlesSOuvrentDans')),
        status,
      );
      platform.incognitoAllowed?.().then((allowed) => {
        setChildren(status,
          ...(allowed
            ? [t('app.passePartoutEstAutoriseEn')]
            : [
                t('app.laBasculeAutomatiqueNeFonctionne'),
                h('button', { type: 'button', class: 'small', onclick: () => platform.openExtensionSettings?.() }, t('app.ouvrirLaPageDeL')),
                t('app.puisActivezAutoriserEnMode'),
              ]),
        );
      });
    } else {
      // Version web : la page ne peut pas imposer la navigation privée.
      const link = readyLink();
      nodes.push(
        h(
          'p',
          { class: 'muted small' },
          t('app.laVersionWebNePeut'),
          t('app.pourLEviterOuvrezPasse'),
          link ? t('app.avecVotreLienPretA') : '.',
        ),
        link ? h('p', { class: 'small' }, h('code', { class: 'ready-link' }, link), ' ', copyButton(t('app.copier'), () => link, 'copy-ghost-link')) : null,
        h('p', { class: 'muted small' }, t('app.enNavigationPriveeMemeVotre')),
      );
    }
    setChildren($('ghost-settings'), ...nodes.filter(Boolean));
  }

  function renderSettings() {
    const proxies = chosenProxies(settings, catalog);
    setChildren(ui.prioList, ...proxies.map((p, i) => prioRow(p, i, proxies.length)));
    if (!addPicker) {
      addPicker = createPicker({ catalog, idPrefix: 'add', onActivate: (e) => addChosen(e) });
      setChildren($('add-picker'), addPicker.element);
      $('btn-add-establishment').addEventListener('click', () => addChosen(addPicker.selected()));
      setChildren($('custom-body'),
        customForm('custom', t('app.ajouterCeProxy'), async (values) => {
          await saveSettings(addCustomProxy(settings, values), t('app.ajoute', { 0: values.name }));
          $('add-custom').open = false;
        }),
      );
    }
    addPicker.setExclude(new Set(settings.proxies.filter((p) => p.kind === 'establishment').map((p) => p.id)));
    renderSites();
    renderBookmarklet();
    renderGhostSettings();
    platform.renderSettingsExtra?.($('settings-extra'), { settings, chain, save: saveSettings, h });
    renderLanguage();
    renderAbout();
  }

  /** Réglages : « Langue ». Le choix est enregistré avec les réglages, puis la fenêtre est redessinée dans cette langue. */
  function renderLanguage() {
    const select = h(
      'select',
      {
        id: 'language',
        onchange: async (event) => {
          settings = normalizeSettings({ ...settings, language: event.target.value }, catalog);
          await platform.storage.saveSettings(settings);
          platform.reload();
        },
      },
      // Chaque langue porte son propre nom : il ne se traduit pas.
      h('option', { value: 'fr', selected: getLanguage() === 'fr' }, 'Français'),
      h('option', { value: 'en', selected: getLanguage() === 'en' }, 'English'),
    );
    setChildren(
      $('language-settings'),
      h('h2', { class: 'about-title' }, h('label', { for: 'language' }, t('app.langue'))),
      h('p', {}, select),
      h('p', { class: 'muted small' }, t('app.langueNote')),
    );
  }

  /**
   * Réglages : « Sites mémorisés ». Pour chaque site, l'établissement vers lequel ses articles partent d'abord,
   * avec « Oublier » ; « Tout oublier » vide la table. Rien avec un seul établissement et une table vide.
   */
  function renderSites() {
    const box = $('sites-settings');
    const rows = sites.map((s) => ({ ...s, p: chain.find((p) => p.id === s.proxy) })).filter((s) => s.p);
    if (!rows.length && chain.length < 2) {
      setChildren(box);
      return;
    }
    const forget = async (list, message) => {
      await saveSites(list);
      renderSites();
      settingsStatus(message, 'ok');
    };
    let body;
    if (ghost) body = h('p', { class: 'small' }, t('app.modeFantomeAucunSiteN'));
    else if (!rows.length) body = h('p', { class: 'small' }, t('app.aucunSiteMemorisePourL'));
    else {
      body = h(
        'ul',
        { class: 'items sites' },
        rows.map((s) =>
          h(
            'li',
            { class: 'item site-item' },
            badge(s.p, 'sm'),
            h('div', { class: 'item-main' }, h('div', { class: 'item-title' }, s.site), h('div', { class: 'item-sub' }, t('app.dAbordVia', { 0: proxyLabel(s.p) }))),
            h(
              'div',
              { class: 'item-actions' },
              h(
                'button',
                { type: 'button', class: 'small', 'aria-label': t('app.oublier', { 0: s.site }), 'data-focus-id': `forget:${s.site}`, onclick: () => forget(sites.filter((x) => x.site !== s.site), t('app.oublie', { 0: s.site })) },
                t('app.oublier2'),
              ),
            ),
          ),
        ),
      );
    }
    setChildren(
      box,
      h('h2', { class: 'about-title' }, t('app.sitesMemorises')),
      h(
        'p',
        { class: 'muted small' },
        t('app.quandUnSiteSOuvre'),
      ),
      body,
      rows.length && !ghost ? h('p', {}, h('button', { type: 'button', class: 'small danger', 'data-focus-id': 'forget-all', onclick: () => forget([], t('app.sitesMemorisesOublies')) }, t('app.toutOublier'))) : null,
    );
  }

  /**
   * Favori « Via ma fac » (version web) : pour rouvrir la page en cours via le proxy principal, sans extension.
   * Le lien ne s'exécute pas ici (la page l'interdit) : il se glisse dans la barre de favoris.
   */
  function renderBookmarklet() {
    const box = $('bookmarklet-settings');
    const proxy = primary();
    const url = platform.bookmarklet && proxy ? bookmarkletUrl(proxy) : null;
    if (!url) {
      setChildren(box);
      return;
    }
    const status = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' });
    const link = h(
      'a',
      {
        href: url,
        class: 'bookmarklet',
        title: t('app.aGlisserDansLaBarre'),
        onclick: (event) => {
          event.preventDefault();
          status.textContent = t('app.ceBoutonNeSeClique');
        },
      },
      t('app.viaMaFac'),
    );
    setChildren(
      box,
      h('h2', { class: 'about-title' }, t('app.favoriViaMaFac')),
      h('p', { class: 'muted small' }, t('app.pourLesOrdinateursOuL', { 0: shortLabel(proxy) })),
      platform.mobile
        ? h('p', { class: 'small' }, t('app.surTelephoneCopiezLeCode'))
        : h('p', { class: 'small' }, t('app.glissezCeBoutonDansLa'), link, t('app.surLaPageDUn')),
      h('p', { class: 'small' }, copyButton(t('app.copierLeCode'), () => url, 'copy-bookmarklet'), t('app.pourCreerLeFavoriA')),
      status,
      h('p', { class: 'muted small' }, t('app.leFavoriVautPourVotre')),
    );
  }

  async function addChosen(e) {
    if (!e) return;
    await saveSettings(addEstablishment(settings, e.id), t('app.ajouteIlDemanderaSaPropre', { 0: e.shortName || e.name }));
    await platform.afterChoose?.(chain, settings);
  }

  function renderAbout() {
    const ready = readyLink();
    setChildren($('about'),
      h('p', {}, h('strong', {}, `Passe-Partout${platform.version ? ` v${platform.version}` : ''}`), ' · ', SIGNATURE, ' · ', h('a', { href: REPO_URL, target: '_blank', rel: 'noopener' }, t('app.codeSourceGithub'))),
      h(
        'p',
        { class: 'muted' },
        t('app.outilNonOfficielSansLien'),
        h('a', { href: platform.kind === 'web' ? 'etablissements.html' : `${PAGES_URL}etablissements.html`, target: '_blank', rel: 'noopener' }, t('app.listeDesEtablissementsPrisEn', { 0: catalog.list.length })),
        t('app.versionDu', { date: catalog.version }),
      ),
      ready
        ? h(
            'p',
            {},
            t('app.versionWebPreteAL'),
            h('code', { class: 'ready-link' }, ready),
            ' ',
            copyButton(t('app.copier'), () => ready, 'copy-ready'),
          )
        : null,
      platform.storeUrl
        ? h(
            'p',
            { id: 'about-store' },
            h('a', { href: platform.storeUrl, target: '_blank', rel: 'noopener' }, t('app.installerLExtensionChrome')),
            t('app.surVotreOrdinateurPersonnelBouton'),
          )
        : null,
      platform.helpUrl ? h('p', {}, h('a', { href: platform.helpUrl, target: '_blank', rel: 'noopener' }, t('app.passePartoutSurTelephoneAndroid'))) : null,
      h('p', { class: 'muted' }, platform.storageNote ?? ''),
    );
  }

  // ---------- Onglets ----------

  function selectTab(name, { focusTab = false } = {}) {
    for (const t of TABS) {
      const on = t === name;
      const tab = $(`tab-${t}`);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      $(`panel-${t}`).hidden = !on;
    }
    if (name === 'history') {
      resetClearButton();
      renderHistory();
    }
    if (name === 'settings') {
      ui.settingsStatus.hidden = true;
      renderSettings();
    }
    if (focusTab) $(`tab-${name}`).focus();
    else if (name === 'open') ui.input.focus();
  }

  function onTabKey(event) {
    const current = TABS.findIndex((t) => $(`tab-${t}`).getAttribute('aria-selected') === 'true');
    const moves = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: TABS.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    selectTab(TABS[(moves[event.key] + TABS.length) % TABS.length], { focusTab: true });
  }

  // ---------- Démarrage ----------

  function bindEvents() {
    ui.input.addEventListener('input', (event) => {
      dirty = true;
      autosize();
      clearTimeout(updateTimer);
      if (event.inputType === 'insertFromPaste' || event.inputType === 'insertFromDrop') update();
      else updateTimer = setTimeout(update, 250);
    });
    ui.input.addEventListener('keydown', onKeyDown);
    for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => selectTab(t));
    root.querySelector('[role="tablist"]').addEventListener('keydown', onTabKey);
    ui.chip.addEventListener('click', onChipClick);
    primaryMenu().addEventListener('keydown', onPrimaryMenuKey);
    document.addEventListener('click', (event) => {
      if (!event.target.closest?.('.chip-wrap')) closePrimaryMenu();
    });
    ui.btnClearHistory.addEventListener('click', onClearHistory);
    $('ghost-badge').addEventListener('click', () => {
      selectTab('settings');
      $('ghost-mode')?.focus();
    });
    ui.selectAll.addEventListener('change', onSelectAll);
    ui.btnCopyIds.addEventListener('click', copyIdentifiers);
    ui.btnExportRis.addEventListener('click', exportRis);
    ui.btnShareList.addEventListener('click', copySelectionLink);
  }

  async function init() {
    const stored = await platform.storage.getSettings();
    settings = normalizeSettings(stored, catalog);
    // Lien prêt à l'emploi « ?etab= » : il règle l'outil s'il n'y a encore aucun réglage, et ne remplace jamais ceux qui existent.
    const link = planEtabParam(platform.etabParam?.(), catalog, stored);
    if (link.action === 'use') settings = link.settings;
    if (link.action === 'use' || (stored && stored.version !== settings.version)) await platform.storage.saveSettings(settings);
    recompute();
    ghost = (await platform.storage.isGhost?.()) ?? false;
    history = sanitizeHistory(await platform.storage.getHistory());
    // Mémoire par éditeur : rien en mode fantôme ; les lignes d'un établissement retiré ne comptent plus.
    sites = ghost ? [] : pruneSites(sanitizeSites(await platform.storage.getSites?.()), settings.proxies.map((p) => p.id));

    $('version').textContent = platform.version ? `v${platform.version}` : '';
    $('repo-link').href = REPO_URL;
    if (platform.privacyUrl) {
      $('privacy-link').href = platform.privacyUrl;
      $('privacy-link').hidden = false;
    }
    if (platform.storeUrl) {
      // Version web sur ordinateur : lien vers l'extension, sur le Chrome Web Store.
      $('store-link').href = platform.storeUrl;
      $('store-link').hidden = false;
    }
    if (platform.infoUrl) {
      // « Comment ça marche, en détail » (PDF, ou page web sur téléphone), dans un nouvel onglet.
      const info = $('info-link');
      info.href = platform.infoUrl;
      info.target = '_blank';
      info.rel = 'noopener';
      info.hidden = false;
    }
    bindEvents();
    renderGhostBadge();
    applySettings();
    if (settings.chosen) showMain();
    else showChooser();
    if (link.action === 'ask') showLinkBanner(link);
    reportEstablishment(); // avant un éventuel départ vers l'article (lien partagé)

    const shared = platform.sharedInput?.() ?? null;
    const pending = platform.pendingInput ? await platform.pendingInput() : null;
    if (shared && settings.chosen) await handleShared(shared);
    else if (shared) pendingShared = shared; // traité juste après le choix de l'établissement
    else if (pending) {
      setInput(pending.text, false);
      // « Ouvrir la sélection via Passe-Partout » : le clic droit vaut validation, la recherche part aussitôt.
      if (pending.validated) searchRefs();
    }
    else await refreshFromClipboard();
    if (settings.chosen) ui.input.focus();

    await initPageActions();

    // Un établissement a été retenu pour un site juste avant que la fenêtre se ferme : on le dit maintenant, avec « Annuler ».
    const learned = ghost ? null : await platform.takeNotice?.();
    if (learned && settings.chosen) showLearned(learned);

    if (platform.watchFocus) {
      window.addEventListener('focus', () => refreshFromClipboard());
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') refreshFromClipboard();
      });
    }
    platform.storage.onChanged?.((what, value) => {
      if (what === 'settings') {
        settings = normalizeSettings(value, catalog);
        recompute();
        applySettings();
        if (settings.chosen && !$('panel-choose').hidden) showMain();
      } else if (what === 'history') {
        history = sanitizeHistory(value);
        if (!$('panel-history').hidden) renderHistory();
      } else if (what === 'sites') {
        // Appris ailleurs (bascule automatique, clic droit, autre fenêtre).
        sites = ghost ? [] : sanitizeSites(value);
        queueRender();
        if (!$('panel-settings').hidden) renderSites();
      } else if (what === 'ghost' && value !== ghost) {
        // Changé dans une autre fenêtre : même effet qu'ici.
        ghost = value;
        ghostConfirm = false;
        history = [];
        sites = [];
        selected.clear();
        renderGhostBadge();
        if (!$('panel-settings').hidden) renderGhostSettings();
        if (!$('panel-history').hidden) renderHistory();
      }
    });
  }

  return { init };
}
