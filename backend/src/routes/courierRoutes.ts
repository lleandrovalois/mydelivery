import { Router } from 'express';
import { couriersController } from '../controllers/couriersController.js';

const router = Router();

router.get('/', couriersController.listar);
router.post('/', couriersController.criar);
router.put('/:id', couriersController.atualizar);
router.delete('/:id', couriersController.excluir);

export default router;
