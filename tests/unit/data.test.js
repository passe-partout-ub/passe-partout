/**
 * Validation des données : src/core/data/proxys-france.json.
 * Ces tests échouent si une modification du fichier le rend inutilisable (voir CONTRIBUTING.md).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KNOWN_SYSTEMS, KNOWN_TYPES, templateHost } from '../../src/core/index.js';
import { HTTP_ONLY_NOTE } from '../../scripts/verifier-proxys.mjs';
import { DATA } from '../catalog.js';

const E = DATA.establishments;

test('le fichier a la structure attendue', () => {
  assert.equal(typeof DATA.version, 'string');
  assert.ok(Array.isArray(E) && E.length > 0);
  assert.equal(typeof DATA.sources, 'object');
});

test('identifiants uniques, en minuscules, sans espace', () => {
  const seen = new Set();
  for (const e of E) {
    assert.match(e.id, /^[a-z0-9][a-z0-9-]*$/, `identifiant invalide : ${e.id}`);
    assert.ok(!seen.has(e.id), `identifiant en double : ${e.id}`);
    seen.add(e.id);
  }
});

test('l’établissement par défaut existe et l’UB est épinglée', () => {
  assert.equal(DATA.defaultEstablishment, 'u-bordeaux');
  const ub = E.find((e) => e.id === 'u-bordeaux');
  assert.ok(ub, 'u-bordeaux absent');
  assert.equal(ub.pinned, true);
  assert.equal(ub.template, 'https://docelec.u-bordeaux.fr/login?url={url}');
});

test('BibCnrs : les dix portails du CNRS, tous sur le même modèle', () => {
  // Les dix instituts du CNRS ont chacun leur portail : <institut>.bib.cnrs.fr.
  const institutes = ['insb', 'inc', 'inee', 'inshs', 'insis', 'insmi', 'in2p3', 'inp', 'ins2i', 'insu'];
  const insb = E.find((e) => e.id === 'cnrs-insb');
  for (const institute of institutes) {
    const e = E.find((x) => x.id === `cnrs-${institute}`);
    assert.ok(e, `portail manquant : cnrs-${institute}`);
    const host = `${institute}.bib.cnrs.fr`;
    const acronym = institute.toUpperCase();
    assert.equal(e.template, `https://${host}/login?url={url}`);
    assert.equal(e.proxiedHostSuffix, host);
    assert.equal(e.shortName, acronym);
    assert.ok(e.name.startsWith('CNRS – ') && e.name.endsWith(` (BibCnrs ${acronym})`), e.name);
    assert.equal(e.note, insb.note); // réservé aux membres des unités CNRS
    assert.deepEqual([e.type, e.system, e.city, e.medicalSchool, e.needsCheck], ['research', 'EZproxy', null, false, false]);
    assert.deepEqual(e.references, insb.references);
  }
  assert.equal(E.filter((e) => e.id.startsWith('cnrs-')).length, institutes.length);
});

test('chaque modèle est une URL valide avec exactement un {url} ou un {qurl}', () => {
  for (const e of E) {
    const t = e.template;
    const count = (t.match(/\{url\}/g) || []).length + (t.match(/\{qurl\}/g) || []).length;
    assert.equal(count, 1, `${e.id} : ${count} emplacement(s) dans ${t}`);
    assert.match(t, /^https?:\/\//, `${e.id} : schéma manquant`);
    assert.doesNotThrow(() => new URL(t.replace(/\{q?url\}/, 'x')), `${e.id} : URL invalide`);
    if (t.includes('{url}')) assert.match(t, /\{url\}$/, `${e.id} : {url} doit être en dernier`);
  }
});

test('proxiedHostSuffix présent pour les EZproxy, et nom d’hôte valide', () => {
  for (const e of E.filter((x) => x.system === 'EZproxy')) {
    assert.ok(e.proxiedHostSuffix, `${e.id} : proxiedHostSuffix manquant`);
    assert.match(e.proxiedHostSuffix, /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/, `${e.id} : suffixe invalide`);
    assert.ok(templateHost(e.template), `${e.id} : hôte du modèle illisible`);
  }
});

test('types, systèmes et champs connus', () => {
  for (const e of E) {
    assert.ok(KNOWN_TYPES.includes(e.type), `${e.id} : type inconnu ${e.type}`);
    assert.ok(KNOWN_SYSTEMS.includes(e.system), `${e.id} : système inconnu ${e.system}`);
    assert.equal(typeof e.name, 'string');
    assert.equal(typeof e.medicalSchool, 'boolean', `${e.id} : medicalSchool`);
    assert.equal(typeof e.needsCheck, 'boolean', `${e.id} : needsCheck`);
    for (const s of e.sources ?? []) assert.ok(DATA.sources[s], `${e.id} : source inconnue ${s}`);
    if (e.logo != null) assert.match(e.logo, /^[a-z0-9-]+\.(png|svg|webp)$/, `${e.id} : logo = nom de fichier local`);
    if (e.lastCheck != null) assert.ok(['répond', 'injoignable'].includes(e.lastCheck.status), `${e.id} : lastCheck.status`);
  }
});

test('un proxy en http est marqué « httpOnly: true », avec la note pour l’utilisateur ; un proxy en https ne l’est pas', () => {
  for (const e of E) {
    const http = e.template.startsWith('http://');
    if (http) {
      assert.equal(e.httpOnly, true, `${e.id} : modèle en http sans « httpOnly: true » (lancez node scripts/verifier-proxys.mjs --https)`);
      assert.ok(String(e.note).includes(HTTP_ONLY_NOTE), `${e.id} : la note sur l’avertissement de Chrome manque`);
    } else {
      assert.equal('httpOnly' in e, false, `${e.id} : « httpOnly » sur un modèle en https`);
      assert.ok(!String(e.note ?? '').includes(HTTP_ONLY_NOTE), `${e.id} : note « http » sur un modèle en https`);
    }
  }
});

test('35 universités avec faculté de médecine', () => {
  assert.equal(E.filter((e) => e.type === 'university' && e.medicalSchool).length, 35);
});
