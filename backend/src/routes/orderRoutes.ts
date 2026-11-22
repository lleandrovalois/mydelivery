import { Router } from 'express';
import { ordersController } from '../controllers/ordersController.js';

const router = Router();

// Lista consolidada para a cozinha
router.get('/cozinha/consolidado', ordersController.listaProducao);

// CRUD de Pedidos
router.get('/', ordersController.listar);
router.get('/:id', ordersController.obterPorId);
router.post('/', ordersController.criarManual);
router.patch('/:id/status', ordersController.atualizarStatus);
router.patch('/:id/pagamento', ordersController.atualizarPagamento);
router.delete('/:id', ordersController.excluir);

export default router;
