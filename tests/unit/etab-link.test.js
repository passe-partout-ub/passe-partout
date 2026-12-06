/**
 * A2 — Le lien prêt à l'emploi « ?etab= » règle l'outil quand il n'y a encore aucun réglage,
 * et ne remplace jamais des réglages existants : il propose.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addFromLink, declineLink, etabIds, normalizeSettings, planEtabParam, replaceWithLink } from '../../src/core/index.js';
import { CATALOG } from '../catalog.js';

const ids = (s) => s.proxies.map((p) => p.id);
const saved = (...list) => ({ version: 2, chosen: true, proxies: list.map((id) => ({ kind: 'establishment', id })) });
const CUSTOM = { kind: 'custom', id: 'perso-labo', name: 'Proxy du labo', template: 'https://ezproxy.labo-exemple.fr/login?url={url}', hostSuffix: 'ezproxy.labo-exemple.fr', loginUrl: '' };

test('aucun réglage enregistré : le lien règle l’outil (premier lancement, PC qui efface tout)', () => {
  for (const stored of [null, undefined]) {
    const plan = planEtabParam('u-bordeaux', CATALOG, stored);
    assert.equal(plan.action, 'use');
    assert.equal(plan.settings.chosen, true);
    assert.deepEqual(ids(plan.settings), ['u-bordeaux']);
  }
  assert.deepEqual(ids(planEtabParam('u-bordeaux, cnrs-insb,inconnu', CATALOG, null).settings), ['u-bordeaux', 'cnrs-insb']);
  // Réglages par défaut jamais validés (écran de choix encore affiché) : le lien s'applique aussi.
  assert.equal(planEtabParam('amu', CATALOG, { version: 2, chosen: false, proxies: [{ kind: 'establishment', id: 'u-bordeaux' }] }).action, 'use');
});

test('lien sans établissement connu : rien', () => {
  assert.deepEqual(planEtabParam('inconnu', CATALOG, null), { action: 'none' });
  assert.deepEqual(planEtabParam('', CATALOG, saved('u-bordeaux')), { action: 'none' });
  assert.deepEqual(planEtabParam(null, CATALOG, saved('u-bordeaux')), { action: 'none' });
  assert.deepEqual(etabIds(' amu ,amu,,inconnu', CATALOG), ['amu']);
});

test('« UB + CNRS INSB » enregistrés, puis ?etab=u-bordeaux (le lien du README) : rien ne change, ordre compris', () => {
  assert.deepEqual(planEtabParam('u-bordeaux', CATALOG, saved('u-bordeaux', 'cnrs-insb')), { action: 'none' });
  // L'UB en second : l'ordre de l'utilisateur est respecté.
  assert.deepEqual(planEtabParam('u-bordeaux', CATALOG, saved('cnrs-insb', 'u-bordeaux')), { action: 'none' });
  assert.deepEqual(planEtabParam('cnrs-insb,u-bordeaux', CATALOG, saved('u-bordeaux', 'cnrs-insb')), { action: 'none' });
});

test('UB enregistrée, puis ?etab=amu (lien d’un collègue) : rien n’est écrasé, l’interface propose', () => {
  const stored = saved('u-bordeaux');
  const plan = planEtabParam('amu', CATALOG, stored);
  assert.deepEqual(plan, { action: 'ask', ids: ['amu'], missing: ['amu'] });
  assert.deepEqual(stored, saved('u-bordeaux')); // les réglages enregistrés ne sont pas touchés
  // Lien qui contient un établissement déjà présent et un nouveau.
  assert.deepEqual(planEtabParam('u-bordeaux,amu', CATALOG, saved('u-bordeaux', 'cnrs-insb')), { action: 'ask', ids: ['u-bordeaux', 'amu'], missing: ['amu'] });
});

test('« Ajouter » : les nouveaux établissements viennent après ceux de l’utilisateur', () => {
  const settings = normalizeSettings(saved('u-bordeaux', 'cnrs-insb'), CATALOG);
  assert.deepEqual(ids(addFromLink(settings, ['amu'])), ['u-bordeaux', 'cnrs-insb', 'amu']);
  assert.deepEqual(ids(addFromLink(settings, ['u-bordeaux'])), ['u-bordeaux', 'cnrs-insb']); // déjà là : pas de doublon
});

test('« Remplacer mes réglages » : les établissements du lien, les proxys personnalisés sont gardés', () => {
  const settings = normalizeSettings({ version: 2, chosen: true, proxies: [{ kind: 'establishment', id: 'u-bordeaux' }, CUSTOM, { kind: 'establishment', id: 'cnrs-insb' }] }, CATALOG);
  const next = replaceWithLink(settings, ['amu']);
  assert.deepEqual(ids(next), ['amu', 'perso-labo']);
  assert.equal(next.chosen, true);
});

test('« Garder mes réglages » : la question n’est pas reposée pour ce lien', () => {
  const settings = normalizeSettings(saved('u-bordeaux'), CATALOG);
  const kept = declineLink(settings, ['amu']);
  assert.deepEqual(ids(kept), ['u-bordeaux']);
  assert.deepEqual(planEtabParam('amu', CATALOG, kept), { action: 'none' });
  // Le choix survit à l'enregistrement (normalisation des réglages relus).
  assert.deepEqual(planEtabParam('amu', CATALOG, normalizeSettings(JSON.parse(JSON.stringify(kept)), CATALOG)), { action: 'none' });
  // Un autre lien repose la question ; l'ordre des établissements dans le lien ne compte pas.
  assert.equal(planEtabParam('univ-lille', CATALOG, kept).action, 'ask');
  const both = declineLink(settings, ['amu', 'cnrs-insb']);
  assert.deepEqual(planEtabParam('cnrs-insb,amu', CATALOG, both), { action: 'none' });
  assert.equal(planEtabParam('amu', CATALOG, both).action, 'ask');
  assert.equal(declineLink(kept, ['amu']), kept); // déjà noté
});

test('la liste des liens refusés reste courte', () => {
  let settings = normalizeSettings(saved('u-bordeaux'), CATALOG);
  const all = CATALOG.list.map((e) => e.id).filter((id) => id !== 'u-bordeaux');
  for (const id of all.slice(0, 30)) settings = declineLink(settings, [id]);
  assert.equal(settings.declinedLinks.length, 20);
  assert.equal(normalizeSettings(settings, CATALOG).declinedLinks.length, 20);
});
