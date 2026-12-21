import { $, html, raw, iso, today, toDate, addDays, monday, dayDiff, DAYS, DAYS_LONG, MONTHS, clockTime, shortDate } from './util.js';
import { icon, eventIcon, cleanTitle } from './draw.js';
import { S, agenda } from './data.js';

const HABITS = [
  { id: 'gym', name: 'Gym', goal: '2 Mal pro Woche', icon: 'dumbbell', color: 'pink', perWeek: 2 },
  { id: 'ita', name: 'Italienisch', goal: 'täglich', icon: 'bubble', color: 'green' },
  { id: 'nodoom', name: 'Kein Doomscrolling', goal: 'vor dem Aufstehen', icon: 'phoneOff', color: 'blue' },
  { id: 'kreatin', name: 'Kreatin', goal: 'täglich', icon: 'shaker', color: 'orange' },
];
export const habitList = HABITS;
const SPAN = 21;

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
  $('#habits').innerHTML = html`
<div class="hhead"><span></span><div class="hdays">${days.map(d => html`<span class="${iso(d) === T ? 'now' : ''} ${d.getDay() === 1 ? 'mon' : ''}">${DAYS[d.getDay()]}<b>${d.getDate()}</b></span>`)}</div><span>Heute</span></div>
${HABITS.map(h => {
    const set = new Set(S.priv.habits?.[h.id] || []);
    const runs = [];
    days.forEach((d, i) => { if (!set.has(iso(d))) return; const l = runs.at(-1); if (l && l.to === i - 1) l.to = i; else runs.push({ from: i, to: i }); });
    const on = set.has(T);
    return html`<div class="habit"><div class="hname">${icon(h.icon, 28)}<span><b>${h.name}</b><span>${streak(h, set)}</span></span></div>
<div class="hrow">${days.map((d, i) => html`<button style="grid-column:${i + 1}" data-act="habit" data-id="${h.id}" data-date="${iso(d)}" aria-label="${h.name} am ${shortDate(d)}" aria-pressed="${set.has(iso(d))}"></button>`)}${runs.map(r => html`<i class="run ${h.color}" style="grid-column:${r.from + 1}/${r.to + 2}"></i>`)}</div>
<button class="tick ${h.color} ${on ? 'on' : ''}" data-act="habit" data-id="${h.id}" data-date="${T}" aria-pressed="${on}" aria-label="${h.name} heute">${icon('check', 30)}</button></div>`;
  })}`;
}

export function italian() {
  const it = S.priv.italian || {}, T = today(), min = it[T] || 0;
  const WEEKS = 26, start = addDays(monday(new Date()), -7 * (WEEKS - 1));
  const c = 13, g = 2.5, L = 22;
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
  $('#italian').innerHTML = html`
<div class="bar"><h2>Italienisch</h2><p>${month} Min im ${MONTHS[new Date().getMonth()]}</p></div>
<div class="step"><button data-act="italian" data-n="-5" aria-label="5 Minuten weniger" ${min ? '' : 'disabled'}>${icon('minus', 26)}</button><p><b>${min}</b> Min heute</p><button data-act="italian" data-n="5" aria-label="5 Minuten mehr">${icon('plus', 26)}</button><button class="wide" data-act="italian" data-n="15">+15</button></div>
<svg class="heat" viewBox="0 0 ${L + WEEKS * (c + g)} ${16 + 7 * (c + g)}" role="img" aria-label="Minuten Italienisch in den letzten 26 Wochen">${raw(names)}${['Mo', 'Mi', 'Fr'].map((d, i) => raw(`<text x="0" y="${27 + i * 2 * (c + g)}">${d}</text>`))}${raw(cells)}</svg>`;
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

export function week() {
  const now = new Date(), ev = agenda();
  const rows = [];
  for (let i = 0; i < 14 && rows.length < 7; i++) {
    const d = addDays(new Date(now.getFullYear(), now.getMonth(), now.getDate()), i), e = addDays(d, 1);
    const hits = ev.filter(x => x.start < e && x.end > (i ? d : now)).sort((a, b) => b.allDay - a.allDay || a.start - b.start);
    if (hits.length || i < 2) rows.push({ d, hits, i });
  }
  $('#week').innerHTML = html`<div class="bar"><h2>Kalender</h2>${S.calendar?.linked ? '' : html`<button class="link" data-act="status">Kalender verbinden</button>`}</div>
<div class="agenda">${rows.map(r => html`<div class="aday ${r.i ? '' : 'now'}"><div class="date"><b>${r.d.getDate()}</b>${r.i === 0 ? 'heute' : DAYS_LONG[r.d.getDay()].slice(0, 2) + ' ' + MONTHS[r.d.getMonth()]}</div><div>${r.hits.length ? r.hits.slice(0, 9).map(e => html`<p class="${e.allDay ? 'all' : ''}">${icon(eventIcon(e.title), 17)}<span>${cleanTitle(e.title)}</span>${e.allDay ? '' : html`<time>${clockTime(e.start)}</time>`}</p>`) : html`<p class="free">frei</p>`}</div></div>`)}</div>`;
}
export const privatAll = () => { habits(); italian(); life(); week(); };
