import { $, html, raw, iso, today, toDate, addDays, monday, dayDiff, DAYS, DAYS_LONG, MONTHS, MONTHS_LONG, clockTime, shortDate } from './util.js';
import { icon, cleanTitle } from './draw.js';
import { morph, num } from './motion.js';
import { S, agenda } from './data.js';

const HABITS = [
  { id: 'gym', name: 'Gym', goal: '2 Mal pro Woche', icon: 'dumbbell', color: 'pink', perWeek: 2 },
  { id: 'ita', name: 'Italienisch', goal: 'täglich', icon: 'bubble', color: 'green' },
  { id: 'nodoom', name: 'Kein Doomscrolling', goal: 'vor dem Aufstehen', icon: 'phoneOff', color: 'blue' },
  { id: 'kreatin', name: 'Kreatin', goal: 'täglich', icon: 'shaker', color: 'orange' },
];
export const habitList = HABITS;
const SPAN = 14;

function streak(h, set) {
  if (h.perWeek) {
    let n = 0;
    for (let w = monday(new Date()), i = 0; i < 520; i++, w = addDays(w, -7)) {
      const c = Array.from({ length: 7 }, (_, d) => iso(addDays(w, d))).filter(d => set.has(d)).length;
      if (c >= h.perWeek) n++; else if (i) break;
    }
    return n ? `${n} ${n === 1 ? 'Woche' : 'Wochen'} in Folge` : h.goal;
  }
  let n = 0, d = new Date();
  if (!set.has(iso(d))) d = addDays(d, -1);
  while (set.has(iso(d))) { n++; d = addDays(d, -1); }
  return n > 1 ? `${n} Tage in Folge` : h.goal;
}

export function habits() {
  const days = Array.from({ length: SPAN }, (_, i) => addDays(new Date(), i + 1 - SPAN)), T = today();
  morph($('#habits'), html`${HABITS.map(h => {
    const set = new Set(S.priv.habits?.[h.id] || []), on = set.has(T);
    return html`<section class="card habit ${on ? 'on' : ''}" aria-label="${h.name}">${icon(h.icon, 24)}<h2>${h.name}</h2><p>${h.goal}</p>
<div class="dash">${days.map((d, i) => html`<button class="${set.has(iso(d)) ? 'hit' : ''} ${i === SPAN - 1 ? 'now' : ''}" data-act="habit" data-id="${h.id}" data-date="${iso(d)}" aria-label="${h.name} am ${shortDate(d)}" aria-pressed="${set.has(iso(d))}"></button>`)}</div>
<em>${streak(h, set)}</em><button class="tick" data-act="habit" data-id="${h.id}" data-date="${T}" aria-pressed="${on}" aria-label="${h.name} heute">${icon('check', 24)}</button></section>`;
  })}`);
}

const hours = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
export function italian() {
  const it = S.priv.italian || {}, T = today(), min = it[T] || 0;
  const WEEKS = 13, start = addDays(monday(new Date()), -7 * (WEEKS - 1)), c = 18, g = 3;
  let cells = '', names = '';
  for (let w = 0; w < WEEKS; w++) {
    const m = addDays(start, w * 7);
    if (m.getDate() <= 7) names += `<text x="${w * (c + g)}" y="10">${MONTHS[m.getMonth()]}</text>`;
    for (let d = 0; d < 7; d++) {
      const k = iso(addDays(m, d)), v = it[k] || 0, now = k === T;
      cells += `<rect x="${w * (c + g) + (now ? 1 : 0)}" y="${18 + d * (c + g) + (now ? 1 : 0)}" width="${c - (now ? 2 : 0)}" height="${c - (now ? 2 : 0)}" rx="3" class="${k > T ? 'l9' : !v ? 'l0' : v < 10 ? 'l1' : v < 20 ? 'l2' : v < 40 ? 'l3' : 'l4'}${now ? ' now' : ''}"/>`;
    }
  }
  const sum = f => Object.entries(it).filter(([k]) => f(k)).reduce((s, [, v]) => s + v, 0), mon = iso(monday(new Date()));
  let run = 0; for (let d = min ? new Date() : addDays(new Date(), -1); it[iso(d)]; d = addDays(d, -1)) run++;
  morph($('#italian'), html`
<div class="bar"><h2>Italienisch</h2></div>
<svg class="heat" viewBox="0 0 ${WEEKS * (c + g) - g} ${18 + 7 * (c + g) - g}" role="img" aria-label="Minuten Italienisch in den letzten ${WEEKS} Wochen">${raw(names)}${raw(cells)}</svg>
<dl><div><dt>Serie</dt><dd>${run} ${run === 1 ? 'Tag' : 'Tage'}</dd></div><div><dt>Diese Woche</dt><dd>${hours(sum(k => k >= mon))}</dd></div><div><dt>Gesamt</dt><dd>${hours(sum(() => true))}</dd></div></dl>
<div class="step"><button data-act="italian" data-n="-5" aria-label="5 Minuten weniger" ${min ? '' : 'disabled'}>${icon('minus', 22)}</button><p><b>${num(min)}</b> min heute</p><button data-act="italian" data-n="5" aria-label="5 Minuten mehr">${icon('plus', 22)}</button><button class="wide" data-act="italian" data-n="15">+ 15 min</button></div>`);
}

export function life() {
  const el = $('#life'), birth = S.priv.birth;
  if (!birth) {
    el.innerHTML = html`<div class="bar"><h2>Wochen meines Lebens</h2></div><form class="birth" data-form="birth"><label for="birth">Geburtsdatum</label><input id="birth" type="date" name="birth" required><button class="solid">Speichern</button></form>`;
    return;
  }
  const b = toDate(birth), n = new Date(), lived = Math.floor(dayDiff(b, n) / 7), YEARS = 85, total = YEARS * 52;
  let age = n.getFullYear() - b.getFullYear(); if (new Date(n.getFullYear(), b.getMonth(), b.getDate()) > n) age--;
  const pc = (lived / total * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  el.innerHTML = html`<div class="bar"><h2>Wochen meines Lebens</h2></div><p class="lived"><b>${lived.toLocaleString('de-DE')}</b><span>${Math.max(0, total - lived).toLocaleString('de-DE')} von ${total.toLocaleString('de-DE')} übrig<br>${age} Jahre alt, ${pc} % von ${YEARS}</span></p><i class="lbar" style="--p:${lived / total * 100}%"></i><canvas role="img" aria-label="${lived} von ${total} Wochen gelebt"></canvas>`;
  const cv = el.querySelector('canvas'), W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1;
  if (!W || !H) return;
  // Quadratische Kästchen: die Spaltenzahl, bei der sie am größten werden
  let cols = 52, s = 0;
  for (let c = 40; c <= 130; c++) { const z = Math.min(W / c, H / Math.ceil(total / c)); if (z > s) { s = z; cols = c; } }
  const rows = Math.ceil(total / cols), sx = W / cols, sy = Math.min(H / rows, sx * 1.12);
  cv.width = W * dpr; cv.height = H * dpr;
  const x = cv.getContext('2d'); x.scale(dpr, dpr);
  for (let i = 0; i < total; i++) {
    x.fillStyle = i === lived ? '#C4531F' : i > lived ? '#DDD0B8' : i < 6 * 52 ? '#B7A488' : i < 19 * 52 ? '#85735F' : '#C98F3D';
    x.beginPath(); x.roundRect((i % cols) * sx, Math.floor(i / cols) * sy, sx - 1.3, sy - 1.3, .8); x.fill();
  }
}

// ── Monatskalender, auf der Seite und als Blatt ──────────────
const cal = { month: null, sel: null, dir: 'next' };
const first = (n = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + n, 1); };
const MIN = -2, MAX = 12;
function marks(a, b) {
  const busy = new Set(), shoot = new Set();
  for (const e of agenda()) if (e.start < b && e.end > a) for (let d = new Date(Math.max(e.start, a)); d < e.end && d < b; d = addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), 1)) { busy.add(iso(d)); if (/\bdreh(tag|termin)?\b/i.test(e.title)) shoot.add(iso(d)); }
  return { busy, shoot };
}
// Kompakter Monat für Business: Tippen auf einen Tag öffnet das große Blatt. Gelb gefüllt = Drehtag
export function monthPanel() {
  cal.month ||= first(); cal.sel ||= today();
  const y = cal.month.getFullYear(), m = cal.month.getMonth(), start = monday(cal.month), rows = Math.ceil(dayDiff(start, new Date(y, m + 1, 1)) / 7), T = today(), { busy, shoot } = marks(start, addDays(start, rows * 7));
  return html`<div class="bar"><button class="chip" data-act="calnav" data-n="0">${MONTHS_LONG[m]} ${y}</button><button class="round" data-key="prev" data-act="calnav" data-n="-1" aria-label="Voriger Monat" ${cal.month <= first(MIN) ? 'disabled' : ''}>${icon('back', 17)}</button><button class="round" data-key="next" data-act="calnav" data-n="1" aria-label="Nächster Monat" ${cal.month >= first(MAX) ? 'disabled' : ''}>${icon('next', 17)}</button></div>
<div class="mgrid tiles to-${cal.dir}" data-key="${y}-${m}">${Array.from({ length: rows * 7 }, (_, i) => { const d = addDays(start, i), k = iso(d); return html`<button data-act="cal" data-date="${k}" class="${d.getMonth() === m ? '' : 'out'} ${k === T ? 'now' : ''} ${shoot.has(k) ? 'shoot' : busy.has(k) ? 'busy' : ''}" aria-label="${shortDate(d)}${shoot.has(k) ? ', Dreh' : busy.has(k) ? ', Termine' : ''}">${d.getDate()}</button>`; })}</div>`;
}
export function calendarView() {
  cal.month ||= first(); cal.sel ||= today();
  const T = today(), y = cal.month.getFullYear(), m = cal.month.getMonth(), start = monday(cal.month);
  const rows = Math.ceil((dayDiff(start, new Date(y, m + 1, 1))) / 7), list = agenda(), { busy } = marks(start, addDays(start, rows * 7));
  const s = toDate(cal.sel), e = addDays(s, 1);
  const hits = list.filter(x => x.start < e && (x.end > s || (+x.start === +x.end && x.start >= s))).sort((p, q) => q.allDay - p.allDay || p.start - q.start);
  const after = list.filter(x => x.start >= e).slice(0, 4);
  const n = dayDiff(new Date(), s), name = n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `${DAYS_LONG[s.getDay()]}, ${s.getDate()}. ${MONTHS_LONG[s.getMonth()]}`;
  return html`<div class="bar"><h2>${MONTHS_LONG[m]} ${y}</h2>${iso(cal.month) !== iso(first()) || cal.sel !== T ? html`<button class="link" data-key="now" data-act="calnav" data-n="0">Heute</button>` : ''}<button class="round" data-key="prev" data-act="calnav" data-n="-1" aria-label="Voriger Monat" ${cal.month <= first(MIN) ? 'disabled' : ''}>${icon('back', 20)}</button><button class="round" data-key="next" data-act="calnav" data-n="1" aria-label="Nächster Monat" ${cal.month >= first(MAX) ? 'disabled' : ''}>${icon('next', 20)}</button></div>
<div class="wdays">${['M', 'D', 'M', 'D', 'F', 'S', 'S'].map(d => html`<span>${d}</span>`)}</div>
<div class="mgrid to-${cal.dir}" data-key="${y}-${m}">${Array.from({ length: rows * 7 }, (_, i) => { const d = addDays(start, i), k = iso(d); return html`<button data-act="calday" data-date="${k}" class="${d.getMonth() === m ? '' : 'out'} ${k === T ? 'now' : ''} ${k === cal.sel ? 'sel' : ''} ${busy.has(k) ? 'busy' : ''}" aria-label="${shortDate(d)}${busy.has(k) ? ', Termine' : ''}" aria-pressed="${k === cal.sel}"><span>${d.getDate()}</span></button>`; })}</div>
<div class="agenda" data-key="${cal.sel}"><h3>${name}</h3>${hits.length ? hits.map(x => html`<p><time>${x.allDay ? 'ganztags' : x.start < s ? 'bis ' + clockTime(x.end) : clockTime(x.start)}</time><span>${cleanTitle(x.title)}</span></p>`) : html`<p class="free">Keine Termine</p>`}${after.length ? html`<h3 class="then">Danach</h3>${after.map(x => html`<p><time>${DAYS[x.start.getDay()]} ${x.start.getDate()}.${x.start.getMonth() + 1}.</time><span>${cleanTitle(x.title)}</span></p>`)}` : ''}${S.calendar?.linked ? '' : html`<button class="link" data-act="status">Google Kalender verbinden</button>`}</div>`;
}
let onCal = () => {}; export const onCalendar = f => { onCal = f; };
const drawCal = () => { morph($('#week'), calendarView()); onCal(); const s = $('#sheet .calsheet'); if (s) morph(s, calendarView()); };
export function calNav(n) {
  if (!n) { cal.dir = cal.month > first() ? 'prev' : 'next'; cal.month = first(); cal.sel = today(); return drawCal(); }
  const to = new Date(cal.month.getFullYear(), cal.month.getMonth() + n, 1);
  if (to < first(MIN) || to > first(MAX)) return;
  cal.dir = n > 0 ? 'next' : 'prev'; cal.month = to;
  cal.sel = iso(to) === iso(first()) ? today() : iso(to);
  drawCal();
}
export function calDay(k) {
  const d = toDate(k), m = new Date(d.getFullYear(), d.getMonth(), 1);
  if (+m !== +cal.month) { if (m < first(MIN) || m > first(MAX)) return; cal.dir = m > cal.month ? 'next' : 'prev'; cal.month = m; }
  cal.sel = k; drawCal();
}
export const calReset = () => { cal.month = first(); cal.sel = today(); };
export const week = drawCal;
export const privatAll = () => { habits(); italian(); life(); week(); };
