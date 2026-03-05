const express = require('express');
const productRoutes = require('./src/routes/products');
const categoryRoutes = require('./src/routes/categories');

const app = express();
const PORT = process.env.PORT || 3002;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'catalog-service' });
});

app.use('/products', productRoutes);
app.use('/categories', categoryRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

app.use((err, req, res, next) => {
  console.error('Erro não tratado:', err.message);
  res.status(500).json({ error: 'Erro interno do servidor' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[catalog-service] rodando na porta ${PORT}`);
});

module.exports = app;
