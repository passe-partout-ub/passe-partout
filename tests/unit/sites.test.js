/**
 * C3 — Mémoire par éditeur : une table « site → établissement », apprise quand un site s'ouvre via un autre
 * établissement que le premier (bascule automatique, « Avec… », « Rouvrir avec… », « Essayer avec le proxy suivant »).
 * Adresses réelles : celles que rend doi.org pour les articles de tests/fixtures.js (voir tests/e2e/mocks.js).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  ACTIVITY_KEYS,
  createStore,
  forgetSite,
  KEPT_IN_GHOST,
  learnSite,
  planFallback,
  proxify,
  pruneSites,
  rememberedProxy,
  SAME_SITE,
  sanitizeSites,
  siteOf,
  SITES_KEY,
  SITES_MAX,
} from '../../src/core/index.js';
import { KNOWN, UB, proxyOf } from '../catalog.js';
import { SCIENCEDIRECT_URL } from '../fixtures.js';

const INSB = proxyOf('cnrs-insb');
const AMU = proxyOf('amu');
const CHAIN = [UB, INSB];
const WILEY = 'https://bjui-journals.onlinelibrary.wiley.com/doi/10.1111/bju.16637';
const LINKINGHUB = 'https://linkinghub.elsevier.com/retrieve/pii/S0302283824027441';
const SPRINGER = 'https://link.springer.com/10.1007/s00345-024-05417-z';
const at = (n) => new Date(Date.UTC(2026, 11, 1, 0, 0, n));

// ---------- Le site d'un article ----------

test('site : l’hôte de l’article, sans « www. »', () => {
  assert.equal(siteOf('https://www.nature.com/articles/s41585-025-01043-5'), 'nature.com');
  assert.equal(siteOf(SPRINGER), 'link.springer.com');
  assert.equal(siteOf('http://www.auajournals.org/doi/10.1097/JU.0000000000004405'), 'auajournals.org');
  assert.equal(siteOf(new URL(SCIENCEDIRECT_URL)), 'sciencedirect.com');
  // Rien à retenir : pas d'adresse, ou une adresse qui ne dit rien de l'éditeur.
  for (const url of [null, '', 'pas une adresse', 'https://doi.org/10.1111/bju.16637', 'https://dx.doi.org/10.1111/bju.16637', 'http://localhost/article']) {
    assert.equal(siteOf(url), null, String(url));
  }
});

test('table d’équivalences : un hôte de redirection ou de revue mène au même site', () => {
  // Les DOI d'Elsevier passent par linkinghub, qui renvoie vers ScienceDirect.
  assert.equal(siteOf(LINKINGHUB), 'sciencedirect.com');
  assert.equal(siteOf(LINKINGHUB), siteOf(SCIENCEDIRECT_URL));
  // Wiley : un sous-domaine par société savante.
  assert.equal(siteOf(WILEY), 'onlinelibrary.wiley.com');
  assert.equal(siteOf('https://onlinelibrary.wiley.com/doi/10.1111/bju.16637'), 'onlinelibrary.wiley.com');
  // Un hôte qui ressemble seulement n'est pas concerné.
  assert.equal(siteOf('https://fauxonlinelibrary.wiley.com/doi/x'), 'fauxonlinelibrary.wiley.com');
  // Chaque équivalence mène à un hôte qui est son propre site (pas de chaîne d'équivalences).
  for (const [from, to] of SAME_SITE) {
    assert.equal(siteOf(`https://${to}/x`), to, from);
    assert.equal(siteOf(`https://${from.replace('*.', 'revue.')}/x`), to, from);
  }
});

// ---------- Apprentissage ----------

test('apprentissage : un autre établissement que le premier est retenu pour le site', () => {
  const first = learnSite([], WILEY, INSB.id, UB.id, at(1));
  assert.deepEqual(first, { sites: [{ site: 'onlinelibrary.wiley.com', proxy: 'cnrs-insb', at: '2026-12-01T00:00:01.000Z' }], site: 'onlinelibrary.wiley.com', changed: true });
  // Un deuxième site : le plus récent en tête.
  const second = learnSite(first.sites, LINKINGHUB, INSB.id, UB.id, at(2));
  assert.deepEqual(second.sites.map((s) => s.site), ['sciencedirect.com', 'onlinelibrary.wiley.com']);
  // Le même choix pour un site déjà en tête : rien ne change (même table).
  const again = learnSite(second.sites, SCIENCEDIRECT_URL, INSB.id, UB.id, at(3));
  assert.equal(again.sites, second.sites);
  assert.equal(again.changed, false);
  // Le même choix pour un site plus ancien : il repasse en tête, sans que ce soit une nouveauté.
  const refreshed = learnSite(second.sites, WILEY, INSB.id, UB.id, at(4));
  assert.deepEqual([refreshed.sites.map((s) => s.site), refreshed.changed], [['onlinelibrary.wiley.com', 'sciencedirect.com'], false]);
  // Un autre établissement pour le même site : la ligne est remplacée, pas doublée.
  const replaced = learnSite(second.sites, WILEY, AMU.id, UB.id, at(5));
  assert.deepEqual(replaced.sites.filter((s) => s.site === 'onlinelibrary.wiley.com').map((s) => s.proxy), ['amu']);
  assert.equal(replaced.changed, true);
});

test('apprentissage : choisir l’établissement utilisé en premier, c’est oublier le site', () => {
  const { sites } = learnSite([], WILEY, INSB.id, UB.id, at(1));
  const back = learnSite(sites, WILEY, UB.id, UB.id, at(2));
  assert.deepEqual([back.sites, back.site, back.changed], [[], 'onlinelibrary.wiley.com', true]);
  // Rien n'était retenu : rien à dire.
  const nothing = learnSite([], WILEY, UB.id, UB.id);
  assert.deepEqual([nothing.sites, nothing.changed], [[], false]);
  // Une adresse sans site (doi.org, quand l'adresse de l'éditeur est inconnue) : rien n'est retenu.
  assert.deepEqual(learnSite(sites, 'https://doi.org/10.1111/bju.16637', INSB.id, UB.id), { sites, site: null, changed: false });
});

test('200 sites au plus : les plus anciens sortent', () => {
  assert.equal(SITES_MAX, 200);
  let sites = [];
  for (let i = 0; i < 205; i += 1) sites = learnSite(sites, `https://revue-${i}.example/article`, INSB.id, UB.id, at(i)).sites;
  assert.equal(sites.length, 200);
  assert.equal(sites[0].site, 'revue-204.example');
  assert.equal(sites[199].site, 'revue-5.example');
});

// ---------- Utilisation ----------

test('utilisation : l’établissement mémorisé passe en premier, s’il est toujours dans la liste', () => {
  const { sites } = learnSite([], LINKINGHUB, INSB.id, UB.id);
  // L'article suivant du même site, même venu par une autre adresse du même éditeur.
  assert.equal(rememberedProxy(SCIENCEDIRECT_URL, sites, CHAIN), INSB);
  assert.equal(proxify(SCIENCEDIRECT_URL, rememberedProxy(SCIENCEDIRECT_URL, sites, CHAIN), KNOWN), `https://insb.bib.cnrs.fr/login?url=${SCIENCEDIRECT_URL}`);
  // Un autre site : rien de retenu, le premier établissement sert.
  assert.equal(rememberedProxy(SPRINGER, sites, CHAIN), null);
  // L'établissement n'est plus dans la liste : la ligne ne compte plus.
  assert.equal(rememberedProxy(SCIENCEDIRECT_URL, sites, [UB, AMU]), null);
  assert.equal(rememberedProxy(null, sites, CHAIN), null);
});

test('bascule automatique : elle part de l’établissement mémorisé, puis essaie les autres', () => {
  // L'article a été ouvert via INSB (mémorisé) ; sa page dit « site non autorisé ».
  const page = `https://www-sciencedirect-com.insb.bib.cnrs.fr/science/article/pii/S0302283816307126`;
  const plan = planFallback({ pageUrl: page, chain: CHAIN, known: KNOWN });
  assert.deepEqual([plan.from.id, plan.to.id, plan.article], ['cnrs-insb', 'u-bordeaux', SCIENCEDIRECT_URL]);
  // La bascule passe au premier établissement : il n'y a plus rien à retenir pour ce site.
  const { sites } = learnSite([], SCIENCEDIRECT_URL, INSB.id, UB.id);
  assert.deepEqual(learnSite(sites, plan.article, plan.to.id, CHAIN[0].id).sites, []);
  // Dans l'autre sens (UB ne couvre pas, INSB essayé) : INSB est retenu.
  const other = planFallback({ pageUrl: page.replace('insb.bib.cnrs.fr', 'docelec.u-bordeaux.fr'), chain: CHAIN, known: KNOWN });
  assert.deepEqual(learnSite([], other.article, other.to.id, CHAIN[0].id).sites.map((s) => [s.site, s.proxy]), [['sciencedirect.com', 'cnrs-insb']]);
});

// ---------- Oubli ----------

test('oubli : un site, ou tous', () => {
  let sites = learnSite([], WILEY, INSB.id, UB.id, at(1)).sites;
  sites = learnSite(sites, LINKINGHUB, INSB.id, UB.id, at(2)).sites;
  const one = forgetSite(sites, 'sciencedirect.com');
  assert.deepEqual(one.map((s) => s.site), ['onlinelibrary.wiley.com']);
  assert.equal(rememberedProxy(SCIENCEDIRECT_URL, one, CHAIN), null);
  // Un site inconnu : la même table.
  assert.equal(forgetSite(sites, 'nature.com'), sites);
});

test('établissement retiré : ses lignes sont effacées', () => {
  let sites = learnSite([], WILEY, INSB.id, UB.id, at(1)).sites;
  sites = learnSite(sites, LINKINGHUB, AMU.id, UB.id, at(2)).sites;
  assert.deepEqual(pruneSites(sites, ['u-bordeaux', 'cnrs-insb']).map((s) => [s.site, s.proxy]), [['onlinelibrary.wiley.com', 'cnrs-insb']]);
  assert.deepEqual(pruneSites(sites, ['u-bordeaux']), []);
  // Rien à retirer : la même table.
  assert.equal(pruneSites(sites, ['u-bordeaux', 'cnrs-insb', 'amu']), sites);
});

test('table relue : ce qui est abîmé est écarté, un site ne figure qu’une fois', () => {
  assert.deepEqual(sanitizeSites(null), []);
  assert.deepEqual(sanitizeSites('texte'), []);
  const raw = [{ site: 'nature.com', proxy: 'cnrs-insb', at: '2026-12-01T00:00:00.000Z' }, null, { site: 'nature.com', proxy: 'amu' }, { site: '', proxy: 'amu' }, { site: 'bmj.com' }, { site: 'cell.com', proxy: 'amu' }];
  assert.deepEqual(sanitizeSites(raw), [
    { site: 'nature.com', proxy: 'cnrs-insb', at: '2026-12-01T00:00:00.000Z' },
    { site: 'cell.com', proxy: 'amu', at: null },
  ]);
});

// ---------- Mode fantôme ----------

/** Faux stockage : ce qui est écrit, et dans quel ordre. */
function fakeBackend(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { data, get: async (key) => (data.has(key) ? data.get(key) : null), set: async (key, value) => data.set(key, value), remove: async (key) => data.delete(key) };
}

test('donnée d’activité : à part des réglages, jamais écrite en mode fantôme, effacée à son activation', async () => {
  assert.equal(SITES_KEY, 'sites');
  assert.ok(ACTIVITY_KEYS.includes(SITES_KEY));
  assert.ok(!KEPT_IN_GHOST.includes(SITES_KEY));
  const { sites } = learnSite([], WILEY, INSB.id, UB.id, at(1));
  const backend = fakeBackend({ settings: { version: 2 }, sites });
  const store = createStore(backend);
  assert.deepEqual(await store.get(SITES_KEY), sites);
  // Activation : la table est effacée du stockage, les réglages restent.
  await store.setGhost(true);
  assert.equal(backend.data.has(SITES_KEY), false);
  assert.deepEqual(backend.data.get('settings'), { version: 2 });
  assert.equal(await store.get(SITES_KEY), null);
  // En mode fantôme, rien n'est écrit.
  assert.equal(await store.set(SITES_KEY, sites), false);
  assert.equal(backend.data.has(SITES_KEY), false);
  // Désactivation : la table repart de zéro.
  await store.setGhost(false);
  assert.equal(await store.get(SITES_KEY), null);
});

test('interface et service worker : rien n’est appris ni utilisé en mode fantôme ; les deux plateformes enregistrent la table à part', () => {
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  const app = read('src/ui/app.js');
  assert.match(app, /if \(ghost \|\| chain\.length < 2 \|\| !url\) return null;/);
  assert.match(app, /sites = ghost \? \[\] : pruneSites\(sanitizeSites\(await platform\.storage\.getSites\?\.\(\)\)/);
  const background = read('src/extension/background.js');
  assert.match(background, /const sites = \(await store\.isGhost\(\)\) \? \[\] : sanitizeSites\(await store\.get\('sites'\)\);/);
  assert.match(background, /if \(state\.chain\.length < 2 \|\| \(await store\.isGhost\(\)\)\) return null;/);
  for (const platform of ['src/web/platform.js', 'src/extension/platform.js']) {
    assert.match(read(platform), /saveSites: \(sites\) => store\.set\('sites', sites\)/, platform);
  }
  // Les réglages (synchronisés par Chrome) ne contiennent jamais la table.
  assert.doesNotMatch(read('src/core/settings.js'), /sites/);
});

test('documentation : la politique de confidentialité dit ce qui est retenu, où, et comment l’effacer', () => {
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const privacy = read('src/web/confidentialite.html');
  assert.match(privacy, /Sites mémorisés \(si vous avez plusieurs établissements\)/);
  assert.match(privacy, /enregistrée à part des réglages, sur cet ordinateur seulement/);
  assert.match(privacy, /Rien n'y est écrit en mode fantôme/);
  assert.match(privacy, /l' historique existant est effacé définitivement , ainsi que les sites mémorisés/);
  assert.match(read('src/web/info.html'), /Sites mémorisés : l'établissement choisi ainsi, ou trouvé par la bascule, est retenu pour ce site/);
  assert.match(read('README.md'), /\*\*Réglages\*\* → \*\*Sites mémorisés\*\*/);
});
