import { Router } from 'express';
import { settingsController } from '../controllers/settingsController.js';

const router = Router();

router.get('/', settingsController.obter);
router.put('/', settingsController.atualizar);

export default router;
