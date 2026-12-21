const { signedIn } = require('./auth');

// Gemeinsamer Rahmen: Methoden, Anmeldung, Fehlerantworten
function route(methods, { open = false } = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (!process.env.NOTION_TOKEN) return res.status(500).json({ error: 'NOTION_TOKEN fehlt in Vercel' });
      const fn = methods[req.method];
      if (!fn) return res.status(405).json({ error: 'Methode nicht erlaubt' });
      if (!open && !(await signedIn(req))) return res.status(401).json({ error: 'Bitte anmelden' });
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
      const out = await fn(req, res, body || {});
      if (out !== undefined && !res.writableEnded) res.status(200).json(out);
    } catch (e) {
      const status = e.status >= 400 && e.status < 500 ? e.status : 502;
      console.error(`[${req.url}]`, e.message);
      if (!res.writableEnded) res.status(status).json({ error: e.message });
    }
  };
}
module.exports = { route };
