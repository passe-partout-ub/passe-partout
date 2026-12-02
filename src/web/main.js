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

// Application installée : une « petite fenêtre » de la taille de la popup de l'extension.
// Chrome ne laisse redimensionner que la fenêtre d'une application installée, pas un onglet.
// On la réduit au premier lancement ; ensuite Chrome retient la taille choisie par l'utilisateur.
const COMPACT = { width: 500, height: 720 };
const COMPACT_DONE = 'passe-partout.compact-window';
const installedApp = ['standalone', 'window-controls-overlay', 'minimal-ui'].some(
  (mode) => window.matchMedia(`(display-mode: ${mode})`).matches,
);

function compactWindow() {
  try {
    window.resizeTo(COMPACT.width, COMPACT.height);
  } catch {
    // Redimensionnement refusé : la taille reste celle de la fenêtre.
  }
}

if (installedApp) {
  const links = document.querySelector('.footer-links');
  if (links) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'linklike';
    button.textContent = 'Petite fenêtre';
    button.title = 'Remettre la fenêtre à la taille compacte';
    button.addEventListener('click', compactWindow);
    links.append(button);
  }
  window.addEventListener('load', () => {
    if (localStorage.getItem(COMPACT_DONE)) return;
    compactWindow();
    try {
      localStorage.setItem(COMPACT_DONE, '1');
    } catch {
      // Sans stockage, la fenêtre sera simplement réduite à chaque lancement.
    }
  });
}
