const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { auth, adminOnly } = require('../middleware/auth');

const router = express.Router();

// GET /users/me — perfil do usuário autenticado
router.get('/me', auth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, created_at, updated_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao buscar perfil:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// PUT /users/me — atualizar perfil
router.put('/me', auth, async (req, res) => {
  const { name, password } = req.body;

  if (!name && !password) {
    return res.status(400).json({ error: 'Informe ao menos um campo para atualizar' });
  }

  try {
    const fields = [];
    const values = [];
    let idx = 1;

    if (name) {
      fields.push(`name = $${idx++}`);
      values.push(name);
    }

    if (password) {
      if (password.length < 6) {
        return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres' });
      }
      fields.push(`password_hash = $${idx++}`);
      values.push(await bcrypt.hash(password, 10));
    }

    fields.push(`updated_at = NOW()`);
    values.push(req.user.id);

    const result = await pool.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx}
       RETURNING id, name, email, role, updated_at`,
      values
    );

    return res.json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao atualizar perfil:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /users/:id — busca interna (outros serviços ou admin)
router.get('/:id', auth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao buscar usuário:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /users — listar todos (admin)
router.get('/', auth, adminOnly, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC'
    );
    return res.json(result.rows);
  } catch (err) {
    console.error('Erro ao listar usuários:', err.message);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
