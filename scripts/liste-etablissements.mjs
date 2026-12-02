/**
 * Liste lisible des établissements pris en charge, générée à partir de src/core/data/proxys-france.json :
 *   - dans le README (entre les balises <!-- etablissements:debut --> et <!-- etablissements:fin -->) ;
 *   - sur la page web etablissements.html (avec un lien prêt à l'emploi pour chacun).
 * Appelé par scripts/build.mjs ; utilisable seul : node scripts/liste-etablissements.mjs
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { badgeFor, createCatalog, PAGES_URL, SIGNATURE } from '../src/core/index.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const START = '<!-- etablissements:debut -->';
const END = '<!-- etablissements:fin -->';

const GROUPS = [
  ['Universités avec faculté de médecine', (e) => e.type === 'university' && e.medicalSchool],
  ['Autres universités', (e) => e.type === 'university' && !e.medicalSchool],
  ['Écoles', (e) => e.type === 'school'],
  ['Organismes de recherche', (e) => e.type === 'research'],
  ['Bibliothèques', (e) => e.type === 'library'],
];

export function groupEstablishments(data) {
  const { list } = createCatalog(data);
  return GROUPS.map(([title, test]) => [title, list.filter(test)]).filter(([, items]) => items.length);
}

export function readyLink(id) {
  return `${PAGES_URL}?etab=${id}`;
}

export function renderMarkdown(data) {
  const out = [START, '', `${data.establishments.length} établissements (liste du ${data.version}). « à vérifier » : adresse du proxy non confirmée.`, ''];
  for (const [title, items] of groupEstablishments(data)) {
    out.push(`<details><summary><strong>${title}</strong> (${items.length})</summary>`, '');
    for (const e of items) {
      const tags = [e.city, e.system === 'OpenAthens' ? 'OpenAthens' : null, e.needsCheck ? 'à vérifier' : null].filter(Boolean).join(' · ');
      out.push(`- ${e.shortName ? `**${e.shortName}** — ` : ''}${e.name}${tags ? ` (${tags})` : ''} · [lien prêt à l'emploi](${readyLink(e.id)})`);
    }
    out.push('', '</details>', '');
  }
  out.push(END);
  return out.join('\n');
}

const escapeHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderHtml(data, version) {
  const sections = groupEstablishments(data)
    .map(([title, items]) => {
      const rows = items
        .map((e) => {
          const b = badgeFor(e);
          const meta = [e.city, e.system === 'OpenAthens' ? 'OpenAthens' : 'EZproxy'].filter(Boolean).join(' · ');
          return `<li class="etab"><span class="pastille" data-len="${Math.min(b.text.length, 5)}" data-color="${escapeHtml(b.color)}">${escapeHtml(b.text)}</span><span class="etab-main"><strong>${escapeHtml(e.name)}</strong>${e.needsCheck ? ' <span class="tag tag-warn">à vérifier</span>' : ''}<br><span class="muted small">${escapeHtml(meta)}${e.note ? ` — ${escapeHtml(e.note)}` : ''}</span></span><a class="small" href="./?etab=${encodeURIComponent(e.id)}">Lien prêt à l’emploi</a></li>`;
        })
        .join('\n');
      return `<h2>${escapeHtml(title)} (${items.length})</h2>\n<ul class="etabs">\n${rows}\n</ul>`;
    })
    .join('\n');
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'">
    <title>Établissements pris en charge — Passe-Partout</title>
    <link rel="icon" href="icons/icon-32.png" sizes="32x32" type="image/png">
    <link rel="stylesheet" href="ui/app.css">
    <script src="pastilles.js" defer></script>
  </head>
  <body class="doc">
    <h1>Établissements pris en charge</h1>
    <p class="muted">${data.establishments.length} établissements · liste du ${escapeHtml(data.version)} · Passe-Partout v${escapeHtml(version)}</p>
    <p>Choisissez votre établissement dans Passe-Partout, ou utilisez son <strong>lien prêt à l’emploi</strong> : il ouvre la version web déjà réglée (pratique en favori sur les PC qui effacent tout à la fermeture).
      Votre établissement manque ou son adresse est fausse ? <a href="https://github.com/passe-partout-ub/passe-partout/issues/new/choose">Dites-le sur GitHub</a>.</p>
    <p class="muted small">Outil non officiel, sans lien avec les établissements cités. Les pastilles ne sont pas des logos.</p>
${sections}
    <p><a href="./">← Retour à Passe-Partout</a></p>
    <footer class="doc-footer muted small">${escapeHtml(SIGNATURE)} · <a href="https://github.com/passe-partout-ub/passe-partout">GitHub</a></footer>
  </body>
</html>
`;
}

/** Met à jour la liste dans le README ; retourne vrai si le fichier a changé. */
export async function updateReadme(data) {
  const file = join(root, 'README.md');
  const text = await readFile(file, 'utf8');
  const start = text.indexOf(START);
  const end = text.indexOf(END);
  if (start < 0 || end < 0) return false;
  const next = text.slice(0, start) + renderMarkdown(data) + text.slice(end + END.length);
  if (next === text) return false;
  await writeFile(file, next);
  return true;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const data = JSON.parse(await readFile(join(root, 'src', 'core', 'data', 'proxys-france.json'), 'utf8'));
  console.log((await updateReadme(data)) ? '✓ README mis à jour.' : 'README déjà à jour (ou balises absentes).');
}
