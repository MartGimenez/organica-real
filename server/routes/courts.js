const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware');

const router = express.Router();

function serializeCourt(court) {
  return { id: court.id, name: court.name, category: court.category, active: !!court.active };
}

router.get('/', requireAuth, (req, res) => {
  const courts = req.user.is_admin
    ? db.prepare('SELECT * FROM courts ORDER BY name ASC').all()
    : db.prepare('SELECT * FROM courts WHERE active = 1 ORDER BY name ASC').all();
  res.json({ courts: courts.map(serializeCourt) });
});

router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { name, category } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Ponele un nombre a la cancha.' });
  const info = db
    .prepare('INSERT INTO courts (name, category) VALUES (?, ?)')
    .run(String(name).trim(), category ? String(category).trim() : null);
  const court = db.prepare('SELECT * FROM courts WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ court: serializeCourt(court) });
});

router.patch('/:id', requireAuth, requireAdmin, (req, res) => {
  const court = db.prepare('SELECT * FROM courts WHERE id = ?').get(req.params.id);
  if (!court) return res.status(404).json({ error: 'No existe esa cancha.' });
  const active = typeof req.body?.active === 'boolean' ? (req.body.active ? 1 : 0) : court.active;
  db.prepare('UPDATE courts SET active = ? WHERE id = ?').run(active, court.id);
  const updated = db.prepare('SELECT * FROM courts WHERE id = ?').get(court.id);
  res.json({ court: serializeCourt(updated) });
});

router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const court = db.prepare('SELECT * FROM courts WHERE id = ?').get(req.params.id);
  if (!court) return res.status(404).json({ error: 'No existe esa cancha.' });
  db.prepare('DELETE FROM courts WHERE id = ?').run(court.id);
  res.json({ ok: true });
});

module.exports = router;
