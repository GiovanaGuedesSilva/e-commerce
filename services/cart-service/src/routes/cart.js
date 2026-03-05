const express = require('express');
const { getCart, saveCart, deleteCart } = require('../config/redis');
const { auth } = require('../middleware/auth');

const router = express.Router();

// GET /cart — obter carrinho do usuário autenticado
router.get('/', auth, async (req, res) => {
  try {
    const cart = await getCart(req.user.id);
    const total = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    return res.json({ ...cart, total: Number(total.toFixed(2)) });
  } catch (err) {
    console.error('Erro ao buscar carrinho:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /cart/items — adicionar item ao carrinho
router.post('/items', auth, async (req, res) => {
  const { productId, name, price, quantity = 1 } = req.body;

  if (!productId || !name || price === undefined) {
    return res.status(400).json({ error: 'productId, name e price são obrigatórios' });
  }

  if (Number(quantity) < 1) {
    return res.status(400).json({ error: 'Quantidade deve ser pelo menos 1' });
  }

  try {
    const cart = await getCart(req.user.id);
    const existingIdx = cart.items.findIndex((i) => i.productId === productId);

    if (existingIdx >= 0) {
      cart.items[existingIdx].quantity += Number(quantity);
    } else {
      cart.items.push({
        productId,
        name,
        price: Number(price),
        quantity: Number(quantity),
      });
    }

    await saveCart(req.user.id, cart);
    const total = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    return res.status(201).json({ ...cart, total: Number(total.toFixed(2)) });
  } catch (err) {
    console.error('Erro ao adicionar item:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// PUT /cart/items/:productId — atualizar quantidade
router.put('/items/:productId', auth, async (req, res) => {
  const { quantity } = req.body;

  if (!quantity || Number(quantity) < 0) {
    return res.status(400).json({ error: 'Quantidade inválida' });
  }

  try {
    const cart = await getCart(req.user.id);
    const idx = cart.items.findIndex((i) => i.productId === req.params.productId);

    if (idx < 0) {
      return res.status(404).json({ error: 'Item não encontrado no carrinho' });
    }

    if (Number(quantity) === 0) {
      cart.items.splice(idx, 1);
    } else {
      cart.items[idx].quantity = Number(quantity);
    }

    await saveCart(req.user.id, cart);
    const total = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    return res.json({ ...cart, total: Number(total.toFixed(2)) });
  } catch (err) {
    console.error('Erro ao atualizar item:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// DELETE /cart/items/:productId — remover item
router.delete('/items/:productId', auth, async (req, res) => {
  try {
    const cart = await getCart(req.user.id);
    const idx = cart.items.findIndex((i) => i.productId === req.params.productId);

    if (idx < 0) {
      return res.status(404).json({ error: 'Item não encontrado no carrinho' });
    }

    cart.items.splice(idx, 1);
    await saveCart(req.user.id, cart);

    return res.status(204).send();
  } catch (err) {
    console.error('Erro ao remover item:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// DELETE /cart — limpar carrinho
router.delete('/', auth, async (req, res) => {
  try {
    await deleteCart(req.user.id);
    return res.status(204).send();
  } catch (err) {
    console.error('Erro ao limpar carrinho:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
