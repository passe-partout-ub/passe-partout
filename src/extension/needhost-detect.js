/**
 * Script injecté uniquement sur les pages des proxys de vos établissements (permissions accordées dans Chrome).
 * Il ne regarde que les demandes d'accès (« …/login?url= » ou « ?qurl= ») et transmet au service worker
 * le titre, le texte visible et la présence d'un champ de mot de passe. Il ne lit ni ne transmet rien d'autre.
 * Si le service worker reconnaît la page « site non autorisé », un message s'affiche et l'article est
 * rouvert avec l'établissement suivant.
 */
(() => {
  if (window.top !== window) return;
  if (!/\/login\/?$/i.test(location.pathname) || !/(?:^|&)q?url=/i.test(location.search.slice(1))) return;

  function banner(text, note) {
    const box = document.createElement('div');
    box.setAttribute('role', 'status');
    Object.assign(box.style, {
      position: 'fixed',
      top: '14px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '2147483647',
      maxWidth: '90vw',
      padding: '12px 18px',
      borderRadius: '10px',
      background: '#1b50ae',
      color: '#ffffff',
      font: '600 15px system-ui, "Segoe UI", sans-serif',
      boxShadow: '0 6px 24px rgba(0, 0, 0, 0.35)',
    });
    box.textContent = `Passe-Partout : ${text}`;
    if (note) {
      const line = document.createElement('div');
      line.textContent = note;
      Object.assign(line.style, { marginTop: '4px', font: '400 13px system-ui, "Segoe UI", sans-serif' });
      box.append(line);
    }
    document.documentElement.append(box);
  }

  const page = {
    url: location.href,
    title: document.title,
    text: (document.body?.innerText || '').slice(0, 20000),
    hasPasswordField: !!document.querySelector('input[type="password"]'),
  };

  chrome.runtime.sendMessage({ type: 'pp-page-check', page }, (reply) => {
    if (chrome.runtime.lastError || !reply) return;
    if (reply.action === 'fallback') {
      banner(`${reply.text}…`, reply.note);
      setTimeout(() => location.replace(reply.url), reply.note ? 3500 : 1800);
    } else if (reply.action === 'exhausted') {
      banner(reply.text, reply.note);
    }
  });
})();
