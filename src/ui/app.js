/**
 * Interface commune de Passe-Partout : la même pour la popup de l'extension et la version web.
 * Toute la logique vient de core/ ; ce fichier gère l'affichage, le clavier et les clics.
 * Ce qui dépend de la plateforme (ouvrir un onglet, stocker, presse-papiers) passe par
 * l'objet « platform » fourni par src/extension/platform.js ou src/web/platform.js.
 */
import {
  activeProxy,
  addToHistory,
  cleanLink,
  createResolver,
  DEFAULT_PROXY,
  doiUrl,
  entryDetails,
  entryTitle,
  findDuplicates,
  isOpenable,
  loginUrlFor,
  makeEntry,
  newProxyId,
  normalizeSettings,
  parseInput,
  reopenUrl,
  sanitizeHistory,
  suggestHostSuffix,
  targetUrl,
  validateProxy,
} from '../core/index.js';

const CONFIRM_ABOVE = 10;
const TABS = ['open', 'history', 'settings'];

const KIND_LABELS = { doi: 'DOI', pmid: 'PMID', url: 'Lien', proxied: 'Proxifié', free: 'Gratuit' };
const STATUS_LABELS = {
  pending: 'Recherche…',
  ok: 'Prêt',
  fallback: 'Via doi.org',
  free: 'Accès libre : sans proxy',
  proxied: 'Déjà proxifié : ouvert tel quel',
  pubmed: 'Page PubMed',
  notfound: 'Introuvable',
  error: 'Erreur',
  duplicate: 'Doublon (déjà dans la liste)',
  opened: 'Ouvert ✓',
};

// Gabarit statique : aucune donnée de l'utilisateur n'y est insérée.
const TEMPLATE = `
<header class="topbar">
  <div class="brand">
    <img src="icons/logo-64.png" width="28" height="28" alt="">
    <h1>Passe-Partout</h1>
  </div>
  <label class="proxy-picker" id="proxy-picker" hidden>
    <span class="sr-only">Proxy actif</span>
    <select id="proxy-select"></select>
  </label>
</header>
<div class="tabs" role="tablist" aria-label="Sections">
  <button type="button" role="tab" id="tab-open" aria-controls="panel-open" aria-selected="true">Ouvrir</button>
  <button type="button" role="tab" id="tab-history" aria-controls="panel-history" aria-selected="false" tabindex="-1">Historique</button>
  <button type="button" role="tab" id="tab-settings" aria-controls="panel-settings" aria-selected="false" tabindex="-1">Réglages</button>
</div>

<section id="panel-open" role="tabpanel" aria-labelledby="tab-open">
  <label for="input" class="sr-only">Lien, DOI, PMID ou liste de références</label>
  <textarea id="input" rows="3" spellcheck="false" autocomplete="off"
    placeholder="Collez un lien, un DOI, un PMID… ou une liste de références"></textarea>
  <p class="hint">Entrée : ouvrir · Maj+Entrée : retour à la ligne</p>
  <div class="page-actions" id="page-actions" hidden>
    <button type="button" id="btn-current" hidden>Page actuelle via le proxy</button>
    <button type="button" id="btn-copy-current" hidden>Copier le lien propre</button>
  </div>
  <div id="result"></div>
  <div id="notice" class="notice" role="status" aria-live="polite" hidden></div>
  <p class="login-line" id="login-line" hidden>
    <button type="button" class="linklike" id="btn-login"></button>
    <span class="muted">: vous saisissez vos identifiants sur la page de l'établissement, jamais dans Passe-Partout.</span>
  </p>
</section>

<section id="panel-history" role="tabpanel" aria-labelledby="tab-history" hidden>
  <div class="panel-head">
    <h2>Historique</h2>
    <button type="button" id="btn-clear-history" class="small danger">Effacer l'historique</button>
  </div>
  <p class="muted small">Les 100 derniers articles ouverts, conservés uniquement sur cet ordinateur.</p>
  <ol id="history-list" class="items history"></ol>
</section>

<section id="panel-settings" role="tabpanel" aria-labelledby="tab-settings" hidden>
  <h2>Proxys</h2>
  <p class="muted small">Le modèle d'URL contient <code>{url}</code> (adresse brute) ou <code>{qurl}</code> (adresse encodée).
    Le suffixe d'hôte sert à reconnaître et à nettoyer les liens déjà proxifiés.</p>
  <form id="settings-form" novalidate>
    <div id="proxy-list"></div>
    <div class="row">
      <button type="button" id="btn-add-proxy" class="small">Ajouter un proxy</button>
      <button type="button" id="btn-reset-proxy" class="small">Rétablir le préréglage UB</button>
      <button type="submit" class="primary">Enregistrer</button>
    </div>
    <p id="settings-status" class="notice" role="status" aria-live="polite" hidden></p>
  </form>
  <p class="muted small" id="storage-note"></p>
</section>

<footer class="disclaimer">
  <span>Outil non officiel, sans lien avec l'université de Bordeaux.</span>
  <span class="footer-links">
    <span id="version"></span>
    <a id="privacy-link" target="_blank" rel="noopener" hidden>Confidentialité</a>
    <button type="button" id="btn-install" class="linklike" hidden>Installer comme application</button>
  </span>
</footer>`;

/** Petit constructeur d'éléments : le texte est toujours inséré comme texte, jamais comme HTML. */
function h(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

export async function start(platform) {
  const app = createApp(platform);
  await app.init();
  return app;
}

function createApp(platform) {
  const root = document.getElementById('app');
  root.innerHTML = TEMPLATE;
  const $ = (id) => root.querySelector(`#${id}`);
  const ui = {
    input: $('input'),
    result: $('result'),
    notice: $('notice'),
    pageActions: $('page-actions'),
    btnCurrent: $('btn-current'),
    btnCopyCurrent: $('btn-copy-current'),
    loginLine: $('login-line'),
    btnLogin: $('btn-login'),
    proxyPicker: $('proxy-picker'),
    proxySelect: $('proxy-select'),
    historyList: $('history-list'),
    btnClearHistory: $('btn-clear-history'),
    proxyList: $('proxy-list'),
    settingsForm: $('settings-form'),
    settingsStatus: $('settings-status'),
  };

  const resolver = createResolver();
  const results = new Map(); // clé d'élément → résolution reçue
  const opened = new Set(); // clés ouvertes pendant cette session
  let settings = normalizeSettings(null);
  let history = [];
  let items = [];
  let dirty = false; // vrai si l'utilisateur a modifié la zone de saisie
  let lastText = null;
  let updateTimer = null;
  let renderQueued = false;
  let confirmOpenAll = false;
  let draft = null;
  let clearArmed = false;
  let clearTimer = null;

  const proxy = () => activeProxy(settings);
  const resOf = (item) => results.get(item.key) ?? null;
  const target = (res) => targetUrl(res, proxy(), settings.proxies);

  // ---------- Saisie et analyse ----------

  function resolveAll(list) {
    return resolver.resolveItems(list).map((promise, i) =>
      promise.then((res) => {
        results.set(list[i].key, res);
        queueRender();
        return res;
      }),
    );
  }

  function update() {
    clearTimeout(updateTimer);
    const text = ui.input.value;
    if (text === lastText) return;
    lastText = text;
    confirmOpenAll = false;
    clearNotice();
    items = text.trim() ? parseInput(text, { proxies: settings.proxies }).items : [];
    // La recherche démarre tout de suite : quand on appuie sur Entrée, l'adresse est souvent déjà prête.
    resolveAll(items.filter((it) => !results.has(it.key) || results.get(it.key).status === 'error'));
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
    if (!parseInput(text, { proxies: settings.proxies }).items.length) return;
    setInput(text, true);
  }

  function onKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    update();
    if (!items.length) {
      showNotice(ui.input.value.trim() ? 'Rien de reconnu dans ce texte.' : "Collez d'abord un lien, un DOI ou un PMID.", 'warn');
      return;
    }
    if (items.length === 1) {
      openItems(items, { single: true, fromEnter: true });
      return;
    }
    const button = root.querySelector('[data-focus-id="open-all"], [data-focus-id="confirm-open-all"]');
    button?.focus();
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

  function render() {
    const focusId = document.activeElement?.dataset?.focusId;
    ui.result.replaceChildren(...renderResult());
    if (focusId) root.querySelector(`[data-focus-id="${CSS.escape(focusId)}"]`)?.focus();
  }

  function renderResult() {
    if (!items.length) {
      if (!ui.input.value.trim()) return [];
      return [h('p', { class: 'empty' }, 'Rien de reconnu. Collez un lien, un DOI (10.xxxx/…) ou un PMID (« PMID: 12345678 »).')];
    }
    const duplicates = findDuplicates(items.map((it) => ({ key: it.key, res: resOf(it) })));
    return items.length === 1 ? renderSingle(items[0]) : renderList(duplicates);
  }

  function statusOf(item, duplicates) {
    if (opened.has(item.key)) return 'opened';
    if (duplicates?.has(item.key)) return 'duplicate';
    return resOf(item)?.status ?? 'pending';
  }

  function itemRow(item, status, { single = false } = {}) {
    const res = resOf(item);
    const title = res?.title || item.label;
    const statusText = [STATUS_LABELS[status] ?? status, status === 'opened' ? null : res?.message].filter(Boolean).join(' — ');
    const actions = [];
    if (status !== 'duplicate') {
      actions.push(
        h(
          'button',
          {
            type: 'button',
            class: single ? 'primary' : 'small',
            'data-focus-id': `open:${item.key}`,
            onclick: () => openItems([item], { single: true }),
          },
          res?.status === 'notfound' ? 'Ouvrir quand même' : 'Ouvrir',
        ),
      );
    }
    if (single && res?.proxy) {
      actions.push(
        h(
          'button',
          {
            type: 'button',
            class: 'ghost',
            'data-focus-id': `direct:${item.key}`,
            title: "Ouvrir l'adresse de l'éditeur sans passer par le proxy (articles en accès libre)",
            onclick: () => openItems([item], { single: true, direct: true }),
          },
          'Sans proxy',
        ),
      );
    }
    return h(
      'li',
      { class: `item status-${status}` },
      h('span', { class: `badge kind-${item.kind}` }, KIND_LABELS[item.kind] ?? item.kind),
      h(
        'div',
        { class: 'item-main' },
        h('div', { class: 'item-title', title }, title),
        res?.title && title !== item.label ? h('div', { class: 'item-sub' }, item.label) : null,
        h('div', { class: 'item-status' }, statusText),
      ),
      actions.length ? h('div', { class: 'item-actions' }, actions) : null,
    );
  }

  function renderSingle(item) {
    const nodes = [h('ul', { class: 'items single' }, itemRow(item, statusOf(item), { single: true }))];
    if (item.kind === 'proxied') nodes.push(cleanLinkBox(item));
    return nodes;
  }

  function cleanLinkBox(item) {
    const lines = [];
    if (item.cleanUrl) lines.push(linkLine("Lien d'origine", item.cleanUrl));
    if (item.doi) lines.push(linkLine('Lien DOI', doiUrl(item.doi)));
    return h(
      'section',
      { class: 'clean-box', 'aria-label': 'Lien propre à partager' },
      h('h2', {}, 'Lien propre à partager'),
      lines.length ? lines : h('p', { class: 'muted' }, "Impossible de retrouver le lien d'origine de ce lien proxifié."),
    );
  }

  function linkLine(label, url) {
    return h(
      'div',
      { class: 'clean-line' },
      h('span', { class: 'clean-label' }, label),
      h('code', { class: 'clean-url' }, url),
      copyButton('Copier', () => url, `copy:${url}`),
    );
  }

  function renderList(duplicates) {
    const toOpen = items.filter((it) => !duplicates.has(it.key) && resOf(it)?.status !== 'notfound');
    const n = toOpen.length;
    const head = h('div', { class: 'list-head' }, h('span', { class: 'count' }, `${items.length} éléments reconnus`));
    if (confirmOpenAll) {
      head.append(
        h(
          'div',
          { class: 'confirm' },
          h('button', { type: 'button', class: 'primary', 'data-focus-id': 'confirm-open-all', onclick: () => openAll(true) }, `Oui, ouvrir ${n} onglets`),
          h(
            'button',
            {
              type: 'button',
              class: 'ghost',
              'data-focus-id': 'cancel-open-all',
              onclick: () => {
                confirmOpenAll = false;
                render();
                ui.input.focus();
              },
            },
            'Annuler',
          ),
        ),
      );
    } else {
      head.append(
        h(
          'button',
          { type: 'button', class: 'primary', 'data-focus-id': 'open-all', disabled: n === 0, onclick: () => openAll(false) },
          `Tout ouvrir (${n})`,
        ),
      );
    }
    return [
      head,
      h('ul', { class: 'items' }, items.map((it) => itemRow(it, statusOf(it, duplicates)))),
      h('p', { class: 'tip' }, "Astuce : connectez-vous d'abord (lien « Se connecter » en bas), sinon chaque onglet demandera vos identifiants."),
    ];
  }

  function copyButton(label, getText, focusId) {
    const button = h(
      'button',
      {
        type: 'button',
        class: 'small ghost',
        'data-focus-id': focusId,
        onclick: async () => {
          const ok = await platform.clipboard.write(getText());
          flashButton(button, ok ? 'Copié ✓' : 'Copie impossible');
        },
      },
      label,
    );
    return button;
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
    ui.notice.replaceChildren(typeof content === 'string' ? h('p', {}, content) : content);
    ui.notice.className = `notice notice-${tone}`;
    ui.notice.hidden = false;
  }

  function clearNotice() {
    ui.notice.hidden = true;
    ui.notice.replaceChildren();
  }

  /** Chrome bloque les fenêtres ouvertes sans clic direct : on explique comment l'autoriser. */
  function showBlocked(jobs) {
    const origin = location.origin;
    const many = jobs.length > 1;
    const box = h(
      'div',
      {},
      h('p', {}, h('strong', {}, many ? `Chrome a bloqué ${jobs.length} onglets.` : "Chrome a bloqué l'ouverture de l'onglet.")),
      h('p', {}, many ? 'Ouvrez-les un par un ci-dessous, ou autorisez les pop-ups pour ce site :' : 'Cliquez ci-dessous pour l’ouvrir :'),
      h(
        'ul',
        { class: 'blocked-links' },
        jobs.map((job) =>
          h('li', {}, h('a', { href: job.url, target: '_blank', rel: 'noopener noreferrer', onclick: () => afterManualOpen(job) }, job.title)),
        ),
      ),
      h(
        'details',
        { open: many },
        h('summary', {}, 'Autoriser les pop-ups pour « Tout ouvrir »'),
        h(
          'ol',
          {},
          h(
            'li',
            {},
            "Cliquez sur l'icône de pop-up bloqué (une petite fenêtre barrée), à droite de la barre d'adresse. Dans l'application installée, elle apparaît en haut de la fenêtre.",
          ),
          h('li', {}, `Choisissez « Toujours autoriser les pop-ups et les redirections de ${origin} », puis « OK ».`),
          h('li', {}, 'Cliquez à nouveau sur « Tout ouvrir ».'),
        ),
        h(
          'p',
          { class: 'muted' },
          `Autre méthode : collez chrome://settings/content/popups dans la barre d'adresse, puis ajoutez ${origin} dans « Autorisés à envoyer des pop-ups et à utiliser des redirections ».`,
        ),
      ),
    );
    showNotice(box, 'warn');
  }

  function afterManualOpen(job) {
    if (job.item) opened.add(job.item.key);
    const entry = job.entry ?? (job.item ? makeEntry(job.item, job.res) : null);
    if (entry) saveHistory(addToHistory(history, [entry]));
    queueRender();
  }

  // ---------- Ouverture ----------

  async function openItems(list, { single = false, direct = false, fromEnter = false } = {}) {
    clearNotice();
    const resolutions = await Promise.all(resolveAll(list));
    if (fromEnter && resolutions[0]?.status === 'notfound') {
      showNotice(`${resolutions[0].message} Vérifiez-le, ou cliquez sur « Ouvrir quand même ».`, 'warn');
      return;
    }
    const jobs = [];
    const seen = new Set();
    list.forEach((item, i) => {
      const res = resolutions[i];
      const url = direct ? (item.kind === 'proxied' ? item.cleanUrl || res.url : res.url) : target(res);
      if (!url || seen.has(url)) return;
      seen.add(url);
      jobs.push({ item, res, url, title: res.title || item.label });
    });
    await runJobs(jobs, { single });
  }

  async function runJobs(jobs, { single }) {
    if (!jobs.length) return;
    if (platform.historyBeforeOpen) await saveHistory(addToHistory(history, jobs.map((j) => makeEntry(j.item, j.res))));
    const done = [];
    const blocked = [];
    for (const job of jobs) {
      const ok = await platform.open(job.url, { active: single });
      (ok ? done : blocked).push(job);
    }
    if (!platform.historyBeforeOpen && done.length) {
      await saveHistory(addToHistory(history, done.map((j) => makeEntry(j.item, j.res))));
    }
    done.forEach((job) => opened.add(job.item.key));
    if (done.length) dirty = false;
    render();
    if (blocked.length) showBlocked(blocked);
    else if (single && platform.closeAfterOpen) platform.close();
  }

  async function openAll(confirmed) {
    const resolutions = await Promise.all(resolveAll(items));
    const duplicates = findDuplicates(items.map((it, i) => ({ key: it.key, res: resolutions[i] })));
    const list = items.filter((it, i) => !duplicates.has(it.key) && isOpenable(resolutions[i]));
    if (list.length > CONFIRM_ABOVE && !confirmed) {
      confirmOpenAll = true;
      render();
      root.querySelector('[data-focus-id="confirm-open-all"]')?.focus();
      return;
    }
    confirmOpenAll = false;
    await openItems(list, { single: false });
  }

  async function openLogin() {
    const url = loginUrlFor(proxy());
    if (!url) return;
    const ok = await platform.open(url, { active: true });
    if (!ok) showBlocked([{ url, title: `Page de connexion — ${proxy().name}` }]);
    else if (platform.closeAfterOpen) platform.close();
  }

  // ---------- Page actuelle (extension uniquement) ----------

  async function initPageActions() {
    if (!platform.currentTab) return;
    const tab = await platform.currentTab();
    if (!tab?.url || !/^https?:/i.test(tab.url)) return;
    const [item] = parseInput(tab.url, { proxies: settings.proxies }).items;
    if (!item || item.kind === 'free') return;
    if (item.kind === 'proxied') {
      if (!item.cleanUrl) return;
      ui.pageActions.hidden = false;
      ui.btnCopyCurrent.hidden = false;
      ui.btnCopyCurrent.addEventListener('click', async () => {
        const ok = await platform.clipboard.write(item.cleanUrl);
        flashButton(ui.btnCopyCurrent, ok ? 'Lien propre copié ✓' : 'Copie impossible');
      });
      return;
    }
    ui.pageActions.hidden = false;
    ui.btnCurrent.hidden = false;
    ui.btnCurrent.addEventListener('click', async () => {
      ui.btnCurrent.disabled = true;
      ui.btnCurrent.textContent = 'Recherche…';
      const [res] = await Promise.all(resolveAll([item]));
      await saveHistory(addToHistory(history, [makeEntry(item, res)]));
      await platform.updateTab(tab.id, target(res));
      platform.close();
    });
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
    return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(d);
  }

  function renderHistory() {
    ui.btnClearHistory.disabled = history.length === 0;
    if (!history.length) {
      ui.historyList.replaceChildren(h('li', { class: 'empty' }, "Aucun article ouvert pour l'instant."));
      return;
    }
    ui.historyList.replaceChildren(
      ...history.map((entry, i) => {
        const title = entryTitle(entry);
        const meta = [formatDate(entry.at), entryDetails(entry)].filter(Boolean).join(' · ');
        return h(
          'li',
          { class: 'item history-item' },
          h('div', { class: 'item-main' }, h('div', { class: 'item-title', title }, title), h('div', { class: 'item-sub' }, meta)),
          h(
            'div',
            { class: 'item-actions' },
            h('button', { type: 'button', class: 'small', 'data-focus-id': `reopen:${i}`, onclick: () => reopen(entry) }, 'Rouvrir'),
            copyButton('Copier le lien propre', () => cleanLink(entry), `history-copy:${i}`),
          ),
        );
      }),
    );
  }

  async function reopen(entry) {
    const url = reopenUrl(entry, proxy(), settings.proxies);
    const updated = { ...entry, at: new Date().toISOString() };
    if (platform.historyBeforeOpen) await saveHistory(addToHistory(history, [updated]));
    const ok = await platform.open(url, { active: true });
    if (!ok) {
      selectTab('open');
      showBlocked([{ url, title: entryTitle(entry), entry: updated }]);
      return;
    }
    if (!platform.historyBeforeOpen) await saveHistory(addToHistory(history, [updated]));
    if (platform.closeAfterOpen) platform.close();
  }

  function resetClearButton() {
    clearArmed = false;
    clearTimeout(clearTimer);
    ui.btnClearHistory.textContent = "Effacer l'historique";
    ui.btnClearHistory.classList.remove('armed');
  }

  async function onClearHistory() {
    if (!clearArmed) {
      clearArmed = true;
      ui.btnClearHistory.textContent = 'Confirmer : tout effacer';
      ui.btnClearHistory.classList.add('armed');
      clearTimer = setTimeout(resetClearButton, 5000);
      return;
    }
    resetClearButton();
    await saveHistory([]);
    renderHistory();
  }

  // ---------- Réglages ----------

  function applySettings() {
    ui.proxyPicker.hidden = settings.proxies.length < 2;
    ui.proxySelect.replaceChildren(
      ...settings.proxies.map((p) => h('option', { value: p.id, selected: p.id === settings.activeProxyId }, p.name)),
    );
    ui.loginLine.hidden = !loginUrlFor(proxy());
    ui.btnLogin.textContent = `Se connecter (${proxy().name})`;
    lastText = null;
    update();
  }

  function openSettings() {
    draft = structuredClone(settings);
    ui.settingsStatus.hidden = true;
    drawProxyForms({});
  }

  function drawProxyForms(errors) {
    ui.proxyList.replaceChildren(...draft.proxies.map((p, i) => proxyFieldset(p, i, errors[i] ?? {})));
  }

  function proxyFieldset(p, index, errors) {
    const base = `proxy-${index}`;
    const field = (name, label, attrs = {}) => {
      const id = `${base}-${name}`;
      const error = errors[name];
      return h(
        'div',
        { class: 'field' },
        h('label', { for: id }, label),
        h('input', {
          id,
          type: 'text',
          value: p[name] ?? '',
          spellcheck: 'false',
          autocomplete: 'off',
          'aria-invalid': error ? 'true' : null,
          'aria-describedby': error ? `${id}-error` : null,
          ...attrs,
          oninput: (event) => {
            p[name] = event.target.value;
          },
        }),
        error ? h('p', { class: 'field-error', id: `${id}-error` }, error) : null,
      );
    };
    return h(
      'fieldset',
      { class: 'proxy' },
      h('legend', {}, p.name?.trim() || 'Nouveau proxy'),
      draft.proxies.length > 1
        ? h(
            'label',
            { class: 'radio' },
            h('input', {
              type: 'radio',
              name: 'active-proxy',
              value: p.id,
              checked: p.id === draft.activeProxyId,
              onchange: () => {
                draft.activeProxyId = p.id;
              },
            }),
            ' Proxy actif',
          )
        : null,
      field('name', 'Nom'),
      field('template', "Modèle d'URL", {
        placeholder: 'https://…/login?url={url}',
        onchange: (event) => {
          if (String(p.hostSuffix || '').trim()) return;
          p.hostSuffix = suggestHostSuffix(event.target.value);
          const suffixInput = $(`${base}-hostSuffix`);
          if (suffixInput) suffixInput.value = p.hostSuffix;
        },
      }),
      field('hostSuffix', "Suffixe d'hôte", { placeholder: 'docelec.u-bordeaux.fr' }),
      field('loginUrl', 'Page de connexion (facultatif)', { placeholder: 'https://…/login' }),
      draft.proxies.length > 1
        ? h('button', { type: 'button', class: 'small danger', onclick: () => removeProxy(index) }, 'Supprimer ce proxy')
        : null,
    );
  }

  function addProxy() {
    draft.proxies.push({ id: newProxyId(), name: '', template: '', hostSuffix: '', loginUrl: '' });
    drawProxyForms({});
    $(`proxy-${draft.proxies.length - 1}-name`)?.focus();
  }

  function removeProxy(index) {
    draft.proxies.splice(index, 1);
    if (!draft.proxies.some((p) => p.id === draft.activeProxyId)) draft.activeProxyId = draft.proxies[0].id;
    drawProxyForms({});
  }

  function resetPreset() {
    const i = draft.proxies.findIndex((p) => p.id === DEFAULT_PROXY.id);
    if (i >= 0) draft.proxies[i] = { ...DEFAULT_PROXY };
    else draft.proxies.unshift({ ...DEFAULT_PROXY });
    drawProxyForms({});
  }

  function settingsStatus(text, tone) {
    ui.settingsStatus.textContent = text;
    ui.settingsStatus.className = `notice notice-${tone}`;
    ui.settingsStatus.hidden = false;
  }

  async function saveSettingsForm(event) {
    event.preventDefault();
    const errors = {};
    draft.proxies.forEach((p, i) => {
      for (const key of ['name', 'template', 'hostSuffix', 'loginUrl']) p[key] = String(p[key] ?? '').trim();
      if (!p.hostSuffix) p.hostSuffix = suggestHostSuffix(p.template);
      const found = validateProxy(p);
      if (Object.keys(found).length) errors[i] = found;
    });
    if (Object.keys(errors).length) {
      drawProxyForms(errors);
      settingsStatus('Corrigez les champs signalés.', 'error');
      ui.proxyList.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    settings = normalizeSettings(draft);
    await platform.storage.saveSettings(settings);
    applySettings();
    openSettings();
    settingsStatus('Réglages enregistrés ✓', 'ok');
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
    if (name === 'settings') openSettings();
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
    ui.proxySelect.addEventListener('change', async () => {
      settings = { ...settings, activeProxyId: ui.proxySelect.value };
      await platform.storage.saveSettings(settings);
      applySettings();
    });
    ui.btnLogin.addEventListener('click', openLogin);
    ui.btnClearHistory.addEventListener('click', onClearHistory);
    ui.settingsForm.addEventListener('submit', saveSettingsForm);
    $('btn-add-proxy').addEventListener('click', addProxy);
    $('btn-reset-proxy').addEventListener('click', resetPreset);
  }

  async function init() {
    settings = normalizeSettings(await platform.storage.getSettings());
    history = sanitizeHistory(await platform.storage.getHistory());
    $('version').textContent = platform.version ? `v${platform.version}` : '';
    if (platform.privacyUrl) {
      $('privacy-link').href = platform.privacyUrl;
      $('privacy-link').hidden = false;
    }
    $('storage-note').textContent = platform.storageNote ?? '';
    bindEvents();
    applySettings();
    ui.input.focus();

    const pending = platform.pendingInput ? await platform.pendingInput() : null;
    if (pending) setInput(pending, false);
    else await refreshFromClipboard();
    ui.input.focus();

    await initPageActions();

    if (platform.watchFocus) {
      window.addEventListener('focus', () => refreshFromClipboard());
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') refreshFromClipboard();
      });
    }
    platform.storage.onChanged?.((what, value) => {
      if (what === 'settings') {
        settings = normalizeSettings(value);
        applySettings();
      } else if (what === 'history') {
        history = sanitizeHistory(value);
        if (!$('panel-history').hidden) renderHistory();
      }
    });
  }

  return { init };
}
