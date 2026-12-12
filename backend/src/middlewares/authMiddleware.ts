import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db.js';
import { safeEqual } from './adminAuth.js';

export async function requireBotApiKey(req: Request, res: Response, next: NextFunction) {
  const rawHeader = req.headers['x-api-key'];
  const apiKey = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

  if (!apiKey || typeof apiKey !== 'string') {
    return res.status(401).json({
      error: 'Não autorizado',
      message: 'Header "x-api-key" ausente. Forneça a chave de API do Bot via header HTTP.',
    });
  }

  const envKey = (process.env.BOT_API_KEY || '').trim();
  const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
  const dbKey = (settings?.botApiKey || '').trim();

  const matchesEnv = Boolean(envKey) && safeEqual(apiKey.trim(), envKey);
  const matchesDb = Boolean(dbKey) && safeEqual(apiKey.trim(), dbKey);

  if (!matchesEnv && !matchesDb) {
    return res.status(403).json({
      error: 'Proibido',
      message: 'Chave "x-api-key" inválida.',
    });
  }

  next();
}
