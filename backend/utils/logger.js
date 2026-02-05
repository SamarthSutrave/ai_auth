const formatMeta = (meta) => {
  try {
    return JSON.parse(JSON.stringify(meta || {}));
  } catch (e) {
    return { meta: String(meta) };
  }
};

function log(level, message, req, meta) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    requestId: req && (req.requestId || req.headers && req.headers['x-request-id']) || undefined,
    path: req && req.originalUrl,
    method: req && req.method,
    meta: formatMeta(meta)
  };
  // Structured JSON logging for easier ingestion in logs/ELK
  console.log(JSON.stringify(entry));
}

module.exports = {
  info: (msg, req, meta) => log('info', msg, req, meta),
  warn: (msg, req, meta) => log('warn', msg, req, meta),
  error: (msg, req, meta) => log('error', msg, req, meta)
};
