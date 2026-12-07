/**
 * Point unique d'enregistrement (« adaptateur de stockage ») : réglages, historique, et toute donnée
 * qu'une fonction future voudra garder. Chaque plateforme fournit seulement un « backend » :
 *   { get(clé) → Promise<valeur | null>, set(clé, valeur) → Promise, remove(clé) → Promise }
 * (chrome.storage pour l'extension, localStorage pour la version web).
 *
 * Mode fantôme : rien n'est écrit, sauf les clés de KEPT_IN_GHOST (l'état du mode et les réglages,
 * dont les établissements choisis). Tout le reste vit en mémoire et disparaît à la fermeture.
 * Une nouvelle donnée est donc protégée d'office ; si c'est une donnée d'activité (ce que l'on a ouvert,
 * collé, cherché…), ajoutez sa clé à ACTIVITY_KEYS pour qu'elle soit aussi effacée à l'activation.
 */

export const GHOST_KEY = 'ghost';

/** Seules clés écrites en mode fantôme : sans réglages, l'outil serait inutilisable. */
export const KEPT_IN_GHOST = Object.freeze([GHOST_KEY, 'settings']);

/**
 * Données d'activité, effacées définitivement à l'activation du mode fantôme : l'historique, et la mémoire par
 * éditeur (« sites » : quel établissement a servi pour quel site, voir sites.js).
 */
export const ACTIVITY_KEYS = Object.freeze(['history', 'sites']);

export function createStore(backend) {
  const memory = new Map(); // mode fantôme : ce qui aurait été enregistré, oublié à la fermeture
  let ghost = false;
  const kept = (key) => KEPT_IN_GHOST.includes(key);

  /** Relu à chaque fois : la popup, le service worker ou un autre onglet a pu changer le mode. */
  async function isGhost() {
    try {
      ghost = (await backend.get(GHOST_KEY)) === true;
    } catch {
      // Stockage illisible : on garde le dernier état connu.
    }
    return ghost;
  }

  return {
    isGhost,

    async get(key) {
      if (!kept(key) && (await isGhost())) return memory.has(key) ? memory.get(key) : null;
      return backend.get(key);
    },

    /** Vrai si la valeur est enregistrée, faux si elle reste en mémoire (mode fantôme). */
    async set(key, value) {
      if (!kept(key) && (await isGhost())) {
        memory.set(key, value);
        return false;
      }
      await backend.set(key, value);
      return true;
    },

    async remove(key) {
      memory.delete(key);
      if (!kept(key) && (await isGhost())) return;
      await backend.remove(key);
    },

    /**
     * Activation : le mode est enregistré d'abord (plus rien ne s'écrit), puis les données d'activité sont effacées.
     * Désactivation : la mémoire est vidée ; l'historique repart de zéro.
     */
    async setGhost(on) {
      memory.clear();
      if (on) {
        await backend.set(GHOST_KEY, true);
        ghost = true;
        for (const key of ACTIVITY_KEYS) await backend.remove(key);
      } else {
        await backend.remove(GHOST_KEY);
        ghost = false;
      }
      return ghost;
    },
  };
}
