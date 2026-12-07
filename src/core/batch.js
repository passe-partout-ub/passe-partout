/**
 * « Tout ouvrir » par lots : jamais plus de 15 onglets par clic.
 * Un proxy peut suspendre un compte pour usage excessif, et un éditeur peut bloquer l'adresse du proxy
 * pour tout l'établissement : une bibliographie de 60 références ne doit pas ouvrir 60 onglets d'un coup.
 */
import { plural, t } from './i18n/index.js';

export const OPEN_BATCH = 15;

/**
 * Lot du prochain clic sur « Tout ouvrir ».
 * keys : clés des éléments que « Tout ouvrir » peut ouvrir, dans l'ordre de la liste ;
 * opened : clés déjà ouvertes (Set). Rend :
 * - batch : les clés à ouvrir à ce clic (au plus size) ;
 * - total : le nombre d'éléments ; done : ceux déjà ouverts ; left : ce qui restera après ce lot ;
 * - restart : tout a déjà été ouvert, ce clic repart du début.
 */
export function planBatch(keys, opened = new Set(), size = OPEN_BATCH) {
  const total = keys.length;
  const todo = keys.filter((key) => !opened.has(key));
  const restart = total > 0 && todo.length === 0;
  const source = restart ? keys : todo;
  const batch = source.slice(0, Math.max(1, size));
  return { batch, total, done: total - todo.length, left: source.length - batch.length, restart };
}

/** Libellé du bouton, selon l'avancement : « Tout ouvrir (N) », « Ouvrir les 15 suivants », « Ouvrir les 4 derniers », « Tout rouvrir (N) ». */
export function batchLabel(plan) {
  const k = plan.batch.length;
  if (plan.restart) return t('batch.toutRouvrir', { 0: plan.total });
  if (!plan.done) return t('batch.toutOuvrir', { 0: plan.total });
  if (plan.left > 0) return t('batch.ouvrirLesSuivants', { 0: k });
  return k === 1 ? t('batch.ouvrirLeDernier') : t('batch.ouvrirLesDerniers', { 0: k });
}

/** Libellé du bouton de confirmation (premier clic, au-delà de 10 onglets). */
export function batchConfirmLabel(plan) {
  const k = plan.batch.length;
  return plan.left > 0 ? t('batch.ouiOuvrirLesPremiers', { 0: k }) : t('batch.ouiOuvrirOnglets', { 0: k });
}
