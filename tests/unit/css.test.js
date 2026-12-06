/**
 * A7 — Réglages sur petit écran (version web) : la liste des établissements garde sa propre grille.
 * Garde-fou sur la feuille de style ; la mise en page réelle se vérifie dans Chrome (tests de bout en bout).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const css = readFileSync(new URL('../../src/ui/app.css', import.meta.url), 'utf8');

/** Contenu d'un bloc « @media … { … } », accolades internes comprises. */
function mediaBlock(source, header) {
  const start = source.indexOf(header);
  assert.ok(start >= 0, `bloc introuvable : ${header}`);
  let depth = 0;
  for (let i = start + header.length - 1; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}' && (depth -= 1) === 0) return source.slice(start + header.length, i);
  }
  throw new Error(`bloc non fermé : ${header}`);
}

test('sous 600 px, la liste des établissements ne prend pas la grille à deux colonnes des résultats', () => {
  const small = mediaBlock(css, '@media (max-width: 600px) {');
  const item = small.indexOf('body.web .item {');
  const prio = small.indexOf('body.web .prio-item {');
  assert.ok(item >= 0, 'règle des résultats sur petit écran');
  // À spécificité égale, la dernière règle l'emporte : celle de .prio-item doit venir après celle de .item.
  assert.ok(prio > item, 'règle propre à .prio-item, placée après celle de .item');
  // Poignée, pastille, nom (qui prend la place restante), flèches à droite.
  assert.match(small.slice(prio), /^body\.web \.prio-item \{\s*grid-template-columns: auto auto minmax\(0, 1fr\) auto;/);
});

test('petit écran tactile : poignée masquée, donc pastille, nom et flèches', () => {
  const header = '@media (max-width: 600px) and (pointer: coarse) {';
  const touch = mediaBlock(css, header);
  assert.match(touch, /body\.web \.prio-item \{\s*grid-template-columns: auto minmax\(0, 1fr\) auto;/);
  // Placé après le bloc « max-width: 600px », qu'il précise.
  assert.ok(css.indexOf(header) > css.indexOf('@media (max-width: 600px) {'));
  // La poignée est bien masquée sur écran tactile (sinon il faudrait quatre colonnes).
  assert.match(mediaBlock(css, '@media (pointer: coarse) {'), /body\.web \.prio-item \.drag \{\s*display: none;/);
});
