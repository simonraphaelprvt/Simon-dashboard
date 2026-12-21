import { $, html, today, clockTime, DAYS_LONG, MONTHS_LONG, weekNumber, relDay, dayDiff, euro } from './util.js';
import { icon, sky, eventIcon, cleanTitle } from './draw.js';
import * as D from './data.js';
import * as B from './business.js';
import * as P from './privat.js';
import * as Sh from './sheets.js';
import * as Br from './briefing.js';

const { S, status } = D;
let screen = 'business', lastTouch = Date.now(), switchedAt = Date.now(), dateShown = today();

// ── Kopfzeile ────────────────────────────────────────────────
function clock() {
  const n = new Date();
  $('#clock').innerHTML = html`<b>${clockTime(n)}</b><span>${DAYS_LONG[n.getDay()]}, ${n.getDate()}. ${MONTHS_LONG[n.getMonth()]} <i>KW ${weekNumber(n)}</i></span>`;
  document.body.classList.toggle('dark', (n.getHours() >= 23 || n.getHours() < 6) && Date.now() - lastTouch > 60000);
}
function next() {
  const n = new Date(), ev = D.agenda().filter(e => !e.allDay || !S.calendar?.linked);
  const live = ev.find(e => e.start <= n && e.end > n && !e.allDay), e = live || ev.find(x => x.start > n || (x.allDay && dayDiff(n, x.start) === 0));
  const mins = e ? Math.round(((live ? e.end : e.start) - n) / 60000) : 0;
  const when = !e ? '' : e.allDay ? relDay(e.start) : live ? `läuft noch ${mins} Min` : mins < 60 ? `in ${Math.max(1, mins)} Min` : dayDiff(n, e.start) === 0 ? `in ${Math.floor(mins / 60)} Std ${mins % 60} Min` : `${relDay(e.start)} ${clockTime(e.start)}`;
  const bad = Object.keys(status.errors).length;
  $('#next').innerHTML = html`<div class="ev">${e ? html`${icon(eventIcon(e.title), 30)}<div><b>${when}</b><span>${cleanTitle(e.title)}</span></div>` : html`${icon('calendar', 30)}<div><b>Nichts geplant</b><span>Der Rest des Tages gehört dir</span></div>`}</div>
<div class="tools"><button class="pill" data-act="briefing">${icon('play', 18)}Briefing</button><button class="pill ${bad ? 'warn' : ''}" data-act="status">${icon(!status.online ? 'cloudOff' : bad ? 'link' : 'check', 18)}${!status.online ? 'Offline' : status.errors.state || status.errors.save ? 'Speichern hakt' : D.pending() ? 'Speichert' : 'Verbunden'}</button></div>`;
}
function weather() {
  const w = S.weather;
  $('#weather').innerHTML = w ? html`${sky(w.code, w.night, 62)}<div><b>${Math.round(w.t)}°</b><span>${Math.round(w.lo)}° bis ${Math.round(w.hi)}°</span></div>` : html`${sky(2, false, 62)}<div><b>–</b><span>Laubach</span></div>`;
}
$('#kelvin').innerHTML = html`<i class="thumb"></i><span>${icon('briefcase', 28)}Business</span><span>${icon('house', 28)}Privat</span>`;

function show(name) {
  screen = name; switchedAt = Date.now();
  document.body.dataset.screen = name;
  $('#kelvin').setAttribute('aria-checked', String(name === 'privat'));
  document.querySelector('meta[name=theme-color]').content = name === 'privat' ? '#FBF1E4' : '#E9F1FA';
  draw();
}
function draw() { next(); if (screen === 'business') B.businessAll(); else P.privatAll(); }

// ── Änderungen gezielt neu zeichnen ──────────────────────────
D.listen(what => {
  const w = what[0];
  if (w === 'weather') return weather();
  next();
  if (screen === 'privat') { if (w === 'priv') { P.habits(); P.italian(); if (!$('#life canvas')) P.life(); } else if (w !== 'saved') P.privatAll(); return; }
  if (w === 'calls') { B.calls(); B.year(); } else if (w === 'todos') B.day(); else if (w === 'deals') { B.year(); B.ruler(); B.deals(); B.day(); } else if (w === 'saved') B.calls(); else if (w !== 'priv') B.businessAll();
}, login);

let toastTimer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200); }
Sh.setToast(toast);
addEventListener('abschluss', e => { const d = e.detail; show('business'); toast(`${d.name} ist eingetragen. Abschlussvolumen im ${MONTHS_LONG[new Date().getMonth()]}: ${euro(D.closedInMonth(today().slice(0, 7)))}.`); });

// ── Bedienung ────────────────────────────────────────────────
const undo = [];
const acts = {
  toggle: () => show(screen === 'business' ? 'privat' : 'business'),
  goals: Sh.openGoals, close: d => Sh.openClose(d), deal: d => Sh.openDeal(d.id), finance: Sh.openFinance, status: Sh.openStatus, dismiss: Sh.closeSheet,
  drop: (d, el) => Sh.dropDeal(el),
  count: (d, el) => {
    const { left, top, width } = el.getBoundingClientRect();
    D.count(d.kind); undo.push([today(), d.kind]);
    if (Number(d.worth) > 0) {
      const f = document.createElement('span'); f.className = 'fly'; f.textContent = `+${d.worth} €`;
      f.style.left = `${left + width / 2}px`; f.style.top = `${top - 8}px`; document.body.append(f); f.onanimationend = () => f.remove(); setTimeout(() => f.remove(), 1200);
    }
    if (d.kind === 'qualis') toast('Quali-Call notiert. Stark!');
  },
  undo: () => { let l = undo.pop(); if (!l || l[0] !== today()) { const r = D.dayRow(today()); l = [today(), r.dials ? 'dials' : r.talks ? 'talks' : 'qualis']; } D.count(l[1], -1); },
  todo: d => D.toggleTodo(d.id).catch(e => toast(`Nicht gespeichert: ${e.message}`)),
  habit: d => D.setHabit(d.id, d.date, !(S.priv.habits?.[d.id] || []).includes(d.date)),
  italian: d => { const T = today(), m = Math.max(0, (S.priv.italian?.[T] || 0) + Number(d.n)); D.setItalian(T, m); if (m && !(S.priv.habits?.ita || []).includes(T)) D.setHabit('ita', T, true); },
  briefing: Br.startBriefing, bstop: Br.stopBriefing, bnav: d => Br.briefingAct(d.v),
  pin: d => pinKey(d.v),
};
for (const n of Object.keys(Sh.closeActions)) acts[n] = d => Sh.closeAct(n, d);
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled) acts[el.dataset.act]?.({ ...el.dataset }, el);
});
document.addEventListener('submit', async e => {
  const f = e.target; e.preventDefault();
  if (f.dataset.form === 'close') Sh.submitClose(f);
  if (f.dataset.form === 'deal') Sh.submitDeal(f);
  if (f.dataset.form === 'goals') Sh.submitGoals(f);
  if (f.dataset.form === 'calendar') Sh.submitCalendar(f, load);
  if (f.dataset.form === 'birth') D.setBirth(f.birth.value).then(P.life).catch(x => toast(x.message));
  if (f.dataset.form === 'todo') {
    const task = f.task.value.trim(); if (!task) return;
    f.task.value = '';
    try { await D.addTodo(task); } catch (x) { const i = $('#day input'); if (i && !i.value) i.value = task; toast(`Nicht gespeichert: ${x.message}`); }
  }
});
addEventListener('pointerdown', () => { lastTouch = Date.now(); document.body.classList.remove('dark'); });

// ── Anmeldung ────────────────────────────────────────────────
let pin = '', pinMsg = '', pinBusy = false;
function login() { if ($('#login').hidden) { pin = ''; pinMsg = ''; $('#login').hidden = false; drawPin(); } }
function drawPin() {
  $('#login').innerHTML = html`<div class="lock"><h1>PIN eingeben</h1><p>Sie steht in Notion im Workspace „Notion von Simon Raphael“, auf der Pipeline-Seite in „Cockpit Einstellungen“. Dieses Gerät bleibt danach angemeldet.</p>
<div class="dots" role="img" aria-label="${pin.length} von 8 Ziffern">${Array.from({ length: 8 }, (_, i) => html`<i class="${i < pin.length ? 'on' : ''}"></i>`)}</div><p class="err" role="alert">${pinMsg}</p>
<div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].map(k => k ? html`<button data-act="pin" data-v="${k}" ${pinBusy ? 'disabled' : ''} aria-label="${k === 'x' ? 'Ziffer löschen' : k}">${k === 'x' ? icon('back', 26) : k}</button>` : html`<span></span>`)}</div></div>`;
}
async function pinKey(k) {
  if (pinBusy) return;
  pin = k === 'x' ? pin.slice(0, -1) : (pin + k).slice(0, 8); pinMsg = '';
  if (pin.length < 8) return drawPin();
  pinBusy = true; drawPin();
  try { await D.api('session', 'POST', { pin }); $('#login').hidden = true; await load(); } catch (e) { pin = ''; pinMsg = e.message; }
  pinBusy = false; if (!$('#login').hidden) drawPin();
}
addEventListener('keydown', e => {
  if (!$('#login').hidden && (/^\d$/.test(e.key) || e.key === 'Backspace')) pinKey(e.key === 'Backspace' ? 'x' : e.key);
  else if (Br.briefingOpen() && e.key === 'Escape') Br.stopBriefing();
});

// ── Laufender Betrieb ────────────────────────────────────────
async function load() {
  await D.loadState();
  if (status.errors.state) return;
  try { const n = await D.migrate(); if (n) toast(`${n} Einträge von diesem Gerät übernommen`); } catch { /* nächster Start versucht es wieder */ }
  if (D.pending()) D.flush();
  await D.loadExtras();
}
const idle = ms => Date.now() - lastTouch > ms && !Sh.sheetOpen() && !Br.briefingOpen() && $('#login').hidden && document.activeElement?.tagName !== 'INPUT';
let version = null;
async function checkVersion() {
  try {
    const tags = await Promise.all(['main', 'business', 'privat', 'sheets', 'data', 'draw'].map(f => fetch(`/app/${f}.js`, { method: 'HEAD', cache: 'no-store' })).concat(fetch('/app/style.css', { method: 'HEAD', cache: 'no-store' })));
    if (tags.some(r => !r.ok)) return;
    const v = tags.map(r => r.headers.get('etag') || '').join();
    if (version && v !== version && idle(60000) && !D.pending()) location.reload();
    else if (!version) version = v;
  } catch { /* offline */ }
}
function tick() {
  clock(); next();
  if (dateShown !== today()) { dateShown = today(); draw(); load(); }
  // 20 Minuten Business, 5 Minuten Privat, nie während der Bedienung
  if (idle(120000) && Date.now() - switchedAt > (screen === 'business' ? 20 : 5) * 60000) acts.toggle();
}
let lock = null;
async function awake() { try { if (!lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { /* nicht erlaubt */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { awake(); clock(); load(); D.loadWeather(); } });
document.addEventListener('pointerdown', awake);
addEventListener('online', () => { D.flush(); load(); });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (document.activeElement?.tagName !== 'INPUT') draw(); }, 150); });

clock(); weather(); B.closeButton(); show('business'); awake();
load(); D.loadWeather(); checkVersion();
setInterval(tick, 5000);
setInterval(() => { if (idle(15000) && $('#login').hidden) load(); }, 5 * 60000);
setInterval(D.loadWeather, 20 * 60000);
setInterval(checkVersion, 10 * 60000);
