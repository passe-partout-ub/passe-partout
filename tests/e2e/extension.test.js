/**
 * Test de bout en bout de l'extension : le dossier construit (dist/extension) est chargé non empaqueté dans Chrome
 * sans interface ; sa fenêtre (popup.html) s'affiche et ouvre un DOI via le proxy. Réseau simulé (voir harness.js).
 * À lancer après le build.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { CHROME, ROOT, settingsFor, startSuite } from './harness.js';
import { REFS } from '../fixtures-references.js';
import { RECORDS } from './mocks.js';

const skip = CHROME ? false : 'Chrome introuvable : tests de bout en bout sautés';
const UB = 'https://docelec.u-bordeaux.fr/login?url=';
const BJUI = '10.1111/bju.16637';
const manifest = JSON.parse(readFileSync(join(ROOT, 'src', 'extension', 'manifest.json'), 'utf8'));

let suite;
before(async () => {
  if (!skip) suite = await startSuite({ extensions: true });
});
after(async () => {
  await suite?.close();
});

test('11. extension chargée non empaquetée : la fenêtre s’affiche et ouvre un DOI via le proxy', { skip }, async () => {
  const popup = await suite.extensionPopup({ settings: settingsFor('u-bordeaux') });
  try {
    // La fenêtre s'affiche, réglée sur l'établissement enregistré, à la version du paquet.
    assert.equal(await popup.visible('#main-ui'), true);
    assert.equal(await popup.visible('#panel-choose'), false);
    assert.match(await popup.text('#primary-chip'), /UB/);
    assert.equal(await popup.text('#version'), `v${manifest.version}`);
    // L'extension ne propose pas de s'installer elle-même, et n'a aucune mesure d'audience.
    assert.equal(await popup.visible('#store-link'), false);
    // Le favori « Via ma fac » est propre à la version web : l'extension a déjà « Rouvrir cette page ».
    assert.equal(await popup.evaluate(`document.querySelector('#bookmarklet-settings').childElementCount`), 0);
    // Un DOI collé, puis Entrée : un onglet s'ouvre, via le proxy.
    await popup.paste(BJUI);
    await popup.settled(1);
    assert.match((await popup.rows())[0].status, /^Prêt/);
    await popup.enter();
    const record = RECORDS.find((r) => r.doi === BJUI);
    assert.deepEqual(await popup.tabs(1), [UB + record.url]);
    // L'article est dans l'historique de l'extension, avec son titre.
    const history = await popup.worker.evaluate(`chrome.storage.local.get('history').then((s) => (s.history ?? []).map((e) => ({ doi: e.doi, title: e.title, proxy: e.proxy })))`);
    assert.deepEqual(history, [{ doi: BJUI, title: record.title, proxy: true }]);
    // Appels sortants : doi.org et Crossref seulement.
    assert.deepEqual([...new Set(popup.external.map((r) => new URL(r.url).hostname))].sort(), ['api.crossref.org', 'doi.org']);
    assert.deepEqual(popup.errors, [], 'erreurs JavaScript dans la fenêtre');
  } finally {
    await popup.close();
  }
});

test('extension : « Avec… » est retenu pour le site ; la fenêtre le dit à sa prochaine ouverture, avec « Annuler »', { skip }, async () => {
  const INSB = 'https://insb.bib.cnrs.fr/login?url=';
  const record = RECORDS.find((r) => r.doi === BJUI);
  const stored = (popup) => popup.worker.evaluate(`chrome.storage.local.get('sites').then((s) => (s.sites ?? []).map((e) => [e.site, e.proxy]))`);
  const first = await suite.extensionPopup({ settings: settingsFor('u-bordeaux', 'cnrs-insb') });
  try {
    await first.paste(BJUI);
    await first.settled(1);
    await first.click('#result summary.menu-button');
    await first.click('#result details.menu[open] .menu-list button:nth-child(2)');
    assert.deepEqual(await first.tabs(1), [INSB + record.url]);
    // La table est dans le stockage local de l'extension, pas dans les réglages synchronisés.
    assert.deepEqual(await stored(first), [['onlinelibrary.wiley.com', 'cnrs-insb']]);
    assert.doesNotMatch(await first.worker.evaluate(`chrome.storage.sync.get('settings').then((s) => JSON.stringify(s))`), /wiley/);
    assert.deepEqual(first.errors, []);
  } finally {
    await first.close();
  }
  // La fenêtre s'est fermée à l'ouverture de l'article : à la suivante, elle le dit, et permet d'annuler.
  const second = await suite.extensionPopup({ keep: true });
  try {
    assert.match(await second.wait(`document.querySelector('#notice:not([hidden])')?.innerText`), /^C’est noté : les articles de onlinelibrary\.wiley\.com s’ouvriront d’abord via INSB\. Annuler/);
    await second.click('[data-focus-id="undo-site"]');
    await second.wait(`/^Annulé/.test(document.querySelector('#notice').innerText)`);
    assert.deepEqual(await stored(second), []);
    assert.deepEqual(second.errors, []);
  } finally {
    await second.close();
  }
  // Le message n'est montré qu'une fois.
  const third = await suite.extensionPopup({ keep: true });
  try {
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(await third.visible('#notice'), false);
  } finally {
    await third.close();
  }
});

test('extension : « Ouvrir la sélection » vaut validation, la référence sans DOI ou le titre est cherché aussitôt', { skip }, async () => {
  const [NELSON] = REFS;
  const calls = (popup) => popup.external.filter((r) => r.url.includes('ecitmatch.cgi')).length;
  // Texte transmis par le clic droit : la recherche part sans autre validation.
  const selected = await suite.extensionPopup({ settings: settingsFor('u-bordeaux'), path: 'popup.html?mode=window', pending: { text: NELSON.text, windowId: null, validated: true } });
  try {
    await selected.wait(`/Sûr/.test(document.querySelector('#result li.item-ref .item-status')?.textContent ?? '')`);
    assert.equal(calls(selected), 1);
    assert.deepEqual(selected.errors, []);
  } finally {
    await selected.close();
  }
  // Un titre sélectionné dans une page : même règle, la recherche par titre part aussitôt.
  const title = RECORDS.find((r) => r.doi === '10.1016/j.eururo.2024.12.002').title;
  const selectedTitle = await suite.extensionPopup({ settings: settingsFor('u-bordeaux'), path: 'popup.html?mode=window', pending: { text: title, windowId: null, validated: true } });
  try {
    await selectedTitle.wait(`/Sûr/.test(document.querySelector('#result li.item-ref .item-status')?.textContent ?? '')`);
    const [row] = await selectedTitle.rows();
    assert.deepEqual([row.badge, row.title], ['Titre', title]);
    assert.equal(selectedTitle.external.filter((r) => r.url.includes('esearch.fcgi')).length, 1);
    assert.deepEqual(selectedTitle.errors, []);
  } finally {
    await selectedTitle.close();
  }
  // Le même texte, simplement collé dans la fenêtre : il attend.
  const pasted = await suite.extensionPopup({ settings: settingsFor('u-bordeaux') });
  try {
    await pasted.paste(NELSON.text);
    await pasted.settled(1);
    assert.equal((await pasted.rows())[0].status, 'Recherche non lancée');
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(calls(pasted), 0);
    assert.deepEqual(pasted.errors, []);
  } finally {
    await pasted.close();
  }
});
