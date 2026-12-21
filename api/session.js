const { route } = require('./_lib/http');
const { signedIn, signIn } = require('./_lib/auth');

module.exports = route({
  GET: async req => ({ signedIn: await signedIn(req) }),
  POST: async (req, res, body) => {
    const r = await signIn(res, body.pin);
    res.status(r.status).json(r.ok ? { signedIn: true } : { error: r.error });
  },
}, { open: true });
