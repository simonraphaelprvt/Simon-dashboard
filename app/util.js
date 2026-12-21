// Kleine Helfer: sicheres HTML, Datum, Zahlen
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s));
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const part = v => v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join('') : esc(v);
// Alles, was eingesetzt wird, wird maskiert. Nur html`` und raw() bleiben HTML.
export const html = (s, ...v) => new Raw(s.reduce((out, chunk, i) => out + part(v[i - 1]) + chunk));

export const $ = s => document.querySelector(s);
export const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
// "2027-01-12" wird als Ortszeit gelesen, nicht als UTC
export const toDate = s => (s.length === 10 ? new Date(s + 'T00:00:00') : new Date(s));
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const monday = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return addDays(x, -((x.getDay() + 6) % 7)); };
export const dayDiff = (a, b) => Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
export const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
export const MONTHS_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const DAYS_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const weekNumber = d => { const t = addDays(monday(d), 3); const y = new Date(t.getFullYear(), 0, 4); return 1 + Math.round((monday(t) - monday(y)) / 604800000); };
export const euro = n => `${Math.round(n).toLocaleString('de-DE')} €`;
export const kilo = n => (n >= 1000 ? `${(n / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })}k` : String(Math.round(n)));
export const clockTime = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const shortDate = d => `${d.getDate()}. ${MONTHS[d.getMonth()]}`;
export function relDay(d) {
  const n = dayDiff(new Date(), d);
  if (n === 0) return 'heute';
  if (n === 1) return 'morgen';
  if (n === -1) return 'gestern';
  if (n < 0) return `seit ${-n} Tagen`;
  return n < 7 ? DAYS_LONG[d.getDay()] : `${DAYS[d.getDay()]} ${shortDate(d)}`;
}
