/**
 * Tests de bout en bout de la version web : la vraie interface (docs/), dans Chrome sans interface,
 * avec de vrais clics et un réseau simulé (voir harness.js). À lancer après le build :
 *   node --test --test-concurrency=1 "tests/e2e/*.test.js"
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { DICTIONARIES, PAGES_URL, STORE_URL } from '../../src/core/index.js';
import { proxyOf } from '../catalog.js';
import { SCIENCEDIRECT_URL } from '../fixtures.js';
import { LONG_ARTICLES } from '../fixtures-long-list.js';
import { REFS } from '../fixtures-references.js';
import { CHROME, settingsFor, startSuite } from './harness.js';
import { LONG_LIST, RECORDS } from './mocks.js';
import { t } from '../../src/core/index.js';

const skip = CHROME ? false : 'Chrome introuvable : tests de bout en bout sautés';
const UB = 'https://docelec.u-bordeaux.fr/login?url=';
const [NELSON, HA, CHEVALIER] = REFS;
const urlOf = (doi) => RECORDS.find((r) => r.doi === doi).url;
const BJUI = '10.1111/bju.16637';

let suite;
before(async () => {
  if (!skip) suite = await startSuite();
});
after(async () => {
  await suite?.close();
});

/** Ouvre l'application, déroule le scénario, vérifie qu'aucune erreur JavaScript n'est survenue, puis ferme. */
async function scenario(options, run) {
  const app = await suite.app(options);
  try {
    await run(app);
    assert.deepEqual(app.errors, [], 'erreurs JavaScript dans la page');
  } finally {
    await app.close();
  }
}
const hosts = (app) => app.external.map((r) => new URL(r.url).hostname);
const departures = (app) => app.external.filter((r) => r.type === 'Document').map((r) => r.url);
const audienceCalls = (app) => app.external.filter((r) => r.url.includes('goatcounter.com')).length;

test('1. premier lancement : écran de choix, UB présélectionnée, validation enregistrée', { skip }, () =>
  scenario({}, async (app) => {
    assert.equal(await app.visible('#panel-choose'), true);
    assert.equal(await app.visible('#main-ui'), false);
    const selected = await app.wait(`(() => { const li = document.querySelector('#choose-picker [aria-selected="true"]'); return li && { id: li.dataset.id, first: li === li.parentElement.firstElementChild, name: li.querySelector('.picker-name').textContent }; })()`);
    assert.deepEqual(selected, { id: 'u-bordeaux', first: true, name: 'Université de Bordeaux' });
    assert.equal(await app.stored('settings'), null);
    await app.click('#btn-choose');
    await app.wait(`!document.querySelector('#main-ui').hidden`);
    const settings = await app.stored('settings');
    assert.equal(settings.chosen, true);
    assert.deepEqual(settings.proxies, [{ kind: 'establishment', id: 'u-bordeaux' }]);
    // Le choix reste : l'écran ne revient pas au rechargement.
    await app.reload();
    await app.wait(`!document.querySelector('#main-ui').hidden`);
    assert.equal(await app.visible('#panel-choose'), false);
    assert.match(await app.text('#primary-chip'), /UB/);
  }));

test('2. « ?etab=amu » sans réglages : pas d’écran de choix', { skip }, () =>
  scenario({ path: '?etab=amu' }, async (app) => {
    assert.equal(await app.visible('#panel-choose'), false);
    assert.equal(await app.visible('#main-ui'), true);
    assert.match(await app.text('#primary-chip'), /AMU/);
    assert.equal(await app.visible('#link-banner'), false);
    // Le paramètre reste dans l'adresse : le favori continue à fonctionner.
    assert.equal(await app.evaluate('location.search'), '?etab=amu');
  }));

test('3. « ?etab=u-bordeaux » avec « UB + CNRS INSB » : réglages intacts', { skip }, () =>
  scenario({ path: '?etab=u-bordeaux', settings: settingsFor('u-bordeaux', 'cnrs-insb') }, async (app) => {
    assert.equal(await app.visible('#link-banner'), false);
    assert.deepEqual((await app.stored('settings')).proxies, [
      { kind: 'establishment', id: 'u-bordeaux' },
      { kind: 'establishment', id: 'cnrs-insb' },
    ]);
    assert.match(await app.text('#primary-chip'), /UB/);
  }));

test('3 bis. « ?etab=amu » avec d’autres réglages : rien n’est écrasé, un bandeau propose « Ajouter »', { skip }, () =>
  scenario({ path: '?etab=amu', settings: settingsFor('u-bordeaux') }, async (app) => {
    assert.match(await app.text('#link-banner'), /Ce lien est réglé pour AMU\. Vos réglages n’ont pas été modifiés/);
    assert.deepEqual((await app.stored('settings')).proxies, [{ kind: 'establishment', id: 'u-bordeaux' }]);
    await app.clickText('Ajouter', '#link-banner');
    await app.wait(`document.querySelector('#link-banner').hidden`);
    assert.deepEqual((await app.stored('settings')).proxies.map((p) => p.id), ['u-bordeaux', 'amu']);
    assert.match(await app.text('#primary-chip'), /UB/);
  }));

test('3 ter. « Garder mes réglages » n’est demandé qu’une fois ; « Remplacer mes réglages » remplace', { skip }, async () => {
  await scenario({ path: '?etab=amu', settings: settingsFor('u-bordeaux') }, async (app) => {
    await app.clickText(t('app.garderMesReglages'), '#link-banner');
    await app.wait(`document.querySelector('#link-banner').hidden`);
    assert.deepEqual((await app.stored('settings')).proxies, [{ kind: 'establishment', id: 'u-bordeaux' }]);
    // Le même lien, rouvert : la question n'est plus posée, et le paramètre reste dans l'adresse.
    await app.reload();
    await app.wait(`!document.querySelector('#main-ui').hidden`);
    assert.equal(await app.visible('#link-banner'), false);
    assert.equal(await app.evaluate('location.search'), '?etab=amu');
    assert.match(await app.text('#primary-chip'), /UB/);
  });
  await scenario({ path: '?etab=univ-lille', settings: settingsFor('u-bordeaux') }, async (app) => {
    await app.clickText(t('app.remplacerMesReglages'), '#link-banner');
    await app.wait(`document.querySelector('#link-banner').hidden`);
    assert.deepEqual((await app.stored('settings')).proxies, [{ kind: 'establishment', id: 'univ-lille' }]);
    assert.doesNotMatch(await app.text('#primary-chip'), /UB/);
  });
});

test('4. DOI collé puis Entrée : l’adresse ouverte commence par le proxy', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux') }, async (app) => {
    await app.paste(BJUI);
    await app.settled(1);
    const [row] = await app.rows();
    assert.equal(row.badge, 'DOI');
    assert.match(row.status, /^Prêt/);
    await app.enter();
    await app.wait(`document.querySelector('#result li')?.classList.contains('status-opened')`);
    assert.deepEqual(await app.tabs(1), [UB + urlOf(BJUI)]);
    const [entry] = await app.stored('history');
    assert.deepEqual([entry.doi, entry.proxy], [BJUI, true]);
    // Seuls les services prévus ont été appelés.
    assert.deepEqual([...new Set(hosts(app))].sort(), ['api.crossref.org', 'doi.org', 'passe-partout-ub.goatcounter.com']);
  }));

test('5. liste de 5 références : « Tout ouvrir (5) » ouvre les cinq articles via le proxy', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux') }, async (app) => {
    const list = [
      `1. ${REFS[3].text} doi:${BJUI}`,
      '2. https://doi.org/10.1016/j.eururo.2024.12.002',
      '3. PMID: 39739061',
      `4. https://pubmed.ncbi.nlm.nih.gov/${HA.pmid}/`,
      `5. ${NELSON.text} doi: ${NELSON.doi}`,
    ].join('\n');
    await app.paste(list);
    await app.settled(5);
    assert.deepEqual((await app.rows()).map((r) => r.badge), ['DOI', 'DOI', 'PMID', 'PMID', 'DOI']);
    assert.equal(await app.text('.list-head .count'), '5 éléments reconnus');
    assert.equal(await app.text('[data-focus-id="open-all"]'), 'Tout ouvrir (5)');
    await app.click('[data-focus-id="open-all"]');
    await app.wait(`document.querySelectorAll('#result li.status-opened').length === 5`);
    const opened = await app.tabs(5);
    assert.equal(opened.length, 5);
    assert.ok(opened.every((url) => url.startsWith(UB)), opened.join('\n'));
    assert.deepEqual([...opened].sort(), [BJUI, '10.1016/j.eururo.2024.12.002', '10.1007/s00345-024-05417-z', HA.doi, NELSON.doi].map((doi) => UB + urlOf(doi)).sort());
    assert.equal(await app.text('[data-focus-id="open-all"]'), 'Tout rouvrir (5)');
  }));

test('6. « ?url= » avec un lien d’éditeur : départ vers le proxy', { skip }, () =>
  scenario({ path: `?etab=u-bordeaux&url=${encodeURIComponent(SCIENCEDIRECT_URL)}`, ready: false }, async (app) => {
    await app.wait(`location.hostname !== 'localhost'`);
    assert.equal(await app.evaluate('location.href'), UB + SCIENCEDIRECT_URL);
    assert.deepEqual(departures(app), [UB + SCIENCEDIRECT_URL]);
  }));

test('7. « ?url= » avec un lien « /login?url= » d’un hôte inconnu : aucun départ vers cet hôte', { skip }, async () => {
  const trap = `https://site-quelconque.example/login?url=${SCIENCEDIRECT_URL}`;
  // L'article d'origine se retrouve : il s'ouvre via le proxy de l'utilisateur.
  await scenario({ path: `?etab=u-bordeaux&url=${encodeURIComponent(trap)}`, ready: false }, async (app) => {
    await app.wait(`location.hostname !== 'localhost'`);
    assert.equal(await app.evaluate('location.href'), UB + SCIENCEDIRECT_URL);
    assert.ok(!hosts(app).includes('site-quelconque.example'), hosts(app).join(', '));
  });
  // L'article d'origine est introuvable : rien ne s'ouvre, la ligne dit par où passe le lien.
  await scenario({ path: `?etab=u-bordeaux&url=${encodeURIComponent('https://site-quelconque.example/login?url=pas-une-adresse')}` }, async (app) => {
    await app.settled(1);
    assert.match(await app.wait(`document.querySelector('#notice:not([hidden])')?.innerText`), /Ce lien passe par site-quelconque\.example, et l’article d’origine est introuvable : rien n’a été ouvert/);
    const [row] = await app.rows();
    assert.equal(row.title, 'Lien qui passe par site-quelconque.example');
    assert.deepEqual(row.buttons, [t('app.ouvrirQuandMeme')]);
    assert.equal(await app.evaluate('location.hostname'), 'localhost');
    assert.deepEqual(departures(app), []);
    assert.deepEqual(await app.tabs(0), []);
    // Entrée non plus n'ouvre rien : il faut cliquer sur « Ouvrir quand même ».
    await app.enter();
    assert.deepEqual(await app.tabs(0), []);
    assert.equal(await app.evaluate('location.hostname'), 'localhost');
    assert.ok(!hosts(app).includes('site-quelconque.example'));
  });
});

test('8. lien proxifié d’un autre établissement : rouvert via le proxy principal', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux') }, async (app) => {
    const lille = SCIENCEDIRECT_URL.replace('https://www.sciencedirect.com', 'https://www-sciencedirect-com.ressources-electroniques.univ-lille.fr');
    await app.paste(lille);
    await app.settled(1);
    const [row] = await app.rows();
    assert.equal(row.status, 'Lien d’un autre établissement : rouvert via UB');
    assert.match(await app.text('.clean-box'), /Lien propre à partager/);
    await app.enter();
    await app.wait(`document.querySelector('#result li')?.classList.contains('status-opened')`);
    assert.deepEqual(await app.tabs(1), [UB + SCIENCEDIRECT_URL]);
    assert.ok(!hosts(app).some((h) => h.endsWith('univ-lille.fr')));
    // Un lien qui passe par le proxy de l'utilisateur, lui, s'ouvre tel quel.
    const own = SCIENCEDIRECT_URL.replace('https://www.sciencedirect.com', 'https://www-sciencedirect-com.docelec.u-bordeaux.fr');
    await app.paste(own);
    await app.settled(1);
    assert.equal((await app.rows())[0].status, t('app.dejaProxifieOuvertTelQuel'));
  }));

test('9. mode fantôme : historique vide, aucun appel de mesure d’audience', { skip }, () =>
  scenario(
    { settings: settingsFor('u-bordeaux'), history: [{ at: '2026-12-01T10:00:00.000Z', title: 'Article déjà ouvert', doi: '10.1016/j.eururo.2024.12.002', pmid: null, url: urlOf('10.1016/j.eururo.2024.12.002'), proxy: true, label: null }] },
    async (app) => {
      // Hors mode fantôme, la visite est comptée (une fois), de façon anonyme.
      await app.wait(`true`);
      const before = await (async () => {
        for (let i = 0; i < 50 && !audienceCalls(app); i += 1) await new Promise((r) => setTimeout(r, 40));
        return audienceCalls(app);
      })();
      assert.ok(before >= 1, 'la visite devrait être comptée avant le mode fantôme');
      assert.ok(app.external.filter((r) => r.url.includes('goatcounter.com')).every((r) => !/doi|bju|eururo|url=/i.test(decodeURIComponent(r.url.split('?')[1] ?? '').replace(/etab\/u-bordeaux/, ''))));
      // Activation, avec confirmation : l'historique existant est effacé.
      await app.click('#tab-settings');
      await app.click('#ghost-mode');
      await app.clickText(t('app.activerEtEffacerLHistorique'));
      await app.wait(`!document.querySelector('#ghost-badge').hidden`);
      assert.deepEqual((await app.stored('history')) ?? [], []);
      const atActivation = audienceCalls(app);
      // Un article ouvert en mode fantôme : rien n'est enregistré, rien n'est compté.
      await app.click('#tab-open');
      await app.paste(BJUI);
      await app.settled(1);
      await app.enter();
      await app.wait(`document.querySelector('#result li')?.classList.contains('status-opened')`);
      assert.deepEqual(await app.tabs(1), [UB + urlOf(BJUI)]);
      assert.deepEqual((await app.stored('history')) ?? [], []);
      await app.click('#tab-history');
      assert.match(await app.text('#history-list'), /Mode fantôme : rien n’est enregistré\./);
      await new Promise((r) => setTimeout(r, 300));
      assert.equal(audienceCalls(app), atActivation, 'aucun appel de mesure d’audience en mode fantôme');
      // Les réglages, eux, restent.
      assert.deepEqual((await app.stored('settings')).proxies, [{ kind: 'establishment', id: 'u-bordeaux' }]);
    },
  ));

/** Position de la poignée, de la pastille, du nom et des flèches de chaque ligne de « Mes établissements ». */
const PRIO_LAYOUT = `[...document.querySelectorAll('#prio-list .prio-item')].map((li) => {
  const box = (el) => { if (!el || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right }; };
  return { row: box(li), drag: box(li.querySelector('.drag')), badge: box(li.querySelector('.pastille')), name: box(li.querySelector('.item-title')), arrows: box(li.querySelector('.prio-arrows')) };
})`;

test('10. Réglages à 390 px : pastille à côté du nom, flèches à droite', { skip }, async () => {
  const check = (rows, { handle }) => {
    assert.equal(rows.length, 2);
    for (const r of rows) {
      // Pastille et nom sur la même ligne, la pastille juste à gauche du nom.
      assert.ok(Math.abs(r.badge.top - r.name.top) < 12, JSON.stringify(r));
      assert.ok(r.name.left > r.badge.right && r.name.left - r.badge.right < 20, JSON.stringify(r));
      // Flèches à droite, sur la même ligne (et non sous le texte).
      assert.ok(r.row.right - r.arrows.right < 16 && Math.abs(r.arrows.top - r.name.top) < 12, JSON.stringify(r));
      assert.ok(r.arrows.left > r.name.left, JSON.stringify(r));
      // Poignée : masquée sur écran tactile, sinon à gauche de la pastille, sur la même ligne.
      if (handle) assert.ok(r.drag && r.drag.left < r.badge.left && Math.abs(r.drag.top - r.name.top) < 12, JSON.stringify(r));
      else assert.equal(r.drag, null);
    }
  };
  await scenario({ settings: settingsFor('u-bordeaux', 'cnrs-insb'), width: 390, height: 800, touch: true, audience: false }, async (app) => {
    await app.click('#tab-settings');
    await app.wait(`document.querySelectorAll('#prio-list .prio-item').length === 2`);
    assert.equal(await app.evaluate(`matchMedia('(pointer: coarse)').matches`), true);
    check(await app.evaluate(PRIO_LAYOUT), { handle: false });
    assert.equal(await app.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  });
  // Petite fenêtre de l'application installée (500 px, souris).
  await scenario({ settings: settingsFor('u-bordeaux', 'cnrs-insb'), width: 500, height: 720, audience: false }, async (app) => {
    await app.click('#tab-settings');
    await app.wait(`document.querySelectorAll('#prio-list .prio-item').length === 2`);
    check(await app.evaluate(PRIO_LAYOUT), { handle: true });
  });
});

// ---------- Scénarios ajoutés pour les corrections et améliorations récentes ----------

test('« Tout ouvrir » par lots : 17 articles → 15 onglets, puis les 2 derniers', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.paste(LONG_LIST.map(([pmid]) => pmid).join('\n'));
    await app.settled(17);
    assert.equal(await app.text('[data-focus-id="open-all"]'), 'Tout ouvrir (17)');
    assert.match(await app.text('#result'), /Les articles s’ouvrent par lots de 15/);
    await app.click('[data-focus-id="open-all"]');
    assert.equal(await app.wait(`document.querySelector('[data-focus-id="confirm-open-all"]')?.textContent`), 'Oui, ouvrir les 15 premiers');
    assert.deepEqual(await app.tabs(0), []);
    await app.click('[data-focus-id="confirm-open-all"]');
    await app.wait(`document.querySelectorAll('#result li.status-opened').length === 15`);
    assert.equal((await app.tabs(15)).length, 15);
    assert.equal(await app.text('.list-head .count'), '17 éléments reconnus · 15 ouverts');
    assert.equal(await app.text('[data-focus-id="open-all"]'), 'Ouvrir les 2 derniers');
    await app.click('[data-focus-id="open-all"]');
    await app.wait(`document.querySelectorAll('#result li.status-opened').length === 17`);
    const opened = await app.tabs(17);
    assert.equal(new Set(opened).size, 17);
    assert.ok(opened.every((url) => url.startsWith(UB)));
    assert.equal(await app.text('[data-focus-id="open-all"]'), 'Tout rouvrir (17)');
    // Une seule requête à PubMed pour les 17 PMID.
    assert.equal(app.external.filter((r) => r.url.includes('esummary.fcgi')).length, 1);
  }));

test('accès libre : bouton « Accès libre (PMC) » sur la ligne et dans l’historique', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.paste('PMID: 36424894');
    await app.settled(1);
    const [row] = await app.rows();
    assert.deepEqual(row.buttons, ['Ouvrir', t('access.accesLibrePmc'), t('app.sansProxy'), t('app.copierUnLienPassePartout')]);
    await app.clickText(t('access.accesLibrePmc'), '#result');
    await app.wait(`document.querySelector('#result li')?.classList.contains('status-opened')`);
    assert.deepEqual(await app.tabs(1), ['https://pmc.ncbi.nlm.nih.gov/articles/PMC10205912/']);
    await app.click('#tab-history');
    await app.wait(`document.querySelectorAll('#history-list li.history-item').length === 1`);
    assert.deepEqual(await app.evaluate(`[...document.querySelectorAll('#history-list .item-actions > button')].map((b) => b.textContent)`), ['Rouvrir', t('access.accesLibrePmc'), t('app.copierLeLienPropre'), t('app.copierUnLienPassePartout')]);
    assert.equal((await app.stored('history'))[0].pmc, 'PMC10205912');
  }));

test('bibliographie non numérotée : trois références, et la ligne étrangère est montrée', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.paste([NELSON.text, 'Communication personnelle, non publiée', HA.text, CHEVALIER.text].join('\n'));
    await app.settled(3);
    // Rien n'est envoyé au collage : la recherche attend un clic (ou Entrée).
    assert.ok((await app.rows()).every((r) => r.status === t('app.rechercheNonLancee')));
    await app.click('[data-focus-id="search-refs"]');
    await app.wait(`[...document.querySelectorAll('#result > ul.items > li')].every((li) => /Sûr/.test(li.querySelector('.item-status').textContent))`);
    const rows = await app.rows();
    assert.deepEqual(rows.map((r) => r.badge), [t('app.ref'), t('app.ref'), t('app.ref')]);
    assert.ok(rows.every((r) => /Sûr/.test(r.status)), JSON.stringify(rows.map((r) => r.status)));
    assert.equal(await app.text('.unrecognized h2'), '1 ligne non reconnue');
    assert.equal(await app.text('.unrecognized .item-sub'), 'Communication personnelle, non publiée');
    await app.clickText(t('app.chercherSurPubmed'), '.unrecognized');
    assert.deepEqual(await app.tabs(1), [`https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent('Communication personnelle, non publiée')}`]);
  }));

test('lien « Installer l’extension » : sur ordinateur seulement', { skip }, async () => {
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    assert.equal(await app.evaluate(`document.querySelector('#store-link').href`), STORE_URL);
    assert.equal(await app.visible('#store-link'), true);
  });
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false, width: 390, height: 800, touch: true }, async (app) => {
    assert.equal(await app.visible('#store-link'), false);
  });
});

test('favori « Via ma fac » : il se glisse, ne s’exécute pas ici, et renvoie une page d’article vers le proxy', { skip }, async () => {
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.click('#tab-settings');
    const href = await app.wait(`document.querySelector('#bookmarklet-settings a.bookmarklet')?.getAttribute('href')`);
    assert.match(href, /^javascript:/);
    assert.equal(await app.text('#bookmarklet-settings a.bookmarklet'), t('app.viaMaFac'));
    assert.equal(await app.evaluate(`document.querySelector('#bookmarklet-settings a.bookmarklet').draggable`), true);
    // Un clic ici ne lance rien : la page explique qu'il faut le glisser.
    await app.click('#bookmarklet-settings a.bookmarklet');
    assert.match(await app.wait(`document.querySelector('#bookmarklet-settings [role="status"]').textContent`), /glissez-le dans la barre de favoris/);
    assert.equal(await app.evaluate('location.hostname'), 'localhost');
    assert.deepEqual(departures(app), []);
    // Sur la page d'un article (simulée), le favori renvoie cette page vers le proxy de l'établissement.
    await app.page.goto(SCIENCEDIRECT_URL);
    await app.evaluate(decodeURIComponent(href.slice('javascript:'.length)));
    await app.wait(`location.hostname === 'docelec.u-bordeaux.fr'`);
    assert.equal(await app.evaluate('location.href'), UB + SCIENCEDIRECT_URL);
    assert.deepEqual(departures(app), [SCIENCEDIRECT_URL, UB + SCIENCEDIRECT_URL]);
  });
  // Sur téléphone : pas de bouton à glisser, mais le code à copier.
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false, width: 390, height: 800, touch: true }, async (app) => {
    await app.click('#tab-settings');
    await app.wait(`!!document.querySelector('#bookmarklet-settings [data-focus-id="copy-bookmarklet"]')`);
    assert.equal(await app.evaluate(`!!document.querySelector('#bookmarklet-settings a.bookmarklet')`), false);
    assert.match(await app.text('#bookmarklet-settings'), /Sur téléphone : copiez le code/);
  });
});

// ---------- Lien Passe-Partout : à envoyer à un collègue, il s'ouvre via son établissement à lui ----------

const COPIED = /^Lien copié : il s’ouvrira via l’établissement de la personne qui le reçoit\./;
const notice = (app, id = 'notice') => app.wait(`document.querySelector('#${id}:not([hidden])')?.innerText`);

test('« Copier un lien Passe-Partout » : sur un résultat, puis dans l’historique', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    // DOI à parenthèses : elles sont encodées dans le lien.
    const link = `${PAGES_URL}?url=10.1016/s0022-5347%2817%2931673-7`;
    await app.paste(NELSON.doi);
    await app.settled(1);
    assert.deepEqual((await app.rows())[0].buttons, ['Ouvrir', t('app.sansProxy'), t('app.copierUnLienPassePartout')]);
    await app.clickText(t('app.copierUnLienPassePartout'), '#result');
    assert.match(await notice(app), COPIED);
    assert.deepEqual(await app.copied(), [link]);
    // Rien de plus n'est parti : ni mesure d'audience, ni appel à un service.
    const before = app.external.length;
    // L'article ouvert : le même lien se copie depuis l'historique.
    await app.enter();
    assert.deepEqual(await app.tabs(1), [UB + urlOf(NELSON.doi)]);
    await app.click('#tab-history');
    await app.wait(`document.querySelectorAll('#history-list li.history-item').length === 1`);
    await app.clickText(t('app.copierUnLienPassePartout'), '#history-list');
    assert.match(await notice(app, 'export-status'), COPIED);
    assert.deepEqual(await app.copied(), [link, link]);
    assert.ok(app.external.slice(before).every((r) => !r.url.includes('goatcounter')));
    // Ni établissement ni proxy dans le lien.
    assert.doesNotMatch(link, /etab=|docelec|login/);
  }));

test('« Copier un lien vers cette liste » : le lien, ouvert par un collègue, redonne la liste via son établissement', { skip }, async () => {
  let link;
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.paste([NELSON.doi, 'PMID: 39739061', `https://doi.org/${BJUI}`].join('\n'));
    await app.settled(3);
    assert.equal(await app.text('[data-focus-id="share-list"]'), t('app.copierUnLienVersCette'));
    await app.click('[data-focus-id="share-list"]');
    assert.match(await notice(app), COPIED);
    [link] = await app.copied();
    assert.equal(link, `${PAGES_URL}?text=doi:10.1016/s0022-5347%2817%2931673-7%0Adoi:10.1007/s00345-024-05417-z%0Adoi:${BJUI}`);
  });
  const query = new URL(link).search;
  const dois = [NELSON.doi, '10.1007/s00345-024-05417-z', BJUI];
  // Le collègue est dans un autre établissement : la liste s'ouvre via le sien.
  const amu = proxyOf('amu').template.replace('{url}', '');
  await scenario({ path: query, settings: settingsFor('amu'), audience: false }, async (app) => {
    await app.settled(3);
    assert.deepEqual((await app.rows()).map((r) => r.badge), ['DOI', 'DOI', 'DOI']);
    assert.equal(await app.evaluate('location.hostname'), 'localhost'); // une liste ne part jamais toute seule
    await app.click('[data-focus-id="open-all"]');
    assert.deepEqual([...(await app.tabs(3))].sort(), dois.map((doi) => amu + urlOf(doi)).sort());
    assert.ok(!hosts(app).some((h) => h.includes('u-bordeaux')));
  });
  // Première visite : il choisit son établissement, puis la liste s'affiche.
  await scenario({ path: query, audience: false }, async (app) => {
    assert.equal(await app.visible('#panel-choose'), true);
    await app.click('#btn-choose');
    await app.settled(3);
    assert.deepEqual((await app.rows()).map((r) => r.badge), ['DOI', 'DOI', 'DOI']);
  });
});

test('lien de liste trop long : la fenêtre le dit et propose un lien vers les premiers articles', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    const all = [...LONG_ARTICLES.map(([, doi]) => doi), ...LONG_LIST.map(([, doi]) => doi)];
    await app.paste(all.join('\n'));
    await app.settled(all.length);
    await app.click('[data-focus-id="share-list"]');
    const text = await notice(app);
    const [, fits] = text.match(/Liste trop longue pour un seul lien\. Un lien ne dépasse pas 1.800 caractères : il peut contenir (\d+) des 77 articles\./) ?? [];
    assert.ok(Number(fits) > 60 && Number(fits) < 77, text);
    assert.deepEqual(await app.copied(), []);
    await app.click('[data-focus-id="share-list-short"]');
    assert.match(await app.wait(`/Lien copié/.test(document.querySelector('#notice')?.innerText ?? '') && document.querySelector('#notice').innerText`), new RegExp(`Le lien contient les ${fits} premiers articles de la liste`));
    const [short] = await app.copied();
    assert.ok(short.length <= 1800, String(short.length));
    assert.equal(new URL(short).searchParams.get('text').split('\n').length, Number(fits));
  }));

// ---------- Mémoire par éditeur : l'établissement choisi pour un site passe ensuite en premier ----------

const INSB = 'https://insb.bib.cnrs.fr/login?url=';
const WILEY = 'onlinelibrary.wiley.com';
const BJUI_PMC = '10.1111/bju.15935'; // un autre article du même site
const SPRINGER = '10.1007/s00345-024-05417-z'; // un article d'un autre site
const sitesOf = async (app) => ((await app.stored('sites')) ?? []).map((s) => [s.site, s.proxy]);
/** « Avec… » sur la première ligne (résultat ou historique), puis l'établissement n° index de la liste. */
async function openWith(app, within, index) {
  await app.click(`${within} summary.menu-button`);
  await app.click(`${within} details.menu[open] .menu-list button:nth-child(${index})`);
}

test('mémoire par éditeur : « Avec… » est retenu pour le site, sert aux articles suivants, et s’annule', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux', 'cnrs-insb'), audience: false }, async (app) => {
    await app.paste(BJUI);
    await app.settled(1);
    assert.equal((await app.rows())[0].status, t('app.pret'));
    await openWith(app, '#result', 2);
    assert.deepEqual(await app.tabs(1), [INSB + urlOf(BJUI)]);
    assert.match(await notice(app), /^C’est noté : les articles de onlinelibrary\.wiley\.com s’ouvriront d’abord via INSB\. Annuler/);
    assert.deepEqual(await sitesOf(app), [[WILEY, 'cnrs-insb']]);
    // La table est enregistrée à part : rien dans les réglages.
    assert.doesNotMatch(JSON.stringify(await app.stored('settings')), /wiley/);
    // Un autre article du même site : il part d'abord via INSB, et la ligne le dit.
    await app.paste(BJUI_PMC);
    await app.settled(1);
    assert.equal((await app.rows())[0].status, 'Prêt — via INSB, mémorisé pour ce site');
    await app.enter();
    assert.deepEqual((await app.tabs(2)).slice(1), [INSB + urlOf(BJUI_PMC)]);
    // Un article d'un autre site : le premier établissement, comme avant.
    await app.paste(SPRINGER);
    await app.settled(1);
    assert.equal((await app.rows())[0].status, t('app.pret'));
    await app.enter();
    assert.deepEqual((await app.tabs(3)).slice(2), [UB + urlOf(SPRINGER)]);
    // Historique : « Rouvrir » suit la mémoire ; « Avec… UB » (le premier) fait oublier le site, et le dit.
    await app.click('#tab-history');
    await app.wait(`document.querySelectorAll('#history-list li.history-item').length === 3`);
    await app.click('#history-list li.history-item:nth-child(2) [data-focus-id^="reopen:"]');
    assert.deepEqual((await app.tabs(4)).slice(3), [INSB + urlOf(BJUI_PMC)]);
    await app.wait(`document.querySelector('#history-list li.history-item [data-focus-id^="reopen:"]')`);
    await openWith(app, '#history-list li.history-item:nth-child(1)', 1);
    assert.deepEqual((await app.tabs(5)).slice(4), [UB + urlOf(BJUI_PMC)]);
    assert.match(await notice(app, 'export-status'), /^C’est noté : les articles de onlinelibrary\.wiley\.com s’ouvriront de nouveau d’abord via UB\. Annuler/);
    assert.deepEqual(await sitesOf(app), []);
    // « Annuler » : la ligne revient.
    await app.click('[data-focus-id="undo-site"]');
    assert.match(await app.wait(`/^Annulé/.test(document.querySelector('#export-status').innerText) && document.querySelector('#export-status').innerText`), /Annulé : les articles de onlinelibrary\.wiley\.com s’ouvriront de nouveau d’abord via INSB\./);
    assert.deepEqual(await sitesOf(app), [[WILEY, 'cnrs-insb']]);
  }));

test('mémoire par éditeur : « Annuler » juste après le choix ; rubrique « Sites mémorisés », « Oublier », « Tout oublier »', { skip }, async () => {
  await scenario({ settings: settingsFor('u-bordeaux', 'cnrs-insb'), audience: false }, async (app) => {
    await app.paste(BJUI);
    await app.settled(1);
    await openWith(app, '#result', 2);
    await notice(app);
    await app.click('[data-focus-id="undo-site"]');
    assert.match(await app.wait(`/^Annulé/.test(document.querySelector('#notice').innerText) && document.querySelector('#notice').innerText`), /Annulé : rien n’est retenu pour onlinelibrary\.wiley\.com\./);
    assert.deepEqual(await sitesOf(app), []);
    assert.equal((await app.rows())[0].status.replace('Ouvert ✓ — ', ''), t('app.ouvert'));
  });
  const sites = [
    { site: 'sciencedirect.com', proxy: 'cnrs-insb', at: '2026-12-05T10:00:00.000Z' },
    { site: WILEY, proxy: 'cnrs-insb', at: '2026-12-04T10:00:00.000Z' },
  ];
  await scenario({ settings: settingsFor('u-bordeaux', 'cnrs-insb'), sites, audience: false }, async (app) => {
    await app.click('#tab-settings');
    assert.match(await app.text('#sites-settings'), /Sites mémorisés .*sciencedirect\.com d’abord via INSB — CNRS.*onlinelibrary\.wiley\.com d’abord via INSB — CNRS/);
    await app.click('[data-focus-id="forget:sciencedirect.com"]');
    await app.wait(`document.querySelectorAll('#sites-settings .site-item').length === 1`);
    assert.deepEqual(await sitesOf(app), [[WILEY, 'cnrs-insb']]);
    await app.click('[data-focus-id="forget-all"]');
    await app.wait(`/Aucun site mémorisé pour l’instant/.test(document.querySelector('#sites-settings').innerText)`);
    assert.deepEqual(await sitesOf(app), []);
  });
});

test('mémoire par éditeur : retirer un établissement efface ses lignes ; le mode fantôme efface tout et ne retient rien', { skip }, async () => {
  const sites = [{ site: WILEY, proxy: 'cnrs-insb', at: '2026-12-04T10:00:00.000Z' }];
  await scenario({ settings: settingsFor('u-bordeaux', 'cnrs-insb'), sites, audience: false }, async (app) => {
    await app.click('#tab-settings');
    await app.wait(`document.querySelectorAll('#sites-settings .site-item').length === 1`);
    await app.clickText('Retirer', '#prio-list .prio-item:nth-child(2)');
    await app.wait(`document.querySelectorAll('#prio-list .prio-item').length === 1`);
    assert.deepEqual(await sitesOf(app), []);
    // Un seul établissement, plus rien de retenu : la rubrique disparaît.
    assert.equal(await app.evaluate(`document.querySelector('#sites-settings').childElementCount`), 0);
  });
  await scenario({ settings: settingsFor('u-bordeaux', 'cnrs-insb'), sites, audience: false }, async (app) => {
    await app.click('#tab-settings');
    await app.click('#ghost-mode');
    await app.clickText(t('app.activerEtEffacerLHistorique'));
    await app.wait(`!document.querySelector('#ghost-badge').hidden`);
    assert.equal(await app.stored('sites'), null);
    assert.match(await app.text('#sites-settings'), /Mode fantôme : aucun site n’est mémorisé\./);
    // En mode fantôme, le site n'est plus connu, et un nouveau choix n'est pas retenu.
    await app.click('#tab-open');
    await app.paste(BJUI);
    await app.settled(1);
    assert.equal((await app.rows())[0].status, t('app.pret'));
    await openWith(app, '#result', 2);
    assert.deepEqual(await app.tabs(1), [INSB + urlOf(BJUI)]);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(await app.stored('sites'), null);
    assert.equal(await app.visible('#notice'), false);
  });
});

// ---------- Interface en anglais ----------

const en = DICTIONARIES.en;
const tabsOf = (app) => app.evaluate(`[...document.querySelectorAll('[role=tab]')].map((tab) => tab.textContent)`);

test('interface en anglais : lien « ?lang=en », langue du navigateur, puis choix dans les Réglages', { skip }, async () => {
  // Un lien prêt à l'emploi fixe la langue, quelle que soit celle du navigateur (ici le français).
  await scenario({ path: '?lang=en', settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    assert.equal(await app.evaluate('document.documentElement.lang'), 'en');
    assert.deepEqual(await tabsOf(app), [en['tpl.tabOpen'], en['tpl.tabHistory'], en['tpl.tabSettings']]);
    assert.deepEqual(await tabsOf(app), ['Open', 'History', 'Settings']);
    assert.equal(await app.evaluate(`document.querySelector('#input').placeholder`), en['tpl.placeholder']);
    await app.paste(BJUI);
    await app.settled(1);
    const [row] = await app.rows();
    assert.deepEqual([row.badge, row.status, row.buttons], ['DOI', 'Ready', ['Open', 'No proxy', 'Copy a Passe-Partout link']]);
    await app.enter();
    assert.deepEqual(await app.tabs(1), [UB + urlOf(BJUI)]);
    assert.equal((await app.rows())[0].status, 'Opened ✓');
    // Un titre : même fonctionnement, en anglais.
    await app.paste(TITLE);
    await app.settled(1);
    assert.deepEqual((await app.rows())[0].buttons, ['Search this title', 'Search on PubMed']);
    await app.clickText('Search this title', '#result');
    await app.wait(`/Sure/.test(document.querySelector('#result li.item-ref .item-status')?.textContent ?? '')`);
    assert.match((await app.rows())[0].status, /^Sure.*Found via PubMed/);
    // Historique : la date suit la langue (jour/mois/année à l'anglaise, sans « à »).
    await app.click('#tab-history');
    await app.wait(`document.querySelectorAll('#history-list li.history-item').length === 1`);
    assert.match(await app.text('#history-list .item-sub'), /^\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2} · DOI/);
    // Réglages : types traduits, nom de l'établissement inchangé, signature inchangée.
    await app.click('#tab-settings');
    assert.match(await app.text('#prio-list'), /Université de Bordeaux Bordeaux · University · used first/);
    assert.equal(await app.text('.disclaimer .signature'), 'Dev by Alex B');
    // Politique de confidentialité en anglais ; les pages restées en français le disent.
    assert.equal(await app.evaluate(`document.querySelector('#privacy-link').getAttribute('href')`), 'privacy.html');
    assert.match(await app.evaluate(`document.querySelector('#info-link').title`), /in French/);
    // Le lien ne change pas les réglages : la langue n'y est pas enregistrée.
    assert.equal((await app.stored('settings')).language, undefined);
  });
  // Sans paramètre : la langue du navigateur. Tout ce qui n'est pas du français donne l'anglais.
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false, lang: 'de-DE' }, async (app) => {
    assert.equal(await app.evaluate('document.documentElement.lang'), 'en');
    assert.deepEqual(await tabsOf(app), ['Open', 'History', 'Settings']);
    // Réglages → Langue : le choix est enregistré avec les réglages, et la fenêtre repasse en français.
    await app.click('#tab-settings');
    assert.equal(await app.text('#language-settings h2'), 'Language');
    await app.evaluate(`(() => { const select = document.querySelector('#language'); select.value = 'fr'; select.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await app.wait(`document.documentElement.lang === 'fr' && !document.querySelector('#main-ui').hidden`);
    assert.deepEqual(await tabsOf(app), ['Ouvrir', 'Historique', 'Réglages']);
    assert.equal((await app.stored('settings')).language, 'fr');
    assert.equal(await app.evaluate(`document.querySelector('#privacy-link').getAttribute('href')`), 'confidentialite.html');
  });
  // Navigateur en français, sans rien d'enregistré : le français, comme avant.
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false, lang: 'fr-CA' }, async (app) => {
    assert.equal(await app.evaluate('document.documentElement.lang'), 'fr');
    assert.deepEqual(await tabsOf(app), ['Ouvrir', 'Historique', 'Réglages']);
  });
});

// ---------- Références sans DOI : la recherche ne part qu'après validation ----------

/** Appels qui envoient le texte d'une référence : ECitMatch (PubMed) et la recherche bibliographique de Crossref. */
const referenceCalls = (app) => app.external.filter((r) => r.url.includes('ecitmatch.cgi') || r.url.includes('query.bibliographic')).length;

test('références sans DOI : rien n’est envoyé au collage ; « Chercher les N références » lance la recherche', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.paste(`1. ${NELSON.text}\n2. https://doi.org/${BJUI}\n3. ${CHEVALIER.text}`);
    await app.settled(3);
    const before = await app.rows();
    assert.deepEqual(before.map((r) => [r.badge, r.status.split(' — ')[0]]), [['Réf. 1', t('app.rechercheNonLancee')], ['DOI', t('app.pret')], ['Réf. 3', t('app.rechercheNonLancee')]]);
    assert.deepEqual(before[0].buttons, ['Chercher', t('app.chercherSurPubmed')]);
    assert.equal(await app.text('[data-focus-id="search-refs"]'), 'Chercher les 2 références');
    assert.equal(await app.text('[data-focus-id="open-all"]'), 'Tout ouvrir (1)');
    assert.match(await app.text('#result'), /son texte est envoyé à PubMed et à Crossref, seulement quand vous cliquez sur « Chercher »/);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(referenceCalls(app), 0, 'aucun texte de référence ne doit partir au collage');
    // « Tout ouvrir » n'ouvre que le DOI, et n'envoie toujours rien.
    await app.click('[data-focus-id="open-all"]');
    assert.deepEqual(await app.tabs(1), [UB + urlOf(BJUI)]);
    assert.equal(referenceCalls(app), 0);
    // Le clic lance la recherche : une seule requête à PubMed pour les deux références.
    await app.click('[data-focus-id="search-refs"]');
    await app.wait(`[...document.querySelectorAll('#result li.item-ref')].every((li) => /Sûr/.test(li.querySelector('.item-status').textContent))`);
    assert.equal(app.external.filter((r) => r.url.includes('ecitmatch.cgi')).length, 1);
    assert.equal(await app.visible('[data-focus-id="search-refs"]'), false);
    assert.equal(await app.text('[data-focus-id="open-all"]'), 'Ouvrir les 2 derniers');
  }));

test('références sans DOI : Entrée vaut validation (liste, puis référence seule ouverte directement)', { skip }, async () => {
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.paste(`1. ${NELSON.text}\n2. ${CHEVALIER.text}`);
    await app.settled(2);
    assert.equal(referenceCalls(app), 0);
    await app.enter();
    await app.wait(`[...document.querySelectorAll('#result li.item-ref')].every((li) => /Sûr/.test(li.querySelector('.item-status').textContent))`);
    assert.equal(app.external.filter((r) => r.url.includes('ecitmatch.cgi')).length, 1);
    assert.deepEqual(await app.tabs(0), []); // Entrée a lancé la recherche, pas l'ouverture de toute la liste
  });
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.paste(NELSON.text);
    await app.settled(1);
    const [row] = await app.rows();
    assert.deepEqual([row.status, row.buttons], [t('app.rechercheNonLancee'), [t('app.chercherCetteReference'), t('app.chercherSurPubmed')]]);
    assert.equal(referenceCalls(app), 0);
    await app.enter();
    assert.deepEqual(await app.tabs(1), [UB + urlOf(NELSON.doi)]);
    assert.equal(app.external.filter((r) => r.url.includes('ecitmatch.cgi')).length, 1);
  });
});

// ---------- Recherche par titre : rien ne part avant « Chercher ce titre » ou Entrée ----------

const EURUROL = '10.1016/j.eururo.2024.12.002';
const TITLE = RECORDS.find((r) => r.doi === EURUROL).title;
/** Appels qui envoient un titre : la recherche de PubMed (esearch) et la recherche bibliographique de Crossref. */
const searches = (app, part) => app.external.filter((r) => r.url.includes(part));
const titleCalls = (app) => searches(app, 'esearch.fcgi').length + searches(app, 'query.bibliographic').length;
const SURE = `/Sûr/.test(document.querySelector('#result li.item-ref .item-status')?.textContent ?? '')`;

test('titre seul : proposé sans rien envoyer ; « Chercher ce titre » le trouve, Entrée l’ouvre via le proxy', { skip }, () =>
  scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.paste(TITLE);
    await app.settled(1);
    const [row] = await app.rows();
    assert.deepEqual([row.badge, row.title, row.status, row.buttons], ['Titre', TITLE, t('app.rechercheNonLancee'), [t('app.chercherCeTitre'), t('app.chercherSurPubmed')]]);
    assert.match(await app.text('#result .tip'), /Si c’est le titre d’un article, « Chercher ce titre » \(ou Entrée\) l’envoie à PubMed et à Crossref/);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(titleCalls(app), 0, 'aucun titre ne doit partir au collage');
    await app.clickText(t('app.chercherCeTitre'), '#result');
    await app.wait(SURE);
    const [found] = await app.rows();
    assert.deepEqual([found.badge, found.title, found.buttons], ['Titre', TITLE, ['Ouvrir', t('app.ceNEstPasCa'), t('app.copierUnLienPassePartout'), t('app.chercherSurPubmed')]]);
    assert.match(found.status, /^Sûr.*Trouvé via PubMed/);
    assert.match(await app.text('#result li.item-ref'), /Eur Urol · 2025/);
    // PubMed a suffi : une seule recherche, dans les titres, et rien chez Crossref.
    assert.deepEqual(searches(app, 'esearch.fcgi').map((r) => new URL(r.url).searchParams.get('field')), ['title']);
    assert.equal(searches(app, 'query.bibliographic').length, 0);
    await app.enter();
    assert.deepEqual(await app.tabs(1), [UB + urlOf(EURUROL)]);
    const [entry] = await app.stored('history');
    assert.deepEqual([entry.doi, entry.title, entry.proxy], [EURUROL, TITLE, true]);
  }));

test('titre, revue et année : Entrée cherche et ouvre aussitôt ; titre incomplet : « À vérifier », Entrée n’ouvre rien', { skip }, async () => {
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    await app.paste(`${TITLE} Eur Urol 2025`);
    await app.settled(1);
    assert.equal(titleCalls(app), 0);
    await app.enter();
    assert.deepEqual(await app.tabs(1), [UB + urlOf(EURUROL)]);
    // La recherche dans les titres ne rend rien (la revue et l'année n'y sont pas) : elle est refaite dans tous les champs.
    assert.deepEqual(searches(app, 'esearch.fcgi').map((r) => new URL(r.url).searchParams.get('field')), ['title', null]);
  });
  await scenario({ settings: settingsFor('u-bordeaux'), audience: false }, async (app) => {
    const partial = 'Financial Burden of Metastatic Bladder Cancer';
    await app.paste(partial);
    await app.settled(1);
    await app.enter();
    assert.match(await app.wait(`document.querySelector('#notice:not([hidden])')?.innerText`), /Titre à vérifier : comparez le titre trouvé au vôtre/);
    const [row] = await app.rows();
    assert.equal(row.title, TITLE);
    assert.match(row.status, /^À vérifier/);
    assert.match(await app.text('#result li.item-ref'), new RegExp(`Votre texte : ${partial}`));
    assert.deepEqual(await app.tabs(0), []);
    // Le titre a été comparé : « Ouvrir » l'ouvre.
    await app.clickText('Ouvrir', '#result');
    assert.deepEqual(await app.tabs(1), [UB + urlOf(EURUROL)]);
  });
});

test('titre entre guillemets reçu par un lien « ?text= » : proposé, pas cherché ; seul le passage part', { skip }, () =>
  scenario({ path: `?etab=u-bordeaux&text=${encodeURIComponent(`Tu as lu « ${TITLE} » ?`)}`, audience: false }, async (app) => {
    await app.settled(1);
    assert.match(await app.wait(`document.querySelector('#notice:not([hidden])')?.innerText`), /Si c’est le titre d’un article, cliquez sur « Chercher ce titre »/);
    assert.match(await app.text('#result .tip'), /envoie le passage entre guillemets à PubMed et à Crossref/);
    assert.equal((await app.rows())[0].title, TITLE);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(titleCalls(app), 0);
    assert.equal(await app.evaluate('location.hostname'), 'localhost');
    await app.clickText(t('app.chercherCeTitre'), '#result');
    await app.wait(SURE);
    const sent = searches(app, 'esearch.fcgi').map((r) => new URL(r.url).searchParams.get('term'));
    assert.deepEqual(sent, ['The Financial Burden of Localized Metastatic Bladder Cancer']);
    assert.equal(await app.evaluate('location.hostname'), 'localhost');
  }));

test('référence sans DOI reçue par un lien « ?text= » : pas de recherche sans un clic', { skip }, () =>
  scenario({ path: `?etab=u-bordeaux&text=${encodeURIComponent(NELSON.text)}`, audience: false }, async (app) => {
    await app.settled(1);
    assert.match(await app.wait(`document.querySelector('#notice:not([hidden])')?.innerText`), /Référence sans DOI : pour retrouver l’article, cliquez sur « Chercher cette référence »/);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(referenceCalls(app), 0);
    assert.equal(await app.evaluate('location.hostname'), 'localhost');
    await app.clickText(t('app.chercherCetteReference'), '#result');
    await app.wait(`/Sûr/.test(document.querySelector('#result li.item-ref .item-status')?.textContent ?? '')`);
    assert.equal(referenceCalls(app), 1);
  }));
