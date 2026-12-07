/**
 * C5 — Interface en français et en anglais : deux dictionnaires aux mêmes clés, t(clé, valeurs), choix de la langue.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DICTIONARIES,
  getLanguage,
  LANGUAGES,
  languageFor,
  locale,
  normalizeSettings,
  noteKey,
  noteText,
  pickLanguage,
  plural,
  setLanguage,
  t,
  TYPE_LABELS,
} from '../../src/core/index.js';
import { CATALOG, DATA } from '../catalog.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { fr, en } = DICTIONARIES;
const scan = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? scan(join(dir, name)) : [join(dir, name)]));
const sources = [...scan(join(root, 'src')).filter((f) => f.endsWith('.js') && !f.includes('i18n') && !f.includes(`${join('core', 'data')}`)), join(root, 'scripts', 'build.mjs')];
const rel = (file) => relative(root, file).split('\\').join('/');
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
/** Toujours revenir au français : les autres tests comparent des textes français. */
const inEnglish = (run) => {
  setLanguage('en');
  try {
    return run();
  } finally {
    setLanguage('fr');
  }
};

test('les deux dictionnaires ont exactement les mêmes clés, et les mêmes valeurs à insérer', () => {
  assert.deepEqual(LANGUAGES, ['fr', 'en']);
  assert.deepEqual(Object.keys(en).sort(), Object.keys(fr).sort());
  for (const key of Object.keys(fr)) {
    assert.equal(typeof fr[key], 'string', key);
    assert.equal(typeof en[key], 'string', key);
    assert.equal(placeholders(en[key]), placeholders(fr[key]), key);
    // Un texte anglais vide serait un oubli (le français peut l'être, jamais l'anglais).
    assert.ok(en[key].trim().length > 0, key);
  }
  // Singulier et pluriel vont par deux.
  for (const key of Object.keys(fr).filter((k) => k.endsWith('.one'))) assert.ok(`${key.slice(0, -4)}.other` in fr, key);
  for (const key of Object.keys(fr).filter((k) => k.endsWith('.other'))) assert.ok(`${key.slice(0, -6)}.one` in fr, key);
});

test('aucune clé inutilisée, aucune clé inconnue dans le code', () => {
  const used = new Set();
  const unknown = [];
  for (const file of sources) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/\b(?:t|x)\(\s*'([^']+)'/g)) {
      used.add(m[1]);
      if (!(m[1] in fr)) unknown.push(`${rel(file)} : ${m[1]}`);
    }
    // Deux clés au choix : t(condition ? 'a' : 'b', …).
    for (const m of text.matchAll(/\bt\((?:[^'()]|\([^()]*\))*\?\s*'([a-zA-Z]+\.[\w.]+)'\s*:\s*'([a-zA-Z]+\.[\w.]+)'/g)) for (const key of [m[1], m[2]]) {
      used.add(key);
      if (!(key in fr)) unknown.push(`${rel(file)} : ${key}`);
    }
    for (const m of text.matchAll(/\bplural\(\s*'([^']+)'/g)) for (const form of ['one', 'other']) {
      used.add(`${m[1]}.${form}`);
      if (!(`${m[1]}.${form}` in fr)) unknown.push(`${rel(file)} : ${m[1]}.${form}`);
    }
    // Nom et description du manifeste (build), notes des établissements (liste) : clés lues par leur nom.
    for (const m of text.matchAll(/dictionary\['([^']+)'\]/g)) used.add(m[1]);
  }
  for (const e of DATA.establishments) if (e.note) used.add(noteKey(e.note));
  assert.deepEqual(unknown, []);
  assert.deepEqual(Object.keys(fr).filter((key) => !used.has(key)), []);
});

test('plus aucun texte français en dur dans le code de l’interface', () => {
  // Hors commentaires : une chaîne avec un accent, une apostrophe ou des guillemets typographiques est un texte affiché.
  const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
  // Codes internes (niveau de confiance), nom de la langue, points de suspension seuls : jamais traduits.
  const allowed = /^(?:sûr|à vérifier|Français|…|\$\{reply\.text\}…)$/;
  for (const file of ['src/ui/app.js', 'src/ui/picker.js', 'src/ui/badge.js', 'src/web/main.js', 'src/web/platform.js', 'src/extension/platform.js', 'src/extension/background.js', 'src/extension/needhost-detect.js', 'src/extension/popup.js']) {
    const found = [...code(readFileSync(join(root, file), 'utf8')).matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*[àâçéèêëîïôùûœÀÉÈ’«»…](?:(?!\1)[^\\\n]|\\.)*)\1/g)].map((m) => m[2]).filter((text) => !allowed.test(text));
    assert.deepEqual(found, [], file);
  }
});

test('t() : texte de la clé, valeurs insérées ; plural() : singulier et pluriel selon la langue', () => {
  assert.equal(getLanguage(), 'fr');
  assert.equal(t('app.ouvrir'), 'Ouvrir');
  assert.equal(t('batch.toutOuvrir', { 0: 5 }), 'Tout ouvrir (5)');
  assert.equal(t('app.note', { site: 'nature.com', via: 'INSB' }), 'C’est noté : les articles de nature.com s’ouvriront d’abord via INSB. ');
  // Une valeur absente laisse le passage tel quel (« {url} » dans une explication).
  assert.match(t('proxyForm.leModeleDoitCommencerPar'), /\{url\} ou \{qurl\}/);
  assert.equal(t('cle.inconnue'), 'cle.inconnue');
  // Français : zéro et un au singulier. Anglais : un seul.
  assert.deepEqual([0, 1, 2].map((n) => plural('picker.resultats', n)), ['0 établissement', '1 établissement', '2 établissements']);
  inEnglish(() => {
    assert.equal(t('app.ouvrir'), 'Open');
    assert.equal(t('batch.toutOuvrir', { 0: 5 }), 'Open all (5)');
    assert.deepEqual([0, 1, 2].map((n) => plural('picker.resultats', n)), ['0 institutions', '1 institution', '2 institutions']);
    assert.equal(locale(), 'en-GB');
  });
  assert.equal(locale(), 'fr-FR');
});

test('langue : celle du navigateur (français si elle commence par « fr », anglais sinon), sauf choix ou paramètre', () => {
  for (const [tag, lang] of [['fr', 'fr'], ['fr-FR', 'fr'], ['FR-ca', 'fr'], ['en-US', 'en'], ['de', 'en'], ['es-ES', 'en'], ['', 'en'], [null, 'en'], [undefined, 'en']]) {
    assert.equal(languageFor(tag), lang, String(tag));
  }
  assert.equal(pickLanguage({ browser: 'fr-FR' }), 'fr');
  assert.equal(pickLanguage({ browser: 'en-GB' }), 'en');
  // Le choix des Réglages l'emporte sur le navigateur ; le paramètre « ?lang= » d'un lien l'emporte sur tout.
  assert.equal(pickLanguage({ saved: 'en', browser: 'fr-FR' }), 'en');
  assert.equal(pickLanguage({ param: 'fr', saved: 'en', browser: 'en-US' }), 'fr');
  assert.equal(pickLanguage({ param: 'EN', browser: 'fr' }), 'en');
  // Une valeur inconnue ne compte pas.
  assert.equal(pickLanguage({ param: 'de', saved: 'xx', browser: 'fr' }), 'fr');
  assert.equal(setLanguage('de'), 'fr');
  assert.equal(setLanguage('fr'), 'fr');
});

test('la langue choisie est enregistrée avec les réglages ; absente tant que l’on suit le navigateur', () => {
  const base = { version: 2, chosen: true, proxies: [{ kind: 'establishment', id: 'u-bordeaux' }] };
  assert.equal('language' in normalizeSettings(base, CATALOG), false);
  assert.equal(normalizeSettings({ ...base, language: 'en' }, CATALOG).language, 'en');
  assert.equal(normalizeSettings({ ...base, language: 'fr' }, CATALOG).language, 'fr');
  assert.equal('language' in normalizeSettings({ ...base, language: 'de' }, CATALOG), false);
});

test('types d’établissement traduits ; noms jamais traduits ; chaque note de la liste a sa traduction', () => {
  assert.deepEqual(Object.keys(TYPE_LABELS), ['university', 'school', 'research', 'library']);
  assert.equal(TYPE_LABELS.university, 'Université');
  inEnglish(() => {
    assert.deepEqual(Object.values({ ...TYPE_LABELS }), ['University', 'School', 'Research organisation', 'Library']);
    assert.equal(noteText('Proxy commun aux établissements toulousains.'), 'Proxy shared by the Toulouse institutions.');
    assert.equal(noteText('Une note que le dictionnaire ne connaît pas.'), 'Une note que le dictionnaire ne connaît pas.');
  });
  const notes = [...new Set(DATA.establishments.map((e) => e.note).filter(Boolean))];
  assert.ok(notes.length >= 5);
  for (const note of notes) {
    assert.equal(fr[noteKey(note)], note, note);
    assert.ok(en[noteKey(note)] && en[noteKey(note)] !== note, note);
    assert.equal(noteText(note), note);
  }
  // Aucun nom d'établissement dans les dictionnaires : ils viennent de la liste, tels quels.
  const names = DATA.establishments.map((e) => e.name);
  for (const text of Object.values(en)) assert.ok(!names.includes(text), text);
});

test('extension : nom et description du manifeste dans les deux langues, à partir des dictionnaires', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'src/extension/manifest.json'), 'utf8'));
  assert.deepEqual([manifest.default_locale, manifest.name, manifest.description], ['fr', '__MSG_extName__', '__MSG_extDescription__']);
  for (const lang of LANGUAGES) {
    const messages = JSON.parse(readFileSync(join(root, 'dist/extension/_locales', lang, 'messages.json'), 'utf8'));
    assert.deepEqual(messages, { extName: { message: 'Passe-Partout' }, extDescription: { message: DICTIONARIES[lang]['manifest.description'] } }, lang);
    // Limite du Chrome Web Store pour la description courte.
    assert.ok(DICTIONARIES[lang]['manifest.description'].length <= 132, lang);
  }
  const built = JSON.parse(readFileSync(join(root, 'dist/extension/manifest.json'), 'utf8'));
  assert.equal(built.default_locale, 'fr');
});

test('« Dev by Alex B » ne change pas ; les pages restées en français le disent en anglais', () => {
  assert.doesNotMatch(JSON.stringify(en), /Dev by/);
  assert.match(readFileSync(join(root, 'src/ui/app.js'), 'utf8'), /<span class="signature">Dev by Alex B<\/span>/);
  for (const key of ['tpl.infoTitle', 'app.passePartoutSurTelephoneAndroid', 'web.aidePourTelephone', 'app.listeDesEtablissementsPrisEn']) assert.match(en[key], /in French/, key);
  // La politique de confidentialité existe en anglais : son lien suit la langue.
  assert.match(readFileSync(join(root, 'src/web/platform.js'), 'utf8'), /getLanguage\(\) === 'en' \? 'privacy\.html' : 'confidentialite\.html'/);
  assert.match(readFileSync(join(root, 'src/extension/platform.js'), 'utf8'), /PRIVACY_URL\.replace\('confidentialite\.html', 'privacy\.html'\)/);
});

test('politique de confidentialité en anglais : même plan que la version française, liens croisés, publiée par le build', () => {
  const read = (path) => readFileSync(join(root, path), 'utf8');
  const [french, english] = [read('src/web/confidentialite.html'), read('src/web/privacy.html')];
  assert.match(english, /<html lang="en">/);
  const outline = (html) => [...html.matchAll(/<(h[123])[ >]/g)].map((m) => m[1]);
  assert.deepEqual(outline(english), outline(french));
  assert.match(french, /<a href="privacy\.html" lang="en">English version<\/a>/);
  assert.match(english, /<a href="confidentialite\.html" lang="fr">Version française<\/a>/);
  // Mêmes services nommés, mêmes balises lues, mêmes passages conditionnels.
  for (const word of ['eutils.ncbi.nlm.nih.gov', 'api.crossref.org', 'doi.org', 'goatcounter.com', 'citation_doi', 'citation_pdf_url', 'chrome.storage.local', '%VERSION%', '%REPO_URL%']) {
    assert.ok(english.includes(word), word);
  }
  const marks = (html) => (html.match(/<!-- contact:(?:oui|non|fin) -->/g) ?? []).join(' ');
  assert.equal(marks(english), marks(french));
  assert.match(read('scripts/build.mjs'), /'privacy\.html'/);
  assert.match(read('docs/privacy.html'), /Passe-Partout privacy policy/);
  // Le README commence par un paragraphe en anglais.
  assert.match(read('README.md').slice(0, 1500), /\*\*In English\.\*\*/);
});
