import { Router } from 'express';
import { trackingController } from '../controllers/trackingController.js';

const router = Router();

router.get('/:token', trackingController.obterPorToken);
router.get('/:token/stream', trackingController.streamPorToken);

export default router;
