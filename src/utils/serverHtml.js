// src/utils/serverHtml.js
// api/render.js sends every Duma page with its full text already in #root, and React then
// replaces it. This keeps a copy, so the page can go on showing that text until the live posts
// arrive — and if they never do (backend asleep, rate-limited, offline). Googlebot indexes what
// is on screen after JavaScript runs: a failed request must not blank the page or noindex it.
let first = null;

const normalize = (path) => String(path || '').toLowerCase().replace(/\/+$/, '');

/** Call once, before React renders into `root`. */
export function keepServerHtml(root = document.getElementById('root'), path = window.location.pathname) {
  const html = root ? root.innerHTML.trim() : '';
  first = html ? { path: normalize(path), html } : null;
}

/**
 * The server's HTML for `path`, or null when this visit didn't start on it. With `selector`,
 * only the contents of that element.
 */
export function serverHtmlFor(path, selector) {
  if (!first || first.path !== normalize(path)) return null;
  if (!selector) return first.html;
  const template = document.createElement('template');
  template.innerHTML = first.html;
  const el = template.content.querySelector(selector);
  return el ? el.innerHTML : null;
}
