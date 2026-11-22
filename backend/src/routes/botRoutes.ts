import { Router } from 'express';
import { botController } from '../controllers/botController.js';
import { requireBotApiKey } from '../middlewares/authMiddleware.js';

const router = Router();

// Aplica autenticação por header x-api-key em todas as rotas do bot
router.use(requireBotApiKey);

/**
 * 1. GET /api/bot/catalogo
 * Retorna produtos ativos agrupados por categoria
 */
router.get('/catalogo', botController.getCatalogo);

/**
 * 2. GET /api/bot/cliente/:telefone
 * Consulta se o cliente já possui cadastro pelo número de WhatsApp
 */
router.get('/cliente/:telefone', botController.getCliente);

/**
 * 3. POST /api/bot/pedidos
 * Recebe o JSON estruturado gerado pelo fluxo do n8n ao finalizar o atendimento
 */
router.post('/pedidos', botController.criarPedido);

export default router;
