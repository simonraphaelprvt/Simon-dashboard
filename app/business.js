import { $, html, raw, today, toDate, dayDiff, addDays, monday, iso, MONTHS, MONTHS_LONG, DAYS, euro, kilo, clockTime, relDay, shortDate } from './util.js';
import { icon, cleanTitle } from './draw.js';
import { morph, num } from './motion.js';
import { S, openDeals, won, volume, monthKey, dealMonths, signedIn, cashIn, closedInMonth, planToday, weekSum, dayRow, agenda } from './data.js';
import { monthPanel } from './privat.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const wait = n => raw(`<div class="skeleton">${'<i></i>'.repeat(n)}</div>`);

// ── Umsatz: Kurve mit Schraffur, Marker folgt dem Finger ─────
let tab = 'cash', sel = null, shown = null, raf = 0;
export const setTab = t => { tab = t; sel = null; revenue(); };

function series() {
  const n = new Date(), y = S.settings?.year || n.getFullYear(), F = S.finance;
  if (tab === 'goal') {
    const m = Array.from({ length: 12 }, (_, i) => new Date(y, i, 1)), per = {};
    won().forEach(d => Object.entries(dealMonths(d, y)).forEach(([k, v]) => { per[k] = (per[k] || 0) + v; }));
    let sum = 0;
    const marks = [0, ...(S.settings?.marks || [0, 0, 0, 0])];
    return { m, a: m.map(d => (sum += per[monthKey(y, d.getMonth())] || 0)), b: m.map((_, i) => { const q = Math.floor(i / 3); return marks[q] + (marks[q + 1] - marks[q]) * ((i % 3) + 1) / 3; }), names: ['unterschrieben', 'Plan'], at: n.getFullYear() === y ? n.getMonth() : 11 };
  }
  const m = Array.from({ length: 12 }, (_, i) => new Date(n.getFullYear(), n.getMonth() - 11 + i, 1)), of = o => m.map(d => o?.[monthKey(d.getFullYear(), d.getMonth())] || 0);
  return tab === 'deals'
    ? { m, a: m.map(d => closedInMonth(monthKey(d.getFullYear(), d.getMonth()))), b: of(F?.cash), names: ['abgeschlossen', 'eingegangen'], at: 11 }
    : { m, a: of(F?.cash), b: of(F?.billed), names: ['eingegangen', 'berechnet'], at: 11 };
}
function heads() {
  const n = new Date(), yr = n.getFullYear(), key = today().slice(0, 7), prev = monthKey(yr, n.getMonth() - 1), name = MONTHS_LONG[n.getMonth()];
  const delta = (a, b) => (b > 0 ? [`${a >= b ? '+' : '−'}${Math.abs(Math.round((a / b - 1) * 100))} %`, a >= b ? 'up' : 'down'] : null);
  if (tab === 'goal') {
    const { goal = 0, year: y = yr } = S.settings || {}, s = signedIn(y), should = goal ? planToday() : 0;
    return [[euro(s), `unterschrieben für ${y}`, goal ? [`${Math.round(s / goal * 100)} %`, 'up'] : null], [euro(Math.max(0, goal - s)), goal ? `fehlen bis ${euro(goal)}` : 'Ziel noch nicht festgelegt', should > 0 ? [`Soll heute ${kilo(should)}`, 'down'] : null]];
  }
  if (tab === 'deals') {
    const list = won().filter(d => d.closedAt?.startsWith(String(yr)));
    return [[euro(closedInMonth(key)), `abgeschlossen im ${name}`, delta(closedInMonth(key), closedInMonth(prev))], [euro(list.reduce((s, d) => s + volume(d), 0)), `Abschlussvolumen ${yr}`, list.length ? [`${list.length} ${list.length === 1 ? 'Deal' : 'Deals'}`, 'up'] : null]];
  }
  const c = S.finance?.cash || {}, open = (S.finance?.open || []).reduce((s, i) => s + i.balance, 0);
  return [[euro(c[key] || 0), `eingegangen im ${name}`, delta(c[key] || 0, c[prev] || 0)], [euro(cashIn(yr)), `eingegangen ${yr}`, open ? [`${euro(open)} offen`, 'warn'] : null]];
}
// Weiche Kurve ohne Überschwinger: sie zeigt nie Werte, die es nicht gab
function curve(p) {
  const n = p.length, d = [], t = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) t.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return p.slice(1).reduce((s, q, i) => { const h = (q[0] - p[i][0]) / 3; return `${s}C${(p[i][0] + h).toFixed(1)} ${(p[i][1] + t[i] * h).toFixed(1)} ${(q[0] - h).toFixed(1)} ${(q[1] - t[i + 1] * h).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }, `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`);
}
const nice = v => { const e = 10 ** Math.floor(Math.log10(Math.max(v, 100))); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(k => k * e).find(k => k >= v); };
const L = 36, B = 26, T = 34, R = 10;
function paint(svg, { a, b, max }, W, H) {
  const x = i => L + i * (W - L - R) / 11, y = v => H - B - v / max * (H - B - T), pa = a.map((v, i) => [x(i), y(v)]), pb = b.map((v, i) => [x(i), y(v)]);
  const line = curve(pa), area = `${line}L${x(11)} ${H - B}L${x(0)} ${H - B}Z`;
  svg.innerHTML = `<defs><pattern id="hatch" width="5" height="8" patternUnits="userSpaceOnUse"><path d="M1 0V8" stroke="#C4AEF2" stroke-width="1"/></pattern>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".07"/></linearGradient><mask id="soft"><path d="${area}" fill="url(#fade)"/></mask>
<linearGradient id="veil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C4AEF2" stop-opacity=".26"/><stop offset=".7" stop-color="#C4AEF2" stop-opacity="0"/></linearGradient></defs>
${[0, .5, 1].map(f => `<text x="0" y="${y(max * f) + 4}">${kilo(max * f)}</text>`).join('')}
<path d="M${L - 6} ${T - 12}V${H - B}H${W}" class="axis"/><path d="${area}" fill="url(#veil)"/><rect x="${L}" y="0" width="${W - L}" height="${H - B}" fill="url(#hatch)" mask="url(#soft)"/>
<path d="${line}" class="glow"/><path d="${curve(pb)}" class="lb"/><path d="${line}" class="la"/>`;
}
export function revenue() {
  const el = $('#revenue'), s = series(), h = heads(), y = S.settings?.year || new Date().getFullYear();
  if (sel == null) sel = s.at;
  const loading = tab !== 'goal' ? !S.finance : !S.settings;
  morph(el, html`<div class="bar"><h2>Umsatz</h2><div class="tabs" style="--i:${['cash', 'deals', 'goal'].indexOf(tab)}">${[['cash', 'Eingang'], ['deals', 'Abschlüsse'], ['goal', `Ziel ${y}`]].map(([k, t]) => html`<button data-act="tab" data-v="${k}" aria-pressed="${tab === k}">${t}</button>`)}</div></div>
<button class="heads" data-act="${tab === 'goal' ? 'goals' : 'finance'}">${h.map(([v, t, p], i) => html`<span data-key="h${i}"><b>${num(v)}</b>${p ? html`<i class="tag ${p[1]}">${p[0]}</i>` : ''}<em>${t}</em></span>`)}</button>
<div class="chart" id="chart"><svg role="img" aria-label="${s.names.join(' und ')} je Monat"></svg><div class="over"></div></div>`);
  const box = $('#chart'), W = box.clientWidth, H = box.clientHeight, svg = box.firstElementChild;
  if (W < 80 || H < 80) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const to = { a: s.a, b: s.b, max: nice(Math.max(...s.a, ...s.b)) };
  marker(s, to.max, W, H);
  cancelAnimationFrame(raf);
  if (!shown || still.matches || (shown.max === to.max && String(shown.a) === String(to.a) && String(shown.b) === String(to.b))) { shown = to; return paint(svg, to, W, H); }
  // Beim Wechsel federt die alte Kurve in die neue, im jeweils eigenen Maßstab
  const from = { a: shown.a.map(v => v / shown.max), b: shown.b.map(v => v / shown.max) }, t0 = performance.now();
  const step = now => {
    const t = Math.min(1, (now - t0) / 700), k = t === 1 ? 1 : 1 - (1 + 9 * t) * Math.exp(-9 * t), mix = (f, z) => f.map((v, i) => (v + (z[i] / to.max - v) * k) * to.max);
    paint(svg, { a: mix(from.a, to.a), b: mix(from.b, to.b), max: to.max }, W, H);
    if (t < 1) raf = requestAnimationFrame(step);
  };
  shown = to; step(t0);
  setTimeout(() => { if (shown === to) { cancelAnimationFrame(raf); paint(svg, to, W, H); } }, 800);
}
function marker(s, max, W, H) {
  const step = (W - L - R) / 11, x = L + sel * step, y = v => H - B - v / max * (H - B - T);
  const side = sel > 7 ? 'l' : sel < 4 ? 'r' : 'm';
  morph($('#chart .over'), html`${s.m.map((d, i) => html`<span class="tickx ${i === sel ? 'on' : ''}" style="left:${(L + i * step).toFixed(1)}px">${MONTHS[d.getMonth()]}</span>`)}
<i class="cur" style="transform:translateX(${x.toFixed(1)}px)"></i><i class="pt" style="transform:translate(${x.toFixed(1)}px,${y(s.a[sel]).toFixed(1)}px)"></i>
<p class="tips ${side}" style="transform:translateX(${x.toFixed(1)}px)"><span class="ta">${euro(s.a[sel])} ${s.names[0]}</span><span class="tb">${euro(s.b[sel])} ${s.names[1]}</span></p>`);
}
export function scrub(e) {
  const box = $('#chart'); if (!box) return;
  const r = box.getBoundingClientRect(), i = Math.max(0, Math.min(11, Math.round((e.clientX - r.left - L) / ((r.width - L - R) / 11))));
  if (i !== sel) { sel = i; const s = series(); marker(s, nice(Math.max(...s.a, ...s.b)), r.width, r.height); }
}

// ── Monat und Ziel ───────────────────────────────────────────
export function month() {
  const s = S.settings, y = s?.year, sign = y ? signedIn(y) : 0;
  morph($('#mcal'), html`${monthPanel()}<button class="goalbox" data-key="goal" data-act="goals" style="--p:${s?.goal ? Math.min(100, sign / s.goal * 100).toFixed(1) : 0}%"><span><b>${s?.goal ? num(euro(sign)) : 'Umsatzziel'}</b><em>${s?.goal ? `von ${euro(s.goal)} für ${y}` : 'jetzt festlegen'}</em></span>${icon('target', 22)}</button>`);
}

// ── Calls: Wochenbalken, schraffiert ist der offene Rest ─────
export function calls() {
  const w = weekSum(), goal = S.settings?.dialsPerWeek || 0, quota = Math.ceil(goal / 5), mon = monday(new Date()), T = today(), t = dayRow(T);
  const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(mon, i), k = iso(d), n = S.days.find(x => x.date === k)?.dials || 0; return { d, k, n, rest: i < 5 && k >= T ? Math.max(0, quota - n) : 0 }; });
  const max = Math.max(quota, 5, ...days.map(d => d.n + d.rest));
  morph($('#calls'), html`
<div class="bar"><h2>Calls</h2><button class="round" data-act="undo" aria-label="Letzten Eintrag zurücknehmen" ${t.dials + t.talks + t.qualis ? '' : 'disabled'}>${icon('undo', 18)}</button></div>
<div class="chead"><p><b>${num(w.dials)}</b><em>${goal ? `von ${goal} / Woche` : 'diese Woche'}</em></p>
<button class="mini v" data-act="count" data-kind="talks" aria-label="Gespräch zählen, bisher ${w.talks}">${icon('talk', 17)}<b>${num(w.talks)}</b><em>Gespräche</em></button><button class="mini y" data-act="count" data-kind="qualis" aria-label="Quali-Call zählen, bisher ${w.qualis}">${icon('target', 17)}<b>${num(w.qualis)}</b><em>Quali-Calls</em></button></div>
<div class="bars">${days.map(({ d, k, n, rest }) => html`<div class="${k === T ? 'now' : ''}" role="img" aria-label="${DAYS[d.getDay()]}: ${n} Wählversuche"><p><i class="rest" style="height:${(rest / max * 100).toFixed(1)}%">${k === T && rest ? html`<u>${rest}</u>` : ''}</i><i class="done" style="height:${(n / max * 100).toFixed(1)}%">${n ? html`<u>${n}</u>` : ''}</i></p><span>${DAYS[d.getDay()]}</span></div>`)}</div>
<button class="dial" data-act="count" data-kind="dials">${icon('phone', 20)}<span>Anruf zählen</span></button>`);
}

// ── Offene Deals ─────────────────────────────────────────────
const PH = { Kontakt: 'v', 'Quali-Call': 'y', Angebot: 'g' };
const initials = n => n.split(/[\s&.-]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
export function deals() {
  const list = openDeals(), sum = list.reduce((s, d) => s + volume(d), 0), el = $('#deals');
  morph(el, html`<div class="bar"><h2>Offene Deals</h2>${sum ? html`<span class="tag plain">${euro(sum)}</span>` : ''}<button class="round" data-act="deal" aria-label="Neuen Deal anlegen">${icon('plus', 18)}</button></div>
<div class="list">${!S.settings ? wait(3) : list.length ? list.map(d => {
    const at = d.due && toDate(d.due), late = at && dayDiff(new Date(), at) < 0;
    return html`<button class="deal" data-key="${d.id}" data-act="deal" data-id="${d.id}"><i class="ini ${PH[d.phase] || 'n'}">${initials(d.name)}</i><span><b>${d.name}</b><em><i class="tag ${PH[d.phase] || 'n'}">${d.phase}</i>${at ? html`<u class="${late ? 'late' : ''}">${late ? relDay(at) : dayDiff(new Date(), at) < 2 ? relDay(at) : shortDate(at)}</u>` : ''}</em></span><strong>${d.amount ? kilo(d.amount) : '?'}</strong></button>`;
  }) : html`<button class="start" data-act="deal">${icon('plus', 20)}<b>Ersten Deal anlegen</b><span>Firma, Phase und nächster Schritt</span></button>`}</div>`);
}

// ── Kundenanteile als Blasen ─────────────────────────────────
export function clients() {
  const el = $('#clients'), yr = new Date().getFullYear();
  const all = Object.entries(S.finance?.customers || {}).filter(([k, v]) => k.startsWith(`${yr}|`) && v > 0).map(([k, v]) => ({ n: k.slice(5), v })).sort((a, b) => b.v - a.v);
  const sum = all.reduce((s, c) => s + c.v, 0), top = all.slice(0, all.length > 4 ? 3 : 4);
  if (all.length > 4) top.push({ n: 'Weitere', v: all.slice(3).reduce((s, c) => s + c.v, 0) });
  top.sort((a, b) => b.v - a.v);
  morph(el, html`<div class="bar"><h2>Kunden ${yr}</h2><button class="round" data-act="finance" aria-label="Geldeingang öffnen">${icon('arrow', 18)}</button></div><div class="bub">${sum ? '' : S.finance ? html`<p class="empty">Noch kein Geldeingang ${yr}.</p>` : wait(2)}</div>`);
  const box = el.querySelector('.bub'), W = box.clientWidth, H = box.clientHeight;
  if (!sum || !W || !H) return;
  // Fläche entspricht dem Anteil, jede weitere Blase legt sich an zwei vorhandene an
  const c = top.map(t => ({ ...t, r: Math.max(.22, Math.sqrt(t.v / top[0].v)), x: 0, y: 0 })), G = .96;
  const touch = (a, b, r, s) => { const d = Math.hypot(b.x - a.x, b.y - a.y), p = (a.r + r) * G, q = (b.r + r) * G, u = (p * p - q * q + d * d) / (2 * d), h = Math.sqrt(Math.max(0, p * p - u * u)), ex = (b.x - a.x) / d, ey = (b.y - a.y) / d; return { x: a.x + ex * u - ey * h * s, y: a.y + ey * u + ex * h * s }; };
  if (c[1]) { const d = (c[0].r + c[1].r) * G; c[1].x = d * .62; c[1].y = d * .785; }
  if (c[2]) Object.assign(c[2], touch(c[0], c[1], c[2].r, -1));
  if (c[3]) Object.assign(c[3], touch(c[0], c[1], c[3].r, 1));
  const x0 = Math.min(...c.map(b => b.x - b.r)), x1 = Math.max(...c.map(b => b.x + b.r)), y0 = Math.min(...c.map(b => b.y - b.r)), y1 = Math.max(...c.map(b => b.y + b.r));
  const k = Math.min(W / (x1 - x0), H / (y1 - y0), 88), ox = (W - (x1 - x0) * k) / 2, oy = (H - (y1 - y0) * k) / 2;
  morph(box, html`${c.map((b, i) => { const d = 2 * b.r * k; return html`<p class="b${i}" data-key="${b.n}" title="${b.n}: ${euro(b.v)}" style="left:${(ox + (b.x - b.r - x0) * k).toFixed(1)}px;top:${(oy + (b.y - b.r - y0) * k).toFixed(1)}px;width:${d.toFixed(1)}px;height:${d.toFixed(1)}px;font-size:${Math.max(12, Math.min(30, d * .24)).toFixed(1)}px"><b>${Math.round(b.v / sum * 100)} %</b>${d > 62 ? html`<span>${b.n}</span>` : ''}</p>`; })}`);
}

// ── Jahresplan ───────────────────────────────────────────────
export function year() {
  const el = $('#year'), st = S.settings;
  if (!st) { morph(el, html`<div class="bar"><h2>Jahresplan</h2></div>${wait(3)}`); return; }
  const now = new Date(), Y = st.year, first = now.getFullYear() < Y ? new Date(Y - 1, Math.min(now.getMonth(), 11), 1) : new Date(Y, 0, 1), n = (Y - first.getFullYear()) * 12 + 12 - first.getMonth();
  morph(el, html`<div class="bar"><h2>Jahresplan ${Y}</h2><p class="legend"><i class="v"></i>Retainer<i class="y"></i>Projekt</p></div><div class="gantt"></div>`);
  const box = el.querySelector('.gantt'), W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  const mw = W / n, xOf = d => ((d.getFullYear() - first.getFullYear()) * 12 + d.getMonth() - first.getMonth() + (d.getDate() - 1) / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) * mw;
  const items = S.deals.filter(d => d.phase !== 'Verloren' && (d.start || d.closedAt)).map(d => {
    const s = toDate((d.start || d.closedAt).slice(0, 10)), ret = d.kind === 'Retainer';
    const e = ret ? (d.months ? new Date(s.getFullYear(), s.getMonth() + d.months, s.getDate()) : new Date(Y + 1, 0, 1)) : new Date(s.getFullYear(), s.getMonth() + 1, s.getDate());
    return { id: d.id, ret, won: d.phase === 'Gewonnen', x: Math.max(0, xOf(s)), x2: Math.min(W, xOf(e)), name: d.name, amount: d.amount ? kilo(d.amount) : '' };
  }).filter(b => b.x2 > 4 && b.x < W - 6);
  const plan = st.retainerPlan[items.filter(b => b.ret).length];
  if (plan) { const x = Math.max(0, xOf(toDate(`${plan}-01`))); if (W - x > 20) items.push({ slot: plan, ret: true, x, x2: W, name: 'Nächster Retainer', amount: '' }); }
  items.sort((a, b) => b.ret - a.ret || a.x - b.x);
  const ends = [];
  for (const b of items) {
    b.w = Math.max(14, b.x2 - b.x);
    const t = (b.name.length + b.amount.length + 1) * 6.7 + 14;
    b.pos = b.w > t ? 'in' : b.x + b.w + t < W ? 'after' : 'before';
    const from = b.pos === 'before' ? b.x - t : b.x, to = b.pos === 'after' ? b.x + b.w + t : b.x + b.w;
    let l = ends.findIndex(e => e.ret === b.ret && e.to <= from); if (l < 0) l = ends.push({}) - 1;
    b.lane = l; ends[l] = { ret: b.ret, to: to + 6 };
  }
  const head = 24, lh = Math.min(31, (H - head) / Math.max(1, ends.length)), tx = xOf(now);
  morph(box, html`${Array.from({ length: n }, (_, i) => { const d = new Date(first.getFullYear(), first.getMonth() + i, 1); return html`<span class="mo ${monthKey(d.getFullYear(), d.getMonth()) === today().slice(0, 7) ? 'now' : ''}" style="left:${(i * mw).toFixed(1)}px;width:${mw.toFixed(1)}px">${MONTHS[d.getMonth()][0]}</span>`; })}
${tx >= 0 && tx <= W ? html`<i class="nowline" style="left:${tx.toFixed(1)}px"></i>` : ''}
${items.map(b => html`<button class="band ${b.ret ? 'v' : 'y'} ${b.slot ? 'slot' : b.won ? '' : 'open'} ${b.pos}" data-key="${b.id || 'slot'}" style="left:${b.x.toFixed(1)}px;top:${(head + b.lane * lh).toFixed(1)}px;width:${b.w.toFixed(1)}px;height:${(lh - 6).toFixed(1)}px" ${b.slot ? raw(`data-act="close" data-kind="Retainer" data-start="${b.slot}"`) : raw(`data-act="deal" data-id="${b.id}"`)}><span>${b.name} <b>${b.amount}</b></span></button>`)}
${items.length ? '' : html`<p class="empty" style="position:absolute;top:34px;left:${(Math.max(0, tx) + 14).toFixed(0)}px">Noch nichts eingetragen</p>`}`);
}
// Der neue Abschluss läuft einmal von links nach rechts ein
export function celebrate(id) {
  const ease = getComputedStyle(document.documentElement).getPropertyValue('--e-smooth');
  $(`#year [data-key="${CSS.escape(id)}"]`)?.animate({ clipPath: ['inset(-4px 100% -4px 0)', 'inset(-4px -240px -4px 0)'] }, { duration: 1100, easing: ease, delay: 260, fill: 'backwards' });
}

// ── Als Nächstes und Aufgaben ────────────────────────────────
export function day() {
  const now = new Date(), ev = agenda().filter(e => e.end > now && !(e.allDay && dayDiff(e.start, now) > 0));
  const todos = [...S.todos].sort((a, b) => (a.status === 'erledigt') - (b.status === 'erledigt'));
  const list = ev.slice(0, todos.length ? 3 : 4);
  const when = e => (e.start <= now && !e.allDay ? 'jetzt' : dayDiff(now, e.start) <= 0 ? (e.allDay ? 'heute' : clockTime(e.start)) : `${dayDiff(now, e.start) < 7 ? DAYS[e.start.getDay()] : shortDate(e.start)}${e.allDay ? '' : ` ${clockTime(e.start)}`}`);
  morph($('#day'), html`
<div class="bar"><h2>Als Nächstes</h2><button class="round" data-act="cal" aria-label="Kalender öffnen">${icon('arrow', 18)}</button></div>
<div class="todos">${list.map(e => html`<div class="event ${e.start <= now && !e.allDay ? 'live' : ''}" data-key="${+e.start}${e.title}"><b>${cleanTitle(e.title)}</b><span>${when(e)}</span></div>`)}${list.length ? '' : S.calendar && !S.calendar.linked ? '' : html`<p class="empty" data-key="none">Nichts geplant.</p>`}${S.calendar && !S.calendar.linked ? html`<button class="start" data-key="link" data-act="status">${icon('calendar', 20)}<b>Google Kalender verbinden</b><span>Dann stehen hier deine Termine</span></button>` : ''}
${todos.map(t => html`<button class="todo ${t.status === 'erledigt' ? 'done' : ''}" data-key="${t.id}" data-act="todo" data-id="${t.id}" role="checkbox" aria-checked="${t.status === 'erledigt'}"><i>${icon('check', 13)}</i><span>${t.text}</span></button>`)}</div>
<form class="add" data-form="todo"><button aria-label="Aufgabe speichern">${icon('plus', 17)}</button><input name="task" placeholder="Neue Aufgabe" aria-label="Neue Aufgabe" maxlength="300" autocomplete="off" enterkeyhint="done"></form>`);
}
export const headerButtons = () => { $('#closeBtn').innerHTML = html`${icon('plus', 20)}<span>Abschluss</span>`; $('#briefBtn').innerHTML = icon('play', 22); };
export const businessAll = () => { revenue(); month(); calls(); deals(); clients(); year(); day(); };
