// Speicher des Dashboards: drei Notion-Datenbanken unter der Pipeline-Seite.
// Sie werden beim ersten Aufruf angelegt und lassen sich in Notion von Hand bearbeiten.
const crypto = require('crypto');
const { notion, queryAll, plain, rich, sameId } = require('./notion');

const PARENT = process.env.NOTION_COCKPIT_PARENT || '34b5f290ef7181d68ab4e00967e47bde';
// Vorschau-Deployments bekommen eigene Datenbanken und fassen die echten nie an
const SUFFIX = process.env.VERCEL_ENV === 'preview' ? ' (Vorschau)' : '';

const select = names => ({ select: { options: names.map(name => ({ name })) } });
const PHASES = ['Kontakt', 'Quali-Call', 'Angebot', 'Gewonnen', 'Verloren'];
const KINDS = ['Projekt', 'Retainer'];

const SCHEMA = {
  deals: {
    title: 'Cockpit Deals',
    properties: {
      Firma: { title: {} },
      Phase: select(PHASES),
      Art: select(KINDS),
      Betrag: { number: { format: 'euro' } },
      Start: { date: {} },
      Monate: { number: {} },
      'Abgeschlossen am': { date: {} },
      'Nächster Schritt': { rich_text: {} },
      Termin: { date: {} },
    },
  },
  days: {
    title: 'Cockpit Tage',
    properties: {
      Tag: { title: {} },
      Datum: { date: {} },
      Wählversuche: { number: {} },
      Gespräche: { number: {} },
      'Quali-Calls': { number: {} },
    },
  },
  vault: {
    title: 'Cockpit Einstellungen',
    properties: { Name: { title: {} }, Wert: { rich_text: {} }, Hinweis: { rich_text: {} } },
  },
};

let dbPromise = null;
function databases() {
  if (!dbPromise) dbPromise = findOrCreate().catch(e => { dbPromise = null; throw e; });
  return dbPromise;
}
async function findOrCreate() {
  const found = {};
  let cursor;
  do {
    const list = await notion(`blocks/${PARENT}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`);
    for (const b of list.results || []) if (b.type === 'child_database') found[b.child_database.title] = b.id;
    cursor = list.has_more ? list.next_cursor : null;
  } while (cursor);
  const ids = {};
  for (const [key, def] of Object.entries(SCHEMA)) {
    const title = def.title + SUFFIX;
    ids[key] = found[title] || (await notion('databases', {
      method: 'POST',
      body: {
        parent: { type: 'page_id', page_id: PARENT },
        title: [{ type: 'text', text: { content: title } }],
        properties: def.properties,
      },
    })).id;
  }
  return ids;
}

// ── Einstellungen (Name → Wert) ──────────────────────────────
const HINTS = {
  PIN: 'Mit dieser PIN meldest du ein Gerät an. Hier ändern meldet alle Geräte ab.',
  'Kalender-Link': 'Google Kalender → Einstellungen → dein Kalender → "Privatadresse im iCal-Format" hier einfügen.',
  Zieljahr: 'Jahr, auf das Maßband und Jahresplan zählen',
  Umsatzziel: 'Euro im Zieljahr',
  Untergrenze: 'Euro im Zieljahr',
  'Stretch-Ziel': 'Euro im Zieljahr',
  Zwischenziele: 'Stand in Euro am Ende von Q1; Q2; Q3; Q4',
  'Retainer-Plan': 'Startmonate der geplanten Retainer, z. B. 2030-04; 2030-07',
  'Retainer-Preis': 'Euro pro Monat, für die Planung',
  Projektpreis: 'Durchschnittlicher Projektwert in Euro, für die Planung',
  'Wählversuche pro Woche': 'Wochenziel',
  'Wählversuche pro Quali-Call': 'Erfahrungswert',
  'Quali-Calls pro Abschluss': 'Erfahrungswert',
};
let vaultCache = null;
async function vault({ fresh = false } = {}) {
  if (!fresh && vaultCache && Date.now() - vaultCache.at < 60_000) return vaultCache.rows;
  const { vault: db } = await databases();
  const rows = {};
  for (const p of await queryAll(db)) {
    const name = plain(p.properties.Name?.title).trim();
    if (name && !(name in rows)) rows[name] = { id: p.id, value: plain(p.properties.Wert?.rich_text) };
  }
  if (!rows.PIN?.value.trim()) {
    const pin = String(crypto.randomInt(10_000_000, 100_000_000));
    rows.PIN = { id: await writeVault(rows.PIN?.id, 'PIN', pin), value: pin };
  }
  for (const name of Object.keys(HINTS)) {
    if (!rows[name]) rows[name] = { id: await writeVault(null, name, ''), value: '' };
  }
  vaultCache = { at: Date.now(), rows };
  return rows;
}
async function writeVault(id, name, value) {
  const { vault: db } = await databases();
  const properties = { Name: { title: rich(name) }, Wert: { rich_text: rich(value) } };
  if (!id && HINTS[name]) properties.Hinweis = { rich_text: rich(HINTS[name]) };
  const page = id
    ? await notion(`pages/${id}`, { method: 'PATCH', body: { properties } })
    : await notion('pages', { method: 'POST', body: { parent: { database_id: db }, properties } });
  return page.id;
}
async function setVault(name, value) {
  const rows = await vault({ fresh: true });
  const id = await writeVault(rows[name]?.id, name, value);
  rows[name] = { id, value };
}

// Ziele und Kalender-Link aus dem Dashboard. Leere Felder leeren den Eintrag.
const WHOLE = { year: ['Zieljahr', 2020, 2100], goal: ['Umsatzziel', 0, 1e8], floor: ['Untergrenze', 0, 1e8], stretch: ['Stretch-Ziel', 0, 1e8], retainerPrice: ['Retainer-Preis', 0, 1e7], projectPrice: ['Projektpreis', 0, 1e7], dialsPerWeek: ['Wählversuche pro Woche', 0, 10000], dialsPerQuali: ['Wählversuche pro Quali-Call', 0, 10000] };
async function patchSettings(input) {
  const bad = msg => { throw Object.assign(new Error(msg), { status: 400 }); };
  const out = {};
  const number = (name, v, min, max, whole = true) => {
    if (v === null || v === '') return '';
    const n = Number(v);
    if (!Number.isFinite(n) || n < min || n > max || (whole && !Number.isInteger(n))) bad(`${name}: ungültige Zahl`);
    return String(n).replace('.', ',');
  };
  for (const [k, [name, min, max]] of Object.entries(WHOLE)) if (k in input) out[name] = number(name, input[k], min, max);
  if ('qualisPerDeal' in input) out['Quali-Calls pro Abschluss'] = number('Quali-Calls pro Abschluss', input.qualisPerDeal, 0, 1000, false);
  if ('marks' in input) {
    const m = [].concat(input.marks || []);
    if (m.length && m.length !== 4) bad('Zwischenziele: alle vier Quartale ausfüllen');
    out.Zwischenziele = m.map(v => number('Zwischenziele', v, 1, 1e8) || bad('Zwischenziele: alle vier Quartale ausfüllen')).join('; ');
  }
  if ('retainerPlan' in input) {
    const m = [].concat(input.retainerPlan || []);
    if (m.length > 6 || m.some(v => !/^\d{4}-(0[1-9]|1[0-2])$/.test(v))) bad('Retainer-Plan: ungültiger Monat');
    out['Retainer-Plan'] = m.sort().join('; ');
  }
  if ('calendarLink' in input) {
    const link = String(input.calendarLink || '').trim().replace(/^webcal:/, 'https:');
    if (link && (link.length > 600 || !/^https:\/\/calendar\.google\.com\/calendar\/ical\/\S+\.ics$/.test(link))) bad('Das ist nicht die Privatadresse im iCal-Format. Sie beginnt mit https://calendar.google.com/calendar/ical/ und endet auf .ics.');
    out['Kalender-Link'] = link;
  }
  const rows = await vault({ fresh: true });
  for (const [name, value] of Object.entries(out)) if (rows[name]?.value !== value) rows[name] = { id: await writeVault(rows[name]?.id, name, value), value };
  return settings();
}

const num = (rows, name, fallback) => {
  const raw = (rows[name]?.value || '').replace(/[^\d.,-]/g, '');
  if (!raw) return fallback;
  const n = Number(raw.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
};
const list = (rows, name) => (rows[name]?.value || '').split(/[;\n]/).map(s => s.trim()).filter(Boolean);

async function settings() {
  const rows = await vault();
  const goal = num(rows, 'Umsatzziel', 0);
  const marks = list(rows, 'Zwischenziele').map(s => Number(s.replace(/\D/g, ''))).filter(Boolean);
  return {
    year: num(rows, 'Zieljahr', new Date().getFullYear()),
    goal,
    floor: num(rows, 'Untergrenze', 0),
    stretch: num(rows, 'Stretch-Ziel', 0),
    marks: marks.length === 4 ? marks : [0.25, 0.5, 0.75, 1].map(f => Math.round(goal * f)),
    retainerPlan: list(rows, 'Retainer-Plan').filter(s => /^\d{4}-\d{2}$/.test(s)),
    retainerPrice: num(rows, 'Retainer-Preis', 0),
    projectPrice: num(rows, 'Projektpreis', 0),
    dialsPerWeek: num(rows, 'Wählversuche pro Woche', 0),
    dialsPerQuali: num(rows, 'Wählversuche pro Quali-Call', 0),
    qualisPerDeal: num(rows, 'Quali-Calls pro Abschluss', 0),
    calendarLinked: Boolean(rows['Kalender-Link']?.value.trim()),
  };
}

// ── Deals ────────────────────────────────────────────────────
const day = v => (v ? String(v).slice(0, 10) : null);
function mapDeal(p) {
  const x = p.properties;
  return {
    id: p.id,
    name: plain(x.Firma?.title).trim() || 'Ohne Namen',
    phase: x.Phase?.select?.name || 'Kontakt',
    kind: x.Art?.select?.name || 'Projekt',
    amount: x.Betrag?.number ?? null,
    start: day(x.Start?.date?.start),
    months: x.Monate?.number ?? null,
    closedAt: day(x['Abgeschlossen am']?.date?.start),
    next: plain(x['Nächster Schritt']?.rich_text).trim(),
    due: x.Termin?.date?.start || null,
  };
}
const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;
function dealProps(d) {
  const bad = msg => { throw Object.assign(new Error(msg), { status: 400 }); };
  const p = {};
  const dateProp = v => { if (v && !DATE.test(v)) bad('Ungültiges Datum'); return { date: v ? { start: v } : null }; };
  const numProp = (v, max) => {
    if (v === null || v === '') return { number: null };
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > max) bad('Ungültige Zahl');
    return { number: n };
  };
  if ('name' in d) { const n = String(d.name || '').trim().slice(0, 120); if (!n) bad('Der Firmenname fehlt'); p.Firma = { title: rich(n) }; }
  if ('phase' in d) { if (!PHASES.includes(d.phase)) bad('Unbekannte Phase'); p.Phase = { select: { name: d.phase } }; }
  if ('kind' in d) { if (!KINDS.includes(d.kind)) bad('Unbekannte Art'); p.Art = { select: { name: d.kind } }; }
  if ('amount' in d) p.Betrag = numProp(d.amount, 10_000_000);
  if ('months' in d) p.Monate = numProp(d.months, 120);
  if ('start' in d) p.Start = dateProp(d.start);
  if ('closedAt' in d) p['Abgeschlossen am'] = dateProp(d.closedAt);
  if ('due' in d) p.Termin = dateProp(d.due);
  if ('next' in d) p['Nächster Schritt'] = { rich_text: rich(String(d.next || '').slice(0, 400)) };
  return p;
}
async function listDeals() {
  const { deals } = await databases();
  return (await queryAll(deals)).map(mapDeal);
}
async function createDeal(d) {
  const { deals } = await databases();
  const properties = dealProps({ phase: 'Kontakt', kind: 'Projekt', ...d, name: d.name });
  return mapDeal(await notion('pages', { method: 'POST', body: { parent: { database_id: deals }, properties } }));
}
// Nur Seiten aus der eigenen Datenbank dürfen geändert werden
async function assertIn(pageId, dbId) {
  if (!/^[0-9a-f-]{32,36}$/i.test(String(pageId))) throw Object.assign(new Error('Ungültige ID'), { status: 400 });
  const page = await notion(`pages/${pageId}`);
  if (!sameId(page.parent?.database_id, dbId)) throw Object.assign(new Error('Eintrag gehört nicht zum Dashboard'), { status: 403 });
}
async function updateDeal(id, d) {
  const { deals } = await databases();
  const properties = dealProps(d);
  await assertIn(id, deals);
  return mapDeal(await notion(`pages/${id}`, { method: 'PATCH', body: { properties } }));
}
async function archiveDeal(id) {
  const { deals } = await databases();
  await assertIn(id, deals);
  await notion(`pages/${id}`, { method: 'PATCH', body: { archived: true } });
}

// ── Tageszähler ──────────────────────────────────────────────
const COUNTERS = { dials: 'Wählversuche', talks: 'Gespräche', qualis: 'Quali-Calls' };
const mapDay = p => ({
  date: plain(p.properties.Tag?.title).trim(),
  ...Object.fromEntries(Object.entries(COUNTERS).map(([k, n]) => [k, p.properties[n]?.number || 0])),
});
async function listDays(since) {
  const { days } = await databases();
  const rows = (await queryAll(days, { filter: { property: 'Datum', date: { on_or_after: since } } })).map(mapDay);
  return rows.filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date)).sort((a, b) => a.date.localeCompare(b.date));
}
const seenOps = new Set();
let dayChain = Promise.resolve();
function addToDay(args) {
  const run = dayChain.then(() => addToDayNow(args));
  dayChain = run.catch(() => {});
  return run;
}
async function addToDayNow({ date, add, op }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) throw Object.assign(new Error('Ungültiges Datum'), { status: 400 });
  const { days } = await databases();
  const [page] = (await notion(`databases/${days}/query`, {
    method: 'POST', body: { page_size: 1, filter: { property: 'Tag', title: { equals: date } } },
  })).results;
  const cur = page ? mapDay(page) : { date, dials: 0, talks: 0, qualis: 0 };
  if (op && seenOps.has(op)) return cur; // Wiederholung nach Netzfehler
  const next = { ...cur };
  for (const k of Object.keys(COUNTERS)) {
    const inc = Math.trunc(Number(add?.[k]) || 0);
    next[k] = Math.max(0, cur[k] + Math.max(-500, Math.min(500, inc)));
  }
  const properties = Object.fromEntries(Object.entries(COUNTERS).map(([k, n]) => [n, { number: next[k] }]));
  if (page) await notion(`pages/${page.id}`, { method: 'PATCH', body: { properties } });
  else await notion('pages', {
    method: 'POST',
    body: { parent: { database_id: days }, properties: { Tag: { title: rich(date) }, Datum: { date: { start: date } }, ...properties } },
  });
  if (op) { seenOps.add(op); if (seenOps.size > 500) seenOps.delete(seenOps.values().next().value); }
  return next;
}

// ── Privates (Gewohnheiten, Italienisch, Geburtsdatum) ───────
// In Notion kompakt abgelegt, damit das Feld über Jahre klein bleibt:
// Gewohnheiten je Monat als Bitmaske der Tage, Italienisch je Monat als Minutenliste.
function pack({ habits = {}, italian = {}, birth }) {
  const h = {}, it = {};
  for (const [name, days] of Object.entries(habits)) {
    h[name] = {};
    for (const d of days) { const m = d.slice(0, 7); h[name][m] = (h[name][m] || 0) + 2 ** (Number(d.slice(8)) - 1); }
  }
  for (const [d, min] of Object.entries(italian)) (it[d.slice(0, 7)] ||= [])[Number(d.slice(8)) - 1] = min;
  return JSON.stringify({ v: 1, birth, h, it: Object.fromEntries(Object.entries(it).map(([m, a]) => [m, Array.from(a, x => x || '').join(',')])) });
}
function unpack(text) {
  if (!text.trim()) return { habits: {}, italian: {} };
  const { birth, h = {}, it = {} } = JSON.parse(text);
  const pad = n => String(n).padStart(2, '0');
  const habits = {}, italian = {};
  for (const [name, months] of Object.entries(h)) {
    habits[name] = Object.entries(months).flatMap(([m, mask]) => Array.from({ length: 31 }, (_, i) => i).filter(i => Math.floor(mask / 2 ** i) % 2).map(i => `${m}-${pad(i + 1)}`)).sort();
  }
  for (const [m, a] of Object.entries(it)) a.split(',').forEach((x, i) => { if (x) italian[`${m}-${pad(i + 1)}`] = Number(x); });
  return { birth, habits, italian };
}
// Unlesbarer Inhalt wirft einen Fehler, damit er nie still überschrieben wird
async function readPrivate(fresh) {
  const rows = await vault({ fresh });
  try { return unpack(rows.Privat?.value || ''); }
  catch { throw new Error('Der Eintrag "Privat" in Notion ist beschädigt'); }
}
let privChain = Promise.resolve();
function patchPrivate(patch) {
  const run = privChain.then(() => patchPrivateNow(patch));
  privChain = run.catch(() => {});
  return run;
}
const isDay = k => /^\d{4}-\d{2}-\d{2}$/.test(k);
async function patchPrivateNow({ habits, italian, birth, onlyMissing }) {
  const cur = await readPrivate(true);
  cur.habits ||= {}; cur.italian ||= {};
  for (const [h, days] of Object.entries(habits || {})) {
    if (!/^[a-z]{2,20}$/.test(h)) continue;
    const set = new Set(cur.habits[h] || []);
    for (const [d, on] of Object.entries(days || {})) if (isDay(d)) { if (on) set.add(d); else if (!onlyMissing) set.delete(d); }
    cur.habits[h] = [...set].sort();
  }
  for (const [d, min] of Object.entries(italian || {})) {
    if (!isDay(d) || (onlyMissing && d in cur.italian)) continue;
    const m = Math.max(0, Math.min(1440, Math.round(Number(min) || 0)));
    if (m) cur.italian[d] = m; else delete cur.italian[d];
  }
  if (birth && isDay(birth) && !(onlyMissing && cur.birth)) cur.birth = birth;
  await setVault('Privat', pack(cur));
  return cur;
}

module.exports = {
  databases, vault, settings, patchSettings, listDeals, createDeal, updateDeal, archiveDeal, listDays, addToDay,
  readPrivate, patchPrivate, pack, unpack, assertIn, PHASES, KINDS,
};
