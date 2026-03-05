# Plataforma de E-commerce Escalável

Plataforma de comércio eletrônico construída com **arquitetura de microsserviços**, **Docker** e **RabbitMQ**, baseada no projeto [roadmap.sh](https://roadmap.sh/projects/scalable-ecommerce-platform).

## Arquitetura

```
Cliente
  │
  ▼
┌─────────────────────────────────┐
│   API Gateway (NGINX — porta 80) │
└───┬────────┬────┬────┬────┬─────┘
    │        │    │    │    │
    ▼        ▼    ▼    ▼    ▼
 User    Catalog  Cart  Order  Payment
Service  Service       Service Service
  │                      │       │
  ▼                      └───────┘
PostgreSQL                   │
                          RabbitMQ
                              │
                       Notification
                         Service
```

### Microsserviços

| Serviço | Porta interna | Banco | Responsabilidade |
|---------|--------------|-------|-----------------|
| **user-service** | 3001 | PostgreSQL (`users_db`) | Cadastro, autenticação JWT, perfil |
| **catalog-service** | 3002 | PostgreSQL (`catalog_db`) | Produtos, categorias, estoque |
| **cart-service** | 3003 | Redis | Carrinho de compras (TTL 7 dias) |
| **order-service** | 3004 | PostgreSQL (`orders_db`) | Pedidos e histórico |
| **payment-service** | 3005 | PostgreSQL (`payments_db`) | Processamento de pagamentos (mock) |
| **notification-service** | 3006 | — | E-mail e SMS via eventos (mock) |
| **gateway** | 80 | — | Roteamento, proxy reverso (NGINX) |

### Infraestrutura

| Serviço | Porta | Descrição |
|---------|-------|-----------|
| PostgreSQL 16 | 5432 | Banco de dados relacional |
| Redis 7 | 6379 | Cache e armazenamento do carrinho |
| RabbitMQ 3.13 | 5672 / 15672 | Mensageria assíncrona entre serviços |

### Fluxo de mensagens (RabbitMQ)

```
order-service ──► order.created ──► payment-service
                                         │
                                    payment.result
                                    ┌────┴─────────────┐
                                    ▼                   ▼
                              order-service     notification-service
                         (atualiza status)    (envia e-mail/SMS mock)
```

## Estrutura do projeto

```
e-commerce/
├── services/
│   ├── user-service/          # Express + bcrypt + JWT + PostgreSQL
│   ├── catalog-service/       # Express + PostgreSQL
│   ├── cart-service/          # Express + Redis
│   ├── order-service/         # Express + PostgreSQL + RabbitMQ
│   ├── payment-service/       # Express + PostgreSQL + RabbitMQ (mock gateway)
│   ├── notification-service/  # Express + RabbitMQ (mock email/SMS)
│   └── hello/                 # Serviço de validação inicial
├── gateway/
│   ├── nginx.conf             # Configuração do proxy reverso
│   └── Dockerfile
├── infra/
│   └── postgres/init/         # Scripts SQL de inicialização
│       ├── 01-create-databases.sql
│       ├── 02-users-schema.sql
│       ├── 03-catalog-schema.sql
│       ├── 04-orders-schema.sql
│       └── 05-payments-schema.sql
├── .github/workflows/ci.yml   # Pipeline CI/CD (GitHub Actions)
├── docker-compose.yml
└── .env.example
```

## Como rodar

### Pré-requisitos

- [Docker](https://docs.docker.com/get-docker/) 24+
- [Docker Compose](https://docs.docker.com/compose/install/) v2+

### 1. Configurar variáveis de ambiente

```bash
cp .env.example .env
# Edite .env e troque JWT_SECRET por um valor seguro em produção
```

### 2. Subir toda a stack

```bash
docker compose up -d --build
```

Aguarde todos os containers ficarem `healthy` (~30s):

```bash
docker compose ps
```

### 3. Acessar os serviços

| URL | Descrição |
|-----|-----------|
| `http://localhost/health` | Health do gateway |
| `http://localhost/api/auth/register` | Registro de usuário |
| `http://localhost/api/auth/login` | Login |
| `http://localhost/api/products/` | Listagem de produtos |
| `http://localhost/api/cart/` | Carrinho (requer token) |
| `http://localhost/api/orders/` | Pedidos (requer token) |
| `http://localhost:15672` | RabbitMQ Management UI |

### 4. Exemplos de uso

```bash
# Registrar usuário
curl -X POST http://localhost/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"João","email":"joao@exemplo.com","password":"senha123"}'

# Login (guarda o token retornado)
TOKEN=$(curl -s -X POST http://localhost/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"joao@exemplo.com","password":"senha123"}' | \
  python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

# Listar produtos (público)
curl http://localhost/api/products/

# Adicionar item ao carrinho
curl -X POST http://localhost/api/cart/items \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"productId":"<uuid>","name":"Smartphone XYZ Pro","price":2499.90,"quantity":1}'

# Criar pedido
curl -X POST http://localhost/api/orders/ \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"<uuid>","name":"Smartphone XYZ Pro","price":2499.90,"quantity":1}]}'
```

### Credenciais padrão (admin)

```
Email: admin@ecommerce.local
Senha: admin123
```

> Gerada automaticamente pelo script `02-users-schema.sql`.

### Parar a stack

```bash
docker compose down          # mantém volumes
docker compose down -v       # remove volumes (apaga dados)
```

## API Gateway — Rotas

Todas as requisições externas passam pela porta **80** do NGINX:

| Método | Rota | Serviço | Auth |
|--------|------|---------|------|
| POST | `/api/auth/register` | user-service | Não |
| POST | `/api/auth/login` | user-service | Não |
| GET | `/api/users/me` | user-service | JWT |
| PUT | `/api/users/me` | user-service | JWT |
| GET | `/api/products/` | catalog-service | Não |
| GET | `/api/products/:id` | catalog-service | Não |
| POST | `/api/products/` | catalog-service | JWT + admin |
| GET | `/api/categories/` | catalog-service | Não |
| GET | `/api/cart/` | cart-service | JWT |
| POST | `/api/cart/items` | cart-service | JWT |
| PUT | `/api/cart/items/:id` | cart-service | JWT |
| DELETE | `/api/cart/items/:id` | cart-service | JWT |
| DELETE | `/api/cart/` | cart-service | JWT |
| POST | `/api/orders/` | order-service | JWT |
| GET | `/api/orders/` | order-service | JWT |
| GET | `/api/orders/:id` | order-service | JWT |
| GET | `/api/payments/:id` | payment-service | JWT |

## CI/CD

O pipeline em `.github/workflows/ci.yml` executa automaticamente em cada push:

1. **Build** — constrói as imagens Docker de todos os serviços em paralelo
2. **Integration Tests** — sobe a stack completa e valida registro, login e catálogo

## Licença

Projeto de estudo. Uso livre para fins educacionais.
