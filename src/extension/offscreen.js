/**
 * Document invisible (« offscreen ») qui sert uniquement à copier du texte dans le presse-papiers
 * quand la copie est demandée depuis le clic droit (le service worker n'a pas de page pour copier).
 * navigator.clipboard demande une page active ; ce document ne l'est jamais, d'où execCommand('copy').
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== 'offscreen' || message.type !== 'copy') return false;
  const area = document.getElementById('clipboard');
  area.value = String(message.text ?? '');
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  sendResponse(ok);
  setTimeout(() => window.close(), 200);
  return false;
});
