const db = require('./db/database');
var createError = require('http-errors');
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var session = require('express-session');
var crypto = require('crypto');
require('./db/init');

var indexRouter = require('./routes/index');
var usersRouter = require('./routes/users');
const { requireLogin } = require('./middleware/auth');

var app = express();

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'jewelshop-secret-key-change-in-production',
  resave: false,
  saveUninitialized: true,
  cookie: { maxAge: 8 * 60 * 60 * 1000 } // 8 hours
}));

// Expose current path to all templates
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  next();
});

// CSRF — synchronizer token pattern (stored in session)
app.use((req, res, next) => {
  // Generate once per session and reuse
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }

  // Verify on every state-changing request
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const bodyToken = req.body._csrf;
    if (!bodyToken || bodyToken !== req.session.csrfToken) {
      return res.status(403).send('Invalid or expired form token. Please go back and try again.');
    }
  }

  // Make token available to all templates
  res.locals.csrfToken = req.session.csrfToken;
  next();
});

// Login/logout routes — unprotected (CSRF still applies above)
app.use(usersRouter);

// Everything below requires login
app.use(requireLogin);
app.use('/', indexRouter);

// catch 404 and forward to error handler
app.use(function(req, res, next) {
  next(createError(404));
});

// error handler
app.use(function(err, req, res, next) {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};
  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;
