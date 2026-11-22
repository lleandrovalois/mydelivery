# 🧁 Doceria & Salgateria Sabor Real — Gestão de Pedidos & WhatsApp Bot (n8n + Evolution API)

Solução completa, profissional e integrada para gestão de encomendas, produção de cozinha e atendimento automatizado via inteligência artificial no WhatsApp para docerias e salgaderias artesanais.

---

## 🏗️ Arquitetura do Sistema

```
                    +------------------------------------------+
                    |          WhatsApp do Cliente             |
                    +--------------------+---------------------+
                                         |
                                         v
                    +--------------------+---------------------+
                    |       Evolution API (v2.2.3)             |
                    |      Gateway WhatsApp (Baileys)          |
                    +--------------------+---------------------+
                                         | Event: MESSAGES_UPSERT
                                         v
                    +--------------------+---------------------+
                    |           n8n Orquestrador               |
                    |   - Filtro anti-bot/grupos               |
                    |   - LangChain AI Agent (Ana Sabor Real)  |
                    |   - Memória Buffer por Telefone          |
                    +---------+--------------------+-----------+
                              |                    |
        GET /api/bot/catalogo |                    | POST /api/bot/pedidos
                              v                    v
                    +---------+--------------------+-----------+
                    |           Backend API (Node.js)          |
                    |   - Express + TypeScript                 |
                    |   - Prisma ORM (SQLite / PostgreSQL)     |
                    |   - Server-Sent Events (SSE Real-Time)   |
                    +--------------------+---------------------+
                                         |
                      Server-Sent Events | (Alerta Sonoro + Toast)
                                         v
                    +--------------------+---------------------+
                    |       Frontend Web (React + Vite)        |
                    |   - Tailwind CSS + Lucide React          |
                    |   - Quadro Kanban com Drag-and-Drop      |
                    |   - Lista Consolidada da Cozinha         |
                    |   - Cardápio, Clientes & Simulador       |
                    +------------------------------------------+
```

---

## 🎨 Design System & Identidade Visual

- **Paleta de Cores:**
  - Marrom Chocolate: `#4A2C2A` (elegância, aconchego artesanal)
  - Caramelo Dourado: `#D97706` (destaque, apetite e ação)
  - Fundo Off-White: `#FAF8F5` (clareza e leitura confortável)
- **Localização 100% Brasil (pt-BR):** Moedas em `R$ 0,00` e datas em `DD/MM/AAAA às HH:mm`.
- **Badges Semânticos:**
  - Origem: `Bot WhatsApp` (badge verde esmeralda com ícone de robô) vs `Manual / Balcão` (cinza ardósia).
  - Status de Pagamento: `Sinal Pendente` (âmbar), `Sinal 50% Pago` (azul), `100% Quitado` (verde).
- **Alerta Sonoro Suave:** Sintetizado diretamente via **Web Audio API** nativa (acorde harmônico C5 -> E5 -> G5) sem arquivos de áudio externos, tocando instantaneamente quando uma nova encomenda é registrada pelo bot.

---

## 📦 Estrutura de Pastas do Repositório

```
doceria-bot-gestao/
├── backend/                   # API REST Express + TypeScript + Prisma
│   ├── prisma/
│   │   ├── schema.prisma      # Modelos: Product, Client, Order, OrderItem, StoreSettings
│   │   ├── seed.ts            # 20 produtos artesanais, 4 clientes e 4 pedidos de exemplo
│   │   └── dev.db             # Banco de dados SQLite local
│   ├── src/
│   │   ├── controllers/       # Regras de negócio (Bot, Pedidos, Catálogo, Cozinha, Stats)
│   │   ├── middlewares/       # Validação de segurança via x-api-key
│   │   ├── routes/            # Rotas modulares
│   │   ├── services/          # SSE Real-time e disparos Evolution API
│   │   ├── db.ts              # Instância Singleton do Prisma Client
│   │   └── server.ts          # Inicialização do servidor Express e SSE
│   ├── Dockerfile
│   └── package.json
│
├── frontend/                  # Aplicação Web React + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.tsx             # Menu superior e status da conexão ao vivo
│   │   │   ├── Dashboard.tsx          # KPIs financeiros, ticket médio e próximas 24h
│   │   │   ├── KanbanBoard.tsx        # 5 colunas de pedidos com avanço rápido
│   │   │   ├── OrderCard.tsx          # Card com cobrança Pix e botão comanda
│   │   │   ├── OrderModal.tsx         # Detalhamento, edição de pagamento e itens
│   │   │   ├── KitchenTicketModal.tsx # Comanda térmica imprimível e copiável
│   │   │   ├── ProductionList.tsx     # Totais consolidados para confeiteiros e salgadeiros
│   │   │   ├── ProductCatalog.tsx     # CRUD de cardápio e base de clientes
│   │   │   ├── SettingsAndBot.tsx     # Chaves, Evolution API e Simulador de Pedidos
│   │   │   └── NewOrderModal.tsx      # Balcão rápido de novos pedidos manuais
│   │   ├── services/
│   │   │   ├── api.ts                 # Consumo REST e formatadores pt-BR
│   │   │   └── audioAlert.ts          # Chime suave Web Audio API
│   │   ├── types/index.ts             # Tipagem TypeScript estrita
│   │   ├── App.tsx                    # Orquestrador central e listener SSE
│   │   └── main.tsx
│   ├── Dockerfile
│   └── package.json
│
└── automation/                # Módulo de Automação para VPS
    ├── workflow-n8n-doceria.json      # Fluxo n8n completo pronto para importação
    ├── docker-compose.yml             # Orquestração (App, Evolution API, n8n, Postgres, Redis)
    └── README.md                      # Guia de implantação passo a passo
```

---

## ⚡ Como Rodar Localmente (Desenvolvimento Rápido)

### 1. Pré-requisitos
- Node.js v18+ instalado.

### 2. Inicializar o Backend
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```
O backend iniciará em `http://localhost:3001`.

### 3. Inicializar o Frontend
Em outro terminal:
```bash
cd frontend
npm install
npm run dev
```
O frontend iniciará em `http://localhost:3000`.

---

## 🤖 Endpoints de Integração Consumidos pelo n8n

Protegidos via header obrigatório:
`x-api-key: doceria_secret_bot_key_2026`

1. **`GET /api/bot/catalogo`**: Retorna produtos ativos agrupados por categoria para consulta da IA.
2. **`GET /api/bot/cliente/:telefone`**: Retorna dados do cliente por telefone (com ou sem 55).
3. **`POST /api/bot/pedidos`**: Cria o pedido com cálculo dinâmico de preços atuais e 50% de sinal, gerando número sequencial (`#005`) e emitindo evento Server-Sent Events (SSE).
4. **`POST /api/webhooks/evolution-status`**: Disparo outbound quando o atendente move o pedido de coluna no Kanban.

---

## 🧪 Simulador de Pedido Integrado no Painel

Você não precisa ter o WhatsApp nem o n8n configurados para testar o sistema completo:
1. Abra o painel em `http://localhost:3000`.
2. Vá até a aba **"Configurações & Bot"**.
3. No card **"Simulador de Pedido do Bot"**, clique em **"🚀 Disparar Pedido de Teste do Bot"**.
4. Imediatamente:
   - O backend processará o payload exatamente como o n8n envia;
   - O alerta sonoro suave tocará nas caixas de som;
   - Uma notificação flutuante aparecerá no canto da tela;
   - O novo pedido entrará automaticamente na coluna **"Novo / Orçamento"** do Kanban!
