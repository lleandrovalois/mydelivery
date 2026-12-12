import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDatabase } from './db.js';
import { sseService } from './services/sseService.js';
import {
  requireAdminAuth,
  handleAdminLogin,
  handleAdminLogout,
  handleAdminMe,
} from './middlewares/adminAuth.js';
import { settingsController } from './controllers/settingsController.js';
import botRoutes from './routes/botRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import productRoutes from './routes/productRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import courierRoutes from './routes/courierRoutes.js';
import deliveryRoutes from './routes/deliveryRoutes.js';
import trackingRoutes from './routes/trackingRoutes.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.set('trust proxy', 1);

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const allowedOrigins = (process.env.CORS_ORIGIN || 'https://delivery.klynner.com.br')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));

// Endpoints públicos seguros
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    servico: 'Delivery API',
  });
});
app.get('/api/public/branding', settingsController.obterPublico);

// Autenticação Administrativa (Sessão Cookie HttpOnly)
app.get('/api/auth/me', handleAdminMe);
app.post('/api/auth/login', handleAdminLogin);
app.post('/api/auth/logout', handleAdminLogout);

// Rotas do Bot (autenticadas via header x-api-key)
app.use('/api/bot', botRoutes);

// Rotas Públicas do Entregador (autenticadas via deliveryToken único por pedido)
app.use('/api/entrega', deliveryRoutes);

// Rotas Públicas de Acompanhamento do Cliente (autenticadas via trackingToken único por pedido)
app.use('/api/acompanhar', trackingRoutes);

// Endpoint SSE em Tempo Real (PROTEGIDO por login admin)
app.get('/api/events', requireAdminAuth, (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  sseService.addClient(clientId, res);

  res.write(`event: CONNECTED\ndata: ${JSON.stringify({ clientId, timestamp: new Date() })}\n\n`);

  const intervalId = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(intervalId);
      sseService.removeClient(clientId);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(intervalId);
    sseService.removeClient(clientId);
  });
});

// Rotas Administrativas do Painel (TODAS PROTEGIDAS por login admin)
app.use('/api/pedidos', requireAdminAuth, orderRoutes);
app.use('/api/produtos', requireAdminAuth, productRoutes);
app.use('/api/clientes', requireAdminAuth, clientRoutes);
app.use('/api/configuracoes', requireAdminAuth, settingsRoutes);
app.use('/api/estatisticas', requireAdminAuth, statsRoutes);
app.use('/api/entregadores', requireAdminAuth, courierRoutes);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API] Erro não tratado:', err?.message || err);
  res.status(err?.status || 500).json({ error: 'Erro interno do servidor' });
});

process.on('uncaughtException', (err) => {
  console.error('[FATAL] uncaughtException:', err);
});
process.on('unhandledRejection', (err) => {
  console.error('[FATAL] unhandledRejection:', err);
});

async function start() {
  await initDatabase();
  app.listen(PORT, () => {
    console.log('=======================================================');
    console.log('Delivery & WhatsApp Bot - API Segura Ativa');
    console.log(`Porta: ${PORT} | TZ: ${process.env.TZ || 'system'}`);
    console.log(`Auth Admin: ${process.env.ADMIN_PASS_HASH ? 'scrypt-hash' : 'env'}`);
    console.log('=======================================================');
  });
}

start();
