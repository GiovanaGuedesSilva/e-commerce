const express = require('express');
const { connect, subscribe, publish } = require('./src/config/rabbitmq');
const { pool } = require('./src/config/db');
const { processPayment } = require('./src/mock/gateway');
const paymentRoutes = require('./src/routes/payments');

const app = express();
const PORT = process.env.PORT || 3005;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'payment-service' });
});

app.use('/payments', paymentRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

app.use((err, req, res, next) => {
  console.error('Erro não tratado:', err.message);
  res.status(500).json({ error: 'Erro interno do servidor' });
});

// Consumidor: order.created → processa pagamento
async function startConsumers() {
  await subscribe('order.created', 'payment-order-queue', async (msg) => {
    const { orderId, userId, total } = msg;
    console.log(`[payment-service] Processando pagamento para pedido ${orderId}`);

    const result = await processPayment({
      orderId,
      userId,
      amount: total,
    });

    // Salva no banco
    await pool.query(
      `INSERT INTO payments (order_id, user_id, amount, status, method, transaction_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (order_id) DO UPDATE
       SET status = $4, transaction_id = $6, updated_at = NOW()`,
      [orderId, userId, total, result.status, result.method, result.transactionId]
    );

    // Publica resultado para order-service e notification-service
    await publish('payment.result', {
      orderId,
      userId,
      amount: total,
      status: result.status,
      transactionId: result.transactionId,
      reason: result.reason,
    });

    console.log(`[payment-service] Pedido ${orderId}: ${result.status} (${result.transactionId})`);
  });
}

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`[payment-service] rodando na porta ${PORT}`);
  setTimeout(async () => {
    try {
      await connect();
      await startConsumers();
    } catch (err) {
      console.error('[payment-service] Erro ao iniciar consumers:', err.message);
    }
  }, 5000);
});

module.exports = app;
