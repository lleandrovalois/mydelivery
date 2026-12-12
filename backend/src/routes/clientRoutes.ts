import { Router } from 'express';
import { clientsController } from '../controllers/clientsController.js';

const router = Router();

router.get('/', clientsController.listar);
router.get('/:id', clientsController.obterPorId);
router.post('/', clientsController.criar);
router.put('/:id', clientsController.atualizar);
router.patch('/:id/pausar-bot', clientsController.pausarBot);
router.delete('/:id', clientsController.excluir);

export default router;
