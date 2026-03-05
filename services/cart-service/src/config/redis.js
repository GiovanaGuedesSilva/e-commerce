const Redis = require('ioredis');

const redis = new Redis({
  host: process.env.REDIS_HOST || 'redis',
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  retryStrategy: (times) => Math.min(times * 100, 3000),
  lazyConnect: false,
});

redis.on('connect', () => console.log('[cart-service] Redis conectado'));
redis.on('error', (err) => console.error('[cart-service] Erro no Redis:', err.message));

// TTL do carrinho: 7 dias
const CART_TTL = 60 * 60 * 24 * 7;

async function getCart(userId) {
  const data = await redis.get(`cart:${userId}`);
  return data ? JSON.parse(data) : { items: [] };
}

async function saveCart(userId, cart) {
  await redis.set(`cart:${userId}`, JSON.stringify(cart), 'EX', CART_TTL);
}

async function deleteCart(userId) {
  await redis.del(`cart:${userId}`);
}

module.exports = { redis, getCart, saveCart, deleteCart };
