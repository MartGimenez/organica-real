const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware');

const router = express.Router();

function serializeEvent(event, userId) {
  const inscritos = db
    .prepare('SELECT COUNT(*) AS c FROM signups WHERE event_id = ?')
    .get(event.id).c;
  const yoAnotado = !!db
    .prepare('SELECT 1 FROM signups WHERE event_id = ? AND user_id = ?')
    .get(event.id, userId);
  return {
    id: event.id,
    title: event.title,
    dayLabel: event.day_label,
    timeRange: event.time_range,
    courts: event.courts,
    category: event.category,
    cuposTotal: event.cupos_total,
    cuposDisponibles: Math.max(event.cupos_total - inscritos, 0),
    inscritos,
    price: event.price,
    notes: event.notes,
    isOpen: !!event.is_open,
    yoAnotado,
  };
}

router.get('/', requireAuth, (req, res) => {
  const events = db.prepare('SELECT * FROM events ORDER BY id ASC').all();
  res.json({ events: events.map((e) => serializeEvent(e, req.user.id)) });
});

router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { title, dayLabel, timeRange, courts, category, cuposTotal, price, notes } = req.body || {};
  if (!title || !dayLabel || !timeRange || !cuposTotal || !price) {
    return res.status(400).json({ error: 'Completá título, día, horario, cupos y valor.' });
  }
  const cupos = parseInt(cuposTotal, 10);
  const precio = parseInt(price, 10);
  if (!Number.isFinite(cupos) || cupos <= 0) {
    return res.status(400).json({ error: 'Los cupos deben ser un número mayor a cero.' });
  }
  if (!Number.isFinite(precio) || precio < 0) {
    return res.status(400).json({ error: 'El valor debe ser un número válido.' });
  }

  const info = db
    .prepare(
      `INSERT INTO events (title, day_label, time_range, courts, category, cupos_total, price, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(title).trim(),
      String(dayLabel).trim(),
      String(timeRange).trim(),
      courts ? String(courts).trim() : null,
      category ? String(category).trim() : null,
      cupos,
      precio,
      notes ? String(notes).trim() : null,
      req.user.id
    );

  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ event: serializeEvent(event, req.user.id) });
});

router.patch('/:id', requireAuth, requireAdmin, (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!event) return res.status(404).json({ error: 'No existe esa cancha abierta.' });

  const isOpen = typeof req.body?.isOpen === 'boolean' ? (req.body.isOpen ? 1 : 0) : event.is_open;
  db.prepare('UPDATE events SET is_open = ? WHERE id = ?').run(isOpen, event.id);
  const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(event.id);
  res.json({ event: serializeEvent(updated, req.user.id) });
});

router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!event) return res.status(404).json({ error: 'No existe esa cancha abierta.' });
  db.prepare('DELETE FROM events WHERE id = ?').run(event.id);
  res.json({ ok: true });
});

router.get('/:id/signups', requireAuth, requireAdmin, (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!event) return res.status(404).json({ error: 'No existe esa cancha abierta.' });
  const rows = db
    .prepare(
      `SELECT u.username, u.name, s.created_at
       FROM signups s JOIN users u ON u.id = s.user_id
       WHERE s.event_id = ? ORDER BY s.created_at ASC`
    )
    .all(event.id);
  res.json({ signups: rows });
});

module.exports = router;
