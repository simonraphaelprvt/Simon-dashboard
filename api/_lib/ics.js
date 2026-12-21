// Kleiner iCal-Leser: Termine in einem Zeitfenster, inklusive Serien und Ausnahmen
const TZ = 'Europe/Berlin';
const DAY = 86400_000;
const fmtCache = {};
function offsetAt(ms, tz) {
  let f;
  try {
    f = fmtCache[tz] ||= new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  } catch { return offsetAt(ms, TZ); }
  const p = Object.fromEntries(f.formatToParts(ms).map(x => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
// Wanduhrzeit (als UTC-Zahl geschrieben) → echter Zeitpunkt
const toInstant = (wall, tz) => { const a = wall - offsetAt(wall, tz); return wall - offsetAt(a, tz); };

function parseDate(value, params) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(value);
  if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  if (!m[4]) return { wall, allDay: true, tz: null };
  if (m[7]) return { wall: wall + offsetAt(wall, TZ), allDay: false, tz: TZ };
  return { wall, allDay: false, tz: params.TZID || TZ };
}
const instant = d => (d.allDay ? d.wall : toInstant(d.wall, d.tz));
const unescape = s => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();

function parse(text) {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const events = [];
  let ev = null, depth = 0;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { ev = { exdates: [] }; depth = 0; continue; }
    if (line === 'END:VEVENT') { if (ev?.start) events.push(ev); ev = null; continue; }
    if (!ev) continue;
    if (line.startsWith('BEGIN:')) { depth++; continue; }
    if (line.startsWith('END:')) { depth--; continue; }
    if (depth) continue; // Erinnerungen überspringen
    const m = /^([A-Z-]+)((?:;[^:;=]+=(?:"[^"]*"|[^:;]*))*):(.*)$/.exec(line);
    if (!m) continue;
    const params = Object.fromEntries((m[2].match(/;[^:;=]+=(?:"[^"]*"|[^:;]*)/g) || []).map(s => { const i = s.indexOf('='); return [s.slice(1, i), s.slice(i + 1).replace(/"/g, '')]; }));
    const v = m[3];
    if (m[1] === 'DTSTART') ev.start = parseDate(v, params);
    else if (m[1] === 'DTEND') ev.end = parseDate(v, params);
    else if (m[1] === 'SUMMARY') ev.title = unescape(v);
    else if (m[1] === 'LOCATION') ev.location = unescape(v);
    else if (m[1] === 'UID') ev.uid = v;
    else if (m[1] === 'STATUS') ev.status = v;
    else if (m[1] === 'RRULE') ev.rule = Object.fromEntries(v.split(';').map(s => s.split('=')));
    else if (m[1] === 'EXDATE') ev.exdates.push(...v.split(',').map(x => parseDate(x, params)).filter(Boolean));
    else if (m[1] === 'RECURRENCE-ID') ev.recurrence = parseDate(v, params);
  }
  return events;
}

const WD = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
function* occurrences(ev, untilWall) {
  const { rule, start } = ev;
  const s = new Date(start.wall);
  const time = start.wall % DAY;
  const step = Math.max(1, Number(rule.INTERVAL) || 1);
  const count = Number(rule.COUNT) || Infinity;
  let limit = untilWall;
  if (rule.UNTIL) {
    const u = parseDate(rule.UNTIL, { TZID: start.tz });
    if (u) limit = Math.min(limit, u.allDay ? u.wall + DAY - 1 : u.wall);
  }
  const byday = (rule.BYDAY || '').split(',').filter(Boolean).map(x => { const m = /^([+-]?\d+)?([A-Z]{2})$/.exec(x); return m && { n: Number(m[1]) || 0, wd: WD[m[2]] }; }).filter(Boolean);
  const bymonthday = (rule.BYMONTHDAY || '').split(',').filter(Boolean).map(Number);
  const bymonth = (rule.BYMONTH || '').split(',').filter(Boolean).map(Number);
  let n = 0;
  const y0 = s.getUTCFullYear(), m0 = s.getUTCMonth(), d0 = s.getUTCDate();
  const monthDays = (y, m) => {
    const len = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    if (bymonthday.length) return bymonthday.map(d => (d < 0 ? len + d + 1 : d)).filter(d => d >= 1 && d <= len);
    if (byday.length) {
      const out = [];
      for (const { n: nth, wd } of byday) {
        const hits = [];
        for (let d = 1; d <= len; d++) if (new Date(Date.UTC(y, m, d)).getUTCDay() === wd) hits.push(d);
        if (!nth) out.push(...hits); else { const h = hits[nth > 0 ? nth - 1 : hits.length + nth]; if (h) out.push(h); }
      }
      return out;
    }
    return d0 <= len ? [d0] : [];
  };
  for (let i = 0; i < 20000; i++) {
    let set = [], floor;
    if (rule.FREQ === 'DAILY') {
      floor = Date.UTC(y0, m0, d0 + i * step);
      const wd = new Date(floor).getUTCDay();
      if (!byday.length || byday.some(b => b.wd === wd)) set = [floor];
    } else if (rule.FREQ === 'WEEKLY') {
      const monday = Date.UTC(y0, m0, d0 - ((s.getUTCDay() + 6) % 7) + i * step * 7);
      floor = monday;
      set = (byday.length ? byday.map(b => b.wd) : [s.getUTCDay()]).map(wd => monday + ((wd + 6) % 7) * DAY);
    } else if (rule.FREQ === 'MONTHLY') {
      const base = new Date(Date.UTC(y0, m0 + i * step, 1));
      floor = base.getTime();
      set = monthDays(base.getUTCFullYear(), base.getUTCMonth()).map(d => Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), d));
    } else if (rule.FREQ === 'YEARLY') {
      const y = y0 + i * step;
      floor = Date.UTC(y, 0, 1);
      for (const m of bymonth.length ? bymonth.map(x => x - 1) : [m0]) for (const d of monthDays(y, m)) set.push(Date.UTC(y, m, d));
    } else { yield start.wall; return; }
    if (floor > limit) return;
    for (const d of set.sort((a, b) => a - b)) {
      const wall = d + time;
      if (wall < start.wall) continue;
      if (bymonth.length && !bymonth.includes(new Date(d).getUTCMonth() + 1)) continue;
      if (wall > limit || ++n > count) return;
      yield wall;
    }
  }
}

function eventsBetween(text, from, to) {
  const all = parse(text);
  const moved = new Set(all.filter(e => e.recurrence).map(e => `${e.uid}|${instant(e.recurrence)}`));
  const out = [];
  for (const ev of all) {
    if (ev.status === 'CANCELLED') continue;
    const length = ev.end ? ev.end.wall - ev.start.wall : ev.start.allDay ? DAY : 0;
    const push = wall => {
      const start = instant({ ...ev.start, wall });
      const end = instant({ ...ev.start, wall: wall + length });
      if (end <= from && !(length === 0 && start >= from)) return;
      if (start >= to) return;
      const iso = ms => (ev.start.allDay ? new Date(ms).toISOString().slice(0, 10) : new Date(ms).toISOString());
      out.push({ title: ev.title || 'Ohne Titel', location: ev.location || '', allDay: ev.start.allDay, start: iso(start), end: iso(end) });
    };
    if (ev.rule && !ev.recurrence) {
      const skip = new Set(ev.exdates.map(instant));
      for (const wall of occurrences(ev, to + DAY)) {
        const at = instant({ ...ev.start, wall });
        if (skip.has(at) || moved.has(`${ev.uid}|${at}`)) continue;
        push(wall);
      }
    } else push(ev.start.wall);
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
module.exports = { eventsBetween };
