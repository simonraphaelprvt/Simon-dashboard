// LinkedIn CRM (Notion): zählt Firmen je Stage. Braucht die Freigabe für "Simons Dashboard".
const { route } = require('./_lib/http');
const { queryAll } = require('./_lib/notion');

const DB = process.env.NOTION_CRM_DB || '428b3696c0fd815e856fed840474ccfc';
let cache = null;

module.exports = route({
  GET: async () => {
    if (cache && Date.now() - cache.at < 5 * 60_000) return cache.data;
    try {
      const rows = await queryAll(DB);
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' });
      const stages = {};
      let due = 0;
      for (const p of rows) {
        const s = p.properties.Stage?.status?.name || 'Ohne Stage';
        stages[s] = (stages[s] || 0) + 1;
        const d = p.properties['Nächster Schritt']?.date?.start;
        if (d && d.slice(0, 10) <= today && s !== 'Kein Interesse' && s !== 'Quali-Call gesetzt') due++;
      }
      cache = { at: Date.now(), data: { linked: true, total: rows.length, due, stages } };
      return cache.data;
    } catch (e) {
      if (e.status === 404) return { linked: false };
      throw e;
    }
  },
});
