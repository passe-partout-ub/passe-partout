/**
 * Page Info (« Comment ça marche, en détail ») : huit parties, à jour, avec son PDF et le lien « Info » de l'en-tête.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { t } from '../../src/core/index.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const html = read('src/web/info.html');
const section = (id) => html.match(new RegExp(`<section id="${id}">([\\s\\S]*?)</section>`))?.[1] ?? '';
const text = (fragment) => fragment.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('huit parties, dans l’ordre, avec le sommaire', () => {
  const ids = [...html.matchAll(/<section id="([a-z-]+)">/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['probleme', 'proxy', 'etapes', 'etablissement', 'fonctions', 'donnees', 'limites', 'faq']);
  for (const id of ids) assert.match(html, new RegExp(`<a href="#${id}">`), id);
  assert.match(html, /%VERSION%/); // remplacé par le build
  assert.match(read('scripts/build.mjs'), /'info\.html'/);
});

test('« Bientôt » ne garde que ce qui n’existe pas encore (aujourd’hui : rien)', () => {
  const [features, soon = ''] = section('fonctions').split('<h3>Bientôt</h3>');
  // Tout ce qui était annoncé existe : la partie « Bientôt » n'annonce plus aucune de ces fonctions.
  assert.doesNotMatch(text(soon), /Mode fantôme|Références sans DOI|Zotero|RIS/);
  for (const name of ['Références sans DOI', 'Export vers Zotero', t('tpl.ghost')]) assert.match(text(features), new RegExp(name), name);
  assert.match(text(section('etablissement')), /pastille en haut de la fenêtre/);
});

test('« Vos données » : mesure d’audience, son interrupteur, références envoyées à NCBI et Crossref', () => {
  const data = text(section('donnees'));
  assert.doesNotMatch(data, /pas de statistiques/i);
  assert.doesNotMatch(data, /Seulement les identifiants/);
  assert.match(data, /Mesure d'audience/);
  assert.match(data, /Réglages → Mesure d'audience/);
  assert.match(data, /texte est envoyé à PubMed et à Crossref/);
  assert.match(data, /L'extension ne contient aucune mesure d'audience/);
  assert.match(data, /Mode fantôme : rien n'est enregistré/);
});

test('PDF présent, et lien « Info » dans l’en-tête (PDF, ou page web sur téléphone)', () => {
  const pdf = readFileSync(join(root, 'src/web/Passe-Partout-info.pdf'));
  assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
  assert.match(read('src/ui/app.js'), /id="info-link"/);
  assert.match(read('src/web/platform.js'), /infoUrl: window\.matchMedia\('\(pointer: coarse\)'\)\.matches \? 'info\.html' : 'Passe-Partout-info\.pdf'/);
  assert.match(read('src/extension/platform.js'), /infoUrl: PRIVACY_URL\.replace\('confidentialite\.html', 'Passe-Partout-info\.pdf'\)/);
  assert.match(read('package.json'), /"info-pdf": "node scripts\/info-pdf\.mjs"/);
});
