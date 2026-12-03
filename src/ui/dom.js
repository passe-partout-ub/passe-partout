/**
 * Petit constructeur d'éléments : le texte est toujours inséré comme texte, jamais comme HTML.
 * h('button', { class: 'primary', onclick: fn, disabled: false }, 'Ouvrir')
 */
/**
 * Remplace le contenu d'un élément. Contrairement à replaceChildren, qui écrirait « null » en texte,
 * les éléments absents (null, undefined, false) sont ignorés.
 */
export function setChildren(node, ...children) {
  node.replaceChildren(...children.flat(Infinity).filter((child) => child != null && child !== false));
}

export function h(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}
