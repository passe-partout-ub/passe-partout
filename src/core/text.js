/**
 * Petites fonctions de texte partagées par toute la logique (aucun accès au DOM).
 */

const CLOSING_TO_OPENING = { ')': '(', ']': '[', '}': '{', '>': '<' };
const TRAILING_PUNCTUATION = new Set(['.', ',', ';', ':', '!', '?', '"', "'", '«', '»', '“', '”', '‘', '’', '…']);

function countChar(text, char) {
  let n = 0;
  for (const c of text) if (c === char) n += 1;
  return n;
}

/**
 * Retire la ponctuation finale d'un identifiant extrait d'un texte.
 * Une parenthèse (ou un crochet) finale n'est retirée que si elle n'est pas appariée :
 * « 10.1016/s0022-5347(17)31673-7 » garde sa parenthèse, « (doi:10.1111/bju.16637) » perd la sienne.
 */
export function trimTrailing(value) {
  let s = value;
  while (s.length > 0) {
    const last = s[s.length - 1];
    if (TRAILING_PUNCTUATION.has(last)) {
      s = s.slice(0, -1);
      continue;
    }
    const opening = CLOSING_TO_OPENING[last];
    if (opening && countChar(s, last) > countChar(s, opening)) {
      s = s.slice(0, -1);
      continue;
    }
    break;
  }
  return s;
}

/** decodeURIComponent qui ne lève jamais d'erreur. */
export function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Recolle les lignes d'un passage copié (PDF, diapositive) : « uro-\nlogy » → « urology », « 2341-\n3 » → « 2341-3 ». */
export function joinReferenceLines(text) {
  return String(text ?? '')
    .replace(/-\s*\n\s*(?=[a-zà-ÿ])/g, '')
    .replace(/-\s*\n\s*(?=\d)/g, '-')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Raccourcit un texte trop long en gardant le début et la fin. */
export function shorten(text, max = 70) {
  if (text.length <= max) return text;
  const head = Math.ceil((max - 1) * 0.6);
  const tail = max - 1 - head;
  return `${text.slice(0, head)}…${text.slice(text.length - tail)}`;
}
