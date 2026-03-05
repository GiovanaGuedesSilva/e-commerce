const express = require('express');
const { pool } = require('../config/db');
const { auth } = require('../middleware/auth');

const router = express.Router();

// GET /payments/order/:orderId — pagamento por pedido (deve vir ANTES de /:id)
router.get('/order/:orderId', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, order_id, user_id, amount, status, method, transaction_id, created_at
       FROM payments WHERE order_id = $1`,
      [req.params.orderId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pagamento não encontrado para este pedido' });
    }

    const payment = result.rows[0];

    if (payment.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    return res.json(payment);
  } catch (err) {
    console.error('Erro ao buscar pagamento por pedido:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /payments/:id — detalhe de um pagamento pelo ID
router.get('/:id', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, order_id, user_id, amount, status, method, transaction_id, created_at
       FROM payments WHERE id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pagamento não encontrado' });
    }

    const payment = result.rows[0];

    if (payment.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    return res.json(payment);
  } catch (err) {
    console.error('Erro ao buscar pagamento:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
