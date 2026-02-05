const rateLimit = require('express-rate-limit');

// Basic configurable limiter - can be tightened in production via env
const windowMs = parseInt(process.env.RATE_WINDOW_MS) || 15 * 60 * 1000; // 15 minutes
const max = parseInt(process.env.RATE_MAX) || 100; // 100 requests per window per IP

const limiter = rateLimit({
  windowMs,
  max,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ message: 'Too many requests, please try again later.' });
  }
});

module.exports = limiter;
