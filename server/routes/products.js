const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware');

const router = express.Router();

function serializeProduct(p) {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    price: p.price,
    stock: p.stock,
    active: !!p.active,
  };
}

router.get('/', requireAuth, requireAdmin, (req, res) => {
  const products = db.prepare('SELECT * FROM products ORDER BY category ASC, name ASC').all();
  res.json({ products: products.map(serializeProduct) });
});

router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { name, category, price, stock } = req.body || {};
  if (!name || price === undefined || price === null || price === '') {
    return res.status(400).json({ error: 'Completá nombre y precio.' });
  }
  const precio = parseInt(price, 10);
  const existencias = parseInt(stock, 10) || 0;
  if (!Number.isFinite(precio) || precio < 0) {
    return res.status(400).json({ error: 'El precio debe ser un número válido.' });
  }
  const info = db
    .prepare('INSERT INTO products (name, category, price, stock) VALUES (?, ?, ?, ?)')
    .run(String(name).trim(), category ? String(category).trim() : null, precio, existencias);
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ product: serializeProduct(product) });
});

router.patch('/:id', requireAuth, requireAdmin, (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'No existe ese producto.' });

  const fields = [];
  const values = [];
  if (req.body?.stock !== undefined) {
    fields.push('stock = ?');
    values.push(parseInt(req.body.stock, 10) || 0);
  }
  if (req.body?.price !== undefined) {
    fields.push('price = ?');
    values.push(parseInt(req.body.price, 10) || 0);
  }
  if (typeof req.body?.active === 'boolean') {
    fields.push('active = ?');
    values.push(req.body.active ? 1 : 0);
  }
  if (fields.length === 0) {
    return res.status(400).json({ error: 'No mandaste ningún campo para actualizar.' });
  }
  values.push(product.id);
  db.prepare(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(product.id);
  res.json({ product: serializeProduct(updated) });
});

router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'No existe ese producto.' });
  db.prepare('DELETE FROM products WHERE id = ?').run(product.id);
  res.json({ ok: true });
});

module.exports = router;
