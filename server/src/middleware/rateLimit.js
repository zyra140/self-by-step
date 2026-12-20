import { rateLimit } from 'express-rate-limit'

// Limits how many requests one IP address can send, so passwords cannot be guessed by trying thousands of them.
// The counters are kept in memory: enough for one server, and they start from zero after a restart.
// The limits are high enough for several people in one network (e.g. participants of the usability study).
function limiter(minutes, limit, options) {
  return rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: true, // RateLimit-* headers in the answer
    legacyHeaders: false,
    message: { error: 'Zbyt wiele prób. Spróbuj ponownie za kilkanaście minut.' }, // sent with the status 429
    ...options,
  })
}

// Every address that checks a password; only failed attempts count. The variables are used by the API tests.
export const passwordLimiter = limiter(15, Number(process.env.PASSWORD_LIMIT ?? 20), { skipSuccessfulRequests: true })
// New accounts.
export const registerLimiter = limiter(15, Number(process.env.REGISTER_LIMIT ?? 20))
