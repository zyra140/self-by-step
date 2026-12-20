import { ipKeyGenerator, rateLimit } from 'express-rate-limit'

// The address the attempts are counted for. On the hosting every request comes through proxies, so req.ip is the
// address of a proxy; Cloudflare (in front of Render) sends the real one in the CF-Connecting-IP header and
// does not accept requests that already have it. CLIENT_IP_HEADER is set only there (render.yaml):
// without Cloudflare anybody could put a false address in this header.
function clientKey(req) {
  const header = process.env.CLIENT_IP_HEADER
  return ipKeyGenerator((header && req.get(header)) || req.ip)
}

// Limits how many requests one IP address can send, so passwords cannot be guessed by trying thousands of them.
// The counters are kept in memory: enough for one server, and they start from zero after a restart.
// The limits are high enough for several people in one network (e.g. participants of the usability study).
function limiter(minutes, limit, options) {
  return rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: true, // RateLimit-* headers in the answer
    legacyHeaders: false,
    keyGenerator: clientKey,
    message: { error: 'Zbyt wiele prób. Spróbuj ponownie za kilkanaście minut.' }, // sent with the status 429
    ...options,
  })
}

// Every address that checks a password; only failed attempts count. The variables are used by the API tests.
export const passwordLimiter = limiter(15, Number(process.env.PASSWORD_LIMIT ?? 20), { skipSuccessfulRequests: true })
// New accounts.
export const registerLimiter = limiter(15, Number(process.env.REGISTER_LIMIT ?? 20))
