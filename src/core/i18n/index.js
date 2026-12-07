/**
 * Textes de l'interface : deux dictionnaires aux mêmes clés (fr.js, en.js), et t(clé, valeurs).
 *
 * La langue est celle du navigateur : français si elle commence par « fr », anglais sinon. Elle se change dans les
 * Réglages (« Langue », enregistrée avec les réglages), et un lien prêt à l'emploi peut la fixer (« ?lang=en »).
 * Tant que personne ne l'a réglée (tests, service worker au démarrage), c'est le français.
 */
import en from './en.js';
import fr from './fr.js';

export const LANGUAGES = Object.freeze(['fr', 'en']);
export const DICTIONARIES = Object.freeze({ fr, en });

let language = 'fr';

/** Langue de l'interface pour une langue de navigateur (« fr-CA » → « fr », « de » → « en »). */
export function languageFor(tag) {
  return String(tag ?? '').trim().toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

/** Langue à utiliser : le paramètre du lien (« ?lang= »), sinon le choix enregistré, sinon celle du navigateur. */
export function pickLanguage({ param = null, saved = null, browser = null } = {}) {
  for (const choice of [param, saved]) {
    const lang = String(choice ?? '').trim().toLowerCase();
    if (LANGUAGES.includes(lang)) return lang;
  }
  return languageFor(browser);
}

export function setLanguage(lang) {
  language = LANGUAGES.includes(lang) ? lang : 'fr';
  return language;
}

export function getLanguage() {
  return language;
}

/** Format des dates et des nombres dans la langue de l'interface. */
export function locale() {
  return language === 'fr' ? 'fr-FR' : 'en-GB';
}

/**
 * Texte de la clé dans la langue de l'interface. Les passages « {nom} » sont remplacés par values.nom ;
 * ceux que values ne donne pas restent tels quels (« {url} » dans une explication, par exemple).
 */
export function t(key, values) {
  const text = DICTIONARIES[language][key] ?? fr[key];
  if (text === undefined) return key; // clé inconnue : un test vérifie qu'il n'y en a aucune
  return values ? text.replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match)) : text;
}

/** Début d'un texte, en un mot : sert de clé à la note d'un établissement (« note.<début> »). */
function slug(text) {
  const words = String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, 5);
  return words.map((word, i) => (i ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word.toLowerCase())).join('');
}

/** Clé de dictionnaire de la note d'un établissement (les notes viennent de la liste, en français). */
export function noteKey(note) {
  return `note.${slug(note)}`;
}

/** Note d'un établissement dans la langue de l'interface ; telle quelle si le dictionnaire ne la connaît pas. */
export function noteText(note) {
  if (!note) return note;
  return DICTIONARIES[language][noteKey(note)] ?? note;
}

/**
 * Texte au singulier ou au pluriel : clés « <clé>.one » et « <clé>.other ». En français, zéro et un sont au
 * singulier ; en anglais, un seul. « {n} » vaut le nombre.
 */
export function plural(key, n, values) {
  const one = language === 'fr' ? n < 2 : n === 1;
  return t(`${key}.${one ? 'one' : 'other'}`, { n, ...values });
}
