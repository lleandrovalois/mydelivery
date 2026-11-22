import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { sseService } from './services/sseService.js';
import botRoutes from './routes/botRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import productRoutes from './routes/productRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import statsRoutes from './routes/statsRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: '*' }));
app.use(express.json());

// Endpoint de Saúde
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    servico: 'Doceria & Salgateria Sabor Real API',
  });
});

// Endpoint SSE para notificações em Tempo Real no Frontend
app.get('/api/events', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  sseService.addClient(clientId, res);

  // Envia ping inicial de conexão
  res.write(`event: CONNECTED\ndata: ${JSON.stringify({ clientId, timestamp: new Date() })}\n\n`);

  // Heartbeat a cada 25 segundos para manter a conexão ativa
  const intervalId = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(intervalId);
    sseService.removeClient(clientId);
  });
});

// Rotas da Aplicação
app.use('/api/bot', botRoutes);
app.use('/api/pedidos', orderRoutes);
app.use('/api/produtos', productRoutes);
app.use('/api/clientes', clientRoutes);
app.use('/api/configuracoes', settingsRoutes);
app.use('/api/estatisticas', statsRoutes);

// Endpoint de Webhook para Evolution API (receber eventos de mensagem se desejado)
app.post('/api/webhooks/evolution-status', (req: Request, res: Response) => {
  console.log('[Webhook Evolution Recebido]', req.body);
  res.status(200).json({ received: true });
});

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🧁 Doceria & Salgateria Sabor Real - API Server Rodando`);
  console.log(`🚀 Porta: ${PORT}`);
  console.log(`📡 SSE Real-Time: http://localhost:${PORT}/api/events`);
  console.log(`🤖 Bot API: http://localhost:${PORT}/api/bot`);
  console.log(`=======================================================`);
});
