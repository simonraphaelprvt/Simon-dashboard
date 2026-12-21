// Zoho Invoice: Zahlungen und Rechnungen, serverseitig zusammengefasst
const { route } = require('./_lib/http');

// TODO Sicherheit: Token in Zoho erneuern, als ZOHO_REFRESH_TOKEN in Vercel hinterlegen, Fallback löschen
const REFRESH = process.env.ZOHO_REFRESH_TOKEN || '1000.bf7833bfd64c8ff7f575ec649354e23c.568fa254b774f92d3f321e1128881cd6';
const ORG = process.env.ZOHO_ORG_ID || '20108471590';
const BASE = 'https://invoice.zoho.eu/api/v3';

let token = null;
let cache = null;

async function accessToken() {
  if (token && Date.now() < token.until) return token.value;
  const r = await fetch('https://accounts.zoho.eu/oauth/v2/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'refresh_token', refresh_token: REFRESH,
      client_id: process.env.ZOHO_CLIENT_ID || '', client_secret: process.env.ZOHO_CLIENT_SECRET || '',
    }),
  });
  const d = await r.json().catch(() => ({}));
  if (!d.access_token) throw new Error(`Zoho-Anmeldung fehlgeschlagen (${d.error || r.status})`);
  token = { value: d.access_token, until: Date.now() + (d.expires_in || 3600) * 1000 - 120_000 };
  return token.value;
}
async function pull(resource) {
  const headers = { Authorization: `Zoho-oauthtoken ${await accessToken()}`, 'X-com-zoho-invoice-organizationid': ORG };
  const out = [];
  for (let page = 1; page <= 5; page++) {
    const r = await fetch(`${BASE}/${resource}?per_page=200&page=${page}`, { headers });
    if (!r.ok) throw new Error(`Zoho ${resource}: HTTP ${r.status}`);
    const d = await r.json();
    out.push(...(d[resource] || []));
    if (!d.page_context?.has_more_page) break;
  }
  return out;
}
const num = v => Number.parseFloat(v) || 0;
const bump = (o, k, v) => { if (k) o[k] = Math.round(((o[k] || 0) + v) * 100) / 100; };

module.exports = route({
  GET: async () => {
    if (cache && Date.now() - cache.at < 5 * 60_000) return cache.data;
    await accessToken();
    const [payments, invoices] = await Promise.all([pull('customerpayments'), pull('invoices')]);
    const cash = {}, billed = {}, customers = {}, open = [];
    for (const p of payments) {
      bump(cash, (p.date || '').slice(0, 7), num(p.amount));
      bump(customers, `${(p.date || '').slice(0, 4)}|${p.customer_name || 'Unbekannt'}`, num(p.amount));
    }
    let daySum = 0, dayCount = 0;
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' });
    for (const i of invoices) {
      const st = String(i.status || '').toLowerCase();
      if (['void', 'cancelled', 'draft'].includes(st)) continue;
      bump(billed, (i.date || '').slice(0, 7), num(i.total));
      if (num(i.balance) > 0) open.push({ number: i.invoice_number, customer: i.customer_name, balance: num(i.balance), due: i.due_date || null, late: Boolean(i.due_date && i.due_date < today) });
      if (st === 'paid' && i.last_payment_date) {
        const days = (new Date(i.last_payment_date) - new Date(i.date)) / 86400_000;
        if (days >= 0 && days < 365) { daySum += days; dayCount++; }
      }
    }
    cache = { at: Date.now(), data: { cash, billed, customers, open, daysToPay: dayCount ? Math.round(daySum / dayCount) : null } };
    return cache.data;
  },
});
