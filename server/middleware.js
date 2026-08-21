const db = require('./db');

function loadUser(req, res, next) {
  if (req.session.userId) {
    req.user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId) || null;
  } else {
    req.user = null;
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Tenés que iniciar sesión.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || !req.user.is_admin) {
    return res.status(403).json({ error: 'Solo un administrador puede hacer esto.' });
  }
  next();
}

module.exports = { loadUser, requireAuth, requireAdmin };
