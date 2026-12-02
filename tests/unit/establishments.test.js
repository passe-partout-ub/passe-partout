import assert from 'node:assert/strict';
import { test } from 'node:test';
import { badgeFor, colorFor, foldText, initialsFor, proposeIssueUrl, reportIssueUrl, searchEstablishments } from '../../src/core/index.js';
import { CATALOG } from '../catalog.js';

const names = (list) => list.map((e) => e.id);

test('liste complète : UB en tête, puis universités avec faculté de médecine, puis le reste', () => {
  const list = searchEstablishments(CATALOG, '');
  assert.equal(list[0].id, 'u-bordeaux');
  const rank = (e) => (e.pinned ? 0 : e.type === 'university' && e.medicalSchool ? 1 : { university: 2, school: 3, research: 4, library: 5 }[e.type]);
  for (let i = 1; i < list.length; i += 1) assert.ok(rank(list[i - 1]) <= rank(list[i]), `${list[i - 1].id} avant ${list[i].id}`);
  assert.equal(list.length, CATALOG.list.length);
});

test('recherche insensible aux accents et à la casse', () => {
  assert.equal(foldText('Université Côte d’Azur'), 'universite cote d azur');
  assert.ok(names(searchEstablishments(CATALOG, 'LORRAINE')).includes('univ-lorraine'));
  assert.ok(names(searchEstablishments(CATALOG, 'universite lorraine')).includes('univ-lorraine'));
});

test('recherche par sigle, ville ou nom', () => {
  assert.equal(searchEstablishments(CATALOG, 'UB')[0].id, 'u-bordeaux');
  assert.equal(searchEstablishments(CATALOG, 'insb')[0].id, 'cnrs-insb');
  const bordeaux = names(searchEstablishments(CATALOG, 'bordeaux'));
  assert.equal(bordeaux[0], 'u-bordeaux');
  assert.ok(bordeaux.includes('u-bordeaux-montaigne'));
  assert.deepEqual(searchEstablishments(CATALOG, 'zzzzzz'), []);
});

test('pastille : sigle, sinon initiales ; couleur stable', () => {
  assert.equal(badgeFor(CATALOG.get('u-bordeaux')).text, 'UB');
  assert.equal(initialsFor('Université des Antilles'), 'UA');
  assert.equal(initialsFor('École normale supérieure de Lyon'), 'ENS');
  assert.equal(badgeFor({ id: 'x', name: 'Université des Antilles', shortName: null }).text, 'UA');
  assert.equal(colorFor('u-bordeaux'), colorFor('u-bordeaux'));
  assert.notEqual(colorFor('u-bordeaux'), colorFor('amu'));
  assert.match(colorFor('amu'), /^hsl\(\d+ 50% 30%\)$/);
});

test('liens d’issue GitHub pré-remplis', () => {
  const url = new URL(reportIssueUrl(CATALOG.get('univ-lorraine')));
  assert.equal(url.searchParams.get('template'), 'erreur-proxy.yml');
  assert.equal(url.searchParams.get('etablissement'), 'univ-lorraine');
  assert.match(url.searchParams.get('title'), /Université de Lorraine/);
  assert.equal(new URL(proposeIssueUrl()).searchParams.get('template'), 'proposer-etablissement.yml');
});
