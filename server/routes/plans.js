const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware');

const router = express.Router();

function serializePlan(plan) {
  return {
    id: plan.id,
    name: plan.name,
    price: plan.price,
    durationDays: plan.duration_days,
    description: plan.description,
    active: !!plan.active,
  };
}

router.get('/', requireAuth, (req, res) => {
  const plans = req.user.is_admin
    ? db.prepare('SELECT * FROM membership_plans ORDER BY price ASC').all()
    : db.prepare('SELECT * FROM membership_plans WHERE active = 1 ORDER BY price ASC').all();
  res.json({ plans: plans.map(serializePlan) });
});

router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { name, price, durationDays, description } = req.body || {};
  if (!name || !price) return res.status(400).json({ error: 'Completá nombre y precio del plan.' });
  const precio = parseInt(price, 10);
  const duracion = parseInt(durationDays, 10) || 30;
  if (!Number.isFinite(precio) || precio < 0) {
    return res.status(400).json({ error: 'El precio debe ser un número válido.' });
  }
  const info = db
    .prepare('INSERT INTO membership_plans (name, price, duration_days, description) VALUES (?, ?, ?, ?)')
    .run(String(name).trim(), precio, duracion, description ? String(description).trim() : null);
  const plan = db.prepare('SELECT * FROM membership_plans WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ plan: serializePlan(plan) });
});

router.patch('/:id', requireAuth, requireAdmin, (req, res) => {
  const plan = db.prepare('SELECT * FROM membership_plans WHERE id = ?').get(req.params.id);
  if (!plan) return res.status(404).json({ error: 'No existe ese plan.' });
  const active = typeof req.body?.active === 'boolean' ? (req.body.active ? 1 : 0) : plan.active;
  db.prepare('UPDATE membership_plans SET active = ? WHERE id = ?').run(active, plan.id);
  const updated = db.prepare('SELECT * FROM membership_plans WHERE id = ?').get(plan.id);
  res.json({ plan: serializePlan(updated) });
});

router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const plan = db.prepare('SELECT * FROM membership_plans WHERE id = ?').get(req.params.id);
  if (!plan) return res.status(404).json({ error: 'No existe ese plan.' });
  db.prepare('DELETE FROM membership_plans WHERE id = ?').run(plan.id);
  res.json({ ok: true });
});

router.post('/:id/subscribe', requireAuth, (req, res) => {
  const plan = db.prepare('SELECT * FROM membership_plans WHERE id = ? AND active = 1').get(req.params.id);
  if (!plan) return res.status(404).json({ error: 'No existe ese plan.' });

  const today = new Date();
  const currentExpiry = req.user.membership_expires_at;
  const base = currentExpiry && currentExpiry >= today.toISOString().slice(0, 10) ? new Date(currentExpiry) : today;
  base.setDate(base.getDate() + plan.duration_days);
  const expiresAt = base.toISOString().slice(0, 10);

  db.prepare('UPDATE users SET membership_plan_id = ?, membership_expires_at = ? WHERE id = ?').run(
    plan.id,
    expiresAt,
    req.user.id
  );

  res.json({
    ok: true,
    membershipPlanId: plan.id,
    membershipPlanName: plan.name,
    membershipExpiresAt: expiresAt,
    note: 'Activación manual de demostración: el pago se coordina hoy por caja/transferencia, todavía no hay pasarela de pago conectada.',
  });
});

module.exports = router;
