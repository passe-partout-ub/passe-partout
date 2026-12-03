import { start } from './ui/app.js';
import { createWebPlatform } from './platform.js';
import { createStats } from './stats.js';

// Mesure d'audience anonyme (version web uniquement) : voir stats.js. Jamais attendue, jamais bloquante.
// Désactivable dans les Réglages ; rien n'est envoyé si le navigateur demande de ne pas être suivi.
// Rien n'est envoyé en mode fantôme : l'adaptateur le signale à la mesure avant la première visite comptée.
const stats = createStats();
const platform = createWebPlatform({ stats });
stats.page();
start(platform);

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
  // Sur téléphone, l'aide d'installation reçoit aussi un bouton « Installer » (installation en un geste sur Android).
  const hintRow = document.querySelector('.install-hint-actions');
  if (hintRow && !hintRow.querySelector('.install-now')) {
    const now = document.createElement('button');
    now.type = 'button';
    now.className = 'primary install-now';
    now.textContent = 'Installer';
    now.addEventListener('click', () => button.click());
    hintRow.prepend(now);
  }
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

// Téléphone, page ouverte dans le navigateur (pas encore installée) : aide pour l'écran d'accueil.
const HINT_HIDDEN = 'passe-partout.install-hint-hidden';
const touch = window.matchMedia('(pointer: coarse)').matches;
const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function storedFlag(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
if (touch && !standalone && !storedFlag(HINT_HIDDEN)) {
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const text = ios
    ? 'Ajoutez Passe-Partout à l’écran d’accueil : dans Safari, touchez Partager (carré avec une flèche), puis « Sur l’écran d’accueil ». Pour l’avoir dans le menu Partager, créez le raccourci « Passe-Partout ».'
    : 'Installez Passe-Partout sur l’écran d’accueil : menu ⋮ de Chrome, puis « Installer l’application » (ou « Ajouter à l’écran d’accueil »). Il apparaîtra ensuite dans le menu Partager.';
  const box = document.createElement('div');
  box.className = 'notice notice-info install-hint';
  const p = document.createElement('p');
  p.textContent = text;
  const row = document.createElement('p');
  row.className = 'install-hint-actions';
  const help = document.createElement('a');
  help.href = 'telephone.html';
  help.textContent = 'Aide pour téléphone';
  const hide = document.createElement('button');
  hide.type = 'button';
  hide.className = 'small ghost';
  hide.textContent = 'Masquer';
  hide.addEventListener('click', () => {
    box.remove();
    try {
      localStorage.setItem(HINT_HIDDEN, '1');
    } catch {
      // Sans stockage, l'aide reviendra à la prochaine visite.
    }
  });
  row.append(help, hide);
  box.append(p, row);
  document.getElementById('panel-open')?.prepend(box);
}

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
