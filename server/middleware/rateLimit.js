const { rateLimit } = require("express-rate-limit");

// Limits are per client IP (per user for SMS) and can be tuned with env vars.
const num = (name, fallback) => Number(process.env[name]) || fallback;
const FIFTEEN_MINUTES = 15 * 60 * 1000;

const make = (limit, message, extra = {}) =>
    rateLimit({
        windowMs: FIFTEEN_MINUTES,
        limit,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: { error: message },
        ...extra,
    });

// Every API request
const apiLimiter = make(num("RATE_LIMIT_MAX", 300), "Too many requests. Please try again in a few minutes.");

// Password login: only failed attempts count (brute-force protection)
const loginLimiter = make(num("LOGIN_RATE_LIMIT_MAX", 10), "Too many failed login attempts. Please try again later.", {
    skipSuccessfulRequests: true,
});

// Session exchange and profile creation
const accountLimiter = make(num("ACCOUNT_RATE_LIMIT_MAX", 60), "Too many sign-in attempts. Please try again later.");

// SMS costs money: limit per signed-in user (runs after authenticate)
const smsLimiter = make(num("SMS_RATE_LIMIT_MAX", 5), "SMS limit reached. Please try again later.", {
    keyGenerator: (req) => String(req.user?.userId || req.ip),
});

module.exports = { apiLimiter, loginLimiter, accountLimiter, smsLimiter };
