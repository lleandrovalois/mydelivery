import { Router } from 'express';
import { statsController } from '../controllers/statsController.js';

const router = Router();

router.get('/resumo', statsController.obterResumo);
router.get('/relatorio-analitico', statsController.obterRelatorioAnalitico);

export default router;
