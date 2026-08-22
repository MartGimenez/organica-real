const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware');

const router = express.Router();

const EDITABLE_FIELDS = {
  phone: 'phone',
  dni: 'dni',
  birthDate: 'birth_date',
  medicalExpiry: 'medical_expiry',
  membershipPlanId: 'membership_plan_id',
  membershipExpiresAt: 'membership_expires_at',
  notes: 'notes',
};

function membershipStatus(member) {
  if (!member.membership_expires_at) return 'sin_membresia';
  const today = new Date().toISOString().slice(0, 10);
  return member.membership_expires_at >= today ? 'activa' : 'vencida';
}

function medicalStatus(member) {
  if (!member.medical_expiry) return 'sin_ficha';
  const today = new Date().toISOString().slice(0, 10);
  if (member.medical_expiry < today) return 'vencida';
  const in14 = new Date();
  in14.setDate(in14.getDate() + 14);
  return member.medical_expiry <= in14.toISOString().slice(0, 10) ? 'por_vencer' : 'vigente';
}

function serializeMember(member, planName) {
  return {
    id: member.id,
    username: member.username,
    name: member.name,
    isAdmin: !!member.is_admin,
    phone: member.phone,
    dni: member.dni,
    birthDate: member.birth_date,
    medicalExpiry: member.medical_expiry,
    medicalStatus: medicalStatus(member),
    membershipPlanId: member.membership_plan_id,
    membershipPlanName: planName || null,
    membershipExpiresAt: member.membership_expires_at,
    membershipStatus: membershipStatus(member),
    notes: member.notes,
    createdAt: member.created_at,
  };
}

router.get('/', requireAuth, requireAdmin, (req, res) => {
  const rows = db
    .prepare(
      `SELECT u.*, p.name AS plan_name
       FROM users u LEFT JOIN membership_plans p ON p.id = u.membership_plan_id
       ORDER BY u.name ASC`
    )
    .all();
  res.json({ members: rows.map((r) => serializeMember(r, r.plan_name)) });
});

router.patch('/:id', requireAuth, requireAdmin, (req, res) => {
  const member = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!member) return res.status(404).json({ error: 'No existe ese socio.' });

  const updates = [];
  const values = [];
  for (const [key, column] of Object.entries(EDITABLE_FIELDS)) {
    if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
      updates.push(`${column} = ?`);
      const value = req.body[key];
      values.push(value === '' ? null : value);
    }
  }
  if (updates.length === 0) {
    return res.status(400).json({ error: 'No mandaste ningún campo para actualizar.' });
  }
  values.push(member.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);

  const updated = db
    .prepare(
      `SELECT u.*, p.name AS plan_name
       FROM users u LEFT JOIN membership_plans p ON p.id = u.membership_plan_id
       WHERE u.id = ?`
    )
    .get(member.id);
  res.json({ member: serializeMember(updated, updated.plan_name) });
});

module.exports = router;
module.exports.serializeMember = serializeMember;
