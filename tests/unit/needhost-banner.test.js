/**
 * A5 — Le bandeau affiché par l'extension dans la page « site non autorisé » du proxy.
 * Le script de la page (src/extension/needhost-detect.js) est exécuté ici dans un faux document :
 * on vérifie ce qu'il affiche selon la réponse du service worker.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { exhaustedNotice, planFallback } from '../../src/core/index.js';
import { KNOWN, proxyOf } from '../catalog.js';
import { t } from '../../src/core/index.js';

const SCRIPT = readFileSync(new URL('../../src/extension/needhost-detect.js', import.meta.url), 'utf8');
const UB = proxyOf('u-bordeaux');

function element(tag) {
  const children = [];
  return {
    tag,
    style: {},
    attributes: {},
    children,
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    append(...nodes) {
      children.push(...nodes);
    },
    set textContent(value) {
      children.length = 0;
      children.push(String(value));
    },
    get textContent() {
      return children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(' ');
    },
  };
}

/** Exécute le script sur une page du proxy ; reply est la réponse du service worker. */
function run(pageUrl, reply) {
  const u = new URL(pageUrl);
  const added = [];
  const sent = [];
  const replaced = [];
  const window = {};
  window.top = window;
  const context = {
    window,
    location: { href: u.href, pathname: u.pathname, search: u.search, replace: (url) => replaced.push(url) },
    document: {
      title: 'Site non autorisé',
      body: { innerText: 'Ce site non autorisé ne fait pas partie des ressources de la bibliothèque.' },
      documentElement: { append: (node) => added.push(node) },
      createElement: element,
      querySelector: () => null,
    },
    chrome: {
      runtime: {
        lastError: null,
        sendMessage: (message, callback) => {
          sent.push(message);
          callback(reply);
        },
      },
    },
    setTimeout: (fn) => fn(),
  };
  vm.runInNewContext(SCRIPT, context);
  const box = added[0] ?? null;
  const link = box?.children.find((c) => typeof c !== 'string' && c.tag === 'a') ?? null;
  return { box, link, sent, replaced };
}

// Article réel de Nature Reviews Urology (DOI 10.1038/s41585-025-01043-5, adresse donnée par doi.org le 6 décembre 2026).
const PAGE = 'https://docelec.u-bordeaux.fr/login?url=https://www.nature.com/articles/s41585-025-01043-5';

test('fin de liste : le bandeau propose « Ouvrir sans proxy » vers le lien d’origine', () => {
  const plan = planFallback({ pageUrl: PAGE, chain: [UB], known: KNOWN });
  const { box, link, sent, replaced } = run(PAGE, exhaustedNotice(plan, { count: 1, known: KNOWN }));
  assert.equal(sent[0].type, 'pp-page-check');
  assert.match(box.textContent, /Passe-Partout : Votre établissement ne couvre pas ce site\./);
  assert.doesNotMatch(box.textContent, /babord/i);
  assert.equal(link.textContent, t('fallback.ouvrirSansProxy'));
  assert.equal(link.href, 'https://www.nature.com/articles/s41585-025-01043-5');
  assert.equal(link.rel, 'noopener noreferrer');
  assert.deepEqual(replaced, []); // rien ne s'ouvre tout seul
});

test('fin de liste : pas de bouton sans lien d’origine en http ou https', () => {
  const base = { action: 'exhausted', text: t('fallback.votreEtablissementNeCouvrePas'), note: t('fallback.cherchezLArticleDansLe') };
  for (const direct of [null, undefined, '', 'javascript:alert(1)', 'data:text/html,x', ' https://exemple.org/', 42]) {
    const { box, link } = run(PAGE, { ...base, direct, directLabel: t('fallback.ouvrirSansProxy') });
    assert.ok(box, String(direct));
    assert.equal(link, null, String(direct));
  }
});

test('bascule : message, puis l’article est rouvert avec l’établissement suivant (aucun bouton)', () => {
  const url = 'https://insb.bib.cnrs.fr/login?url=https://www.nature.com/articles/s41585-025-01043-5';
  const { box, link, replaced } = run(PAGE, { action: 'fallback', text: 'Non couvert par UB → essai via INSB', note: null, url });
  assert.match(box.textContent, /Non couvert par UB → essai via INSB…/);
  assert.equal(link, null);
  assert.deepEqual(replaced, [url]);
});

test('le script ne fait rien ailleurs que sur une demande d’accès au proxy, ni sans réponse', () => {
  assert.equal(run('https://www-nature-com.docelec.u-bordeaux.fr/articles/s41585-025-01043-5', { action: 'exhausted', text: 'x' }).sent.length, 0);
  assert.equal(run(PAGE, null).box, null);
});
