// Zustand, Server-Aufrufe, Warteschlange für Offline
import { today, iso, monday, addDays, toDate } from './util.js';

const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* Speicher voll: läuft ohne Cache weiter */ } };

export const S = Object.assign(
  { settings: null, deals: [], days: [], priv: { habits: {}, italian: {} }, finance: null, calendar: null, crm: null, todos: [], weather: null },
  read('cockpit.cache', {}),
);
export const status = { online: true, errors: {}, loaded: false };
// Noch nicht gespeicherte Zähler und Häkchen, überleben einen Neustart
const queue = Object.assign({ days: {}, priv: { habits: {}, italian: {} } }, read('cockpit.queue', {}));
const saveQueue = () => write('cockpit.queue', queue);
const cache = () => write('cockpit.cache', S);

let onChange = () => {}, onLogin = () => {};
export const listen = (change, login) => { onChange = change; onLogin = login; };
const changed = (...what) => { cache(); onChange(what); };

export async function api(path, method = 'GET', body) {
  let r;
  try {
    r = await fetch(`/api/${path}`, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body), signal: AbortSignal.timeout?.(28000) });
  } catch {
    throw Object.assign(new Error('Keine Verbindung'), { offline: true });
  }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== 'session') onLogin();
  if (!r.ok) throw Object.assign(new Error(d.error || `Fehler ${r.status}`), { status: r.status });
  return d;
}

// ── Laden ────────────────────────────────────────────────────
async function part(name, fn) {
  try { await fn(); delete status.errors[name]; status.online = true; }
  catch (e) { status.errors[name] = e.message; if (e.offline) status.online = false; }
}
export async function loadState() {
  await part('state', async () => {
    const d = await api('state');
    S.settings = d.settings; S.deals = d.deals; S.days = d.days; S.priv = { habits: {}, italian: {}, ...d.priv };
    overlay();
    status.loaded = true;
  });
  changed('state');
}
// Lokale, noch ungespeicherte Änderungen über den Serverstand legen
function overlay() {
  for (const [date, q] of Object.entries(queue.days)) { const d = dayRow(date); for (const k of ['dials', 'talks', 'qualis']) d[k] = Math.max(0, d[k] + (q.add[k] || 0) + (q.sending?.[k] || 0)); }
  applyPriv(queue.priv); applyPriv(privSending);
}
export async function loadExtras() {
  await Promise.all([
    part('finance', async () => { S.finance = await api('finance'); }),
    part('calendar', async () => { const c = await api('calendar'); S.calendar = c; if (c.error) throw new Error(c.error); }),
    part('crm', async () => { S.crm = await api('crm'); }),
    part('todos', async () => { S.todos = (await api('todos')).todos; }),
  ]);
  changed('extras');
}
export async function loadWeather() {
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=50.54&longitude=8.99&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,weather_code,sunset&timezone=Europe%2FBerlin&forecast_days=1');
    const d = await r.json();
    S.weather = { t: d.current.temperature_2m, code: d.current.weather_code, night: !d.current.is_day, hi: d.daily.temperature_2m_max[0], lo: d.daily.temperature_2m_min[0], dayCode: d.daily.weather_code[0], sunset: d.daily.sunset[0].slice(11, 16), at: Date.now() };
    changed('weather');
  } catch { /* alte Werte bleiben stehen */ }
}

// ── Calls zählen ─────────────────────────────────────────────
export function dayRow(date) {
  let d = S.days.find(x => x.date === date);
  if (!d) { d = { date, dials: 0, talks: 0, qualis: 0 }; S.days.push(d); S.days.sort((a, b) => a.date.localeCompare(b.date)); }
  return d;
}
export function count(kind, n = 1) {
  const date = today();
  const row = dayRow(date);
  if (row[kind] + n < 0) return false;
  row[kind] += n;
  const q = queue.days[date] ||= { add: {} };
  q.add[kind] = (q.add[kind] || 0) + n;
  saveQueue(); schedule(); changed('calls');
  return true;
}
export const weekSum = (start = monday(new Date())) => {
  const a = iso(start), b = iso(addDays(start, 6));
  return S.days.filter(d => d.date >= a && d.date <= b).reduce((s, d) => ({ dials: s.dials + d.dials, talks: s.talks + d.talks, qualis: s.qualis + d.qualis }), { dials: 0, talks: 0, qualis: 0 });
};
export function dialsSinceQuali() {
  let n = 0;
  for (let i = S.days.length - 1; i >= 0; i--) { if (S.days[i].qualis) return n; n += S.days[i].dials; }
  return n;
}

// ── Gewohnheiten und Italienisch ─────────────────────────────
let privSending = null;
function applyPriv(p) {
  if (!p) return;
  for (const [h, days] of Object.entries(p.habits)) {
    const set = new Set(S.priv.habits[h] || []);
    for (const [d, on] of Object.entries(days)) on ? set.add(d) : set.delete(d);
    S.priv.habits[h] = [...set].sort();
  }
  for (const [d, m] of Object.entries(p.italian)) { if (m) S.priv.italian[d] = m; else delete S.priv.italian[d]; }
}
export function setHabit(h, date, on) {
  (queue.priv.habits[h] ||= {})[date] = on;
  applyPriv(queue.priv); saveQueue(); schedule(); changed('priv');
}
export function setItalian(date, min) {
  queue.priv.italian[date] = Math.max(0, min);
  applyPriv(queue.priv); saveQueue(); schedule(); changed('priv');
}
export async function setBirth(birth) { const d = await api('state', 'POST', { priv: { birth } }); S.priv.birth = d.priv.birth; changed('priv'); }

let timer;
const schedule = (ms = 1200) => { clearTimeout(timer); timer = setTimeout(flush, ms); };
export const pending = () => Object.keys(queue.days).length + Object.keys(queue.priv.habits).length + Object.keys(queue.priv.italian).length > 0;
let flushing = false;
export async function flush() {
  if (flushing) return schedule();
  flushing = true;
  try {
    for (const [date, q] of Object.entries(queue.days)) {
      // Ein Paket behält seine Kennung, bis der Server es bestätigt hat
      if (!q.sending) { q.sending = q.add; q.add = {}; q.op = `${Date.now()}-${Math.random().toString(36).slice(2)}`; saveQueue(); }
      if (Object.values(q.sending).some(Boolean)) {
        const { day } = await api('state', 'POST', { day: { date, add: q.sending, op: q.op } });
        Object.assign(dayRow(date), day);
      }
      delete q.sending;
      for (const [k, n] of Object.entries(q.add)) dayRow(date)[k] = Math.max(0, dayRow(date)[k] + n);
      if (!Object.values(q.add).some(Boolean)) delete queue.days[date];
      saveQueue();
    }
    if (Object.keys(queue.priv.habits).length || Object.keys(queue.priv.italian).length) {
      privSending = queue.priv; queue.priv = { habits: {}, italian: {} };
      try { await api('state', 'POST', { priv: privSending }); }
      catch (e) {
        for (const [h, d] of Object.entries(privSending.habits)) queue.priv.habits[h] = { ...d, ...queue.priv.habits[h] };
        queue.priv.italian = { ...privSending.italian, ...queue.priv.italian };
        throw e;
      } finally { privSending = null; }
      saveQueue();
    }
    status.online = true; delete status.errors.save;
  } catch (e) {
    status.errors.save = e.message; if (e.offline) status.online = false;
    schedule(20000);
  } finally {
    flushing = false;
    if (pending() && !status.errors.save) schedule();
    changed('saved');
  }
}

// Alte Daten des iPads einmalig übernehmen. Die alten Einträge bleiben im Gerät liegen.
export async function migrate() {
  if (localStorage.getItem('cockpit.migrated')) return 0;
  const oldHabits = read('priv_habits', null), italian = read('priv_ita_min', null);
  let birth = localStorage.getItem('priv_birthdate');
  if (birth?.startsWith('"')) birth = read('priv_birthdate', null);
  if (!oldHabits && !italian && !birth) return 0;
  const habits = Object.fromEntries(Object.entries(oldHabits || {}).filter(([h]) => /^[a-z]{2,20}$/.test(h)));
  const { priv } = await api('state', 'POST', { priv: { habits, italian: italian || {}, birth, onlyMissing: true } });
  S.priv = { habits: {}, italian: {}, ...priv }; overlay();
  localStorage.setItem('cockpit.migrated', new Date().toISOString());
  changed('priv');
  return Object.values(habits).reduce((n, d) => n + Object.keys(d).length, 0) + Object.keys(italian || {}).length;
}

// ── Ziele und Kalender-Link ──────────────────────────────────
export async function saveSettings(patch) { S.settings = (await api('state', 'POST', { settings: patch })).settings; changed('settings'); }

// ── Deals ────────────────────────────────────────────────────
export async function saveDeal(id, patch) {
  const { deal } = await api('deals', id ? 'PATCH' : 'POST', id ? { id, ...patch } : patch);
  const i = S.deals.findIndex(d => d.id === deal.id);
  if (i >= 0) S.deals[i] = deal; else S.deals.push(deal);
  changed('deals');
  return deal;
}
export async function removeDeal(id) { await api('deals', 'DELETE', { id }); S.deals = S.deals.filter(d => d.id !== id); changed('deals'); }
export const won = () => S.deals.filter(d => d.phase === 'Gewonnen');
export const openDeals = () => S.deals.filter(d => d.phase !== 'Gewonnen' && d.phase !== 'Verloren').sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
export const monthKey = (y, m) => { const d = new Date(y, m, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
// Verteilt einen Deal auf Monate: Projekt im Startmonat, Retainer jeden Monat seiner Laufzeit
export function dealMonths(d, lastYear) {
  const from = d.start || d.closedAt;
  if (!from || !d.amount) return {};
  const s = toDate(from.slice(0, 10));
  if (d.kind === 'Projekt') return { [monthKey(s.getFullYear(), s.getMonth())]: d.amount };
  const out = {};
  const n = d.months || (lastYear - s.getFullYear()) * 12 + 12 - s.getMonth();
  for (let i = 0; i < n; i++) { const k = monthKey(s.getFullYear(), s.getMonth() + i); if (Number(k.slice(0, 4)) > lastYear) break; out[k] = d.amount; }
  return out;
}
// Abschlussvolumen: Projektpreis, bei Retainern die ganze Laufzeit
export const volume = d => (d.amount || 0) * (d.kind === 'Retainer' ? d.months || 12 : 1);
export const closedInMonth = key => won().filter(d => d.closedAt?.startsWith(key)).reduce((s, d) => s + volume(d), 0);
export const signedIn = year => won().reduce((sum, d) => sum + Object.entries(dealMonths(d, year)).filter(([k]) => k.startsWith(`${year}-`)).reduce((s, [, v]) => s + v, 0), 0);
export const cashIn = year => Object.entries(S.finance?.cash || {}).filter(([k]) => k.startsWith(`${year}-`)).reduce((s, [, v]) => s + v, 0);
// Sollstand heute, linear zwischen den Quartalszielen
export function planToday() {
  const { year, marks } = S.settings; const n = new Date();
  if (n.getFullYear() < year) return 0;
  if (n.getFullYear() > year) return marks[3];
  const q = Math.floor(n.getMonth() / 3), a = new Date(year, q * 3, 1), b = new Date(year, q * 3 + 3, 1);
  const from = q ? marks[q - 1] : 0;
  return from + (marks[q] - from) * ((n - a) / (b - a));
}

// ── Aufgaben ─────────────────────────────────────────────────
export async function addTodo(task) { const { todo } = await api('todos', 'POST', { task }); S.todos.push(todo); changed('todos'); }
export async function toggleTodo(id) {
  const t = S.todos.find(x => x.id === id); if (!t) return;
  const before = t.status;
  t.status = before === 'erledigt' ? 'offen' : 'erledigt'; changed('todos');
  try { await api('todos', 'PATCH', { id, status: t.status }); } catch (e) { t.status = before; changed('todos'); throw e; }
}

// ── Termine: Kalender, sonst die Termine aus den Deals ───────
const memo = { from: null, list: [] };
export function agenda() {
  if (S.calendar?.linked) {
    if (memo.from !== S.calendar) { memo.from = S.calendar; memo.list = S.calendar.events.map(e => ({ title: e.title, start: toDate(e.start), end: toDate(e.end), allDay: e.allDay })); }
    return memo.list;
  }
  return S.deals.filter(d => d.due && d.phase !== 'Verloren').map(d => { const start = toDate(d.due); return { title: `${d.name}: ${d.next || 'Termin'}`, start, end: d.due.length === 10 ? addDays(start, 1) : new Date(+start + 3600000), allDay: d.due.length === 10, dealId: d.id }; }).sort((a, b) => a.start - b.start);
}
