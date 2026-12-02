/**
 * Lien direct et partage (version web) : « ?url= », « ?text= », « ?title= » (en plus de « ?etab= »).
 * C'est aussi le format du partage Android (share_target en GET) et du raccourci iPhone.
 * Le texte partagé contient parfois le lien au milieu d'une phrase : tout est passé à l'analyse,
 * comme si on l'avait collé.
 */
export const SHARE_PARAMS = ['url', 'text', 'title'];

/** Texte à analyser à partir des paramètres de l'adresse, ou null s'il n'y a rien. */
export function sharedInputFromParams(params) {
  const parts = SHARE_PARAMS.map((k) => params.get(k))
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean);
  const unique = parts.filter((v, i) => parts.indexOf(v) === i);
  return unique.length ? unique.join('\n') : null;
}

/** Même adresse sans les paramètres de partage (on garde ?etab=), pour ne pas rouvrir l'article au retour. */
export function withoutShareParams(href) {
  const u = new URL(href);
  for (const k of SHARE_PARAMS) u.searchParams.delete(k);
  return u.href;
}
