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
  const start = addDays(new Date(), 1 - SPAN);
  const days = Array.from({ length: SPAN }, (_, i) => addDays(start, i));
  const T = today();
  morph($('#habits'), html`
<div class="hhead"><span></span><div class="hdays">${days.map(d => html`<span class="${iso(d) === T ? 'now' : ''}">${DAYS[d.getDay()][0]}</span>`)}</div><span></span></div>
${HABITS.map(h => {
    const set = new Set(S.priv.habits?.[h.id] || []);
    const runs = [];
    days.forEach((d, i) => { if (!set.has(iso(d))) return; const l = runs.at(-1); if (l && l.to === i - 1) l.to = i; else runs.push({ from: i, to: i }); });
    const on = set.has(T);
    return html`<div class="habit"><div class="hname">${icon(h.icon, 28)}<span><b>${h.name}</b><span>${streak(h, set)}</span></span></div>
<div class="hrow">${days.map((d, i) => html`<button style="grid-column:${i + 1}" data-act="habit" data-id="${h.id}" data-date="${iso(d)}" aria-label="${h.name} am ${shortDate(d)}" aria-pressed="${set.has(iso(d))}"></button>`)}${runs.map(r => html`<i class="run ${h.color}" data-key="${iso(days[r.from])}" style="left:${(r.from / SPAN * 100).toFixed(2)}%;width:${((r.to - r.from + 1) / SPAN * 100).toFixed(2)}%"></i>`)}</div>
<button class="tick ${h.color} ${on ? 'on' : ''}" data-act="habit" data-id="${h.id}" data-date="${T}" aria-pressed="${on}" aria-label="${h.name} heute">${icon('check', 30)}</button></div>`;
  })}`);
}

export function italian() {
  const it = S.priv.italian || {}, T = today(), min = it[T] || 0;
  const WEEKS = 24, start = addDays(monday(new Date()), -7 * (WEEKS - 1));
  const c = 13, g = 2.5, L = 0;
  let cells = '', names = '';
  for (let w = 0; w < WEEKS; w++) {
    const m = addDays(start, w * 7);
    if (m.getDate() <= 7) names += `<text x="${L + w * (c + g)}" y="10">${MONTHS[m.getMonth()]}</text>`;
    for (let d = 0; d < 7; d++) {
      const k = iso(addDays(m, d)); if (k > T) break;
      const v = it[k] || 0;
      const fill = !v ? '#EDEDF0' : v < 10 ? '#C2EFCD' : v < 20 ? '#7FDD95' : v < 40 ? '#34C759' : '#1B8A3A';
      cells += `<rect x="${L + w * (c + g)}" y="${16 + d * (c + g)}" width="${c}" height="${c}" rx="3.5" fill="${fill}"${k === T ? ' stroke="#1D1D1F" stroke-width="1.5"' : ''}/>`;
    }
  }
  const month = Object.entries(it).filter(([k]) => k.startsWith(T.slice(0, 7))).reduce((s, [, v]) => s + v, 0);
  morph($('#italian'), html`
<div class="bar"><h2>Italienisch</h2><p>${month} Min im ${MONTHS[new Date().getMonth()]}</p></div>
<div class="step"><button data-act="italian" data-n="-5" aria-label="5 Minuten weniger" ${min ? '' : 'disabled'}>${icon('minus', 26)}</button><p><b>${num(min)}</b> Min heute</p><button data-act="italian" data-n="5" aria-label="5 Minuten mehr">${icon('plus', 26)}</button><button class="wide" data-act="italian" data-n="15">+15</button></div>
<svg class="heat" viewBox="0 0 ${L + WEEKS * (c + g)} ${16 + 7 * (c + g)}" role="img" aria-label="Minuten Italienisch in den letzten ${WEEKS} Wochen">${raw(names)}${raw(cells)}</svg>`);
}

export function life() {
  const el = $('#life'), birth = S.priv.birth;
  if (!birth) {
    el.innerHTML = html`<div class="bar"><h2>Wochen meines Lebens</h2></div><form class="birth" data-form="birth"><label for="birth">Geburtsdatum</label><input id="birth" type="date" name="birth" required><button class="solid">Speichern</button></form>`;
    return;
  }
  const b = toDate(birth), lived = Math.floor(dayDiff(b, new Date()) / 7), YEARS = 85, total = YEARS * 52;
  let age = new Date().getFullYear() - b.getFullYear();
  const bday = new Date(new Date().getFullYear(), b.getMonth(), b.getDate());
  if (bday > new Date()) age--;
  const last = bday > new Date() ? new Date(bday.getFullYear() - 1, b.getMonth(), b.getDate()) : bday;
  const wk = Math.min(51, Math.floor(dayDiff(last, new Date()) / 7));
  el.innerHTML = html`<div class="bar"><h2>Wochen meines Lebens</h2><p><b>${lived.toLocaleString('de-DE')}</b> gelebt, ${Math.max(0, total - lived).toLocaleString('de-DE')} bis ${YEARS}</p></div><canvas role="img" aria-label="${lived} von ${total} Wochen gelebt"></canvas>`;
  const cv = el.querySelector('canvas'), W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1;
  if (!W || !H) return;
  cv.width = W * dpr; cv.height = H * dpr;
  const x = cv.getContext('2d'); x.scale(dpr, dpr);
  const cw = W / YEARS, ch = (H - 18) / 52;
  x.font = '500 12px -apple-system, system-ui, sans-serif';
  for (let y = 0; y < YEARS; y++) {
    if (y % 10 === 0) { x.fillStyle = '#6E6E73'; x.fillText(y ? String(y) : 'Geburt', y * cw, 11); }
    for (let w = 0; w < 52; w++) {
      const past = y < age || (y === age && w < wk);
      x.fillStyle = past ? (y < 6 ? '#64D2FF' : y < 19 ? '#0A84FF' : '#FF9500') : '#E8E8ED';
      x.beginPath(); x.roundRect(y * cw + 0.7, 18 + w * ch + 0.5, cw - 1.8, ch - 1.2, 1.6); x.fill();
    }
  }
  x.fillStyle = '#FF3B30'; x.beginPath(); x.arc(age * cw + cw / 2 - 0.5, 18 + wk * ch + ch / 2, 5, 0, 7); x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke();
}

// ── Monatskalender, auf der Seite und als Blatt ──────────────
const cal = { month: null, sel: null, dir: 'next' };
const first = (n = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + n, 1); };
const MIN = -2, MAX = 12;
export function calendarView() {
  cal.month ||= first(); cal.sel ||= today();
  const T = today(), y = cal.month.getFullYear(), m = cal.month.getMonth(), start = monday(cal.month);
  const rows = Math.ceil((dayDiff(start, new Date(y, m + 1, 1))) / 7), a = start, b = addDays(start, rows * 7);
  const busy = new Set();
  const list = agenda();
  for (const e of list) if (e.start < b && e.end > a) for (let d = new Date(Math.max(e.start, a)); d < e.end && d < b; d = addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), 1)) busy.add(iso(d));
  const s = toDate(cal.sel), e = addDays(s, 1);
  const hits = list.filter(x => x.start < e && (x.end > s || (+x.start === +x.end && x.start >= s))).sort((p, q) => q.allDay - p.allDay || p.start - q.start);
  const n = dayDiff(new Date(), s), name = n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `${DAYS_LONG[s.getDay()]}, ${s.getDate()}. ${MONTHS_LONG[s.getMonth()]}`;
  return html`<div class="bar"><h2>${MONTHS_LONG[m]} ${y}</h2>${iso(cal.month) !== iso(first()) || cal.sel !== T ? html`<button class="link" data-key="now" data-act="calnav" data-n="0">Heute</button>` : ''}<button class="round" data-key="prev" data-act="calnav" data-n="-1" aria-label="Voriger Monat" ${cal.month <= first(MIN) ? 'disabled' : ''}>${icon('back', 20)}</button><button class="round" data-key="next" data-act="calnav" data-n="1" aria-label="Nächster Monat" ${cal.month >= first(MAX) ? 'disabled' : ''}>${icon('next', 20)}</button></div>
<div class="wdays">${['M', 'D', 'M', 'D', 'F', 'S', 'S'].map(d => html`<span>${d}</span>`)}</div>
<div class="mgrid to-${cal.dir}" data-key="${y}-${m}">${Array.from({ length: rows * 7 }, (_, i) => { const d = addDays(start, i), k = iso(d); return html`<button data-act="calday" data-date="${k}" class="${d.getMonth() === m ? '' : 'out'} ${k === T ? 'now' : ''} ${k === cal.sel ? 'sel' : ''} ${busy.has(k) ? 'busy' : ''}" aria-label="${shortDate(d)}${busy.has(k) ? ', Termine' : ''}" aria-pressed="${k === cal.sel}"><span>${d.getDate()}</span></button>`; })}</div>
<div class="agenda" data-key="${cal.sel}"><h3>${name}</h3>${hits.length ? hits.map(x => html`<p><time>${x.allDay ? 'ganztags' : x.start < s ? 'bis ' + clockTime(x.end) : clockTime(x.start)}</time><span>${cleanTitle(x.title)}</span></p>`) : html`<p class="free">Keine Termine</p>`}${S.calendar?.linked ? '' : html`<button class="link" data-act="status">Google Kalender verbinden</button>`}</div>`;
}
const drawCal = () => { morph($('#week'), calendarView()); const s = $('#sheet .calsheet'); if (s) morph(s, calendarView()); };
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
