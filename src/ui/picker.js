/**
 * Sélecteur d'établissement : recherche par nom, ville ou sigle (sans accents ni majuscules) et liste.
 * Utilisé par l'écran « Choisissez votre établissement » et par les Réglages (« Ajouter un établissement »).
 * Clavier : flèches haut/bas dans le champ de recherche, Entrée pour valider.
 */
import { searchEstablishments, TYPE_LABELS } from '../core/index.js';
import { badge } from './badge.js';
import { h, setChildren } from './dom.js';
import { noteText, plural, t } from '../core/index.js';

export function createPicker({ catalog, initialId = null, exclude = new Set(), idPrefix, onChange, onActivate }) {
  let query = '';
  let selectedId = initialId;
  let excluded = exclude;
  let results = [];
  const optionId = (id) => `${idPrefix}-opt-${id}`;

  const input = h('input', {
    type: 'search',
    id: `${idPrefix}-search`,
    class: 'picker-search',
    placeholder: t('picker.nomVilleOuSigleEx'),
    autocomplete: 'off',
    spellcheck: 'false',
    role: 'combobox',
    'aria-expanded': 'true',
    'aria-controls': `${idPrefix}-list`,
    'aria-autocomplete': 'list',
  });
  const count = h('p', { class: 'picker-count muted small', 'aria-live': 'polite' });
  const list = h('ul', { id: `${idPrefix}-list`, role: 'listbox', class: 'picker-list', 'aria-label': t('picker.etablissements') });
  const element = h(
    'div',
    { class: 'picker' },
    h('label', { for: input.id, class: 'sr-only' }, t('picker.rechercherUnEtablissement')),
    input,
    count,
    list,
  );

  function markSelection() {
    for (const li of list.children) li.setAttribute('aria-selected', String(li.dataset.id === selectedId));
    if (selectedId) input.setAttribute('aria-activedescendant', optionId(selectedId));
    else input.removeAttribute('aria-activedescendant');
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    onChange?.(selectedId ? catalog.get(selectedId) : null);
  }

  function select(id) {
    selectedId = id;
    markSelection();
  }

  function option(e) {
    const meta = [e.city, TYPE_LABELS[e.type], e.medicalSchool ? t('picker.faculteDeMedecine') : null].filter(Boolean).join(' · ');
    return h(
      'li',
      {
        id: optionId(e.id),
        role: 'option',
        class: 'picker-option',
        'data-id': e.id,
        onclick: () => select(e.id),
        ondblclick: () => {
          select(e.id);
          onActivate?.(e);
        },
      },
      badge(e),
      h(
        'div',
        { class: 'picker-main' },
        h('div', { class: 'picker-name' }, e.name, e.needsCheck ? h('span', { class: 'tag tag-warn' }, t('picker.aVerifier')) : null),
        h('div', { class: 'picker-meta' }, meta),
        e.note ? h('div', { class: 'picker-note' }, noteText(e.note)) : null,
      ),
    );
  }

  function render() {
    results = searchEstablishments(catalog, query).filter((e) => !excluded.has(e.id));
    if (!results.some((e) => e.id === selectedId)) selectedId = results[0]?.id ?? null;
    count.textContent = results.length ? plural('picker.resultats', results.length) : t('picker.aucunEtablissementTrouve');
    setChildren(list, ...results.map(option));
    markSelection();
  }

  input.addEventListener('input', () => {
    query = input.value;
    render();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!results.length) return;
      const i = results.findIndex((e) => e.id === selectedId);
      const j = Math.max(0, Math.min(results.length - 1, i + (event.key === 'ArrowDown' ? 1 : -1)));
      select(results[j].id);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (selectedId) onActivate?.(catalog.get(selectedId));
    }
  });

  render();
  return {
    element,
    focus: () => input.focus(),
    selected: () => (selectedId ? catalog.get(selectedId) : null),
    setExclude(set) {
      excluded = set;
      render();
    },
  };
}
