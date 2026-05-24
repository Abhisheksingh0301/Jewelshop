/**
 * Error Handler Middleware
 * 
 * This middleware handles all errors thrown in route handlers and provides
 * consistent error responses with proper logging.
 * 
 * Usage in app.js:
 * const { errorHandler } = require('./middleware/errorHandler');
 * app.use(errorHandler);
 */

class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.timestamp = new Date().toISOString();
  }
}

/**
 * Express error handling middleware
 * MUST be after all other middleware and routes
 */
const errorHandler = (err, req, res, next) => {
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  // Determine status code
  const statusCode = err.statusCode || 500;
  
  // Log error with context
  console.error({
    type: 'ERROR',
    status: statusCode,
    message: err.message,
    timestamp: new Date().toISOString(),
    method: req.method,
    path: req.path,
    userAgent: req.get('user-agent'),
    ip: req.ip,
    ...(isDevelopment && { stack: err.stack })
  });

  // Determine response message based on status code
  let userMessage = err.message;
  if (statusCode === 500 && !isDevelopment) {
    userMessage = 'Internal Server Error. Please try again later.';
  }

  // Send error response
  res.status(statusCode).json({
    success: false,
    error: {
      message: userMessage,
      statusCode: statusCode,
      ...(isDevelopment && { 
        stack: err.stack,
        fullError: err
      })
    }
  });
};

/**
 * Async handler wrapper - Wraps async route handlers to catch errors
 * Usage:
 * router.get('/', asyncHandler(async (req, res) => {
 *   const data = await db.all('SELECT * FROM users');
 *   res.json(data);
 * }));
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
  AppError,
  errorHandler,
  asyncHandler
};
