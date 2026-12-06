/**
 * Passages des pages qui dépendent de l'adresse de contact de l'outil (CONTACT_EMAIL, src/core/project.js) :
 *
 *   <!-- contact:oui -->texte publié si elle est renseignée<!-- contact:non -->texte publié sinon<!-- contact:fin -->
 *
 * La partie « contact:non » est facultative. Le build garde le bon passage et retire les marques : la politique de
 * confidentialité et la page Info ne décrivent ainsi que ce que l'outil envoie vraiment.
 */
const BLOCK = /<!-- contact:oui -->([\s\S]*?)(?:<!-- contact:non -->([\s\S]*?))?<!-- contact:fin -->/g;

export function applyContactBlocks(html, hasContact) {
  return html.replace(BLOCK, (_, yes, no = '') => (hasContact ? yes : no));
}
