/**
 * A10 — Documentation à jour : lien du Chrome Web Store, et une seule version des textes de la fiche du Store.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyContactBlocks } from '../../scripts/lib/blocks.mjs';
import { CONTACT_EMAIL, DICTIONARIES, STORE_URL } from '../../src/core/index.js';
import { DATA } from '../catalog.js';
import { t } from '../../src/core/index.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const { version } = JSON.parse(read('package.json'));
const manifest = JSON.parse(read('src/extension/manifest.json'));
const readme = read('README.md');
const fiche = read('store/fiche-chrome-web-store.md');
const publication = read('PUBLICATION.md');

/** Bloc de texte (entre ```) qui suit un intitulé en gras de la fiche. */
function block(title) {
  const start = fiche.indexOf(`**${title}**`);
  assert.ok(start >= 0, `intitulé introuvable : ${title}`);
  const m = fiche.slice(start).match(/```\n([\s\S]*?)\n```/);
  assert.ok(m, `bloc introuvable après : ${title}`);
  return m[1];
}

test('lien du Chrome Web Store : une constante, la même partout', () => {
  assert.equal(STORE_URL, 'https://chromewebstore.google.com/detail/kdicpjbhephpmpbnmnkkelglbidlmcjf');
  // README : le lien, et plus de « lien à venir ».
  assert.ok(readme.includes(STORE_URL));
  assert.doesNotMatch(readme, /lien à venir/i);
  // Page Info : jeton remplacé par le build.
  assert.match(read('src/web/info.html'), /<a href="%STORE_URL%">Chrome Web Store<\/a>/);
  assert.match(read('scripts/build.mjs'), /'%STORE_URL%': STORE_URL/);
  // Guide de publication et fiche.
  assert.ok(publication.includes(STORE_URL));
  assert.ok(fiche.includes(STORE_URL));
});

test('version web : « Installer l’extension » sur ordinateur seulement ; rien dans l’extension', () => {
  // Le texte du lien vient du dictionnaire (français et anglais).
  assert.match(read('src/ui/app.js'), /<a id="store-link" target="_blank" rel="noopener" hidden>\$\{x\('tpl\.installExtension'\)\}<\/a>/);
  assert.equal(DICTIONARIES.fr['tpl.installExtension'], t('tpl.installExtension'));
  assert.match(read('src/web/platform.js'), /storeUrl: window\.matchMedia\('\(pointer: coarse\)'\)\.matches \? null : STORE_URL/);
  // L'extension ne propose pas de s'installer elle-même.
  assert.doesNotMatch(read('src/extension/platform.js'), /storeUrl/);
});

/** Compare deux numéros de version « 1.4.0 » : négatif, nul ou positif. */
const compareVersions = (a, b) => a.split('.').map(Number).reduce((diff, n, i) => diff || n - Number(b.split('.')[i]), 0);

test('fiche du Store : une seule version des textes', () => {
  // Un seul numéro de version dans toute la fiche, et le paquet du même numéro ; aucune section « Mise à jour ».
  const versions = [...new Set(fiche.match(/\b\d+\.\d+\.\d+\b/g))];
  assert.equal(versions.length, 1, `plusieurs versions dans la fiche : ${versions.join(', ')}`);
  const [ficheVersion] = versions;
  assert.ok(fiche.includes(`**version ${ficheVersion}**`));
  assert.ok(fiche.includes(`dist/passe-partout-${ficheVersion}.zip`));
  assert.doesNotMatch(fiche, /^## Mise à jour/m);
  // La fiche est celle de la dernière version livrée : jamais en avance sur le code. Tant qu'une version est en
  // cours de développement, elle garde les textes de la précédente (le build le rappelle) ; à la livraison, elle suit.
  assert.ok(compareVersions(ficheVersion, version) <= 0, `fiche en ${ficheVersion}, code en ${version}`);
  // Résumé : celui du paquet, 132 caractères au plus.
  const summary = block('Résumé');
  // Le résumé est la description du manifeste, tirée du dictionnaire français.
  assert.equal(manifest.description, '__MSG_extDescription__');
  assert.equal(summary, DICTIONARIES.fr['manifest.description']);
  assert.ok(summary.length <= 132, String(summary.length));
  // Description : signée, sans liste de noms d'établissements, dans la limite du Store.
  const description = block('Description');
  assert.ok(description.endsWith('Dev by Alex B'));
  assert.ok(description.length < 16000, String(description.length));
  for (const e of DATA.establishments) assert.ok(!description.includes(e.name), `nom d’établissement dans la description : ${e.name}`);
  // Générique : aucun nom d'établissement, d'éditeur, de logiciel ni de service.
  assert.doesNotMatch(description, /Bordeaux|Babord|Zotero|EndNote|Mendeley|Elsevier|Wiley|Springer|Crossref|NCBI|Unpaywall|GoatCounter/i);
  // Ce que la version envoie vraiment : des identifiants, et le texte des références sans DOI ou d'un titre après validation.
  assert.ok(description.includes('Des identifiants d\'articles (DOI, PMID) sont envoyés à des services publics de référencement d\'articles'));
  assert.ok(description.includes('le texte d\'une référence sans DOI, ou le titre d\'un article, ne leur est envoyé qu\'après votre validation'));
  // Ce que l'extension lit dans la page d'un article, et qu'elle n'envoie pas.
  assert.ok(description.includes('l\'extension ne lit que le titre, le DOI, la revue, la date et l\'adresse du PDF que la page annonce : rien d\'autre n\'est lu, et cette lecture n\'envoie rien'));
  // La politique de confidentialité dit ce que devient ce DOI, dans les deux langues.
  assert.match(read('src/web/confidentialite.html'), /Le DOI ainsi noté est ensuite traité comme celui de tout article de l'historique/);
  assert.match(read('src/web/privacy.html'), /The DOI noted this way is then handled like that of any article in the history/);
  // Description en anglais : mêmes règles (signée, sans liste de noms), et le résumé anglais du paquet.
  const english = block('Description en anglais');
  assert.ok(english.endsWith('Dev by Alex B'));
  assert.ok(english.length < 16000, String(english.length));
  for (const e of DATA.establishments) assert.ok(!english.includes(e.name), `nom d’établissement dans la description anglaise : ${e.name}`);
  assert.doesNotMatch(english, /Bordeaux|Babord|Zotero|EndNote|Mendeley|Elsevier|Wiley|Springer|Crossref|NCBI|Unpaywall|GoatCounter/i);
  assert.ok(english.includes('is only sent to them after you confirm'));
  assert.equal(block('Résumé en anglais'), DICTIONARIES.en['manifest.description']);
  // Les justifications d'activeTab et de scripting disent ce qui est lu dans la page.
  for (const permission of ['activeTab', 'scripting']) assert.match(fiche.split('\n').find((line) => line.startsWith(`| \`${permission}\` |`)), /cinq balises/, permission);
});

test('fiche du Store : une justification par autorisation du manifeste', () => {
  for (const permission of manifest.permissions) assert.ok(fiche.includes(`| \`${permission}\` |`), `justification manquante : ${permission}`);
  assert.match(fiche, /optional_host_permissions/);
  assert.match(fiche, /Nom de l'éditeur.*`Alex B`/);
});

test('guide de publication : aucun numéro de version, une marche à suivre pour toutes les mises à jour', () => {
  assert.doesNotMatch(publication, /\b\d+\.\d+\.\d+\b/);
  assert.doesNotMatch(publication, /lien à venir/i);
  assert.match(publication, /^## Publier une mise à jour$/m);
  assert.match(publication, /^## Resoumettre après un refus$/m);
  assert.match(publication, /dist\\passe-partout-<version>\.zip/);
  // La fiche se remplit dans les deux langues du paquet.
  assert.match(publication, /collez la description en anglais/);
  assert.match(publication, /en français puis, par le menu de langue en haut de l'onglet, en anglais/);
});

test('passages liés à l’adresse de contact de l’outil : publiés seulement si elle est renseignée', () => {
  const sample = 'A<!-- contact:oui -->, avec<!-- contact:non -->, sans<!-- contact:fin -->. B<!-- contact:oui --> plus<!-- contact:fin -->.';
  assert.equal(applyContactBlocks(sample, true), 'A, avec. B plus.');
  assert.equal(applyContactBlocks(sample, false), 'A, sans. B.');
  for (const page of ['confidentialite.html', 'privacy.html', 'info.html']) {
    const source = read('src/web/' + page);
    // Marques équilibrées : aucune ne reste après le build, dans un cas comme dans l'autre.
    for (const has of [true, false]) assert.doesNotMatch(applyContactBlocks(source, has), /contact:(?:oui|non|fin)/, page);
    // Unpaywall n'est nommé que dans un passage conditionnel : rien n'est annoncé qui ne soit pas envoyé.
    assert.match(applyContactBlocks(source, true), /Unpaywall/, page);
    assert.doesNotMatch(applyContactBlocks(source, false), /Unpaywall/i, page);
    // Page publiée : conforme à l'état de l'adresse de contact.
    assert.equal(/Unpaywall/.test(read('docs/' + page)), !!CONTACT_EMAIL, page);
  }
  // La règle de sécurité (CSP) de la version web autorise l'appel, qui n'a lieu qu'avec l'adresse de contact.
  assert.ok(read('src/web/index.html').match(/connect-src[^;]*/)[0].includes(' https://api.unpaywall.org'));
});

test('guide de publication : chaque version publiée reçoit une étiquette Git et une « release » avec son zip', () => {
  assert.match(publication, /^## Étiqueter la version publiée$/m);
  assert.ok(publication.includes('git tag -a v<version> -m "Passe-Partout <version>" <commit>'));
  assert.ok(publication.includes('git push origin v<version>'));
  assert.ok(publication.includes('gh release create v<version> dist\\passe-partout-<version>.zip'));
  // L'étape vient après la publication sur le Store, pas avant.
  assert.ok(publication.indexOf('## Étiqueter la version publiée') > publication.indexOf('## Publier une mise à jour'));
});
