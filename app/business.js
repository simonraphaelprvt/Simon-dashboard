import { $, html, raw, iso, today, toDate, addDays, monday, dayDiff, MONTHS, weekNumber, euro, kilo, clockTime, relDay } from './util.js';
import { icon, rings, eventIcon, cleanTitle } from './draw.js';
import { S, won, openDeals, dealMonths, monthKey, signedIn, cashIn, planToday, weekSum, dialsSinceQuali, dayRow, agenda } from './data.js';

// ── Jahresplan ───────────────────────────────────────────────
let unroll = null; // ID des gerade abgeschlossenen Deals, sein Band rollt einmal aus
export const unrollNext = id => { unroll = id; };

function lanes(items, max) {
  const ends = [];
  for (const it of items.sort((a, b) => a.x - b.x)) {
    let l = ends.findIndex(e => e <= it.x + 1);
    if (l < 0) l = ends.length < max ? ends.length : ends.indexOf(Math.min(...ends));
    it.lane = l; ends[l] = it.x + it.w + 4;
  }
  return Math.max(1, ends.length);
}

export function year() {
  const el = $('#year');
  if (!S.settings) { el.innerHTML = `<div class="skeleton">${'<i></i>'.repeat(4)}</div>`; return; }
  const W = el.clientWidth, H = el.clientHeight;
  if (!W || !H) return;
  const goalYear = S.settings.year, now = new Date();
  const early = now.getFullYear() < goalYear;
  const first = early ? new Date(goalYear - 1, Math.min(now.getMonth(), 10), 1) : new Date(goalYear, 0, 1);
  const n = (goalYear - first.getFullYear()) * 12 + 12 - first.getMonth();
  const G = 104, R = 18, mw = (W - G - R) / n;
  const xOf = d => G + ((d.getFullYear() - first.getFullYear()) * 12 + d.getMonth() - first.getMonth() + (d.getDate() - 1) / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) * mw;
  const right = W - R;

  // Höhen: Kopf, Retainer, Projekte, Geld, Calls
  const inner = H - 14, head = 34, rest = inner - head;
  const h = { ret: rest * 0.33, pro: rest * 0.28, geld: rest * 0.23, calls: rest * 0.16 };
  const top = { ret: head, pro: head + h.ret, geld: head + h.ret + h.pro, calls: head + h.ret + h.pro + h.geld };

  const bands = kind => S.deals.filter(d => d.kind === kind && d.phase !== 'Verloren' && (d.start || d.closedAt)).map(d => {
    const s = toDate((d.start || d.closedAt).slice(0, 10));
    const e = kind === 'Retainer' ? (d.months ? new Date(s.getFullYear(), s.getMonth() + d.months, s.getDate()) : new Date(goalYear + 1, 0, 1)) : new Date(s.getFullYear(), s.getMonth() + 1, s.getDate());
    let x = Math.max(G, xOf(s)), x2 = Math.min(right, xOf(e));
    if (x2 < G || x > right - 8) return null;
    const text = d.name + (d.amount ? ` ${euro(d.amount)}` : '');
    const min = Math.min(230, 30 + text.length * 7.4);
    if (x2 - x < min) { x2 = Math.min(right, x + min); x = Math.max(G, x2 - min); }
    return { id: d.id, x, w: x2 - x, name: d.name, amount: d.amount, won: d.phase === 'Gewonnen', kind };
  }).filter(Boolean);
  const ret = bands('Retainer'), pro = bands('Projekt');
  // Jeder laufende oder angebotene Retainer belegt einen der geplanten Plätze
  const wonRet = ret.length;
  const slots = S.settings.retainerPlan.slice(wonRet).map((m, i) => {
    const x = Math.max(G, xOf(toDate(`${m}-01`)));
    return { slot: m, x, w: right - x, name: `Platz für Retainer ${wonRet + i + 1}` };
  }).filter(b => b.w > 40);
  const all = [...ret, ...slots];
  const lr = lanes(all, 4), lp = lanes(pro, 3);
  const band = (b, t, hh, ln) => {
    const lh = Math.min(32, (hh - 8) / ln), y = t + 4 + b.lane * lh + Math.max(0, (hh - 8 - ln * lh) / 2);
    const box = `left:${b.x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${b.w.toFixed(1)}px;height:${(lh - 4).toFixed(1)}px`;
    if (b.slot) return html`<button class="slot" style="${box}" data-act="close" data-kind="Retainer" data-start="${b.slot}"><span>${b.name}</span></button>`;
    return html`<button class="band ${b.kind === 'Retainer' ? 'blue' : 'orange'} ${b.won ? '' : 'open'} ${unroll === b.id ? 'unroll' : ''}" style="${box}" data-act="deal" data-id="${b.id}"><span>${b.name}${b.amount ? html` <b>${euro(b.amount)}</b>` : ''}</span></button>`;
  };

  // Geld: eingegangen je Monat, dahinter was laut Abschlüssen kommt
  const signed = {};
  for (const d of won()) for (const [k, v] of Object.entries(dealMonths(d, goalYear))) signed[k] = (signed[k] || 0) + v;
  const months = Array.from({ length: n }, (_, i) => new Date(first.getFullYear(), first.getMonth() + i, 1));
  const nowKey = today().slice(0, 7);
  const cash = S.finance?.cash || {};
  const peak = Math.max(S.settings.retainerPrice * 1.5, 1000, ...months.map(m => { const k = monthKey(m.getFullYear(), m.getMonth()); return Math.max(cash[k] || 0, k >= nowKey ? signed[k] || 0 : 0); }));
  const base = top.geld + h.geld - 4, room = h.geld - 22;
  const bar = (x, w, h2, fill) => { const q = Math.min(5, h2); return `<path d="M${x} ${base}v${q - h2}q0 ${-q} ${q} ${-q}h${w - 2 * q}q${q} 0 ${q} ${q}v${h2 - q}Z" fill="${fill}"/>`; };
  const money = months.map((m, i) => {
    const k = monthKey(m.getFullYear(), m.getMonth()), w = Math.min(38, mw * 0.5), x = G + i * mw + (mw - w) / 2;
    const a = (cash[k] || 0) / peak * room, b = k >= nowKey ? (signed[k] || 0) / peak * room : 0;
    const label = b > a ? signed[k] : cash[k];
    return html`${b ? raw(bar(x, w, b, '#BFEBCB')) : ''}${a ? raw(bar(x, w, Math.max(a, 2), '#34C759')) : ''}${label ? html`<text x="${x + w / 2}" y="${base - Math.max(a, b) - 5}" text-anchor="middle">${kilo(label)}</text>` : ''}`;
  });

  // Calls je Woche
  const goalD = S.settings.dialsPerWeek || 1;
  const cb = top.calls + h.calls - 2, cr = h.calls - 8;
  const weeks = [];
  for (let w = monday(first); w <= now; w = addDays(w, 7)) if (w >= first) weeks.push({ w, d: weekSum(w).dials });
  const cmax = Math.max(goalD * 1.25, ...weeks.map(x => x.d));
  const ww = mw * 12 / 365.25 * 7;
  const gy = cb - goalD / cmax * cr;

  const q = S.settings.marks.map((v, i) => ({ v, x: Math.min(right, xOf(new Date(goalYear, i * 3 + 3, 1))) }));
  const tx = xOf(now);
  const label = (t, hh, name) => html`<span class="track" style="top:${t}px;height:${hh}px">${name}</span>`;

  el.innerHTML = html`
<svg class="grid" width="${W}" height="${H}" aria-hidden="true">
${['ret', 'pro', 'geld', 'calls'].map(k => raw(`<path d="M18 ${top[k]}H${right}" stroke="#E5E5EA"/>`))}
${months.map((m, i) => i ? raw(`<path d="M${G + i * mw} ${head}V${H - 14}" stroke="#F2F2F7"/>`) : '')}
${q.map(m => raw(`<path d="M${m.x} ${head}V${H - 14}" stroke="#C7C7CC"/>`))}
${weeks.map(x => { const bx = Math.max(G, xOf(x.w)), bh = Math.max(x.d / cmax * cr, 2); return raw(`<rect x="${(bx + 2).toFixed(1)}" y="${(cb - bh).toFixed(1)}" width="${Math.max(3, ww - 4).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${x.d >= goalD ? '#FF2D55' : x.d ? '#FF8FA5' : '#E5E5EA'}"/>`); })}
<path d="M${G} ${gy}H${right}" stroke="#FF2D55" stroke-opacity=".45" stroke-dasharray="3 4"/>
${tx >= G && tx <= right ? raw(`<path d="M${tx} ${head - 6}V${H - 12}" stroke="#FF3B30" stroke-width="1.5"/><circle cx="${tx}" cy="${head - 6}" r="4" fill="#FF3B30"/>`) : ''}
${money}
</svg>
${months.map((m, i) => html`<span class="month ${monthKey(m.getFullYear(), m.getMonth()) === nowKey ? 'now' : ''}" style="left:${G + i * mw}px;width:${mw}px">${MONTHS[m.getMonth()]}${m.getMonth() === 0 || i === 0 ? html` <i>${m.getFullYear()}</i>` : ''}</span>`)}
${q.map(m => S.settings.goal ? html`<span class="flag" style="left:${m.x}px">${kilo(m.v)}</span>` : '')}
${label(top.ret, h.ret, 'Retainer')}${label(top.pro, h.pro, 'Projekte')}${label(top.geld, h.geld, 'Eingang')}${label(top.calls, h.calls, html`Calls <i>${goalD}/Wo</i>`)}
<div class="bands">${all.map(b => band(b, top.ret, h.ret, lr))}${pro.map(b => band(b, top.pro, h.pro, lp))}</div>
${!pro.length && !ret.length ? html`<p class="hint" style="left:${G + 14}px;top:${top.pro + h.pro / 2 - 10}px">Noch kein Abschluss eingetragen. Der erste erscheint gleich hier.</p>` : ''}`;
  unroll = null;
}

// ── Umsatz im Zieljahr ───────────────────────────────────────
export function ruler() {
  const el = $('#ruler');
  if (!S.settings) { el.innerHTML = '<div class="skeleton"><i></i></div>'; return; }
  const { goal, floor, stretch, year: y } = S.settings;
  if (!goal) { el.innerHTML = html`<p class="hint still"><b>Umsatzziel festlegen</b> Danach siehst du hier, wie weit du bist.</p>`; el.dataset.act = 'goals'; return; }
  el.dataset.act = 'finance';
  const got = cashIn(y), sign = signedIn(y), end = Math.max(stretch, goal * 1.1, got, sign);
  const pc = v => (v / end * 100).toFixed(2), should = planToday();
  const step = end > 160000 ? 20000 : end > 40000 ? 10000 : 5000;
  const marks = [[floor, 'Untergrenze'], [goal, 'Ziel'], [stretch, 'Stretch']].filter(([v]) => v);
  const nums = Array.from({ length: Math.ceil(end / step) - 1 }, (_, i) => (i + 1) * step).filter(v => marks.every(([m]) => Math.abs(m - v) > end * 0.06));
  el.innerHTML = html`
<p class="sum"><b>${euro(sign)}</b> unterschrieben für ${y}<span class="dot got"></span>${euro(got)} eingegangen${should > 0 ? html`<span class="dot plan"></span>${euro(should)} wären heute im Plan` : ''}<em>${sign >= goal ? 'Ziel erreicht' : `noch ${euro(goal - sign)} bis zum Ziel`}</em></p>
<div class="gauge" role="img" aria-label="${euro(sign)} unterschrieben, ${euro(got)} eingegangen, Ziel ${euro(goal)}"><i class="signed" style="width:${pc(sign)}%"></i><i class="cash" style="width:${pc(got)}%"></i>${marks.map(([v]) => v < end ? html`<i class="mark" style="left:${pc(v)}%"></i>` : '')}${should > 0 ? html`<i class="plan" style="left:${pc(should)}%"></i>` : ''}</div>
<div class="scale">${nums.map(v => html`<span style="left:${pc(v)}%">${kilo(v)}</span>`)}${marks.map(([v, n]) => html`<b class="${v >= end ? 'end' : ''}" style="left:${pc(v)}%">${n} ${kilo(v)}</b>`)}</div>`;
}

// ── Calls ────────────────────────────────────────────────────
export function calls() {
  const el = $('#calls'), w = weekSum(), t = dayRow(today()), st = S.settings;
  const goal = st?.dialsPerWeek || 0, left = Math.max(0, goal - w.dials);
  const wd = (new Date().getDay() + 6) % 7, workdays = Math.max(1, 5 - wd);
  const todayLeft = Math.max(0, Math.ceil((left + t.dials) / workdays) - t.dials);
  const worth = st?.dialsPerQuali && st?.qualisPerDeal ? st.projectPrice / (st.dialsPerQuali * st.qualisPerDeal) : 0;
  const qGoal = st?.dialsPerQuali ? Math.max(1, Math.round(goal / st.dialsPerQuali)) : 1;
  const mon = monday(new Date()), perDay = goal / 5 || 1;
  const wk = Array.from({ length: 7 }, (_, i) => S.days.find(d => d.date === iso(addDays(mon, i)))?.dials || 0), top = Math.max(perDay * 1.3, ...wk);
  const known = S.days.some(d => d.qualis);
  el.innerHTML = html`
<div class="bar"><h2>Calls</h2><p>KW ${weekNumber(new Date())}</p><button class="round" data-act="undo" aria-label="Letzten Eintrag zurücknehmen" ${t.dials + t.talks + t.qualis ? '' : 'disabled'}>${icon('undo', 20)}</button></div>
<div class="ringrow"><div class="ringbox">${rings([{ value: w.dials, goal, from: '#FF5E7E', to: '#FA114F' }, { value: w.qualis, goal: qGoal, from: '#5EE0FF', to: '#00A5D6' }], 124, `${w.dials} von ${goal} Wählversuchen, ${w.qualis} von ${qGoal} Quali-Calls`, 13)}<p><b>${w.dials}</b>von ${goal}</p></div>
<div class="side"><h3>${goal && !left ? 'Wochenziel geschafft' : wd < 5 ? (todayLeft ? `Heute noch ${todayLeft}` : 'Für heute geschafft') : `Noch ${left} bis zum Ziel`}</h3><p>${known ? `${dialsSinceQuali()} seit dem letzten Quali-Call` : st?.dialsPerQuali ? `Jeder ${st.dialsPerQuali}. bringt einen Quali-Call` : ''}</p>
<div class="days" role="img" aria-label="Wählversuche pro Tag">${wk.map((n, i) => html`<span class="${i === wd ? 'now' : ''}"><i style="height:${Math.max(n / top * 100, 4).toFixed(0)}%" class="${n ? '' : 'nil'}"></i>${'MDMDFSS'[i]}</span>`)}</div></div></div>
<div class="keys"><button class="dial" data-act="count" data-kind="dials" data-worth="${worth.toFixed(0)}">${icon('phone', 21)}<span>Wählversuch</span></button>
<button data-act="count" data-kind="talks"><b>${w.talks}</b><span>Gespräch</span></button><button data-act="count" data-kind="qualis"><b>${w.qualis}</b><span>Quali-Call</span></button></div>`;
}

// ── Offene Deals ─────────────────────────────────────────────
const STEPS = ['Kontakt', 'Quali-Call', 'Angebot'];
export function deals() {
  const list = openDeals(), el = $('#deals'), scroll = el.querySelector('.list')?.scrollTop || 0;
  const sum = list.reduce((s, d) => s + (d.amount || 0) * (d.kind === 'Retainer' ? d.months || 1 : 1), 0);
  el.innerHTML = html`
<div class="bar"><h2>Offene Deals</h2><p>${sum ? `${euro(sum)} möglich` : ''}</p><button class="round" data-act="deal" aria-label="Neuen Deal anlegen">${icon('plus', 20)}</button></div>
<div class="list">${!S.settings ? raw('<div class="skeleton"><i></i><i></i><i></i></div>') : list.length ? list.map(d => {
    const at = d.due && toDate(d.due), late = at && dayDiff(new Date(), at) < 0;
    return html`<button class="deal" data-act="deal" data-id="${d.id}">
<span class="steps ${d.kind === 'Retainer' ? 'blue' : 'orange'}" role="img" aria-label="Phase ${d.phase}">${STEPS.map((_, i) => html`<i class="${i <= STEPS.indexOf(d.phase) ? 'on' : ''}"></i>`)}</span>
<span class="who"><b>${d.name}</b><span>${d.next || d.phase}</span></span>
<span class="sum"><b>${d.amount ? euro(d.amount) + (d.kind === 'Retainer' ? '/M' : '') : 'offen'}</b><span class="${late ? 'late' : ''}">${at ? relDay(at) : 'kein Termin'}</span></span></button>`;
  }) : html`<p class="empty">Kein offener Deal. Mit dem Plus legst du den nächsten an.</p>`}</div>`;
  el.querySelector('.list').scrollTop = scroll;
}

// ── Termine und Aufgaben ─────────────────────────────────────
export function day() {
  const el = $('#day'), draft = el.querySelector('input'), focused = document.activeElement === draft, text = draft?.value || '';
  const now = new Date(), ev = agenda().filter(e => e.end > now && !(e.allDay && dayDiff(e.start, now) > 0));
  const todos = [...S.todos].sort((a, b) => (a.status === 'erledigt') - (b.status === 'erledigt'));
  const shown = ev.slice(0, todos.length ? 2 : 4);
  el.innerHTML = html`
<div class="bar"><h2>Heute</h2>${S.calendar?.linked ? '' : html`<button class="link" data-act="status">Kalender verbinden</button>`}</div>
<div class="events">${shown.length ? shown.map(e => html`<div class="event ${e.start <= now && !e.allDay ? 'live' : ''}">${icon(eventIcon(e.title), 20)}<b>${cleanTitle(e.title)}</b><span>${dayDiff(now, e.start) <= 0 ? (e.allDay ? 'heute' : clockTime(e.start)) : `${relDay(e.start)}${e.allDay ? '' : ` ${clockTime(e.start)}`}`}</span></div>`) : html`<p class="empty">Nichts geplant.</p>`}</div>
<form class="add" data-form="todo"><input name="task" placeholder="Aufgabe hinzufügen" aria-label="Neue Aufgabe" maxlength="300" autocomplete="off" enterkeyhint="done"><button class="round" aria-label="Aufgabe speichern">${icon('plus', 20)}</button></form>
<div class="todos">${todos.map(t => html`<button class="todo ${t.status === 'erledigt' ? 'done' : ''}" data-act="todo" data-id="${t.id}" role="checkbox" aria-checked="${t.status === 'erledigt'}"><i>${icon('check', 16)}</i><span>${t.text}</span></button>`)}</div>`;
  const input = el.querySelector('input'); input.value = text; if (focused) input.focus();
}

// ── Knopf Abschluss ──────────────────────────────────────────
export const closeButton = () => { $('#closeBtn').innerHTML = html`${icon('plus', 22)}<span>Abschluss</span>`; };
export const businessAll = () => { year(); ruler(); calls(); deals(); day(); };
