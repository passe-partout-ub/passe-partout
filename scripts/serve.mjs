/**
 * Petit serveur local pour essayer la version web (dossier docs/) avant de la publier.
 * Usage : node scripts/serve.mjs   puis ouvrir http://localhost:8080 dans Chrome.
 * « localhost » compte comme une adresse sécurisée : presse-papiers et installation fonctionnent.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from './lib/static-server.mjs';

const docs = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const port = Number(process.env.PORT) || 8080;

await startStaticServer(docs, port);
console.log(`Passe-Partout (version web) : http://localhost:${port}`);
console.log('Ctrl+C pour arrêter.');
