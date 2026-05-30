const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../db/database');

// GET /login
router.get('/login', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/');
  }
  res.render('login', { title: 'Login', error: null });
});

// POST /login
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.render('login', { title: 'Login', error: 'Username and password are required' });
  }

  db.get('SELECT * FROM users WHERE username = ?', [username.trim()], (err, user) => {
    if (err) {
      return res.render('login', { title: 'Login', error: 'Something went wrong. Please try again.' });
    }
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.render('login', { title: 'Login', error: 'Invalid username or password' });
    }

    req.session.userId = user.id;
    req.session.username = user.username;
    res.redirect('/');
  });
});

// POST /logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

module.exports = router;
