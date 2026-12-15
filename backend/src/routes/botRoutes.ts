import { Router } from 'express';
import { botController } from '../controllers/botController.js';
import { requireBotApiKey } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(requireBotApiKey);

router.get('/configuracoes', botController.getConfiguracoes);
router.get('/catalogo', botController.getCatalogo);
router.get('/cliente/:telefone', botController.getCliente);
router.post('/pausar/:telefone', botController.pausarBotCliente);
router.post('/media-alerta', botController.registrarAlertaMidia);
router.post('/pedidos', botController.criarPedido);
router.post('/pedidos/cancelar', botController.cancelarPedido);
router.post('/pedidos/chave-pix-estorno', botController.registrarChavePixEstorno);

export default router;
