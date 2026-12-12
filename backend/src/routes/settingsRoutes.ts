import { Router } from 'express';
import { settingsController } from '../controllers/settingsController.js';

const router = Router();

router.get('/', settingsController.obter);
router.put('/', settingsController.atualizar);
router.patch('/bot-pausa-global', settingsController.atualizarPausaGlobalBot);
router.get('/qrcode', settingsController.obterQrCode);
router.get('/whatsapp-status', settingsController.obterWhatsappStatus);

export default router;
