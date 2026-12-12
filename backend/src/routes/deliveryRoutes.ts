import { Router } from 'express';
import { deliveryController } from '../controllers/deliveryController.js';

const router = Router();

router.get('/:token', deliveryController.obterPorToken);
router.post('/:token/concluir', deliveryController.concluirPorToken);
router.post('/:token/ocorrencia', deliveryController.reportarOcorrenciaPorToken);

export default router;
