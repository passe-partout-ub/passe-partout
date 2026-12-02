/**
 * Pastille d'un établissement : rond de couleur (stable, dérivée de l'identifiant) avec le sigle ou les initiales.
 * Pas de vrais logos : un logo local n'est affiché que si le champ « logo » existe (accord écrit de l'établissement).
 */
import { badgeFor } from '../core/index.js';
import { h } from './dom.js';

export function badge(entry, size = 'md') {
  const b = badgeFor(entry);
  if (b.logo) return h('img', { class: `pastille pastille-${size}`, src: `logos/${b.logo}`, alt: '', width: size === 'sm' ? 18 : 28, height: size === 'sm' ? 18 : 28 });
  const node = h('span', { class: `pastille pastille-${size}`, 'aria-hidden': 'true', 'data-len': String(Math.min(b.text.length, 5)) }, b.text);
  node.style.backgroundColor = b.color;
  return node;
}
