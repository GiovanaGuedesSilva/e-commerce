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
        console.error('[order-service] Conexão RabbitMQ perdida:', err.message);
        channel = null;
        connection = null;
      });

      console.log('[order-service] RabbitMQ conectado');
      return channel;
    } catch (err) {
      console.warn(`[order-service] RabbitMQ tentativa ${attempt}/${retries}: ${err.message}`);
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, delay));
      } else {
        throw new Error('Não foi possível conectar ao RabbitMQ');
      }
    }
  }
}

async function getChannel() {
  if (!channel) await connect();
  return channel;
}

async function publish(routingKey, message) {
  const ch = await getChannel();
  ch.publish(EXCHANGE, routingKey, Buffer.from(JSON.stringify(message)), {
    persistent: true,
    contentType: 'application/json',
  });
  console.log(`[order-service] Publicado: ${routingKey}`, message);
}

async function subscribe(routingKey, queueName, handler) {
  const ch = await getChannel();
  await ch.assertQueue(queueName, { durable: true });
  await ch.bindQueue(queueName, EXCHANGE, routingKey);
  ch.prefetch(1);
  ch.consume(queueName, async (msg) => {
    if (!msg) return;
    try {
      const data = JSON.parse(msg.content.toString());
      await handler(data);
      ch.ack(msg);
    } catch (err) {
      console.error(`[order-service] Erro ao processar mensagem ${routingKey}:`, err.message);
      ch.nack(msg, false, false); // descarta mensagem inválida
    }
  });
}

module.exports = { connect, publish, subscribe };
