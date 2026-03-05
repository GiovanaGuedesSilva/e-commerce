-- Script 03: Schema do catalog-service
\c catalog_db;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS categories (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) NOT NULL,
    description TEXT,
    price       NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    stock       INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    image_url   VARCHAR(500),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_name ON products USING gin(to_tsvector('portuguese', name));

-- Dados de exemplo
INSERT INTO categories (name, description) VALUES
    ('Eletrônicos',  'Smartphones, notebooks, acessórios'),
    ('Roupas',       'Moda masculina e feminina'),
    ('Livros',       'Livros físicos e digitais')
ON CONFLICT (name) DO NOTHING;

INSERT INTO products (name, description, price, stock, category_id, image_url)
SELECT
    'Smartphone XYZ Pro',
    'Tela AMOLED 6.5", câmera 108MP, bateria 5000mAh',
    2499.90,
    50,
    c.id,
    'https://placehold.co/400x400?text=Smartphone'
FROM categories c WHERE c.name = 'Eletrônicos'
ON CONFLICT DO NOTHING;

INSERT INTO products (name, description, price, stock, category_id, image_url)
SELECT
    'Notebook UltraSlim 14"',
    'Intel Core i5, 16GB RAM, SSD 512GB',
    4299.00,
    20,
    c.id,
    'https://placehold.co/400x400?text=Notebook'
FROM categories c WHERE c.name = 'Eletrônicos'
ON CONFLICT DO NOTHING;

INSERT INTO products (name, description, price, stock, category_id, image_url)
SELECT
    'Camiseta Dev Mode',
    '100% algodão, várias cores',
    79.90,
    200,
    c.id,
    'https://placehold.co/400x400?text=Camiseta'
FROM categories c WHERE c.name = 'Roupas'
ON CONFLICT DO NOTHING;
