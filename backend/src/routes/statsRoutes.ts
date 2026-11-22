import { Router } from 'express';
import { statsController } from '../controllers/statsController.js';

const router = Router();

router.get('/resumo', statsController.obterResumo);

export default router;
