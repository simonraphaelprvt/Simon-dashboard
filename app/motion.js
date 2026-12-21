// Bewegung: Inhalte werden abgeglichen statt ersetzt, damit CSS-Übergänge vom alten zum neuen Stand laufen
import { html } from './util.js';

const key = n => (n.nodeType === 1 ? n.dataset?.key || null : null);
function attrs(a, b) {
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  if (a.localName === 'input' && b.hasAttribute('value') && a.type !== 'radio' && a.value !== b.getAttribute('value')) a.value = b.getAttribute('value');
}
function kids(a, b) {
  const old = [...a.childNodes], used = new Set();
  const plan = [...b.childNodes].map(n => {
    const k = key(n), m = old.find(o => !used.has(o) && o.nodeName === n.nodeName && key(o) === k);
    if (m) used.add(m);
    return [n, m];
  });
  for (const o of old) if (!used.has(o)) o.remove();
  let at = a.firstChild;
  for (const [n, m] of plan) {
    if (!m) { a.insertBefore(n, at); continue; }
    if (m === at) at = at.nextSibling; else a.insertBefore(m, at);
    if (m.nodeType === 1) { attrs(m, n); kids(m, n); } else if (m.data !== n.data) m.data = n.data;
  }
}
export function morph(el, markup) {
  const t = document.createElement('template');
  t.innerHTML = String(markup);
  kids(el, t.content);
}
// Zahl, bei der nur die geänderten Ziffern wechseln
export const num = text => { const c = [...String(text)]; return html`<span class="num">${c.map((x, i) => html`<span data-key="${c.length - i}${x}">${x}</span>`)}</span>`; };
