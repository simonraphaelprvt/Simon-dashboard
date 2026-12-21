import { $, html, raw, iso, today, toDate, addDays, dayDiff, MONTHS, euro, clockTime, relDay } from './util.js';
import { icon, rings, cleanTitle } from './draw.js';
import { morph, num } from './motion.js';
import { S, openDeals, monthKey, signedIn, cashIn, planToday, weekSum, dayRow, agenda } from './data.js';

// ── Jahresplan ───────────────────────────────────────────────
function lanes(items, max) {
  const ends = [];
  for (const it of items.sort((a, b) => a.x - b.x)) {
    let l = ends.findIndex(e => e <= it.x + 1);
    if (l < 0) l = ends.length < max ? ends.length : ends.indexOf(Math.min(...ends));
    it.lane = l; ends[l] = it.x + it.w + 6;
  }
  return Math.max(1, ends.length);
}

export function year() {
  const el = $('#year');
  if (!S.settings) { el.innerHTML = `<div class="skeleton">${'<i></i>'.repeat(3)}</div>`; return; }
  el.querySelector('.skeleton')?.remove();
  const W = el.clientWidth, H = el.clientHeight;
  if (!W || !H) return;
  const goalYear = S.settings.year, now = new Date();
  const first = now.getFullYear() < goalYear ? new Date(goalYear - 1, Math.min(now.getMonth(), 11), 1) : new Date(goalYear, 0, 1);
  const n = (goalYear - first.getFullYear()) * 12 + 12 - first.getMonth();
  const G = 92, mw = (W - G) / n;
  const xOf = d => G + ((d.getFullYear() - first.getFullYear()) * 12 + d.getMonth() - first.getMonth() + (d.getDate() - 1) / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) * mw;

  const bands = kind => S.deals.filter(d => d.kind === kind && d.phase !== 'Verloren' && (d.start || d.closedAt)).map(d => {
    const s = toDate((d.start || d.closedAt).slice(0, 10));
    const e = kind === 'Retainer' ? (d.months ? new Date(s.getFullYear(), s.getMonth() + d.months, s.getDate()) : new Date(goalYear + 1, 0, 1)) : new Date(s.getFullYear(), s.getMonth() + 1, s.getDate());
    let x = Math.max(G, xOf(s)), x2 = Math.min(W, xOf(e));
    if (x2 < G || x > W - 8) return null;
    const min = Math.min(290, 40 + (d.name + (d.amount ? ` ${euro(d.amount)}` : '')).length * 8.2);
    if (x2 - x < min) { x2 = Math.min(W, x + min); x = Math.max(G, x2 - min); }
    return { id: d.id, x, w: x2 - x, name: d.name, amount: d.amount, won: d.phase === 'Gewonnen', kind };
  }).filter(Boolean);
  const ret = bands('Retainer'), pro = bands('Projekt');
  // Nur der nächste geplante Retainer, die übrigen stehen in den Zielen
  const m = S.settings.retainerPlan[ret.length];
  if (m) { const x = Math.max(G, xOf(toDate(`${m}-01`))); if (W - x > 60) ret.push({ slot: m, x, w: W - x }); }
  const lr = lanes(ret, 3), lp = lanes(pro, 4);

  const head = 30, gap = 14, lh = Math.min(38, (H - head - gap) / (lr + lp)), free = (H - head - gap - lh * (lr + lp)) / 2;
  const topR = head + free / 2, topP = topR + lr * lh + gap + free / 2;
  const band = (b, t) => {
    const box = `left:${b.x.toFixed(1)}px;top:${(t + b.lane * lh).toFixed(1)}px;width:${b.w.toFixed(1)}px;height:${(lh - 5).toFixed(1)}px`;
    if (b.slot) return html`<button class="slot" data-key="slot" style="${box}" data-act="close" data-kind="Retainer" data-start="${b.slot}"><span>Nächster Retainer geplant</span></button>`;
    return html`<button class="band ${b.kind === 'Retainer' ? 'blue' : 'orange'} ${b.won ? '' : 'open'}" data-key="${b.id}" style="${box}" data-act="deal" data-id="${b.id}"><span>${b.name}${b.amount ? html` <b>${euro(b.amount)}</b>` : ''}</span></button>`;
  };
  const months = Array.from({ length: n }, (_, i) => new Date(first.getFullYear(), first.getMonth() + i, 1));
  const tx = xOf(now);
  morph(el, html`
${months.map((d, i) => html`<span class="month ${monthKey(d.getFullYear(), d.getMonth()) === today().slice(0, 7) ? 'now' : ''}" style="left:${(G + i * mw).toFixed(1)}px">${MONTHS[d.getMonth()]}${d.getMonth() === 0 && i ? html` <i>${d.getFullYear()}</i>` : ''}</span>`)}
<span class="track" style="top:${topR.toFixed(1)}px;height:${(lh - 5).toFixed(1)}px">Retainer</span><span class="track" style="top:${topP.toFixed(1)}px;height:${(lh - 5).toFixed(1)}px">Projekte</span>
${tx >= G && tx <= W ? html`<i class="nowline" style="left:${tx.toFixed(1)}px"></i>` : ''}
${ret.map(b => band(b, topR))}${pro.map(b => band(b, topP))}
${pro.length ? '' : html`<p class="hint" style="left:${Math.max(G, tx) + 14}px;top:${topP + 5}px">Noch kein Projekt eingetragen</p>`}`);
}
// Der neue Abschluss läuft einmal von links nach rechts ein
export function celebrate(id) {
  const b = $(`#year [data-key="${CSS.escape(id)}"]`), ease = getComputedStyle(document.documentElement).getPropertyValue('--e-smooth');
  b?.animate({ clipPath: ['inset(0 100% 0 0 round 11px)', 'inset(0 0 0 0 round 11px)'] }, { duration: 1100, easing: ease, delay: 260, fill: 'backwards' });
}

// ── Umsatz im Zieljahr ───────────────────────────────────────
const short = n => (n >= 1000 ? `${(n / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })}k` : n);
export function ruler() {
  const el = $('#ruler');
  if (!S.settings) { el.innerHTML = ''; return; }
  const { goal, floor, stretch, year: y } = S.settings;
  el.dataset.act = goal ? 'finance' : 'goals';
  if (!goal) { morph(el, html`<p class="hint still" data-key="none"><b>Umsatzziel festlegen</b>Danach siehst du hier, wie weit du bist.</p>`); return; }
  const got = cashIn(y), sign = signedIn(y), end = Math.max(stretch, goal, got, sign), should = planToday();
  const pc = v => `${(v / end * 100).toFixed(2)}%`;
  const marks = [[floor, 'Untergrenze'], [goal, 'Ziel'], [stretch, 'Stretch']].filter(([v]) => v);
  morph(el, html`
<p class="sum" data-key="sum"><b>${num(euro(sign))}</b><span>unterschrieben für ${y}${got ? `, ${euro(got)} eingegangen` : ''}</span><em>${sign >= goal ? 'Ziel erreicht' : `noch ${euro(goal - sign)}`}</em></p>
<div class="gauge" data-key="gauge" role="img" aria-label="${euro(sign)} unterschrieben, ${euro(got)} eingegangen, Ziel ${euro(goal)}"><i class="signed" style="width:${pc(sign)}"></i><i class="cash" style="width:${pc(got)}"></i>${should > 0 ? html`<i class="should" style="left:${pc(should)}"></i>` : ''}</div>
<div class="scale" data-key="scale">${marks.map(([v, t]) => html`<span class="${v >= end ? 'end' : ''}" style="left:${pc(v)}">${t} ${short(v)}</span>`)}</div>`);
}

// ── Calls ────────────────────────────────────────────────────
export function calls() {
  const w = weekSum(), t = dayRow(today()), goal = S.settings?.dialsPerWeek || 0, left = Math.max(0, goal - w.dials);
  const wd = (new Date().getDay() + 6) % 7;
  const todayLeft = Math.max(0, Math.ceil((left + t.dials) / Math.max(1, 5 - wd)) - t.dials);
  morph($('#calls'), html`
<div class="bar"><h2>Calls</h2><button class="round" data-act="undo" aria-label="Letzten Eintrag zurücknehmen" ${t.dials + t.talks + t.qualis ? '' : 'disabled'}>${icon('undo', 20)}</button></div>
<div class="ringrow"><div class="ringbox">${rings([{ value: w.dials, goal, from: '#FF6482', to: '#FF2D55' }], 116, `${w.dials} von ${goal} Wählversuchen diese Woche`, 13)}<p><b>${num(w.dials)}</b></p></div>
<div class="side"><h3>${goal && !left ? 'Wochenziel geschafft' : wd < 5 ? (todayLeft ? html`Heute noch ${num(todayLeft)}` : 'Für heute geschafft') : html`Noch ${num(left)}`}</h3><p>${goal ? `${goal} pro Woche` : 'Diese Woche'}</p></div></div>
<div class="keys"><button class="dial" data-act="count" data-kind="dials">${icon('phone', 20)}<span>Anruf</span></button>
<button data-act="count" data-kind="talks"><b>${num(w.talks)}</b><span>Gespräche</span></button><button data-act="count" data-kind="qualis"><b>${num(w.qualis)}</b><span>Quali-Calls</span></button></div>`);
}

// ── Offene Deals ─────────────────────────────────────────────
export function deals() {
  const list = openDeals(), el = $('#deals');
  el.querySelector('.skeleton')?.remove();
  morph(el, html`
<div class="bar"><h2>Offene Deals</h2><button class="round" data-act="deal" aria-label="Neuen Deal anlegen">${icon('plus', 20)}</button></div>
<div class="list">${!S.settings ? raw('<div class="skeleton"><i></i><i></i><i></i></div>') : list.length ? list.map(d => {
    const at = d.due && toDate(d.due), late = at && dayDiff(new Date(), at) < 0;
    return html`<button class="deal" data-key="${d.id}" data-act="deal" data-id="${d.id}"><b>${d.name}</b><b class="amt">${d.amount ? euro(d.amount) + (d.kind === 'Retainer' ? '/Monat' : '') : ''}</b><span>${at ? html`<i class="${late ? 'late' : ''}">${relDay(at)}</i> · ` : ''}${d.next || d.phase}</span></button>`;
  }) : html`<p class="empty">Kein offener Deal.</p>`}</div>`);
}

// ── Als Nächstes und Aufgaben ────────────────────────────────
export function day() {
  const now = new Date(), ev = agenda().filter(e => e.end > now && !(e.allDay && dayDiff(e.start, now) > 0));
  const todos = [...S.todos].sort((a, b) => (a.status === 'erledigt') - (b.status === 'erledigt'));
  const shown = ev.slice(0, todos.length ? 2 : 3);
  const when = e => (e.start <= now && !e.allDay ? 'jetzt' : dayDiff(now, e.start) <= 0 ? (e.allDay ? 'heute' : clockTime(e.start)) : `${relDay(e.start)}${e.allDay ? '' : `, ${clockTime(e.start)}`}`);
  morph($('#day'), html`
<div class="bar"><h2>Als Nächstes</h2><button class="round" data-act="cal" aria-label="Kalender öffnen">${icon('calendar', 20)}</button></div>
<div class="todos">${shown.map(e => html`<div class="event" data-key="${+e.start}${e.title}"><b>${cleanTitle(e.title)}</b><span class="${e.start <= now && !e.allDay ? 'late' : ''}">${when(e)}</span></div>`)}${shown.length ? '' : html`<p class="empty" data-key="none">Nichts geplant.</p>`}
${todos.map(t => html`<button class="todo ${t.status === 'erledigt' ? 'done' : ''}" data-key="${t.id}" data-act="todo" data-id="${t.id}" role="checkbox" aria-checked="${t.status === 'erledigt'}"><i>${icon('check', 14)}</i><span>${t.text}</span></button>`)}</div>
<form class="add" data-form="todo"><button aria-label="Aufgabe speichern">${icon('plus', 18)}</button><input name="task" placeholder="Neue Aufgabe" aria-label="Neue Aufgabe" maxlength="300" autocomplete="off" enterkeyhint="done"></form>`);
}
export const headerButtons = () => { $('#closeBtn').innerHTML = html`${icon('plus', 22)}<span>Abschluss</span>`; $('#briefBtn').innerHTML = icon('play', 24); };
export const businessAll = () => { ruler(); year(); calls(); deals(); day(); };
