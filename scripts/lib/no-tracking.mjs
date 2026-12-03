/**
 * L'extension ne contient aucune mesure d'audience : ni GoatCounter, ni le module stats.js de la version web.
 * Contrôle utilisé par le build (qui refuse de produire le zip du Store) et par les tests.
 */
export const TRACKING_TRACE = /goatcounter|stats\.js/i;

/** Fichiers (noms ou contenus) qui portent une trace de mesure d'audience : [{ name, match }]. */
export function trackingTraces(entries) {
  const found = [];
  for (const { name, data } of entries) {
    const inName = name.match(TRACKING_TRACE);
    const inData = inName ? null : Buffer.from(data).toString('latin1').match(TRACKING_TRACE);
    const match = inName ?? inData;
    if (match) found.push({ name, match: match[0] });
  }
  return found;
}
