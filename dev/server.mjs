// Lokale Entwicklung ohne Vercel und ohne echte Daten:
//   node dev/server.mjs   →  http://localhost:4790   (PIN 12345678)
// Bildet Notion im Speicher nach. Alle Firmen und Zahlen hier sind erfunden.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 4790;
process.env.NOTION_TOKEN = 'dev';
process.env.NOTION_API_BASE = `http://localhost:${PORT}/notion`;
const require = createRequire(import.meta.url);

// ── Notion im Speicher ───────────────────────────────────────
const dbs = new Map(), pages = new Map();
const plainify = props => {
  const out = structuredClone(props);
  for (const p of Object.values(out)) for (const k of ['title', 'rich_text']) if (Array.isArray(p[k])) p[k].forEach(t => { t.plain_text = t.text.content; });
  return out;
};
function notionApi(method, url, body) {
  const [res, id, sub] = url.pathname.replace('/notion/', '').split('/');
  if (res === 'blocks') return { results: [...dbs.values()].map(d => ({ id: d.id, type: 'child_database', child_database: { title: d.title } })), has_more: false };
  if (res === 'databases' && !id) { const d = { id: crypto.randomUUID(), title: body.title[0].text.content }; dbs.set(d.id, d); return d; }
  if (res === 'databases' && sub === 'query') {
    if (!dbs.has(id)) throw Object.assign(new Error('nicht freigegeben'), { status: 404 });
    let rows = [...pages.values()].filter(p => p.parent.database_id === id && !p.archived);
    const f = body?.filter;
    if (f?.title) rows = rows.filter(p => p.properties[f.property].title.map(t => t.plain_text).join('') === f.title.equals);
    if (f?.date) rows = rows.filter(p => p.properties[f.property].date?.start >= f.date.on_or_after);
    return { results: rows, has_more: false };
  }
  if (res === 'pages' && !id) {
    if (!dbs.has(body.parent.database_id)) throw Object.assign(new Error('DB fehlt'), { status: 404 });
    const now = new Date().toISOString();
    const p = { id: crypto.randomUUID(), parent: body.parent, properties: plainify(body.properties), created_time: now, last_edited_time: now };
    pages.set(p.id, p); return p;
  }
  const p = pages.get(id);
  if (!p) throw Object.assign(new Error('Seite fehlt'), { status: 404 });
  if (method === 'PATCH') { Object.assign(p.properties, plainify(body.properties || {})); if (body.archived) p.archived = true; p.last_edited_time = new Date().toISOString(); }
  return p;
}

// ── Erfundene Beispieldaten ──────────────────────────────────
const iso = d => d.toLocaleDateString('en-CA');
const shift = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
async function seed() {
  const store = require('../api/_lib/store.js');
  const { vault: v } = await store.databases();
  const year = Number(process.env.DEV_YEAR) || new Date().getFullYear() + 1;
  const set = { PIN: '12345678', Zieljahr: year, Umsatzziel: '50.000', Untergrenze: '30.000', 'Stretch-Ziel': '70.000', Zwischenziele: '10.000; 22.000; 36.000; 50.000', 'Retainer-Plan': `${year}-03; ${year}-06; ${year}-09`, 'Retainer-Preis': '1.500', Projektpreis: '2.000', 'Wählversuche pro Woche': 50, 'Wählversuche pro Quali-Call': 25, 'Quali-Calls pro Abschluss': 3 };
  for (const [k, val] of Object.entries(set)) {
    const properties = { Name: { title: [{ text: { content: k } }] }, Wert: { rich_text: [{ text: { content: String(val) } }] } };
    notionApi('POST', new URL('http://x/notion/pages'), { parent: { database_id: v }, properties });
  }
  if (process.env.DEV_EMPTY) return;
  const deals = [
    { name: 'Nordlicht Pumpen', phase: 'Gewonnen', kind: 'Projekt', amount: 1700, start: iso(shift(-12)), closedAt: iso(shift(-40)), next: 'Abnahme besprechen', due: iso(shift(20)) },
    { name: 'Hagedorn Anlagenbau', phase: 'Gewonnen', kind: 'Projekt', amount: 2300, start: `${year}-01-28`, closedAt: iso(shift(-20)), next: 'Drehtag', due: iso(shift(36)) },
    { name: 'Kranz & Vogt', phase: 'Angebot', kind: 'Projekt', amount: 2000, start: `${year}-02-01`, next: 'Rückmeldung zum Angebot', due: iso(shift(15)) },
    { name: 'Weserwerk', phase: 'Quali-Call', kind: 'Projekt', amount: null, start: `${year}-03-01`, next: 'Online-Termin mit Geschäftsleitung', due: `${iso(shift(34))}T10:00:00+01:00` },
    { name: 'Nordlicht Pumpen', phase: 'Kontakt', kind: 'Retainer', amount: 1500, start: `${year}-04-01`, months: 9, next: 'Monatsformat vorstellen', due: iso(shift(20)) },
    { name: 'Tellmann Hydraulik', phase: 'Quali-Call', kind: 'Projekt', amount: null, next: 'Nachfassen', due: iso(shift(28)) },
  ];
  for (const d of deals) await store.createDeal(d);
  for (let i = 60; i >= 1; i--) {
    const d = shift(-i); if ([0, 6].includes(d.getDay()) || i % 7 === 3) continue;
    await store.addToDay({ date: iso(d), add: { dials: (i * 7) % 17, talks: i % 4, qualis: i === 9 || i === 31 ? 1 : 0 } });
  }
  const habits = {}, italian = {};
  for (const [h, mod] of [['gym', 3], ['ita', 5], ['nodoom', 7], ['kreatin', 11]]) { habits[h] = {}; for (let i = 60; i >= 1; i--) if (i % mod) habits[h][iso(shift(-i))] = true; }
  for (let i = 200; i >= 1; i--) if (i % 3) italian[iso(shift(-i))] = (i * 13) % 45;
  await store.patchPrivate({ habits, italian });
}
const pad = d => d.toISOString().replace(/[-:]|\.\d+/g, '');
const ics = () => {
  const at = (n, h, m = 0) => { const d = shift(n); d.setHours(h, m, 0, 0); return pad(d); };
  const day = n => iso(shift(n)).replace(/-/g, '');
  const ev = (...l) => ['BEGIN:VEVENT', ...l, 'END:VEVENT'].join('\r\n');
  return ['BEGIN:VCALENDAR',
    ev('UID:1', `DTSTART:${at(0, 23, 30)}`, `DTEND:${at(0, 23, 55)}`, 'SUMMARY:🎬 Clip aufnehmen'),
    ev('UID:2', `DTSTART;TZID=Europe/Berlin:${day(-14)}T090000`, `DTEND;TZID=Europe/Berlin:${day(-14)}T103000`, 'RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR', 'SUMMARY:📞 Call-Block Maschinenbau'),
    ev('UID:3', `DTSTART:${at(1, 14)}`, `DTEND:${at(1, 16)}`, 'SUMMARY:🎯 Schnitt Ausbildungsfilm mit sehr langem Titel zum Testen'),
    ev('UID:4', `DTSTART;VALUE=DATE:${day(2)}`, `DTEND;VALUE=DATE:${day(5)}`, 'SUMMARY:Familie'),
    ev('UID:5', `DTSTART:${at(2, 11)}`, `DTEND:${at(2, 12)}`, 'SUMMARY:Angebot fertig machen'),
    ev('UID:7', `DTSTART:${at(8, 9)}`, `DTEND:${at(8, 16)}`, 'SUMMARY:🎬 Drehtag Hagedorn Anlagenbau'),
    ev('UID:6', `DTSTART:${at(3, 18)}`, `DTEND:${at(3, 19)}`, 'SUMMARY:Training'),
    'END:VCALENDAR'].join('\r\n');
};
const fixtures = {
  finance: () => {
    const cash = {}, billed = {}; const now = new Date();
    [900, 250, 0, 120, 260, 280, 1040, 0, 0, 340, 790, 250].forEach((v, i) => { const k = iso(new Date(now.getFullYear(), now.getMonth() - 11 + i, 15)).slice(0, 7); cash[k] = v; billed[k] = Math.round(v * (i % 3 ? 1 : 1.4)); });
    const y = now.getFullYear();
    return { cash, billed, customers: { [`${y}|Beispiel Studio`]: 2600, [`${y}|Hagedorn Anlagenbau`]: 1040, [`${y}|Nordlicht Pumpen`]: 540 }, open: [{ number: 'R-14', customer: 'Nordlicht Pumpen', balance: 1190, due: iso(shift(6)), late: false }], daysToPay: 11 };
  },
  calendar: () => process.env.DEV_EMPTY ? { linked: false, events: [] } : { linked: true, events: require('../api/_lib/ics.js').eventsBetween(ics(), Date.now() - 100 * 86400_000, Date.now() + 400 * 86400_000) },
  crm: () => process.env.DEV_EMPTY ? { linked: false } : { linked: true, total: 120, due: 7, stages: { 'Zu recherchieren': 18, 'Anfrage gesendet': 70, Vernetzt: 14, 'Nachricht gesendet': 12, Angerufen: 4, 'Quali-Call gesetzt': 2 } },
  speak: () => { throw Object.assign(new Error('lokal keine Sprachausgabe'), { status: 502 }); },
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let raw = ''; for await (const c of req) raw += c;
  let body; try { body = raw ? JSON.parse(raw) : undefined; } catch { body = raw; }
  const json = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
  try {
    if (url.pathname.startsWith('/notion/')) { try { return json(200, notionApi(req.method, url, body)); } catch (e) { return json(e.status || 500, { message: e.message }); } }
    if (url.pathname.startsWith('/api/')) {
      const name = url.pathname.slice(5);
      if (!/^[a-z]+$/.test(name)) return json(404, {});
      res.status = c => { res.statusCode = c; return res; };
      res.json = d => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(d)); return res; };
      req.query = Object.fromEntries(url.searchParams); req.body = body;
      if (fixtures[name]) return await require('../api/_lib/http.js').route({ GET: async () => fixtures[name](), POST: async () => fixtures[name]() })(req, res);
      return await require(`../api/${name}.js`)(req, res);
    }
    const file = path.normalize(path.join(ROOT, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
    if (!file.startsWith(ROOT) || file.includes('/.') ) return json(404, {});
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch (e) { if (!res.headersSent) json(e.code === 'ENOENT' ? 404 : 500, { error: e.message }); else res.end(); }
});
server.listen(PORT, async () => { await seed(); console.log(`bereit: http://localhost:${PORT}`); });
