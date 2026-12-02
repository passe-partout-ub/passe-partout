/**
 * Liste des établissements pour les tests (lecture directe du JSON, comme le ferait le build).
 */
import { readFileSync } from 'node:fs';
import { createCatalog, establishmentProxy } from '../src/core/index.js';

export const DATA = JSON.parse(readFileSync(new URL('../src/core/data/proxys-france.json', import.meta.url), 'utf8'));
export const CATALOG = createCatalog(DATA);
export const proxyOf = (id) => establishmentProxy(CATALOG.get(id));
export const UB = proxyOf('u-bordeaux');
export const KNOWN = CATALOG.list.map(establishmentProxy);
