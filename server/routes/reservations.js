const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware');

const router = express.Router();

// Fixed 90-minute slots between 08:00 and 23:00.
const OPEN_HOUR = 8;
const CLOSE_HOUR = 23;
const SLOT_MINUTES = 90;

function pad(n) {
  return String(n).padStart(2, '0');
}

function toMinutes(h, m) {
  return h * 60 + m;
}

function fromMinutes(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${pad(h)}:${pad(m)}`;
}

function buildSlotStarts() {
  const starts = [];
  let cursor = toMinutes(OPEN_HOUR, 0);
  const close = toMinutes(CLOSE_HOUR, 0);
  while (cursor + SLOT_MINUTES <= close) {
    starts.push(fromMinutes(cursor));
    cursor += SLOT_MINUTES;
  }
  return starts;
}

function endTimeFor(startTime) {
  const [h, m] = startTime.split(':').map(Number);
  return fromMinutes(toMinutes(h, m) + SLOT_MINUTES);
}

function isValidDate(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

router.get('/slots', requireAuth, (req, res) => {
  const { courtId, date } = req.query;
  if (!courtId || !isValidDate(date)) {
    return res.status(400).json({ error: 'Indicá cancha y fecha (AAAA-MM-DD).' });
  }
  const court = db.prepare('SELECT * FROM courts WHERE id = ? AND active = 1').get(courtId);
  if (!court) return res.status(404).json({ error: 'No existe esa cancha.' });

  const booked = db
    .prepare(
      `SELECT r.start_time AS startTime, r.user_id AS userId, u.name AS name
       FROM reservations r JOIN users u ON u.id = r.user_id
       WHERE r.court_id = ? AND r.date = ? AND r.status = 'confirmed'`
    )
    .all(courtId, date);
  const bookedByStart = {};
  booked.forEach((b) => {
    bookedByStart[b.startTime] = b;
  });

  const slots = buildSlotStarts().map((startTime) => {
    const b = bookedByStart[startTime];
    return {
      startTime,
      endTime: endTimeFor(startTime),
      available: !b,
      mine: !!b && b.userId === req.user.id,
    };
  });

  res.json({ court: { id: court.id, name: court.name, category: court.category }, date, slots });
});

router.get('/mine', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT r.id, r.date, r.start_time AS startTime, r.end_time AS endTime, c.name AS courtName
       FROM reservations r JOIN courts c ON c.id = r.court_id
       WHERE r.user_id = ? AND r.status = 'confirmed'
       ORDER BY r.date ASC, r.start_time ASC`
    )
    .all(req.user.id);
  res.json({ reservations: rows });
});

router.get('/', requireAuth, requireAdmin, (req, res) => {
  const { date } = req.query;
  if (!isValidDate(date)) return res.status(400).json({ error: 'Indicá una fecha (AAAA-MM-DD).' });
  const rows = db
    .prepare(
      `SELECT r.id, r.date, r.start_time AS startTime, r.end_time AS endTime,
              c.name AS courtName, u.name AS memberName, u.username AS username
       FROM reservations r
       JOIN courts c ON c.id = r.court_id
       JOIN users u ON u.id = r.user_id
       WHERE r.date = ? AND r.status = 'confirmed'
       ORDER BY c.name ASC, r.start_time ASC`
    )
    .all(date);
  res.json({ reservations: rows });
});

router.post('/', requireAuth, (req, res) => {
  const { courtId, date, startTime } = req.body || {};
  if (!courtId || !isValidDate(date) || !startTime) {
    return res.status(400).json({ error: 'Indicá cancha, fecha y horario.' });
  }
  const validStarts = buildSlotStarts();
  if (!validStarts.includes(startTime)) {
    return res.status(400).json({ error: 'Ese horario no es válido.' });
  }
  const court = db.prepare('SELECT * FROM courts WHERE id = ? AND active = 1').get(courtId);
  if (!court) return res.status(404).json({ error: 'No existe esa cancha.' });

  const existing = db
    .prepare(
      "SELECT 1 FROM reservations WHERE court_id = ? AND date = ? AND start_time = ? AND status = 'confirmed'"
    )
    .get(courtId, date, startTime);
  if (existing) {
    return res.status(409).json({ error: 'Ese horario ya está reservado.' });
  }

  const info = db
    .prepare(
      `INSERT INTO reservations (court_id, user_id, date, start_time, end_time)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(courtId, req.user.id, date, startTime, endTimeFor(startTime));

  res.status(201).json({
    reservation: {
      id: info.lastInsertRowid,
      courtId: Number(courtId),
      courtName: court.name,
      date,
      startTime,
      endTime: endTimeFor(startTime),
    },
  });
});

router.delete('/:id', requireAuth, (req, res) => {
  const reservation = db.prepare('SELECT * FROM reservations WHERE id = ?').get(req.params.id);
  if (!reservation) return res.status(404).json({ error: 'No existe esa reserva.' });
  if (reservation.user_id !== req.user.id && !req.user.is_admin) {
    return res.status(403).json({ error: 'No podés cancelar la reserva de otro jugador.' });
  }
  db.prepare("UPDATE reservations SET status = 'cancelled' WHERE id = ?").run(reservation.id);
  res.json({ ok: true });
});

module.exports = router;
