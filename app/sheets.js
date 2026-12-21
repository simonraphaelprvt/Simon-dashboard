// Eingabeblätter: Abschluss, Deal, Finanzen, Verbindungen
import { $, html, raw, today, toDate, MONTHS, MONTHS_LONG, euro, kilo, iso } from './util.js';
import { icon } from './draw.js';
import { S, status, openDeals, saveDeal, removeDeal, saveSettings, dealMonths, monthKey, cashIn, signedIn, won, volume } from './data.js';
import { morph, num } from './motion.js';
import { calendarView, calReset, calDay } from './privat.js';

const dlg = $('#sheet');
export const sheetOpen = () => dlg.open;
let toast = () => {}; export const setToast = f => { toast = f; };
// Das Blatt wächst aus der Stelle heraus, die man angetippt hat, und geht dorthin zurück
let tap = null, closing = 0;
addEventListener('pointerdown', e => { if (!dlg.open) tap = [e.clientX, e.clientY]; }, true);
dlg.tabIndex = -1; dlg.setAttribute('autofocus', '');
function open(cls, content) {
  clearTimeout(closing); closing = 0;
  dlg.className = dlg.open ? `${cls} in` : cls; dlg.innerHTML = content;
  if (!dlg.open) dlg.showModal();
  dlg.style.transformOrigin = tap ? `${tap[0] - dlg.offsetLeft}px ${tap[1] - dlg.offsetTop}px` : '';
  void dlg.offsetWidth; dlg.classList.add('in');
}
export function closeSheet() {
  if (!dlg.open || closing) return;
  dlg.classList.remove('in');
  closing = setTimeout(() => { closing = 0; dlg.close(); dlg.innerHTML = ''; }, 280);
}
dlg.addEventListener('click', e => { if (e.target === dlg) closeSheet(); });
dlg.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });

export function openCalendar({ date } = {}) { if (date) calDay(date); else calReset(); open('month', html`<button type="button" class="round x" data-act="dismiss" aria-label="Schließen">${icon('close')}</button><div class="calsheet">${calendarView()}</div>`); }

// ── Abschluss eintragen ──────────────────────────────────────
let C = null;
export function openClose({ id, kind, start } = {}) {
  const d = S.deals.find(x => x.id === id);
  const now = new Date();
  C = {
    id: d?.id || null, name: d?.name || '', kind: kind || d?.kind || 'Projekt', digits: d?.amount ? String(Math.round(d.amount)) : '',
    start: start || (d?.start && d.start.slice(0, 7) >= today().slice(0, 7) ? d.start.slice(0, 7) : (S.settings?.year > now.getFullYear() ? `${S.settings.year}-01` : monthKey(now.getFullYear(), now.getMonth()))),
    months: d?.months || 12, saving: false, error: '',
  };
  drawClose();
}
function monthsAhead() {
  const now = new Date(), y = S.settings?.year || now.getFullYear();
  const n = Math.max(12, (y - now.getFullYear()) * 12 + 12 - now.getMonth());
  return Array.from({ length: Math.min(24, n) }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
}
function drawClose() {
  const y = S.settings?.year || new Date().getFullYear(), amount = Number(C.digits) || 0, ret = C.kind === 'Retainer';
  const counts = Object.entries(dealMonths({ kind: C.kind, amount, start: `${C.start}-01`, months: C.months }, y)).filter(([k]) => k.startsWith(`${y}-`)).reduce((s, [, v]) => s + v, 0);
  const goal = S.settings?.goal || 0, before = signedIn(y);
  const picks = openDeals();
  const chips = ret ? [1500, 2000, 2500, 3000] : [1800, 2400, 3000, 4000];
  const view = html`<form class="cl" data-form="close" autocomplete="off">
<h2>Neuer Abschluss</h2>
<div class="amount ${ret ? 'blue' : 'orange'}"><p class="${amount ? '' : 'zero'}"><b>${num(amount ? amount.toLocaleString('de-DE') : '0')}</b> €${ret ? html`<span>pro Monat</span>` : ''}</p></div>
<button type="button" class="round x" data-act="dismiss" aria-label="Schließen">${icon('close')}</button>
<div class="left">
<label for="firm">Firma</label>
<input id="firm" name="firm" value="${C.name}" placeholder="Name der Firma" maxlength="120">
${picks.length ? html`<div class="chips">${picks.map(d => html`<button type="button" data-act="pick" data-id="${d.id}" aria-pressed="${C.id === d.id}">${d.name}</button>`)}</div>` : ''}
<div class="seg"><button type="button" data-act="kind" data-v="Projekt" aria-pressed="${!ret}">Projekt</button><button type="button" data-act="kind" data-v="Retainer" aria-pressed="${ret}">Retainer</button></div>
<span class="lab">${ret ? 'Läuft ab' : 'Umsetzung im'}</span>
<div class="chips months">${monthsAhead().map(m => { const k = monthKey(m.getFullYear(), m.getMonth()); return html`<button type="button" data-act="start" data-v="${k}" aria-pressed="${C.start === k}">${MONTHS[m.getMonth()]}${m.getMonth() === 0 ? ` ${m.getFullYear()}` : ''}</button>`; })}</div>
${ret ? html`<span class="lab">Laufzeit</span><div class="chips">${[3, 6, 9, 12].map(n => html`<button type="button" data-act="months" data-v="${n}" aria-pressed="${C.months === n}">${n} Monate</button>`)}</div>` : ''}
</div>
<div class="right">
<div class="chips quick">${chips.map(c => html`<button type="button" data-act="amount" data-v="${c}" aria-pressed="${amount === c}">${c.toLocaleString('de-DE')}</button>`)}</div>
<div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'x'].map(k => html`<button type="button" data-act="key" data-v="${k}" ${k === 'x' ? raw('aria-label="Ziffer löschen"') : ''}>${k === 'x' ? icon('back', 24) : k}</button>`)}</div>
</div>
<div class="foot"><p class="${C.error ? 'err' : ''}" role="${C.error ? 'alert' : 'note'}">${C.error || (amount ? (counts ? html`Zählt <b>${euro(counts)}</b> auf ${y}${goal ? `: ${Math.round((before + counts) / goal * 100)} % vom Ziel` : ''}.` : `Zählt nicht auf ${y}, die Umsetzung liegt davor.`) : 'Betrag netto eingeben.')}</p>
<button class="solid" ${C.saving ? 'disabled' : ''}>${C.saving ? 'Wird gespeichert' : 'Abschluss speichern'}</button></div>
</form>`;
  if (dlg.open && !closing && dlg.classList.contains('close')) morph(dlg, view); else open('close', view);
}
export const closeActions = {
  pick: ({ id }) => { const d = S.deals.find(x => x.id === id); Object.assign(C, { id, name: d.name, kind: d.kind, digits: d.amount ? String(Math.round(d.amount)) : C.digits, months: d.months || C.months }); },
  kind: ({ v }) => { C.kind = v; }, start: ({ v }) => { C.start = v; }, months: ({ v }) => { C.months = Number(v); },
  amount: ({ v }) => { C.digits = v; },
  key: ({ v }) => { C.digits = v === 'x' ? C.digits.slice(0, -1) : (C.digits + v).replace(/^0+/, '').slice(0, 7); },
};
export function closeAct(name, data) {
  const f = dlg.querySelector('[name=firm]'); if (f) typed(f.value);
  closeActions[name](data); C.error = ''; drawClose();
}
// Anderer Name getippt: dann ist es nicht mehr der gewählte Deal
function typed(v) { C.name = v; if (C.id && S.deals.find(d => d.id === C.id)?.name !== v.trim()) C.id = null; }
export async function submitClose(form) {
  typed(form.firm.value);
  const amount = Number(C.digits) || 0;
  if (!C.name.trim()) C.error = 'Welche Firma hat zugesagt?'; else if (!amount) C.error = 'Der Betrag fehlt noch.'; else C.error = '';
  if (C.error) return drawClose();
  C.saving = true; drawClose();
  try {
    const old = S.deals.find(d => d.id === C.id);
    const start = old?.start?.startsWith(C.start) ? old.start : C.start === today().slice(0, 7) ? today() : `${C.start}-01`;
    const deal = await saveDeal(C.id, { name: C.name.trim(), kind: C.kind, phase: 'Gewonnen', amount, start, months: C.kind === 'Retainer' ? C.months : null, closedAt: today() });
    closeSheet();
    window.dispatchEvent(new CustomEvent('abschluss', { detail: deal }));
  } catch (e) { C.saving = false; C.error = `Nicht gespeichert: ${e.message}. Deine Eingaben sind noch da.`; drawClose(); }
}

// ── Deal bearbeiten ──────────────────────────────────────────
let armed = false;
export function openDeal(id) {
  armed = false;
  const d = S.deals.find(x => x.id === id) || { phase: 'Kontakt', kind: 'Projekt' };
  const due = d.due ? toDate(d.due) : null, timed = d.due?.length > 10;
  const radio = (name, list, v) => html`<div class="seg">${list.map(o => html`<label><input type="radio" name="${name}" value="${o}" ${o === v ? 'checked' : ''}><span>${o}</span></label>`)}</div>`;
  open('edit', html`<form class="ed" data-form="deal" data-id="${d.id || ''}" autocomplete="off">
<h2>${d.id ? d.name : 'Neuer Deal'}</h2><button type="button" class="round x" data-act="dismiss" aria-label="Schließen">${icon('close')}</button>
<div class="f w2"><label for="dn">Firma</label><input id="dn" name="name" value="${d.name || ''}" required maxlength="120"></div>
<div class="f"><label for="da">Betrag in Euro</label><input id="da" name="amount" inputmode="numeric" value="${d.amount ?? ''}" placeholder="noch offen"></div>
<div class="f w2"><span class="lab">Phase</span>${radio('phase', ['Kontakt', 'Quali-Call', 'Angebot', 'Gewonnen', 'Verloren'], d.phase)}</div>
<div class="f"><span class="lab">Art</span>${radio('kind', ['Projekt', 'Retainer'], d.kind)}</div>
<div class="f w2"><label for="dx">Nächster Schritt</label><input id="dx" name="next" value="${d.next || ''}" maxlength="400" placeholder="Was passiert als Nächstes?"></div>
<div class="f two"><div><label for="dd">Datum</label><input id="dd" type="date" name="due" value="${due ? iso(due) : ''}"></div><div><label for="dt">Uhrzeit</label><input id="dt" type="time" name="time" value="${timed ? due.toTimeString().slice(0, 5) : ''}"></div></div>
<div class="f"><label for="ds">Umsetzung ab</label><input id="ds" type="date" name="start" value="${d.start?.slice(0, 10) || ''}"></div>
<div class="f"><label for="dm">Monate (Retainer)</label><input id="dm" name="months" inputmode="numeric" value="${d.months ?? ''}"></div>
<div class="foot w3"><p class="err" role="alert"></p>${d.id ? html`<button type="button" class="quiet" data-act="drop" data-id="${d.id}">${icon('trash', 20)}<span>Löschen</span></button>` : ''}${d.id && d.phase !== 'Gewonnen' ? html`<button type="button" class="yes" data-act="close" data-id="${d.id}">Hat zugesagt</button>` : ''}<button class="solid">Speichern</button></div></form>`);
}
const number = s => { const t = String(s).replace(/[^\d,]/g, '').replace(',', '.'); return t ? Number(t) : null; };
export async function submitDeal(form) {
  const f = Object.fromEntries(new FormData(form)), btn = form.querySelector('.solid'), err = form.querySelector('.err');
  const id = form.dataset.id || null, old = S.deals.find(d => d.id === id);
  btn.disabled = true; err.textContent = '';
  let due = f.due || null;
  if (due && f.time) { const d = new Date(`${due}T${f.time}:00`), o = -d.getTimezoneOffset(); due = `${due}T${f.time}:00${o < 0 ? '-' : '+'}${String(Math.floor(Math.abs(o) / 60)).padStart(2, '0')}:${String(Math.abs(o) % 60).padStart(2, '0')}`; }
  const patch = { name: f.name, phase: f.phase, kind: f.kind, amount: number(f.amount), next: f.next, due, start: f.start || null, months: number(f.months) };
  if (f.phase === 'Gewonnen' && !old?.closedAt) patch.closedAt = today();
  if (f.phase !== 'Gewonnen' && old?.closedAt) patch.closedAt = null;
  try { await saveDeal(id, patch); closeSheet(); toast('Gespeichert'); } catch (e) { btn.disabled = false; err.textContent = `Nicht gespeichert: ${e.message}`; }
}
export async function dropDeal(btn) {
  if (!armed) { armed = true; btn.classList.add('armed'); btn.querySelector('span').textContent = 'Wirklich löschen?'; return; }
  btn.disabled = true;
  try { await removeDeal(btn.dataset.id); closeSheet(); toast('In den Notion-Papierkorb gelegt'); } catch (e) { dlg.querySelector('.err').textContent = e.message; btn.disabled = false; }
}

// ── Finanzen ─────────────────────────────────────────────────
export function openFinance() {
  const F = S.finance;
  if (!F) return toast(status.errors.finance ? `Zoho: ${status.errors.finance}` : 'Zahlen werden noch geladen');
  const now = new Date(), ms = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 11 + i, 1));
  const v = ms.map(m => { const k = monthKey(m.getFullYear(), m.getMonth()); return { m, c: F.cash[k] || 0, b: F.billed[k] || 0 }; });
  const max = Math.max(500, ...v.flatMap(x => [x.c, x.b])), W = 620, H = 230, bw = W / 12, y = n => H - 24 - n / max * (H - 50);
  const yr = now.getFullYear();
  const top = Object.entries(F.customers).filter(([k]) => k.startsWith(`${yr}|`)).map(([k, n]) => [k.slice(5), n]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const closed = won().filter(d => d.closedAt?.startsWith(String(yr))).sort((a, b) => b.closedAt.localeCompare(a.closedAt));
  const open_ = F.open.reduce((s, i) => s + i.balance, 0);
  open('fin', html`<div class="fi"><h2>Geldeingang</h2><button type="button" class="round x" data-act="dismiss" aria-label="Schließen">${icon('close')}</button>
<p class="lead"><b>${euro(cashIn(yr))}</b> sind ${yr} eingegangen. ${F.daysToPay != null ? `Kunden zahlen im Schnitt nach ${F.daysToPay} Tagen.` : ''}<button type="button" class="link" data-act="goals">Ziele ändern</button><button type="button" class="link" data-act="status">Verbindungen</button></p>
<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Eingegangen und berechnet, letzte 12 Monate">${v.map((x, i) => html`${raw(`<rect x="${i * bw + 8}" y="${y(x.b)}" width="${bw - 24}" height="${H - 24 - y(x.b)}" rx="4" class="r2"/><rect x="${i * bw + 14}" y="${y(x.c)}" width="${bw - 24}" height="${H - 24 - y(x.c)}" rx="4" class="r1"/>`)}${x.c ? html`<text x="${i * bw + bw / 2}" y="${y(x.c) - 6}" text-anchor="middle">${kilo(x.c)}</text>` : ''}<text class="ax" x="${i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${MONTHS[x.m.getMonth()]}</text>`)}<path d="M0 ${H - 24}H${W}" class="axis"/></svg>
<p class="key"><i class="k1"></i>eingegangen <i class="k2"></i>in Rechnung gestellt</p>
<div class="cols"><div><h3>Offene Rechnungen${open_ ? `: ${euro(open_)}` : ''}</h3>${F.open.length ? F.open.map(i => html`<p class="row"><span>${i.customer}</span><b class="${i.late ? 'late' : ''}">${euro(i.balance)}${i.due ? ` bis ${toDate(i.due).getDate()}. ${MONTHS[toDate(i.due).getMonth()]}` : ''}</b></p>`) : html`<p class="empty">Alles bezahlt.</p>`}</div>
<div><h3>Abschlüsse ${yr}: ${euro(closed.reduce((s, d) => s + volume(d), 0))}</h3>${closed.length ? closed.slice(0, 5).map(d => html`<button class="row" data-act="deal" data-id="${d.id}"><span>${d.name}</span><b>${euro(volume(d))}</b></button>`) : html`<p class="empty">Noch keiner eingetragen.</p>`}</div>
<div><h3>Kunden ${yr}</h3>${top.map(([n, a]) => html`<p class="row share" style="--p:${(a / top[0][1] * 100).toFixed(0)}%"><span>${n}</span><b>${euro(a)}</b></p>`)}</div></div></div>`);
}

// ── Ziele ────────────────────────────────────────────────────
export function openGoals() {
  const s = S.settings;
  if (!s) return toast('Ziele werden noch geladen');
  const f = (label, name, v, ph = '') => html`<div class="f"><label for="g-${name}">${label}</label><input id="g-${name}" name="${name}" inputmode="decimal" value="${v ? Number(v).toLocaleString('de-DE', { useGrouping: name !== 'year' }) : ''}" placeholder="${ph}" maxlength="12"></div>`;
  open('edit', html`<form class="ed goals" data-form="goals" autocomplete="off">
<h2>Ziele</h2><button type="button" class="round x" data-act="dismiss" aria-label="Schließen">${icon('close')}</button>
${f('Jahr', 'year', s.year)}${f('Umsatzziel in Euro', 'goal', s.goal)}${f('Untergrenze', 'floor', s.floor)}${f('Stretch-Ziel', 'stretch', s.stretch)}
${[0, 1, 2, 3].map(i => f(`Stand Ende Q${i + 1}`, `q${i + 1}`, s.goal ? s.marks[i] : ''))}
${[0, 1, 2].map(i => html`<div class="f"><label for="g-r${i}">Start Retainer ${i + 1}</label><input id="g-r${i}" name="r${i}" type="month" value="${s.retainerPlan[i] || ''}" placeholder="JJJJ-MM"></div>`)}${f('Retainer pro Monat', 'retainerPrice', s.retainerPrice)}
${f('Projektpreis', 'projectPrice', s.projectPrice)}${f('Wählversuche pro Woche', 'dialsPerWeek', s.dialsPerWeek)}${f('Versuche pro Quali-Call', 'dialsPerQuali', s.dialsPerQuali)}${f('Quali-Calls pro Abschluss', 'qualisPerDeal', s.qualisPerDeal)}
<div class="foot"><p class="err" role="alert"></p><button class="solid">Speichern</button></div></form>`);
}
export async function submitGoals(form) {
  const v = Object.fromEntries(new FormData(form)), btn = form.querySelector('.solid'), err = form.querySelector('.err');
  const patch = Object.fromEntries(['year', 'goal', 'floor', 'stretch', 'retainerPrice', 'projectPrice', 'dialsPerWeek', 'dialsPerQuali', 'qualisPerDeal'].map(k => [k, number(v[k])]));
  const q = [1, 2, 3, 4].map(i => number(v[`q${i}`]));
  patch.marks = q.some(Boolean) ? q : [];
  patch.retainerPlan = [v.r0, v.r1, v.r2].filter(Boolean).concat(S.settings.retainerPlan.slice(3));
  if (!patch.year) { err.textContent = 'Das Jahr fehlt.'; return; }
  btn.disabled = true; err.textContent = '';
  try { await saveSettings(patch); closeSheet(); toast('Ziele gespeichert'); } catch (e) { btn.disabled = false; err.textContent = `Nicht gespeichert: ${e.message}`; }
}
export async function submitCalendar(form, reload) {
  const btn = form.querySelector('.solid'), err = form.parentElement.querySelector('.err');
  btn.disabled = true; err.textContent = '';
  try { await saveSettings({ calendarLink: form.link.value }); await reload(); openStatus(); } catch (e) { btn.disabled = false; err.textContent = e.message; }
}

// ── Verbindungen ─────────────────────────────────────────────
export function openStatus() {
  const E = status.errors;
  const row = (name, ok, text) => html`<li class="${ok ? 'ok' : 'no'}">${icon(ok ? 'check' : 'link', 22)}<div><b>${name}</b><p>${text}</p></div></li>`;
  const calForm = html`Google Kalender am Computer öffnen, Einstellungen, deinen Kalender wählen und die „Privatadresse im iCal-Format“ kopieren.<form class="cal" data-form="calendar"><input name="link" type="password" aria-label="Privatadresse im iCal-Format" placeholder="Privatadresse hier einfügen" autocomplete="off" required><button class="solid">Verbinden</button></form><span class="err" role="alert"></span>`;
  const crm = S.crm?.linked ? `${S.crm.total} Firmen, ${S.crm.due} nächste Schritte fällig.` : 'Nicht verbunden. Die Datenbank liegt in einem anderen Notion-Workspace als das Dashboard.';
  open('stat', html`<div class="st"><h2>Verbindungen</h2><button type="button" class="round x" data-act="dismiss" aria-label="Schließen">${icon('close')}</button><ul>
${row('Notion', !E.state && !E.save, E.save || E.state || 'Deals, Calls und Gewohnheiten werden gespeichert.')}
${row('Zoho Invoice', !E.finance && S.finance, E.finance || 'Zahlungen und Rechnungen, alle paar Minuten frisch.')}
${row('Google Kalender', S.calendar?.linked, S.calendar?.linked ? 'Termine werden angezeigt.' : html`${E.calendar ? `${E.calendar} ` : ''}${calForm}`)}
${row('LinkedIn CRM', S.crm?.linked, E.crm || crm)}</ul></div>`);
}
export { MONTHS_LONG };
