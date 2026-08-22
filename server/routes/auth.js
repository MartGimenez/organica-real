const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { serializeMember } = require('./members');
const { requireAuth } = require('../middleware');

const router = express.Router();

const SELF_EDITABLE_FIELDS = {
  phone: 'phone',
  dni: 'dni',
  birthDate: 'birth_date',
  medicalExpiry: 'medical_expiry',
};

const adminUsernames = (process.env.ADMIN_USERNAMES || '')
  .split(',')
  .map((u) => u.trim().toLowerCase())
  .filter(Boolean);

function publicUser(user) {
  return { id: user.id, username: user.username, name: user.name, isAdmin: !!user.is_admin };
}

router.post('/register', (req, res) => {
  const { username, password, name } = req.body || {};

  if (!username || !password || !name) {
    return res.status(400).json({ error: 'Completá usuario, nombre y contraseña.' });
  }
  const cleanUsername = String(username).trim().toLowerCase();
  if (cleanUsername.length < 3) {
    return res.status(400).json({ error: 'El usuario debe tener al menos 3 caracteres.' });
  }
  if (String(password).length < 4) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(cleanUsername);
  if (existing) {
    return res.status(409).json({ error: 'Ese usuario ya existe.' });
  }

  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const isFirstUser = userCount === 0;
  const isAdmin = isFirstUser || adminUsernames.includes(cleanUsername);

  const passwordHash = bcrypt.hashSync(String(password), 10);
  const info = db
    .prepare('INSERT INTO users (username, name, password_hash, is_admin) VALUES (?, ?, ?, ?)')
    .run(cleanUsername, String(name).trim(), passwordHash, isAdmin ? 1 : 0);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Completá usuario y contraseña.' });
  }
  const cleanUsername = String(username).trim().toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(cleanUsername);
  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  }
  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

router.get('/me', (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = db
    .prepare(
      `SELECT u.*, p.name AS plan_name
       FROM users u LEFT JOIN membership_plans p ON p.id = u.membership_plan_id
       WHERE u.id = ?`
    )
    .get(req.session.userId);
  if (!user) return res.json({ user: null });
  res.json({ user: publicUser(user), profile: serializeMember(user, user.plan_name) });
});

router.patch('/me', requireAuth, (req, res) => {
  const updates = [];
  const values = [];
  for (const [key, column] of Object.entries(SELF_EDITABLE_FIELDS)) {
    if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
      updates.push(`${column} = ?`);
      const value = req.body[key];
      values.push(value === '' ? null : value);
    }
  }
  if (updates.length === 0) {
    return res.status(400).json({ error: 'No mandaste ningún campo para actualizar.' });
  }
  values.push(req.user.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);

  const updated = db
    .prepare(
      `SELECT u.*, p.name AS plan_name
       FROM users u LEFT JOIN membership_plans p ON p.id = u.membership_plan_id
       WHERE u.id = ?`
    )
    .get(req.user.id);
  res.json({ user: publicUser(updated), profile: serializeMember(updated, updated.plan_name) });
});

module.exports = router;
