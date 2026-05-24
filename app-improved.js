/**
 * Application Entry Point (app.js)
 * 
 * Improved version with:
 * - Better error handling middleware
 * - Input validation
 * - Proper middleware ordering
 * - Security improvements
 */

// ==================== Imports ====================
const createError = require('http-errors');
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');

// Custom middleware and utilities
const { errorHandler, asyncHandler } = require('./middleware/errorHandler');

// Initialize database
require('./db/init');

// Routes
const indexRouter = require('./routes/index-improved'); // Use improved version
const usersRouter = require('./routes/users');

// ==================== Express Setup ====================
const app = express();

// View engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// ==================== Middleware (Correct Order) ====================

// Logging
app.use(logger('dev'));

// Body parsers - MUST be before routes that use req.body
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Cookies
app.use(cookieParser());

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// ==================== Routes ====================
app.use('/', indexRouter);
app.use('/users', usersRouter);

// ==================== Error Handling ====================

/**
 * 404 Handler
 * Forward to error handler
 */
app.use((req, res, next) => {
  next(createError(404));
});

/**
 * Main Error Handler Middleware
 * MUST be last in the middleware chain
 * Must have exactly 4 parameters: (err, req, res, next)
 */
app.use(errorHandler);

// ==================== Export ====================
module.exports = app;

/**
 * IMPLEMENTATION GUIDE:
 * 
 * 1. Update package.json dependencies:
 *    npm install
 * 
 * 2. Replace these files with improved versions:
 *    - db/database.js → db/database-improved.js
 *    - routes/index.js → routes/index-improved.js
 *    - app.js → Use this version
 * 
 * 3. Add middleware folder with:
 *    - middleware/errorHandler.js
 *    - middleware/validators.js
 * 
 * 4. Update view files to use improved versions
 * 
 * 5. Test thoroughly:
 *    npm start
 *    Test all CRUD operations
 *    Check console for error logs
 */
