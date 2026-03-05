const express = require('express');
const { pool } = require('../config/db');
const { publish } = require('../config/rabbitmq');
const { auth, adminOnly } = require('../middleware/auth');

const router = express.Router();

// POST /orders — criar pedido
router.post('/', auth, async (req, res) => {
  const { items } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items é obrigatório e deve ser um array não vazio' });
  }

  for (const item of items) {
    if (!item.productId || !item.name || !item.price || !item.quantity) {
      return res.status(400).json({
        error: 'Cada item deve ter productId, name, price e quantity',
      });
    }
  }

  const total = items.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const orderResult = await client.query(
      `INSERT INTO orders (user_id, status, total)
       VALUES ($1, 'pending', $2)
       RETURNING id, user_id, status, total, created_at`,
      [req.user.id, total.toFixed(2)]
    );

    const order = orderResult.rows[0];

    for (const item of items) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, price, quantity)
         VALUES ($1, $2, $3, $4, $5)`,
        [order.id, item.productId, item.name, Number(item.price), Number(item.quantity)]
      );
    }

    await client.query('COMMIT');

    // Publicar evento para payment-service processar
    await publish('order.created', {
      orderId: order.id,
      userId: order.user_id,
      items,
      total: Number(total.toFixed(2)),
    });

    return res.status(201).json({ ...order, items });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Erro ao criar pedido:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  } finally {
    client.release();
  }
});

// GET /orders — listar pedidos do usuário autenticado
router.get('/', auth, async (req, res) => {
  try {
    const ordersResult = await pool.query(
      `SELECT id, user_id, status, total, created_at, updated_at
       FROM orders WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );

    const orders = await Promise.all(
      ordersResult.rows.map(async (order) => {
        const itemsResult = await pool.query(
          `SELECT product_id, product_name, price, quantity
           FROM order_items WHERE order_id = $1`,
          [order.id]
        );
        return { ...order, items: itemsResult.rows };
      })
    );

    return res.json(orders);
  } catch (err) {
    console.error('Erro ao listar pedidos:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /orders/:id — detalhe do pedido
router.get('/:id', auth, async (req, res) => {
  try {
    const orderResult = await pool.query(
      `SELECT id, user_id, status, total, created_at, updated_at
       FROM orders WHERE id = $1`,
      [req.params.id]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    const order = orderResult.rows[0];

    // Apenas o dono ou admin pode ver o pedido
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    const itemsResult = await pool.query(
      `SELECT product_id, product_name, price, quantity
       FROM order_items WHERE order_id = $1`,
      [order.id]
    );

    return res.json({ ...order, items: itemsResult.rows });
  } catch (err) {
    console.error('Erro ao buscar pedido:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// PUT /orders/:id/status — atualizar status (admin/sistema)
router.put('/:id/status', auth, adminOnly, async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({
      error: `Status inválido. Valores aceitos: ${validStatuses.join(', ')}`,
    });
  }

  try {
    const result = await pool.query(
      `UPDATE orders SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, user_id, status, total, updated_at`,
      [status, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao atualizar status:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
