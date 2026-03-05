const express = require('express');
const { pool } = require('../config/db');
const { auth, adminOnly } = require('../middleware/auth');

const router = express.Router();

// GET /products — listar produtos (público, com filtros)
router.get('/', async (req, res) => {
  const { category, search, page = 1, limit = 20 } = req.query;
  const offset = (Number(page) - 1) * Number(limit);

  try {
    const conditions = [];
    const values = [];
    let idx = 1;

    if (category) {
      conditions.push(`c.id = $${idx++}`);
      values.push(category);
    }

    if (search) {
      conditions.push(`(p.name ILIKE $${idx} OR p.description ILIKE $${idx})`);
      values.push(`%${search}%`);
      idx++;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    values.push(Number(limit), offset);

    const result = await pool.query(
      `SELECT p.id, p.name, p.description, p.price, p.stock, p.image_url,
              c.id AS category_id, c.name AS category_name, p.created_at
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       ${where}
       ORDER BY p.created_at DESC
       LIMIT $${idx++} OFFSET $${idx}`,
      values
    );

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM products p LEFT JOIN categories c ON p.category_id = c.id ${where}`,
      values.slice(0, values.length - 2)
    );

    return res.json({
      data: result.rows,
      total: Number(countResult.rows[0].count),
      page: Number(page),
      limit: Number(limit),
    });
  } catch (err) {
    console.error('Erro ao listar produtos:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /products/:id — detalhe do produto (público)
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.id, p.name, p.description, p.price, p.stock, p.image_url,
              c.id AS category_id, c.name AS category_name, p.created_at, p.updated_at
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao buscar produto:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /products — criar produto (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  const { name, description, price, stock, category_id, image_url } = req.body;

  if (!name || price === undefined) {
    return res.status(400).json({ error: 'Nome e preço são obrigatórios' });
  }

  if (Number(price) < 0) {
    return res.status(400).json({ error: 'Preço não pode ser negativo' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO products (name, description, price, stock, category_id, image_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, description, price, stock, category_id, image_url, created_at`,
      [name, description || null, price, stock || 0, category_id || null, image_url || null]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao criar produto:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// PUT /products/:id — atualizar produto (admin)
router.put('/:id', auth, adminOnly, async (req, res) => {
  const { name, description, price, stock, category_id, image_url } = req.body;

  try {
    const result = await pool.query(
      `UPDATE products
       SET name        = COALESCE($1, name),
           description = COALESCE($2, description),
           price       = COALESCE($3, price),
           stock       = COALESCE($4, stock),
           category_id = COALESCE($5, category_id),
           image_url   = COALESCE($6, image_url),
           updated_at  = NOW()
       WHERE id = $7
       RETURNING id, name, description, price, stock, category_id, image_url, updated_at`,
      [name || null, description || null, price || null, stock ?? null, category_id || null, image_url || null, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao atualizar produto:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// DELETE /products/:id — remover produto (admin)
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM products WHERE id = $1 RETURNING id',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }

    return res.status(204).send();
  } catch (err) {
    console.error('Erro ao deletar produto:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
