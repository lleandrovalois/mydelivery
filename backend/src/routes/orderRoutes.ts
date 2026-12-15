import { Router } from 'express';
import { ordersController } from '../controllers/ordersController.js';
import { botController } from '../controllers/botController.js';

const router = Router();

router.get('/cozinha/consolidado', ordersController.listaProducao);
router.post('/simular-bot', botController.criarPedido);

router.get('/', ordersController.listar);
router.get('/:id', ordersController.obterPorId);
router.post('/', ordersController.criarManual);
router.put('/:id', ordersController.atualizarPedido);
router.patch('/:id/status', ordersController.atualizarStatus);
router.patch('/:id/pagamento', ordersController.atualizarPagamento);
router.post('/:id/cancelar', ordersController.cancelarPedido);
router.patch('/:id/estorno', ordersController.atualizarEstorno);
router.post('/:id/estorno/confirmar', ordersController.confirmarEstorno);
router.post('/:id/despachar', ordersController.despacharEntrega);
router.post('/:id/ocorrencia/notificar-cliente', ordersController.notificarOcorrenciaCliente);
router.patch('/:id/ocorrencia/resolver', ordersController.resolverOcorrencia);
router.delete('/:id', ordersController.excluir);

export default router;
