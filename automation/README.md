# 🤖 Módulo de Automação & Bot WhatsApp (n8n + Evolution API)

Este diretório contém a infraestrutura e os fluxos prontos para transformar o WhatsApp da **Doceria & Salgateria Sabor Real** em uma vendedora e recepcionista de encomendas autônoma, 100% sincronizada com o painel Kanban da cozinha.

---

## 📁 Estrutura deste Módulo

- **`workflow-n8n-doceria.json`**: Arquivo de workflow do n8n pronto para importação direta, contendo o agente inteligente da "Ana", memória por número de WhatsApp, integração com as APIs de Catálogo e Registro de Pedidos, e envio de respostas via Evolution API.
- **`docker-compose.yml`**: Orquestração completa pronta para VPS contendo:
  - `evolution-api` (v2.2.3) + `postgres` + `redis`
  - `n8n` (última versão oficial com suporte a nós LangChain AI)
  - `app-backend` (API Node.js + Prisma)
  - `app-frontend` (Painel Vite / React / Tailwind)
- **`README.md`**: Este guia detalhado de implantação e operação.

---

## 🚀 Passo a Passo de Implantação Rápida

### 1. Inicializando os Serviços com Docker Compose

Na raiz da pasta `/automation`, execute:

```bash
docker compose up -d
```

Verifique se todos os containers estão saudáveis:
```bash
docker compose ps
```

Portas expostas:
- **Painel Web (Frontend):** `http://localhost:3000`
- **Backend API:** `http://localhost:3001`
- **Evolution API:** `http://localhost:8080`
- **n8n:** `http://localhost:5678`

---

### 2. Configurando a Evolution API (Criar Instância e Conectar WhatsApp)

1. Acesse o gerenciador da Evolution API ou faça uma requisição HTTP para criar a instância:
   - **Endpoint:** `POST http://localhost:8080/instance/create`
   - **Headers:** `apikey: B6D711FCDE4D4FD59365441E0C3FF4CC`
   - **Body JSON:**
     ```json
     {
       "instanceName": "doceria-bot",
       "token": "B6D711FCDE4D4FD59365441E0C3FF4CC",
       "qrcode": true,
       "integration": "WHATSAPP-BAILEYS"
     }
     ```
2. Obtenha o QR Code na rota:
   `GET http://localhost:8080/instance/connect/doceria-bot`
3. Abra o WhatsApp no aparelho celular da doceria, vá em **Aparelhos Conectados > Conectar um Aparelho** e leia o QR Code.

---

### 3. Configurando o Webhook da Evolution para o n8n

Para que a Evolution envie as mensagens recebidas para o n8n:
- **Endpoint:** `POST http://localhost:8080/webhook/set/doceria-bot`
- **Headers:** `apikey: B6D711FCDE4D4FD59365441E0C3FF4CC`
- **Body JSON:**
  ```json
  {
    "enabled": true,
    "url": "http://n8n:5678/webhook/evolution-webhook",
    "byEvents": false,
    "base64": false,
    "events": [
      "MESSAGES_UPSERT"
    ]
  }
  ```

---

### 4. Importando o Fluxo no n8n

1. Acesse o n8n em `http://localhost:5678`.
2. Conclua o cadastro inicial de administrador (caso seja a primeira execução).
3. No menu lateral, clique em **Workflows > Import from File** e selecione o arquivo `workflow-n8n-doceria.json`.
4. Configure as credenciais do nó de inteligência artificial:
   - Abra o nó **OpenAI Chat Model** e clique em **Create New Credential**.
   - Insira sua chave `OPENAI_API_KEY` (ou substitua pelo modelo do Gemini se preferir).
5. Ative o workflow no botão superior direito (**Active: ON**).

---

## 🔒 Endpoints REST de Integração Consumidos pelo Bot

Todas as requisições enviadas pelo bot devem incluir o cabeçalho:
`x-api-key: doceria_secret_bot_key_2026`

### 1. Consultar Catálogo Ativo
- **Método:** `GET /api/bot/catalogo`
- **Uso:** Usado pela IA para responder dúvidas sobre sabores, tamanhos, preços e disponibilidade.
- **Resposta:**
  ```json
  {
    "totalProdutos": 20,
    "categorias": [
      {
        "categoria": "Salgados Fritos",
        "itens": [
          {
            "id": "cm...",
            "nome": "Coxinha Cremosa de Frango com Catupiry",
            "categoria": "Salgados Fritos",
            "unidade": "Cento",
            "preco": 120.0,
            "descricao": "Massa artesanal fininha..."
          }
        ]
      }
    ]
  }
  ```

### 2. Consultar Histórico do Cliente
- **Método:** `GET /api/bot/cliente/:telefone`
- **Exemplo:** `GET /api/bot/cliente/5511988887777`
- **Resposta:** Retorna se o cliente já existe, nome e último endereço de entrega utilizado para agilizar o atendimento.

### 3. Registrar Novo Pedido
- **Método:** `POST /api/bot/pedidos`
- **Payload Enviado pela IA:**
  ```json
  {
    "cliente": {
      "nome": "Juliana Mendes",
      "telefone": "5511988887777",
      "endereco": "Alameda dos Anapurus, 1250, Moema"
    },
    "tipoEntrega": "ENTREGA",
    "dataHoraEntrega": "2026-11-22T15:00:00.000Z",
    "itens": [
      {
        "nome": "Coxinha Cremosa de Frango com Catupiry",
        "quantidade": 1,
        "observacao": "Fritar bem douradinha"
      },
      {
        "nome": "Bolo Vulcão Ninho com Nutella Pura",
        "quantidade": 1,
        "observacao": "Topo 'Parabéns Theo'"
      }
    ],
    "taxaEntrega": 15,
    "formaPagamento": "PIX",
    "observacoesGerais": "Entregar na portaria",
    "origem": "WHATSAPP_BOT"
  }
  ```
- **Ação:** Cria o pedido sequencial (`#005`), calcula subtotal e sinal de 50%, salva com status `NOVO_ORCAMENTO` e dispara notificação SSE com som e animação no painel dos atendentes.

---

## 🧪 Testando Sem Precisar do WhatsApp (Simulador Integrado)

Na aplicação web, acesse a aba **"Configurações & Bot"**:
1. Veja a seção **"Simulador de Pedido do Bot"**.
2. Clique no botão **"Disparar Pedido de Teste do Bot"**.
3. Imediatamente um pedido real do WhatsApp será gerado e aparecerá no topo da coluna **"Novo / Orçamento"** com efeito sonoro suave e badge verde pulsante.
