// Termine aus dem privaten iCal-Link, der in Notion unter "Kalender-Link" steht
const { route } = require('./_lib/http');
const { vault } = require('./_lib/store');
const { eventsBetween } = require('./_lib/ics');

let cache = null;

module.exports = route({
  GET: async () => {
    const link = (await vault())['Kalender-Link']?.value.trim().replace(/^webcal:/, 'https:') || '';
    if (!link) return { linked: false, events: [] };
    if (!/^https:\/\//.test(link)) return { linked: false, events: [], error: 'Der Kalender-Link in Notion ist kein https-Link.' };
    if (cache && cache.link === link && Date.now() - cache.at < 4 * 60_000) return cache.data;
    const r = await fetch(link, { redirect: 'follow' });
    const text = r.ok ? await r.text() : '';
    if (!text.startsWith('BEGIN:VCALENDAR')) {
      return { linked: false, events: [], error: `Der Kalender-Link antwortet nicht (HTTP ${r.status}). Bitte in Notion prüfen.` };
    }
    const now = Date.now();
    const data = { linked: true, events: eventsBetween(text, now - 100 * 86400_000, now + 400 * 86400_000).slice(0, 4000) };
    cache = { link, at: now, data };
    return data;
  },
});
