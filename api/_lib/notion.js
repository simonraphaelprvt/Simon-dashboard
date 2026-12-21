// Dünner Notion-Client. NOTION_API_BASE nur für lokale Entwicklung (dev/server.mjs).
const BASE = process.env.NOTION_API_BASE || 'https://api.notion.com/v1';
const VERSION = '2022-06-28';

async function notion(path, { method = 'GET', body } = {}) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`${BASE}/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
        'Notion-Version': VERSION,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    // Notion drosselt bei rund 3 Anfragen pro Sekunde
    if (r.status === 429 && attempt < 3) {
      const wait = Math.min(Number(r.headers.get('retry-after')) || 1, 4);
      await new Promise(res => setTimeout(res, wait * 1000));
      continue;
    }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.message || `Notion HTTP ${r.status}`), { status: r.status, code: data.code });
    return data;
  }
}

async function queryAll(dbId, body = {}, maxPages = 10) {
  const out = [];
  let cursor;
  for (let i = 0; i < maxPages; i++) {
    const d = await notion(`databases/${dbId}/query`, {
      method: 'POST',
      body: { page_size: 100, ...body, ...(cursor ? { start_cursor: cursor } : {}) },
    });
    out.push(...(d.results || []));
    if (!d.has_more) break;
    cursor = d.next_cursor;
  }
  return out;
}

const plain = arr => (arr || []).map(t => t.plain_text ?? t.text?.content ?? '').join('');
// Notion erlaubt 2000 Zeichen pro Textstück
const rich = str => (String(str ?? '').match(/[\s\S]{1,1900}/g) || []).map(content => ({ type: 'text', text: { content } }));
const sameId = (a, b) => String(a || '').replace(/-/g, '') === String(b || '').replace(/-/g, '');

module.exports = { notion, queryAll, plain, rich, sameId };
