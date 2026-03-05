const express = require('express');
const { pool } = require('../config/db');
const { auth, adminOnly } = require('../middleware/auth');

const router = express.Router();

// GET /categories — listar categorias (público)
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, description, created_at FROM categories ORDER BY name'
    );
    return res.json(result.rows);
  } catch (err) {
    console.error('Erro ao listar categorias:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /categories — criar categoria (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Nome da categoria é obrigatório' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO categories (name, description)
       VALUES ($1, $2)
       RETURNING id, name, description, created_at`,
      [name, description || null]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Categoria já existe' });
    }
    console.error('Erro ao criar categoria:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// PUT /categories/:id — atualizar (admin)
router.put('/:id', auth, adminOnly, async (req, res) => {
  const { name, description } = req.body;

  try {
    const result = await pool.query(
      `UPDATE categories SET name = COALESCE($1, name), description = COALESCE($2, description)
       WHERE id = $3
       RETURNING id, name, description`,
      [name || null, description || null, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Categoria não encontrada' });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao atualizar categoria:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// DELETE /categories/:id — remover (admin)
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM categories WHERE id = $1 RETURNING id',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Categoria não encontrada' });
    }

    return res.status(204).send();
  } catch (err) {
    console.error('Erro ao deletar categoria:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
