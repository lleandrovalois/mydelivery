import { Router } from 'express';
import { productsController } from '../controllers/productsController.js';

const router = Router();

router.get('/', productsController.listar);
router.get('/:id', productsController.obterPorId);
router.post('/', productsController.criar);
router.put('/:id', productsController.atualizar);
router.patch('/:id/toggle-ativo', productsController.toggleAtivo);
router.delete('/:id', productsController.excluir);

export default router;
