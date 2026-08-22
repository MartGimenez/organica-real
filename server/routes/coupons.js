const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware');

const router = express.Router();

function serializeCoupon(c) {
  return {
    id: c.id,
    code: c.code,
    description: c.description,
    discountType: c.discount_type,
    discountValue: c.discount_value,
    validUntil: c.valid_until,
    maxUses: c.max_uses,
    usedCount: c.used_count,
    active: !!c.active,
  };
}

router.get('/', requireAuth, requireAdmin, (req, res) => {
  const coupons = db.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all();
  res.json({ coupons: coupons.map(serializeCoupon) });
});

router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { code, description, discountType, discountValue, validUntil, maxUses } = req.body || {};
  if (!code || !discountValue) {
    return res.status(400).json({ error: 'Completá el código y el valor del descuento.' });
  }
  const type = discountType === 'fixed' ? 'fixed' : 'percent';
  const value = parseInt(discountValue, 10);
  if (!Number.isFinite(value) || value <= 0) {
    return res.status(400).json({ error: 'El descuento debe ser un número mayor a cero.' });
  }
  const cleanCode = String(code).trim().toUpperCase();
  const existing = db.prepare('SELECT id FROM coupons WHERE code = ?').get(cleanCode);
  if (existing) return res.status(409).json({ error: 'Ya existe un cupón con ese código.' });

  const info = db
    .prepare(
      `INSERT INTO coupons (code, description, discount_type, discount_value, valid_until, max_uses)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      cleanCode,
      description ? String(description).trim() : null,
      type,
      value,
      validUntil || null,
      maxUses ? parseInt(maxUses, 10) : null
    );
  const coupon = db.prepare('SELECT * FROM coupons WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ coupon: serializeCoupon(coupon) });
});

router.patch('/:id', requireAuth, requireAdmin, (req, res) => {
  const coupon = db.prepare('SELECT * FROM coupons WHERE id = ?').get(req.params.id);
  if (!coupon) return res.status(404).json({ error: 'No existe ese cupón.' });
  const active = typeof req.body?.active === 'boolean' ? (req.body.active ? 1 : 0) : coupon.active;
  db.prepare('UPDATE coupons SET active = ? WHERE id = ?').run(active, coupon.id);
  const updated = db.prepare('SELECT * FROM coupons WHERE id = ?').get(coupon.id);
  res.json({ coupon: serializeCoupon(updated) });
});

router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const coupon = db.prepare('SELECT * FROM coupons WHERE id = ?').get(req.params.id);
  if (!coupon) return res.status(404).json({ error: 'No existe ese cupón.' });
  db.prepare('DELETE FROM coupons WHERE id = ?').run(coupon.id);
  res.json({ ok: true });
});

router.post('/redeem', requireAuth, (req, res) => {
  const { code } = req.body || {};
  if (!code) return res.status(400).json({ error: 'Ingresá un código de cupón.' });
  const cleanCode = String(code).trim().toUpperCase();

  const redeem = db.transaction(() => {
    const coupon = db.prepare('SELECT * FROM coupons WHERE code = ?').get(cleanCode);
    if (!coupon || !coupon.active) {
      return { error: 'Ese cupón no existe o ya no está activo.' };
    }
    const today = new Date().toISOString().slice(0, 10);
    if (coupon.valid_until && coupon.valid_until < today) {
      return { error: 'Ese cupón venció.' };
    }
    if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
      return { error: 'Ese cupón ya alcanzó el máximo de usos.' };
    }
    const already = db
      .prepare('SELECT 1 FROM coupon_redemptions WHERE coupon_id = ? AND user_id = ?')
      .get(coupon.id, req.user.id);
    if (already) {
      return { error: 'Ya canjeaste este cupón.' };
    }
    db.prepare('INSERT INTO coupon_redemptions (coupon_id, user_id) VALUES (?, ?)').run(coupon.id, req.user.id);
    db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?').run(coupon.id);
    return { coupon: serializeCoupon({ ...coupon, used_count: coupon.used_count + 1 }) };
  });

  const result = redeem();
  if (result.error) return res.status(409).json({ error: result.error });
  res.json({
    ok: true,
    coupon: result.coupon,
    note: 'Mostrá esta pantalla en recepción o en la barra para que te apliquen el descuento.',
  });
});

router.get('/:id/redemptions', requireAuth, requireAdmin, (req, res) => {
  const rows = db
    .prepare(
      `SELECT u.name, u.username, r.redeemed_at AS redeemedAt
       FROM coupon_redemptions r JOIN users u ON u.id = r.user_id
       WHERE r.coupon_id = ? ORDER BY r.redeemed_at DESC`
    )
    .all(req.params.id);
  res.json({ redemptions: rows });
});

module.exports = router;
