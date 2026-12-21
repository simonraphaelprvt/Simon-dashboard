// Anmeldung per PIN. Die PIN steht in Notion ("Cockpit Einstellungen"), nie im Code.
const crypto = require('crypto');
const { vault } = require('./store');

const COOKIE = 'cockpit';
const DAYS = 390;

const sign = (pin, exp) => crypto.createHmac('sha256', `cockpit-v2:${process.env.NOTION_TOKEN}:${pin}`).update(String(exp)).digest('base64url');
const equal = (a, b) => {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};
const digits = s => String(s ?? '').replace(/\D/g, '');

function readCookie(req) {
  const hit = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  return hit ? hit.slice(COOKIE.length + 1) : '';
}
async function signedIn(req) {
  const [exp, mac] = readCookie(req).split('.');
  if (!exp || !mac || !(Number(exp) > Date.now())) return false;
  const pin = digits((await vault()).PIN.value);
  return pin.length >= 6 && equal(mac, sign(pin, exp));
}

// Bremse gegen Durchprobieren: nach 6 Fehlversuchen 10 Minuten Pause
const gate = { fails: 0, until: 0 };
async function signIn(res, attempt) {
  if (Date.now() < gate.until) return { ok: false, status: 429, error: 'Zu viele Versuche. Bitte in 10 Minuten noch einmal.' };
  gate.fails++;
  if (gate.fails >= 6) { gate.until = Date.now() + 10 * 60_000; gate.fails = 0; }
  const pin = digits((await vault({ fresh: true })).PIN.value);
  if (pin.length < 6 || !equal(digits(attempt), pin)) {
    await new Promise(r => setTimeout(r, 700));
    return { ok: false, status: 401, error: 'Die PIN stimmt nicht.' };
  }
  gate.fails = 0; gate.until = 0;
  const exp = Date.now() + DAYS * 86400_000;
  const secure = process.env.VERCEL ? ' Secure;' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${exp}.${sign(pin, exp)}; Path=/; HttpOnly;${secure} SameSite=Lax; Max-Age=${DAYS * 86400}`);
  return { ok: true, status: 200 };
}

module.exports = { signedIn, signIn };
