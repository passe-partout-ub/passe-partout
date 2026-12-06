/**
 * Pilote minimal de Chrome en mode headless (protocole DevTools), sans dépendance.
 * Sert aux outils de développement (icônes PNG, captures d'écran du Store, PDF de la page Info, certificats)
 * et aux tests de bout en bout (tests/e2e/).
 *
 * launchChrome({ args, extensions }) :
 *   - args : options de ligne de commande en plus (tests : réseau coupé, pop-ups autorisés…) ;
 *   - extensions : vrai pour pouvoir charger une extension non empaquetée (loadExtension). Chrome est alors piloté
 *     par un tube (--remote-debugging-pipe), seul canal qui accepte « Extensions.loadUnpacked ».
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

/** Chemin de Chrome sur cet ordinateur, ou null. */
export function findChrome() {
  return CANDIDATES.find((p) => existsSync(p)) ?? null;
}

/** Canal WebSocket (--remote-debugging-port) : Chrome annonce son adresse sur sa sortie d'erreur. */
async function connectWebSocket(proc) {
  const wsUrl = await new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => reject(new Error('Chrome ne répond pas.')), 20000);
    proc.stderr.on('data', (chunk) => {
      buffer += chunk;
      const m = buffer.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on('exit', (code) => reject(new Error(`Chrome s'est arrêté (code ${code}).`)));
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('Connexion DevTools impossible.'));
  });
  return {
    write: (message) => ws.send(JSON.stringify(message)),
    onMessage(handler) {
      ws.onmessage = (event) => handler(JSON.parse(event.data));
    },
    close: () => ws.close(),
  };
}

/** Canal par tube (--remote-debugging-pipe) : messages JSON séparés par un octet nul, sur les descripteurs 3 et 4. */
function connectPipe(proc) {
  const decoder = new StringDecoder('utf8');
  let buffer = '';
  let handle = () => {};
  proc.stdio[4].on('data', (chunk) => {
    buffer += decoder.write(chunk);
    let end;
    while ((end = buffer.indexOf('\0')) >= 0) {
      const text = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      handle(JSON.parse(text));
    }
  });
  return {
    write: (message) => proc.stdio[3].write(`${JSON.stringify(message)}\0`),
    onMessage(handler) {
      handle = handler;
    },
    close() {},
  };
}

export async function launchChrome({ args = [], extensions = false } = {}) {
  const executable = findChrome();
  if (!executable) throw new Error('Chrome introuvable : indiquez son chemin dans la variable CHROME_PATH.');
  const profile = await mkdtemp(join(tmpdir(), 'passe-partout-chrome-'));
  const common = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    // Sur les machines d'intégration continue, le bac à sable de Chrome n'est pas toujours disponible.
    ...(process.env.CI ? ['--no-sandbox'] : []),
    ...args,
    `--user-data-dir=${profile}`,
  ];
  const proc = extensions
    ? spawn(executable, [...common, '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] })
    : spawn(executable, [...common, '--disable-extensions', '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const channel = extensions ? connectPipe(proc) : await connectWebSocket(proc);

  let nextId = 0;
  const pending = new Map();
  const listeners = new Set();
  channel.onMessage((msg) => {
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method) {
      for (const listener of [...listeners]) listener(msg);
    }
  });

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      channel.write({ id, method, params, ...(sessionId ? { sessionId } : {}) });
    });

  /** Écoute un événement du protocole (toutes sessions, ou une seule) ; rend la fonction qui arrête l'écoute. */
  const on = (method, handler, sessionId) => {
    const listener = (msg) => {
      if (msg.method === method && (sessionId === undefined || msg.sessionId === sessionId)) handler(msg.params, msg.sessionId);
    };
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const waitFor = (method, sessionId, timeoutMs = 15000) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        stop();
        reject(new Error(`Délai dépassé : ${method}`));
      }, timeoutMs);
      const stop = on(
        method,
        (params) => {
          clearTimeout(timer);
          stop();
          resolve(params);
        },
        sessionId,
      );
    });

  /** S'attache à une cible existante (page, service worker) : { sessionId, send, evaluate, on }. */
  async function attach(targetId) {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    await call('Runtime.enable');
    return {
      targetId,
      sessionId,
      send: call,
      on: (method, handler) => on(method, handler, sessionId),
      async evaluate(expression) {
        const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
      },
    };
  }

  async function newPage({ width, height, deviceScaleFactor = 1, contextId } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', ...(contextId ? { browserContextId: contextId } : {}) });
    const session = await attach(targetId);
    const call = session.send;
    await call('Page.enable');
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
    return {
      targetId,
      sessionId: session.sessionId,
      /** Appel direct au protocole DevTools (émulation d'un téléphone, etc.). */
      send: call,
      /** Écoute un événement de cette page ; rend la fonction qui arrête l'écoute. */
      on: session.on,
      async goto(url) {
        const loaded = waitFor('Page.loadEventFired', session.sessionId);
        await call('Page.navigate', { url });
        await loaded;
      },
      evaluate: session.evaluate,
      setColorScheme(scheme) {
        return call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
      },
      /** Simule des requêtes média, par exemple [{ name: 'prefers-reduced-motion', value: 'reduce' }]. */
      emulateMedia(features) {
        return call('Emulation.setEmulatedMedia', { features });
      },
      /** Script exécuté avant ceux de chaque page chargée ensuite (tests). */
      addInitScript(source) {
        return call('Page.addScriptToEvaluateOnNewDocument', { source });
      },
      async screenshot({ transparent = false, clip } = {}) {
        if (transparent) await call('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
        const { data } = await call('Page.captureScreenshot', {
          format: 'png',
          captureBeyondViewport: false,
          clip: clip ?? { x: 0, y: 0, width, height, scale: 1 },
        });
        return Buffer.from(data, 'base64');
      },
      close: () => send('Target.closeTarget', { targetId }),
    };
  }

  /** Contexte de navigation isolé (stockage vierge, comme une fenêtre privée) : un par test. */
  async function newContext() {
    const { browserContextId } = await send('Target.createBrowserContext', { disposeOnDetach: false });
    return { id: browserContextId, dispose: () => send('Target.disposeBrowserContext', { browserContextId }).catch(() => {}) };
  }

  /** Cibles ouvertes (onglets, service workers…) : [{ targetId, type, url, browserContextId }]. */
  const targets = async () => (await send('Target.getTargets')).targetInfos;

  /** Charge une extension non empaquetée (dossier) ; rend son identifiant. Demande launchChrome({ extensions: true }). */
  async function loadExtension(path) {
    if (!extensions) throw new Error('loadExtension demande launchChrome({ extensions: true }).');
    const { id } = await send('Extensions.loadUnpacked', { path });
    return id;
  }

  async function close() {
    try {
      await send('Browser.close');
    } catch {
      // Déjà fermé.
    }
    channel.close();
    proc.kill();
    await new Promise((r) => setTimeout(r, 300));
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  }

  return { newPage, newContext, attach, targets, loadExtension, send, on, close };
}
