const { route } = require('./_lib/http');
const store = require('./_lib/store');

module.exports = route({
  GET: async () => ({ deals: await store.listDeals() }),
  POST: async (req, res, body) => ({ deal: await store.createDeal(body) }),
  PATCH: async (req, res, { id, ...rest }) => ({ deal: await store.updateDeal(id, rest) }),
  DELETE: async (req, res, body) => { await store.archiveDeal(body.id || req.query.id); return { ok: true }; },
});
