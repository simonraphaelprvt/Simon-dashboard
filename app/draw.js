// Zeichnungen: Icons mit einer Strichstärke und die größeren Motive
import { html, raw } from './util.js';

const P = {
  phone: 'M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z',
  talk: 'M4 5h16v11h-8l-4.5 4v-4H4ZM8 9h8M8 12.5h5',
  check: 'M4.5 12.5l5 5 10-11',
  undo: 'M8.5 5 4 9.5 8.5 14M4 9.5h10a5.5 5.5 0 0 1 0 11h-3',
  plus: 'M12 4.5v15M4.5 12h15', minus: 'M4.5 12h15', close: 'M5.5 5.5l13 13M18.5 5.5l-13 13',
  play: 'M7 4.5v15l12-7.5Z', pause: 'M8 5v14M16 5v14', next: 'M9 5l7 7-7 7', back: 'M15 5l-7 7 7 7',
  camera: 'M3 8h4l2-3h6l2 3h4v11H3ZM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
  clapper: 'M4 10h16v10H4ZM4 10l-.8-3.6L19 3l.8 3.6ZM8.5 9l-1.5-3.3M13.5 8l-1.5-3.4',
  scissors: 'M6.5 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6.5 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8.5 8l12 9.5M8.5 16l12-9.5',
  target: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 12h.01',
  folder: 'M3.5 6h6l2 2.5h9V19h-17Z', calendar: 'M4 6h16v14H4ZM4 10.5h16M8.5 3.5v4M15.5 3.5v4',
  dumbbell: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  cup: 'M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5ZM17 10.5h1.5a2.5 2.5 0 0 1 0 5H17M9 3.5v2.5M13 3.5v2.5',
  sunrise: 'M3 18.5h18M6.5 18.5a5.5 5.5 0 0 1 11 0M12 4v5M4.5 10.5l2 2M19.5 10.5l-2 2',
  phoneOff: 'M7.5 3.5h9v17h-9ZM4 4l16 16',
  shaker: 'M7 8h10l-1 12.5H8ZM8 8V5h8v3M10 5V3h4v2M7.7 13h8.6',
  bubble: 'M4 5h16v11h-9l-4 4v-4H4ZM9 13l3-5.5 3 5.5M10 11.3h4',
  gift: 'M4 9.5h16V13H4ZM5.5 13v7.5h13V13M12 9.5v11M12 9.5C9 9.5 7 8 8 5.5S12 6 12 9.5ZM12 9.5c3 0 5-1.5 4-4S12 6 12 9.5Z',
  cart: 'M3 4.5h3l2.5 11h9.5l2-8H7M9.5 20h.01M17 20h.01', box: 'M4 8l8-4 8 4v9l-8 4-8-4ZM4 8l8 4 8-4M12 12v9',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  receipt: 'M6 3.5h12v17l-3-2-3 2-3-2-3 2ZM9 8h6M9 12h6',
  trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13', cloudOff: 'M7 18h10a4 4 0 0 0 1-7.8A6 6 0 0 0 7 9a4.5 4.5 0 0 0 0 9ZM4 4l16 16',
  arrow: 'M7.5 16.5l9-9M9 7.5h7.5V15',
  briefcase: 'M3.5 8h17v11.5h-17ZM8.5 8V5h7v3M3.5 13h17', house: 'M4 11l8-7 8 7v9h-5.5v-6h-5v6H4Z',
};
export const icon = (name, size = 22) => html`<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name] || P.calendar}"/></svg>`;

// Termin-Titel: führendes Emoji weg, dafür passendes Icon
const RULES = [
  [/📞|call|anruf|telefon|akquise/i, 'phone'], [/🎬|dreh|tiktok|video aufn/i, 'clapper'], [/schnitt|schneiden|edit/i, 'scissors'],
  [/📸|insta|foto/i, 'camera'], [/🏃|gym|sport|training/i, 'dumbbell'], [/🧾|steuer|rechnung|lohn/i, 'receipt'],
  [/🎁|🎄|geburtstag|geschenk|weihnacht/i, 'gift'], [/🛒|einkauf/i, 'cart'], [/📦|paket/i, 'box'], [/🔗|linkedin/i, 'link'],
  [/pause|essen/i, 'cup'], [/morning|morgen/i, 'sunrise'], [/🗂|orga|archiv/i, 'folder'], [/▶|youtube/i, 'play'], [/🎯/, 'target'], [/meeting|termin mit|teams|gespräch/i, 'talk'],
];
export const eventIcon = title => (RULES.find(([re]) => re.test(title)) || [0, 'calendar'])[1];
export const cleanTitle = t => t.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, '').replace(/\s+/g, ' ').trim() || t;

// Aktivitätsringe: [{ value, goal, from, to }], außen beginnend
export function rings(list, size, label, width = 15) {
  const c = size / 2;
  return html`<svg class="rings" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}">${list.map((r, i) => {
    const rad = c - width / 2 - i * (width + 3), len = 2 * Math.PI * rad, p = Math.min(1, r.goal ? r.value / r.goal : 0), id = `g${r.to.slice(1)}`;
    return raw(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${r.from}"/><stop offset="1" stop-color="${r.to}"/></linearGradient></defs><circle cx="${c}" cy="${c}" r="${rad}" fill="none" stroke="${r.to}" stroke-opacity=".16" stroke-width="${width}"/><circle class="arc" cx="${c}" cy="${c}" r="${rad}" fill="none" stroke="url(#${id})" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)}" style="--len:${len.toFixed(1)};stroke-dashoffset:${(len * (1 - p)).toFixed(1)};opacity:${p ? 1 : 0}" transform="rotate(-90 ${c} ${c})"/>`);
  })}</svg>`;
}

const cloud = (x, y, s, fill) => `<path transform="translate(${x} ${y}) scale(${s})" d="M14 40h34a12 12 0 0 0 1-24A18 18 0 0 0 15 18a11 11 0 0 0-1 22Z" fill="${fill}"/>`;
const sun = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFB800"/><g stroke="#FFB800" stroke-width="4" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return `<path d="M${x + c * (r + 6)} ${y + s * (r + 6)}L${x + c * (r + 11)} ${y + s * (r + 11)}"/>`; }).join('')}</g>`;
export function sky(code, night = false, size = 56) {
  const moon = '<path d="M40 12a20 20 0 1 0 14 34A22 22 0 0 1 40 12Z" fill="#5E5CE6"/>';
  const lit = night ? moon : sun(32, 32, 13);
  const drops = (n, d, c) => Array.from({ length: n }, (_, i) => `<path d="M${20 + i * 11} 48${d}" stroke="${c}" stroke-width="4" stroke-linecap="round" fill="none"/>`).join('');
  const inner = code <= 1 ? lit
    : code === 2 ? `<g transform="translate(-4 -6) scale(.82)">${lit}</g>${cloud(8, 18, .9, '#C3D0DE')}`
      : code <= 48 ? cloud(14, 2, .75, '#A9BACB') + cloud(2, 14, .95, '#C3D0DE')
        : (code >= 71 && code <= 77) || code === 85 || code === 86 ? cloud(4, 0, .95, '#C3D0DE') + drops(3, 'v.1M' + 26 + ' 57v.1M37 57v.1', '#0A84FF')
          : code >= 95 ? cloud(4, 0, .95, '#7E8FA3') + '<path d="M34 38l-9 13h8l-4 11 13-16h-8l5-8Z" fill="#FFB800"/>'
            : cloud(4, 0, .95, '#C3D0DE') + drops(3, 'l-3 9', '#0A84FF');
  return html`<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${raw(inner)}</svg>`;
}
export const skyName = c => c <= 0 ? 'klar' : c <= 2 ? 'heiter' : c === 3 ? 'bedeckt' : c <= 48 ? 'neblig' : c <= 57 ? 'Nieselregen' : c <= 67 ? 'Regen' : c <= 77 ? 'Schnee' : c <= 82 ? 'Schauer' : c <= 86 ? 'Schneeschauer' : 'Gewitter';
