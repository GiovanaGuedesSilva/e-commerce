# Plataforma de E-commerce Escalável

Plataforma de comércio eletrônico construída com **arquitetura de microsserviços** e **Docker**, baseada no roteiro [roadmap.sh](https://roadmap.sh/projects/scalable-ecommerce-platform).

## Visão geral

Cada funcionalidade da loja é um microsserviço independente, permitindo desenvolvimento, implantação e escalabilidade separados:

| Serviço | Responsabilidade |
|--------|-------------------|
| **User** | Cadastro, autenticação e perfil do usuário |
| **Catalog** | Produtos, categorias e estoque |
| **Cart** | Carrinho de compras (itens e quantidades) |
| **Order** | Pedidos, status e histórico |
| **Payment** | Pagamentos (Stripe, PayPal, etc.) |
| **Notification** | E-mail e SMS (SendGrid, Twilio) |

Componentes adicionais: **API Gateway**, **Service Discovery**, **logs centralizados (ELK)**, **Docker Compose** e **CI/CD**.

## Estrutura do projeto

```
e-commerce/
├── services/           # Microsserviços
│   ├── user-service/
│   ├── catalog-service/
│   ├── cart-service/
│   ├── order-service/
│   ├── payment-service/
│   └── notification-service/
├── gateway/            # API Gateway (Kong/Traefik/NGINX)
├── infra/              # Infraestrutura (discovery, filas, etc.)
├── docs/               # Documentação e roteiro das 12 partes
└── docker-compose.yml
```

O roteiro detalhado (12 partes) está em **[docs/PARTES_DO_PROJETO.md](docs/PARTES_DO_PROJETO.md)**.

## Como rodar

### Pré-requisitos

- [Docker](https://docs.docker.com/get-docker/)
- [Docker Compose](https://docs.docker.com/compose/install/)

### Subir a stack

```bash
# Build e execução (inclui o serviço de exemplo "hello")
docker compose up --build

# Em background
docker compose up -d --build
```

### Validar o serviço de exemplo

O projeto inclui um serviço mínimo `hello` para validar o fluxo de build e rede:

```bash
# Health/hello
curl http://localhost:8080/health
# Resposta esperada: {"status":"ok","service":"hello"}
```

Para parar:

```bash
docker compose down
```

## Desenvolvimento

Os microsserviços serão implementados parte a parte, com commits incrementais. Consulte `docs/PARTES_DO_PROJETO.md` para a ordem e o escopo de cada parte.

## Licença

Projeto de estudo. Uso livre para fins educacionais.
