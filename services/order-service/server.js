const express = require('express');
const { connect, subscribe } = require('./src/config/rabbitmq');
const { pool } = require('./src/config/db');
const orderRoutes = require('./src/routes/orders');

const app = express();
const PORT = process.env.PORT || 3004;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'order-service' });
});

app.use('/orders', orderRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

app.use((err, req, res, next) => {
  console.error('Erro não tratado:', err.message);
  res.status(500).json({ error: 'Erro interno do servidor' });
});

// Consumidor: payment.result → atualiza status do pedido
async function startConsumers() {
  await subscribe('payment.result', 'order-payment-result-queue', async (msg) => {
    const { orderId, status } = msg;
    const orderStatus = status === 'approved' ? 'confirmed' : 'cancelled';

    await pool.query(
      `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2`,
      [orderStatus, orderId]
    );
    console.log(`[order-service] Pedido ${orderId} atualizado para: ${orderStatus}`);
  });
}

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`[order-service] rodando na porta ${PORT}`);
  // Aguarda um momento para o RabbitMQ estar pronto e então inicia os consumers
  setTimeout(async () => {
    try {
      await connect();
      await startConsumers();
    } catch (err) {
      console.error('[order-service] Erro ao iniciar consumers:', err.message);
    }
  }, 5000);
});

module.exports = app;
