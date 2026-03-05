const amqp = require('amqplib');

const EXCHANGE = 'ecommerce';
let connection = null;
let channel = null;

async function connect(retries = 10, delay = 3000) {
  const url = process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672';

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      connection = await amqp.connect(url);
      channel = await connection.createChannel();
      await channel.assertExchange(EXCHANGE, 'topic', { durable: true });

      connection.on('error', (err) => {
        console.error('[notification-service] Conexão RabbitMQ perdida:', err.message);
        channel = null;
        connection = null;
      });

      console.log('[notification-service] RabbitMQ conectado');
      return channel;
    } catch (err) {
      console.warn(`[notification-service] RabbitMQ tentativa ${attempt}/${retries}: ${err.message}`);
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, delay));
      } else {
        throw new Error('Não foi possível conectar ao RabbitMQ');
      }
    }
  }
}

async function subscribe(routingKey, queueName, handler) {
  if (!channel) await connect();
  await channel.assertQueue(queueName, { durable: true });
  await channel.bindQueue(queueName, EXCHANGE, routingKey);
  channel.prefetch(1);
  channel.consume(queueName, async (msg) => {
    if (!msg) return;
    try {
      const data = JSON.parse(msg.content.toString());
      await handler(data);
      channel.ack(msg);
    } catch (err) {
      console.error(`[notification-service] Erro ao processar mensagem ${routingKey}:`, err.message);
      channel.nack(msg, false, false);
    }
  });
}

module.exports = { connect, subscribe };
