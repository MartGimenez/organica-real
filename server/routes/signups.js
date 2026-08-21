const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware');

const router = express.Router();

router.get('/mine', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT e.id, e.title, e.day_label AS dayLabel, e.time_range AS timeRange, s.created_at AS createdAt
       FROM signups s JOIN events e ON e.id = s.event_id
       WHERE s.user_id = ? ORDER BY s.created_at DESC`
    )
    .all(req.user.id);
  res.json({ signups: rows });
});

router.post('/', requireAuth, (req, res) => {
  const eventIds = Array.isArray(req.body?.eventIds) ? req.body.eventIds : [];
  if (eventIds.length === 0) {
    return res.status(400).json({ error: 'Seleccioná al menos una cancha abierta.' });
  }

  const results = {};

  const signUpOne = db.transaction((eventId) => {
    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    if (!event) {
      results[eventId] = { ok: false, error: 'No existe esa cancha abierta.' };
      return;
    }
    if (!event.is_open) {
      results[eventId] = { ok: false, error: 'Esta cancha abierta está cerrada.' };
      return;
    }
    const already = db
      .prepare('SELECT 1 FROM signups WHERE event_id = ? AND user_id = ?')
      .get(eventId, req.user.id);
    if (already) {
      results[eventId] = { ok: false, error: 'Ya estás anotado en esta cancha.' };
      return;
    }
    const inscritos = db
      .prepare('SELECT COUNT(*) AS c FROM signups WHERE event_id = ?')
      .get(eventId).c;
    if (inscritos >= event.cupos_total) {
      results[eventId] = { ok: false, error: 'No quedan cupos disponibles.' };
      return;
    }
    db.prepare('INSERT INTO signups (event_id, user_id) VALUES (?, ?)').run(eventId, req.user.id);
    results[eventId] = { ok: true };
  });

  for (const eventId of eventIds) {
    signUpOne(eventId);
  }

  const anyOk = Object.values(results).some((r) => r.ok);
  res.status(anyOk ? 200 : 409).json({ results });
});

router.delete('/:eventId', requireAuth, (req, res) => {
  const info = db
    .prepare('DELETE FROM signups WHERE event_id = ? AND user_id = ?')
    .run(req.params.eventId, req.user.id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'No estabas anotado en esa cancha.' });
  }
  res.json({ ok: true });
});

module.exports = router;
