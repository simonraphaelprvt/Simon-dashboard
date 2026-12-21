const { route } = require('./_lib/http');
const store = require('./_lib/store');

module.exports = route({
  GET: async () => {
    const since = new Date(Date.now() - 400 * 86400_000).toISOString().slice(0, 10);
    const [settings, deals, days, priv] = await Promise.all([
      store.settings(), store.listDeals(), store.listDays(since), store.readPrivate(),
    ]);
    return { settings, deals, days, priv };
  },
  POST: async (req, res, body) => {
    if (body.day) return { day: await store.addToDay(body.day) };
    if (body.settings) return { settings: await store.patchSettings(body.settings) };
    if (body.priv) return { priv: await store.patchPrivate(body.priv) };
    res.status(400).json({ error: 'Nichts zu speichern' });
  },
});
