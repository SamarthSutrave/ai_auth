const logger = require('../utils/logger');

module.exports = (err, req, res, next) => {
  // Ensure we always have an error
  const status = err.status || err.statusCode || 500;
  const safeMessage = status >= 500 ? 'Internal server error' : err.message || 'Error';

  logger.error(safeMessage, req, {
    originalMessage: err.message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack
  });

  res.status(status).json({
    error: true,
    message: safeMessage,
    requestId: req && req.requestId
  });
};
