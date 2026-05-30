function requireLogin(req, res, next) {
  if (req.session && req.session.userId) {
    res.locals.currentUser = req.session.username;
    return next();
  }
  res.redirect('/login');
}

module.exports = { requireLogin };
