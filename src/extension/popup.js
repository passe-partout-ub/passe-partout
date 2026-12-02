// Point d'entrée de la popup. Les chemins sont ceux du dossier construit (dist/extension).
import { start } from './ui/app.js';
import { createExtensionPlatform } from './platform.js';

start(createExtensionPlatform());
