/**
 * Mock de processamento de pagamento.
 * Simula aprovação (90%) ou recusa (10%) com delay realista.
 */
async function processPayment({ orderId, userId, amount, method = 'credit_card' }) {
  // Simula latência de gateway externo (200–800ms)
  const delay = 200 + Math.random() * 600;
  await new Promise((r) => setTimeout(r, delay));

  const approved = Math.random() < 0.9;
  const transactionId = `txn_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  return {
    orderId,
    userId,
    amount,
    method,
    transactionId,
    status: approved ? 'approved' : 'rejected',
    reason: approved ? null : 'Saldo insuficiente (simulado)',
  };
}

module.exports = { processPayment };
