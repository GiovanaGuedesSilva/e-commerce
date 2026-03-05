const express = require('express');
const { connect, subscribe } = require('./src/config/rabbitmq');
const { sendEmail, sendSMS } = require('./src/mock/notifier');

const app = express();
const PORT = process.env.PORT || 3006;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'notification-service' });
});

// Endpoint interno para envio direto (opcional)
app.post('/notifications/email', (req, res) => {
  const { to, subject, body } = req.body;
  if (!to || !subject || !body) {
    return res.status(400).json({ error: 'to, subject e body são obrigatórios' });
  }
  sendEmail({ to, subject, body });
  return res.status(202).json({ message: 'E-mail enfileirado' });
});

app.post('/notifications/sms', (req, res) => {
  const { to, message } = req.body;
  if (!to || !message) {
    return res.status(400).json({ error: 'to e message são obrigatórios' });
  }
  sendSMS({ to, message });
  return res.status(202).json({ message: 'SMS enfileirado' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

// Consumidores RabbitMQ
async function startConsumers() {
  // Escuta resultado de pagamento
  await subscribe('payment.result', 'notification-payment-queue', async (msg) => {
    const { orderId, userId, amount, status, reason } = msg;

    if (status === 'approved') {
      sendEmail({
        to: `user-${userId}@ecommerce.local`,
        subject: 'Pedido confirmado!',
        body: `Seu pedido #${orderId} foi confirmado. Valor: R$ ${amount}. Obrigado pela compra!`,
      });
      sendSMS({
        to: `+55119${userId.slice(0, 8)}`,
        message: `Pedido #${orderId} confirmado! Valor: R$ ${amount}.`,
      });
    } else {
      sendEmail({
        to: `user-${userId}@ecommerce.local`,
        subject: 'Problema no pagamento',
        body: `Seu pedido #${orderId} não pôde ser processado. Motivo: ${reason || 'Recusado pela operadora'}. Tente novamente.`,
      });
    }
  });

  // Escuta criação de pedido
  await subscribe('order.created', 'notification-order-queue', async (msg) => {
    const { orderId, userId, total } = msg;
    sendEmail({
      to: `user-${userId}@ecommerce.local`,
      subject: 'Pedido recebido',
      body: `Seu pedido #${orderId} foi recebido e está sendo processado. Total: R$ ${total}.`,
    });
  });
}

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`[notification-service] rodando na porta ${PORT}`);
  setTimeout(async () => {
    try {
      await connect();
      await startConsumers();
    } catch (err) {
      console.error('[notification-service] Erro ao iniciar consumers:', err.message);
    }
  }, 5000);
});

module.exports = app;
