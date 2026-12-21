import { $, html, today, clockTime, DAYS_LONG, MONTHS_LONG, euro } from './util.js';
import { icon, sky } from './draw.js';
import { morph, num } from './motion.js';
import * as D from './data.js';
import * as B from './business.js';
import * as P from './privat.js';
import * as Sh from './sheets.js';
import * as Br from './briefing.js';

const { S, status } = D;
let screen = 'business', lastTouch = Date.now(), switchedAt = Date.now(), dateShown = today(), minShown = '';

// ── Kopfzeile ────────────────────────────────────────────────
function clock() {
  const n = new Date();
  morph($('#clock'), html`<b>${num(clockTime(n))}</b><span>${DAYS_LONG[n.getDay()]}, ${n.getDate()}. ${MONTHS_LONG[n.getMonth()]}</span>`);
  document.body.classList.toggle('dark', (n.getHours() >= 23 || n.getHours() < 6) && Date.now() - lastTouch > 60000);
}
// Nur sichtbar, wenn etwas nicht stimmt
function next() {
  const E = status.errors, text = !status.online ? 'Offline' : E.state || E.save ? 'Speichern hakt' : Object.keys(E).length ? 'Verbindung prüfen' : '';
  morph($('#next'), text ? html`<button class="pill" data-act="status">${icon(status.online ? 'link' : 'cloudOff', 18)}${text}</button>` : '');
}
function weather() {
  const w = S.weather;
  $('#weather').innerHTML = w ? html`${sky(w.code, w.night, 62)}<div><b>${Math.round(w.t)}°</b><span>${Math.round(w.lo)}° bis ${Math.round(w.hi)}°</span></div>` : html`${sky(2, false, 62)}<div><b>–</b><span>Laubach</span></div>`;
}
$('#kelvin').innerHTML = html`<i class="thumb"></i><span>${icon('briefcase', 28)}Business</span><span>${icon('house', 28)}Privat</span>`;

function show(name) {
  screen = name; switchedAt = Date.now();
  if (document.body.dataset.screen !== name) $('.thumb').animate({ scale: ['1 1', '1.22 .95', '1 1'] }, { duration: 380, easing: 'ease-in-out' });
  document.body.dataset.screen = name;
  $('#kelvin').setAttribute('aria-checked', String(name === 'privat'));
  document.querySelector('meta[name=theme-color]').content = name === 'privat' ? '#EADFCB' : '#050506';
  draw();
}
function draw() { next(); if (screen === 'business') B.businessAll(); else P.privatAll(); }

// ── Änderungen gezielt neu zeichnen ──────────────────────────
D.listen(what => {
  const w = what[0];
  if (w === 'weather') return weather();
  next();
  if (screen === 'privat') { if (w === 'priv') { P.habits(); P.italian(); if (!$('#life canvas')) P.life(); } else if (w !== 'saved') P.privatAll(); return; }
  if (w === 'calls') B.calls(); else if (w === 'todos') B.day(); else if (w === 'saved') B.calls(); else if (w !== 'priv') B.businessAll();
}, login);

let toastTimer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200); }
Sh.setToast(toast);
addEventListener('abschluss', e => { const d = e.detail; show('business'); B.celebrate(d.id); toast(`${d.name} ist eingetragen. Abschlussvolumen im ${MONTHS_LONG[new Date().getMonth()]}: ${euro(D.closedInMonth(today().slice(0, 7)))}.`); });

// ── Bedienung ────────────────────────────────────────────────
const undo = [];
let swiped = 0;
const acts = {
  toggle: () => show(screen === 'business' ? 'privat' : 'business'),
  goals: Sh.openGoals, close: d => Sh.openClose(d), deal: d => Sh.openDeal(d.id), finance: Sh.openFinance, status: Sh.openStatus, dismiss: Sh.closeSheet,
  drop: (d, el) => Sh.dropDeal(el),
  count: d => { D.count(d.kind); undo.push([today(), d.kind]); },
  tab: d => B.setTab(d.v), cal: Sh.openCalendar, calnav: d => P.calNav(Number(d.n)), calday: d => P.calDay(d.date),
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
  if ((el?.dataset.act === 'calday' || el?.dataset.act === 'cal' && el.dataset.date) && Date.now() - swiped < 300) return;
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
    try { await D.addTodo(task); } catch (x) { if (!f.task.value) f.task.value = task; toast(`Nicht gespeichert: ${x.message}`); }
  }
});
// Wischen im Kalender blättert den Monat
let swipe = null;
addEventListener('pointerdown', e => { swipe = e.target.closest('.mgrid') ? [e.clientX, e.clientY] : null; });
addEventListener('pointerup', e => { if (!swipe) return; const dx = e.clientX - swipe[0], dy = e.clientY - swipe[1]; swipe = null; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = Date.now(); P.calNav(dx < 0 ? 1 : -1); } });
// Finger auf der Umsatzkurve bewegt den Marker
let scrubbing = false;
addEventListener('pointerdown', e => { scrubbing = Boolean(e.target.closest('#chart')); if (scrubbing) B.scrub(e); });
addEventListener('pointermove', e => { if (scrubbing) B.scrub(e); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { scrubbing = false; });
P.onCalendar(() => B.month());
addEventListener('touchstart', () => {}, { passive: true }); // schaltet :active auf dem iPad frei
addEventListener('pointerdown', () => { lastTouch = Date.now(); document.body.classList.remove('dark'); });

// ── Anmeldung ────────────────────────────────────────────────
let pin = '', pinMsg = '', pinBusy = false;
function login() { if ($('#login').hidden) { pin = ''; pinMsg = ''; $('#login').hidden = false; drawPin(); } }
function drawPin() {
  morph($('#login'), html`<div class="lock"><h1>PIN eingeben</h1><p>Sie steht in Notion im Workspace „Notion von Simon Raphael“, auf der Pipeline-Seite in „Cockpit Einstellungen“. Dieses Gerät bleibt danach angemeldet.</p>
<div class="dots" role="img" aria-label="${pin.length} von 8 Ziffern">${Array.from({ length: 8 }, (_, i) => html`<i class="${i < pin.length ? 'on' : ''}"></i>`)}</div><p class="err" role="alert">${pinMsg}</p>
<div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].map(k => k ? html`<button data-act="pin" data-v="${k}" ${pinBusy ? 'disabled' : ''} aria-label="${k === 'x' ? 'Ziffer löschen' : k}">${k === 'x' ? icon('back', 26) : k}</button>` : html`<span></span>`)}</div></div>`);
}
async function pinKey(k) {
  if (pinBusy) return;
  pin = k === 'x' ? pin.slice(0, -1) : (pin + k).slice(0, 8); pinMsg = '';
  if (pin.length < 8) return drawPin();
  pinBusy = true; drawPin();
  try { await D.api('session', 'POST', { pin }); await $('#login').animate({ opacity: [1, 0], scale: [1, 1.04] }, { duration: 260, easing: 'ease-out' }).finished; $('#login').hidden = true; await load(); } catch (e) { pin = ''; pinMsg = e.message; $('.dots').animate({ translate: ['0', '-14px', '12px', '-8px', '5px', '0'] }, { duration: 420, easing: 'ease-out' }); }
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
    const tags = await Promise.all(['business', 'privat', 'sheets', 'data', 'draw', 'motion', 'briefing', 'main'].map(f => fetch(`/app/${f}.js`, { method: 'HEAD', cache: 'no-store' })).concat(fetch('/app/style.css', { method: 'HEAD', cache: 'no-store' })));
    if (tags.some(r => !r.ok)) return;
    const v = tags.map(r => r.headers.get('etag') || '').join();
    if (version && v !== version && idle(60000) && !D.pending()) location.reload();
    else if (!version) version = v;
  } catch { /* offline */ }
}
function tick() {
  clock(); next();
  const min = clockTime(new Date()); if (min !== minShown) { minShown = min; if (screen === 'business') B.day(); }
  if (dateShown !== today()) { dateShown = today(); draw(); load(); }
  // 20 Minuten Business, 5 Minuten Privat, nie während der Bedienung
  if (idle(120000) && Date.now() - switchedAt > (screen === 'business' ? 20 : 5) * 60000) acts.toggle();
}
let lock = null;
async function awake() { try { if (!lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { /* nicht erlaubt */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { awake(); clock(); load(); D.loadWeather(); } });
document.addEventListener('pointerdown', awake);
addEventListener('online', () => { D.flush(); load(); });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { draw(); }, 150); });

clock(); weather(); B.headerButtons(); show('business'); awake();
load(); D.loadWeather(); checkVersion();
setInterval(tick, 5000);
setInterval(() => { if (idle(15000) && $('#login').hidden) load(); }, 5 * 60000);
setInterval(D.loadWeather, 20 * 60000);
setInterval(checkVersion, 10 * 60000);
