import { start } from './ui/app.js';
import { createWebPlatform } from './platform.js';

start(createWebPlatform());

// Service worker minimal : rend la page installable comme application (PWA).
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Bouton « Installer comme application » quand Chrome le propose.
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  const button = document.getElementById('btn-install');
  if (!button) return;
  button.hidden = false;
  button.onclick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => null);
    installPrompt = null;
    button.hidden = true;
  };
});
window.addEventListener('appinstalled', () => {
  const button = document.getElementById('btn-install');
  if (button) button.hidden = true;
});
