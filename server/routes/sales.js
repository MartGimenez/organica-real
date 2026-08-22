const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware');

const router = express.Router();

const PAYMENT_METHODS = ['efectivo', 'tarjeta', 'transferencia', 'cuenta_corriente'];

router.get('/', requireAuth, requireAdmin, (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 30, 100);
  const sales = db
    .prepare(
      `SELECT s.id, s.total, s.payment_method AS paymentMethod, s.created_at AS createdAt,
              staff.name AS staffName, member.name AS memberName
       FROM sales s
       JOIN users staff ON staff.id = s.staff_id
       LEFT JOIN users member ON member.id = s.user_id
       ORDER BY s.created_at DESC
       LIMIT ?`
    )
    .all(limit);

  const items = db.prepare(
    `SELECT si.sale_id AS saleId, p.name AS productName, si.quantity, si.unit_price AS unitPrice
     FROM sale_items si JOIN products p ON p.id = si.product_id
     WHERE si.sale_id = ?`
  );
  const withItems = sales.map((sale) => ({ ...sale, items: items.all(sale.id) }));
  res.json({ sales: withItems });
});

router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { items, paymentMethod, userId } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Agregá al menos un producto a la venta.' });
  }
  const method = PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : 'efectivo';

  const registerSale = db.transaction(() => {
    let total = 0;
    const resolvedItems = [];
    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(item.productId);
      if (!product) throw new Error(`No existe el producto ${item.productId}.`);
      const qty = parseInt(item.quantity, 10);
      if (!Number.isFinite(qty) || qty <= 0) throw new Error(`Cantidad inválida para ${product.name}.`);
      if (product.stock < qty) throw new Error(`No hay stock suficiente de ${product.name}.`);
      total += product.price * qty;
      resolvedItems.push({ product, qty });
    }

    const saleInfo = db
      .prepare('INSERT INTO sales (user_id, staff_id, total, payment_method) VALUES (?, ?, ?, ?)')
      .run(userId || null, req.user.id, total, method);

    for (const { product, qty } of resolvedItems) {
      db.prepare('INSERT INTO sale_items (sale_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)').run(
        saleInfo.lastInsertRowid,
        product.id,
        qty,
        product.price
      );
      db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(qty, product.id);
    }

    return { id: saleInfo.lastInsertRowid, total };
  });

  try {
    const sale = registerSale();
    res.status(201).json({ ok: true, sale });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
